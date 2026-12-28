// Le château gonflable : on saute, puis on fait la bombe. La vague qui part sous les autres les envoie en l'air, et de là-haut leur bombe à eux est encore plus grosse.
import { clamp, lerp, ease, rng, mix } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, tint, TAU, T, COL, SLOT } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo } from './cogne.js';
import { fair, ear, Show, Fast } from './tumulte.js';

const SECS = 88, G = 21, HOP = 9.4, WALL = 1.5, WAVE = 9.5, TILE = 1.55, r2 = v => Math.round(v * 100) / 100, HIGH = [[.55, 1], [2.75, 3], [5.1, 5]];
const EV = { gonfle: ['Gonflé à bloc, tout le monde saute plus haut', 5, 12], creux: ['Il se dégonfle, ça tombe vers le milieu', 6, 11], pluie: ['Pluie d\'étoiles', 3, 9], socks: ['En chaussettes, ça glisse', 2, 11] };
class Castle extends Fast {
  constructor(o) { super(o); this.waves = []; }
  /** La hauteur du sol, que chaque vague soulève en passant. */
  h(x, z) { let y = this.now === 'creux' ? -1.1 * Math.max(0, 1 - Math.hypot(x, z) / this.R) * this.sag : 0; for (const w of this.waves) { const r = (this.t - w.t) * WAVE, d = Math.hypot(x - w.x, z - w.z), e = d - r; if (e < 1.6 && e > -1.6) y += w.p * .62 * Math.exp(-e * e * 1.7) * (1 - r / w.R * .6); if (r < 1.6) y -= .5 * w.p * Math.exp(-d * d * .8) * (1 - r / 1.6); } return y; }
  get sag() { return clamp((this.t - (this.sagT ?? 0)) / 1.2, 0, 1); }
  wave(id, x, z, p) { this.waves.push({ id, x, z, p, t: this.t, R: 4.2 + p * 2.6, hit: new Set([id]) }); if (this.waves.length > 12) this.waves.shift(); }
  drive(b, dt) { const a = this.acc; if (b.air) this.acc = 12; else if (this.now === 'socks') this.acc = a * .2; super.drive(b, dt); this.acc = a; if (this.now === 'creux' && !b.air) { const d = Math.hypot(b.x, b.z) || 1; b.vx -= b.x / d * 5 * dt; b.vz -= b.z / d * 5 * dt; } }
  /** Au sol on saute, en l'air on tombe comme une pierre. */
  press(b) { b.cd = .13; if (b.air) { if (!b.slam && b.y > .35) { b.slam = true; b.top = b.y; b.vy = -24; b.vx *= .25; b.vz *= .25; this.ev.push(['dive', b]); } return; } b.run = this.t - b.land < .2 ? Math.min(3, b.run + 1) : 0; b.vy = (HOP + b.run * 1.5) * (this.now === 'gonfle' ? 1.3 : 1); b.air = true; b.y += .02; this.ev.push(['hop', b, b.run]); }
  step(dt) {
    this.t += dt; const l = this.l; this.waves = this.waves.filter(w => (this.t - w.t) * WAVE < w.R);
    for (const b of l) {
      if (b.f && !b.was && b.cd <= 0) this.press(b); b.was = b.f; b.cd -= dt; b.hot -= dt; this.drive(b, dt); b.x += b.vx * dt; b.z += b.vz * dt; const g = this.h(b.x, b.z);
      if (b.air) { b.vy -= G * dt * (b.slam ? 1.6 : 1); b.y += b.vy * dt; if (b.y <= g && b.vy < 0) { b.air = false; b.y = g; b.land = this.t; if (b.slam) { b.slam = false; this.ev.push(['slam', b, clamp(.45 + b.top * .32, .6, 2.2)]); b.vy = 5; b.air = true; b.y = g + .02; } else { this.ev.push(['land', b, -b.vy]); if (b.vy < -11) { b.vy *= -.3; b.air = true; b.y = g + .02; } else b.vy = 0; } } } else { b.y = g; b.vy = 0; }
      if (!b.air || b.y < .5) for (const w of this.waves) { const d = Math.hypot(b.x - w.x, b.z - w.z), r = (this.t - w.t) * WAVE; if (w.hit.has(b.id) || Math.abs(d - r) > .7) continue; w.hit.add(b.id); const k = 1 - d / w.R * .45, q = d || 1; if (b.safe > this.t) continue; b.vy = (8.2 + 4.2 * w.p) * k; b.air = true; b.slam = false; b.y = g + .02; const v = (4 + 4.4 * w.p) * k; b.vx = (b.x - w.x) / q * v; b.vz = (b.z - w.z) / q * v; b.by = w.id; b.byT = this.t; this.ev.push(['toss', b, w]); }
      const d = Math.hypot(b.x, b.z); if (d > this.R - b.r) { if (b.y > WALL && this.t - b.byT < 3) { if (d > this.R + .9) this.ev.push(['out', b]); } else { const x = b.x / d, z = b.z / d, v = b.vx * x + b.vz * z; if (d < this.R + .5) { b.x = x * (this.R - b.r); b.z = z * (this.R - b.r); if (v > 0) { b.vx -= x * v * 1.6; b.vz -= z * v * 1.6; if (v > 3) this.ev.push(['rim', b, v]); } } else this.ev.push(['out', b]); } }
    }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.abs(l[i].y - l[j].y) < .9) this.pair(l[i], l[j]);
  }
}
const stage = n => new Castle({ R: 7.4 + n * .55, v: 7.4, acc: 40, bump: .9, moods: ['vite'] }), FRESH = () => ({ y: 3.4, vy: 0, air: true, slam: false, run: 0, land: -9, top: 0 });

export const gonflable = solo({
  id: 'gonflable', name: 'Le château gonflable', secs: SECS, min: 2, rule: 'Saute, puis fais la bombe : la vague envoie les autres en l\'air.',
  how: 'Le bouton te fait sauter, et en l\'air il te fait tomber comme une pierre. Plus tu tombes de haut, plus la vague est forte, et elle soulève tous ceux qui ont les pieds au sol. Quelqu\'un que tu envoies par-dessus le mur te rapporte cinq points. Si on t\'a envoyé très haut, profites-en : ta bombe sera énorme. Les étoiles valent un, trois ou cinq points selon leur hauteur. Les quinze dernières secondes comptent double.',
  art: Q(2, 13, 20, 'R', 2.5).replace('height="20"', 'height="8"') + Q(1.500, 7, 5, 'B', 1.5).replace('height="5"', 'height="14"') + Q(17.500, 7, 5, 'B', 1.5).replace('height="5"', 'height="14"') + P('M1 7.500L4 2L7 7.500Z', 'Y') + P('M17 7.500L20 2L23 7.500Z', 'Y') + Q(8.700, 4, 6.6, 'O', 1.8) + O(10.800, 6.700, 1, 'W') + O(13.300, 6.700, 1, 'W') + P('M7 16.500Q9.500 13 12 16.500T17 16.500V19H7Z', 'Y'),
  demo: reel(() => gonflable, { n: 4, secs: 8, span: 13, seed: 33, from: 3 }),
  server(s, k) {
    const W = stage(s.ids.length), S = new Map(), F = fair(s, k, W, { ev: EV, gifts: ['eclair', 'bulle'], first: 7, gap: 9, start(e) { if (e === 'creux') W.sagT = W.t; } }); let no = 0, next = .6;
    const star = t => { const r = s.rng(), i = W.now === 'pluie' ? 1 + (r < .4 ? 1 : 0) : r < .4 ? 0 : r < .78 ? 1 : 2, l = F.last(); let [x, z] = W.spot(s.rng, 1.4, W.R - 1.5); if (l && s.rng() < .35) { const a = s.rng() * TAU, X = l.x + Math.cos(a) * 3, Z = l.z + Math.sin(a) * 3; if (Math.hypot(X, Z) < W.R - 1.4) { x = X; z = Z; } } S.set(++no, { x, z, y: HIGH[i][0], v: HIGH[i][1] }); s.all({ st: [no, r2(x), r2(z), i] }); };
    return F.judge({
      fresh: FRESH, more: b => [r2(b.y), r2(b.vy), b.slam ? 1 : 0],
      ev(e) { if (e[0] === 'slam') { const [, b, p] = e; W.wave(b.id, b.x, b.z, p); s.all({ wv: [b.id, r2(b.x), r2(b.z), r2(p)] }); } },
      out(b) { if (F.save(b)) { const d = Math.hypot(b.x, b.z) || 1; b.x *= (W.R - 2) / d; b.z *= (W.R - 2) / d; b.vx = b.vz = 0; b.by = null; return; } F.J.kill(b.id, W.t - b.byT < 4 ? b.by : null); },
      dead(id, by) { if (by !== null && by !== undefined && by !== id) { const v = F.pay(by, 5, id); s.all({ ko: [id, by, v] }); } },
      tick(t) { if (t > next && S.size < (W.now === 'pluie' ? 9 : 3) + s.ids.length && t < s.secs - 1.5) { next = t + (W.now === 'pluie' ? .22 : .55); star(t); } for (const [i, e] of S) for (const b of W.l) if (Math.hypot(b.x - e.x, b.z - e.z) < b.r + .65 && Math.abs(b.y + .55 - e.y) < 1.05) { S.delete(i); s.all({ sg: [i, b.id, F.pay(b.id, e.v)] }); break; } },
    });
  },
  client: (g, k) => new Bounce(g, k),
  bot(b, k) {
    const W = stage(b.ids.length), E = ear(W, EV, b), S = new Map(), Lv = b.level, r = b.rng; let press = 0, plan = 0, goal = null, till = 0; return pilot(b, k, W, (me, l, t) => {
      const y = me.y ?? 0, up = me.air ?? y > .15, near = l.map(o => ({ o, d: Math.hypot(o.x - me.x, o.z - me.z) })).sort((a, c) => a.d - c.d), prey = near.filter(e => e.d < 5.2 && (e.o.y ?? 0) < 1.1).length, wave = W.waves.find(w => { const d = Math.hypot(me.x - w.x, me.z - w.z), q = d - (W.t - w.t) * WAVE; return w.id !== b.id && d < w.R && q > 0 && q < 3.2; });
      const R = Math.hypot(me.x, me.z); if (t > till || !goal || !S.has(goal)) { till = t + .5; let top = 1e9; goal = null; for (const [i, e] of S) { const d = Math.hypot(e.x - me.x, e.z - me.z) - e.v * (e.y > 4 ? up && y > 2 ? 2 : -1.5 : 1.3) + r() * 3 * (1 - Lv); if (d < top) { top = d; goal = i; } } } const g = S.get(goal), gd = g ? Math.hypot(g.x - me.x, g.z - me.z) : 9; let a = g && gd > .35 ? Math.atan2(g.z - me.z, g.x - me.x) : null; if (near[0] && near[0].d < 7 && r() < .3 && !up) a = Math.atan2(near[0].o.z - me.z, near[0].o.x - me.x); if (up && R > W.R - 2.6) a = Math.atan2(-me.z, -me.x);
      let f = false; if (t > press) { if (up) { if ((me.vy ?? 0) < 2.5 && y > 1.2 && prey && !(g && g.y > y && gd < 1.4) && r() < .16 + Lv * .55) f = true; } else if (wave && r() < Lv * .75) f = true; else if (g && g.y > 1.5 && gd < 1.7 + r()) f = true; else if (near[0]?.d < 4.6 && r() < .12 + Lv * .22 || r() < .03) f = true; } if (f) press = t + .22 + r() * .3 * (1.2 - Lv); return [a, f];
    }, { raw: true, pace: .07 + (1 - Lv) * .1, more(o, m) { if (m.length) { o.y = m[0]; o.vy = m[1]; o.air = m[0] > .3 || Math.abs(m[1]) > 2; } }, on(d) { E.hear(d); W.t = b.t(); if (d.wv) W.wave(...d.wv); if (d.st) S.set(d.st[0], { x: d.st[1], z: d.st[2], y: HIGH[d.st[3]][0], v: HIGH[d.st[3]][1] }); if (d.sg) S.delete(d.sg[0]); } });
  },
});

const HUES = [[1, 3], [2, 5], [6, 4], [7, 3], [5, 7]], GOLD = rgb('#F2C230');
class Bounce extends Ring {
  constructor(g, k) { super(g, k, stage(g.ids.length), true); this.th.icon = 'jump'; this.show = new Show(this, EV, k); this.S = new Map(); this.sc.ground.mode = 3; this.hue = rng(mix(g.seed, 12)).pick(HUES); this.tiles = null; this.puff = {}; }
  born(b) { this.show.born(b); Object.assign(b, FRESH()); }
  moment(k, on) { if (k === 'creux' && on) this.W.sagT = this.W.t; }
  more(b, [y, vy, slam]) { const me = b.id === this.g.id, e = Math.abs(y - b.y); if (e > 2.4) { b.y = y; b.vy = vy; } else { b.y += (y - b.y) * (me ? .12 : .3); if (!me || e > .8) b.vy += (vy - b.vy) * (me ? .3 : .55); } if (b.y > .25) b.air = true; if (!me) b.slam = !!slam; }
  ev(e) {
    const { g } = this, [k, b, v] = e, me = b.id === g.id; if (k === 'hop') { g.sfx('pop', { vol: me ? .55 : .12, rate: .8 + v * .16 }); if (me) { g.buzz('tick'); if (v) g.note?.(3 + v * 2, { vol: .4 }); } }
    else if (k === 'dive') { g.sfx('swish', { vol: me ? .7 : .2, rate: 1.7 }); if (me) g.buzz('click'); } else if (k === 'slam') { this.puff[b.id] = performance.now(); if (me) { g.buzz('heavy'); g.fx.shake(4 + v * 5); } g.sfx('boom', { vol: (me ? .55 : .25) * Math.min(1.4, v), rate: 1.5 - v * .3 }); for (let i = 0; i < 6; i++) this.boom(b.x, .3, b.z, [1, 1, 1], 1, 4 + v * 2, .3); }
    else if (k === 'land') { this.puff[b.id] = performance.now(); if (me && v > 6) g.sfx('drop', { vol: .3, rate: 1.2 }); } else if (k === 'toss' && me) { g.sfx('join', { vol: .7, rate: 1.5 }); g.buzz('heavy'); g.fx.shake(6); } else if (k === 'rim' && me) g.sfx('pop', { vol: .4, rate: .6 });
  }
  hear(d, now) {
    const { g, W } = this; this.show.hear(d, now); if (d.wv) { const [id, x, z, p] = d.wv; W.wave(id, x, z, p); } if (d.st) { const [i, x, z, h] = d.st; this.S.set(i, { x, z, y: HIGH[h][0], v: HIGH[h][1], t: now }); }
    if (d.sg) { const [i, id, v] = d.sg, e = this.S.get(i); this.S.delete(i); if (e) { this.boom(e.x, e.y, e.z, GOLD, 7, 4, .2); if (id === g.id && this.sc.vp) { const p = this.sc.spot(e.x, e.y + 1, e.z); g.gain(v, p.x, p.y, { size: 20 + v * 2.4, color: COL[3] }); g.sfx('pick', { vol: .8, rate: 1 + v * .06 }); g.buzz('click'); if (v > 4) chord(4, 4, .7); } } }
    if (d.ko) { const [id, by, v] = d.ko; if (by === g.id) { g.gain(v, g.W / 2, g.area.y + g.area.h * .36, { size: 44 }); this.show.pop(`${g.name(id)} s'envole`, g.color(id), 24); chord(2, 4, .8); } }
  }
  draw(c, dt, t) {
    this.run(dt, t); const { sc, W, g } = this, w = this.view, now = performance.now(), D = T.dark, mt = Math.max(0, t), my = Math.max(0, w.y ?? 0); this.shoot(w.x * .85, w.z * .85, 13.2 + Math.min(6, my) * .5, dt, .92); sc.l.rim.n = 0; const R = W.R, [A, B] = this.hue.map(i => rgb(COL[i])), base = D ? -.22 : .12;
    // le sol en boudins, que la vague soulève
    if (!this.tiles) { this.tiles = []; const n = Math.ceil(R / TILE); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = i * TILE, z = j * TILE; if (Math.hypot(x, z) < R + .2) this.tiles.push([x, z, (i + j) & 1]); } } const ca = tint(A, D ? -.1 : .34), cb = tint(A, D ? -.24 : .2);
    for (const [x, z, o] of this.tiles) { if (!this.seen(x, z, 2)) continue; const h = W.h(x, z), k = clamp(h * .4, 0, .4); sc.put('box', x, h - 1.02, z, TILE * .995, 1, TILE * .995, tint(o ? ca : cb, k), { b: .17 }); } sc.put('cyl', 0, -2.6, 0, R * 2 + 1.2, .9, R * 2 + 1.2, tint(B, D ? -.35 : -.12), { b: .3 });
    // le mur boudiné, les tourelles
    const m = Math.round(R * 3.1); for (let i = 0; i < m; i++) { const a = (i + .5) / m * TAU, x = Math.cos(a) * (R + .42), z = Math.sin(a) * (R + .42), s = Math.sin(now / 260 + i * 1.3) * .03, q = .25 * Math.max(0, W.h(x * .93, z * .93)); if (this.seen(x, z, 2)) sc.put('box', x, -1.1 + q, z, .86, 1.95 + s, TAU * (R + .42) / m * 1.02, tint(i % 2 ? B : tint(B, .35), base), { b: .3, yaw: -a }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52, x = Math.cos(a) * (R + 1), z = Math.sin(a) * (R + 1), q = Math.sin(now / 420 + i) * .06; if (!this.seen(x, z, 4)) continue; const front = z > R * .5, H = front ? 1.3 : 3; sc.put('cyl', x, -1.2, z, 2.1, H + 1.2, 2.1, tint(A, base), { b: .3 }); sc.put('cyl', x, H * .55, z, 2.25, .4, 2.25, tint(B, base), { b: .18 }); if (!front) { sc.put('cone', x, H - .05, z, 2.3, 1.9 + q, 2.3, tint(B, base), { b: 0 }); sc.put('box', x + .42, H + 1.75 + q, z, .85, .45, .07, rgb(COL[i % 2 ? 3 : 1]), { b: .03, yaw: Math.sin(now / 300 + i) * .3 }); } else sc.put('ball', x, H - .7, z, 1.9, 1.5, 1.9, tint(B, base), { b: 0 }); }
    // les étoiles, avec leur ficelle d'ombre
    for (const e of this.S.values()) { if (!this.seen(e.x, e.z, 3)) continue; const u = ease.back(clamp((now - e.t) / 300, 0, 1)), y = e.y + Math.sin(now / 300 + e.x) * .1, s = (e.v > 4 ? 1.15 : e.v > 2 ? .95 : .74) * u, a = Math.sin(now / 420 + e.x) * .55, col = e.v > 4 ? rgb('#F08A2E') : GOLD; for (let i = 0; i < 5; i++) sc.put('cone', e.x, y, e.z, s * .56, s * .66, s * .26, col, { b: 0, pat: 5, q: spin(a, i * TAU / 5) }); sc.put('ball', e.x, y - s * .26, e.z, s * .52, s * .52, s * .3, col, { b: 0, pat: 5 }); if (e.y > 1) { sc.put('cyl', e.x, W.h(e.x, e.z) + .012, e.z, .7, .012, .7, tint(A, D ? -.5 : -.25), { b: 0 }); for (let y0 = .3; y0 < y - .6; y0 += .55) sc.put('box', e.x, y0, e.z, .06, .16, .06, tint(col, D ? -.3 : .2), { b: 0 }); } }
    this.show.floor(sc); for (const b of W.l) { const h = W.h(b.x, b.z), q = b.y - h, col = this.col(b.id), p = clamp((now - (this.puff[b.id] ?? -999)) / 240, 0, 1); if (q > .1) { const z = clamp(1.25 - q * .09, .5, 1.2); sc.put('cyl', b.x, h + .014, b.z, z, .012, z, tint(A, D ? -.62 : -.42), { b: 0 }); } hero(sc, b.x, b.y, b.z, b.dir + (b.slam ? now / 40 : 0), col, { s: 1.12, run: b.air ? 0 : Math.hypot(b.vx, b.vz) / 7, t: mt + b.id, dim: this.dim(b), squash: b.slam ? .55 : p < 1 ? Math.sin(p * Math.PI) * .7 : b.air ? -.18 : 0 }); if (b.air && !b.slam) { const put = craft(sc, b.x, b.y, b.z, b.dir, 1.12); for (const d of [-1, 1]) put('box', .05, .62 + Math.sin(now / 45 + d) * .08, d * .68, .22, .5, .22, tint(col, -.12), { b: .06 }); } if (b.slam) for (let i = 1; i < 4; i++) sc.put('box', b.x + Math.cos(i * 2.1) * .3, b.y + .9 + i * .55, b.z + Math.sin(i * 2.1) * .3, .12, .5, .12, tint(col, .5), { b: .02, pat: 5 }); this.show.worn(sc, b, 2.3); this.name(b.id, b.x, b.y + 1.95, b.z); }
    this.falls(dt, (b, y, u) => hero(sc, b.x, (b.y ?? 1) + 2 * u + y, b.z, b.dir + u * 9, this.col(b.id), { s: 1.12, t: u * 3, dim: 1 - u * .3 })); this.shards(dt); this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; for (const e of this.S.values()) { c.fillStyle = COL[e.v > 4 ? 7 : 3]; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, e.v > 4 ? 3.4 : 2.2, 0, 7); c.fill(); } this.show.dots(c, x, y, r); }); this.show.top(c, t);
  }
}
/** Un tour sur soi, puis un quart de tour dans son plan : cinq cônes autour d'un point font une étoile. */
const spin = (yaw, roll) => { const a = Math.sin(yaw / 2), b = Math.cos(yaw / 2), s = Math.sin(roll / 2), c = Math.cos(roll / 2); return [a * s, a * c, b * s, b * c]; };
