// Le verre : on trace un trait, l'eau suit la pente. Peu d'encre, donc il faut parfois lui faire faire un saut.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { p as P, l as L, o as O } from '../core/art.js';

const H = 150, G = 105, R = 1.75, DROPS = 44, NEED = 26, STEP = 1 / 60, FLOOR = 146, hyp = Math.hypot;
/** Le point du segment le plus proche. */
const foot = (x, y, [a, b, c, d]) => { const u = c - a, v = d - b, k = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1), 0, 1); return [a + u * k, b + v * k]; };
class Verre extends Play {
  constructor(seed) { super(seed, 7621); this.H = H; this.n = -1; this.made = 0; this.fresh(); }
  /** Un robinet, un verre, des planches entre les deux. Le dernier essai rejoue le même verre. */
  fresh() {
    const { r } = this, n = ++this.n, side = r() < .5 ? 1 : -1, near = n < 1, X = v => 50 + side * v; this.tap = { x: X(near ? -14 : r.range(-36, -14)), y: 15 }; this.cup = { x: X(near ? 18 : r.range(8, 34)), y: r.range(near ? 126 : 104, 132), w: Math.max(8.4, 11.5 - n * .25), h: 21 }; this.side = side; this.walls = [];
    const add = (x, y, w, a) => this.walls.push([x - Math.cos(a) * w, y - Math.sin(a) * w, x + Math.cos(a) * w, y + Math.sin(a) * w]), { tap, cup } = this, k = n < 2 ? 0 : r.int(n < 5 ? 3 : 4);
    if (k === 1) add((tap.x + cup.x) / 2, r.range(58, 72), r.range(7, 11), side * r.range(-.35, .1)); if (k === 2) add(tap.x, r.range(62, 80), 9, side * r.range(-.5, -.25)); if (k === 3) { add(tap.x + side * 4, 66, 8, side * r.range(.2, .4)); add(cup.x - side * 13, cup.y - 24, 5, Math.PI / 2); }
    this.dry = n > 2 && r() < .45 ? [r.range(.35, .6), r.range(8, 13)] : null; if (this.dry) { this.walls = []; const y = lerp(tap.y + 24, cup.y - cup.h, this.dry[0]); this.dry = [y - this.dry[1] / 2, y + this.dry[1] / 2]; } const d = hyp(cup.x - tap.x, 0); this.ink = Math.max(26, d * lerp(1.45, .95, Math.min(1, n / 8)) + (this.dry ? 17 : 8)); this.tries = 0; this.again();
  }
  again() { this.path = []; this.left = this.ink; this.drops = []; this.st = 'trace'; this.from = this.t; this.sent = 0; this.acc = 0; this.full = 0; this.plan = null; this.tries++; }
  recv() { this.murk = this.t + 5; this.ev.push(['say', 'Goutte à goutte', 50, 60]); }
  ok(x, y) { const { cup } = this; return x > 3 && x < 97 && y > 26 && y < FLOOR - 2 && !(this.dry && y > this.dry[0] && y < this.dry[1]) && !(Math.abs(x - cup.x) < cup.w + 2 && y > cup.y - cup.h - 1); }
  down(x, y) { if (this.st !== 'trace' || this.path.length) return; if (!this.ok(x, y)) { this.ev.push(['sfx', 'bad', { vol: .3 }]); return; } this.pen = true; this.path = [[x, y]]; }
  move(x, y) {
    if (!this.pen || this.left <= 0) return; let [a, b] = this.path.at(-1), d = hyp(x - a, y - b); if (d < 1.6) return; const n = Math.ceil(d / 1.6), u = (x - a) / d, v = (y - b) / d; for (let i = 0; i < n; i++) { const s = Math.min(1.6, d - i * 1.6, this.left); if (s < .05) break; a += u * s; b += v * s; if (!this.ok(a, b)) break; this.path.push([a, b]); this.left -= s; if (this.left <= .05) { this.left = 0; this.ev.push(['sfx', 'tick', { vol: .6 }, 'click']); break; } }
  }
  up() { if (!this.pen) return; this.pen = false; if (this.path.length < 4) { this.path = []; this.left = this.ink; return; } this.pour(); }
  pour() { const p = this.path; this.lines = []; for (let i = 1; i < p.length; i++) this.lines.push([...p[i - 1], ...p[i]]); const { cup } = this, w = cup.w, q = w * .82; this.solid = [...this.walls, [cup.x - w, cup.y - cup.h, cup.x - q, cup.y], [cup.x + w, cup.y - cup.h, cup.x + q, cup.y], [cup.x - q, cup.y, cup.x + q, cup.y]]; this.st = 'coule'; this.from = this.t; this.ev.push(['sfx', 'swish', { vol: .5, rate: .8 }]); }
  inside(d) { const { cup } = this; return Math.abs(d.x - cup.x) < cup.w && d.y > cup.y - cup.h - 1 && d.y < cup.y + 1; }
  /** L'eau : des gouttes rondes qui se poussent et glissent sur les traits. */
  flow(h) {
    const l = this.drops, S = this.lines, W = this.solid; if (this.sent < DROPS && this.t > this.from + .25 + this.sent * .062) { const q = this.sent++; l.push({ x: this.tap.x + ((q * 37 % 9) / 9 - .5) * 1.6, y: this.tap.y + 5, vx: 0, vy: 50 }); }
    for (const d of l) { d.vy += G * h; d.v0 = hyp(d.vx, d.vy); d.ox = d.x; d.oy = d.y; d.x += d.vx * h; d.y += d.vy * h; }
    for (let q = 0; q < 2; q++) {
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], x = b.x - a.x, y = b.y - a.y; if (x > R * 2 || x < -R * 2 || y > R * 2 || y < -R * 2) continue; const e = hyp(x, y) || .01; if (e >= R * 2) continue; const k = (R * 2 - e) / e * .36; a.x -= x * k; a.y -= y * k; b.x += x * k; b.y += y * k; }
      for (const d of l) { for (const s of S) this.push(d, s, .35); for (const s of W) this.push(d, s, .5); if (d.y > FLOOR - R) d.y = FLOOR - R; if (d.x < -3 || d.x > 103) d.dead ??= this.t - 1.2; }
    }
    for (const d of l) { d.vx = (d.x - d.ox) / h; d.vy = (d.y - d.oy) / h; const v = hyp(d.vx, d.vy), m = d.v0 + 5, k = v > m ? m / v : .998; d.vx *= k; d.vy *= k; if (d.y > FLOOR - R - .2) { d.vx *= .8; d.dead ??= this.t; } } this.drops = l.filter(d => !d.dead || this.t < d.dead + 1.4);
  }
  push(d, s, w) { const [x, y] = foot(d.x, d.y, s), [X, Y] = foot(d.ox, d.oy, s), a = d.x - x, b = d.y - y, e = hyp(a, b), m = R + w; if (e >= m) return; const A = d.ox - X, B = d.oy - Y, f = hyp(A, B) || 1, out = a * A + b * B < 0 ? -1 : 1, k = e > .01 && out > 0 ? [a / e, b / e] : [A / f, B / f]; d.x = x + k[0] * m; d.y = y + k[1] * m; }
  step(dt) {
    const t = this.t += dt; if (this.st === 'plein' || this.st === 'rate') { if (t - this.from > (this.st === 'plein' ? 1.2 : .7)) { if (this.st === 'plein' || this.tries > 2) this.fresh(); else this.again(); } } if (this.st === 'trace') return; this.acc += dt * (t < (this.murk ?? 0) ? .5 : 1); while (this.acc > STEP) { this.acc -= STEP; this.flow(STEP); }
    const n = this.drops.filter(d => this.inside(d)).length; if (n > this.full && this.st === 'coule') { this.full = n; if (n % 4 === 0) this.ev.push(['note', 1 + n / 3, .5]); } if (this.st !== 'coule') return; if (n >= NEED) { this.cheer ??= t; if (t > this.cheer + .5) return this.win(); } else this.cheer = undefined; const slow = this.sent >= DROPS && this.drops.every(d => d.dead || this.inside(d) || hyp(d.vx, d.vy) < 4); if (this.sent >= DROPS && (slow || t > this.from + 6.5)) { this.st = 'rate'; this.from = t; this.combo = 0; this.ev.push(['sfx', 'bad', { vol: .5 }, 'twice']); }
  }
  win() { this.st = 'plein'; this.from = this.t; this.cheer = undefined; this.combo++; this.made++; const v = [0, 10, 6, 3][this.tries] + Math.round(5 * this.left / this.ink); this.add(v, this.cup.x, this.cup.y - 30); this.ev.push(['sfx', 'done', { vol: .7 }, 'heavy'], ['burst', 5, this.cup.x, this.cup.y - this.cup.h, 16, 320, 9], ['ring', 5, this.cup.x, this.cup.y - 10, 90]); if (this.tries === 1) this.ev.push(['send', 1]); }
  /** Un robot essaie des rampes dans sa tête, et garde celle qui tombe le mieux. */
  auto() {
    const { t, lv, rb } = this; if (this.st !== 'trace') return; this.plan ??= { at: t + lerp(3.6, 1.6, lv) + rb(), n: 0, best: null, d: 1e9 }; const p = this.plan, { tap, side } = this; if (p.n < lerp(12, 46, lv)) for (let q = 0; q < 2; q++) {
      p.n++; const y0 = lerp(32, 84, rb() * rb()), len = this.ink * lerp(.55, .98, rb()), bend = rb() * 1.1, slope = lerp(.45, 1.3, rb()), pts = []; let x = tap.x - side * lerp(3, 6, rb()), y = y0; for (let s = 0; s < len; s += 1.5) { const a = slope * (1 - s / len * bend); pts.push([x, y]); x += side * 1.5 * Math.cos(a); y += 1.5 * Math.sin(a); } if (pts.some(([X, Y]) => !this.ok(X, Y))) continue; const d = this.guess(pts); if (d < p.d) { p.d = d; p.best = pts; }
    }
    if (t < p.at || p.n < 12) return; if (!p.best) { if (p.n > 400) p.best = [[tap.x - side * 5, 40], [tap.x + side * 9, 52], [tap.x + side * 15, 60], [tap.x + side * 18, 66]]; else p.n = 0; if (!p.best) return; } const e = (1 - lv) * 2.2, l = p.best; this.plan = null; this.down(...l[0]); if (!this.pen) return; for (const [X, Y] of l.slice(1)) this.move(X, Y + (rb() - .5) * e); this.up();
  }
  /** De combien une goutte seule manquerait le milieu du verre. */
  guess(pts) { const s = Object.create(Verre.prototype), { cup } = this; Object.assign(s, { t: 0, ev: [], tap: this.tap, cup, walls: this.walls, path: pts }); s.pour(); s.sent = DROPS; const d = { x: this.tap.x, y: this.tap.y + 5, vx: 0, vy: 50 }; s.drops = [d]; let near = 60; for (let i = 0; i < 160; i++) { s.flow(STEP * 1.25); if (d.y > cup.y - cup.h - 2 && d.vy > 0) { near = Math.abs(d.x - cup.x); break; } if (i > 12 && hyp(d.vx, d.vy) < 3) return 70; } return near; }
  look() { const o = []; for (let i = 0; i < this.path.length; i += 3) o.push(...this.path[i], 1.6, 8); for (let i = 0; i < this.drops.length; i += 3) o.push(this.drops[i].x, this.drops[i].y, 2.6, 5); const { cup } = this; return [...o, cup.x - cup.w, cup.y - cup.h / 2, 2.6, 0, cup.x + cup.w, cup.y - cup.h / 2, 2.6, 0, cup.x, cup.y, 3, 0]; }
}
class VerreView extends Stand {
  world(c, s, t) {
    const dark = T.dark, ink = dark ? '#F1F3F6' : '#16181D', soft = dark ? '#2B313C' : '#D9DDE4', water = COL[5], { tap, cup } = s, k = COL[SLOT[this.g.id]]; void t; if (s.dry) { const [a, b] = s.dry; c.save(); c.beginPath(); c.rect(0, a, 100, b - a); c.clip(); c.fillStyle = soft; c.fillRect(0, a, 100, b - a); for (let x = -20; x < 110; x += 7) line(c, dark ? '#3A4250' : '#C6CCD6', 1.5, [x, b + 1], [x + (b - a) + 2, a - 1]); c.restore(); }
    box(c, -2, FLOOR, 104, 8, 0, soft); box(c, tap.x - 5, -2, 10, 10.5, 1.6, dark ? '#8B94A5' : '#5B6371'); box(c, tap.x - 6.4, 7, 12.8, 3.4, 1.4, dark ? '#A9B1BE' : '#434C5C'); box(c, tap.x - 3, 10, 6, 5.4, 1, dark ? '#8B94A5' : '#5B6371'); const on = s.st === 'coule' && s.sent < DROPS; box(c, tap.x + 5, 1, 7, 3, 1.5, COL[1]); void on;
    c.fillStyle = water; for (const d of s.drops) { c.globalAlpha = d.dead ? clamp(1 - (s.t - d.dead) / 1.4, 0, 1) : 1; c.beginPath(); c.arc(d.x, d.y, R * 1.42, 0, 7); c.fill(); } c.globalAlpha = .4; c.fillStyle = '#fff'; for (const d of s.drops) if (!d.dead) { c.beginPath(); c.arc(d.x - .6, d.y - .7, R * .36, 0, 7); c.fill(); } c.globalAlpha = 1;
    for (const [a, b, x, y] of s.walls) line(c, dark ? '#8B94A5' : '#7C8698', 3.2, [a, b], [x, y]); if (s.path.length) line(c, k, 2.5, ...s.path);
    { const w = cup.w, q = w * .82, n = s.st === 'coule' || s.st === 'plein' ? s.drops.filter(d => s.inside(d)).length : 0, happy = s.st === 'plein', hop = happy ? Math.abs(Math.sin((s.t - s.from) * 9)) * 4 * (1 - clamp((s.t - s.from) / 1.1, 0, 1)) : 0, Y = cup.y - hop, top = Y - cup.h, m = Y - cup.h * .64; c.save(); c.setLineDash([2, 1.6]); line(c, n >= NEED ? '#8DB52B' : dark ? '#6E7787' : '#A9B1BE', 1, [cup.x - w * .9, m], [cup.x + w * .9, m]); c.restore(); line(c, ink, 1.8, [cup.x - w, top], [cup.x - q, Y], [cup.x + q, Y], [cup.x + w, top]); const g = clamp(n / NEED, 0, 1), sad = s.st === 'rate'; eyes(c, cup.x, Y - cup.h * .4, 1.7, clamp((tap.x - cup.x) / 40, -1, 1) * (1 - g), -.6 + g, false); c.strokeStyle = '#16181D'; c.strokeStyle = n > NEED * .6 ? '#fff' : ink; c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); if (sad) c.arc(cup.x, Y - cup.h * .1, 2.2, Math.PI * 1.2, Math.PI * 1.8); else c.arc(cup.x, Y - cup.h * .26, lerp(1.6, 2.7, g), .25, Math.PI - .25); c.stroke(); }
    { const u = s.left / s.ink, W = 34; box(c, 7, 20.5, W, 3, 1.5, dark ? '#2B303A' : '#D5D9E0'); if (u > .02) box(c, 7, 20.5, W * u, 3, 1.5, k); c.save(); c.translate(6.4, 14.4); c.rotate(.75); box(c, -1.4, -5, 2.8, 7.4, .7, k); c.fillStyle = dark ? '#F1F3F6' : '#16181D'; c.beginPath(); c.moveTo(-1.4, 2.7); c.lineTo(1.4, 2.7); c.lineTo(0, 5.4); c.fill(); c.restore(); for (let i = 0; i < 3; i++) dot(c, 84 + i * 5, 22, 1.7, i < 4 - s.tries ? COL[SLOT[this.g.id]] : T.cell); }
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 8 && !this.s.n && this.s.st === 'trace' && !this.s.path.length) text(c, 'Trace une pente vers le verre', g.W / 2, this.F.y + this.F.h * .5, 17, T.ink, { w: 700, max: g.W - 40 }); }
}
export const verre = stand({
  id: 'verre', name: 'Le verre', secs: 90, trio: true, rule: 'Trace un trait pour que l\'eau tombe dans le verre, jusqu\'au pointillé.',
  how: 'L\'eau coule dès que tu lèves le doigt. L\'encre est comptée : si le trait ne va pas jusqu\'au verre, fais-en un tremplin. On ne peut rien tracer dans la bande hachurée. Trois essais par verre : dix points au premier, six au deuxième, trois au dernier, et jusqu\'à cinq de plus pour l\'encre gardée. Réussir du premier coup ralentit l\'eau d\'un autre.',
  art: P('M12.5 11.500H21.500L20.2 22H13.800Z', 'W') + P('M13.1 15H20.900L20.2 22H13.800Z', 'V') + P('M2.5 1.500H7.500V5.500H2.500Z', 'G') + O(5, 8, 1.3, 'V') + L('M2.5 11C6 11.5 8 9 13 9.5', 'R', 2.2), demo: booth(Verre, VerreView, { seed: 8, from: 1.5, secs: 8, top: 6, zoom: .7, left: -21 }),
}, Verre, VerreView);
export { Verre };
void ease; void shade; void O;
