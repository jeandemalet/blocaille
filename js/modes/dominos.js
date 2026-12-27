// Dominos : une seule chaîne pour tous, sans attendre son tour. Ce qui se touche doit faire dix, puis un autre total à chaque manche.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box } from '../core/mini.js';

const N = 4, HAND = 7, SECS = 50, BONUS = 3, MAX = 14, DRAW = 900;
/** Un domino couché ou debout : a d'abord, puis b. hot : la moitié à compléter. */
const tile = (c, x, y, z, a, b, { up = false, hot = -1, bg = T.panel, ink = T.ink, r = 0, s = 1 } = {}) => {
  c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); const w = up ? z : z * 2, h = up ? z * 2 : z, k = z * .2; c.fillStyle = bg; rrect(c, -w / 2, -h / 2, w, h, k); c.fill(); if (hot >= 0) { const o = hot ? 0 : 1; c.save(); rrect(c, -w / 2, -h / 2, w, h, k); c.clip(); c.fillStyle = COL[3]; up ? c.fillRect(-w / 2, o ? -h / 2 : 0, w, h / 2) : c.fillRect(o ? -w / 2 : 0, -h / 2, w / 2, h); c.restore(); }
  c.fillStyle = hot >= 0 ? T.line : bg === T.panel ? T.line : ink; c.globalAlpha *= bg === T.panel ? 1 : .35; up ? c.fillRect(-w * .32, -z * .02, w * .64, z * .04) : c.fillRect(-z * .02, -h * .32, z * .04, h * .64); c.globalAlpha /= bg === T.panel ? 1 : .35;
  text(c, String(a), up ? 0 : -z / 2, (up ? -z / 2 : 0) + z * .03, z * .62, hot === 0 ? '#16181D' : ink, { w: 800 }); text(c, String(b), up ? 0 : z / 2, (up ? z / 2 : 0) + z * .03, z * .62, hot === 1 ? '#16181D' : ink, { w: 800 }); c.restore();
};
/** Où ce domino peut aller : [bout, retourné], en commençant par la moitié touchée. */
const fits = (t, ends, first = 0, to = 10) => { const l = []; for (const h of [first, 1 - first]) for (const e of [0, 1]) if (t[h] + ends[e] === to) l.push([e, h]); return l; };

export const dominos = {
  id: 'dominos', name: 'Dominos', cat: 'calcul', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Complète un bout de la chaîne : les deux chiffres qui se touchent font dix, puis un autre total.',
  how: 'Une seule chaîne pour tout le monde, et personne n\'attend son tour. Touche un domino : s\'il fait dix avec un des deux bouts, il s\'y pose. Trop tard si quelqu\'un a joué avant toi. Un point par domino posé, trois de plus pour le premier qui vide sa main. Bloqué ? Pioche. La première manche se joue à dix, et chaque manche suivante a son propre total, écrit au-dessus de la chaîne.',
  art: Q(1, 6.500, 11.500, 'R', 2.400) + Q(11.500, 6.500, 11.500, 'Y', 2.400) + L('M5 14.500L8.500 9.800V9.500H4.800', 'W', 1.900) + L('M19.300 9.500H15.300L15 12.200C17 11.200 19.800 11.800 19.600 14C19.400 16 16.500 16 15 15.200', 'K', 1.900),
  demo: [6, (c, t) => { const u = ease.io(clamp((t - 1.6) / .45, 0, 1)), v = ease.io(clamp((t - 3.6) / .45, 0, 1)), D = [[1.6, 3, 5, 22], [3.6, 6, 2, 78]]; text(c, v >= 1 ? '4 + 6' : u >= 1 ? '7 + 3' : '', 50, 12, 11, T.sub, { w: 700 }); const X = lerp(50, 50, u) + 19 * u - 0 - 19 * v + (u - v) * 0; tile(c, X, 34, 19, 7, 4, { hot: -1 }); tile(c, lerp(24, X - 39.500, u), lerp(76, 34, u), 19, u > .5 ? 5 : 3, u > .5 ? 3 : 5, { bg: u >= 1 ? COL[SLOT[1]] : T.cell, ink: u >= 1 ? '#fff' : T.ink }); tile(c, lerp(76, X + 39.500, v), lerp(76, 34, v), 19, 6, 2, { bg: v >= 1 ? COL[SLOT[2]] : T.cell, ink: T.dark && v < 1 ? T.ink : '#16181D' }); D.length; }],
  server(s) {
    let r = -1, D = {}, ends = [0, 0], on = false, end = 0, wait = {}, to = 10; const goals = [10, ...s.rng.shuffle([7, 8, 9, 11, 12, 13])]; const live = i => s.alive().includes(i), deal = () => { const lo = Math.max(1, to - 9), n = Math.min(9, to - 1) - lo + 1, a = s.rng.int(n); let b = s.rng.int(n); if (a === b) b = (a + 1) % n; return [a + lo, b + lo]; };
    const begin = () => { if (++r >= N || !s.alive().length) return s.end(.2); to = goals[r]; D = Object.fromEntries(s.alive().map(i => [i, Array.from({ length: HAND }, deal)])); ends = deal(); wait = {}; on = true; const t0 = Math.max(s.now(), s.at) + (r ? 900 : 1800); end = t0 + SECS * 1000; s.all({ r, of: N, to, e: [...ends], t0, end, k: Object.fromEntries(s.alive().map(i => [i, HAND])) }); for (const i of s.alive()) s.to(i, { h: D[i] }); };
    const close = w => { on = false; s.all({ w, k: Object.fromEntries(Object.entries(D).map(([i, l]) => [i, l.length])) }); s.after(.9, () => { if (w !== null && live(w)) s.add(w, BONUS); }); s.after(3.4, begin); };
    return {
      init: begin, lost(i) { delete D[i]; if (on && !s.alive().length) { on = false; s.end(.2); } },
      on(i, d) {
        if (!on || d.r !== r || !D[i] || s.now() < end - SECS * 1000 - 80) return; const l = D[i];
        if (d.d) { if (l.length >= MAX || s.now() < (wait[i] ?? 0)) return; wait[i] = s.now() + DRAW - 150; const t = deal(); l.push(t); s.to(i, { n: t }); s.all({ g: [i, l.length] }); return; }
        const [a, b, e, h] = d.p ?? [], k = l.findIndex(t => t[0] === a && t[1] === b); if (k < 0 || e !== 0 && e !== 1 || h !== 0 && h !== 1) return; const t = l[k]; if (t[h] + ends[e] !== to) { s.to(i, { no: [a, b] }); return; } l.splice(k, 1); const out = t[1 - h]; ends[e] = out; s.all({ p: [i, e, t[h], out, l.length] }); s.add(i, 1); if (!l.length) close(i);
      },
      tick() { if (on && s.now() > end) { const l = Object.entries(D).filter(([i]) => live(+i)).sort((a, b) => a[1].length - b[1].length); close(l.length && (l.length < 2 || l[0][1].length < l[1][1].length) ? +l[0][0] : null); } },
    };
  },
  client: g => new Chaine(g),
  bot(b) {
    let r = 0, h = [], ends = [0, 0], at = 1e15, open = false, to = 10; const plan = (t0 = 0) => { at = Math.max(b.now(), t0) + 900 + (1 - b.level) * 2600 + b.rng() * 1700; };
    return { on(_, d) { if (d.of) { r = d.r; to = d.to; ends = [...d.e]; open = true; plan(d.t0); } if (d.h) h = d.h.map(t => [...t]); if (d.n) { h.push(d.n); plan(); } if (d.p) { const [i, e, , out] = d.p; ends[e] = out; if (i === b.id) plan(); else if (b.rng() < .5) at = Math.max(at, b.now() + 350 + b.rng() * 700); } if (d.w !== undefined) open = false; }, tick() { if (!open || b.now() < at) return; at = b.now() + 900; const l = h.map(t => [t, fits(t, ends, 0, to)]).filter(e => e[1].length); if (!l.length) { b.send({ r, d: 1 }); return; } const [t, f] = b.rng.pick(l); h.splice(h.indexOf(t), 1); b.send({ r, p: [t[0], t[1], ...f[0]] }); if (!h.length) at = 1e15; } };
  },
};

class Chaine {
  constructor(g) { this.g = g; this.r = -1; this.h = []; this.k = {}; this.ways = [[], []]; this.ends = [0, 0]; this.slide = [0, 0]; this.drawn = -1e9; this.bad = null; this.to = 10; }
  get flat() { const A = this.g.area; return A.w > A.h * 1.15; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now();
    if (d.of) { Object.assign(this, { r: d.r, to: d.to, t0: d.t0, end: d.end, first: d.e, ends: [...d.e], ways: [[], []], slide: [0, 0], win: undefined, born: now, h: [], k: d.k, drawn: -1e9 }); g.side = `${d.r + 1} sur ${d.of}`; if (d.r) g.sfx('swish', { vol: .6 }); }
    if (d.h) this.h = d.h.map((t, i) => ({ t, at: now + 120 + i * 55 })); if (d.n) { this.h.push({ t: d.n, at: now }); g.sfx('pick', { vol: .5 }); }
    if (d.g) this.k[d.g[0]] = d.g[1]; if (d.no) { const o = this.h.find(o => o.sent && o.t[0] === d.no[0] && o.t[1] === d.no[1]); if (o) { o.sent = false; o.bad = now; g.sfx('bad', { vol: .5 }); g.buzz('twice'); } }
    if (d.p) { const [i, e, a, out, n] = d.p, me = i === g.id; this.k[i] = n; this.ends[e] = out; let from = null; if (me) { const k = this.h.findIndex(o => o.sent && (o.t[0] === a && o.t[1] === out || o.t[1] === a && o.t[0] === out)); if (k >= 0) { from = this.h[k].box; this.h.splice(k, 1); } } this.ways[e].unshift({ a, out, id: i, t: now, from }); this.slide[e] = now; if (this.ways[e].length > 5) this.ways[e].pop(); g.sfx('place', { vol: me ? .8 : .35, rate: me ? 1.1 : .9 }); if (me) { g.buzz('click'); g.note(HAND - Math.min(HAND, n) + 2, { vol: .6 }); } }
    if (d.w !== undefined) { this.win = d.w; this.wt = now; if (d.k) this.k = d.k; if (d.w === g.id) { chord(3, 7, .9); g.buzz('heavy'); } else g.sfx('done', { vol: .5 }); }
  }
  lay() {
    const A = this.g.area, land = this.flat, n = Math.max(1, this.h.length), W = land ? A.w * .48 : A.w - 16, X = land ? A.x + A.w - W - 6 : A.x + 8, top = land ? A.y + 8 : A.y + A.h * .46, bh = land ? 50 : 56, H = A.y + A.h - top - bh - 16; let z = 0, cols = 1; for (let c = 3; c <= 7; c++) { const w = Math.min((W - (c - 1) * 9) / c, (H - (Math.ceil(n / c) - 1) * 9) / Math.ceil(n / c) / 2, 78); if (w > z) { z = w; cols = c; } }
    const rows = Math.ceil(n / cols), gap = 9, y0 = top + (H - rows * z * 2 - (rows - 1) * gap) / 2, l = this.h.map((o, i) => { const r = i / cols | 0, m = r === rows - 1 ? n - r * cols : cols; return { o, x: X + W / 2 + (i - r * cols - (m - 1) / 2) * (z + gap) - z / 2, y: y0 + r * (z * 2 + gap), w: z, h: z * 2 }; }); return { l, z, draw: { x: X + W / 2 - Math.min(W, 300) / 2, y: A.y + A.h - bh - 6, w: Math.min(W, 300), h: bh }, chain: { x: A.x + (land ? (A.w - W - 14) / 2 : A.w / 2), y: land ? A.y + A.h * .46 : A.y + A.h * .27, w: land ? A.w - W - 14 : A.w }, foes: { x: A.x + (land ? (A.w - W - 14) / 2 : A.w / 2), y: A.y + 24, w: land ? A.w - W - 14 : A.w } };
  }
  get ready() { return this.r >= 0 && this.win === undefined && this.g.plays && this.g.now() > this.t0; }
  down(p) {
    if (!this.ready) return; const g = this.g, { l, draw } = this.lay(), b = l.find(b => inRect(p, b, 4)); if (b && !b.o.sent) return this.play(b.o, b, p.y > b.y + b.h / 2 ? 1 : 0); if (inRect(p, draw, 4)) this.dig();
  }
  dig() { const g = this.g, now = performance.now(); if (now - this.drawn < DRAW || this.h.length >= MAX) return g.sfx('bad', { vol: .3 }); this.drawn = now; g.send({ r: this.r, d: 1 }); g.sfx('tap', { vol: .5 }); g.buzz('tick'); }
  play(o, b, half) { const g = this.g, f = fits(o.t, this.ends, half, this.to); if (performance.now() < (this.hold ?? 0)) return; if (!f.length) { o.bad = performance.now(); this.hold = o.bad + 550; g.sfx('bad', { vol: .5 }); g.buzz('twice'); return; } o.sent = true; o.box = { x: b.x + b.w / 2, y: b.y + b.h / 2, z: b.w }; g.send({ r: this.r, p: [o.t[0], o.t[1], ...f[0]] }); g.sfx('tap', { vol: .5 }); }
  key(e) { if (!this.ready) return; const { l } = this.lay(), n = +e.key; if (n && l[n - 1]) this.play(l[n - 1].o, l[n - 1], 0); else if (e.key === ' ') this.dig(); }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(); if (this.r < 0) return; const { l, draw, chain, foes } = this.lay(), u = ease.out(clamp((now - this.born) / 300, 0, 1));
    if (this.pilot && this.ready && now - (this.did ?? 0) > 1500) { this.did = now; const b = l.find(b => !b.o.sent && fits(b.o.t, this.ends, 0, this.to).length); if (b) this.play(b.o, b, 0); else this.dig(); }
    // Les autres : combien de dominos il leur reste
    const ids = g.ids.filter(i => !g.outs.includes(i) || this.k[i] !== undefined), fw = Math.min(96, foes.w / ids.length); ids.forEach((id, i) => { const x = foes.x + (i - (ids.length - 1) / 2) * fw, n = this.k[id] ?? 0, z = Math.min(26, fw * .36), low = n <= 2 && this.win === undefined; if (this.win === id) { c.fillStyle = g.color(id); rrect(c, x - fw / 2 + 3, foes.y - 20, fw - 6, 40, 12); c.fill(); c.fillStyle = T.panel; rrect(c, x - z - 3, foes.y - z / 2 - 2, z + 4, z + 4, 7); c.fill(); } block(c, x - z - 1, foes.y - z / 2, z, SLOT[id]); text(c, String(n), x + z * .55, foes.y + 1, z * .82 * (low ? 1 + Math.sin(now / 130) * .08 : 1), this.win === id ? onColor(id) : low ? COL[1] : T.ink, { w: 800 }); });
    this.chain(c, chain, now, u); { const y = (foes.y + 20 + chain.y - Math.min(56, (chain.w - 16) / 6.4) / 2) / 2, k = ease.back(clamp((now - this.born - 200) / 300, 0, 1)), h = Math.min(38, (chain.y - foes.y) * .3); if (k > 0) { box(c, chain.x - h * 1.5 * k, y - h / 2 * k, h * 3 * k, h * k, h * .32 * k, T.ink); text(c, 'Fais ' + this.to, chain.x, y + 1, h * .56 * k, T.bg, { w: 800 }); } }
    if (this.win !== undefined) { const e = (now - this.wt) / 1000, k = ease.back(clamp((e - .15) / .3, 0, 1)), y = this.flat ? chain.y + 92 : A.y + A.h * .62; c.save(); c.translate(this.flat ? chain.x : A.x + A.w / 2, y); c.scale(k, k); const s = this.win === null ? 'Égalité' : this.win === g.id ? 'Main vide !' : `${g.name(this.win)} a fini`; text(c, s, 0, 0, 30, T.ink, { w: 800, max: chain.w - 30 }); if (this.win !== null) text(c, `+${BONUS}`, 0, 38, 26, this.win === g.id ? COL[1] : T.sub, { w: 800 }); c.restore(); }
    if (!g.plays) return; const wait = g.now() < this.t0;
    for (const b of l) { const o = b.o, k = ease.back(clamp((now - o.at) / 260, 0, 1)); if (k <= 0) continue; const bad = now - (o.bad ?? -999), sh = bad < 350 ? Math.sin(bad / 22) * 6 * (1 - bad / 350) : 0; c.globalAlpha = o.sent ? .3 : this.win !== undefined ? .35 : 1; tile(c, b.x + b.w / 2 + sh, b.y + b.h / 2 + (1 - k) * 40, b.w, o.t[0], o.t[1], { up: true, s: k, bg: bad < 350 ? COL[1] : T.panel, ink: bad < 350 ? '#fff' : T.ink }); c.globalAlpha = 1; }
    if (this.win === undefined) { const ready = clamp((now - this.drawn) / DRAW, 0, 1), stuck = this.ready && this.h.length > 0 && !this.h.some(o => fits(o.t, this.ends, 0, this.to).length); c.globalAlpha = wait ? .4 : 1; c.fillStyle = stuck && ready >= 1 ? g.color(g.id) : T.cell; rrect(c, draw.x, draw.y, draw.w, draw.h, 16); c.fill(); if (ready < 1) { c.save(); rrect(c, draw.x, draw.y, draw.w, draw.h, 16); c.clip(); c.fillStyle = T.line; c.fillRect(draw.x, draw.y, draw.w * ready, draw.h); c.restore(); } text(c, 'Piocher', draw.x + draw.w / 2, draw.y + draw.h / 2 + 1, 20, stuck && ready >= 1 ? onColor(g.id) : T.ink, { w: 700 }); c.globalAlpha = 1; }
    const left = Math.ceil((this.end - g.now()) / 1000); if (left < 10 && left > 0 && this.win === undefined) text(c, String(left), chain.x, chain.y + (this.flat ? 74 : 66), 24, COL[1], { w: 800 });
  }
  /** La chaîne : les deux bouts sur les côtés, le reste disparaît au milieu. */
  chain(c, h, now, u) {
    const g = this.g, z = Math.min(56, (h.w - 16) / 6.4), step = z * 2 + 5, edge = h.w / 2 - z - 8; c.save(); c.globalAlpha = u; c.beginPath(); c.rect(h.x - h.w / 2, h.y - z * 2.2, h.w, z * 6); c.clip();
    for (const e of [0, 1]) {
      const S = e ? 1 : -1, l = this.ways[e], k = ease.out(clamp((now - this.slide[e]) / 260, 0, 1)), all = [...l, { a: this.first[1 - e], out: this.first[e], id: null, t: 0, root: true }]; c.save(); c.beginPath(); c.rect(e ? h.x + 7 : h.x - h.w / 2, h.y - z * 3, h.w / 2 - 7, z * 12); c.clip();
      all.slice(0, 3).forEach((o, i) => { const X = h.x + S * (edge - (i + (l.length ? k - 1 : 0)) * step), last = i === 0, col = o.id === null ? T.cell : g.color(o.id), ink = o.id === null ? T.ink : onColor(o.id), a = clamp(1 - (h.w / 2 - Math.abs(X - h.x) - z) / (h.w * .62), .25, 1); if (last && o.from && k < 1) return; c.globalAlpha = u * a * (last && !o.from && l.length ? k : 1); tile(c, X, h.y, z, e ? o.a : o.out, e ? o.out : o.a, { bg: col, ink, hot: last ? e : -1, s: last && l.length ? .8 + .2 * ease.back(k) : 1 }); }); c.restore();
    }
    c.restore(); c.save(); c.globalAlpha = u; for (const e of [0, 1]) { const o = this.ways[e][0], k = ease.io(clamp((now - this.slide[e]) / 260, 0, 1)); if (o?.from && k < 1) { const X = h.x + (e ? 1 : -1) * edge; tile(c, lerp(o.from.x, X, k), lerp(o.from.y, h.y, k) - Math.sin(k * Math.PI) * 30, lerp(o.from.z, z, k), e ? o.a : o.out, e ? o.out : o.a, { bg: g.color(o.id), ink: onColor(o.id), hot: e, r: (1 - k) * (e ? 1.57 : -1.57) }); } } for (const i of [-1, 0, 1]) { c.fillStyle = T.sub; c.beginPath(); c.arc(h.x, h.y + i * 9, 2, 0, 7); c.fill(); } c.restore();
  }
}
