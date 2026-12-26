import { T, COL, SLOT, text, onColor } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { o as O, l as L } from '../core/art.js';
import { box, dot } from '../core/mini.js';
import { PAL, fine } from './arena.js';

/* ---------- Pétanque ----------
 * Un seul terrain, tout le monde lance quand il veut. L'hôte tient les boules, chaque téléphone les fait rouler pareil. */
const ROUNDS = 5, EACH = 3, TIME = 16, G = 9.8, BR = .22, JR = .13, WIDE = 2.7, LONG = 13, DRAG = 2.5, PTS = [3, 2, 1], KEEP = .3, WHITE = [1, 1, 1], r3 = v => Math.round(v * 1000) / 1000, S2 = Math.SQRT1_2;
const seatX = (ids, id) => (ids.indexOf(id) - (ids.length - 1) / 2) * .55;
export class Pitch {
  constructor(seed) { this.seed = seed; this.ev = []; this.set(0); }
  set(k) { const r = rng(mix(this.seed, 9300 + k)); this.k = k; this.l = [{ n: 0, id: -1, x: r.range(-1.5, 1.5), z: r.range(6.2, 10.4), y: 0, vx: 0, vz: 0, r: JR, m: .22, on: true, down: true }]; const j = this.l[0], n = [0, 1, 2, 3, 2][k] ?? 2; this.rocks = []; this.zones = []; const clear = (x, z, q) => Math.hypot(j.x - x, j.z - z) > q + .55 && [...this.rocks, ...this.zones].every(e => Math.hypot(e.x - x, e.z - z) > e.r + q + .25);
    const lay = (l, n, a, b, more) => { for (let i = 0; i < 30 && n; i++) { const q = r.range(a, b), x = r.range(-WIDE + q, WIDE - q), z = r.range(3.4, LONG - 1.2); if (clear(x, z, q)) { l.push({ x, z, r: q, a: r.range(0, 6), ...more }); n--; } } }; const kind = (this.seed + k * 3) % 4; if (kind !== 1) lay(this.zones, 1 + r.int(2), .7, 1.15, { k: 1 }); if (kind !== 0) lay(this.zones, 1 + r.int(2), .7, 1.1, { k: 2 }); lay(this.rocks, n, .2, .36, {}); }
  /** Ce que le sol fait au roulement : le sable mou retient, la dalle laisse filer. */
  soil(b) { for (const e of this.zones) if (Math.hypot(b.x - e.x, b.z - e.z) < e.r) return e.k === 1 ? 2.6 : .35; return 1; }
  /** Lancer : une cloche à 45 degrés, qui retombe à d mètres. */
  add(n, id, x0, a, d, t0) { const v = Math.sqrt(d * G), b = { n, id, x0, a, d, t0, vh: v * S2, tf: 2 * v * S2 / G, x: x0, z: 0, y: 0, vx: 0, vz: 0, r: BR, m: 1, on: true, down: false }; this.l.push(b); return b; }
  get jack() { return this.l[0]; }
  get still() { return this.l.every(b => !b.on || b.down && !b.vx && !b.vz); }
  /** Avance jusqu'à l'heure de l'hôte, en millisecondes. */
  to(clock) { if (this.clock === undefined || clock - this.clock > 400) this.clock = clock - 400; while (this.clock + 8 <= clock) { this.clock += 8; this.step(.008); } }
  step(dt) {
    for (const b of this.l) {
      if (!b.on) continue; if (!b.down) { const u = (this.clock - b.t0) / 1000; if (u < 0) continue; if (u < b.tf) { const s = b.vh * u; b.x = b.x0 + Math.sin(b.a) * s; b.z = Math.cos(b.a) * s; b.y = b.vh * u - G * u * u / 2; continue; } b.down = true; b.y = 0; b.x = b.x0 + Math.sin(b.a) * b.d; b.z = Math.cos(b.a) * b.d; const hit = this.l.some(o => o !== b && o.on && o.down && Math.hypot(o.x - b.x, o.z - b.z) < b.r + o.r + .07), k = b.vh * (hit ? .9 : KEEP); b.vx = Math.sin(b.a) * k; b.vz = Math.cos(b.a) * k; this.ev.push(['pose', b]); }
      const v = Math.hypot(b.vx, b.vz); if (!v) continue; const q = Math.max(0, v - DRAG * this.soil(b) * dt * (v > 2.4 ? 2.2 : 1)) / v; b.vx *= q; b.vz *= q; if (v * q < .02) b.vx = b.vz = 0; b.x += b.vx * dt; b.z += b.vz * dt; b.turn = (b.turn ?? 0) + v * dt / b.r; if (Math.abs(b.x) > WIDE + b.r || b.z > LONG + b.r || b.z < .4) { if (b.n) { b.on = false; this.ev.push(['dehors', b]); } else { b.x = clamp(b.x, -WIDE, WIDE); b.z = clamp(b.z, .6, LONG); b.vx = b.vz = 0; } }
    }
    for (const b of this.l) if (b.on && b.down) for (const e of this.rocks) { const dx = b.x - e.x, dz = b.z - e.z, d = Math.hypot(dx, dz) || .01, q = e.r + b.r - d; if (q <= 0) continue; const x = dx / d, z = dz / d, v = b.vx * x + b.vz * z; b.x += x * q; b.z += z * q; if (v < 0) { b.vx -= 1.6 * v * x; b.vz -= 1.6 * v * z; this.ev.push(['choc', b, b, -v]); } }
    const l = this.l; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (!a.on || !b.on || !a.down || !b.down) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, q = a.r + b.r - d; if (q <= 0) continue; const x = dx / d, z = dz / d, M = a.m + b.m; a.x -= x * q * b.m / M; a.z -= z * q * b.m / M; b.x += x * q * a.m / M; b.z += z * q * a.m / M; const v = (a.vx - b.vx) * x + (a.vz - b.vz) * z; if (v <= 0) continue; const J = 1.82 * v * a.m * b.m / M; a.vx -= x * J / a.m; a.vz -= z * J / a.m; b.vx += x * J / b.m; b.vz += z * J / b.m; this.ev.push(['choc', a, b, v]); }
  }
  /** Les boules, de la plus proche à la plus loin du cochonnet. */
  rank() { const j = this.jack; return this.l.filter(b => b.n && b.on && b.down).map(b => ({ b, d: Math.hypot(b.x - j.x, b.z - j.z) })).sort((a, b) => a.d - b.d); }
}
const roll = d => { const v = Math.sqrt(d * G) * S2 * KEEP; return v * v / 2 / DRAG; };
/** La distance de chute qui finit à D mètres. */
const land = D => { let d = D; for (let i = 0; i < 6; i++) d = D - roll(d); return d; };
export const petanque = {
  id: 'petanque', name: 'Pétanque', cat: 'adresse', secs: 0, rounds: true, referee: true, wide: true, trio: true, rule: 'Tire en arrière, puis lâche. Les trois boules les plus proches du cochonnet marquent.',
  how: 'Un seul terrain pour tous, trois boules chacun, cinq manches. Chacun lance quand il veut, en seize secondes. La plus proche vaut trois points, la suivante deux, la troisième un. Tu peux chasser la boule d\'un autre, ou pousser le cochonnet. Le terrain change à chaque manche : le sable mou retient les boules, la dalle les laisse filer, les cailloux les dévient.',
  art: O(7.500, 15, 6.200, 'B') + O(17.500, 17.500, 5, 'R') + O(15.500, 7, 2.600, 'G') + L('M4.500 12Q7.500 9.800 10.500 12', 'L', 1.200),
  server(s) {
    const P = new Pitch(s.seed), ids = s.ids; let k = -1, n = 1, left = {}, cd = {}, stop = 0, phase = 'attente', said = 0;
    const start = () => { k++; n = 1; P.set(k); P.clock = undefined; left = Object.fromEntries(ids.map(i => [i, EACH])); cd = {}; stop = s.now() + TIME * 1000; phase = 'jeu'; s.all({ k, stop: Math.round(stop) }); };
    const pack = () => P.l.map(b => [b.n, r3(b.x), r3(b.z), r3(b.vx), r3(b.vz), b.on ? 1 : 0]);
    const close = () => { phase = 'compte'; const r = P.rank().slice(0, 3).map((e, i) => [e.b.n, PTS[i], e.b.id]); s.all({ m: pack(), r }); s.after(.7, () => { for (const [, v, id] of r) s.add(id, v); }); s.after(3.2, () => k < ROUNDS - 1 && s.alive().length ? start() : s.end(.6)); };
    return {
      tick(t) { if (k < 0) { start(); return; } if (phase !== 'jeu') return; const now = s.now(); P.to(now); P.ev.length = 0; if (now - said > 140 && !P.still) { said = now; s.all({ m: P.l.filter(b => b.down && b.on && (b.vx || b.vz)).map(b => [b.n, r3(b.x), r3(b.z), r3(b.vx), r3(b.vz), 1]), t: Math.round(now) }); } if ((now > stop + 250 || s.alive().every(i => !left[i])) && P.still) close(); },
      on(id, d) { if (!d.l || phase !== 'jeu' || !left[id] || s.now() > stop + 200 || s.now() < (cd[id] ?? 0)) return; const [a, r] = d.l.map(Number); if (!Number.isFinite(a) || !Number.isFinite(r)) return; left[id]--; cd[id] = s.now() + 700; const e = [n++, id, r3(seatX(ids, id)), r3(clamp(a, -.6, .6)), r3(clamp(r, 1.5, LONG + 2)), Math.round(s.now())]; P.add(...e); s.all({ b: e }); },
    };
  },
  client: g => new Terrain(g),
  bot(b) {
    const P = new Pitch(b.seed); let at = 1e9, left = 0; return {
      on(_, d) { if (d.k !== undefined) { P.set(d.k); P.clock = undefined; left = EACH; at = b.t() + 1.2 + b.rng() * 3.4; } if (d.b) P.add(...d.b); if (d.m) for (const [n, x, z, vx, vz, on] of d.m) { const e = P.l.find(o => o.n === n); if (e) Object.assign(e, { x, z, vx, vz, on: !!on, down: true, y: 0 }); } },
      tick(t) { P.to(b.now()); P.ev.length = 0; if (t < at || !left || !b.live()) return; left--; at = t + 1.6 + b.rng() * 3.6; const top = P.rank()[0], shoot = top && top.b.id !== b.id && top.d < .7 && b.rng() < .3 + b.level * .3, o = shoot ? top.b : P.jack, x = seatX(b.ids, b.id), e = 1.25 - b.level, D = Math.hypot(o.x - x, o.z), a = Math.atan2(o.x - x, o.z); b.send({ l: [r3(a + (b.rng() - .5) * .17 * e), r3((shoot ? D - .1 : land(D - .1)) + (b.rng() - .5) * 2.3 * e)] }); },
    };
  },
};
class Terrain {
  constructor(g) { this.g = g; this.P = new Pitch(g.seed); this.sc = new Scene(); this.sc.ground.mode = 3; this.left = 0; this.k = -1; this.stop = 0; this.bits = []; this.score = null; this.next = 0; this.cz = 0; }
  close() { this.sc.close(); }
  on(f, d) {
    const g = this.g, P = this.P, now = performance.now(); if (d.k !== undefined) { this.k = d.k; this.stop = d.stop; this.left = EACH; this.score = null; this.aim = null; P.set(d.k); P.clock = undefined; this.born = now; if (!this.demo) { g.sfx('join', { vol: .5 }); if (d.k) g.fx.text(g.W / 2, g.area.y + g.area.h * .26, d.k === ROUNDS - 1 ? 'Dernière manche' : 'Manche ' + (d.k + 1), { size: 28, dur: 1.2 }); } }
    if (d.b) { const b = P.add(...d.b); if (b.id !== g.id) g.sfx('swish', { vol: .25, rate: .8 }); }
    if (d.m) { const late = d.t ? clamp((g.now() - d.t) / 1000, 0, .15) : 0; for (const [n, x, z, vx, vz, on] of d.m) { const b = P.l.find(o => o.n === n); if (!b) continue; if (d.r) { b.fix = [x, z]; Object.assign(b, { vx: 0, vz: 0, on: !!on, down: true, y: 0 }); } else if (b.down) { const X = x + vx * late, Z = z + vz * late, q = Math.hypot(X - b.x, Z - b.z) > .5 ? 1 : .35; b.x += (X - b.x) * q; b.z += (Z - b.z) * q; b.vx = vx; b.vz = vz; } } }
    if (d.r) { this.score = { t: now, l: d.r }; const me = d.r.filter(e => e[2] === g.id).reduce((a, e) => a + e[1], 0); if (this.demo) return; d.r.forEach((e, i) => setTimeout(() => { if (!g.over) g.note([9, 7, 4][i], { vol: .7 }); }, (2 - i) * 190)); setTimeout(() => { if (g.over || !me) return; chord(3, me > 2 ? 6 : 4, .9); g.buzz('heavy'); g.gain(me, g.W / 2, g.area.y + g.area.h * .3, { size: 34 + me * 4 }); }, 640); }
  }
  get ready() { return this.g.plays && this.g.live() && this.left > 0 && !this.score && this.k >= 0 && this.g.now() < this.stop && performance.now() > this.next; }
  down(p) { if (this.aim || !this.ready) return; this.aim = { id: p.id, x: p.x, y: p.y, X: p.x, Y: p.y }; this.g.buzz('tick'); }
  move(p) { const a = this.aim; if (!a || a.id !== p.id) return; a.X = p.x; a.Y = p.y; const n = Math.floor((this.shot?.[1] ?? 0) * 2); if (n !== a.n) { a.n = n; this.g.buzz('tick'); this.g.sfx('tick', { vol: .12, rate: .8 + n * .03 }); } }
  /** Angle et distance du lancer qu'on prépare, ou rien si l'on n'a presque pas tiré. */
  get shot() { const a = this.aim, H = Math.min(this.g.H, 780); if (!a) return null; const dx = a.x - a.X, dy = a.Y - a.y; if (dy < 16) return null; return [clamp(Math.atan2(dx, dy) * .5, -.45, .45), clamp(2.4 + (dy - 16) / (H * .27) * 10.5, 2.4, LONG + 1.5)]; }
  up(p) { const a = this.aim; if (!a || a.id !== p.id) return; const s = this.shot; this.aim = null; if (!s || !this.ready) return; this.left--; this.next = performance.now() + 750; this.g.send({ l: s.map(r3) }); this.g.sfx('swish', { vol: .7, rate: .75 }); this.g.buzz('heavy'); }
  cancel() { this.aim = null; }
  hear() { const g = this.g; for (const [k, a, b, v] of this.P.ev.splice(0)) { if (this.demo) continue; if (k === 'pose') { g.sfx('drop', { vol: a.id === g.id ? .6 : .3, rate: .8 }); if (a.id === g.id) g.buzz('click'); for (let i = 0; i < 9; i++) this.bits.push({ x: a.x, y: .05, z: a.z, vx: (Math.random() - .5) * 2.4, vy: 1 + Math.random() * 1.8, vz: Math.random() * 2, t: 0, s: .05 + Math.random() * .07 }); } else if (k === 'choc' && v > .3) { g.sfx('hit', { vol: clamp(v / 7, .12, .8), rate: 1.7 }); if (v > 3) { g.fx.shake(6); g.buzz('heavy'); } } else if (k === 'dehors' && a.id === g.id) g.sfx('bad', { vol: .4 }); } }
  draw(c, dt, t) {
    const { g, sc, P } = this, { W, H } = g, now = performance.now(), D = T.dark; if (!this.demo) fine.feel(dt); if (this.k >= 0) P.to(g.now()); this.hear(); for (const b of P.l) if (b.fix) { b.x = lerp(b.x, b.fix[0], Math.min(1, dt * 10)); b.z = lerp(b.z, b.fix[1], Math.min(1, dt * 10)); }
    const tall = W / H < 1, J = P.jack, done = !this.left || this.score || !g.plays; this.cz = lerp(this.cz, done ? 1 : 0, Math.min(1, dt * 2.4)); const u = ease.io(this.cz); if (this.demo) sc.view(J.x * .6, 0, -J.z + .6, 6.4, .74, W, H, .84); else sc.view(J.x * .7 * u, 0, lerp(tall ? -5 : -4.5, -J.z, u), lerp(tall ? 13.6 : 11.8, tall ? 8.6 : 6.4, u), lerp(tall ? .68 : .6, .92, u), W, H, tall ? .92 : .82); sc.far = 60; sc.span = 11; sc.at = [0, 0, -6]; sc.clear();
    const sand = rgb(D ? '#4C463B' : '#EADFC9'), sand2 = rgb(D ? '#423C32' : '#E2D4B8'), wood = rgb(D ? '#7A5B3E' : '#B98A5C'), lawn = rgb(D ? '#23272E' : '#E9ECF0'); sc.put('box', 0, -.5, -6, 40, .4, 44, lawn, { b: 0 }); sc.put('box', 0, -.4, -6.4, WIDE * 2 + .5, .4, LONG + 1.6, sand, { b: 0 }); const r = this.grit ??= Array.from({ length: 130 }, (_, i) => { const q = rng(mix(g.seed, 400 + i)); return [q.range(-WIDE, WIDE), q.range(-.6, LONG), q.range(.05, .16)]; }); for (const [x, z, s] of r) sc.put('cyl', x, -.002, -z, s, .008, s, sand2, { b: 0 });
    const soft = rgb(D ? '#6B5B3F' : '#F4E3A8'), slab = rgb(D ? '#4C535F' : '#C6CDD6'), rock = rgb(D ? '#6E7785' : '#8F98A5'); for (const e of P.zones) { if (e.k === 1) for (let i = 0; i < 4; i++) { const a = e.a + i * 1.7, q = i ? 1.3 : 1.75; sc.put('cyl', e.x + (i ? Math.cos(a) * e.r * .3 : 0), .001 * i, -e.z + (i ? Math.sin(a) * e.r * .3 : 0), e.r * q, .012, e.r * q, soft, { b: 0 }); } else { sc.put('cyl', e.x, 0, -e.z, e.r * 2, .014, e.r * 2, slab, { b: 0 }); sc.put('cyl', e.x, .002, -e.z, e.r * 1.7, .015, e.r * 1.7, tint(slab, .22), { b: 0 }); } } for (const e of P.rocks) { sc.put('ball', e.x, -e.r * .55, -e.z, e.r * 2, e.r * 1.9, e.r * 2, rock, { b: 0 }); sc.put('ball', e.x + Math.cos(e.a) * e.r * .75, -e.r * .4, -e.z + Math.sin(e.a) * e.r * .75, e.r * 1.1, e.r, e.r * 1.1, tint(rock, -.14), { b: 0 }); }
    for (const e of [-1, 1]) sc.put('box', e * (WIDE + .36), -.4, -6.4, .22, .62, LONG + 1.9, wood, { b: .05 }); for (const z of [-.95, LONG + .35]) sc.put('box', 0, -.4, -z - .3, WIDE * 2 + .94, .62, .22, wood, { b: .05 }); sc.put('box', 0, .002, 0, WIDE * 2, .008, .05, WHITE, { b: 0 });
    const top = new Map((this.score ? this.score.l : P.rank().slice(0, 3).map((e, i) => [e.b.n, PTS[i], e.b.id])).map(e => [e[0], e[1]])); for (const b of P.l) { if (!b.on && !(b.gone ??= now, now - b.gone < 500)) continue; const col = b.n ? tint(this.col(b.id), .08) : WHITE, a = b.on ? 1 : 1 - (now - b.gone) / 500, q = (b.turn ?? 0) + (b.down ? 0 : (g.now() - b.t0) / 90), k = b.n ? 1 : ease.back(clamp((now - this.born) / 300, 0, 1)); if (!b.n && k < .05) continue; const s = b.r * 2 * k; sc.put('ball', b.x, b.y, -b.z, s, s, s, col, { b: 0, a }); if (b.n) sc.put('cyl', b.x, b.y + b.r - .012, -b.z, s * 1.008, .024, s * 1.008, tint(col, -.3), { b: 0, a, q: [-Math.sin(q / 2), 0, 0, Math.cos(q / 2)] }); if (b.y > .15) sc.put('cyl', b.x, .006, -b.z, .4, .008, .4, rgb(D ? '#2A2620' : '#C6B797'), { b: 0, a: .7 }); if (top.has(b.n)) sc.put('halo', b.x, .02, -b.z, 1.1, .01, 1.1, this.col(b.id), { pat: 6, a: this.score ? 1 : .6 }); }
    // Ma boule en main, et le début de sa course
    const X = seatX(g.ids, g.id), s = this.shot; if (g.plays && this.left > 0 && !this.score && !this.demo) { const pull = s ? s[1] / LONG : 0, y = .5 - pull * .25, z = .1 + pull * .5, k = ease.back(clamp((now - this.next + 300) / 300, 0, 1)); if (k > .05) sc.put('ball', X - (s ? Math.sin(s[0]) * pull * .5 : 0), y, z, BR * 2 * k, BR * 2 * k, BR * 2 * k, tint(this.col(g.id), .08), { b: 0 }); if (s) { const v = Math.sqrt(s[1] * G) * S2, tf = 2 * v / G; for (let i = 1; i < 17; i++) { const w = i / 24 * tf, d = v * w; sc.put('ball', X + Math.sin(s[0]) * d, .4 * (1 - i / 24) + v * w - G * w * w / 2, -Math.cos(s[0]) * d, .13, .13, .13, this.col(g.id), { b: 0, a: clamp((17 - i) / 8, 0, 1) }); } } }
    this.bits = this.bits.filter(b => (b.t += dt) < .5); for (const b of this.bits) { b.vy -= 9 * dt; b.x += b.vx * dt; b.y = Math.max(.02, b.y + b.vy * dt); b.z += b.vz * dt; const s = b.s * (1 - b.t / .5); sc.put('box', b.x, b.y, -b.z, s, s, s, sand2, { b: 0 }); }
    if (!sc.render(c, this.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (this.demo) return; this.hud(c, t, top, now);
  }
  col(id) { return PAL[SLOT[id]]; }
  hud(c, t, top, now) {
    const { g, P } = this, A = g.area, x = g.W / 2, y = A.y + (g.land ? 4 : 10); for (const b of P.l) { const v = top.get(b.n); if (!v) continue; const p = this.sc.spot(b.x, .62, -b.z), k = this.score ? ease.back(clamp((now - this.score.t - (3 - v) * 0 - (v - 1) * 190) / 260, 0, 1)) : .78, r = 13 * k; if (r < 1) continue; dot(c, p.x, p.y, r + 2, T.bg); dot(c, p.x, p.y, r, g.color(b.id)); text(c, String(v), p.x, p.y + 1, 15 * k, onColor(b.id), { w: 800 }); }
    if (this.k < 0) return; const w = 30; for (let i = 0; i < ROUNDS; i++) { const X = x - ROUNDS * w / 2 + i * w + 2; box(c, X, y, w - 4, 6, 3, i < this.k ? T.sub : T.line); if (i === this.k) { const u = this.score ? 0 : clamp((this.stop - g.now()) / 1000 / TIME, 0, 1); if (u > 0) box(c, X, y, Math.max(6, (w - 4) * u), 6, 3, u < .3 ? COL[1] : T.ink); } }
    const s = (this.stop - g.now()) / 1000; if (!this.score && s < 5 && s > 0 && this.left > 0) { text(c, String(Math.ceil(s)), x, y + 34, 30, COL[1], { w: 800 }); if (Math.ceil(s) !== this.beep) { this.beep = Math.ceil(s); g.sfx('tick', { vol: .5 }); } }
    if (!g.plays) return; for (let i = 0; i < EACH; i++) { const X = x + (i - 1) * 26, Y = A.y + A.h - (g.land ? 14 : 24); dot(c, X, Y, 9, i < this.left ? g.color(g.id) : T.line); } if (this.k === 0 && this.left === EACH && t > .3 && !this.aim) text(c, 'Tire en arrière, puis lâche', x, A.y + A.h - (g.land ? 40 : 56), 17, T.ink, { w: 700, max: g.W - 24 });
  }
}
{ let v = null, was = 1e9, n = 1, at = 0, r = null; petanque.demo = [8.500, (c, t) => { const none = () => { }; if (t < was) { v?.close(); r = rng(21); v = new Terrain({ id: 1, ids: [0, 1, 2], others: [0, 2], outs: [], scores: {}, seed: 5, plays: false, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, live: () => true, now: () => v.clock, name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, fx: new Proxy({}, { get: () => none }) }); v.demo = true; v.clock = 0; v.on(-1, { k: 0, stop: 1e6 }); n = 1; at = 0; } const dt = clamp(t - was, 0, .1); was = t; v.clock = t * 1000; if (t >= at && n < 8) { at = t + .95; const id = n % 3, x = seatX([0, 1, 2], id), top = v.P.rank()[0], o = n > 3 && top && top.b.id !== id ? top.b : v.P.jack, D = Math.hypot(o.x - x, o.z), a = Math.atan2(o.x - x, o.z); v.on(-1, { b: [n++, id, x, a + r.range(-.03, .03), (o === v.P.jack ? land(D) : D - .1) + r.range(-.3, .3), t * 1000 - 650] }); } v.q = c.getTransform().a; v.draw(c, dt || .016, t); }]; }
