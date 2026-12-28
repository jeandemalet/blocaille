// Inondation : une seule nappe pour tous. On appelle une couleur, et sa flaque avale tout ce qui la touche.
import { T, COL, SLOT, block, text, shade } from '../core/theme.js';
import { rng, mix, clamp, ease, drawn } from '../core/util.js';
import { box, dot } from '../core/kit.js';
import { eyes, k01, tip } from '../core/mini.js';
import { q as Q } from '../core/art.js';
import { chord } from '../core/audio.js';
import { Rush } from './coups.js';

const SECS = 85, LAST = 15, P = 5, JOKER = 5, RELOAD = 1.2, QUICK = .6, STAR = 4, BIG = 6, PEN = 5, LONG = 28, INKS = [1, 3, 2, 6, 5], sizeOf = n => n < 3 ? [9, 11] : n < 5 ? [10, 13] : [11, 14];
const KINDS = { stones: 'Des pierres barrent la route', joker: 'Multicolore : va partout', fog: 'Dans la brume', rich: 'Une pluie d\'étoiles' };
/** La nappe, sans dessin : la même chez l'hôte, sur chaque téléphone et chez les robots. */
export class Flood {
  constructor(seed, ids, size) { this.seed = seed; this.ids = ids; [this.W, this.H] = size ?? sizeOf(ids.length); this.pts = Object.fromEntries(ids.map(i => [i, 0])); this.n = 0; this.fill(0); }
  near(i) { const { W, H } = this, x = i % W, l = []; if (x) l.push(i - 1); if (x < W - 1) l.push(i + 1); if (i >= W) l.push(i - W); if (i < W * (H - 1)) l.push(i + W); return l; }
  /** La nappe k : des taches de couleur, un départ par joueur, des étoiles, un ou deux éclairs, et une règle rare. */
  fill(k) {
    const { W, H, seed, ids } = this, N = W * H, r = rng(mix(seed, 8200 + k)), all = Object.keys(KINDS); this.k = k; this.kind = k ? all[drawn(seed, all.length, all.length, 82)[(k - 1) % all.length]] : null;
    const spots = [0, N - 1, W - 1, N - W, W * (H >> 1), W * (H >> 1) + W - 1].slice(0, ids.length); this.base = {}; r.shuffle([...ids]).forEach((id, i) => { this.base[id] = spots[i]; }); const far = i => Math.min(...spots.map(b => Math.abs(b % W - i % W) + Math.abs((b / W | 0) - (i / W | 0))));
    for (; ;) {
      this.o = Array(N).fill(null); this.s = Array(N).fill(0); const h = this.h = []; for (let i = 0; i < N; i++) { const a = i % W ? h[i - 1] : -1, b = i >= W ? h[i - W] : -1; h.push(r() < .34 && a >= 0 ? a : r() < .34 && b >= 0 ? b : r.int(P)); } const l = r.shuffle([...Array(N).keys()].filter(i => far(i) > 1));
      if (this.kind === 'stones') for (let j = Math.round(N * .12); j--;) h[l.pop()] = -1; if (this.kind === 'joker') for (let j = Math.round(N * .08); j--;) h[l.pop()] = JOKER; for (let j = this.kind === 'rich' ? 6 + ids.length * 2 : 3 + ids.length; j--;) this.s[l.pop()] = 1; for (let j = ids.length > 3 ? 2 : 1; j--;) { const e = l.findIndex(i => far(i) > 3); this.s[l.splice(Math.max(0, e), 1)[0]] = 2; }
      const on = new Set([spots[0]]); for (const i of on) for (const j of this.near(i)) if (h[j] >= 0) on.add(j); if (on.size === h.filter(e => e >= 0).length) break;
    } for (const id of ids) this.o[this.base[id]] = id;
  }
  size(id) { let n = 0; for (const o of this.o) if (o === id) n++; return n; }
  /** Ce que la couleur c rapporterait à id : chaque case et sa distance à la flaque. */
  grab(id, c) { const on = new Map(), l = []; this.o.forEach((o, i) => o === id && l.push(i)); for (const i of l) for (const j of this.near(i)) if (this.o[j] === null && !on.has(j) && (this.h[j] === c || this.h[j] === JOKER)) { on.set(j, (on.get(i) ?? 0) + 1); l.push(j); } return on; }
  own(i, id, m) { this.o[i] = id; this.pts[id] += (this.s[i] === 1 ? STAR : 1) * m; if (this.s[i] === 2) this.zap.push(id); this.s[i] = 0; }
  /** Les poches qui ne touchent plus qu'une seule flaque lui reviennent. */
  shut(m) { const seen = new Set(), out = []; this.o.forEach((o, a) => { if (o !== null || this.h[a] < 0 || seen.has(a)) return; const l = [a], by = new Set(); seen.add(a); for (const i of l) for (const j of this.near(i)) { if (this.o[j] !== null) by.add(this.o[j]); else if (this.h[j] >= 0 && !seen.has(j)) { seen.add(j); l.push(j); } } if (by.size === 1) for (const i of l) out.push([i, [...by][0]]); }); for (const [i, id] of out) this.own(i, id, m); return out; }
  /** L'éclair : le premier rend ses cases les plus lointaines. */
  strike(id) { const top = this.ids.filter(i => i !== id).sort((a, b) => this.pts[b] - this.pts[a])[0]; if (top === undefined) return null; const b = this.base[top], far = new Map([[b, 0]]), r = rng(mix(this.seed, 8300 + this.n)); for (const [i, d] of far) for (const j of this.near(i)) if (this.o[j] === top && !far.has(j)) far.set(j, d + 1); const l = [...far].sort((a, b) => b[1] - a[1]).slice(0, Math.min(PEN, far.size - 1)).map(e => e[0]); for (const i of l) { this.o[i] = null; this.h[i] = r.int(P); } this.pts[top] = Math.max(0, this.pts[top] - l.length); return { id: top, l }; }
  play(id, c, m = 1) { const on = this.grab(id, c); if (!on.size) return null; this.n++; this.zap = []; const was = this.pts[id]; for (const i of on.keys()) this.own(i, id, m); const shut = this.shut(m), hits = this.zap.map(i => this.strike(i)).filter(Boolean); return { on, shut, hits, gain: this.pts[id] - was }; }
  /** Plus personne ne peut rien avaler. */
  get done() { return !this.o.some((o, i) => o === null && this.h[i] >= 0 && this.near(i).some(j => this.o[j] !== null)); }
  get big() { return [...this.ids].sort((a, b) => this.size(b) - this.size(a))[0]; }
  late(id) { const v = Object.values(this.pts); return this.ids.length > 1 && this.pts[id] === Math.min(...v) && Math.max(...v) - this.pts[id] > 12; }
}

export const inondation = {
  id: 'inondation', name: 'Inondation', cat: 'tete', secs: SECS, referee: true, trio: true, rule: 'Tous sur la même nappe : touche une couleur, ta flaque avale les cases voisines de cette couleur.',
  how: 'Ta flaque part de ton bloc. Touche une couleur : toutes les cases de cette couleur collées à ta flaque sont à toi, un point chacune. Une poche que toi seul touches te revient d\'un coup. L\'étoile vaut quatre points, l\'éclair rend au hasard cinq cases du premier. La plus grande flaque gagne six points de plus, puis la nappe change, avec une règle rare. Le dernier recharge deux fois plus vite, et à la fin tout compte double.',
  art: Q(1.5, 1.5, 6.4, 'B') + Q(8.8, 1.5, 6.4, 'B') + Q(1.5, 8.8, 6.4, 'B') + Q(8.8, 8.8, 6.4, 'G') + Q(16, 1.5, 6.4, 'Y') + Q(16, 8.8, 6.4, 'R') + Q(1.5, 16, 6.4, 'P') + Q(8.8, 16, 6.4, 'R') + Q(16, 16, 6.4, 'R'),
  server(s) {
    const F = new Flood(s.seed, s.ids), at = {}; let next = null, born = 0; const k = () => s.t() > s.secs - LAST ? 2 : 1, say = () => { for (const i of s.ids) s.set(i, F.pts[i]); }, close = () => { const b = F.big, m = k(); F.pts[b] += BIG * m; s.all({ w: b, m }); say(); next = s.t() + 2.2; };
    return {
      on(id, d) { const t = s.t(); if (next || d.k !== F.k || !(d.c >= 0 && d.c < P) || !s.alive().includes(id)) return; if (t < (at[id] ?? -9)) return s.to(id, { no: 1 }); const m = k(), e = F.play(id, d.c, m); if (!e) return; at[id] = t + (F.late(id) ? QUICK : RELOAD) * .8; s.all({ p: id, c: d.c, m }); say(); if (F.done) close(); },
      tick(t) { if (!next && t - born > LONG) close(); if (next && t > next) { next = null; born = t; F.fill(F.k + 1); s.all({ z: F.k }); } },
    };
  },
  client: g => new Nappe(g),
  bot(b) {
    const F = new Flood(b.seed, b.ids); let at = 1 + b.rng() * .8, off = false; return {
      on(f, d) { if (d.p !== undefined) F.play(d.p, d.c, d.m); if (d.w !== undefined) { F.pts[d.w] += BIG * d.m; off = true; } if (d.z) { F.fill(d.z); off = false; at = Math.max(at, b.t() + .9); } },
      tick(t) { if (!b.live() || off || t < at) return; let best = -1, top = 0; for (let c = 0; c < P; c++) { const on = F.grab(b.id, c); if (!on.size) continue; let v = 0; for (const i of on.keys()) v += F.s[i] === 1 ? STAR : F.s[i] === 2 ? 6 : 1; v *= 1 + (b.rng() - .5) * 1.7 * (1.1 - b.level); if (v > top) { top = v; best = c; } } if (best < 0) { at = t + .4; return; } b.send({ k: F.k, c: best }); at = t + (F.late(b.id) ? QUICK : RELOAD) + .15 + (1 - b.level) * 1.1 + b.rng() * .4; },
    };
  },
  demo: (() => { let F, l; const D = 5.4; return [D, (c, t) => {
    if (!F) { F = new Flood(6, [0, 1], [6, 6]); l = []; for (let i = 0; i < 6; i++) { const id = 1 - i % 2, b = [0, 1, 2, 3, 4].sort((a, b) => F.grab(id, b).size - F.grab(id, a).size)[0]; if (F.play(id, b)) l.push([id, b]); } } const V = new Flood(6, [0, 1], [6, 6]), at = Array(36).fill(-9), T0 = .7; let c0 = -1, on = 0; l.forEach(([id, h], i) => { const a = T0 + i * .72; if (id === 1) { const u = t - a; if (u > -.35 && u < .3) { c0 = h; on = u > -.05 ? 1 : 0; } } if (t < a) return; const e = V.play(id, h); for (const [j, d] of e.on) at[j] = a + d * .05; for (const [j] of e.shut) at[j] = a + .25; }); const u = 12.4; c.save(); c.translate(50 - u * 3, 1); for (let i = 0; i < 36; i++) cell(c, V, i, i % 6 * u, (i / 6 | 0) * u, u, 0, k01(t, at[i], at[i] + .22), true, true); c.restore(); INKS.forEach((h, i) => { box(c, 6 + i * 18, 80, 16, 16, 4, T.cell); dot(c, 14 + i * 18, 88, c0 === i && on ? 6.4 : 5.2, COL[h]); }); if (c0 >= 0) tip(c, 14 + c0 * 18, 89, on);
  }]; })(),
};

const star = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const k = i % 2 ? r * .46 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill(); }, bolt = (c, x, y, r) => { c.beginPath(); for (const [a, b] of [[.25, -1], [-.62, .16], [-.08, .16], [-.28, 1], [.62, -.24], [.06, -.24]]) c.lineTo(x + a * r, y + b * r); c.closePath(); c.fill(); };
/** Un rond de couleur, ou le joker qui les porte toutes. */
const blob = (c, h, x, y, r) => { if (h !== JOKER) { dot(c, x, y, r, COL[INKS[h]]); return; } INKS.forEach((e, i) => { c.fillStyle = COL[e]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, i * 1.2566 - 1.57, (i + 1) * 1.2566 - 1.55); c.fill(); }); };
/** Une case : à quelqu'un, elle est pleine ; à personne, elle montre son rond. k : où en est la prise ; near : la flaque du joueur la touche. */
const cell = (c, F, i, x, y, u, me, k, near, demo) => {
  const o = F.o[i], h = F.h[i]; if (h < 0 && o === null) { block(c, x + u * .04, y + u * .04, u * .92, 8); return; } if (o === null || k < 1) { box(c, x + u * .05, y + u * .05, u * .9, u * .9, u * .18, demo ? T.cell : T.panel); if (o === null) { const r = u * (near ? .36 : .27); blob(c, h, x + u / 2, y + u / 2, r); if (F.s[i]) { c.fillStyle = INKS[h] === 3 ? '#16181D' : '#fff'; (F.s[i] === 1 ? star : bolt)(c, x + u / 2, y + u / 2, u * .22); } } }
  if (o !== null && k > 0) { block(c, x, y, u, SLOT[o], ease.back(k)); if (F.base[o] === i) eyes(c, x + u / 2, y + u * .45, u * .15); }
};
class Nappe {
  constructor(g) { this.g = g; this.F = new Flood(g.seed, g.ids); this.at = Array(this.F.o.length).fill(0); this.rush = new Rush(g, SECS, LAST); this.ready = 0; this.born = performance.now(); this.pads = []; this.hot = new Set(); this.look(); }
  get own() { return this.F.o; }
  /** Ce que ma flaque touche, couleur par couleur. */
  look() { const { F, g } = this; this.gets = INKS.map((_, c) => F.grab(g.id, c)); this.hot = new Set(this.gets.flatMap(m => [...m.keys()])); this.see = null; if (F.kind === 'fog') { const on = new Map(); F.o.forEach((o, i) => o === g.id && on.set(i, 0)); for (const [i, d] of on) if (d < 3) for (const j of F.near(i)) if (!on.has(j)) on.set(j, d + 1); this.see = on; } }
  layout() {
    const b = this.box = this.g.area, lie = this.lie = b.w > b.h * 1.1, { W, H } = this.F, w = lie ? H : W, h = lie ? W : H, z = 58; const R = lie ? { x: b.x + 10, y: b.y + 38, w: b.w - 100, h: b.h - 46 } : { x: b.x + 12, y: b.y + 40, w: b.w - 24, h: b.h - 40 - z - 26 }, u = this.u = Math.min(R.w / w, R.h / h, 46); this.X = R.x + (R.w - w * u) / 2; this.Y = R.y + (R.h - h * u) / 2;
    const gap = 9, q = lie ? Math.min(z, (b.h - 16 - gap * 4) / 5) : Math.min(z + 6, (b.w - 28 - gap * 4) / 5), L = q * 5 + gap * 4; this.pads = INKS.map((_, i) => lie ? { x: b.x + b.w - q - 14, y: b.y + (b.h - L) / 2 + i * (q + gap), w: q, h: q } : { x: b.x + (b.w - L) / 2 + i * (q + gap), y: b.y + b.h - z - 12, w: q, h: z });
  }
  pos(i) { const x = i % this.F.W, y = i / this.F.W | 0; return this.lie ? [this.X + y * this.u, this.Y + x * this.u] : [this.X + x * this.u, this.Y + y * this.u]; }
  on(f, d) {
    const { F, g } = this, n = performance.now(); if (d.no) { this.ready = Math.min(this.ready, n + 200); return; } if (d.z) { F.fill(d.z); this.at = this.at.map(() => 0); this.born = n; this.win = null; this.ready = n; this.look(); g.sfx('swish', { vol: .5 }); return; }
    if (d.w !== undefined) { F.pts[d.w] += BIG * d.m; this.win = d.w; this.wonAt = n; const [x, y] = this.pos(F.base[d.w]); if (d.w === g.id) { g.gain(BIG * d.m, x + this.u / 2, y + this.u / 2, { size: 40 }); chord(4, 5, .8); g.buzz('heavy'); } else g.sfx('flag', { vol: .5 }); return; }
    if (d.p === undefined) return; const e = F.play(d.p, d.c, d.m), mine = d.p === g.id; if (!e) return; for (const [i, k] of e.on) this.at[i] = n + k * 34; for (const [i, id] of e.shut) { this.at[i] = n + 240; if (id === g.id && !mine) this.gift = true; } const u = this.u;
    if (mine) { this.ready = n + (F.late(g.id) ? QUICK : RELOAD) * 1000; const [x, y] = this.pos([...e.on.keys()].at(-1)); g.gain(e.gain, x + u / 2, y + u / 2, { size: 24 + Math.min(16, e.gain) }); g.sfx('splash', { vol: .45, rate: 1.1 + Math.min(.5, e.on.size * .03) }); g.buzz(e.gain > 8 ? 'heavy' : 'click'); if (e.shut.length > 2) g.fx.text(x, y - 26, 'Poche fermée', { size: 20 }); } else g.sfx('drop', { vol: .18, rate: .8 });
    for (const { id, l } of e.hits) { for (const i of l) { const [x, y] = this.pos(i); g.fx.burst(x + u / 2, y + u / 2, SLOT[id], 5, 170, 8); } g.sfx('zap', { vol: .5 }); if (id === g.id) { g.fx.shake(8); g.buzz('twice'); g.fx.text(g.W / 2, this.Y + u * 2, l.length > 1 ? `${l.length} cases perdues` : 'Une case perdue', { size: 26, color: COL[1] }); } } this.look();
  }
  call(c) { const { g } = this, n = performance.now(); if (!g.live() || this.win !== null && this.win !== undefined) return; if (n < this.ready || !this.gets[c].size) { g.sfx('pass', { vol: .35 }); this.no = { c, n }; return; } this.ready = n + RELOAD * 1000; this.hit = { c, n }; g.send({ k: this.F.k, c }); g.sfx('tap'); g.buzz('click'); }
  down(p) {
    const c = this.pads.findIndex(r => p.x > r.x - 4 && p.x < r.x + r.w + 4 && p.y > r.y - 6 && p.y < r.y + r.h + 8); if (c >= 0) { this.call(c); return; } const { F, u } = this, a = Math.floor((p.x - this.X) / u), b = Math.floor((p.y - this.Y) / u), [x, y] = this.lie ? [b, a] : [a, b]; if (x < 0 || y < 0 || x >= F.W || y >= F.H) return;
    // On peut aussi toucher la tache elle-même : la case, ou la plus proche qui touche la flaque
    let i = y * F.W + x; if (!this.hot.has(i)) i = F.near(i).find(j => this.hot.has(j)) ?? -1; if (i < 0) return; const h = F.h[i]; this.call(h === JOKER ? [0, 1, 2, 3, 4].sort((a, b) => this.gets[b].size - this.gets[a].size)[0] : h);
  }
  key(e) { const c = +e.key - 1; if (c >= 0 && c < P) this.call(c); }
  draw(c, dt, t) {
    const { F, g, u } = this, n = performance.now(), b = this.box; this.rush.look(t); if (this.pilot && g.live() && n > this.ready + 350) { const k = [0, 1, 2, 3, 4].sort((a, b) => this.gets[b].size - this.gets[a].size)[0]; if (this.gets[k].size) this.call(k); }
    const top = this.win !== null && this.win !== undefined ? this.win === g.id ? 'La plus grande flaque !' : `${g.name(this.win)} a la plus grande flaque` : F.kind ? KINDS[F.kind] : 'Appelle une couleur', x = this.X + (this.lie ? F.H : F.W) * u / 2; text(c, top, x, this.Y - 20, 20, T.ink, { w: 800, max: b.w - 96 }); this.rush.draw(c, this.X + (this.lie ? F.H : F.W) * u - 14, this.Y - 20);
    const born = (n - this.born) / 260; F.o.forEach((o, i) => { const [x, y] = this.pos(i), d = (i % F.W + (i / F.W | 0)) * .06, z = ease.out(clamp(born - d, 0, 1)); if (z <= 0) return; if (this.see && !this.see.has(i) && this.win == null) { box(c, x + u * .05, y + u * .05, u * .9, u * .9, u * .18, T.cell); return; } const near = this.hot.has(i); if (z < 1) { c.save(); c.translate(x + u / 2, y + u / 2); c.scale(z, z); c.translate(-x - u / 2, -y - u / 2); } cell(c, F, i, x, y, u, g.id, this.at[i] ? clamp((n - this.at[i]) / 190, 0, 1) : 1, near); if (z < 1) c.restore(); });
    if (this.win != null) { const [x, y] = this.pos(F.base[this.win]), k = ease.out(clamp((n - this.wonAt) / 400, 0, 1)); c.strokeStyle = T.ink; c.lineWidth = 3; c.beginPath(); c.arc(x + u / 2, y + u / 2, u * (.7 + .25 * k), 0, 7); c.stroke(); }
    const load = clamp(1 - (this.ready - n) / 1000 / RELOAD, 0, 1); this.pads.forEach((r, i) => { const ok = this.gets[i].size > 0, a = this.hit?.c === i ? clamp((n - this.hit.n) / 160, 0, 1) : 1, no = this.no?.c === i ? Math.sin((n - this.no.n) / 16) * Math.max(0, 1 - (n - this.no.n) / 220) * 4 : 0, y = a < 1 ? 3 : 0, X = r.x + no; box(c, X, r.y + 4, r.w, r.h, 14, T.dark ? '#0C0E11' : T.line); box(c, X, r.y + y, r.w, r.h, 14, T.panel); const R = Math.min(r.w, r.h) * .32, cx = X + r.w / 2, cy = r.y + y + r.h / 2; dot(c, cx, cy, R, ok ? shade(COL[INKS[i]], T.dark ? -.55 : .62) : T.cell); if (ok) dot(c, cx, cy, R * (load < 1 ? ease.out(load) : 1), COL[INKS[i]]); });
  }
}
