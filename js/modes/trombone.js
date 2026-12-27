// Le trombone : le doigt tient la coulisse et souffle. L'air défile comme un ruban, il faut glisser dessus, tous en même temps.
// Le ruban se voit : le jeu se joue aussi sans le son.
import { T, COL, SLOT, shade, rrect, text, block } from '../core/theme.js';
import { clamp, lerp, ease, rng, sac } from '../core/util.js';
import { voice, chord } from '../core/audio.js';
import { box, dot, line } from '../core/mini.js';
import { p as P, l as L, o as O } from '../core/art.js';
import { RULES, announce, chip } from './regles.js';
import { AIRS, de } from './airs.js';

const LEAD = 3.4, ROUNDS = 4, STREAK = 6, SEE = 2.7, MAX = 11.5;
/** Les airs de chaque manche, du plus lent au plus drôle. */
const SETS = [[0, 15, 43, 11, 70, 6, 71], [37, 23, 50, 3, 53, 67, 45], [27, 21, 22, 46, 52, 61, 35], [42, 47, 36, 17, 25, 58, 8, 48]];
const KINDS = ['envers', 'rideau', 'savon', 'solo'], dbl = s => (g, w) => s + (w.r === ROUNDS - 1 ? ' Et tout compte double.' : '');
const drape = (c, x, y, r, k) => { for (const d of [-1, 0, 1]) { c.fillStyle = k; c.beginPath(); c.moveTo(x + (d - .5) * r * .62, y - r * .7); c.lineTo(x + (d + .5) * r * .62, y - r * .7); c.quadraticCurveTo(x + (d + .75) * r * .62, y + r * .2, x + (d + .45) * r * .62, y + r * .85); c.lineTo(x + (d - .45) * r * .62, y + r * .85); c.quadraticCurveTo(x + (d - .15) * r * .62, y + r * .2, x + (d - .5) * r * .62, y - r * .7); c.fill(); } line(c, k, r * .2, [x - r * 1.05, y - r * .82], [x + r * 1.05, y - r * .82]); };
Object.assign(RULES, {
  'tro-envers': { n: 'La coulisse à l\'envers', t: dbl('Le doigt monte, la coulisse descend. Le doigt descend, elle monte.'), col: 1, i: RULES.envers.i },
  'tro-rideau': { n: 'Le rideau', t: dbl('Les notes passent derrière. Retiens le ruban avant qu\'il y entre.'), col: 6, i: drape },
  'tro-savon': { n: 'La coulisse savonnée', t: dbl('Elle glisse, elle dépasse, elle revient. Freine avant.'), col: 5, i: RULES.pluie.i },
  'tro-solo': { n: 'Chacun son solo', t: dbl('L\'air est coupé en morceaux. Un seul joue à la fois, et tout le monde écoute.'), col: 7, i: RULES.poursuite.i },
});
/** La partition : les notes, plus lentes si elles se bousculent, coupées en solos s'il le faut. */
function part(a, x, ids, seed) {
  const A = AIRS[a], G = A.n.slice(1).map((e, i) => e.at - A.n[i].at).sort((x, y) => x - y), k = clamp(.3 / G[Math.floor(G.length * .1)], 1, 1.7), n = [];
  for (const e of A.n) { if (n.length > 7 && (e.at + e.d) * k > MAX) break; n.push({ at: e.at * k, d: Math.min(e.d * k, 2.4), k: e.k }); }
  const len = n.at(-1).at + n.at(-1).d; if (x === 'solo') { const R = rng(seed), l = R.shuffle([...ids]), m = l.length < 4 ? l.length * 2 : l.length; n.forEach((e, i) => { e.s = Math.min(m - 1, Math.floor(i / n.length * m)); e.o = l[e.s % l.length]; }); }
  const lo = Math.min(...n.map(e => e.k)), hi = Math.max(...n.map(e => e.k)), sum = {}; for (const id of ids) sum[id] = n.reduce((v, e) => v + (e.o === undefined || e.o === id ? e.d : 0), 0);
  return { n, len, lo: lo - 2.5, hi: hi + 2.5, name: A.name, sum };
}
export const trombone = {
  id: 'trombone', name: 'Le trombone', cat: 'nous', secs: 0, rounds: true, aim: true,
  rule: 'Appuie pour souffler, glisse pour changer de note. Suis le ruban.',
  how: 'Tout le monde joue le même air au trombone. Garde le doigt posé pour souffler, monte ou descends pour changer de note, et reste sur le ruban. Le ruban se voit : on peut jouer sans le son, mais c\'est bien moins drôle. Six notes justes à la suite, et tu donnes un coup de coude au premier : sa coulisse saute. Quatre airs, une règle nouvelle à chaque fois, et le dernier compte double.',
  art: L('M7 7.500H19.200a2.900 2.900 0 0 1 0 5.800H4', 'Y', 2.600) + P('M8.200 5.600L1.200 2V13L8.200 9.400Z', 'O') + L('M10.500 7.500V13.300', 'Y', 2) + O(6, 19.300, 2.100, 'R') + O(12, 17.800, 2.100, 'B') + O(18, 19.300, 2.100, 'L'),
  server(s) {
    let r = -1; const used = new Set(), kinds = sac(s.seed, KINDS, 3, 5);
    const next = () => { if (++r >= ROUNDS) return; const a = sac(s.seed, SETS[r], 4, r).find(i => !used.has(i)) ?? SETS[r][0], x = r ? kinds[r - 1] : undefined, k = s.rng.int(1e9), l = [...s.ids], at = Math.max(s.now(), s.at) + (LEAD + (x ? 2 : 0)) * 1000; used.add(a); s.all({ r, a, x, k, l, at }); const D = part(a, x, l, k), w = (at - s.now()) / 1000 + D.len + .6; s.after(w, () => s.all({ fini: r })); s.after(w + 4.2, () => { if (r === ROUNDS - 1) s.end(.5); else next(); }); };
    return { init: () => s.after(0, next) };
  },
  client: g => new Brass(g),
  bot(b) {
    let R = null, i = 0, sum = 0, total = 0, base = 0, streak = 0, hurt = 0, at = 0, last = 0, wob = 0;
    return {
      on(f, d) { if (d.c) { hurt = 2; return; } if (f !== -1) return; if (d.a !== undefined) { const D = part(d.a, d.x, d.l, d.k); R = { ...D, r: d.r, x: d.x, at: d.at, h: .1 * !!d.x }; i = 0; sum = 0; streak = 0; } if (d.fini !== undefined && R) { b.cast({ p: Math.round(sum / Math.max(.1, R.sum[b.id]) * 100) }); base = total; } },
      tick() {
        if (!R || !b.live()) return; const u = (b.now() - R.at) / 1000; while (i < R.n.length && u > R.n[i].at + R.n[i].d) { const e = R.n[i++]; if (e.o !== undefined && e.o !== b.id) continue; let q = clamp(lerp(.42, .93, b.level) - R.h + (b.rng() + b.rng() - 1) * .35, 0, 1); if (hurt) { hurt--; q *= .3; } sum += q * e.d; streak = q > .6 ? streak + 1 : 0; if (streak >= STREAK) { streak = 0; const l = b.foes(); if (l.length) b.to(b.rng.pick(l), { c: 1 }); } total = base + sum / Math.max(.1, R.sum[b.id]) * 100 * (R.r === ROUNDS - 1 ? 2 : 1); b.score(Math.round(total)); }
        if (b.now() - last < 120) return; last = b.now(); const e = R.n.find(e => u >= e.at - .05 && u < e.at + e.d); wob += (b.rng() - .5) * .8; wob *= .8; b.snap(e && (e.o === undefined || e.o === b.id) ? [+(e.k + wob * (1.6 - b.level) + (hurt ? 3 : 0)).toFixed(1)] : []); void at;
      },
    };
  },
};
/** Un trombone debout : le pavillon en haut, la coulisse qui descend jusqu'à y. */
function horn(c, x, top, y, w, col, blow) {
  const lo = shade(col, -.22), g = w * .5; line(c, lo, w * .2, [x, top + w * .5], [x, y - g]); line(c, lo, w * .2, [x + w, top + w * .5], [x + w, y - g]); c.strokeStyle = col; c.lineWidth = w * .3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, Math.max(top + w, y - w * 2.6)); c.lineTo(x, y - g); c.arc(x + g, y - g, g, Math.PI, 0, true); c.lineTo(x + w, Math.max(top + w, y - w * 2.6)); c.stroke();
  c.save(); c.translate(x + w, top + w * .75); const k = 1 + blow * .06; c.scale(k, k); c.fillStyle = col; c.beginPath(); c.moveTo(-w * .16, w * .5); c.quadraticCurveTo(-w * .2, -w * .1, -w * .85, -w * .5); c.lineTo(w * .85, -w * .5); c.quadraticCurveTo(w * .2, -w * .1, w * .16, w * .5); c.fill(); box(c, -w * .92, -w * .64, w * 1.84, w * .24, w * .12, lo); c.restore();
}
class Brass {
  constructor(g) { this.g = g; this.R = null; this.v = voice(); this.v2 = voice(); this.total = 0; this.base = 0; this.f = null; this.k = 5; this.vk = 0; this.push = 0; this.trail = []; this.pct = {}; this.streak = 0; }
  close() { this.v.stop(); this.v2.stop(); }
  layout() { const A = this.g.area, land = A.w > A.h * 1.1, z = 34; this.Z = { x: A.x + 8, y: A.y + z, w: A.w - 16, h: A.h - z - 8 }; this.w = clamp(this.Z.h * .06, 18, 30); this.X = this.Z.x + (land ? 150 : this.Z.w * .32); this.sp = (this.Z.x + this.Z.w - this.X) / (land ? SEE * 1.25 : SEE); }
  get u() { return this.R ? (this.g.now() - this.R.at) / 1000 : -9; }
  get pps() { return (this.Z.h - this.w * 3.4 - 14) / (this.R.hi - this.R.lo); }
  Y(k) { return this.Z.y + this.w * 2.6 + (this.R.hi - k) * this.pps; }
  K(y) { let k = this.R.hi - (y - this.Z.y - this.w * 2.6) / this.pps; if (this.R.x === 'envers') k = this.R.hi + this.R.lo - k; return clamp(k, this.R.lo - .5, this.R.hi + .5); }
  /** Est-ce à moi de souffler maintenant ? */
  get mine() { const R = this.R; if (R.x !== 'solo') return true; const u = this.u, e = R.n.find(e => u < e.at + e.d) ?? R.n.at(-1); return e.o === this.g.id; }
  down(p) { if (this.R && !this.f && p.y > this.Z.y - 6) { this.f = { id: p.id, y: p.y }; this.goal = this.K(p.y); if (this.R.x !== 'savon') this.k = this.goal; this.g.buzz('tick'); } }
  move(p) { if (this.f?.id === p.id && this.R) { this.f.y = p.y; this.goal = this.K(p.y); } }
  up(p) { if (this.f?.id === p.id) this.f = null; }
  cancel() { this.f = null; }
  on(f, d) {
    const g = this.g, now = performance.now(); if (d.c && this.Z) { const a = g.foeAt(f); this.push = (g.rng() < .5 ? -1 : 1) * 5.5; this.hitAt = now; g.sfx('hit'); g.buzz('heavy'); g.fx.shake(9); g.fx.fly(a.x, a.y, this.X, this.Z.y + this.Z.h * .4, 1, 3, 18); g.fx.text(g.W / 2, this.Z.y + this.Z.h * .26 + 44, `Coup de coude ${de(g.name(f))}`, { size: 21, dur: 1.1, color: g.color(f) }); return; }
    if (d.p !== undefined) { this.pct[f] = clamp(Math.round(+d.p) || 0, 0, 100); return; } if (f !== -1) return;
    if (d.a !== undefined) { this.R = { ...part(d.a, d.x, d.l, d.k), r: d.r, x: d.x, at: d.at, came: now, beat: 3 }; for (const e of this.R.n) e.q = 0; this.i = 0; this.sum = 0; this.trail = []; this.card = null; this.pct = {}; this.goal = this.k = (this.R.hi + this.R.lo) / 2; this.f = null; this.streak = 0; g.side = `Air ${d.r + 1} sur ${ROUNDS}`; if (d.r) g.sfx('flag', { vol: .4 }); }
    if (d.fini !== undefined && this.R) { this.settle(9e9); const p = Math.round(this.sum / Math.max(.1, this.R.sum[g.id] ?? 1) * 100); this.card = { t: now }; this.base = this.total; if (g.plays) { this.pct[g.id] = p; g.cast({ p }); } this.v.stop(); this.v2.stop(); chord(3, p > 80 ? 5 : p > 50 ? 4 : 2, .5); if (p > 80) g.buzz('heavy'); }
  }
  /** Compte les notes finies. */
  settle(u) {
    const { g, R } = this; while (this.i < R.n.length && u > R.n[this.i].at + R.n[this.i].d) {
      const e = R.n[this.i++]; if (e.o !== undefined && e.o !== g.id) continue; const D = e.d - Math.min(.1, e.d * .25), q = e.r = clamp(e.q / (D * .92), 0, 1); this.sum += q * e.d; this.total = this.base + this.sum / R.sum[g.id] * 100 * (R.r === ROUNDS - 1 ? 2 : 1); if (g.plays) g.score(Math.round(this.total));
      const x = this.X, y = this.Y(e.k); if (q > .85) { g.fx.burst(x, y, 3, 6, 190, 7); g.buzz('tick'); } if (q > .6) this.streak++; else { if (this.streak > 3) g.fx.text(x + 30, y - 24, 'Couac', { size: 19, color: T.sub, dur: .7 }); this.streak = 0; }
      if (this.streak >= STREAK) { this.streak = 0; this.elbow(); }
    }
  }
  /** Un coup de coude à celui qu'on vise, sinon au premier. */
  elbow() { const g = this.g, l = g.foes(); if (!l.length || !g.live()) return; const id = l.includes(g.lock) ? g.lock : l.sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = g.foeAt(id); g.to(id, { c: 1 }); g.fx.fly(this.X, this.Z.y + this.Z.h * .4, q.x, q.y, 3, 3, 18); g.fx.text(g.W / 2, this.Z.y + this.Z.h * .26, `Coup de coude à ${g.name(id)}`, { size: 21, dur: 1.1, color: g.color(id) }); g.sfx('swish'); }
  draw(c, dt) {
    const g = this.g, R = this.R, now = performance.now(); if (!this.Z) this.layout(); if (!R) return; const Z = this.Z, X = this.X, u = this.u, mine = this.mine && g.plays, act = R.n.find(e => u >= e.at && u < e.at + e.d);
    while (R.beat > 0 && u >= -R.beat * .6) { if (u < 0 && u > -2) g.sfx('count', { vol: .4, rate: R.beat === 1 ? 1.26 : 1 }); R.beat--; }
    if (this.pilot) { const e = act ?? R.n.find(e => e.at > u); if (e && u > -1 && u < R.len) { this.f = { id: 'pilote', y: 0 }; this.goal = e.k + Math.sin(now / 240) * .25; } else this.f = null; }
    // La coulisse suit le doigt ; savonnée, elle a de l'élan
    if (this.goal !== undefined) { if (R.x === 'savon') { const h = Math.min(dt, .04); this.vk += ((this.goal - this.k) * 95 - this.vk * 7.5) * h; this.k = clamp(this.k + this.vk * h, R.lo - 1.5, R.hi + 1.5); } else { this.k += (this.goal - this.k) * (1 - Math.exp(-dt * 30)); this.vk = 0; } } this.push *= Math.exp(-dt * 3.2);
    const k = this.k + this.push, blow = !!this.f && mine && g.live() && u > -1.6 && !this.card; this.v.set(k - 12 + (blow ? Math.sin(now / 28) * .12 : 0), blow ? 1 : 0);
    if (R.x === 'solo' && !this.card && act && act.o !== g.id && g.app?.client?.room?.players?.find(p => p.id === act.o)?.bot && g.id === Math.min(...g.ids)) { const m = g.mini[act.o]?.[0]; this.v2.set((m ?? act.k) - 12, m === undefined ? 0 : .8); } else this.v2.set(0, 0);
    let on = 0; if (blow && act && (act.o === undefined || act.o === g.id)) { const tol = Math.max(.7, 15 / this.pps), e = Math.abs(k - act.k); on = e < tol ? 1 : e < tol * 1.9 ? .4 : 0; if (u > act.at + Math.min(.1, act.d * .25)) act.q += on * Math.min(dt, .1); } this.settle(u);
    if (blow) this.trail.push([u, k, on]); while (this.trail.length && this.trail[0][0] < u - 1.2) this.trail.shift(); if (g.plays && now - (this.snapAt ?? 0) > 110) { this.snapAt = now; g.snap(blow ? [+k.toFixed(1)] : []); }
    // Le terrain
    c.save(); rrect(c, Z.x, Z.y, Z.w, Z.h, 18); c.fillStyle = T.cell; c.fill(); c.clip(); const W = clamp(this.pps * 1.25, 13, 26), at = t => X + (t - u) * this.sp, own = COL[SLOT[g.id]] ?? COL[1]; line(c, T.line, 3, [X, Z.y + 8], [X, Z.y + Z.h - 8]);
    const seen = R.n.filter(e => at(e.at) < Z.x + Z.w + 30 && at(e.at + e.d) > Z.x - 20), hue = e => e.o !== undefined ? g.color(e.o) : COL[3], tint = e => e.r === undefined ? hue(e) : e.r > .55 ? own : COL[8];
    c.lineCap = 'round'; for (const [j, e] of seen.entries()) { const n = seen[j + 1]; if (!n || n.at - e.at - e.d > .12) continue; const x = at(e.at + e.d) - W * .5, x2 = at(n.at) + W * .5, m = (x + x2) / 2; c.strokeStyle = shade(hue(n), T.dark ? -.3 : .1); c.globalAlpha = .55; c.lineWidth = W * .42; c.beginPath(); c.moveTo(x, this.Y(e.k)); c.bezierCurveTo(m, this.Y(e.k), m, this.Y(n.k), x2, this.Y(n.k)); c.stroke(); } c.globalAlpha = 1;
    for (const e of seen) { const x = at(e.at) + 1.5, w = Math.max(W, e.d * this.sp - 3), y = this.Y(e.k), a = e === act; c.globalAlpha = e.r !== undefined && e.r <= .55 ? .45 : 1; const f = tint(e); box(c, x, y - W / 2 + 2, w, W, W / 2, shade(f, -.2)); box(c, x, y - W / 2, w, W - 1.5, W / 2, f); c.globalAlpha = 1; if (a && on) { box(c, x, y - W / 2, Math.max(W, X - x), W - 1.5, W / 2, own); } }
    if (R.x === 'rideau' && !this.card) { const x0 = X + 26, w = (Z.x + Z.w - X) * .5, n = Math.max(3, Math.round(w / 34)), q = w / n; for (let i = 0; i < n; i++) { const s = Math.sin(now / 700 + i * 1.3) * 3; c.fillStyle = shade(COL[1], i % 2 ? -.14 : 0); c.beginPath(); c.moveTo(x0 + i * q, Z.y); c.lineTo(x0 + (i + 1) * q + .6, Z.y); c.lineTo(x0 + (i + 1) * q + .6 + s, Z.y + Z.h - 10); c.quadraticCurveTo(x0 + (i + .5) * q + s, Z.y + Z.h + 6, x0 + i * q + s, Z.y + Z.h - 10); c.fill(); } box(c, x0 - 8, Z.y, w + 16, 12, 6, COL[3]); }
    // Ce qu'on vient de jouer
    for (let i = 1; i < this.trail.length; i++) { const [a, b, o] = this.trail[i], [p, q] = this.trail[i - 1]; if (a - p > .2) continue; c.globalAlpha = clamp(1 - (u - a) / 1.2, 0, 1); line(c, o ? T.ink : COL[8], o ? 5 : 3.5, [at(p), this.Y(q)], [at(a), this.Y(b)]); } c.globalAlpha = 1;
    // Les autres, à leur hauteur
    let j = 0; for (const id of g.others) { const m = g.mini[id]?.[0]; this.sm ??= {}; const s = this.sm[id] ??= { k: 0, a: 0 }; s.a += ((m !== undefined ? 1 : 0) - s.a) * Math.min(1, dt * 10); if (m !== undefined) s.k += (m - s.k) * Math.min(1, dt * 14); const solo = R.x === 'solo'; if (s.a > .05) { c.globalAlpha = s.a * (solo ? 1 : .85); const z = solo ? 26 : 15; block(c, solo ? X - z / 2 : X - 22 - j % 3 * 17, clamp(this.Y(s.k), Z.y + 12, Z.y + Z.h - 12) - z / 2, z, SLOT[id]); c.globalAlpha = 1; } j++; }
    const y = clamp(this.Y(k), Z.y + this.w * 2.4, Z.y + Z.h - 5), hx = Z.x + 12; if (g.plays) { c.globalAlpha = mine ? 1 : .35; horn(c, hx + this.w * .35, Z.y + 8, y + this.w * .5, this.w, own, blow ? 1 : 0); line(c, own, 4, [hx + this.w * 1.6, y], [X - 6, y]); dot(c, X, y, blow ? 11 : 9, T.dark ? '#fff' : '#16181D'); dot(c, X, y, blow ? 7 : 5, on ? COL[3] : own); c.globalAlpha = 1; } c.restore();
    if (R.x) chip(c, g, { k: 'tro-' + R.x, r: R.r }, now - R.came, g.area.y + 16);
    const tx = X + (Z.x + Z.w - X) / 2, ty = Z.y + Z.h - 34; if (R.x === 'solo' && !this.card && u > -1.5) { const e = R.n.find(e => u < e.at + e.d); if (e) text(c, e.o === g.id ? 'À toi' : g.name(e.o), tx, ty, 24, g.color(e.o), { w: 800 }); } else if (R.r === 0 && u < 0 && u > -3.4) text(c, 'Pose le doigt et glisse', tx, ty, 20, T.ink, { w: 700, max: Z.x + Z.w - X - 16 });
    if (R.x) announce(c, g, { k: 'tro-' + R.x, r: R.r }, now - R.came, Z, g.area.y + 16); if (this.card) this.results(c, now);
  }
  /** La fin d'un air : son nom, et la justesse de chacun. */
  results(c, now) {
    const g = this.g, R = this.R, Z = this.Z, a = now - this.card.t, k = ease.back(clamp(a / 300, 0, 1)), l = g.ids.filter(i => this.pct[i] !== undefined).sort((x, y) => this.pct[y] - this.pct[x]), h = Math.min(30, (Z.h - 96) / Math.max(1, l.length)), W = Math.min(400, Z.w - 16), H = 84 + l.length * h, cx = Z.x + Z.w / 2, cy = Z.y + Z.h / 2; if (k <= 0) return;
    c.save(); c.translate(cx, cy); c.scale(k, k); box(c, -W / 2, -H / 2, W, H, 20, T.ink); const [n, by] = R.name.split(/, (?!maman)/); text(c, n[0].toUpperCase() + n.slice(1), 0, -H / 2 + 28, 23, T.bg, { w: 800, max: W - 30 }); if (by) text(c, by, 0, -H / 2 + 50, 14, T.bg, { w: 600, max: W - 30 });
    l.forEach((id, i) => { const y = -H / 2 + 74 + i * h, q = ease.out(clamp((a - 250 - i * 70) / 600, 0, 1)), s = Math.min(18, h - 6), x0 = -W / 2 + 18; block(c, x0, y - s / 2, s, SLOT[id]); text(c, g.name(id), x0 + s + 8, y + 1, 14, T.bg, { w: id === g.id ? 800 : 600, al: 'left', max: 84 }); const bx = x0 + s + 98, bw = W / 2 - bx - 72; c.globalAlpha = .2; box(c, bx, y - 4, bw, 8, 4, T.bg); c.globalAlpha = 1; if (this.pct[id] * q > 3) box(c, bx, y - 4, bw * this.pct[id] / 100 * q, 8, 4, g.color(id)); text(c, Math.round(this.pct[id] * q) + ' %', W / 2 - 16, y + 1, 15, T.bg, { w: 800, al: 'right' }); }); c.restore();
  }
}
trombone.demo = [5.4, (c, t) => {
  const N = [[.7, 1, 2], [1.7, .6, 4], [2.3, .6, 5], [2.9, 1.1, 1], [4, 1.4, 6]], X = 36, Y = k => 88 - k * 11, at = q => X + (q - t) * 26, e = N.find(e => t < e[0] + e[1]) ?? N.at(-1), i = N.indexOf(e), pr = N[i - 1], k = pr && t < e[0] + .18 ? lerp(pr[2], e[2], ease.io(clamp((t - e[0] + .08) / .26, 0, 1))) : e[2] - (i ? 0 : (1 - clamp(t / .6, 0, 1)) * -2), blow = t > .7 && t < 5.4;
  box(c, 2, 3, 96, 94, 8, T.cell); line(c, T.line, 1.4, [X, 7], [X, 93]); c.save(); rrect(c, 2, 3, 96, 94, 8); c.clip(); c.lineCap = 'round'; N.forEach((e, j) => { const n = N[j + 1]; if (n) { const a = at(e[0] + e[1]) - 4, b = at(n[0]) + 4; c.globalAlpha = .55; c.strokeStyle = COL[3]; c.lineWidth = 3.6; c.beginPath(); c.moveTo(a, Y(e[2])); c.bezierCurveTo((a + b) / 2, Y(e[2]), (a + b) / 2, Y(n[2]), b, Y(n[2])); c.stroke(); c.globalAlpha = 1; } const x = at(e[0]), w = e[1] * 26 - 1, d = clamp(X - x, 0, w); box(c, x, Y(e[2]) - 4.4, w, 9.5, 4.7, shade(COL[3], -.2)); box(c, x, Y(e[2]) - 4.5, w, 8.8, 4.4, COL[3]); if (d > 7) box(c, x, Y(e[2]) - 4.5, d, 8.8, 4.4, COL[1]); });
  horn(c, 9, 8, Y(k) + 5, 10, COL[1], blow ? 1 : 0); line(c, COL[1], 1.8, [24, Y(k)], [X - 3, Y(k)]); dot(c, X, Y(k), 5, T.dark ? '#fff' : '#16181D'); dot(c, X, Y(k), 3, COL[3]); c.restore();
}];
