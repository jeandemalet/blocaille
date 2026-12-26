// Le lasso : des moutons numérotés, une boucle au doigt, et le total doit tomber juste.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { o as O, l as L, q as Q } from '../core/art.js';

const H = 150, TOP = 24, R = 6.2, hyp = Math.hypot, PAY = [0, 1, 2, 4, 7, 11, 16], TAU = Math.PI * 2;
/** Le point est-il dans la boucle ? */
const inside = (l, x, y) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [u, v] = l[j]; if (b > y !== v > y && x < (u - a) * (y - b) / (v - b) + a) on = !on; } return on; };
class Lasso extends Play {
  constructor(seed) { super(seed, 7793); this.H = H; this.l = []; this.path = null; this.no = 0; this.hop = []; this.done = 0; this.want = 10; this.herd = 9; this.wild = 0; for (let i = 0; i < this.herd; i++) this.born(true); this.fair(); }
  born(first) { const { r } = this, late = clamp(this.done / 14, 0, 1), v = 1 + Math.floor(r() ** lerp(1.15, 1, late) * lerp(6, 9, late)); let best = [50, 80], top = -1; for (let i = 0; i < 14; i++) { const x = 10 + r() * 80, y = TOP + 12 + r() * (H - TOP - 24), d = Math.min(60, ...this.l.map(o => hyp(o.x - x, o.y - y))); if (d > top) { top = d; best = [x, y]; } } this.l.push({ id: ++this.no, v, x: best[0], y: best[1], a: r() * TAU, w: r() * 7, gold: r() < .1, t: first ? -9 : this.t, u: 0 }); }
  /** Il y a toujours de quoi faire : sinon un mouton change de numéro. */
  fair() { const l = this.l.filter(o => !o.wolf); for (let k = 0; k < 40; k++) { const s = new Set([0]); for (const o of l) for (const v of [...s]) s.add(v + o.v); if (s.has(this.want)) return; const o = this.r.pick(l); o.v = 1 + this.r.int(6); } }
  get sum() { return this.path ? this.caught.reduce((a, o) => a + o.v, 0) : 0; }
  get caught() { return this.path?.length > 3 ? this.l.filter(o => inside(this.path, o.x, o.y)) : []; }
  recv() { const { rb } = this; if (this.l.filter(o => o.wolf).length > 1) return; this.l.push({ id: ++this.no, v: 0, wolf: true, x: rb() < .5 ? 4 : 96, y: TOP + 20 + rb() * 90, a: rb() * TAU, w: 0, t: this.t, till: this.t + 10, u: 0 }); this.ev.push(['say', 'Le loup !', 50, 50], ['sfx', 'warn', { vol: .4 }]); }
  down(x, y, id) { if (this.path) return; this.pen = id; this.path = [[x, y]]; this.t0 = this.t; } move(x, y, id) { if (this.pen !== id || !this.path) return; const p = this.path.at(-1); if (hyp(p[0] - x, p[1] - y) > 1.6) { this.path.push([x, y]); const n = this.caught.length; if (n !== this.nb) { if (n > (this.nb ?? 0)) this.ev.push(['sfx', 'pick', { vol: .4, rate: 1 + n * .1 }, 'tick']); this.nb = n; } if (this.path.length > 260) this.path.splice(0, 1); } }
  up(x, y, id, off) {
    if (!this.path || this.pen !== id && !off) return; const l = this.caught, s = this.sum, P = this.path; this.path = null; this.pen = null; this.nb = 0; if (off || !l.length) return; if (l.some(o => o.wolf)) { this.fail(P, l, 'Le loup est dedans'); return; } if (s !== this.want) { this.fail(P, l, `${s}, pas ${this.want}`); return; }
    const n = l.length, v = PAY[Math.min(6, n)] + l.filter(o => o.gold).length * 3, cx = l.reduce((a, o) => a + o.x, 0) / n, cy = l.reduce((a, o) => a + o.y, 0) / n; this.add(v, cx, cy); this.combo++; this.done++; this.loop = { P, t: this.t, ok: true }; for (const o of l) { this.hop.push({ ...o, t: this.t + this.l.indexOf(o) * .015 }); this.l.splice(this.l.indexOf(o), 1); this.ev.push(['burst', o.gold ? 3 : 0, o.x, o.y, 6, 200, 7]); } this.ev.push(['note', 2 + n * 2, .8], ['note', 6 + n * 2, .6], ['sfx', 'done', { vol: .4 }, 'heavy']); if (n > 3 && this.t > (this.sentAt ?? 0)) { this.sentAt = this.t + 8; this.ev.push(['send', 1], ['shake', 5]); }
    this.want = this.done < 5 || this.r() < .5 ? 10 : 7 + this.r.int(10); this.asked = this.t; while (this.l.filter(o => !o.wolf).length < this.herd + Math.min(3, this.done >> 2)) this.born(); this.fair();
  }
  fail(P, l, why) { this.combo = 0; this.loop = { P, t: this.t }; for (const o of l) o.no = this.t; this.ev.push(['say', why, 50, 40], ['sfx', 'bad', { vol: .7 }, 'twice'], ['shake', 6]); }
  step(dt) {
    const t = this.t += dt, v = lerp(2.4, 6.5, clamp(t / 70, 0, 1)); this.l = this.l.filter(o => !(o.till < t)); for (const o of this.l) { o.w += dt; const go = o.wolf ? 1 : Math.max(0, Math.sin(o.w * .9)); o.a += Math.sin(o.w * .37 + o.id) * dt * .9; o.u = go; const k = v * (o.wolf ? 2.2 : 1) * go; o.x += Math.cos(o.a) * k * dt; o.y += Math.sin(o.a) * k * dt; if (o.x < 8 || o.x > 92) { o.a = Math.PI - o.a; o.x = clamp(o.x, 8, 92); } if (o.y < TOP + 9 || o.y > H - 9) { o.a = -o.a; o.y = clamp(o.y, TOP + 9, H - 9); } }
    for (let i = 0; i < this.l.length; i++) for (let j = i + 1; j < this.l.length; j++) { const a = this.l[i], b = this.l[j], x = b.x - a.x, y = b.y - a.y, d = hyp(x, y) || .1, q = 15 - d; if (q > 0) { const k = q * 3 * dt / d; a.x -= x * k; a.y -= y * k; b.x += x * k; b.y += y * k; } } this.hop = this.hop.filter(o => t - o.t < .8);
  }
  /** Le robot cherche un rond qui fait le compte, puis le trace. */
  auto(dt) {
    const { rb, lv, t } = this; if (this.plan) { const p = this.plan; p.k += dt / p.d; if (p.k >= 1) { this.up(0, 0, 77); this.plan = null; this.wt = t + lerp(1.6, .5, lv); return; } const a = p.a + p.k * TAU * 1.02; this.move(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r, 77); return; } if (t < (this.wt ??= t + lerp(2.6, 1, lv))) return;
    let best = null; for (let i = 0; i < 26; i++) { const x = 12 + rb() * 76, y = TOP + 12 + rb() * 102, l = this.l.map(o => ({ o, d: hyp(o.x - x, o.y - y) })).sort((a, b) => a.d - b.d); let s = 0; for (let k = 0; k < l.length; k++) { if (l[k].o.wolf) break; s += l[k].o.v; if (s > this.want) break; const gap = (l[k + 1]?.d ?? l[k].d + 14) - l[k].d; if (s === this.want && gap > 4 && (!best || k > best.n)) best = { x, y, r: Math.max(6, l[k].d + gap / 2), n: k }; } } if (!best) { this.wt = t + .35; return; } this.plan = { ...best, k: 0, a: rb() * TAU, d: lerp(1.3, .6, lv) }; this.down(best.x + Math.cos(this.plan.a) * best.r, best.y + Math.sin(this.plan.a) * best.r, 77); this.wt = null;
  }
  look() { return this.l.flatMap(o => [o.x, o.y, 5.4, o.wolf ? 1 : o.gold ? 3 : 0]); }
}
const wool = (c, x, y, k, o, t, on) => {
  c.save(); c.translate(x, y); c.scale(k, k); const D = T.dark, W = o.gold ? '#F2C75A' : D ? '#E9ECF1' : '#FFFFFF', S = o.gold ? '#C08F1F' : D ? '#AEB5C0' : '#B9C0CA', side = Math.cos(o.a) < 0 ? -1 : 1, j = Math.sin(o.w * 9) * o.u; for (const d of [-2.6, 2.6]) box(c, d - .8 + j * .7 * Math.sign(d), 4, 1.6, 3.4, .7, '#2B2F37'); const p = [[0, 0, 5], [-3.8, -1, 3.2], [3.8, -1, 3.2], [-2.6, 2.6, 3], [2.6, 2.6, 3], [0, -3.4, 3.5]]; for (const [a, b, r] of p) dot(c, a, b + .8, r + .5, S); for (const [a, b, r] of p) dot(c, a, b, r, on ? COL[3] : W); box(c, side * 5.4 - 1.9, -3.6, 3.8, 4.8, 1.7, '#2B2F37'); dot(c, side * 5.9, -2, .6, '#fff'); text(c, String(o.v), -side * .5, .4, 7.4, '#16181D', { w: 800 }); c.restore();
};
const wolf = (c, o) => { c.save(); c.translate(o.x, o.y); if (Math.cos(o.a) < 0) c.scale(-1, 1); const g = '#6D7480'; c.fillStyle = g; c.beginPath(); c.moveTo(-6, -1); c.quadraticCurveTo(-11, -4, -10, -7); c.quadraticCurveTo(-7, -5, -5, -3); c.fill(); for (const d of [-3.6, 2.6]) box(c, d + Math.sin(o.w * 14 + d) * .8, 2, 1.9, 5, .8, shade(g, -.25)); box(c, -6, -4, 11.5, 8, 3.4, g); box(c, 3, -7, 7, 6.6, 2, g); box(c, 7.6, -4, 4.6, 2.8, 1.1, shade(g, .25)); c.beginPath(); c.moveTo(3.6, -6); c.lineTo(4.4, -10); c.lineTo(6.6, -6.6); c.fill(); dot(c, 7, -4.8, .75, '#E4AF33'); dot(c, 12, -3.6, .7, '#16181D'); c.restore(); };
class LassoView extends Stand {
  world(c, s) {
    const t = s.t, D = T.dark, k = SLOT[this.g.id], got = s.caught, sum = s.sum, fit = sum === s.want && !got.some(o => o.wolf), over = sum > s.want; c.fillStyle = D ? '#262B33' : '#E3E8D2'; c.fillRect(0, TOP - 2, 100, H); for (let i = 0; i < 26; i++) { const x = (i * 37 + 11) % 97 + 1, y = TOP + 4 + (i * 53) % 118; c.strokeStyle = D ? '#343B45' : '#C9D3AB'; c.lineWidth = .8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 1.2, y - 1.8); c.lineTo(x, y); c.lineTo(x + 1.2, y - 1.8); c.stroke(); }
    const loop = s.loop, u = loop ? (t - loop.t) / .4 : 1; if (u < 1) { c.globalAlpha = 1 - u; this.rope(c, loop.P, loop.ok ? '#8DB52B' : COL[1], true); c.globalAlpha = 1; } if (s.path) this.rope(c, s.path, over ? COL[1] : fit ? '#8DB52B' : COL[k], s.path.length > 3);
    for (const o of [...s.l].sort((a, b) => a.y - b.y)) { const n = ease.back(clamp((t - o.t) / .35, 0, 1)), X = o.x + (t - (o.no ?? -9) < .4 ? Math.sin(t * 60) * 1.1 : 0); if (o.wolf) wolf(c, o); else wool(c, X, o.y - Math.abs(Math.sin(o.w * 9)) * o.u * .8, n, o, t, got.includes(o) && fit); } for (const o of s.hop) { const u = clamp((t - o.t) / .75, 0, 1); c.globalAlpha = 1 - u * u; wool(c, lerp(o.x, 50, u), lerp(o.y, 8, u) - Math.sin(u * Math.PI) * 14, 1 - u * .5, { ...o, u: 0 }, t); c.globalAlpha = 1; }
    box(c, 0, 0, 100, TOP - 4, 0, T.panel); const z = 1 + Math.max(0, .3 - (t - (s.asked ?? -9))) * 1.4; text(c, String(s.want), 50, 11, 15 * z, T.ink, { w: 800 }); if (s.path && got.length) { const w = 21; box(c, 74 - w / 2, 3, w, 15, 4.5, over ? COL[1] : fit ? '#8DB52B' : T.cell); text(c, String(sum), 74, 11, 10.5, over || fit ? '#fff' : T.ink, { w: 800 }); }
  }
  rope(c, l, col, shut) { if (l.length < 2) return; c.lineJoin = c.lineCap = 'round'; c.beginPath(); for (const [x, y] of l) c.lineTo(x, y); if (shut) { c.closePath(); const a = c.globalAlpha; c.globalAlpha = a * .16; c.fillStyle = col; c.fill(); c.globalAlpha = a; c.beginPath(); for (const [x, y] of l) c.lineTo(x, y); } c.strokeStyle = shade(col, -.3); c.lineWidth = 2.4; c.stroke(); c.strokeStyle = col; c.lineWidth = 1.5; c.stroke(); if (shut) { const a = l[0], b = l.at(-1); c.setLineDash([2, 2.4]); c.beginPath(); c.moveTo(...b); c.lineTo(...a); c.stroke(); c.setLineDash([]); } }
  after(c, t) { const g = this.g; if (g.live() && t > .3 && t < 9 && !this.s.score && !this.s.path) text(c, 'Entoure des moutons qui font dix', g.W / 2, this.F.y + this.F.h - 16, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const lasso = stand({
  id: 'lasso', name: 'Le lasso', cat: 'calcul', secs: 75, trio: true, rule: 'Entoure d\'un trait les moutons qui font le compte, et seulement eux.',
  how: 'Le nombre à faire est en haut : dix pour commencer, puis il change. Trace une boucle autour des moutons, le total s\'affiche pendant que tu dessines. Plus il y a de moutons dans la boucle, plus elle rapporte : un, deux, quatre, sept, onze. Le mouton doré vaut trois de plus. À partir de quatre moutons, tu envoies un loup chez un autre, et on ne ferme pas une boucle sur un loup.',
  art: L('M5 21.5C.5 13 4 4 12 3.5S23 8 21 14S11 20 6.5 16', 'R', 2.2) + O(9.6, 11.6, 2.8, 'L') + O(14, 11.4, 2.9, 'L') + O(11.8, 9.4, 2.8, 'L') + Q(15.4, 8.2, 3.6, 'K', 1.4),
  demo: booth(Lasso, LassoView, { seed: 3, from: 1.5, secs: 9, top: 0, zoom: .84, left: -9 }),
}, Lasso, LassoView);
export { Lasso, R };
