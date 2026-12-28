// Les tests qui se jouent autrement qu'en choisissant une réponse : mémoire, vitesse, et des modèles à refaire.
import { T, COL, SLOT, block, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { Quiz, Lanes, box, dot, key, press, fit, paced } from '../core/kit.js';
import { casse } from '../core/casse.js';
import { k01, io, pop, tip, line } from '../core/mini.js';
import { fig } from '../core/epreuve.js';
import { sign } from './vif.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const HUES = [1, 2, 3, 5, 6, 7], still = b => ({ tick: b });
/** Une carte, face ou dos. turn : 0 de dos, 1 de face. */
const card = (c, x, y, w, turn, e, edge, bg = T.panel) => { const k = Math.abs(Math.cos(turn * Math.PI)), up = turn > .5; c.save(); c.translate(x, y); c.scale(Math.max(.02, k), 1); box(c, -w / 2, -w * .62, w, w * 1.24, w * .13, up ? bg : T.sub); if (up) sign(c, e.s, 0, 0, w * .3, e.h); else text(c, '?', 0, w * .04, w * .5, T.bg, { w: 800 }); if (edge) { c.strokeStyle = edge; c.lineWidth = w * .05; c.beginPath(); c.roundRect(-w / 2, -w * .62, w, w * 1.24, w * .13); c.stroke(); } c.restore(); };

/* ---------- Deux avant ----------
 * Des cartes défilent. Est-ce la même que juste avant, puis que deux avant ? */
const HALF = 19;
const flow = seed => {
  const r = rng(mix(seed, 8100)), l = []; let t = .3, part = 1, from = 0; for (let i = 0; t < 130; i++) {
    if (part === 1 && t > HALF) { part = 2; from = i; t += 2.6; } const j = i - from, back = j >= part ? l[i - part] : null; let e; if (back && r() < .36) e = { s: back.s, h: back.h, hit: true }; else { let s; const lure = part === 2 && j > 0 && r() < .22 ? l[i - 1].s : -1; do s = r.int(8); while (back && back.s === s); if (lure >= 0 && lure !== back?.s) s = lure; e = { s, h: HUES[s % 6], hit: false }; }
    l.push({ ...e, i, t, part, ask: !!back, end: 0 }); const g = part === 1 ? lerp(1.75, 1.35, Math.min(1, t / HALF)) : lerp(2.15, 1.45, Math.min(1, (t - HALF) / 45)); t += g; l.at(-1).end = t;
  } return l;
};
const nowIn = (l, t) => { for (let i = l.length - 1; i >= 0; i--) if (l[i].t <= t) return i; return -1; };
class Avant {
  constructor(g) { this.g = g; this.l = flow(g.seed); this.lanes = new Lanes(g, 16); this.n = 0; this.i = -1; this.done = -1; this.combo = 0; }
  layout() { const b = this.b = this.lanes.layout(), lie = b.w > b.h * 1.15, h = clamp(b.h * .2, 64, 110), w = lie ? Math.min(b.w * .34, 300) : Math.min(b.w - 40, 420); this.lie = lie; this.but = lie ? { x: b.x + b.w - w - 14, y: b.y + b.h / 2 - h / 2, w, h } : { x: b.x + (b.w - w) / 2, y: b.y + b.h - h - 14, w, h }; }
  down(p) { if (p.y > this.b.y) this.hit(); } key(e) { if (e.key === ' ' || e.key === 'Enter') this.hit(); }
  hit() {
    const g = this.g, i = this.i, e = this.l[i]; if (!g.live() || !e) return; this.but.t = performance.now(); if (this.done === i || !e.ask) { g.sfx('tap', { vol: .4 }); return; } this.done = i; const p = this.at ?? { x: g.W / 2, y: g.H / 2 };
    if (e.hit) { this.combo++; const v = this.combo > 4 ? 2 : 1; this.n += v; this.ok = performance.now(); g.note(Math.min(14, 2 + this.combo)); g.sfx('place', { vol: .5 }); g.buzz('heavy'); g.gain(v, p.x, p.y - 70, { size: 30 }); g.fx.ring(p.x, p.y, 90, 2); } else { this.combo = 0; this.n = Math.max(0, this.n - 1); this.no = performance.now(); g.sfx('bad'); g.buzz('twice'); g.fx.shake(9); } g.score(this.n);
  }
  draw(c, dt, t) {
    const g = this.g, b = this.b, l = this.l; this.lanes.draw(c, dt); const i = nowIn(l, t); if (i !== this.i) { const w = l[this.i]; if (w?.hit && w.ask && this.done !== this.i && g.live()) { this.combo = 0; this.late = performance.now(); g.sfx('pass', { vol: .5 }); } this.i = i; if (i >= 0) g.sfx('tick', { vol: .5 }); if (l[i]?.part === 2 && l[i - 1]?.part === 1) { this.turned = performance.now(); g.sfx('warn', { vol: .6 }); g.buzz('twice'); } }
    const e = l[Math.max(0, i)], soon = l[i + 1], wait = soon && soon.part !== e.part && t > e.end - .1, part = wait ? 2 : e.part, W = this.lie ? b.w - this.but.w - 30 : b.w, X = b.x + W / 2, H = this.lie ? b.h : this.but.y - b.y, w = Math.min(W / 4.1, (H - 60) / 1.45, 130), Y = b.y + 54 + (H - 54) * .47, n = performance.now(); text(c, part === 1 ? 'Pareil que juste avant ?' : 'Pareil que deux avant ?', X, b.y + 24, 23, T.ink, { w: 800, max: W - 20 });
    const u = ease.out(clamp((t - e.t) / .22, 0, 1)), gap = w * 1.2, fr = l.findIndex(o => o.part === part), at = j => X + (j - i + (part === 1 ? .5 : 1) + 1 - u) * gap, red = n - (this.no ?? -1e6) < 420, blue = n - (this.ok ?? -1e6) < 420, seen = n - (this.late ?? -1e6) < 500;
    if (wait) { const k = pop(t, e.end, .3); c.save(); c.translate(X, Y); c.scale(k, k); for (const q of [-1, 0, 1]) card(c, q * gap, 0, w, 0, e, q < 0 ? T.ink : null); this.arc(c, gap, -gap, w); c.restore(); }
    else if (i >= 0) { for (let j = Math.max(fr, i - part - 1); j <= i; j++) { const o = l[j], x = at(j), fade = j < i - part ? 1 - u : 1; if (fade <= .02) continue; const learn = j - fr < part && i - fr <= part, shut = clamp((t - (l[j + 1]?.t ?? 1e9)) / .25, 0, 1), show = j === i ? 1 : learn || (blue || red || seen) && j === i - part ? 1 : 1 - shut, z = j === i ? lerp(.7, 1, ease.back(u)) : 1; c.globalAlpha = fade; c.save(); c.translate(x, Y); c.scale(z, z); card(c, 0, 0, w, show, o, j === i ? red ? COL[1] : blue ? COL[2] : T.ink : null); c.restore(); c.globalAlpha = 1; } if (e.ask && u > .9) this.arc(c, at(i), at(i - part), w, Y); this.at = { x: at(i), y: Y }; }
    key(c, this.but, 'Pareil', { size: 27, col: red ? COL[1] : blue ? COL[2] : T.ink, ink: red || blue ? '#fff' : T.bg, off: i < 0 || wait || !e.ask });
  }
  /** La flèche qui dit à quelle carte comparer. */
  arc(c, a, b, w, y = 0) { const Y = y + w * .72, m = (a + b) / 2; c.strokeStyle = c.fillStyle = T.sub; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(a, Y); c.quadraticCurveTo(m, Y + w * .42, b + 4, Y + 5); c.stroke(); c.beginPath(); c.moveTo(b, Y - 4); c.lineTo(b - 3, Y + 9); c.lineTo(b + 11, Y + 7); c.fill(); }
}
export const deuxavant = {
  id: 'deuxavant', name: 'Deux avant', cat: 'tests', apt: 'memoire', par: (seed, secs) => { let n = 0, run = 0; for (const e of flow(seed)) if (e.hit && e.ask && e.t + .6 < secs) n += ++run > 4 ? 2 : 1; return Math.max(3, n * .92); }, secs: 75, rule: 'Touche quand la carte est la même que juste avant. Plus tard, la même que deux avant.',
  how: 'Les cartes se retournent l\'une après l\'autre, il faut garder les dernières en tête. Au bout de vingt secondes, on ne compare plus avec la précédente mais avec celle d\'avant. Se tromper coûte un point, et cinq bonnes de suite comptent double.',
  art: Q(1.5, 6, 6.4, 'R', 1.4) + Q(8.8, 6, 6.4, 'G', 1.4) + Q(16.1, 6, 6.4, 'R', 1.4) + L('M19 15.500C17 20 7.500 20 5 16M5 16L4.600 19M5 16L8 16.600', 'K', 1.7), client: g => new Avant(g),
  bot(b) { const l = flow(b.seed), p = lerp(.66, .96, b.level); let i = 0, n = 0, run = 0; return still(t => { while (i < l.length && l[i].t + .9 < t) { const e = l[i++]; if (!e.ask) continue; const q = e.part === 1 ? p + (1 - p) * .5 : p; if (e.hit) { if (b.rng() < q) n += ++run > 4 ? 2 : 1; else run = 0; } else if (b.rng() > q + (1 - q) * .55) { n = Math.max(0, n - 1); run = 0; } b.score(n); } }); },
  demo: [5.2, (c, t) => { const l = [[3, 1], [4, 2], [3, 1], [1, 5]], i = Math.min(3, t / 1.3 | 0), u = ease.out(k01(t, i * 1.3, i * 1.3 + .25)), hit = i === 2 && t > 3.3; for (let j = Math.max(0, i - 3); j <= i; j++) { const x = 50 + (j - i + 1.95 - u) * 30, up = j === i || hit && j === 0; if (x > -14) card(c, x, 40, 25, up ? 1 : 1 - k01(t, (j + 1) * 1.3, (j + 1) * 1.3 + .25), { s: l[j][0], h: l[j][1] }, j === i ? hit ? COL[2] : T.ink : null, T.cell); } box(c, 22, 76, 56, 18, 5, hit ? COL[2] : T.ink); text(c, 'Pareil', 50, 85.6, 9.5, hit ? '#fff' : T.bg, { w: 800 }); if (i === 2) tip(c, 66, 86, k01(t, 3.1, 3.3)); }],
};

/* ---------- Le code secret ----------
 * Neuf signes, neuf chiffres : traduire le plus vite possible. */
const PAGE = 30, book = (seed, i) => rng(mix(seed, 8200 + (i / PAGE | 0))).shuffle([0, 1, 2, 3, 4, 5, 6, 7, 11]), tape = seed => { const r = rng(mix(seed, 8210)), l = []; for (let i = 0; i < 260; i++) { let v; do v = r.int(9); while (v === l[i - 1]); l.push(v); } return l; };
class Traduire extends Quiz {
  constructor(g) { const l = tape(g.seed); super(g, (r, i) => ({ k: l[i], b: book(g.seed, i) }), { goal: 40, wait: 60, stun: 650 }); this.tape = l; }
  place() {
    const b = this.box, lie = this.lie = b.w > b.h * 1.15; if (lie) { const s = Math.min((b.h - 10) / 3, b.w * .13, 96); this.pad = Array.from({ length: 9 }, (_, i) => ({ x: b.x + b.w - 10 + (i % 3 - 3) * s, y: b.y + (b.h - 3 * s) / 2 + (i / 3 | 0) * s, w: s - 8, h: s - 6 })); this.R = { x: b.x + 10, y: b.y + 6, w: b.w - 3 * s - 40, h: b.h - 12 }; }
    else { const s = Math.min((b.w - 30) / 3, b.h * .135, 130), w = Math.min((b.w - 24) / 3, 140); this.pad = Array.from({ length: 9 }, (_, i) => ({ x: b.x + b.w / 2 + (i % 3 - 1.5) * w + 4, y: b.y + b.h - 8 + ((i / 3 | 0) - 3) * s, w: w - 8, h: s - 7 })); this.R = { x: b.x + 10, y: b.y + 6, w: b.w - 20, h: b.h - 3 * s - 22 }; }
  }
  down(p) { if (this.busy) return; const b = press(this.pad, p, 3); if (b) this.say(this.pad.indexOf(b)); } key(e) { const v = +e.key - 1; if (v >= 0 && v < 9 && !this.busy) { this.pad[v].t = performance.now(); this.say(v); } }
  say(v) { if (v === this.q.k) this.right(); else { this.no = v; this.wrong(); } }
  paint(c, b, dt, n, k) {
    const { R, q, i } = this, w = Math.min(R.w / 9, 62), x0 = R.x + (R.w - 9 * w) / 2, h = Math.min(w * 1.75, R.h * .42), flip = i % PAGE === 0 && i ? ease.back(clamp((n - this.t) / 320, 0, 1)) : 1; box(c, x0 - 5, R.y, 9 * w + 10, h + 10, 11, T.panel); for (let j = 0; j < 9; j++) { const x = x0 + j * w + w / 2, s = Math.min(w, h * .57); sign(c, q.b[j], x, R.y + 5 + h * .29, s * .33 * flip, T.ink); text(c, String(j + 1), x, R.y + 6 + h * .77, s * .55, T.sub, { w: 800 }); if (j) { c.fillStyle = T.line; c.fillRect(x - w / 2 - .5, R.y + 12, 1, h - 14); } }
    const Y = R.y + h + 14 + (R.h - h - 14) * .5, z = Math.min(R.h - h - 34, R.w * .3, 128), cx = b.w > 0 ? R.x + R.w * .34 : 0, page = (i / PAGE | 0) * PAGE + PAGE, slide = 1 - ease.out(clamp((n - this.t) / 130, 0, 1)); for (let j = 3; j >= 0; j--) { const d = j + slide, u = Math.max(0, 1 - d * .28), s = z * (j ? .62 : lerp(1, .62, slide)), x = cx + (d ? z * .5 + (d - .5) * z * .72 : 0), id = i + j; if (id >= page) continue; c.globalAlpha = clamp(u + .12, 0, 1); box(c, x - s / 2, Y - s / 2, s, s, s * .16, j ? T.cell : n < this.stop ? COL[1] : T.ink); sign(c, q.b[this.tape[id]], x, Y, s * .31, j ? T.sub : n < this.stop ? '#fff' : T.bg); } c.globalAlpha = 1;
    this.pad.forEach((o, j) => key(c, o, String(j + 1), { size: Math.min(o.h * .55, 40), ...n < this.stop && this.no === j ? { col: COL[1], ink: '#fff' } : {} }));
  }
}
export const chiffre = {
  id: 'chiffre', name: 'Le code secret', cat: 'tests', apt: 'vitesse', par: 45, secs: 60, rule: 'Chaque signe a son chiffre, écrit en haut. Traduis le plus vite possible.',
  how: 'Au début on regarde la table à chaque fois, puis on commence à la savoir par cœur, et c\'est là qu\'on accélère. Au bout de trente signes, la table change.',
  art: sQ(), client: g => new Traduire(g), bot: paced(1.6, 1.95, 1.05, { miss: .06, stun: .8 }),
  demo: [3.6, (c, t) => { const l = [3, 1, 4, 5], q = [2, 0, 1, 3], i = Math.min(3, t / .85 | 0), u = 1 - ease.out(k01(t, i * .85, i * .85 + .16)); box(c, 8, 6, 84, 32, 5, T.cell); l.forEach((s, j) => { sign(c, s, 20 + j * 20, 16.5, 6.4, T.ink); text(c, String(j + 1), 20 + j * 20, 31, 9, T.sub, { w: 800 }); }); box(c, 39, 43, 22, 22, 4, T.ink); sign(c, l[q[i]], 50, 54 + u * 6, 7, T.bg); l.forEach((_, j) => { const on = j === q[i] && t % .85 > .5; box(c, 8 + j * 21.500, 73, 19.5, 21, 4, on ? COL[2] : T.cell); text(c, String(j + 1), 17.7 + j * 21.5, 84, 11, on ? '#fff' : T.ink, { w: 800 }); }); tip(c, lerp(17.7 + (q[i - 1] ?? 1) * 21.5, 17.7 + q[i] * 21.5, io(t, i * .85 + .1, i * .85 + .45)), 86, t % .85 > .5 ? 1 : 0); }],
};
function sQ() { return Q(2, 3, 8.6, 'R', 1.8) + O(18, 7.3, 4.3, 'B') + L('M5.300 14.800L7 13.600V21', 'K', 2) + L('M15.600 15A2.500 2.500 0 1 1 20 16.500L15.600 21H20.600', 'K', 2); }

/* ---------- À rebours ----------
 * Des blocs s'allument l'un après l'autre : à refaire dans l'autre sens. */
const SEATS = [[14, 16], [50, 9], [85, 20], [30, 40], [64, 43], [92, 58], [11, 66], [44, 76], [77, 88]], SHOW = .52, spanOf = lv => Math.min(9, 3 + (lv >> 1));
class Rebours {
  constructor(g) { this.g = g; this.lanes = new Lanes(g, 20); this.lv = 0; this.k = 0; this.n = 0; this.on = []; this.fresh(); }
  fresh() { const r = rng(mix(this.g.seed, 8300 + this.k++)), n = spanOf(this.lv); this.seq = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, n); this.mir = r() < .5; this.from = null; this.got = 0; this.won = this.bad = 0; this.flash = null; }
  layout() { const b = this.b = this.lanes.layout(), s = Math.min(b.w - 30, b.h - 62, 520); this.S = { x: b.x + (b.w - s) / 2, y: b.y + 50 + (b.h - 54 - s) / 2, s }; }
  seat(i) { const [x, y] = SEATS[i], { S } = this; return [S.x + (this.mir ? 100 - x : x) / 100 * S.s * .84 + S.s * .08, S.y + y / 100 * S.s * .84 + S.s * .08]; }
  get ready() { return this.from !== null && this.g.t() - this.from > this.seq.length * SHOW + .25; }
  down(p) { if (!this.ready || this.won || this.bad) return; const q = this.S.s * .11; for (let i = 0; i < 9; i++) { const [x, y] = this.seat(i); if (Math.abs(p.x - x) < q && Math.abs(p.y - y) < q) return this.touch(i, x, y); } }
  touch(i, x, y) {
    const g = this.g, l = this.seq, want = l[l.length - 1 - this.got]; if (this.on.at(-1)?.i === i && performance.now() - this.on.at(-1).t < 120 || l.slice(l.length - this.got).includes(i)) return; this.on.push({ i, t: performance.now(), ok: i === want }); if (this.on.length > 12) this.on.shift();
    if (i !== want) { this.bad = performance.now(); this.lv = Math.max(0, this.lv - 1); g.sfx('bad'); g.buzz('twice'); g.fx.shake(10); return; } this.got++; g.note(2 + this.got * 2, { vol: .8 }); g.buzz('click'); if (this.got === l.length) { this.won = performance.now(); const v = l.length - 2; this.n += v; this.lv++; g.score(this.n); g.gain(v, x, y - 20, { size: 34 }); g.sfx('place', { vol: .5 }); g.buzz('heavy'); }
  }
  draw(c, dt, t) {
    const g = this.g, b = this.b, n = performance.now(); this.lanes.draw(c, dt); if (g.live()) { if (this.from === null && t > .2) { this.from = t + .15; this.heard = -1; } if (this.won && n - this.won > 480 || this.bad && n - this.bad > 1500) { this.fresh(); this.from = t + .2; this.heard = -1; } }
    const u = this.from === null ? -1 : (t - this.from) / SHOW, j = Math.floor(u), l = this.seq, showing = u < l.length; if (j !== this.heard && j >= 0 && j < l.length) { this.heard = j; g.note(2 + j * 2, { vol: .55 }); g.buzz('tick'); } text(c, showing ? 'Regarde bien' : this.bad ? 'C\'était dans ce sens' : 'Dans l\'autre sens', b.x + b.w / 2, b.y + 24, 23, T.ink, { w: 800, max: b.w - 24 });
    const z = this.S.s * .185; for (let i = 0; i < 9; i++) { const [x, y] = this.seat(i), at = l.indexOf(i), h = this.on.findLast(o => o.i === i), a = h ? clamp((n - h.t) / 300, 0, 1) : 1, lit = showing && j === at && at >= 0 ? 1 - Math.abs((u - j) * 2 - .9) ** 6 : 0, mine = !showing && at >= 0 && l.length - 1 - at < this.got; let col = T.panel, k = 1; if (lit > 0) { col = COL[3]; k = 1 + lit * .1; } else if (mine) { col = COL[2]; k = 1 + .14 * Math.sin((1 - a) * Math.PI); } else if (this.bad && h && !h.ok && n - h.t < 1500) col = COL[1];
      c.save(); c.translate(x, y); c.scale(k, k); box(c, -z / 2, -z / 2 + z * .07, z, z, z * .18, shade(col, T.dark && col === T.panel ? -.5 : -.2)); box(c, -z / 2, -z / 2, z, z, z * .18, col); if (this.bad && at >= 0) text(c, String(l.length - at), 0, z * .03, z * .5, mine || h && !h.ok && n - h.t < 1500 ? '#fff' : T.ink, { w: 800 }); c.restore(); }
    if (showing) { const w = 13, W = l.length * w; for (let i = 0; i < l.length; i++) dot(c, b.x + b.w / 2 - W / 2 + w / 2 + i * w, b.y + 46, 3.6, i <= j ? COL[3] : T.cell); } else for (let i = 0; i < l.length; i++) { const w = 13, W = l.length * w; dot(c, b.x + b.w / 2 + W / 2 - w / 2 - i * w, b.y + 46, 3.6, i < this.got ? COL[2] : T.cell); }
  }
}
export const rebours = {
  id: 'rebours', name: 'À rebours', cat: 'tests', apt: 'memoire', par: 22, secs: 75, rule: 'Des blocs s\'allument. Refais le parcours à l\'envers, du dernier au premier.',
  how: 'Commence par le dernier bloc allumé et remonte jusqu\'au premier. Une suite réussie, et la suivante peut s\'allonger. Plus elle est longue, plus elle rapporte.',
  art: Q(2, 14, 6.6, 'Y', 1.5) + Q(8.7, 3.5, 6.6, 'Y', 1.5) + Q(15.4, 14, 6.6, 'B', 1.5) + L('M17.500 10.500C16.800 8.800 17 9.500 16.600 8.400M18.600 11.500L16.500 8.200M16.500 8.200L16.300 11.200M16.500 8.200L19.300 9.200', 'K', 1.5), client: g => new Rebours(g),
  bot(b) { let at = 1.2, lv = 0, n = 0; const plan = () => { const s = spanOf(lv), t = s * SHOW + s * lerp(.75, .4, b.level) + .9; at += t; }; plan(); return still(t => { while (t > at) { const s = spanOf(lv), p = clamp(1.28 - (s - lerp(1.6, 4.1, b.level)) * .2, .08, .97); if (b.rng() < p) { n += s - 2; lv++; b.score(n); } else { lv = Math.max(0, lv - 1); at += 1.1; } plan(); } }); },
  demo: [4.6, (c, t) => { const l = [0, 4, 2], back = [2, 4, 0], j = t < 1.8 ? Math.floor(t / .55) : -1; for (let i = 0; i < 9; i++) { const [x, y] = SEATS[i], X = 11 + x * .78, Y = 11 + y * .78, k = back.indexOf(i), on = k >= 0 && t > 2.4 + k * .55, lit = l[j] === i; box(c, X - 8, Y - 8, 16, 16, 3, lit ? COL[3] : on ? COL[2] : T.cell); } if (t > 2) { const k = Math.min(2, Math.max(0, Math.floor((t - 2) / .55))), a = SEATS[back[Math.max(0, k - 1)]], d = SEATS[back[k]], u = io(t, 2 + k * .55, 2.38 + k * .55); tip(c, 11 + lerp(a[0], d[0], u) * .78, 11 + lerp(a[1], d[1], u) * .78, u > .95 ? 1 : 0); } }],
};

/* ---------- Barrage ----------
 * Une page de signes presque pareils : barrer tous ceux du modèle. */
const NX = 6, NY = 6, token = (c, e, x, y, r, col) => { const a = e.a * Math.PI / 4; fig(c, { k: 8, col, a }, x, y, r); if (e.d) { const w = a + e.d * Math.PI / 2; dot(c, x + Math.cos(w - Math.PI / 2) * r * 1.12 - Math.cos(a - Math.PI / 2) * r * .5, y + Math.sin(w - Math.PI / 2) * r * 1.12 - Math.sin(a - Math.PI / 2) * r * .5, r * .22, col); } };
const sheetOf = (seed, i) => { const r = rng(mix(seed, 8400 + i)), hard = i > 0, diag = i > 1, turn = () => diag ? r.int(8) : r.int(4) * 2, one = () => ({ a: turn(), d: hard ? r.pick([-1, 1]) : 0 }), m = one(), l = [], n = 9 + r.int(4), eq = e => e.a === m.a && e.d === m.d; for (let k = 0; k < NX * NY; k++) { if (k < n) { l.push({ ...m, ok: true }); continue; } let e; do e = r() < .4 ? { a: hard && r() < .5 ? m.a : (m.a + (diag ? r.pick([1, 7, 4]) : r.pick([2, 4, 6]))) % 8, d: hard ? r.pick([-1, 1]) : 0 } : one(); while (eq(e)); l.push({ ...e, ok: false }); } return { m, l: r.shuffle(l), n }; };
class Page {
  constructor(g) { this.g = g; this.lanes = new Lanes(g, 55); this.k = 0; this.n = 0; this.stop = 0; this.combo = 0; this.turn(); }
  turn() { this.q = sheetOf(this.g.seed, this.k++); this.at = new Map(); this.left = this.q.n; this.t = performance.now(); this.end = 0; }
  layout() { const b = this.b = this.lanes.layout(), lie = this.lie = b.w > b.h * 1.15; if (lie) { this.G = fit({ x: b.x + 120, y: b.y + 6, w: b.w - 134, h: b.h - 12 }, NY + 3, NX - 2, 96); this.nx = NY + 3; this.M = { x: b.x + 62, y: b.y + b.h / 2, r: 30 }; } else { this.G = fit({ x: b.x + 12, y: b.y + 78, w: b.w - 24, h: b.h - 88 }, NX, NY, 96, .3); this.nx = NX; this.M = { x: b.x + b.w / 2, y: b.y + 38, r: 21 }; } }
  spot(i) { const { G } = this; return [G.x + (i % this.nx + .5) * G.q, G.y + ((i / this.nx | 0) + .5) * G.q]; }
  down(p) {
    const g = this.g, n = performance.now(); if (!g.live() || n < this.stop || this.end) return; const i = this.q.l.findIndex((_, j) => { const [x, y] = this.spot(j); return Math.abs(p.x - x) < this.G.q / 2 && Math.abs(p.y - y) < this.G.q / 2; }); if (i < 0 || this.at.has(i)) return; const [x, y] = this.spot(i);
    if (!this.q.l[i].ok) { this.no = { i, t: n }; this.stop = n + 700; this.combo = 0; this.n = Math.max(0, this.n - 1); g.score(this.n); g.sfx('bad'); g.buzz('twice'); g.fx.shake(8); return; } this.at.set(i, n); this.left--; this.combo++; this.n++; g.note(1 + this.combo % 15, { vol: .6 }); g.sfx('tap', { vol: .5 }); g.buzz('click'); g.fx.burst(x, y, 2, 5, 150, 6); if (!this.left) { this.end = n; this.n += 3; g.gain(3, this.G.x + this.G.w / 2, this.G.y + this.G.h / 2, { size: 40 }); g.sfx('done', { vol: .6 }); g.buzz('heavy'); } g.score(this.n);
  }
  draw(c, dt) {
    const n = performance.now(), { G, M, q } = this; this.lanes.draw(c, dt); if (this.end && n - this.end > 420 && this.g.live()) this.turn(); const age = (n - this.t) / 1000, out = this.end ? clamp((n - this.end) / 380, 0, 1) : 0; box(c, M.x - M.r * 1.75, M.y - M.r * 1.75, M.r * 3.5, M.r * 3.5, 12, T.ink); token(c, q.m, M.x, M.y, M.r * ease.back(k01(age, 0, .25)), T.bg);
    if (this.lie) text(c, String(this.left), M.x, M.y + M.r * 2.6, 24, T.sub, { w: 800 }); else { text(c, 'Barre tous les', M.x - M.r * 2.3, M.y + 1, 18, T.sub, { al: 'right', w: 700, max: M.x - M.r * 2.3 - this.b.x - 8 }); text(c, plural(this.left), M.x + M.r * 2.3, M.y + 1, 18, T.sub, { al: 'left', w: 700 }); }
    q.l.forEach((e, i) => { const [x, y] = this.spot(i), a = this.at.get(i), k = ease.back(k01(age, i * .006, .2 + i * .006)) * (1 - out), s = G.q; if (k <= 0) return; const bad = this.no?.i === i && n < this.stop; box(c, x - s * .46 * k, y - s * .46 * k, s * .92 * k, s * .92 * k, s * .15, bad ? COL[1] : a ? T.cell : T.panel); token(c, e, x, y, s * .25 * k, bad ? '#fff' : a ? T.sub : T.ink); if (a) { const u = ease.out(clamp((n - a) / 130, 0, 1)); line(c, COL[2], s * .08, [x - s * .3, y + s * .3], [x + s * (-.3 + .6 * u), y + s * (.3 - .6 * u)]); } });
  }
}
const plural = n => `encore ${n}`;
export const barrage = {
  id: 'barrage', name: 'Barrage', cat: 'tests', apt: 'vitesse', par: 75, secs: 60, rule: 'Barre tous les signes identiques au modèle, et rien d\'autre.',
  how: 'Balaie la page ligne par ligne sans t\'arrêter sur les faux jumeaux : même flèche mais point du mauvais côté, ou l\'inverse. Une page finie rapporte trois points de plus, une erreur en coûte un.',
  art: P('M12 2L17.500 8.600H14.200V15H9.800V8.600H6.500Z', 'K') + O(18.200, 12.600, 1.8, 'K') + L('M4 21L20 3', 'B', 2.4), client: g => new Page(g),
  bot(b) { let at = 1.4, n = 0, k = 0, left = sheetOf(b.seed, 0).n; return still(t => { while (t > at) { at += lerp(1.2, .62, b.level) * (.6 + b.rng() * .8) * (1 + (12 - left) * .03) * (k ? 1.1 : .85); if (b.rng() < .05 * (1.3 - b.level)) { n = Math.max(0, n - 1); at += .7; } else { n++; if (!--left) { n += 3; left = sheetOf(b.seed, ++k).n; at += .5; } } b.score(n); } }); },
  demo: [4.2, (c, t) => { const m = { a: 2, d: 1 }, l = [[2, 1], [2, -1], [0, 1], [6, 1], [2, 1], [4, -1], [2, -1], [0, -1], [2, 1]], hit = [0, 4, 8]; box(c, 39, 2, 22, 22, 4, T.ink); token(c, m, 50, 13, 6, T.bg); l.forEach(([a, d], i) => { const x = 23 + i % 3 * 27, y = 40 + (i / 3 | 0) * 24.5, j = hit.indexOf(i), u = j < 0 ? 0 : k01(t, .9 + j * .9, 1.05 + j * .9); box(c, x - 11, y - 11, 22, 22, 4, T.cell); token(c, { a, d }, x, y, 6, u ? T.sub : T.ink); if (u) line(c, COL[2], 2.2, [x - 8, y + 8], [x - 8 + 16 * u, y + 8 - 16 * u]); }); const j = Math.min(2, Math.max(0, Math.floor((t - .3) / .9))), a = hit[Math.max(0, j - 1)], d = hit[j], u = io(t, .3 + j * .9, .85 + j * .9), at = i => [23 + i % 3 * 27, 40 + (i / 3 | 0) * 24.5]; if (t < 3.4) tip(c, lerp(at(a)[0], at(d)[0], u), lerp(at(a)[1], at(d)[1], u), u > .95 ? 1 : 0); }],
};

/* ---------- La mosaïque ----------
 * Des carreaux pleins, vides ou coupés en deux, pour refaire le modèle. */
const tileOf = (c, f, x, y, s, col, bare = false) => { const r = bare ? 0 : s * .08, e = bare ? 0 : s * .035; if (!bare) box(c, x + e, y + e, s - 2 * e, s - 2 * e, r, T.panel); if (!f) return; c.fillStyle = col; if (f === 1) { if (bare) c.fillRect(x - .05, y - .05, s + .1, s + .1); else box(c, x + e, y + e, s - 2 * e, s - 2 * e, r, col); return; } c.save(); if (!bare) { c.beginPath(); c.roundRect(x + e, y + e, s - 2 * e, s - 2 * e, r); c.clip(); } const P4 = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], k = f - 2; c.beginPath(); for (const d of [3, 0, 1]) c.lineTo(...P4[(k + d) % 4]); c.closePath(); c.fill(); if (bare) { c.strokeStyle = col; c.lineWidth = .16; c.stroke(); } c.restore(); };
const quarter = f => f < 2 ? f : 2 + (f - 1) % 4, mirror = f => f < 2 ? f : [3, 2, 5, 4][f - 2];
const board = (q, lie) => lie ? { t: [0, .5, 4], g: [4.7, 0, 5], p: i => [10.4 + (i % 2) * 1.3, .55 + (i / 2 | 0) * 1.35], z: 1.2 } : { t: [3, 0, 3], g: [2, 3.6, 5], p: i => [i * 1.5 + .02, 9], z: 1.46 };
export const mosaique = casse({
  id: 'mosaique', keep: ['g'], crop: () => [2, 3.6, 5, 5], name: 'La mosaïque', cat: 'tests', apt: 'espace', par: 7, secs: 90, slow: 17, fast: 8, goal: 8, title: 'Refais le modèle', max: 58, level: 1, seed: 5, redo: true,
  rule: 'Choisis un carreau, pose-le, et refais le dessin du haut.', how: 'Découpe le modèle dans ta tête : les traits entre les carreaux n\'y sont pas. Touche un carreau en bas pour le prendre, puis une case pour le poser. Retoucher une case à moitié pleine la fait tourner.',
  art: P('M3 3H12V12Z', 'R') + P('M21 3V12H12Z', 'R') + P('M21 21H12V12Z', 'R') + P('M3 21V12H12Z', 'R') + P('M12 3H21L12 12Z', 'P') + P('M3 3V12H12Z', 'P') + P('M21 12V21L12 12Z', 'P') + P('M12 21H3L12 12Z', 'P'),
  make(r, i) { const n = i < 2 ? 2 : 3, h = r.pick(HUES), any = () => r() < .62 ? 2 + r.int(4) : r.int(2); for (; ;) { const g = Array(n * n).fill(0), way = r.int(i > 6 ? 3 : 2); if (n === 2) { const a = any(); if (way) { let f = a; for (const j of [0, 1, 3, 2]) { g[j] = f; f = quarter(f); } } else for (let j = 0; j < 4; j++) g[j] = any(); } else if (way === 0) { const a = any(), b = any(); let f = a, e = b; [[0, 1], [2, 5], [8, 7], [6, 3]].forEach(([x, y]) => { g[x] = f; g[y] = e; f = quarter(f); e = quarter(e); }); g[4] = r.int(2); } else if (way === 1) for (let y = 0; y < 3; y++) { g[y * 3] = any(); g[y * 3 + 2] = mirror(g[y * 3]); g[y * 3 + 1] = r.int(2); } else for (let j = 0; j < 9; j++) g[j] = any(); if (g.filter(Boolean).length < n * n * .55 || new Set(g).size < 3) continue; return { n, h, a: g }; } },
  start: q => ({ g: Array(q.n * q.n).fill(0), b: 1, at: [] }), size: (q, lie) => lie ? [13, 5] : [9, 10.55], done: v => v.s.g.every((f, i) => f === v.q.a[i]),
  solve(q) { const B = board(q, false), l = [], z = 5 / q.n; let b = 1; q.a.map((f, i) => [f, i]).filter(e => e[0]).sort((x, y) => x[0] - y[0]).forEach(([f, i]) => { if (f !== b) { const [x, y] = B.p(f); l.push([[x + .7, y + .7]]); b = f; } l.push([[B.g[0] + (i % q.n + .5) * z, B.g[1] + ((i / q.n | 0) + .5) * z]]); }); return l; },
  down(v, x, y) {
    const { q, s, g } = v, B = board(q, v.lie); for (let i = 0; i < 6; i++) { const [X, Y] = B.p(i); if (x > X - .02 && x < X + B.z + .02 && y > Y - .3 && y < Y + B.z + .5) { s.b = i; s.pt = v.T; g.sfx('pick'); g.buzz('click'); return; } } const X = Math.floor((x - B.g[0]) / 5 * q.n), Y = Math.floor((y - B.g[1]) / 5 * q.n); if (X < 0 || Y < 0 || X >= q.n || Y >= q.n) return; const j = Y * q.n + X; if (s.g[j] === s.b) { if (s.b < 2) return; s.b = s.g[j] = quarter(s.b); } else s.g[j] = s.b; s.at[j] = v.T; g.sfx('place', { vol: .6, rate: s.g[j] === q.a[j] ? 1.1 : .95 }); g.buzz('click');
  },
  play(c, q, s, v) {
    const B = board(q, v.lie), n = q.n, col = COL[q.h], [tx, ty, tw] = B.t, [gx, gy, gw] = B.g, a = tw * 10 / n, z = gw * 10 / n; box(c, tx * 10 - 1.4, ty * 10 - 1.4, tw * 10 + 2.8, tw * 10 + 2.8, 1.8, T.panel); q.a.forEach((f, i) => tileOf(c, f, tx * 10 + i % n * a, ty * 10 + (i / n | 0) * a, a, col, true));
    box(c, gx * 10 - 1.2, gy * 10 - 1.2, gw * 10 + 2.4, gw * 10 + 2.4, 2, T.cell); s.g.forEach((f, i) => { const k = v.pop(s.at[i], .2), X = gx * 10 + (i % n + .5) * z, Y = gy * 10 + ((i / n | 0) + .5) * z; c.save(); c.translate(X, Y); if (s.at[i] !== undefined) c.scale(lerp(.8, 1, k), lerp(.8, 1, k)); tileOf(c, f, -z / 2, -z / 2, z, col); c.restore(); });
    for (let i = 0; i < 6; i++) { const [x, y] = B.p(i), on = s.b === i, u = B.z * 10; if (on) box(c, x * 10 - .5, y * 10 - .5, u + 1, u + 1, 2, T.ink); c.save(); c.translate(x * 10 + u / 2, y * 10 + u / 2); c.scale(on ? .84 : .9, on ? .84 : .9); if (!on) box(c, -u / 2, -u / 2, u, u, 1, T.line); tileOf(c, i, -u / 2, -u / 2, u, col); c.restore(); }
  },
});

/* ---------- Les voisins ----------
 * Des indices, et une seule façon de ranger les blocs. */
const SAY = { L: ['à gauche de'], J: ['juste à gauche de'], N: ['touche'], X: ['ne touche pas'], E: ['est à un bout'], M: ['n\'est pas à un bout'] };
const holds = ([k, a, b], l) => { const i = l.indexOf(a), j = l.indexOf(b), n = l.length; return k === 'L' ? i < j : k === 'J' ? j === i + 1 : k === 'N' ? Math.abs(i - j) === 1 : k === 'X' ? Math.abs(i - j) !== 1 : k === 'E' ? i === 0 || i === n - 1 : i > 0 && i < n - 1; }, perms = l => l.length < 2 ? [l] : l.flatMap((e, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map(p => [e, ...p]));
const plot = q => { const n = q.w.length, s = Math.min(1.5, 7.6 / n); return { s, x: (8 - n * s) / 2, y: q.c.length * 1.12 + .7 }; };
export const voisins = casse({
  id: 'voisins', keep: ['l'], crop: q => { const p = plot(q); return [p.x - .2, p.y - .2, q.w.length * p.s + .4, p.s + .4]; }, flip: true, name: 'Les voisins', cat: 'tests', apt: 'logique', par: 6, secs: 90, slow: 19, fast: 9, goal: 7, title: 'Range-les', max: 60, level: 2, seed: 22,
  rule: 'Lis les indices, puis glisse les blocs dans le seul ordre possible.', how: 'Glisse un bloc pour le mettre à sa place, les autres se poussent. Chaque indice est vrai, et ensemble ils ne laissent qu\'un seul rangement possible.',
  art: Q(1.5, 11, 6.4, 'R') + Q(8.8, 11, 6.4, 'B') + Q(16.1, 11, 6.4, 'Y') + L('M4.700 7.500C7 3 17 3 19.300 7.500M19.300 7.500L19.700 4.200M19.300 7.500L16.200 6.600', 'K', 1.8),
  make(r, i) {
    const n = i < 2 ? 3 : i < 6 ? 4 : 5, w = r.shuffle([...HUES]).slice(0, n), all = perms([...w]), C = []; for (const a of w) { C.push(['E', a], ['M', a]); for (const b of w) if (a !== b) { C.push(['L', a, b], ['J', a, b]); if (a < b) { const [x, y] = r() < .5 ? [a, b] : [b, a]; C.push(['N', x, y], ['X', x, y]); } } }
    const ok = r.shuffle(C.filter(e => holds(e, w))); for (; ;) { const c = []; let left = all, j = 0; r.shuffle(ok); for (const e of ok) { if (e[0] === 'J' && (j || r() < .5) || c.filter(o => o[0] === e[0]).length > 1) continue; const l = left.filter(p => holds(e, p)); if (l.length === left.length) continue; c.push(e); left = l; if (e[0] === 'J') j++; if (l.length === 1) break; } if (left.length > 1 || c.length > n + 1) continue; for (let k = c.length - 1; k >= 0; k--) { const o = c.filter((_, x) => x !== k); if (all.filter(p => o.every(e => holds(e, p))).length === 1) c.splice(k, 1); } let s; do s = r.shuffle([...w]); while (s.every((e, x) => e === w[x])); return { w, c, s }; }
  },
  start: q => ({ l: [...q.s], hold: null, x: 0, px: {} }), size: q => { const p = plot(q); return [8, p.y + p.s + .15]; }, done: v => v.s.hold === null && v.s.l.every((e, i) => e === v.q.w[i]),
  solve(q) { const p = plot(q), l = [...q.s], o = [], at = i => p.x + (i + .5) * p.s, y = p.y + p.s / 2; for (let j = 0; j < l.length; j++) { const i = l.indexOf(q.w[j]); if (i === j) continue; o.push([[at(i), y], [at(j), y]]); l.splice(j, 0, l.splice(i, 1)[0]); } return o; },
  down(v, x, y) { const { q, s, g } = v, p = plot(q), i = Math.floor((x - p.x) / p.s); if (i < 0 || i >= s.l.length || y < p.y - .6 || y > p.y + p.s + .8) return; s.hold = s.l[i]; s.x = x; s.up = v.T; g.sfx('pick'); g.buzz('click'); },
  move(v, x) { const { q, s, g } = v; if (s.hold === null) return; s.x = x; const p = plot(q), i = s.l.indexOf(s.hold), j = clamp(Math.floor((x - p.x) / p.s), 0, s.l.length - 1); if (i !== j) { s.l.splice(j, 0, s.l.splice(i, 1)[0]); g.sfx('tick'); g.buzz('tick'); } },
  up(v) { const { s, g } = v; if (s.hold === null) return; s.last = s.hold; s.hold = null; s.at = v.T; g.sfx('place', { vol: .6 }); g.buzz('click'); },
  play(c, q, s, v) {
    const p = plot(q); q.c.forEach(([k, a, b], i) => { const y = 5 + i * 11.2, u = ease.out(v.k(v.demo ? -9 : v.born0, .01)), z = 7.6, str = SAY[k][0]; c.globalAlpha = u; c.font = `600 5px Lexend, system-ui, sans-serif`; const w = c.measureText(str).width, W = z + 2.4 + w + (b ? 2.4 + z : 0), x = 40 - W / 2; block(c, x, y - z / 2, z, a); text(c, str, x + z + 2.4 + w / 2, y + .3, 5, T.ink, { w: 600 }); if (b) block(c, x + z + w + 4.8, y - z / 2, z, b); c.globalAlpha = 1; });
    const n = s.l.length, S = p.s * 10, Y = p.y * 10; for (let i = 0; i < n; i++) box(c, p.x * 10 + i * S + S * .05, Y + S * .05, S * .9, S * .9, S * .14, T.cell); const now = v.T, dt = clamp(now - (s.seen ?? now), 0, .05); s.seen = now; s.l.forEach((h, i) => { const to = p.x * 10 + i * S; s.px[h] = v.demo ? to : lerp(s.px[h] ?? to, to, 1 - Math.exp(-dt * 24)); if (h !== s.hold) { const k = s.last === h ? 1 - .1 * Math.sin(v.k(s.at, .2) * Math.PI) : 1; block(c, s.px[h] + S * .05 + S * .45 * (1 - k), Y + S * .05 + S * .45 * (1 - k), S * .9 * k, h); } }); if (s.hold !== null) { const z = S * lerp(.9, 1.06, v.pop(s.up, .16)), x = clamp(s.x * 10, S / 2, 80 - S / 2); s.px[s.hold] = x - S / 2; block(c, x - z / 2, Y + S / 2 - z / 2 - 2.4, z, s.hold); }
  },
});

/* ---------- Trois tiges ----------
 * Des boules enfilées, de tiges plus ou moins hautes, et un modèle à refaire coup par coup. */
const CAPS = { 3: [3, 2, 1], 4: [4, 2, 2], 5: [5, 3, 2] }, code = t => t.map(e => e.join('')).join('|'), hops = (t, cap) => { const o = []; for (let a = 0; a < 3; a++) if (t[a].length) for (let b = 0; b < 3; b++) if (a !== b && t[b].length < cap[b]) { const n = t.map(e => [...e]); n[b].push(n[a].pop()); o.push([n, [a, b]]); } return o; };
const spread = (t, cap, far) => { const seen = new Map([[code(t), { t, d: 0, from: null, m: null }]]), l = [seen.get(code(t))]; for (let i = 0; i < l.length; i++) { const e = l[i]; if (e.d >= far) continue; for (const [n, m] of hops(e.t, cap)) { const k = code(n); if (!seen.has(k)) { const o = { t: n, d: e.d + 1, from: e, m }; seen.set(k, o); l.push(o); } } } return l; };
const pegs = (c, t, cap, x, y, u, v, s) => { const top = Math.max(...cap); box(c, x, y, u * 7.2, u * .5, u * .22, T.sub); for (let i = 0; i < 3; i++) { const X = x + u * (1.3 + i * 2.3), h = cap[i] * u * 1.02 + u * .5, on = s?.sel === i; box(c, X - u * .13, y - h, u * .26, h + u * .1, u * .13, on ? T.ink : T.line); t[i].forEach((b, j) => { const last = j === t[i].length - 1, up = on && last ? ease.out(v.k(s.pt, .13)) : 0, m = s?.m && last && s.m.b === i ? ease.io(v.k(s.m.t, .24)) : 1; let bx = X, by = y - u * .51 - j * u * 1.02 - up * u * (.6 + (cap[i] - j - 1) * 1.02); if (m < 1) { const a = x + u * (1.3 + s.m.a * 2.3), p = -u * (top + 1.15); bx = lerp(a, X, clamp(m * 2 - .5, 0, 1)); by = m < .3 ? lerp(y - u * .51 - s.m.j * u * 1.02, y + p, m / .3) : m > .7 ? lerp(y + p, by, (m - .7) / .3) : y + p; } dot(c, bx, by, u * .5, COL[b]); dot(c, bx - u * .15, by - u * .17, u * .11, 'rgba(255,255,255,.45)'); }); } };
export const tiges = casse({
  id: 'tiges', keep: ['t', 'sel'], crop: () => [0, 4, 8, 6.4], name: 'Trois tiges', cat: 'tests', apt: 'logique', par: 7, secs: 90, slow: 16, fast: 7.5, goal: 8, title: 'Refais le modèle', max: 56, level: 2, seed: 4, redo: true,
  rule: 'Déplace les boules une par une pour refaire le modèle du haut.', how: 'Touche une tige pour prendre sa boule du dessus, puis une autre pour l\'y enfiler. Les tiges n\'ont pas la même hauteur : prévois tes coups avant de te lancer.',
  art: L('M5 6V20M12 9V20M19 12V20', 'G', 1.8) + O(5, 17, 3, 'R') + O(5, 11, 3, 'B') + O(12, 17, 3, 'Y') + L('M2 21.500H22', 'K', 1.8),
  make(r, i) { const n = i < 3 ? 3 : i < 7 ? 4 : 5, cap = CAPS[n], want = Math.min(n === 3 ? 5 : n === 4 ? 7 : 8, 2 + i), h = r.shuffle([...HUES]).slice(0, n); for (; ;) { const t = [[], [], []]; for (const b of h) { const f = [0, 1, 2].filter(j => t[j].length < cap[j]); t[r.pick(f)].push(b); } const l = spread(t, cap, want).filter(e => e.d === want); if (!l.length) continue; const e = r.pick(l), m = []; for (let o = e; o.from; o = o.from) m.unshift(o.m); return { t, g: e.t, cap, m }; } },
  start: q => ({ t: q.t.map(e => [...e]), sel: -1 }), size: (q, lie) => lie ? [13, 6.2] : [8, 10.6], done: v => code(v.s.t) === code(v.q.g), solve: q => q.m.flatMap(m => m.map(i => [[1.7 + i * 2.3, 8.6]])),
  down(v, x, y) { const { q, s, g } = v, X = v.lie ? x - 5 : x; if (!v.lie && y < 3.4 || v.lie && X < 0) return; const i = clamp(Math.floor((X - .55) / 2.3), 0, 2); if (s.sel < 0) { if (!s.t[i].length) return; s.sel = i; s.pt = v.T; g.sfx('pick'); g.buzz('click'); return; } const a = s.sel; s.sel = -1; if (a === i) { g.sfx('tap'); return; } if (s.t[i].length >= q.cap[i]) { g.sfx('pass', { vol: .6 }); g.buzz('tick'); return; } s.m = { a, b: i, j: s.t[a].length - 1, t: v.T }; s.t[i].push(s.t[a].pop()); g.sfx('drop', { rate: 1.1, vol: .7 }); g.buzz('click'); },
  play(c, q, s, v) { if (v.lie) { box(c, 0, 14, 42, 36, 2.6, T.panel); pegs(c, q.g, q.cap, 4, 44, 4.8, v); pegs(c, s.t, q.cap, 54, 58, 10, v, s); } else { box(c, 19, 0, 42, 33, 2.6, T.panel); pegs(c, q.g, q.cap, 23.700, 28, 4.5, v); pegs(c, s.t, q.cap, 4, 101, 10, v, s); } },
});
