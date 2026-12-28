// Quelle heure : une pendule chacun, les mêmes dormeurs pour tous. Le premier qui met ses aiguilles à la bonne heure réveille le dormeur et marque.
import { T, COL, SLOT, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { o as O, l as L } from '../core/art.js';
import { k01, pop, tip, io } from '../core/mini.js';
import { box, dot, line, now, since, born, inkOn } from '../core/kit.js';
import { Rush } from './coups.js';
import { aide, de } from './aide.js';

const SECS = 80, LAST = 15, H12 = 720, beds = n => n > 3 ? 6 : 4;
const HN = ['minuit', 'une heure', 'deux heures', 'trois heures', 'quatre heures', 'cinq heures', 'six heures', 'sept heures', 'huit heures', 'neuf heures', 'dix heures', 'onze heures', 'midi'];
const MN = { 0: '', 5: 'cinq', 10: 'dix', 15: 'et quart', 20: 'vingt', 25: 'vingt-cinq', 30: 'et demie', 35: 'moins vingt-cinq', 40: 'moins vingt', 45: 'moins le quart', 50: 'moins dix', 55: 'moins cinq' };
const up = s => s[0].toUpperCase() + s.slice(1), said = m => { const h = Math.floor(m / 60) % 12 || 12, x = m % 60, H = x > 30 ? h % 12 + 1 : h; return [up(HN[H]), H === 12 && x === 30 ? 'et demi' : MN[x]]; }, digit = m => `${Math.floor(m / 60) % 24} h ${String(m % 60).padStart(2, '0')}`, wrap = m => (m % H12 + H12) % H12;
/** Le dormeur numéro j, le même pour tous : son heure, comment il la dit, ce qu'il vaut. */
const sleeper = (seed, j) => {
  const r = rng(mix(seed, 3700 + j)), easy = j < 5, m = (easy ? 15 : 5) * r.int(H12 / (easy ? 15 : 5)), k = r(), what = r(), e = { j, m, p: easy ? 1 : 2, life: 20, say: said(m) };
  if (!easy) {
    if (k < .2) { e.say = [digit(m + (m < 60 || r() < .7 ? H12 : 0)), '']; e.p = 2; }
    else if (k < .42) { const d = r.pick([10, 15, 20, 25, 30, 40, 45, 50]), late = r() < .5, b = wrap(m + (late ? -d : d)); e.say = [digit(b || H12), `${late ? 'plus' : 'moins'} ${d} min`]; e.p = 4; e.life = 24; }
    else if (k < .54) { const h = r.int(3) + 1, b = wrap(m - h * 60); e.say = [digit(b || H12), `plus ${h} h`]; e.p = 3; e.life = 22; }
    else if (k < .7) { e.say = ['Dans le miroir', '']; e.glass = true; e.p = 3; }
  }
  if (j > 3 && what < .15) { e.gold = true; e.p += 3; e.life = 11; } else if (j > 5 && what < .25) e.cock = true; return e;
};
export const heure = {
  id: 'heure', name: 'Quelle heure', cat: 'calcul', rule: 'Règle ta pendule sur l\'heure d\'un dormeur, avant les autres : il se réveille.', secs: SECS, referee: true, trio: true,
  how: 'Tout le monde a les mêmes dormeurs, et chacun sa pendule. Le disque du milieu règle les heures, l\'anneau du bord les minutes. Dès que tu lâches sur l\'heure d\'un dormeur, il est à toi. Plus elle est difficile à lire, plus elle rapporte : quatre heures dix moins vingt-cinq minutes, ou une pendule vue dans un miroir. Le dormeur jaune vaut trois points de plus et ne reste pas longtemps. Le coq dérègle les pendules de tous les autres. Les petits carrés du bord montrent l\'heure des autres, et la fin compte double.',
  art: O(12, 12, 10.5, 'G') + L('M12 12V5.500', 'R', 2.4) + L('M12 12L16.500 14.500', 'K', 3),
  demo: [4.6, (c, t) => { const s = t < 2.3 ? 0 : 1, u = t - s * 2.3, S = [['Trois heures', 'et quart'], ['Cinq heures', 'moins vingt']][s], h = s ? lerp(3.25, 4.25, io(u, .5, .8)) : lerp(0, 3, io(u, .5, .8)), n = s ? lerp(15, 40, io(u, 1.1, 1.5)) : lerp(0, 15, io(u, 1.1, 1.5)), ok = u > 1.6; card(c, 4, 3, 92, 24, { say: S, p: s + 1 }, { wake: ok ? 1 : 0, col: s ? 2 : 1, life: 1 - u / 5, hop: ok ? Math.abs(Math.sin((u - 1.6) * 9)) * 3 : 0, small: true }); dial(c, 50, 64, 33, (Math.floor(h + .01) % 12) * 60 + n, { smooth: h * 60 + (s ? n - 15 : n) }); const a = u < .95 ? (h + (s ? 0 : 0)) / 12 * Math.PI * 2 : n / 60 * Math.PI * 2, d = u < .95 ? 14 : 27; if (u > .3 && u < 1.7) tip(c, 50 + Math.sin(a) * d, 64 - Math.cos(a) * d, 1); }],
  server(s) {
    const N = beds(s.ids.length), bed = Array(N).fill(null); let j = 0, on = false; const come = b => { const e = { ...sleeper(s.seed, j), b, t: s.t() }; if (bed.some(x => x && x.m === e.m)) { j++; return come(b); } bed[b] = e; s.all({ b, j }); j++; };
    return {
      tick(t) { if (!on) { on = true; for (let b = 0; b < N; b++) come(b); return; } bed.forEach((e, b) => { if (e && t > e.t + e.life) { bed[b] = null; s.all({ b, bye: e.j }); s.after(.8, () => come(b)); } }); },
      on(id, d) { const e = bed.find(x => x?.j === d.j); if (!e || wrap(d.m) !== e.m) return; bed[e.b] = null; const p = e.p * (s.t() > SECS - LAST ? 2 : 1); s.add(id, p); s.all({ b: e.b, w: id, p, j: e.j, ...e.cock && { cock: 1 } }); s.after(1.1, () => come(e.b)); },
    };
  },
  client: g => new Heure(g),
  bot(b) {
    const bed = {}; let tg = null, at = 1e9, half = 1e9, m = 0; const plan = (d = 0) => { const l = Object.values(bed); if (!l.length) { tg = null; at = 1e9; return; } const t = Math.max(0, b.t()); tg = l.map(e => [e.p + (e.gold ? 2 : 0) - (e.t + e.life - t < 4 ? 9 : 0) + b.rng() * lerp(7, 2.5, b.level), e]).sort((p, q) => q[0] - p[0])[0][1]; const w = (lerp(7.4, 2.9, b.level) + tg.p * lerp(.7, .28, b.level)) * (.7 + b.rng() * .7); at = t + d + w; half = t + d + w * .6; };
    return { on(_, d) { if (d.m !== undefined) return; if (d.w !== undefined || d.bye !== undefined) { delete bed[d.b]; if (tg?.b === d.b || !tg) plan(.4); if (d.cock && d.w !== b.id) at += 1.6; } else if (d.j !== undefined) { bed[d.b] = { ...sleeper(b.seed, d.j), b: d.b, t: Math.max(0, b.t()) }; if (!tg) plan(1 + b.rng()); } }, tick(t) { if (!tg || !b.live()) return; if (t > half) { half = 1e9; m = wrap(Math.floor(tg.m / 60) * 60 + m % 60); b.cast({ m }); } if (t < at) return; m = tg.m; b.cast({ m }); if (b.rng() < .13 * (1.4 - b.level)) { at = t + 2; return; } b.send({ j: tg.j, m }); at = t + 2; } };
  },
};
/** Une pendule : l'anneau des minutes autour du disque des heures. smooth donne la vraie position des aiguilles pendant qu'elles tournent. */
const dial = (c, x, y, R, m, { smooth, flip = 1, part = 0, small = false } = {}) => {
  dot(c, x, y + R * .045, R, shade(T.panel, T.dark ? -.4 : -.16)); dot(c, x, y, R, part === 2 ? T.line : T.panel); if (!small) dot(c, x, y, R * .62, part === 1 ? T.line : T.cell); for (let i = 0; i < (small ? 12 : 60); i++) { const n = small ? i * 5 : i, a = n / 30 * Math.PI, q = n % 5 === 0, k = n % 15 === 0; if (!small || !k) line(c, q ? T.ink : T.sub, R * (small ? .06 : k ? .05 : q ? .03 : .012), [x + Math.sin(a) * R * (q ? k ? .84 : .87 : .91), y - Math.cos(a) * R * (q ? k ? .84 : .87 : .91)], [x + Math.sin(a) * R * .94, y - Math.cos(a) * R * .94]); else line(c, T.ink, R * .1, [x + Math.sin(a) * R * .76, y - Math.cos(a) * R * .76], [x + Math.sin(a) * R * .92, y - Math.cos(a) * R * .92]); }
  if (!small) for (let i = 1; i <= 12; i++) { const a = i / 6 * Math.PI; text(c, String(i), x + Math.sin(a) * R * .51, y - Math.cos(a) * R * .51, R * .115, T.sub, { w: 700 }); } const v = smooth ?? m, h = v / H12 * Math.PI * 2 * flip, n = v / 60 * Math.PI * 2 * flip; line(c, T.ink, R * (small ? .15 : .085), [x, y], [x + Math.sin(h) * R * (small ? .5 : .4), y - Math.cos(h) * R * (small ? .5 : .4)]); line(c, COL[1], R * (small ? .1 : .05), [x, y], [x + Math.sin(n) * R * .8, y - Math.cos(n) * R * .8]); dot(c, x, y, R * (small ? .1 : .06), T.ink);
};
/** Un dormeur dans sa carte : il ronfle, puis saute du lit dans la couleur de celui qui l'a réveillé. */
const card = (c, x, y, w, h, e, { wake = 0, col = 0, life = 1, hop = 0, z = 0, small = false, who } = {}) => {
  box(c, x, y, w, h, h * .22, wake ? COL[col] : T.panel); const f = Math.min(h * .6, w * .25), X = x + Math.min(h * .2, w * .06), Y = y + (h - f) / 2 - hop, base = e.gold ? COL[3] : e.cock ? T.dark ? '#D9DCE1' : '#FFFFFF' : T.dark ? '#5B626E' : '#A9B0BB', ink = '#16181D'; if (e.cock) { c.fillStyle = COL[1]; for (const d of [-1, 0, 1]) dot(c, X + f / 2 + d * f * .2, Y - f * .02 - (d ? 0 : f * .08), f * .16, COL[1]); } box(c, X, Y + f * .07, f, f, f * .26, shade(base.length === 7 ? base : '#888888', -.22)); box(c, X, Y, f, f, f * .26, base);
  for (const d of [-1, 1]) { const ex = X + f / 2 + d * f * .2, ey = Y + f * .46; if (wake) { dot(c, ex, ey, f * .13, '#fff'); dot(c, ex, ey, f * .07, ink); } else { c.strokeStyle = ink; c.lineWidth = f * .06; c.lineCap = 'round'; c.beginPath(); c.arc(ex, ey, f * .1, .2, Math.PI - .2); c.stroke(); } } if (e.cock) { c.fillStyle = COL[7]; c.beginPath(); c.moveTo(X + f * .4, Y + f * .6); c.lineTo(X + f * .6, Y + f * .6); c.lineTo(X + f * .5, Y + f * .78); c.fill(); } else if (wake) dot(c, X + f / 2, Y + f * .72, f * .08, ink); else { const q = z % 1; c.globalAlpha = 1 - q; text(c, 'z', X + f * (.95 + q * .2), Y - f * q * .35 + f * .1, f * (.26 + q * .16), T.sub, { w: 800 }); c.globalAlpha = 1; }
  // Ce qu'il vaut, sur un écusson au coin de l'oreiller ; à droite, l'heure à laquelle il veut se lever
  const pw = Math.max(small ? 0 : 19, f * .52), px = X + f - pw * .55, py = Y + hop + f - pw * .55; box(c, px - 2, py - 2, pw + 4, pw + 4, pw * .4, wake ? COL[col] : T.panel); box(c, px, py, pw, pw, pw * .32, e.gold ? COL[3] : wake ? 'rgba(255,255,255,.25)' : T.ink); const ik = wake ? inkOn(col) : T.ink; text(c, String(e.p), px + pw / 2, py + pw * .54, pw * .72, e.gold ? '#16181D' : wake ? ik : T.bg, { w: 800 });
  const cx = px + pw + h * .13, cy = y + h / 2 - (small || wake ? 0 : h * .03), W = x + w - cx - h * .12, fitz = (s, z) => Math.min(z, W / Math.max(1, s.length) * 1.72); if (who) text(c, who, cx, cy + 1, fitz(who, h * .34), ik, { w: 800, al: 'left' }); else if (e.glass) { const R = Math.min(h * .4, W * .3); dial(c, cx + R, cy, R, e.m, { flip: -1, small: true }); const s = Math.min(h * .25, (W - 2 * R - 8) / 6 * 1.75); text(c, 'miroir', cx + 2 * R + 8, cy, s, T.sub, { w: 700, al: 'left' }); } else { const [a, b] = e.say, za = fitz(a, h * (b ? .3 : .36)), zb = b ? fitz(b, h * .28) : 0; text(c, a, cx, b ? cy - zb * .68 : cy, za, ik, { w: 800, al: 'left' }); if (b) text(c, b, cx, cy + za * .66, zb, wake ? ik : T.sub, { w: 700, al: 'left' }); }
  if (!wake && life < 1) box(c, x + h * .24, y + h - Math.max(3, h * .06) - 2, (w - h * .48) * clamp(life, 0, 1), Math.max(small ? 1 : 2.5, h * .05), 2, life < .3 ? COL[1] : T.line);
};
class Heure {
  constructor(g) { this.g = g; this.N = beds(g.ids.length); this.bed = Array(this.N).fill(null); this.m = 0; this.v = 0; this.part = 0; this.eye = {}; this.rush = new Rush(g, SECS, LAST); this.stop = 0; this.run = 0; this.said = 0; }
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar, n = this.N; if (lie) { const C = n > 4 ? 2 : 1, R = Math.min(A.h / 2 - 6, A.w * (C > 1 ? .21 : .29)), w = A.w - 2 * R - 34, rows = n / C, h = Math.min(86, (A.h - 8) / rows - 8); this.C = { x: A.x + A.w - R - 10, y: A.y + A.h / 2, R }; this.at = this.bed.map((_, i) => ({ x: A.x + 6 + i % C * (w + 8) / C, y: A.y + (A.h - rows * (h + 8) + 8) / 2 + (i / C | 0) * (h + 8), w: (w + 8) / C - 8, h })); return; }
    const rows = n / 2, h = clamp(A.h * .115, 50, 70), y = A.y + rows * (h + 8), R = Math.min(A.w / 2 - 14, (A.y + A.h - y - 14) / 2, 210), w = Math.min(A.w - 20, 520), x = A.x + (A.w - w) / 2; this.at = this.bed.map((_, i) => ({ x: x + i % 2 * (w + 8) / 2, y: A.y + (i >> 1) * (h + 8), w: (w + 8) / 2 - 8, h })); this.C = { x: A.x + A.w / 2, y: (y + A.y + A.h) / 2 + 2, R };
  }
  on(f, d) {
    const g = this.g; if (d.m !== undefined) { const e = this.eye[f] ??= { v: d.m }; e.m = d.m; return; } const o = this.at?.[d.b], X = o ? o.x + o.w / 2 : 0, Y = o ? o.y + o.h / 2 : 0;
    if (d.w !== undefined) { const e = this.bed[d.b]; if (!e) return; e.w = d.w; e.wt = now(); g.fx.burst(X, Y, SLOT[d.w], d.w === g.id ? 16 : 8, 260, 9); if (d.w === g.id) { this.run++; g.gain(d.p, X, Y - 10, { size: 26 + d.p * 2 }); chord(2 + Math.min(this.run, 8), 4, .8); g.sfx('place', { vol: .6 }); g.buzz('heavy'); if (d.cock) g.fx.text(this.C.x, this.C.y - this.C.R * .3, 'Cocorico !', { size: 30, color: COL[1], dur: 1.2 }); } else { g.sfx('steal', { vol: .45 }); if (d.cock) this.spin(d.w); } return; }
    if (d.bye !== undefined) { const e = this.bed[d.b]; if (e) e.bye = now(); return; }
    if (d.j !== undefined) { this.bed[d.b] = { ...sleeper(g.seed, d.j), t: now(), g0: Math.max(0, g.t()) }; if (this.bed[d.b].gold && d.j) g.note(12, { vol: .35 }); if (this.bed[d.b].cock) g.sfx('tick', { rate: .7, vol: .5 }); }
  }
  /** Le coq d'un autre : les aiguilles partent dans tous les sens. */
  spin(by) { const g = this.g, n = now(); this.stop = n + 1100; this.part = 0; this.hold = null; this.m = 5 * (Math.random() * 144 | 0); this.v = this.m + H12 * (Math.random() < .5 ? 2 : -2); this.sp = n; g.sfx('warn', { vol: .7 }); g.buzz('twice'); g.fx.shake(9); g.fx.text(this.C.x, this.C.y - this.C.R * .34, `Le coq ${de(g.name(by))}`, { size: 22, color: g.color(by), dur: 1.3 }); }
  down(p) { const { x, y, R } = this.C, d = Math.hypot(p.x - x, p.y - y); if (d > R * 1.18 || now() < this.stop) return; this.hold = p.id; this.part = d < R * .62 ? 1 : 2; this.turn(p); }
  move(p) { if (this.hold === p.id && now() > this.stop) this.turn(p); }
  up(p) { if (this.hold !== p.id) return; this.hold = null; this.part = 0; this.tell(true); this.try(); }
  cancel() { this.hold = null; this.part = 0; }
  key(e) { const k = { ArrowRight: 5, ArrowLeft: -5, ArrowUp: 60, ArrowDown: -60 }[e.key]; if (k) { this.m = wrap(this.m + k); this.try(); } if (e.key === 'Enter') this.try(); }
  /** L'aiguille qu'on tient vient sous le doigt ; l'autre ne bouge pas. */
  turn(p) { const { x, y } = this.C, a = (Math.atan2(p.x - x, y - p.y) / Math.PI / 2 + 1) % 1, n = this.m % 60, m = this.part === 1 ? wrap(Math.round(a * 12 - n / 60) * 60 + n) : Math.floor(this.m / 60) * 60 + Math.round(a * 12) % 12 * 5; if (m === this.m) return; this.m = m; this.g.sfx('tick', { vol: .35, rate: this.part === 1 ? .8 : 1.3 }); this.g.buzz('tick'); this.tell(); }
  tell(now_) { const n = now(); if (!now_ && n - this.said < 220) return; this.said = n; this.g.cast({ m: this.m }); }
  try() { const e = this.bed.find(e => e && e.w === undefined && !e.bye && e.m === this.m); if (e) this.g.send({ j: e.j, m: this.m }); else this.run = Math.max(0, this.run); }
  draw(c, dt, t) {
    const { g, C } = this, n = now(), k = Math.min(1, dt * 16); this.rush.look(t); if (this.pilot && g.live() && n > (this.pn ?? 0)) { this.pn = n + 1500; const e = this.bed.find(e => e && e.w === undefined && !e.bye); if (e) { if (Math.floor(this.m / 60) !== Math.floor(e.m / 60)) this.m = wrap(Math.floor(e.m / 60) * 60 + this.m % 60); else { this.m = e.m; this.try(); } this.tell(true); } }
    this.bed.forEach((e, i) => { const o = this.at[i]; if (!e) return box(c, o.x, o.y, o.w, o.h, o.h * .22, T.cell); const z = born(e.t, 260), out = e.bye ? clamp((n - e.bye) / 300, 0, 1) : e.w !== undefined ? clamp((n - e.wt - 750) / 250, 0, 1) : 0, s = z * (1 - out); if (s < .02) return box(c, o.x, o.y, o.w, o.h, o.h * .22, T.cell); c.save(); c.translate(o.x + o.w / 2, o.y + o.h / 2); c.scale(s, s); c.translate(-o.x - o.w / 2, -o.y - o.h / 2); card(c, o.x, o.y, o.w, o.h, e, { wake: e.w !== undefined ? 1 : 0, col: SLOT[e.w], who: e.w !== undefined ? e.w === g.id ? 'Réveillé !' : g.name(e.w) : undefined, life: 1 - (Math.max(0, t) - e.g0) / e.life, hop: e.w !== undefined ? Math.abs(Math.sin((n - e.wt) / 90)) * o.h * .12 : 0, z: n / 1500 + i * .3 }); c.restore(); });
    // Les aiguilles rejoignent leur place par le plus court ; après un coq, elles font deux tours
    if (n < this.stop) this.v = lerp(this.v, this.m, Math.min(1, dt * 5)); else { const d = ((this.m - this.v) % H12 + H12 * 1.5) % H12 - H12 / 2; this.v = Math.abs(d) < .4 ? this.m : this.v + d * k; } dial(c, C.x, C.y, C.R, this.m, { part: this.part, smooth: this.v }); const hit = this.bed.some(e => e && e.w === undefined && !e.bye && e.m === this.m) && !this.hold, w = C.R * .5; box(c, C.x - w / 2, C.y + C.R * .16, w, C.R * .17, C.R * .05, T.ink); text(c, digit(this.m || H12), C.x, C.y + C.R * .25, C.R * .115, T.bg, { w: 700 });
    for (const id of g.others) { const e = this.eye[id]; if (!e) continue; const d = ((e.m - e.v) % H12 + H12 * 1.5) % H12 - H12 / 2; e.v += d * Math.min(1, dt * 8); const a = e.v / H12 * Math.PI * 2, s = Math.max(12, C.R * .1), q = C.R + 1; c.save(); c.translate(C.x + Math.sin(a) * q, C.y - Math.cos(a) * q); c.rotate(a); box(c, -s / 2, -s / 2, s, s, s * .28, COL[SLOT[id]]); c.restore(); }
    this.rush.draw(c, C.x + C.R * .86, C.y - C.R * .86, 26); if (g.live() && t < 9 && !this.run) { const y = this.lie ? C.y + C.R * .5 : C.y + C.R * .5; aide(c, t % 4 < 2 ? 'Au milieu : les heures' : 'Au bord : les minutes', C.x, C.y - C.R * .24, Math.min(17, C.R * .11)); }
  }
}
export { sleeper };
