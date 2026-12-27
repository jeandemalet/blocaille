// Au bord : tout le monde fonce vers le vide. On lâche pour freiner, une seule fois. Le plus près du bord gagne.
import { T, COL, SLOT, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { box, dot, line, eyes } from '../core/mini.js';
import { bk } from '../core/turns.js';
import { q as Q, l as L, p as P } from '../core/art.js';

const N = 7, GAS = 15, TOP = 38, BRAKE = 24, DT = 1 / 120, LATE = 9, CRACK = 6, SEE = 13, GRACE = 10;
const NAMES = { sec: 'Route sèche', glace: 'Verglas', pente: 'Descente', brume: 'Brouillard', plaques: 'Plaques de glace', turbo: 'Accélérateurs', fissure: 'Le bout ne tient pas', recule: 'Le bord recule' }, KINDS = Object.keys(NAMES).slice(1);
/** Les sept routes d'une partie, les mêmes pour tous : une simple, quatre avec une particularité, deux avec deux. */
const roads = seed => {
  const r = rng(mix(seed, 7801)), l = r.shuffle([...KINDS]), sets = [['sec'], ...l.slice(0, 4).map(k => [k])], rest = l.slice(4), ok = (a, b) => a !== b && !(a === 'fissure' && b === 'recule' || a === 'recule' && b === 'fissure') && !(a === 'glace' && b === 'plaques' || a === 'plaques' && b === 'glace');
  for (const k of rest.slice(0, 2)) sets.push([k, r.pick(KINDS.filter(o => ok(k, o)))]);
  return sets.map(set => { const has = k => set.includes(k), len = r.range(72, 145), ice = [], fast = []; if (has('plaques')) for (let x = len * .3 + r.range(0, 10); x < len - 4; x += r.range(16, 26)) ice.push([x, x + r.range(6, 11)]); if (has('turbo')) for (let i = 0, x = len * r.range(.25, .4); i < 2 && x < len - 22; i++, x += r.range(24, 36)) fast.push(x); return { set, has, len, ice, fast }; });
};
/** Un bolide sur une route : le même calcul pour un doigt et pour un robot. */
class Bolide {
  constructor(road) { this.R = road; this.t = 0; this.x = 0; this.v = 0; this.hold = false; this.brake = 0; this.from = null; this.end = 0; this.fell = false; this.hit = 0; }
  /** Où commence le vide. Le bord qui recule perd cinq morceaux, le bout fissuré ne porte personne. */
  edge(t = this.t) { const { R } = this; return R.len - (R.has('recule') ? 4 * clamp(Math.floor((t - 1.4) / .55) + 1, 0, 5) : 0); }
  get goal() { return this.edge(99) - (this.R.has('fissure') ? CRACK : 0); }
  grip(x) { const { R } = this; return (R.has('glace') || R.ice.some(([a, b]) => x > a && x < b) ? .5 : 1) - (R.has('pente') ? .2 : 0); }
  press(on) { if (this.end) return; if (on) { if (!this.brake || this.x < GRACE) { this.hold = true; this.brake = 0; } } else if (this.hold) { this.hold = false; if (this.v > 0) { this.brake = this.t; this.from = this.x; } } }
  step(dt = DT) {
    this.t += dt; if (this.end) return; const { R } = this; if (this.hold) this.v += (GAS * (1 - this.v / TOP) + (R.has('pente') ? 5 : 0)) * dt; else this.v = Math.max(0, this.v - BRAKE * this.grip(this.x) * dt); const x = this.x; this.x += this.v * dt; for (const f of R.fast) if (x < f && this.x >= f) { this.v += 11; this.hit++; }
    if (this.x > this.edge()) { this.end = this.t; this.fell = true; } else if (!this.v && this.brake && this.x >= GRACE || !this.v && this.t > LATE) { this.end = this.t; this.late = this.R.has('fissure') && this.x > this.goal; }
  }
  /** Où l'on s'arrêterait en lâchant maintenant. */
  ahead() { let { x, v } = this; for (let i = 0; i < 400 && v > 0; i++) { v -= BRAKE * this.grip(x) * .02; const a = x; x += Math.max(0, v) * .02; for (const f of this.R.fast) if (a < f && x >= f) v += 11; } return x; }
  /** Ce qu'il reste jusqu'au vide ; -1 : tombé. */
  get left() { return this.fell || this.late ? -1 : Math.max(0, this.goal - this.x); }
}
const prize = r => [3, 2][r] ?? 1, metres = d => d >= 10 ? `${Math.round(d)} m` : `${d.toFixed(2).replace('.', ',')} m`;

export const aubord = {
  id: 'aubord', name: 'Au bord', cat: 'adresse', secs: 0, referee: true, rounds: true, trio: true, rule: 'Reste appuyé pour foncer, lâche pour freiner. Le plus près du vide gagne.',
  how: 'Sept routes. Une fois lâché, tu ne peux plus repartir. Le plus près du vide prend trois points, le deuxième deux, les autres un. Tomber ne rapporte rien, et s\'arrêter à moins d\'un mètre donne deux points de plus. Verglas, brouillard, descente, bord qui recule : chaque route a son piège, les deux dernières en ont deux. La dernière compte double.',
  art: P('M1 15H14V23H1Z', 'G') + L('M14 15V23', 'R', 1.6) + Q(5.5, 5.5, 7.5, 'B', 1.2) + L('M6.5 14H12', 'K', 2) + L('M1.5 8H3.500M1 11H3.500', 'W', 1.4) + L('M18 10V19M15.500 16.500L18 19L20.500 16.500', 'O', 1.8),
  demo: [4.4, (c, t) => {
    const go = [[1, 30, 2.15, 34], [2, 70, 1.75, 12]], edge = 34, cam = 100 - 24; road(c, 0, edge, 100, 100 - edge, 2, true, t < 2.2 ? t * t * 26 : 126, [22, 78]);
    for (const [col, x, stop, y1] of go) { const u = clamp(t / (stop + .6), 0, 1), e = u < .6 ? u * u * 1.15 : 1 - (1 - u) ** 2 * 1.4, fall = col === 2 && t > 1.55 ? clamp((t - 1.55) / .9, 0, 1) : 0, y = col === 2 ? lerp(88, y1, Math.min(1, t / 1.75) ** 1.7) : lerp(88, 42, Math.min(1, e)); if (fall < 1) cart(c, x, y - fall * 6, 17 * (1 - fall * .85), col, { t, v: fall || u >= 1 ? 0 : 20, rot: fall * 5, up: 1 }); }
    if (t > 2.9) { const k = ease.back(clamp((t - 2.9) / .25, 0, 1)); text(c, '0,6 m', 30, 63, 9 * k, T.ink, { w: 800 }); }
  }],
  server(s) {
    let k = -1, open = false, got = {}, go = 0; const next = () => { if (++k >= N) return s.end(.6); got = {}; go = s.now() + 3000 + s.rng() * 900; open = true; s.all({ k, go: Math.round(go) }); };
    const close = () => { open = false; const l = Object.entries(got).filter(e => e[1] >= 0 && e[1] < 900).sort((a, b) => a[1] - b[1]), x = k === N - 1 ? 2 : 1, w = l.map(([i, d]) => [+i, d, (prize(l.findIndex(e => e[1] === d)) + (d < 1 ? 2 : 0)) * x]); for (const [i, , v] of w) s.add(i, v); s.all({ w }); s.after(2.5, next); };
    return { tick() { if (k < 0) next(); else if (open && (s.alive().every(i => got[i] !== undefined) || s.now() > go + (LATE + 4) * 1000)) close(); }, on(id, d) { if (open && d.k === k && Number.isFinite(d.d) && got[id] === undefined) got[id] = d.d < 0 ? -1 : Math.min(999, d.d); } };
  },
  client: g => new Bord(g),
  bot(b) {
    const M = roads(b.seed); let c = null, go = 1e15, k = 0, gap = 0, said = 0, wait = 0, sent = true; return {
      on(_, d) { if (d.go) { k = d.k; go = d.go; c = new Bolide(M[k]); sent = false; const hard = M[k].has('brume') ? 1.5 : 1; gap = lerp(5, 1.3, b.level) + (b.rng() + b.rng() - 1) * lerp(9, 2.5, b.level) * hard; wait = .08 + b.rng() * .25; } },
      tick() {
        if (!c || sent) return; const n = b.now(), t = (n - go) / 1000; if (t < 0) return; while (c.t < t && !c.end) { if (!c.brake && !c.hold && c.t > wait) c.press(true); if (c.hold && c.x > GRACE + 2 && c.ahead() > c.goal - gap) c.press(false); c.step(); }
        if (n - said > 90 || c.end) { said = n; b.cast(tell(c)); } if (c.end) { sent = true; b.send({ k, d: Math.round(c.left * 100) / 100 }); }
      },
    };
  },
};
const tell = c => ({ p: Math.round(c.x * 10) / 10, v: Math.round(c.v * 10) / 10, b: c.brake ? Math.round(c.from) : 0, e: c.fell || c.late ? 2 : c.end ? 1 : 0 });
/** Un bloc sur son chariot, vu d'en haut. up : 1 s'il monte à l'écran, 0 s'il va vers la droite. */
function cart(c, x, y, s, col, { t = 0, v = 0, rot = 0, up = 1, dx = 0, dy = 0, shut = false, a = 1 } = {}) { const j = v > 1 ? Math.sin(t * 70) * Math.min(1, v / 30) * s * .03 : 0; c.save(); c.globalAlpha *= a; c.translate(x + (up ? j : 0), y + (up ? 0 : j)); if (rot) c.rotate(rot); for (const q of [-1, 1]) for (const e of [-1, 1]) { const w = up ? s * .16 : s * .3, h = up ? s * .3 : s * .16, X = up ? q * s * .52 : e * s * .3, Y = up ? e * s * .3 : q * s * .52; box(c, X - w / 2, Y - h / 2, w, h, s * .06, T.dark ? '#0B0C0F' : '#2B2F37'); } bk(c, -s / 2, -s / 2, s, col); eyes(c, dx * s * .1, dy * s * .1, s * .17, dx, dy, shut); c.restore(); }
/** Le sol, ses lignes qui défilent et la bande rouge du bord. En vignette seulement ; le jeu a le sien. */
function road(c, x, y, w, h, n, up, off, cuts) { c.fillStyle = T.dark ? '#0F1114' : '#C3CBD7'; c.fillRect(0, 0, 100, 100); c.fillStyle = T.dark ? '#3A3F49' : '#A7AEBA'; c.fillRect(x, y, w, h); c.fillStyle = '#fff'; c.globalAlpha = .7; for (let i = -1; i < 7; i++) c.fillRect(49.2, y + ((i * 16 + off) % 112 + 112) % 112 - 14, 1.6, 8); c.globalAlpha = 1; c.fillStyle = T.dark ? '#0F1114' : '#C3CBD7'; c.fillRect(0, 0, 100, y); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#fff' : COL[1]; c.fillRect(i * 10, y, 10, 3.4); } }

class Bord {
  constructor(g) { this.g = g; this.M = roads(g.seed); this.k = -1; this.me = null; this.P = {}; this.cam = 0; this.beat = -1; this.st = ''; this.dust = []; }
  layout() { const A = this.g.area; this.tall = A.h >= A.w * .95; const top = 62; this.R = this.tall ? { x: 0, y: A.y + top, w: this.g.W, h: A.h - top + 30 } : { x: A.x, y: A.y + top - 6, w: A.w + 30, h: A.h - top }; const len = this.tall ? this.R.h : this.R.w; this.u = len / 62; this.lw = Math.min((this.tall ? A.w - 12 : this.R.h) / this.g.ids.length, 104); }
  /** De la route à l'écran : a le long, b en travers (en voies). */
  at(a, b) { const { R, u, lw } = this, n = this.g.ids.length, s = (a - this.cam) * u, o = (b - n / 2) * lw; return this.tall ? { x: R.x + R.w / 2 + o, y: R.y + R.h * .8 - s } : { x: R.x + R.w * .16 + s, y: R.y + R.h / 2 + o }; }
  /** Un rectangle de la route, de a à b, de la voie i à j. */
  strip(c, a, b, i, j, col) { const p = this.at(a, i), q = this.at(b, j); c.fillStyle = col; c.fillRect(Math.min(p.x, q.x), Math.min(p.y, q.y), Math.abs(p.x - q.x), Math.abs(p.y - q.y)); }
  on(f, d) {
    const g = this.g, n = performance.now(); if (f !== -1) { const p = this.P[f]; if (p && d.p !== undefined && f !== g.id) { if (d.e && !p.e) { p.et = n; if (d.e === 2) g.sfx('steal', { vol: .35 }); else g.sfx('pick', { vol: .3 }); } Object.assign(p, { X: d.p, v: d.v, b: d.b, e: d.e, t: n }); } return; }
    if (d.go) { this.k = d.k; this.go = d.go; this.beat = -1; this.st = 'run'; this.w = null; this.me = new Bolide(this.M[d.k]); this.sent = false; this.cam = 0; this.dust = []; this.P = Object.fromEntries(g.ids.map(i => [i, { x: 0, X: 0, v: 0, b: 0, e: 0, t: n, et: 0 }])); g.side = `${d.k + 1} sur ${N}`; }
    if (d.w) { this.st = 'end'; this.wt = n; this.w = Object.fromEntries(d.w.map(([i, m, v], r) => [i, { m, v, r }])); const w = this.w[g.id]; if (w) { const p = this.at(this.me.x, g.ids.indexOf(g.id) + .5); g.gain(w.v, p.x, p.y - 34, { size: 34 }); if (!w.r) { for (let i = 0; i < 4; i++) g.note(5 + i * 2, { when: i * .08 + .001 }); g.buzz('heavy'); } else g.note(4); } }
  }
  down(p) { if (this.pressed != null) return; this.pressed = p.id; this.touched = true; } up_(id) { if (this.pressed !== id) return; this.pressed = null; if (this.me?.hold && this.live) { const x = this.me.x; this.me.press(false); if (this.me.brake && x >= GRACE) { this.g.sfx('swish', { vol: .7, rate: .7 }); this.g.buzz('click'); } } }
  up(p) { this.up_(p.id); } cancel() { if (this.pressed != null) this.up_(this.pressed); }
  key(e) { if (e.key !== ' ') return; if (this.pressed == null) this.down({ id: 'k' }); else if (this.pressed === 'k') this.up_('k'); }
  get live() { return this.k >= 0 && this.st === 'run' && this.g.now() > this.go && this.g.live(); }
  draw(c, dt, t) {
    const { g } = this, n = performance.now(), me = this.me; if (!me) return; const T0 = (g.now() - this.go) / 1000, plays = !g.outs.includes(g.id) && g.plays !== false, b = T0 > 0 ? 2 : T0 > -1.3 ? 1 : 0; if (b !== this.beat) { this.beat = b; this.bt = n; if (b === 2) { g.sfx('go'); g.buzz('heavy'); } else g.sfx('count', { rate: b ? 1.1 : .9, vol: .6 }); }
    if (this.pilot && this.live) { if (!me.brake && T0 > .15) this.pressed ??= 'robot'; if (me.hold && me.x > GRACE + 2 && me.ahead() > me.goal - (this.gap ??= Math.random() * 3)) { this.up_('robot'); this.gap = undefined; } }
    if (plays && this.live) {
      if (this.pressed != null && !me.hold) me.press(true); const was = me.hit; while (me.t < T0 && !me.end) me.step(); if (me.hit > was) { g.sfx('zap', { vol: .5 }); g.buzz('click'); } const beat = Math.floor(me.x / 5); if (me.v > 1 && beat !== this.clack) { this.clack = beat; g.sfx('tick', { vol: .22, rate: .7 + me.v * .02 }); }
      if (n - (this.said ?? 0) > 90 || me.end && !this.sent) { this.said = n; g.cast(tell(me)); }
      if (me.end && !this.sent) { this.sent = true; this.stop = n; const d = Math.round(me.left * 100) / 100, p = this.at(me.x, g.ids.indexOf(g.id) + .5); g.send({ k: this.k, d }); if (me.fell || me.late) { g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(14); } else { g.sfx('place', { vol: .7 }); g.buzz('heavy'); if (d < 1) { g.fx.text(p.x, p.y - 58, 'Au ras', { size: 26, color: COL[1] }); g.fx.burst(p.x, p.y, 3, 16, 300, 9); } } }
    }
    const w = this.P[g.id]; if (w && plays) Object.assign(w, { x: me.x, v: me.v, b: me.brake ? me.from : 0, e: me.fell || me.late ? 2 : me.end ? 1 : 0, et: this.stop }); for (const i of g.ids) { const p = this.P[i]; if (i !== g.id || !plays) p.x = lerp(p.x, p.e ? p.X : p.X + p.v * Math.min(.3, (n - p.t) / 1000), 1 - Math.exp(-dt * 14)); }
    // La caméra suit ; une fois arrêté, elle va voir le bord
    const lead = plays ? me.x : Math.max(...g.ids.map(i => this.P[i].x)), over = plays ? me.end : false, to = over ? Math.max(Math.min(lead, me.goal - 8), me.goal - 34) : lead; this.cam = lerp(this.cam, to, 1 - Math.exp(-dt * (over ? 5 : 14))); this.world(c, t, T0, n); this.head(c, n, T0, plays);
  }
  world(c, t, T0, n) {
    const { g, R, me, u, lw } = this, D = T.dark, road = me.R, N = g.ids.length, now = clamp(T0, 0, 99), edge = me.edge(now), void_ = D ? '#0F1114' : '#C3CBD7', far = this.cam + 66, back = this.cam - 16, P = (a, b) => this.at(a, b); c.save(); c.beginPath(); c.rect(R.x, R.y, R.w, R.h); c.clip(); c.fillStyle = void_; c.fillRect(R.x, R.y, R.w, R.h);
    // Des nuages au fond du vide
    if (edge < far) for (let i = 0; i < 7; i++) { const a = road.len + 2 + i * 9 + Math.sin(t * .3 + i) * 1.5, p = P(a - (road.len - this.cam) * .25 * (i % 2), (i * 2.7) % N); for (const [x, y, z] of [[0, 0, 1], [.8, .12, .7], [-.75, .15, .62]]) dot(c, p.x + x * 26, p.y + y * 26, z * 17, D ? '#1A1D22' : '#D6DCE5'); }
    const grey = D ? '#363B45' : '#A9B0BC', ice = D ? '#3F6C80' : '#BDE0EA', all = road.has('glace') ? ice : grey; this.strip(c, back, edge, 0, N, all); for (const [a, b] of road.ice) if (b > back && a < far) this.strip(c, a, Math.min(b, edge), 0, N, ice);
    // Le bout fissuré, et les morceaux qui tombent
    if (road.has('fissure')) { const cr = road.len - CRACK; this.strip(c, cr, road.len, 0, N, shade(all, D ? -.3 : -.16)); const pts = []; for (let i = 0; i <= N * 6; i++) { const p = P(cr + (i % 2 ? .9 : -.5), i / 6); pts.push([p.x, p.y]); } line(c, D ? '#0B0C0F' : '#3A3F49', 3, ...pts); for (let i = 0; i < N * 2; i++) { const a = P(cr + .4, i / 2 + .2), b = P(cr + 2 + i * 1.7 % 3, i / 2 + .35); line(c, D ? '#0B0C0F' : '#3A3F49', 2, [a.x, a.y], [b.x, b.y]); } }
    if (road.has('recule')) for (let i = 0; i < 5; i++) { const q = now - 1.4 - i * .55; if (q > 0 && q < .8) { const a = road.len - 4 * i; c.globalAlpha = 1 - q / .8; for (let j = 0; j < N; j++) { const p = P(a - 2, j + .5), z = (1 - q * .7), w = lw * .86 * z, h = 4 * u * z; c.save(); c.translate(p.x, p.y); c.rotate(q * (j % 2 ? .5 : -.4)); c.fillStyle = shade(all, -.2); c.fillRect(-(this.tall ? w : h) / 2, -(this.tall ? h : w) / 2, this.tall ? w : h, this.tall ? h : w); c.restore(); } c.globalAlpha = 1; } else if (q > -.5 && q <= 0) { this.strip(c, road.len - 4 * i - 4, road.len - 4 * i, 0, N, shade(all, -.12 - .1 * Math.sin(q * 40))); } }
    if (road.has('pente')) { c.globalAlpha = .28; for (let a = Math.floor(back / 9) * 9 + (now * 6 % 9); a < edge - 3; a += 9) for (let j = 0; j < N; j++) { const p = P(a, j + .5), q = P(a + 1.8, j + .5), k = lw * .2, o = this.tall ? [[p.x - k, p.y], [q.x, q.y], [p.x + k, p.y]] : [[p.x, p.y - k], [q.x, q.y], [p.x, p.y + k]]; line(c, '#fff', 4, ...o); } c.globalAlpha = 1; }
    for (const f of road.fast) if (f < far && f > back) { this.strip(c, f - 1.4, f + 1.4, 0, N, COL[3]); for (let j = 0; j < N; j++) for (const o of [-.9, .2]) { const p = P(f + o, j + .5), q = P(f + o + .9, j + .5), k = lw * .16; line(c, '#16181D', 3.5, ...(this.tall ? [[p.x - k, p.y], [q.x, q.y], [p.x + k, p.y]] : [[p.x, p.y - k], [q.x, q.y], [p.x, p.y + k]])); } }
    // Voies, départ, distances, bord rouge et blanc
    c.globalAlpha = .55; for (let j = 0; j <= N; j++) for (let a = Math.floor(back / 6) * 6; a < edge - 1; a += 6) { const p = P(a, j), q = P(Math.min(a + 3, edge), j); line(c, '#fff', 2, [p.x, p.y], [q.x, q.y]); } if (back < 1) this.strip(c, -1.4, -1, 0, N, '#fff'); c.globalAlpha = 1;
    const lim = me.goal; for (const m of [50, 40, 30, 20, 10]) { const a = lim - m; if (a < 4 || a < back || a > far) continue; const p = P(a, 0), q = P(a, N); c.globalAlpha = .8; line(c, '#fff', 1.6, [p.x, p.y], [q.x, q.y]); c.globalAlpha = 1; if (me.end) continue; const X = this.tall ? p.x + 6 : p.x + 5, Y = this.tall ? p.y - 10 : q.y - 10; text(c, `${m} m`, X, Y, 13, '#fff', { w: 800, al: 'left' }); }
    for (let i = 0; i < N * 4; i++) this.strip(c, edge - .9, edge, i / 4, (i + 1) / 4, i % 2 ? '#fff' : COL[1]);
    const s = Math.min(lw * .62, 46); g.ids.forEach((id, i) => { const p = this.P[id]; if (p.b && !(p.e === 2 && n - p.et > 900)) { c.globalAlpha = .3; for (const o of [-.52, .52]) { const a = P(p.b - s / u / 2, i + .5 + o * s / lw), b = P(Math.min(p.x - s / u / 2, edge), i + .5 + o * s / lw); line(c, '#16181D', s * .12, [a.x, a.y], [b.x, b.y]); } c.globalAlpha = 1; } });
    g.ids.forEach((id, i) => {
      const p = this.P[id], fall = p.e === 2 ? clamp((n - p.et - (me.R.has('fissure') && p.x < road.len ? 350 : 0)) / 900, 0, 1) : 0, out = g.outs.includes(id), q = P(p.x - s / u / 2 + fall * 5, i + .5), off = this.tall ? q.y < R.y - s * .3 ? 1 : q.y > R.y + R.h - 34 ? -1 : 0 : q.x > R.x + R.w - 44 ? 1 : q.x < R.x - s * .3 ? -1 : 0; if (fall >= 1) return;
      if (off) { const X = this.tall ? q.x : off > 0 ? R.x + R.w - 60 : R.x + 20, Y = this.tall ? off > 0 ? R.y + 24 : R.y + R.h - 58 : q.y, k = s * .5; c.globalAlpha = .9; bk(c, X - k / 2, Y - k / 2, k, SLOT[id]); text(c, `${Math.abs(Math.round(p.x - this.cam))} m`, X, Y + k * .5 + 10, 12, T.ink, { w: 700 }); c.globalAlpha = 1; return; }
      const near = clamp(1 - (lim - p.x) / 30, 0, 1); cart(c, q.x, q.y, s * (1 - fall * .88), SLOT[id], { t: t + i, v: p.e ? 0 : p.v, rot: fall * (i % 2 ? 5 : -5), up: this.tall, dx: this.tall ? 0 : 1, dy: this.tall ? -1 : 0, a: out ? .35 : 1 - Math.max(0, fall - .7) / .3, shut: near > .9 && !p.e && p.v > 14 });
      const w = this.w?.[id]; if (p.e === 1 && !out) { const d = w ? w.m : Math.max(0, lim - p.x), X = this.tall ? q.x : q.x - s * .7, Y = this.tall ? q.y + s * .5 + 15 : q.y; if (d < 900) text(c, metres(d), X, Y, 16, D ? '#fff' : '#16181D', { w: 800, al: this.tall ? 'center' : 'right' }); if (w && w.v > 0) { const Z = this.tall ? Y + 20 : Y, W = this.tall ? X : X - 62; box(c, W - 15, Z - 10, 30, 21, 7, w.r ? '#fff' : COL[3]); text(c, `+${w.v}`, W, Z + 1, 14, '#16181D', { w: 800 }); } }
    });
    // Le brouillard : on ne voit que devant soi
    if (road.has('brume') && this.st === 'run' && !me.end) { const F = D ? '#22262D' : '#E4E8EE'; for (const [o, a] of [[SEE, .55], [SEE + 3, .75], [SEE + 6, 1]]) { c.globalAlpha = a; this.strip(c, this.cam + o, this.cam + 90, -1, N + 1, F); } c.globalAlpha = 1; }
    c.restore();
  }
  head(c, n, T0, plays) {
    const { g, me } = this, A = g.area, x = A.x + A.w / 2, set = me.R.set, last = this.k === N - 1, title = set.map((k, i) => i ? NAMES[k][0].toLowerCase() + NAMES[k].slice(1) : NAMES[k]).join(', '); text(c, title, x, A.y + 17, set.length > 1 ? 21 : 25, T.ink, { w: 800, max: A.w - 16 });
    const s = this.beat < 2 ? last ? 'Compte double' : this.touched ? 'Prêts' : 'Reste appuyé pour foncer' : n - this.bt < 700 ? 'Partez' : me.end || !plays ? '' : me.brake ? 'Tu freines' : me.hold ? 'Lâche pour freiner' : 'Appuie'; if (s) text(c, s, x, A.y + 43, 17, this.beat < 2 && last || s === 'Partez' ? COL[1] : T.sub, { w: 700, max: A.w - 16 });
  }
}
