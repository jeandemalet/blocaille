import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, text, rrect } from '../core/stand.js';
import { p as P } from '../core/art.js';

/* ---------- La tour ----------
 * Une dalle glisse au-dessus de la tour, un toucher la pose. Ce qui dépasse tombe, et la suivante est plus petite. */
const H = 150, S = 36, U = .2, KX = .866, KY = .5, REACH = 1.28, PERFECT = .05, GROW = .07, GUST = 5, TOP = 92, LATE = 63, HUES = [5, 2, 6, 4, 1, 7, 3];
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), css = v => `rgb(${v.map(Math.round).join()})`, blend = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), WHITE = [255, 255, 255], BLACK = [16, 18, 24];
/** La teinte d'un étage : elle glisse d'une couleur à l'autre en sept étages. */
const tint = i => { const k = i / 7, a = Math.floor(k); return blend(hex(COL[HUES[a % 7]]), hex(COL[HUES[(a + 1) % 7]]), k - a); };
/** Une dalle vue de biais : dessus, face gauche, face droite. px rend l'écran d'un point. */
const slab = (c, px, o, y, i, { a = 1, lit = 0, own = '' } = {}) => {
  if (a <= 0) return;   const col = blend(own ? hex(own) : tint(i), WHITE, lit), x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, face = (l, f) => { c.fillStyle = f; c.beginPath(); for (const q of l) c.lineTo(...px(...q)); c.closePath(); c.fill(); }; c.globalAlpha *= a;
  face([[x0, y, z1], [x1, y, z1], [x1, y + U, z1], [x0, y + U, z1]], css(blend(col, BLACK, .13))); face([[x1, y, z0], [x1, y, z1], [x1, y + U, z1], [x1, y + U, z0]], css(blend(col, BLACK, .32))); face([[x0, y + U, z0], [x1, y + U, z0], [x1, y + U, z1], [x0, y + U, z1]], css(blend(col, WHITE, .16))); c.globalAlpha /= a;
};
/** Les chantiers : un par palier de dix étages, tirés au sort, les mêmes pour tous. */
const SITES = { express: 'Express ×2', balance: 'La tour se balance', corde: 'Au bout d\'une corde', saccade: 'Par à-coups', feinte: 'Elle hésite', or: 'Pile vaut cinq' }, STEP = 10, STAR = 5, tri = p => { const q = p % (REACH * 4); return q < REACH * 2 ? q - REACH : REACH * 3 - q; };
class Tower extends Play {
  constructor(seed) { super(seed, 8800); this.H = H; this.seed = seed; this.l = [{ x: 0, z: 0, w: 1, d: 1 }]; this.bits = []; this.fast = 0; this.rock = 0; this.row = 0; this.flash = 0; this.sw = 0; this.idle = true; this.best = 0; const k = Object.keys(SITES); this.plans = []; for (let i = 0; i < 4; i++) this.plans.push(...this.r.shuffle([...k])); this.next(); }
  get top() { return this.l.at(-1); }
  get site() { const n = this.l.length; return n < STEP ? 'base' : this.plans[(n / STEP | 0) - 1] ?? 'base'; }
  get pace() { return Math.min(2.5, 1.12 + this.l.length * .02) * (this.fast > 0 ? 1.5 : 1) * (this.site === 'express' ? 1.35 : 1); }
  /** L'étage i : par où la dalle arrive, et s'il y a une étoile à côté. */
  floor(i) { const r = rng(mix(this.seed, 8900 + i)), a = r(), b = r(), c = r(), d = r(), e = r(), f = r(); return { axis: i < 8 || a < .75 ? i % 2 ? 'x' : 'z' : i % 2 ? 'z' : 'x', side: i < 8 || b < .5 ? 1 : -1, star: i > 5 && i % STEP && c < .22 ? [d < .5 ? -1 : 1, .12 + e * .2] : null, hes: [f, e, d] }; }
  /** Une dalle neuve : elle arrive par un côté, puis fait des allers-retours, chacune selon son chantier. */
  next() {
    const o = this.top, F = this.floor(this.l.length), k = this.site; this.axis = F.axis; this.star = F.star && Math.abs(o[F.axis]) < 9 ? { s: F.star[0], d: F.star[1] * Math.max(.6, o[F.axis === 'x' ? 'w' : 'd']) } : null; this.ph = 0; this.cur = { x: o.x, z: o.z, w: o.w, d: o.d }; this.plan = undefined; this.was = undefined; let path = tri;
    if (k === 'corde') path = p => -REACH * Math.cos(p * Math.PI / 2 / REACH); if (k === 'saccade') path = p => { const q = p / .44, n = Math.floor(q); return tri((n + clamp((q - n) * 2.4, 0, 1)) * .44); };
    if (k === 'feinte') { const [a, b, c] = F.hes, pts = [-REACH, a < .6 ? -.12 - b * .3 : .3 + b * .4, -.5 - c * .6, REACH]; path = p => { for (let i = 1; i < pts.length; i++) { const L = Math.abs(pts[i] - pts[i - 1]); if (p < L) return lerp(pts[i - 1], pts[i], p / L); p -= L; } return tri(p + REACH * 2); }; }
    this.path = p => path(p) * F.side; this.place();
  }
  place() { const o = this.top, k = this.axis; this.sw = this.site === 'balance' || this.rock > 0 ? Math.sin(this.t * 1.9) * .2 : this.sw * .9; this.cur[k] = o[k] + this.path(this.ph) - this.sw; }
  recv(n) { if (n === 2) { this.rock = 3; this.ev.push(['say', 'Ça tangue !', 50, 34, 1]); } else { this.fast = 3; this.ev.push(['say', 'Du vent !', 50, 34, 1]); } }
  down() { this.lay(); }
  /** Ce que rapporte un étage : le chantier et la fin de partie comptent. */
  worth(pile) { return (pile ? this.site === 'or' ? 5 : 2 : 1) * (this.site === 'express' ? 2 : 1); }
  gain(v, x, y) { this.add(v * (this.t > LATE ? 2 : 1), x, y); }
  lay() {
    if (this.out) return; this.idle = false; const o = this.top, k = this.axis, size = k === 'x' ? 'w' : 'd', off = this.cur[k] - o[k], left = o[size] - Math.abs(off), pile = Math.abs(off) < PERFECT, v = this.worth(pile), S = this.star; if (this.fast > 0) this.fast--; if (this.rock > 0) this.rock--;
    if (left <= .015) { this.bits.push({ ...this.cur, y: this.l.length * U, i: this.l.length, v: 0, vx: 0, t: 0 }); this.row = 0; const n = Math.min(1, this.l.length - 1); for (let i = 0; i < n; i++) { const e = this.l.pop(); this.bits.push({ ...e, y: this.l.length * U, i: this.l.length, v: 1.5 + this.rb() * 1.5, vx: (this.rb() - .5) * 2, vz: (this.rb() - .5) * 2, t: 0 }); } const b = this.top; b.w = Math.max(b.w, .62); b.d = Math.max(b.d, .62); this.hurt(1); this.add(-n, 50, 60); this.next(); return; }
    if (pile) { const n = { ...o, own: 0 }; this.row++; this.flash = 1; if (this.row >= 3) { n.w = Math.min(1, n.w + GROW); n.d = Math.min(1, n.d + GROW); this.ev.push(['grand', n]); } this.l.push(n); this.ev.push(['note', Math.min(15, this.row + 1), .75], ['pile', n, this.row]); if (this.row % GUST === 0) this.ev.push(['send', this.rb() < .5 ? 1 : 2]); }
    else { const n = { ...o, own: 0 }, s = Math.sign(off); n[size] = left; n[k] = o[k] + off / 2; this.l.push(n); const cut = { ...this.cur, [size]: Math.abs(off), [k]: n[k] + s * (left / 2 + Math.abs(off) / 2) }; this.bits.push({ ...cut, y: (this.l.length - 1) * U, i: this.l.length - 1, v: 0, [k === 'x' ? 'vx' : 'vz']: s * .9, t: 0 }); this.row = 0; this.ev.push(['sfx', 'place', { vol: .55, rate: .9 + left * .3 }, 'click'], ['sfx', 'slice', { vol: .25 }]); }
    if (S && off * S.s >= S.d - .02) { this.gain(STAR, 50, 74); this.ev.push(['star', this.top], ['note', 13, .8], ['note', 16, .6]); this.gain(v); } else this.gain(v, ...(v > 1 ? [50, 110] : []));
    // Tous les dix étages : un palier tout neuf, et un autre chantier
    const n = this.l.length; if (n % STEP === 0 && n > this.best) { this.best = n; const p = this.top; p.w = p.d = 1; p.own = 1; this.gain(3, 50, 124); this.ev.push(['palier', p, SITES[this.site]]); } this.next();
  }
  spot(o) { return [50 + (o.x - o.z) * KX * S, TOP]; }
  step(dt) {
    const t = this.t += dt; this.flash = Math.max(0, this.flash - dt * 3); if (t > LATE && !this.fin) { this.fin = true; this.ev.push(['say', 'Tout compte double', 50, 44, 1], ['sfx', 'go', { vol: .5 }]); } for (const b of this.bits) { b.t += dt; b.v -= 9 * dt; b.y += b.v * dt; b.x += (b.vx ?? 0) * dt; b.z += (b.vz ?? 0) * dt; } this.bits = this.bits.filter(b => b.t < 1.4); if (this.out) return;
    this.ph += this.pace * dt; this.place();
  }
  /** Le robot choisit une petite erreur, ou l'étoile, puis pose quand la dalle y passe. */
  auto() {
    const { rb, lv, star, axis } = this, o = this.top; if (this.plan === undefined) { const k = (1 - lv) * .1 + .022 + this.pace * .012, g = rb() + rb() + rb() - 1.5, go = star && o[axis === 'x' ? 'w' : 'd'] > .5 && rb() < .25 + lv * .5; this.plan = clamp(g * k * 1.5, -.5, .5) + (go ? star.s * (star.d + .05) : 0); this.min = this.t + .25 + rb() * (1.1 - lv) * .7; this.was = undefined; } const d = this.cur[axis] - o[axis] - this.plan, w = this.was; this.was = d; if (this.t < this.min || w === undefined) return; if (w * d <= 0) this.lay();
  }
  look() { const l = [this.l.length]; for (const o of this.l.slice(-9)) l.push(o.x * 100, o.z * 100, o.w * 100, o.d * 100); return l; }
}
/** Une étoile à cinq branches. */
const etoile = (c, x, y, r, a = 0) => { for (const [k, f] of [[r * 1.28, T.dark ? '#16181D' : '#fff'], [r, COL[3]]]) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 10; i++) { const b = a - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? k * .48 : k; c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } c.closePath(); c.fill(); } };
class Site extends Stand {
  ev(e) { const g = this.g, s = this.s; if (e[0] === 'pile') { const [x, y] = s.spot(e[1]), p = this.px(x, y); g.fx.ring(p.x, p.y, 70 + e[2] * 6, SLOT[g.id]); if (e[2] > 1) g.fx.text(p.x, p.y - 30, e[2] % GUST === 0 ? 'Un coup de vent chez un autre' : e[2] >= 3 ? 'La dalle grandit' : 'Pile !', { size: 20 }); } else if (e[0] === 'palier') { const p = this.px(50, 40), q = this.px(...s.spot(e[1])); this.neuf = performance.now(); g.fx.ring(q.x, q.y, 150, SLOT[g.id]); g.fx.burst(q.x, q.y, SLOT[g.id], 18, 340, 9); g.fx.text(p.x, p.y, e[2] ?? '', { size: 24, dur: 1.5 }); g.sfx('done', { vol: .6 }); g.buzz('heavy'); } else if (e[0] === 'star') { const [x, y] = s.spot(e[1]), p = this.px(x, y); g.fx.burst(p.x, p.y, 3, 16, 320, 9); g.buzz('twice'); } else if (e[0] === 'grand') g.sfx('swish', { vol: .4, rate: 1.4 }); }
  world(c, s, t, dt) {
    const g = this.g, n = s.l.length, demo = this.demo; this.cam = this.cam === undefined ? n : lerp(this.cam, n, Math.min(1, dt * 6)); const cam = this.cam, o = s.top; this.cx = lerp(this.cx ?? 0, (o.x - o.z) * KX, Math.min(1, dt * 4)); this.cy = lerp(this.cy ?? 0, (o.x + o.z) * KY, Math.min(1, dt * 4)); const bend = y => s.sw * clamp((y / U - n + 9) / 9, 0, 1), px = (x, y, z) => { const b = bend(y); if (s.axis === 'x') x += b; else z += b; return [50 + ((x - z) * KX - this.cx) * S, TOP + ((x + z) * KY - this.cy) * S - (y - cam * U) * S]; }, own = o => o.own ? COL[SLOT[g.id]] : '', level = i => TOP - (i - cam) * U * S;
    if (!demo) { // la règle à gauche, et la hauteur des autres
      for (let i = Math.max(0, Math.floor((cam - 9) / 5) * 5); i < cam + 14; i += 5) { const y = level(i); if (y < 2 || y > H - 2) continue; c.fillStyle = T.line; c.fillRect(0, y - .35, i % 10 ? 4 : 7, .7); if (i % 10 === 0 && i && !s.idle) text(c, String(i), 8.500, y + .2, 4.6, T.sub, { w: 700, al: 'left' }); }
      for (const id of g.foes()) { const v = g.mini?.[id]?.[1] ?? 1, y0 = level(v), y = clamp(y0, 6, H - 6), far = y !== y0; c.fillStyle = COL[SLOT[id]]; c.globalAlpha = far ? .5 : 1; c.beginPath(); if (far) { const e = y0 < y ? -1 : 1; c.moveTo(97, y - e * 2.4); c.lineTo(90, y - e * 2.4); c.lineTo(93.500, y + e * 2.8); } else { c.moveTo(100, y - 2.6); c.lineTo(92, y - 2.6); c.lineTo(88.500, y); c.lineTo(92, y + 2.6); c.lineTo(100, y + 2.6); } c.closePath(); c.fill(); if (!far) { c.globalAlpha = .3; for (let x = 12; x < 88; x += 4) c.fillRect(x, y - .25, 2, .5); } c.globalAlpha = 1; }
    }
    if (cam < 16) { const y = -.02, r = 1.05; c.fillStyle = T.cell; c.beginPath(); for (const q of [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]]) c.lineTo(...px(...q)); c.fill(); }
    const from = Math.max(0, Math.floor(cam - 13)), back = s.bits.filter(b => (b.vx ?? 0) < 0 || (b.vz ?? 0) < 0), front = s.bits.filter(b => !back.includes(b)), fall = l => { for (const b of l) slab(c, px, b, b.y, b.i, { a: clamp(2.6 - b.t * 2, 0, 1) }); }; fall(back);
    for (let i = from; i < n; i++) slab(c, px, s.l[i], i * U, i, { lit: i === n - 1 ? s.flash * .5 : 0, own: own(s.l[i]) }); fall(front);
    if (!s.out) { const ink = s.fast > 0 && Math.sin(t * 30) > 0 ? .25 : 0, k = s.site, st = s.star, sd = st ? [st.s * ((s.axis === 'x' ? s.top.w : s.top.d) / 2 + st.d), n * U + U * .5] : 0, star = () => { if (!st) return; const p = s.axis === 'x' ? px(s.top.x + sd[0], sd[1], s.top.z) : px(s.top.x, sd[1], s.top.z + sd[0]); etoile(c, p[0], p[1] - 1 - Math.abs(Math.sin(t * 4)) * 1.6, 4.4, Math.sin(t * 2.4) * .2); }; if (st?.s < 0) star(); slab(c, px, s.cur, n * U, n, { lit: ink, own: k === 'or' ? COL[3] : '' }); if (st?.s > 0) star(); const u = s.top, y = n * U; c.strokeStyle = T.ink; c.globalAlpha = .13; c.lineWidth = .6; c.beginPath(); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.lineTo(...px(u.x + x * u.w / 2, y, u.z + z * u.d / 2)); c.closePath(); c.stroke(); c.globalAlpha = 1; }
    if (s.fast > 0) { c.strokeStyle = COL[5]; c.lineCap = 'round'; c.lineWidth = 1; for (let i = 0; i < 6; i++) { const x = (t * 160 + i * 47) % 150 - 30, y = 20 + (i * 31) % 90; c.globalAlpha = .55; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16, y); c.stroke(); } c.globalAlpha = 1; }
    if (s.row > 1 && !demo) for (let i = 0; i < GUST; i++) { c.fillStyle = i < (s.row - 1) % GUST + 1 ? COL[3] : T.line; rrect(c, 50 - GUST * 3.5 + i * 7 + .8, H - 9, 5.4, 3.2, 1.4); c.fill(); }
    if (s.t > LATE && !demo) { c.fillStyle = COL[1]; rrect(c, 82, 5, 14, 9, 3); c.fill(); text(c, '×2', 89, 9.8, 5.6, '#fff', { w: 800 }); }
    if (SITES[s.site] && !demo) text(c, SITES[s.site], 50, 9.6, 5.2, T.sub, { w: 700 });
    if (s.idle && !demo && t > .2 && g.plays) text(c, 'Touche pour poser la dalle', 50, 24, 6.4, T.ink, { w: 700 });
  }
}
/** En petit : le haut de la tour d'un autre. */
const peek = (c, m, x, y, s) => { c.save(); rrect(c, x, y, s, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) { const n = m[1], l = []; for (let i = 2; i + 3 < m.length; i += 4) l.push({ x: m[i] / 100, z: m[i + 1] / 100, w: m[i + 2] / 100, d: m[i + 3] / 100 }); const k = s * .4, o = l.at(-1), cx = (o.x - o.z) * KX, cy = (o.x + o.z) * KY, px = (X, Y, Z) => [x + s / 2 + ((X - Z) * KX - cx) * k, y + s * .42 + ((X + Z) * KY - cy) * k - (Y - n * U) * k]; l.forEach((e, i) => slab(c, px, e, (n - l.length + i) * U, n - l.length + i)); } c.restore(); };
export const tour = stand({
  id: 'tour', name: 'La tour', secs: 75, trio: true, peek, rule: 'Touche pour poser la dalle. Ce qui dépasse tombe.',
  how: 'Un point par étage, deux s\'il tombe pile. Au troisième pile de suite, la dalle regagne de la place, et cinq de suite envoient un coup de vent chez un autre. Une étoile flotte parfois à côté : décale la dalle dessus et prends cinq points, mais ce qui dépasse tombe. Tous les dix étages, un palier tout neuf et un autre chantier : dalles express, tour qui se balance, dalles dorées. Les douze dernières secondes comptent double. Une dalle dans le vide ne fait tomber qu\'un étage.',
  art: P('M12 13L22 17.500L12 22L2 17.500Z', 'B') + P('M12 8L20 11.600L12 15.200L4 11.600Z', 'V') + P('M15 1.500L22.500 4.900L15 8.300L7.500 4.900Z', 'R'), demo: booth(Tower, Site, { seed: 4, from: 5, secs: 7, top: 38 }),
}, Tower, Site);
