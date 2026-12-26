// La tarte : des parts à poser sur six assiettes. Une tarte complète part, et emporte celles d'à côté.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { p as P, o as O, l as L } from '../core/art.js';

const TAU = Math.PI * 2, CX = 50, CY = 70, RING = 33.5, R = 15.6, FRUIT = [1, 3, 6, 7], BURNT = 8, CRUST = '#D79A54', bit = (m, i) => m >> i & 1, count = m => { let n = 0; for (let i = 0; i < 6; i++) n += bit(m, i); return n; };
const plate = i => [CX + Math.cos(i / 6 * TAU - Math.PI / 2) * RING, CY + Math.sin(i / 6 * TAU - Math.PI / 2) * RING];
class Tarte extends Play {
  constructor(seed) { super(seed, 7643); this.H = 150; this.l = Array.from({ length: 6 }, () => Array(6).fill(0)); this.fly = []; this.gone = []; this.row = 0; this.done = 0; this.hues = this.r.shuffle([...FRUIT]); this.now = this.cut(); this.after = this.cut(); this.came = 0; this.next = 1.2; for (let i = 0; i < 3; i++) this.l[this.r.int(6)][this.r.int(6)] = this.r.pick(this.hues); }
  mask(i) { let m = 0; for (let k = 0; k < 6; k++) if (this.l[i][k]) m |= 1 << k; return m; }
  /** Un lot de une à quatre parts, presque toujours voisines. */
  cut() { const { r } = this, u = r(), n = u < .24 ? 1 : u < .66 ? 2 : u < .92 ? 3 : 4, a = r.int(6); let m = 0; for (let i = 0; i < n; i++) m |= 1 << (a + (n > 1 && i === n - 1 && r() < .22 ? i + 1 : i)) % 6; return { m, c: r.pick(this.hues) }; }
  fits(m, i) { return !(this.mask(i) & m); }
  /** Le lot suivant : s'il n'entre nulle part, on en cherche un autre avant de baisser les bras. */
  deal() { this.now = this.after; this.after = this.cut(); this.came = this.t; for (let i = 0; i < 6 && !this.any(); i++) this.now = this.cut(); if (!this.any()) this.jam = this.t + .5; }
  any() { return this.l.some((_, i) => this.fits(this.now.m, i)); }
  recv(k) { for (let n = 0; n < k; n++) { const free = []; this.l.forEach((o, i) => o.forEach((c, j) => { if (!c && count(this.mask(i)) < 5) free.push([i, j]); })); if (!free.length) return; const [i, j] = this.r.pick(free); this.l[i][j] = BURNT; this.fly.push({ i, m: 1 << j, c: BURNT, t: this.t, x: 50, y: -10 }); } if (!this.any()) this.jam = this.t + .6; }
  down(x, y) { let best = -1, z = R + 3; for (let i = 0; i < 6; i++) { const [X, Y] = plate(i), d = Math.hypot(X - x, Y - y); if (d < z) { z = d; best = i; } } if (best >= 0) this.put(best); }
  put(i) {
    if (this.jam || this.t < this.came + .1) return; const { m, c } = this.now; if (!this.fits(m, i)) { this.no = [i, this.t]; this.ev.push(['sfx', 'bad', { vol: .5 }, 'tick']); return; }
    for (let k = 0; k < 6; k++) if (bit(m, k)) this.l[i][k] = c; this.fly.push({ i, m, c, t: this.t, x: CX, y: CY }); this.ev.push(['sfx', 'place', { vol: .5, rate: 1 + count(this.mask(i)) * .06 }, 'click']); if (this.mask(i) === 63) this.full(i); else this.row = 0; this.deal();
  }
  full(i) {
    const own = this.l[i], c = own.find(e => e !== BURNT), pure = own.every(e => e === c), [x, y] = plate(i), when = this.t + .17; let n = own.filter(e => e !== BURNT).length + (pure ? 8 : 0); this.row++; this.done++; const side = [(i + 1) % 6, (i + 5) % 6].filter(j => this.mask(j)); for (const j of side) n += this.l[j].filter(e => e && e !== BURNT).length;
    for (const j of [i, ...side]) { this.gone.push({ i: j, l: [...this.l[j]], t: when + (j === i ? 0 : .1), full: j === i }); this.l[j].fill(0); } n += (this.row - 1) * 3; this.add(n, x, y - 4); this.ev.push(['note', 3 + Math.min(12, this.done % 8 + this.row * 2), .8], ['ring', c ?? 3, x, y, 74], ['burst', c, x, y, 14, 320, 9]); if (pure) this.ev.push(['say', 'Même fruit', x, y - 12, c]); else if (this.row > 1) this.ev.push(['say', `${this.row} de suite`, x, y - 12]); if (pure || this.row > 1 || side.length === 2) this.ev.push(['send', 1]);
  }
  step(dt) {
    this.t += dt; this.fly = this.fly.filter(e => this.t - e.t < .2); this.gone = this.gone.filter(e => this.t - e.t < .5);
    if (this.jam && this.t > this.jam) { this.jam = 0; const l = [0, 1, 2, 3, 4, 5].sort((a, b) => count(this.mask(b)) - count(this.mask(a))).slice(0, 3); for (const i of l) { this.gone.push({ i, l: [...this.l[i]], t: this.t, drop: true }); this.l[i].fill(0); } this.row = 0; this.add(-4, CX, CY); this.ev.push(['say', 'Plus de place', CX, 14]); this.hurt(1.3); this.came = this.t; }
  }
  auto() {
    const { t, lv, rb } = this; if (t < this.next || this.jam) return; this.next = t + lerp(1.75, .72, lv) * (.75 + rb() * .5); let best = -1, top = -1e9; for (let i = 0; i < 6; i++) { if (!this.fits(this.now.m, i)) continue; const was = this.mask(i), m = was | this.now.m, left = 63 & ~m; let holes = 0; for (let k = 0; k < 6; k++) if (bit(left, k) && !bit(left, (k + 1) % 6)) holes++; const same = this.l[i].filter(e => e === this.now.c).length, other = this.l[i].filter(e => e && e !== this.now.c).length, side = count(this.mask((i + 1) % 6)) + count(this.mask((i + 5) % 6)); const s = (m === 63 ? 30 + side * 2 : 0) + same * 1.2 - other * .5 - holes * 4 + count(was) * .7 + (left && (left & this.after.m) === left && !(m & this.after.m) ? 5 : 0) + rb() * 16 * (1 - lv); if (s > top) { top = s; best = i; } } if (best >= 0) this.put(best);
  }
  look() { return this.l.flatMap((o, i) => { const [x, y] = plate(i); return [x, y, 3, 0, ...o.flatMap((c, k) => { const a = (k + .5) / 6 * TAU - Math.PI / 2; return c ? [x + Math.cos(a) * 9, y + Math.sin(a) * 9, 5, c] : []; })]; }); }
}
class TarteView extends Stand {
  /** Une part : la pâte dorée au bord, le fruit dedans. */
  slice(c, k, col, r) {
    const a = k / 6 * TAU - Math.PI / 2 + .035, b = (k + 1) / 6 * TAU - Math.PI / 2 - .035, mid = (a + b) / 2, burnt = col === BURNT, f = burnt ? '#4A4038' : COL[col], cr = burnt ? '#2E2824' : CRUST, wedge = (q, o = 0) => { c.beginPath(); c.moveTo(Math.cos(mid) * (.5 + o), Math.sin(mid) * (.5 + o)); c.arc(0, 0, q, a, b); c.closePath(); };
    c.fillStyle = shade(cr, -.24); c.save(); c.translate(0, r * .05); wedge(r); c.fill(); c.restore(); c.fillStyle = cr; wedge(r); c.fill(); c.fillStyle = shade(f, -.14); wedge(r * .84); c.fill(); c.fillStyle = f; wedge(r * .81, .3); c.fill();
    if (burnt) { c.strokeStyle = '#6A5D52'; c.lineWidth = r * .05; for (const q of [.4, .62]) { c.beginPath(); c.arc(0, 0, r * q, mid - .22, mid + .22); c.stroke(); } return; } const h = shade(f, .34), d = shade(f, -.24); for (const [q, w, s] of [[.38, 0, .085], [.63, -.24, .09], [.63, .24, .09]]) { const x = Math.cos(mid + w) * r * q, y = Math.sin(mid + w) * r * q; dot(c, x, y + r * .02, r * s * 1.1, d); dot(c, x, y, r * s, h); } for (const w of [-.34, 0, .34]) { c.strokeStyle = shade(cr, -.2); c.lineWidth = r * .035; c.beginPath(); c.moveTo(Math.cos(mid + w) * r * .88, Math.sin(mid + w) * r * .88); c.lineTo(Math.cos(mid + w) * r * .97, Math.sin(mid + w) * r * .97); c.stroke(); }
  }
  pie(c, x, y, r, m, col) { c.save(); c.translate(x, y); for (let k = 0; k < 6; k++) if (bit(m, k)) this.slice(c, k, Array.isArray(col) ? col[k] : col, r); c.restore(); }
  dish(c, x, y, r, on) { const dark = T.dark; dot(c, x, y + 1.1, r + 2.1, dark ? '#0E1014' : '#C3C9D3'); dot(c, x, y, r + 2.1, on ? dark ? '#465063' : '#fff' : dark ? '#333A47' : '#F3F5F8'); dot(c, x, y, r + .3, dark ? '#282E38' : '#DDE1E8'); c.strokeStyle = dark ? '#3A4250' : '#CDD3DC'; c.lineWidth = .4; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU - Math.PI / 2; c.beginPath(); c.moveTo(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4); c.lineTo(x + Math.cos(a) * (r - 1.6), y + Math.sin(a) * (r - 1.6)); c.stroke(); } }
  world(c, s) {
    const dark = T.dark, t = s.t, fly = i => s.fly.filter(e => e.i === i); for (let i = 0; i < 6; i++) {
      const [x0, y] = plate(i), no = s.no && s.no[0] === i ? clamp(1 - (t - s.no[1]) / .3, 0, 1) : 0, x = x0 + Math.sin(no * 26) * no * 2, ok = !s.jam && s.fits(s.now.m, i); this.dish(c, x, y, R, ok); let m = s.mask(i); for (const e of fly(i)) m &= ~e.m; this.pie(c, x, y, R, m, s.l[i]);
    }
    for (const e of s.gone) { const u = clamp((t - e.t) / .32, 0, 1), [x, y] = plate(e.i), m = e.l.reduce((a, v, k) => a | (v ? 1 << k : 0), 0); c.save(); c.globalAlpha = 1 - u * u; if (e.drop) { c.translate(0, u * u * 46); this.pie(c, x, y, R, m, e.l); } else if (e.full) { c.translate(x, y); c.rotate(ease.io(u) * 1.1); this.pie(c, 0, 0, R * (1 + ease.out(u) * .34), m, e.l); } else for (let k = 0; k < 6; k++) if (e.l[k]) { const a = (k + .5) / 6 * TAU - Math.PI / 2, d = ease.out(u) * 15; this.pie(c, x + Math.cos(a) * d, y + Math.sin(a) * d, R * (1 - u * .5), 1 << k, e.l); } c.restore(); }
    dot(c, CX, CY + 1, 15.2, dark ? '#0E1014' : '#B9C0CC'); dot(c, CX, CY, 15.2, dark ? '#8C6A45' : '#C99A66'); dot(c, CX, CY, 14, dark ? '#7A5B3A' : '#D9AE7C'); const q = clamp((t - s.came) / .22, 0, 1), z = ease.back(q); if (!s.jam) this.pie(c, CX, CY, 12.6 * z, s.now.m, s.now.c); else { const w = Math.sin(t * 40) * 1.2; this.pie(c, CX + w, CY, 12.6, s.now.m, s.now.c); }
    dot(c, CX, 135.6, 8.6, dark ? '#0E1014' : '#C3C9D3'); dot(c, CX, 135, 8.6, dark ? '#282E38' : '#E9ECF1'); this.pie(c, CX, 135, 7 * lerp(.6, 1, ease.out(q)), s.after.m, s.after.c); text(c, 'Après', CX + 19, 135.4, 5, T.sub, { w: 700 });
    for (const e of s.fly) { const u = ease.out(clamp((t - e.t) / .17, 0, 1)), [x, y] = plate(e.i), k = 1 + Math.sin(u * Math.PI) * .16; this.pie(c, lerp(e.x, x, u), lerp(e.y, y, u), lerp(12.6, R, u) * k, e.m, e.c); }
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 7 && !this.s.done) text(c, 'Touche une assiette pour y poser les parts', g.W / 2, this.F.y + this.u * 8.5, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const parts = stand({
  id: 'parts', name: 'La tarte', secs: 75, cat: 'blocs', trio: true, rule: 'Pose les parts sur les assiettes pour finir des tartes entières.',
  how: 'Les parts gardent leur place dans le cercle. Une tarte entière rapporte ses six parts et emporte les parts des deux assiettes voisines. Un seul fruit : huit points de plus. Tartes à la suite, tarte d\'un seul fruit ou deux voisines emportées : une part brûlée tombe chez un autre. Quand rien n\'entre, trois assiettes se renversent.',
  art: O(12, 12, 10.6, 'O') + P('M12 12L12 3.4A8.6 8.6 0 0 1 19.45 7.7Z', 'R') + P('M12 12L19.45 7.7A8.6 8.6 0 0 1 19.45 16.3Z', 'R') + P('M12 12L19.45 16.3A8.6 8.6 0 0 1 12 20.6Z', 'Y') + P('M12 12L12 20.6A8.6 8.6 0 0 1 4.55 16.3Z', 'Y') + P('M12 12L4.55 16.3A8.6 8.6 0 0 1 4.55 7.7Z', 'V') + P('M12 0.6L12 12L2.1 6.3L2.1 .6Z', 'W') + L('M12 12V3.4M12 12L4.55 7.7', 'O', 1.2), demo: booth(Tarte, TarteView, { seed: 9, from: 8, secs: 8, top: 20, zoom: 1, left: 0 }),
}, Tarte, TarteView);
export { Tarte };
