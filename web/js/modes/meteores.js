// La pluie de météores : on touche le ciel, la fusée part, et une explosion en entraîne une autre.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 150, SOL = 138, GUN = [50, 130], FAST = 250, LAST = .8, AMMO = 3, LOAD = .5, REPAIR = 9, SITES = [11, 28, 72, 89], hyp = Math.hypot, TAU = Math.PI * 2;
class Sky extends Play {
  constructor(seed) {
    super(seed, 7741); this.H = H; const { r } = this; this.m = []; this.shots = []; this.booms = []; this.ammo = AMMO; this.fill = 0; this.next = .5; this.no = 0; this.sat = null; this.satAt = 12 + r() * 14; this.city = SITES.map(x => ({ x, dead: -9, up: true, l: Array.from({ length: 3 }, (_, i) => ({ x: (i - 1) * 4.7, h: 7 + r() * 12, c: 1 + r.int(7), k: r.int(9) })) })); this.stars = Array.from({ length: 26 }, () => [r() * 100, r() * 110, .3 + r() * .5]);
  }
  /** Un caillou vise une maison, ou le canon ; de temps en temps il est gros et se casse en trois. */
  spawn(r = this.r) { const t = this.t, x = 6 + r() * 88, to = r.pick([...SITES, 50]) + (r() - .5) * 8, big = r() < clamp((t - 14) / 120, 0, .22), v = lerp(15, 30, clamp(t / 65, 0, 1)) * (.8 + r() * .5) * (big ? .8 : 1), d = hyp(to - x, SOL + 6), k = r.int(3); return { id: ++this.no, x, y: -6, u: (to - x) / d * v, v: (SOL + 6) / d * v, r: big ? 5.4 : 2.7 + r() * .9, big, cut: 42 + r() * 28, a: r() * TAU, k, tail: [] }; }
  recv() { for (let i = 0; i < 3; i++) { const m = this.spawn(this.rand ??= Object.assign(() => this.rb(), { int: n => Math.floor(this.rb() * n), pick: l => l[Math.floor(this.rb() * l.length)] })); m.y -= i * 9; m.red = true; this.m.push(m); } this.ev.push(['say', 'Averse !', 50, 30]); }
  down(x, y) { if (this.ammo < 1) { this.ev.push(['sfx', 'tick', { vol: .4, rate: .6 }]); this.dry = this.t; return; } this.ammo--; const Y = clamp(y, 26, SOL - 14); this.shots.push({ x: GUN[0], y: GUN[1] - 6, X: clamp(x, 0, 100), Y, a: Math.atan2(Y - GUN[1], x - GUN[0]) }); this.aim = Math.atan2(Y - GUN[1], x - GUN[0]); this.kick = this.t; this.ev.push(['sfx', 'swish', { vol: .5, rate: 1.3 }, 'click']); }
  blow(x, y, R, ch, col) { this.booms.push({ x, y, R, ch, t: this.t, col }); }
  size(b) { const u = (this.t - b.t) / LAST; return u < 0 || u > 1 ? 0 : b.R * (u < .3 ? ease.out(u / .3) : 1 - ease.io((u - .3) / .7) * .9); }
  step(dt) {
    const t = this.t += dt; if (t > this.next) { this.next = t + lerp(1, .42, clamp(t / 60, 0, 1)) * (.5 + this.r()); const n = t > 6 && this.r() < .22 ? 3 : 1, x = 12 + this.r() * 76; for (let i = 0; i < n; i++) { const m = this.spawn(); if (n > 1) { m.x = x + (i - 1) * 9; m.y -= i % 2 * 6; m.u *= .5; m.big = false; m.r = Math.min(m.r, 3.4); } this.m.push(m); } } if (this.ammo < AMMO && (this.fill += dt) > LOAD) { this.fill = 0; this.ammo++; }
    if (!this.sat && t > this.satAt) { this.satAt = t + 15 + this.r() * 12; const d = this.r() < .5 ? 1 : -1; this.sat = { x: 50 - d * 58, y: 14 + this.r() * 22, d }; } if (this.sat) { this.sat.x += this.sat.d * 21 * dt; if (Math.abs(this.sat.x - 50) > 60) this.sat = null; }
    this.shots = this.shots.filter(s => { const d = hyp(s.X - s.x, s.Y - s.y), v = FAST * dt; if (d <= v) { this.blow(s.X, s.Y, 13.5, 0, 3); this.ev.push(['sfx', 'boom', { vol: .3, rate: 1.5 }]); return false; } s.x += (s.X - s.x) / d * v; s.y += (s.Y - s.y) / d * v; return true; });
    for (const e of this.city) if (!e.up && t - e.dead > REPAIR) { e.up = true; e.born = t; this.ev.push(['sfx', 'place', { vol: .4 }]); }
    const live = this.booms = this.booms.filter(b => t - b.t < LAST), add = []; this.m = this.m.filter(m => {
      m.x += m.u * dt; m.y += m.v * dt; m.a += dt * 2; if (t - (m.tt ?? 0) > .05) { m.tt = t; m.tail.push([m.x, m.y]); if (m.tail.length > 9) m.tail.shift(); }
      const b = m.y > 10 && live.find(b => hyp(b.x - m.x, b.y - m.y) < this.size(b) + m.r * .6); if (b) { const n = b.ch + 1, v = Math.min(5, n) + (m.big ? 2 : 0); this.add(v, m.x, m.y); this.blow(m.x, m.y, (m.big ? 13 : 10) * Math.max(.55, 1.05 - n * .1), n, 1 + (n + 1) % 7); this.ev.push(['note', Math.min(15, 2 + n * 2), .7], ['burst', 3, m.x, m.y, 7, 220, 7]); if (n >= 2) this.ev.push(['shake', 2 + n]); if (n === 4 && t > (this.sentAt ?? 0)) this.sentAt = t + 9, this.ev.push(['send', 1], ['sfx', 'done', { vol: .5 }]); return false; }
      if (m.big && m.y > m.cut) { for (const k of [-1, 0, 1]) add.push({ ...m, id: ++this.no, big: false, r: 2.9, u: m.u + k * 9, v: m.v * (1.15 - Math.abs(k) * .08), tail: [] }); this.ev.push(['sfx', 'slice', { vol: .5 }]); return false; }
      if (m.y < SOL - 3) return true; this.blow(m.x, SOL - 2, 7, 0, 1); const e = this.city.find(e => e.up && Math.abs(e.x - m.x) < 9); if (e) { e.up = false; e.dead = t; this.combo = 0; this.add(-3, e.x, SOL - 16); this.ev.push(['sfx', 'crash', { vol: .7 }, 'fall'], ['shake', 14]); } else if (Math.abs(m.x - 50) < 7) { this.stun = t + 1.1; this.ev.push(['hurt', 1.1]); } else this.ev.push(['sfx', 'hit', { vol: .3 }]); return false;
    }); this.m.push(...add); if (this.sat) { const b = live.find(b => hyp(b.x - this.sat.x, b.y - this.sat.y) < this.size(b) + 5); if (b) { this.add(6, this.sat.x, this.sat.y); this.blow(this.sat.x, this.sat.y, 17, b.ch + 1, 5); this.ev.push(['sfx', 'win', { vol: .4 }], ['burst', 3, this.sat.x, this.sat.y, 18, 340, 9]); this.sat = null; } }
  }
  /** Le robot tire un peu devant, là où il y en a plusieurs. */
  auto() {
    const { t, rb, lv } = this; if (t < (this.wt ?? 1) || this.ammo < 1 || this.shots.length && lv < .8) return; const at = m => { const k = hyp(m.x - 50, m.y - 124) / FAST + .16; return [m.x + m.u * k, m.y + m.v * k]; }, l = this.m.filter(m => m.y > 24 && m.y < SOL - 18 && !this.shots.some(s => hyp(s.X - m.x, s.Y - m.y) < 15) && !this.booms.some(b => t - b.t < .4 && hyp(b.x - m.x, b.y - m.y) < b.R + 4)); this.wt = t + lerp(.8, .24, lv) * (.6 + rb() * .8); let best = null, top = 0;
    for (const m of l) { const p = at(m), v = m.y / 40 + l.filter(o => { const q = at(o); return hyp(q[0] - p[0], q[1] - p[1]) < 15; }).length * 1.5; if (v > top) { top = v; best = p; } } if (this.sat && rb() < lv * .4) best = [this.sat.x + this.sat.d * 21 * (hyp(this.sat.x - 50, this.sat.y - 124) / FAST + .16), this.sat.y]; if (best && (top > 2.2 || this.ammo > 1)) { const e = (1 - lv) * 14 + 3; this.down(best[0] + (rb() - .5) * e * 2, best[1] + (rb() - .5) * e * 2); }
  }
  look() { return [...this.m.flatMap(m => [m.x, Math.max(0, m.y), m.r + 1.6, m.red ? 1 : 7]), ...this.booms.flatMap(b => [b.x, b.y, this.size(b), 3]), ...this.city.flatMap(e => e.up ? [e.x, SOL - 5, 6, 2] : [])]; }
}
class SkyView extends Stand {
  world(c, s) {
    const t = s.t, D = T.dark; for (const [x, y, r] of s.stars) dot(c, x, y, r, T.line);
    c.fillStyle = D ? '#2A2F38' : '#D3D8E0'; c.fillRect(0, SOL, 100, H - SOL); c.fillStyle = D ? '#363C47' : '#BEC5CF'; c.fillRect(0, SOL, 100, 1.4);
    for (const e of s.city) { const k = e.up ? e.born ? ease.back(clamp((t - e.born) / .45, 0, 1)) : 1 : 0; if (k > 0) for (const b of e.l) { const h = b.h * k, x = e.x + b.x - 2.2; box(c, x, SOL - h, 4.4, h + 1, 1, COL[b.c]); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (h > 5 + i * 4 && (b.k + i * 2 + j) % 3) box(c, x + .8 + j * 1.7, SOL - h + 1.5 + i * 3.6, 1.1, 1.7, .3, 'rgba(255,255,255,.8)'); } else { const u = clamp((t - e.dead) / REPAIR, 0, 1); for (let i = 0; i < 5; i++) box(c, e.x - 7 + i * 3, SOL - 1.4 - i * 7 % 3, 2.4, 3, .6, T.sub); box(c, e.x - 6, SOL + 4.5, 12, 1.8, .9, T.line); box(c, e.x - 6, SOL + 4.5, 12 * u, 1.8, .9, T.sub); } }
    for (const m of s.m) { const col = m.red ? COL[1] : [COL[7], '#8D6B55', COL[8]][m.k]; if (m.tail.length > 1) { const l = m.tail; for (let i = 1; i < l.length; i++) { c.globalAlpha = i / l.length * .4; line(c, m.red ? COL[1] : COL[3], m.r * 1.5 * i / l.length, l[i - 1], l[i]); } c.globalAlpha = 1; } c.save(); c.translate(m.x, m.y); c.rotate(m.a); const z = m.r * 1.8; box(c, -z / 2, -z / 2, z, z, z * .3, shade(col, -.2)); box(c, -z / 2 + z * .1, -z / 2 + z * .1, z * .7, z * .7, z * .24, col); dot(c, -z * .06, z * .02, z * .11, shade(col, -.28)); c.restore(); }
    if (s.sat) { const { x, y, d } = s.sat; c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2) * .15 + d * .2); for (const k of [-1, 1]) { box(c, k * 6.4 - 3.4, -2.2, 6.8, 4.4, .8, COL[2]); line(c, '#fff', .35, [k * 6.4, -2], [k * 6.4, 2]); } box(c, -2.7, -3, 5.4, 6, 1.4, COL[3]); dot(c, 0, 0, 1.3, '#fff'); c.restore(); }
    for (const b of s.booms) { const R = s.size(b); if (R <= 0) continue; const u = (t - b.t) / LAST; c.globalAlpha = .3; dot(c, b.x, b.y, R, COL[b.ch ? b.col : 3]); c.globalAlpha = .85 * (1 - u * .5); dot(c, b.x, b.y, R * .72, b.ch ? COL[b.col] : COL[3]); dot(c, b.x, b.y, R * .4, '#fff'); c.globalAlpha = 1; }
    for (const p of s.shots) { line(c, T.sub, .8, [p.x - Math.cos(p.a) * 9, p.y - Math.sin(p.a) * 9], [p.x, p.y]); c.save(); c.translate(p.x, p.y); c.rotate(p.a); box(c, -3, -1.4, 6, 2.8, 1.3, COL[1]); c.restore(); line(c, T.sub, .6, [p.X - 2, p.Y], [p.X + 2, p.Y]); line(c, T.sub, .6, [p.X, p.Y - 2], [p.X, p.Y + 2]); }
    const a = s.aim ?? -Math.PI / 2, k = clamp(1 - (t - (s.kick ?? -9)) * 6, 0, 1); c.save(); c.translate(50, SOL - 4); c.rotate(a); box(c, 2 - k * 3, -2.4, 10, 4.8, 1.6, T.ink); c.restore(); c.fillStyle = T.ink; c.beginPath(); c.arc(50, SOL, 7.4, Math.PI, 0); c.fill(); const dry = t - (s.dry ?? -9) < .25; for (let i = 0; i < AMMO; i++) { const on = i < s.ammo, x = 50 + (i - 1) * 5.4 + (dry ? Math.sin(t * 60) * .6 : 0); box(c, x - 1.9, SOL + 3.4, 3.8, 5.6, 1.4, on ? COL[1] : T.line); if (i === s.ammo) box(c, x - 1.9, SOL + 9 - 5.6 * s.fill / LOAD, 3.8, 5.6 * s.fill / LOAD, 1.4, T.sub); }
  }
  after(c, t) { const g = this.g; if (g.live() && t > .3 && t < 8 && !this.s.score) text(c, 'Touche le ciel, un peu devant eux', g.W / 2, this.F.y + 26, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const meteores = stand({
  id: 'meteores', name: 'Les météores', secs: 70, trio: true, rule: 'Touche le ciel : la fusée y explose. Une explosion en allume une autre.',
  how: 'Trois fusées, qui se rechargent vite. Vise un peu devant. Le premier météore vaut un point, celui que son explosion attrape en vaut deux, et ainsi de suite. Une chaîne de quatre envoie une averse à un autre. Une maison détruite coûte trois points et met un moment à se reconstruire. Les gros se cassent en trois, le satellite en vaut six.',
  art: O(16.5, 7.5, 5, 'G') + O(15.2, 6.4, 1.3, 'W') + L('M20 3L22.5 1M21.5 7L23.5 6', 'Y', 1.6) + Q(2, 13, 5, 'B', 1) + Q(2, 17, 5, 'B', 1) + Q(8, 16, 5, 'R', 1) + Q(8, 17, 5, 'R', 1) + L('M9 12L13 9', 'Y', 2),
  demo: booth(Sky, SkyView, { seed: 8, from: 30, secs: 8, top: 0, zoom: .667, left: -25 }),
}, Sky, SkyView);
export { Sky };
