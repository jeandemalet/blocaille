// Les gobelets : une balle, une table, des gobelets au bout. On lance d'un coup de doigt, et chaque gobelet touché s'en va.
import { Play, stand, clamp, lerp, T, COL, SLOT, text } from '../core/stand.js';
import { Table, filmed } from '../core/table.js';
import { rgb, tint, tilt } from '../core/gl.js';
import { p as P, o as O, l as L } from '../core/art.js';

const HW = 2.35, LONG = 9.7, CH = 1.02, R = .47, RB = .35, BR = .175, G = 21, Y0 = .62, Z0 = .55, H = 150, U = 13.6, FAR = 7, TAU = Math.PI * 2, hyp = Math.hypot;
/** Les dispositions : [x, z, doré] autour du centre, et la façon de bouger. */
const row = (n, z, g) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 1, z, g === i]), RACKS = [
  { l: [...row(4, 1.3), ...row(3, .43), ...row(2, -.43), ...row(1, -1.3)] },
  { l: [...Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU) * 1.25, Math.sin(i / 6 * TAU) * 1.25]), [0, 0, true]], spin: .55 },
  { l: [...row(4, 1.1), ...row(4, -.2)], slide: 1 },
  { l: [...row(1, 1.75), ...row(2, .88), ...row(3, 0, 1), ...row(2, -.88), ...row(1, -1.75)] },
  { l: [...row(3, 1.2), ...row(3, .1), ...row(3, -1, 1)], slide: 2 },
  { l: [[-1.3, 0, true], [0, 0], [1.3, 0, true], [0, 1.2], [0, -1.2]], spin: -.8 },
  { l: [[-1.7, 1.4], [-1.7, .3], [-1.7, -.8], [1.7, 1.4], [1.7, .3], [1.7, -.8], [0, .3, true]], slide: 3 },
];
class Pong extends Play {
  constructor(seed) { super(seed, 8400); this.H = H; this.B = []; this.n = 0; this.hot = 0; this.ready = 0; this.sway = -9; this.x = 0; this.bag = []; this.set(); }
  set() { if (!this.bag.length) this.bag = this.n ? this.r.shuffle(RACKS.map((_, i) => i)) : [0, ...this.r.shuffle([1, 2, 3, 4, 5, 6])]; const k = RACKS[this.bag.shift()]; this.rack = k; this.from = this.t; this.room = Math.max(.2, HW - R - Math.max(...k.l.map(e => k.spin ? hyp(e[0], e[1]) : Math.abs(e[0]))) - [0, .72, .95, 0][k.slide ?? 0]); this.pace = 1 + Math.min(.8, this.n * .12); this.n++; this.cups = k.l.map(([x, z, g], i) => ({ x, z, g: !!g, i, row: z, born: this.t + i * .045, hit: 0 })); this.ev.push(['pile']); }
  recv() { if (this.t > this.sway) this.swayed = this.t; this.sway = this.t + 5; }
  /** Où est un gobelet à l'instant t. */
  pos(c, t = this.t) { const k = this.rack, q = (t - this.from) * this.pace; let { x, z } = c; if (k.spin) { const a = k.spin * q, C = Math.cos(a), S = Math.sin(a); [x, z] = [x * C - z * S, x * S + z * C]; } if (k.slide === 1) x += Math.sin(q * 1.5) * .72 * (c.row > .5 ? 1 : -1); else if (k.slide === 2) x += Math.sin(q * 1.35 + c.row * 1.4) * .95; else if (k.slide === 3 && c.x) z += Math.sin(q * 1.2) * .8 * Math.sign(c.x); if (t < this.sway) { const q = Math.min(1, (this.sway - t) * 2, (t - this.swayed) * 3); x += Math.sin(t * 3.4) * q * this.room; z += Math.sin(t * 2.3) * q * .5; } return [x, FAR + z]; }
  get alive() { return this.cups.filter(c => !c.hit); }
  time(z) { return .6 + z * .031; }
  /** Vers un point de la table : la main aide un peu si un gobelet est tout près. */
  shoot(X, Z, help = 1) {
    if (this.t < this.ready || this.out) return false; Z = clamp(Z, 2.4, 12); const D = this.time(Z - Z0); let best = null, d0 = 1.15; for (const c of this.alive) { const [x, z] = this.pos(c, this.t + D), dx = X - x, dz = Z - z, d = hyp(dx / .62, dz / 1.05); if (d < d0) { d0 = d; best = [dx, dz]; } } if (best && help) { X -= best[0] * .45; Z -= best[1] * .74; }
    this.B.push({ x: this.x, y: Y0, z: Z0, vx: (X - this.x) / D, vz: (Z - Z0) / D, vy: (CH - Y0) / D + G * D / 2, t: this.t, n: 0, hot: this.hot > 2, a: this.rb() * 6 }); this.mark = [X, Z, this.t + D]; this.ready = this.t + .36; this.x = this.r.range(-1.25, 1.25); this.ev.push(['jet']); return true;
  }
  miss(b) { if (b.dead) return; b.dead = true; if (this.hot > 2) this.ev.push(['froid']); this.hot = 0; }
  score_(b, c) {
    const [x, z] = this.pos(c); c.hit = this.t; b.in = c; b.end = this.t; this.hot++; const v = (c.g ? 3 : 1) * (b.n ? 2 : 1) * (b.hot ? 2 : 1); this.add(v, 50 + x * U, H - 4 - z * U - 12); this.ev.push(['dedans', x, z, c.g, b.n, this.hot]); if (this.hot === 3) this.ev.push(['feu']); if (this.hot % 5 === 3) this.ev.push(['send', 1]);
    if (!this.cups.some(e => !e.hit)) { this.add(5, 50, 60); this.ev.push(['vide']); this.next = this.t + .75; }
  }
  step(dt) {
    this.t += dt; if (this.next && this.t > this.next) { this.next = 0; this.set(); }
    for (const b of this.B) {
      if (b.in) continue; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const on = Math.abs(b.x) < HW + .05 && b.z > -.2 && b.z < LONG; if (b.y < BR && b.vy < 0 && on && b.y > -.3) { b.y = BR; b.vy *= -.8; b.vx *= .93; b.vz *= .9; b.n++; this.ev.push(['rebond', b.x, b.z, b.n]); if (b.n > 2) this.miss(b); } if (b.y < -.4) this.miss(b);
      if (b.y > CH + BR + .1) continue; for (const c of this.cups) {
        if (c.hit || c.born + .3 > this.t) continue; const [x, z] = this.pos(c), dx = b.x - x, dz = b.z - z, d = hyp(dx, dz); if (d > R + BR) continue; const k = d || 1, ux = dx / k, uz = dz / k; if (b.y < CH - .02 && d < R - .06) { this.score_(b, c); break; }
        const ex = d - R, ey = b.y - CH, l = hyp(ex, ey); if (ey > -.05 && l < BR) { const nx = ex / (l || 1), ny = ey / (l || 1), vr = b.vx * ux + b.vz * uz, vn = vr * nx + b.vy * ny; if (vn < 0) { const j = -1.5 * vn; b.vx += ux * nx * j; b.vz += uz * nx * j; b.vy += ny * j; const q = BR - l + .002; b.x += ux * nx * q; b.z += uz * nx * q; b.y += ny * q; this.ev.push(['bord', b.x, b.z]); } } else if (b.y < CH && d >= R - .06) { const w = lerp(RB, R, clamp(b.y / CH, 0, 1)); if (d < w + BR) { const vr = b.vx * ux + b.vz * uz; if (vr < 0) { b.vx -= ux * vr * 1.5; b.vz -= uz * vr * 1.5; this.ev.push(['paroi', b.x, b.z]); } b.x = x + ux * (w + BR); b.z = z + uz * (w + BR); } }
      }
    }
    this.B = this.B.filter(b => b.in ? this.t - b.end < .5 : b.y > -7 && this.t - b.t < 5);
  }
  auto() {
    const { t, rb, lv } = this; if (t < this.ready || t < (this.wait ??= .7)) return; const l = this.alive.filter(c => c.born + .4 < t); if (!l.length) { this.wait = t + .1; return; } const c = rb() < .4 + lv * .5 && l.find(e => e.g) || rb.pick(l), D = this.time(FAR - Z0), [x, z] = this.pos(c, t + D), e = () => rb() + rb() - 1; this.shoot(x + e() * lerp(1.7, .72, lv), z + e() * lerp(2.6, 1.15, lv)); this.wait = t + lerp(1.5, .62, lv) * (.7 + rb() * .7);
  }
  look() { const o = []; for (const c of this.cups) if (!c.hit) { const [x, z] = this.pos(c); o.push(50 + x * U, H - 4 - z * U, R * U, c.g ? 3 : 1); } for (const b of this.B) if (!b.in && b.y > 0) o.push(50 + b.x * U, H - 4 - b.z * U, 3 + b.y, b.hot ? 7 : 0); return o; }
}
const RED = rgb(COL[1]), GOLD = rgb(COL[3]), PALE = [.93, .94, .96], FIRE = [rgb(COL[7]), rgb(COL[3]), rgb(COL[1])], LIQ = rgb(COL[7]);
class Bar extends Table {
  init() { super.init(); this.trail = []; this.f = null; }
  pitch(land) { return land ? .62 : .72; }
  corners() { return [[-HW - .3, 0, .5], [HW + .3, 0, .5], [-HW - .3, CH, -LONG], [HW + .3, CH, -LONG]]; }
  px(x, y) { return this.see((x - 50) / U, 1.1, -(H - 4 - y) / U); }
  /** Du geste au point visé : la direction sur l'écran, la force selon la vitesse. */
  throw_(p) {
    const { s, g } = this, l = this.f.l, n = performance.now(), a = l.find(e => n - e[2] < 95) ?? l[0], q = Math.max(16, n - a[2]), first = l[0], dy = first[1] - p.y, dx = p.x - first[0], v = hyp(p.x - a[0], p.y - a[1]) / q * 1000 * 700 / Math.max(500, g.area.h); if (dy < 14 || v < 130) return; const Z = lerp(3.6, 10.6, clamp((Math.sqrt(v) - 15) / 38, 0, 1)), b = this.see(s.x, Y0, -Z0), e = this.see(0, CH, -Z), f = this.see(1, CH, -Z), sx = b.x + dx / dy * (b.y - e.y); if (s.shoot((sx - e.x) / (f.x - e.x), Z)) this.used = true;
  }
  down(p) { if (this.f || this.s.out) return; this.f = { id: p.id, l: [[p.x, p.y, performance.now()]], p }; } move(p) { const f = this.f; if (f?.id !== p.id) return; f.p = p; f.l.push([p.x, p.y, performance.now()]); if (f.l.length > 40) f.l.splice(1, 1); } up(p) { if (this.f?.id !== p.id) return; if (this.g.live()) this.throw_(p); this.f = null; } cancel() { this.f = null; }
  key(e) { if (e.key === ' ') { const c = this.s.alive[0]; if (c) this.s.shoot(...this.s.pos(c)); } }
  feel(e) {
    const { g } = this, [k, a, b, c, d, n] = e; if (k === 'jet') { g.sfx('swish', { vol: .4, rate: 1.25 }); g.buzz('click'); } else if (k === 'rebond') { if (this.soon('tic', 30)) g.sfx('tap', { vol: .55 / Math.max(1, c * .7), rate: 1.5 }); } else if (k === 'bord') { if (this.soon('bord', 40)) { g.sfx('tick', { vol: .7, rate: .8 }); g.buzz('tick'); } } else if (k === 'paroi') { if (this.soon('bord', 40)) g.sfx('hit', { vol: .25, rate: 1.5 }); }
    else if (k === 'dedans') { g.sfx('splash', { vol: .4, rate: 1.35 }); g.note(Math.min(16, 3 + n * 2), { vol: .75 }); g.buzz('heavy'); this.spray(a, CH, -b, c ? GOLD : LIQ, c ? 16 : 9, 2.6, .7); if (d) { const p = this.see(a, CH + 1.5, -b); g.fx.text(p.x, p.y - 22, 'Rebond ×2', { size: 20 }); } } else if (k === 'feu') { const A = g.area; g.fx.text(A.x + A.w / 2, A.y + A.h * .5, 'En feu ×2', { size: 34, color: COL[7] }); g.sfx('zap', { vol: .4 }); }
    else if (k === 'froid') g.sfx('bad', { vol: .4 }); else if (k === 'vide') { const A = g.area; g.sfx('done', { vol: .7 }); g.fx.ring(A.x + A.w / 2, A.y + A.h * .3, 120, SLOT[g.id]); g.fx.shake(6); } else if (k === 'pile') g.sfx('drop', { vol: .35, rate: 1.2 }); else super.feel(e);
  }
  ball(x, y, z, k = 1, hot = false) { const r = BR * 2 * k; this.sc.put('ball', x, y - r / 2, -z, r, r, r, hot ? [1.05, .62, .22] : T.dark ? [.95, .96, .98] : [1.15, 1.15, 1.16], { b: 0 });}
  decor(c, s, t, dt) {
    const { sc, g } = this, D = T.dark, my = rgb(COL[SLOT[g.id]]), top = D ? rgb('#2A2F37') : [1.18, 1.19, 1.22], leg = rgb(D ? '#20242B' : '#C3C8D1'), now = s.t; sc.put('box', 0, -.32, -LONG / 2, HW * 2 + .34, .28, LONG + .34, my, { b: .1 }); sc.put('box', 0, -.2, -LONG / 2, HW * 2, .2, LONG, top, { b: .04 }); sc.put('box', 0, -.01, -LONG / 2, .07, .02, LONG - .5, tint(my, D ? -.35 : .5), { b: 0 }); sc.put('box', 0, -.01, -LONG / 2 + .4, HW * 2 - .4, .02, .07, tint(my, D ? -.35 : .5), { b: 0 }); for (const i of [-1, 1]) for (const z of [-.7, -LONG + .7]) sc.put('box', i * (HW - .3), -3.4, z, .34, 3.1, .34, leg, { b: .05 });
    for (const u of s.cups) {
      const [x, z] = s.pos(u), a = u.hit ? s.t - u.hit : 0, k = clamp((now - u.born) / .3, 0, 1); if (a > .62 || k <= 0) continue; const col = u.g ? GOLD : RED, up = u.hit ? a < .18 ? 0 : (a - .18) * (a - .18) * 34 + (a - .18) * 5 : (1 - k) * (1 - k) * 4, m = u.hit ? a > .18 ? 1 - clamp((a - .4) / .2, 0, 1) : 1 : 1, sq = u.hit && a < .18 ? 1 - Math.sin(a / .18 * Math.PI) * .22 : 1, q = u.hit && a > .18 ? tilt(1, .3 * (u.i % 2 ? 1 : -1), (a - .18) * 7) : null, w = R * 2 * m * (2 - sq); if (m <= 0) continue;
      sc.put('cup', x, up, -z, w, CH * sq * m, w, col, { b: 0, q }); sc.put('well', x, up + .003, -z, w, CH * sq * m, w, D ? [.82, .84, .88] : PALE, { b: 0, q }); if (!q) sc.put('cyl', x, up + CH * .52 * sq, -z, w * .815, .03, w * .815, u.g ? tint(GOLD, .15) : LIQ, { b: 0 }); if (u.g && !u.hit) sc.put('cyl', x, up + CH * .36, -z, w * .885, CH * .2, w * .885, tint(GOLD, .55), { b: 0 });
    }
    if (s.mark && s.t > s.mark[2] && s.t < s.mark[2] + 1.6) { const [x, z, m] = s.mark, k = 1 - (s.t - m) / 1.6; if (Math.abs(x) < HW && z < LONG) sc.put('tube', x, 0, -z, .5, .02, .5, tint(my, D ? -.2 : .35), { b: 0, a: k * .8 }); }
    for (const b of s.B) { if (b.in) { const [x, z] = s.pos(b.in), a = s.t - b.end; if (a < .2) this.ball(lerp(b.x, x, a / .2), Math.max(CH * .55, CH - a * 5), lerp(b.z, z, a / .2), 1, b.hot); continue; } if (b.hot && !this.demo) this.trail.push([b.x, b.y, b.z, 0]); this.ball(b.x, b.y, b.z, 1, b.hot); }
    this.trail = this.trail.filter(o => { o[3] += dt * 3.2; if (o[3] > 1) return false; const r = BR * 1.9 * (1 - o[3]); sc.put('bead', o[0], o[1] - r / 2 + o[3] * .3, -o[2], r, r, r, FIRE[(o[3] * 3) | 0], { b: 0 }); return true; });
    if (!s.out && s.t > s.ready - .16) { const k = clamp((s.t - s.ready + .16) / .16, 0, 1), f = this.f, lift = f ? .16 : Math.abs(Math.sin(s.t * 3)) * .04; this.ball(s.x, Y0 + lift, Z0, 1.15 * k, s.hot > 2); } this.crumbs(dt);
  }
  over(c, s, t) {
    if (this.demo) return; const { g } = this, A = g.area; if (s.t < s.sway) text(c, 'Ça tangue', this.wideView ? A.x + A.w - 70 : A.x + A.w / 2, A.y + 22, 18, COL[1], { w: 800 }); if (!this.used && !this.pilot && t > .5 && t < 9) { const k = performance.now() % 1300 / 1300, b = this.see(s.x, Y0, -Z0), e = this.see(s.x * .4, CH, -FAR), m = clamp(k * 2.4, 0, 1); c.save(); if (k < .6) this.hand(c, lerp(b.x, e.x, m * .5), lerp(b.y, e.y, m * .5) + 10); c.restore(); }
  }
}
export const gobelets = stand({
  id: 'gobelets', name: 'Les gobelets', secs: 75, trio: true, wide: true, rule: 'Lance la balle d\'un coup de doigt. Plus il est vif, plus elle va loin.',
  how: 'Un point par gobelet, trois pour un doré, et le double si la balle rebondit d\'abord sur la table. Trois de suite et tu es en feu : tout compte double jusqu\'au prochain raté, et la table d\'un autre se met à tanguer. Vide la table : cinq points, et une nouvelle rangée arrive.',
  art: P('M4.500 9H19.500L17.500 21.500H6.500Z', 'R') + L('M4 9H20', 'W', 2.200) + O(12, 4.500, 2.800, 'Y'),
}, Pong, Bar);
gobelets.demo = filmed(Pong, Bar, { seed: 3, from: 2, secs: 7 });
export { Pong };
