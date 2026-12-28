// Dérapages : la voiture roule toute seule. On s'accroche au poteau du virage, on tourne autour, on lâche au bon moment.
// Le côté où l'on pose le doigt choisit la file. Tous les huit virages, un nouveau quartier tiré au sort.
import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { PAL, fine } from './arena.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { de } from './aide.js';

const HW = 2.5, PI = Math.PI, wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, FLAG = 8, LANE = 1.35, LAST = 60;
/** Les quartiers : ce qui change la route et ce qu'on y trouve. */
const ZONES = { plots: 'Plots', chicane: 'Chicanes', epingle: 'Épingles', route: 'Grande route', rond: 'Ronds-points', or: 'Pluie d\'or' }, VAL = { gem: 1, or: 5 };
/** La piste : des lignes droites et des virages, toujours vers le haut ou de côté, donc jamais sur elle-même. Cap 0 : vers le haut ; positif : vers la droite. */
class Road {
  constructor(seed) { this.r = rng(mix(seed, 9300)); this.o = rng(mix(seed, 9301)); this.bag = []; this.z8 = []; this.p = []; this.x = 0; this.z = 0; this.h = 0; this.s = 0; }
  get(k) { while (this.p.length <= k) this.grow(); return this.p[k]; }
  /** Le quartier d'un virage. */
  zone(k) { const j = Math.floor(k / FLAG); while (this.z8.length <= j) { if (!this.bag.length) { this.bag = this.o.shuffle(Object.keys(ZONES)); if (this.bag.at(-1) === this.z8.at(-1)) this.bag.reverse(); } this.z8.push(this.bag.pop()); } return this.z8[j]; }
  grow() {
    const r = this.r, k = this.p.length, Z = this.zone(k), ring = Z === 'rond' && k > 2 && k % 2 === 1, calm = Z === 'rond', lv = Math.min(1, k / 26), h = this.h, l = []; for (const n of [-2, -1, 0, 1, 2]) { const d = Math.abs(n - h); if (!d || k < 4 && (d !== 2 || n % 2)) continue; const diag = n % 2 !== 0; l.push([n, d === 4 ? .5 + lv * .8 : d === 3 ? .25 + lv * .5 : d === 1 ? .35 : diag ? .5 : 1.2]); if (Z === 'epingle' && k > 3) l.at(-1)[1] *= d > 2 ? 5 : .5; }
    let v = r() * l.reduce((a, e) => a + e[1], 0), n = l[0][0]; for (const [m, w] of l) { v -= w; n = m; if (v <= 0) break; }
    const a = h * PI / 4, b = n * PI / 4, side = Math.sign(n - h), turn = Math.abs(b - a), R = lerp(5.6, 4.5, lv) + r() * (turn > 2 ? .6 : 1.5), q = r(), len = !k ? 15 : Z === 'chicane' ? 6.2 + q * 2 : Z === 'route' ? 19 + q * 8 : Z === 'plots' || calm ? 14 + q * 4 : Math.abs(h) === 2 ? 6.5 + q * 5 : 8 + q * 7, ex = this.x + Math.sin(a) * len, ez = this.z - Math.cos(a) * len, cx = ex + Math.cos(a) * R * side, cz = ez + Math.sin(a) * R * side;
    const p = { k, x: this.x, z: this.z, a, len, side, turn, R, cx, cz, s: this.s, c: 1 + r.int(7), ring, Z, o: [] }; this.p.push(p); this.deco(p); this.s += len + R * turn; this.x = cx - Math.cos(b) * R * side; this.z = cz - Math.sin(b) * R * side; this.h = n;
  }
  /** Ce qu'on trouve sur la route : des pierres à prendre, des plots, de l'huile, des turbos, un bidon rare. Autant de tirages à chaque fois. */
  deco(p) {
    const o = this.o, a = o(), b = o(), c = o(), d = o(), e = o(), f = o(), lane = i => [-1, 0, 1][Math.floor(i * 3)], s = Math.sin(p.a), C = Math.cos(p.a), put = (k, u, l) => p.o.push({ k, l, x: p.x + s * u + C * l * LANE, z: p.z - C * u + s * l * LANE, u }), arc = (k, t, l) => { const q = p.a + p.side * t, r = p.R - p.side * l * LANE; p.o.push({ k, l, t, x: p.cx - Math.cos(q) * r * p.side, z: p.cz - Math.sin(q) * r * p.side }); }, L = p.len, Z = p.Z; if (p.k < 2) return;
    // La ligne droite
    if (Z === 'plots') { const free = lane(b); for (const l of [-1, 0, 1]) if (l !== free) put('plot', L * .5, l); if (c < .6) for (let i = 0; i < 2; i++) put('gem', L * .5 + i * 1.7, free); }
    else if (Z === 'route') { const g = lane(b), h = lane((b + .34 + c * .3) % 1); put(d < .5 ? 'turbo' : 'gem', L * .22, g); put('plot', L * .5, g); for (let i = 0; i < 3; i++) put('gem', L * .5 + i * 1.7, h); if (e < .6) put('plot', L * .82, h); }
    else if (Z === 'or') for (let i = 0; i < Math.floor(L / 2.6); i++) put('gem', 1.8 + i * 2.2, lane((b + (i > 2 ? c : 0)) % 1));
    else if (a < .62) { const l = lane(b); if (c < .5) for (let i = 0; i < 3; i++) put('gem', L * .3 + i * 1.7, l); else if (c < .72) put('turbo', L * .4, l); else { put('huile', L * .45, l); if (d < .5) put('gem', L * .45, -l || 1); } }
    // Le virage : à la corde ou au large
    const l = f < .5 ? -1 : 1, n = Math.max(2, Math.floor(p.turn * p.R / 2.4)); if (p.ring) { const m = 9, D = Math.PI * 2 - .5; for (let i = 0; i < m; i++) arc('gem', p.turn + .5 + i * (D - .3) / m, i % 3 === 2 ? -l : l); }
    else if (d < (Z === 'or' ? .8 : .38)) for (let i = 0; i < Math.min(4, n); i++) arc('gem', p.turn * (i + 1) / (Math.min(4, n) + 1), l); else if (d < .52) arc('or', p.turn * .5, p.side); else if (d < .66 && p.k > 8) arc('huile', p.turn * .5, l); else if (d > .955) arc('bidon', p.turn * .5, l);
  }
  /** Où l'on est par rapport à la ligne droite k : le long, et de côté. */
  along(k, x, z) { const p = this.get(k), dx = x - p.x, dz = z - p.z, s = Math.sin(p.a), c = Math.cos(p.a); return [dx * s - dz * c, dx * c + dz * s]; }
  /** Sur la route, à m près ? */
  on(k, x, z, m = 0) {
    for (let j = Math.max(0, k - 1); j <= k + 1; j++) { const p = this.get(j), [u, w] = this.along(j, x, z); if (u > -1 && u < p.len + .6 && Math.abs(w) < HW + m) return true; if (j > k) continue; const dx = x - p.cx, dz = z - p.cz, d = Math.hypot(dx, dz); if (Math.abs(d - p.R) < HW + m) { if (p.ring) return true; const t = wrap(Math.atan2(-dz * p.side, -dx * p.side) - p.a) * p.side; if (t > -.25 && t < p.turn + .25 || p.turn > 2.6 && t < p.turn + .25 - 2 * PI) return true; } } return false;
  }
}

class Car {
  constructor(seed) {
    this.road = new Road(seed); this.x = 0; this.z = -1; this.a = 0; this.v = 9; this.k = 0; this.t = 0; this.stun = 0; this.score = 0; this.run = 0; this.clean = 0; this.best = 0; this.hold = false; this.hook = false; this.r = 0; this.got = 0; this.boost = 0; this.yaw = 0; this.ev = []; this.lane = 0; this.had = new Set(); this.tow = false; this.pull = 0; this.spin = 0;
  }
  get out() { return this.t < this.stun; }
  /** Un point compte double dans la dernière ligne droite. */
  add(v) { v *= this.t > LAST ? 2 : 1; this.score += v; return v; }
  /** Le côté du doigt choisit la file, de -1 à 1. */
  side(v) { this.lane = clamp(v, -1, 1); }
  press() { this.hold = true; if (!this.out && this.near) this.ev.push(['accroche']); }
  release() { if (!this.hold) return; this.hold = false; if (this.hook) this.free(); }
  /** Le poteau du prochain virage est-il à portée ? */
  get near() { const p = this.road.get(this.k); return Math.hypot(p.cx - this.x, p.cz - this.z) < p.R + 7; }
  free() {
    this.hook = false; const e = wrap(this.road.get(this.k + 1).a - this.a), good = Math.abs(e) < .13; if (Math.abs(e) > .62) { this.ev.push(['lache']); return; }
    let v = 0; if (good) { this.clean++; this.boost = Math.max(this.boost, 3.4); v = this.add(1); } else this.clean = 0; this.ev.push(['sort', good, this.clean, v]);
  }
  crash() { this.hook = this.hold = false; this.stun = this.t + .95; this.run >>= 1; this.clean = 0; this.ev.push(['choc', this.x, this.z]); }
  back() { const p = this.road.get(this.k); this.x = p.x + Math.sin(p.a) * .8; this.z = p.z - Math.cos(p.a) * .8; this.a = p.a; this.yaw = this.spin = 0; this.v = 8; this.boost = 0; this.hook = false; this.got = 0; }
  /** Ce qu'on touche en passant : les pierres comptent, un plot ou une flaque ralentit sans arrêter. */
  touch() {
    for (const j of [this.k, this.k + 1]) for (const e of this.road.get(j).o) {
      const dx = e.x - this.x, dz = e.z - this.z, d = dx * dx + dz * dz; if (d > (e.k === 'plot' ? 1.35 : 1.7) || this.had.has(e)) continue; this.had.add(e); if (this.had.size > 90) this.had.delete(this.had.values().next().value);
      if (VAL[e.k]) this.ev.push(['prend', e, this.add(VAL[e.k])]); else if (e.k === 'turbo') { this.boost = 6; this.ev.push(['turbo', e]); } else if (e.k === 'bidon') this.ev.push(['bidon', e]);
      else { this.v *= e.k === 'plot' ? .55 : .7; this.boost = 0; this.clean = 0; this.run = Math.floor(this.run * .75); this.spin = e.k === 'plot' ? 0 : 1; this.ev.push([e.k, e]); }
    }
  }
  /** Une flaque envoyée par un autre, deux lignes droites plus loin, dans la file du milieu ou dans la mienne. */
  spill(by) { const p = this.road.get(this.k + 2), u = p.len * .55, s = Math.sin(p.a), c = Math.cos(p.a), l = this.lane > .4 ? 1 : this.lane < -.4 ? -1 : 0; p.o.push({ k: 'huile', by, l, u, x: p.x + s * u + c * l * LANE, z: p.z - c * u + s * l * LANE }); }
  step(dt) {
    const was = this.out; this.t += dt; if (this.out) return; if (was) this.back();
    const vm = 11.5 + 10.5 * (1 - Math.exp(-this.run / 13)) + this.boost + (this.tow ? 3 : 0) + this.pull * 2.5; this.boost = Math.max(0, this.boost - dt * 3); this.spin = Math.max(0, this.spin - dt * 1.4); this.v += (vm - this.v) * Math.min(1, dt * 1.8); const p = this.road.get(this.k);
    if (this.hold && !this.hook) { const dx = p.cx - this.x, dz = p.cz - this.z, u = dx * Math.sin(this.a) - dz * Math.cos(this.a), d = Math.hypot(dx, dz); if (u <= 0 && d < p.R + HW + .8 && !this.got) { this.hook = true; this.r = d; this.a = Math.atan2(dz * p.side, dx * p.side); this.ev.push(['tourne']); } }
    if (this.hook) { const w = this.v / this.r * dt; this.a += p.side * w; this.got += w; this.r += (p.R - p.side * this.lane * LANE - this.r) * Math.min(1, dt * 3); this.x = p.cx - Math.cos(this.a) * this.r * p.side; this.z = p.cz - Math.sin(this.a) * this.r * p.side; }
    else {
      // Bien parti, la voiture se remet d'elle-même dans sa file.
      const j = this.got ? this.k + 1 : this.k, axis = this.road.get(j).a, [, w] = this.road.along(j, this.x, this.z), e = wrap(axis - clamp((w - this.lane * LANE) * .24, -.36, .36) - this.a); if (Math.abs(wrap(axis - this.a)) < .5) this.a += clamp(e, -3.4 * dt, 3.4 * dt); this.x += Math.sin(this.a) * this.v * dt; this.z -= Math.cos(this.a) * this.v * dt;
      if (this.got) { const [u, w] = this.road.along(this.k + 1, this.x, this.z); if (u > -.4 && Math.abs(w) < HW + .3 && Math.abs(wrap(axis - this.a)) < .62) { this.k++; this.got = 0; this.run++; this.add(1); this.best = Math.max(this.best, this.run); this.ev.push(['passe', this.k]); if (this.k % FLAG === 0) this.ev.push(['drapeau', this.k / FLAG]); } }
    }
    const lean = this.hook ? p.side * clamp(this.v * .032, .3, .75) : 0; this.yaw += (lean - this.yaw) * Math.min(1, dt * (this.hook ? 9 : 7)); this.touch(); if (!this.road.on(this.k, this.x, this.z, .3)) this.crash();
  }
}
/** La file la plus payante, sur cette ligne droite et dans son virage. */
const best = (m, r, lv) => { const p = m.road.get(m.k), W = { gem: 1, or: 5, turbo: 1.6, bidon: 2, plot: -4, huile: -3 }; let b = 0, v = -99; for (const l of [0, 1, -1]) { let q = l ? 0 : .1; for (const e of p.o) if (!m.had.has(e) && Math.abs(e.l - l) < .6 && !(p.ring && e.t !== undefined)) q += W[e.k]; if (r() > lv) q += r() * 4 - 2; if (q > v) { v = q; b = l; } } return b; };
/** Le robot : il s'accroche tôt, et lâche plus ou moins juste. */
const brain = (m, r, lv, st) => {
  if (m.out) { m.hold = false; st.done = true; return; } if (st.k !== m.k || m.got === 0 && !m.hook && st.done) { st.k = m.k; st.done = false; const wide = .30 * (1 - lv) + .06; st.e = (r() + r() - 1) * wide * (1 + m.v * .025); if (r() < .012 + .07 * (1 - lv)) st.e = r() < .5 ? -.75 : .8; st.far = 1 + r() * 4; m.side(best(m, r, lv)); const p = m.road.get(m.k); st.lap = p.ring && r() < .35 + lv * .5 ? Math.PI * 2 : 0; }
  const p = m.road.get(m.k); if (!m.hold && !m.got && !st.done) { const [u] = m.road.along(m.k, m.x, m.z); if (u > p.len - st.far) m.press(); } else if (m.hook && m.got >= p.turn + st.e + st.lap) { st.done = true; m.release(); }
};

/** L'aspiration derrière une voiture, et le rattrapage de celui qui est loin. */
const draft = (m, l) => { let top = m.k; m.tow = false; for (const a of l) { top = Math.max(top, a[4]); const dx = a[1] - m.x, dz = a[2] - m.z, f = dx * Math.sin(m.a) - dz * Math.cos(m.a); if (f > 1.5 && f < 11 && dx * dx + dz * dz < f * f + 9) m.tow = true; } m.pull = clamp((top - m.k - 1) / 6, 0, 1); };
/** Celui qui roule juste devant ; à défaut, le plus proche derrière. */
const ahead = (ids, me, k) => { const l = ids.filter(i => i !== me && k(i) >= 0).sort((a, b) => k(a) - k(b)); return l.find(i => k(i) >= k(me)) ?? l.at(-1) ?? null; };

export const derapages = {
  id: 'derapages', name: 'Dérapages', cat: 'courses', rule: 'Appuie pour t\'accrocher au poteau, relâche quand la route est droite. À gauche ou à droite : ta file.', secs: 75, wide: true,
  how: 'Garde le doigt appuyé pour tourner autour du poteau, et lâche pile dans l\'axe : un point de plus et un coup d\'accélérateur. Pose le doigt à gauche ou à droite de l\'écran pour choisir ta file : prends les pierres et les turbos, évite les plots et l\'huile. Autour d\'un rond-point, un tour complet rapporte gros. Le bidon envoie une flaque à celui qui te devance. Le premier à chaque arche dorée gagne trois points, et tout compte double dans les quinze dernières secondes.',
  art: L('M4 22V14A7.500 7.500 0 0 1 19 14V22', 'G', 5.4) + O(11.500, 14.500, 2, 'K') + L('M11.500 14.500L5.500 8.500', 'K', 1.5) + Q(2.3, 4.7, 5.6, 'R', 1.5),
  server(s) { const got = new Set(); return { on(id, d) { if (d?.f && !got.has(d.f)) { got.add(d.f); s.all({ f: d.f, id, v: s.t() > LAST ? 6 : 3 }); } } }; },
  client: g => new Track(g),
  bot(b) { const m = new Car(b.seed), st = {}, at = {}; let said = 0, plus = 0; return { on(f, d) { if (Array.isArray(d)) at[f] = d; else if (d?.f && d.id === b.id) plus += d.v; else if (d?.h) m.spill(f); }, tick(t) { draft(m, Object.values(at)); while (m.t < t) { brain(m, b.rng, b.level, st); m.step(1 / 60); } for (const e of m.ev) if (e[0] === 'drapeau') b.send({ f: e[1] }); else if (e[0] === 'bidon') { const id = ahead(b.ids, b.id, i => i === b.id ? m.k : at[i]?.[4] ?? -1); if (id !== null) b.to(id, { h: 1 }); } m.ev.length = 0; b.score(m.score + plus); if (t - said > .08) { said = t; b.cast([+t.toFixed(2), +m.x.toFixed(2), +m.z.toFixed(2), +(m.a + m.yaw).toFixed(2), m.k, m.hook ? 1 : 0]); } } }; },
};
const WHITE = rgb('#F4F5F7'), GLASS = rgb('#22262E'), GOLD = rgb('#E4AF33');
class Track {
  constructor(g) { this.g = g; this.me = new Car(g.seed); this.sc = new Scene(); this.sc.ground.R = 1e5; this.gh = {}; this.said = 0; this.bits = []; this.skid = []; this.cx = 0; this.cz = -6; this.st = {}; this.plus = 0; this.taken = {}; this.wall = new Map(); this.zone = ''; const t = g.t(); if (t > 1 && g.plays && !g.demo) { this.me.t = t; this.me.score = g.scores?.[g.id] || 0; this.late = true; } }
  close() { this.sc.close(); }
  aim(p) { this.me.side((p.x - this.g.W / 2) / (this.g.W * .2)); }
  down(p) { if (this.g.live()) { this.moved = true; if (p) this.aim(p); this.me.press(); } } move(p) { if (this.me.hold) this.aim(p); } up() { this.me.release(); } cancel() { this.me.release(); }
  key(e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { this.me.side(Math.round(this.me.lane) + (e.key === 'ArrowLeft' ? -1 : 1)); return; } if (e.key === ' ' || e.key === 'ArrowUp') { if (!this.me.hold) this.down(); clearTimeout(this.kt); this.kt = setTimeout(() => this.up(), e.repeat ? 90 : 520); } }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const l = this.gh[f] ??= []; l.push(d); if (l.length > 20) l.shift(); if (this.late) { this.late = false; this.me.k = Math.max(0, d[4]); this.me.back(); } return; }
    if (d?.h) { this.me.spill(f); g.sfx('warn', { vol: .6 }); g.buzz('twice'); g.fx.text(g.W / 2, g.area.y + 92, `Huile ${de(g.name(f))}`, { size: 21, dur: 1.4, color: g.color(f) }); return; }
    if (d?.f) { this.taken[d.f] = d.id; if (d.id === g.id) { this.plus += d.v; g.gain(d.v, g.W / 2, g.H * .42, { size: 40 }); g.sfx('flag', { vol: .8 }); g.buzz('heavy'); } else if (Math.abs(d.f * FLAG - this.me.k) < 12) g.sfx('pass', { vol: .4 }); }
  }
  bit(x, z, col, n, v, s) { for (let i = 0; i < n; i++) this.bits.push({ x, y: .4, z, vx: (Math.random() - .5) * v, vy: Math.random() * v * .5 + 1, vz: (Math.random() - .5) * v, t: 0, col, s: s * (.6 + Math.random() * .7) }); if (this.bits.length > 150) this.bits.splice(0, 40); }
  events() {
    const g = this.g, m = this.me; for (const [k, a, b, e] of m.ev) {
      if (k === 'accroche') { g.sfx('pick', { vol: .5 }); g.buzz('tick'); }
      else if (k === 'tourne') { g.sfx('swish', { vol: .45, rate: .8 }); g.buzz('click'); }
      else if (k === 'sort') { if (a) { g.note(Math.min(16, 2 + b), { vol: .7 }); g.buzz('heavy'); const p = this.sc.vp ? this.sc.spot(m.x, 1.6, m.z) : { x: g.W / 2, y: g.H / 2 }; g.gain(e, p.x, p.y - 18, { size: 22 + Math.min(12, b * 2) }); } else g.sfx('tap', { vol: .5 }); }
      else if (k === 'drapeau') { if (this.taken[a] === undefined) g.send({ f: a }); }
      else if (k === 'prend') { const p = this.px(a); this.row = m.t - (this.last ?? -9) < 1.2 ? this.row + 1 : 0; this.last = m.t; g.note(Math.min(15, 5 + this.row), { vol: .5 }); g.buzz('tick'); g.fx.burst(p.x, p.y, 3, a.k === 'or' ? 18 : 5, a.k === 'or' ? 340 : 160, a.k === 'or' ? 11 : 7); if (a.k === 'or') { g.sfx('win', { vol: .35, rate: 1.4 }); g.gain(b, p.x, p.y - 16, { size: 32, color: COL[3] }); } }
      else if (k === 'turbo') { g.sfx('zap', { vol: .6 }); g.buzz('click'); }
      else if (k === 'plot') { g.sfx('hit', { vol: .8 }); g.buzz('heavy'); g.fx.shake(9); this.bit(a.x, a.z, PAL[7], 12, 11, .4); }
      else if (k === 'huile') { g.sfx('splash', { vol: .6, rate: .7 }); g.buzz('twice'); this.bit(a.x, a.z, GLASS, 9, 6, .3); }
      else if (k === 'bidon') { const id = ahead(g.ids.filter(i => !g.outs.includes(i)), g.id, i => i === g.id ? m.k : this.gh[i]?.at(-1)?.[4] ?? -1); if (id !== null) { g.to(id, { h: 1 }); g.sfx('swish'); const p = this.px(a), q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, 9, 5, 18); g.fx.text(p.x, p.y - 20, `Huile pour ${g.name(id)}`, { size: 18 }); } }
      else if (k === 'choc') { g.sfx('crash', { vol: .8 }); g.buzz('fall'); g.fx.shake(14); this.bit(a, b, this.col(g.id), 16, 9, .4); this.bit(a, b, GLASS, 8, 7, .3); }
    } m.ev.length = 0;
  }
  px(e) { return this.sc.vp ? this.sc.spot(e.x, 1, e.z) : { x: this.g.W / 2, y: this.g.H / 2 }; }
  col(id) { return PAL[SLOT[id]]; }
  past(id, t) { const l = this.gh[id]; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.3); return Math.hypot(b[1] - a[1], b[2] - a[2]) > 8 ? b : [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), a[3] + wrap(b[3] - a[3]) * k, b[4], b[5]]; } return l[0]; }
  /** Une voiture : caisse, vitres, toit, quatre roues, des feux. yaw : vers la droite. */
  auto(x, z, a, col, o = {}) {
    const sc = this.sc, yaw = -a, s = Math.sin(a), c = Math.cos(a), at = (f, w) => [x + s * f + c * w, z - c * f + s * w], on = (mesh, f, y, w, sx, sy, sz, tone, e = {}) => { const [X, Z] = at(f, w); sc.put(mesh, X, y, Z, sx, sy, sz, tone, { b: .1, yaw, ...o, ...e }); };
    for (const f of [-.78, .8]) for (const w of [-.68, .68]) on('box', f, .1, w, .3, .5, .56, GLASS, { b: .12 }); on('box', 0, .28, 0, 1.36, .46, 2.6, col, { b: .2 }); on('box', -.18, .66, 0, 1.12, .42, 1.35, GLASS, { b: .16 }); on('box', -.24, .98, 0, 1, .14, 1, col, { b: .07 }); for (const w of [-.42, .42]) { on('box', 1.27, .44, w, .3, .16, .1, WHITE, { pat: 5, b: .04 }); on('box', -1.27, .46, w, .3, .14, .1, PAL[1], { pat: 5, b: .04 }); } on('box', .78, .72, 0, .3, .04, .8, WHITE, { b: .02 });
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark; if (!g.demo) fine.feel(dt); if (t > 0 && g.live()) { if (!g.demo) { draft(m, Object.values(this.gh).map(l => l.at(-1))); this.quarter(t); } while (m.t < t) { if (g.demo || this.pilot) brain(m, this.rob ??= rng(5), .93, this.st); m.step(1 / 120); } this.events(); if (!g.demo) { g.score(m.score + this.plus); const n = performance.now(); if (n - this.said > 80) { this.said = n; g.cast([+t.toFixed(2), +m.x.toFixed(2), +m.z.toFixed(2), +(m.a + m.yaw).toFixed(2), m.k, m.hook ? 1 : 0]); } } }
    const tall = W / H < 1, e = 1 - Math.exp(-dt * 4.2), p = m.road.get(m.k), n = m.road.get(m.k + 1), ahead = tall ? 5 : 4, tx = m.x + Math.sin(m.a) * ahead * .8 + (n.x - m.x) * .22, tz = m.z - Math.cos(m.a) * ahead * .7 + (n.z - m.z) * .2; if (Math.hypot(tx - this.cx, tz - this.cz) > 34) { this.cx = tx; this.cz = tz; } this.cx += (tx - this.cx) * e; this.cz += (tz - this.cz) * e;
    sc.view(this.cx, 0, this.cz + (tall ? -.5 : .6), tall ? 40 : 25, 1.02, W, H, tall ? .8 : .8); sc.far = tall ? 66 : 48; sc.span = tall ? 26 : 24; sc.ground.a = rgb(D ? '#20242B' : '#DDE1E6'); sc.ground.b = rgb(D ? '#2A2F38' : '#CDD3DA'); sc.clear(); this.world(m, D, dt);
    const lit = m.out ? 0 : 1; if (lit) this.auto(m.x, m.z, m.a + m.yaw + m.spin * m.spin * PI * 2, this.col(g.id)); if (m.hold && !m.out && (m.hook || m.near && !m.got)) this.rope(p, m.x, m.z, m.hook);
    const tags = []; g.others.forEach(id => { if (!this.gh[id]?.length || g.outs.includes(id)) return; const [, x, z, a, k, h] = this.past(id, t - .13), d = Math.hypot(x - m.x, z - m.z); if (d > 40) return; this.auto(x, z, a, this.col(id), d < 3.4 ? { a: .45 } : {}); if (h) this.rope(m.road.get(k), x, z, true, .5); tags.push([id, x, z]); });
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), f = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + f); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, f);
    for (const [id, x, z] of tags) { const q = sc.spot(x, 2.6, z); if (q.y < A.y + 14 || q.y > H - 14 || q.x < 20 || q.x > W - 20) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), q.x, q.y); text(c, g.name(id), q.x, q.y, 13, g.color(id), { w: 700 }); }
    if (g.plays && t > .1 && m.tow && g.live()) { c.strokeStyle = T.ink; c.lineCap = 'round'; c.lineWidth = 2.5; c.globalAlpha = .32; for (let i = 0; i < 8; i++) { const q = (i * .37 + t * 1.9) % 1, a = m.a + (i % 2 ? .5 : -.5) + i * .03, o = sc.spot(m.x, .6, m.z), x = o.x + Math.cos(m.a) * (i - 3.5) * 13, y = o.y + Math.sin(m.a) * (i - 3.5) * 13, l = 34 + q * 46; c.beginPath(); c.moveTo(x - Math.sin(m.a) * l, y + Math.cos(m.a) * l); c.lineTo(x - Math.sin(m.a) * (l + 18), y + Math.cos(m.a) * (l + 18)); c.stroke(); } c.globalAlpha = 1; }
    if (g.plays && m.k >= 2 && m.k < 5 && t < 16) this.aide(c, 'Doigt à gauche ou à droite : ta file', 17);
    if (t > .1 && t < 9 && g.plays && m.k < 2) this.aide(c, m.hook ? 'Relâche dans l\'axe' : 'Garde le doigt appuyé', 19);
  }
  /** Une aide en bas de l'écran, cernée pour rester lisible sur la route comme sur l'herbe. */
  aide(c, s, z) {
    const { W, area: A } = this.g, y = A.y + A.h * .93, font = z => { c.font = `700 ${z}px Lexend, sans-serif`; }; font(z); const l = c.measureText(s).width; if (l > W - 30) font(z *= (W - 30) / l);
    c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = T.bg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(s, W / 2, y); text(c, s, W / 2, y, z, T.ink, { w: 700 });
  }
  /** On annonce le quartier où l'on entre, et la fin où tout compte double. */
  quarter(t) { const g = this.g, z = this.me.road.zone(this.me.k), A = g.area; if (z !== this.zone) { if (this.zone !== '') g.sfx('go', { vol: .4 }); this.zone = z; g.fx.text(g.W / 2, A.y + 62, ZONES[z], { size: 26, dur: 1.7, rise: 16 }); } if (t > LAST && !this.two) { this.two = true; g.fx.text(g.W / 2, A.y + 104, 'Points doublés', { size: 26, dur: 2, rise: 16, color: COL[1] }); g.sfx('win', { vol: .5 }); g.buzz('twice'); } }
  /** Pierres, plots, flaques, turbos et bidons, posés sur la route. */
  things(p, m, D) {
    const sc = this.sc, t = m.t; for (const e of p.o) {
      const gone = m.had.has(e); if (gone && e.k !== 'huile' && e.k !== 'turbo') continue; const { x, z } = e, a = -(e.t === undefined ? p.a : p.a + p.side * e.t);
      if (e.k === 'gem') sc.put('box', x, .5 + Math.sin(t * 4 + x) * .08, z, .72, .72, .72, GOLD, { b: .1, yaw: t * 2.4 + z, pat: 5 }); else if (e.k === 'or') { sc.put('box', x, .5 + Math.sin(t * 4) * .14, z, 1, 1, 1, GOLD, { b: .16, pat: 5, q: tilt(1, .6, t * 2) }); sc.put('tube', x, .16, z, 1.5, .08, 1.5, GOLD, { pat: 5, b: .03 }); }
      else if (e.k === 'plot') { sc.put('box', x, .1, z, 1.15, .14, 1.15, GLASS, { b: .05, yaw: a }); sc.put('cone', x, .22, z, .92, 1.35, .92, PAL[7], { b: .04 }); sc.put('cyl', x, .56, z, .62, .24, .62, WHITE, { b: .03 }); }
      else if (e.k === 'huile') { const c = e.by !== undefined ? tint(this.col(e.by), -.35) : rgb(D ? '#0B0D11' : '#1B1F27'); sc.put('cyl', x, .1, z, 2, .05, 2.3, c, { b: .01, pat: 4 }); sc.put('cyl', x + .8, .1, z + .7, .9, .05, .9, c, { b: .01, pat: 4 }); sc.put('cyl', x - .3, .14, z - .3, .5, .03, .7, WHITE, { b: .01, a: .35, pat: 4 }); }
      else if (e.k === 'turbo') { const s = Math.sin(-a), c = Math.cos(-a); sc.put('box', x, .1, z, 1.7, .05, 2.6, PAL[2], { b: .02, yaw: a, pat: 4 }); for (let i = 0; i < 3; i++) { const u = (i - 1) * .8 + (t * 2.4 % .8) - .4; for (const w of [-1, 1]) sc.put('box', x + s * u + c * w * .3, .16, z - c * u + s * w * .3, .75, .03, .22, WHITE, { b: .01, yaw: a - w * .7, pat: 5 }); } }
      else if (e.k === 'bidon') { sc.put('cyl', x, .3, z, .95, 1.1, .95, PAL[1], { b: .08, yaw: t * 2 }); sc.put('cyl', x, .72, z, 1, .22, 1, WHITE, { b: .03 }); sc.put('tube', x, .16, z, 1.5, .08, 1.5, PAL[1], { pat: 5, b: .03 }); }
    }
  }
  /** La corde, du poteau à la voiture. */
  rope(p, x, z, tight, a = 1) { const dx = x - p.cx, dz = z - p.cz, d = Math.hypot(dx, dz); this.sc.put('box', (x + p.cx) / 2, 1, (z + p.cz) / 2, .13, .13, d, tight ? GOLD : T.dark ? WHITE : GLASS, { b: .04, yaw: Math.atan2(dx, dz), a, pat: tight ? 5 : 0 }); }
  /** La bordure rouge et blanche et le bitume d'un morceau de piste, calculés une fois. */
  piece(k) {
    let o = this.wall.get(k); if (o) return o; if (this.wall.size > 40) this.wall.clear(); const p = this.me.road.get(k), s = Math.sin(p.a), c = Math.cos(p.a), road = [], curb = []; road.push([p.x + s * p.len / 2, p.z - c * p.len / 2, HW * 2, p.len + .1, -p.a]);
    const n = Math.max(1, Math.round(p.len / 1.25)); for (let i = 0; i < n; i++) for (const w of [-1, 1]) { const u = (i + .5) * p.len / n, q = k ? this.me.road.get(k - 1) : null; if (p.ring && w === p.side && u > p.len - 2 * Math.sqrt(p.R * HW) || q?.ring && w === q.side && u < 2 * Math.sqrt(q.R * HW)) continue; curb.push([p.x + s * u + c * w * (HW + .2), p.z - c * u + s * w * (HW + .2), p.len / n - .05, -p.a, i % 2]); }
    const full = p.ring ? 2 * PI : p.turn, N = Math.max(3, Math.round(full / .1)); for (let i = 0; i < N; i++) { const a = p.a + p.side * full * (i + .5) / N; road.push([p.cx - Math.cos(a) * p.R * p.side, p.cz - Math.sin(a) * p.R * p.side, HW * 2, (p.R + HW) * full / N + .12, -a]); }
    for (const w of [-1, 1]) { const R = p.R + w * (HW + .2), M = Math.max(2, Math.round(R * full / 1.25)); for (let i = 0; i < M; i++) { const t = full * (i + .5) / M, a = p.a + p.side * t; if (p.ring && w > 0 && (t > 2 * PI - 1.2 || t > p.turn - .05 && t < p.turn + 1.2)) continue; curb.push([p.cx - Math.cos(a) * R * p.side, p.cz - Math.sin(a) * R * p.side, R * full / M - (w > 0 ? .02 : .06), -a, i % 2]); } }
    // Le décor : des blocs posés là où la route ne passe pas
    const r = rng(mix(k, 77)), deco = []; for (let i = 0; i < 7; i++) { const u = r() * p.len, w = (r() < .5 ? -1 : 1) * (HW + 3 + r() * 9), x = p.x + s * u + c * w, z = p.z - c * u + s * w; let ok = true; for (let j = Math.max(0, k - 3); j <= k + 4 && ok; j++) { const q = this.me.road.get(j), [a, b] = this.me.road.along(j, x, z); if (a > -2.5 && a < q.len + 2.5 && Math.abs(b) < HW + 2 || Math.hypot(x - q.cx, z - q.cz) < q.R + HW + 1.8) ok = false; } if (ok) deco.push([x, z, 1.1 + r() * 1.5, .8 + r() * 2.6, 1 + r.int(7), r() < .3 ? 'cyl' : r() < .4 ? 'cone' : 'box', r() * PI]); }
    o = { road, curb, deco }; this.wall.set(k, o); return o;
  }
  world(m, D, dt) {
    const sc = this.sc, tar = rgb(D ? '#464C58' : '#6B7280'), edge = tint(PAL[1], D ? -.12 : 0), pale = rgb(D ? '#C6CAD2' : '#FFFFFF');
    for (let k = Math.max(0, m.k - 3); k < m.k + 7; k++) {
      const p = m.road.get(k), o = this.piece(k); for (const [x, z, w, l, yaw] of o.road) sc.put('box', x, .02, z, w, .1, l, tar, { b: .01, yaw }); for (const [x, z, l, yaw, i] of o.curb) sc.put('box', x, .02, z, .44, .3, l, i ? edge : pale, { b: .06, yaw });
      for (const [x, z, w, h, col, mesh, yaw] of o.deco) sc.put(mesh, x, 0, z, w, h, w, D ? tint(PAL[col], -.36) : tint(PAL[col], .34), { b: .14, yaw });
      this.things(p, m, D); const now = k === m.k && !m.got, hot = now && m.near && !m.out; if (p.ring) sc.put('cyl', p.cx, 0, p.cz, (p.R - HW - .5) * 2, .16, (p.R - HW - .5) * 2, D ? tint(PAL[3], -.4) : tint(PAL[3], .45), { b: .06 }); sc.put('cyl', p.cx, 0, p.cz, 1.5, .3, 1.5, D ? tint(tar, .2) : pale, { b: .08 }); sc.put('cyl', p.cx, .2, p.cz, .5, 1.3, .5, hot ? GOLD : now ? WHITE : tint(tar, D ? .3 : -.2), { b: .1, pat: hot ? 5 : 0 }); if (hot) { const u = 2.1 + Math.sin(m.t * 9) * .18; sc.put('tube', p.cx, .32, p.cz, u, .1, u, GOLD, { b: .04, pat: 5 }); }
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
