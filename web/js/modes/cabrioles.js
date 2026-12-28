import { T, COL, SLOT, text } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q as Q, p as P } from '../core/art.js';
import { PAL, fine } from './arena.js';
import { aide } from './aide.js';

/* ---------- Cabrioles ----------
 * Un couteau qui saute en tournant sur lui-même. Tout ce que la lame rencontre est tranché, et elle se plante en retombant. */
const G = 31, LONG = 1.75, GRIP = 1.1, TAU = Math.PI * 2, WIDE = 3.4, DOWN = -1.5;
/** Les tables, ce qu'il y a dessus, et les plaques brûlantes. Les mêmes pour tous. */
export class Tables {
  constructor(seed) { this.r = rng(mix(seed, 7800)); this.pl = []; this.o = []; this.hot = []; this.x = -3; this.h = 0; this.n = 0; }
  until(x) { while (this.x < x) this.more(); }
  add(x, y, w, h, o = {}) { this.o.push({ i: this.o.length, x, y, w, h, c: 1 + this.r.int(7), v: 1, ...o }); }
  more() {
    const { r } = this, n = this.n++, lv = Math.min(1, n / 11); if (n) { this.x += lerp(1.6, 3.4, lv) * r.range(.7, 1.15); this.h = clamp(this.h + r.range(-1.3, 1.3), -1.6, 2.2); } const a = this.x, h = this.h, len = (n ? 11 : 15) + r() * 8, b = a + len, p = { a, b, h, c: [1, 2, 3, 6, 5, 7][n % 6], n }; this.pl.push(p); let x = a + (n ? 2.6 : 7), last = '';
    while (x < b - 2.4) {
      let k; do k = n < 1 ? r.pick(['tour', 'rang']) : r.pick(['tour', 'tour', 'rang', 'tas', 'gel', 'fer', 'braise', 'or', ...lv > .4 ? ['fer', 'braise'] : []]); while (k === last || k === 'fer' && last === 'braise' || k === 'braise' && last === 'fer'); last = k; const c = 1 + r.int(7);
      if (k === 'tour') { const m = 3 + r.int(3 + Math.round(lv * 3)); for (let i = 0; i < m; i++) this.add(x + .5, h + i * .98, 1.1, .94, { c: (c + i) % 7 + 1 }); x += 1.1; }
      else if (k === 'rang') { const m = 3 + r.int(4); for (let i = 0; i < m && x < b - 1.2; i++) { this.add(x + .45, h, .9, .9, { kind: 'ball', c }); x += 1.12; } }
      else if (k === 'tas') { const m = 2 + r.int(2); for (let j = 0; j < m; j++) for (let i = 0; i < m - j; i++) this.add(x + .5 + i + j / 2, h + j * .98, .94, .94, { c: (c + j) % 7 + 1 }); x += m; }
      else if (k === 'gel') { this.add(x + .95, h, 1.9, 1.5 + r() * 1.2, { c, v: 2, kind: 'gel' }); x += 1.9; }
      else if (k === 'or') { this.add(x + .6, h + 3.4 + r() * 1.8, 1, 1, { v: 5, kind: 'or', c: 3 }); x += .6; }
      else if (k === 'fer') { this.add(x + .55, h, 1.1, 1.1 + r() * (.6 + lv * 1.6), { kind: 'fer', v: 0 }); x += 1.1; }
      else { const w = Math.min(b - x - 1.4, 1.8 + r() * (1 + lv * 1.8)); if (w > 1.2) { this.hot.push({ a: x, b: x + w, h }); x += w; } } x += lerp(2.1, 1.5, lv) + r() * 1.3;
    } this.x = b;
  }
  at(x) { for (let i = this.pl.length - 1; i >= 0; i--) { const p = this.pl[i]; if (x >= p.a) return x <= p.b ? p : null; } return null; }
  burn(x) { return this.hot.find(e => x > e.a && x < e.b); }
}
export class Knife {
  constructor(K) { Object.assign(this, { K, t: 0, x: 0, y: LONG - .28, vx: 0, vy: 0, a: -Math.PI / 2, va: 0, stuck: true, stun: 0, hit: -9, tapT: -9, row: 0, pts: 0, cut: new Set(), from: 0, ev: [], home: 0, far: 0 }); K.until(60); }
  clone() { const o = Object.create(Knife.prototype); Object.assign(o, this); o.ev = []; o.old = this.cut; o.cut = new Set(); return o; }
  has(i) { return this.cut.has(i) || !!this.old?.has(i); }
  go(t) { while (this.t < t - 1e-6) this.step(Math.min(t - this.t, 1 / 120)); }
  tap() { if (this.t < this.stun) return; this.vx = 6.7; this.vy = this.stuck ? 12.6 : 10.8; this.va = -8.7; this.tapT = this.t; this.stuck = false; this.ev.push(['saut']); }
  tip(k = LONG) { return [this.x + Math.cos(this.a) * k, this.y + Math.sin(this.a) * k]; }
  /** Retour sur la table, juste avant l'endroit raté. */
  back(x, why) { this.K.pl.length; const p = this.K.at(x) ?? this.K.pl[0]; this.ev.push([why, this.x, this.y]); this.x = clamp(x, p.a + .5, p.b - .5); this.y = p.h + LONG - .28; this.a = -Math.PI / 2; this.va = this.vx = this.vy = 0; this.stuck = true; this.stun = this.t + 1; this.row = 0; this.bad = (this.bad ?? 0) + 1; }
  step(dt) {
    const t = this.t += dt, K = this.K; if (t < this.stun || this.stuck) return; K.until(this.x + 60); const down = Math.sin(this.a) < -.62 && t - this.tapT > .36; this.vy -= G * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.a += this.va * (down ? .16 : 1) * dt; if (this.x > this.far) this.far = this.x;
    for (; this.from < K.o.length && K.o[this.from].x < this.x - 6; this.from++); const pts = [.3, .7, 1.1, 1.45, LONG].map(k => this.tip(k)), grip = [this.tip(-GRIP), this.tip(-GRIP * .6)], inside = (o, [x, y], e = .06) => Math.abs(x - o.x) < o.w / 2 + e && y > o.y - e && y < o.y + o.h + e;
    for (let i = this.from; i < K.o.length; i++) {
      const o = K.o[i]; if (o.x > this.x + 4) break; if (this.has(o.i)) continue; const blade = pts.some(p => inside(o, p)); if (o.kind === 'fer') { if ((blade || grip.some(p => inside(o, p))) && t - this.hit > .2) { this.hit = t; const over = this.y > o.y + o.h + .3 && this.vy < 0; if (over) { this.vy = 7; this.vx = 3.2; } else { this.vx = this.x < o.x ? -3.4 : 3.4; this.vy = 6.5; } this.va = over ? -8 : 7; this.row = 0; this.bump = (this.bump ?? 0) + 1; this.ev.push(['fer', o]); } continue; }
      if (blade) { this.cut.add(o.i); this.row++; this.pts += o.v; this.ev.push(['tranche', o, this.row]); } else if (t - this.hit > .3 && inside(o, grip[0], 0) && this.vy < 0) { this.hit = t; this.vy = 6.4; this.va = -8.7; this.vx = Math.max(3, this.vx * .7); this.ev.push(['toc']); }
    }
    const [tx, ty] = this.tip(), [bx, by] = grip[0], p = K.at(tx), q = K.at(bx), m = K.at(this.x);
    if (m && this.y < m.h - .25) { if (this.vx > 0) { this.vx = -2.4; this.x = Math.min(this.x, m.a - .02); this.ev.push(['toc']); } } else if (p && ty <= p.h && this.y > p.h - .1) {
      const e = K.burn(tx); if (e) return this.back(e.a - .7, 'brule'); if (Math.sin(this.a) < -.36) { this.y += p.h - .28 - ty; this.stuck = true; this.vx = this.vy = this.va = 0; const n = this.row, v = Math.floor(n / 4); this.pts += v; this.row = 0; this.home = this.x; this.ev.push(['plante', n, v]); return; }
      if (t - this.hit > .12) { this.hit = t; this.vy = 6.2; this.va = -9; this.y += p.h - ty; this.ev.push(['toc']); }
    } if (q && by <= q.h && this.y > q.h - .1 && t - this.hit > .12 && this.vy < 0) { this.hit = t; this.vy = 6.6; this.va = -9; this.vx = Math.max(2.6, this.vx * .7); this.y += q.h - by; const e = K.burn(bx); if (e) return this.back(e.a - .7, 'brule'); this.ev.push(['toc']); }
    if (this.y < Math.min(...K.pl.filter(e => Math.abs((e.a + e.b) / 2 - this.x) < 30).map(e => e.h), 0) - 7) { const l = K.pl.filter(e => e.a <= this.x + .5); this.back((l.at(-1) ?? K.pl[0]).b - .9, 'tombe'); }
  }
  get score() { return this.pts + Math.max(0, Math.floor(this.far / 5)); }
}
/** Le robot essaie dans sa tête : sauter maintenant, ou attendre. */
export const brain = (m, rnd, lv, st) => {
  if (m.t < (st.next ?? .5) || m.t < m.stun) return; st.next = m.t + lerp(.2, .07, lv) + rnd() * .06; if (m.t - m.tapT < .24) return; const see = tap => { const o = m.clone(), x = o.x, p = o.pts, bad = o.bad ?? 0, bump = o.bump ?? 0; if (tap) o.tap(); for (let i = 0; i < 46 && !o.stuck; i++) o.step(1 / 40); return (o.pts - p) + (o.x - x) * .4 - ((o.bad ?? 0) - bad) * 14 - ((o.bump ?? 0) - bump) * 5 + (o.stuck ? 1 : 0) + rnd() * (1 - lv) * 7; };
  if (m.stuck) { if (m.t > (st.rest ?? 0)) { st.rest = 0; m.tap(); } return; } if (see(true) > see(false) + .6) { m.tap(); if (rnd() < .3) st.next += (1 - lv) * .4; } else st.rest = m.t + (1 - lv) * .5 * rnd();
};
export const cabrioles = {
  id: 'cabrioles', name: 'Cabrioles', cat: 'courses', rule: 'Touche pour faire sauter le couteau. Tranche tout, sauf le métal.', secs: 75, wide: true,
  how: 'Chaque touche relance le couteau, même en l\'air, et il fait un tour complet. La lame tranche tout ce qu\'elle rencontre et se plante dans la table. Quatre choses tranchées sans te planter valent un point de plus. Le métal te renvoie en arrière, le rouge brûle, et le vide te fait perdre une seconde.',
  art: P('M13.500 1.500L18.500 6.500L9.500 15.500L4.500 14.500Z', 'G') + P('M5.500 13L10 17.500L8 19.500L3.500 15Z', 'K') + P('M3.800 16L7.200 19.400L4.300 22.300L1 19Z', 'R') + Q(14.5, 13.5, 8, 'Y', 1.4),
  client: g => new Kitchen(g),
  bot(b) { const m = new Knife(new Tables(b.seed)), st = {}; let said = 0; return { tick(t) { while (m.t < t) { brain(m, b.rng, b.level, st); m.step(1 / 60); } m.ev.length = 0; b.score(m.score); if (t - said > .08) { said = t; b.cast([+t.toFixed(2), +m.x.toFixed(2), +m.y.toFixed(2), +m.a.toFixed(2)]); } } }; },
};
const STEEL = rgb('#D5DBE4'), DARK = rgb('#2B2F37'), IRON = rgb('#8D97A6'), GOLD = rgb('#E4AF33'), LANE = -3.6;
class Kitchen {
  constructor(g) { this.g = g; this.K = new Tables(g.seed); this.me = new Knife(this.K); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.gh = {}; this.said = 0; this.bits = []; this.half = []; this.cx = 0; this.cy = 1; this.st = {}; this.shine = -9; }
  close() { this.sc.close(); }
  down() { this.moved = true; if (this.g.live()) this.me.tap(); } key(e) { if (e.key === ' ' || e.key === 'ArrowUp') this.down(); }
  on(f, d) { if (Array.isArray(d)) { const l = this.gh[f] ??= []; l.push(d); if (l.length > 20) l.shift(); } }
  bit(x, y, z, col, n, v = 4, s = .24) { for (let i = 0; i < n; i++) this.bits.push({ x, y, z: z + (Math.random() - .5), vx: (Math.random() - .3) * v, vy: Math.random() * v + 1, vz: (Math.random() - .5) * v, t: 0, col, s: s * (.5 + Math.random() * .7) }); if (this.bits.length > 180) this.bits.splice(0, 50); }
  events() {
    const g = this.g, m = this.me, at = (x, y) => this.sc.vp ? this.sc.spot(x, y, 0) : { x: g.W / 2, y: g.H / 2 }; for (const [k, o, d] of m.ev) {
      if (k === 'saut') { g.sfx('swish', { vol: .4, rate: 1.25 }); g.buzz('tick'); }
      else if (k === 'tranche') { const c = o.kind === 'or' ? GOLD : PAL[o.c]; this.half.push({ o, t: m.t, vx: m.vx * .2 }); this.bit(o.x, o.y + o.h / 2, 0, c, o.kind === 'gel' ? 8 : 4, 5); g.note(Math.min(16, 1 + d), { vol: .55 }); g.sfx('slice', { vol: .45, rate: .9 + Math.min(.6, d * .05) }); g.buzz('click'); if (o.v > 1) { const p = at(o.x, o.y + o.h + .6); g.gain(o.v, p.x, p.y, { size: o.v > 2 ? 34 : 24 }); if (o.v > 2) { g.sfx('win', { vol: .3 }); g.buzz('heavy'); } } }
      else if (k === 'plante') { g.sfx('place', { vol: .55, rate: .85 }); g.buzz('click'); this.shine = m.t; const [x, y] = m.tip(); this.bit(x, y + .2, 0, STEEL, 3, 3, .14); if (o > 5) { const p = at(m.x, m.y + 1.8); g.fx.text(p.x, p.y, `${o} d'un coup`, { size: 22 + Math.min(14, o) }); } }
      else if (k === 'fer') { g.sfx('hit', { vol: .7, rate: 1.4 }); g.buzz('heavy'); g.fx.shake(8); const [x, y] = m.tip(); this.bit(x, y, 0, [1, .88, .45], 9, 8, .13); }
      else if (k === 'toc') { g.sfx('tap', { vol: .5, rate: .7 }); g.buzz('tick'); }
      else if (k === 'brule' || k === 'tombe') { g.sfx(k === 'brule' ? 'zap' : 'lose', { vol: .6 }); g.buzz('fall'); g.fx.shake(12); if (k === 'brule') this.bit(o, d - 1, 0, PAL[1], 16, 7, .3); }
    } m.ev.length = 0;
  }
  col(id) { return PAL[SLOT[id]]; }
  past(id, t) { const l = this.gh[id]; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.3); return Math.abs(b[1] - a[1]) > 6 ? b : [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), b[3] - a[3] > 4 ? b[3] : lerp(a[3], b[3], k)]; } return l[0]; }
  /** Le couteau : une lame qui s'affine, une garde, un manche à la couleur du joueur. */
  knife(x, y, z, a, col, s = 1, dim = 1) { const sc = this.sc, th = a - Math.PI / 2, c = Math.cos(a), n = Math.sin(a), q = tilt(0, 1, th), r = tilt(0, 1, th + Math.PI), o = { a: dim }, on = (mesh, k, side, w, h, d, tone, e = {}) => sc.put(mesh, x + (c * k - n * side) * s, y + (n * k + c * side) * s, z, w * s, h * s, d * s, tone, { b: .03, q, ...o, ...e }); on('box', .1, 0, .5, 1.12, .12, STEEL); for (let i = 0; i < 9; i++) { const u = (i + 1) / 9, w = .5 * Math.sqrt(1 - u * u * .97); on('box', 1.2 + i * .061, -(.5 - w) / 2, w, .066, .115, STEEL, { b: 0 }); } on('box', .14, .235, .07, 1.05, .13, [1, 1, 1], { pat: 4 }); on('box', 0, 0, .62, .16, .3, DARK, { b: .05 }); on('box', 0, 0, .36, GRIP, .34, col, { q: r, b: .12 }); for (const k of [-.35, -.72]) on('box', k, 0, .1, .1, .37, tint(col, .55), { b: .04 }); }
  thing(o, x, y, z, w, h, d, t, tone, q = null) { const sc = this.sc, k = q ? { q } : {}; if (o.kind === 'ball') sc.put('ball', x, y, z, w, h, d, tone, { b: 0, ...k }); else if (o.kind === 'or') sc.put('ball', x, y, z, w, h, d, tone, { b: 0, pat: 5, ...k }); else sc.put('box', x, y, z, w, h, d, tone, { b: o.kind === 'gel' ? .3 : .1, ...k }); }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark; if (!g.demo) fine.feel(dt); if (t > 0 && g.live()) { if (g.demo || this.pilot) while (m.t < t) { brain(m, this.rob ??= rng(5), .92, this.st); m.step(1 / 60); } else m.go(t); this.events(); if (!g.demo) { g.score(m.score); const n = performance.now(); if (n - this.said > 80) { this.said = n; g.cast([+t.toFixed(2), +m.x.toFixed(2), +m.y.toFixed(2), +m.a.toFixed(2)]); } } }
    const tall = W / H < 1, e = Math.min(1, dt * 7); if (Math.abs(this.cx - m.x) > 9) this.cx = m.x; this.cx += (m.x - this.cx) * e; this.cy += ((m.y - .6) * .62 + .6 - this.cy) * e * .7; sc.view(this.cx + (tall ? 2.3 : 3.6), this.cy + (tall ? 1.1 : .6), tall ? -.6 : 0, tall ? 15.5 : 12.5, .4, W, H, tall ? .98 : .74, tall ? .78 : .5); sc.far = 46; sc.span = 15; sc.at = [this.cx + 5, 0, -2]; sc.clear(); this.world(m, D, dt); const lit = m.t < m.stun && m.t % .24 < .12 ? .4 : 1; this.knife(m.x, m.y + (m.stuck ? Math.sin(Math.max(0, m.t - this.shine) * 70) * .05 * Math.max(0, 1 - (m.t - this.shine) * 4) : 0), 0, m.a, this.col(g.id), 1, lit);
    const tags = []; g.others.forEach((id, i) => { if (!this.gh[id]?.length || g.outs.includes(id)) return; const [, x, y, a] = this.past(id, t - .13); if (Math.abs(x - m.x) > 26) return; const z = LANE - i * 1.15; this.knife(x, y, z, a, this.col(id), .8, 1); tags.push([id, x, y + 1.9, z]); });
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), f = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + f); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, f);
    for (const [id, x, h, z] of tags) { const q = sc.spot(x, h, z); if (q.y < A.y + 14 || q.x < 20 || q.x > W - 20) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), q.x, q.y); text(c, g.name(id), q.x, q.y, 13, g.color(id), { w: 700 }); }
    if (t > .2 && t < 6 && g.plays && !this.moved) aide(c, 'Touche pour sauter', W / 2, A.y + A.h * .93);
  }
  world(m, D, dt) {
    const sc = this.sc, x0 = this.cx - 12, x1 = this.cx + 34, put = (...a) => sc.put(...a), leg = rgb(D ? '#262A32' : '#C9CED7');
    for (const p of this.K.pl) { if (p.b < x0 || p.a > x1) continue; const w = p.b - p.a, X = (p.a + p.b) / 2, col = PAL[p.c], top = D ? tint(col, -.42) : tint(col, .62); put('box', X, p.h - .5, 0, w, .5, WIDE, top, { b: .12 }); put('box', X, p.h - 1.25, 0, w - .5, .8, WIDE - .5, D ? tint(col, -.55) : tint(col, .32), { b: .1 }); for (const s of [p.a + 1.2, p.b - 1.2]) put('box', s, p.h - 13, 0, .8, 12, 1.6, leg, { b: .1 }); }
    for (const e of this.K.hot) { if (e.b < x0 || e.a > x1) continue; const w = e.b - e.a, X = (e.a + e.b) / 2; put('box', X, e.h - .06, 0, w, .12, WIDE + .06, PAL[1], { b: .03, pat: 5 }); for (let i = 0; i < 4; i++) put('box', X, e.h + .05, -1.2 + i * .8, w - .3, .06, .16, tint(PAL[1], .45), { b: .02, pat: 5 }); }
    for (let i = m.from; i < this.K.o.length; i++) { const o = this.K.o[i]; if (o.x > x1) break; if (m.has(o.i)) continue; const u = clamp((x1 - o.x) / 5, 0, 1); if (o.kind === 'fer') { put('box', o.x, o.y, 0, o.w, o.h, 2.3, D ? tint(IRON, -.2) : IRON, { b: .08 }); for (const s of [-1, 1]) for (const v of [.16, .72]) put('ball', o.x + s * .32, o.y + o.h * v, 1.08, .2, .2, .2, tint(IRON, -.35), { b: 0 }); continue; } const c = o.kind === 'or' ? GOLD : D ? tint(PAL[o.c], -.08) : PAL[o.c], f = o.kind === 'or' ? Math.sin(m.t * 3 + o.i) * .14 : 0; this.thing(o, o.x, o.y + f - (1 - u) * 2, 0, o.w * u, o.h * u, (o.kind === 'ball' || o.kind === 'or' ? o.w : 1.5) * u, m.t, c); }
    // Les moitiés tombent de chaque côté
    this.half = this.half.filter(e => m.t - e.t < 1.2); for (const e of this.half) { const u = m.t - e.t, o = e.o, d = o.kind === 'ball' || o.kind === 'or' ? o.w : 1.5, c = o.kind === 'or' ? GOLD : PAL[o.c]; for (const s of [-1, 1]) { const z = s * (d / 4 + .05 + u * 3.4), y = o.y + u * 2.6 - u * u * 11, q = tilt(1, 0, s * u * 3.2); this.thing(o, o.x + e.vx * u, y, z, o.w, o.h, d / 2, m.t, c, q); if (o.kind !== 'ball' && o.kind !== 'or' && u < .5) put('box', o.x + e.vx * u, y + .06, z - s * (d / 4 + .012), o.w - .12, o.h - .12, .03, tint(c, .6), { b: .01, q }); } }
    for (let i = Math.floor(x0 / 7); i * 7 < x1; i++) { const n = (i * 37 % 11 + 11) % 11, col = PAL[[1, 2, 3, 5, 6, 7][n % 6]]; if (n < 8) put('box', i * 7 + n * .3, -6 - n * .5 + Math.sin(m.t * .6 + i) * .25, -9 - n * 1.3, 2.4, 2.4 + n * .5, 2.4, tint(col, D ? -.4 : .5), { b: .2, yaw: i }); }
    this.bits = this.bits.filter(b => (b.t += dt) < .8); for (const b of this.bits) { b.vy -= 18 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = b.s * (1 - (b.t / .8) ** 3); put('box', b.x, b.y, b.z, k, k, k, b.col, { b: .03, yaw: b.t * 8 }); }
  }
}
const film = () => { let v = null, was = 1e9; return [7, (c, t) => { if (t < was) { v?.close(); const none = () => { }; v = new Kitchen({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 6, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) }); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 3); }]; };
cabrioles.demo = film();
