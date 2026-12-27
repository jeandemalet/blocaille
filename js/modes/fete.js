// Jeux de fête : tout le monde devant la même chose, et l'hôte arbitre.
import { T, COL, SLOT, block, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, inRect } from '../core/util.js';
import { box, dot, line, now, since, born, key, hint } from '../core/kit.js';
import { eyes, k01, tip } from '../core/mini.js';
import { turns, glance, bk } from '../core/turns.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const TAU = Math.PI * 2, WOOD = '#B98A5E';
/** Un bloc à deux yeux, posé sur ses pieds en (x, y). */
const lad = (c, x, y, s, col, { dx = 0, dy = 0, run = 0, t = 0, shut = false, rot = 0 } = {}) => { const h = run ? Math.abs(Math.sin(t * 16)) * s * .14 * run : 0; c.save(); c.translate(x, y - h); if (rot) c.rotate(rot); for (const q of [-1, 1]) box(c, q * s * .24 - s * .12, -s * .16 + (run ? Math.sin(t * 16 + q * 1.6) * s * .1 : 0), s * .24, s * .2, s * .07, shade(COL[col], -.35)); bk(c, -s / 2, -s * 1.08, s, col); eyes(c, dx * s * .1, -s * .62, s * .17, dx, dy, shut); c.restore(); };
/** Points par ordre d'arrivée. */
const prize = (n, i) => Math.max(0, n - i);

/* ---------- Taupes ---------- */
const HOLES = 12, FUR = '#8C6A54';
const mole = (c, x, y, r, k, up, t, hit) => { // trou en (x, y), up de 0 à 1
  c.fillStyle = T.dark ? '#0C0E11' : '#B9A08A'; c.beginPath(); c.ellipse(x, y, r * 1.12, r * .42, 0, 0, 7); c.fill(); c.fillStyle = T.dark ? '#060708' : '#5B4537'; c.beginPath(); c.ellipse(x, y + r * .04, r * .96, r * .32, 0, 0, 7); c.fill();
  if (up > .01) {
    c.save(); c.beginPath(); c.rect(x - r * 1.6, y - r * 3, r * 3.2, r * 3); c.ellipse(x, y + r * .04, r * .96, r * .32, 0, 0, Math.PI); c.clip(); const Y = y + r * 1.75 - up * r * 1.6, sq = hit ? .72 : 1; c.translate(x, Y); c.scale(1 / sq ** .5, sq);
    if (k === 3) { dot(c, 0, -r * .5, r * .78, '#16181D'); c.strokeStyle = COL[1]; c.lineWidth = r * .12; c.beginPath(); c.arc(0, -r * .5, r * .72, 0, 7); c.stroke(); line(c, T.sub, r * .15, [r * .3, -r * 1.2], [r * .55, -r * 1.5]); dot(c, r * .58, -r * 1.58, r * (.17 + Math.sin(t * 40) * .05), COL[3]); eyes(c, 0, -r * .55, r * .2, 0, .5); }
    else { const f = k === 2 ? COL[3] : FUR; c.fillStyle = shade(f, -.2); c.beginPath(); c.roundRect(-r * .74, -r * 1.34, r * 1.48, r * 3, r * .72); c.fill(); c.fillStyle = f; c.beginPath(); c.roundRect(-r * .74, -r * 1.34, r * 1.36, r * 3, r * .7); c.fill(); if (hit) for (const q of [-1, 1]) { line(c, '#16181D', r * .09, [q * r * .3 - r * .13, -r * .88], [q * r * .3 + r * .13, -r * .62]); line(c, '#16181D', r * .09, [q * r * .3 + r * .13, -r * .88], [q * r * .3 - r * .13, -r * .62]); } else eyes(c, 0, -r * .76, r * .24, 0, .3, Math.sin(t * 2.1 + x) > .97); c.fillStyle = '#E39590'; c.beginPath(); c.ellipse(0, -r * .42, r * .2, r * .14, 0, 0, 7); c.fill(); if (k === 2) { c.fillStyle = '#fff'; c.globalAlpha *= .5; c.beginPath(); c.ellipse(-r * .4, -r * 1.08, r * .16, r * .08, -.6, 0, 7); c.fill(); } }
    c.restore();
  }
  c.strokeStyle = T.dark ? '#2B2F37' : '#CDB59F'; c.lineWidth = r * .16; c.beginPath(); c.ellipse(x, y + r * .04, r * 1.04, r * .37, 0, .12, Math.PI - .12); c.stroke();
};
const maillet = (c, x, y, r, col, k) => { c.save(); c.translate(x + r * 1.15, y - r * .5); c.rotate(lerp(.9, -.35, ease.out(Math.min(1, k * 2.4)))); box(c, -r * 1.7, -r * .12, r * 1.9, r * .24, r * .1, WOOD); box(c, -r * 2.05, -r * .5, r * .72, r, r * .16, shade(COL[col], -.25)); box(c, -r * 2.05, -r * .5, r * .56, r, r * .14, COL[col]); c.restore(); };
export const taupes = {
  id: 'taupes', name: 'Taupes', rule: 'Tape les taupes avant les autres. Jamais les bombes.', secs: 45, referee: true, cat: 'adresse', trio: true,
  how: 'Le même terrain pour tous : chaque taupe est au premier qui la touche. Un point, trois pour les dorées, qui restent moins longtemps. Une bombe coûte trois points. Taper à côté te bloque un instant.',
  art: P('M5 19V11A7 7 0 0 1 19 11V19Z', 'O') + O(9.300, 10.500, 1.500, 'K') + O(14.700, 10.500, 1.500, 'K') + O(12, 14, 1.600, 'P') + L('M2.500 20.500H21.500', 'K', 3),
  demo: [4.8, (c, t) => { const l = [[0, .2, 1], [4, .9, 1], [2, 1.7, 2], [3, 2.4, 3], [5, 3, 1], [1, 3.6, 1]]; for (let i = 0; i < 6; i++) { const x = 20 + i % 3 * 30, y = 48 + (i / 3 | 0) * 38, m = l.find(m => m[0] === i && t > m[1] && t < m[1] + 1.3), q = m ? t - m[1] : 0, h = m && m[2] !== 3 ? .62 : 9; mole(c, x, y, 11, m?.[2], m ? ease.out(Math.min(1, q / .16)) * (q > h ? 1 - k01(q, h + .12, h + .4) : 1 - k01(q, 1.1, 1.3)) : 0, t, q > h); if (m && q > h - .12 && q < h + .3) maillet(c, x, y - 12, 9, i % 2 ? 2 : 1, (q - h + .12) / .3); } }],
  server(s) {
    const M = new Map(); let next = .3, no = 0; return {
      tick(t) { const n = s.now(); for (const [i, m] of M) if (n > m.u) M.delete(i); if (t < next) return; const lv = Math.min(1, t / 36), k = 1 + s.rng.int(1 + Math.round(lv * 2.4)); next = t + lerp(.85, .5, lv) * s.rng.range(.7, 1.3); for (let i = 0; i < k; i++) { const free = [...Array(HOLES).keys()].filter(h => !M.has(h)); if (free.length < 4) break; const h = s.rng.pick(free), r = s.rng(), kind = r < .1 ? 2 : r < .24 + lv * .08 ? 3 : 1, d = lerp(1500, 900, lv) * (kind === 2 ? .66 : 1); M.set(h, { no: ++no, k: kind, u: n + d + 330 }); s.all({ m: [no, h, kind, Math.round(n + 80), Math.round(d)] }); } },
      on(id, d) { const m = M.get(d.h); if (!m || m.no !== d.n) return; M.delete(d.h); s.add(id, m.k === 3 ? -3 : m.k === 2 ? 3 : 1); s.all({ w: id, h: d.h, k: m.k }); },
    };
  },
  client: g => new Moles(g),
  bot(b) { const l = []; let busy = 0; return { on(_, d) { if (d.m) { const [n, h, k, at, dur] = d.m, r = 430 + (1 - b.level) * 420 + b.rng() * 520; if (k === 3 ? b.rng() < .1 - b.level * .07 : r < dur && b.rng() < .86) l.push([at + r, h, n]); } if (d.w !== undefined) { const i = l.findIndex(e => e[1] === d.h); if (i >= 0) l.splice(i, 1); } }, tick() { const n = b.now(); if (n < busy) return; const i = l.findIndex(e => n > e[0]); if (i >= 0) { const [, h, no] = l.splice(i, 1)[0]; busy = n + 210; b.send({ h, n: no }); } } }; },
};
class Moles {
  constructor(g) { this.g = g; this.M = new Map(); this.done = []; this.stop = 0; }
  layout() { const A = this.g.area, w = A.w > A.h ? 4 : 3, h = HOLES / w, u = Math.min((A.w - 16) / w, (A.h - 10) / h, 150); this.w = w; this.u = u; this.x = A.x + (A.w - u * w) / 2; this.y = A.y + (A.h - u * h) / 2; this.h = h; }
  at(i) { return [this.x + (i % this.w + .5) * this.u, this.y + ((i / this.w | 0) + .76) * this.u]; }
  on(_, d) {
    const g = this.g; if (d.m) { const [n, h, k, at, dur] = d.m; this.M.set(h, { n, k, at, dur }); if (k === 2) g.sfx('pick', { vol: .4, rate: 1.4 }); }
    if (d.w !== undefined) { const m = this.M.get(d.h), [x, y] = this.at(d.h), mine = d.w === g.id, v = d.k === 3 ? -3 : d.k === 2 ? 3 : 1; if (m) { m.hit = now(); m.by = d.w; } this.done.push({ h: d.h, t: now(), by: d.w }); g.fx.burst(x, y - this.u * .3, d.k === 3 ? 9 : SLOT[d.w], d.k === 3 ? 22 : 8, d.k === 3 ? 380 : 230, 8); if (mine) { g.gain(v, x, y - this.u * .5, { size: 30, color: v < 0 ? COL[1] : undefined }); if (v < 0) { g.sfx('boom'); g.buzz('fall'); g.fx.shake(14); this.stop = now() + 700; } else { this.n = (this.n ?? 0) + 1; g.note(this.n % 10 + (v > 1 ? 5 : 0)); g.buzz('heavy'); } } else if (m?.want) { g.fx.text(x, y - this.u * .5, g.name(d.w), { size: 17, color: g.color(d.w) }); g.sfx('steal', { vol: .4 }); } else g.sfx('tap', { vol: .25, rate: .7 }); }
  }
  down(p) { const { g, u } = this, n = now(); if (n < this.stop) return; const i = Math.floor((p.x - this.x) / u), j = Math.floor((p.y - this.y) / u); if (i < 0 || j < 0 || i >= this.w || j >= this.h) return; const h = j * this.w + i, m = this.M.get(h), q = m ? g.now() - m.at : -1; this.swing = { h, t: n }; if (m && !m.hit && !m.want && q > -20 && q < m.dur + 180) { m.want = n; g.send({ h, n: m.n }); g.sfx('drop', { vol: .5, rate: 1.3 }); } else { this.stop = n + 330; this.miss = { h, t: n }; g.sfx('bad', { vol: .35 }); g.buzz('tick'); } }
  draw(c, dt, t) {
    const { g, u } = this, n = now(), gn = g.now(); box(c, this.x - 6, this.y - 6, u * this.w + 12, u * this.h + 12, 18, T.panel); for (let i = 0; i < HOLES; i++) {
      const [x, y] = this.at(i), m = this.M.get(i), r = u * .3; let up = 0, hit = false; if (m) { const q = gn - m.at; up = ease.out(clamp(q / 130, 0, 1)) * (1 - clamp((q - m.dur) / 150, 0, 1)); if (m.hit) { hit = true; up = Math.max(0, 1 - (n - m.hit - 90) / 220) * Math.max(.4, up); if (n - m.hit > 330) this.M.delete(i); } else if (q > m.dur + 420) this.M.delete(i); } const sh = this.miss?.h === i && n - this.miss.t < 200 ? Math.sin(n / 12) * 3 : 0; mole(c, x + sh, y, r, m?.k, up, t, hit); }
    this.done = this.done.filter(d => n - d.t < 330); for (const d of this.done) { const [x, y] = this.at(d.h); maillet(c, x, y - u * .34, u * .22, SLOT[d.by], (n - d.t) / 330); } const s = this.swing; if (s && n - s.t < 200 && !this.done.some(d => d.h === s.h)) { const [x, y] = this.at(s.h); maillet(c, x, y - u * .34, u * .22, SLOT[g.id], (n - s.t) / 200); }
    if (n < this.stop - 330) { c.globalAlpha = .4; box(c, this.x - 6, this.y - 6, u * this.w + 12, u * this.h + 12, 18, T.bg); c.globalAlpha = 1; }
  }
}

/* ---------- Un, deux, trois, soleil ---------- */
const WORDS = ['Un', 'Deux', 'Trois', 'Soleil !'];
const guard = (c, x, y, s, face, t) => { const k = Math.cos((1 - face) * Math.PI), w = Math.max(.12, Math.abs(k)); c.save(); c.translate(x, y); c.scale(w, 1); for (const q of [-1, 1]) box(c, q * s * .24 - s * .12, -s * .14, s * .24, s * .16, s * .06, shade(COL[6], -.35)); bk(c, -s / 2, -s * 1.08, s, 6); if (k > 0) { eyes(c, 0, -s * .62, s * .18, Math.sin(t * 5), .4); line(c, '#16181D', s * .05, [-s * .36, -s * .9], [-s * .08, -s * .82]); line(c, '#16181D', s * .05, [s * .36, -s * .9], [s * .08, -s * .82]); } c.restore(); };
export const soleil = {
  id: 'soleil', name: 'Soleil', rule: 'Reste appuyé pour avancer. Quand il se retourne, plus personne ne bouge.', secs: 0, referee: true, rounds: true, cat: 'adresse', trio: true,
  how: 'Trois courses. Il compte jusqu\'à trois, jamais au même rythme, puis se retourne. Celui qui bouge encore recule d\'un tiers du terrain. Lâche un peu avant : on glisse. Les premiers arrivés prennent le plus de points.',
  art: O(12, 7, 4.500, 'Y') + L('M12 .800V1M4.500 7H4.700M19.300 7H19.500M6.700 1.700L6.900 1.900M17.300 1.700L17.100 1.900', 'Y', 1.600) + Q(2, 15.500, 6, 'R', 1.300) + Q(16, 13.500, 6, 'B', 1.300) + L('M10 21.500H14', 'K', 2),
  demo: [5, (c, t) => { const red = t > 2.6 && t < 4, f = red ? io(t, 2.6, 2.8) : t >= 4 ? 1 - io(t, 4, 4.2) : 0; box(c, 8, 8, 84, 24, 6, red ? COL[1] : T.cell); guard(c, 50, 30, 17, f, t); line(c, T.line, 1.4, [8, 38], [92, 38]); const y = (a, stop) => 96 - a * Math.min(t, stop) - (t > 4.2 ? a * (t - 4.2) : 0); lad(c, 28, y(11, 2.5), 15, 1, { run: t < 2.5 || t > 4.2 ? 1 : 0, t, dy: -1 }); const b = t < 3 ? 96 - 13 * t : lerp(57, 84, io(t, 3, 3.4)) - Math.max(0, t - 4.2) * 13; lad(c, 72, b, 15, 2, { run: t < 3 || t > 4.2 ? 1 : 0, t, dy: -1, shut: t > 3 && t < 3.8 }); }],
  server(s) {
    const n = s.ids.length, P = {}, MAX = 27; let k = -1, ph = null, old = 0, said = 0, over = 0, rank = [], go = 0; const start = () => { if (++k >= 3) return s.end(.8); rank = []; for (const i of s.ids) P[i] = { x: 0, v: 0, h: 0, off: 0 }; over = s.t() + 42; ph = null; s.all({ k }); go = s.t() + 1.1; };
    const turn = () => { const r = s.rng, a = r() < .3 ? r.range(.22, .34) : r.range(.4, .8), u = [a, a * r.range(.6, 1.5), a * r.range(.5, 1.7)].map(v => clamp(v, .2, 1.05)), at = s.now() + 60; ph = { red: at + (u[0] + u[1] + u[2]) * 1000 }; ph.end = ph.red + r.range(900, 1800); s.all({ go: Math.round(at), u: u.map(v => Math.round(v * 1000)), e: Math.round(ph.end) }); };
    return {
      on(id, d) { if (P[id] && d.h !== undefined) P[id].h = d.h ? 1 : 0; }, tick(t) {
        const dt = Math.min(.1, t - old), now = s.now(); old = t; if (k < 0) return start(); if (k >= 3 || go < 0) return; if (t > go && (!ph || now > ph.end)) turn(); const red = ph && now > ph.red + 210;
        for (const i of s.ids) { const p = P[i]; if (p.done) continue; const on = p.h && t > go && t > p.off; p.v = clamp(p.v + (on ? 70 : -150) * dt, 0, MAX); p.x += p.v * dt; if (red && now < ph.end && p.v > 5) { p.x = Math.max(0, p.x - 33); p.v = 0; p.off = t + 1.1; s.all({ c: i, x: Math.round(p.x) }); } if (p.x >= 100) { p.x = 100; p.done = true; rank.push(i); s.add(i, prize(n, rank.length - 1) + (rank.length === 1 ? 1 : 0)); s.all({ f: i, r: rank.length }); } }
        if (now - said > 66) { said = now; s.all({ p: s.ids.map(i => [Math.round(P[i].x * 10) / 10, Math.round(P[i].v)]) }); } const left = s.alive().filter(i => !P[i].done).length; if (left <= (n > 1 ? 1 : 0) || t > over) { go = -1; s.after(1.9, start); }
      },
    };
  },
  client: g => new Sun(g),
  bot(b) { let ph = null, h = 0, off = 0, on = 0; const set = v => { if (v !== h) { h = v; b.send({ h: v }); } }; return { on(_, d) { if (d.k !== undefined) { ph = null; set(0); } if (d.go) { ph = d; const red = d.go + d.u[0] + d.u[1] + d.u[2]; on = d.go + 120 + b.rng() * 260; const wary = b.rng(); off = wary < .3 + b.level * .3 ? red - 60 - b.rng() * 380 : red + 40 + b.rng() * (190 - b.level * 90); } if (d.c === b.id) on = b.now() + 1200; }, tick() { if (!ph) return; const n = b.now(); set(n > on && n < off ? 1 : 0); } }; },
};
const io = (t, a, b) => ease.io(k01(t, a, b));
class Sun {
  constructor(g) { this.g = g; this.P = Object.fromEntries(g.ids.map(i => [i, { x: 0, X: 0, v: 0, t: 0 }])); this.k = 0; this.ph = null; this.beat = 9; this.h = 0; }
  layout() { const A = this.g.area, w = Math.min(A.w - 12, A.h * 1.5, 760), top = clamp(A.h * .2, 74, 130); this.F = { x: A.x + (A.w - w) / 2, w, y: A.y, h: A.h, top }; }
  hold(v) { if (v === this.h) return; this.h = v; this.g.send({ h: v }); if (v) this.g.buzz('tick'); } down(p) { this.f = p.id; this.hold(1); } up(p) { if (p.id === this.f) this.hold(0); } cancel() { this.hold(0); } key(e) { if (e.key === ' ') this.hold(this.h ? 0 : 1); }
  spot(i) { const { F, g } = this, n = g.ids.length, j = g.ids.indexOf(i), a = F.y + F.top + 34, b = F.y + F.h - 26; return [F.x + (j + .5) * F.w / n, lerp(b, a, clamp(this.P[i].x / 100, 0, 1)), Math.min(F.w / n * .56, (b - a) * .13, 58)]; }
  on(_, d) {
    const g = this.g, n = now(); if (d.k !== undefined) { this.k = d.k; this.ph = null; g.side = `${d.k + 1} sur 3`; for (const i of g.ids) Object.assign(this.P[i], { x: 0, X: 0, v: 0, done: 0, hit: 0 }); g.sfx('swish'); }
    if (d.go) { this.ph = d; this.beat = -1; } if (d.p) d.p.forEach(([x, v], j) => { const p = this.P[g.ids[j]]; p.X = x; p.v = v; p.t = n; });
    if (d.c !== undefined) { const p = this.P[d.c], [x, y, s] = this.spot(d.c); p.hit = n; g.fx.burst(x, y - s * .6, SLOT[d.c], 14, 300, 9); if (d.c === g.id) { g.sfx('crash'); g.buzz('fall'); g.fx.shake(14); g.fx.text(x, y - s * 1.4, 'Vu !', { size: 30, color: COL[1] }); } else { g.sfx('hit', { vol: .45 }); g.fx.text(x, y - s * 1.4, 'Vu !', { size: 19, color: g.color(d.c) }); } }
    if (d.f !== undefined) { const [x, y, s] = this.spot(d.f); this.P[d.f].done = d.r; g.fx.burst(x, y - s, SLOT[d.f], 20, 360, 10); g.fx.ring(x, y - s / 2, 70, SLOT[d.f]); if (d.f === g.id) { for (let i = 0; i < 4; i++) g.note(4 + i * 2, { when: i * .07 + .001 }); g.buzz('heavy'); g.fx.text(x, y - s * 1.7, d.r === 1 ? 'Premier' : `${d.r}e`, { size: 30 }); } else g.sfx('pop', { vol: .5 }); }
  }
  draw(c, dt, t) {
    const { g, F, ph } = this, gn = g.now(), n = now(); let b = -1, red = false, face = 0; if (ph) { let at = ph.go; for (let i = 0; i < 4; i++) { if (gn >= at) b = i; at += ph.u[i] ?? 0; } const R = ph.go + ph.u[0] + ph.u[1] + ph.u[2]; red = b === 3 && gn < ph.e; face = clamp((gn - R + 60) / 130, 0, 1) * (1 - clamp((gn - ph.e) / 160, 0, 1)); if (b !== this.beat) { this.beat = b; this.bt = n; if (b === 3) { g.sfx('warn', { vol: .8 }); g.buzz('twice'); } else if (b >= 0) g.note(2 + b * 2, { vol: .8 }); } if (gn > ph.e) b = -1; }
    const a = F.y + F.top + 34; box(c, F.x, F.y, F.w, F.h, 18, T.panel); box(c, F.x, F.y, F.w, F.top, 18, red ? COL[1] : T.cell); const s = F.top * .56, side = F.w > 420; guard(c, F.x + F.w * (side ? .3 : .24), F.y + F.top - 10, s, face, t); if (b >= 0) { const k = 1 + .35 * (1 - since(this.bt, 200)); c.save(); c.translate(F.x + F.w * .62, F.y + F.top / 2); c.scale(k, k); text(c, WORDS[b], 0, 0, Math.min(42, F.w * .1), red ? '#fff' : T.ink, { w: 800 }); c.restore(); }
    for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) box(c, F.x + 8 + i * (F.w - 16) / 14, a - 16 + j * 8, (F.w - 16) / 14, 8, 0, T.ink); const N = g.ids.length; for (let i = 1; i < N; i++) line(c, T.line, 1.5, [F.x + i * F.w / N, a + 6], [F.x + i * F.w / N, F.y + F.h - 14]);
    const m = g.ids.indexOf(g.id); if (m >= 0) { c.globalAlpha = this.h ? .22 : .1; box(c, F.x + m * F.w / N + 5, a + 6, F.w / N - 10, F.h - F.top - 52, 12, COL[SLOT[g.id]]); c.globalAlpha = 1; }
    for (const i of g.ids) { const p = this.P[i], X = p.X + p.v * Math.min(.12, (n - p.t) / 1000); p.x = lerp(p.x, X, 1 - Math.exp(-dt * 14)); const [x, y, z] = this.spot(i), sh = n - p.hit < 700; if (g.outs.includes(i)) c.globalAlpha = .3; if (p.v > 2) { c.globalAlpha *= .35; for (let j = 1; j < 3; j++) dot(c, x + Math.sin(t * 20 + j) * z * .2, y + z * .1 * j, z * .09, T.sub); c.globalAlpha /= .35; } lad(c, x, y, z, SLOT[i], { run: p.v > 2 && !p.done ? 1 : 0, t: t + i * .3, dy: -1, shut: sh, rot: sh ? Math.sin(n / 40) * .15 : 0 }); if (p.done) text(c, String(p.done), x, y + z * .28, z * .34, T.sub, { w: 800 }); c.globalAlpha = 1; }
    if (!this.k) hint(c, g, 'Appuie pour avancer, lâche pour t\'arrêter', t, F.y + F.h - 40);
  }
}

/* ---------- Chaises musicales ---------- */
const chaise = (c, x, y, s, col = 7) => { const w = COL[col]; for (const q of [-1, 1]) { box(c, x + q * s * .3 - s * .05, y, s * .1, s * .46, s * .04, shade(w, -.35)); box(c, x + q * s * .32 - s * .05, y - s * .62, s * .1, s * .66, s * .04, shade(w, -.2)); } box(c, x - s * .37, y - s * .62, s * .74, s * .2, s * .07, w); box(c, x - s * .37, y - s * .32, s * .74, s * .12, s * .05, w); box(c, x - s * .42, y - s * .04, s * .84, s * .17, s * .07, shade(w, -.12)); box(c, x - s * .42, y - s * .06, s * .84, s * .12, s * .06, w); };
const TUNE = [0, 4, 7, 4, 2, 5, 9, 5, 4, 7, 11, 7, 2, 4, 5, 9], BEAT = 190;
export const chaises = {
  id: 'chaises', name: 'Chaises', rule: 'Quand la musique s\'arrête, touche une chaise. Il en manque une.', secs: 0, referee: true, rounds: true, cat: 'adresse', trio: true,
  how: 'Sept manches, tout le monde rejoue à chaque fois. Une chaise vaut deux points, trois pour le premier assis. Toucher avant la fin de la musique te fait partir en retard.',
  art: L('M7 2.500V21M17 13V21', 'O', 3) + L('M7 12.500H17', 'O', 3.400) + L('M7 6.500H11', 'O', 3) + O(19, 4.500, 1.900, 'K') + L('M20.500 4.500V-1', 'K', 1.400),
  demo: [4.6, (c, t) => { const stop = 2.4, a = Math.min(t, stop) * 1.5, k = t > stop ? ease.back(k01(t, stop, stop + .2)) : 0; for (const [i, [x, y]] of [[34, 52], [66, 60]].entries()) if (k > 0) { c.save(); c.translate(x, y); c.scale(k, k); chaise(c, 0, 0, 24); c.restore(); } [1, 2, 3].forEach((col, i) => { const b = a + i * TAU / 3, x = 50 + Math.cos(b) * 34, y = 60 + Math.sin(b) * 28, to = [[34, 53], [66, 61], null][i], q = to ? io(t, stop + .35 + i * .25, stop + .65 + i * .25) : 0; lad(c, to ? lerp(x, to[0], q) : x, (to ? lerp(y, to[1], q) : y) - Math.sin(q * Math.PI) * 12, 15, col, { run: t < stop ? 1 : 0, t, shut: !to && t > 3.2 }); }); if (t < stop) for (let i = 0; i < 3; i++) text(c, '♪', 22 + i * 28, 16 - Math.abs(Math.sin(t * 5 + i)) * 5, 12, T.sub); }],
  server(s) {
    const N = s.ids.length, C = Math.max(1, N - 1); let k = -1, st = null; const next = () => { if (++k >= 7) return s.end(.6); const r = s.rng, d = r() < .2 ? r.range(1.4, 2.2) : r.range(2.4, 6.5), l = []; for (let g = 0; l.length < C && g < 900; g++) { const a = r() * TAU, q = Math.sqrt(r()) * 30, p = [Math.round(50 + Math.cos(a) * q), Math.round(52 + Math.sin(a) * q)]; if (l.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > 24 - g / 90)) l.push(p); } const at = s.now() + 500; st = { by: Array(l.length).fill(null), stop: at + d * 1000, l, said: false, n: 0 }; s.all({ k, at: Math.round(at) }); };
    return {
      tick() { if (k < 0) return next(); if (!st || st.over) return; const n = s.now(); if (!st.said && n > st.stop) { st.said = true; s.all({ stop: k, l: st.l }); } if (st.said && (n > st.stop + 5000 || st.by.every(b => b !== null) || s.alive().every(i => st.by.includes(i)))) { st.over = true; s.all({ end: k }); s.after(1.7, next); } },
      on(id, d) { if (!st?.said || st.over || d.k !== k || st.by.includes(id)) return; if (st.by[d.c] !== null) return s.to(id, { no: d.c }); st.by[d.c] = id; s.add(id, st.n++ ? 2 : 3); s.all({ c: d.c, w: id, n: st.n }); },
    };
  },
  client: g => new Chairs(g),
  bot(b) { let l = null, k = -1, at = 1e15, sat = false; const free = new Set(); return { on(_, d) { if (d.k !== undefined) { k = d.k; l = null; sat = false; at = 1e15; } if (d.stop !== undefined) { l = d.l; free.clear(); l.forEach((_, i) => free.add(i)); at = b.now() + 460 + (1 - b.level) * 420 + b.rng() * 480; } if (d.c !== undefined) { free.delete(d.c); if (d.w === b.id) sat = true; } if (d.no !== undefined) at = b.now() + 260 + b.rng() * 200; }, tick() { if (!l || sat || b.now() < at) return; at = b.now() + 330 + b.rng() * 200; if (free.size) b.send({ k, c: b.rng.pick([...free]) }); } }; },
};
class Chairs {
  constructor(g) { this.g = g; this.k = -1; this.l = null; this.by = {}; this.a = 0; this.stun = 0; this.pos = {}; this.bn = -1; }
  layout() { const A = this.g.area, w = Math.min(A.w - 12, A.h * 1.35), h = Math.min(A.h, w * 1.2); this.F = { x: A.x + (A.w - w) / 2, y: A.y + (A.h - h) / 2, w, h }; }
  at([x, y]) { const F = this.F; return [F.x + x / 100 * F.w, F.y + y / 100 * F.h]; }
  get size() { return Math.min(this.F.w, this.F.h) * .19; }
  on(_, d) {
    const g = this.g, n = now(); if (d.k !== undefined) { this.k = d.k; this.go = d.at; this.l = null; this.by = {}; this.sat = false; this.done = false; this.bn = -1; g.side = `${d.k + 1} sur 7`; }
    if (d.stop !== undefined) { this.l = d.l; this.lt = n; g.sfx('zap', { vol: .5, rate: .6 }); g.buzz('twice'); } if (d.no !== undefined) { this.want = null; g.sfx('bad', { vol: .5 }); }
    if (d.c !== undefined) { this.by[d.w] = { c: d.c, t: n, x: this.pos[d.w]?.[0], y: this.pos[d.w]?.[1] }; const [x, y] = this.at(this.l[d.c]); if (d.w === g.id) { this.sat = true; g.note(7 + (d.n === 1 ? 3 : 0)); g.note(9 + (d.n === 1 ? 3 : 0), { when: .08 }); g.buzz('heavy'); g.gain(d.n === 1 ? 3 : 2, x, y - this.size, { size: 32 }); g.fx.burst(x, y, SLOT[g.id], 14, 280, 9); } else g.sfx('place', { vol: .5 }); }
    if (d.end !== undefined) { this.done = true; if (!this.sat && g.plays !== false) { const p = this.pos[g.id]; if (p) g.fx.text(p[0], p[1] - this.size * 1.3, 'Debout', { size: 26, color: COL[1] }); g.sfx('lose', { vol: .4 }); g.buzz('fall'); } }
  }
  down(p) { const { g } = this, n = now(); if (this.k < 0 || this.sat || this.done) return; if (!this.l) { if (g.now() > this.go && n > this.stun) { this.stun = n + 900; g.sfx('bad', { vol: .5 }); g.fx.text(p.x, p.y - 30, 'Trop tôt', { size: 22, color: COL[1] }); } return; } if (n < this.stun) return; let best = -1, bd = this.size * 1.05; this.l.forEach((q, i) => { const [x, y] = this.at(q), d = Math.hypot(p.x - x, p.y - y); if (d < bd && !Object.values(this.by).some(b => b.c === i)) { bd = d; best = i; } }); if (best < 0) { this.stun = n + 260; return; } g.send({ k: this.k, c: best }); g.sfx('tap'); }
  draw(c, dt, t) {
    const { g, F, l } = this, n = now(), gn = g.now(), z = this.size, on = this.k >= 0 && !l && gn > this.go, bt = on ? Math.floor((gn - this.go) / BEAT) : -1; if (on) { this.a += dt * 1.25; if (bt !== this.bn) { this.bn = bt; const k = TUNE[(bt + this.k * 4) % 16]; g.note(k + 2, { vol: .5 }); if (bt % 4 === 0) g.note(k - 5, { vol: .45 }); if (bt % 2) g.sfx('tick', { vol: .14 }); } }
    c.save(); box(c, F.x, F.y, F.w, F.h, 20, T.panel); c.beginPath(); c.roundRect(F.x, F.y, F.w, F.h, 20); c.clip(); const q = F.w / 7; for (let j = 0; j * q < F.h; j++) for (let i = 0; i < 7; i++) if ((i + j) % 2) { const lit = on && (i * 3 + j * 5 + (bt >> 1)) % 6 === 0; c.globalAlpha = lit ? .4 : 1; c.fillStyle = lit ? COL[1 + (i + j + (bt >> 1)) % 7] : T.cell; c.fillRect(F.x + i * q, F.y + j * q, q, q); } c.globalAlpha = 1; c.restore();
    const N = g.ids.length, R = [F.w * .4, F.h * .4], items = []; if (l) l.forEach((p, i) => { const [x, y] = this.at(p), k = born(this.lt + i * 25, 220); items.push([y, () => { c.save(); c.translate(x, y + z * .2); c.scale(k, k); c.globalAlpha = .13; c.fillStyle = '#16181D'; c.beginPath(); c.ellipse(0, z * .46, z * .5, z * .13, 0, 0, 7); c.fill(); c.globalAlpha = 1; chaise(c, 0, 0, z); c.restore(); }]); });
    g.ids.forEach((i, j) => { if (g.outs.includes(i)) return; const a = this.a + j * TAU / N, b = this.by[i]; let x = F.x + F.w / 2 + Math.cos(a) * R[0], y = F.y + F.h / 2 + Math.sin(a) * R[1] + z * .3; if (b) { const k = ease.io(since(b.t, 240)), [X, Y] = this.at(l[b.c]); x = lerp(b.x ?? x, X, k); y = lerp(b.y ?? y, Y + z * .2, k) - Math.sin(k * Math.PI) * z * .5; items.push([Y + 1, () => lad(c, x, y, z * .62, SLOT[i], { dy: .3 })]); return; } this.pos[i] = [x, y]; const sad = this.done, stun = i === g.id && n < this.stun; items.push([y, () => { if (i === g.id) { c.globalAlpha = .25; c.fillStyle = COL[SLOT[i]]; c.beginPath(); c.ellipse(x, y, z * .5, z * .16, 0, 0, 7); c.fill(); c.globalAlpha = 1; } lad(c, x, y, z * .62, SLOT[i], { run: on ? 1 : 0, t: gn / 1000 * .62, dx: -Math.sin(a) * (on ? 1 : 0), dy: on ? Math.cos(a) : sad ? 1 : 0, shut: stun || sad, rot: on ? Math.sin(gn / BEAT * Math.PI / 2 + j) * .1 : 0 }); }]); }); items.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
    if (!this.k) hint(c, g, 'Attends que la musique s\'arrête', t, F.y + 24);
  }
}

/* ---------- Écho ---------- */
const PADS = [1, 2, 3, 5], PN = [0, 3, 6, 9], tempo = k => Math.max(.24, .5 - k * .026), seqOf = (seed, n) => { const r = rng(mix(seed, 7300)), l = []; while (l.length < n) { const v = r.int(4); if (l.length < 2 || l.at(-1) !== v || l.at(-2) !== v) l.push(v); } return l; };
export const echo = {
  id: 'echo', name: 'Écho', rule: 'Écoute, regarde, puis refais la mélodie. Elle s\'allonge à chaque tour.', secs: 0, referee: true, rounds: true, last: true, cat: 'tete',
  how: 'Tout le monde a la même mélodie. Une fausse note coûte une vie, tu en as deux. Le dernier qui s\'en souvient gagne.',
  art: Q(1.500, 1.500, 9.700, 'R', 2.500) + Q(12.800, 1.500, 9.700, 'B', 2.500) + Q(1.500, 12.800, 9.700, 'Y', 2.500) + Q(12.800, 12.800, 9.700, 'L', 2.500),
  demo: [5.4, (c, t) => { const l = [0, 3, 1, 2], on = t < 2.4 ? l.findIndex((_, i) => t > .3 + i * .5 && t < .65 + i * .5) : l.findIndex((_, i) => t > 2.8 + i * .55 && t < 3.1 + i * .55); for (let i = 0; i < 4; i++) { const x = 12 + i % 2 * 39, y = 12 + (i >> 1) * 39, lit = on >= 0 && l[on] === i; c.globalAlpha = lit ? 1 : .35; box(c, x, y, 37, 37, 8, COL[PADS[i]]); c.globalAlpha = 1; if (lit && t > 2.4) tip(c, x + 18, y + 20); } }],
  server(s) {
    const V = Object.fromEntries(s.ids.map(i => [i, 2])), all = seqOf(s.seed, 60); let k = -1, got = {}, open = 0, until = 0; const next = () => { if (++k > 17 || !s.alive().length) return s.end(.4); got = {}; const n = 3 + k, at = s.now() + 700, len = n * tempo(k) * 1000; open = 1; until = at + len + 2600 + n * 850; s.all({ k, at: Math.round(at) }); };
    const close = () => { open = 0; const bad = []; for (const i of s.alive()) if (got[i]) s.add(i, 3 + k); else { bad.push(i); V[i]--; } s.all({ r: k, bad, v: V }); const dead = bad.filter(i => V[i] <= 0); for (const i of dead) s.out(i); if (s.alive().length <= (s.ids.length > 1 ? 1 : 0)) return s.end(1.3); s.after(1.5, next); };
    return { tick() { if (k < 0) return next(); if (open && (s.now() > until || s.alive().every(i => got[i] !== undefined))) close(); }, on(id, d) { if (open && d.k === k && got[id] === undefined && V[id] > 0) { got[id] = !!d.ok; s.all({ h: id, ok: !!d.ok }); } } };
  },
  client: g => new Echo(g),
  bot(b) { let at = 1e15, ok = true, k = 0; return { on(_, d) { if (d.k === undefined) return; k = d.k; const n = 3 + k; at = d.at + n * tempo(k) * 1000 + 500 + n * (330 + b.rng() * 200); ok = b.rng() > clamp((n - 4) * (.05 - b.level * .025), .01, .6); if (!ok) at -= n * 200 * b.rng(); }, tick() { if (b.now() > at) { at = 1e15; if (b.live()) b.send({ k, ok }); } } }; },
};
class Echo {
  constructor(g) { this.g = g; this.S = seqOf(g.seed, 60); this.k = -1; this.i = 0; this.lit = [-1e9, -1e9, -1e9, -1e9]; this.V = Object.fromEntries(g.ids.map(i => [i, 2])); this.H = {}; g.lives = { n: 2, max: 2 }; }
  layout() { const A = this.g.area, s = Math.min(A.w - 12, A.h - 64, 520); this.G = { x: A.x + (A.w - s) / 2, y: A.y + 58 + (A.h - 58 - s) / 2, s }; this.B = PADS.map((_, i) => ({ x: this.G.x + i % 2 * (s / 2 + 4), y: this.G.y + (i >> 1) * (s / 2 + 4), w: s / 2 - 4, h: s / 2 - 4 })); }
  flash(i, vol = 1) { this.lit[i] = now(); this.g.note(PN[i] + 2, { vol }); }
  on(_, d) {
    const g = this.g; if (d.k !== undefined) { this.k = d.k; this.at = d.at; this.i = 0; this.H = {}; this.st = 'see'; this.sh = -1; g.side = `${3 + d.k} notes`; } if (d.h !== undefined) { this.H[d.h] = d.ok; if (d.h !== g.id) g.sfx(d.ok ? 'pick' : 'bad', { vol: .25 }); }
    if (d.r !== undefined) { this.V = d.v; g.lives.n = d.v[g.id] ?? 0; for (const i of g.ids) if (this.H[i] === undefined) this.H[i] = !d.bad.includes(i); if (d.bad.includes(g.id)) { if (this.st !== 'ko') { g.sfx('bad'); g.fx.shake(8); } } else if (this.st === 'ok') g.sfx('done', { vol: .5 }); this.st = 'end'; }
  }
  down(p) { if (this.st !== 'play' || this.g.outs.includes(this.g.id)) return; const i = this.B.findIndex(b => inRect(p, b, 5)); if (i < 0) return; const g = this.g; if (this.S[this.i] !== i) { this.st = 'ko'; this.lit[this.S[this.i]] = now() + 150; g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(12); g.fx.text(p.x, p.y - 30, 'Raté', { size: 30, color: COL[1] }); g.send({ k: this.k, ok: 0 }); return; } this.flash(i); g.buzz('click'); g.fx.ring(this.B[i].x + this.B[i].w / 2, this.B[i].y + this.B[i].h / 2, this.B[i].w * .6, PADS[i]); if (++this.i >= 3 + this.k) { this.st = 'ok'; g.send({ k: this.k, ok: 1 }); g.fx.text(g.W / 2, this.G.y + this.G.s / 2, 'Juste', { size: 36 }); g.buzz('heavy'); } }
  draw(c, dt, t) {
    const { g, G } = this, gn = g.now(), n = 3 + Math.max(0, this.k), d = tempo(this.k) * 1000, h = now(); if (this.st === 'see') { const j = Math.floor((gn - this.at) / d); if (j !== this.sh && j >= 0) { this.sh = j; if (j < n) this.flash(this.S[j], .8); else this.st = 'play'; } }
    const A = g.area, see = this.st === 'see', s = this.st === 'play' ? 'À toi' : see ? 'Écoute' : ''; text(c, s, g.W / 2, A.y + 16, 25, T.ink, { w: 800 }); const w = Math.min(15, (A.w - 40) / n), X = g.W / 2 - w * n / 2; for (let i = 0; i < n; i++) dot(c, X + (i + .5) * w, A.y + 41, w * .3, i < (see ? this.sh + 1 : this.i) ? T.ink : T.line);
    this.B.forEach((b, i) => { const k = 1 - since(this.lit[i], 300), on = h >= this.lit[i] && k > 0, e = on ? ease.out(k) : 0, m = 3 + (1 - e) * 3; c.globalAlpha = this.st === 'play' || this.st === 'ok' ? .55 + .45 * e : .26 + .74 * e; box(c, b.x + m, b.y + m, b.w - 2 * m, b.h - 2 * m, G.s * .06, COL[PADS[i]]); if (e > 0) { c.globalAlpha = e * .35; box(c, b.x + m, b.y + m, b.w - 2 * m, b.h - 2 * m, G.s * .06, '#fff'); } c.globalAlpha = 1; });
    const cx = G.x + G.s / 2, cy = G.y + G.s / 2, N = g.ids.length, r = G.s * .13; dot(c, cx, cy, r * 1.28, T.bg); g.ids.forEach((id, i) => { const a = -Math.PI / 2 + i * TAU / N, q = N > 1 ? r * .72 : 0, z = r * (N > 3 ? .46 : .6), x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; block(c, x - z / 2, y - z / 2, z, SLOT[id], 1, this.V[id] > 0 ? this.H[id] === undefined ? .4 : 1 : .12); if (this.H[id] === false) { line(c, '#fff', 4, [x - z * .25, y - z * .25], [x + z * .25, y + z * .25]); line(c, '#fff', 4, [x + z * .25, y - z * .25], [x - z * .25, y + z * .25]); } });
  }
}

/* ---------- Cent mètres ----------
 * Trois courses, tirées parmi quatre sortes : plat, haies, empreintes à suivre, souffle à ménager. */
const DIST = 100, PUSH = 1.26, DRAG = .9, RACES = ['plat', 'haies', 'pas', 'souffle'], AIR = .52, PUFF = .047, REST = .36, WIND = 1.35;
const TITLE = { plat: 'Cent mètres', haies: 'Haies', pas: 'Empreintes', souffle: 'Souffle' }, HINT = { plat: 'Un pied, puis l\'autre', haies: 'Saute avec la touche du milieu', pas: 'Suis les empreintes', souffle: 'Trop vite, et tu t\'essouffles' };
/** Les haies d'une course, puis la suite de pieds d'une autre : les mêmes pour tous. */
const hurdles = (seed, k) => { const r = rng(mix(seed, 7420 + k)), l = []; for (let x = 13; x < DIST - 7; x += r.range(8.5, 14)) l.push(x); return l; };
const steps = (seed, k) => { const r = rng(mix(seed, 7440 + k)), l = [r.int(2)]; while (l.length < 160) l.push(r() < .62 ? 1 - l.at(-1) : l.at(-1)); return l; };
export const centmetres = {
  id: 'centmetres', name: 'Cent mètres', rule: 'Tape à gauche, à droite, à gauche, à droite. Le plus vite possible.', secs: 0, referee: true, rounds: true, cat: 'adresse', trio: true,
  how: 'Trois courses, tirées au sort. Sur le plat, un pied puis l\'autre : deux fois le même, et tu trébuches. Aux haies, une troisième touche fait sauter. Aux empreintes, tape le pied montré. Au souffle, une jauge se vide à chaque pas : à zéro, plus de jambes un instant. Juste derrière quelqu\'un, tu cours plus vite. Partir avant le signal coûte presque une seconde. La dernière course compte double.',
  art: Q(9, 3, 8, 'R', 1.800) + L('M10 12L6.500 16L9 20.500M15 12L19 15.500L22 14', 'K', 2.400) + L('M2 5.500H6M1 9.500H5', 'G', 1.800),
  demo: [4, (c, t) => { const v = Math.min(1, t / 1.2), x = t * 40 * v, H = X => ((X - x) % 144 + 144) % 144 - 22, hop = (at, y) => { const d = H(80) - at; return Math.abs(d) < 13 ? y - 9 * (1 - (d / 13) ** 2) : y; }; box(c, 0, 26, 100, 34, 0, shade(COL[1], .1)); for (let i = 0; i < 9; i++) { const X = H(i * 16); line(c, '#fff', .8, [X, 26], [X, 60]); } line(c, '#fff', 1, [0, 43], [100, 43]); for (const y of [40, 57]) { const X = H(80); line(c, '#fff', 1.6, [X, y], [X, y - 8]); line(c, T.ink, 2.4, [X - 1.5, y - 8], [X + 1.5, y - 8]); } const a = 40 + Math.sin(t) * 6; lad(c, a, hop(a, 40), 13, 2, { run: 1, t, dx: 1 }); lad(c, 52, hop(52, 57), 13, 1, { run: 1, t: t * 1.1, dx: 1 }); const f = Math.floor(t * 6) % 2; for (const i of [0, 1]) { box(c, 12 + i * 40, 68 + (f === i ? 2 : 0), 36, 24, 6, f === i ? T.ink : T.cell); if (f === i) tip(c, 30 + i * 40, 81); } }],
  server(s) {
    const N = s.ids.length, L = s.rng.shuffle([...RACES]); if (L.indexOf('plat') === 3) L[s.rng.int(3)] = 'plat'; let k = -1, fin = {}, go = 0, first = 0, open = false; const next = () => { if (++k >= 3) return s.end(.6); fin = {}; first = 0; go = s.now() + 3000 + s.rng() * 2100; open = true; s.all({ k, go: Math.round(go), m: L[k] }); };
    const close = () => { open = false; const l = Object.entries(fin).sort((a, b) => a[1] - b[1]).map(e => +e[0]); l.forEach((i, r) => s.add(i, (prize(N, r) + (r ? 0 : 1)) * (k === 2 ? 2 : 1))); s.all({ end: l, ms: fin }); s.after(2.6, next); };
    return { tick() { if (k < 0) return next(); if (open && (s.alive().every(i => fin[i]) || first && s.now() > first + 5000 || s.now() > go + 32000)) close(); }, on(id, d) { if (open && d.k === k && d.ms && !fin[id]) { fin[id] = clamp(+d.ms, 5000, 60000); first ||= s.now(); s.all({ f: id, r: Object.keys(fin).length, ms: fin[id] }); } } };
  },
  client: g => new Sprint(g),
  bot(b) {
    let R = null, go = 1e15, k = 0, next = 0, old = 0, said = 0, form = 1, miss = 0; const far = {};
    return {
      on(f, d) { if (f !== -1 && d.p !== undefined) { far[f] = d.p; return; } if (d.go) { go = d.go; k = d.k; R = new Run(b.seed, k, d.m); for (const i in far) far[i] = 0; form = .92 + b.rng() * .16; next = go + 180 + b.rng() * 160 + (b.rng() < .06 ? 850 : 0); old = b.now(); miss = 0; } },
      tick() {
        if (!R || R.fin) return; const n = b.now(); if (n < go) return; R.tow = Object.values(far).some(x => x - R.x > 1 && x - R.x < 7);
        while (old < n && !R.fin) {
          old += 16; R.step(.016); const h = R.H?.[R.hi]; if (h !== undefined && !R.up && h - R.x < R.v * (.24 + miss)) { R.jump(); miss = (b.rng() + b.rng() - 1) * lerp(.36, .1, b.level); }
          if (old > next) { const slow = R.m === 'pas' ? .74 : 1; next = old + 1000 / ((5.6 + b.level * 2.2) * form * slow) * (.8 + b.rng() * .4); const save = R.m === 'souffle' && R.air < .16 && R.x < 88 && b.rng() < .4 + b.level * .6; if (!save) R.foot(b.rng() < .014 * (1.4 - b.level) ? 1 - R.want : R.want); }
          if (R.x >= DIST) { R.fin = true; b.send({ k, ms: Math.round(old - go) }); }
        }
        if (n - said > 100) { said = n; b.cast(R.say()); }
      },
    };
  },
};
/** Une course : le même calcul pour un doigt et pour un robot. */
class Run {
  constructor(seed, k, m) { this.m = m; this.x = 0; this.v = 0; this.t = 0; this.n = 0; this.last = -1; this.H = m === 'haies' ? hurdles(seed, k) : null; this.S = m === 'pas' ? steps(seed, k) : null; this.hi = 0; this.air = 1; this.up = 0; this.blow = 0; this.down = 0; this.tow = false; }
  /** Le pied attendu : celui de l'empreinte, ou l'autre que le dernier. */
  get want() { return this.S ? this.S[this.n % 160] : this.last < 0 ? 0 : 1 - this.last; }
  get spent() { return this.t < this.blow; }
  foot(i) { if (this.up) return ''; if (this.spent) return 'vide'; if (this.S ? i !== this.want : i === this.last) { this.v *= .72; return 'rate'; } this.last = i; this.n++; this.v += PUSH * (this.S ? 1.42 : 1); if (this.m === 'souffle') { this.air -= PUFF; if (this.air <= 0) { this.air = 0; this.blow = this.t + WIND; return 'souffle'; } } return 'pas'; }
  jump() { if (this.up || !this.H) return false; this.up = this.t + AIR; return true; }
  step(dt) { this.t += dt; if (this.up && this.t > this.up) this.up = 0; this.v -= this.v * (this.up ? .35 : DRAG * (this.tow ? .9 : 1)) * dt; this.x += this.v * dt; this.air = Math.min(1, this.air + REST * dt * (this.spent ? 1.5 : 1)); const h = this.H?.[this.hi]; if (h !== undefined && this.x >= h) { const ok = !!this.up; if (!ok) { this.down |= 1 << this.hi; this.v *= .32; } this.hi++; return ok ? 'saute' : 'tombe'; } }
  say() { return { p: Math.round(this.x * 10) / 10, v: Math.round(this.v * 10) / 10, o: this.down, z: this.spent ? 1 : 0 }; }
}
/** Une empreinte de pied, i = 0 à gauche. */
const print = (c, x, y, s, i, ink) => { c.save(); c.translate(x, y); c.fillStyle = ink; c.scale(i ? 1 : -1, 1); c.beginPath(); c.ellipse(0, s * .1, s * .5, s * .78, .12, 0, 7); c.fill(); for (const [x, y, r] of [[-s * .3, -s * .95, .2], [s * .06, -s * 1.06, .17], [s * .36, -s * .94, .14], [s * .56, -s * .7, .12]]) dot(c, x, y, s * r, ink); c.restore(); };
class Sprint {
  constructor(g) { this.g = g; this.P = Object.fromEntries(g.ids.map(i => [i, { x: 0, X: 0, v: 0, t: 0, o: 0 }])); this.k = -1; this.cam = 0; this.st = ''; this.stun = 0; this.m = 'plat'; this.run = new Run(g.seed, 0, 'plat'); }
  layout() {
    const A = this.g.area, lie = A.w > A.h * 1.1, h = lie ? A.h * (this.m === 'pas' ? .34 : .42) : clamp(A.h * .34, 130, 230), jump = this.m === 'haies', w = A.w - 12, j = jump ? w * .26 : 0, f = (w - j) / 2, y = A.y + A.h - h; this.B = [0, 1].map(i => ({ x: A.x + 6 + i * (f + j) + (i ? 4 : 0), y, w: f - 4, h })); this.J = jump ? { x: A.x + 6 + f + 4, y, w: j - 4, h } : null;
    // Une bande au-dessus des touches : les empreintes à venir, ou la jauge du souffle
    const e = this.m === 'pas' ? lie ? 56 : 96 : this.m === 'souffle' ? 34 : 0; this.E = { x: A.x + 6, y: y - e, w, h: e }; this.R = { x: A.x, y: A.y + 54, w: A.w, h: A.h - h - 68 - e }; this.u = Math.max(15, A.w / 24);
  }
  get me() { return this.P[this.g.id]; }
  on(f, d) {
    const g = this.g; if (d.p !== undefined && f !== -1) { const p = this.P[f]; if (p) { p.X = d.p; p.v = d.v; p.o = d.o; p.z = d.z; p.t = now(); } return; }
    if (d.go) { this.k = d.k; this.go = d.go; this.m = d.m; this.run = new Run(g.seed, d.k, d.m); this.st = 'set'; this.beat = -1; this.end = null; for (const p of Object.values(this.P)) Object.assign(p, { x: 0, X: 0, v: 0, fin: 0, r: 0, o: 0, z: 0 }); g.side = `${d.k + 1} sur 3`; this.stun = 0; if (g.area) this.layout(); }
    if (d.f !== undefined) { const p = this.P[d.f]; p.fin = d.ms; p.r = d.r; if (d.f !== g.id) g.sfx('pop', { vol: .4 }); } if (d.end) { this.end = d.end; this.st = 'end'; if (d.end[0] === g.id) { for (let i = 0; i < 4; i++) g.note(5 + i * 2, { when: i * .08 + .001 }); } }
  }
  /** Avant le signal, c'est un faux départ ; après l'arrivée, plus rien. */
  ready() { const { g } = this, n = now(), gn = g.now(); if (this.k < 0 || this.st === 'end' || this.me?.fin || n < this.stun) return false; if (gn >= this.go) return true; if (this.beat < 1) return false; this.stun = n + (this.go - gn) + 850; g.sfx('bad'); g.buzz('fall'); g.fx.text(g.W / 2, this.R.y + 30, 'Faux départ', { size: 28, color: COL[1] }); return false; }
  tap(i) {
    const { g, run: r } = this; this.B[i].t = now(); if (!this.ready()) return; const a = r.foot(i); if (a === 'pas') { g.sfx('tap', { vol: .5, rate: .85 + r.v * .035 }); g.buzz('tick'); } else if (a === 'rate') { g.sfx('hit', { vol: .4 }); g.buzz('twice'); g.fx.shake(5); this.trip = now(); }
    else if (a === 'souffle') { g.sfx('bad', { vol: .6 }); g.buzz('fall'); g.fx.text(g.W / 2, this.R.y + 26, 'Plus de souffle', { size: 24, color: COL[1] }); }
  }
  leap() { this.J.t = now(); if (this.ready() && this.run.jump()) { this.g.sfx('swish', { vol: .5 }); this.g.buzz('click'); } }
  down(p) { if (this.J && inRect(p, this.J, 3)) return this.leap(); const i = this.B.findIndex(b => inRect(p, b, 8)); if (i >= 0) this.tap(i); else if (p.y > this.R.y + this.R.h) this.tap(p.x < this.g.W / 2 ? 0 : 1); }
  key(e) { if (e.key === 'ArrowLeft') this.tap(0); if (e.key === 'ArrowRight') this.tap(1); if ((e.key === ' ' || e.key === 'ArrowUp') && this.J) this.leap(); }
  draw(c, dt, t) {
    const { g, R, run } = this, gn = g.now(), n = now(), me = this.me, live = this.k >= 0 && gn > this.go; if (this.k >= 0) { const b = live ? 2 : gn > this.go - 1500 ? 1 : 0; if (b !== this.beat) { this.beat = b; this.bt = n; if (b === 2) { g.sfx('go'); g.buzz('heavy'); } else g.sfx('count', { rate: b ? 1.1 : .9, vol: .6 }); } }
    if (me && live && !me.fin && this.st !== 'end') {
      run.tow = g.ids.some(i => i !== g.id && !this.P[i].fin && this.P[i].x - me.x > 1 && this.P[i].x - me.x < 7); const a = run.step(dt); if (a === 'tombe') { this.trip = n; g.sfx('crash', { vol: .5 }); g.buzz('fall'); g.fx.shake(8); } else if (a === 'saute') g.note(4 + run.hi, { vol: .5 }); me.x = run.x; me.v = run.v; me.o = run.down; me.z = run.spent;
      if (me.x >= DIST) { me.x = DIST; me.fin = Math.round(gn - this.go); g.send({ k: this.k, ms: me.fin }); g.buzz('heavy'); g.sfx('done'); } if (n - (this.said ?? 0) > 100) { this.said = n; g.cast(run.say()); }
    }
    for (const i of g.ids) { const p = this.P[i]; if (i !== g.id) p.x = lerp(p.x, Math.min(DIST + 4, p.X + p.v * Math.min(.3, (n - p.t) / 1000)), 1 - Math.exp(-dt * 12)); else if (me.fin) me.x = Math.min(DIST + 3, me.x + 7 * dt); } const lead = me && !g.outs.includes(g.id) ? me.x : Math.max(...g.ids.map(i => this.P[i].x)); this.cam = lerp(this.cam, lead, 1 - Math.exp(-dt * 8)); this.track(c, t);
    const s = this.k < 0 ? '' : [TITLE[this.m] + (this.k === 2 ? ', compte double' : ''), 'Prêts', 'Partez'][this.beat]; if (s && !(this.beat === 2 && n - this.bt > 900)) { const k = 1 + .3 * (1 - since(this.bt, 200)); c.save(); c.translate(g.W / 2, g.area.y + 20); c.scale(k, k); text(c, s, 0, 0, 27, this.beat === 2 ? COL[1] : T.ink, { w: 800, max: g.area.w / k - 12 }); c.restore(); } else if (me && live && this.st !== 'end') { const v = (me.fin || gn - this.go) / 1000; text(c, `${v.toFixed(2).replace('.', ',')} s`, g.W / 2, g.area.y + 20, 26, T.ink, { w: 800 }); }
    this.panel(c, n, live && !me?.fin && this.st !== 'end');
  }
  /** La piste, les haies, les coureurs. */
  track(c, t) {
    const { g, R, u } = this, n = now(), X = x => R.x + R.w * .36 + (x - this.cam) * u, N = g.ids.length, lh = Math.min(R.h / (N + .6), 92), y0 = R.y + (R.h - lh * N) / 2, track = T.dark ? '#7A3428' : '#C9654F', z = Math.min(lh * .62, 48), H = this.run.H;
    const ed = g.bar ? 0 : 30; c.save(); c.beginPath(); c.roundRect(R.x - ed, y0 - 8, R.w + ed + 30, lh * N + 16, ed ? 0 : [14, 0, 0, 14]); c.clip(); c.fillStyle = track; c.fillRect(R.x - 30, y0 - 8, R.w + 60, lh * N + 16); c.globalAlpha = .55; for (let i = 0; i <= N; i++) { c.fillStyle = '#fff'; c.fillRect(R.x - 30, y0 + i * lh - 1, R.w + 60, 2); } for (let m = 0; m <= DIST; m += 10) if (X(m) > -40 && X(m) < R.x + R.w + 40) { c.fillRect(X(m) - 1, y0, 2, lh * N); } c.globalAlpha = 1; for (let m = 10; m < DIST; m += 10) if (X(m) > -40 && X(m) < R.x + R.w + 40) text(c, String(m), X(m) + 6, y0 + lh * N - 9, 13, '#fff', { w: 700, al: 'left' }); if (X(DIST) < R.x + R.w + 60) for (let j = 0; j * 9 < lh * N; j++) for (const i of [0, 1]) { c.fillStyle = (i + j) % 2 ? '#16181D' : '#fff'; c.fillRect(X(DIST) + i * 9, y0 + j * 9, 9, 9); }
    g.ids.forEach((id, i) => {
      const p = this.P[id], y = y0 + (i + 1) * lh - lh * .13, x = X(p.x); let hop = 0; if (H) H.forEach((h, j) => { const q = X(h); if (q < R.x - 60 || q > R.x + R.w + 60) return; const lie = p.o >> j & 1, s = z * .62; if (id !== g.id && !lie && Math.abs(p.x - h) < 2.2) hop = 1 - ((p.x - h) / 2.2) ** 2; if (lie) { line(c, '#fff', 3, [q, y], [q + s, y - 2]); line(c, '#16181D', 5, [q + s, y - s * .35], [q + s, y + 2]); } else { line(c, '#fff', 3, [q - 3, y + 2], [q - 3, y - s]); line(c, '#fff', 3, [q + 5, y - 4], [q + 5, y - s - 5]); line(c, '#16181D', 6, [q - 4, y - s], [q + 6, y - s - 6]); } });
      if (id === g.id && this.run.up) { const k = 1 - (this.run.up - this.run.t) / AIR; hop = 4 * k * (1 - k); }
      const off = x < R.x - z * .4 ? -1 : x > R.x + R.w + z * .4 ? 1 : 0; if (off) { const Xo = off < 0 ? R.x + Math.max(z * .5, 20) : R.x + R.w - Math.max(z * .5, 20); c.globalAlpha = .85; block(c, Xo - z * .3, y - z * .8, z * .6, SLOT[id]); text(c, `${Math.abs(Math.round(p.x - this.cam))} m`, Xo, y - z * .02, 12, '#fff', { w: 700 }); c.globalAlpha = 1; return; }
      c.globalAlpha = .18; c.fillStyle = '#16181D'; c.beginPath(); c.ellipse(x, y + 1, z * .46, z * .12, 0, 0, 7); c.fill(); c.globalAlpha = g.outs.includes(id) ? .3 : 1; const me = id === g.id, trip = me && n - (this.trip ?? 0) < 260; if (me && this.run.tow && p.v > 3 && !p.fin) for (let q = 0; q < 3; q++) { const X = x + z * (.6 + (1 - (t * 2.2 + q * .33) % 1) * .9), Y = y - z * (.3 + q * .3); line(c, 'rgba(255,255,255,.8)', 2, [X, Y], [X + z * .3, Y]); }
      lad(c, x, y - hop * z * .85, z, SLOT[id], { run: hop ? .2 : Math.min(1.4, p.v / 6), t: t * (.5 + Math.min(1, p.v / 9)), dx: 1, rot: trip ? .45 : Math.min(.16, p.v * .016), shut: trip || !!p.z }); if (p.z) dot(c, x + z * .62, y - z * .5 - (t * 1.4 % 1) * z * .3, z * .12 * (1 - t * 1.4 % 1) + 2, '#fff'); if (p.r) { text(c, String(p.r), x + z * .75, y - z * .5, z * .62, '#fff', { w: 800, al: 'left' }); text(c, `${(p.fin / 1000).toFixed(2).replace('.', ',')} s`, x + z * 1.3, y - z * .48, 16, '#fff', { w: 700, al: 'left' }); } c.globalAlpha = 1;
    }); c.restore();
  }
  /** Les touches, et au-dessus les empreintes ou la jauge. */
  panel(c, n, on) {
    const { g, E, run, B, J } = this, D = T.dark; if (this.k < 0) return; if (!on && this.beat < 2) text(c, HINT[this.m], g.area.x + g.area.w / 2, this.R.y - 6, 18, T.sub, { w: 600, max: g.area.w - 20 });
    if (this.m === 'souffle') { const x = E.x + 4, w = E.w - 8, y = E.y + 10, low = run.air < .22 || run.spent; box(c, x, y, w, 15, 7, T.cell); if (run.air > .03) box(c, x, y, Math.max(15, w * run.air), 15, 7, run.spent ? T.sub : low ? COL[1] : COL[5]); }
    if (this.m === 'pas') { const k = E.h < 70 ? .69 : 1, m = Math.floor(E.h / (26 * k)); this.slide = lerp(this.slide ?? 0, run.n, .4); if (this.slide > run.n) this.slide = run.n; c.save(); c.beginPath(); c.rect(E.x, E.y, E.w, E.h); c.clip(); for (let j = Math.floor(this.slide); j < run.n + m + 1; j++) { const i = run.S[j % 160], y = E.y + E.h - (17 + (j - this.slide) * 27) * k; c.globalAlpha = j === run.n ? 1 : j < run.n ? .2 : .6; print(c, B[i].x + B[i].w / 2, y, (j === run.n ? 14 : 11) * k, i, j === run.n ? COL[1] : T.ink); } c.restore(); }
    B.forEach((b, i) => { const k = on && !run.up && !run.spent && run.want === i; key(c, b, (c, ink) => { c.globalAlpha *= k ? 1 : .35; print(c, 0, 0, Math.min(b.w, b.h) * .2, i, ink); }, { r: 20, col: k && D ? '#2B2F37' : T.panel }); });
    if (J) { const h = run.H[run.hi], near = on && h !== undefined && h - run.x < run.v * .55 && h - run.x > 0 && !run.up; key(c, J, (c, ink) => { const s = Math.min(J.w, J.h) * .22; c.strokeStyle = ink; c.lineWidth = s * .38; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-s, s * .1); c.lineTo(0, -s * .9); c.lineTo(s, s * .1); c.moveTo(0, -s * .8); c.lineTo(0, s * 1.1); c.stroke(); }, { r: 20, col: near ? COL[3] : T.panel, ink: near ? '#16181D' : undefined }); }
  }
}

/* ---------- Tir à l'arc ---------- */
const RT = 34, BANDS = [['#F4F5F7', 1], ['#16181D', .8], [COL[2], .6], [COL[1], .4], [COL[3], .2]];
const butt = (c, x, y, r) => { dot(c, x, y + r * .03, r * 1.05, shade('#F4F5F7', -.25)); for (const [k, q] of BANDS) { dot(c, x, y, r * q, k); c.strokeStyle = q === .8 ? '#fff' : '#16181D'; c.globalAlpha *= .3; c.lineWidth = r * .012; c.beginPath(); c.arc(x, y, r * (q - .1), 0, 7); c.stroke(); c.globalAlpha /= .3; } };
const fleche = (c, x, y, s, col, k = 1) => { const L = s * k; dot(c, x + s * .04, y + s * .04, s * .09, 'rgba(0,0,0,.35)'); line(c, WOOD, s * .1, [x, y], [x + L * .55, y + L * .75]); for (const q of [-1, 1]) { c.fillStyle = COL[col]; c.save(); c.translate(x + L * .55, y + L * .75); c.rotate(Math.atan2(.75, .55)); c.beginPath(); c.moveTo(-s * .34, 0); c.lineTo(-s * .2, q * s * .2); c.lineTo(s * .12, q * s * .2); c.lineTo(0, 0); c.fill(); c.restore(); } };
const mireAt = (v, t) => { const w = v.demo ? 0 : 1 + Math.max(0, t - (v.st.t0 ?? 0) - 2.5) * .35; return [Math.sin(t * 2.1) * 3.1 * w + Math.sin(t * 5.3) * .9 * w, Math.cos(t * 1.7) * 3.4 * w + Math.sin(t * 4.1) * .8 * w]; }, where = (q, t) => q.mv ? [50 + Math.sin(t * q.mv + q.ph) * 16, 50 + (q.y ?? 0)] : [50 + (q.x ?? 0), 50 + (q.y ?? 0)];
const Arc = {
  id: 'arc', name: 'Tir à l\'arc', cat: 'adresse', time: 13, n: 5, vivid: true, rule: 'Glisse pour viser, lâche pour tirer. Compense le vent.',
  how: 'Cinq flèches, chacun sa cible. Ton viseur tremble, et de plus en plus si tu attends. Le vent pousse la flèche du côté des chevrons. Aux dernières flèches, la cible est plus loin, puis elle bouge.',
  art: O(13, 11, 9.500, 'G') + O(13, 11, 6.500, 'B') + O(13, 11, 3.500, 'R') + L('M13 11L2.500 21.500', 'K', 2) + L('M2 18V22H6', 'O', 2),
  make: (r, k) => ({ w: Math.round(r.range(-1, 1) * (1 + k) * 2) / 2, x: r.range(-1, 1) * [12, 16, 20, 0, 0][k], y: r.range(-6, 9), r: [30, 26, 22, 24, 19][k], mv: k > 2 ? .9 + r() * .5 : 0, ph: r() * 6 }), start: () => undefined, title: q => q.w ? 'Attention au vent' : 'Vise le centre', truth: () => 'Vos flèches',
  down(v, x, y) { if (v.st.shot) return; const s = v.st; s.o = [x, y]; s.a ??= [50, 72]; s.b = [...s.a]; s.on = true; s.t0 ??= v.age; v.g.sfx('tick', { vol: .4 }); }, move(v, x, y) { const s = v.st; if (!s.on || s.shot) return; s.a = [clamp(s.b[0] + (x - s.o[0]) * .8, 0, 100), clamp(s.b[1] + (y - s.o[1]) * .8, 0, 100)]; },
  up(v) { const s = v.st; if (!s.on || s.shot) return; s.on = false; const q = v.q, t = v.age, m = mireAt(v, t), T0 = where(q, t + .3), x = s.a[0] + m[0] + q.w * 2.2, y = s.a[1] + m[1]; s.shot = { t, x, y, a: [Math.round((x - T0[0]) / q.r * 100) / 100, Math.round((y - T0[1]) / q.r * 100) / 100] }; v.g.sfx('swish', { rate: 1.3 }); v.g.buzz('heavy'); },
  tick(v) { const s = v.st.shot; if (s && v.age > s.t + .3) { const d = Math.hypot(...s.a); if (!s.hit) { s.hit = true; v.g.sfx(d < 1 ? 'drop' : 'bad', { vol: .8 }); v.g.buzz('click'); if (d < 1) v.g.fx.shake(4); } if (v.age > s.t + .95) v.say(s.a); } }, late: v => v.st.shot?.a,
  play(c, q, a, t, v) {
    const s = v.st, [x, y] = v.phase === 'wait' && s.shot ? where(q, s.shot.t + .3) : where(q, s.shot ? Math.min(t, s.shot.t + .3) : t); box(c, x - 2, y, 4, 42, 1, WOOD); for (const k of [-1, 1]) line(c, WOOD, 3, [x, y], [x + k * q.r * .8, Math.min(90, y + q.r * 1.9)]); butt(c, x, y, q.r); const n = Math.ceil(Math.abs(q.w) / 1.6); for (let i = 0; i < n; i++) { const S = Math.sign(q.w), X = 50 + (i - (n - 1) / 2) * 6 * S, on = Math.floor(t * 6) % (n + 2) === i; line(c, on ? T.ink : T.sub, 1.6, [X - 1.6 * S, 4], [X + 1.6 * S, 7], [X - 1.6 * S, 10]); }
    const col = v.demo ? 1 : SLOT[v.g.id], h = s.shot; if (h) { const k = clamp((t - h.t) / .3, 0, 1); if (k < 1) { const X = lerp(h.x - q.w * 2.2, h.x, k * k), Y = lerp(h.y + 34, h.y, k); fleche(c, X, Y, lerp(26, 9, k), col, 1); } else fleche(c, x + h.a[0] * q.r, y + h.a[1] * q.r, 9 + Math.sin((t - h.t) * 60) * Math.max(0, .5 - (t - h.t)) * 3, col); return; }
    const m = v.demo ? a ?? [50, 72] : s.a ? [s.a[0] + mireAt(v, t)[0], s.a[1] + mireAt(v, t)[1]] : null; if (m) { c.strokeStyle = T.dark ? '#fff' : '#16181D'; for (const [w, k] of [[2.600, T.panel], [1.300, COL[col]]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.arc(m[0], m[1], 7, 0, 7); c.stroke(); line(c, k, w, [m[0] - 10, m[1]], [m[0] - 4, m[1]]); line(c, k, w, [m[0] + 4, m[1]], [m[0] + 10, m[1]]); line(c, k, w, [m[0], m[1] - 10], [m[0], m[1] - 4]); line(c, k, w, [m[0], m[1] + 4], [m[0], m[1] + 10]); } dot(c, m[0], m[1], .8, COL[col]); } else { const k = t % 1.4 / 1.4; c.globalAlpha = .35 * (1 - k); dot(c, 50 + k * 14, 82 - k * 12, 5, T.ink); c.globalAlpha = 1; }
  },
  mark: (q, a) => { const d = Math.hypot(a[0], a[1]); return d > 1 ? 0 : (10 - Math.min(9, Math.floor(d * 10))) * 10; }, plate(c, q, a, k, col) { butt(c, 50, 50, RT); const d = Math.hypot(a[0], a[1]), z = d > 1.35 ? 1.35 / d : 1; if (k > .02) fleche(c, 50 + a[0] * z * RT + (1 - k) * 20, 50 + a[1] * z * RT + (1 - k) * 28, 13, col, 1); },
  guess: (q, e) => [Math.round(e * (.2 + Math.abs(q.w) * .03 + (q.mv ? .12 : 0)) * 100) / 100, Math.round((e * .7 - .08) * 26) / 100], think: (q, a, r) => 3 + r() * 3.5,
};
Arc.demo = glance(Arc, { w: 0, r: 30, mv: 0, ph: 0 }, t => { const k = io(t, .3, 1.8); return t > 2.2 ? [.1, -.06] : [lerp(28, 53, k), lerp(80, 48, k)]; }, 2.3);
export const arc = turns(Arc);
