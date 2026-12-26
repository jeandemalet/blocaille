// Le tremplin : pousser juste au bout, puis tenir l'équilibre en l'air. Six sauts, six tremplins.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { sac } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const H = 150, JUMPS = 6, SLOPE = .66, RUN = 2.4, SLIDE = 1.3, WIN = .34, GOOD = .34, OVER = 1.25, SIZES = [70, 90, 110, 130, 80, 100, 120];
class Saut extends Play {
  constructor(seed) { super(seed, 7602); this.H = H; this.seed = seed; this.order = sac(seed, SIZES, JUMPS); this.n = -1; this.on = false; this.marks = []; this.next(); }
  /** Un tremplin : sa taille, son vent, ses rafales. */
  next() {
    const { r } = this; if (++this.n >= JUMPS) { this.st = 'fini'; return; } this.K = this.order[this.n]; this.P = this.K * .55; this.v0 = 17.4 + this.K * .066; this.wind = r.range(-1, 1) * Math.min(1, .3 + this.n * .2); this.rough = .8 + this.n * .22; this.f = [r.range(1.2, 2), r.range(2.4, 3.7), r() * 6, r() * 6]; this.x = -RUN * this.v0 * .72; this.y = this.track(this.x); this.vx = this.vy = 0; this.e = 0; this.ev_ = 0; this.st = 'elan'; this.from = this.t + .6; this.q = null; this.air = 0; this.on = false; this.sleep = 0; this.dist = 0;
  }
  /** L'élan, puis la table du bout, presque plate. */
  track(x) { return x > -7 ? -x * .12 : .84 + (-x - 7) * .12 + Math.max(0, -x - 7) ** 1.25 * .28; }
  /** La pente de réception, sous le bout du tremplin (y vers le haut). */
  hill(x) { const { P, K } = this; if (x < 0) return -3; const a = (SLOPE - .1) / (2 * P); if (x < P) return -2.6 - .1 * x - a * x * x; const p = -2.6 - .1 * P - a * P * P, e = K * 1.16; if (x < e) return p - SLOPE * (x - P); const u = Math.min(46, x - e); return p - SLOPE * (e - P) - SLOPE * (u - u * u / 92); }
  /** Pousser : une seule fois, et au plus près du bord. */
  down() { this.on = true; if (this.st !== 'elan' || this.q !== null || this.t < this.from) return; const left = this.from + RUN - this.t; if (left > .9) return; this.q = clamp(1 - Math.max(0, left - .05) / WIN, 0, 1); this.at = this.t; this.ev.push(['sfx', 'swish', { vol: .7, rate: 1.2 }, 'click']); }
  up() { this.on = false; }
  step(dt) {
    const t = this.t += dt; if (this.st === 'fini') return; if (this.st === 'pose') { this.x += this.vx * dt; this.vx *= Math.exp(-dt * 1.1); this.y = this.hill(this.x); if (t - this.from > SLIDE) this.next(); return; }
    if (this.st === 'elan') { const u = clamp((t - this.from) / RUN, 0, 1), x0 = -RUN * this.v0 * .72; this.x = x0 * (1 - u * (.44 + .56 * u)); this.y = this.track(this.x); if (u < 1) return; const q = this.q ?? 0; this.st = 'vol'; this.off = t; this.x = 0; this.vx = this.v0; this.vy = -1.2 + q * 3.4; this.e = .1; this.ev_ = 0; if (q > .85) this.ev.push(['say', 'Pile au bord', 50, 34, 5], ['note', 12, .8]); else if (this.q === null) this.ev.push(['say', 'Pas de poussée', 50, 34]); return; }
    const q = t - this.off, [a, b, p, s] = this.f, gust = (Math.sin(q * a + p) + Math.sin(q * b + s) * .8) * this.rough; this.ev_ += ((this.on ? 5.2 : -5.2) + this.e * 2.6 + gust * 2.1) * dt; this.ev_ *= Math.exp(-dt * 1.5); this.e += this.ev_ * dt; if (Math.abs(this.e) > OVER) { this.e = clamp(this.e, -OVER, OVER); this.ev_ *= .5; this.sleep += dt; }
    const v = this.vx * this.vx, k = Math.max(0, 1 - this.e * this.e * .85); this.vy += (-9.8 + v * .0084 * k * (1 + this.wind * .16)) * dt; this.vx -= v * (.0012 + .0044 * Math.min(1, this.e * this.e)) * dt; this.x += this.vx * dt; this.y += this.vy * dt; if (this.y <= this.hill(this.x) && this.x > 2) this.touch();
  }
  touch() {
    const d = Math.round(this.x), bad = Math.abs(this.e) > .92, fine = Math.abs(this.e) < GOOD; this.y = this.hill(this.x); this.st = 'pose'; this.from = this.t; this.dist = d; this.fell = bad; this.marks.push(d); this.vx *= bad ? .3 : .62; this.add(bad ? Math.round(d * .6) : d + (fine ? 15 : 0), 50, 52); this.ev.push(['say', bad ? 'Chute' : fine ? `${d} m, bien posé` : `${d} m`, 50, 36, bad ? 1 : fine ? 5 : 0], ['sfx', bad ? 'crash' : 'place', { vol: .7 }, 'heavy'], ['snow', bad ? 26 : 12]); if (bad) this.ev.push(['shake', 10]); else if (d > this.K) this.ev.push(['note', 14, .9]);
  }
  auto() {
    const { rb, lv, t } = this; if (this.st === 'elan') { if (this.n !== this.pn) { this.pn = this.n; this.when = this.from + RUN - .06 - (1 - lv) * .42 * rb() - .05 * rb(); } if (t > this.when && this.q === null) this.down(); return; } if (this.st !== 'vol') { this.on = false; return; } if (t < (this.think ?? 0)) return; this.think = t + .05 + (1 - lv) * .2 * rb(); this.on = this.e + this.ev_ * (.18 + lv * .2) + (rb() - .5) * (1 - lv) * .9 < 0;
  }
  look() { const X = 50, l = []; for (let i = 0; i < 6; i++) l.push(10 + i * 16, 146 - (this.marks[i] ?? 0) * .7, this.marks[i] ? 5 : 1.5, this.marks[i] ? 5 : 0); if (this.st === 'vol') l.push(X, clamp(26 - this.vy * 2, 12, 50), 8, 8); return l; }
}
class SautView extends Stand {
  init() { this.flakes = []; this.cam = null; const r = rng(mix(this.g.seed, 7603)); this.far = Array.from({ length: 9 }, (_, i) => [i * 24 + r.range(-6, 6), r.range(16, 34)]); this.firs = Array.from({ length: 70 }, (_, i) => [-60 + i * 4.6 + r.range(-1.6, 1.6), r.range(2.6, 5), r() < .5 ? 1 : 0]); this.warm = r.int(3); }
  ev([k, n]) { if (k === 'snow') for (let i = 0; i < n; i++) this.flakes.push({ x: this.s.x, y: this.s.y + .4, vx: this.s.vx * .7 + (Math.random() - .5) * 10, vy: 2 + Math.random() * 8, t: this.s.t, r: .5 + Math.random() * 1.1 }); }
  world(c, s, t, dt) {
    const dark = T.dark, sky = dark ? ['#1A2130', '#221F30', '#17252C'][this.warm] : ['#D3E3EC', '#EBDDDD', '#D9E6E6'][this.warm], snow = dark ? '#C4CEDB' : '#FFFFFF', hue = dark ? '#8593A6' : '#C9D6E0', u = 2.15, fly = s.st === 'fini' ? { x: 0, y: 0 } : s, want = [fly.x + (s.st === 'elan' ? 5 : 7), fly.y - (s.st === 'elan' ? 7 : 9)]; if (!this.cam || Math.hypot(want[0] - this.cam[0], want[1] - this.cam[1]) > 40) this.cam = want; const k = Math.min(1, dt * 9); this.cam[0] += (want[0] - this.cam[0]) * k; this.cam[1] += (want[1] - this.cam[1]) * k;
    const X = x => 50 + (x - this.cam[0]) * u, Y = y => 68 - (y - this.cam[1]) * u; c.fillStyle = sky; c.fillRect(0, 0, 100, H); c.fillStyle = dark ? '#262F40' : shade(sky.length > 6 ? sky : '#D3E3EC', -.07); for (const [x, h] of this.far) { const a = ((x - this.cam[0] * .22) % 216 + 216) % 216 - 50, b = 84 + this.cam[1] * .12; c.beginPath(); c.moveTo(a - h, b + 40); c.lineTo(a - h, b + 16); c.lineTo(a, b - h); c.lineTo(a + h, b + 16); c.lineTo(a + h, b + 40); c.fill(); } c.fillRect(0, 98 + this.cam[1] * .12, 100, H);
    if (s.st === 'fini') { box(c, 14, 40, 72, 14 + s.marks.length * 11, 5, T.panel); s.marks.forEach((m, i) => { text(c, `${i + 1}`, 24, 52 + i * 11, 6, T.sub, { w: 600 }); box(c, 31, 49.5 + i * 11, 30 * Math.min(1, m / 150), 5, 2, COL[SLOT[this.g.id]]); text(c, `${m} m`, 81, 52 + i * 11, 6, T.ink, { w: 700, al: 'right' }); }); return; }
    // La pente, ses sapins, et une ligne tous les dix mètres
    const x0 = this.cam[0] - 28, x1 = this.cam[0] + 28; for (const [x, h, z] of this.firs) { if (x < x0 - 4 || x > x1 + 4 || x > -4 && x < 5) continue; const y = x < 0 ? s.hill(2) - 6 : s.hill(x) + .8, a = X(x), b = Y(y), f = h * u; c.fillStyle = z ? dark ? '#47566A' : '#9DB2C0' : dark ? '#3C495B' : '#AEC0CC'; for (const i of [0, 1, 2]) { c.beginPath(); c.moveTo(a, b - f * (1.25 - i * .3)); c.lineTo(a - f * (.2 + i * .09), b - f * (.72 - i * .3)); c.lineTo(a + f * (.2 + i * .09), b - f * (.72 - i * .3)); c.fill(); } }
    c.fillStyle = snow; c.beginPath(); c.moveTo(X(0), H + 5); for (let x = Math.max(0, x0); x <= Math.max(1, x1); x += 1) c.lineTo(X(x), Y(s.hill(x))); c.lineTo(X(Math.max(1, x1)), H + 5); c.fill(); for (let m = 20; m <= s.K * 1.5; m += 10) { if (m < x0 || m > x1) continue; const big = m === s.K, y = s.hill(m); line(c, big ? COL[1] : hue, big ? 1.5 : .6, [X(m), Y(y) + .6], [X(m) - 3.4, Y(y) + 8]); if (m % 20 === 0 || big) text(c, m, X(m) - 5, Y(y) + 13, 5, big ? COL[1] : dark ? '#5C6A7E' : '#8A9AA8', { w: 700 }); }
    const best = Math.max(0, ...s.marks); if (best && best > x0 && best < x1) { const a = X(best), b = Y(s.hill(best)); line(c, dark ? '#fff' : '#16181D', .7, [a, b], [a, b - 9]); c.fillStyle = COL[SLOT[this.g.id]]; c.beginPath(); c.moveTo(a, b - 9); c.lineTo(a + 6, b - 7); c.lineTo(a, b - 5); c.fill(); }
    // Le tremplin
    if (x0 < 1) { const g = dark ? '#5A6678' : '#8C98A6'; for (let x = -4; x > x0 - 3; x -= 8) line(c, g, 1.2, [X(x), Y(s.track(x)) + 1], [X(x), H + 4]); c.beginPath(); for (let x = Math.max(-RUN * s.v0 * .72 - 6, x0 - 2); x <= 0; x += .8) c.lineTo(X(x), Y(s.track(x))); c.lineTo(X(0), Y(0)); c.lineTo(X(0), Y(0) + 4); for (let x = 0; x > Math.max(-RUN * s.v0 * .72 - 7, x0 - 3); x -= .8) c.lineTo(X(x), Y(s.track(x)) + 4); c.fillStyle = g; c.fill(); c.strokeStyle = snow; c.lineWidth = 1.5; c.beginPath(); for (let x = Math.max(-RUN * s.v0 * .72 - 6, x0 - 2); x <= .4; x += .8) c.lineTo(X(x), Y(s.track(x))); c.stroke(); box(c, X(-WIN * s.v0 * .98), Y(.75) - .2, X(0) - X(-WIN * s.v0 * .98), 2, .8, COL[3]); box(c, X(-3), Y(.2) - .4, X(0) - X(-3), 2.2, .8, '#8DB52B'); }
    // Le sauteur : un bloc penché sur deux skis
    const a = s.st === 'vol' ? .1 + s.e * .85 : 0, th = s.st === 'elan' ? Math.atan(s.track(s.x) - s.track(s.x + 1)) : s.st === 'pose' ? Math.atan(s.hill(s.x) - s.hill(s.x + 1)) : clamp(-s.vy / s.vx, -.3, .5), low = s.st === 'elan' && s.q === null ? .8 : 1, spin = s.st === 'pose' && s.fell ? (s.t - s.from) * 7 * Math.exp(-(s.t - s.from) * 2) + .4 : 0; c.save(); c.translate(X(s.x), Y(s.y) - .5); c.rotate(th + spin); line(c, dark ? '#fff' : '#16181D', 1.1, [-6.4, 0], [6.6, 0], [8, -1.2]); c.rotate(a); box(c, -2.3, -3.6, 1.8, 3.4, .6, shade(COL[SLOT[this.g.id]], -.35)); box(c, .5, -3.6, 1.8, 3.4, .6, shade(COL[SLOT[this.g.id]], -.35)); c.save(); c.scale(1, low); this.bl(c, -4.3, -11.6, 8.6, SLOT[this.g.id]); eyes(c, .9, -7.6, 1.5, 1, s.st === 'vol' ? .4 : 0, s.st === 'pose' && s.fell); c.restore(); c.restore();
    this.flakes = this.flakes.filter(p => s.t - p.t < .8); for (const p of this.flakes) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 16 * dt; c.globalAlpha = 1 - (s.t - p.t) / .8; dot(c, X(p.x), Y(p.y), p.r, snow); c.globalAlpha = 1; }
    if (s.st === 'elan') { const left = s.from + RUN - s.t; if (s.q === null && left < 1.1 && left > 0) { c.strokeStyle = T.ink; c.lineWidth = 1.6; c.beginPath(); c.arc(X(0), Y(0) - 13, 5 + left * 11, 0, 7); c.stroke(); dot(c, X(0), Y(0) - 13, 5, left < WIN ? '#8DB52B' : T.sub); } text(c, `${s.K} m`, 94, 13, 8, T.ink, { w: 800, al: 'right' }); }
    // L'équilibre : l'aiguille dans le vert
    if (s.st === 'vol') { const R = 27, y = 148, z = v => -Math.PI / 2 + v / OVER * 1.02; c.lineCap = 'butt'; c.lineWidth = 6; for (const [f, g, q] of [[-OVER, OVER, dark ? '#3A4456' : '#BFCBD6'], [-.92, .92, COL[3]], [-GOOD, GOOD, '#8DB52B']]) { c.strokeStyle = q; c.beginPath(); c.arc(50, y, R, z(f), z(g)); c.stroke(); } const n = z(s.e); line(c, dark ? '#fff' : '#16181D', 2, [50 + Math.cos(n) * (R - 11), y + Math.sin(n) * (R - 11)], [50 + Math.cos(n) * (R + 5), y + Math.sin(n) * (R + 5)]); text(c, `${Math.max(0, Math.round(s.x))} m`, 50, 13, 10, T.ink, { w: 800 }); }
    s.marks.forEach((m, i) => dot(c, 7 + i * 5, 7, 1.7, COL[SLOT[this.g.id]])); for (let i = s.marks.length; i < JUMPS; i++) dot(c, 7 + i * 5, 7, 1.7, dark ? '#3A4456' : '#BFCBD6');
  }
  after(c, t) { const g = this.g, s = this.s; if (!g.live() || t < .2 || s.n > 0) return; const m = s.st === 'elan' && s.q === null ? 'Touche au bout du tremplin' : s.st === 'vol' ? 'Appuie, relâche : garde l\'aiguille dans le vert' : ''; if (m) text(c, m, g.W / 2, this.F.y + this.F.h * (s.st === 'vol' ? .22 : .25), 17, T.ink, { w: 700, max: g.W - 30 }); }
}
export const saut = stand({
  id: 'saut', name: 'Le tremplin', secs: 60, rule: 'Touche au bout du tremplin pour bondir, puis garde l\'équilibre en l\'air.', trio: true,
  how: 'Six sauts, six tremplins différents. Plus tu pousses près du bord, plus tu montes. En l\'air, appuyer penche en avant, relâcher penche en arrière : l\'aiguille dans le vert porte bien plus loin. Chaque mètre vaut un point, bien se poser en ajoute quinze, et une chute en fait perdre presque la moitié.',
  art: P('M1.5 4L13.5 11.500V22H1.500Z', 'G') + L('M1.5 4L10 10.200L14 11.2', 'W', 1.6) + L('M11.5 8.600L21.5 6.2', 'K', 1.7) + '<g transform="rotate(24 17 4.5)">' + Q(13.8, .8, 6.2, 'R') + '</g>' + P('M13.5 17.500L22.5 22H13.500Z', 'W'), demo: booth(Saut, SautView, { seed: 4, from: 1.6, secs: 7, top: 26, zoom: 1.02, left: 1 }),
}, Saut, SautView);
export { Saut };
