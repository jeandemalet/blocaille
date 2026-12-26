// Les paires cachées : une table de cartes pour tous. Chacun retourne quand il veut, et tout le monde voit.
import { T, COL, SLOT, rrect, text } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q } from '../core/art.js';
import { fit } from '../core/kit.js';
import { sign } from './vif.js';

const SECS = 90, BACK = .95, ALONE = 5, WIND = 12, HUES = [1, 2, 3, 5, 6, 7], count = n => n < 3 ? 24 : n < 5 ? 30 : 36, wide = m => m === 24 ? 4 : m === 30 ? 5 : 6;
/** Les paires d'une table : douze signes, puis les mêmes dans une autre couleur, et un coup de vent. */
const deck = (r, m) => { const l = [], s = r.shuffle([...Array(12).keys()]); for (let i = 0; i < m / 2 - 1; i++) { const k = s[i % 12]; l.push(k * 10 + HUES[(k * 5 + (i / 12 | 0) * 2 + 1) % 6]); } l.push(WIND * 10); return r.shuffle([...l, ...l]); };
export const cachees = {
  id: 'cachees', name: 'Les paires cachées', cat: 'tete', secs: SECS, referee: true, trio: true, rule: 'Retourne deux cartes. Pareilles, elles sont à toi. Regarde aussi celles des autres.',
  how: 'Tout le monde joue en même temps sur la même table, et chaque carte retournée se voit partout. Une paire vaut deux points, puis trois, quatre et cinq si tu enchaînes sans te tromper. Tu peux finir ta paire avec la carte qu\'un autre vient de retourner. La paire du vent échange six cartes de place : suis-les des yeux.',
  art: Q(2, 2.500, 9, 'B', 1.800) + Q(13, 2.500, 9, 'W', 1.800) + Q(2, 13, 9, 'W', 1.800) + Q(13, 13, 9, 'B', 1.800) + Q(15.500, 5, 4, 'R', .8) + Q(4.500, 15.500, 4, 'R', .8),
  demo: [6, (c, t) => { const V = [31, 12, 75, 31, 42, 12, 75, 42, 96], on = (i, a, b) => clamp((t - a) / .22, 0, 1) - clamp((t - b) / .22, 0, 1), up = [on(0, .5, 1.9), 0, 0, on(3, 3, 9), on(4, 1, 1.9), 0, 0, 0, 0]; if (t > 2.5) up[0] = on(0, 2.5, 9); V.forEach((v, i) => { const x = 20 + i % 3 * 30, y = 20 + (i / 3 | 0) * 30, k = up[i], g = (i === 0 || i === 3) && t > 3.5 ? clamp((t - 3.5) / .35, 0, 1) : 0; if (g < 1) card(c, x, y - g * 12, 26 * (1 - g * .5), k, v, i === 4 || i === 0 && t < 2.2 ? 1 : 1, 1 - g); }); if (t > 3.6 && t < 4.8) text(c, '+2', 20, 34 - (t - 3.6) * 9, 14, T.ink, { w: 800 }); }],
  server(s) {
    const M = count(s.ids.length), hand = Object.fromEntries(s.ids.map(i => [i, []])), run = {}, till = {}; let V = [], by = [], going = false, n = 0;
    const lay = () => { V = deck(s.rng, M); by = V.map(() => null); for (const i of s.ids) hand[i] = []; going = true; s.all({ nw: M, k: n++ }); }, free = i => { for (const c of hand[i]) if (by[c] === i) by[c] = null; hand[i] = []; };
    const wind = () => { const l = s.rng.shuffle(V.map((v, i) => i).filter(i => V[i] !== null && by[i] === null)).slice(0, 6), o = []; for (let i = 0; i + 1 < l.length; i += 2) { const [a, b] = [l[i], l[i + 1]]; [V[a], V[b]] = [V[b], V[a]]; o.push([a, b]); } if (o.length) s.all({ sw: o }); };
    return {
      init: () => s.after(0, lay), lost(i) { const l = hand[i]; if (l.length === 1) { s.all({ d: l }); free(i); } }, tick(t) { for (const i of s.alive()) if (hand[i].length === 1 && t > till[i]) { s.all({ d: [...hand[i]] }); free(i); run[i] = 0; } },
      on(id, d) {
        const i = d.f, l = hand[id]; if (!going || !l || l.length > 1 || !Number.isInteger(i) || V[i] === undefined || V[i] === null || l[0] === i) return; const o = by[i];
        if (o !== null) { if (l.length !== 1 || V[i] !== V[l[0]] || hand[o].length !== 1) return; hand[o] = []; by[i] = id; } else { by[i] = id; s.all({ u: i, b: id, v: V[i] }); } l.push(i); if (l.length < 2) { till[id] = s.t() + ALONE; return; }
        const [a, b] = l; if (V[a] === V[b]) { const w = V[a] === WIND * 10, v = 2 + Math.min(3, run[id] ?? 0), k = n; run[id] = (run[id] ?? 0) + 1; V[a] = V[b] = null; hand[id] = []; s.add(id, v); s.all({ p: [a, b], b: id, g: v, ...(o !== null ? { o } : {}) }); if (w) s.after(.7, () => { if (going && n === k) wind(); }); if (V.every(v => v === null)) { going = false; s.after(1.1, lay); } }
        else { run[id] = 0; const k = n; s.after(BACK, () => { if (n !== k || hand[id] !== l) return; s.all({ d: [a, b] }); free(id); }); }
      },
    };
  },
  client: g => new Pairs(g),
  bot(b) {
    let m = 0, gone = new Set(), up = new Map(), mem = new Map(), mine = [], at = 1e15, hold = 0; const keep = .28 + b.level * .6, soon = (a, r) => { at = Math.max(b.now(), b.at) + (a + b.rng() * r) * (1.55 - b.level * .7) * 1000; };
    return {
      on(_, d) {
        if (d.nw) { m = d.nw; gone = new Set(); up = new Map(); mem = new Map(); mine = []; soon(1.2, 1.4); } if (d.u !== undefined) { up.set(d.u, d.v); if (d.b === b.id) { mine.push(d.u); mem.set(d.u, d.v); hold = d.v; soon(mine.length > 1 ? 1.5 : .55, .8); } else if (b.rng() < keep * .9) mem.set(d.u, d.v); }
        if (d.p) { for (const i of d.p) { gone.add(i); up.delete(i); mem.delete(i); } if (d.b === b.id || d.o === b.id) { mine = []; soon(.5, .8); } } if (d.d) { for (const i of d.d) { up.delete(i); if (mine.includes(i)) { mine = []; soon(.4, .9); } if (b.rng() > keep + .25) mem.delete(i); } } if (d.sw) for (const [x, y] of d.sw) { const p = mem.get(x), q = mem.get(y); mem.delete(x); mem.delete(y); if (b.rng() < b.level * .8) { if (p !== undefined) mem.set(y, p); if (q !== undefined) mem.set(x, q); } }
      },
      tick() {
        if (b.now() < at || !b.live()) return; soon(1.4, 1); if (mine.length > 1) return; const ok = i => !gone.has(i) && !up.has(i), all = [...Array(m).keys()].filter(ok), dark = all.filter(i => !mem.has(i)); let i;
        if (mine.length) i = [...up.keys()].find(j => j !== mine[0] && up.get(j) === hold) ?? [...mem.keys()].find(j => j !== mine[0] && mem.get(j) === hold && !gone.has(j)); else { const seen = new Map(); for (const [j, v] of mem) { if (!ok(j)) continue; if (seen.has(v)) { i = j; break; } seen.set(v, j); } } i ??= b.rng.pick(dark.length ? dark : all); if (i !== undefined) b.send({ f: i });
      },
    };
  },
};
/** Une carte autour de (x, y) : k de 0, dos, à 1, face. */
const card = (c, x, y, z, k, v, by, a = 1) => {
  const w = Math.max(.04, Math.abs(Math.cos(k * Math.PI))), face = k > .5; c.save(); c.globalAlpha *= a; c.translate(x, y - Math.sin(k * Math.PI) * z * .12); c.scale(w, 1); const r = z * .17;
  if (face) { c.fillStyle = COL[by]; rrect(c, -z / 2, -z / 2, z, z, r); c.fill(); const e = z * .07; c.fillStyle = T.dark ? '#F2F3F5' : '#fff'; rrect(c, -z / 2 + e, -z / 2 + e, z - 2 * e, z - 2 * e, r * .7); c.fill(); if (v === WIND * 10) gust(c, z * .3); else if (v !== null) sign(c, v / 10 | 0, 0, 0, z * .27, v % 10); }
  else { c.fillStyle = T.dark ? '#3A4250' : '#B9C0CB'; rrect(c, -z / 2, -z / 2, z, z, r); c.fill(); c.fillStyle = T.dark ? '#4A5363' : '#CBD1DA'; c.save(); c.rotate(Math.PI / 4); rrect(c, -z * .17, -z * .17, z * .34, z * .34, z * .06); c.fill(); c.restore(); } c.restore();
};
/** Le vent, en trois rouleaux. */
const gust = (c, r) => { c.strokeStyle = COL[5]; c.lineWidth = r * .24; c.lineCap = 'round'; for (const [y, l, u] of [[-.45, .5, 1], [.05, .95, 1], [.5, .3, -1]]) { c.beginPath(); c.moveTo(-r, y * r); c.lineTo(l * r * .5, y * r); c.arc(l * r * .5, y * r - u * r * .3, r * .3, u * Math.PI / 2, u * -Math.PI * .75, u > 0); c.stroke(); } };
class Pairs {
  constructor(g) { this.g = g; this.m = 0; this.pack = []; this.hand = []; }
  layout() { this.at0 = null; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.nw) { this.m = d.nw; this.pack = Array.from({ length: d.nw }, () => ({ v: null, by: null, t: 0, gone: 0, slide: 0 })); this.hand = []; this.born = now; if (d.k) { g.sfx('win', { vol: .4 }); g.fx.text(g.W / 2, g.area.y + g.area.h * .4, 'Nouvelle table', { size: 28 }); } }
    if (d.u !== undefined) { const e = this.pack[d.u], me = d.b === g.id; Object.assign(e, { v: d.v, by: d.b, t: now }); if (me) { this.hand.push(d.u); g.sfx('place', { vol: .5, rate: 1.2 }); } else g.sfx('tick', { vol: .3 }); }
    if (d.p) { const me = d.b === g.id, pts = d.p.map(i => this.spot(i)); if (d.o === g.id) { this.hand = []; g.sfx('steal'); g.buzz('twice'); } for (const i of d.p) Object.assign(this.pack[i], { gone: now + 260, by: d.b }); if (me) { this.hand = []; const n = d.g; chord(n - 1, 3, .8); g.buzz('heavy'); } else g.sfx('drop', { vol: .35 }); const p = pts[1]; g.gain(d.g, p.x, p.y - 8, { size: me ? 40 : 24, color: g.color(d.b) }); for (const p of pts) g.fx.burst(p.x, p.y, SLOT[d.b], me ? 10 : 5, 240, 8); }
    if (d.d) { for (const i of d.d) { const e = this.pack[i]; if (e.gone) continue; e.by0 = e.by; e.by = null; e.t = now; } if (d.d.some(i => this.hand.includes(i))) { if (this.hand.length > 1) { g.sfx('bad', { vol: .35 }); g.buzz('click'); } this.hand = []; } }
    if (d.sw) { for (const [a, b] of d.sw) { const x = this.pack[a], y = this.pack[b]; this.pack[a] = y; this.pack[b] = x; y.from = b; x.from = a; x.slide = y.slide = now; } g.sfx('swish', { vol: .8, rate: .7 }); g.buzz('twice'); g.fx.text(g.W / 2, g.area.y + 26, 'Le vent !', { size: 26, color: COL[5] }); }
  }
  get tab() { const A = this.g.area, w = wide(this.m || 24), h = (this.m || 24) / w, flat = A.w > A.h; return { flat, w, ...fit({ x: A.x + 6, y: A.y + 4, w: A.w - 12, h: A.h - 10 }, flat ? h : w, flat ? w : h, 96) }; }
  spot(i, G = this.tab) { const a = i % G.w, b = i / G.w | 0; return { x: G.x + ((G.flat ? b : a) + .5) * G.q, y: G.y + ((G.flat ? a : b) + .5) * G.q }; }
  down(p) {
    const g = this.g, G = { ...this.tab }, w = wide(this.m), x = Math.floor((p.x - G.x) / G.q), y = Math.floor((p.y - G.y) / G.q), a = G.flat ? y : x, b = G.flat ? x : y, i = b * w + a, e = this.pack[i]; if (!g.live() || a < 0 || a >= w || !e || e.gone || this.hand.includes(i)) return; e.hit = performance.now(); if (this.hand.length > 1) { g.sfx('tap', { vol: .3 }); return; } g.send({ f: i }); g.buzz('tick');
  }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(), G = { ...this.tab }, w = wide(this.m || 24), at = i => { const a = i % w, b = i / w | 0; return { x: G.x + ((G.flat ? b : a) + .5) * G.q, y: G.y + ((G.flat ? a : b) + .5) * G.q }; }; if (!this.m) return;
    if (this.pilot && g.live() && now > (this.pn ?? 0)) { this.pn = now + 420; const l = this.pack.map((e, i) => i).filter(i => !this.pack[i].gone && this.pack[i].by === null), i = l[g.rng.int(l.length)]; if (i !== undefined && this.hand.length < 2) { const p = at(i); this.down(p); } }
    const last = []; this.pack.forEach((e, i) => {
      if (e.gone && now > e.gone + 260) return; const born = ease.back(clamp((now - this.born - i * 14) / 260, 0, 1)); if (born <= 0) return; let { x, y } = at(i), z = G.q - 7; const s = clamp((now - e.slide) / 620, 0, 1); if (e.slide && s < 1) { const o = at(e.from), k = ease.io(s); last.push(() => { const h = Math.sin(k * Math.PI), nx = y - o.y, ny = o.x - x, L = Math.hypot(nx, ny) || 1; card(c, lerp(o.x, x, k) + nx / L * h * G.q * .4, lerp(o.y, y, k) + ny / L * h * G.q * .4, z * (1 + h * .12), 0, null, 1); }); return; }
      const u = clamp((now - e.t) / 200, 0, 1), k = e.by !== null ? u : 1 - u, out = e.gone ? clamp((now - e.gone) / 260, 0, 1) : 0, hit = clamp(1 - (now - (e.hit ?? 0)) / 140, 0, 1); z *= born * (1 - hit * .07) * (1 - out * .6) * (e.gone && !out ? 1 + Math.sin(clamp((e.gone - now) / 260, 0, 1) * Math.PI) * .14 : 1); const mine = this.hand.length > 1 && this.hand.includes(i) && now - e.t > 260 && !e.gone ? Math.sin(now / 26) * 1.6 : 0; card(c, x + mine, y - out * 14, z, e.t ? k : 0, e.v, SLOT[e.by ?? e.by0 ?? g.id], 1 - out);
    }); for (const f of last) f();
  }
}
