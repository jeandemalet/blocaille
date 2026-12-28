// L'usine : on achète des machines qui rapportent, on tient la vapeur au plus haut sans que ça saute, et seules les pièces en caisse comptent quand la journée finit.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade, onColor } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { doigt } from './aide.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const DAY = 25, NIGHT = 2.2, DAYS = 3, POIDS = [1, 1, 2], BASE = [9, 32, 115, 420], INKS = [5, 7, 6, 1], UP = 1.16, BOOM = 2.4, OFFER = 5.5, ZONES = [.4, .74], ROW = { y: 50, h: 13.6 }, PUMP = { x: 3, y: 119, w: 94, h: 28 }, CARD = { y: 29, h: 18 }, TAU = Math.PI * 2;
/** Les affaires : deux au choix, une fois par jour. */
const DEALS = { prime: ['Prime', 'tout de suite'], double: ['Deux pour un', 'au prochain achat'], turbo: ['Turbo', 'fois deux, 5 s'], pari: ['Pile ou face', 'triplé, ou la moitié'], vapeur: ['Coup de vapeur', 'chez un autre'], soldes: ['Soldes', 'un quart de moins'] };
/** Ce que rapporte tout de suite une prime ou un coup de vapeur, en secondes de production. */
const DON = { prime: 13, vapeur: 6 };
const court = v => v < 1e4 ? String(Math.floor(v)) : v < 1e5 ? (v / 1e3).toFixed(1).replace('.', ',') + 'k' : Math.floor(v / 1e3) + 'k';

class Usine extends Play {
  constructor(seed) { super(seed, 8610); this.H = 150; this.seed = seed; this.bank = 0; this.day = -1; this.logs = []; this.aube(0); }
  /** Un nouveau jour : d'autres machines, d'autres prix, et la caisse repart de zéro. */
  aube(at) {
    const k = ++this.day, r = rng(mix(this.seed, 8611 + k)); this.at = at; this.end = at + DAY; this.cash = 20; this.n = [0, 0, 0, 0]; this.boost = [0, 0, 0, 0]; this.cut = 1; this.twice = false; this.turbo = -9; this.p = .25; this.dead = -9; this.made = 0;
    // Le délai avant qu'une machine se paie : du simple au double, sans ordre
    const wait = r.shuffle([10 + r() * 2, 12 + r() * 2.5, 15 + r() * 3, 19 + r() * 4]); this.price = BASE.map(b => Math.round(b * (.8 + r() * .5))); this.rate = this.price.map((p, i) => p / wait[i]); this.tap = .075 + r() * .035; this.leak = .13 + r() * .07;
    // Le premier jour, tout arrive dans l'ordre : une machine, puis la pompe, puis les autres machines, et les affaires vers la fin
    this.seen = k ? 4 : 1; this.vu = [at, at, at, at]; this.po = k ? at : null;
    const l = r.shuffle(Object.keys(DEALS)).slice(0, 2); this.offer = { l, at: at + (k ? 8 : 10) + r() * (k ? 5 : 2.5), luck: r() < .5, took: -1 }; this.idle = 0; this.plan = null;
  }
  get left() { return Math.max(0, this.end - this.t); }
  get open() { return this.t < this.end; }
  get off() { return this.t < this.dead; }
  get zone() { return this.p >= ZONES[1] ? 3 : this.p >= ZONES[0] ? 2 : 1; }
  get mult() { return this.off ? 0 : this.zone * (this.t < this.turbo ? 2 : 1); }
  get brut() { return 3 + this.n.reduce((a, v, i) => a + v * this.rate[i], 0); }
  cost(i) { return Math.ceil(this.price[i] * UP ** this.n[i] * this.cut); }
  /** Le temps qu'il faut à cette machine pour se payer, au régime de croisière. */
  pay(i) { return this.cost(i) / this.rate[i] / 2; }
  /** Une machine se montre quand la précédente est achetée, ou quand on a la moitié de son prix. La pompe, au premier achat. */
  montre() { const t = this.t, i = this.seen; if (i < 4 && t > this.vu[i - 1] + .35 && (this.n[i - 1] || this.po !== null && this.cash >= this.cost(i) * .5)) { this.vu[i] = t; this.seen++; this.ev.push(['sfx', 'pop', { vol: .35 }]); } if (this.po === null && (this.n[0] || t > this.at + 6)) { this.po = t; this.ev.push(['sfx', 'pop', { vol: .45, rate: .7 }]); } }
  recv() { if (!this.open) return; this.push(.34); this.gift = this.t; this.ev.push(['say', 'Coup de vapeur', 50, 104]); }
  push(v) { if (this.off || !this.open) return; this.p += v; if (this.p >= 1) { this.p = 0; this.dead = this.t + BOOM; this.ev.push(['sfx', 'boom', { vol: .7 }, 'fall'], ['shake', 14], ['burst', 1, 50, 113, 22, 380, 11]); } }
  down(x, y) {
    if (!this.open) return; if (y > PUMP.y - 11) { if (this.po === null) return; if (this.off) { this.ev.push(['sfx', 'tap', { vol: .3, rate: .6 }]); return; } this.push(this.tap); this.hit = this.t; if (!this.off) this.ev.push(['sfx', 'tap', { vol: .35, rate: .8 + this.p * .9 }, 'tick']); return; }
    const o = this.offer; if (this.offered && y > CARD.y - 2 && y < CARD.y + CARD.h + 1) { this.choose(x < 50 ? 0 : 1); return; } const i = Math.floor((y - ROW.y) / ROW.h); if (i >= 0 && i < this.seen) this.buy(i);
  }
  get offered() { const o = this.offer; return o.took < 0 && this.t > o.at && this.t < o.at + OFFER && this.open; }
  buy(i) { const c = this.cost(i); if (this.cash < c || !this.open) { this.no = [i, this.t]; this.ev.push(['sfx', 'tick', { vol: .4, rate: .6 }]); return false; } this.cash -= c; const k = this.twice ? 2 : 1; this.twice = false; this.n[i] += k; this.boost[i] = this.t; const y = ROW.y + (i + .5) * ROW.h; this.ev.push(['note', Math.min(15, 2 + i * 2 + this.n[i]), .7], ['burst', INKS[i], 9, y, 5 + k * 3, 190, 7], ['sfx', 'place', { vol: .4 }, 'click']); return true; }
  choose(j) {
    const o = this.offer, k = o.l[j]; o.took = j; o.t = this.t; const x = 26 + j * 48, y = CARD.y + 9; this.ev.push(['sfx', 'pick', { vol: .5 }, 'click']);
    if (DON[k]) { const v = Math.round(this.brut * DON[k]); this.cash += v; this.ev.push(['say', '+' + court(v), x, y], ['burst', 3, x, y, 12, 260, 8]); if (k === 'vapeur') this.ev.push(['send', 1]); } else if (k === 'double') this.twice = true; else if (k === 'turbo') this.turbo = this.t + 5; else if (k === 'soldes') this.cut = .75; else { const v = this.cash; this.cash = o.luck ? v * 3 : v / 2; this.ev.push(['say', o.luck ? 'Triplé' : 'Moitié perdue', x, y], ['sfx', o.luck ? 'win' : 'lose', { vol: .6 }], ['burst', o.luck ? 3 : 1, x, y, 16, 300, 9]); }
  }
  /** La journée finit : la caisse est comptée, les machines sont rendues. */
  soir() { const v = Math.floor(this.cash) * POIDS[this.day]; this.logs.push(v); this.bank += v; this.cash = 0; this.sold = this.t; this.last = v; this.ev.push(['sfx', 'done', { vol: .7 }, 'heavy'], ['burst', 3, 50, 20, 24, 380, 10], ['say', '+' + court(v), 50, 26]); }
  step(dt) {
    const t = this.t += dt; if (!this.open) { if (this.sold === undefined || this.sold < this.at) this.soir(); if (this.day < DAYS - 1 && t > this.end + NIGHT) { this.aube(t); this.ev.push(['sfx', 'go', { vol: .5 }]); } this.score = this.bank; return; }
    this.montre(); if (!this.off && this.po !== null) this.p = Math.max(0, this.p - (this.leak + this.p * .17) * dt); const v = this.brut * this.mult; this.cash += v * dt; this.made += v * dt; const z = this.mult; if (z !== this.was) { if (z > (this.was ?? 0) && this.was !== undefined) this.ev.push(['sfx', 'swish', { vol: .25, rate: 1.2 }]); this.was = z; this.cran = t; } const s = Math.ceil(this.left); if (s < 4 && s !== this.beep) { this.beep = s; this.ev.push(['sfx', 'count', { vol: .5 }]); } this.score = this.bank + Math.floor(this.cash) * POIDS[this.day];
  }
  /** Le robot vise un cran de la jauge, achète ce qui se paie le plus vite, et s'arrête à temps, plus ou moins bien. */
  auto(dt) {
    const { t, rb, lv } = this; if (!this.open) return; this.plan ??= { stop: 1 + (rb() - .35) * (1 - lv) * 2.2, aim: lerp(.62, .86, lv) + (rb() - .5) * .06 }; this.idle -= dt; if (!this.off && this.idle <= 0) { this.idle = .11 + rb() * lerp(.32, .1, lv); if (this.p < this.plan.aim - this.tap * .5 || rb() < (1 - lv) * .09) this.down(50, 130); } if (t < (this.wt ?? 0)) return; this.wt = t + lerp(1.1, .3, lv) * (.6 + rb() * .8);
    if (this.offered && t > this.offer.at + .8 + (1 - lv) * 2) { this.choose(rb() < .5 ? 0 : 1); return; } const l = [0, 1, 2, 3].filter(i => i < this.seen && this.pay(i) * this.plan.stop * 1.1 < this.left); if (!l.length) return; const best = l.reduce((a, b) => this.pay(b) + this.cost(b) / (this.brut * 2) < this.pay(a) + this.cost(a) / (this.brut * 2) ? b : a), i = rb() < .25 + lv * .75 ? best : l[Math.floor(rb() * l.length)]; if (this.cash >= this.cost(i)) this.buy(i);
  }
  look() { return [this.p * 100, this.off ? 1 : 0, this.day, ...this.n, this.open ? this.left / DAY * 100 : 0]; }
}

/* ---------- Dessin ---------- */
const peek = (c, m, x, y, s) => { box(c, x, y, s, s, 4, T.cell); if (!m) return; const [, p, off, , a, b, d, e, left] = m, w = s * .15; [a, b, d, e].forEach((n, i) => { const k = Math.min(1, n / 9), X = x + s * .08 + i * s * .175, h = s * .74 * k; if (n) box(c, X, y + s * .84 - h, w, h, 1.5, COL[INKS[i]]); }); box(c, x + s * .8, y + s * .1, s * .12, s * .74, 2, T.line); const h = s * .74 * p / 100; box(c, x + s * .8, y + s * .84 - h, s * .12, h, 2, off ? T.sub : p >= 74 ? COL[1] : p >= 40 ? COL[7] : COL[5]); box(c, x + s * .08, y + s * .9, s * .84 * left / 100, s * .05, 1, T.sub); };
/** Les quatre machines : une roue, un four, une presse, un robot. */
const machine = (c, i, x, y, z, t, on) => {
  const col = COL[INKS[i]], hi = '#fff', q = on ? t : 0; box(c, x - z / 2, y - z / 2, z, z, z * .24, shade(col, -.26)); box(c, x - z / 2, y - z / 2, z, z * .92, z * .24, col); y -= z * .03;
  if (i === 0) { c.save(); c.translate(x, y); c.rotate(q * 3); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 4); box(c, -z * .07, -z * .34, z * .14, z * .68, z * .04, hi); } dot(c, 0, 0, z * .23, hi); dot(c, 0, 0, z * .1, col); c.restore(); } else if (i === 1) { const f = 1 + Math.sin(q * 11) * .08; c.fillStyle = hi; c.beginPath(); c.moveTo(x, y - z * .34 * f); c.bezierCurveTo(x + z * .36, y - z * .02, x + z * .28, y + z * .3, x, y + z * .3); c.bezierCurveTo(x - z * .28, y + z * .3, x - z * .36, y - z * .02, x, y - z * .34 * f); c.fill(); dot(c, x, y + z * .14, z * .1, col); }
  else if (i === 2) { const d = Math.abs(Math.sin(q * 4)) * z * .16; box(c, x - z * .3, y + z * .2, z * .6, z * .12, z * .03, hi); box(c, x - z * .06, y - z * .36, z * .12, z * .3 + d, 0, hi); box(c, x - z * .24, y - z * .16 + d, z * .48, z * .18, z * .04, hi); } else { box(c, x - z * .27, y - z * .2, z * .54, z * .46, z * .1, hi); line(c, hi, z * .07, [x, y - z * .2], [x, y - z * .32]); dot(c, x, y - z * .34, z * .06, hi); const b = Math.sin(q * 2.3) > .96 ? .02 : .075; for (const e of [-1, 1]) c.fillStyle = col, c.beginPath(), c.ellipse(x + e * z * .12, y - z * .02, z * .065, z * b, 0, 0, 7), c.fill(); box(c, x - z * .12, y + z * .12, z * .24, z * .05, z * .02, col); }
};
const piece = (c, x, y, r) => { dot(c, x, y + r * .14, r, shade(COL[3], -.24)); dot(c, x, y, r, COL[3]); dot(c, x, y, r * .62, shade(COL[3], -.13)); };
class UsineView extends Stand {
  world(c, s, _, dt) {
    const t = s.t, D = T.dark, me = this.demo ? 0 : this.g.id, own = COL[SLOT[me]], track = D ? '#2A2E36' : '#DADDE2';
    // Les trois jours, puis le tapis qui défile au rythme de l'usine
    for (let i = 0; i < DAYS; i++) { const w = 94 / (DAYS + 1), X = 3 + (i + (i > 1 ? 0 : 0)) * w, W = (i === 2 ? w * 2 : w) - 1.6, k = i < s.day ? 1 : i > s.day ? 0 : clamp((t - s.at) / DAY, 0, 1); box(c, X, 3, W, 4, 2, track); if (k > 0) box(c, X, 3, Math.max(4, W * k), 4, 2, i < s.day ? T.sub : s.left < 6 ? COL[1] : T.ink); }
    this.roll = (this.roll ?? 0) + (s.open ? s.mult : 0) * dt * 9; const shut = !s.offered, B = CARD.y + 12; if (shut) { box(c, 3, B, 94, 4, 2, D ? '#363B44' : '#C6CBD3'); for (let i = 0; i < 12; i++) box(c, 3 + (i * 8 + this.roll % 8) % 94, B + 1.4, 1.2, 1.2, .5, D ? '#1D2025' : '#F7F8F9'); const tot = s.n.reduce((a, v) => a + v, 0), n = Math.min(9, tot); for (let i = 0; i < n; i++) { const X = (i * 94 / Math.max(3, n) + this.roll) % 100; let j = 0, a = (i * 7 + 3) % tot; while (j < 3 && a >= s.n[j]) a -= s.n[j++]; if (X > 1 && X < 91) box(c, X + 3, B - 6.6, 6.4, 6.6, 1.4, COL[INKS[j]]); } }
    else for (let j = 0; j < 2; j++) { const k = ease.back(clamp((t - s.offer.at) / .3 - j * .3, 0, 1)), X = 3 + j * 48, W = 46; if (k <= 0) continue; c.save(); c.translate(X + W / 2, CARD.y + 9); c.scale(k, k); box(c, -W / 2, -9, W, 18, 4, shade(COL[3], -.24)); box(c, -W / 2, -9, W, 16.8, 4, COL[3]); c.restore(); box(c, X + 3, CARD.y + 14, W - 6, 1.4, .7, 'rgba(0,0,0,.18)'); box(c, X + 3, CARD.y + 14, (W - 6) * clamp(1 - (t - s.offer.at) / OFFER, 0, 1), 1.4, .7, '#16181D'); }
    for (let i = 0; i < 4; i++) { const y = ROW.y + i * ROW.h; if (i >= s.seen) continue; const z0 = s.day ? 1 : ease.back(clamp((t - s.vu[i]) / .3, 0, 1)); c.save(); c.translate(50, y + ROW.h / 2); c.scale(z0, z0); c.translate(-50, -y - ROW.h / 2); const can = s.open && s.cash >= s.cost(i), k = s.boost[i] ? clamp(1 - (t - s.boost[i]) * 4, 0, 1) : 0, no = s.no?.[0] === i ? clamp(1 - (t - s.no[1]) * 4, 0, 1) : 0, sh = Math.sin(no * 20) * no; box(c, 3 + sh, y + .7, 94, ROW.h - 1.4, 3, D ? '#262A32' : '#ECEEF1'); if (k > 0) { c.globalAlpha = k * .35; box(c, 3, y + .7, 94, ROW.h - 1.4, 3, COL[INKS[i]]); c.globalAlpha = 1; } if (!s.n[i]) c.globalAlpha = .55; machine(c, i, 10 + sh, y + ROW.h / 2, 9.6 * (1 + k * .14), t * (.6 + s.mult * .4), s.n[i] > 0 && s.open && !s.off); c.globalAlpha = 1; box(c, 69 + sh, y + 2, 26, ROW.h - 4, 2.6, can ? shade(own, -.28) : track); box(c, 69 + sh, y + 2, 26, ROW.h - 5, 2.6, can ? own : track); if (!can && s.open) { c.save(); c.beginPath(); c.roundRect(69 + sh, y + 2, 26, ROW.h - 4, 2.6); c.clip(); c.globalAlpha = .3; c.fillStyle = own; c.fillRect(69 + sh, y + 2, 26 * clamp(s.cash / s.cost(i), 0, 1), 20); c.restore(); } c.restore(); }
    // La jauge de vapeur : plus haut, plus vite, et au bout ça saute
    if (s.po === null) return; const zp = s.day ? 1 : ease.back(clamp((t - s.po) / .35, 0, 1)); c.save(); c.translate(50, PUMP.y + 10); c.scale(zp, zp); c.translate(-50, -PUMP.y - 10);
    const P = PUMP, gy = P.y - 11.5, off = s.off, jit = s.zone === 3 && !off ? Math.sin(t * 50) * .35 : 0; [[0, ZONES[0], 5], [ZONES[0], ZONES[1], 7], [ZONES[1], 1, 1]].forEach(([a, b, col]) => { c.globalAlpha = .28; box(c, P.x + P.w * a + .4, gy + jit, P.w * (b - a) - .8, 8, 2, COL[col]); c.globalAlpha = 1; const f = clamp((s.p - a) / (b - a), 0, 1); if (f > 0 && !off) box(c, P.x + P.w * a + .4, gy + jit, Math.max(1.5, (P.w * (b - a) - .8) * f), 8, 2, COL[col]); });
    // Au bout de la jauge, l'éclat rouge : là, ça saute
    { const X = P.x + P.w - 1.6, Y = gy + 4, m = (s.p > .85 && !off ? 1 + Math.sin(t * 30) * .12 : 1) * 5.4; c.fillStyle = COL[1]; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + .2, r = i % 2 ? m * .58 : m; c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } c.fill(); box(c, X - .7, Y - 2.6, 1.4, 3.2, .6, '#fff'); dot(c, X, Y + 2.2, .85, '#fff'); }
    const press = clamp(1 - (t - (s.hit ?? -9)) * 9, 0, 1), hot = !off && s.open; box(c, P.x, P.y, P.w, P.h, 7, hot ? shade(own, -.3) : track); box(c, P.x, P.y + press * 1.6, P.w, P.h - 3 - press * .4, 7, hot ? own : D ? '#363B44' : '#C9CDD3'); if (off) { for (let i = 0; i < 7; i++) { const k = (t * .9 + i / 7) % 1; c.globalAlpha = .5 * (1 - k); dot(c, 18 + i * 11 + Math.sin(t * 3 + i) * 3, P.y - k * 26, 2 + k * 5, T.sub); } c.globalAlpha = 1; } c.restore(); if (this.demo) this.chiffres(c, t, 1, (x, y) => [x, y]);
  }
  after(c) {
    const s = this.s, t = s.t, u = this.u; this.chiffres(c, t, u, (x, y) => { const p = this.px(x, y); return [p.x, p.y]; });
    // Le doigt montre d'abord la machine, puis la pompe
    if (this.g.live() && !s.day && t < 14) { const p = !s.n.some(Boolean) ? t > .6 && this.px(96.5, ROW.y + ROW.h * .98) : s.po !== null && s.hit === undefined && t > s.po + .5 ? this.px(74, PUMP.y + 16) : null; if (p) doigt(c, p.x, p.y, t, 4.2 * u); }
  }
  /** Tous les nombres et les mots, écrits à la taille de l'écran pour rester nets. */
  chiffres(c, t, u, at) {
    const s = this.s, put = (v, x, y, z, col, o = {}) => { const [X, Y] = at(x, y); text(c, v, X, Y, this.demo ? z * u : Math.max(12, z * u), col, { ...o, max: o.max ? o.max * u : undefined }); }, me = this.g.id, ink = onColor(me), D = T.dark;
    // La caisse, ce qu'elle gagne, le temps qui reste
    { const [X, Y] = at(9, 18.5); c.save(); c.translate(X, Y); c.scale(u, u); piece(c, 0, 0, 5.2); c.restore(); } put(court(s.cash), 16.5, 19, 11, T.ink, { w: 800, al: 'left', max: 36 }); const v = s.open ? s.brut * s.mult : 0; if (s.open) { const saut = 1 + .35 * clamp(1 - (t - (s.cran ?? -9)) * 3, 0, 1); put('+' + court(v) + ' /s', 50, 19, 5.6 * saut, s.mult >= 3 ? COL[1] : s.mult > 1 ? COL[7] : T.sub, { w: 800, al: 'left', max: 24 }); const k = Math.ceil(s.left), hot = k < 6, [X, Y] = at(93, 18.6), r = 3.6 * u; put(k, 87, 19, hot ? 11 : 8.6, hot ? COL[1] : T.ink, { w: 800, al: 'right' }); c.fillStyle = hot ? COL[1] : T.sub; c.beginPath(); c.arc(X, Y, r, -.9, 2.5); c.arc(X - r * .42, Y - r * .5, r * .86, 1.85, -.25, true); c.closePath(); c.fill(); }
    if (s.offered) for (let j = 0; j < 2; j++) { if (t < s.offer.at + .2 + j * .1) continue; const e = s.offer.l[j], [a, b] = DEALS[e]; put(a, 26 + j * 48, CARD.y + 5, 4.9, '#16181D', { w: 800, max: 42 }); put(e === 'prime' ? '+' + court(s.brut * DON.prime) + ' pièces' : e === 'vapeur' ? b + ', +' + court(s.brut * DON.vapeur) : b, 26 + j * 48, CARD.y + 10.6, 3.7, '#16181D', { w: 600, max: 42 }); }
    for (let i = 0; i < s.seen; i++) { if (!s.day && t < s.vu[i] + .2) continue; const y = ROW.y + (i + .5) * ROW.h, can = s.open && s.cash >= s.cost(i), pay = Math.ceil(s.pay(i)), late = s.open && pay > s.left; if (s.n[i]) put('x' + s.n[i], 17.5, y + .2, 5.6, T.ink, { w: 800, al: 'left' }); const deux = s.day || late; put('+' + (s.rate[i] < 10 ? s.rate[i].toFixed(1).replace('.', ',') : Math.round(s.rate[i])) + ' /s', 31, deux ? y - 2.3 : y + .2, deux ? 4.2 : 5, T.ink, { w: 700, al: 'left' }); if (deux) put(late ? 'trop tard' : 'payée en ' + pay + ' s', 31, y + 3, 3.55, late ? COL[1] : T.sub, { w: 600, al: 'left' }); { const [X, Y] = at(75, y - .5); c.save(); c.translate(X, Y); c.scale(u, u); if (!can) c.globalAlpha *= .5; piece(c, 0, 0, 2.7); c.restore(); } put(court(s.cost(i)), 85.5, y - .3, 5.6, can ? ink : T.sub, { w: 800, max: 16 }); if (s.twice) put('x2', 64, y, 5, COL[7], { w: 800 }); }
    if (s.po !== null && t > s.po + (s.day ? 0 : .2)) ['x1', 'x2', 'x3'].forEach((v, i) => { const a = [0, ...ZONES, .94], x = PUMP.x + PUMP.w * (a[i] + a[i + 1]) / 2, on = s.zone === i + 1 && !s.off; put(v, x, PUMP.y - 7.3, on ? 5.6 : 4.4, on ? T.ink : s.zone > i + 1 && !s.off ? 'rgba(255,255,255,.85)' : T.sub, { w: 800 }); });
    if (s.po !== null && t > s.po + (s.day ? 0 : .2)) put(!s.open ? s.day < DAYS - 1 ? 'La journée est finie' : 'Fini' : s.off ? 'Ça a sauté' : t < s.turbo ? 'Turbo' : 'Pompe', 50, PUMP.y + 12.4, 8, !s.off && s.open ? ink : T.sub, { w: 800, max: 86 });
    if (!s.open && s.day < DAYS - 1) { const [X, Y] = at(50, 78), w = 86 * u, h = 27 * u; box(c, X - w / 2, Y - h / 2, w, h, 14, T.ink); text(c, s.day === 1 ? 'Dernier jour, compte double' : 'Nouvelles machines', X, Y - 4.4 * u, 5.6 * u, T.bg, { w: 800, max: w - 20 }); text(c, 'La caisse repart de zéro', X, Y + 5 * u, Math.max(12, 4.2 * u), T.bg, { w: 600, max: w - 20 }); }
  }
}

export const usine = stand({
  id: 'usine', name: 'L\'usine', secs: DAY * DAYS + NIGHT * (DAYS - 1) + .8, trio: true, aim: true, cat: 'tete', peek, rule: 'Achète des machines, pompe la vapeur, et finis la journée avec le plus de pièces en caisse.',
  how: 'Une machine rapporte sans arrêt. Le soir, seules les pièces en caisse comptent : arrête d\'acheter à temps. « Trop tard » : la machine ne se paiera plus avant la nuit. Dès le deuxième jour, chaque ligne dit en combien de secondes elle se paie. Pompe pour faire monter la vapeur, qui double puis triple tout ce que tu gagnes, mais au bout de la jauge tout saute et l\'usine s\'arrête. Une fois par jour, choisis entre deux affaires. Trois jours, de nouvelles machines à chaque fois, et le dernier compte double.',
  art: Q(2, 11, 20, 'B', 2) + Q(2, 11, 20, 'B', 2) + Q(4, 3, 4.6, 'B', 1) + Q(4, 6, 4.6, 'B', 0) + O(13, 4.5, 2, 'G') + O(17.6, 3.4, 2.6, 'G') + O(12, 17, 4, 'Y') + L('M12 15.200V18.800', 'K', 1.500),
  demo: booth(Usine, UsineView, { seed: 7, from: 9, secs: 7, top: 27, zoom: .82, left: -11 }),
}, Usine, UsineView);
export { Usine };
