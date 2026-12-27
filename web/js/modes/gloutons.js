// Les gloutons : chacun nourrit son monstre jusqu'à dix pile, et bourre celui des autres jusqu'à l'indigestion.
import { T, COL, SLOT, text, shade } from '../core/theme.js';
import { clamp, ease, lerp, mix, rng } from '../core/util.js';
import { box, dot, line } from '../core/mini.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P } from '../core/art.js';

const SECS = 80, COURSE = 22, LATE = SECS - 15, NEAR = .34, FAR = .62, SHUT = 1.1, REST = 4.5, SICK = 1.6, PAY = [0, 3, 3, 5, 8, 12, 16, 21, 26, 32], SPILL = 4, CROWN = 7, TAU = Math.PI * 2, hyp = Math.hypot;
/** Les plats tirés au sort : chacun change ce qu'on a en main ou ce qu'on a le droit de faire. */
const DISH = { base: { goal: 10 }, faim: { goal: 15, say: 'Grosse faim : quinze pile' }, miettes: { goal: 10, say: 'Des miettes, de un à trois' }, piment: { goal: 10, say: 'Piments à volonté' }, bouche: { goal: 10, say: 'Impossible de fermer la bouche' }, dore: { goal: 10, say: 'Fruits dorés à volonté' } };
const menu = seed => ['base', ...rng(mix(seed, 7841)).shuffle(['faim', 'miettes', 'piment', 'bouche', 'dore']).slice(0, 2)], courseAt = t => clamp(Math.floor(t / COURSE), 0, 2);
/** Le n-ième fruit d'un plat, le même pour tous : [valeur, genre], genre 1 doré, 2 piment. */
const fruit = (seed, dish, c, n) => { const r = rng(mix(seed, 7850 + c * 400 + n)), a = r(), b = r(), v = dish === 'miettes' ? 1 + Math.floor(a * 3) : dish === 'faim' ? 2 + Math.floor(a * 6) : 1 + Math.floor(a * a * .35 * 6 + a * .65 * 6); return [v, b < (dish === 'piment' ? .26 : .07) ? 2 : b > (dish === 'dore' ? .6 : .9) ? 1 : 0]; };

const server = s => {
  const M = {}, H = {}, N = {}, menus = menu(s.seed); let c = 0; const dish = () => menus[c], goal = () => DISH[dish()].goal, sec = () => s.now() / 1000;
  const next = i => { const f = fruit(s.seed, dish(), c, N[i]++), l = (H[i] ?? []).filter(Boolean); if (f[1] === 2 && l.filter(o => o[1] === 2).length >= (dish() === 'piment' ? 2 : 1)) f[1] = 0; if (f[1] !== 2 && !l.some(o => o[0] < 4 && o[1] !== 2)) f[0] = 1 + (f[0] - 1) % 3; return f; }, deal = i => { H[i] = []; for (let k = 0; k < 3; k++) H[i][k] = next(i); };
  const wipe = m => { m.sum = m.n = m.gold = 0; }, top = () => { const l = s.alive().sort((a, b) => s.score[b] - s.score[a]); return l.length > 1 && s.score[l[0]] > s.score[l[1]] ? l[0] : null; };
  /** Un fruit arrive devant la bouche de o ; by l'a envoyé. */
  const land = (o, by, f, back) => {
    const m = M[o], n = sec(); if (!m || !s.alive().includes(o)) return; const [v, k] = f, x2 = s.t() > LATE ? 2 : 1; if (m.sick > n) return s.all({ e: [o, by, 'raté', m.sum, m.n, 0] });
    if (m.shut > n) { if (back || by === o || !M[by]) return s.all({ e: [o, by, 'raté', m.sum, m.n, 0] }); s.all({ e: [o, by, 'renvoi', m.sum, m.n, 0], f: [o, -1, by, v, k] }); s.after(FAR, () => land(by, o, f, true)); return; }
    if (k === 2) { const had = m.sum; wipe(m); return s.all({ e: [o, by, 'piment', 0, 0, had] }); }
    m.sum += v; m.n++; if (k) m.gold++; if (m.sum < goal()) return s.all({ e: [o, by, 'miam', m.sum, m.n, 0] });
    if (m.sum === goal()) { const p = (PAY[Math.min(9, m.n)] + m.gold * 3) * x2, q = m.n; wipe(m); s.add(o, p); return s.all({ e: [o, by, 'rot', 0, q, p] }); }
    const sum = m.sum, p = by === o ? 0 : (o === top() ? CROWN : SPILL) * x2; wipe(m); m.sick = n + SICK; if (p) s.add(by, p); s.all({ e: [o, by, 'trop', 0, sum, p] });
  };
  return {
    init() { for (const i of s.ids) { M[i] = { sum: 0, n: 0, gold: 0, shut: 0, rest: 0, sick: 0 }; N[i] = 0; deal(i); } s.all({ c: 0, h: H }); },
    on(i, d) {
      const m = M[i], n = sec(); if (!m || !s.alive().includes(i) || s.t() < 0 || s.t() > SECS) return; if (d.x) { if (dish() === 'bouche' || m.rest > n || m.sick > n) return; m.shut = n + SHUT; m.rest = n + REST; return s.all({ x: i }); }
      const k = d.k, o = d.o, f = H[i][k]; if (!f || !M[o] || !s.alive().includes(o) || (m.last ?? 0) > n) return; m.last = n + .1; H[i][k] = null; const g = H[i][k] = next(i); s.all({ f: [i, k, o, f[0], f[1], g[0], g[1]] }); s.after(o === i ? NEAR : FAR, () => land(o, i, f));
    },
    tick(t) { const k = courseAt(t); if (k === c || k < 0) return; c = k; for (const i of s.ids) { N[i] = 0; wipe(M[i]); deal(i); } s.all({ c, h: H }); },
  };
};

/** Le robot remplit son monstre avec de petits fruits, et garde les gros pour les ventres presque pleins. */
const bot = b => {
  const menus = menu(b.seed), B = Object.fromEntries(b.ids.map(i => [i, { sum: 0, n: 0, sick: 0, shut: 0 }])); let c = 0, h = [], wt = 0, rest = 0, inn = 0; const lv = b.level, r = b.rng, S = Object.fromEntries(b.ids.map(i => [i, 0]));
  return {
    on(_, d) {
      const t = b.t(); if (d.c !== undefined) { c = d.c; h = d.h[b.id].map(f => [...f]); for (const i of b.ids) Object.assign(B[i], { sum: 0, n: 0 }); wt = Math.max(0, t) + .8 + r(); } if (d.x !== undefined) B[d.x].shut = t + SHUT;
      if (d.f) { const [i, k, o, , p, v, q] = d.f; if (i === b.id && k >= 0) h[k] = [v, q]; if (o === b.id && i !== b.id && p !== undefined && B[o].sum + d.f[3] > DISH[menus[c]].goal && r() < lv * .55) inn = t + lerp(.45, .2, lv); } if (d.e) { const [o, by, k, sum, n, p] = d.e; if (k === 'rot') S[o] += p; if (k === 'trop') S[by] += p; B[o].sum = sum; B[o].n = k === 'miam' ? n : k === 'renvoi' || k === 'raté' ? B[o].n : 0; if (k === 'trop') B[o].sick = t + SICK; }
    },
    tick(t) {
      if (!b.live() || t < 0) return; if (inn && t > inn) { inn = 0; if (t > rest) { rest = t + REST; b.send({ x: 1 }); } } if (t < wt || h.length < 3) return; wt = t + lerp(2, .72, lv) * (.7 + r() * .7); const G = DISH[menus[c]].goal, me = B[b.id], L = []; const best = Math.max(...Object.values(S));
      h.forEach(([v, k], j) => {
        if (me.sick < t) { const u = me.sum + v; if (k === 2) L.push([me.sum > G - 2 ? 1 : -4, j, b.id]); else if (u === G) L.push([PAY[Math.min(9, me.n + 1)] + 3 + k * 3, j, b.id]); else if (u < G) L.push([2.2 - v * .25 + k * 2 + (h.some((f, i) => i !== j && f[1] !== 2 && f[0] === G - u) ? 3 : 0) - (u > G - 3 ? .8 : 0), j, b.id]); }
        for (const o of b.foes()) { const m = B[o]; if (m.sick > t || m.shut > t + .3) continue; if (k === 2) L.push([m.n * 1.2 - 2, j, o]); else if (m.sum + v > G) L.push([SPILL + PAY[Math.min(9, m.n)] * .3 + (S[o] === best ? 1.5 : 0), j, o]); else if (v > 5) L.push([-1.5, j, o]); }
      });
      if (!L.length) return; for (const l of L) l[0] += (r() - .5) * lerp(7, 1.2, lv); L.sort((x, y) => y[0] - x[0]); b.send({ k: L[0][1], o: L[0][2] });
    },
  };
};

const HUE = [null, '#C5402D', '#6A5196', '#DE7B34', '#8DB52B', '#4B9AB3', '#E39590', '#2C54A6'];
/** Un fruit et son nombre ; le doré vaut trois points de plus, le piment vide le ventre. */
const food = (c, x, y, s, v, k, a = 0) => {
  c.save(); c.translate(x, y); c.rotate(a); if (k === 2) { c.fillStyle = shade(COL[1], -.3); const chili = o => { c.beginPath(); c.moveTo(-s * .3, -s * .3 + o); c.quadraticCurveTo(-s * .42, s * .34 + o, s * .5, s * .4 + o); c.quadraticCurveTo(s * .3, s * .06 + o, s * .3, -s * .3 + o); c.quadraticCurveTo(0, -s * .52 + o, -s * .3, -s * .3 + o); c.fill(); }; chili(s * .05); c.fillStyle = COL[1]; chili(0); line(c, '#8DB52B', s * .12, [0, -s * .38], [s * .1, -s * .58]); box(c, -s * .24, -s * .44, s * .48, s * .14, s * .07, '#8DB52B'); c.restore(); return; }
  const R = s * (.4 + Math.min(v, 7) * .017), col = k ? '#E8B530' : HUE[v]; line(c, '#7A5233', s * .07, [0, -R * .8], [s * .05, -R * 1.3]); c.save(); c.translate(s * .13, -R * 1.18); c.rotate(-.5); box(c, -s * .08, -s * .05, s * .22, s * .11, s * .055, '#8DB52B'); c.restore(); dot(c, 0, s * .045, R, shade(col, -.32)); dot(c, 0, 0, R, col); if (k) { c.strokeStyle = '#FFF1B8'; c.lineWidth = s * .05; c.beginPath(); c.arc(0, 0, R * .8, 0, 7); c.stroke(); } text(c, String(v), 0, s * .03, s * .5, k || v === 6 || v === 4 ? '#16181D' : '#fff', { w: 800 }); c.restore();
};
/** Un monstre posé en (x, y), haut de s. m : somme, but, bouche ouverte de 0 à 1, regard, malade, bouche fermée. */
const monster = (c, x, y, s, m) => {
  const { slot = 1, sum = 0, goal = 10, n = 0, open = 0, dx = 0, dy = 0, sick = 0, shut = 0, squash = 0, crown = 0, t = 0, dim = 1 } = m, fill = clamp(sum / goal, 0, 1), col = sick ? '#8DB52B' : COL[slot], low = shade(col, -.32), breath = Math.sin(t * 2.6 + slot) * .012, W = s * (.74 + .2 * fill + breath) * (1 + squash * .3), H = s * (.86 + .05 * fill - breath) * (1 - squash * .22), wob = sick ? Math.sin(t * 26) * s * .015 : fill > .75 ? Math.sin(t * 18) * s * .006 : 0; c.save(); c.globalAlpha *= dim; c.translate(x + wob, y);
  for (const q of [-1, 1]) box(c, q * W * .24 - s * .09, -s * .09, s * .18, s * .11, s * .04, low); const horn = slot % 3; for (const q of [-1, 1]) { if (horn === 0) box(c, q * W * .3 - s * .05, -H - s * .1, s * .1, s * .16, s * .05, low); else if (horn === 1) dot(c, q * W * .33, -H + s * .01, s * .09, low); else { c.fillStyle = low; c.beginPath(); c.moveTo(q * W * .42, -H + s * .1); c.lineTo(q * W * .4, -H - s * .11); c.lineTo(q * W * .18, -H + s * .02); c.fill(); } }
  box(c, -W / 2, -H, W, H - s * .02, s * .2, low); box(c, -W / 2, -H, W, H - s * .06, s * .2, col); const ey = -H * .82, er = s * .088; for (const q of [-1, 1]) { const X = q * s * .15; if (sick) { line(c, '#16181D', s * .03, [X - er * .6, ey - er * .6], [X + er * .6, ey + er * .6]); line(c, '#16181D', s * .03, [X + er * .6, ey - er * .6], [X - er * .6, ey + er * .6]); } else { dot(c, X, ey, er, '#fff'); dot(c, X + dx * er * .42, ey + dy * er * .42, er * .52, '#16181D'); } }
  const my = -H * .665, mw = s * (.3 + .18 * open), mh = s * (.035 + .19 * open); if (shut) { for (const q of [-1, 1]) box(c, q * s * .13 - s * .115, my - s * .02, s * .23, s * .15, s * .06, low); line(c, '#16181D', s * .025, [-s * .02, my + s * .01], [-s * .02, my + s * .1]); } else { box(c, -mw / 2, my, mw, mh, Math.min(mh / 2, s * .07), '#16181D'); if (open > .25) { for (const q of [-1, 1]) box(c, q * mw * .24 - s * .04, my, s * .08, s * .07 * open, s * .015, '#fff'); box(c, -mw * .28, my + mh * .68, mw * .56, mh * .26, mh * .12, COL[4]); } }
  const by = -H * .235, bw = W * .62, bh = s * .3; { box(c, -bw / 2, by - bh / 2, bw, bh, s * .1, '#F4F6F9'); if (fill > 0) { c.save(); c.beginPath(); c.roundRect(-bw / 2, by - bh / 2, bw, bh, s * .1); c.clip(); const h = bh * fill, Y = by + bh / 2 - h; box(c, -bw / 2, Y, bw, h, 0, fill > .69 ? '#F0A98C' : '#F3D27C'); c.restore(); } text(c, String(sum), 0, by - (n ? s * .025 : 0), s * .235, '#16181D', { w: 800 }); for (let i = 0; i < Math.min(8, n); i++) dot(c, (i - (Math.min(8, n) - 1) / 2) * s * .055, by + bh * .36, s * .017, COL[1]); }
  if (crown) { c.fillStyle = '#E4AF33'; const X = 0, Y = -H - s * .02, z = s * .13; c.beginPath(); c.moveTo(X - z, Y); c.lineTo(X - z * 1.1, Y - z * 1.1); c.lineTo(X - z * .45, Y - z * .55); c.lineTo(X, Y - z * 1.35); c.lineTo(X + z * .45, Y - z * .55); c.lineTo(X + z * 1.1, Y - z * 1.1); c.lineTo(X + z, Y); c.fill(); } c.restore();
};

class Feast {
  constructor(g) { this.g = g; this.M = Object.fromEntries(g.ids.map(i => [i, { sum: 0, n: 0, open: 0, squash: 0, dx: 0, dy: 0, sick: -9, shut: -9 }])); this.hand = []; this.fly = []; this.spew = []; this.c = 0; this.menu = menu(g.seed); this.rest = -9; this.hold = null; }
  get dish() { return this.menu[this.c]; } get goal() { return DISH[this.dish].goal; }
  now() { return performance.now() / 1000; }
  /** Où sont les monstres : les autres en haut, le mien en bas ; en largeur, le mien à droite. */
  spot(i) {
    const g = this.g, A = g.area, foes = g.others, land = A.w > A.h * 1.15, me = i === g.id; if (me) return land ? { x: A.x + A.w * .8, y: A.y + A.h - 92, s: Math.min(A.h - 126, A.w * .3, 210) } : { x: A.x + A.w / 2, y: A.y + A.h - 104, s: Math.min(A.w * .46, A.h * .33, 230) };
    const k = foes.indexOf(i), n = foes.length, B = land ? { x: A.x + 6, y: A.y + 14, w: A.w * .58, h: A.h - 14 } : { x: A.x + 6, y: A.y + 34, w: A.w - 12, h: A.h - 104 - Math.min(A.w * .46, A.h * .33, 230) * 1.22 - 34 }, rows = n > 3 ? 2 : 1, up = rows > 1 ? Math.ceil(n / 2) : n, row = k < up ? 0 : 1, cols = row ? n - up : up, q = row ? k - up : k, h = B.h / rows, w = B.w / Math.max(cols, rows > 1 ? up : cols), s = Math.min(w * .86, h - 40, 170); return { x: B.x + B.w / 2 + (q - (cols - 1) / 2) * w, y: B.y + h * (row + 1) - 24 - Math.max(0, (h - s - 40) / 2), s };
  }
  mouth(i) { const p = this.spot(i); return { x: p.x, y: p.y - p.s * .52, s: p.s }; }
  plate(k) { const A = this.g.area, land = A.w > A.h * 1.15, w = land ? Math.min(A.w * .38 / 3, 96) : Math.min(A.w / 3.4, 116), cx = land ? A.x + A.w * .8 : A.x + A.w / 2; return { x: cx + (k - 1) * w, y: A.y + A.h - (land ? 38 : 46), s: Math.min(w * .74, land ? 58 : 72) }; }
  on(f, d) {
    const g = this.g, n = this.now(), M = this.M; if (d.c !== undefined) { this.c = d.c; const h = d.h[g.id]; if (h) this.hand = h.map((f, i) => ({ v: f[0], k: f[1], t: n + i * .06 })); this.hold = null; for (const i of g.ids) Object.assign(M[i], { sum: 0, n: 0, ate: [] }); if (d.c) { this.sayT = n; g.sfx('go', { vol: .5 }); if (g.plays) g.buzz('heavy'); } }
    if (d.x !== undefined) { M[d.x].shut = n; const p = this.mouth(d.x); g.fx.ring(p.x, p.y, p.s * .5, SLOT[d.x]); g.sfx('tap', { vol: d.x === g.id ? .8 : .3, rate: .7 }); }
    if (d.f) { const [i, k, o, v, q, nv, nk] = d.f; if (i === g.id && k >= 0) { this.hand[k] = { v: nv, k: nk, t: n + .12 }; } const a = i === g.id && k >= 0 ? this.gone ?? this.plate(k) : this.mouth(i), from = { x: a.x, y: a.y }; this.gone = null; this.fly.push({ a: from, i, o, v, k: q, t: n, d: i === o ? NEAR : FAR }); g.sfx('swish', { vol: i === g.id || o === g.id ? .6 : .2, rate: 1.2 - v * .05 }); if (o === g.id && i !== g.id) { g.sfx('warn', { vol: .35 }); if (g.plays) g.buzz('tick'); } }
    if (d.e) this.eat(d.e, n);
  }
  eat([o, by, k, sum, m, p], n) {
    const g = this.g, e = this.M[o], q = this.mouth(o), mine = o === g.id, vol = mine || by === g.id ? 1 : .35, at = this.fly.findIndex(f => f.o === o && f.i === by), f = at < 0 ? null : this.fly.splice(at, 1)[0]; if (k === 'raté') { g.sfx('drop', { vol: .3 * vol }); return; } if (k === 'renvoi') { g.sfx('hit', { vol: .7 * vol, rate: 1.3 }); g.fx.text(q.x, q.y - q.s * .5, 'Renvoyé', { size: 20, color: T.ink }); return; }
    const ate = e.ate ?? []; e.ate = k === 'miam' ? [...ate, f ? [f.v, f.k] : [1, 0]] : []; e.sum = sum; e.n = k === 'miam' ? m : 0; e.squash = 1; e.chew = n;
    if (k === 'miam') { g.sfx('pop', { vol: .6 * vol, rate: .8 + sum * .05 }); if (mine) { g.note(m * 2, { vol: .6 }); g.buzz('tick'); } }
    if (k === 'piment') { e.fire = n; g.sfx('boom', { vol: .4 * vol }); g.fx.burst(q.x, q.y, 7, 22, 330, 9); g.fx.burst(q.x, q.y, 1, 14, 260, 8); if (mine) { g.fx.shake(7); g.buzz('twice'); } }
    if (k === 'rot') { e.burp = n; g.sfx('drop', { vol: .8 * vol, rate: .55 }); g.fx.ring(q.x, q.y, q.s * .9, SLOT[o]); g.fx.text(q.x, q.y - q.s * .62, by === o ? `+${p}` : `Merci, +${p}`, { size: clamp(22 + p * .8, 22, 44), color: T.ink }); g.fx.burst(q.x, q.y, SLOT[o], 8 + m * 3, 260, 8); if (mine) { chord(2, 4 + m, .8); g.buzz('heavy'); if (p > 11) g.fx.shake(8); } }
    if (k === 'trop') { e.sick = n; g.sfx('splash', { vol: .8 * vol }); this.spew.push({ x: q.x, y: q.y - q.s * .02, s: q.s, t: n, l: [...ate, f ? [f.v, f.k] : [3, 0]].slice(-7), w: o % 2 ? 1 : -1 }); g.fx.text(q.x, q.y - q.s * .62, `${m}, trop`, { size: 22, color: COL[1] }); if (p) { const a = this.mouth(by); g.fx.fly(q.x, q.y, a.x, a.y, SLOT[by], 5, 14); g.fx.text(a.x, a.y - a.s * .5, `+${p}`, { size: 26, color: T.ink }); if (by === g.id) { chord(1, 6, .7); g.buzz('heavy'); } } if (mine) { g.fx.shake(12); g.buzz('fall'); } }
  }
  send(k, o) { const g = this.g, h = this.hand[k]; if (!h || h.sent && this.now() - h.sent < 1.2) return; h.sent = this.now(); g.send({ k, o }); }
  /** Le monstre visé : celui sous le doigt, sinon celui vers qui on lance. */
  target(p) { const H = this.hold, l = [this.g.id, ...this.g.foes()]; for (const i of l) { const q = this.mouth(i); if (hyp(p.x - q.x, (p.y - q.y) * .9) < q.s * .58) return i; } const x = p.x - H.x, y = p.y - H.y, d = hyp(x, y); if (d < 16) return null; let best = null, top = .82; for (const i of l) { const q = this.mouth(i), X = q.x - H.x, Y = q.y - H.y, k = (x * X + y * Y) / d / (hyp(X, Y) || 1); if (k > top) { top = k; best = i; } } return best; }
  down(p) {
    if (this.hold) return; let k = -1, d = 62; for (let i = 0; i < 3; i++) { const q = this.plate(i), e = hyp(p.x - q.x, p.y - q.y); if (e < d && this.hand[i]) { d = e; k = i; } } if (k >= 0) { this.hold = { k, id: p.id, x: p.x, y: p.y, px: p.x, py: p.y, t: this.now() }; this.g.sfx('pick', { vol: .4 }); this.g.buzz('tick'); return; }
    const q = this.mouth(this.g.id); if (hyp(p.x - q.x, p.y - q.y) < q.s * .6) this.shutUp();
  }
  shutUp() { const n = this.now(); if (this.dish === 'bouche' || n - this.rest < REST || n - this.M[this.g.id].sick < SICK) return; this.rest = n; this.g.send({ x: 1 }); }
  move(p) { const H = this.hold; if (H && H.id === p.id) { H.px = p.x; H.py = p.y; } }
  up(p) { const H = this.hold; if (!H || H.id !== p.id) return; H.px = p.x; H.py = p.y; const o = hyp(p.x - H.x, p.y - H.y) < 16 ? this.g.id : this.target(p); this.hold = null; if (o === null) return; this.gone = { x: p.x, y: p.y }; this.send(H.k, o); }
  cancel() { this.hold = null; }
  key(e) { const k = '123'.indexOf(e.key); if (k >= 0) this.send(k, this.g.id); else if (e.key === ' ') this.shutUp(); }
  draw(c, dt, t) {
    const g = this.g, n = this.now(), A = g.area, H = this.hold, aim = H ? this.target({ x: H.px, y: H.py }) : null, l = g.ids.filter(i => !g.outs.includes(i)).sort((a, b) => g.scores[b] - g.scores[a]), lead = l.length > 1 && g.scores[l[0]] > g.scores[l[1]] ? l[0] : null; if (this.pilot) this.play(t, n);
    for (const i of [...g.others, ...(g.plays ? [g.id] : [])]) {
      const m = this.M[i], p = this.spot(i), q = this.mouth(i), out = g.outs.includes(i), sick = n - m.sick < SICK, shut = n - m.shut < SHUT, inn = this.fly.filter(f => f.o === i), near = inn.length ? Math.max(...inn.map(f => clamp((n - f.t) / f.d, 0, 1))) : 0; let want = inn.length && !shut ? .35 + near * .65 : aim === i ? .8 : n - (m.burp ?? -9) < .5 ? .9 : n - (m.fire ?? -9) < .5 ? 1 : n - (m.chew ?? -9) < .4 ? .2 + .2 * Math.sin(n * 40) : 0; if (sick) want = .5; m.open += (want - m.open) * Math.min(1, dt * 18); m.squash *= Math.exp(-dt * 9); const see = H && aim === i ? { x: H.px, y: H.py } : inn[0] ? this.pos(inn[0], n) : null, d = see ? hyp(see.x - q.x, see.y - q.y) || 1 : 1; m.dx += ((see ? (see.x - q.x) / d : Math.sin(n * .7 + i) * .5) - m.dx) * Math.min(1, dt * 10); m.dy += ((see ? (see.y - q.y) / d : .2) - m.dy) * Math.min(1, dt * 10);
      if (aim === i) { c.strokeStyle = T.ink; c.lineWidth = 3; c.setLineDash([7, 7]); c.lineDashOffset = -n * 24; c.beginPath(); c.ellipse(p.x, p.y + p.s * .02, p.s * .52, p.s * .12, 0, 0, 7); c.stroke(); c.setLineDash([]); } c.globalAlpha = .1; c.fillStyle = '#000'; c.beginPath(); c.ellipse(p.x, p.y + p.s * .02, p.s * .46, p.s * .08, 0, 0, 7); c.fill(); c.globalAlpha = 1;
      monster(c, p.x, p.y, p.s, { ...m, slot: SLOT[i], goal: this.goal, sick, shut, t: n, crown: i === lead, dim: out ? .3 : 1 }); if (i !== g.id) text(c, g.name(i), p.x, p.y + 15, 13, T.sub, { w: 600, max: p.s * 1.1 });
      else if (this.dish !== 'bouche') { const k = clamp((n - this.rest) / REST, 0, 1); if (k < 1) { const w = p.s * .5; box(c, p.x - w / 2, p.y + 8, w, 5, 2.5, T.cell); box(c, p.x - w / 2, p.y + 8, w * k, 5, 2.5, g.color(i)); } }
      if (i === g.id && inn.some(f => f.i !== i)) { const z = 1 + Math.sin(n * 22) * .12; text(c, '!', p.x + p.s * .58, p.y - p.s * .7, 40 * z, COL[1], { w: 800 }); }
    }
    this.fly = this.fly.filter(f => n - f.t < f.d + .35); for (const f of this.fly) { const p = this.pos(f, n), u = clamp((n - f.t) / f.d, 0, 1); if (u >= 1) continue; food(c, p.x, p.y, p.s, f.v, f.k, u * 5 * (f.i % 2 ? 1 : -1)); }
    // Ce qu'un ventre trop plein rend : les fruits avalés, l'un après l'autre
    this.spew = this.spew.filter(e => n - e.t < 1.7); for (const e of this.spew) { for (let i = 0; i < 16; i++) { const u = (n - e.t - i * .02) / .9; if (u <= 0 || u >= 1) continue; const a = -1.57 + (i * .618 % 1 - .5) * 2.2, v = e.s * (.7 + i * .37 % 1 * .7), z = e.s * .07 * (1 - u); box(c, e.x + Math.cos(a) * v * u - z / 2, e.y + Math.sin(a) * v * u + e.s * 1.5 * u * u, z, z, z * .2, '#8DB52B'); } e.l.forEach(([v, k], i) => { const u = (n - e.t - i * .07) / 1; if (u <= 0 || u >= 1) return; const a = e.w * (.25 + i * .22) * (i % 2 ? -1 : 1); c.globalAlpha = u > .8 ? (1 - u) * 5 : 1; food(c, e.x + a * e.s * 1.5 * u, e.y - e.s * 1.7 * u + e.s * 2.6 * u * u, e.s * .26, v, k, u * 7 * a); c.globalAlpha = 1; }); }
    if (g.plays) for (let k = 0; k < 3; k++) { const q = this.plate(k), h = this.hand[k], on = H?.k === k; c.fillStyle = T.cell; c.beginPath(); c.ellipse(q.x, q.y + q.s * .34, q.s * .62, q.s * .2, 0, 0, 7); c.fill(); if (!h || h.sent && n - h.sent < 1.2) continue; const z = ease.back(clamp((n - h.t) / .22, 0, 1)); if (!on) food(c, q.x, q.y, q.s * z, h.v, h.k); }
    if (H && this.hand[H.k]) food(c, H.px, H.py - 34, this.plate(0).s * 1.12, this.hand[H.k].v, this.hand[H.k].k, Math.sin(n * 9) * .08);
    const note = n - (this.sayT ?? -9), late = t > LATE, y = A.y + 8; if (late && !this.rush) { this.rush = n; g.sfx('go', { vol: .5 }); } const s = late && n - this.rush < 2.6 ? 'Tout compte double' : note < 3.4 ? DISH[this.dish].say : null; if (s) { const k = late ? n - this.rush : note, z = ease.back(clamp(k / .25, 0, 1)); c.font = '800 19px Lexend, sans-serif'; const w = Math.min(A.w - 24, c.measureText(s).width + 34); box(c, A.x + A.w / 2 - w / 2 * z, y, w * z, 38, 12, late ? COL[1] : T.ink); if (z > .8) text(c, s, A.x + A.w / 2, y + 20, 19, late ? '#fff' : T.bg, { w: 800, max: w - 24 }); }
    else { const w = late ? 122 : 92; box(c, A.x + A.w / 2 - w / 2, y - 2, w, 30, 9, this.goal === 10 ? T.cell : T.ink); text(c, late ? `Vise ${this.goal}, x2` : `Vise ${this.goal}`, A.x + A.w / 2, y + 14, 17, this.goal === 10 ? T.ink : T.bg, { w: 800 }); }
    if (g.live() && t > .3 && t < 8 && !this.fed) { const p = this.spot(g.id); text(c, 'Lance-lui des fruits : dix pile', A.x + A.w / 2, p.y - p.s * 1.13, 17, T.ink, { w: 700, max: A.w * .8 }); } if (this.M[g.id]?.n) this.fed = true;
  }
  pos(f, n) { const u = clamp((n - f.t) / f.d, 0, 1), b = this.mouth(f.o), y = b.y, up = f.i === f.o ? 26 : 70, s = this.plate(0).s; return { x: lerp(f.a.x, b.x, u), y: lerp(f.a.y, y, u) - Math.sin(u * Math.PI) * up, s: lerp(f.i === this.g.id ? s : this.mouth(f.i).s * .34, Math.min(s, b.s * .34), u) }; }
  /** Pour les essais : joue tout seul. */
  play(t, n) { const g = this.g; if (t < 0 || !g.live()) return; this.rob ??= bot({ id: g.id, ids: g.ids, level: .6, rng: rng(5), seed: g.seed, t: () => g.t(), live: () => true, foes: () => g.foes(), send: d => d.x ? this.shutUp() : this.send(d.k, d.o) }); if (this.fedC !== this.c && this.hand.length) { this.fedC = this.c; this.rob.on(0, { c: this.c, h: { [g.id]: this.hand.map(h => [h.v, h.k]) } }); const on = this.on.bind(this); if (!this.tap) { this.tap = 1; this.on = (f, d) => { on(f, d); this.rob.on(f, d); }; } } this.rob.tick(t); }
}
const demo = [7, (c, t) => {
  const A = { slot: 1, t, goal: 10 }, B = { slot: 2, t, goal: 10 }, F = [[.5, 3, 0], [1.4, 5, 0], [2.4, 2, 0], [4.1, 6, 1]], eat = (m, v, a, n) => { m.sum = (m.sum ?? 0) + v; m.n = n; m.squash = Math.exp(-(t - a) * 8); }, D = .55; B.sum = 8; B.n = 3; F.forEach(([a, v, o], i) => { const e = a + D, m = o ? B : A; if (t > a - .1 && t < e) m.open = clamp((t - a + .1) * 4, 0, 1); if (t >= e) eat(m, v, e, o ? 4 : i + 1); }); const burp = t > 2.95; if (burp) { A.sum = 0; A.n = 0; if (t < 3.6) A.open = 1; } const sick = t > 4.65; if (sick) { B.sum = 0; B.n = 0; B.sick = t < 6.3; B.open = .5; }
  A.dx = t > 3.9 && t < 4.7 ? .9 : 0; A.dy = t < 3 ? .9 : 0; B.dx = -.9; monster(c, 30, 74, 50, A); monster(c, 76, 56, 38, B); F.forEach(([a, v, o], i) => { const u = (t - a) / D, X = 20 + i % 3 * 26; if (u >= 1) return; const k = clamp(u, 0, 1), to = o ? [76, 38] : [30, 48], x0 = i === 3 ? 20 : X; if (i === 3 && t < .9) return; food(c, lerp(x0, to[0], k), lerp(88, to[1], k) - Math.sin(k * Math.PI) * 10, 18 - k * 4, v, 0, k * 4); });
  if (burp && t < 4) { const k = ease.back(clamp((t - 2.95) / .25, 0, 1)); text(c, '+5', 30, 16, 17 * k, T.ink, { w: 800 }); } if (sick && t < 6) { for (let i = 0; i < 9; i++) { const u = clamp((t - 4.65) / .8, 0, 1), a = -2.6 + i * .27; if (u < 1) box(c, 76 + Math.cos(a) * 30 * u, 36 + Math.sin(a) * 24 * u + u * u * 34, 4 * (1 - u * .5), 4 * (1 - u * .5), 1, i % 2 ? '#8DB52B' : COL[6]); } text(c, '14', 76, 13, 13, COL[1], { w: 800 }); }
}];
export const gloutons = {
  id: 'gloutons', name: 'Les gloutons', cat: 'calcul', secs: SECS, referee: true, trio: true, rule: 'Lance des fruits à ton monstre : à dix pile, il rote et tu marques.',
  how: 'Touche un fruit pour le donner à ton monstre, ou lance-le vers celui d\'un autre. Dix pile en deux fruits vaut trois points, en trois cinq, en quatre huit, en cinq douze. Au-delà de dix, le monstre est malade : si c\'est toi qui as gavé celui d\'un autre, tu gagnes quatre points, sept si c\'est le premier. Touche ton monstre pour lui fermer la bouche un instant, et le fruit repart d\'où il vient. Le piment vide le ventre, le fruit doré vaut trois points de plus. Trois plats se suivent, chacun avec sa surprise, et la fin compte double.',
  art: Q(3, 4.500, 18, 'V', 4.5) + O(8.6, 9, 2, 'W') + O(15.4, 9, 2, 'W') + P('M6.500 13H17.500V15.500A4 4 0 0 1 13.500 19.500H10.500A4 4 0 0 1 6.500 15.500Z', 'K') + O(12, 16.500, 2.3, 'O'),
  demo, server, client: g => new Feast(g), bot,
};
