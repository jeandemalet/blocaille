// Le croco : une gueule ouverte, une dent piégée. On saute de dent en dent, et on file avant qu'elle ne se referme.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { Scene, tint, tilt, rgb } from '../core/gl.js';
import { clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, o as O } from '../core/art.js';
import { box } from '../core/mini.js';
import { hero, group } from '../core/ring.js';
import { PAL, fine } from './arena.js';
import { qmul } from './cassecou.js';
import { de } from './aide.js';

const BITE = 3, FIRST = 9, MORE = 7, DROP = .66, RX = 1.95, RZ = 2.3, GUM = .62, WHITE = [.97, .97, .94], INK = [.09, .095, .115];
/** Les bêtes : dents, pièges, valeur d'une dent, et ce qui change. */
const BEAST = {
  croco: { n: 12, bad: 1, v: 1, skin: '#8DB52B', say: '' },
  hippo: { n: 8, bad: 1, v: 2, skin: '#8E7BB5', say: 'De grosses dents : deux points chacune' },
  requin: { n: 16, bad: 2, v: 1, skin: '#6E8CA6', say: 'Deux dents piégées' },
  monstre: { n: 11, bad: 1, v: 1, skin: '#DE7B34', say: 'Celui-ci ne donne aucun indice', mute: true },
  dragon: { n: 14, bad: 2, v: 2, skin: '#C5402D', say: 'Deux pièges, et tout compte double' },
};
/** Les pièges encore possibles, d'après les dents déjà enfoncées : une liste de lots. */
const maybe = (B, hit) => { const l = [], ok = q => { for (const [i, near] of hit) if (q.includes(i) || !B.mute && near !== (q.includes(i - 1) || q.includes(i + 1) ? 1 : 0)) return false; return true; }; for (let i = 0; i < B.n; i++) if (B.bad === 1) { if (ok([i])) l.push([i]); } else for (let j = i + 1; j < B.n; j++) if (ok([i, j])) l.push([i, j]); return l; };

export const croco = {
  id: 'croco', name: 'Le croco', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Saute de dent en dent, et arrête-toi avant qu\'il morde.',
  how: 'Chacun son tour. Une dent est piégée, personne ne sait laquelle. Chaque dent sûre rapporte un point, que tu gardes seulement si tu t\'arrêtes à temps. Une dent qui devient rouge a le piège juste à côté. Mordu, tu perds tout ce que tu avais ramassé, et trois points de plus. Celui qui enfonce la dernière dent sûre gagne trois points en prime.',
  art: P('M2 10.500L20 2.500Q23 1.500 22.500 5L22 8.500L4 13Z', 'V') + P('M2 14H22V18.500Q22 22 18.500 22H5.500Q2 22 2 18.500Z', 'V') + O(17.500, 5.200, 2.300, 'W') + O(18, 5.200, 1.100, 'K') + P('M5 15L7 9.500L9 15ZM10 15L12 9.500L14 15Z', 'W') + P('M15 15L17 11L19 15Z', 'R'),
  server(s) {
    let r = -1, B, L, bad = [], hit = new Map(), at = -1, id = null, pot = 0, ph = '', end = 0, k = 0; const live = () => s.ids.filter(i => s.alive().includes(i)), soon = (t, f) => { const q = ++k; s.after(t, () => { if (q === k) f(); }); };
    const begin = () => { L ??= ['croco', ...s.rng.shuffle(['hippo', 'requin', 'monstre']), 'dragon']; if (++r >= L.length || !live().length) return s.end(.2); B = BEAST[L[r]]; hit = new Map(); bad = []; while (bad.length < B.bad) { const i = s.rng.int(B.n); if (bad.every(j => Math.abs(i - j) > 1)) bad.push(i); } ph = ''; s.all({ r, m: L[r], of: L.length }); soon(Math.max(0, s.at - s.now()) / 1000 + 1.3, turn); };
    const turn = () => { const l = live(); if (!l.length) return s.end(.2); do at = (at + 1) % s.ids.length; while (!l.includes(s.ids[at])); id = s.ids[at]; pot = 0; ph = 'play'; end = s.now() + FIRST * 1000; s.all({ w: id, end }); };
    const land = i => {
      if (bad.includes(i)) { ph = ''; s.add(id, -BITE); s.all({ x: i, by: id, v: BITE, bad }); return soon(3.5, begin); } const near = !B.mute && bad.some(j => Math.abs(i - j) === 1) ? 1 : 0; hit.set(i, near); pot += B.v;
      if (hit.size === B.n - B.bad) { ph = ''; pot += 3 * B.v; s.add(id, pot); s.all({ d: [i, near, pot], z: id, bad }); return soon(3.2, begin); } ph = 'play'; end = s.now() + MORE * 1000; s.all({ d: [i, near, pot], end });
    };
    const press = i => { ph = 'fall'; s.all({ a: i }); soon(DROP, () => land(i)); }, bank = () => { ph = ''; s.add(id, pot); s.all({ b: id, v: pot }); soon(.55, turn); };
    return {
      init: begin, lost(i) { if (!live().length) return s.end(.2); if (i === id && (ph === 'play' || ph === 'fall')) { ph = ''; s.all({ b: i, v: 0 }); soon(.4, turn); } },
      on(i, d) { if (ph !== 'play' || i !== id) return; if (d.s && pot) bank(); else if (Number.isInteger(d.i) && d.i >= 0 && d.i < B.n && !hit.has(d.i)) press(d.i); },
      tick() { if (ph === 'play' && s.now() > end + 150) { if (pot) bank(); else press(s.rng.pick(Array.from({ length: B.n }, (_, i) => i).filter(i => !hit.has(i)))); } },
    };
  },
  client: g => new Mouth(g),
  bot(b) {
    let B, hit = new Map(), pot = 0, mine = false, job = null; const later = (ms, f) => { job = [b.now() + ms, f]; }, think = () => {
      const l = maybe(B, hit), p = Array(B.n).fill(0); for (const q of l) for (const i of q) p[i] += 1 / l.length; const free = p.map((v, i) => [v + b.rng() * .25 * (1 - b.level), i]).filter(([, i]) => !hit.has(i)).sort((x, y) => x[0] - y[0]); if (!free.length) return; let [, i] = free[0]; if (b.rng() < .22 * (1 - b.level)) i = b.rng.pick(free)[1];
      if (pot && B.v * (1 - p[i]) < p[i] * (pot + BITE) * (.7 + b.rng() * .8)) b.send({ s: 1 }); else b.send({ i });
    };
    return { on(f, d) { if (f !== -1) return; if (d.m) { B = BEAST[d.m]; hit = new Map(); mine = false; job = null; } if (d.w !== undefined) { mine = d.w === b.id; pot = 0; job = null; if (mine) later(900 + b.rng() * 1500, think); } if (d.d) { hit.set(d.d[0], d.d[1]); pot = d.d[2]; if (mine && d.z === undefined) later(600 + b.rng() * 1500, think); } if (d.b !== undefined || d.x !== undefined || d.z !== undefined) { mine = false; job = null; } }, tick() { if (job && b.now() >= job[0]) { const f = job[1]; job = null; f(); } } };
  },
};

/** Les dents, à distance égale le long de la mâchoire, d'un fond à l'autre. */
const row = (n, kx = RX, kz = RZ, a0 = Math.PI + .5, a1 = -.5) => { const M = 160, l = [[0, 0, 0]]; let d = 0, px, pz; for (let i = 0; i <= M; i++) { const a = lerp(a0, a1, i / M), x = Math.cos(a) * kx, z = Math.sin(a) * kz; if (i) d += Math.hypot(x - px, z - pz); px = x; pz = z; l[i] = [x, z, d]; } return Array.from({ length: n }, (_, i) => { const t = (i + .5) / n * d, e = l.find(v => v[2] >= t); return [e[0], e[1]]; }); };
const HX = tilt(1, 0, Math.PI);

class Mouth {
  constructor(g) { this.g = g; this.sc = new Scene(); this.sc.ground.mode = 3; this.r = -1; this.teeth = []; this.at = {}; this.jaw = 1.1; this.bits = []; this.pot = 0; this.end = 0; this.span = 1; }
  close() { this.sc.close(); }
  home(id) { const g = this.g, l = g.ids, n = l.length, w = Math.min(1.25, 5.6 / n); return [(l.indexOf(id) - (n - 1) / 2) * w, .02, 4.15]; }
  top(i) { const e = this.teeth[i]; return [e.x, GUM + this.high * (1 - .72 * e.d), e.z]; }
  /** Un saut : d'où il est jusqu'au point p, en t secondes. */
  hop(id, p, t = .4, h = 1.5, more = {}) { const a = this.at[id] ??= { p: this.home(id) }; this.at[id] = { from: this.where(id), p, t0: performance.now(), t, h, on: a.on, ...more }; }
  where(id) { const a = this.at[id]; if (!a) return this.home(id); if (a.t0 === undefined) return a.on !== undefined ? this.top(a.on) : a.p; const u = clamp((performance.now() - a.t0) / 1000 / a.t, 0, 1), q = a.on !== undefined ? this.top(a.on) : a.p; if (u >= 1) return q; return [lerp(a.from[0], q[0], u), lerp(a.from[1], q[1], u) + Math.sin(u * Math.PI) * a.h, lerp(a.from[2], q[2], u)]; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now(), me = this.w === g.id;
    if (d.m) { this.r = d.r; this.B = BEAST[d.m]; this.m = d.m; this.high = this.B.n < 10 ? .95 : this.B.n > 14 ? .68 : .8; this.teeth = row(this.B.n).map(([x, z]) => ({ x, z, d: 0, on: 0, near: 0 })); this.fangs = row(Math.max(6, this.B.n - 3), RX + .3, RZ + .3); this.w = null; this.pot = 0; this.born = now; this.jaw = .02; this.shut = this.win = null; this.at = {}; g.side = `${d.r + 1} sur ${d.of}`; g.sfx('splash', { vol: .7, rate: .7 }); if (d.r) g.buzz('click'); return; }
    if (d.end) { this.end = d.end; this.span = Math.max(1, d.end - g.now()); }
    if (d.w !== undefined) { this.w = d.w; this.pot = 0; this.wt = now; this.busy = false; this.sec = 0; this.hop(d.w, [0, 1, .5], .5, 1.8, { on: undefined }); if (d.w === g.id) { g.sfx('go', { vol: .45 }); g.buzz('twice'); } else g.sfx('swish', { vol: .25 }); }
    if (d.a !== undefined) { this.busy = true; this.hop(this.w, null, .36, 1.1, { on: d.a }); this.fall = { i: d.a, t: now + 340 }; g.sfx('swish', { vol: .3, rate: 1.5 }); }
    if (d.d) { const [i, near, pot] = d.d, e = this.teeth[i]; e.on = 1; e.near = near; e.at = now; this.pot = pot; this.busy = false; this.pt = now; this.fall = null; if (near) { g.sfx('warn', { vol: .5, rate: .7 }); this.growl = now; if (me) g.buzz('heavy'); } else { g.note(Math.min(14, pot + 1), { vol: me ? .9 : .45 }); if (me) g.buzz('click'); } }
    if (d.b !== undefined) { this.hop(d.b, this.home(d.b), .5, 1.9, { on: undefined }); if (d.v) { const p = this.tip(d.b); if (d.b === g.id) { chord(1, clamp(2 + d.v, 3, 6), .8); g.gain(d.v, p.x, p.y - 30, { size: 38 }); g.buzz('heavy'); } else g.fx.text(p.x, p.y - 30, `+${d.v}`, g.color(d.b), 22); } this.w = null; }
    if (d.x !== undefined) { this.bad = d.bad; this.shut = now; this.who = d.by; this.spat = false; this.fall = null; this.w = null; this.busy = false; this.lose = d.v; g.sfx('crash', { vol: 1, rate: .8 }); g.sfx('boom', { vol: .6, rate: .7 }); g.fx.shake(d.by === g.id ? 24 : 13); g.buzz(d.by === g.id ? 'fall' : 'heavy'); for (let i = 0; i < 26; i++) this.drop((Math.random() - .5) * 5, 0, 2.6 - Math.random() * 3, 5); }
    if (d.z !== undefined) { this.bad = d.bad; this.win = now; this.w = null; const p = this.tip(d.z), v = d.d[2]; this.hop(d.z, this.home(d.z), .7, 3, { on: undefined, spin: 1 }); if (d.z === g.id) { chord(3, 7, .9); g.gain(v, p.x, p.y - 30, { size: 46 }); g.buzz('heavy'); g.fx.burst(p.x, p.y, SLOT[g.id], 26, 420, 11); } else { g.fx.text(p.x, p.y - 30, `+${v}`, g.color(d.z), 26); g.sfx('done', { vol: .6 }); } }
  }
  tip(id) { const p = this.where(id); return this.sc.vp ? this.sc.spot(p[0], p[1] + 1, p[2]) : { x: this.g.W / 2, y: this.g.H / 2 }; }
  drop(x, y, z, v, col) { this.bits.push({ x, y, z, u: (Math.random() - .5) * v, v: 2 + Math.random() * v, w: (Math.random() - .3) * v, s: .1 + Math.random() * .16, c: col ?? tint(rgb(COL[5]), Math.random() * .5), t: 0 }); }
  get able() { const g = this.g; return g.plays && g.live() && this.w === g.id && !this.busy && performance.now() - this.wt > 420; }
  lay() { const g = this.g, A = g.area, land = A.w > A.h * 1.1, b = land ? { x: A.x + A.w - 196, y: A.y + A.h - 66, w: 180, h: 54 } : { x: A.x + (A.w - Math.min(A.w - 28, 360)) / 2, y: A.y + A.h - 66, w: Math.min(A.w - 28, 360), h: 54 }, top = A.y + (land ? 4 : 62), bot = land ? A.y + A.h - 2 : b.y - 22, s = Math.min((bot - top) / (land ? 9 : 8.2), A.w / 6.4); return { land, b, s, cx: A.x + A.w / 2, cy: (top + bot) / 2 }; }
  cam(o) { const { W, H } = this.g, p = .74, fov = .42, d = H / (2 * o.s * Math.tan(fov / 2)), v = (o.land ? 1.02 : .62) + (o.cy - H / 2) / o.s; this.sc.view(-(o.cx - W / 2) / o.s, v * Math.cos(p), -v * Math.sin(p), d, p, W, H, fov); this.sc.far = d * 3; this.sc.span = 6.5; this.sc.at = [0, 0, .8]; }
  down(p) {
    const g = this.g; if (!this.able || !this.sc.vp) return; const o = this.lay(); if (this.pot && inRect(p, o.b, 6)) { this.stop(); return; } let best = null, d = o.s * .8; this.teeth.forEach((e, i) => { const q = this.sc.spot(e.x, GUM + this.high * .45, e.z), k = Math.hypot(q.x - p.x, (q.y - p.y) * .9); if (k < d) { d = k; best = i; } }); if (best === null) return; if (this.teeth[best].on) { this.teeth[best].no = performance.now(); g.sfx('bad', { vol: .3 }); return; } this.push(best);
  }
  push(i) { const g = this.g; this.busy = true; g.send({ i }); g.buzz('tick'); } stop() { this.busy = true; this.g.send({ s: 1 }); this.g.buzz('click'); }
  key(e) { if (e.key === 'Enter' && this.able && this.pot) this.stop(); }
  /** La bête : u monte de 0, sous l'eau, à 1. */
  beast(u, now, dt) {
    const { sc, B } = this, y = (u - 1) * 3.5, deep = y < -1.7, C = T.dark ? tint(rgb(B.skin), -.16) : rgb(B.skin), D = tint(C, -.22), red = T.dark ? [.5, .14, .13] : [.68, .2, .18], gum = T.dark ? [.74, .38, .37] : [.93, .55, .52], shake = this.fall ? .05 : now - (this.growl ?? -9e9) < 420 ? .06 : 0, j = (Math.random() - .5) * shake;
    const goal = now - this.born < 620 || this.shut && (now - this.shut < 950 || now - this.shut > 2300) || this.win && now - this.win > 1900 ? .02 : this.shut && now - this.shut < 1900 ? .95 : this.win ? 1.13 : 1.1 + Math.sin(now / 900) * .025 - (this.fall ? .1 : 0); this.jaw += (goal - this.jaw) * Math.min(1, dt * (goal < .1 ? 34 : 7)); const Q1 = tilt(1, 0, -this.jaw + j), W = RX * 2 + 1.15, L = RZ * 2 + 1.15;
    if (!deep) { sc.put('cyl', j, y - .5, 0, W, 1.06, L, C, { b: .22 }); sc.put('cyl', j, y + .54, 0, W - .5, .07, L - .5, gum, { b: .03 }); sc.put('cyl', j, y + .585, 0, W - 2.1, .05, L - 2.1, red, { b: 0 }); sc.put('ball', j, y + .42, .35, 1.7, .5, 2.7, tint(gum, -.1), { b: 0 }); sc.put('box', j, y - .5, -RZ - .55, 2.9, 1.1, 1, D, { b: .2 });
    this.teeth.forEach((e, i) => { const want = e.on || this.fall?.i === i && now > this.fall.t ? 1 : 0; e.d += (want - e.d) * Math.min(1, dt * 16); const bad = (this.shut || this.win) && this.bad?.includes(i), sh = e.no && now - e.no < 240 ? Math.sin(now / 16) * .06 : 0, col = bad ? INK : e.on && e.near ? rgb(COL[1]) : e.on ? tint(WHITE, -.16) : WHITE, h = this.high * (1 - .72 * e.d), w = this.B.n < 10 ? .86 : this.B.n > 14 ? .5 : .62; sc.put('cone', e.x + sh + j, y + GUM - .04, e.z, w * (1 + e.d * .18), Math.max(.06, h * (bad ? 1.25 : 1)), w * (1 + e.d * .18), col, { b: 0 }); }); }
    const up = group(sc, j, y + .62, -RZ - .1, Q1); up('cyl', 0, .1, RZ + .1, W, .8, L, C, { b: .24 }); up('cyl', 0, .04, RZ + .1, W - .45, .1, L - .45, gum, { b: .02 }); up('cyl', 0, .02, RZ + .1, W - 1.5, .1, L - 1.5, red, { b: 0 }); const F = qmul(Q1, HX); this.fangs.forEach(([x, z]) => up('cone', x, .08, z + RZ + .1, .4, .5, .4, WHITE, { b: 0, q: F }));
    const E = 2 * RZ - .1, mad = this.shut || now - (this.growl ?? -9e9) < 900; if (this.m === 'monstre') { up('ball', 0, .62, E, 1.75, 1.6, 1.5, D, { b: 0 }); up('ball', 0, .66, E + .16, 1.45, 1.42, 1.4, WHITE, { b: 0 }); up('ball', 0, 1, E + .74, .66, .7, .4, INK, { b: 0 }); } else for (const k of [-1, 1]) { up('ball', k * .82, .55, E - .08, 1.2, 1.15, 1.1, D, { b: 0 }); up('ball', k * .82, .62, E + .08, .98, 1, .98, WHITE, { b: 0 }); up('ball', k * .78, .9, E + .5, .44, mad ? .36 : .5, .32, INK, { b: 0 }); if (mad) up('box', k * .82, 1.36, E + .22, .95, .2, .5, D, { b: .06, q: qmul(Q1, [0, 0, Math.sin(-k * .2), Math.cos(.2)]) }); }
    if (this.m === 'hippo') for (const k of [-1, 1]) up('ball', k * 1.55, .7, E - 1.2, .62, .7, .5, C, { b: 0 }); if (this.m === 'dragon') for (const k of [-1, 1]) up('cone', k * 1.5, .75, E - .9, .5, 1.1, .5, rgb(COL[3]), { b: 0 }); if (this.m === 'requin') up('cone', 0, .85, 1.7, .5, 1.5, 1.5, D, { b: 0 }); for (const k of [-1, 1]) up('ball', k * .32, .55, 2 * RZ + .56, .24, .24, .2, INK, { b: 0 });
  }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), sc = this.sc, o = this.lay(); if (!g.demo) fine.feel(dt); if (this.r < 0) return; this.cam(o); sc.clear(); const age = (now - this.born) / 1000, gone = this.shut ? (now - this.shut) / 1000 - 2.5 : this.win ? (now - this.win) / 1000 - 2.2 : -1, u = gone > 0 ? 1 - ease.io(clamp(gone / .6, 0, 1)) : ease.back(clamp(age / .8, 0, 1)), sea = rgb(T.dark ? '#24566B' : '#4B9AB3'), wood = rgb(T.dark ? '#6B4C2D' : '#B98250');
    // Le bassin et son ponton
    sc.put('cyl', 0, -.62, -.1, 7.2, .1, 7.6, tint(sea, -.14), { b: 0 }); sc.put('cyl', 0, -.55, -.1, 6.9, .1, 7.3, sea, { b: 0 }); for (let i = 0; i < 3; i++) { const k = (now / 2600 + i / 3) % 1, s = 5.2 + k * 1.6; sc.put('tube', 0, -.46, 0, s, .03, s * 1.06, tint(sea, .32), { b: 0, a: .85 - k * .8 }); } for (let i = 0; i < 9; i++) sc.put('box', (i - 4) * .74, -.3, 4.2, .7, .3, 1.5, i % 2 ? wood : tint(wood, -.13), { b: .05 });
    this.beast(u, now, dt);
    if (this.fall && now > this.fall.t && !this.fall.done) { this.fall.done = true; g.sfx('place', { vol: .8, rate: .55 }); }
    // Ceux qui attendent, et celui qui saute
    if (this.shut && !this.spat && now - this.shut > 1050) { this.spat = true; const id = this.who; this.at[id] = { from: [0, 1.2, 1.4], p: this.home(id), t0: now, t: .95, h: 4.4, spin: 2 }; g.sfx('pop', { vol: .9, rate: .6 }); for (let i = 0; i < 16; i++) this.drop(0, 1.5, 2, 6); const p = sc.vp && sc.spot(0, 2, 2); if (p) { g.fx.text(p.x, p.y - 20, `\u2212${this.lose}`, COL[1], id === g.id ? 44 : 30); if (id === g.id) g.sfx('lose', { vol: .7 }); } }
    this.heads = []; for (const id of g.ids) {
      if (g.outs.includes(id)) continue; if (this.shut && !this.spat && id === this.who) continue; const a = this.at[id], p = this.where(id), v = a?.t0 !== undefined ? clamp((now - a.t0) / 1000 / a.t, 0, 1) : 1, act = id === this.w, s = act || a && v < 1 ? .86 : .74, air = v < 1, dir = act && a?.on === undefined && !air || !act && !air ? act ? Math.PI / 2 : -Math.PI / 2 : Math.PI / 2, bob = !air && !act ? Math.abs(Math.sin(now / 340 + id * 1.3)) * .05 : 0; hero(sc, p[0], p[1] + bob, p[2], dir + (a?.spin ? (1 - v) * a.spin * Math.PI * 2 : 0), PAL[SLOT[id]], { s, t: now / 1000, run: 0, squash: air ? -.25 : a?.t0 !== undefined && now - a.t0 < a.t * 1000 + 160 ? .5 : 0 }); this.heads.push([id, p[0], p[1] + s * 1.15, p[2], act]);
    }
    this.bits = this.bits.filter(b => { b.t += dt; b.v -= 13 * dt; b.x += b.u * dt; b.y += b.v * dt; b.z += b.w * dt; if (b.y < -.6) return false; sc.put('box', b.x, b.y, b.z, b.s, b.s, b.s, b.c, { b: .02 }); return true; });
    if (!sc.render(c, fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, g.H / 2, 18, T.ink, { max: g.W - 40 }); if (this.pilot && this.able) { const l = maybe(this.B, new Map(this.teeth.flatMap((e, i) => e.on ? [[i, e.near]] : []))), q = this.teeth.map((e, i) => [e.on ? 9 : l.filter(v => v.includes(i)).length / l.length, i]).sort((a, b) => a[0] - b[0])[0]; if (now - (this.pt ?? 0) > 900) this.pot > 2 ? this.stop() : this.push(q[1]); }
    this.over(c, o, now);
  }
  over(c, o, now) {
    const g = this.g, A = g.area, sc = this.sc, my = this.w === g.id, left = (this.end - g.now()) / 1000, w = o.land ? Math.max(120, Math.min(200, o.cx - o.s * 2.7 - A.x - 12)) : A.w - 30, x = o.land ? A.x + 6 + w / 2 : A.x + A.w / 2; let say = '', col = T.ink; if (this.shut) say = this.who === g.id ? 'Mordu !' : `${g.name(this.who)} s'est fait mordre`; else if (this.win) say = 'Toutes les dents !'; else if (my) say = this.pot ? 'Encore une ?' : 'À toi, choisis une dent'; else if (this.w !== null && this.w !== undefined) { say = `Au tour ${de(g.name(this.w))}`; col = g.color(this.w); }
    if (say) text(c, say, x, A.y + (o.land ? 24 : 18), o.land ? 18 : 23, this.shut ? COL[1] : col, { w: 800, max: w }); if (this.B.say) text(c, this.B.say, x, A.y + (o.land ? 48 : 43), o.land ? 12.5 : 14, T.sub, { w: 600, max: w });
    const sec = Math.ceil(left); if (my && !this.busy && sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 4) g.sfx('tick', { vol: .5 }); }
    for (const [id, X, Y, Z, act] of this.heads) { const p = sc.spot(X, Y, Z); if (act && this.pot) { const k = ease.back(clamp((now - (this.pt ?? 0)) / 260, 0, 1)), s = `+${this.pot}`, W = 26 + s.length * 11; c.save(); c.translate(p.x, p.y - 15); c.scale(.7 + k * .3, .7 + k * .3); box(c, -W / 2 - 2.5, -17.500, W + 5, 35, 12, T.panel); box(c, -W / 2, -15, W, 30, 10, g.color(id)); text(c, s, 0, 1, 19, onColor(id), { w: 800 }); c.restore(); } else if (Z > 3.6) { const n = g.ids.length, q = sc.spot(X, -.2, 5.05); text(c, id === g.id ? 'Toi' : g.name(id), q.x, q.y + 9, 12.5, g.color(id), { w: 700, max: Math.min(1.25, 5.6 / n) * o.s - 4 }); } }
    if (my && this.pot && !this.busy) { const b = o.b, k = clamp(left * 1000 / this.span, 0, 1); box(c, b.x, b.y, b.w, b.h, 15, T.ink); text(c, `Je garde ${this.pot} point${this.pot > 1 ? 's' : ''}`, b.x + b.w / 2, b.y + b.h / 2 - 2, o.land ? 15 : 19, T.bg, { w: 800, max: b.w - 24 }); box(c, b.x + 16, b.y + b.h - 11, b.w - 32, 4, 2, T.sub); if (k > .02) box(c, b.x + 16, b.y + b.h - 11, (b.w - 32) * k, 4, 2, k < .3 ? COL[1] : T.bg); }
    else if (my && !this.busy) { const k = clamp(left * 1000 / this.span, 0, 1), W = Math.min(200, A.w * .5), X = o.b.x + (o.b.w - W) / 2, Y = o.b.y + o.b.h / 2; box(c, X, Y, W, 7, 3.5, T.line); if (k > .02) box(c, X, Y, Math.max(7, W * k), 7, 3.5, k < .35 ? COL[1] : T.ink); }
  }
}
croco.demo = [6.4, (c, t) => {
  const J = [0, 1, 2, 3], x = i => 22 + i * 17, hop = clamp(Math.floor((t - .5) / .95), -1, 3), u = clamp((t - .5 - hop * .95) / .4, 0, 1), snap = t > 3.9, ang = snap ? lerp(.62, 0, clamp((t - 3.9) / .08, 0, 1)) + (t > 5.2 ? ease.out(clamp((t - 5.2) / .5, 0, 1)) * .62 : 0) : .62 + Math.sin(t * 3) * .02, V = '#8DB52B', D = '#6E9120';
  J.forEach(i => { const s = i < hop || i === hop && u > .9 ? 1 : 0; c.fillStyle = s && i === 2 ? COL[1] : T.dark ? '#E8EAEE' : '#BCC3CF'; c.beginPath(); c.moveTo(x(i) - 6.5, 72); c.lineTo(x(i), 72 - (s ? 4 : 13)); c.lineTo(x(i) + 6.5, 72); c.fill(); }); box(c, 8, 70, 80, 19, 8, V); box(c, 8, 70, 80, 4, 2, '#E39590');
  if (!snap && hop >= 0) { const a = hop ? x(hop - 1) : 94, X = lerp(a, x(hop), ease.io(u)), Y = lerp(hop ? 68 : 74, u > .9 ? 68 : 59, u) - Math.sin(u * Math.PI) * 13; block(c, X - 6, Y - 12, 12, 2); } else if (!snap) block(c, 88, 62, 12, 2); if (t > 5.3) { const k = clamp((t - 5.3) / .7, 0, 1); c.save(); c.translate(lerp(50, 92, k), lerp(56, 66, k) - Math.sin(k * Math.PI) * 34); c.rotate(k * 9); block(c, -6, -6, 12, 2); c.restore(); }
  c.save(); c.translate(12, 66); c.rotate(-ang); for (let i = 0; i < 4; i++) { c.fillStyle = T.dark ? '#E8EAEE' : '#BCC3CF'; c.beginPath(); c.moveTo(10 + i * 17, -1); c.lineTo(14.500 + i * 17, 6); c.lineTo(19 + i * 17, -1); c.fill(); } box(c, -4, -15, 80, 16, 7, V); box(c, -4, -2, 80, 3, 1.500, '#E39590'); c.fillStyle = D; c.beginPath(); c.arc(54, -15, 7.500, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(55, -15, 5.600, 0, 7); c.fill(); c.fillStyle = '#16181D'; c.beginPath(); c.arc(57, -14.500, 2.700, 0, 7); c.fill(); c.restore();
}];
