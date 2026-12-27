// Pas dans mon jardin : on balaie ses détritus par-dessus la barrière, chez le voisin de gauche ou de droite.
// Ce qui sort d'un écran entre dans le suivant. L'inspecteur passe quatre fois : le jardin le plus propre gagne.
import { T, COL, SLOT, onColor, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, l as L, o as O } from '../core/art.js';
import { box, dot, line, eyes, badge } from '../core/mini.js';

const VISITS = 4, STOP = 3.6, PAY = [5, 3, 2, 1, 1, 0], GNOME = 3, TOP = 58, TAU = Math.PI * 2, GRASS = '#8DB52B';
/** Ce qui traîne : le poids compte à la visite. */
const [SAC, PNEU, BOUE, NAIN] = [0, 1, 2, 3], WEIGHT = [1, 2, 1, 0], SIZE = [1, 1.32, 1, 1.08], DRAG = [1.5, 3, 1.3, 0];
const SAY = { vent: 'Coup de vent', portail: 'Un côté fermé', pluie: 'Il en tombe encore', nain: 'Garde le nain', boue: 'Ça va exploser', pneus: 'Un pneu en vaut deux', voisins: 'Nouveaux voisins' };
/** Le programme : un événement à la deuxième visite, deux à la troisième, deux à la dernière, jamais deux fois le même. */
const program = seed => { const e = sac(seed, Object.keys(SAY), 5, 83), r = rng(mix(seed, 9750)); return [[], [e[0]], [e[1], e[2]], [e[3], e[4]]].map((l, k) => ({ l, secs: 14 + k + r() * 4, n: 4 + k, side: r() < .5 ? -1 : 1, x: k === VISITS - 1 ? 2 : 1 })); };

/** Un détritus, centré en 0, de rayon r. */
function junk(c, k, r, t, fuse) {
  if (k === SAC) { c.fillStyle = T.dark ? '#5A6170' : '#3A3F49'; c.beginPath(); c.moveTo(0, -r * .62); c.bezierCurveTo(r * .9, -r * .55, r * 1.12, r * .3, r * .8, r * .72); c.quadraticCurveTo(0, r * 1.05, -r * .8, r * .72); c.bezierCurveTo(-r * 1.12, r * .3, -r * .9, -r * .55, 0, -r * .62); c.fill(); c.beginPath(); c.moveTo(0, -r * .5); c.lineTo(-r * .42, -r); c.lineTo(0, -r * .82); c.lineTo(r * .42, -r); c.closePath(); c.lineJoin = 'round'; c.fill(); line(c, COL[3], r * .13, [-r * .22, -r * .6], [r * .22, -r * .6]); line(c, 'rgba(255,255,255,.22)', r * .13, [-r * .5, -r * .05], [-r * .58, r * .35]); return; }
  if (k === PNEU) { dot(c, 0, 0, r, T.dark ? '#525968' : '#23262D'); c.strokeStyle = T.dark ? '#7A8292' : '#4A505C'; c.lineWidth = r * .1; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.beginPath(); c.moveTo(Math.cos(a) * r * .82, Math.sin(a) * r * .82); c.lineTo(Math.cos(a) * r * .97, Math.sin(a) * r * .97); c.stroke(); } dot(c, 0, 0, r * .52, T.panel); c.strokeStyle = '#868C96'; c.lineWidth = r * .1; c.beginPath(); c.arc(0, 0, r * .52, 0, TAU); c.stroke(); return; }
  if (k === BOUE) { const hot = fuse < 2 && Math.sin(t * 22) > 0; dot(c, 0, r * .06, r * .92, hot ? COL[1] : '#8A5A34'); dot(c, -r * .3, -r * .22, r * .2, 'rgba(255,255,255,.28)'); line(c, '#16181D', r * .14, [r * .3, -r * .75], [r * .55, -r * 1.05]); dot(c, r * .58, -r * 1.08, r * (.16 + .07 * Math.sin(t * 30)), COL[3]); text(c, String(Math.max(1, Math.ceil(fuse))), 0, r * .12, r * .95, '#fff', { w: 800 }); return; }
  c.fillStyle = COL[2]; rrect(c, -r * .55, r * .1, r * 1.1, r * .85, r * .3); c.fill(); dot(c, 0, r * .02, r * .5, '#F3CDA8'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-r * .5, r * .05); c.quadraticCurveTo(0, r * 1.15, r * .5, r * .05); c.quadraticCurveTo(0, r * .34, -r * .5, r * .05); c.fill(); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(-r * .66, -r * .12); c.quadraticCurveTo(-r * .2, -r * .7, r * .12, -r * 1.3); c.quadraticCurveTo(r * .3, -r * .6, r * .66, -r * .12); c.quadraticCurveTo(0, -r * .34, -r * .66, -r * .12); c.fill(); for (const d of [-1, 1]) dot(c, d * r * .18, -r * .02, r * .075, '#16181D'); dot(c, 0, r * .12, r * .1, COL[4]);
}
/** L'inspecteur, avec sa casquette. */
const chief = (c, x, y, s, t) => { block(c, x - s / 2, y - s / 2, s, 8); eyes(c, x, y - s * .02, s * .15, .6, 0); c.fillStyle = COL[2]; rrect(c, x - s * .54, y - s * .64, s * 1.08, s * .26, s * .1); c.fill(); rrect(c, x - s * .1, y - s * .44, s * .78, s * .12, s * .05); c.fill(); box(c, x + s * .3, y + s * .12 + Math.sin(t * 9) * 1.2, s * .36, s * .44, 3, '#fff'); };

export const jardin = {
  id: 'jardin', name: 'Pas dans mon jardin', cat: 'adresse', secs: 0, referee: true, rounds: true, trio: true, wide: true,
  rule: 'Lance tes détritus chez tes voisins, à gauche ou à droite, avant que l\'inspecteur passe.',
  how: 'Attrape un sac et lance-le par-dessus la barrière : ce qui sort de ton écran arrive chez ton voisin, et sa couleur est sur la barrière. À chaque visite, le jardin le plus propre marque cinq points, le suivant trois, puis deux et un. Le nain de jardin rapporte trois points à qui l\'a gardé : touche-le pour qu\'il fasse demi-tour. La boue explose chez celui qui la tient. Deux ou trois surprises par partie, et la quatrième visite compte double.',
  art: P('M5 9.500C5 7 8 6.500 8.500 6.500L7 4L9.500 5L12 4L10.500 6.500C11 6.500 14 7 14 9.500C15 13 13 14 9.500 14S4 13 5 9.500Z', 'K') + L('M3 21V17M7 21V17M11 21V17M15 21V17M19 21V17', 'R', 2.6) + L('M2 19H21', 'R', 1.8) + L('M16 9L20 5M20 5H16.800M20 5V8.200', 'Y', 2.2),
  demo: [6, (c, t) => { const u = t % 3, k = t < 3 ? 1 : -1, x = u < .7 ? 26 : u < 1 ? lerp(26, 40, (u - .7) / .3) : lerp(40, 76, ease.out(clamp((u - 1) / .9, 0, 1))), X = k > 0 ? x : 100 - x, y = 48 - Math.sin(clamp((u - 1) / .9, 0, 1) * Math.PI) * 16; box(c, 3, 14, 45, 66, 6, T.panel); box(c, 52, 14, 45, 66, 6, T.panel); for (const [a, b] of [[12, 66], [36, 72], [64, 70], [88, 64], [60, 30], [40, 28]]) for (const d of [-1, 0, 1]) line(c, GRASS, 1.4, [a + d * 1.6, b], [a + d * 3, b - 5]); for (let i = 0; i < 6; i++) { box(c, 46, 17 + i * 10.5, 3.5, 8, 1.5, COL[2]); box(c, 50.5, 17 + i * 10.5, 3.5, 8, 1.5, COL[1]); } for (const [a, b] of k > 0 ? [[14, 30], [84, 40]] : [[14, 30], [30, 58]]) { c.save(); c.translate(a, b); junk(c, SAC, 6, t, 9); c.restore(); } c.save(); c.translate(X, y); c.rotate(k * clamp(u - .7, 0, 1.2) * 3); junk(c, t < 3 ? SAC : PNEU, 7, t, 9); c.restore(); if (u > .3 && u < 1.1) dot(c, X + 1, y + 5, 5, T.ink); block(c, 10, 84, 11, 1); block(c, 79, 84, 11, 2); text(c, t < 1.9 ? '2' : t < 4.9 ? '1' : '3', 28, 90, 10, T.ink, { w: 800 }); text(c, t < 1.9 ? '1' : t < 4.9 ? '2' : '1', 72, 90, 10, T.ink, { w: 800 }); }],
  server(s) {
    const R = program(s.seed), r = rng(mix(s.seed, 9751)); let k = -1, own = new Map(), top = 0, on = false, end = 0, ring = [...s.ids], shut = 0, rain = 0; const live = () => s.alive(), next = (id, d) => { const l = ring.filter(i => live().includes(i)), j = l.indexOf(id); return l[(j + d + l.length) % l.length]; };
    const add = (kind, id, o = {}) => { const i = top++; own.set(i, { id, kind, ...o }); return [i, kind, id, Math.round((.18 + r() * .64) * 100) / 100, Math.round((.12 + r() * .76) * 100) / 100, o.boom ?? 0]; };
    const start = () => {
      if (++k >= VISITS || live().length < 2 && s.ids.length > 1) { on = false; return s.end(.4); } const e = R[k], has = q => e.l.includes(q); own = new Map(); end = Math.max(s.now(), s.at) + (e.secs + (k ? .8 : 1.6)) * 1000; if (has('voisins') || !k) ring = r.shuffle([...ring]); shut = has('portail') ? e.side : 0; rain = has('pluie') ? s.now() + 4200 : 0;
      const l = []; for (const id of live()) { for (let j = 0; j < e.n; j++) l.push(add(has('pneus') && j % 3 === 1 ? PNEU : SAC, id)); } if (has('nain')) for (const id of r.shuffle([...live()]).slice(0, Math.max(1, Math.floor(live().length / 2)))) l.push(add(NAIN, id)); if (has('boue')) r.shuffle([...live()]).slice(0, Math.max(1, Math.round(live().length / 2))).forEach((id, j) => l.push(add(BOUE, id, { boom: Math.round(end - 5200 - j * 1500 - r() * 1500) }))); on = true; s.all({ k, end, ring, l });
    };
    const visit = () => {
      on = false; const n = {}, g = {}, p = {}; for (const id of live()) n[id] = g[id] = 0; for (const o of own.values()) if (n[o.id] !== undefined) { n[o.id] += WEIGHT[o.kind]; if (o.kind === NAIN) g[o.id]++; } const l = live().sort((a, b) => n[a] - n[b]); let rank = 0; l.forEach((id, j) => { if (j && n[id] > n[l[j - 1]]) rank = j; p[id] = ((l.length > 1 && rank === l.length - 1 ? 0 : PAY[rank]) + g[id] * GNOME) * R[k].x; }); s.all({ v: k, n, g, p }); s.after(1.5, () => { for (const id in p) if (p[id]) s.add(+id, p[id]); }); s.after(STOP, start);
    };
    return {
      init: start, lost(id) { for (const [i, o] of own) if (o.id === id) own.delete(i); },
      on(id, d) { if (!on || d.k !== k) return; const o = own.get(d.o); if (!o || o.id !== id || ![-1, 1].includes(d.d)) return; if (d.d === shut) return; o.id = next(id, d.d); s.all({ m: d.o, to: o.id, f: id, d: d.d, y: clamp(+d.y || .5, .05, .95), v: [clamp(Math.abs(+d.v?.[0]) || .4, .25, 3), clamp(+d.v?.[1] || 0, -2, 2)] }); },
      tick() {
        if (!on) return; const t = s.now(); if (t > end) return visit(); if (rain && t > rain) { rain = 0; s.all({ add: live().flatMap(id => [add(SAC, id), add(SAC, id)]) }); }
        for (const [i, o] of own) if (o.boom && t > o.boom) { own.delete(i); s.all({ boom: i, to: o.id, add: [0, 1, 2].map(() => add(SAC, o.id)) }); }
      },
    };
  },
  client: g => new Yard(g),
  bot(b) {
    let k = -1, own = new Map(), end = 0, at = 0, leave = new Map(); const R = program(b.seed), L = b.level, take = l => { for (const [i, kind, id] of l) { own.set(i, { id, kind }); if (id === b.id && kind === NAIN) leave.set(i, b.now() + lerp(4000, 11000, L) * (.6 + b.rng() * .8)); } };
    const go = (i, d) => b.send({ k, o: i, d, y: .15 + b.rng() * .7, v: [.5 + b.rng() * 1.1, b.rng() - .5] });
    return {
      on(_, d) { if (d.k !== undefined) { k = d.k; end = d.end; own = new Map(); leave = new Map(); at = Math.max(b.now(), b.at) + 900 + b.rng() * 700; take(d.l); } if (d.add) take(d.add); if (d.boom !== undefined) own.delete(d.boom); if (d.v !== undefined && d.n) end = 0; if (d.m !== undefined && own.has(d.m)) { const o = own.get(d.m); o.id = d.to; if (d.to === b.id && o.kind === NAIN) leave.set(d.m, b.now() + lerp(4000, 11000, L) * (.6 + b.rng() * .8)); } },
      tick() { const t = b.now(); if (!end || t > end) return; const no = R[k]?.l.includes('portail') ? R[k].side : 0, side = () => no ? -no : b.rng() < .5 ? -1 : 1; for (const [i, w] of leave) if (t > w) { leave.delete(i); if (own.get(i)?.id === b.id) go(i, side()); } if (t < at) return; at = t + lerp(1500, 560, L) * (.7 + b.rng() * .6); const l = [...own].filter(([, o]) => o.id === b.id && o.kind !== NAIN).sort((x, y) => (y[1].kind === BOUE) - (x[1].kind === BOUE)); if (l.length) { const [i, o] = l[0]; if (o.kind === PNEU) at += 500; go(i, side()); } },
    };
  },
};

class Yard {
  constructor(g) { this.g = g; this.R = program(g.seed); this.k = -1; this.it = new Map(); this.who = new Map(); this.held = new Map(); this.mud = []; this.ring = [...g.ids]; this.ms = 0; }
  /** Le terrain, sous le chemin de l'inspecteur. */
  get F() { const A = this.g.area; return { x: A.x, y: A.y + TOP, w: A.w, h: A.h - TOP }; }
  get r() { const F = this.F; return clamp(Math.min(F.w, F.h) * .085, 24, 42); }
  near(d) { const l = this.ring.filter(i => i === this.g.id || !this.g.outs.includes(i)), j = l.indexOf(this.g.id); return l[(j + d + l.length) % l.length]; }
  count(id) { let n = 0; for (const o of this.who.values()) if (o.id === id) n += WEIGHT[o.kind]; return n; }
  put(l, from) { const F = this.F, g = this.g, n = performance.now(); for (const [i, kind, id, x, y, boom] of l) { this.who.set(i, { id, kind, boom }); if (id === g.id) this.it.set(i, { i, kind, boom, x: x * F.w, y: y * F.h, vx: 0, vy: 0, a: 0, w: 0, born: n + (from ? 0 : (i % 9) * 60), dir: i % 2 ? 1 : -1 }); } }
  on(f, d) {
    if (f !== -1) return; const g = this.g, F = this.F, n = performance.now();
    if (d.k !== undefined) { this.k = d.k; this.end = d.end; this.ring = d.ring; this.it.clear(); this.who.clear(); this.held.clear(); this.res = null; this.mud = []; this.born = n; this.ms = Math.min(16000, d.end - g.now()); this.put(d.l); const e = this.R[d.k]; g.side = `Visite ${d.k + 1} sur ${VISITS}`; g.sfx(e.l.length ? 'flag' : 'go', { vol: .6 }); return; }
    if (d.boom !== undefined) { const o = this.it.get(d.boom); this.it.delete(d.boom); this.held.forEach((h, p) => h.i === d.boom && this.held.delete(p)); this.who.delete(d.boom); if (d.to === g.id) { g.sfx('boom', { vol: .9 }); g.buzz('heavy'); g.fx.shake(14); const x = o?.x ?? F.w / 2, y = o?.y ?? F.h / 2, r = rng(d.boom + 7); this.mud = Array.from({ length: 13 }, () => ({ x: clamp(x + (r() - .5) * F.w * .9, 20, F.w - 20), y: clamp(y + (r() - .5) * F.h * .8, 20, F.h - 20), r: this.r * (.7 + r() * 1.3), at: n, to: n + 2600 + r() * 1400 })); } else g.sfx('boom', { vol: .3 }); }
    if (d.add) this.put(d.add, true);
    if (d.m !== undefined) { const w = this.who.get(d.m); if (!w) return; w.id = d.to; const mine = this.it.get(d.m); if (d.to !== g.id) { if (mine) this.it.delete(d.m); return; } const m = Math.min(F.w, F.h), R = this.r * SIZE[w.kind]; this.it.set(d.m, { i: d.m, kind: w.kind, boom: w.boom, x: d.d > 0 ? -R : F.w + R, y: d.y * F.h, vx: d.d * d.v[0] * m, vy: d.v[1] * m * .6, a: 0, w: d.d * 4, born: 0, dir: d.d, new: n }); g.sfx('swish', { vol: .45 }); }
    if (d.n) { this.res = { ...d, at: n }; this.held.clear(); g.sfx('win', { vol: .4 }); }
  }
  layout() { const F = this.F; if (this.size) for (const o of this.it.values()) { o.x *= F.w / this.size[0]; o.y *= F.h / this.size[1]; } this.size = [F.w, F.h]; }
  get playing() { return this.k >= 0 && !this.res && this.g.t() >= 0 && this.g.plays; }
  down(p) { if (!this.playing) return; const F = this.F, x = p.x - F.x, y = p.y - F.y; let best = null, m = 1e9; for (const o of this.it.values()) { const d = Math.hypot(o.x - x, o.y - y); if (d < this.r * SIZE[o.kind] + 20 && d < m) { m = d; best = o; } } if (!best) return; const g = this.g; if (best.kind === NAIN) { best.dir = best.x < F.w / 2 ? 1 : -1; best.vx = best.dir * 90; best.hop = performance.now(); g.sfx('pop', { vol: .6 }); g.buzz('tick'); return; } this.held.set(p.id, { i: best.i, dx: best.x - x, dy: best.y - y, l: [[performance.now(), x, y]] }); g.sfx('pick', { vol: .5 }); g.buzz('tick'); }
  move(p) { const h = this.held.get(p.id), o = h && this.it.get(h.i); if (!o) return; const F = this.F, x = p.x - F.x, y = p.y - F.y; h.l.push([performance.now(), x, y]); if (h.l.length > 8) h.l.shift(); const lag = o.kind === PNEU ? .55 : 1; o.x = lerp(o.x, x + h.dx, lag); o.y = lerp(o.y, y + h.dy, lag); if (o.x < -4 || o.x > F.w + 4) this.fling(p.id); }
  up(p) { if (this.held.has(p.id)) this.fling(p.id); }
  cancel() { this.held.clear(); }
  fling(id) { const h = this.held.get(id), o = this.it.get(h.i); this.held.delete(id); if (!o) return; const n = performance.now(), a = h.l.find(e => n - e[0] < 110) ?? h.l.at(-1), z = h.l.at(-1), t = Math.max(.016, (z[0] - a[0]) / 1000), k = o.kind === PNEU ? .7 : 1.1, F = this.F, V = Math.min(F.w, F.h) * 4.5; o.vx = clamp((z[1] - a[1]) / t * k, -V, V); o.vy = clamp((z[2] - a[2]) / t * k, -V, V); o.w = o.vx / 60; if (Math.hypot(o.vx, o.vy) > 160) { this.g.sfx('steal', { vol: .4 }); this.g.buzz('click'); } }
  /** Un objet passe la barrière : il quitte cet écran tout de suite. */
  leave(o, d) { const F = this.F, m = Math.min(F.w, F.h), g = this.g; this.it.delete(o.i); this.held.forEach((h, p) => h.i === o.i && this.held.delete(p)); g.send({ k: this.k, o: o.i, d, y: Math.round(o.y / F.h * 100) / 100, v: [Math.round(Math.abs(o.vx) / m * 100) / 100, Math.round(o.vy / m * 100) / 100] }); const id = this.near(d); g.sfx('swish', { vol: .6 }); g.fx.burst(F.x + (d < 0 ? 4 : F.w - 4), F.y + o.y, SLOT[id], 7, 220, 6); }
  step(dt) {
    const F = this.F, e = this.R[this.k], l = [...this.it.values()], busy = new Set([...this.held.values()].map(h => h.i)), shut = e.l.includes('portail') ? e.side : 0, wind = e.l.includes('vent') ? e.side * F.w * .34 : 0, now = performance.now();
    for (const o of l) {
      const R = this.r * SIZE[o.kind]; if (busy.has(o.i) || now < o.born) continue; if (o.kind === NAIN) { o.vx = lerp(o.vx, o.dir * F.w * .1, Math.min(1, dt * 2)); o.vy = lerp(o.vy, 0, dt * 2); } else { const q = Math.exp(-DRAG[o.kind] * dt); o.vx = o.vx * q + wind * dt * (o.kind === PNEU ? .4 : 1); o.vy *= q; o.w *= Math.exp(-2 * dt); }
      o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * dt; if (o.y < R) { o.y = R; o.vy = Math.abs(o.vy) * .55; } if (o.y > F.h - R) { o.y = F.h - R; o.vy = -Math.abs(o.vy) * .55; }
      for (const d of [-1, 1]) { const past = d < 0 ? -o.x : o.x - F.w; if (d === shut) { if (past > -R && o.vx * d > 0 || past > -R + 2) { o.x = d < 0 ? R : F.w - R; o.vx = -d * Math.abs(o.vx) * .6; if (o.kind === NAIN) o.dir = -d; } } else if (past > 0 && o.vx * d > 0) { this.leave(o, d); break; } }
    }
    const a = [...this.it.values()]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const A = a[i], B = a[j], x = B.x - A.x, y = B.y - A.y, d = Math.hypot(x, y) || 1, m = (SIZE[A.kind] + SIZE[B.kind]) * this.r * .92; if (d >= m) continue; const q = (m - d) / d / 2, fa = busy.has(A.i) ? 0 : 1, fb = busy.has(B.i) ? 0 : 1; A.x -= x * q * fa; A.y -= y * q * fa; B.x += x * q * fb; B.y += y * q * fb; const v = ((B.vx - A.vx) * x + (B.vy - A.vy) * y) / d; if (v < 0) { A.vx += x / d * v * .8 * fa; A.vy += y / d * v * .8 * fa; B.vx -= x / d * v * .8 * fb; B.vy -= y / d * v * .8 * fb; } }
  }
  draw(c, dt, t) {
    const g = this.g, A = g.area, F = this.F, now = performance.now(); if (this.k < 0) return; const e = this.R[this.k], left = (this.end - g.now()) / 1000; if (this.playing) for (let k = 0; k < 2; k++) this.step(Math.min(.03, dt) / 2);
    if (this.pilot && this.playing && now > (this.pn ?? 0)) { this.pn = now + 700; const o = [...this.it.values()].find(o => o.kind !== NAIN); if (o) { const d = e.l.includes('portail') ? -e.side : this.near(-1) !== this.near(1) && g.scores[this.near(1)] > g.scores[this.near(-1)] ? 1 : -1; o.vx = d * 900; o.vy = 60; } }
    // le chemin de l'inspecteur
    const u = this.res ? 1 : clamp(1 - left * 1000 / this.ms, 0, 1), y0 = A.y + TOP * .62, xa = A.x + 26, xb = A.x + A.w - 30; line(c, T.cell, 8, [xa, y0], [xb, y0]); if (u > .01) line(c, left < 4 && !this.res ? COL[1] : T.sub, 8, [xa, y0], [lerp(xa, xb, u), y0]); chief(c, lerp(xa, xb, u), y0 - 6 - (this.res ? 0 : Math.abs(Math.sin(t * 7)) * 4), 30, t); const sec = Math.ceil(left); if (!this.res && sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 5 && g.live()) { g.sfx('tick', { vol: .7, rate: sec < 2 ? 1.5 : 1.1 }); g.buzz('tick'); } }
    // le jardin et ses barrières
    c.save(); rrect(c, F.x, F.y, F.w, F.h, 18); c.fillStyle = T.panel; c.fill(); c.clip(); const R = rng(mix(g.seed, 5)); for (let i = 0; i < 26; i++) { const x = F.x + R() * F.w, y = F.y + R() * F.h, z = 6 + R() * 5, sw = Math.sin(t * 1.6 + i) * 1.5 + (e.l.includes('vent') ? e.side * (6 + Math.sin(t * 9 + i) * 2) : 0); for (const d of [-1, 0, 1]) line(c, GRASS, 2, [x + d * 2.5, y], [x + d * 5 + sw, y - z]); }
    if (e.l.includes('vent')) for (let i = 0; i < 6; i++) { const q = (t * .7 + i * .37) % 1, x = F.x + (e.side > 0 ? q : 1 - q) * (F.w + 80) - 40, y = F.y + F.h * ((i * .29 + .1) % 1); line(c, T.line, 3, [x, y], [x - e.side * 46, y]); }
    const shut = e.l.includes('portail') ? e.side : 0; for (const d of [-1, 1]) { const id = this.near(d), k = SLOT[id], col = d === shut ? COL[8] : COL[k], x = d < 0 ? F.x : F.x + F.w - 9; for (let y = F.y + 8; y < F.y + F.h - 14; y += 30) box(c, x - (d < 0 ? 5 : 0), y, 14, 24, 5, col); }
    c.restore();
    for (const d of [-1, 1]) { const id = this.near(d), z = 34, x = d < 0 ? F.x + 12 : F.x + F.w - 12 - z, y = F.y + F.h / 2 - z / 2; if (id === g.id) continue; c.globalAlpha = .92; box(c, x - 5, y - 5, z + 10, z + 34, 10, T.cell); c.globalAlpha = 1; if (d === shut) { box(c, x + 5, y + 14, z - 10, z - 16, 4, T.ink); c.strokeStyle = T.ink; c.lineWidth = 4; c.beginPath(); c.arc(x + z / 2, y + 14, 7, Math.PI, 0); c.stroke(); } else block(c, x, y, z, SLOT[id]); text(c, String(this.res?.n[id] ?? this.count(id)), x + z / 2, y + z + 14, 18, T.ink, { w: 800 }); }
    const top = [...this.it.values()].sort((a, b) => a.y - b.y); for (const o of top) { const z = ease.back(clamp((now - o.born) / 220, 0, 1)); if (z <= .02) continue; const r = this.r * SIZE[o.kind], h = [...this.held.values()].some(h => h.i === o.i); c.save(); c.translate(F.x + o.x, F.y + o.y - (o.kind === NAIN ? Math.abs(Math.sin(now / 140)) * 5 : 0)); c.globalAlpha = .13; c.fillStyle = '#16181D'; c.beginPath(); c.ellipse(0, r * .85, r * .85, r * .24, 0, 0, TAU); c.fill(); c.globalAlpha = 1; c.scale(z * (h ? 1.14 : 1), z * (h ? 1.14 : 1)); if (o.kind === NAIN) { if (o.dir < 0) c.scale(-1, 1); } else if (o.kind !== BOUE) c.rotate(o.a); junk(c, o.kind, r, t, (o.boom - g.now()) / 1000); c.restore(); }
    for (const m of this.mud) { const a = clamp((m.to - now) / 500, 0, 1), z = ease.back(clamp((now - m.at) / 160, 0, 1)); if (a <= 0) continue; c.globalAlpha = a; dot(c, F.x + m.x, F.y + m.y, m.r * z, '#8A5A34'); dot(c, F.x + m.x + m.r * .8, F.y + m.y + m.r * .7, m.r * .32 * z, '#8A5A34'); c.globalAlpha = 1; }
    if (!this.res && this.k === 0 && t < 3.5 && t > -1) text(c, 'Lance-les par-dessus la barrière', F.x + F.w / 2, F.y + 26, 17, T.sub, { w: 700, max: F.w - 40 });
    if (!this.res) { const l = [...e.x > 1 ? ['Compte double'] : [], ...e.l.map(k => SAY[k])], q = (now - this.born) / 1000, i = Math.floor(q / 1.25), s = l[i], v = q % 1.25; if (s && t > -.5) { const z = ease.back(clamp(v / .2, 0, 1)) * (1 - clamp((v - 1.1) / .15, 0, 1)); if (z > .02) { c.save(); c.translate(F.x + F.w / 2, F.y + F.h * .3); c.scale(z, z); c.font = '800 24px Lexend, sans-serif'; const w = c.measureText(s).width + 40; box(c, -w / 2, -25, w, 50, 15, T.ink); text(c, s, 0, 2, 24, T.bg, { w: 800 }); c.restore(); } } }
    if (this.res) this.verdict(c, F, now);
  }
  verdict(c, F, now) {
    const g = this.g, r = this.res, e = (now - r.at) / 1000, ids = Object.keys(r.n).map(Number).sort((a, b) => r.p[b] - r.p[a] || r.n[a] - r.n[b]), h = Math.min(46, (F.h - 40) / ids.length), w = Math.min(F.w - 90, 270), x = F.x + (F.w - w) / 2, y0 = F.y + (F.h - h * ids.length) / 2; const u = ease.back(clamp(e / .28, 0, 1)); if (u <= .02) return; c.save(); c.translate(F.x + F.w / 2, F.y + F.h / 2); c.scale(u, u); c.translate(-F.x - F.w / 2, -F.y - F.h / 2); box(c, x - 14, y0 - 12, w + 28, h * ids.length + 24, 18, T.ink);
    ids.forEach((id, i) => { const y = y0 + (i + .5) * h, z = h * .68, a = ease.back(clamp((e - .5 - i * .12) / .25, 0, 1)); block(c, x, y - z / 2, z, SLOT[id]); c.save(); c.translate(x + z + 34, y); junk(c, SAC, z * .36, 0, 9); c.restore(); text(c, String(r.n[id]), x + z + 62, y + 2, h * .5, T.bg, { w: 800, al: 'left' }); if (r.g[id]) { c.save(); c.translate(x + z + 112, y + 3); junk(c, NAIN, z * .38, 0, 9); c.restore(); } if (a > .02) text(c, r.p[id] ? '+' + r.p[id] : '0', x + w - 4, y + 2, h * .56 * a, r.p[id] ? COL[T.dark ? 1 : 3] : T.sub, { w: 800, al: 'right' }); }); c.restore();
    if (e > .5 && !r.rung) { r.rung = true; const v = r.p[g.id]; if (v >= 5) { chord(3, 6, .9); g.buzz('heavy'); g.fx.burst(F.x + F.w / 2, y0, SLOT[g.id], 20, 340, 9); } else g.sfx(v ? 'done' : 'lose', { vol: .5 }); }
  }
}
