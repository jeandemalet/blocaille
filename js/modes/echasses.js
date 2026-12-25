import { T, COL, SLOT, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q as Q } from '../core/art.js';
import { hero } from '../core/ring.js';
import { PAL, fine } from './arena.js';
import { settled, coin } from './surf.js';

/* ---------- Échasses ----------
 * On file sur une route, perché sur une pile de cubes. Un mur garde ceux qui dépassent : il en faut toujours un de plus que lui. */
const V0 = 9.5, GAIN = 14.5, SLOW = 30, CREEP = .13, HALF = 2, MELT = 2.1, SIDE = 15, FULL = 12;
const run = t => t <= 0 ? V0 * t : (V0 + GAIN) * t + GAIN * SLOW * (Math.exp(-t / SLOW) - 1) + CREEP * t * t / 2, speed = t => V0 + GAIN * (1 - Math.exp(-Math.max(0, t) / SLOW)) + CREEP * Math.max(0, t);
export class Road {
  constructor(seed) { this.r = rng(mix(seed, 6600)); this.o = []; this.s = 24; this.stock = 2; this.k = 0; this.last = 0; }
  until(s) { while (this.s < s) this.more(); }
  gems(x, s, n, X = x) { for (let i = 0; i < n; i++) this.o.push({ k: 'piece', x: lerp(x, X, i / n), s: s + i * 1.5 }); }
  /** Un tronçon : des cubes à ramasser, puis un mur ou de la lave, un peu plus durs à chaque fois. */
  more() {
    const r = this.r, k = this.k++, lv = Math.min(1, k / 20), m = 2 + r.int(3), gap = lerp(5.6, 9, lv); let got = 0, x = this.last; for (let i = 0; i < m; i++) { const h = 1 + (r() < .3 + lv * .2 ? 1 : 0) + (r() < lv * .2 ? 1 : 0), X = clamp(x + (r.int(5) - 2) * (1 + lv * .5), -HALF, HALF) | 0; if (r() < .45) this.gems(x, this.s - gap + 2, 3, X); this.o.push({ k: 'cube', x: X, s: this.s, h, i: this.o.length }); got += h; x = X; this.s += gap; }
    this.s += 1.5 + lv * 2; const twice = k > 7 && r() < .22 + lv * .15 ? 2 : 1; for (let j = 0; j < twice; j++) {
      const most = Math.max(0, Math.floor(this.stock + got * (.72 + lv * .16)) - 1), low = Math.min(most, k < 2 && !j ? 1 : Math.max(1, Math.round(got * lerp(.5, 1.06, lv) / twice)), 7), best = r.int(5), twin = r() < .5 - lv * .35 ? clamp(best + (r() < .5 ? 1 : -1), 0, 4) : best;
      if (k > 2 && r() < .3) { const L = Math.min(5, 2 + r.int(3) + (lv > .5 ? 1 : 0)), all = most > L && r() < .25 + lv * .2, free = all ? -9 : r.int(5) - 2; this.o.push({ k: 'lave', s: this.s, len: L * MELT, free, i: this.o.length }); if (all) this.stock -= L; this.s += L * MELT + gap; if (!all && r() < .6) this.gems(free, this.s - gap - L * MELT + 1, 3 + L); x = all ? x : free; }
      else { const h = Array.from({ length: 5 }, (_, i) => i === best || i === twin ? low : low + 1 + r.int(2 + Math.round(lv * 2))); if (k < 3) h[r.int(5)] = Math.max(0, low - 1); this.o.push({ k: 'mur', s: this.s, h, i: this.o.length }); this.stock -= Math.min(...h); this.s += gap * (twice > 1 && !j ? 1.25 : 1.05); x = best - 2; }
    }
    this.stock = clamp(this.stock + got, 2, 11); this.last = x; if (this.o.length > 900) { this.cut = (this.cut ?? 0) + 300; this.o.splice(0, 300); }
  }
}
export class Rider {
  constructor(road) { Object.assign(this, { K: road, t: 0, s: 0, x: 0, to: 0, n: 2, y: 0, vy: 0, vx: 0, coins: 0, pts: 0, dead: false, ev: [], got: new Set(), left: [], floor: 0, hot: 0, hop: 0, more: 0 }); }
  go(t) { while (this.t < t - 1e-6 && !this.dead) this.step(Math.min(t - this.t, 1 / 60)); }
  /** Hauteur du mur sous mes cubes : la plus haute des colonnes touchées pour de bon. */
  over(h, x = this.x) { let m = 0; for (let c = -2; c <= 2; c++) if (Math.abs(x - c) < .74) m = Math.max(m, h[c + 2]); return m; }
  step(dt) {
    const was = this.s; this.t += dt; this.s = run(this.t); const x = this.x, v = SIDE + speed(this.t) * .25; this.x += clamp(this.to - this.x, -v * dt, v * dt); this.vx = (this.x - x) / dt; this.K.until(this.s + 130); const s = this.s; let ground = 0;
    for (const o of this.K.o) {
      if (o.s > s + 1) break; if (o.s < s - 16 || this.got.has(o)) { if (o.k === 'mur' && this.got.has(o) && s < o.s + 1.5) ground = Math.max(ground, o.paid ?? 0); continue; }
      if (o.k === 'cube') { if (s > o.s - .85 && s < o.s + .9 && Math.abs(this.x - o.x) < .94) { this.got.add(o); const k = Math.min(o.h, FULL - this.n); this.n += k; this.more += o.h - k; this.hop = 1; this.ev.push(['cube', o, o.h - k]); } }
      else if (o.k === 'piece') { if (Math.abs(s - o.s) < .8 && Math.abs(this.x - o.x) < .85) { this.got.add(o); this.coins++; this.ev.push(['piece', o]); } }
      else if (o.k === 'mur') { if (s < o.s - .95) continue; this.got.add(o); const h = Math.max(0, this.over(o.h) - Math.round(Math.max(0, this.y - .2))); if (h >= this.n) { this.dead = true; this.ev.push(['mort']); this.pts = this.sum(); return; } o.paid = h; for (let i = 0; i < h; i++) this.left.push({ x: this.x, y: i, s: o.s - 1, t: this.t }); this.n -= h; if (h) { this.y = Math.max(this.y, h); ground = h; this.ev.push(['mur', h]); } else this.ev.push(['passe']); }
      else if (o.k === 'lave' && s > o.s + .2 && s < o.s + o.len - .2 && Math.abs(this.x - o.free) > .62) { this.hot += (s - was) / MELT; if (!this.wet) this.hot = Math.max(this.hot, .5); this.wet = s + 1; if (this.hot >= 1) { this.hot -= 1; if (this.n < 2) { this.dead = true; this.ev.push(['mort', 1]); this.pts = this.sum(); return; } this.n--; this.y += 1; this.left.push({ x: this.x, y: -.35, s, t: this.t, melt: true }); this.ev.push(['fond']); } }
    }
    if (this.wet && s > this.wet) { this.wet = 0; this.hot = 0; } if (this.y > ground) { this.vy -= 46 * dt; this.y += this.vy * dt; if (this.y <= ground) { if (this.vy < -7) this.ev.push(['pose', -this.vy]); this.y = ground; this.vy = 0; } } else { this.y = ground; this.vy = 0; } this.hop = Math.max(0, this.hop - dt * 5); this.pts = this.sum(); while (this.left.length && this.left[0].s < s - 14) this.left.shift();
  }
  sum() { return Math.floor(this.s / 10) + this.coins + this.more; }
}
/** Où aller : la meilleure colonne du prochain obstacle, sinon le prochain cube, sinon les pièces. */
export const brain = (m, rnd, lv, st = {}) => {
  const s = m.s, v = speed(m.t), l = m.K.o; let to = m.to; for (const o of l) { if (o.s < s + .4 && !(o.k === 'lave' && s < o.s + o.len) || m.got.has(o)) continue; const d = o.s - s; if (d > v * 1.25 + 4) break; if (o.k === 'piece') { if (d < 6 && rnd() < .7) { to = o.x; break; } continue; } if (st.o !== o) { st.o = o; st.off = rnd() < clamp((v - 13) / (15 + lv * 26), 0, .42) * (1.25 - lv) ? (rnd() < .5 ? -1 : 1) * rnd.range(.8, 1.7) : 0; st.at = m.t + (1 - lv) * .16; } if (m.t < st.at) break;
    if (o.k === 'cube') { const n = l.find(e => e.i > o.i && e.k !== 'piece'); to = o.x; if (n?.k === 'cube' && d < 1) to = n.x; } else if (o.k === 'lave') to = o.free > -3 ? o.free : m.x; else { let b = 0, q = 1e9; for (let c = -2; c <= 2; c++) { const w = o.h[c + 2] * 3 + Math.abs(c - m.x) * .3; if (w < q) { q = w; b = c; } } to = b; } to += st.off; break; } return clamp(to, -HALF, HALF);
};
export const echasses = {
  id: 'echasses', name: 'Échasses', cat: 'courses', rule: 'Glisse pour ramasser des cubes. Chaque mur en garde : garde-en toujours un.', secs: 130, wide: true,
  how: 'Ta pile avance toute seule, de plus en plus vite. Un cube ramassé te fait monter d\'un étage. Un mur arrête autant de cubes qu\'il est haut, la lave en fait fondre un à chaque pas. Vise la colonne la plus basse. Au-delà de douze, un cube vaut un point. Sans cube, c\'est fini. Le chemin parcouru et les pièces font le score.',
  art: Q(8.5, 15.5, 7, 'R', 1.4) + Q(8.5, 8.500, 6.400, 'R', 1.4) + Q(8.5, 1.500, 6.400, 'Y', 1.4) + Q(1, 15.500, 6, 'K', 1) + Q(17, 15.500, 6, 'K', 1) + Q(17, 9, 6, 'K', 1),
  server: s => ({ lost() { if (settled(s)) s.end(1.6); }, tick() { if (s.alive().length < 2 && settled(s)) s.end(1.4); } }),
  client: g => new Stilts(g),
  bot(b) { const m = new Rider(new Road(b.seed)), st = {}; let said = 0; return { tick(t) { if (!b.live()) return; while (m.t < t && !m.dead) { m.to = brain(m, b.rng, b.level, st); m.step(1 / 60); } m.ev.length = 0; b.score(m.pts); if (t - said > .09 || m.dead) { said = t; b.cast([+t.toFixed(2), +m.x.toFixed(2), +m.y.toFixed(2), m.n]); } if (m.dead) b.out(); } }; },
};
const WHITE = [1, 1, 1];
class Stilts {
  constructor(g) { this.g = g; this.K = new Road(g.seed); this.me = new Rider(this.K); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.gh = {}; this.said = 0; this.cx = 0; this.cy = 0; this.bits = []; this.lean = 0; this.tone = 0; if (g.demo) this.st = {}; }
  close() { this.sc.close(); }
  /** Le pouce glisse, la pile suit du même écart, où qu'on ait posé le doigt. */
  down(p) { if (this.pid !== undefined) return; this.pid = p.id; this.from = [p.x, this.me.to]; this.moved = true; } move(p) { if (p.id !== this.pid) return; const w = Math.min(this.g.W, 460) * .15; let to = this.from[1] + (p.x - this.from[0]) / w; if (Math.abs(to) > HALF) { this.from[0] = p.x - (clamp(to, -HALF, HALF) - this.from[1]) * w; to = clamp(to, -HALF, HALF); } this.me.to = to; } up(p) { if (p.id === this.pid) this.pid = undefined; } cancel() { this.pid = undefined; }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) this.me.to = clamp(Math.round(this.me.to) + d, -HALF, HALF); }
  on(f, d) { if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [] }; G.l.push(d); if (G.l.length > 20) G.l.shift(); } }
  lost(id) { const G = this.gh[id]; if (G) G.dead = true; this.g.fx.text(this.g.W / 2, this.g.area.y + 60, this.g.name(id) + ' est tombé', { size: 24, dur: 1.3 }); }
  tell(t, now) { const m = this.me, n = performance.now(); if (!now && n - this.said < 80) return; this.said = n; this.g.score(m.pts); this.g.cast([+t.toFixed(2), +m.x.toFixed(2), +m.y.toFixed(2), m.n]); }
  bit(x, y, s, col, n, v = 4) { for (let i = 0; i < n; i++) this.bits.push({ x, y, s, vx: (Math.random() - .5) * v, vy: Math.random() * v * .9 + 1, vs: (Math.random() - .3) * v, t: 0, col, z: .14 + Math.random() * .16 }); if (this.bits.length > 160) this.bits.splice(0, 60); }
  events() {
    const g = this.g, m = this.me; for (const [k, o, w] of m.ev) {
      if (k === 'cube') { const n = performance.now(); g.note(Math.min(15, m.n), { vol: .7 }); g.buzz('click'); this.bit(o.x, .5, o.s, this.col(g.id), 5, 5); const p = this.sc.vp && this.sc.spot(m.x, m.n + 1.6, 0); if (p && w) g.gain(w, p.x + 46, p.y, { size: 26 }); } else if (k === 'piece') { const n = performance.now(); this.tone = n - (this.tt ?? 0) < 420 ? Math.min(14, this.tone + 1) : 0; this.tt = n; g.note(this.tone + 3, { vol: .4 }); this.bit(o.x, .8, o.s, PAL[3], 3, 3); }
      else if (k === 'mur') { g.sfx('hit', { vol: .5 + o * .06, rate: 1.2 - o * .04 }); g.buzz(o > 2 ? 'heavy' : 'click'); g.fx.shake(3 + o * 2); this.bit(m.x, .6, m.s + .5, this.col(g.id), 4 + o * 2, 6); } else if (k === 'passe') g.sfx('swish', { vol: .4, rate: 1.4 }); else if (k === 'fond') { g.sfx('splash', { vol: .35, rate: 1.3 }); g.buzz('tick'); this.bit(m.x, .1, m.s, PAL[7], 6, 5); } else if (k === 'pose') { g.sfx('place', { vol: clamp(o / 30, .15, .5) }); this.squash = 1; }
      else if (k === 'mort') { g.sfx('crash'); g.fx.shake(20); g.buzz('fall'); this.fell = performance.now(); this.bit(m.x, m.y + .6, m.s + .6, this.col(g.id), 24, 9); this.tell(m.t, true); g.out(); }
    } m.ev.length = 0;
  }
  col(id) { return PAL[SLOT[id]]; }
  past(id, t) { const l = this.gh[id].l; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.4); return [t, lerp(a[1], b[1], k), Math.max(0, lerp(a[2], b[2], k)), a[3]]; } return l[0]; }
  pile(id, x, y, n, z, { a = 1, lean = 0, hop = 0, squash = 0, t = 0 } = {}) {
    const sc = this.sc, col = this.col(id), pale = tint(col, .2), up = hop * .5; for (let i = 0; i < n; i++) sc.put('box', x + lean * i * i * .006, y + i + (i ? up * Math.min(1, i / 2) : 0), z, .98 + squash * .06, .97 - squash * .05, .98 + squash * .06, i % 2 ? pale : col, { b: .12, a }); hero(sc, x + lean * n * n * .006, y + n + up, z, -Math.PI / 2 + lean * .5, tint(col, .3), { s: .82, run: 0, t, dim: a, squash });
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark; if (!g.demo) fine.feel(dt); if (t > 0 && g.live()) { if (this.st) while (m.t < t && !m.dead) { m.to = brain(m, this.rob ??= rng(5), 1, this.st); m.step(1 / 60); } else m.go(t); this.events(); if (!g.demo) this.tell(t); }
    const now = Math.max(0, t), foe = m.dead || !g.plays ? g.foes().find(i => this.gh[i]?.l.length) : undefined, tt = foe !== undefined ? now - .15 : m.dead ? this.end ??= m.t : now, s = run(tt); let tx = m.x, n = m.n; if (foe !== undefined) { const p = this.past(foe, tt); tx = p[1]; n = p[3]; }
    this.cx = lerp(this.cx, tx * .55, Math.min(1, dt * 8)); this.cy = lerp(this.cy, n, Math.min(1, dt * 3.5)); this.lean = lerp(this.lean, clamp(-m.vx * .09, -1, 1), Math.min(1, dt * 9)); this.squash = Math.max(0, (this.squash ?? 0) - dt * 6); const tall = W / H < 1, h = this.cy;
    sc.view(this.cx, .9 + h * .52, tall ? -4.6 : -3.4, (tall ? 11.6 : 8.6) + h * .72, .44 + h * .006, W, H, tall ? 1.02 : .84); sc.far = 92; sc.span = 20; sc.at = [0, 0, -10]; sc.bend = [.0022, Math.sin(s / 150) * .0021 + Math.sin(s / 61) * .0008, -4]; sc.clear(); this.world(s, tt, m, D);
    if (g.plays && !m.dead) this.pile(g.id, m.x, m.y, m.n, 0, { lean: this.lean, hop: m.hop, squash: this.squash, t: tt }); else if (this.fell && performance.now() - this.fell < 1100) { const u = (performance.now() - this.fell) / 1000; hero(sc, m.x + u * .6, Math.max(0, m.y + m.n + u * 5 - u * u * 11), s - run(m.t) - u * 2 + 1, -Math.PI / 2 + u * 7, tint(this.col(g.id), .3), { s: .82 }); }
    const tags = []; g.others.forEach((id, i) => { const G = this.gh[id]; if (!G?.l.length || G.dead) return; const own = id === foe, p = this.past(id, own ? tt : now - .13 - i * .03); if (own) { this.pile(id, p[1], p[2], p[3], 0, { t: tt }); tags.push([id, p[1], p[2] + p[3] + 1.6]); return; } if (Math.abs(p[1] - tx) < .8) return; const col = this.col(id); for (let j = 0; j < p[3]; j++) sc.put('box', p[1], p[2] + j, .9 + i * .3, .5, .92, .5, col, { b: .08, a: .32 }); hero(sc, p[1], p[2] + p[3], .9 + i * .3, -Math.PI / 2, tint(col, .3), { s: .55, dim: .5 }); if (t < 3.5) tags.push([id, p[1], p[2] + p[3] + 1.1]); });
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), e = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + e); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, e);
    for (const [id, x, h] of tags) { const q = sc.spot(x, h, 0); c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), q.x, q.y); text(c, g.name(id), q.x, q.y, 13, g.color(id), { w: 700 }); }
    if (g.plays) { const x = W - g.sr - 16, y = A.y + 20; c.fillStyle = COL[3]; c.beginPath(); c.arc(x - 9, y, 9, 0, 7); c.fill(); text(c, String(m.coins), x - 25, y + 1, 19, T.ink, { w: 800, al: 'right' }); } if (t > .2 && t < 4 && g.plays && !this.moved) text(c, 'Glisse pour bouger', W / 2, A.y + A.h * .9, 18, T.ink, { w: 700 });
  }
  world(s, t, m, D) {
    const sc = this.sc, far = 88, put = (...a) => sc.put(...a), road = rgb(D ? '#30353F' : '#F1F3F6'), line = rgb(D ? '#3B414D' : '#DDE1E7'), edge = rgb(D ? '#4A5160' : '#AEB5C1'), leg = rgb(D ? '#262A32' : '#C9CED7');
    for (let z = -8 - s % 8 + 8; z < far; z += 8) { const n = Math.round((s + z) / 8), Z = -z; put('box', 0, -.6, Z, 5.6, .6, 7.98, n % 2 ? road : tint(road, D ? .05 : -.03), { b: .05 }); for (const e of [-2.98, 2.98]) put('box', e, -.62, Z, .4, .98, 7.98, edge, { b: .08 }); for (const l of [-1.5, -.5, .5, 1.5]) put('box', l, .005, Z, .05, .01, 7.9, line, { b: 0 }); const q = (n * 7919) % 13; if (n % 2) { put('box', 0, -14, Z, 2.4, 13.4, 1.6, leg, { b: .1 }); } for (const e of [-1, 1]) { const w = (n * 31 + (e > 0 ? 17 : 5)) % 11; if (w < 6) { const col = PAL[[1, 2, 3, 5, 7, 4][w]], k = 1 + w % 3; for (let i = 0; i < k; i++) put('box', e * (7.2 + w % 4 * 1.3), -7 + i * 2.05 + Math.sin(t * .7 + n) * .25, Z + w * .4, 2, 2, 2, tint(col, (D ? -.25 : .32) + i * .06), { b: .2, yaw: n * .7 }); } } }
    const me = this.col(this.g.id), wall = [1, 7, 3, 5, 2, 6, 6, 6, 6, 6, 6]; for (const o of this.K.o) {
      const z = o.s - s; if (z > far) break; if (z < -9 && !(o.k === 'lave' && z + o.len > -9)) continue; const Z = -z, up = clamp((far - z) / 16, 0, 1), sink = (1 - up) * -3;
      if (o.k === 'cube') { if (m.got.has(o) && !m.dead || z < -6) continue; for (let i = 0; i < o.h; i++) put('box', o.x, i + sink, Z, .94, .94, .94, i % 2 ? tint(me, .16) : me, { b: .12 }); }
      else if (o.k === 'piece') { if (m.got.has(o) && !m.dead || z < -5) continue; put('cyl', o.x, .55 + sink, Z, .6, .14, .6, PAL[3], { b: .04, q: coin(t * 4 + o.s * .4) }); }
      else if (o.k === 'mur') { const low = Math.min(...o.h); o.h.forEach((h, i) => { for (let j = 0; j < h; j++) put('box', i - 2, j + sink, Z, .99, .99, .99, h === low ? rgb(D ? '#8790A0' : '#7F8896') : rgb(D ? '#5A6170' : '#59606D'), { b: .07 }); if (h) put('box', i - 2, h - .03 + sink, Z, .9, .07, .9, h === low ? PAL[3] : rgb(D ? '#717989' : '#6E7684'), { b: .03 }); }); }
      else { put('box', 0, -.06 + sink, Z - o.len / 2, 5.3, .1, o.len, rgb('#D8582A'), { b: .02, pat: 5 }); for (let i = 0; i < o.len * 1.4; i++) { const a = i * 2.399, x = Math.sin(a * 3.1) * 2.3, q = (t * .8 + i * .37) % 1; if (Math.abs(x - o.free) < .75) continue; put('ball', x, -.02 + sink, Z - (i / 1.4) % o.len, .5 * q, .24 * (1 - q) + .05, .5 * q, rgb('#F2A23C'), { b: 0, pat: 5 }); } if (o.free > -3) for (let i = 0; i < o.len / 2; i++) put('box', o.free, -.1 + sink, Z - 1 - i * 2, 1.26, .24, 1.94, tint(road, D ? .18 : 0), { b: .06 }); }
    }
    for (const e of m.left) { const u = m.t - e.t; if (e.melt) put('box', e.x, e.y - Math.min(1, u * 1.6), s - e.s, .98, .97, .98, tint(me, -.1), { b: .12 }); else { const z = s - e.s; if (z < 9) put('box', e.x + Math.sin(e.y * 5) * .1 * Math.min(1, u * 4), e.y, z + Math.min(.35, u * 2) * (1 + e.y * .1), .98, .97, .98, e.y % 2 ? tint(me, .16) : me, { b: .12, yaw: Math.sin(e.y * 3 + e.x) * .22 * Math.min(1, u * 5) }); } }
    const dt = .016; this.bits = this.bits.filter(b => (b.t += dt) < .7); for (const b of this.bits) { b.vy -= 14 * dt; b.x += b.vx * dt; b.y = Math.max(.05, b.y + b.vy * dt); b.s += b.vs * dt; const k = b.z * (1 - b.t / .7); put('box', b.x, b.y, s - b.s, k, k, k, b.col, { b: 0, yaw: b.t * 9 }); }
  }
}
const film = () => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; v = new Stilts({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 14, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) }); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 5); }]; };
echasses.demo = film();
