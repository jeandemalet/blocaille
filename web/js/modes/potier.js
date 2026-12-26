// Le potier : la terre tourne, le doigt la creuse ou la tire. Il faut refaire le vase du modèle, parfois de mémoire, parfois à l'envers.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { Scene, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { l as L, p as P } from '../core/art.js';
import { box, dot, line } from '../core/mini.js';
import { PAL, fine } from './arena.js';

const ROUNDS = 5, SECS = 22, SHOW = 5, N = 28, TALL = 2.4, RMIN = .2, RMAX = 1.16, FLAT = .74, BAKE = 4.4, STEP = TALL / N, BACK = -2.2;
const CLAY = [.82, .47, .3], WOOD = [.72, .55, .38];
/** Le modèle d'une manche, et sa règle : visible, caché au bout de cinq secondes, ou posé à l'envers. */
const plan = (seed, r) => {
  const a = rng(mix(seed, 5210)), kinds = ['voir', ...a.shuffle(['cache', 'envers', 'voir', 'cache'])], b = rng(mix(seed, 5300 + r * 17)), n = 4 + Math.min(2, r >> 1), pts = []; let up = b() < .5;
  for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j < 30; j++) { v = up === null ? b.range(.45, .9) : up ? b.range(.74, 1.1) : b.range(.26, .62); if (!i || Math.abs(v - pts[i - 1]) > .26) break; } pts.push(v); up = b() < .86 ? v < .68 : null; }
  const R = Array.from({ length: N }, (_, i) => { const x = i / (N - 1) * (n - 1), k = Math.min(n - 2, Math.floor(x)), f = x - k; return clamp(lerp(pts[k], pts[k + 1], f * f * (3 - 2 * f)), RMIN + .04, RMAX - .04); }); return { kind: kinds[r % kinds.length], R };
};
/** Ressemblance, de 0 à 100. */
const like = (R, M) => { let e = 0; for (let i = 0; i < N; i++) e += Math.abs(R[i] - M[i]); return Math.round(clamp(1 - (e / N - .012) / .27, 0, 1) * 100); };
const pack = R => R.map(v => Math.round(v * 100)), open = p => p.map(v => v / 100), flat = () => Array(N).fill(FLAT);
const good = p => Array.isArray(p) && p.length === N && p.every(v => Number.isFinite(v) && v >= RMIN * 100 - 1 && v <= RMAX * 100 + 1);

export const potier = {
  id: 'potier', name: 'Le potier', cat: 'adresse', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'La terre tourne. Creuse-la ou tire-la du doigt pour refaire le vase du modèle.',
  how: 'Pose le doigt sur le bord de la terre : elle le suit, vers l\'intérieur comme vers l\'extérieur. Un vase tout proche du modèle rapporte dix points, et le plus ressemblant de la manche en prend trois de plus. Attention : certains modèles disparaissent après cinq secondes, d\'autres sont posés à l\'envers.',
  art: P('M8.500 2.500H15.500L14.500 6C18.500 8.500 19 13.500 14.500 17.500H9.500C5 13.500 5.500 8.500 9.500 6Z', 'O') + L('M8.300 11.500H15.700', 'W', 1.700) + L('M5 20.500H19', 'K', 3),
  server(s) {
    let r = -1, ph = '', end = 0, got = {}, done = new Set(); const next = () => { if (++r >= ROUNDS || s.alive().length < 2 && s.ids.length > 1) { ph = ''; s.end(.3); return; } ph = 'tour'; got = {}; done = new Set(); end = Math.max(s.now(), s.at) + SECS * 1000 + 700; s.all({ r, end }); };
    const bake = () => { ph = 'four'; const M = plan(s.seed, r).R, m = {}, p = {}; for (const id of s.alive()) { p[id] = got[id] ?? pack(flat()); m[id] = like(open(p[id]), M); } const top = Math.max(0, ...Object.values(m)), b = Object.keys(m).filter(i => m[i] === top && top > 30).map(Number); for (const id in m) s.add(+id, Math.round(m[id] / 10) + (b.includes(+id) ? 3 : 0)); s.all({ m, p, b }); s.after(BAKE, next); };
    const ready = () => { if (ph === 'tour' && s.alive().every(i => done.has(i))) { ph = 'att'; s.after(.5, bake); } };
    return { init: () => s.after(0, next), lost: ready, on(id, d) { if (ph !== 'tour' || d.r !== r) return; if (good(d.p)) got[id] = d.p; if (d.f && !done.has(id)) { done.add(id); s.all({ d: id }); ready(); } }, tick() { if (ph === 'tour' && s.now() > end + 500) bake(); } };
  },
  client: g => new Wheel(g),
  bot(b) {
    let r = -1, from = 0, goal = null, len = 0, said = 0, sent = true; return {
      on(f, d) { if (f !== -1 || d.r === undefined) return; r = d.r; const M = plan(b.seed, r), amp = lerp(.2, .05, b.level) * (M.kind === 'voir' ? 1 : 1.5), a = b.rng() * 6, k = b.rng.range(.25, .6), o = (b.rng() - .5) * amp; goal = M.R.map((v, i) => clamp(v + o + Math.sin(i * k + a) * amp * .8 + (b.rng() - .5) * amp * .3, RMIN, RMAX)); from = Math.max(b.now(), b.at) + 900; len = b.rng.range(8, 15) * 1000; sent = false; },
      tick() { if (sent || !goal) return; const u = clamp((b.now() - from) / len, 0, 1); if (b.now() - said > 230) { said = b.now(); const R = goal.map((v, i) => lerp(FLAT, v, ease.io(clamp(u * 1.9 - i / N * .9, 0, 1)))); b.cast({ v: pack(R), r }); } if (u >= 1) { sent = true; b.send({ r, p: pack(goal), f: 1 }); } },
    };
  },
};

class Wheel {
  constructor(g) { this.g = g; this.sc = new Scene(); this.sc.ground.mode = 3; this.R = flat(); this.r = -1; this.live = {}; this.shown = {}; this.bits = []; this.spin = 0; this.done = {}; this.end = 0; this.born = 0; this.wet = 0; }
  close() { this.sc.close(); }
  on(f, d) {
    const g = this.g, now = performance.now(); if (f !== -1) { if (d.v && d.r === this.r) { if (f !== g.id) this.live[f] = open(d.v); else if (!this.used) this.R = open(d.v); } return; }
    if (d.r !== undefined) { this.r = d.r; this.end = d.end; this.M = plan(g.seed, d.r); this.R = flat(); this.live = {}; this.done = {}; this.fin = false; this.used = false; this.mk = null; this.born = now; this.hid = false; this.sent = ''; this.cut = false; this.f = null; g.side = `${d.r + 1} sur ${ROUNDS}`; g.sfx('drop', { vol: .7, rate: .8 }); g.buzz('click'); }
    if (d.d !== undefined) { this.done[d.d] = now; if (d.d !== g.id) g.sfx('pop', { vol: .4 }); }
    if (d.m) { this.mk = d.m; this.best = d.b; this.mt = now; this.f = null; this.told = false; for (const i in d.p) if (+i === g.id) this.R = open(d.p[i]); else this.live[i] = open(d.p[i]); g.sfx('swish', { vol: .7 }); g.sfx('splash', { vol: .35, rate: .7 }); }
  }
  get able() { const g = this.g; return g.plays && g.live() && this.r >= 0 && !this.mk && !this.fin && performance.now() - this.born > 500; }
  /** Cadre : mon tour au milieu, l'étagère au-dessus, ou de chaque côté si l'écran est couché. */
  lay() { const g = this.g, A = g.area, land = A.w > A.h * 1.1, b = g.plays ? { x: A.x + (A.w - Math.min(A.w - 20, 420)) / 2, y: A.y + A.h - 54, w: Math.min(A.w - 20, 420), h: 48 } : { x: 0, y: A.y + A.h, w: 0, h: 0 }, top = A.y + (land ? 26 : 40), bot = b.y - (land ? 6 : 12), lo = -.42, hi = land ? 2.75 : 4.95, wide = land ? 6.5 : 3.7, s = Math.min((bot - top) / (hi - lo), A.w / wide); return { land, b, top, bot, s, my: (lo + hi) / 2, cy: (top + bot) / 2, cx: A.x + A.w / 2 }; }
  cam(o) { const { W, H } = this.g, fov = .42, d = H / (2 * o.s * Math.tan(fov / 2)); this.sc.view(-(o.cx - W / 2) / o.s, o.my + (o.cy - H / 2) / o.s, 0, d, .17, W, H, fov); this.sc.far = d * 3; this.sc.span = 4.2; this.sc.at = [0, 1.6, 0]; }
  /** Le doigt, en rang et en rayon sur la terre. */
  touch(p) { const sc = this.sc; if (!sc.vp) return null; const a = sc.spot(0, 0, 0), b = sc.spot(0, TALL, 0), h = (p.y - a.y) / (b.y - a.y) * N - .5, y = clamp(h, 0, N) * STEP, c = sc.spot(0, y, 0), k = sc.spot(1, y, 0).x - c.x; return { h, r: Math.abs(p.x - c.x) / k, s: Math.sign(p.x - c.x) || 1 }; }
  down(p) { const g = this.g; if (this.r < 0 || !g.plays) return; const b = this.lay().b; if (inRect(p, b, 4)) { this.bake(); return; } if (!this.able || this.f) return; const q = this.touch(p); if (!q || q.h < -3 || q.h > N + 3 || q.r > 1.75) return; this.f = { id: p.id, x: p.x, y: p.y, q, was: q }; this.used = true; }
  move(p) { if (this.f?.id === p.id) { this.f.x = p.x; this.f.y = p.y; } } up(p) { if (this.f?.id === p.id) { this.f = null; this.tell(); } } cancel() { this.f = null; }
  key(e) { if (e.key === 'Enter') this.bake(); }
  tell(f) { const p = pack(this.R), k = p.join() + (f ? '!' : ''); if (k === this.sent) return; this.sent = k; this.g.send({ r: this.r, p, ...(f ? { f: 1 } : {}) }); }
  bake() { const g = this.g; if (!this.able) return; if (!this.used) { g.sfx('bad', { vol: .3 }); this.nope = performance.now(); return; } this.f = null; this.fin = true; this.tell(1); g.sfx('done', { vol: .6 }); g.buzz('click'); }
  /** La terre suit le doigt, et ses voisines un peu aussi. */
  press(dt) {
    const f = this.f; if (!f) return; const q = this.touch(f); if (!q) return; const a = f.was, n = Math.max(1, Math.ceil(Math.max(Math.abs(q.h - a.h) / .5, Math.abs(q.r - a.r) / .06))), k = n > 1 ? .4 : 1 - Math.exp(-dt * 17); let moved = 0;
    for (let j = 1; j <= n; j++) { const h = lerp(a.h, q.h, j / n), t = clamp(lerp(a.r, q.r, j / n), RMIN, RMAX); if (h < -1.5 || h > N + .5) continue; for (let i = Math.max(0, Math.floor(h - 4)); i < Math.min(N, h + 5); i++) { const w = Math.exp(-((i - h) ** 2) / 2.6) * k, d = (t - this.R[i]) * w; this.R[i] += d; moved += Math.abs(d); } } f.was = q; f.q = q; this.wet = clamp(this.wet + moved * 1.6 - dt * 2.5, 0, 1); this.gone = (this.gone ?? 0) + moved;
    if (this.gone > .5) { this.gone = 0; const g = this.g; g.sfx('place', { vol: .16, rate: .7 + Math.random() * .3 }); g.buzz('tick'); const y = clamp(q.h, 0, N) * STEP; for (let i = 0; i < 3; i++) this.bits.push({ x: q.s * q.r, y, z: .3, vx: q.s * (1 + Math.random() * 2), vy: 1 + Math.random() * 2, vz: 1 + Math.random(), t: 0, s: .05 + Math.random() * .06 }); }
  }
  /** Un vase tourné : des disques empilés, et le creux du col. */
  vase(x, y, z, s, R, col, { rings = N, a = 1, turn = 0, flip = false, band = null, glow = 0 } = {}) {
    const sc = this.sc, h = TALL * s / rings; let last = 0; for (let i = 0; i < rings; i++) { const u = (flip ? rings - 1 - i : i) / (rings - 1) * (N - 1), k = Math.min(N - 2, Math.floor(u)), r = lerp(R[k], R[k + 1], u - k) * s; last = r; const v = band && (Math.abs(i / rings - .5) < .055 || Math.abs(i / rings - .68) < .02) ? band : glow ? tint(col, glow * .5) : col; sc.put('cyl', x, y + i * h, z, r * 2, h * 1.5, r * 2, v, { b: h * .5, a }); }
    if (a === 1) sc.put('cyl', x, y + rings * h + h * .5 - .012 * s, z, last * 1.66, .016 * s, last * 1.66, tint(col, -.5), { b: .004 }); if (turn) for (let i = 0; i < 7; i++) { const q = (i + .7) / 7.4 * (N - 1), k = Math.floor(q), r = lerp(R[k], R[Math.min(N - 1, k + 1)], q - k) * s, w = turn + i * 2.4; if (Math.sin(w) > -.35) sc.put('box', x + Math.cos(w) * r * .985, y + q / (N - 1) * TALL * s, z + Math.sin(w) * r * .985, .05, .035, .13, tint(col, .3), { b: .015, yaw: -w }); }
  }
  seats(o) { const g = this.g, l = g.others, n = l.length; return l.map((id, i) => { if (o.land) { const k = n > 3 ? 2 : 1, c = i % k, w = i / k | 0; return { id, x: 2.45 + (k > 1 ? (c - .5) * .84 : 0), y: 1.95 - w * 1.02, s: .3 }; } const top = n > 3 ? 3 : n > 2 ? 2 : n, w = i < top ? 0 : 1, m = w ? n - top : top, c = w ? i - top : i; return { id, x: .86 + (c - (m - 1) / 2) * (m > 2 ? .56 : .72), y: n > 2 ? w ? 3.1 : 4.05 : 3.1, s: n > 2 ? .26 : .36 }; }); }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), sc = this.sc, o = this.lay(), { W, H } = g; if (!g.demo) fine.feel(dt); if (this.r < 0) return; const left = (this.end - g.now()) / 1000, age = (now - this.born) / 1000, e = this.mk ? (now - this.mt) / 1000 : -1; this.spin += dt * (this.mk || this.fin ? 2 : 7.5); this.cam(o);
    if (this.pilot && this.able) { this.used = true; const M = this.M.R; for (let i = 0; i < N; i++) this.R[i] += (clamp(M[i] + Math.sin(i * .5) * .04, RMIN, RMAX) - this.R[i]) * Math.min(1, dt * 1.1); if (age > 9) this.bake(); }
    if (this.able) this.press(dt); if (!this.f) this.wet = Math.max(0, this.wet - dt * 3); if (this.used && g.plays && !this.mk && now - (this.cast ?? 0) > 190) { const k = pack(this.R).join(); if (k !== this.ck) { this.cast = now; this.ck = k; g.cast({ v: pack(this.R), r: this.r }); } } if (left < .12 && !this.cut && !this.mk) { this.cut = true; this.f = null; if (g.plays && this.used) this.tell(); }
    const sec = Math.ceil(left); if (sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 6 && !this.mk && !this.fin && g.live()) g.sfx('tick', { vol: .5 }); }
    const hide = this.M.kind === 'cache' && !this.mk && age > SHOW; if (hide && !this.hid) { this.hid = true; g.sfx('swish', { vol: .7, rate: .8 }); g.buzz('click'); }
    sc.clear(); const wood = T.dark ? tint(WOOD, -.45) : WOOD, steel = T.dark ? [.36, .39, .45] : [.62, .65, .7], ink = T.dark ? [.85, .87, .91] : [.27, .3, .36], pop = ease.back(clamp(age / .45, 0, 1));
    // Le tour et la terre
    sc.put('cyl', 0, -.42, 0, 1.2, .24, 1.2, tint(steel, -.3), { b: .05 }); sc.put('cyl', 0, -.2, 0, 2.9, .2, 2.9, steel, { b: .07 }); for (let i = 0; i < 3; i++) { const w = this.spin + i * 2.094; sc.put('box', Math.cos(w) * 1.3, -.01, Math.sin(w) * 1.3, .2, .025, .09, tint(steel, -.35), { b: .01, yaw: -w }); }
    const seen = g.plays ? this.R : null, baked = e > .5, mine = PAL[SLOT[g.id]], hot = e >= 0 ? clamp(1 - Math.abs(e - .5) / .5, 0, 1) : 0; if (seen) { const jump = baked ? 1 + Math.sin(clamp((e - .5) / .35, 0, 1) * Math.PI) * .06 : 1; this.vase(0, 0, 0, pop * jump, seen, baked ? mine : tint(CLAY, this.wet * .12), { rings: 56, turn: baked ? 0 : this.spin, band: baked ? tint(mine, .72) : null, glow: hot }); }
    // Le modèle, sur l'étagère
    const mx = o.land ? -2.45 : -1.02, my = o.land ? 0 : 3.1, ms = o.land ? .72 : .66; if (o.land) sc.put('box', mx, -.16, BACK, 1.75, .15, 1.2, wood, { b: .04 }); else sc.put('box', 0, my - .14, BACK - .1, 3.9, .13, .95, wood, { b: .04 }); { const u = hide ? 1 - ease.io(clamp((age - SHOW) / .35, 0, 1)) : pop; if (u > .03) this.vase(mx, my, BACK, ms * u, this.M.R, ink, { rings: 40, flip: this.M.kind === 'envers' && e < .9 }); }
    const S = this.seats(o); { const ys = new Set(S.map(q => q.y)); for (const y of ys) if (o.land || y > 3.2) { const l = S.filter(q => q.y === y), a = Math.min(...S.map(q => q.x)), b = Math.max(...S.map(q => q.x)); if (l.length) sc.put('box', (a + b) / 2, y - .1, BACK, b - a + .74, .09, .7, wood, { b: .03 }); } }
    for (const q of S) { const R = this.shown[q.id] ??= flat(), G = this.live[q.id] ?? flat(); for (let i = 0; i < N; i++) R[i] += (G[i] - R[i]) * Math.min(1, dt * 8); if (g.outs.includes(q.id)) continue; const col = PAL[SLOT[q.id]]; this.vase(q.x, q.y, BACK, q.s * pop, R, e > .5 ? col : tint(CLAY, .05), { rings: 20, band: e > .5 ? tint(col, .72) : null, glow: hot }); }
    if (this.f?.q) { const q = this.f.q, y = clamp(q.h, 0, N) * STEP, r = this.R[clamp(Math.round(q.h), 0, N - 1)]; for (const k of [-1, 1]) sc.put('ball', k * r * 1.02, y - .08, .1, .1 + this.wet * .1, .16, .16, tint(CLAY, .42), { b: 0 }); }
    this.bits = this.bits.filter(b => { b.t += dt; if (b.t > .7) return false; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const s = b.s * (1 - b.t / .7); sc.put('bead', b.x, b.y, b.z, s, s, s, tint(CLAY, .12), { b: 0 }); return true; });
    if (!sc.render(c, fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 });
    this.over(c, o, S, now, left, age, e, hide, { mx, my, ms });
  }
  /** Le contour du modèle, posé sur mon vase cuit. */
  trace(c, u) { const sc = this.sc, n = Math.ceil(N * u); for (const [w, col] of [[7, T.bg], [3.5, T.ink]]) for (const k of [-1, 1]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < n; i++) { const p = sc.spot(k * this.M.R[i], (i + .5) * STEP, 0); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); } c.stroke(); } }
  over(c, o, S, now, left, age, e, hide, m) {
    const g = this.g, A = g.area, sc = this.sc, K = this.M.kind, x = o.land ? sc.spot(m.mx, 0, BACK).x : A.x + A.w / 2, say = this.mk ? '' : K === 'cache' ? hide ? 'De mémoire' : 'Regarde bien, il va partir' : K === 'envers' ? 'Il est à l\'envers' : 'Refais ce vase'; if (say) text(c, say, x, A.y + (o.land ? 12 : 14), o.land ? 16 : 19, K === 'voir' ? T.ink : COL[1], { w: 800, max: o.land ? 2 * (x - A.x) - 4 : A.w - 30 });
    if (!this.mk) { const w = Math.min(190, A.w * .5), k = clamp(left / SECS, 0, 1), y = o.land ? A.y + 9 : A.y + 29, X = o.land ? o.cx : x; box(c, X - w / 2, y, w, 6, 3, T.line); if (k > .02) box(c, X - w / 2, y, Math.max(6, w * k), 6, 3, left < 6 ? COL[1] : T.ink); }
    if (hide) { const p = sc.spot(m.mx, m.my + TALL * m.ms * .45, BACK); text(c, '?', p.x, p.y, o.s * .8, T.sub, { w: 800 }); }
    if (!this.used && g.plays && this.r === 0 && age > .8 && !this.mk) { const p = sc.spot(0, TALL * .55, 0), k = sc.spot(1, TALL * .55, 0).x - p.x, u = (Math.sin(now / 420) + 1) / 2, X = p.x + k * lerp(.5, 1.02, u); c.globalAlpha = .9; dot(c, X, p.y, 17, T.panel); dot(c, X, p.y, 12, g.color(g.id)); c.globalAlpha = 1; for (const d of [-1, 1]) line(c, T.sub, 3.5, [X + d * 26 - d * 5, p.y - 6], [X + d * 26, p.y], [X + d * 26 - d * 5, p.y + 6]); }
    for (const q of S) { if (g.outs.includes(q.id)) continue; const p = sc.spot(q.x, q.y - .055, BACK + .35); text(c, g.name(q.id), p.x, p.y + (o.land ? 9 : q.y > 3.2 ? 10 : 15), 12, g.color(q.id), { w: 700, max: o.s * (S.length > 3 ? .56 : .74) }); if (this.done[q.id] && !this.mk) { const d = sc.spot(q.x, q.y + TALL * q.s * .5, BACK), u = ease.back(clamp((now - this.done[q.id]) / 300, 0, 1)); box(c, d.x - 11 * u, d.y - 11 * u, 22 * u, 22 * u, 6, T.panel); block(c, d.x - 8 * u, d.y - 8 * u, 16 * u, SLOT[q.id]); if (u > .7) line(c, onColor(q.id), 2.2, [d.x - 4, d.y + .3], [d.x - 1.2, d.y + 3.2], [d.x + 4.2, d.y - 3]); } }
    if (e > 1 && g.plays) this.trace(c, clamp((e - 1) / .6, 0, 1));
    if (e > 1) {
      if (!this.told) { this.told = true; const v = this.mk[g.id]; for (const id in this.mk) { const s = S.find(q => q.id === +id), p = s ? sc.spot(s.x, s.y + TALL * s.s * .5, BACK) : sc.spot(0, TALL * .5, 0), b = this.best.includes(+id); if (b) { g.fx.burst(p.x, p.y, SLOT[id], s ? 12 : 26, s ? 240 : 420, s ? 7 : 11); if (!s) g.fx.ring(p.x, p.y, 130, SLOT[id]); } } if (v !== undefined) { const b = this.best.includes(g.id), p = sc.spot(.9, TALL * .95, 0); g.gain(Math.round(v / 10) + (b ? 3 : 0), Math.min(p.x, A.x + A.w - 44), p.y, { size: b ? 40 : 32, color: g.color(g.id) }); v > 45 ? chord(b ? 3 : 1, clamp(Math.round(v / 18), 3, 6), .9) : g.sfx('pass', { vol: .6 }); g.buzz(b ? 'heavy' : 'click'); } }
      const u = ease.back(clamp((e - 1) / .35, 0, 1)), tag = (X, Y, v, id, z) => { const s = v + ' %', w = z * (s.length * .56 + .7), b = this.best.includes(id); c.save(); c.translate(X, Y); c.scale(u, u); if (b) box(c, -w / 2 - 3, -z * .8 - 3, w + 6, z * 1.6 + 6, z * .55, T.panel); box(c, -w / 2, -z * .8, w, z * 1.6, z * .45, b ? g.color(id) : T.ink); text(c, s, 0, z * .05, z, b ? onColor(id) : T.bg, { w: 800 }); c.restore(); }; for (const q of S) if (this.mk[q.id] !== undefined) { const p = sc.spot(q.x, q.y + TALL * q.s * .5, BACK); tag(p.x, p.y, this.mk[q.id], q.id, S.length > 2 || o.land ? 12 : 15); } if (this.mk[g.id] !== undefined) { const p = sc.spot(0, TALL * .5, 0); tag(p.x, p.y, this.mk[g.id], g.id, 30); }
    }
    if (g.plays) { const b = o.b, on = this.used, sh = this.nope && now - this.nope < 260 ? Math.sin(now / 18) * 5 : 0; if (!this.mk) { box(c, b.x + sh, b.y, b.w, b.h, 13, this.fin ? T.cell : on ? T.ink : T.line); text(c, this.fin ? 'Les autres finissent' : 'Fini', b.x + b.w / 2 + sh, b.y + b.h / 2 + 1, 19, this.fin ? T.ink : on ? T.bg : T.sub, { w: 800, max: b.w - 24 }); } }
  }
}
{
  const M = Array.from({ length: 22 }, (_, i) => 9 + 13 * Math.sin(i / 21 * 3.6 + .5) ** 2 + (i < 3 ? 3 : 0)); potier.demo = [6, (c, t) => {
    const k = ease.io(clamp((t - .6) / 3.4, 0, 1)), at = 21 * k, done = t > 4.3; box(c, 20, 88, 60, 5, 2.5, T.line); box(c, 44, 92, 12, 6, 2, T.line); for (let i = 0; i < 22; i++) { const r = lerp(17, M[i], clamp(at - i + 1.5, 0, 2) / 2), y = 85 - i * 3.3; box(c, 50 - r, y - .6, r * 2, 4.2, 1.6, done ? i > 9 && i < 13 ? '#fff' : COL[SLOT[1]] : i % 2 ? '#CF7B50' : '#D98A5F'); } if (!done && t > .4) { const i = Math.min(21, Math.round(at)), r = lerp(17, M[i], .9); dot(c, 50 + r + 4, 86.500 - i * 3.3, 6, T.panel); dot(c, 50 + r + 4, 86.500 - i * 3.3, 4.300, COL[SLOT[1]]); } if (done) { const u = ease.back(clamp((t - 4.4) / .35, 0, 1)); c.save(); c.translate(78, 24); c.scale(u, u); box(c, -15, -8, 30, 16, 5, T.ink); text(c, '96 %', 0, .5, 10, T.bg, { w: 800 }); c.restore(); }
  }];
}
