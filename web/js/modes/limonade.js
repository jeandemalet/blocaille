// Ça va sauter : on secoue sa bouteille en frottant, puis on fait sauter le bouchon sur quelqu'un.
// Plus elle est chargée, plus ça rapporte, mais celui qui vous touche boit tout ce que vous aviez mis dedans.
import { T, COL, SLOT, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, o as O, p as P } from '../core/art.js';
import { box, dot, line, eyes, badge } from '../core/mini.js';

const SECS = 75, FLY = 1.05, OPEN = .85, REST = 4.5, CALM = 3.2, TAU = Math.PI * 2, LAST = 15;
/** Les bouteilles : vitesse à se charger, ce qu'elles supportent, taille, couleur du verre. */
const KIND = { moyenne: [1, [72, 112], 1, '#4F9A6B'], petite: [1.75, [48, 74], .74, '#4A8FB0'], grande: [.92, [118, 165], 1.22, '#9A5A3C'], or: [1.1, [78, 108], 1, '#D9A11E'] };
const EVENT = { or: 'Bouteilles en or !', pluie: 'Plus de parapluie !', nerveux: 'Tout monte plus vite !', couronne: 'Tous sur le premier !', aveugle: 'Des bouteilles opaques !' }, WHEN = [14, 30, 46], LONG = 9;
/** Les événements de la partie, et la suite des bouteilles : la même pour tous. */
const program = seed => sac(seed, Object.keys(EVENT), 3, 87).map((k, i) => ({ k, a: WHEN[i], b: WHEN[i] + LONG }));
const cellar = seed => { const r = rng(mix(seed, 13100)), l = []; for (let i = 0; i < 90; i++) { const x = r(), k = i < 1 ? 'moyenne' : x < .4 ? 'moyenne' : x < .66 ? 'petite' : x < .92 ? 'grande' : 'or', [, [a, b]] = KIND[k]; l.push({ k, max: Math.round(lerp(a, b, r())) }); } return l; };
const now = (R, t) => R.find(e => t >= e.a && t < e.b)?.k;
/** Ce que vaut un bouchon : la pression paie de plus en plus. */
const worth = p => Math.max(1, Math.round((p / 10) ** 1.35));

export const limonade = {
  id: 'limonade', name: 'Ça va sauter', cat: 'adresse', secs: SECS, referee: true, min: 2, wide: true, trio: true,
  rule: 'Frotte pour secouer ta bouteille, puis touche un joueur : le bouchon part sur lui.',
  how: 'Plus tu secoues, plus le bouchon rapporte. Quand la bouteille tremble, elle est près d\'éclater, et tout serait perdu. Si on te touche, on gagne aussi la moitié de ce que valait ta bouteille, alors vise ceux qui ont trop attendu. Celui qui vient d\'être trempé garde sa bouteille trois secondes. Le parapluie renvoie un bouchon à son tireur si tu l\'ouvres juste avant qu\'il arrive. Les petites bouteilles montent vite, les grandes supportent beaucoup, celles en or comptent double. Trois surprises par partie, et les quinze dernières secondes comptent double.',
  art: P('M8.500 9.500C8.500 11.500 6 12.500 6 15V20.500Q6 22 7.500 22H13.500Q15 22 15 20.500V15C15 12.500 12.500 11.500 12.500 9.500Z', 'G') + Q(8.500, 5.600, 4, 'G') + P('M6 15.500H15V19H6Z', 'W') + Q(16, 2, 4, 'O') + L('M11.500 4L13.500 2.500M14 7L16 7.600', 'B', 1.8) + O(19.500, 11, 1.4, 'B'),
  demo: [5, (c, t) => { const u = t < 2.6 ? t / 2.6 : 0, sh = t < 2.4 ? Math.sin(t * 16) * 5 * Math.min(1, t * 2) : 0, f = clamp((t - 2.7) / .55, 0, 1); block(c, 68, 14, 20, 1); eyes(c, 78, 23, 3.4, -.5, .4); if (t > 3.25 && t < 4.6) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, k = ease.out(clamp((t - 3.25) / .3, 0, 1)); dot(c, 78 + Math.cos(a) * 15 * k, 24 + Math.sin(a) * 13 * k, 3.6 * (1 - clamp((t - 3.9) / .6, 0, 1)), '#F1DFA0'); } c.save(); c.translate(34, 62 + sh); c.rotate(sh * .012); flask(c, 'moyenne', 56, t < 2.7 ? u : .1, t, t < 2.7, u > .8); c.restore(); if (t < 2.4) { c.globalAlpha = .4; dot(c, 46, 62 + sh * 2.4, 6, T.ink); c.globalAlpha = 1; } else if (f > 0 && f < 1) { c.save(); c.translate(lerp(34, 78, f), lerp(32, 24, f) - Math.sin(f * Math.PI) * 14); c.rotate(f * 9); cork(c, 9); c.restore(); } if (t > 3.3 && t < 4.7) text(c, '+14', 62, 46, 13, T.ink, { w: 800 }); }],
  server(s) {
    const R = program(s.seed), C = cellar(s.seed), q = {}, n = {}, gate = {}, shield = {}, wait = {}, dry = {}; let shots = [], top = 0, dirty = true, sent = 0; for (const i of s.ids) { q[i] = 0; n[i] = 0; }
    const twice = t => t > SECS - LAST ? 2 : 1, first = () => { const l = s.alive(), m = Math.max(...l.map(i => s.score[i] ?? 0)); return l.filter(i => (s.score[i] ?? 0) === m); };
    const gold = (id, t) => C[n[id] % C.length].k === 'or' || now(R, t) === 'or' ? 2 : 1, send = (f, to, v, back) => { const k = top++; shots.push({ k, f, to, v, at: s.t() + FLY, back }); s.all({ b: k, f, to, v, r: back ? 1 : 0 }); };
    const hit = e => {
      const t = s.t(), live = s.alive(); if (!live.includes(e.to)) return; if (shield[e.to] > t && (e.back || 0) < 2) { s.all({ r: e.k, id: e.to }); send(e.to, e.f, Math.round(e.v * 1.25), (e.back || 0) + 1); return; }
      const soft = t < (dry[e.to] ?? 0) ? 1 : 0; if (!soft) dry[e.to] = t + CALM; // on ne vide pas deux fois de suite la même bouteille
      const loot = !soft && q[e.to] > 12 ? Math.round(worth(q[e.to]) * gold(e.to, t) / 2) : 0, crown = now(R, t) === 'couronne' && first().includes(e.to) && s.score[e.to] > 0 ? 8 : 0, v = (e.v + loot + crown) * twice(t); if (!soft) { if (q[e.to] > 12) n[e.to]++; q[e.to] = 0; dirty = true; } s.all({ h: e.k, f: e.f, to: e.to, v, l: loot, n: n[e.to], z: soft }); if (live.includes(e.f)) s.add(e.f, v);
    };
    return {
      on(id, d) {
        const t = s.t(); if (q[id] === undefined || t < 0 || !s.alive().includes(id)) return;
        if (d.q !== undefined && d.n === n[id]) { q[id] = clamp(+d.q || 0, 0, 170); dirty = true; return; }
        if (d.u) { if (now(R, t) === 'pluie' || t < (wait[id] ?? 0)) return; shield[id] = t + OPEN + .12; wait[id] = t + REST - .15; s.all({ u: id }); return; }
        if (d.x && d.n === n[id]) { n[id]++; q[id] = 0; dirty = true; s.all({ x: id, n: n[id] }); return; }
        if (d.s !== undefined && d.n === n[id] && d.s !== id && s.alive().includes(d.s) && t > (gate[id] ?? 0)) { gate[id] = t + .35; const p = clamp(+d.p || 0, 0, C[n[id] % C.length].max + 2); if (p < 8) return; const v = worth(p) * gold(id, t); n[id]++; q[id] = 0; dirty = true; send(id, d.s, v); s.all({ n: n[id], i: id }); }
      },
      lost(id) { shots = shots.filter(e => e.to !== id); },
      tick() { const t = s.t(), l = shots.filter(e => t >= e.at); if (l.length) { shots = shots.filter(e => t < e.at); l.forEach(hit); } if (dirty && s.now() > sent + 190) { dirty = false; sent = s.now(); s.all({ q: s.ids.map(i => Math.round(q[i])) }); } },
    };
  },
  client: g => new Shake(g),
  bot(b) {
    const R = program(b.seed), C = cellar(b.seed), L = b.level, seen = {}; let n = 0, p = 0, aim = 0, last = 0, said = 0, at = 1 + b.rng(), stun = 0, cool = 0, open = 0; const want = () => { const m = C[n % C.length].max; aim = m * clamp(lerp(.42, .8, L) + (b.rng() - .5) * lerp(.7, .3, L), .2, 1.06); at = b.t() + lerp(.9, .35, L) + b.rng() * .5; }; want();
    return {
      on(_, d) { if (d.q && b.ids) b.ids.forEach((i, k) => { seen[i] = d.q[k]; }); if (d.n !== undefined && !d.z && (d.i === b.id || d.x === b.id || d.to === b.id)) { if (d.n !== n) { n = d.n; want(); } p = 0; } if (d.to === b.id && d.h !== undefined && !d.z) { p = 0; stun = b.t() + .9; } if (d.b !== undefined && d.to === b.id && b.rng() < lerp(.12, .62, L)) open = b.t() + FLY - lerp(.75, .4, L) + b.rng() * lerp(.4, .1, L); },
      tick(t) {
        const dt = Math.min(.1, t - last); last = t; if (t < 0 || !b.live()) return; if (open && t > open) { open = 0; if (t > cool && now(R, t) !== 'pluie') { cool = t + REST; b.send({ u: 1 }); } } if (t < stun || t < at) return;
        const B = C[n % C.length]; p += dt * lerp(26, 47, L) * KIND[B.k][0] * (now(R, t) === 'nerveux' ? 1.6 : 1); if (p > B.max) { b.send({ x: 1, n }); p = 0; at = t + 1.2; return; } if (t - said > .3) { said = t; b.send({ q: Math.round(p), n }); }
        const l = b.foes(); if (p > aim && l.length) { const to = b.rng() < lerp(.25, .85, L) ? l.reduce((a, i) => (seen[i] ?? 0) > (seen[a] ?? 0) ? i : a) : b.rng.pick(l); b.send({ s: to, p: Math.round(p), n }); p = 0; at = t + .8; }
      },
    };
  },
};

const cork = (c, s) => { box(c, -s * .3, -s * .5, s * .6, s * .62, s * .1, '#C98A55'); box(c, -s * .42, -s * .62, s * .84, s * .3, s * .12, '#A86E40'); };
/** Une bouteille de hauteur h, centrée en 0 : u est sa pression, de 0 à 1. */
function flask(c, k, h, u, t, shut = true, wild = false, blind = false) {
  const w = h * .36, col = KIND[k][3], y0 = -h / 2, nw = w * .36, sh = y0 + h * .3; if (shut) { c.save(); c.translate(0, y0 + h * .03); cork(c, w * .55); c.restore(); }
  const body = () => { c.beginPath(); c.moveTo(-nw / 2, y0 + h * .03); c.lineTo(nw / 2, y0 + h * .03); c.lineTo(nw / 2, sh - h * .08); c.bezierCurveTo(nw / 2, sh + h * .06, w / 2, sh + h * .06, w / 2, sh + h * .2); c.lineTo(w / 2, h / 2 - w * .16); c.quadraticCurveTo(w / 2, h / 2, w / 2 - w * .16, h / 2); c.lineTo(-w / 2 + w * .16, h / 2); c.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - w * .16); c.lineTo(-w / 2, sh + h * .2); c.bezierCurveTo(-w / 2, sh + h * .06, -nw / 2, sh + h * .06, -nw / 2, sh - h * .08); c.closePath(); };
  body(); c.fillStyle = shade(col, -.3); c.fill(); if (blind) { c.save(); body(); c.clip(); box(c, -w, y0, w * 2, h, 0, '#3A3F49'); text(c, '?', 0, h * .2, w * .6, '#FFFFFF', { w: 800 }); c.restore(); return; }
  c.save(); body(); c.clip(); const top = lerp(h / 2 - h * .5, y0 + h * .05, clamp(u, 0, 1)), foam = h * (.03 + .16 * u); box(c, -w, top, w * 2, h, 0, wild ? COL[1] : k === 'or' ? COL[3] : COL[7]); box(c, -w, top, w * 2, foam, 0, '#FFF6DC'); for (let i = 0; i < 5; i++) dot(c, (-.4 + i * .2) * w, top + foam, w * .13, '#FFF6DC');
  for (let i = 0; i < 9; i++) { const q = (t * (.25 + u * .9) + i * .37) % 1, y = lerp(h / 2, top + foam, q); dot(c, (((i * .619) % 1) - .5) * w * .8 + Math.sin(t * 3 + i) * 1.2, y, w * (.025 + (i % 3) * .014), 'rgba(255,255,255,.65)'); } box(c, -w * .38, sh + h * .16, w * .1, h * .36, w * .05, 'rgba(255,255,255,.35)'); c.restore();
  c.fillStyle = '#FFFFFF'; c.fillRect(-w / 2, h * .12, w, h * .2); c.fillStyle = COL[k === 'or' ? 7 : 1]; c.fillRect(-w / 2, h * .16, w, h * .12);
}
/** Un parapluie ouvert, vu de face. */
const brolly = (c, x, y, r, col) => { line(c, T.ink, r * .1, [x, y - r * .2], [x, y + r * .8]); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, Math.PI, 0); for (let i = 2; i >= 0; i--) { const a = x - r + i * r * 2 / 3; c.quadraticCurveTo(a + r / 3, y - r * .3, a, y); } c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(x, y - r * .04, r * .34, r * .9, 0, Math.PI, 0); c.fill(); };

class Shake {
  constructor(g) { this.g = g; this.R = program(g.seed); this.C = cellar(g.seed); this.n = 0; this.p = 0; this.lv = {}; this.shots = []; this.wet = []; this.rub = 0; this.off = 0; this.born = -9; this.cool = -9; this.up_ = {}; this.hits = {}; this.push = 0; this.did = 0; }
  get B() { return this.C[this.n % this.C.length]; }
  layout() {
    const A = this.g.area, lie = A.w > A.h, l = this.g.others, m = Math.max(1, l.length), z = this.z = clamp(Math.min(((A.w - 20) / m - 6) / 1.72, A.h * .13), 30, lie ? 58 : 66), rowH = this.rowH = z * 1.55 + 16; this.seat = l.map((id, i) => { const u = m < 2 ? .5 : i / (m - 1), w = Math.min(A.w - z * 1.72 - 20, (m - 1) * z * 2.6); return { id, x: A.x + A.w / 2 + (u - .5) * w, y: A.y + z * .72 + 8 + (m > 2 ? Math.sin(u * Math.PI) * -4 + 4 : 0) }; });
    const top = A.y + rowH; this.X = A.x + A.w / 2; this.Hb = Math.min((A.h - rowH) * .74, 380); this.Y = top + (A.h - rowH) / 2 + 12; const b = clamp(Math.min(A.w, A.h) * .22, 64, 92); this.btn = { x: A.x + A.w - b / 2 - 10, y: A.y + A.h - b / 2 - 10, r: b / 2 };
  }
  at(id) { const s = this.seat.find(e => e.id === id); return id === this.g.id || !s ? { x: this.X, y: this.Y - this.Hb * .1 } : s; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, t = g.t(), me = g.id; if (d.q) g.ids.forEach((i, k) => { this.lv[i] = d.q[k]; });
    if (d.b !== undefined) { this.shots.push({ k: d.b, f: d.f, to: d.to, v: d.v, at: t }); g.sfx('pop', { vol: d.f === me ? 1 : d.to === me ? .8 : .35, rate: d.r ? 1.4 : .9 }); if (d.to === me) { g.sfx('warn', { vol: .6 }); g.buzz('twice'); } }
    if (d.u !== undefined) { this.up_[d.u] = t; g.sfx('swish', { vol: d.u === me ? .6 : .2 }); }
    if (d.r !== undefined && d.id !== undefined) { this.shots = this.shots.filter(e => e.k !== d.r); const p = this.at(d.id); g.fx.ring(p.x, p.y, 80, SLOT[d.id]); g.sfx('hit', { vol: .7, rate: 1.3 }); if (d.id === me) { g.fx.text(p.x, p.y - 80, 'Renvoyé !', { size: 28 }); g.buzz('heavy'); } }
    if (d.h !== undefined) { this.shots = this.shots.filter(e => e.k !== d.h); this.hits[d.to] = t; if (!d.z) this.lv[d.to] = 0; const p = this.at(d.to); g.fx.burst(p.x, p.y, 3, 20, 380, 10); g.fx.burst(p.x, p.y, SLOT[d.f], 10, 300, 8); g.fx.text(p.x, p.y + (d.to === me ? -30 : this.z * .5), '+' + d.v, { size: 22 + Math.min(20, d.v), color: g.color(d.f) }); if (d.f === me) { chord(3 + Math.min(8, d.v >> 2), 4, .8); g.buzz('heavy'); if (d.l) g.fx.text(clamp(p.x, g.area.x + 72, g.area.x + g.area.w - 72), p.y + this.z * 1.25, 'Quel butin !', { size: 20 }); }
      if (d.to === me && d.z) { g.sfx('hit', { vol: .5 }); g.buzz('click'); g.fx.shake(4); } else if (d.to === me) { if (d.n !== undefined && d.n !== this.n) this.swap(d.n, t); this.p = 0; this.stun = t + .9; this.soak(); g.sfx('splash', { vol: 1 }); g.buzz('fall'); g.fx.shake(12); } else g.sfx('splash', { vol: d.f === me ? .8 : .25 }); }
    if (d.x !== undefined && d.x !== me) { const p = this.at(d.x); this.hits[d.x] = t; g.fx.burst(p.x, p.y, 3, 16, 300, 9); g.sfx('splash', { vol: .25 }); }
    if (d.i === me && d.n !== this.n) this.swap(d.n, t);
  }
  /** Une bouteille neuve arrive par la droite. */
  swap(n, t) { this.n = n; this.p = 0; this.born = t; this.flat = false; }
  soak() { const A = this.g.area, r = rng(this.n * 31 + 7), t = performance.now(); this.wet = Array.from({ length: 15 }, () => ({ x: A.x + r() * A.w, y: A.y + this.rowH + r() * (A.h - this.rowH), r: 12 + r() * 38, at: t, to: t + 900 + r() * 800, v: 10 + r() * 40 })); }
  get free() { const g = this.g, t = g.t(); return g.live() && t > (this.stun ?? -9) && t > this.born + .25; }
  down(p) {
    const g = this.g, t = g.t(); if (!g.live()) return; const b = this.btn; if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 10) { this.shield(); return; }
    const s = this.seat.filter(e => !g.outs.includes(e.id)).map(e => [Math.hypot(p.x - e.x, (p.y - e.y - this.z * .25) * .8), e.id]).sort((a, b) => a[0] - b[0])[0]; if (p.y < g.area.y + this.rowH && s && s[0] < this.z * 1.15) { this.fire(s[1]); return; }
    this.fing = p.id; this.last = p; this.dir = 0;
  }
  move(p) { if (p.id !== this.fing || !this.last) return; const dx = p.x - this.last.x, dy = p.y - this.last.y, d = Math.hypot(dx, dy); this.last = p; this.off = clamp(this.off + dy * .5, -26, 26); if (!this.free) return; this.shake(d); const s = Math.sign(Math.abs(dy) > Math.abs(dx) ? dy : dx); if (s && s !== this.dir) { this.dir = s; this.g.buzz('tick'); this.g.sfx('splash', { vol: .12 + this.p * .002, rate: 1.4 + this.p * .006 }); } }
  up(p) { if (p.id === this.fing) this.fing = undefined; } cancel() { this.fing = undefined; }
  /** d points de frottement : la bouteille monte, et peut éclater. */
  shake(d) { const g = this.g, t = g.t(), k = KIND[this.B.k][0] * (now(this.R, t) === 'nerveux' ? 1.6 : 1); this.p += Math.min(d, 60) * .021 * k; this.did++; if (this.p > this.B.max) { g.send({ x: 1, n: this.n }); g.sfx('boom', { vol: .7, rate: 1.3 }); g.sfx('splash', { vol: 1 }); g.buzz('fall'); g.fx.shake(14); g.fx.burst(this.X, this.Y - this.Hb * .4, 3, 34, 520, 13); g.fx.text(this.X, this.Y - this.Hb * .3, 'Éclatée !', { size: 34, color: COL[1] }); this.soak(); this.stun = t + 1.1; this.swap(this.n + 1, t + .6); } }
  fire(id) { const g = this.g; if (!this.free || this.flat) return; if (this.p < 8) { g.sfx('tap', { vol: .4 }); this.empty = g.t(); return; } this.flat = true; this.shot1 = true; g.send({ s: id, p: Math.round(this.p), n: this.n }); this.p = 0; g.fx.burst(this.X, this.Y - this.Hb * .5, 3, 16, 380, 10); g.fx.shake(5); g.buzz('heavy'); }
  shield() { const g = this.g, t = g.t(); if (t < this.cool || now(this.R, t) === 'pluie') { g.sfx('tap', { vol: .3 }); return; } this.cool = t + REST; g.send({ u: 1 }); g.buzz('click'); }
  draw(c, dt, t) {
    const g = this.g, A = g.area, D = T.dark, ev = now(this.R, t), B = this.B, near = this.p > B.max - 14, blind = ev === 'aveugle'; if (g.live()) { if (this.pilot) this.robot(dt, t); this.p = Math.max(0, this.p - dt * 2.2); const n = performance.now(); if (n - this.push > 260 && !this.flat) { this.push = n; const q = Math.round(this.p); if (q !== this.told) { this.told = q; g.send({ q, n: this.n }); } } }
    if (this.flat && t > this.born + 2.5 && !this.fl) this.fl = t; if (this.fl) { if (!this.flat) this.fl = 0; else if (t > this.fl + 1.5) { this.flat = false; this.fl = 0; } }
    g.side = t > SECS - LAST ? 'Compte double' : ''; rrect(c, A.x, A.y, A.w, A.h, 18); c.fillStyle = T.panel; c.fill(); c.save(); rrect(c, A.x, A.y, A.w, A.h, 18); c.clip(); const fy = Math.min(A.y + A.h - 8, this.Y + this.Hb * .5 - 6); box(c, A.x, fy, A.w, A.h, 0, T.cell);
    // Les autres : leur bloc, et leur bouteille qui se remplit
    const lead = ev === 'couronne' ? Math.max(...g.ids.map(i => g.scores[i] ?? 0)) : 1e9;
    for (const s of this.seat) { const gone = g.outs.includes(s.id), z = this.z, hit = t - (this.hits[s.id] ?? -9), u = clamp((this.lv[s.id] ?? 0) / 120, 0, 1), wob = u > .5 ? Math.sin(t * 40) * u * 1.6 : 0; if (gone) continue; box(c, s.x - z * .86, s.y - z * .66, z * 1.72, z * 1.5, 14, T.cell); block(c, s.x - z * .72, s.y - z * .42 + (hit < .4 ? Math.sin(hit * 30) * 4 : 0), z * .86, SLOT[s.id]); eyes(c, s.x - z * .29, s.y - z * .02, z * .13, 0, .7, hit < .9); c.save(); c.translate(s.x + z * .47 + wob, s.y + z * .02); flask(c, 'moyenne', z * 1.16, u, t + s.id, true, false, blind); c.restore(); text(c, g.name(s.id), s.x, s.y + z * .66, 13, T.ink, { w: 700, max: z * 1.6 }); if (g.scores[s.id] >= lead && lead > 0) { c.fillStyle = COL[3]; const x = s.x - z * .29, y = s.y - z * .42, a = z * .26; c.beginPath(); c.moveTo(x - a, y); c.lineTo(x - a * 1.1, y - a * .9); c.lineTo(x - a * .45, y - a * .4); c.lineTo(x, y - a); c.lineTo(x + a * .45, y - a * .4); c.lineTo(x + a * 1.1, y - a * .9); c.lineTo(x + a, y); c.fill(); } const w = t - (this.up_[s.id] ?? -9); if (w < OPEN) brolly(c, s.x - z * .1, s.y - z * .1, z * .7 * ease.back(clamp(w / .15, 0, 1)), g.color(s.id)); if (this.p > 30 && !this.shot1 && Math.sin(t * 6) > 0) { rrect(c, s.x - z * .86 - 2, s.y - z * .66 - 2, z * 1.72 + 4, z * 1.5 + 4, 16); c.strokeStyle = T.ink; c.lineWidth = 3; c.stroke(); } }
    // Ma bouteille
    this.off *= Math.exp(-dt * 9); const [, , size] = KIND[B.k], h = this.Hb * size / 1.22, u = this.p / 128, fresh = ease.out(clamp((t - this.born) / .35, 0, 1)), jit = near ? 4 * (1 + (this.p - B.max + 14) / 14) : u > .45 ? 1 : 0; if (!this.flat && t >= this.born) { c.save(); c.translate(this.X + (1 - fresh) * A.w + Math.sin(t * 71) * jit, fy + 4 - h / 2 + this.off + Math.cos(t * 83) * jit * .6); c.rotate(this.off * .004 + Math.sin(t * 63) * jit * .006); flask(c, ev === 'or' ? 'or' : B.k, h, u, t, true, near && Math.sin(t * 26) > 0, blind); c.restore(); }
    if (near && t > (this.hiss ?? 0) && g.live()) { this.hiss = t + .16; g.sfx('tick', { vol: .5, rate: 1.7 }); g.buzz('tick'); }
    if (t >= this.born && !this.flat) { const x = this.X - this.Hb * .32 - 18, v = worth(this.p) * (B.k === 'or' || ev === 'or' ? 2 : 1) * (t > SECS - LAST ? 2 : 1); if (this.p >= 8 && !blind) { text(c, '+' + v, x, fy - h * .42, 30 + Math.min(22, v * .7), near ? COL[1] : T.ink, { w: 800 }); } if (B.k === 'or' || ev === 'or') badge(c, x, fy - h * .42 + 40, 2, 1); }
    // Les bouchons en vol
    this.shots = this.shots.filter(e => t < e.at + FLY + .6); for (const e of this.shots) { const u = clamp((t - e.at) / FLY, 0, 1), a = this.at(e.f), b = this.at(e.to), mine = e.to === g.id, x = lerp(a.x, b.x, u), y = lerp(e.f === g.id ? fy - this.Hb * .8 : a.y, b.y, u) - Math.sin(u * Math.PI) * (e.f !== g.id && !mine ? 46 : 26), s = mine ? lerp(20, 96, u * u) : lerp(e.f === g.id ? 50 : 22, 24, u); for (let i = 1; i < 5; i++) { const q = Math.max(0, u - i * .035); c.globalAlpha = .5 - i * .1; dot(c, lerp(a.x, b.x, q), lerp(e.f === g.id ? fy - this.Hb * .8 : a.y, b.y, q) - Math.sin(q * Math.PI) * (e.f !== g.id && !mine ? 46 : 26), s * (.34 - i * .05), g.color(e.f)); } c.globalAlpha = 1; c.save(); c.translate(x, y); c.rotate(u * 11); cork(c, s); c.restore(); }
    const mineUp = t - (this.up_[g.id] ?? -9); if (mineUp < OPEN) brolly(c, this.X, this.Y - this.Hb * .1, this.Hb * .44 * ease.back(clamp(mineUp / .13, 0, 1)), g.color(g.id));
    for (const w of this.wet) { const n = performance.now(), a = clamp((w.to - n) / 350, 0, 1); if (!a) continue; const y = w.y + (n - w.at) / 1000 * w.v; c.globalAlpha = a * .85; dot(c, w.x, y, w.r * ease.out(clamp((n - w.at) / 120, 0, 1)), '#F1DFA0'); dot(c, w.x - w.r * .3, y - w.r * .3, w.r * .22, '#FFFFFF'); } c.globalAlpha = 1; c.restore();
    // Le parapluie, et le moment où il faut l'ouvrir
    const b = this.btn, off = ev === 'pluie', left = clamp((this.cool - t) / REST, 0, 1), come = this.shots.find(e => e.to === g.id), hot = come && !left && !off, z = hot ? 1 + Math.sin(t * 20) * .07 : 1; if (g.plays) { dot(c, b.x, b.y, b.r * z, hot ? COL[1] : off || left ? T.cell : g.color(g.id)); brolly(c, b.x, b.y - b.r * .02, b.r * .54, off || left ? T.sub : '#FFFFFF'); if (left) { c.strokeStyle = T.sub; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(b.x, b.y, b.r - 4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - left)); c.stroke(); } if (off) line(c, COL[1], 5, [b.x - b.r * .5, b.y - b.r * .5], [b.x + b.r * .5, b.y + b.r * .5]); }
    // Le premier geste, puis le second
    if (g.live() && !this.shot1) { const x = this.X + this.Hb * .28, y = this.Y; if (this.did < 14) { const q = Math.sin(t * 9) * 34; c.globalAlpha = .55; dot(c, x, y + q, 15, T.ink); c.globalAlpha = 1; line(c, T.sub, 3.5, [x + 26, y - 36], [x + 26, y + 36]); line(c, T.sub, 3.5, [x + 19, y - 29], [x + 26, y - 37], [x + 33, y - 29]); line(c, T.sub, 3.5, [x + 19, y + 29], [x + 26, y + 37], [x + 33, y + 29]); } else if (this.p > 30) text(c, 'Touche quelqu\'un', this.X, A.y + this.rowH + 14, 19, T.ink, { w: 800 }); } if (this.empty && t < this.empty + 1) text(c, 'Secoue d\'abord', this.X, A.y + this.rowH + 14, 19, COL[1], { w: 800 });
    // L'annonce d'un événement
    const e = this.R.find(e => t > e.a - .1 && t < e.a + 1.9) ?? (t > SECS - LAST && t < SECS - LAST + 1.6 ? { a: SECS - LAST, k: 'fin' } : null); if (e) { if (this.rang !== e.a) { this.rang = e.a; g.sfx('flag', { vol: .8 }); g.buzz('heavy'); } const s = e.k === 'fin' ? 'Tout compte double !' : EVENT[e.k], q = ease.back(clamp((t - e.a + .1) / .22, 0, 1)) * (1 - clamp((t - e.a - 1.4) / .2, 0, 1)); if (q > .02) { c.save(); c.translate(this.X, A.y + this.rowH + 34); c.scale(q, q); c.font = '800 21px Lexend, sans-serif'; const w = c.measureText(s).width + 36; box(c, -w / 2, -22, w, 44, 14, T.ink); text(c, s, 0, 2, 21, T.bg, { w: 800 }); c.restore(); } }
  }
  /** Pour les photos : une main qui frotte, vise et se protège. */
  robot(dt, t) { if (!this.free) return; this.shake(dt * 1750); this.off = Math.sin(t * 24) * 16; const e = this.shots.find(e => e.to === this.g.id); if (e && t > e.at + FLY - .5) this.shield(); if (this.p > this.B.max * (.55 + (this.n * 7 % 5) * .1)) { const l = this.g.foes(); if (l.length) this.fire(l.reduce((a, i) => (this.lv[i] ?? 0) > (this.lv[a] ?? 0) ? i : a)); } }
}
