import { T, COL, SLOT, text, sign } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q as Q, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { hero } from '../core/ring.js';
import { PAL, fine } from './arena.js';
import { settled } from './surf.js';
import { aide, de } from './aide.js';

/* ---------- Copeaux ----------
 * On rabote une longue planche. Doigt posé, le copeau s'enroule et grossit ; doigt levé, il part rouler et casse les caisses.
 * Veines dorées qui comptent double, plaques qui glissent, caisses piégées, un coffre : la planche est tirée au sort. Une caisse cassée pile part chez le premier. */
const LIVES = 3, LATE = 70, SLIDE = 2.4, FULL = 40, REACH = 36, worth = p => p + Math.floor(p * p / 40), BLADE = .9, TAU = Math.PI * 2, WIDE = 3, speed = t => 9 + 13 * (1 - Math.exp(-Math.max(0, t) / 34)) + .09 * Math.max(0, t), rad = p => .42 + .83 * Math.sqrt(Math.min(FULL, p) / FULL);
export class Plank {
  constructor(seed) { this.r = rng(mix(seed, 7700)); this.metal = []; this.box = []; this.vein = []; this.s = 6; this.n = 0; this.chest = 3 + this.r.int(6); this.num = 0; }
  until(s) { while (this.s < s) this.more(); }
  /** Le bord d'une plaque à l'instant t : certaines vont et viennent. */
  edge(o, t) { return o.go ? o.s + Math.sin(t * o.go + o.ph) * SLIDE : o.s; }
  put(s, k, kind) { this.box.push({ s, k, max: k, i: this.num++, hit: -9, kind }); }
  /** Une caisse envoyée par un autre : au bout du premier groupe assez loin devant. */
  gift(s, k, by) { this.until(s + 130); const b = this.box, i = b.findIndex((o, i) => o.s > s + 42 && b[i + 1] && b[i + 1].s - o.s > 8); if (i < 0) return; b.splice(i + 1, 0, { s: b[i].s + 3.6, k, max: k, i: this.num++, hit: -9, by }); }
  /** Du bois, des plaques de métal au milieu, puis des caisses qui demandent une bonne part de ce qu'on pouvait raboter. */
  more() {
    const { r } = this, n = this.n++, lv = Math.min(1, n / 16); if (n === this.chest) { this.s += 26; this.vein.push({ s: this.s - 20, len: 18 }); this.s += 6; this.put(this.s, 24 + r.int(8), 'coffre'); this.s += 6; return; } const plates = n < 1 ? 0 : Math.min(4, r.int(2) + Math.round(lv * 2)); let eff = 0; for (let i = 0; i <= plates; i++) { const w = lerp(10, 8, lv) + r() * 7 - plates * .5; this.s += w; eff += Math.max(0, w - 2.8); const gold = r(), size = r.range(3, 5.5), go = r(), pace = r.range(1.6, 2.6), ph = r() * 6; if (gold < .3 && w > size + 3) { this.vein.push({ s: this.s - size - 1.5, len: size }); eff += size * .7; } if (i < plates) { const len = 1.8 + r() * (1.5 + lv * 3); if (n > 2 && go < .3) { this.s += SLIDE; eff -= SLIDE; this.metal.push({ s: this.s, len, go: pace, ph }); this.s += SLIDE; } else this.metal.push({ s: this.s, len }); this.s += len; } }
    const all = Math.max(2, Math.floor(eff * lerp(.52, .92, lv))), c = Math.min(all, 1 + r.int(n < 3 ? 1 : 3)), trap = r(); let left = all; for (let i = 0; i < c; i++) { const k = i === c - 1 ? left : Math.max(1, Math.round(left / (c - i) * r.range(.6, 1.3))); left -= k; if (k < 1) continue; this.s += 3.6; this.put(this.s, k, n > 2 && i < c - 1 && trap < .5 ? 'bombe' : undefined); if (left < 1) break; } this.s += 3; if (this.metal.length > 200) this.metal.splice(0, 80); if (this.vein.length > 60) this.vein.splice(0, 20);
  }
  plate(s, t) { return this.metal.find(o => { const a = this.edge(o, t); return s >= a && s < a + o.len; }); }
  rich(s) { return this.vein.some(o => s >= o.s && s < o.s + o.len); }
}
export class Planer {
  constructor(K) { Object.assign(this, { K, t: 0, s: 0, hold: false, on: false, p: 0, a: 0, coils: [], broke: 0, won: 0, n: LIVES, stun: -9, jam: -9, cut: [], ev: [], dead: false, pts: 0, from: 0 }); }
  go(t) { while (this.t < t - 1e-6 && !this.dead) this.step(Math.min(t - this.t, 1 / 60)); }
  get v() { return this.t < this.stun ? 0 : speed(this.t) * Math.min(1, .3 + (this.t - this.stun) * 1.4); }
  /** Les points comptent double dans les dernières secondes. */
  get twice() { return this.t > LATE ? 2 : 1; }
  /** Un copeau de force p entame une caisse ; rend ce qu'il lui reste. Pile le bon nombre : bonus, et la caisse part chez un autre. */
  bite(o, p) {
    const d = Math.min(p, o.k), pile = p === o.k && p > 2; o.k -= d; o.hit = this.t; this.broke += d; this.ev.push(['caisse', o, d]); if (o.k > 0) return 0;
    if (o.kind === 'coffre') { this.won += 40 * this.twice; this.ev.push(['coffre', o]); } else if (pile) { this.won += o.max * this.twice; this.ev.push(['pile', o]); }
    if (o.kind === 'bombe') for (const e of this.K.box) if (e !== o && e.k > 0 && e.s > o.s && e.s < o.s + 9) { this.broke += e.k; e.k = 0; this.ev.push(['caisse', e, 0]); } return p - d;
  }
  step(dt) {
    const t = this.t += dt, v = this.v, K = this.K; this.s += v * dt; K.until(this.s + 130); const s = this.s, want = this.hold && t > this.jam && t > this.stun && t > .1;
    if (!this.late && t > LATE) { this.late = true; this.ev.push(['double']); }
    if (want && K.plate(s + BLADE - .45, t)) { this.jam = t + .5; this.ev.push(['raye', Math.floor(this.p)]); this.p = 0; this.on = false; }
    else if (want) { if (!this.on) { this.on = true; this.cut.push({ a: s + BLADE, b: s + BLADE }); if (this.cut.length > 40) this.cut.shift(); } this.cut.at(-1).b = s + BLADE; this.p = Math.min(FULL, this.p + v * dt * (K.rich(s + BLADE) ? 2 : 1)); this.a += v * dt / rad(this.p); }
    else if (this.on) { this.on = false; const p = Math.floor(this.p); if (p > 0) { this.coils.push({ s: s + BLADE + rad(p), v: v + 17, p, a: this.a, z: s }); this.won += worth(p) * this.twice; this.ev.push(['part', p]); } this.p = 0; }
    for (const e of this.coils) { e.s += e.v * dt; e.a += e.v * dt / rad(e.p); }
    for (; this.from < K.box.length && K.box[this.from].s < s - 9; this.from++); for (let i = this.from; i < K.box.length; i++) {
      const o = K.box[i]; if (o.s > s + REACH + 6) break; if (o.k < 1) continue; for (const e of this.coils) if (e.p > 0 && o.k > 0 && e.s + rad(e.p) > o.s - .7) { e.p = this.bite(o, e.p); e.v *= .93; }
      if (this.on && this.p >= 1 && o.k > 0 && s + BLADE + rad(this.p) * 2 > o.s - .7) this.p = this.bite(o, Math.floor(this.p));
      if (o.k > 0 && o.kind === 'coffre' && s + .7 > o.s - .7) { o.k = 0; this.ev.push(['caisse', o, 0]); }
      if (o.k > 0 && s + .7 > o.s - .7) { o.k = 0; this.n--; this.stun = t + .65; this.p = 0; this.on = false; this.ev.push(['choc', o]); if (this.n < 1) { this.dead = true; break; } }
    }
    this.coils = this.coils.filter(e => e.p > 0 && e.s < s + REACH); this.pts = Math.floor(s / 10) + this.won;
  }
}
/** Raboter tant que c'est du bois, lâcher juste avant le métal ou devant une caisse. */
export const brain = (m, rnd, lv, st = {}) => {
  const s = m.s + BLADE, v = m.v, K = m.K; if (m.t < (st.wait ?? 0)) return m.hold; st.more ??= 0; const o = K.metal.find(e => K.edge(e, m.t) + e.len > s), O = o && K.edge(o, m.t + .08); if (o && st.o !== o) { st.o = o; st.more = rnd() < .2 + .3 * lv ? 0 : rnd() * 6 * lv; st.off = rnd() < .05 + (1 - lv) * .2 + m.t / 700 ? -rnd.range(.6, 2) : .3 + rnd() * (1.25 - lv) * 3.4; } if (o && s > O - v * .05 - .3 - st.off) { st.wait = m.t + .02; return s < O - 1 ? false : s < O && st.off < 0; }
  let need = 0, d = 99; for (let i = m.from; i < K.box.length; i++) { const e = K.box[i]; if (e.s > m.s + 30) break; if (e.k > 0 && e.s > m.s && e.kind !== 'coffre') { d = Math.min(d, e.s - m.s); need += e.k; } } need -= m.coils.reduce((a, e) => a + e.p, 0); if (m.on && m.p >= 1 && (need > 0 && m.p >= need + st.more || d < 2.6 + rad(m.p) * 2 + v * .1)) { st.wait = m.t + .09 + (1 - lv) * .14; return false; } return true;
};
/** Le mieux placé des autres encore en course, et la caisse qu'on lui envoie. */
const best = (ids, sc) => ids.length ? ids.reduce((a, b) => (sc[b] ?? 0) > (sc[a] ?? 0) ? b : a) : undefined, load = o => clamp(Math.round(o.max / 2), 2, 7);
export const copeaux = {
  id: 'copeaux', name: 'Copeaux', cat: 'courses', rule: 'Appuie pour raboter, lâche pour lancer ton copeau sur les caisses.', secs: 90, last: true, wide: true,
  how: 'Un copeau lancé rapporte sa force, et bien plus s\'il est long ; la veine dorée le fait grossir deux fois plus vite. Le nombre d\'une caisse dit combien il faut pour la casser. Pile ce nombre d\'un coup : un bonus, et la caisse part chez le premier. Une caisse noire fait sauter celles de derrière. Lève le doigt au-dessus du métal, sinon la lame accroche et le copeau est perdu. Trois chocs contre une caisse et c\'est fini. À la fin, tout compte double.',
  art: L('M9.500 14.500A3 3 0 1 1 12.500 11.500A5 5 0 1 1 7.500 6.500A7 7 0 0 1 15.500 13.500', 'O', 2) + Q(1, 17, 22, 'Y', 1).replace(/height="[^"]*"/, 'height="5"') + Q(17.5, 9.5, 6, 'R', 1),
  server: s => ({ lost() { if (settled(s)) s.end(1.6); }, tick() { if (s.alive().length < 2 && settled(s)) s.end(1.4); } }),
  client: g => new Shave(g),
  bot(b) { const m = new Planer(new Plank(b.seed)), st = {}, sc = {}; let said = 0; return { on(f, d) { if (Array.isArray(d)) sc[f] = d[3] ?? 0; else if (d?.x) m.K.gift(m.s, d.x, f); }, tick(t) { if (!b.live()) return; while (m.t < t && !m.dead) { m.hold = brain(m, b.rng, b.level, st); m.step(1 / 60); } for (const [k, o] of m.ev) if (k === 'pile') { const z = best(b.foes(), sc); if (z !== undefined) b.to(z, { x: load(o) }); } m.ev.length = 0; b.score(m.pts); if (t - said > .09 || m.dead) { said = t; b.cast([+t.toFixed(2), +m.s.toFixed(1), m.on ? Math.floor(m.p) : 0, m.pts]); } if (m.dead) b.out(); } }; },
};
const COAL = rgb('#2B2F37'), WOOD = rgb('#C98F52'), PALE = rgb('#EBCB98'), CURL = rgb('#DDAA66'), BARK = rgb('#8C5A2F'), LANE = [-4.2, 4.2, -7.4, 7.4, -10.6], SHIFT = 5;
class Shave {
  constructor(g) { this.g = g; this.K = new Plank(g.seed); this.me = new Planer(this.K); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.gh = {}; this.said = 0; this.bits = []; this.lift = 1; this.row = 0; if (g.demo) this.st = {}; else g.lives = { n: LIVES, max: LIVES }; }
  close() { this.sc.close(); }
  down(p) { if (this.pid !== undefined) return; this.pid = p.id; this.me.hold = true; this.moved = true; } up(p) { if (p.id === this.pid) this.cancel(); } cancel() { this.pid = undefined; this.me.hold = false; } key(e) { if (e.key === ' ') this.me.hold = !this.me.hold; }
  on(f, d) { if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [], coils: [], a: 0 }; G.l.push(d); if (G.l.length > 20) G.l.shift(); G.pts = d[3] ?? 0; } else if (d?.x && !this.me.dead) { const g = this.g; this.K.gift(this.me.s, d.x, f); g.sfx('warn', { vol: .5 }); g.buzz('twice'); g.fx.text(g.W / 2, g.area.y + g.area.h * .2, 'Une caisse ' + de(g.name(f)), { size: 20, color: g.color(f) }); } }
  lost(id) { const G = this.gh[id]; if (G) G.dead = true; this.g.fx.text(this.g.W / 2, this.g.area.y + 60, this.g.name(id) + ' est tombé', { size: 24, dur: 1.3 }); }
  tell(t, now) { const m = this.me, n = performance.now(); if (!now && n - this.said < 80) return; this.said = n; this.g.score(m.pts); this.g.cast([+t.toFixed(2), +m.s.toFixed(1), m.on ? Math.floor(m.p) : 0, m.pts]); }
  bit(x, y, s, col, n, v = 4, z = .3) { for (let i = 0; i < n; i++) this.bits.push({ x: x + (Math.random() - .5) * 1.8, y: y + Math.random() * .6, s, vx: (Math.random() - .5) * v, vy: Math.random() * v * .8 + 1.5, vs: (Math.random() - .2) * v, t: 0, col, z: z * (.5 + Math.random() * .7) }); if (this.bits.length > 200) this.bits.splice(0, 60); }
  tone(o) { return o.kind === 'bombe' ? COAL : o.kind === 'coffre' ? PAL[3] : o.by !== undefined ? PAL[SLOT[o.by]] : PAL[[1, 2, 6, 5, 7][o.i % 5]]; }
  events() {
    const g = this.g, m = this.me; for (const [k, o, d] of m.ev) {
      if (k === 'part') { g.sfx('swish', { vol: .5, rate: 1.3 - o * .012 }); g.buzz('click'); const q = this.sc.vp && this.sc.spot(0, 3.2, -4); if (q) g.gain(worth(o) * m.twice, q.x, q.y, { size: 20 + Math.min(20, o) }); }
      else if (k === 'caisse') { const p = this.sc.vp && this.sc.spot(0, 2.2, m.s - o.s); if (p && p.y > g.area.y && o.k < 1) g.fx.ring(p.x, p.y, 40 + Math.min(60, o.max * 4), 0); if (o.k < 1) { this.row = m.t - (this.rt ?? -9) < 4 ? Math.min(12, this.row + 1) : 0; this.rt = m.t; g.note(2 + this.row, { vol: .7 }); g.sfx('boom', { vol: clamp(.25 + o.max * .02, .25, .6), rate: 1.3 - Math.min(.5, o.max * .02) }); g.buzz(o.max > 8 ? 'heavy' : 'click'); g.fx.shake(2 + Math.min(9, o.max * .5)); this.bit(0, .5, o.s, this.tone(o), 9 + Math.min(16, o.max), 9, .5); } else { g.sfx('hit', { vol: .4 }); this.bit(0, .6, o.s - .8, this.tone(o), 5, 6, .3); } }
      else if (k === 'pile') { const p = this.sc.vp ? this.sc.spot(0, 3.4, m.s - o.s) : { x: g.W / 2, y: g.H / 2 }, z = g.plays ? best(g.foes(), Object.fromEntries(Object.entries(this.gh).map(([i, G]) => [i, G.pts]))) : undefined, Y = Math.max(g.area.y + 70, p.y); g.sfx('win', { vol: .35 }); g.buzz('heavy'); g.gain(o.max * m.twice, p.x, Y, { size: 30 }); if (z !== undefined) { g.to(z, { x: load(o) }); g.fx.text(p.x, Y - 34, 'Pile, chez ' + g.name(z), { size: 20, color: g.color(z) }); } else g.fx.text(p.x, Y - 34, 'Pile', { size: 24, color: COL[3] }); }
      else if (k === 'coffre') { chord(3, 5, .8); g.buzz('heavy'); g.gain(40 * m.twice, g.W / 2, g.area.y + g.area.h * .3, { size: 40 }); this.bit(0, .8, o.s, PAL[3], 26, 10, .4); }
      else if (k === 'double') { chord(3, 4, .8); g.sfx('go', { vol: .5 }); g.buzz('twice'); g.fx.text(g.W / 2, g.area.y + g.area.h * .24, 'Tout compte double', { size: 30, color: COL[7] }); }
      else if (k === 'raye') { g.sfx('zap', { vol: .5 }); g.buzz('twice'); g.fx.shake(8); this.bit(0, .3, m.s + BLADE, CURL, 5 + Math.min(16, o), 7, .34); this.bit(0, .1, m.s + BLADE, [1, .9, .5], 8, 8, .13); if (o) g.fx.text(g.W / 2, g.area.y + g.area.h * .5, 'Métal', { size: 26, color: COL[1] }); }
      else if (k === 'choc') { g.sfx('crash'); g.fx.shake(18); g.buzz('fall'); this.bit(0, .5, o.s, this.tone(o), 22, 11, .5); if (g.lives) g.lives.n = m.n; if (m.dead) { this.fell = performance.now(); this.bit(0, .8, m.s, this.col(g.id), 20, 9, .4); this.tell(m.t, true); g.out(); } }
    } m.ev.length = 0;
  }
  col(id) { return PAL[SLOT[id]]; }
  past(id, t) { const l = this.gh[id].l; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.4); return [t, lerp(a[1], b[1], k), b[2] < a[2] ? 0 : lerp(a[2], b[2], k)]; } return l[0]; }
  /** Le copeau : une spirale de lattes, posée sur le bois, qui tourne en roulant. */
  coil(x, z, p, ang, y = 0, w = 1.9, dim = 1) { const sc = this.sc, R = rad(p), n = Math.round(9 + 17 * Math.sqrt(Math.min(FULL, p) / FULL)), turns = n / 9; for (let i = 0; i < n; i++) { const u = i / n, a = ang - u * turns * TAU, r = R * (1 - u * (.55 + .3 * Math.min(1, p / 20))); sc.put('box', x, y + R + Math.cos(a) * r - .05, z - Math.sin(a) * r, w - u * .14, .1, r * TAU * turns / n * 1.18 + .05, i < 2 ? BARK : i % 2 ? CURL : PALE, { b: .03, q: [Math.sin(-a / 2), 0, 0, Math.cos(-a / 2)], a: dim }); } }
  /** Le rabot et son pilote. */
  tool(x, z, id, up, t, s = 1, dim = 1) { const sc = this.sc, col = this.col(id), y = .16 + up * .5, o = { a: dim }; sc.put('box', x, y, z + .3 * s, 1.5 * s, .3 * s, 1.9 * s, col, { b: .1 * s, ...o }); for (const e of [-1, 1]) sc.put('box', x + e * .82 * s, y - .06, z + .2 * s, .16 * s, .52 * s, 2.2 * s, tint(col, -.25), { b: .06 * s, ...o }); sc.put('box', x, y + .02 * s, z - 1.02 * s, 1.7 * s, .08 * s, .95 * s, rgb('#C6CDD8'), { b: .02, q: tilt(1, 0, -.42 - (1 - up) * .16), ...o }); hero(sc, x, y + .3 * s, z + .45 * s, -Math.PI / 2, tint(col, .22), { s: .86 * s, run: 0, t, dim, squash: (1 - up) * .3 }); }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark; if (!g.demo) fine.feel(dt); if (t > 0 && g.live()) { if (this.st) while (m.t < t && !m.dead) { m.hold = brain(m, this.rob ??= rng(5), 1, this.st); m.step(1 / 60); } else m.go(t); this.events(); if (!g.demo) this.tell(t); }
    const now = Math.max(0, t), foe = m.dead || !g.plays ? g.foes().find(i => this.gh[i]?.l.length) : undefined, s = foe !== undefined ? this.past(foe, now - .15)[1] : m.s, tall = W / H < 1; this.lift = lerp(this.lift, m.on ? 0 : 1, Math.min(1, dt * 16)); if (m.on) { const n = performance.now(); if (n - (this.rub ?? 0) > 95) { this.rub = n; g.sfx('slice', { vol: .13, rate: .8 + m.p * .02 }); g.buzz('tick'); this.bit(0, .1, m.s + BLADE + .3, PALE, 1, 5, .16); } }
    const fov = tall ? .98 : .8; sc.view(tall ? .3 : 0, 1, tall ? -6.6 : -3.9, tall ? 17.5 : 13, .58, W, H, fov); sc.far = 78; sc.span = 21; sc.at = [0, 0, -11]; sc.bend = [.0021, Math.sin(s / 170) * .0016, -5]; sc.clear(); const nums = []; this.world(s, m, D, nums, foe !== undefined); const unit = .5 / Math.tan(fov / 2);
    if (g.plays && !m.dead) { const off = m.t < m.stun + .9 && m.t % .22 < .1 && m.t > m.stun ? .4 : 1; this.tool(0, 0, g.id, this.lift, now, 1, off); if (m.on && m.p > .3) { this.coil(0, -BLADE - .25 - rad(m.p), m.p, m.a); nums.push([String(Math.floor(m.p)), 0, rad(m.p) * 2 + .5, -BLADE - rad(m.p), .85, 1]); } } else if (this.fell && performance.now() - this.fell < 1100) { const u = (performance.now() - this.fell) / 1000; hero(sc, u * 1.4, Math.max(0, 1 + u * 7 - u * u * 13), .4 + u * 2, -Math.PI / 2 + u * 8, tint(this.col(g.id), .22), { s: .86 }); }
    for (const e of m.coils) { const z = s - e.s; if (z > -74) this.coil(0, z, e.p, e.a, Math.abs(Math.sin((e.s - e.z) * .5)) * .16); }
    const tags = []; g.others.forEach((id, i) => { const G = this.gh[id]; if (!G?.l.length || G.dead) return; const own = id === foe, [, S, p] = this.past(id, own ? now - .15 : now - .13), x = own ? 0 : LANE[i], z = s - S - (own ? 0 : SHIFT); if (z > 9 || z < -60) return; const up = G.up = lerp(G.up ?? 1, p > 0 ? 0 : 1, Math.min(1, dt * 14)); this.tool(x, z, id, up, now + i, own ? 1 : .8); if (p > .3) { G.a += dt * 13 / rad(p); G.p = p; this.coil(x, z - BLADE - rad(p), p, G.a, 0, own ? 1.9 : 1.6); } else if (G.p) { G.coils.push({ z: S + 1 + rad(G.p), p: G.p, a: G.a }); G.p = 0; } G.coils = G.coils.filter(e => { e.z += dt * 32; e.a += dt * 32 / rad(e.p); if (e.z > S + 38) return false; this.coil(x, s - e.z - (own ? 0 : SHIFT), e.p, e.a, 0, own ? 1.9 : 1.6); return true; }); if (own || i < 2 || z < -8) tags.push([id, x, 2, z]); });
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 });
    const A = g.area; for (const [n, x, y, z, k, own] of nums) { const p = sc.spot(x, y, z); if (!g.demo && p.y < A.y + 6) continue; const S = p.k * unit * k; if (own) { const w = S * (n.length * .62 + .6); c.fillStyle = T.ink; c.beginPath(); c.roundRect(p.x - w / 2, p.y - S * .68, w, S * 1.3, S * .4); c.fill(); sign(c, n, p.x, p.y, S, T.bg); } else sign(c, n, p.x, p.y, S, '#FFFFFF'); } if (g.demo) return;
    const y = A.y - (g.land ? 8 : 12), e = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + e); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, e);
    for (const [id, x, h, z] of tags) { const q = sc.spot(x, h, z); c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const X = clamp(q.x, 34, W - 34); c.strokeText(g.name(id), X, q.y); text(c, g.name(id), X, q.y, 13, g.color(id), { w: 700 }); }
    if (g.plays) text(c, `${m.pts} point${m.pts > 1 ? 's' : ''}`, W - g.sr - 16, A.y + 20, 19, T.ink, { w: 800, al: 'right' }); if (t > .2 && t < 5 && g.plays && !this.moved) aide(c, 'Appuie pour raboter', W / 2, A.y + A.h * .93);
  }
  world(s, m, D, nums, away) {
    const sc = this.sc, far = 76, put = (...a) => sc.put(...a), wood = D ? tint(WOOD, -.22) : WOOD, pale = D ? tint(PALE, -.24) : PALE, bark = D ? tint(BARK, -.2) : BARK, steel = rgb(D ? '#7C8798' : '#AEB8C6'), leg = rgb(D ? '#262A32' : '#C9CED7'), rail = rgb(D ? '#30353F' : '#E6D3B5');
    for (let z = -8 - s % 6 + 6; z < far; z += 6) { const n = Math.round((s + z) / 6), Z = -z; put('box', 0, -.7, Z, WIDE, .7, 5.97, m.t > LATE ? tint(PAL[7], n % 2 ? .1 : .22) : n % 2 ? wood : tint(wood, .07), { b: .05 }); put('box', 0, -1, Z, WIDE - .5, .32, 5.99, bark, { b: .04 }); for (let i = 0; i < 3; i++) put('box', ((n * 13 + i * 7) % 9 - 4) * .3, .002, Z + (n * 5 + i * 11) % 5 - 2, .05, .01, 1.8 + (n + i) % 3, tint(wood, -.13), { b: 0 }); if (n % 3 === 0) put('box', 0, -15, Z, 1.8, 14, 1.2, leg, { b: .1 }); this.g.others.forEach((id, i) => { if (!this.gh[id]?.l.length || this.gh[id].dead) return; put('box', LANE[i], -.5, Z, 2.2, .5, 5.9, n % 2 ? rail : tint(rail, D ? .06 : -.05), { b: .05 }); }); for (const e of [-1, 1]) { const w = (n * 31 + (e > 0 ? 17 : 5)) % 11; if (w < 4) { const col = PAL[[1, 2, 3, 5][w]]; put('box', e * (15 + w * 1.7), -8 + Math.sin(this.g.t() * .7 + n) * .3, Z, 2.6, 2.6 + w, 2.6, tint(col, D ? -.25 : .32), { b: .22, yaw: n * .7 }); } } }
    for (const o of this.K.vein) { const z = o.s - s; if (z > far) break; if (z + o.len < -8) continue; put('box', 0, .003, -z - o.len / 2, WIDE - .5, .014, o.len, D ? tint(PAL[3], -.12) : PAL[3], { b: 0 }); for (let q = .5; q < o.len; q += 1.4) for (const e of [-.7, .1, .8]) put('box', e, .012, -z - q, .09, .012, .8, tint(PAL[3], .45), { b: 0 }); }
    for (const o of this.K.metal) { const z = this.K.edge(o, m.t) - s; if (z > far) break; if (z + o.len < -8) continue; const Z = -z - o.len / 2; if (o.go) put('box', 0, -.035, -(o.s + o.len / 2 - s), .5, .08, o.len + SLIDE * 2, tint(steel, -.35), { b: .02 }); put('box', 0, -.04, Z, WIDE + .06, .1, o.len, steel, { b: .03 }); for (const q of [0, 1]) put('box', 0, -.03, -z - (q ? o.len - .14 : .14), WIDE + .12, .13, .28, PAL[1], { b: .03 }); for (const a of [-1, 1]) for (let q = .7; q < o.len - .4; q += 1.1) put('cyl', a * 1.15, .05, -z - q, .24, .06, .24, tint(steel, -.2), { b: .02 }); }
    if (!away) for (const e of m.cut) { const a = Math.max(e.a, s - 9), b = e.b; if (b - a < .1) continue; put('box', 0, .004, s - (a + b) / 2, 1.9, .012, b - a, pale, { b: 0 }); }
    if (!away) for (let i = this.me.from; i < this.K.box.length; i++) { const o = this.K.box[i], z = o.s - s; if (z > far) break; if (o.k < 1 || z < -7) continue; const rows = 1 + Math.min(2, o.max / 8 | 0), up = clamp((far - z) / 14, 0, 1), j = m.t - o.hit < .25 ? Math.sin((m.t - o.hit) * 50) * .12 : 0, col = this.tone(o); if (o.kind === 'coffre') { const y = -(1 - up) * 3; put('box', j, y, -z, 2.7, 1.3, 1.7, WOOD, { b: .12 }); put('box', j, y + 1.3, -z, 2.8, .7, 1.8, tint(WOOD, .1), { b: .3 }); for (const e of [-.95, .95]) put('box', e + j, y, -z, .34, 2.06, 1.88, PAL[3], { b: .08 }); put('box', j, y + .9, -z + .9, .6, .6, .16, PAL[3], { b: .06, pat: 5 }); nums.unshift([String(o.k), j, y + .5, -z + .95, 1.2]); continue; } for (let r = 0; r < rows; r++) for (const e of [-.64, .64]) put('box', e + j + (r % 2 ? .05 : 0), r * 1.22 - (1 - up) * 3, -z, 1.22, 1.2, 1.22, (r + (e > 0 ? 1 : 0)) % 2 ? tint(col, .12) : col, { b: .13 }); if (z < 46) nums.unshift([String(o.k), j, rows * .61 - (1 - up) * 3, -z + .64, o.k > 9 ? 1.35 : 1.25]); }
    const dt = .016; this.bits = this.bits.filter(b => (b.t += dt) < .85); for (const b of this.bits) { b.vy -= 17 * dt; b.x += b.vx * dt; b.y = b.y + b.vy * dt; if (b.y < .05 && Math.abs(b.x) < WIDE / 2) { b.y = .05; b.vy *= -.4; } b.s += b.vs * dt; const k = b.z * (1 - (b.t / .85) ** 3); put('box', b.x, b.y, s - b.s, k, k, k, b.col, { b: .04, yaw: b.t * 9 }); }
  }
}
const film = () => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { v?.close(); const none = () => { }; v = new Shave({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 14, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) }); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 4); }]; };
copeaux.demo = film();
