import { T, COL, SLOT, text, rrect } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { rng, clamp, lerp, ease } from '../core/util.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { PAL, fine } from './arena.js';
import { bloc, qmul, PURE, INK } from './cassecou.js';

/* ---------- Trampoline ----------
 * Le pouce posé, on tourne : à droite vers l'avant, à gauche vers l'arrière. Il faut retomber sur ses pieds, et la figure demandée va au premier qui la réussit. */
const SECS = 80, G = 22, LOW = 5, TOP = 14, SPIN = 1.62, WAIT = 17, PRIZE = 5;
const worth = n => n * (n + 1) / 2, wrap = a => a - Math.round(a);
/** Les figures, de la plus simple à la plus folle : tours avant, tours arrière, et 1 s'il faut une réception parfaite. */
const BOOK = [[[1, 0, 0], [0, 1, 0]], [[2, 0, 0], [0, 2, 0], [1, 1, 0], [1, 0, 1], [0, 1, 1]], [[2, 1, 0], [1, 2, 0], [3, 0, 0], [0, 3, 0], [2, 0, 1], [0, 2, 1], [1, 1, 1]]];
/** Un sauteur : mêmes règles pour le pouce et pour les robots. */
class Jumper {
  constructor() { Object.assign(this, { t: 0, y: 0, h: LOW, st: 'mat', from: 0, until: .6, v: 0, A: 0, w: 0, F: 0, B: 0, hold: 0, ev: [], n: 0 }); }
  to(t) { while (this.t < t - 1e-6) this.step(Math.min(1 / 120, t - this.t)); }
  get left() { const u = this.t - this.from; return this.st === 'air' ? 2 * this.v / G - u : 0; }
  step(dt) {
    this.t += dt; if (this.st !== 'air') { this.w = 0; this.A = wrap(this.A) * (this.st === 'mat' ? Math.exp(-dt * 26) : 1); if (this.t < this.until) return; if (this.st === 'fall') { this.st = 'mat'; this.from = this.t; this.until = this.t + .2; this.A = 0; return; } this.st = 'air'; this.from = this.t; this.v = Math.sqrt(2 * G * this.h); this.F = this.B = 0; this.A = 0; this.n++; this.ev.push(['saut']); return; }
    const go = this.hold * SPIN; this.w = this.hold ? this.w + clamp(go - this.w, -15 * dt, 15 * dt) : Math.sign(this.w) * Math.max(0, Math.abs(this.w) - 10 * dt); this.A += this.w * dt; const was = Math.floor(this.F + .15) + Math.floor(this.B + .15); if (this.w > 0) this.F += this.w * dt; else this.B -= this.w * dt; const n = Math.floor(this.F + .15) + Math.floor(this.B + .15); if (n > was) this.ev.push(['tour', n]);
    const u = this.t - this.from; this.y = this.v * u - G * u * u / 2; if (this.y > 0 || u < .1) return; this.y = 0; const e = Math.abs(wrap(this.A)), f = Math.round(this.F), b = Math.round(this.B), k = f + b; this.from = this.t;
    if (e < .17) { const p = e < .065; this.st = 'mat'; this.until = this.t + .2; this.h = k ? Math.min(TOP, this.h * (p ? 1.26 : 1.14)) : Math.max(LOW, this.h * .97); this.ev.push(['pose', f, b, p && k ? 1 : 0]); } else { this.st = 'fall'; this.until = this.t + 1.15; this.h = Math.max(LOW, this.h * .6); this.ev.push(['rate']); }
  }
  /** Un sauteur appliqué : il choisit sa figure au départ, puis lâche à temps. */
  auto(want, sharp, r) {
    if (this.st !== 'air') { this.hold = 0; return; } if (this.plan?.n !== this.n) { const T = 2 * this.v / G, can = Math.max(0, Math.floor((T - .3 - (1 - sharp) * .25) * SPIN)), need = want ? want[0] + want[1] : 0, l = []; if (want && need <= can && r() < .35 + sharp * .6) { if (want[0]) l.push([1, want[0]]); if (want[1]) l.push([-1, want[1]]); } else if (can) l.push([r() < .5 ? 1 : -1, Math.max(1, can - (r() > sharp ? 1 : 0))]); this.plan = { n: this.n, l, i: 0, a: 0, slip: (r() + r() - 1) * (1 - sharp) * .62 }; }
    const P = this.plan, [d, n] = P.l[P.i] ?? [0, 0]; if (!d) { this.hold = 0; return; } const done = (this.A - P.a) * d, brake = this.w * d > 0 ? this.w * this.w / 20 : 0, last = P.i === P.l.length - 1; if (done + brake < n + (last ? P.slip : 0) - .012) this.hold = d; else if (last) this.hold = 0; else { P.a += d * n; P.i++; }
  }
}
const f2 = v => Math.round(v * 100) / 100, pack = (m, t) => [Math.round(t), f2(m.A), f2(m.st === 'air' ? (m.t - m.from) : -1), f2(m.v), m.st === 'air' ? 1 : m.st === 'fall' ? 2 : 0, m.hold];
export const trampoline = {
  id: 'trampoline', name: 'Trampoline', secs: SECS, trio: true, referee: true, arena: true, cat: 'adresse', rule: 'Reste appuyé pour tourner en l\'air, puis lâche pour retomber sur tes pieds.',
  how: 'Appuie à droite pour tourner vers l\'avant, à gauche pour tourner vers l\'arrière. Un tour vaut un point, deux tours trois, trois tours six. Chaque réception réussie t\'envoie plus haut. En haut, une figure est demandée à tout le monde : le premier qui la réussit gagne cinq points de plus.',
  art: L('M2 18.500H22', 'K', 2.6) + L('M5 18.500V22.500M19 18.500V22.500', 'K', 2.2) + Q(8.200, 5, 7.600, 'R', 1.600) + L('M4 12A8.500 8.500 0 0 1 6 3', 'G', 1.8) + O(6.4, 2.6, 1.3, 'G'),
  server(s) {
    let k = -1, q = null, till = 0, open = false; const last = {}, ask = () => { k++; q = s.rng.pick(BOOK[k < 2 ? 0 : k < 5 ? 1 : s.rng() < .3 ? 1 : 2]); open = true; till = s.now() + WAIT * 1000; s.all({ q, k, till }); };
    return {
      init: () => s.after(0, ask), tick() { if (open && s.now() > till) { open = false; s.all({ e: k }); s.after(.9, ask); } },
      on(id, d) { const l = d.j; if (!Array.isArray(l) || l.some(v => !Number.isInteger(v) || v < 0) || l[0] + l[1] > 4 || l[0] + l[1] < 1 || s.now() - (last[id] ?? 0) < 700) return; last[id] = s.now(); const [f, b, p] = l, hit = open && f === q[0] && b === q[1] && (!q[2] || p), v = worth(f + b) + (p ? 1 : 0) + (hit ? PRIZE : 0); s.add(id, v); s.all({ g: id, v, ...(p ? { p: 1 } : {}), ...(hit ? { w: k } : {}) }); if (hit) { open = false; s.after(1.4, ask); } },
    };
  },
  client: g => new Bounce(g),
  bot(b) { const m = new Jumper(), sharp = .25 + b.level * .7; let want = null, said = 0; m.until = .3 + b.rng() * .5; return { on(_, d) { if (d.q) want = d.q; if (d.e !== undefined || d.w !== undefined) want = null; }, tick(t) { if (t <= 0 || !b.live()) return; while (m.t < t - 1e-6) { m.auto(want, sharp, b.rng); m.step(Math.min(1 / 60, t - m.t)); } for (const e of m.ev.splice(0)) if (e[0] === 'pose' && e[1] + e[2]) b.send({ j: e.slice(1) }); if (t - said > .09) { said = t; b.cast(pack(m, b.now())); } } }; },
};
trampoline.demo = (() => { let v = null, was = 1e9; return [6.4, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; v = new Bounce({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 5, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.rob = rng(5); v.me.h = 7; } was = t; v.fin_ = c.getTransform().a; v.draw(c, .033, t + .1); }]; })();

const SEATS = [[-4.6, -8], [4.6, -8], [-9.2, -13], [9.2, -13], [0, -17]], TURN = 1.92;
class Bounce {
  constructor(g) { this.g = g; this.me = new Jumper(); this.sc = new Scene(); this.sc.ground.R = 1e4; this.gh = {}; this.bits = []; this.said = 0; this.want = null; this.dip = {}; const t = g.t(); if (t > 1) { this.me.t = t; this.me.until = t + .4; } }
  close() { this.sc.close(); }
  down(p) { this.p = p.id ?? 0; this.me.hold = p.x < this.g.W / 2 ? -1 : 1; this.used = true; } up(p) { if (!p || (p.id ?? 0) === this.p) this.cancel(); } cancel() { this.p = null; this.me.hold = 0; }
  key(e) { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { this.me.hold = d; this.keyed = performance.now() + (e.repeat ? 90 : 420); this.used = true; } }
  on(f, d) {
    const g = this.g, now = performance.now(); if (Array.isArray(d)) { const o = this.gh[f] ??= { l: [] }; o.l.push(d); if (o.l.length > 14) o.l.shift(); return; }
    if (d.q) { this.want = { q: d.q, k: d.k, till: d.till, at: now }; g.sfx('swish', { vol: .4 }); } if (d.e !== undefined && this.want) { this.want.off = now; g.sfx('pass', { vol: .4 }); }
    if (d.g !== undefined) { const me = d.g === g.id, s = this.seat(d.g), p = this.sc.vp ? this.sc.spot(s[0], 2.2, s[1]) : { x: g.W / 2, y: g.H / 2 }, hit = d.w !== undefined; g.gain(d.v, p.x, p.y - (me ? 60 : 16), { size: me ? 34 + d.v * 2 : 20, color: g.color(d.g) }); if (hit) { if (this.want) Object.assign(this.want, { off: now, by: d.g }); if (me) { chord(4, 7, 1); g.buzz('heavy'); for (const c of [1, 3, 5, 6]) this.puff(0, 1.4, 0, 9, PAL[c], 1.5); } else g.sfx('steal', { vol: .5 }); } }
  }
  seat(id) { return id === this.g.id && this.g.plays ? [0, 0] : SEATS[this.g.others.indexOf(id)] ?? [0, 0]; }
  puff(x, y, z, n, col, k = 1) { for (let i = 0; i < n && this.bits.length < 110; i++) this.bits.push({ x, y, z, vx: (Math.random() - .5) * 9 * k, vy: 2 + Math.random() * 7 * k, vz: (Math.random() - .5) * 6 * k, col, t: 0, s: .13 + Math.random() * .16 }); }
  events() {
    const g = this.g, m = this.me; for (const [k, a, b, c] of m.ev.splice(0)) {
      if (k === 'saut') { g.sfx('swish', { vol: .5, rate: 1.5 - m.h / 24 }); g.buzz('tick'); } else if (k === 'tour') { g.note(2 + a * 2, { vol: .6 }); g.buzz('tick'); const p = this.sc.spot(1.9, m.y + 2.2, 0); g.fx.text(p.x + 12, Math.max(p.y, g.area.y + 100), String(a), { size: 30, dur: .5 }); }
      else if (k === 'pose') { this.hit = performance.now(); const n = a + b; g.sfx('drop', { vol: n ? .7 : .35, rate: 1.2 }); if (n) { g.send({ j: [a, b, c] }); g.buzz(c ? 'heavy' : 'click'); if (c) { g.sfx('good', { vol: .6 }); this.puff(0, .5, .4, 12, PURE, .9); const p = this.sc.spot(0, .4, 0); g.fx.text(p.x, p.y + 34, 'Parfait', { size: 24 }); } } }
      else { this.hit = performance.now(); g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(10); this.puff(0, .5, .4, 10, PAL[SLOT[g.id]], .8); }
    }
  }
  ghost(id, now) { const l = this.gh[id]?.l; if (!l?.length) return null; const t = now - 150; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.3), same = b[2] >= a[2] && a[4] === b[4]; return same ? [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), b[3], b[4], b[5]] : k < .5 ? a : b; } return l[0]; }
  /** Un trampoline : quatre pieds, un cadre, une toile qui se creuse. */
  bed(x, z, col, dip, s = 1) {
    const sc = this.sc, post = rgb(T.dark ? '#5B6472' : '#AEB6C1'), w = 4.2 * s; for (const i of [-1, 1]) for (const j of [-1, 1]) sc.put('cyl', x + i * w * .42, 0, z + j * w * .3, .2, .95, .2, post, { b: .04 }); for (const i of [-1, 1]) { sc.put('box', x, .82, z + i * w * .36, w, .26, .42, col, { b: .1 }); sc.put('box', x + i * w * .46, .82, z, .42, .26, w * .72, col, { b: .1 }); }
    const n = 11, q = w * .84 / n; for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) / (n / 2), y = .84 - dip * (1 - u * u); sc.put('box', x + (i - (n - 1) / 2) * q, y, z, q + .02, .16, w * .62, T.dark ? [.14, .16, .2] : [.2, .22, .27], { b: .01 }); }
  }
  /** Où en est la toile : creusée à la réception, puis elle tremble. */
  sag(at, now) { const u = (now - at) / 1000; return u < 0 || u > .9 ? 0 : u < .2 ? Math.sin(u / .2 * Math.PI) * .6 : Math.sin((u - .2) * 34) * .2 * Math.exp(-(u - .2) * 6) * -1; }
  jumper(x, z, y, A, col, spin, st, u) { const S = [Math.cos(TURN), Math.sin(TURN)], yaw = [0, Math.sin(-TURN / 2), 0, Math.cos(-TURN / 2)], lie = st === 2; bloc(this.sc, x, y + (lie ? -.25 : 0), z, qmul(tilt(S[0], S[1], -A * Math.PI * 2), yaw), col, { air: st === 1, tuck: spin, up: st === 1 && spin < .3, sq: lie ? .9 : u, s: 1.3 }); }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark, now = performance.now(); if (!g.demo) fine.feel(dt); if (this.keyed && now > this.keyed) { this.keyed = 0; m.hold = 0; }
    if (t > 0 && g.live() && g.plays) { if (this.rob || this.pilot) while (m.t < t - 1e-6) { m.auto(this.want && !this.want.off ? this.want.q : null, this.rob ? 1 : .8, this.rob ?? g.rng); m.step(Math.min(1 / 60, t - m.t)); } else m.to(t); this.events(); if (now - this.said > 80) { this.said = now; g.cast(pack(m, g.now())); } }
    const y = m.st === 'air' ? m.y : 0, land = W > H * 1.05, goal = Math.max(5.2, m.st === 'air' && t > 0 ? m.v * m.v / 2 / G : m.h); this.zoom = lerp(this.zoom ?? goal, goal, Math.min(1, dt * 3.4)); const fov = .86, low = g.demo ? 6 : 14, high = g.demo ? 4 : g.area.y + (land ? 8 : 80), S = Math.max((this.zoom + 4) * H / (H - low - high), land ? 9 : 11.5); sc.view(0, S * (.5 - low / H) - .3, 0, S / 2 / Math.tan(fov / 2), .1, W, H, fov); sc.far = 66; sc.span = 20; sc.at = [0, 0, -5]; sc.ground.a = rgb(D ? '#22262D' : '#DFE3E8'); sc.ground.b = rgb(D ? '#2C313A' : '#CFD5DC'); sc.clear();
    // Un mât fin donne la hauteur
    { const a = rgb(D ? '#3A414D' : '#C3C9D2'), b = rgb(D ? '#5B6472' : '#F7F8FA'); for (let i = 0; i < 9; i++) sc.put('cyl', -2.75, i * 2, -1.3, .15, 2.01, .15, i & 1 ? b : a, { b: 0 }); }
    const tags = []; for (const id of g.others) { const [x, z] = this.seat(id), q = this.ghost(id, g.now()), col = PAL[SLOT[id]], d = this.dip[id] ??= { st: 0, at: -1e9 }; if (q) { if (q[4] !== 1 && d.st === 1) d.at = now; d.st = q[4]; } this.bed(x, z, col, this.sag(d.at, now)); if (!q) continue; const u = q[2], h = q[4] === 1 ? Math.max(0, q[3] * u - G * u * u / 2) : 0; this.jumper(x, z, .98 + h - (q[4] === 1 ? 0 : Math.max(0, this.sag(d.at, now))), q[1], col, q[4] === 1 && q[5] ? 1 : 0, q[4], 1); tags.push([id, x, h + 3.9, z]); }
    if (g.plays) { const dip = this.sag(this.hit ?? -1e9, now), col = PAL[SLOT[g.id]]; this.tuck = lerp(this.tuck ?? 0, m.st === 'air' && Math.abs(m.w) > .7 ? 1 : 0, Math.min(1, dt * 18)); this.bed(0, 0, col, dip); this.jumper(0, 0, .98 + y - (m.st === 'air' ? 0 : Math.max(0, dip)), m.A, col, this.tuck, m.st === 'air' ? 1 : m.st === 'fall' ? 2 : 0, m.st === 'mat' && t > 0 ? 1 - Math.max(0, dip) * .3 : 1); }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t > .85 || b.y < 0) return false; const s = b.s * (1 - b.t); sc.put('box', b.x, b.y, b.z, s * 1.7, s * 1.7, s * 1.7, b.col, { b: .02, yaw: b.t * 8 }); return true; });
    if (!sc.render(c, this.fin_ ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const A = g.area, Y0 = A.y - (g.land ? 8 : 12), gr = c.createLinearGradient(0, Y0, 0, Y0 + 26); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, Y0 + 20.5); c.fillStyle = gr; c.fillRect(-20, Y0, W + 40, 26);
    for (const [id, x, h, z] of tags) { const p = sc.spot(x, h, z); if (p.y < A.y + 10 || !x && Math.abs(p.y - this.sc.spot(0, y + 2.3, 0).y) < 70) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), p.x, p.y); text(c, g.name(id), p.x, p.y, 13, g.color(id), { w: 700 }); }
    this.card(c, A, now); if (g.plays) for (const d of [-1, 1]) { const x = d < 0 ? A.x + 46 : A.x + A.w - 46, y = A.y + A.h - 52, on = m.hold === d; c.save(); c.globalAlpha = on ? 1 : .55; c.translate(x, y); c.scale(on ? .92 : 1, on ? .92 : 1); c.fillStyle = on ? T.ink : T.panel; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.fill(); whirl(c, 0, 0, 15, d, on ? T.bg : T.ink, 4.4); c.restore(); }
    if (t > .2 && t < 5 && g.plays && !this.used) { const s = 'Reste appuyé pour tourner', Y = A.y + A.h - 118; c.font = '700 18px Lexend, sans-serif'; const n = c.measureText(s).width + 36; c.fillStyle = T.panel; rrect(c, W / 2 - n / 2, Y - 21, n, 42, 21); c.fill(); text(c, s, W / 2, Y, 18, T.ink, { w: 700 }); }
  }
  /** La figure demandée. */
  card(c, A, now) {
    const w = this.want, g = this.g; if (!w) return; const k = ease.back(clamp((now - w.at) / 280, 0, 1)) * (w.off ? 1 - ease.io(clamp((now - w.off - 800) / 260, 0, 1)) : 1); if (k <= .02) return; const [f, b, p] = w.q, l = [...(f ? [[1, f]] : []), ...(b ? [[-1, b]] : [])], u = 74, n = l.length * u + (p ? 104 : 0) + 20, x = g.land ? A.x + n / 2 + 8 : A.x + A.w / 2, y = A.y + 40; c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = w.by !== undefined ? g.color(w.by) : T.panel; rrect(c, -n / 2, -27, n, 54, 16); c.fill(); const ink = w.by !== undefined ? (COL.indexOf(g.color(w.by)) === 3 || COL.indexOf(g.color(w.by)) === 4 ? '#16181D' : '#fff') : T.ink; let X = -n / 2 + 10;
    for (const [d, v] of l) { whirl(c, X + 24, 0, 13, d, ink, 3.6); text(c, String(v), X + 54, 1, 30, ink, { w: 800 }); X += u; } if (p) text(c, 'parfait', X + 50, 1, 20, ink, { w: 800 }); if (!w.off) { const r = clamp((w.till - g.now()) / 1000 / WAIT, 0, 1); c.fillStyle = T.line; rrect(c, -n / 2 + 14, 18, n - 28, 4, 2); c.fill(); if (r > .02) { c.fillStyle = r < .25 ? COL[1] : T.ink; rrect(c, -n / 2 + 14, 18, (n - 28) * r, 4, 2); c.fill(); } } if (w.by !== undefined) text(c, w.by === g.id && g.plays ? 'Pour toi' : g.name(w.by), 0, 44, 18, g.color(w.by), { w: 800 }); c.restore();
  }
}
/** Une flèche qui tourne : d = 1 vers l'avant, -1 vers l'arrière. */
const whirl = (c, x, y, r, d, col, w) => { c.save(); c.translate(x, y); c.scale(d, 1); c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r, -2.5, 1.5); c.stroke(); const a = 1.75, X = Math.cos(a) * r, Y = Math.sin(a) * r; c.beginPath(); c.moveTo(X - w * 1.9, Y - w * .1); c.lineTo(X + w * .9, Y - w * 1.7); c.lineTo(X + w * .9, Y + w * 1.6); c.closePath(); c.fill(); c.restore(); };
