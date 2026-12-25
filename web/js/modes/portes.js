// Les portes : la troupe avance toute seule, on la glisse vers la porte qui rapporte le plus. Trois étapes, on repart chaque fois à quelques-uns.
import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { hero } from '../core/ring.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { PAL, fine } from './arena.js';
import { person } from './foule.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const HW = 4.6, RUN = 22.4, SHOW = 3.4, LEG = RUN + SHOW, LEGS = 3, START = [5, 8, 12], SPEED = [8.6, 9.9, 11.2], STEP = 2.45, MANY = 90, SIGN = { '+': '+', '-': '−', x: '×', d: '÷' };
const use = (o, n) => Math.max(1, o.s === '+' ? n + o.v : o.s === '-' ? n - o.v : o.s === 'x' ? n * o.v : Math.ceil(n / o.v)), label = o => o.e ?? SIGN[o.s] + o.v, wide = n => .34 * Math.sqrt(Math.min(n, MANY)) + .3;
/** Une étape : huit paires de portes, et de quoi perdre du monde entre elles. La même pour tous. */
const plan = (seed, leg) => {
  const r = rng(mix(seed, 9500 + leg)), v = SPEED[leg], l = []; let G = START[leg]; const near = x => Math.max(2, Math.round(x * (r() < .5 ? r.range(.55, .82) : r.range(1.22, 1.6))));
  const sum = n => { if (n < 12 || n > 81 || r() > .2 + leg * .22) return { s: '+', v: n }; const p = 3 + r.int(7), q = clamp(Math.round(n / p), 2, 9); return { s: '+', v: p * q, e: `+${p}×${q}` }; };
  for (let i = 0; i < 8; i++) {
    const d = (2.4 + i * STEP) * v, q = r(), side = r() < .5 ? -1 : 1; let A, B, m = 0; if (!i) { A = sum(5 + r.int(5) + leg * 5); B = sum(A.v + (r() < .5 ? -1 : 1) * (2 + r.int(3))); }
    else if (G > 230 || G > 26 && q < .2) { const f = G > 80 && r() < .35 ? 3 : 2; A = { s: 'd', v: f }; B = { s: '-', v: near(G * (1 - 1 / f)) }; }
    else if (q < .58) { const f = G < 24 && r() < .4 ? 3 : 2; A = { s: 'x', v: f }; B = sum(near(G * (f - 1))); }
    else if (q < .82 && G > 8) { const a = Math.round(G * r.range(.7, 1.2)) + 6; m = Math.max(3, Math.round(Math.min(G * r.range(.25, .5), 60))); A = sum(a); B = sum(near(Math.max(4, a - m))); }
    else { const a = 6 + Math.round(G * r.range(.3, .7)); A = sum(a); B = sum(near(a)); }
    if (use(A, G - m) === use(B, G)) B = { s: B.s, v: B.v + 3 }; G = Math.max(2, Math.round(Math.max(use(A, Math.max(1, G - m)), use(B, G)) * .93));
    if (i) { const o = r(), e = d - STEP * v * .56, s = r() < .5 ? -1 : 1; if (o < .36) l.push({ k: 'scie', d: e, x: r.range(-1.2, 1.2), amp: r.range(1.6, 2.9), w: 1.5 + leg * .35 + r() * .5, p: r() * 6 }); else if (o < .62) l.push({ k: 'mur', d: e, s }); else if (o < .85) l.push({ k: 'trou', d: e, s }); if (leg === 2 && o < .36 && r() < .5) l.push({ k: 'scie', d: e + 3, x: 0, amp: 3, w: 2.2, p: r() * 6 }); }
    if (m) l.push({ k: 'garde', d: d - 3.7, x: side * 2.4, n: m }); l.push({ k: 'porte', d, L: side < 0 ? A : B, R: side < 0 ? B : A });
  }
  return l;
};
/** Où est la scie, au temps u de l'étape. */
const blade = (o, u) => clamp(o.x + Math.sin(u * o.w + o.p) * o.amp, -HW + .8, HW - .8);

class March {
  constructor(seed) { this.seed = seed; this.t = 0; this.leg = -1; this.total = 0; this.ev = []; this.r = rng(mix(seed, 9600)); this.enter(0); }
  get score() { return this.total + (this.show ? 0 : this.n); }
  enter(leg) { this.leg = leg; this.road = plan(this.seed, leg).map(o => ({ ...o, was: o.n })); this.n = START[leg]; this.m = [{ x: 0, z: 0, b: 0 }]; this.show = false; this.x = this.want = 0; this.d = 0; this.u = 0; this.err = null; this.safe = 0; this.fill(); if (leg) this.ev.push(['depart', leg]); }
  slide(dx) { this.want = clamp(this.want + dx, -HW + .45, HW - .45); }
  /** Autant de monde à l'écran que dans la troupe, quatre-vingt-dix au plus. */
  fill() { const k = Math.min(this.n, MANY), { m } = this; while (m.length < k) m.push({ x: this.x + (this.r() - .5) * 1.6, z: (this.r() - .5) * 1.4, b: this.t }); if (m.length > k) m.length = Math.max(1, k); }
  lose(i, why) { const w = Math.max(1, Math.round(this.n / this.m.length)), p = this.m[i]; this.m.splice(i, 1); this.n = Math.max(1, this.n - w); this.ev.push(['perdu', why, p.x, p.z]); }
  step(dt) {
    this.t += dt; const leg = Math.min(LEGS - 1, Math.floor(this.t / LEG)); if (leg !== this.leg) this.enter(leg); const u = this.u = this.t - leg * LEG, v = SPEED[leg]; if (u >= RUN) { if (!this.show) { this.show = true; this.total += this.n; this.ev.push(['arrivee', leg, this.n]); } return; }
    const was = this.d; this.d = v * u; this.x += clamp((this.want - this.x) * 14, -17, 17) * dt; const e = 1 - Math.exp(-dt * 9), { m, d } = this; m[0].x = this.x; m[0].z = 0;
    for (let i = 1; i < m.length; i++) { const R = .34 * Math.sqrt(i + .8), a = i * 2.4, p = m[i]; p.x += (clamp(this.x + Math.cos(a) * R, -HW + .2, HW - .2) - p.x) * e; p.z += (Math.sin(a) * R - p.z) * e; }
    for (const o of this.road) {
      if (o.d > d + 7) break; if (o.d < d - 7) continue; if (o.k === 'porte') { if (was < o.d && d >= o.d) { const s = this.x < 0 ? -1 : 1, g = s < 0 ? o.L : o.R, n = this.n, w = use(s < 0 ? o.R : o.L, n); this.n = use(g, n); o.took = s; o.at = this.t; this.err = null; this.fill(); this.ev.push(['porte', this.n - n, this.n >= w, s]); } continue; }
      if (o.k === 'garde') { if (o.n <= 0) continue; const r = wide(this.n) + wide(o.n) - .3; if (Math.hypot(this.x - o.x, o.d - d) < r) { o.f = (o.f ?? 0) + dt * o.was / .3; while (o.f >= 1 && o.n > 0) { o.f--; o.n--; if (this.n > 1) { this.n--; this.ev.push(['duel', o]); if (this.m.length > this.n) { let k = 1, top = 1e9; for (let i = 1; i < this.m.length; i++) { const q = Math.hypot(this.m[i].x - o.x, this.m[i].z - (o.d - d)); if (q < top) { top = q; k = i; } } if (this.m.length > 1) this.m.splice(k, 1); } } } } continue; }
      const X = o.k === 'scie' ? blade(o, u) : 0; for (let i = this.m.length - 1; i > 0; i--) { const p = this.m[i], z = o.d - d - p.z, hit = o.k === 'scie' ? Math.hypot(p.x - X, z) < 1.12 : p.x * o.s > .32 && Math.abs(z) < (o.k === 'mur' ? .45 : 1.65); if (hit) this.lose(i, o.k); }
    }
  }
  /** Un robot : il choisit sa porte, et s'écarte de ce qu'il voit venir. */
  auto(dt, lv, r) {
    if (this.show) return; const { d, x, n } = this, next = this.road.find(o => o.k === 'porte' && o.d > d + .2); if (!next) { this.want += clamp(-this.want, -6 * dt, 6 * dt); return; } if (this.err === null) this.err = r() < (1 - lv) * .5 ? -1 : 1;
    const g = this.road.find(o => o.k === 'garde' && o.n > 0 && o.d < next.d && o.d > next.d - 6), val = s => use(s < 0 ? next.L : next.R, Math.max(1, n - (g && g.x * s > 0 ? g.n : 0))); let to = (val(1) >= val(-1) ? 1 : -1) * this.err * Math.min(HW - 1, 1.2 + wide(n) * .8); const o = this.road.find(o => o.k !== 'porte' && o.k !== 'garde' && o.d > d - 1.8 && o.d < next.d);
    if (o && o.d - d < 13 && lv > .3) to = o.k === 'scie' ? (blade(o, this.u + (o.d - d) / SPEED[this.leg]) > 0 ? -1 : 1) * (HW - .7) : -o.s * (HW - .7); this.slide(clamp(to - x, -1, 1) * (5 + lv * 6) * dt);
  }
}

export const portes = {
  id: 'portes', name: 'Les portes', cat: 'calcul', rule: 'Glisse ta troupe vers la porte qui te laisse le plus de monde.', secs: LEG * LEGS - .4, wide: true, last: false,
  how: 'Ta troupe avance toute seule. Fois deux ou plus trente ? Tout dépend de combien vous êtes. Les gardes noirs prennent un des tiens chacun, alors compte-les aussi. Évite les scies, les murs et les trous. Trois étapes, et on additionne ceux qui arrivent.',
  art: Q(1.5, 3, 9.5, 'B', 1.4) + Q(13, 3, 9.5, 'R', 1.4) + L('M4 7.700H8.500M6.250 5.500V10', 'W', 1.6) + L('M15.500 7.700H20', 'W', 1.6) + O(12, 18.500, 2.6, 'Y') + O(7.5, 20.5, 1.7, 'Y') + O(16.500, 20.500, 1.7, 'Y'),
  client: g => new Parade(g),
  bot(b) { const m = new March(b.seed); let said = 0; return { on() { }, tick(t) { while (m.t < t) { m.auto(1 / 60, b.level, b.rng); m.step(1 / 60); } for (const e of m.ev.splice(0)) if (e[0] === 'arrivee') b.cast({ e: e[1], n: e[2] }); if (t - said > .1) { said = t; b.score(m.score); } } }; },
};
const WHITE = [1, 1, 1], INK = rgb('#22262E'), STEEL = rgb('#C7CEDA'), GOOD = PAL[2], BAD = PAL[1];
/** Un mot dessiné une fois pour toutes : l'écrire à une taille nouvelle à chaque image coûte bien trop cher. */
const words = new Map(), word = (s, col, o) => { const k = s + col + o; let i = words.get(k); if (i) return i; if (words.size > 160) words.clear(); i = document.createElement('canvas'); const c = i.getContext('2d'), f = '800 64px Lexend, sans-serif'; c.font = f; i.width = Math.ceil(c.measureText(s).width) + 24; i.height = 96; c.font = f; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (o) { c.lineWidth = 13; c.strokeStyle = o; c.strokeText(s, i.width / 2, 50); } c.fillStyle = col; c.fillText(s, i.width / 2, 50); words.set(k, i); return i; };
class Parade {
  constructor(g) { this.g = g; this.me = new March(g.seed); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.bits = []; this.fall = []; this.cx = 0; this.res = Array.from({ length: LEGS }, () => ({})); this.pop = 0; this.rb = rng(7); }
  close() { this.sc.close(); }
  down(p) { if (!this.P) this.P = { id: p.id, x: p.x }; } move(p) { const P = this.P; if (!P || P.id !== p.id) return; this.moved = true; if (this.g.live()) this.me.slide((p.x - P.x) / (this.unit ?? 40) * 1.2); P.x = p.x; } up(p) { if (this.P?.id === p.id) this.P = null; } cancel() { this.P = null; }
  key(e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { this.moved = true; this.me.slide(e.key === 'ArrowLeft' ? -1.5 : 1.5); } }
  on(f, d) { if (d?.e !== undefined) this.res[d.e][f] = d.n; }
  col(id) { return PAL[SLOT[id]]; }
  bit(x, y, z, col, n, v, s) { for (let i = 0; i < n; i++) this.bits.push({ x, y, z, vx: (Math.random() - .5) * v, vy: Math.random() * v * .6 + 1.5, vz: (Math.random() - .5) * v, t: 0, col, s: s * (.6 + Math.random() * .7) }); if (this.bits.length > 160) this.bits.splice(0, 50); }
  events() {
    const g = this.g, m = this.me, mine = this.col(g.id); let lost = 0, duel = 0; for (const [k, a, b, c] of m.ev.splice(0)) {
      if (k === 'porte') { this.pop = 1; g.sfx(b ? 'go' : 'bad', { vol: b ? .35 : .5 }); if (b) chord(3 + m.leg, a > 0 ? 4 : 2, .7); g.buzz(b ? 'heavy' : 'twice'); g.gain(a, g.W / 2 + c * g.W * .16, g.area.y + g.area.h * .4, { size: 34, color: a < 0 ? COL[1] : undefined }); }
      else if (k === 'perdu') { lost++; if (a === 'trou') this.fall.push({ x: b, z: c, d: m.d, y: 0, v: 0, a: Math.random() * 6 }); else this.bit(b, .5, -c, mine, 3, 6, .2); }
      else if (k === 'duel') { duel++; this.bit(a.x + (m.x - a.x) * .5, .6, -(a.d - m.d) * .5, Math.random() < .5 ? mine : INK, 2, 7, .2); }
      else if (k === 'arrivee') { this.res[a][g.id] = b; g.cast?.({ e: a, n: b }); g.sfx('win', { vol: .5 }); g.buzz('heavy'); }
      else if (k === 'depart') { g.sfx('join', { vol: .6 }); this.bits.length = 0; }
    }
    if (lost) { g.sfx('pop', { vol: .5, rate: .8 + Math.random() * .3 }); g.buzz('tick'); g.fx.shake(Math.min(9, 2 + lost)); } if (duel && performance.now() - (this.knock ?? 0) > 60) { this.knock = performance.now(); g.sfx('hit', { vol: .35, rate: 1 + Math.random() * .4 }); g.buzz('tick'); g.fx.shake(3); }
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark; if (!g.demo) fine.feel(dt); if (t > 0 && g.live()) { while (m.t < t) { if (g.demo || this.pilot) m.auto(1 / 120, g.demo ? .95 : .9, this.rb); m.step(1 / 120); } this.events(); if (!g.demo) g.score(m.score); }
    const tall = W / H < 1, show = m.show ? clamp((m.u - RUN) / .7, 0, 1) : 0, go = ease.io(show), run = m.d + go * 9; this.cx += (m.x * .3 * (1 - go) - this.cx) * Math.min(1, dt * 7); this.pop = Math.max(0, this.pop - dt * 4);
    sc.view(this.cx, lerp(.4, 2.1, go), lerp(-5.4, -13.2, go) + go * 9, tall ? lerp(23.5, 21, go) : lerp(16, 16.5, go), lerp(.62, .34, go), W, H, tall ? .92 : .8); sc.far = 78; sc.span = 24; sc.clear(); this.world(m, run, D, dt);
    const col = this.col(g.id), n = m.m.length, jog = t > 0 || g.demo ? 1 : 0, over = m.road.some(o => (o.k === 'trou' || o.k === 'mur') && m.x * o.s > .1 && Math.abs(o.d - m.d) < 2.2);
    this.hop = clamp((this.hop ?? 0) + (over ? 1 : -1) * dt * 7, 0, 1); if (!m.show) { hero(sc, m.x, ease.io(this.hop) * 1.5, 0, -Math.PI / 2, col, { s: .84, run: jog, t: m.t }); for (let i = 1; i < n; i++) { const p = m.m[i], k = Math.min(1, (m.t - p.b) / .22); person(sc, p.x, -p.z, -Math.PI / 2, col, m.t + i * .37, jog, k < 1 ? Math.sin(k * Math.PI) * .7 : 0, 1.25 * (.3 + .7 * k), i < 70); } }
    else this.podium(m, go, dt, t);
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); const a = sc.spot(m.x - 1, 0, 0), b = sc.spot(m.x + 1, 0, 0); this.unit = Math.max(8, (b.x - a.x) / 2); this.signs(c, m, run, go); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), f = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + f); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, f);
    if (t > -1 && t < 6 && g.plays && !this.moved && !this.pilot) { const k = Math.sin(performance.now() / 420) * W * .15, Y = A.y + A.h * .9; c.fillStyle = T.ink; c.globalAlpha = .16; c.beginPath(); c.roundRect(W / 2 - W * .15 - 20, Y - 20, W * .3 + 40, 40, 20); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(W / 2 + k, Y, 15, 0, 7); c.fill(); }
  }
  /** Les nombres posés sur le décor : les portes, les gardes, et combien nous sommes. */
  signs(c, m, run, go) {
    const { sc } = this, put = (s, x, y, z, k, col, o) => { const a = sc.spot(x, y, z), b = sc.spot(x + 1, y, z), u = Math.abs(b.x - a.x); if (u * k < 6) return; const i = word(s, col, o), h = u * k * 1.5, w = h * i.width / i.height; c.drawImage(i, a.x - w / 2, a.y - h / 2, w, h); };
    for (let i = m.road.length - 1; i >= 0; i--) { const o = m.road[i], z = -(o.d - run); if (z < -60 || z > 1) continue; if (o.k === 'porte' && !o.took) for (const [s, e] of [[-1, o.L], [1, o.R]]) { const l = label(e); put(l, s * HW / 2, 1.75, z, l.length > 4 ? 1.15 : l.length > 3 ? 1.45 : 1.75, '#FFFFFF'); } else if (o.k === 'garde' && o.n > 0) put(String(o.n), o.x, 2.1, z, 1.15, T.ink, T.bg); }
    if (!m.show) put(String(m.n), m.x, 2.2 + ease.io(this.hop ?? 0) * 1.5, 0, 1.25 + this.pop * .5, COL[SLOT[this.g.id]], T.bg); else this.tags?.forEach(([s, x, y, z, k, col, w]) => { if (go > .55) put(s, x, y, z, k, col, w ? null : T.bg); });
  }
  /** Fin d'étape : une colonne par joueur, aussi haute que sa troupe. */
  podium(m, go, dt, t) {
    const { sc, g } = this, R = this.res[m.leg], ids = g.demo ? [g.id] : g.ids.filter(i => !g.outs.includes(i)), n = ids.length, gap = Math.min(2.6, 8.6 / n), top = Math.max(1, ...ids.map(i => R[i] ?? 0)), k = ease.out(clamp((m.u - RUN - .55) / 1.1, 0, 1)); this.tags = [];
    ids.forEach((id, i) => { const x = (i - (n - 1) / 2) * gap, v = R[id] ?? 0, h = .35 + 5.4 * v / top * k, w = gap * .74, col = this.col(id), first = v === top && k >= 1 && n > 1; sc.put('box', x, 0, -6, w, h, w, col, { b: .12 }); hero(sc, x, h + (first ? Math.abs(Math.sin(t * 7)) * .5 : 0), -6, Math.PI / 2, col, { s: w * .72, run: 0, t }); this.tags.push([String(Math.round(v * k)), x, h + w * 1.25, -6, Math.min(1.1, gap * .5), COL[SLOT[id]]]); });
    if (go < 1) { const i = ids.indexOf(g.id), x = (i - (n - 1) / 2) * gap; m.m.slice(0, 60).forEach((p, j) => { const q = clamp(go * 1.6 - j / 60 * .6, 0, 1); if (q < 1) person(sc, lerp(p.x, x, q), lerp(-p.z, -6, q), -Math.PI / 2, this.col(g.id), t + j * .37, 1, Math.sin(q * Math.PI) * 1.2, 1.25 * (1 - q * .4)); }); }
  }
  world(m, run, D, dt) {
    const { sc } = this, deck = rgb(D ? '#3A414D' : '#FFFFFF'), alt = rgb(D ? '#424A57' : '#EEF1F5'), side = this.g.demo ? PAL[6] : PAL[[2, 6, 5][m.leg]], now = this.g.demo ? m.t * 1000 : performance.now(), holes = m.road.filter(o => o.k === 'trou'), S = 3.4;
    const slab = (x, w, z, l, c) => { sc.put('box', x, -1.1, z, w, 1.1, l, c, { b: .04 }); };
    for (let k = Math.floor((run - 9) / S); k < (run + 70) / S; k++) { const a = k * S, b = a + S, o = holes.find(o => o.d + 1.65 > a && o.d - 1.65 < b), c = k & 1 ? alt : deck, z = -((a + b) / 2 - run); if (!o) slab(0, HW * 2, z, S, c); else { slab(-o.s * HW / 2, HW, z, S, c); const p = Math.max(a, o.d - 1.65), q = Math.min(b, o.d + 1.65); if (p > a + .02) slab(o.s * HW / 2, HW, -((a + p) / 2 - run), p - a, c); if (q < b - .02) slab(o.s * HW / 2, HW, -((q + b) / 2 - run), b - q, c); } for (const s of [-1, 1]) sc.put('box', s * (HW + .16), -.9, z, .32, 1.12, S - .08, side, { b: .08 }); }
    for (const o of m.road) {
      const z = -(o.d - run); if (z < -72) break; if (z > 8) continue; if (o.k === 'porte') { for (const [s, e] of [[-1, o.L], [1, o.R]]) { const good = e.s === '+' || e.s === 'x', col = good ? GOOD : BAD, q = o.took ? clamp((m.t - o.at) / .3, 0, 1) : 0; if (o.took && q >= 1) continue; const h = 3 * (1 - q), x = s * (HW / 2 - .02); sc.put('box', x, .02, z, HW - .34, h, .12, tint(col, o.took === s ? .5 : 0), { b: .04, a: .72 * (1 - q), pat: 4 }); } const q = o.took ? clamp(1 - (m.t - o.at) / .25, 0, 1) : 1; if (q > 0) for (const x of [-HW + .1, 0, HW - .1]) sc.put('box', x, 0, z, .24, 3.35 * q, .3, D ? STEEL : INK, { b: .06 }); continue; }
      if (o.k === 'scie') { const x = blade(o, m.u), a = now / 60; sc.put('box', 0, .01, z, HW * 2 - .4, .05, .3, D ? INK : tint(INK, .55), { b: .02 }); for (let i = 0; i < 6; i++) { const e = a + i * Math.PI / 3; sc.put('box', x + Math.cos(e) * .78, .3, z + Math.sin(e) * .78, .62, .1, .42, STEEL, { b: .03, yaw: -e + .5 }); } sc.put('cyl', x, .27, z, 1.7, .16, 1.7, STEEL, { b: .04 }); sc.put('cyl', x, .2, z, .7, .42, .7, BAD, { b: .08 }); continue; }
      if (o.k === 'mur') { for (let i = 0; i < 4; i++) sc.put('box', o.s * (.35 + (i + .5) * (HW - .35) / 4), 0, z, (HW - .35) / 4 - .05, 1.25, .8, i & 1 ? WHITE : BAD, { b: .1 }); continue; }
      if (o.k === 'garde') for (let i = 0; i < o.n; i++) { const R = .34 * Math.sqrt(i + .4), a = i * 2.4; person(sc, clamp(o.x + Math.cos(a) * R, -HW + .2, HW - .2), z + Math.sin(a) * R, Math.PI / 2, D ? rgb('#0C0E12') : INK, now / 1000 + i * .4, .5, Math.abs(Math.sin(now / 150 + i)) * .12, 1.25, i < 40); }
    }
    // L'arrivée : un damier, et une arche
    const z = -(SPEED[m.leg] * RUN - run); if (z > -72) { for (let i = 0; i < 10; i++) for (const j of [0, 1]) sc.put('box', (i - 4.5) * HW * .2, .005, z + j * .9, HW * .2, .02, .9, (i + j) & 1 ? INK : WHITE, { b: 0 }); if (!m.show) { for (const s of [-1, 1]) sc.put('box', s * (HW + .16), 0, z, .5, 5, .5, PAL[3], { b: .1 }); sc.put('box', 0, 4.7, z, HW * 2 + .9, .8, .55, PAL[3], { b: .12 }); } }
    this.fall = this.fall.filter(p => (p.v += 22 * dt, p.y -= p.v * dt) > -14); for (const p of this.fall) person(sc, p.x, -(p.z - (run - p.d)), p.a, this.col(this.g.id), p.v, 1, p.y);
    this.bits = this.bits.filter(b => (b.t += dt) < .7); for (const b of this.bits) { b.vy -= 20 * dt; b.x += b.vx * dt; b.y = Math.max(.05, b.y + b.vy * dt); b.z += b.vz * dt + SPEED[m.leg] * dt * .5; const k = b.s * (1 - (b.t / .7) ** 3); sc.put('box', b.x, b.y, b.z, k, k, k, b.col, { b: .03, q: tilt(1, .4, b.t * 9) }); }
  }
}
const film = () => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { v?.close(); const none = () => { }; v = new Parade({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 12, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) }); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 1.2); }]; };
portes.demo = film();
