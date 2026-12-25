// Dérapages : la voiture roule toute seule. On s'accroche au poteau du virage, on tourne autour, on lâche au bon moment.
import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { PAL, fine } from './arena.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const HW = 2.5, PI = Math.PI, wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, FLAG = 8;
/** La piste : des lignes droites et des virages, toujours vers le haut ou de côté, donc jamais sur elle-même. Cap 0 : vers le haut ; positif : vers la droite. */
class Road {
  constructor(seed) { this.r = rng(mix(seed, 9300)); this.p = []; this.x = 0; this.z = 0; this.h = 0; this.s = 0; }
  get(k) { while (this.p.length <= k) this.grow(); return this.p[k]; }
  grow() {
    const r = this.r, k = this.p.length, lv = Math.min(1, k / 26), h = this.h, l = []; for (const n of [-2, -1, 0, 1, 2]) { const d = Math.abs(n - h); if (!d || k < 4 && (d !== 2 || n % 2)) continue; const diag = n % 2 !== 0; l.push([n, d === 4 ? .5 + lv * .8 : d === 3 ? .25 + lv * .5 : d === 1 ? .35 : diag ? .5 : 1.2]); }
    let v = r() * l.reduce((a, e) => a + e[1], 0), n = l[0][0]; for (const [m, w] of l) { v -= w; n = m; if (v <= 0) break; }
    const a = h * PI / 4, b = n * PI / 4, side = Math.sign(n - h), turn = Math.abs(b - a), R = lerp(5.6, 4.5, lv) + r() * (turn > 2 ? .6 : 1.5), len = k ? (Math.abs(h) === 2 ? 6.5 + r() * 5 : 8 + r() * 7) : 15, ex = this.x + Math.sin(a) * len, ez = this.z - Math.cos(a) * len, cx = ex + Math.cos(a) * R * side, cz = ez + Math.sin(a) * R * side;
    this.p.push({ k, x: this.x, z: this.z, a, len, side, turn, R, cx, cz, s: this.s, c: 1 + r.int(7) }); this.s += len + R * turn; this.x = cx - Math.cos(b) * R * side; this.z = cz - Math.sin(b) * R * side; this.h = n;
  }
  /** Où l'on est par rapport à la ligne droite k : le long, et de côté. */
  along(k, x, z) { const p = this.get(k), dx = x - p.x, dz = z - p.z, s = Math.sin(p.a), c = Math.cos(p.a); return [dx * s - dz * c, dx * c + dz * s]; }
  /** Sur la route, à m près ? */
  on(k, x, z, m = 0) {
    for (let j = Math.max(0, k - 1); j <= k + 1; j++) { const p = this.get(j), [u, w] = this.along(j, x, z); if (u > -1 && u < p.len + .6 && Math.abs(w) < HW + m) return true; if (j > k) continue; const dx = x - p.cx, dz = z - p.cz, d = Math.hypot(dx, dz); if (Math.abs(d - p.R) < HW + m) { const t = wrap(Math.atan2(-dz * p.side, -dx * p.side) - p.a) * p.side; if (t > -.25 && t < p.turn + .25 || p.turn > 2.6 && t < p.turn + .25 - 2 * PI) return true; } } return false;
  }
}

class Car {
  constructor(seed) {
    this.road = new Road(seed); this.x = 0; this.z = -1; this.a = 0; this.v = 9; this.k = 0; this.t = 0; this.stun = 0; this.score = 0; this.run = 0; this.clean = 0; this.best = 0; this.hold = false; this.hook = false; this.r = 0; this.got = 0; this.boost = 0; this.yaw = 0; this.ev = [];
  }
  get out() { return this.t < this.stun; }
  press() { this.hold = true; if (!this.out && this.near) this.ev.push(['accroche']); }
  release() { if (!this.hold) return; this.hold = false; if (this.hook) this.free(); }
  /** Le poteau du prochain virage est-il à portée ? */
  get near() { const p = this.road.get(this.k); return Math.hypot(p.cx - this.x, p.cz - this.z) < p.R + 7; }
  free() {
    this.hook = false; const e = wrap(this.road.get(this.k + 1).a - this.a), good = Math.abs(e) < .13; if (Math.abs(e) > .62) { this.ev.push(['lache']); return; }
    if (good) { this.clean++; this.boost = 3.4; this.score++; } else this.clean = 0; this.ev.push(['sort', good, this.clean]);
  }
  crash() { this.hook = this.hold = false; this.stun = this.t + .95; this.run = this.clean = 0; this.ev.push(['choc', this.x, this.z]); }
  back() { const p = this.road.get(this.k); this.x = p.x + Math.sin(p.a) * .8; this.z = p.z - Math.cos(p.a) * .8; this.a = p.a; this.yaw = 0; this.v = 8; this.boost = 0; this.hook = false; this.got = 0; }
  step(dt) {
    const was = this.out; this.t += dt; if (this.out) return; if (was) this.back();
    const vm = 11.5 + 10.5 * (1 - Math.exp(-this.run / 13)) + this.boost; this.boost = Math.max(0, this.boost - dt * 3); this.v += (vm - this.v) * Math.min(1, dt * 1.8); const p = this.road.get(this.k);
    if (this.hold && !this.hook) { const dx = p.cx - this.x, dz = p.cz - this.z, u = dx * Math.sin(this.a) - dz * Math.cos(this.a), d = Math.hypot(dx, dz); if (u <= 0 && d < p.R + HW + .8 && !this.got) { this.hook = true; this.r = d; this.a = Math.atan2(dz * p.side, dx * p.side); this.ev.push(['tourne']); } }
    if (this.hook) { const w = this.v / this.r * dt; this.a += p.side * w; this.got += w; this.x = p.cx - Math.cos(this.a) * this.r * p.side; this.z = p.cz - Math.sin(this.a) * this.r * p.side; }
    else {
      // Bien parti, la voiture se remet d'elle-même au milieu de la ligne droite.
      const j = this.got ? this.k + 1 : this.k, axis = this.road.get(j).a, [, w] = this.road.along(j, this.x, this.z), e = wrap(axis - clamp(w * .16, -.3, .3) - this.a); if (Math.abs(wrap(axis - this.a)) < .5) this.a += clamp(e, -3.4 * dt, 3.4 * dt); this.x += Math.sin(this.a) * this.v * dt; this.z -= Math.cos(this.a) * this.v * dt;
      if (this.got) { const [u, w] = this.road.along(this.k + 1, this.x, this.z); if (u > -.4 && Math.abs(w) < HW + .3 && Math.abs(wrap(axis - this.a)) < .62) { this.k++; this.got = 0; this.run++; this.score++; this.best = Math.max(this.best, this.run); this.ev.push(['passe', this.k]); if (this.k % FLAG === 0) this.ev.push(['drapeau', this.k / FLAG]); } }
    }
    const lean = this.hook ? p.side * clamp(this.v * .032, .3, .75) : 0; this.yaw += (lean - this.yaw) * Math.min(1, dt * (this.hook ? 9 : 7)); if (!this.road.on(this.k, this.x, this.z, .3)) this.crash();
  }
}
/** Le robot : il s'accroche tôt, et lâche plus ou moins juste. */
const brain = (m, r, lv, st) => {
  if (m.out) { m.hold = false; return; } if (st.k !== m.k || m.got === 0 && !m.hook && st.done) { st.k = m.k; st.done = false; const wide = .30 * (1 - lv) + .06; st.e = (r() + r() - 1) * wide * (1 + m.v * .025); if (r() < .012 + .07 * (1 - lv)) st.e = r() < .5 ? -.75 : .8; st.far = 1 + r() * 4; }
  const p = m.road.get(m.k); if (!m.hold && !m.got && !st.done) { const [u] = m.road.along(m.k, m.x, m.z); if (u > p.len - st.far) m.press(); } else if (m.hook && m.got >= p.turn + st.e) { st.done = true; m.release(); }
};

export const derapages = {
  id: 'derapages', name: 'Dérapages', cat: 'courses', rule: 'Appuie pour t\'accrocher au poteau, relâche quand la route est droite.', secs: 75, wide: true,
  how: 'La voiture roule toute seule et accélère à chaque virage réussi. Garde le doigt appuyé pour tourner autour du poteau, et lâche pile dans l\'axe : c\'est un point de plus et un coup d\'accélérateur. Le premier à chaque arche dorée gagne trois points.',
  art: L('M4 22V14A7.500 7.500 0 0 1 19 14V22', 'G', 5.4) + O(11.500, 14.500, 2, 'K') + L('M11.500 14.500L5.500 8.500', 'K', 1.5) + Q(2.3, 4.7, 5.6, 'R', 1.5),
  server(s) { const got = new Set(); return { on(id, d) { if (d?.f && !got.has(d.f)) { got.add(d.f); s.all({ f: d.f, id }); } } }; },
  client: g => new Track(g),
  bot(b) { const m = new Car(b.seed), st = {}; let said = 0, plus = 0; return { on(f, d) { if (d?.f && d.id === b.id) plus += 3; }, tick(t) { while (m.t < t) { brain(m, b.rng, b.level, st); m.step(1 / 60); } for (const e of m.ev) if (e[0] === 'drapeau') b.send({ f: e[1] }); m.ev.length = 0; b.score(m.score + plus); if (t - said > .08) { said = t; b.cast([+t.toFixed(2), +m.x.toFixed(2), +m.z.toFixed(2), +(m.a + m.yaw).toFixed(2), m.k, m.hook ? 1 : 0]); } } }; },
};
const WHITE = rgb('#F4F5F7'), GLASS = rgb('#22262E'), GOLD = rgb('#E4AF33');
class Track {
  constructor(g) { this.g = g; this.me = new Car(g.seed); this.sc = new Scene(); this.sc.ground.R = 1e5; this.gh = {}; this.said = 0; this.bits = []; this.skid = []; this.cx = 0; this.cz = -6; this.st = {}; this.plus = 0; this.taken = {}; this.wall = new Map(); }
  close() { this.sc.close(); }
  down() { if (this.g.live()) { this.moved = true; this.me.press(); } } up() { this.me.release(); } cancel() { this.me.release(); }
  key(e) { if (e.key === ' ' || e.key === 'ArrowUp') { if (!this.me.hold) this.down(); clearTimeout(this.kt); this.kt = setTimeout(() => this.up(), e.repeat ? 90 : 520); } }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const l = this.gh[f] ??= []; l.push(d); if (l.length > 20) l.shift(); return; }
    if (d?.f) { this.taken[d.f] = d.id; if (d.id === g.id) { this.plus += 3; g.gain(3, g.W / 2, g.H * .42, { size: 40 }); g.sfx('flag', { vol: .8 }); g.buzz('heavy'); } else if (Math.abs(d.f * FLAG - this.me.k) < 12) g.sfx('pass', { vol: .4 }); }
  }
  bit(x, z, col, n, v, s) { for (let i = 0; i < n; i++) this.bits.push({ x, y: .4, z, vx: (Math.random() - .5) * v, vy: Math.random() * v * .5 + 1, vz: (Math.random() - .5) * v, t: 0, col, s: s * (.6 + Math.random() * .7) }); if (this.bits.length > 150) this.bits.splice(0, 40); }
  events() {
    const g = this.g, m = this.me; for (const [k, a, b] of m.ev) {
      if (k === 'accroche') { g.sfx('pick', { vol: .5 }); g.buzz('tick'); }
      else if (k === 'tourne') { g.sfx('swish', { vol: .45, rate: .8 }); g.buzz('click'); }
      else if (k === 'sort') { if (a) { g.note(Math.min(16, 2 + b), { vol: .7 }); g.buzz('heavy'); const p = this.sc.vp ? this.sc.spot(m.x, 1.6, m.z) : { x: g.W / 2, y: g.H / 2 }; g.gain(1, p.x, p.y - 18, { size: 22 + Math.min(12, b * 2) }); } else g.sfx('tap', { vol: .5 }); }
      else if (k === 'drapeau') { if (this.taken[a] === undefined) g.send({ f: a }); }
      else if (k === 'choc') { g.sfx('crash', { vol: .8 }); g.buzz('fall'); g.fx.shake(14); this.bit(a, b, this.col(g.id), 16, 9, .4); this.bit(a, b, GLASS, 8, 7, .3); }
    } m.ev.length = 0;
  }
  col(id) { return PAL[SLOT[id]]; }
  past(id, t) { const l = this.gh[id]; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.3); return Math.hypot(b[1] - a[1], b[2] - a[2]) > 8 ? b : [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), a[3] + wrap(b[3] - a[3]) * k, b[4], b[5]]; } return l[0]; }
  /** Une voiture : caisse, vitres, toit, quatre roues, des feux. yaw : vers la droite. */
  auto(x, z, a, col, o = {}) {
    const sc = this.sc, yaw = -a, s = Math.sin(a), c = Math.cos(a), at = (f, w) => [x + s * f + c * w, z - c * f + s * w], on = (mesh, f, y, w, sx, sy, sz, tone, e = {}) => { const [X, Z] = at(f, w); sc.put(mesh, X, y, Z, sx, sy, sz, tone, { b: .1, yaw, ...o, ...e }); };
    for (const f of [-.78, .8]) for (const w of [-.68, .68]) on('box', f, .1, w, .3, .5, .56, GLASS, { b: .12 }); on('box', 0, .28, 0, 1.36, .46, 2.6, col, { b: .2 }); on('box', -.18, .66, 0, 1.12, .42, 1.35, GLASS, { b: .16 }); on('box', -.24, .98, 0, 1, .14, 1, col, { b: .07 }); for (const w of [-.42, .42]) { on('box', 1.27, .44, w, .3, .16, .1, WHITE, { pat: 5, b: .04 }); on('box', -1.27, .46, w, .3, .14, .1, PAL[1], { pat: 5, b: .04 }); } on('box', .78, .72, 0, .3, .04, .8, WHITE, { b: .02 });
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark; if (!g.demo) fine.feel(dt); if (t > 0 && g.live()) { while (m.t < t) { if (g.demo || this.pilot) brain(m, this.rob ??= rng(5), .93, this.st); m.step(1 / 120); } this.events(); if (!g.demo) { g.score(m.score + this.plus); const n = performance.now(); if (n - this.said > 80) { this.said = n; g.cast([+t.toFixed(2), +m.x.toFixed(2), +m.z.toFixed(2), +(m.a + m.yaw).toFixed(2), m.k, m.hook ? 1 : 0]); } } }
    const tall = W / H < 1, e = 1 - Math.exp(-dt * 4.2), p = m.road.get(m.k), n = m.road.get(m.k + 1), ahead = tall ? 5 : 4, tx = m.x + Math.sin(m.a) * ahead * .8 + (n.x - m.x) * .22, tz = m.z - Math.cos(m.a) * ahead * .7 + (n.z - m.z) * .2; if (Math.hypot(tx - this.cx, tz - this.cz) > 34) { this.cx = tx; this.cz = tz; } this.cx += (tx - this.cx) * e; this.cz += (tz - this.cz) * e;
    sc.view(this.cx, 0, this.cz + (tall ? -.5 : .6), tall ? 40 : 25, 1.02, W, H, tall ? .8 : .8); sc.far = tall ? 66 : 48; sc.span = tall ? 26 : 24; sc.ground.a = rgb(D ? '#20242B' : '#DDE1E6'); sc.ground.b = rgb(D ? '#2A2F38' : '#CDD3DA'); sc.clear(); this.world(m, D, dt);
    const lit = m.out ? 0 : 1; if (lit) this.auto(m.x, m.z, m.a + m.yaw, this.col(g.id)); if (m.hold && !m.out && (m.hook || m.near && !m.got)) this.rope(p, m.x, m.z, m.hook);
    const tags = []; g.others.forEach(id => { if (!this.gh[id]?.length || g.outs.includes(id)) return; const [, x, z, a, k, h] = this.past(id, t - .13), d = Math.hypot(x - m.x, z - m.z); if (d > 40) return; this.auto(x, z, a, this.col(id), d < 3.4 ? { a: .45 } : {}); if (h) this.rope(m.road.get(k), x, z, true, .5); tags.push([id, x, z]); });
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), f = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + f); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, f);
    for (const [id, x, z] of tags) { const q = sc.spot(x, 2.6, z); if (q.y < A.y + 14 || q.y > H - 14 || q.x < 20 || q.x > W - 20) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), q.x, q.y); text(c, g.name(id), q.x, q.y, 13, g.color(id), { w: 700 }); }
    if (t > .1 && t < 9 && g.plays && m.k < 2) text(c, m.hook ? 'Relâche dans l\'axe' : 'Garde le doigt appuyé', W / 2, A.y + A.h * .93, 19, T.ink, { w: 700 });
  }
  /** La corde, du poteau à la voiture. */
  rope(p, x, z, tight, a = 1) { const dx = x - p.cx, dz = z - p.cz, d = Math.hypot(dx, dz); this.sc.put('box', (x + p.cx) / 2, 1, (z + p.cz) / 2, .13, .13, d, tight ? GOLD : T.dark ? WHITE : GLASS, { b: .04, yaw: Math.atan2(dx, dz), a, pat: tight ? 5 : 0 }); }
  /** La bordure rouge et blanche et le bitume d'un morceau de piste, calculés une fois. */
  piece(k) {
    let o = this.wall.get(k); if (o) return o; if (this.wall.size > 40) this.wall.clear(); const p = this.me.road.get(k), s = Math.sin(p.a), c = Math.cos(p.a), road = [], curb = []; road.push([p.x + s * p.len / 2, p.z - c * p.len / 2, HW * 2, p.len + .1, -p.a]);
    const n = Math.max(1, Math.round(p.len / 1.25)); for (let i = 0; i < n; i++) for (const w of [-1, 1]) { const u = (i + .5) * p.len / n; curb.push([p.x + s * u + c * w * (HW + .2), p.z - c * u + s * w * (HW + .2), p.len / n - .05, -p.a, i % 2]); }
    const N = Math.max(3, Math.round(p.turn / .1)); for (let i = 0; i < N; i++) { const a = p.a + p.side * p.turn * (i + .5) / N; road.push([p.cx - Math.cos(a) * p.R * p.side, p.cz - Math.sin(a) * p.R * p.side, HW * 2, (p.R + HW) * p.turn / N + .12, -a]); }
    for (const w of [-1, 1]) { const R = p.R + w * (HW + .2), M = Math.max(2, Math.round(R * p.turn / 1.25)); for (let i = 0; i < M; i++) { const a = p.a + p.side * p.turn * (i + .5) / M; curb.push([p.cx - Math.cos(a) * R * p.side, p.cz - Math.sin(a) * R * p.side, R * p.turn / M - (w > 0 ? .02 : .06), -a, i % 2]); } }
    // Le décor : des blocs posés là où la route ne passe pas
    const r = rng(mix(k, 77)), deco = []; for (let i = 0; i < 7; i++) { const u = r() * p.len, w = (r() < .5 ? -1 : 1) * (HW + 3 + r() * 9), x = p.x + s * u + c * w, z = p.z - c * u + s * w; let ok = true; for (let j = Math.max(0, k - 3); j <= k + 4 && ok; j++) { const q = this.me.road.get(j), [a, b] = this.me.road.along(j, x, z); if (a > -2.5 && a < q.len + 2.5 && Math.abs(b) < HW + 2 || Math.hypot(x - q.cx, z - q.cz) < q.R + HW + 1.8) ok = false; } if (ok) deco.push([x, z, 1.1 + r() * 1.5, .8 + r() * 2.6, 1 + r.int(7), r() < .3 ? 'cyl' : r() < .4 ? 'cone' : 'box', r() * PI]); }
    o = { road, curb, deco }; this.wall.set(k, o); return o;
  }
  world(m, D, dt) {
    const sc = this.sc, tar = rgb(D ? '#464C58' : '#6B7280'), edge = tint(PAL[1], D ? -.12 : 0), pale = rgb(D ? '#C6CAD2' : '#FFFFFF');
    for (let k = Math.max(0, m.k - 3); k < m.k + 7; k++) {
      const p = m.road.get(k), o = this.piece(k); for (const [x, z, w, l, yaw] of o.road) sc.put('box', x, .02, z, w, .1, l, tar, { b: .01, yaw }); for (const [x, z, l, yaw, i] of o.curb) sc.put('box', x, .02, z, .44, .3, l, i ? edge : pale, { b: .06, yaw });
      for (const [x, z, w, h, col, mesh, yaw] of o.deco) sc.put(mesh, x, 0, z, w, h, w, D ? tint(PAL[col], -.36) : tint(PAL[col], .34), { b: .14, yaw });
      const now = k === m.k && !m.got, hot = now && m.near && !m.out; sc.put('cyl', p.cx, 0, p.cz, 1.5, .3, 1.5, D ? tint(tar, .2) : pale, { b: .08 }); sc.put('cyl', p.cx, .2, p.cz, .5, 1.3, .5, hot ? GOLD : now ? WHITE : tint(tar, D ? .3 : -.2), { b: .1, pat: hot ? 5 : 0 }); if (hot) { const u = 2.1 + Math.sin(m.t * 9) * .18; sc.put('tube', p.cx, .32, p.cz, u, .1, u, GOLD, { b: .04, pat: 5 }); }
      if (k && k % FLAG === 0) { const who = this.taken[k / FLAG], col = who === undefined ? GOLD : this.col(who), s = Math.sin(p.a), c = Math.cos(p.a); for (const w of [-1, 1]) sc.put('box', p.x + c * w * (HW + .55), 0, p.z + s * w * (HW + .55), .5, 3.1, .5, col, { b: .12, yaw: -p.a }); sc.put('box', p.x, 3, p.z, HW * 2 + 1.7, .55, .6, col, { b: .14, yaw: -p.a }); for (let i = 0; i < 8; i++) sc.put('box', p.x + c * (i - 3.5) * .62, .12, p.z + s * (i - 3.5) * .62, .62, .02, .7, i % 2 ? GLASS : WHITE, { b: .01, yaw: -p.a }); }
    }
    // Traces de pneus, fumée et débris
    if (m.hook && !m.out && this.g.live()) { const a = m.a + m.yaw, s = Math.sin(a), c = Math.cos(a); for (const w of [-.6, .6]) this.skid.push([m.x - s * .9 + c * w, m.z + c * .9 + s * w, -m.a, m.t]); if (this.skid.length > 260) this.skid.splice(0, 40); if (Math.random() < dt * 26) this.bits.push({ x: m.x - s * 1.3, y: .3, z: m.z + c * 1.3, vx: 0, vy: .9, vz: 0, t: 0, col: tint(tar, .5), s: .8, puff: true }); }
    const mark = tint(tar, -.42); for (const [x, z, yaw, t] of this.skid) { const k = 1 - (m.t - t) / 5; if (k > 0) sc.put('box', x, .105, z, .26 * Math.min(1, k * 2), .03, .5, mark, { b: .01, yaw, pat: 4 }); }
    this.bits = this.bits.filter(b => (b.t += dt) < (b.puff ? .6 : .9)); for (const b of this.bits) { if (b.puff) { const u = b.t / .6, k = b.s * (.5 + u) * (1 - u * u); b.y += b.vy * dt; sc.put('ball', b.x, b.y, b.z, k, k, k, b.col, { b: 0 }); continue; } b.vy -= 20 * dt; b.x += b.vx * dt; b.y = Math.max(.1, b.y + b.vy * dt); b.z += b.vz * dt; const k = b.s * (1 - (b.t / .9) ** 3); sc.put('box', b.x, b.y, b.z, k, k, k, b.col, { b: .05, q: tilt(1, .4, b.t * 9) }); }
  }
}
const film = () => { let v = null, was = 1e9; return [7, (c, t) => { if (t < was) { v?.close(); const none = () => { }; v = new Track({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 4, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) }); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 1); }]; };
derapages.demo = film();
