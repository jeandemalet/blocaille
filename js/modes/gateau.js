// Le gâteau : d'un trait de couteau, faire des parts dont les nombres font la même somme. Les invités comparent leurs assiettes.
import { T, COL, SLOT, rrect, shade, text } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { k01, io, tip } from '../core/mini.js';
import { Quiz, box, dot, line, now, born, inkOn } from '../core/kit.js';
import { Rush, shot, struck } from './coups.js';

const SECS = 80, PAY = { egal: 3, double: 4, trois: 6 }, HOT = 8, MISS = 1.5, GUEST = [7, 5, 6], CREAM = [1, 6, 2, 5];
/** n nombres de un à m dont la somme fait s. */
const split = (r, n, s, m) => { if (s < n || s > n * m) return null; const l = []; for (let k = n; k > 0; k--) { const lo = Math.max(1, s - (k - 1) * m), hi = Math.min(m, s - k + 1), v = lo + r.int(hi - lo + 1); l.push(v); s -= v; } return r.shuffle(l); };
/** Le gâteau numéro i : on choisit d'abord la bonne coupe, puis on pose des nombres qui la rendent juste. */
export const cakeQ = (r, i) => {
  const kind = i < 2 ? 'egal' : i === 2 ? 'double' : i === 4 ? 'trois' : r.pick(['egal', 'egal', 'double', 'trois']), turn = i > 2 && kind !== 'trois' && r() < .35, parts = kind === 'trois' ? 3 : 2;
  for (let t = 0; t < 300; t++) {
    const n = Math.min(8, 4 + (i / 3 | 0) + r.int(2) + (parts > 2 ? 1 : 0)), l = []; for (let k = 0; k < 160 && l.length < n; k++) { const x = (r() * 2 - 1) * .74, y = (r() * 2 - 1) * .74; if (l.every(e => Math.hypot(e.x - x, e.y - y) > .47)) l.push({ x, y }); } if (l.length < n) continue;
    const a = r() * Math.PI, X = Math.cos(a), Y = Math.sin(a), o = l.map(e => ({ e, p: e.x * X + e.y * Y })).sort((p, q) => p.p - q.p), gap = []; for (let k = 1; k < n; k++) if (o[k].p - o[k - 1].p > .22) gap.push(k); const js = r.shuffle(gap.filter(k => parts > 2 || Math.min(k, n - k) >= (n > 4 ? 2 : 1))).slice(0, parts - 1).sort((p, q) => p - q); if (js.length < parts - 1) continue;
    const top = i < 2 ? 6 : 9, s = kind === 'double' ? 3 + r.int(i < 5 ? 5 : 8) : kind === 'trois' ? 4 + r.int(i < 6 ? 5 : 9) : 5 + r.int(i < 3 ? 5 : 12), ends = [0, ...js, n], big = r.int(2), vals = ends.slice(1).map((e, k) => split(r, e - ends[k], kind === 'double' && k === big ? 2 * s : s, top)); if (vals.some(v => !v)) continue;
    vals.flat().forEach((v, k) => { o[k].e.v = v; }); return { kind, turn, l, cuts: js.map(k => ({ x: X, y: Y, d: (o[k].p + o[k - 1].p) / 2 })), col: CREAM[i % CREAM.length], dir: r() < .5 ? 1 : -1, p: PAY[kind] + (turn ? 1 : 0) };
  } return { kind: 'egal', turn: false, l: [{ x: -.5, y: -.4, v: 4 }, { x: .5, y: -.4, v: 3 }, { x: -.5, y: .4, v: 1 }, { x: .5, y: .4, v: 2 }], cuts: [{ x: 1, y: 0, d: 0 }], col: 1, dir: 1, p: 3 };
};
const side = (k, x, y) => k.x * x + k.y * y > k.d ? 1 : 0;
/** Les morceaux que font ces coupes : pour chacun, le côté de chaque trait et ce qu'il porte. */
export const pieces = (cuts, l) => { const m = new Map(), N = 26; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const x = (a + .5) / N * 2 - 1, y = (b + .5) / N * 2 - 1, k = cuts.map(e => side(e, x, y)).join(''), e = m.get(k) ?? { k, n: 0, x: 0, y: 0, sum: 0 }; e.n++; e.x += x; e.y += y; m.set(k, e); } const o = [...m.values()].filter(e => e.n > 5); for (const e of o) { e.x /= e.n; e.y /= e.n; e.sum = l.reduce((s, t) => s + (cuts.map(k => side(k, t.x, t.y)).join('') === e.k ? t.v : 0), 0); } return o; };
/** Le partage est-il juste ? */
export const fair = (kind, p) => { const s = p.map(e => e.sum).sort((a, b) => a - b); return kind === 'trois' ? s.length === 3 && s[0] > 0 && s[0] === s[2] : s.length === 2 && s[0] > 0 && s[1] === s[0] * (kind === 'double' ? 2 : 1); };
/** Un invité : un bloc avec des yeux, content, fâché, ou qui attend. */
const guest = (c, x, y, s, col, mood, n) => {
  const j = mood === 'ok' ? Math.abs(Math.sin(n / 110)) * s * .3 : 0, w = mood === 'no' ? Math.sin(n / 22) * s * .05 : 0; c.save(); c.translate(x + w, y - j); if (mood === 'ok') c.rotate(Math.sin(n / 110) * .08); box(c, -s / 2, -s / 2 + s * .08, s, s * .92, s * .24, shade(mood === 'no' ? COL[1] : COL[col], -.3)); box(c, -s / 2, -s / 2, s, s * .92, s * .24, mood === 'no' ? COL[1] : COL[col]);
  for (const d of [-1, 1]) { dot(c, d * s * .19, -s * .1, s * .12, '#fff'); dot(c, d * s * .19, -s * (mood ? .1 : .13), s * .055, '#16181D'); if (mood === 'no') line(c, '#16181D', s * .06, [d * s * .33, -s * .3], [d * s * .08, -s * .2]); } c.strokeStyle = '#16181D'; c.lineWidth = s * .06; c.lineCap = 'round'; c.beginPath(); if (mood === 'ok') { c.fillStyle = '#16181D'; c.arc(0, s * .12, s * .16, 0, Math.PI); c.fill(); } else if (mood === 'no') { c.arc(0, s * .3, s * .13, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); } else { c.moveTo(-s * .08, s * .17); c.lineTo(s * .08, s * .17); c.stroke(); } c.restore();
};
/** Le gâteau dans son repère, tourné de a : le fond, puis chaque nombre bien droit. */
const cake = (c, R, a, q, l = q.l) => { base(c, R, q); fruits(c, R, a, l); };
const base = (c, R, q) => { box(c, -R, -R, 2 * R, 2 * R, R * .3, shade(COL[q.col], -.28)); const m = R * .07; box(c, -R + m, -R + m, 2 * (R - m), 2 * (R - m), R * .25, COL[q.col]); }, fruits = (c, R, a, l) => { for (const e of l) { const s = R * .36; c.save(); c.translate(e.x * R, e.y * R); c.rotate(-a); box(c, -s / 2, -s / 2 + s * .07, s, s, s * .3, 'rgba(0,0,0,.18)'); box(c, -s / 2, -s / 2, s, s, s * .3, '#fff'); text(c, String(e.v), 0, s * .04, s * .66, '#16181D', { w: 800 }); c.restore(); } };
/** Un seul morceau du gâteau : on ne garde que ce qui est du bon côté de chaque coupe. */
const slice = (c, R, a, q, cuts, k) => { c.save(); cuts.forEach((e, i) => { const s = k[i] === '1' ? 1 : -1, B = 4 * R, px = e.x * e.d * R, py = e.y * e.d * R, ux = -e.y * B, uy = e.x * B, nx = e.x * s * B, ny = e.y * s * B; c.beginPath(); c.moveTo(px + ux, py + uy); c.lineTo(px - ux, py - uy); c.lineTo(px - ux + nx, py - uy + ny); c.lineTo(px + ux + nx, py + uy + ny); c.closePath(); c.clip(); }); base(c, R, q); c.restore(); fruits(c, R, a, q.l.filter(e => cuts.map(k => side(k, e.x, e.y)).join('') === k)); };

export const gateau = {
  id: 'gateau', name: 'Le gâteau', cat: 'calcul', rule: 'Coupe le gâteau d\'un trait : chaque part doit faire la même somme.', secs: SECS, aim: true, trio: true,
  how: 'Trace un trait en travers du gâteau. Les nombres de chaque part s\'additionnent, et tes deux invités comparent leurs assiettes : à égalité ils sont contents, sinon il faut recommencer. Quand un invité est deux fois plus gros, il veut le double de l\'autre. Quand ils sont trois, il faut deux coups de couteau et trois parts égales. Coupe tant que le gâteau est chaud et tu gagnes deux points de plus. Trois bons partages d\'affilée font tourner le gâteau d\'un autre. La fin compte double.',
  art: Q(2, 7, 20, 'R', 5).replace('height="20"', 'height="14"') + L('M9.500 3L15 23', 'K', 2.6),
  demo: [4.4, (c, t) => { const q = { col: 1, l: [{ x: -.5, y: -.45, v: 5 }, { x: .1, y: -.55, v: 2 }, { x: -.4, y: .4, v: 1 }, { x: .5, y: .1, v: 4 }] }, K = { x: .94, y: -.34, d: -.02 }, u = k01(t, .7, 1.4), f = io(t, 1.7, 2.2), R = 27, ok = t > 2.3, e = [[-13, 1], [13, 0]]; guest(c, 24, 84, 20, 7, ok ? 'ok' : '', t * 1000); guest(c, 76, 84, 20, 5, ok ? 'ok' : '', t * 1000 + 160); for (const [d, s] of [[-1, '0'], [1, '1']]) { c.save(); c.translate(50 + d * lerp(t > 1.4 ? 2 : 0, 27, f), lerp(36, 60, f)); const z = lerp(1, .42, f); c.scale(z, z); slice(c, R, 0, q, [K], s); c.restore(); } if (u > 0 && t < 1.5) { const a = [38, 4], b = [62, 70], x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u); line(c, T.ink, 1.8, a, [x, y]); tip(c, x, y); } if (ok) { text(c, '6', 24, 38, 17, T.ink, { w: 800 }); text(c, '6', 76, 38, 17, T.ink, { w: 800 }); text(c, '+5', 50, 20, 16, COL[1], { w: 800 }); } }],
  client: g => new Gateau(g),
  bot(b) {
    let i = 0, n = 0, run = 0, at = 1e9, late = 0; const kind = i => i < 2 ? 0 : i === 2 ? 1 : i === 4 ? 2 : [0, 0, 1, 2][b.rng.int(4)]; let k = 0; const plan = t => { k = kind(i); at = t + [6.2, 7.6, 11][k] * lerp(1.35, .6, b.level) * (.6 + b.rng() * .8) + Math.min(2, i * .2); };
    return { on(_, d) { if (d?.a) late += 2; }, tick(t) { if (at === 1e9) plan(t + 1); if (late) { at += late; late = 0; } if (t < at || !b.live()) return; if (b.rng() < .28 * (1.35 - b.level)) { run = 0; at = t + 3; return; } n += ([3, 4, 6][k] + (b.rng() < b.level * .7 ? 2 : 0)) * (t > SECS - 15 ? 2 : 1); b.score(n); if (++run % 3 === 0) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } i++; plan(t + 1); } };
  },
};
class Gateau extends Quiz {
  constructor(g) { super(g, cakeQ, { goal: 45, wait: 850 }); this.rush = new Rush(g, SECS); this.spin = 0; }
  fresh() { this.a = 0; this.cuts = []; this.out = null; this.pen = null; this.at = Math.max(0, this.g.t()); this.tried = 0; }
  place() {
    const b = this.box, n = this.q.kind === 'trois' ? 3 : 2, big = this.q.kind === 'double'; if (b.w > b.h * 1.15) { const R = this.R = Math.min((b.h - 62) / 2.5, b.w * .27); this.C = { x: b.x + b.w * .36, y: b.y + 50 + (b.h - 54) / 2 }; const X = b.x + b.w * .83, s = Math.min(b.h / n * .42, 84); this.G = Array.from({ length: n }, (_, i) => ({ x: X, y: b.y + b.h * ((i + .5) / n + .06), s: big ? s * (i ? 1.2 : .78) : s })); this.top = { x: this.C.x, y: b.y + 14 }; return; }
    const R = this.R = Math.min(b.w * .37, b.h * .255); this.C = { x: b.x + b.w / 2, y: b.y + 40 + R * 1.34 }; const s = Math.min(b.w / n * .4, b.h * .15, 86), y = Math.min(b.y + b.h - s * .8, this.C.y + R * 1.42 + s * 1.35); this.G = Array.from({ length: n }, (_, i) => ({ x: b.x + b.w * (n > 2 ? .18 + i * .32 : .27 + i * .46), y: y - (big && i ? s * .1 : 0), s: big ? s * (i ? 1.22 : .76) : s })); this.top = { x: this.C.x, y: b.y + 18 };
  }
  get busy() { return super.busy || !!this.out; }
  get hot() { return this.g.t() - this.at < HOT && !this.tried; }
  on(f, d) { if (!d?.a) return; this.spin = now() + 6000; struck(this.g, f, this.C, 'Ça tourne !'); this.g.fx.shake(6); }
  down(p) { if (this.busy) return; this.pen = { id: p.id, a: { x: p.x, y: p.y }, b: { x: p.x, y: p.y } }; }
  move(p) { if (this.pen?.id === p.id) this.pen.b = { x: p.x, y: p.y }; }
  up(p) { if (this.pen?.id !== p.id) return; const { a, b } = this.pen; this.pen = null; if (!this.busy) this.knife(a, b); }
  cancel() { this.pen = null; }
  /** Du doigt au repère du gâteau, qui a peut-être tourné entre-temps. */
  local(p) { const x = (p.x - this.C.x) / this.R, y = (p.y - this.C.y) / this.R, k = Math.cos(-this.a), s = Math.sin(-this.a); return { x: x * k - y * s, y: x * s + y * k }; }
  knife(a, b) { if (Math.hypot(b.x - a.x, b.y - a.y) < this.R * .45) return; const p = this.local(a), q = this.local(b), l = Math.hypot(q.x - p.x, q.y - p.y), x = -(q.y - p.y) / l, y = (q.x - p.x) / l; this.cut({ x, y, d: x * p.x + y * p.y }); }
  cut(k) {
    const g = this.g, q = this.q, l = pieces([...this.cuts, k], q.l); if (l.length <= this.cuts.length + 1) return; this.cuts.push(k); this.ct = now(); g.sfx('slice'); g.buzz('click'); if (q.kind === 'trois' && this.cuts.length < 2) return;
    const four = l.length > 3, ok = !four && fair(q.kind, l), o = l.slice(0, 3); if (q.kind === 'double') o.sort((a, b) => a.sum - b.sum); else { const lie = this.G[0].x === this.G[1].x, c = Math.cos(this.a), s = Math.sin(this.a), w = e => lie ? e.x * s + e.y * c : e.x * c - e.y * s; o.sort((a, b) => w(a) - w(b)); } this.out = { t: now(), l: four ? [] : o, ok, four, low: Math.min(...o.map(e => e.sum)) }; if (four) { g.sfx('bad'); g.buzz('twice'); g.fx.text(this.C.x, this.C.y, 'Quatre parts !', { size: 30, color: COL[1], dur: 1 }); this.tried++; this.combo = 0; }
  }
  verdict() {
    const g = this.g, o = this.out; o.said = 1; if (!o.ok) { this.tried++; this.combo = 0; g.sfx('bad'); g.buzz('twice'); return; } const v = (this.q.p + (this.hot ? 2 : 0)) * this.rush.k; chord(3 + v / 2 | 0, 4, .8); this.right(this.C.x, this.C.y, v); this.G.forEach((e, i) => g.fx.burst(e.x, e.y - e.s * .3, GUEST[i], 8, 240, 9)); if (this.combo % 3 === 0) shot(g, this.C);
  }
  paint(c, b, dt, n, k, t) {
    const { g, q, C, R, G } = this, o = this.out, live = g.live(); this.rush.look(t); if (!o && live) this.a += dt * q.dir * ((q.turn ? .5 : 0) + (n < this.spin ? 1.3 : 0)); if (this.pilot && live && !this.busy && n > (this.pn ?? 0)) { this.pn = n + 1500; this.cut(this.tried || Math.random() < .75 ? q.cuts[this.cuts.length] : { x: .8, y: .6, d: .1 }); }
    const s = o ? (n - o.t) / 1000 : 0, there = o && !o.four; if (there && s > .5 && !o.said) this.verdict(); if (o && !o.ok && s > MISS) { this.out = null; this.cuts = []; }
    // Le bonus du gâteau chaud, et ce qu'on demande
    const T0 = this.top, w = Math.min(R * 1.5, 210), h = clamp(1 - (t - this.at) / HOT, 0, 1), ask = { egal: 'Deux parts égales', double: 'Le gros veut le double', trois: 'Trois parts égales' }[q.kind]; text(c, ask, T0.x, T0.y, 21, T.ink, { w: 800 }); if (h > 0 && !this.tried && !this.won) { box(c, T0.x - w / 2, T0.y + 18, w, 8, 4, T.cell); box(c, T0.x - w / 2, T0.y + 18, w * h, 8, 4, COL[3]); text(c, '+2', T0.x + w / 2 + 18, T0.y + 22, 15, T.sub, { w: 800 }); }
    // Les invités et leurs assiettes
    G.forEach((e, i) => { const p = there && s > .5 ? o.l[i] : null, mood = p ? o.ok ? 'ok' : p.sum === o.low ? 'no' : '' : ''; box(c, e.x - e.s * .72, e.y + e.s * .46, e.s * 1.44, 7, 3.5, T.line); guest(c, e.x, e.y, e.s, GUEST[i], mood, n + i * 170); if (p) { const z = ease.back(clamp((s - .5) / .22, 0, 1)); text(c, String(p.sum), e.x, e.y - e.s * (o.ok ? 1.3 : 1.05), 34 * z, o.ok ? T.ink : p.sum === o.low ? COL[1] : T.ink, { w: 800 }); } });
    // Le gâteau, entier ou en morceaux qui filent vers les assiettes
    c.save(); c.translate(C.x, C.y); c.scale(k, k); c.translate(-C.x, -C.y); if (!this.cuts.length) { c.save(); c.translate(C.x, C.y); c.rotate(this.a); cake(c, R, this.a, q); c.restore(); } else {
      const l = o ? o.four ? pieces(this.cuts, q.l) : o.l : pieces(this.cuts, q.l), co = Math.cos(this.a), si = Math.sin(this.a), go = !there ? 0 : o.ok ? ease.io(clamp((s - .12) / .36, 0, 1)) : ease.io(clamp((s - .12) / .36, 0, 1)) * (1 - ease.io(clamp((s - MISS + .35) / .35, 0, 1))), G0 = 8 * born(this.ct, 160) * (o && !o.ok ? 1 - clamp((s - MISS + .2) / .2, 0, 1) : 1);
      l.forEach((p, i) => { const e = G[i] ?? C, small = (e.s ?? R) / R * .46, z = lerp(1, small, go), wx = p.x * co - p.y * si, wy = p.x * si + p.y * co, m = Math.hypot(wx, wy) || 1, X = C.x + wx / m * G0, Y = C.y + wy / m * G0, eat = o?.ok && s > .5 ? 1 - clamp((s - .5) / .25, 0, 1) : 1; if (eat <= 0) return; c.save(); c.translate(lerp(X, e.x - wx * R * small, go), lerp(Y, e.y + (e.s ?? 0) * .36 - wy * R * small, go)); c.scale(z * eat, z * eat); c.rotate(this.a); slice(c, R, this.a, q, this.cuts, p.k); c.restore(); });
    } c.restore();
    // Le couteau, prolongé pour bien viser
    if (this.pen) { const { a, b } = this.pen, d = Math.hypot(b.x - a.x, b.y - a.y); if (d > 12) { const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, far = R * 1.7, m = (C.x - a.x) * ux + (C.y - a.y) * uy, x = a.x + ux * m, y = a.y + uy * m; c.save(); c.setLineDash([7, 8]); line(c, T.sub, 2.5, [x - ux * far, y - uy * far], [x + ux * far, y + uy * far]); c.restore(); line(c, T.bg, 8, [a.x, a.y], [b.x, b.y]); line(c, T.ink, 4, [a.x, a.y], [b.x, b.y]); } } this.rush.draw(c, b.x + b.w - 26, T0.y, 24);
  }
}
