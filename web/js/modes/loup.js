// Le loup : des bergers tondent leurs moutons dans le noir, et l'un d'eux les croque. Au matin, on vote.
import { rng, mix, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, o as O } from '../core/art.js';
import { block, onColor, rrect } from '../core/theme.js';
import { World, Ring, judge, pilot, reel, hero, craft, dist, turn, tint, TAU, T, COL, SLOT, text, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, stone, edge } from './cogne.js';
import { Table } from './nous.js';

const NIGHTS = 3, NIGHT = 32, HUSH = 3.4, TALK = 28, SHOW = 6.6, V = 4.1, SEE = 5, REACH = 1.75, HOLD = .85, FULL = 6, PACE = 1.15, r2 = v => Math.round(v * 100) / 100, herd = n => 9 + n * 2;
const HAY = rgb('#E4B84A'), TRUNK = rgb('#7D5A40'), LEAF = ['#DE7B34', '#E4AF33', '#C5402D'].map(rgb), WOOL = rgb('#F1F1EE'), SKIN = rgb('#E9B8AE'), FACE = rgb('#2B2F37'), WHITE = [1, 1, 1];
/** Le pré : des arbres et des bottes de paille qui arrêtent la lumière. */
const meadow = (seed, n) => {
  const R = 10.5 + n * .6, r = rng(mix(seed, 7700)), l = []; for (let i = 0; i < 600 && l.length < 9 + n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 2), x = Math.cos(a) * d, z = Math.sin(a) * d, o = r() < .45 ? { x, z, r: r.range(.5, .8), c: r.int(3), y: r.range(1.7, 2.3) } : r() < .5 ? { x, z, w: r.range(1.9, 2.8), h: 1.15, y: 1.05 } : { x, z, w: 1.15, h: r.range(1.9, 2.8), y: 1.05 }, s = o.r ?? Math.hypot(o.w, o.h) / 2; if (l.some(e => Math.hypot(e.x - x, e.z - z) < s + e.s + 1.7) || Math.abs(d - R * .62) < .5 + s && l.length < 0) continue; l.push(Object.assign(o, { s })); }
  return Object.assign(new World({ R, acc: 50, v: V, cool: .5, auto: false, fix: true, held: true, walls: l }), { pace(b) { return this.held || b.stop > this.t ? 0 : V; }, press(b) { if (this.held || b.stop > this.t) return; b.cd = this.cool; this.ev.push(['geste', b]); } });
};
/** Un mouton broute et flâne. Tout vient de la graine : aucun message pour les faire marcher. */
class Sheep {
  constructor(W, seed, i, secs) {
    const r = rng(mix(seed, 400 + i * 11)); let x = 0, z = 0; for (let k = 0; k < 60; k++) { const a = r() * TAU, d = Math.sqrt(r()) * (W.R - 1.3); x = Math.cos(a) * d; z = Math.sin(a) * d; if (!W.walls.some(w => Math.hypot(w.x - x, w.z - z) < w.s + .8)) break; }
    let t = -1 - r() * 3, a = r() * TAU; this.l = [[t, x, z, a, 0]]; while (t < secs + 4) { t += r.range(1.2, 4.2); this.l.push([t, x, z, a, 0]); for (let k = 0; k < 14; k++) { const u = a + r.range(-1.8, 1.8) * (1 + k * .15), d = r.range(1.2, 4), X = x + Math.cos(u) * d, Z = z + Math.sin(u) * d; if (Math.hypot(X, Z) > W.R - 1 || !W.clear(x, z, X, Z, .7)) continue; a = u; this.l.push([t, x, z, a, 1]); t += d / PACE; x = X; z = Z; this.l.push([t, x, z, a, 0]); break; } }
    this.k = 0; this.dir = this.l[0][3]; this.dead = 0; this.shorn = 0; this.at(0);
  }
  at(t) { const l = this.l; if (l[this.k][0] > t) this.k = 0; while (this.k < l.length - 2 && l[this.k + 1][0] <= t) this.k++; const a = l[this.k], b = l[this.k + 1], u = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1); this.x = lerp(a[1], b[1], a[4] ? u : 0); this.z = lerp(a[2], b[2], a[4] ? u : 0); this.go = a[4]; this.to = a[3]; }
}
const flock = (W, seed, n, N) => Array.from({ length: herd(N) }, (_, i) => new Sheep(W, mix(seed, 31 + n), i, NIGHT + HUSH));
/** Le mouton que ce berger toucherait : le plus proche qui convienne. */
const near = (F, b, eat, m = REACH) => { let o = null, q = m; for (const f of F) { if (f.dead || f.shorn && !eat) continue; const d = dist(f, b); if (d < q) { q = d; o = f; } } return o; };
const sees = (W, a, o, m = SEE) => dist(a, o) < m && W.clear(a.x, a.z, o.x, o.z, 0);

const ART = P('M3.500 3L9 7.500H15L20.500 3L20 13.500L12 22L4 13.500Z', 'K') + O(8.800, 11.800, 1.500, 'Y') + O(15.200, 11.800, 1.500, 'Y') + P('M9.500 16.500H14.500L12 19.500Z', 'W');
export const loup = solo({
  id: 'loup', name: 'Le loup', cat: 'nous', secs: 0, min: 3, rounds: true, rule: 'Tonds les moutons dans le noir. L\'un de vous les croque : au matin, trouvez qui.', art: ART, demo: reel(() => loup, { n: 3, span: 9.5, seed: 9, from: 4.4 }),
  how: 'Ton téléphone te dit en secret si tu es berger ou loup, et l\'on ne voit qu\'autour de soi. Le même geste tond ou croque, si bien que de loin tout se ressemble. Chaque mouton tondu vaut un point. Un cri dit à tous où un mouton vient de disparaître. Au matin, la carte montre ces endroits et ton chemin : discutez, puis votez. Voter juste vaut trois points. Si la majorité trouve le loup, il ne gagne rien ; sinon, chaque mouton croqué lui en rapporte deux.',
  server(s, k) {
    const W = meadow(s.seed, s.ids.length); let n = -1, phase = '', wolf = null, a = 0, e = 0, F = [], ate = 0, shorn = {}, votes = {}, full = 0;
    const clock = () => Math.max(0, s.t()), dusk = () => {
      if (++n >= NIGHTS || s.alive().length < 3) { phase = 'fin'; return s.end(.2); } phase = 'nuit'; wolf = s.rng.pick(s.alive()); a = clock() + HUSH; e = a + NIGHT; ate = 0; shorn = {}; votes = {}; full = a + 2.5; F = flock(W, s.seed, n, s.ids.length); W.held = true; s.all({ n, a: r2(a), e: r2(e) }); for (const i of s.alive()) { s.to(i, { wolf: +(i === wolf) }); J.birth(i, true); }
    };
    const dawn = () => { phase = 'jour'; W.held = true; e = clock() + TALK; s.all({ v: r2(e), ate }); }, tally = () => { if (phase === 'jour' && s.alive().every(i => votes[i] !== undefined)) { phase = 'urne'; s.after(.5, reveal); } };
    const reveal = () => {
      if (phase !== 'jour' && phase !== 'urne') return; phase = 'fini'; const l = s.alive(), hit = l.filter(i => i !== wolf && votes[i] === wolf).length, got = hit > (l.length - 1) / 2, pts = {}; for (const i of l) pts[i] = i === wolf ? got ? 0 : ate * 2 : (shorn[i] ?? 0) + (votes[i] === wolf ? 3 : 0); s.all({ w: wolf, votes, pts, got: +got, ate }); s.after(2.2, () => { for (const i of s.alive()) if (pts[i]) s.add(i, pts[i]); }); s.after(SHOW, dusk);
    };
    const J = judge(s, k, W, {
      body: () => ({ r: .55 }), fresh: () => ({ stop: 0 }), init: dusk,
      gone(id) { if (phase === 'fin' || phase === 'fini') return; if (id === wolf || s.alive().length < 3) { phase = 'vide'; W.held = true; s.after(.8, dusk); } else tally(); },
      on(id, d) { if (phase !== 'jour' || votes[id] !== undefined || d.v === id || !s.alive().includes(d.v)) return; votes[id] = d.v; s.all({ in: id }); tally(); },
      ev(E) {
        if (E[0] !== 'geste' || phase !== 'nuit') return; const b = E[1], t = s.t(), eat = b.id === wolf && t > full, o = near(F, b, eat); if (!o) return; b.stop = W.t + HOLD; const f = F.indexOf(o), x = r2(o.x), z = r2(o.z);
        if (eat) { o.dead = 1; full = t + FULL; const no = ++ate; s.all({ c: b.id, f, k: 1, p: [x, z] }); s.after(1.8, () => { if (phase === 'nuit') s.all({ y: [x, z, no] }); }); } else { o.shorn = 1; shorn[b.id] = (shorn[b.id] ?? 0) + 1; s.all({ c: b.id, f, k: 0 }); }
      },
      tick(t) { if (phase === 'nuit') { W.held = t < a; for (const f of F) if (!f.dead) f.at(t - a); if (t > e) dawn(); } else if (phase === 'jour' && t > e) reveal(); },
    }); return J;
  },
  client: (g, k) => new Meadow(g, k),
  bot(b) {
    const W = meadow(b.seed, b.ids.length); let n = -1, a = 0, e = 0, F = [], wolf = false, day = false, full = 0, sus = {}, seen = {}, goal = null, till = 0, at = 0, press = 0; const read = (id, v) => { sus[id] = (sus[id] ?? 0) + v; };
    return pilot(b, {}, W, (me, l, t) => {
      if (day) { if (t > at) { at = 1e9; const c = l.map(o => o.id).filter(i => b.foes().includes(i)); if (c.length) b.send({ v: wolf ? b.rng.pick(c) : c.map(i => [i, (sus[i] ?? 0) + b.rng() * (2.4 - b.level * 1.6)]).sort((x, y) => y[1] - x[1])[0][0] }); } return [null, false]; } if (t < a || t > e) return [null, false];
      for (const f of F) if (!f.dead) f.at(t - a); const hungry = wolf && t > full, close = near(F, me, hungry, REACH - .25), alone = !l.some(o => sees(W, me, o, SEE + .4));
      if (close && t > press && (!hungry || alone || b.rng() < .02 + (1 - b.level) * .05)) { press = t + 1.1 + b.rng() * (1.4 - b.level); return [null, true]; }
      if (!goal || goal.dead || goal.shorn && !hungry || t > till) { till = t + 4 + b.rng() * 3; const c = F.filter(f => !f.dead && (hungry || !f.shorn)).map(f => [f, dist(f, me) + b.rng() * 4 - (hungry ? Math.min(9, ...l.map(o => dist(o, f))) * 1.3 : 0)]).sort((x, y) => x[1] - y[1]); goal = c[0]?.[0] ?? null; } if (!goal) return [b.rng() < .1 ? b.rng() * TAU : me.dir, false]; return dist(me, goal) < .9 ? [null, false] : [Math.atan2(goal.z - me.z, goal.x - me.x), false];
    }, { pace: .15, on(d) {
      if (d.n !== undefined) { n = d.n; a = d.a; e = d.e; F = flock(W, b.seed, n, b.ids.length); wolf = day = false; sus = {}; full = a + 2.5; goal = null; } if (d.wolf !== undefined) wolf = !!d.wolf; if (d.v !== undefined) { day = true; at = b.t() + 3 + b.rng() * 6; } const me = W.b.get(b.id);
      if (d.c !== undefined) { const f = F[d.f], o = W.b.get(d.c); if (!f || !o) return; if (d.k) { f.dead = 1; if (d.c === b.id) full = b.t() + FULL; if (me && d.c !== b.id) { if (sees(W, me, o) && b.rng() < .5 + b.level * .45) read(d.c, 9); else for (const q of W.l) if (q.id !== b.id) read(q.id, sees(W, me, q) ? -1.6 : .5 + b.rng() * .5); } } else { f.shorn = 1; if (me && d.c !== b.id && sees(W, me, o)) read(d.c, -.35); } }
    } });
  },
});

/** Un mouton, laineux ou tondu, qui broute quand il s'arrête. */
function ewe(sc, x, z, a, { go = 0, t = 0, shorn = false, k = 0 } = {}) {
  const up = go ? Math.abs(Math.sin(t * 9)) * .07 : 0, put = craft(sc, x, up + Math.sin(k * Math.PI) * .25, z, a, 1), col = shorn ? SKIN : WOOL, w = shorn ? .62 : .92; for (const [f, d] of [[.26, .2], [.26, -.2], [-.28, .2], [-.28, -.2]]) put('box', f + (go ? Math.sin(t * 9 + f * 9 + d * 5) * .08 : 0), -up, d, .13, .34, .13, FACE, { b: .03 });
  put('ball', 0, .24, 0, 1.12, shorn ? .56 : .8, w, col, { b: 0 }); if (!shorn) for (const [f, y, d] of [[.3, .36, .2], [.3, .36, -.2], [-.3, .38, .2], [-.3, .38, -.2], [0, .56, .16], [0, .56, -.16], [-.42, .36, 0]]) put('ball', f, y, d, .5, .46, .5, tint(col, y > .5 ? .2 : -.03), { b: 0 });
  const low = go ? 0 : .1 + Math.sin(t * 2.2) * .05; put('box', .66, .4 - low, 0, .36, .34, .3, FACE, { b: .1 }); for (const d of [-.2, .2]) { put('box', .58, .5 - low, d * 1.05, .1, .07, .16, FACE, { b: .03 }); put('ball', .8, .55 - low, d * .5, .09, .1, .09, WHITE, { b: 0 }); } if (!shorn) put('ball', .56, .62 - low, 0, .3, .26, .32, col, { b: 0 });
}
/** La tête du loup, pour les annonces. */
const snout = (c, x, y, s, col, eye) => { c.fillStyle = col; c.beginPath(); for (const [a, b] of [[-1, -1.05], [-.36, -.5], [.36, -.5], [1, -1.05], [.94, .2], [0, 1.12], [-.94, .2]]) c.lineTo(x + a * s, y + b * s); c.closePath(); c.fill(); c.fillStyle = eye; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * .16 * s, y + .14 * s); c.lineTo(x + d * .62 * s, y - .14 * s); c.lineTo(x + d * .56 * s, y + .2 * s); c.closePath(); c.fill(); } };
const lamb = (c, x, y, s, col, face, eye = col) => { c.fillStyle = col; for (const [a, b, r] of [[-.62, .1, .46], [.62, .1, .46], [-.36, -.42, .46], [.36, -.42, .46], [0, -.62, .42], [-.4, .5, .44], [.4, .5, .44], [0, .1, .7]]) { c.beginPath(); c.arc(x + a * s, y + b * s, r * s, 0, 7); c.fill(); } c.fillStyle = face; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + d * .56 * s, y - .02 * s, .27 * s, .13 * s, d * .5, 0, 7); c.fill(); } c.beginPath(); c.ellipse(x, y + .22 * s, .4 * s, .56 * s, 0, 0, 7); c.fill(); c.fillStyle = eye; for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * .16 * s, y + .1 * s, .085 * s, 0, 7); c.fill(); } };

class Meadow extends Ring {
  constructor(g, k) { super(g, k, meadow(g.seed, g.ids.length), true); this.F = []; this.n = -1; this.a = this.e = 1e9; this.role = null; this.day = null; this.eaten = []; this.path = new Map(); this.puffs = []; this.cry = null; this.in = new Set(); this.th.icon = 'shear'; this.step = 0; }
  body() { return { r: .55 }; } born(b) { b.stop = 0; b.see = 0; }
  get mid() { const A = this.g.area; return A.x + A.w / 2; }
  hear(d, now) {
    const { g, W } = this, y = g.area.y + g.area.h * .3;
    if (d.n !== undefined) { Object.assign(this, { n: d.n, a: d.a, e: d.e, F: flock(W, g.seed, d.n, g.ids.length), role: null, day: null, res: null, my: null, eaten: [], path: new Map(), puffs: [], cry: null, in: new Set(), full: d.a + 2.5, sun: false }); W.held = true; this.th.off(); this.cam = null; g.side = `Nuit ${d.n + 1} sur ${NIGHTS}`; g.sfx('go', { vol: .5, rate: .7 }); }
    if (d.wolf !== undefined) { this.role = d.wolf; g.buzz(d.wolf ? 'heavy' : 'click'); }
    if (d.c !== undefined) {
      const f = this.F[d.f], b = W.b.get(d.c), me = d.c === g.id, v = this.view; if (!f || !b) return; b.stop = W.t + HOLD; b.act = now; const on = me || b.see > .4 || dist(v, b) < SEE && W.clear(v.x, v.z, b.x, b.z, 0); if (on) { this.boom(f.x, .6, f.z, WOOL, 9, 3.2, .26); g.sfx('slice', { vol: me ? .6 : .35, rate: 1.25 }); }
      if (d.k) { f.dead = now; f.show = on; [f.x, f.z] = d.p; this.eaten.push({ x: d.p[0], z: d.p[1] }); if (me) { this.full = g.t() + FULL; g.sfx('crash', { vol: .5 }); g.buzz('heavy'); g.fx.text(this.mid, y, 'Croqué', { size: 30, color: COL[1] }); } else if (on) g.sfx('crash', { vol: .4 }); } else { f.shorn = now; if (me) { g.buzz('click'); this.cuts = (this.cuts ?? 0) + 1; g.fx.text(this.mid, y, 'Tondu', { size: 26 }); g.note(4, { vol: .5 }); } }
    }
    if (d.y) { this.cry = { x: d.y[0], z: d.y[1], t: now, no: d.y[2] }; g.sfx('warn', { vol: .7, rate: 1.35 }); g.buzz('twice'); }
    if (d.v !== undefined) { this.day = now; this.till = d.v; this.ate = d.ate; W.held = true; this.th.off(); g.sfx('done', { vol: .7 }); g.buzz('heavy'); }
    if (d.in !== undefined) { this.in.add(d.in); if (d.in !== g.id) g.sfx('tick', { vol: .6 }); } if (d.w !== undefined) { this.res = d; this.rt = now; g.sfx('swish'); }
  }
  ev(e) { if (e[0] === 'geste' && e[1].id === this.g.id) { const b = e[1]; b.act = performance.now(); if (!near(this.F, b, this.hungry)) this.g.sfx('tick', { vol: .4 }); } }
  get hungry() { return !!this.role && this.g.t() > (this.full ?? 0); }
  down(p) {
    if (!this.day) return super.down(p); const g = this.g; if (this.res || this.my !== null || !g.plays || performance.now() - this.day < 500) return; const b = this.tiles().find(b => b.id !== g.id && inRect(p, b, 3)); if (!b) return; this.my = b.id; this.mt = performance.now(); g.send({ v: b.id }); g.sfx('place'); g.buzz('click');
  }
  key(e) { if (!this.day) return super.key(e); const b = this.tiles().filter(b => b.id !== this.g.id)[+e.key - 1]; if (b) this.down({ x: b.x + 9, y: b.y + 9 }); }
  /** Jusqu'où porte la lumière dans cette direction : un peu derrière ce qui l'arrête. */
  ray(o, a, far) {
    const x = Math.cos(a), z = Math.sin(a); let d = far; for (const w of this.W.walls) { const u = w.x - o.x, v = w.z - o.z; if (Math.hypot(u, v) > far + w.s) continue; if (w.r) { const k = u * x + v * z, m = Math.abs(u * z - v * x); if (k > 0 && m < w.r) d = Math.min(d, k + w.r * .7); } else { const t = [(u - w.w / 2) / (x || 1e-6), (u + w.w / 2) / (x || 1e-6)].sort((p, q) => p - q), s = [(v - w.h / 2) / (z || 1e-6), (v + w.h / 2) / (z || 1e-6)].sort((p, q) => p - q), i = Math.max(t[0], s[0]), j = Math.min(t[1], s[1]); if (j > i && j > 0) d = Math.min(d, Math.max(i, 0) + Math.min(1, (j - i) * .8)); } } return Math.min(d, far);
  }
  night(c) {
    const { g, sc } = this, v = this.view, D = this.demo ? .5 : T.dark ? .88 : .84, L = this.demo ? 3 : 6, N = 100, rays = Array.from({ length: N }, (_, i) => this.ray(v, i / N * TAU, SEE + .8)); c.fillStyle = `rgba(14,17,28,${1 - (1 - D) ** (1 / L)})`;
    for (let k = 0; k < L; k++) { const far = SEE + .8 - k / (L - 1) * 1.5; c.beginPath(); c.rect(-30, -30, g.W + 60, g.H + 60); for (let i = 0; i < N; i++) { const a = i / N * TAU, q = Math.min(far, rays[i]), p = sc.spot(v.x + Math.cos(a) * q, 0, v.z + Math.sin(a) * q); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); } c.closePath(); c.fill('evenodd'); }
  }
  finish(c) { const l = this.tag; this.tag = []; super.finish(c); const A = this.g.area; c.save(); if (!this.demo) { c.beginPath(); c.rect(-30, A.y - 2, this.g.W + 60, this.g.H - A.y + 40); c.clip(); } this.night(c); c.restore(); this.tag = l; if (!this.demo) this.signs(c); }
  /** Au-dessus du noir : les noms, le mouton à portée, le cri, le temps qui passe. */
  signs(c) {
    const { g, sc } = this, A = g.area, now = performance.now(), t = Math.max(0, g.t()); for (const [id, x, y, z] of this.tag) { const p = sc.spot(x, y, z), s = id === g.id ? 'Toi' : g.name(id); if (p.y < A.y || p.y > g.H) continue; c.font = '700 14px Lexend, sans-serif'; const w = c.measureText(s).width + 16; c.fillStyle = g.color(id); rrect(c, p.x - w / 2, p.y - 12, w, 23, 7); c.fill(); text(c, s, p.x, p.y + .5, 14, onColor(id), { w: 700 }); }
    const k = clamp((this.e - t) / NIGHT, 0, 1), w = Math.min(A.w - 40, 320), Y = A.y + 14; if (t >= this.a) { c.fillStyle = 'rgba(255,255,255,.2)'; rrect(c, this.mid - w / 2, Y, w, 6, 3); c.fill(); c.fillStyle = k < .2 ? COL[1] : '#fff'; rrect(c, this.mid - w * k / 2, Y, w * k, 6, 3); c.fill(); }
    const y = this.cry, e = y ? now - y.t : 9e9; if (e < 3200) { const p = sc.spot(y.x, .3, y.z), al = clamp((3200 - e) / 500, 0, 1); c.globalAlpha = al; if (p.x > A.x && p.x < A.x + A.w && p.y > A.y && p.y < A.y + A.h) { c.strokeStyle = COL[1]; c.lineWidth = 4; for (const o of [0, .5]) { const u = (e / 900 + o) % 1; c.globalAlpha = al * (1 - u); c.beginPath(); c.arc(p.x, p.y, 10 + u * 46, 0, 7); c.stroke(); } } c.globalAlpha = al; edge(this, c, { x: y.x, z: y.z }, COL[1], c => lamb(c, 0, 0, 7.5, '#fff', '#16181D')); const s = 'Un mouton a disparu'; c.font = '700 17px Lexend, sans-serif'; const W = c.measureText(s).width + 30; c.fillStyle = COL[1]; rrect(c, this.mid - W / 2, Y + 18, W, 36, 12); c.fill(); text(c, s, this.mid, Y + 37, 17, '#fff', { w: 700 }); c.globalAlpha = 1; }
    if (t < this.a && this.role !== null && g.plays) { const u = ease.out(clamp((HUSH - (this.a - t)) / .4, 0, 1)), W = Math.min(A.w - 32, 340), H = 190, X = this.mid, Y0 = A.y + A.h * .44; c.save(); c.translate(X, Y0); c.scale(.9 + u * .1, .9 + u * .1); c.globalAlpha = u; c.fillStyle = this.role ? COL[1] : T.panel; rrect(c, -W / 2, -H / 2, W, H, 22); c.fill(); if (this.role) snout(c, 0, -34, 34, '#16181D', '#fff'); else lamb(c, 0, -36, 34, T.dark ? '#fff' : '#CFD4DB', '#16181D', '#fff'); const ink = this.role ? '#fff' : T.ink; text(c, this.role ? 'Tu es le loup' : 'Tu es berger', 0, 32, 28, ink, { w: 800 }); text(c, this.role ? 'Croque sans témoin' : 'Tonds, et ouvre l\'œil', 0, 64, 17, ink, { w: 600, max: W - 30 }); c.restore(); }
  }
  tiles() {
    const g = this.g, A = g.area, land = A.w > A.h * 1.1, ids = g.ids.filter(i => !g.outs.includes(i)), Z = land ? { x: A.x + A.w * .42, y: A.y + 56, w: A.w * .58 - 10, h: A.h - 84 } : { x: A.x + 11, y: A.y + 64 + this.disc.r * 2 + 18, w: A.w - 22, h: A.h - 64 - this.disc.r * 2 - 18 - 34 }; return Table.prototype.grid.call(null, ids.length, Z, 1.6, 124).map((b, i) => ({ ...b, id: ids[i] }));
  }
  get disc() { const A = this.g.area, land = A.w > A.h * 1.1, r = land ? Math.min(A.h * .5 - 20, A.w * .2) : Math.min(A.w * .4, A.h * .22); return { r, x: land ? A.x + A.w * .21 : this.mid, y: land ? A.y + A.h / 2 : A.y + 64 + r }; }
  /** Le matin : la carte de la nuit, puis le vote. */
  morning(c, now) {
    const { g } = this, A = g.area, R = this.res, e = R ? (now - this.rt) / 1000 : -1, land = A.w > A.h * 1.1, D = this.disc, k = D.r / this.R0, at = p => [D.x + p.x * k, D.y + p.z * k]; const head = !R || e < .7 ? 'Qui est le loup ?' : R.got ? `${g.name(R.w)} est démasqué` : `C'était ${g.name(R.w)}`; text(c, head, land ? A.x + A.w * .71 : this.mid, A.y + 30, land ? 24 : 27, T.ink, { w: 800, max: land ? A.w * .55 : A.w - 28 });
    c.fillStyle = T.panel; c.beginPath(); c.arc(D.x, D.y, D.r, 0, 7); c.fill(); c.fillStyle = T.cell; for (const w of this.W.walls) { const [x, y] = at(w); if (w.r) { c.beginPath(); c.arc(x, y, w.r * k * 1.3, 0, 7); c.fill(); } else { rrect(c, x - w.w * k / 2, y - w.h * k / 2, w.w * k, w.h * k, 3); c.fill(); } }
    const trail = (id, u = 1) => { const l = this.path.get(id); if (!l || l.length < 2) return; c.strokeStyle = g.color(id); c.lineWidth = 3.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); const m = Math.max(2, Math.ceil(l.length * u)); for (let i = 0; i < m; i++) c.lineTo(...at(l[i])); c.stroke(); const [x, y] = at(l[m - 1]); block(c, x - 8, y - 8, 16, SLOT[id]); }, q = clamp((now - this.day - 200) / 900, 0, 1); if (R && e > .7 && R.w !== g.id) trail(R.w, clamp((e - .7) / 1.8, 0, 1)); else if (this.path.has(g.id)) trail(g.id, q);
    this.eaten.forEach((p, i) => { const u = ease.back(clamp((now - this.day - 300 - i * 160) / 260, 0, 1)); if (u <= 0) return; const [x, y] = at(p), z = Math.max(9, D.r * .1) * u; c.fillStyle = COL[1]; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); text(c, String(i + 1), x, y + .5, z * 1.25, '#fff', { w: 800 }); });
    if (!this.eaten.length) text(c, 'Aucun mouton n\'a disparu', D.x, D.y, 15, T.sub, { w: 600, max: D.r * 1.8 });
    const l = this.tiles(), own = R?.votes ?? {}; if (e > 2.2 && !this.sun) { this.sun = true; const v = R.pts[g.id] ?? 0; if (v > 0) { chord(2, Math.min(6, 2 + (v / 2 | 0)), .9); g.buzz('heavy'); } else if (g.plays) { g.sfx('bad', { vol: .5 }); g.buzz('click'); } } for (const [j, b] of l.entries()) {
      const s = ease.back(clamp((now - this.day - 120 - j * 50) / 260, 0, 1)); if (s <= 0) continue; const me = b.id === g.id, mine = this.my === b.id, w = R && e > .7 && R.w === b.id, x = b.x + b.w / 2, y = b.y + b.h / 2, z = Math.min(34, b.h * .4), hop = w ? Math.sin(clamp((e - .7) / .35, 0, 1) * Math.PI) * .09 : 0; c.save(); c.translate(x, y); c.scale(s + hop, s + hop); c.translate(-x, -y); c.globalAlpha = R && !w && e > .7 || me && !R ? .62 : 1; c.fillStyle = w ? COL[1] : mine && !R ? T.ink : T.panel; rrect(c, b.x, b.y, b.w, b.h, 14); c.fill();
      const ink = w ? '#fff' : mine && !R ? T.bg : T.ink, Y = b.y + b.h * (R ? .36 : .5); if (w) snout(c, b.x + 14 + z / 2, Y, z * .5, '#16181D', '#fff'); else block(c, b.x + 14, Y - z / 2, z, SLOT[b.id]); const p = R?.pts[b.id], hot = e > 2.2 && p; text(c, me ? 'Toi' : g.name(b.id), b.x + 24 + z, Y + 1, 18, ink, { w: 700, al: 'left', max: b.w - z - 34 - (hot ? 40 : 0) }); if (hot) text(c, '+' + p, b.x + b.w - 12, Y + 1, 21, w ? '#fff' : T.ink, { w: 800, al: 'right' }); c.globalAlpha = 1; if (!R && this.in.has(b.id)) { c.fillStyle = g.color(b.id); c.beginPath(); c.arc(b.x + b.w - 15, b.y + 15, 9, 0, 7); c.fill(); c.strokeStyle = onColor(b.id); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(b.x + b.w - 19, b.y + 15); c.lineTo(b.x + b.w - 16, b.y + 18.500); c.lineTo(b.x + b.w - 11, b.y + 12); c.stroke(); }
      if (R) { const o = g.ids.filter(i => own[i] === b.id); o.forEach((i, m) => { const f = ease.back(clamp((e - .05 - m * .08) / .3, 0, 1)); if (f > 0) block(c, b.x + 14 + m * 23, b.y + b.h * .76 - 9 * f, 18 * f, SLOT[i]); }); } c.restore();
    }
    if (!R) { const u = clamp((this.till - g.t()) / TALK, 0, 1), w = Math.min(A.w - 60, 300), x = land ? A.x + A.w * .71 : this.mid, y = A.y + A.h - 14; c.fillStyle = T.cell; rrect(c, x - w / 2, y, w, 8, 4); c.fill(); if (u > .01) { c.fillStyle = u < .25 ? COL[1] : T.ink; rrect(c, x - w * u / 2, y, w * u, 8, 4); c.fill(); } }
  }
  draw(c, dt, t) {
    const { sc, W, g } = this, now = performance.now(), mt = Math.max(0, t); if (this.pilot && this.me?.on) this.auto(mt, now); if (this.day && !this.demo) { this.input(); return this.morning(c, now); } W.held = mt < this.a || mt > this.e; this.run(dt, t); const w = this.view; this.shoot(w.x * .92, w.z * .92, 12, dt); if (T.dark) { sc.ground.a = rgb('#565E6E'); sc.ground.b = rgb('#626B7C'); }
    fence(sc, this.R, (a, i) => [i % 2 ? rgb('#A26F52') : rgb('#B98A55'), i % 4 === 0 ? 1.1 : .6]); for (const e of W.walls) if (this.seen(e.x, e.z, 2.4)) { if (e.r) { sc.put('cyl', e.x, 0, e.z, e.r * .9, e.y * .6, e.r * .9, TRUNK, { b: .05 }); const L = LEAF[e.c]; sc.put('ball', e.x, e.y * .4, e.z, e.r * 3, e.r * 2.5, e.r * 3, L, { b: 0 }); sc.put('ball', e.x + e.r * .3, e.y * .4 + e.r * 1.4, e.z + e.r * .2, e.r * 2, e.r * 1.8, e.r * 2, tint(L, .16), { b: 0 }); } else { sc.put('box', e.x, 0, e.z, e.w, e.y, e.h, HAY, { b: .16 }); const lng = e.w > e.h; for (const o of [-.28, .28]) sc.put('box', e.x + (lng ? o * e.w : 0), -.01, e.z + (lng ? 0 : o * e.h), lng ? .12 : e.w + .04, e.y + .03, lng ? e.h + .04 : .12, tint(HAY, -.3), { b: .02 }); } }
    const tt = mt - this.a, on = (o, m = SEE + .3) => this.demo || sees(W, w, o, m); let pick = null; if (this.me?.on && !W.held) pick = near(this.F, this.me, this.hungry);
    for (const f of this.F) { if (f.dead) { const u = (now - f.dead) / 1000; if (u > 14 || !on(f)) continue; const y = u < .5 && f.show ? 0 : 0; if (u < .35 && f.show) { ewe(sc, f.x, f.z, f.dir, { t: mt, shorn: !!f.shorn, k: u / .35 }); continue; } for (let i = 0; i < 3; i++) { const a = i * 2.1 + f.dir; sc.put('box', f.x + Math.cos(a) * .22, y, f.z + Math.sin(a) * .22, .56, .1, .13, WHITE, { b: .04, yaw: a * 1.7 }); } sc.put('ball', f.x, .02, f.z + .3, .3, .28, .3, WHITE, { b: 0 }); continue; } f.at(tt); f.dir += turn(f.dir, f.to) * Math.min(1, dt * 7); f.see = lerp(f.see ?? 0, on(f) ? 1 : 0, Math.min(1, dt * 14)); if (f.see < .35) continue; if (f === pick && !this.demo) sc.put('cyl', f.x, .01, f.z, 1.7 + Math.sin(mt * 8) * .1, .04, 1.7 + Math.sin(mt * 8) * .1, this.col(g.id), { b: .02 }); ewe(sc, f.x, f.z, f.dir, { go: f.go && tt > 0, t: mt + f.l[0][3], shorn: !!f.shorn, k: clamp(1 - (now - f.shorn) / 300, 0, 1) }); }
    for (const b of W.l) { const me = b.id === w.id; b.see = me ? 1 : lerp(b.see ?? 0, on(b) ? 1 : 0, Math.min(1, dt * 14)); if (b.see < .35) continue; const u = clamp((now - (b.act ?? -1e6)) / (HOLD * 1000), 0, 1), v = Math.hypot(b.vx, b.vz), C = this.col(b.id), wob = u < 1 ? Math.sin(u * 28) * .08 : 0; hero(sc, b.x + wob, 0, b.z, b.dir, C, { s: 1.12, run: v / 5, t: mt + b.id, squash: u < 1 ? .5 : 0 }); const up = Math.abs(Math.sin((mt + b.id) * 13)) * .2 * Math.min(1, v / 5), q = u < 1 ? .86 : 1, put = craft(sc, b.x + wob, up, b.z, b.dir, 1.12); put('cyl', 0, .92 * q, 0, 1.4, .09, 1.4, tint(C, .12), { b: .03 }); put('cyl', 0, .98 * q, 0, .8, .32, .8, tint(C, .12), { b: .1 }); put('cyl', 0, 1 * q, 0, .84, .1, .84, HAY, { b: .02 }); if (!me || mt < this.a) this.name(b.id, b.x, 2.3, b.z); }
    if (mt >= this.a && mt <= this.e && now - this.step > 220) { this.step = now; for (const b of W.l) { const l = this.path.get(b.id) ?? []; if (!l.length || dist(l.at(-1), b) > .3) l.push({ x: b.x, z: b.z }); this.path.set(b.id, l); } }
    this.th.icon = this.hungry ? 'fang' : 'shear'; this.gone.length = 0; this.shards(dt); const m = this.me; this.end(c, m?.on ? [[g.id, m.x, m.z, 4]] : [], (x, y, r) => { const q = r / this.R0; for (const p of this.eaten.slice(0, this.cry?.no ?? 0)) { c.fillStyle = COL[1]; c.beginPath(); c.arc(x + p.x * q, y + p.z * q, 3.4, 0, 7); c.fill(); } });
  }
  /** Joue seul, pour les photos. */
  auto(t, now) { const m = this.me, g = this.g; if (this.day) { if (this.my === null && !this.res && now - this.day > 3500) { const b = this.tiles().find(b => b.id !== g.id); if (b) this.down({ x: b.x + 9, y: b.y + 9 }); } return; } const f = near(this.F, m, this.hungry, 99); this.th.keyed = !!f && dist(f, m) > 1; if (f) this.th.a = Math.atan2(f.z - m.z, f.x - m.x); this.th.fast = !!f && dist(f, m) < 1.4 && now % 700 < 350; }
}
