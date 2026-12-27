// Grattage : frotter les cases d'un ticket, regarder ce qui dépasse, et encaisser avant le crâne.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 150, SECS = 60, RUSH = 50, X0 = 10, Y0 = 37, C = 26, PAS = 27, N = 10, TAU = Math.PI * 2, BTN = [14, 125, 72, 19];
/** Les tickets : le nom, la consigne, la couleur de ce qu'on gratte. */
const TICKETS = { classique: ['Le classique', 'Un crâne et tout est perdu', '#9AA3B0'], trio: ['Trois pareils', 'Trouves-en trois, prends le gain', '#D9809F'], echelle: ['Quitte ou double', 'Chaque case double la mise', '#D9A93A'], tresor: ['Le trésor', 'Suis les flèches', '#4FA3B5'], geant: ['Le géant', 'Frotte tout, vite', '#9F88C8'] };
const TRIO = { a: 6, b: 10, e: 18 }, cellAt = i => [X0 + i % 3 * PAS, Y0 + (i / 3 | 0) * PAS];
class Gratte extends Play {
  constructor(seed) { super(seed, 8101); this.H = H; this.seed = seed; this.bag = []; const k = Object.keys(TICKETS); this.bag.push('classique'); for (let i = 0; i < 9; i++) { const l = this.r.shuffle([...k]); if (l[0] === this.bag.at(-1)) l.push(l.shift()); this.bag.push(...l); } this.n = -1; this.row = 0; this.sent = 0; this.next(); }
  /** Le n-ième ticket : le même pour tout le monde, quel que soit le rythme de chacun. */
  next() {
    const r = rng(mix(this.seed, 8110 + ++this.n)), type = this.type = this.bag[this.n % this.bag.length], n = this.n, l = []; this.big = type === 'geant';
    if (type === 'classique') { for (let i = 0; i < Math.min(4, 2 + (n > 3) + (n > 9)); i++) l.push(['s', 0]); l.push(r() < .4 ? ['h', 0] : r() < .5 ? ['d', 2] : ['g', 8]); while (l.length < 9) l.push(['p', 1 + r.int(4)]); }
    if (type === 'echelle') { for (let i = 0; i < 4; i++) l.push(['s', 0]); while (l.length < 9) l.push(['d', 2]); } if (type === 'trio') for (const k of 'abe') for (let i = 0; i < 3; i++) l.push([k, TRIO[k]]); if (type === 'geant') l.push(['G', 12]);
    if (type === 'tresor') { const w = r.int(9), [a, b] = cellAt(w); for (let i = 0; i < 9; i++) { const [x, y] = cellAt(i); l.push(i === w ? ['t', 12] : ['f', Math.atan2(b - y, a - x)]); } } else r.shuffle(l);
    this.l = l.map(([k, v]) => ({ k, v, dx: r.range(-3.5, 3.5), dy: r.range(-3.5, 3.5), z: r.range(-.25, .25), m: new Uint8Array(this.big ? 400 : 100), c: 0, o: 0, p: 0 })); this.pot = type === 'echelle' ? 1 : 0; this.shield = 0; this.found = {}; this.st = 'joue'; this.born = this.t; this.path = []; this.at = null; this.tg = null; this.known = new Set(); this.good = this.l.filter(e => 'pdgh'.includes(e.k)).length;
    if (this.owed) { this.owed = 0; this.paint(); }
  }
  /** Où est une case : son coin et son côté. */
  spot(i) { return this.big ? [X0, Y0, PAS * 2 + C] : [...cellAt(i), C]; }
  down(x, y) { if (this.st !== 'joue' || this.t < this.born + .2) return; const [a, b, w, h] = BTN; if (x > a - 3 && x < a + w + 3 && y > b - 3 && y < b + h + 5) { this.cash(); return; } this.at = [x, y]; this.rub(x, y, x, y); }
  move(x, y) { if (!this.at || this.st !== 'joue') return; this.rub(this.at[0], this.at[1], x, y); if (this.at) this.at = [x, y]; }
  up() { this.at = null; }
  /** Un coup de pièce, de (a, b) à (x, y). */
  rub(a, b, x, y) {
    const R = this.big ? 7.5 : 4.7, D = Math.hypot(x - a, y - b), n = this.big ? 20 : N; let hit = false; this.path.push([a, b, x, y, R]); for (const [i, e] of this.l.entries()) {
      if (e.o) continue; const [X, Y, S] = this.spot(i), s = S / n; if (Math.max(a, x) < X - R || Math.min(a, x) > X + S + R || Math.max(b, y) < Y - R || Math.min(b, y) > Y + S + R) continue;
      for (let j = 0; j < n * n; j++) { if (e.m[j]) continue; const px = X + (j % n + .5) * s, py = Y + ((j / n | 0) + .5) * s, k = D ? clamp(((px - a) * (x - a) + (py - b) * (y - b)) / D / D, 0, 1) : 0; if (Math.hypot(px - a - (x - a) * k, py - b - (y - b) * k) < R) { e.m[j] = 1; e.c++; hit = true; } }
      const f = e.c / (n * n); if (e.p) { if (f > .42) { e.p = 0; e.m.fill(0); e.c = 0; this.ev.push(['coat', i], ['sfx', 'pop', { vol: .4 }]); } } else if (f > (e.k === 's' ? .26 : this.big ? .86 : .5)) this.show(i, e); if (this.st !== 'joue') return;
    }
    this.way = (this.way ?? 0) + D; if (hit && this.way > 5 && this.t - (this.hiss ?? 0) > .05) { this.way = 0; this.hiss = this.t; this.ev.push(['sfx', 'tick', { vol: .22, rate: 1.4 + this.rb() * .5 }, 'tick']); }
  }
  /** Une case s'ouvre. */
  show(i, e) {
    const [X, Y, S] = this.spot(i), x = X + S / 2, y = Y + S / 2; e.o = this.t; this.ev.push(['chips', i]); const good = () => { const n = this.l.filter(e => e.o && 'pdgh'.includes(e.k)).length; this.ev.push(['note', 2 + n * 2, .7]); if (n === this.good) { this.pot += 5; this.ev.push(['say', 'Ticket complet : +5', 50, 8, 5]); this.cash(true); } };
    if (e.k === 's') { if (this.shield) { this.shield = 0; this.ev.push(['say', 'Le cœur te sauve', 50, 8, 1], ['sfx', 'steal', { vol: .6 }, 'click']); return; } this.pot = 0; this.row = 0; this.st = 'perdu'; this.from = this.t; this.at = null; this.ev.push(['say', 'Un crâne !', 50, 8, 1], ['sfx', 'crash', { vol: .6 }, 'fall'], ['shake', 8]); return; }
    if (e.k === 'p' || e.k === 'g') { this.pot += e.v; return good(); } if (e.k === 'd') { this.pot *= 2; return good(); } if (e.k === 'h') { this.shield = 1; return good(); } if (e.k === 'f') { this.ev.push(['note', 4, .5]); return; } if (e.k === 't' || e.k === 'G') { this.pot = e.v; this.ev.push(['burst', 3, x, y, 20, 300, 10]); return this.cash(); }
    const n = this.found[e.k] = (this.found[e.k] ?? 0) + 1; this.ev.push(['note', 3 + n * 3, .7]); if (n === 3) { this.pot = e.v; this.cash(); }
  }
  cash(full) {
    const v = this.pot * (this.t > RUSH ? 2 : 1); this.st = 'sort'; this.from = this.t; this.at = null; if (!v) { this.ev.push(['sfx', 'pass', { vol: .4 }]); return; } this.add(v, 50, 118); this.row++; this.ev.push(['note', Math.min(15, 6 + this.row), .9], ['sfx', 'drop', { vol: .5 }, 'heavy']); if (v >= 14) this.ev.push(['burst', 3, 50, 130, Math.min(26, v), 300, 9]);
    this.sent += this.pot; if (full && this.type !== 'geant' || this.sent >= 45) { this.sent = 0; this.ev.push(['send', 1]); }
  }
  /** Un adversaire a repeint trois cases : il faut les gratter deux fois. */
  recv() { if (this.st === 'joue') this.paint(); else this.owed = 1; }
  paint() { const l = this.l.map((e, i) => i).filter(i => !this.l[i].o && !this.l[i].p); for (let j = 0; j < 3 && l.length; j++) { const i = l.splice(this.rb.int?.(l.length) ?? Math.floor(this.rb() * l.length), 1)[0], e = this.l[i]; e.p = 1; e.m.fill(0); e.c = 0; this.ev.push(['paint', i]); } this.ev.push(['say', 'On te repeint des cases', 50, 8, 7]); }
  step(dt) { const t = this.t += dt; if (this.st === 'sort' && t > this.from + .34 || this.st === 'perdu' && t > this.from + 1) this.next(); if (this.st === 'joue' && this.pot && t > SECS - .12) this.cash(); }
  auto() {
    const { rb, lv, t } = this; if (this.st !== 'joue' || t < this.born + .3) { this.last = t; return; } const dt = Math.min(.05, t - (this.last ?? t)); this.last = t; if (t < (this.idle ?? 0)) return; const l = this.l, left = l.map((e, i) => i).filter(i => !l[i].o && !this.known.has(i)), risk = this.type === 'classique' || this.type === 'echelle';
    if (this.tg === null || l[this.tg].o) { this.up(); if (risk && this.pot) { if (this.want?.n !== this.n) this.want = { n: this.n, v: (this.type === 'echelle' ? 4 : 5) + rb() * (6 + lv * 16) }; const sk = left.filter(i => l[i].k === 's').length / Math.max(1, left.length); if (!left.length || this.pot >= this.want.v && sk > (this.shield ? .7 : .1)) { this.down(50, 134); return; } } if (!left.length) { this.known.clear(); return; } let k = left[Math.floor(rb() * left.length)]; if (this.type === 'tresor' && l.some(e => e.o) && rb() < .3 + lv * .5) k = left.find(i => l[i].k === 't') ?? k; if (this.type === 'trio' && rb() < .25 + lv * .5) k = left.find(i => l[i].k === (lv > .5 ? 'e' : 'b')) ?? k; this.tg = k; this.ph = 0; this.idle = t + .1 + (1 - lv) * .22; this.dab = l[k].k === 's' && rb() < .3 + lv * .6 || risk && rb() < .4; return; }
    const [X, Y, S] = this.spot(this.tg), e = l[this.tg]; this.ph += dt * (this.big ? 210 : 105) * (.7 + lv * .5); const w = S - 5, rows = this.big ? 7 : 4, d = this.ph, k = Math.floor(d / w), u = d / w - k, x = X + 2.5 + (k % 2 ? 1 - u : u) * w, y = Y + S * ((k % rows + .5) / rows); if (this.dab && this.ph > 9) { this.dab = false; this.idle = t + .12; if (e.k === 's') { this.known.add(this.tg); this.tg = null; this.up(); return; } }
    const cx = this.dab ? X + S / 2 + Math.sin(this.ph) * 2 : x, cy = this.dab ? Y + S / 2 : y; if (!this.at) this.down(cx, cy); else this.move(cx, cy);
  }
  look() { const l = []; for (const [i, e] of this.l.entries()) { const [X, Y, S] = this.spot(i); l.push(X + S / 2, Y + S / 2, S * .46, e.o ? e.k === 's' ? 1 : 3 : 8); } return l; }
}
const PX = 5, SIDE = PAS * 2 + C, WAY = 340;
/** Ce qui est imprimé sous la peinture. */
const heart = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.9, y - r * .3, x - r * .9, y - r * 1.5, x, y - r * .45); c.bezierCurveTo(x + r * .9, y - r * 1.5, x + r * 1.9, y - r * .3, x, y + r); c.fill(); };
const print = (c, e, x, y, r, me) => {
  const k = e.k; if (k === 'p') { dot(c, x, y + 1, r, shade(COL[3], -.3)); dot(c, x, y, r, COL[3]); dot(c, x, y, r * .76, shade(COL[3], .22)); text(c, e.v, x, y + .4, r * 1.15, '#5A4310', { w: 800 }); } else if (k === 'g') { c.fillStyle = COL[5]; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(i * TAU / 6) * r * 1.1, y + Math.sin(i * TAU / 6) * r * 1.1); c.fill(); c.fillStyle = shade(COL[5], .25); c.beginPath(); for (let i = 3; i < 7; i++) c.lineTo(x + Math.cos(i * TAU / 6) * r * 1.1, y + Math.sin(i * TAU / 6) * r * 1.1); c.fill(); text(c, e.v, x, y + .4, r * 1.1, '#fff', { w: 800 }); } else if (k === 'h') heart(c, x, y, r * .95, COL[1]);
  else if (k === 'd') { box(c, x - r, y - r * .8, r * 2, r * 1.6, r * .4, COL[7]); text(c, '×2', x, y + .3, r * 1.15, '#fff', { w: 800 }); } else if (k === 's') { c.fillStyle = '#16181D'; box(c, x - r * .55, y + r * .2, r * 1.1, r * .85, r * .2, '#16181D'); dot(c, x, y - r * .15, r * .95, '#16181D'); for (const i of [-1, 1]) dot(c, x + i * r * .38, y - r * .1, r * .27, '#fff'); for (const i of [-1, 0, 1]) box(c, x + i * r * .3 - r * .07, y + r * .6, r * .14, r * .45, .3, '#fff'); }
  else if (k === 'f') { c.save(); c.translate(x, y); c.rotate(e.v); c.fillStyle = COL[8]; c.beginPath(); c.moveTo(r, 0); c.lineTo(0, -r * .9); c.lineTo(0, -r * .32); c.lineTo(-r, -r * .32); c.lineTo(-r, r * .32); c.lineTo(0, r * .32); c.lineTo(0, r * .9); c.fill(); c.restore(); } else if (k === 't') { box(c, x - r, y - r * .1, r * 2, r * 1.05, r * .2, '#8A5B34'); box(c, x - r, y - r * .8, r * 2, r * .8, r * .4, '#B07A48'); box(c, x - r * .25, y - r * .3, r * .5, r * .6, r * .12, COL[3]); }
  else if (k === 'a') { for (const i of [-1, 1]) dot(c, x + i * r * .45, y + r * .4, r * .5, COL[1]); line(c, '#6B8F3A', r * .14, [x - r * .45, y], [x + r * .1, y - r * .9], [x + r * .45, y]); } else if (k === 'b') { c.fillStyle = COL[2]; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, d = i % 2 ? r * .5 : r * 1.1; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); } else if (k === 'e') { c.fillStyle = COL[3]; c.beginPath(); c.moveTo(x - r, y + r * .7); c.lineTo(x - r, y - r * .6); c.lineTo(x - r * .45, y); c.lineTo(x, y - r * .95); c.lineTo(x + r * .45, y); c.lineTo(x + r, y - r * .6); c.lineTo(x + r, y + r * .7); c.fill(); box(c, x - r, y + r * .42, r * 2, r * .34, r * .1, shade(COL[3], -.25)); }
  else if (k === 'G') { box(c, x - 26, y - 22, 52, 52, 11, shade(COL[me], -.25)); box(c, x - 26, y - 26, 52, 52, 11, COL[me]); for (const i of [-1, 1]) { dot(c, x + i * 10, y - 8, 6.5, '#fff'); dot(c, x + i * 10 + 1, y - 7, 3, '#16181D'); } text(c, '+12', x, y + 12, 16, '#fff', { w: 800 }); }
};
class GratteView extends Stand {
  init() { this.off = document.createElement('canvas'); this.off.width = this.off.height = SIDE * PX; this.k = -1; this.chips = []; }
  ev([k, i]) { const s = this.s; if (k === 'chips') { const [X, Y, S] = s.spot(i); this.wipe(i); for (let j = 0; j < 12; j++) this.chip(X + Math.random() * S, Y + Math.random() * S, 50); } if (k === 'coat') this.coat(i, 0); if (k === 'paint') { this.coat(i, 1); this.g.sfx('splash', { vol: .4 }); } }
  chip(x, y, v) { if (this.chips.length < 90) this.chips.push({ x, y, vx: (Math.random() - .5) * v, vy: -Math.random() * v * .7, r: .7 + Math.random() * 1.3, a: Math.random() * 6, t: this.s.t, c: this.ink }); }
  wipe(i) { const [X, Y, S] = this.s.spot(i), o = this.off.getContext('2d'); o.clearRect((X - X0) * PX - 1, (Y - Y0) * PX - 1, S * PX + 2, S * PX + 2); }
  /** La peinture à gratter d'une case : un aplat et ses petits blocs. */
  coat(i, p) { const s = this.s, [X, Y, S] = s.spot(i), o = this.off.getContext('2d'), a = (X - X0) * PX, b = (Y - Y0) * PX, w = S * PX, col = p ? COL[7] : this.ink; this.wipe(i); o.save(); o.beginPath(); o.roundRect(a, b, w, w, 4 * PX); o.clip(); o.fillStyle = col; o.fillRect(a, b, w, w); o.fillStyle = p ? shade(COL[7], -.14) : shade(this.hex, T.dark ? .02 : .13); if (p) for (let y = -w; y < w; y += 34) { o.beginPath(); o.moveTo(a, b + y + w); o.lineTo(a + w, b + y); o.lineTo(a + w, b + y + 15); o.lineTo(a, b + y + w + 15); o.fill(); } else for (let y = 0; y * 26 < w; y++) for (let x = 0; x * 26 < w + 26; x++) { o.beginPath(); o.roundRect(a + 6 + x * 26 - (y % 2) * 13, b + 7 + y * 26, 13, 13, 4); o.fill(); } o.restore(); }
  fresh() { const s = this.s; this.k = s.n; this.hex = TICKETS[s.type][2]; this.ink = T.dark ? shade(this.hex, -.12) : this.hex; this.off.getContext('2d').clearRect(0, 0, 9999, 9999); this.seen = 0; this.gone = new Set(); s.l.forEach((e, i) => { if (!e.o) this.coat(i, e.p); }); }
  world(c, s, t, dt) {
    const dark = T.dark, me = SLOT[this.g.id] ?? 1; if (this.k !== s.n || this.dark !== dark) { this.dark = dark; this.fresh(); }
    const o = this.off.getContext('2d'); if (this.seen < s.path.length) { o.save(); o.globalCompositeOperation = 'destination-out'; o.lineCap = 'round'; o.lineJoin = 'round'; while (this.seen < s.path.length) { const [a, b, x, y, R] = s.path[this.seen++]; o.lineWidth = R * 2 * PX; o.beginPath(); o.moveTo((a - X0) * PX, (b - Y0) * PX); o.lineTo((x - X0) * PX + .01, (y - Y0) * PX); o.stroke(); if (Math.random() < .8 && s.at) this.chip(x, y, 60); } o.restore(); }
    c.fillStyle = dark ? '#23303A' : '#DCE6EA'; c.fillRect(-20, 0, 140, H); for (let i = -1; i < 7; i++) for (let j = 0; j < 9; j++) if ((i + j) & 1) box(c, i * 18 - 4, j * 18 - 6, 16, 16, 4, dark ? '#26343F' : '#E3ECEF');
    // Le ticket : il entre par la gauche, part à droite une fois encaissé, tombe quand il est perdu
    const [nom, dit] = TICKETS[s.type], a = clamp((t - s.born) / .26, 0, 1), k = 1 - (1 - a) ** 3, q = s.st === 'sort' ? clamp((t - s.from) / .32, 0, 1) ** 2 : 0, f = s.st === 'perdu' ? clamp((t - s.from - .6) / .4, 0, 1) ** 2 : 0, sh = s.st === 'perdu' ? Math.sin((t - s.from) * 50) * 1.6 * Math.max(0, 1 - (t - s.from) * 3) : 0; c.save(); c.translate(50 + (k - 1) * 110 + q * 115 + sh, 70 + f * 120); c.rotate((1 - k) * -.12 + q * .15 + f * .25); c.translate(-50, -70);
    const paper = dark ? '#E4E0D8' : '#FFFFFF', dim = dark ? '#C9C4BA' : '#EEF0F3'; box(c, 6, 14.5, 88, 107, 5, dark ? '#0E1216' : '#B6C3CA'); box(c, 6, 13, 88, 107, 5, paper); box(c, 6, 13, 88, 20, 5, this.ink); c.fillStyle = this.ink; c.fillRect(6, 26, 88, 7); for (let i = 0; i < 9; i++) dot(c, 10 + i * 10, 33.4, 1.7, paper); text(c, nom, 50, 20, 8.6, '#16181D', { w: 800, max: 80 }); text(c, dit, 50, 28, 5, '#16181D', { w: 600, max: 82 });
    for (const [i, e] of s.l.entries()) { if (e.o && !this.gone.has(i)) { this.gone.add(i); this.wipe(i); } const [X, Y, S] = s.spot(i), z = e.o ? 1 + .22 * Math.max(0, 1 - (t - e.o) / .22) : 1, x = X + S / 2 + (s.big ? 0 : e.dx), y = Y + S / 2 + (s.big ? 0 : e.dy); box(c, X, Y, S, S, 4, e.o && e.k === 's' ? '#F0B7AE' : e.o && !'f'.includes(e.k) ? '#F6E6B8' : dim); c.save(); c.translate(x, y); c.scale(z, z); c.rotate(e.z); print(c, e, 0, 0, 8, me); c.restore(); if (e.p) { c.strokeStyle = COL[7]; c.lineWidth = 1; c.beginPath(); c.roundRect(X, Y, S, S, 4); c.stroke(); } } c.drawImage(this.off, X0, Y0, SIDE, SIDE);
    if (s.type === 'trio') { let i = 0; for (const k of 'abe') { const x = 19 + i++ * 25; print(c, { k }, x, 9.5, 3.2, me); text(c, TRIO[k], x + 8, 10, 6, T.ink, { w: 800 }); } } c.restore();
    // Le bouton, avec ce qu'il y a à prendre
    const [bx, by, bw, bh] = BTN, live = s.st === 'joue' && s.pot, x2 = s.t > RUSH ? 2 : 1, pop = this.pot === s.pot ? 0 : (this.potAt = t, 1); this.pot = s.pot; const z = 1 + .08 * Math.max(0, 1 - (t - (this.potAt ?? -9)) / .2) + pop * .01; c.save(); c.translate(50, by + bh / 2); c.scale(z, z); box(c, -bw / 2, -bh / 2 + 1.8, bw, bh, 6, live ? shade('#8DB52B', -.3) : dark ? '#12181D' : '#B6C3CA'); box(c, -bw / 2, -bh / 2, bw, bh, 6, live ? '#8DB52B' : dark ? '#33424D' : '#C9D5DB'); text(c, live ? `Encaisser ${s.pot * x2}` : s.st === 'joue' ? 'Ticket suivant' : '', 0, .4, live ? 8.6 : 6.4, live ? '#16181D' : dark ? '#A9B7C2' : '#5C6A74', { w: 800, max: bw - 8 }); c.restore(); if (s.shield) heart(c, bx + bw + 7, by + bh / 2, 4.6, COL[1]); if (s.t > RUSH && s.t < SECS) { box(c, 82, 2, 15, 9, 3, COL[1]); text(c, '×2', 89.5, 6.8, 6, '#fff', { w: 800 }); }
    this.chips = this.chips.filter(p => t - p.t < .75 && p.y < H + 5); for (const p of this.chips) { p.vy += WAY * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.save(); c.translate(p.x, p.y); c.rotate(p.a + (t - p.t) * 9); c.fillStyle = p.c; c.fillRect(-p.r, -p.r * .5, p.r * 2, p.r); c.restore(); }
    if (s.at) { const [x, y] = s.at; dot(c, x + .6, y + 1.2, 5.4, 'rgba(22,24,29,.25)'); dot(c, x, y, 5.4, shade(COL[me], -.25)); dot(c, x, y, 4.3, COL[me]); box(c, x - 1.6, y - 1.6, 3.2, 3.2, .8, shade(COL[me], .35)); }
  }
  after(c, t) { const g = this.g, s = this.s; if (!g.live() || t < .3 || s.n > 0 || s.path.length > 60) return; text(c, 'Frotte une case', g.W / 2, this.F.y + this.F.h * .045, 17, T.ink, { w: 700, max: this.F.w - 16 }); }
}
export const gratte = stand({
  id: 'gratte', name: 'Grattage', secs: SECS, rule: 'Frotte les cases pour gagner, et encaisse avant de découvrir un crâne.', trio: true,
  how: 'Frotte une case pour découvrir ce qu\'il y a dessous. Un petit coup au milieu suffit parfois pour deviner le crâne : arrête-toi à temps. « Encaisser » met les gains à l\'abri et donne un nouveau ticket. Cinq sortes de tickets se succèdent : le classique, quitte ou double, trois pareils, le trésor fléché et le géant. Un ticket complet, ou beaucoup de gains, repeint trois cases chez un adversaire. Les dix dernières secondes comptent double.',
  art: Q(2, 3, 20, 'G', 3) + Q(5, 6, 6, 'Y', 1.5) + Q(13, 6, 6, 'W', 1.5) + Q(5, 14, 6, 'W', 1.5) + L('M12.500 18.500L20.500 10.500', 'W', 4.500) + O(18, 17, 4.200, 'R') + O(18, 17, 2, 'W'),
  demo: booth(Gratte, GratteView, { seed: 11, from: .2, secs: 7, top: 11, zoom: .9, left: -5.500 }),
}, Gratte, GratteView);
export { Gratte };
