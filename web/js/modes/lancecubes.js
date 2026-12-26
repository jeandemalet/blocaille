// Lance-cubes : une table, des cubes numérotés qu'on fait glisser. Deux pareils se collent, sautent, et valent le double.
import { Play, stand, clamp, lerp, T, COL, SLOT, text, rrect } from '../core/stand.js';
import { Table, filmed } from '../core/table.js';
import { Corps, Monde } from '../core/corps.js';
import { rgb, tint, tilt } from '../core/gl.js';
import { chord } from '../core/audio.js';
import { l as L, q as Q } from '../core/art.js';

const HW = 3.6, LONG = 11.4, S = .58, LINE = 2.45, START = .9, SPEED = 25, STEP = 1 / 60, H = 150, U = 12.4, G = 27, HOP = 8.6, TAU = Math.PI * 2;
/** Une couleur par nombre, du deux aux milliers. */
const HUE = ['#868C96', COL[5], COL[2], COL[6], COL[4], COL[1], COL[7], COL[3], '#8DB52B', '#16181D', COL[1], COL[2], COL[6], COL[7]], LUCK = [.24, .24, .2, .15, .1, .07], NEAR = 3, WAVE = 8, dark = n => [4, 7, 8].includes(n), RGB = HUE.map(rgb);
const wrap = a => a - Math.round(a / (Math.PI / 2)) * (Math.PI / 2);

class Slab extends Play {
  constructor(seed) {
    super(seed, 8300); this.H = H; const W = this.W = new Monde(0, 8); W.push = 3.4; this.id = 9; const wall = (id, x, y, w, h) => W.add(new Corps([[0, 0, w, h]], { x, y, id, fixed: true, fr: .04, wall: true, n: -1 })); wall(1, -HW - .6, LONG / 2, .6, LONG); wall(2, HW + .6, LONG / 2, .6, LONG); wall(3, 0, LONG + .6, HW + 2, .6); wall(4, 0, -.75, HW + 2, .6);
    this.acc = 0; this.queue = [this.pick(), this.pick()]; this.chain = 0; this.top = 0; this.due = 0; this.warn = 0; this.deal(); for (let i = 0; i < 10; i++) this.cube((i % 5 - 2) * 1.35 + (this.r() - .5) * .2, LONG - .8 - (i / 5 | 0) * 1.9 - this.r() * .5, this.pick(), { a: (this.r() - .5) * .8 });
  }
  pick() { let v = this.r(), n = 0; while (n < LUCK.length - 1 && (v -= LUCK[n]) > 0) n++; return n + 1; }
  deal() { this.hand = { n: this.queue.shift(), x: this.last ?? 0, t: this.t }; this.goal = this.hand.x; this.queue.push(this.pick()); this.plan = null; }
  cube(x, y, n, o = {}) { return this.W.add(new Corps([[0, 0, S, S]], { x, y, id: this.id++, n, fr: .22, z: 0, vz: 0, over: 0, ch: 0, hot: 0, sent: -9, u: 0, ...o })); }
  get cubes() { return this.W.l.filter(b => !b.wall); }
  recv(k) { this.due += Math.min(4, k); }
  steer(x) { this.goal = clamp(x, -HW + S + .03, HW - S - .03); }
  fire() { const h = this.hand; if (!h || this.out) return; this.last = h.x; this.cube(h.x, START, h.n, { vy: SPEED, sent: this.t }); this.W.wake(); this.hand = null; this.next = this.t + .42; this.ev.push(['tir']); }
  /** Deux pareils : un seul, le double, qui saute vers son semblable. */
  fuse(a, b) {
    const n = a.n + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; this.W.l = this.W.l.filter(e => e !== a && e !== b); let to = null, best = NEAR; for (const e of this.cubes) { if (e.n !== n || e.ghost) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < best) { best = d; to = e; } } const T1 = 2 * HOP / G, vx = to ? (to.x - x) / T1 : (this.rb() - .5) * 1.6, vy = to ? (to.y - y) / T1 : .6 + this.rb();
    this.chain = Math.max(...[a, b].map(e => e.hot > this.t ? e.ch : 0)) + 1; this.cube(x, y, n, { ch: this.chain, hot: this.t + T1 + .45, ghost: true, z: .05, vz: HOP, vx, vy, w: (this.rb() - .5) * 3, a: a.a, hop: true, dirx: vx, diry: vy }); const v = 2 ** n * Math.min(5, this.chain); this.score += v; const rec = n > this.top && n > 5; this.top = Math.max(this.top, n); this.ev.push(['colle', v, x, y, n, this.chain, rec]);
    const out = this.cubes.filter(e => !e.n && !e.ghost && Math.hypot(e.x - x, e.y - y) < 2.1); if (out.length) { this.W.l = this.W.l.filter(e => !out.includes(e)); for (const e of out) this.ev.push(['casse', e.x, e.y]); } if (n > 7) this.ev.push(['send', n - 7]); this.W.wake();
  }
  step(dt) {
    this.t += dt; const h = this.hand; if (h) h.x += (this.goal - h.x) * (1 - Math.exp(-dt * 32)); else if (this.t > this.next && !this.out) this.deal(); this.acc += dt; if (this.acc < STEP - 1e-6) return; this.acc -= STEP; const { W } = this; if (this.t > (this.wave ??= WAVE)) { this.wave += Math.max(4.5, WAVE - this.t / 24); const k = this.r.shuffle([0, 1, 2, 3, 4]); for (let i = 0; i < 4; i++) this.cube((k[i] - 2) * 1.35 + (this.r() - .5) * .2, LONG - .8 - this.r() * 2.2, this.pick(), { ghost: true, z: 6 + i * 1.3, a: (this.r() - .5) * .6, fall: true, soft: true }); this.ev.push(['vague']); }
    if (this.due && this.t > (this.rain ?? 0)) { this.due--; this.rain = this.t + .22; this.cube((this.rb() - .5) * (HW - S) * 1.9, lerp(4, LONG - .8, this.rb()), 0, { ghost: true, z: 6, vz: 0, a: this.rb() * 3, fall: true }); }
    W.step(STEP); for (const [a, b, v] of W.hits) if (v > 3) this.ev.push(['choc', v, a.wall || b.wall]);
    const by = new Map(); for (const b of W.l) by.set(b.id, b); for (const k of W.old.keys()) { const id = Math.floor(k / 16), a = by.get(Math.floor(id / 4096)), b = by.get(id % 4096); if (!a || !b || a.n < 1 || a.n !== b.n || a.ghost || b.ghost) continue; this.fuse(a, b); break; }
    let low = 0; for (const b of W.l) {
      if (b.wall) continue; if (b.ghost) { b.vz -= G * STEP; b.z += b.vz * STEP; b.u += STEP / (2 * HOP / G); b.x = clamp(b.x, -HW + S, HW - S); b.y = clamp(b.y, S, LONG - S); if (b.z <= 0) { b.z = 0; b.ghost = false; b.vx *= .25; b.vy *= .25; b.w *= .3; b.land = this.t; b.fall = b.hop = false; W.wake(); this.ev.push(['pose', b.n, b.x, b.y]); b.soft = false; } b.set(); continue; }
      const v = Math.hypot(b.vx, b.vy); if (v > 0) { const k = Math.max(0, v - (9 + v * .55) * STEP) / v; b.vx *= k; b.vy *= k; } const w = Math.abs(b.w); if (w > 0) b.w *= Math.max(0, w - (7 + w * 1.6) * STEP) / w; if (b.y0 < LINE - .15 && v < 1.2 && this.t - b.sent > .8) b.over += STEP; else b.over = Math.max(0, b.over - STEP * 3); low = Math.max(low, b.over);
    } this.warn = low; if (low > 1.7) this.spill();
  }
  /** Ça déborde : le devant de la table part, et on attend. */
  spill() { const out = this.cubes.filter(b => b.y < LONG * .62); this.W.l = this.W.l.filter(b => !out.includes(b)); this.W.wake(); this.warn = 0; this.ev.push(['deborde', out.map(b => [b.x, b.y, b.n])]); this.hurt(2.6); this.hand = null; this.next = this.stun; }
  /** Ce que rencontre un cube lancé en x. */
  ray(x) { let y = LONG - S, hit = null; for (const b of this.W.l) { if (b.wall || b.ghost || b.x1 < x - S + .04 || b.x0 > x + S - .04 || b.y < START + .6) continue; const e = b.y0 - S; if (e < y) { y = e; hit = b; } } return [y, hit]; }
  auto() {
    const h = this.hand; if (!h) return; if (!this.plan) { if (this.t < h.t + .1) return; let best = -1e9, x0 = 0; const l = this.cubes; for (let x = -HW + S; x <= HW - S; x += .24) { const [y, hit] = this.ray(x); let v = y * .32 + (this.rb() - .5) * lerp(9, .8, this.lv); if (hit?.n === h.n) v += 9 - Math.abs(hit.x - x) * 3; else if (hit) for (const e of l) if (e.n === h.n && e !== hit && Math.hypot(e.x - x, e.y - y) < 1.7) v += 3; if (hit && hit.n < h.n - 2) v -= 1; if (y < LINE + 1) v -= 8; if (v > best) { best = v; x0 = x; } } this.plan = { x: clamp(x0 + (this.rb() - .5) * lerp(.7, .08, this.lv), -HW + S + .04, HW - S - .04), at: this.t + lerp(.85, .24, this.lv) * (.6 + this.rb() * .8) }; }
    this.steer(lerp(this.goal, this.plan.x, .14)); if (this.t > this.plan.at && Math.abs(h.x - this.plan.x) < .12) this.fire();
  }
  look() { const o = []; for (const b of this.cubes) { if (o.length > 170) break; o.push(50 + b.x * U, H - 4 - b.y * U, wrap(b.a) * 57.3, b.n); } return o; }
}
const peek = (c, m, x, y, s) => { const k = s / H, w = 100 * k, X = x + (s - w) / 2, q = S * U * k; c.save(); rrect(c, X, y, w, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); c.fillStyle = COL[1]; c.fillRect(X, y + (H - 4 - LINE * U) * k, w, 1.2); if (m) for (let i = 1; i < m.length; i += 4) { c.save(); c.translate(X + m[i] * k, y + m[i + 1] * k); c.rotate(-m[i + 2] / 57.3); c.fillStyle = m[i + 3] === 9 && T.dark ? '#E9ECF1' : HUE[m[i + 3]] ?? HUE[0]; c.fillRect(-q, -q, q * 2, q * 2); c.restore(); } c.restore(); };

const STONE = () => rgb(T.dark ? '#596070' : '#A9AFBA');
class Desk extends Table {
  corners() { return [[-HW - .5, 0, 1.75], [HW + .5, 0, 1.75], [-HW - .5, .7, -LONG - .5], [HW + .5, .7, -LONG - .5]]; }
  px(x, y) { const v = this.sc.vp ? this.sc.spot((x - 50) / U, .9, -(H - 4 - y) / U) : { x: this.g.W / 2, y: this.g.H / 2 }; return { x: v.x, y: v.y }; }
  at(x, y, z = 1.2) { return this.sc.vp ? this.sc.spot(x, z, -y) : { x: this.g.W / 2, y: this.g.H / 2 }; }
  aim(p) { if (!this.sc.vp) return; const a = this.sc.spot(0, .6, -START), b = this.sc.spot(1, .6, -START); this.s.steer((p.x - a.x) / (b.x - a.x)); }
  down(p) { if (this.f !== undefined && this.f !== null || !this.g.live()) return; this.f = p.id; this.used = true; this.aim(p); } move(p) { if (this.f === p.id) this.aim(p); } up(p) { if (this.f !== p.id) return; this.f = null; this.aim(p); if (this.s.hand && !this.s.out) { this.s.hand.x = this.s.goal; this.s.fire(); } } cancel() { this.f = null; }
  key(e) { const s = this.s; if (e.key === 'ArrowLeft') s.steer(s.goal - .4); else if (e.key === 'ArrowRight') s.steer(s.goal + .4); else if (e.key === ' ') s.fire(); }
  spray(x, y, z, col, n, v) { super.spray(x, y, -z, col, n, v); }
  feel(e) {
    const { g } = this, [k, a, b, y, n, chain, rec] = e; if (k === 'vague') { g.sfx('swish', { vol: .35, rate: .7 }); } else if (k === 'tir') { g.sfx('swish', { vol: .4, rate: 1.1 }); g.buzz('click'); } else if (k === 'choc') { if (this.soon('clac', 45)) g.sfx('hit', { vol: clamp(a / 40, .1, .5), rate: b ? .8 : 1.15 }); }
    else if (k === 'colle') { const p = this.at(b, y, 1.6); g.note(Math.min(16, n + chain * 2 - 2), { vol: .75 }); g.buzz(chain > 2 ? 'heavy' : 'click'); g.gain(a, p.x, p.y, { size: 20 + Math.min(18, n * 2), color: n === 9 ? T.ink : HUE[n] }); this.spray(b, .6, y, RGB[n], 6 + n, 3.5 + n * .2); if (chain > 1) chord(chain - 1, Math.min(6, chain + 2), .5); if (chain > 2 && this.soon('mot', 420)) { g.fx.text(g.W / 2, g.area.y + g.area.h * .12, `Chaîne ×${Math.min(5, chain)}`, { size: 22 + chain * 2 }); } if (rec) { g.sfx('flag', { vol: .7 }); g.fx.ring(p.x, p.y, 90, SLOT[g.id]); g.fx.shake(6); } }
    else if (k === 'pose') { if (!a) { g.sfx('drop', { vol: .7, rate: .7 }); g.fx.shake(5); g.buzz('click'); this.spray(b, .2, y, STONE(), 7, 3); } else g.sfx('place', { vol: .35 }); } else if (k === 'casse') { g.sfx('crash', { vol: .45, rate: 1.2 }); this.spray(a, .5, b, STONE(), 14, 5); }
    else if (k === 'deborde') { for (const [x, Y, m] of a) this.spray(x, .5, Y, RGB[m] ?? STONE(), 5, 6); const p = this.at(0, 5); g.fx.text(p.x, p.y, 'Ça déborde', { size: 30, color: COL[1] }); } else super.feel(e);
  }
  /** Un cube, dressé sur sa base ou en plein saut. */
  put(x, z, y, n, a, { s = 1, spin = null, dim = 1 } = {}) { const { sc } = this, w = S * 2 * s, col = n ? n === 9 && T.dark ? [.86, .88, .92] : RGB[n] : STONE(); let q = null, X = x, Z = z, Y = -y; if (spin) { q = tilt(spin[0], spin[1], spin[2], a); const k = w / 2; X -= 2 * (q[0] * q[1] - q[3] * q[2]) * k; Z += k - (1 - 2 * (q[0] * q[0] + q[2] * q[2])) * k; Y -= 2 * (q[1] * q[2] + q[3] * q[0]) * k; } sc.put('box', X, Z, Y, w, w, w, col, { b: n ? .11 * s : .05, yaw: a, q, a: dim, pat: n > 9 ? 2 : 0 }); if (!n) sc.put('box', X, Z + w * .3, Y, w * 1.03, w * .1, w * 1.03, tint(col, -.3), { b: .01, yaw: a, q }); }
  label(c, x, z, y, n, a, s = 1) { if (!n) return; const { sc } = this, k = .02 * s, q = wrap(a), p = sc.spot(x, z, -y), u = sc.spot(x + Math.cos(q) * .5, z, -y - Math.sin(q) * .5), v = sc.spot(x + Math.sin(q) * .5, z, -y + Math.cos(q) * .5), t = String(2 ** n); c.save(); c.transform((u.x - p.x) * 2 * k, (u.y - p.y) * 2 * k, (v.x - p.x) * 2 * k, (v.y - p.y) * 2 * k, p.x, p.y); text(c, t, 0, 1, [40, 36, 27, 21, 17][t.length - 1], n === 9 && T.dark ? '#16181D' : dark(n) ? '#16181D' : '#fff', { w: 800 }); c.restore(); }
  decor(c, s, t, dt) {
    const { g, sc } = this, D = T.dark, now = performance.now(), wood = D ? rgb('#2A2F37') : [1.2, 1.21, 1.24], rail = rgb(D ? '#4A515D' : '#B4BAC4'), my = rgb(COL[SLOT[g.id]]), hot = clamp(s.warn / 1.7, 0, 1), blink = hot > .15 && now % 300 < 150;
    sc.put('box', 0, -.4, -LONG / 2 + .35, HW * 2 + .9, .4, LONG + 1.7, wood, { b: .1 }); for (const d of [-1, 1]) sc.put('box', d * (HW + .24), -.4, -LONG / 2 + .35, .44, .95, LONG + 1.7, rail, { b: .1 }); sc.put('box', 0, -.4, -LONG - .24, HW * 2 + .92, .95, .44, rail, { b: .1 }); sc.put('box', 0, -.02, -LINE, HW * 2, .05, .12 + hot * .1, rgb(COL[1]), { b: .01, a: blink ? .5 : 1, pat: 5 }); sc.put('box', 0, -.02, -LINE / 2 + .55, HW * 2, .03, LINE + 1.1, D ? tint(rgb(COL[1]), -.72) : [1.2, 1.02, .98], { b: 0 });
    const h = s.hand, tags = []; if (h && !s.out) { const [y, hit] = s.ray(h.x), same = hit?.n === h.n, col = RGB[h.n]; if (g.live() || this.demo) for (let q = START + 1.1; q < y + S; q += .62) sc.put('box', h.x, -.01, -q, .16, .04, .34, tint(col, D ? -.1 : .25), { b: .01, a: same ? 1 : .55 }); const k = Math.min(1, (s.t - h.t) / .14); this.put(h.x, (1 - k) * .3, START, h.n, 0, { s: .6 + .4 * k }); if (k === 1) tags.push([h.x, S * 2, START, h.n, 0]); }
    { const n = s.queue[0]; this.put(HW - .42, -.02, -.72, n, 0, { s: .62 }); tags.push([HW - .42, S * 1.24, -.72, n, 0, .62]); }
    const up = []; for (const b of s.cubes) { const land = b.land ? clamp((s.t - b.land) / .16, 0, 1) : 1; if (b.ghost) { const l = Math.hypot(b.dirx ?? 0, b.diry ?? 0) || 1, spin = b.soft ? [.6, .4, b.z * .16] : b.fall ? [.6, .4, b.z * .5] : [-(b.diry ?? 1) / l, -(b.dirx ?? 0) / l, clamp(b.u, 0, 1) * TAU]; this.put(b.x, b.z, b.y, b.n, wrap(b.a), { spin }); up.push(b); } else { this.put(b.x, 0, b.y, b.n, b.a, { s: 1 + Math.sin(land * Math.PI) * .09 }); tags.push([b.x, S * 2, b.y, b.n, b.a]); } }
    this.crumbs(dt); this.tags = tags; this.above = up;
  }
  over(c, s, t) {
    const { sc } = this, hide = this.above.map(b => sc.spot(b.x, b.z + S, -b.y)), r = sc.spot(1, 0, -6).x - sc.spot(0, 0, -6).x; for (const q of this.tags) { const p = sc.spot(q[0], q[1], -q[2]); if (!hide.some(e => Math.hypot(e.x - p.x, e.y - p.y) < r * .95)) this.label(c, ...q); }
    if (!this.demo && !this.used && !this.pilot && t > .6 && t < 8 && s.hand) { const p = this.at(Math.sin(performance.now() / 420) * 1.7, START - .1, .2); this.hand(c, p.x, p.y + 4); }
  }
}
export const lancecubes = stand({
  id: 'lancecubes', name: 'Lance-cubes', secs: 90, cat: 'blocs', trio: true, wide: true, peek, rule: 'Glisse pour viser, lâche pour lancer. Deux cubes pareils n\'en font qu\'un, qui vaut le double.',
  how: 'Le cube qui naît saute vers son semblable s\'il y en a un : une chaîne multiplie les points, jusqu\'à cinq fois. À partir de 256, une pierre tombe chez un autre, et une fusion juste à côté la casse. Si un cube reste sur la bande rouge, ça déborde : le devant de ta table part et tu attends.',
  art: Q(12, 8, 9, 'Y', 2) + L('M12 5.500V10.500M9.800 8H14.200', 'K', 2) + L('M12 21.500V15M9 17.700L12 14.700L15 17.700', 'R', 2.400),
}, Slab, Desk);
lancecubes.demo = filmed(Slab, Desk, { seed: 12, from: 14, secs: 7 });
export { Slab };
