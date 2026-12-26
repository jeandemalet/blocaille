// Cinq dés : chacun lance les siens, garde les bons, et quatre défis attendent au milieu. Le premier à en réussir un le prend.
import { T, COL, SLOT, onColor, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O } from '../core/art.js';
import { die } from './menteur.js';

const SECS = 85, N = 5, OPEN = 4, ROLL = 480, RISE = 10, MORE = 3, BACK = 620;
const sum = d => d.reduce((a, b) => a + b, 0), tally = d => { const n = [0, 0, 0, 0, 0, 0, 0]; for (const v of d) n[v]++; return n; }, run = d => { const n = tally(d); let m = 0, k = 0; for (let i = 1; i < 7; i++) { k = n[i] ? k + 1 : 0; m = Math.max(m, k); } return m; };
/** Les défis : nom, points, épreuve, et un exemple en dés (0 : n'importe lequel). a : le chiffre demandé. */
const KIND = {
  total: { say: a => 'Total ' + a, pts: a => a > 14 && a < 21 ? 2 : 3, ok: (d, a) => sum(d) === a, args: r => 11 + r.int(14), w: 7 },
  haut: { say: () => '25 ou plus', pts: () => 4, ok: d => sum(d) >= 25, w: 1.5 },
  bas: { say: () => '10 ou moins', pts: () => 4, ok: d => sum(d) <= 10, w: 1.5 },
  sept: { say: a => 'Multiple de ' + a, pts: a => a > 7 ? 3 : 2, ok: (d, a) => sum(d) % a === 0, args: r => [6, 7, 8, 9][r.int(4)], w: 2.5 },
  trois: { say: a => 'Trois fois le ' + a, pts: () => 3, ok: (d, a) => tally(d)[a] >= 3, args: r => 1 + r.int(6), pic: a => [a, a, a, 0, 0], w: 3 },
  carre: { say: () => 'Quatre pareils', pts: () => 5, ok: d => Math.max(...tally(d)) >= 4, pic: () => [2, 2, 2, 2, 0], w: 1.5 },
  paires: { say: () => 'Deux paires', pts: () => 2, ok: d => tally(d).filter(n => n > 1).length > 1, pic: () => [5, 5, 3, 3, 0], w: 1.5 },
  plein: { say: () => 'Trois et deux', pts: () => 4, ok: d => { const n = tally(d); return n.includes(3) && n.includes(2); }, pic: () => [4, 4, 4, 1, 1], w: 2 },
  suite: { say: () => 'Quatre à la suite', pts: () => 3, ok: d => run(d) >= 4, pic: () => [2, 3, 4, 5, 0], w: 2 },
  grande: { say: () => 'Cinq à la suite', pts: () => 5, ok: d => run(d) >= 5, pic: () => [1, 2, 3, 4, 5], w: 1.5 },
  pairs: { say: () => 'Tous pairs', pts: () => 3, ok: d => d.every(v => v % 2 === 0), pic: () => [2, 4, 6, 4, 2], w: 1.5 },
  impairs: { say: () => 'Tous impairs', pts: () => 3, ok: d => d.every(v => v % 2), pic: () => [1, 3, 5, 3, 1], w: 1.5 },
  duel: { say: a => `Trois ${a[0]} et deux ${a[1]}`, pts: () => 6, ok: (d, a) => { const n = tally(d); return n[a[0]] === 3 && n[a[1]] === 2; }, args: r => { const a = 1 + r.int(6); return [a, 1 + (a + r.int(5)) % 6]; }, pic: a => [a[0], a[0], a[0], a[1], a[1]], w: 1 },
  cinq: { say: () => 'Cinq pareils', pts: () => 9, ok: d => Math.max(...tally(d)) === 5, pic: () => [6, 6, 6, 6, 6], w: .8 },
};
const KEYS = Object.keys(KIND), won = (G, d) => KIND[G.k].ok(d, G.a), worth = (G, t) => KIND[G.k].pts(G.a) + Math.min(MORE, Math.max(0, Math.floor((t - G.t) / RISE)));
/** Un défi qui n'est pas déjà sur la table. */
const pick = (r, busy, t, n) => { const l = KEYS.filter(k => !busy.some(b => b.k === k && k !== 'total')); let x = r() * l.reduce((s, k) => s + KIND[k].w, 0), k = l[0]; for (const e of l) { x -= KIND[e].w; if (x <= 0) { k = e; break; } } let a = KIND[k].args?.(r); while (k === 'total' && busy.some(b => b.k === k && b.a === a)) a = KIND[k].args(r); return { k, a, t: +t.toFixed(2), n }; };
const SPOT = [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]];
const peek = (c, m, x, y, s, _, id) => { const z = s * .31; for (let i = 0; i < N; i++) { const [a, b] = SPOT[i], on = m && m[N] >> i & 1; die(c, x + s * (.17 + a * .33), y + s * (.17 + b * .33), z, m?.[i] ?? 0, on ? COL[SLOT[id] ?? 2] : T.cell, on ? onColor(id) : T.sub); } };
/** Les dés à garder pour le meilleur défi, à force d'essais. */
const plan = (d, goals, t, r, tries) => {
  let best = 0, val = -1; for (let m = 0; m < 1 << N; m++) { if (m === (1 << N) - 1) continue; const hit = goals.map(() => 0); for (let i = 0; i < tries; i++) { const e = d.map((v, j) => m >> j & 1 ? v : 1 + Math.floor(r() * 6)); goals.forEach((G, j) => { if (won(G, e)) hit[j]++; }); } const v = Math.max(...goals.map((G, j) => hit[j] * worth(G, t))) + r() * .01; if (v > val) { val = v; best = m; } } return best;
};

export const cinqdes = {
  id: 'cinqdes', name: 'Cinq dés', cat: 'calcul', secs: SECS, referee: true, mini: [1, 1], peek, trio: true, rule: 'Garde les bons dés, relance les autres. Le premier à réussir un défi le prend.',
  how: 'Tout le monde lance en même temps. Touche un dé pour le garder, relance autant que tu veux, et touche un défi dès que tes cinq dés le réussissent : personne ne te le dira. Un défi qui traîne vaut de plus en plus. Se tromper coûte un point.',
  art: Q(1, 1, 10, 'R', 2.4) + O(6, 6, 1.6, 'W') + Q(13, 1, 10, 'Y', 2.4) + O(16, 4, 1.4, 'K') + O(20, 8, 1.4, 'K') + Q(7, 13, 10, 'B', 2.4) + O(9.8, 15.8, 1.3, 'W') + O(14.2, 20.2, 1.3, 'W') + O(14.2, 15.8, 1.3, 'W') + O(9.8, 20.2, 1.3, 'W'),
  demo: [6, (c, t) => {
    const S = [[4, 2, 4, 6, 1], [4, 4, 4, 3, 1], [4, 4, 4, 1, 1]], L = [[0, 2], [0, 1, 2, 4], [0, 1, 2, 3, 4]], k = t < 1.5 ? 0 : t < 3.2 ? 1 : 2, at = [-9, 1.5, 3.2][k], e = t - at, roll = e < .5, win = t > 4.3, z = win ? 1 + .06 * Math.sin(clamp((t - 4.3) / .4, 0, 1) * Math.PI) : 1; c.save(); c.translate(50, 29); c.scale(z, z); c.fillStyle = win ? COL[2] : T.cell; rrect(c, -40, -20, 80, 40, 7); c.fill(); [4, 4, 4, 1, 1].forEach((f, i) => die(c, (i - 2) * 14, 6, 11.5, f, win ? '#fff' : T.panel, win ? COL[2] : T.ink)); text(c, 'Trois et deux', 0, -9, 9, win ? '#fff' : T.ink, { w: 700 }); c.restore();
    S[k].forEach((f, i) => { const old = k && L[k - 1].includes(i), kept = t > at + (k ? .9 : .7) && L[k].includes(i) || old, spin = roll && !old; die(c, 14 + i * 18, 72 - (spin ? Math.abs(Math.sin(e * 11 + i)) * 7 : 0), 15.5, spin ? 1 + ((t * 16 | 0) + i * 5) % 6 : f, kept ? COL[2] : T.cell, kept ? '#fff' : T.ink); });
  }],
  client: g => new Cup(g),
  server(s) {
    const goals = []; let n = 0; const fresh = (i, t) => { goals[i] = null; goals[i] = pick(s.rng, goals.filter(Boolean), t, ++n); return goals[i]; }; for (let i = 0; i < OPEN; i++) fresh(i, 0); s.after(0, () => s.all({ g: goals }));
    return { on(id, m) {
      if (!Array.isArray(m.d) || m.d.length !== N || !m.d.every(v => v >= 1 && v <= 6) || !s.alive().includes(id)) return; const t = Math.max(0, s.t()), i = goals.findIndex(G => G.n === m.n); if (i < 0) { s.to(id, { late: 1 }); return; }
      if (!won(goals[i], m.d)) { if ((s.score[id] ?? 0) > 0) s.add(id, -1); s.to(id, { no: i }); return; } const v = worth(goals[i], t); s.add(id, v); s.all({ i, w: id, v, d: m.d, o: fresh(i, t + BACK / 1000) });
    } };
  },
  bot(b) {
    const r = b.rng, L = b.level; let goals = [], d = null, keep = 0, at = 1.2 + r() * .8, wait = null; const tell = () => b.snap([...d, keep]), roll = () => { d = (d ?? [1, 1, 1, 1, 1]).map((v, i) => keep >> i & 1 ? v : 1 + r.int(6)); tell(); };
    return { on(f, m) { if (f !== -1) return; if (m.g) goals = [...m.g]; if (m.o) { goals[m.i] = m.o; if (m.w === b.id) { keep = 0; roll(); at = b.t() + lerp(2.2, 1, L) + r() * .6; wait = null; } else if (wait && !goals.includes(wait)) { wait = null; at = b.t() + .7; } } }, tick(t) {
      if (t < at || !goals.length) return; if (!d) roll(); if (wait) { if (goals.includes(wait)) b.send({ n: wait.n, d }); wait = null; at = t + 1; return; }
      const ok = goals.filter(G => won(G, d)).sort((a, c) => worth(c, t) - worth(a, t)); if (ok.length && r() < .55 + L * .45) { wait = ok[0]; at = t + lerp(1.7, .45, L) * (.7 + r() * .7); return; } keep = r() < lerp(.35, .04, L) ? r.int(31) : plan(d, goals, t, r, Math.round(lerp(6, 26, L))); roll(); at = t + lerp(2.6, 1.35, L) * (.75 + r() * .6);
    } };
  },
};
class Cup {
  constructor(g) { this.g = g; this.r = rng(mix(g.seed, 300 + g.id)); this.goals = []; this.was = []; this.d = [1, 1, 1, 1, 1].map(() => 1 + this.r.int(6)); this.keep = 0; this.rolled = performance.now(); this.spun = 31; this.bump = []; this.stuck = 0; this.first = true; }
  on(f, m) {
    if (f !== -1) return; const g = this.g, now = performance.now(); if (m.g) { this.goals = [...m.g]; return; } if (m.late) { this.wait = false; g.sfx('drop', { vol: .4 }); return; } if (m.no !== undefined) { this.wait = false; this.bad = { i: m.no, t: now }; this.stuck = now + 700; g.sfx('bad'); g.buzz('fall'); const b = this.boxes().goals[m.no]; g.gain(-1, b.x + b.w / 2, b.y + 6, { size: 28, color: COL[1] }); return; }
    if (!m.o) return; const b = this.boxes().goals[m.i]; this.was[m.i] = { G: this.goals[m.i], w: m.w, v: m.v, d: m.d, t: now }; this.goals[m.i] = m.o; if (m.w === g.id) { this.wait = false; g.gain(m.v, b.x + b.w / 2, b.y + 2, { size: 28 + m.v * 3 }); g.fx.burst(b.x + b.w / 2, b.y + b.h / 2, SLOT[g.id], 12 + m.v * 3, 320, 9); chord(1 + m.v, 4, .8); g.buzz('heavy'); this.keep = 0; this.roll(true); } else if (g.live()) g.sfx('steal', { vol: .45 });
  }
  boxes() {
    const A = this.g.area, land = A.w > A.h * 1.1, gap = 8; if (land) { const w = Math.min(230, A.w * .27), h = Math.min(118, (A.h - 24) / 2), W = w * 2 + gap, z = Math.min(62, (A.w - W - 40 - 4 * 8) / 5, A.h * .3), R = z * 5 + 4 * 8, x0 = A.x + (A.w - W - 28 - R) / 2, y0 = A.y + (A.h - h * 2 - gap) / 2, x1 = x0 + W + 28, bh = 60, y1 = A.y + (A.h - z - bh - 26) / 2; return { land, goals: [0, 1, 2, 3].map(i => ({ x: x0 + (i % 2) * (w + gap), y: y0 + (i >> 1) * (h + gap), w, h })), dice: [0, 1, 2, 3, 4].map(i => ({ x: x1 + i * (z + 8), y: y1, z })), btn: { x: x1, y: y1 + z + 26, w: R, h: bh } }; }
    const W = Math.min(A.w - 12, 460), z = Math.min(74, (W - 4 * 8) / 5), bh = 64, w = (W - gap) / 2, h = clamp((A.h - z - bh - 74) / 2, 74, 124), all = h * 2 + gap + 34 + z + 26 + bh, y0 = A.y + Math.max(4, (A.h - all) / 2), x0 = A.x + (A.w - W) / 2, y1 = y0 + h * 2 + gap + 34; return { land, goals: [0, 1, 2, 3].map(i => ({ x: x0 + (i % 2) * (w + gap), y: y0 + (i >> 1) * (h + gap), w, h })), dice: [0, 1, 2, 3, 4].map(i => ({ x: x0 + (W - z * 5 - 32) / 2 + i * (z + 8), y: y1, z })), btn: { x: x0, y: y1 + z + 26, w: W, h: bh } };
  }
  busy() { return performance.now() - this.rolled < ROLL + 60; }
  roll(free) { if (!free && this.keep === 31) return; const g = this.g; this.spun = 31 & ~this.keep; this.d = this.d.map((v, i) => this.keep >> i & 1 ? v : 1 + this.r.int(6)); this.rolled = performance.now(); this.first = false; g.sfx('swish', { vol: .4, rate: .9 }); for (let i = 0, k = 0; i < N; i++) if (this.spun >> i & 1) setTimeout(() => { if (!g.over) g.sfx('tap', { vol: .4, rate: .8 + Math.random() * .5 }); }, ROLL * .55 + 45 * k++); g.snap([...this.d, this.keep]); }
  down(p) {
    const g = this.g, now = performance.now(), B = this.boxes(), at = (b, m = 0) => p.x > b.x - m && p.x < b.x + (b.w ?? b.z) + m && p.y > b.y - m && p.y < b.y + (b.h ?? b.z) + m; if (now < this.stuck) return;
    if (at(B.btn, 6)) { if (this.busy()) return; this.press = now; if (this.keep === 31) { g.sfx('bad', { vol: .4 }); return; } this.roll(); g.buzz('click'); return; } if (this.busy()) return;
    const i = B.dice.findIndex(b => at(b, 4)); if (i >= 0) { this.keep ^= 1 << i; this.bump[i] = now; g.sfx('tap', { vol: .5, rate: this.keep >> i & 1 ? 1.2 : .9 }); g.buzz('tick'); g.snap([...this.d, this.keep]); return; }
    const j = B.goals.findIndex(b => at(b)); if (j >= 0) this.claim(j);
  }
  claim(j) { const g = this.g, now = performance.now(), G = this.goals[j]; if (!G || this.wait && now - this.wait < 1500 || now - (this.was[j]?.t ?? -9999) < BACK) return; this.wait = now; this.hit = { i: j, t: now }; g.sfx('pick', { vol: .6 }); g.buzz('click'); g.send({ n: G.n, d: this.d }); }
  key(e) { const n = +e.key; if (n >= 1 && n <= 5 && !this.busy()) { this.keep ^= 1 << n - 1; this.bump[n - 1] = performance.now(); } else if ((e.key === ' ' || e.key === 'Enter') && !this.busy()) this.roll(); }
  card(c, b, G, t, { col, ink, dim, name } = {}) {
    const K = KIND[G.k], pic = K.pic?.(G.a), big = Math.min(26, b.h * .24), v = name ? this.vv : worth(G, t); c.fillStyle = col ?? T.panel; rrect(c, b.x, b.y, b.w, b.h, 16); c.fill(); const I = ink ?? T.ink, z = Math.min(24, (b.w - 40) / 5.6, b.h * .25), cy = b.y + b.h * (pic ? .36 : .5);
    if (pic) { text(c, K.say(G.a), b.x + 14, cy, Math.min(18, big, (b.w - 60) / 7.4), I, { w: 700, al: 'left', max: b.w - 60 }); pic.forEach((f, i) => { const x = b.x + 14 + z / 2 + i * (z + 4), y = b.y + b.h * .7; if (f) die(c, x, y, z, f, ink ? 'rgba(255,255,255,.22)' : T.cell, I); else { c.strokeStyle = ink ?? T.line; c.lineWidth = 2; rrect(c, x - z / 2 + 1, y - z / 2 + 1, z - 2, z - 2, z * .22); c.stroke(); } }); }
    else text(c, K.say(G.a), b.x + 14, cy + 1, Math.min(26, b.h * .27, (b.w - 62) / 6), I, { w: 800, al: 'left', max: b.w - 62 });
    const up = v - K.pts(G.a), q = 15 + Math.min(4, up * 1.5), x = b.x + b.w - 12 - q, y = b.y + 12 + q; if (!name) { c.fillStyle = up > 0 ? COL[3] : T.cell; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } text(c, String(v), x, y + 1, q * 1.15, name ? I : up > 0 ? '#16181D' : T.ink, { w: 800 }); if (dim) { c.globalAlpha = dim; c.fillStyle = T.bg; rrect(c, b.x, b.y, b.w, b.h, 16); c.fill(); c.globalAlpha = 1; }
  }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(), B = this.boxes(); t = Math.max(0, t); if (g.live() && now - (this.said ?? 0) > 1500) { this.said = now; g.snap([...this.d, this.keep]); }
    if (this.pilot && g.live() && !this.busy() && now > (this.pt ?? 0)) { this.pt = now + 900; const j = this.goals.findIndex(G => won(G, this.d)); if (j >= 0) this.claim(j); else { this.keep = plan(this.d, this.goals, t, Math.random, 16); this.roll(); } }
    B.goals.forEach((b, i) => {
      const G = this.goals[i], w = this.was[i], e = w ? now - w.t : 1e9; if (!G) return; const bad = this.bad?.i === i ? now - this.bad.t : 1e9, dx = bad < 350 ? Math.sin(bad / 22) * 6 * (1 - bad / 350) : 0, on = this.hit?.i === i && now - this.hit.t < 160, fl = e < BACK ? e < BACK - 160 ? 1 : 1 - (e - BACK + 160) / 160 : ease.out(clamp((e - BACK) / 200, 0, 1)); c.save(); c.translate(b.x + b.w / 2 + dx, b.y + b.h / 2); c.scale(on ? .95 : 1, Math.max(.001, fl) * (on ? .95 : 1)); c.translate(-b.x - b.w / 2, -b.y - b.h / 2);
      if (e < BACK) { this.vv = w.v; this.card(c, b, w.G, t, { col: g.color(w.w), ink: onColor(w.w), name: true }); } else this.card(c, b, G, t, bad < 500 ? { col: COL[1], ink: '#fff' } : {}); c.restore();
    });
    const e = now - this.rolled; B.dice.forEach((b, i) => { const kept = this.keep >> i & 1, spin = this.spun >> i & 1 && e < ROLL - 90 + i * 35, k = clamp((now - (this.bump[i] ?? -999)) / 170, 0, 1), y = b.y + b.z / 2 - (spin ? Math.abs(Math.sin(e / 75 + i * 1.3)) * 16 : 0) + (kept ? 7 * ease.back(k) : 7 * (1 - k)), z = b.z * (spin ? .94 : 1); die(c, b.x + b.z / 2, y, z, spin ? 1 + ((now / 55 | 0) + i * 5) % 6 : this.d[i], kept ? g.color(g.id) : T.panel, kept ? onColor(g.id) : T.ink); });
    const n = [0, 1, 2, 3, 4].filter(i => !(this.keep >> i & 1)).length, b = B.btn, off = !n || now < this.stuck, s = now - (this.press ?? -999) < 120 ? .97 : 1; c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(s, s); c.fillStyle = off ? T.cell : T.ink; rrect(c, -b.w / 2, -b.h / 2, b.w, b.h, 18); c.fill(); text(c, n === 5 ? 'Tout relancer' : n ? `Relancer ${n} dé${n > 1 ? 's' : ''}` : 'Tout est gardé', 0, 1, 21, off ? T.sub : T.bg, { w: 800, max: b.w - 20 }); c.restore();
    if (t < 6 && !this.keep && g.plays) text(c, 'Touche les dés à garder', B.dice[0].x + (B.dice[4].x + B.dice[4].z - B.dice[0].x) / 2, B.dice[0].y - 16, 15, T.sub, { w: 700 });
  }
}
