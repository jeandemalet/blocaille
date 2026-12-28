import { T, COL, SLOT, block, shade, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { trial, Trial, Run, LIVES, pace, guy, film } from '../core/trial.js';
import { box, dot, tag } from '../core/kit.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { Epreuve, Vue, epreuve, gift, pioche } from './epreuve.js';

const mod = (a, n) => ((a % n) + n) % n;

/* ---------- Battement ----------
 * Une aile, des colonnes, des trous de plus en plus étroits. Toutes les neuf colonnes, un autre passage. */
const BP = pace(24, .2, 42), BX = 7, BR = 3.4, NEUF = 9;
const SKY = { simple: 'Colonnes', double: 'Deux passages', monte: 'Ascenseurs', croque: 'Mâchoires', vent: 'Coups de vent', bille: 'Boulets', tunnel: 'Tunnels' };
export class Flap extends Epreuve {
  constructor(seed) { super(seed, 5100); Object.assign(this, { l: [], Z: [], k: 0, y: 44, v: 0, tight: -9 }); this.zone = pioche(this.r, Object.keys(SKY)); }
  land(i) { const k = Math.floor(Math.max(0, i - 2) / NEUF); while (this.Z.length <= k) this.Z.push(this.zone()); return this.Z[k]; }
  /** Une colonne : un ou deux trous, et ce qui flotte juste avant elle (cadeau, vent, boulet). */
  col(i) {
    const r = this.r; while (this.l.length <= i) {
      const n = this.l.length, o = this.l.at(-1), Z = n < 2 ? 'simple' : this.land(n), lv = Math.min(1, n / 36), tun = Z === 'tunnel' && (n - 2) % NEUF % 5 > 0, w = tun ? 6.5 : lerp(16, 30, Math.min(1, n / 22)), gap = lerp(31, 20.5, lv) * ({ double: .95, croque: 1.2, vent: 1.12, bille: 1.12, tunnel: 1.02 }[Z] ?? 1), a = r(), b = r(), c = r(), e = r(), f = 1 + r.int(7), side = r.pick([-1, 1]);
      let y = clamp((o?.y ?? 46) + lerp(tun ? -w : -Math.min(w, 21), w, a), 12 + gap / 2, 80 - gap / 2); const d = (o?.d ?? 6) + (tun ? 13 : lerp(38, 50, Math.min(1, n / 40))), C = { d, y, gap, Z, m: Z === 'monte' ? 6 + b * 6 : n > 13 && b < .25 && Z === 'simple' ? 3 + b * 14 : 0, f: c * 6, c: tun ? o.c : f, x: d - 21 + c * 5 };
      if (C.m) C.y = y = clamp(y, 12 + gap / 2 + C.m, 80 - gap / 2 - C.m); if (Z === 'croque') C.bite = 1.7 + c * .5; if (Z === 'double') { const g = gap * .76, up = y > 46; C.y2 = up ? y - gap / 2 - 9 - g / 2 : y + gap / 2 + 9 + g / 2; C.g2 = g; if (C.y2 - g / 2 < 5 || C.y2 + g / 2 > 86) C.y2 = up ? 5 + g / 2 : 86 - g / 2; }
      if (Z === 'vent' && n % 2) C.wind = side * (52 + b * 26); if (Z === 'bille' && n % 2) C.ball = { y: clamp((o.y + y) / 2 + side * (13 + b * 6), 10, 82), a: 2 + e * 4, w: 2 + c }; const g = this.lot(n < 2 || tun ? 0 : Z === 'double' ? .85 : .5), u = this.o(); if (g) C.it = Object.assign(g, Z === 'double' ? { x: d, y: C.y2 } : { x: C.x, y: clamp((o.y + y) / 2 + (u - .5) * 40, 10, 82) }); this.l.push(C);
    } return this.l[i];
  }
  mid(o, t) { return o.y + (o.m ? Math.sin(t * 1.8 + o.f) * o.m : 0); }
  /** L'ouverture à l'instant t : elle peut mordre, et un mauvais tour serre les trois suivantes. */
  open_(o, t, i = -1) { return o.gap * (o.bite ? .9 + .2 * Math.sin(t * o.bite * 1.7 + o.f) : 1) * (i >= this.tight && i < this.tight + 3 ? .82 : 1); }
  recv() { this.tight = this.k + 1; }
  /** Où est un boulet quand on est à la distance s. */
  shot(o, s, t) { return [o.x + (BP.when(o.x) - t) * 20, o.ball.y + Math.sin(t * o.ball.w + o.f) * o.ball.a]; }
  step(dt) {
    this.t += dt; const t = this.t, s = BP.at(t), o = this.col(this.k), e = s - o.d, calm = t < this.idle, floor = 90 - BR; if (calm) { this.v = -8; this.y += (this.mid(o, t) - this.y) * Math.min(1, dt * 6); } else { this.v += (175 + (this.gust = o.wind && s > o.d - 34 && s < o.d - 6 ? o.wind : 0)) * dt; this.y += this.v * dt; if (this.y < BR) { this.y = BR; this.v = 0; } }
    if (o.it && Math.hypot(s - o.it.x, this.y - o.it.y) < 6.2) this.take(o.it); if (calm) ; else if (this.y > floor) { this.y = floor; this.v = -40; this.die(); }
    else if (Math.abs(e) < BX / 2 + BR - .4 && Math.abs(this.y - this.mid(o, t)) > this.open_(o, t, this.k) / 2 - BR + .5 && !(o.y2 && Math.abs(this.y - o.y2) < o.g2 / 2 - BR + .5)) this.die(); else if (o.ball) { const [x, y] = this.shot(o, s, t); if (Math.hypot(x - s, y - this.y) < 6.4) this.die(); }
    if (e > BX / 2 + BR) { this.k++; this.score++; this.ev.push('pass'); this.pick = undefined; }
  }
  reset() { this.y = this.mid(this.col(this.k), this.t); this.v = -30; }
  tap() { this.idle = 0; this.v = -53; this.ev.push('jump'); }
  auto() {
    const o = this.col(this.k), s = BP.at(this.t); if (this.pick === undefined) { this.pick = mod(this.wob * 97 + this.k * .37, 1) < .5; this.from = this.y; } let y = this.mid(o, this.t), g = this.open_(o, this.t, this.k); if (o.y2 && this.pick && this.from - o.y2 < 24 && o.y2 - this.from < 40) { y = o.y2; g = o.g2; } else if (o.it && !o.y2 && this.pick && s < o.it.x - 1 && !this.had.has(o.it) && Math.abs(o.it.y - y) < 21) { y = o.it.y; g = 14; }
    if (o.ball && s < o.x + 4) { const [x, Y] = this.shot(o, s, this.t); if (x - s < 24 && x > s - 6 && Math.abs(Y - y) < 13) y = Y + (y >= Y ? 13 : -15); } if (this.y > y + g * .5 - BR - 3.2 && this.v > -8) this.tap();
  }
  etat() { return [this.y, this.v]; }
}
class Flappy extends Vue {
  suit(a, n) { this.s.k = n; }
  TOUR = 'Les trous se serrent';
  /** En hauteur, on recule un peu pour voir venir la colonne suivante. */
  layout() { const A = this.g.area; this.wide = A.w < A.h ? 74 : 0; super.layout(); }
  place(s, t, n) { return [this.w * .28 + BP.at(t) - BP.at(n), s[0]]; }
  world(c, n, w) {
    const S = this.s, s = BP.at(n), x0 = w * .28; if (!this.demo) this.say(Math.floor(Math.max(0, S.k - 2) / NEUF), SKY[S.land(S.k)]); for (let i = Math.floor(s * .25 / 14) - 1; i * 14 - s * .25 < w + 14; i++) { const h = 14 + ((i * 7919 % 11) + 11) % 11 * 2.6; box(c, i * 14 - s * .25, 90 - h, 13, h + 2, 1.4, T.bg); }
    for (let i = 0, o; (o = S.col(i)).d - s < w + 24; i++) {
      const x = x0 + o.d - s - BX / 2; if (x < -BX - 40) continue; const m = S.mid(o, n), G = S.open_(o, n, i), hot = i >= S.tight && i < S.tight + 3, k = hot ? T.ink : COL[o.c], e = hot ? T.sub : shade(COL[o.c], -.16), holes = [[m - G / 2, m + G / 2]]; if (o.y2) holes.push([o.y2 - o.g2 / 2, o.y2 + o.g2 / 2]); holes.sort((a, b) => a[0] - b[0]);
      if (o.wind) { const X = x0 + o.d - s - 34, d = Math.sign(o.wind); c.save(); c.beginPath(); c.rect(X, 0, 28, 90); c.clip(); c.globalAlpha = .12; c.fillStyle = COL[2]; c.fillRect(X, 0, 28, 90); c.globalAlpha = .55; c.strokeStyle = T.dark ? '#9FB6E8' : COL[2]; c.lineWidth = 1.1; c.lineCap = c.lineJoin = 'round'; for (let j = 0; j < 15; j++) { const px = X + 5 + j % 3 * 9, py = mod(j * 23 + n * d * 42, 100) - 5; c.beginPath(); c.moveTo(px - 2, py - d * 1.8); c.lineTo(px, py); c.lineTo(px + 2, py - d * 1.8); c.stroke(); } c.restore(); }
      let top = -4; for (let j = 0; j <= holes.length; j++) { const a = top, b = j < holes.length ? holes[j][0] : 94; top = holes[j]?.[1]; if (b - a < .5) continue; box(c, x, a, BX, b - a, 1.2, k); c.fillStyle = e; for (let y = b - 11; y > a + 6; y -= 8) c.fillRect(x, y, BX, 1); if (j < holes.length) { box(c, x - 1.3, b - 4, BX + 2.6, 4, 1.1, k); c.fillStyle = e; c.fillRect(x, b - 4.6, BX, .8); } if (j) { box(c, x - 1.3, a, BX + 2.6, 4, 1.1, k); c.fillStyle = e; c.fillRect(x, a + 4, BX, .8); } }
      if (o.bite) for (const [y, d] of [[m - G / 2, 1], [m + G / 2, -1]]) { c.fillStyle = T.dark ? '#F0F1F3' : '#fff'; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(x - .9 + j * 3, y - d * .3); c.lineTo(x + .6 + j * 3, y + d * 2.4); c.lineTo(x + 2.1 + j * 3, y - d * .3); c.fill(); } }
      if (o.ball) { const [bx, by] = S.shot(o, s, n), X = x0 + bx - s; if (X > -8 && X < w + 8) { dot(c, X, by, 4.2, T.dark ? '#565D69' : '#2B2F37'); dot(c, X - 1.3, by - 1.4, 1.1, 'rgba(255,255,255,.5)'); c.strokeStyle = T.sub; c.lineWidth = .7; c.globalAlpha = .6; for (const q of [-2, 0, 2]) { c.beginPath(); c.moveTo(X + 5.4, by + q); c.lineTo(X + 9 - Math.abs(q), by + q); c.stroke(); } c.globalAlpha = 1; } }
      if (o.it && !S.had.has(o.it) && o.it.x > s - 8) gift(c, o.it.k, x0 + o.it.x - s, o.it.y, 3, n);
    }
    c.fillStyle = T.line; c.fillRect(-2, 90, w + 4, 12); c.fillStyle = T.cell; for (let i = Math.floor(s / 6); i * 6 - s < w + 6; i++) c.fillRect(i * 6 - s, 90, 3, 2);
  }
  hero(c, s, id, a, n, t = n) {
    const [x, y] = this.place(s, t, n), r = clamp(s[1] / 90, -.45, .9); c.save(); c.globalAlpha = a; c.translate(x, y); if (id === this.g.id) this.halo(c, 0, 0, 5.8); c.rotate(r); c.fillStyle = COL[7]; c.beginPath(); c.moveTo(3, -.4); c.lineTo(6.2, .9); c.lineTo(3, 2); c.fill(); guy(this, c, 0, 0, 7, id);
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-2.4, 1 + (s[1] < 0 ? 1 : -.6), 2.5, 1.5, s[1] < 0 ? .5 : -.4, 0, 7); c.fill(); c.restore();
  }
}
export const battement = epreuve({
  id: 'battement', geste: 'Touche pour voler', calm: 1.7, name: 'Battement', rule: 'Touche pour battre des ailes. Passe dans les trous, ils rétrécissent.',
  how: 'Chaque toucher donne un coup d\'aile, et le bloc retombe tout seul. Toutes les neuf colonnes, un autre passage tiré au sort : ascenseurs, mâchoires, coups de vent, boulets, tunnels, ou deux trous dont le petit cache une étoile. Cinq étoiles serrent les trois prochains trous de celui qui mène. La bulle encaisse un choc, le cœur rend une vie. Le dernier en l\'air gagne.',
  art: Q(17, 1.5, 5.5, 'B') + Q(17, 17, 5.5, 'B') + Q(3.5, 8, 8, 'R', 1.6) + O(9.2, 10.8, 1.2, 'K') + P('M11.5 11.500L15 13L11.500 14.500Z', 'O'), demo: film(Flap, Flappy, { from: 3 }),
}, Flap, Flappy);

/* ---------- Vague ----------
 * Appuyé on monte, relâché on descend, tout droit, en zigzag dans un couloir. Le couloir change de forme toutes les cinq secondes. */
const WP = pace(30, .34, 62), WK = .92;
const TUBES = { couloir: 'Couloir', scie: 'Scies', fourche: 'Fourches', marche: 'Marches', raide: 'Grandes pentes', inverse: 'À l\'envers' };
export class Wave extends Epreuve {
  constructor(seed) { super(seed, 5200); Object.assign(this, { l: [{ d: -40, y: 50, h: 24 }, { d: 34, y: 50, h: 24 }], p: [[-40, 50, 50], [34, 50, 50]], Z: [{ d: -40, z: 'couloir' }], saws: [], isles: [], its: [], y: 50, up: false, k: 0, m: 0, swap: -9 }); this.zone = pioche(this.r, Object.keys(TUBES)); }
  /** Le mauvais tour : les commandes s'inversent une seconde plus tard, pour deux secondes et demie. */
  recv() { this.swap = this.t + 1; }
  /** Un morceau de couloir. l : ses bords ; p : la route sûre, et celle des étoiles. */
  grow() {
    const { r, l, p } = this, o = l.at(-1), lv = Math.min(1, o.d / 1150), H = lerp(20, 9.5, lv), z = this.Z.length < 2 ? 'couloir' : this.zone(); let { d, y } = o; this.Z.push({ d, z }); const add = (e, Y, h, A = Y, B = A) => { d += e; y = Y; l.push({ d, y, h, c: 1 + r.int(7) }); p.push([d, A, B]); }, lot = (e, Y, q) => { const g = this.lot(q); if (g) this.its.push(Object.assign(g, { d: e, y: Y })); };
    if (z === 'scie') { add(26, 50, 29, 50); const n = 6; let v = r.pick([-1, 1]); for (let i = 0; i < n; i++) { const e = r.range(27, 33), a = r(), b = r(); if (b < .7) v = -v; add(e, 50 + v * 2, 28 - lv * 3, 50 - v * 11.5); this.saws.push({ d, y: 50 + v * (10 + a * 3), R: 6.5 + lv * 1.5, a: a < .5 ? 0 : 3 + b * 2, w: 2 + a, ph: b * 9 }); lot(d - e * .5, 50 + v * 20, .55); } add(24, 50, 22); }
    else if (z === 'fourche') { add(24, 50, 28, 50); for (let i = 0; i < 3; i++) { const e = r.range(58, 70), v = r.pick([-1, 1]), t = 6.8 - lv * 1.4, tiny = v * (28 - t), big = -v * 15; this.isles.push({ d: d + 10, e, y: 50 + v * (20 - 2 * t), h: 8 }); for (const [q, A, B] of [[10, 0, 0], [4, -v * 5, v * 9], [16, big, tiny], [e - 40, big, tiny], [16, -v * 5, v * 9], [14, 0, 0]]) { add(q, 50, 28, 50 + A, 50 + B); if (q === e - 40) lot(d - q / 2, 50 + tiny, 1); } } add(20, 50, 22); }
    else if (z === 'marche') for (let i = 0; i < 6; i++) { const up = r.pick([-1, 1]), e = r.range(13, 19), h = H * 1.02, Y = clamp(y + up * e * .8, 8 + h, 92 - h); add(e, Y, h); add(r.range(9, 15), Y, h); lot(d - 5, Y + (i % 2 ? 1 : -1) * (h - 5), .4); }
    else { const k = z === 'raide' ? 1.55 : 1; for (let i = 0; i < (z === 'raide' ? 11 : 9); i++) { const e = r.range(13, 25), h = H * (z === 'inverse' ? 1.3 : z === 'raide' ? 1.15 : 1), v = r.pick([-1, 1]), Y = clamp(y + v * r.range(.25, .82) * e * k, 8 + h, 92 - h); add(e, Y, h); lot(d, Y + v * (h - 5), .4); } }
  }
  at(d) { while (this.l.at(-1).d < d + 1) this.grow(); let i = this.k; while (this.l[i + 1].d <= d) i++; const a = this.l[i], b = this.l[i + 1], k = (d - a.d) / (b.d - a.d); return { y: lerp(a.y, b.y, k), h: lerp(a.h, b.h, k), i, c: lerp(this.p[i][1], this.p[i + 1][1], k), s: lerp(this.p[i][2], this.p[i + 1][2], k) }; }
  land(d) { this.at(d); while (this.Z[this.m + 1]?.d <= d) this.m++; return this.Z[this.m].z; }
  get flip() { return (this.land(WP.at(this.t)) === 'inverse') !== (this.t > this.swap && this.t < this.swap + 2.5); }
  /** Une île au milieu : sa demi-hauteur à la distance d. */
  isle(o, d) { return o.h * clamp(Math.min(d - o.d - 8, o.d + o.e - 8 - d) / 16, 0, 1); }
  saw(o, t) { return o.y + Math.sin(t * o.w + o.ph) * o.a; }
  step(dt) {
    this.t += dt; const v = WP.v(this.t), s = WP.at(this.t), e = this.at(s), f = this.flip, Z = this.land(s); if (this.t < this.idle) this.y += (e.c - this.y) * Math.min(1, dt * 12); else this.y += (this.up !== f ? -1 : 1) * v * WK * (Z === 'raide' ? 1.45 : 1) * dt; if (e.i > this.k + 1) { this.k = e.i - 1; this.ev.push('pass'); } this.score = s / 10; const m = e.h - 1.5; if (f !== this.was) { if (this.was !== undefined) this.ev.push(['flip', f]); this.was = f; }
    if (Math.abs(this.y - e.y) > m && !this.die()) this.y = clamp(this.y, e.y - m, e.y + m); for (const o of this.its) if (Math.abs(o.d - s) < 4 && Math.abs(o.y - this.y) < 5.4) this.take(o);
    for (const o of this.saws) if (Math.abs(o.d - s) < 9 && Math.hypot(o.d - s, this.saw(o, this.t) - this.y) < o.R + 1) this.die(); for (const o of this.isles) if (this.isle(o, s) > 0 && Math.abs(this.y - o.y) < this.isle(o, s) + 1) this.die(); while (this.saws[0]?.d < s - 60) this.saws.shift(); while (this.isles[0]?.d < s - 120) this.isles.shift(); while (this.its[0]?.d < s - 60) this.its.shift();
  }
  reset() { this.y = this.at(WP.at(this.t)).c; }
  tap() { this.idle = 0; this.up = true; this.ev.push('tap'); } free() { this.up = false; }
  auto() { const s = WP.at(this.t), w = this.wob > .5 ? 's' : 'c', e = this.at(s + 5.5)[w], g = this.at(s)[w], m = (e * 2 + g) / 3; let go = this.up !== this.flip; if (this.y > m + 1.4) go = true; else if (this.y < m - 1.4) go = false; this.up = go !== this.flip; }
  etat() { return [this.y, this.t < this.idle ? .5 : this.up !== this.flip ? 1 : 0]; }
}
class Wavy extends Vue {
  TOUR = 'Commandes inversées';
  layout() { const A = this.g.area; this.wide = A.w < A.h ? 74 : 0; super.layout(); }
  fait(e) { if (e[0] === 'flip') { this.g.sfx('swish', { rate: e[1] ? .7 : 1.3 }); this.g.buzz('twice'); } }
  place(s, t, n) { return [this.w * .34 + WP.at(t) - WP.at(n), s[0]]; }
  up() { this.s.free(); } cancel() { this.s.free(); }
  world(c, n, w) {
    const s = WP.at(n), x0 = w * .34, S = this.s; S.at(s + w); const l = S.l.filter((o, i) => S.l[i + 1]?.d > s - x0 - 2 && (S.l[i - 1]?.d ?? -99) < s + w), X = o => x0 + o.d - s, col = COL[[2, 6, 5, 1, 7, 2, 4][(n * .12 | 0) % 7]], z = S.Z.findLastIndex(o => o.d <= s); if (!this.demo) this.say(z, TUBES[S.Z[z].z]);
    for (let i = 0; i < S.Z.length; i++) if (S.Z[i].z === 'inverse') { const a = x0 + S.Z[i].d - s, b = x0 + (S.Z[i + 1]?.d ?? 1e5) - s; if (b < 0 || a > w) continue; c.globalAlpha = .16; c.fillStyle = COL[4]; c.fillRect(a, 0, b - a, 100); c.globalAlpha = 1; for (const x of [a, b]) { c.strokeStyle = COL[4]; c.lineWidth = 1.6; c.setLineDash([4, 3]); c.lineDashOffset = -n * 9; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 100); c.stroke(); c.setLineDash([]); } }
    for (const e of [-1, 1]) { const y = e < 0 ? -2 : 102; c.fillStyle = col; c.beginPath(); c.moveTo(X(l[0]), y); for (const o of l) c.lineTo(X(o), o.y + e * o.h); c.lineTo(X(l.at(-1)), y); c.fill(); c.strokeStyle = shade(col, .35); c.lineWidth = 1.1; c.lineJoin = 'round'; c.beginPath(); for (const o of l) c.lineTo(X(o), o.y + e * o.h); c.stroke(); }
    for (const o of S.isles) { const x = X(o); if (x > w || x + o.e < 0) continue; c.fillStyle = col; c.strokeStyle = shade(col, .35); c.lineWidth = 1.1; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x + 8, o.y); c.lineTo(x + 24, o.y - o.h); c.lineTo(x + o.e - 24, o.y - o.h); c.lineTo(x + o.e - 8, o.y); c.lineTo(x + o.e - 24, o.y + o.h); c.lineTo(x + 24, o.y + o.h); c.closePath(); c.fill(); c.stroke(); }
    for (const o of S.saws) { const x = X(o), y = S.saw(o, n); if (x < -10 || x > w + 10) continue; c.save(); c.translate(x, y); c.rotate(n * 6); c.fillStyle = T.dark ? '#B9BFC9' : '#4E5562'; c.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = i % 2 ? o.R * .86 : o.R * 1.1; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); dot(c, 0, 0, o.R * .34, T.panel); c.restore(); }
    for (const o of S.its) if (!S.had.has(o) && X(o) > -4 && X(o) < w + 4) gift(c, o.k, X(o), o.y, 2.9, n);
  }
  hero(c, s, id, a, n, t = n) {
    const [x, y] = this.place(s, t, n), h = this.path(id, s, t), me = id === this.g.id, col = COL[SLOT[id]]; c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath(); for (const [T0, Y] of h) c.lineTo(x + WP.at(T0) - WP.at(t), Y); c.lineTo(x, y); c.stroke();
    if (me) this.halo(c, x, y, 5); if (me && this.s.flip && !this.demo) { c.strokeStyle = COL[4]; c.lineWidth = 1; c.lineCap = 'round'; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x + q * 1.6 - 1.4, y - 7 - q * 1.2); c.lineTo(x + q * 1.6, y - 7 + q * 1.4); c.lineTo(x + q * 1.6 + 1.4, y - 7 - q * 1.2); c.stroke(); } }
    c.translate(x, y); c.rotate(s[1] > .8 ? -.74 : s[1] < .2 ? .74 : 0); c.fillStyle = col; c.beginPath(); c.moveTo(3.6, 0); c.lineTo(-2.6, -2.7); c.lineTo(-1.3, 0); c.lineTo(-2.6, 2.7); c.fill(); c.strokeStyle = T.ink; c.lineWidth = .7; c.stroke(); c.restore();
  }
  path(id, s, t) { const m = (this.trs ??= {})[id] ??= []; if (m.length && m.at(-1)[0] > t) m.length = 0; if (!m.length || t - m.at(-1)[0] > .03) m.push([t, s[0]]); while (m.length > 60) m.shift(); return m; }
}
export const vague = epreuve({
  id: 'vague', geste: 'Appuie pour monter', name: 'Vague', rule: 'Appuie pour monter, relâche pour descendre. Reste dans le couloir.',
  how: 'Ton trait monte tant que tu appuies et plonge dès que tu lâches. Le couloir est le même pour tous, il accélère, et il change de forme sans cesse : scies, fourches, marches, grandes pentes, ou zone rose où les commandes s\'inversent. Dans une fourche, le côté étroit cache une étoile. Cinq étoiles inversent un instant les commandes de celui qui mène. La bulle encaisse un choc, le cœur rend une vie. Le dernier trait gagne.',
  art: L('M1.500 16L7 9.500L12 15.500L17.500 8', 'R', 2.6) + P('M22.500 3L20.500 11L14.500 6Z', 'R') + L('M1.500 22.500H22.500M1.500 1.500H11', 'B', 2.6), demo: film(Wave, Wavy, { from: 6, zoom: 1.5 }),
}, Wave, Wavy);

/* ---------- Cube ----------
 * Un cube qui court et qui saute. Toutes les sept secondes, un autre terrain : on n'y saute pas pareil. */
const CP = pace(45, .4, 68), GROS = { U: 8, JH: 18.5, JT: .23 }, MINI = { U: 4.8, JH: 11, JT: .172 }, { U, JT } = GROS, FLOOR = 82, PLAF = 66, RESSORT = 262; for (const p of [GROS, MINI]) { p.G = 2 * p.JH / p.JT ** 2; p.V = p.G * p.JT; }
const SOLS = { pointes: 'Pointes', marches: 'Escaliers', piliers: 'Piliers', ressorts: 'Ressorts', anneaux: 'Anneaux', scies: 'Scies', petit: 'Tout petit', fusee: 'Fusée' };
/** Une épreuve à tronçons. À la dernière vie, une bulle est offerte ; chaque étoile compte aussi dans le score. */
export class Piste extends Epreuve {
  constructor(seed, salt, zones) { super(seed, salt); this.Z = []; this.m = this.pertes = 0; this.zone = pioche(this.r, zones); }
  back() { super.back(); if (++this.pertes === LIVES - 1) this.bulle = true; }
  /** Le tronçon où l'on est à la distance d : son rang, puis son nom. */
  rang(d) { while (this.Z[this.m + 1]?.d <= d) this.m++; while (this.m && this.Z[this.m].d > d) this.m--; return this.m; }
  nom(d) { return this.Z[this.rang(d)]?.z; }
}
/** Tombé, on suit celui qui mène : il passe devant les autres, en plein et avec son nom. */
export class Suivi extends Vue {
  /** Le même tant qu'un autre ne l'a pas nettement dépassé : à égalité, l'image ne saute pas de l'un à l'autre. */
  chef() { const g = this.g; if (this.demo || g.plays && !this.s.dead) return null; let k = null, was = null; this.gh.each((id, a) => { if (!k || a.at(-2) > k[1].at(-2)) k = [id, a]; if (id === this.kid) was = [id, a]; }); if (was && k[1].at(-2) < was[1].at(-2) + 4) k = was; this.kid = k?.[0]; return k; }
  front(c, n) { const k = n > 0 && this.chef(); if (k) this.hero(c, k[1].slice(1), k[0], 1, n, k[1][0]); }
  after(c, t) { super.after(c, t); const k = t > 0 && this.chef(); if (!k) return; const F = this.F, p = this.spot(k[1].slice(1), k[1][0]); tag(c, this.g.name(k[0]), clamp(p.x, F.x + 34, F.x + F.w - 34), clamp(p.y - 8 * this.u, F.y + 14, F.y + F.h - 14), SLOT[k[0]], 12); }
}
const roue = (c, x, y, R, a, col = T.dark ? '#B9BFC9' : '#4E5562') => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); for (let i = 0; i < 20; i++) { const b = i * Math.PI / 10, q = i % 2 ? R * .86 : R * 1.12; c.lineTo(Math.cos(b) * q, Math.sin(b) * q); } c.fill(); dot(c, 0, 0, R * .34, T.panel); c.restore(); };
/** La limite entre deux tronçons où les commandes changent. */
const seuil = (c, x, y0, y1, n, col) => { c.strokeStyle = col; c.lineWidth = 1.6; c.setLineDash([4, 3]); c.lineDashOffset = -n * 9; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); c.setLineDash([]); };
export class Cube extends Piste {
  constructor(seed) { super(seed, 5300, Object.keys(SOLS)); Object.assign(this, { l: [], y: 0, v: 0, on: true, a: 0, d: 62, nuit: -9 }); }
  /** Le mauvais tour : trois secondes et demie de nuit, on ne voit plus qu'à la lampe. */
  recv() { this.nuit = this.t + .4; }
  /** l : { d, w, h (dessus), b (dessous) } un bloc, avec sp une pointe, air un sol qu'on traverse par dessous, pad un ressort, an un anneau, R une scie. */
  grow() {
    const r = this.r, z = this.Z.length ? this.zone() : 'pointes', T0 = CP.when(this.d), end = CP.at(T0 + 7.2), lv = Math.min(1, T0 / 65), P = z === 'petit' ? MINI : GROS, u = P.U; this.Z.push({ d: this.d, z }); let s = this.d + (z === 'fusee' || z === 'petit' ? 40 : this.Z.length > 1 ? 24 : 0), n = 0, cy = 24;
    const had = this.l.length, put = o => this.l.push(o), sp = (x, h = 0) => put({ d: x, w: u, h: h + u * .9, b: h, sp: 1 }), bk = (x, w, h) => put({ d: x, w, h, b: 0, c: 1 + (n + this.l.length) % 7 }), air = (x, w, h) => put({ d: x, w, h, b: h - 3, air: 1, c: 1 + (n + this.l.length) % 7 }), lot = (x, h, p = .7) => { const g = this.lot(p); if (g) put(Object.assign(g, { d: x, w: 0, h, b: h, it: 1 })); }, champ = (x, L) => { for (let i = 0, k = Math.floor(L / u); i < k; i++) sp(x + i * u); };
    while (s < end) {
      const v = CP.v(CP.when(s)), J = v * P.JT * 2, a = r(), b = r(), c = r(); let e = s; n++;
      if (z === 'pointes') { if (this.Z.length < 2 && n < 4 || a < .3) { sp(s); e = s + U; lot(s + U / 2, 26, .5); } else if (a < .7 && v > 47) { sp(s); sp(s + U); e = s + 2 * U; lot(s + U, 26, .6); } else { sp(s); sp(s + J * 1.32); sp(s + J * 2.64); e = s + J * 2.64 + U; lot(s + J * 1.32 + U / 2, 26, .7); } }
      else if (z === 'marches') {
        if (a < .35) { const w = J * .95; bk(s, w, U); bk(s + w, w, U * 2); bk(s + 2 * w, w * .9, U); e = s + w * 2.9; lot(s + w * 1.5, U * 2 + 24, .6); }
        else if (a < .7) { const w = J * 1.05; bk(s, w, U); bk(s + w, w * .8, U * 2); const x = s + w * 1.8, L = J * 2.4; bk(x, L, U); sp(x + L * .5, U); air(x + 5, L - 8, U * 2 + 13); lot(x + L * .5, U * 2 + 19, 1); e = x + L; }
        else { const w = J * 2.6; bk(s, w, U); sp(s + w * .5 - U / 2, U); sp(s + w); e = s + w + U; lot(s + w * .5, U + 26, .6); }
      } else if (z === 'piliers') { const m = 3 + (a * 3 | 0), g = J * .98; for (let i = 0; i < m; i++) { const h = i && (i % 2 && b < .7 || c < .2) ? U * 2 : U; bk(s + i * g, U * 1.5, h); if (i) { const q = Math.floor((g - U * 1.5) / U); for (let j = 0; j < q; j++) sp(s + (i - 1) * g + U * 1.5 + (g - U * 1.5 - q * U) / 2 + j * U); if (i % 2) lot(s + i * g + U * .75, h + 5, .55); } } e = s + (m - 1) * g + U * 1.5; }
      else if (z === 'ressorts') { // le ressort lance par-dessus le champ ; plus loin, une corniche garde l'étoile
        const F = RESSORT * 2 / GROS.G * v; if (a < .5) { put({ d: s, w: U, h: 1.6, b: 0, pad: 1 }); champ(s + U * 1.7, F * .97 - 18); lot(s + 2 + F * .5, 50, .8); e = s + F; } else { sp(s); const x = s + J * 1.5; put({ d: x, w: U, h: 1.6, b: 0, pad: 1 }); air(x + F * .56, J * 1.9, 34); lot(x + F * .56 + J * 1.4, 40, 1); sp(x + J * 1.6); if (b < lv) sp(x + J * 1.6 + U); e = x + F * .56 + J * 2; }
      } else if (z === 'anneaux') { const two = b < .25 + lv * .3, x = s + U * .5; champ(s, J * (two ? 2.15 : 1.42)); put({ d: x + J * .52, w: 0, h: 15 + c * 4, b: 15, an: 1 }); if (two) put({ d: x + J * 1.4, w: 0, h: 15 + a * 5, b: 15, an: 1 }); lot(x + J * (two ? 1.9 : 1), 33, .8); e = s + J * (two ? 2.2 : 1.5); }
      else if (z === 'scies') { if (a < .4) { put({ d: s + 6, w: 0, h: 14, b: 0, R: 5.5, k: 'roule', y: 4.6 }); lot(s + 6, 27, .5); e = s + 12; } else if (a < .75) { const up = b < .5, f = (up ? 1 : -1) * Math.PI / 2 - CP.when(s + 6) * 2.6; put({ d: s + 6, w: 0, h: 30, b: 0, R: 6, k: 'monte', y: 14, a: 12.5, f }); e = s + 12; lot(s + 6 + J * .8, 20, .4); } else { const w = J * 2.8; put({ d: s + w * .3, w: 0, h: 8, b: 0, R: 6, y: 1 }); put({ d: s + w * .5, w: 0, h: 34, b: 0, R: 7, y: 30 }); put({ d: s + w * .78, w: 0, h: 8, b: 0, R: 6, y: 1 }); lot(s + w * .54, 14, .6); e = s + w * .9; } }
      else if (z === 'petit') { if (a < .4) { const m = 3 + (b * 3 | 0); for (let i = 0; i < m; i++) sp(s + i * J * 1.34); lot(s + J * 1.34 + u / 2, 16, .6); e = s + (m - 1) * J * 1.34 + u; } else if (a < .7) { const w = J * .96; for (let i = 0; i < 4; i++) bk(s + i * w, w, u * [1, 2, 3, 1][i]); e = s + w * 4; lot(s + w * 2.5, u * 3 + 14, .8); } else { sp(s); sp(s + u); sp(s + u * 2); e = s + u * 3; lot(s + u * 1.5, 16, .6); } }
      else { // fusée : des portes, parfois un îlot avec l'étoile du côté étroit
        const E = lerp(.92, .7, lv), D = v * E, g = lerp(29, 21.5, lv), Y = clamp(cy + (a * 2 - 1) * (E - .33) * 42, 5 + g / 2, PLAF - 5 - g / 2); if (b < .35 && n > 1) { const side = Y > PLAF / 2 ? -1 : 1, t = 14.5, I = Y + side * (g / 2 + 4), S = I + side * (4 + t / 2); if (S - t / 2 > 1 && S + t / 2 < PLAF - 1) { put({ d: s, w: 9, h: I + 4, b: I - 4, por: 1, c: 7 }); lot(s + 4.5, S, 1); } const lo = Math.min(Y - g / 2, S - t / 2), hi = Math.max(Y + g / 2, S + t / 2); if (lo > 1) put({ d: s, w: 9, h: lo, b: -9, por: 1, c: 1 + n % 7 }); if (hi < PLAF - 1) put({ d: s, w: 9, h: 99, b: hi, por: 1, c: 1 + n % 7 }); } else { put({ d: s, w: 9, h: Y - g / 2, b: -9, por: 1, c: 1 + n % 7 }); put({ d: s, w: 9, h: 99, b: Y + g / 2, por: 1, c: 1 + n % 7 }); lot(s + D * .5, clamp(Y + (c - .5) * 40, 6, PLAF - 8), .5); } put({ d: s, w: 0, h: Y, b: Y, vise: 1 }); cy = Y; e = s + D; s = e; continue;
      }
      s = e + J * lerp(1.75, 1.2, lv) * r.range(1, 1.35) + 4;
    }
    this.d = s + (z === 'fusee' ? 16 : 0); const add = this.l.splice(had).sort((a, b) => a.d - b.d); this.l.push(...add);
  }
  until(d) { while (this.d < d) this.grow(); }
  scie(o, t) { return [o.k === 'roule' ? o.d + (CP.when(o.d) - t) * 22 : o.d, o.k === 'monte' ? o.y + Math.sin(t * 2.6 + o.f) * o.a : o.y]; }
  /** Le sol sous le bloc, ou -1 si l'on se cogne. */
  hits(y, s, y0, t, P, fly) {
    const u = P.U, H = u / 2; let h = 0; for (const o of this.l) {
      if (o.d > s + 48) break; if (o.R) { const [x, Y] = this.scie(o, t); if (Math.hypot(x - s, Y - y - H) < o.R + H - 1) return -1; continue; }
      if (o.it || o.an || o.pad || o.vise || o.d > s + H + .1 || o.d + o.w < s - H) continue; if (o.sp) { if (o.d + o.w * .3 < s + H - 1.2 && o.d + o.w * .7 > s - H + 1.2 && y < o.h - 1.6 && y + u > o.b) return -1; }
      else if (o.por || fly) { if (o.d < s + H - .8 && o.d + o.w > s - H + .8 && y < o.h - .8 && y + u > o.b + .8) return -1; } else if (o.air) { if (y0 >= o.h - .2 && o.d < s + H - .6 && o.d + o.w > s - H + .6) h = Math.max(h, o.h); }
      else if (y < o.h - 1.5 && y0 < o.h - .1 && o.d < s + H - .8) return -1; else if (o.d < s + H - .6 && o.d + o.w > s - H + .6) h = Math.max(h, o.h);
    } return h;
  }
  /** Un pas de temps, pour la partie comme pour le pilote qui réfléchit. S : { y, v, on, t, hold, an }. */
  pas(S, D) {
    S.t += D; const s = CP.at(S.t), z = this.nom(s), P = z === 'petit' ? MINI : GROS, y0 = S.y; if (z === 'fusee') { S.v = clamp(S.v + (S.hold ? 1 : -1) * 260 * D, -52, 52); S.y += S.v * D; S.on = false; if (S.y < 0) { S.y = 0; S.v = Math.max(0, S.v); } if (S.y > PLAF - U) { S.y = PLAF - U; S.v = Math.min(0, S.v); } return this.hits(S.y, s, S.y, S.t, P, 1) < 0 ? -1 : 0; }
    S.y += S.v * D - P.G * D * D / 2; S.v -= P.G * D; const h = this.hits(S.y, s, y0, S.t, P); if (h < 0) return -1; if (S.y <= h && S.v <= 0) { const was = S.on; S.y = h; S.v = 0; S.on = true; S.an = null; for (const o of this.l) { if (o.d > s + U) break; if (o.pad && o.d < s + 2 && o.d + o.w > s - 2) { S.v = RESSORT; S.on = false; return 3; } } return was ? 0 : 2; } if (S.v < -P.G * .045) S.on = false; return 0;
  }
  /** L'anneau à portée de doigt. */
  ring(S) { const s = CP.at(S.t); if (!S.on) for (const o of this.l) { if (o.d > s + 9) break; if (o.an && o !== S.an && Math.abs(o.d - s) < 8.5 && Math.abs(o.h - S.y - 4) < 11) return o; } }
  step(dt) {
    const s0 = CP.at(this.t); this.until(s0 + 230); while (this.l.length && this.l[0].d + this.l[0].w < s0 - 90) this.l.shift(); const z0 = this.nom(s0), k = this.pas(this, dt), s = CP.at(this.t), z = this.nom(s), P = z === 'petit' ? MINI : GROS;
    if (k < 0) { if (this.die()) return; if (z !== 'fusee') { const h = Math.max(0, ...this.l.filter(o => !o.it && !o.an && !o.R && !o.vise && !o.air && !o.por && o.d < s + U / 2 && o.d + o.w > s - U / 2).map(o => o.h)); if (this.y <= h) { this.y = h; this.v = 0; this.on = true; } } } else if (k === 2) this.ev.push('land'); else if (k === 3) this.ev.push(['ressort']); if (z !== z0) this.ev.push(['porte']);
    if (z === 'fusee') this.a = clamp(-this.v / 60, -.6, .6); else if (this.on) this.a = Math.round(this.a / (Math.PI / 2)) * Math.PI / 2; else this.a += Math.PI / 2 / P.JT * .52 * dt; for (const o of this.l) { if (o.d > s + 8) break; if (o.it && Math.hypot(o.d - s, o.h - this.y - P.U / 2) < 3.4 + P.U / 2) this.take(o); }
    this.score = s / 10 + this.stars * 3; if (this.keep && this.on && z !== 'fusee') this.jump();
  }
  reset() { const s = CP.at(this.t); if (this.nom(s) === 'fusee') { const o = this.l.find(o => o.vise && o.d > s - 4); this.y = (o?.h ?? 30) - U / 2; this.v = 0; } }
  jump() { const P = this.nom(CP.at(this.t)) === 'petit' ? MINI : GROS; this.v = P.V; this.on = false; this.ev.push('jump'); }
  tap() { this.keep = this.hold = true; if (this.nom(CP.at(this.t)) === 'fusee') return this.ev.push('tap'); if (this.on) return this.jump(); const o = this.ring(this); if (o) { this.an = o; this.v = GROS.V; this.ev.push(['anneau', 0, o]); } } free() { this.keep = this.hold = false; }
  /** Combien de temps tient-on ainsi, en sautant au mieux dep fois ensuite ? */
  ahead(S, dep) {
    const D = 1 / 60, t = S.t, L = []; S = { ...S }; for (let i = 0; i < 36; i++) { if (dep && (S.on || i % 2 === 0 && this.ring(S))) L.push({ ...S }); if (this.pas(S, D) < 0) break; if (i === 35) return 9; }
    let top = S.t - t; for (let j = L.length - 1; j >= 0; j -= L[j].on ? 2 : 1) { const q = L[j], e = q.t - t + this.ahead(this.saute(q), dep - 1); if (e > 8) return 9; top = Math.max(top, e); } return top;
  }
  saute(S) { const P = this.nom(CP.at(S.t)) === 'petit' ? MINI : GROS, o = S.on ? null : this.ring(S); return { ...S, y: S.y + 1e-3, v: P.V, on: false, an: o ?? S.an }; }
  auto() {
    this.keep = false; const s = CP.at(this.t); this.until(s + 230); if (this.nom(s + 4) === 'fusee' || this.nom(s) === 'fusee') { const o = this.l.find(o => o.vise && o.d > s - 13), it = this.wob > .4 && this.l.find(e => e.it && !this.had.has(e) && e.d > s - 1 && e.d < s + 40), Y = it && (!o || it.d < o.d + 6 && (it.d > o.d || Math.abs(it.h - o.h) < 11)) ? it.h : o ? o.h : 20; this.hold = this.y + U / 2 + this.v * .16 < Y; return; }
    const me = { y: this.y, v: this.v, on: this.on, t: this.t, an: this.an }, can = this.on || this.ring(me); if (!can) return; const it = this.on && this.wob > .3 && this.l.find(o => o.it && !this.had.has(o) && o.d > s + 4 && o.d < s + 26); if (it) { const S = this.saute(me); let ok = false; for (let i = 0; i < 34 && this.pas(S, 1 / 60) >= 0; i++) if (Math.hypot(it.d - CP.at(S.t), it.h - S.y - 4) < 5) { ok = true; break; } if (ok && this.ahead(this.saute(me), 3) > 8) return this.tap(); }
    if (this.ahead(me, 0) > .56) return; const w = { ...me }, h = this.pas(w, 1 / 60), wait = h < 0 ? 0 : this.ahead(w, 4), go = this.ahead(this.saute(me), 4); if (go > wait || go > 8 && wait < 8) this.tap();
  }
  ou() { return this.nom(CP.at(this.t)); }
  etat() { return [this.y, this.a, this.hold ? 1 : 0]; }
}
class Cubic extends Suivi {
  TOUR = 'La nuit tombe';
  layout() { const A = this.g.area; this.wide = A.w < A.h ? 82 : 0; super.layout(); }
  fait(e, p) { const g = this.g; if (e[0] === 'ressort') { g.sfx('swish', { rate: 1.1 }); g.buzz('click'); } else if (e[0] === 'anneau') { g.sfx('pop', { rate: 1.4 }); g.buzz('click'); g.fx.ring(p.x, p.y, 46, 5); } else if (e[0] === 'porte') g.sfx('swish', { rate: .8, vol: .5 }); }
  place(s, t, n) { return [this.w * .28 + CP.at(t) - CP.at(n), FLOOR - s[0] - U / 2]; }
  up() { this.s.free(); } cancel() { this.s.free(); }
  world(c, n, w) {
    const S = this.s, s = CP.at(n), x0 = w * .28; S.until(s + 220); if (!this.demo) this.say(S.rang(s), SOLS[S.nom(s)]); for (let i = Math.floor(s * .3 / 20) - 1; i * 20 - s * .3 < w + 20; i++) { const h = ((i * 7919 % 9) + 9) % 9 * 5; box(c, i * 20 - s * .3, 12 + h, 15, 15, 2.4, T.bg); }
    S.Z.forEach((o, i) => { const a = x0 + o.d - s, b = x0 + (S.Z[i + 1]?.d ?? 1e5) - s; if (b < -2 || a > w + 2 || !['fusee', 'petit'].includes(o.z)) return; const col = COL[o.z === 'fusee' ? 7 : 5]; c.globalAlpha = .13; c.fillStyle = col; c.fillRect(a, 0, b - a, FLOOR); c.globalAlpha = 1; if (o.z === 'fusee') { c.fillStyle = T.line; c.fillRect(a, -2, b - a, FLOOR - PLAF + 2); } for (const x of [a, b]) seuil(c, x, 0, FLOOR, n, col); });
    for (const o of S.l) {
      const x = x0 + o.d - s; if (x > w + 24 || x + o.w < -8 || o.vise) continue;
      if (o.sp) { c.fillStyle = T.ink; c.beginPath(); c.moveTo(x + .4, FLOOR - o.b); c.lineTo(x + o.w / 2, FLOOR - o.h); c.lineTo(x + o.w - .4, FLOOR - o.b); c.fill(); }
      else if (o.it) { if (!S.had.has(o)) gift(c, o.k, x, FLOOR - o.h, 2.9, n); } else if (o.R) { const [X, Y] = S.scie(o, n); if (o.k === 'monte') { c.fillStyle = T.line; c.fillRect(x - .7, FLOOR - 27, 1.4, 27); } roue(c, x0 + X - s, FLOOR - Y, o.R, -n * 6); }
      else if (o.an) { const on = S.an === o; c.globalAlpha = on ? .3 : 1; c.strokeStyle = COL[5]; c.lineWidth = 1.6; c.beginPath(); c.arc(x, FLOOR - o.h, 4 + Math.sin(n * 7) * .4, 0, 7); c.stroke(); dot(c, x, FLOOR - o.h, 1.7, COL[5]); c.globalAlpha = 1; }
      else if (o.pad) { box(c, x, FLOOR - 1.9, o.w, 2, .8, COL[7]); c.strokeStyle = COL[7]; c.lineWidth = 1; c.lineCap = c.lineJoin = 'round'; for (const q of [0, 1]) { const Y = FLOOR - 5 - q * 3 - (n * 4 % 1) * 1.5; c.globalAlpha = .9 - q * .4; c.beginPath(); c.moveTo(x + 2, Y); c.lineTo(x + 4, Y - 1.8); c.lineTo(x + 6, Y); c.stroke(); } c.globalAlpha = 1; }
      else { const y = Math.max(-3, FLOOR - o.h), k = COL[o.c], H = Math.min(FLOOR - o.b, FLOOR + 1) - y; box(c, x, y, o.w, H, 1.3, k); c.fillStyle = shade(k, -.17); if (o.por && o.h > 90) c.fillRect(x + .8, y + H - 3, o.w - 1.6, .9); else if (!o.air) c.fillRect(x + .8, y + 2.1, o.w - 1.6, .9); }
    }
    c.fillStyle = T.line; c.fillRect(-2, FLOOR, w + 4, 30); c.fillStyle = T.cell; for (let i = Math.floor(s / 14); i * 14 - s < w + 14; i++) c.fillRect(i * 14 - s, FLOOR + 1.6, 11, 11);
  }
  /** La nuit : il ne reste que le rond de la lampe. */
  front(c, n, w) { super.front(c, n); const a = clamp(Math.min(n - this.s.nuit, this.s.nuit + 3.5 - n) * 4, 0, 1); if (a <= 0 || this.s.dead) return; const x = w * .28 + 8, y = FLOOR - this.s.y - 5; c.globalAlpha = a * .95; c.fillStyle = '#0B0C10'; c.beginPath(); c.rect(-2, -2, w + 4, 106); c.moveTo(x + 32, y); c.arc(x, y, 32, 0, Math.PI * 2); c.fill('evenodd'); c.globalAlpha = 1; }
  hero(c, s, id, a, n, t = n) {
    const [x, y] = this.place(s, t, n), S = this.s, z = S.nom(CP.at(t)), q = z === 'petit' ? MINI.U : U, Y = y + (U - q) / 2; if (z === 'fusee') { c.save(); c.globalAlpha *= a; c.translate(x, Y); c.rotate(s[1]); if (s[2] > .5) { c.fillStyle = COL[3]; const f = 4 + Math.sin(n * 50) * 1.2; c.beginPath(); c.moveTo(-5.4, 1); c.lineTo(-5.4 - f, 2.6); c.lineTo(-5.4, 4.2); c.fill(); } c.fillStyle = T.dark ? '#8F97A5' : '#5B6370'; c.beginPath(); c.moveTo(-6, .8); c.lineTo(8, 2.6); c.lineTo(-6, 4.8); c.fill(); c.restore(); }
    guy(this, c, x, z === 'fusee' ? Y - .8 : Y, z === 'fusee' ? 6 : q, id, a, s[1]); if (id === this.g.id) this.halo(c, x, Y, q * .82);
  }
}
export const cube = epreuve({
  id: 'cube', geste: 'Touche pour sauter', calm: 1.15, name: 'Cube', rule: 'Touche pour sauter. Les pointes tuent, les blocs te portent.',
  how: 'Ton cube court tout seul. Un toucher, un saut ; doigt posé, il saute dès qu\'il retombe. Toutes les sept secondes, un autre terrain tiré au sort : ressorts, scies, anneaux où l\'on saute encore en plein vol, cube tout petit, ou fusée qui monte tant que tu appuies. Les étoiles sont sur le chemin risqué : trois points chacune, et cinq font tomber la nuit chez celui qui mène. À ta dernière vie, une bulle t\'est offerte. Le dernier cube entier gagne.',
  art: Q(4, 3.500, 9, 'R', 1.6) + P('M13 21.500L17.500 13L22 21.500Z', 'K') + L('M2 22.500H22', 'G', 2), demo: film(Cube, Cubic, { from: 8.4, zoom: 1.3, at: .62 }),
}, Cube, Cubic);

/* ---------- À l'envers ----------
 * On court au sol ou au plafond. Un toucher renverse la gravité. Le décor, lui, change toutes les sept secondes. */
const GP = pace(47, .5, 90), GS = 7, GH = GS / 2, LOW = 82, HIGH = 18, GA = 470, RAMPE = 20;
const FACES = { blocs: 'Blocs', trous: 'Trous', couloir: 'Couloir bas', iles: 'Îles', pistons: 'Pistons', portes: 'Portes qui glissent', libre: 'En plein vol' };
export class Flip extends Piste {
  constructor(seed) { super(seed, 5400, Object.keys(FACES)); Object.assign(this, { l: [], y: LOW - GH, v: 0, g: 1, on: true, d: 72, side: 1, tete: -9 }); }
  /** Le mauvais tour : l'écran se retourne pour quatre secondes. */
  recv() { this.tete = this.t + .3; }
  /** De combien le couloir se resserre, à la distance d. */
  serre(d) { const i = this.rang(d), z = this.Z[i], n = this.Z[i + 1]; return z?.z !== 'couloir' ? 0 : 16 * clamp(Math.min((d - z.d) / RAMPE, ((n?.d ?? 1e9) - d) / RAMPE), 0, 1); }
  /** l : des pleins { d, w, y0, y1 }, à moi de les dire mobiles avec k ; des trous { d, w, side, hole } ; des cadeaux { it }. */
  grow() {
    const r = this.r, z = this.Z.length ? this.zone() : 'blocs', T0 = GP.when(this.d), end = GP.at(T0 + 7), lv = Math.min(1, T0 / 60), zoo = z === 'couloir' ? 16 : 0, lo = LOW - zoo, hi = HIGH + zoo; let s = this.d + (zoo || z === 'libre' ? 46 : this.Z.length ? 26 : 0), n = 0, cy = 50; this.Z.push({ d: this.d, z }); const had = this.l.length;
    const put = o => (this.l.push(o), o), bloc = (d, w, side, h) => put({ d, w, y0: side > 0 ? lo - h : hi - 9, y1: side > 0 ? lo + 9 : hi + h, side, c: 1 + (n + this.l.length) % 7 }), trou = (d, w, side) => put({ d, w, side, hole: 1 }), ile = (d, w, y = 50) => put({ d, w, y0: y - 2.6, y1: y + 2.6, ile: 1, c: 9 }), lot = (d, y, p = .6) => { const g = this.lot(p); if (g) put(Object.assign(g, { d, w: 0, y, it: 1 })); };
    while (s < end) {
      const v = GP.v(GP.when(s)), a = r(), b = r(), c = r(), e = r(), S = this.side, step = v * lerp(.98, .64, lv) * lerp(1, 1.3, a); let w = 0; n++;
      if (z === 'blocs') { w = v * lerp(.08, .3, b); bloc(s, w, S, lerp(9, 25, c)); lot(s + w / 2, S > 0 ? lo - 32 : hi + 32, .3); lot(s + w + step * .5, 50, .5); }
      else if (z === 'trous') { if (c < .6) { w = v * lerp(.18, .32, b); trou(s, w, S); if (e < .4) bloc(s + w + v * .16, v * .08, -S, 12); lot(s + w / 2, S > 0 ? lo - 6 : hi + 6, .4); } else { w = v * .52; ile(s - v * .16, w + v * .3); trou(s, w, 1); trou(s, w, -1); lot(s + w * .6, e < .5 ? 38 : 62, .8); } }
      else if (z === 'couloir') { w = v * lerp(.06, .16, b); bloc(s, w, S, lerp(6, 11, c)); lot(s + w + step * .3, 50, .4); s -= step * .25; }
      else if (z === 'iles') { // l'île fait deux couloirs : en haut ou en bas, on ne passe pas pareil
        w = v * lerp(1.5, 2, b); ile(s, w); const k = 2 + (e * 2 | 0), hard = c < .5 ? 1 : -1; for (const h of [1, -1]) for (let i = 0; i < k + (h === hard ? 1 : 0); i++) { const D = s + v * .22 + (w - v * .34) * (i + .3) / (k + (h === hard ? 1 : 0)), on = (i + (c * 9 | 0)) % 2; put({ d: D, w: v * .06, y0: h > 0 ? on ? lo - 9 : 50 : on ? hi - 9 : 41, y1: h > 0 ? on ? lo + 9 : 59 : on ? hi + 9 : 50, c: 1 + (n + i) % 7 }); if (h === hard) lot(D + v * .03, h > 0 ? on ? 60 : lo - 6 : on ? 40 : hi + 6, .75); } }
      else if (z === 'pistons') { w = v * .16; const up = c < .5 ? 1 : -1, o = 2.5; put({ d: s, w, k: 'piston', side: S, a: 24, o, f: up * Math.PI / 2 - GP.when(s + w / 2) * o, c: 1 + n % 7 }); lot(s + w / 2, S > 0 ? lo - 6 : hi + 6, up < 0 ? .8 : 0); if (b < .3) put({ d: s + w * 1.5, w: v * .08, k: 'piston', side: -S, a: 20, o, f: -Math.PI / 2 - GP.when(s + w) * o, c: 1 + n % 7 }); }
      else if (z === 'portes') { w = 7; const o = 2.1, f = (S > 0 ? 1 : -1) * Math.PI / 2 - GP.when(s + 3) * o; for (const q of [0, 1]) put({ d: s, w, k: 'porte', q, o, f, c: 1 + n % 7 }); lot(s + step * .5, 50, .45); }
      else { w = 8; const G = lerp(31, 24, lv), D = v * lerp(.95, .8, lv), Y = clamp(cy + (a * 2 - 1) * 22, hi + 3 + G / 2, lo - 3 - G / 2); put({ d: s, w, y0: -9, y1: Y - G / 2, c: 1 + n % 7 }); put({ d: s, w, y0: Y + G / 2, y1: 109, c: 1 + n % 7 }); put({ d: s, w: 0, y: Y, vise: 1 }); lot(s + D * .5, clamp((cy + Y) / 2 + (c - .5) * 34, 26, 74), .7); cy = Y; s += D; continue; }
      s += w + step; if (e < .8) this.side *= -1;
    }
    this.d = s + (zoo ? RAMPE : 0); const add = this.l.splice(had).sort((a, b) => a.d - b.d); this.l.push(...add);
  }
  until(d) { while (this.d < d) this.grow(); }
  /** Le haut et le bas d'un plein à l'instant t : certains bougent. */
  bords(o, t) { if (!o.k) return [o.y0, o.y1]; const q = Math.sin(t * o.o + o.f); if (o.k === 'piston') { const h = o.a * (.5 + .5 * q) - 1; return o.side > 0 ? [LOW - h, LOW + 9] : [HIGH - 9, HIGH + h]; } const Y = 50 + clamp(q * 1.25, -1, 1) * 23; return o.q ? [Y + 10, 109] : [-9, Y - 10]; }
  /** Un pas de temps, pour la partie comme pour le pilote. S : { y, v, g, on, t }. */
  pas(S, D) {
    S.t += D; const s = GP.at(S.t), k = this.serre(s), z = this.nom(s), y0 = S.y; const A = S.g * GA * (z === 'libre' ? .5 : 1); S.y += S.v * D + A * D * D / 2; S.v = clamp(S.v + A * D, -190, 190); let sol = S.g > 0 ? LOW - k - GH : HIGH + k + GH, hole = false, hit = false;
    for (const o of this.l) { if (o.d > s + GH) break; if (o.it || o.vise || o.d + o.w < s - GH) continue; if (o.hole) { if (o.side === S.g && o.d < s - 1 && o.d + o.w > s + 1) hole = true; continue; } const [a, b] = this.bords(o, S.t); if (o.d > s + GH - .8 || o.d + o.w < s - GH + .8) continue; if (S.g > 0 && y0 + GH <= a + 2.4) sol = Math.min(sol, a - GH); else if (S.g < 0 && y0 - GH >= b - 2.4) sol = Math.max(sol, b + GH); else if (S.y + GH > a + .9 && S.y - GH < b - .9) hit = true; }
    if (hit) return -1; const base = S.g > 0 ? LOW - k - GH : HIGH + k + GH; if (hole && sol === base && !this.sauf(S)) { S.on = false; return S.y > 108 || S.y < -8 ? -1 : 0; } if ((S.y - sol) * S.g >= 0 && (S.y - base) * S.g < 5 + Math.abs(S.v) * D) { const was = S.on; S.y = sol; S.v = 0; S.on = true; return was ? 0 : 2; } if (Math.abs(S.y - sol) > 1) S.on = false; return S.y > 108 || S.y < -8 ? -1 : 0;
  }
  sauf(S) { return S.t < this.safe; }
  step(dt) {
    const s0 = GP.at(this.t); this.until(s0 + 260); while (this.l.length && this.l[0].d + this.l[0].w < s0 - 90) this.l.shift(); const k = this.pas(this, dt), s = GP.at(this.t); if (k < 0) { if (this.die()) return; if (this.y > 100 || this.y < 0) this.reset(); } else if (k === 2) this.ev.push('land');
    for (const o of this.l) { if (o.d > s + 8) break; if (o.it && Math.hypot(o.d - s, o.y - this.y) < 7) this.take(o); } this.score = s / 10 + this.stars * 3;
  }
  reset() { const s = GP.at(this.t), k = this.serre(s); if (this.nom(s) === 'libre') { this.y = this.l.find(o => o.vise && o.d > s - 4)?.y ?? 50; this.v = 0; return; } this.y = this.g > 0 ? LOW - k - GH : HIGH + k + GH; this.v = 0; this.on = true; }
  tap() { const f = this.nom(GP.at(this.t)) === 'libre'; if (!this.on && !f) return; this.g *= -1; this.v = f ? this.v * .35 + this.g * 16 : this.g * 30; this.on = false; this.ev.push('jump'); }
  ahead(S, dep) { const D = 1 / 60, t = S.t, L = []; S = { ...S }; for (let i = 0; i < 38; i++) { if (dep && S.on && i % 3 === 0) L.push({ ...S }); if (this.pas(S, D) < 0) break; if (i === 37) return 9; } let top = S.t - t; for (let j = L.length - 1; j >= 0; j--) { const e = L[j].t - t + this.ahead(this.tourne(L[j]), dep - 1); if (e > 8) return 9; top = Math.max(top, e); } return top; }
  tourne(S) { return { ...S, g: -S.g, v: -S.g * 30, on: false }; }
  auto() {
    const s = GP.at(this.t); this.until(s + 260); if (this.nom(s) === 'libre') { const o = this.l.find(o => o.vise && o.d > s - 12), it = this.wob > .4 && this.l.find(e => e.it && !this.had.has(e) && e.d > s && (!o || e.d < o.d)), Y = it?.y ?? o?.y ?? 50, w = this.y + this.v * .2 < Y ? 1 : -1; if (w !== this.g && Math.abs(this.y + this.v * .2 - Y) > 2.5) this.tap(); return; }
    if (!this.on) return; const me = { y: this.y, v: this.v, g: this.g, on: true, t: this.t }, it = this.wob > .3 && this.l.find(o => o.it && !this.had.has(o) && o.d > s + 4 && o.d < s + 32 && (o.y - this.y) * this.g < -8); if (it) { const S = this.tourne(me); let ok = false; for (let i = 0; i < 34 && this.pas(S, 1 / 60) >= 0; i++) if (Math.hypot(it.d - GP.at(S.t), it.y - S.y) < 5) { ok = true; break; } if (ok && this.ahead(this.tourne(me), 2) > 8) return this.tap(); }
    if (this.ahead(me, 0) > .6) return; const w = { ...me }, k = this.pas(w, 1 / 60), wait = k < 0 ? 0 : this.ahead(w, 3), go = this.ahead(this.tourne(me), 3); if (go > wait || go > 8 && wait < 8) this.tap();
  }
  ou() { return this.nom(GP.at(this.t)); }
  etat() { return [this.y, this.g]; }
}
class Flipped extends Suivi {
  TOUR = 'La tête en bas';
  layout() { const A = this.g.area; this.wide = A.w < A.h ? 82 : 0; super.layout(); }
  place(s, t, n) { return [this.w * .28 + GP.at(t) - GP.at(n), s[0]]; }
  /** 1 : à l'endroit, -1 : l'écran retourné. */
  sens(n) { return this.demo ? 1 : 1 - 2 * ease.io(clamp(Math.min(n - this.s.tete, this.s.tete + 4 - n) * 4, 0, 1)); }
  spot(s, t) { const p = super.spot(s, t); if (this.sens(t) < 0) p.y = 2 * this.F.y + this.F.h - p.y; return p; }
  world(c, n, w) {
    const S = this.s, s = GP.at(n), x0 = w * .28, k = this.sens(n); S.until(s + 240); if (!this.demo) this.say(S.rang(s), FACES[S.nom(s)]); if (k < 1) { c.translate(0, 50); c.scale(1, k); c.translate(0, -50); }
    for (let i = Math.floor(s * .3 / 21) - 1; i * 21 - s * .3 < w + 21; i++) box(c, i * 21 - s * .3, HIGH + 7 + ((i * 7919 % 7) + 7) % 7 * 5.6, 13.5, 13.5, 2.2, T.bg); const X = [-2]; S.Z.forEach((o, i) => { const e = S.Z[i + 1]?.d ?? 1e9; if (o.z === 'couloir') for (const d of [o.d, o.d + RAMPE, e - RAMPE, e]) X.push(clamp(x0 + d - s, -2, w + 2)); if (o.z === 'libre' && x0 + e - s > 0 && x0 + o.d - s < w) { const a = x0 + o.d - s; c.globalAlpha = .13; c.fillStyle = COL[5]; c.fillRect(a, 0, e - o.d, 100); c.globalAlpha = 1; for (const x of [a, a + e - o.d]) seuil(c, x, HIGH, LOW, n, COL[5]); } }); X.push(w + 2);
    for (const e of [1, -1]) { const at = x => { const q = S.serre(x - x0 + s); return e > 0 ? LOW - q : HIGH + q; }, out = e > 0 ? 112 : -12; c.fillStyle = T.line; c.beginPath(); c.moveTo(-2, out); for (const x of X) c.lineTo(x, at(x)); c.lineTo(w + 2, out); c.fill(); c.fillStyle = T.cell; for (let i = Math.floor(s / 12); i * 12 - s < w + 12; i++) c.fillRect(i * 12 - s, e > 0 ? at(i * 12 - s + 5) + 2.2 : at(i * 12 - s + 5) - 11.7, 9.5, 9.5); }
    for (const o of S.l) {
      const x = x0 + o.d - s; if (x > w + 6 || x + o.w < -8 || o.vise) continue; if (o.it) { if (!S.had.has(o)) gift(c, o.k, x, o.y, 2.9, n); continue; } if (o.hole) { c.fillStyle = T.panel; o.side > 0 ? c.fillRect(x, LOW - .3, o.w, 40) : c.fillRect(x, -20, o.w, HIGH + 20.3); continue; }
      const [a, b] = S.bords(o, n); if (b - a < .4) continue; const col = o.ile ? T.ink : COL[o.c]; if (o.k === 'piston') { c.fillStyle = T.sub; c.globalAlpha = .35; o.side > 0 ? c.fillRect(x - .8, LOW - 1.2, o.w + 1.6, 1.6) : c.fillRect(x - .8, HIGH - .4, o.w + 1.6, 1.6); c.globalAlpha = 1; } box(c, x, a, o.w, b - a, 1.4, col); if (o.ile) continue; c.fillStyle = shade(col, -.17); const top = a > 30 && b > LOW - 1 || a > HIGH + 12; c.fillRect(x + .8, top ? a + 2 : b - 2.9, o.w - 1.6, .9);
    }
  }
  hero(c, s, id, a, n, t = n) { const [x, y] = this.place(s, t, n); c.save(); c.translate(x, y); if (s[1] < 0) c.scale(1, -1); guy(this, c, 0, 0, GS, id, a); if (id === this.g.id) this.halo(c, 0, 0, 5.8); c.restore(); }
}
export const envers = epreuve({
  id: 'envers', geste: 'Touche pour te retourner', calm: .75, name: 'À l\'envers', rule: 'Touche pour renverser la gravité. Évite les blocs, ne tombe pas dans les trous.',
  how: 'Tu cours au sol, un toucher et tu cours au plafond. Toutes les sept secondes, le décor change : trous et passerelles, couloir bas, îles où l\'on choisit l\'étage, pistons, portes qui glissent, ou zone bleue où l\'on se renverse en plein vol. On peut courir sur le dessus d\'un bloc. Chaque étoile vaut trois points, et cinq étoiles retournent l\'écran de celui qui mène. À ta dernière vie, une bulle t\'est offerte. Le dernier debout gagne.',
  art: Q(2, 1.5, 7, 'B', 1.4) + Q(15, 15.500, 7, 'R', 1.4) + L('M12 7V17M9 14L12 17.500L15 14M9 10L12 6.500L15 10', 'K', 2), demo: film(Flip, Flipped, { from: 5, zoom: 1.25 }),
}, Flip, Flipped);

/* ---------- Deux voies ----------
 * Deux wagons, deux pouces. Prendre les ronds, éviter les carrés. Ce qui arrive change toutes les sept secondes. */
const DW = 56, DX = [7, 21, 35, 49], DY = 82, DP = pace(46, .8, 108);
const TRAFIC = { melange: 'Ronds et carrés', ensemble: 'Tous les deux à la fois', rafale: 'Rafales', glisse: 'Ils changent de voie', murs: 'Longs murs', boites: 'Boîtes fermées' };
export class Twin extends Piste {
  constructor(seed) { super(seed, 5500, Object.keys(TRAFIC)); Object.assign(this, { l: [[], []], its: [], T: 1.3, w: [0, 1], x: [DX[0], DX[3]], k: [0, 0], n: 0, croix: -9 }); }
  /** Le mauvais tour : chaque pouce conduit le wagon d'en face, quatre secondes. */
  recv() { this.croix = this.t + .8; }
  get tordu() { return this.t > this.croix && this.t < this.croix + 4; }
  /** l[e] : ce qui descend du côté e. t : quand c'est sur moi ; lane : dans quelle voie ; len : un mur qui dure. */
  grow() {
    const r = this.r, z = this.Z.length ? this.zone() : 'melange', a = this.T, lv = Math.min(1, a / 62), end = a + 7, p = lerp(.9, .5, lv); this.Z.push({ d: a, z });
    const put = (e, t, lane, good, x) => { this.l[e].push({ t, d: DP.at(t), lane, good, ...x }); }, lot = (e, t, lane, q = .5) => { const g = this.lot(q); if (g) this.its.push(Object.assign(g, { t, d: DP.at(t), e, lane })); };
    if (z === 'rafale') { let t = a + .5, e = r.int(2); while (t < end - .4) { const m = 4 + r.int(3), q = Math.max(.31, p * .5); let v = r.int(2); for (let i = 0; i < m; i++) { put(e, t + i * q, v, true); if (r() < .75) v ^= 1; } const o = r.int(2); put(1 - e, t + q * 1.5, o, false); lot(1 - e, t + q * (2.6 + r()), o, .8); t += m * q + p * .55; e ^= 1; } }
    else if (z === 'murs') for (const e of [0, 1]) { let t = a + .5 + e * .35, v = r.int(2); while (t < end - .5) { const k = lerp(.5, 1.05, r()), m = r(); put(e, t, v, false, { len: DP.at(t + k) - DP.at(t), til: t + k }); if (m < .6) put(e, t + k * (.3 + m * .6), 1 - v, true); t += k; lot(e, t + p * .22, v, .55); t += p * .62; v = r() < .75 ? 1 - v : v; } }
    else if (z === 'ensemble') { let t = a + .6; while (t < end - .2) { const u = r.int(2), v = r.int(2), x = r() < .62, y = r() < .62; put(0, t, u, x); put(1, t, v, y); const e = r.int(2); lot(e, t + p * .55, (e ? v : u) ^ +(e ? y : x), .4); t += p * r.range(1, 1.2); } }
    else for (const e of [0, 1]) { let t = a + .5 + e * .42; while (t < end - .2) { const v = r.int(2), good = r() < .52, m = r(); put(e, t, v, good, z === 'glisse' && m < .72 ? { de: 1 - v } : z === 'boites' && m < .8 ? { boite: 1 } : null); lot(e, t + p * .5, v ^ +good, .3); t += p * r.range(.88, 1.22) * (z === 'melange' ? 1 : 1.12); } }
    this.T = end + .35;
  }
  until(t) { while (this.T < t) this.grow(); }
  /** La voie, entre 0 et 1, où l'on voit passer un objet qui change de voie. */
  voie(o, t) { return o.de === undefined ? o.lane : lerp(o.de, o.lane, ease.io(clamp((t - o.t + .95) / .34, 0, 1))); }
  step(dt) {
    this.t += dt; this.until(this.t + 4); const s = DP.at(this.t); for (const e of [0, 1]) {
      const X = DX[e * 2 + this.w[e]], L = this.l[e]; this.x[e] += clamp(X - this.x[e], -118 * dt, 118 * dt); for (let i = this.k[e], o; (o = L[i]) && o.d < s + 6.4; i++) {
        if (o.fait) continue; const near = Math.abs(this.x[e] - DX[e * 2 + o.lane]) < 7.4, d = o.d - s, L_ = o.len ?? 0; if (o.good) { if (near && Math.abs(d) < 6) { o.fait = o.got = this.t; this.n++; this.ev.push('pass'); } else if (d < -9) { o.fait = this.t; this.rate = [e, o.lane, this.t]; this.die(); } } else if (near && d > -6.4 - L_) { if (this.t < this.safe) continue; o.fait = this.t; this.die(); } else if (d < -9 - L_) o.fait = this.t;
      } while (L[this.k[e]]?.fait) this.k[e]++;
      for (const o of this.its) if (o.e === e && Math.abs(o.d - s) < 6.5 && Math.abs(this.x[e] - DX[e * 2 + o.lane]) < 7) this.take(o);
    } while (this.its[0]?.d < s - 40) this.its.shift(); this.score = this.n + this.stars * 3;
  }
  tap(d) { const e = d < 0 ? 0 : 1; this.w[this.tordu ? 1 - e : e] ^= 1; this.ev.push('tap'); }
  auto() {
    const s = DP.at(this.t), v = DP.v(this.t); for (const e of [0, 1]) {
      let want = null, near = 9; for (let i = this.k[e], o; (o = this.l[e][i]) && o.d - s < v * .5; i++) { if (o.fait || o.d + (o.len ?? 0) < s - 6.5) continue; near = Math.min(near, (o.d - s) / v); if (o.d - s < v * .38 && want === null) want = o.good ? o.lane : 1 - o.lane; }
      if (want === null && this.wob > .3) { const g = this.its.find(o => o.e === e && !this.had.has(o) && o.d > s - 4 && o.d - s < v * .3); if (g && near > .2) want = g.lane; } if (want !== null && this.w[e] !== want) this.tap((e ? 1 : -1) * (this.tordu ? -1 : 1));
    }
  }
  ou() { return this.nom(this.t); }
  etat() { return [this.x[0], this.x[1]]; }
}
class Twins extends Suivi {
  constructor(...a) { super(...a); this.wide = DW; }
  TOUR = 'Pouces croisés';
  place(s) { return [s[0], DY]; }
  key(e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') this.s.tap(e.key === 'ArrowLeft' ? -1 : 1); }
  spot(st, t) { const p = super.spot(st, t), e = this.cote; if (e) p.x = this.F.x + st[1] * this.u; return p; }
  ev(e) { if (Array.isArray(e) && e[2]) this.cote = e[2].e; super.ev(e); this.cote = 0; }
  world(c, n) {
    const S = this.s, s = DP.at(n); S.until(n + 5); if (!this.demo) this.say(S.rang(n), TRAFIC[S.nom(n)]); for (const e of [0, 1]) { box(c, e * 28 + 1, -6, 26, 112, 2, T.cell); c.strokeStyle = T.panel; c.lineWidth = .9; c.setLineDash([5, 5]); c.lineDashOffset = -s % 10; c.beginPath(); c.moveTo(e * 28 + 14, 106); c.lineTo(e * 28 + 14, -6); c.stroke(); c.setLineDash([]); }
    for (const e of [0, 1]) {
      const X = v => lerp(DX[e * 2], DX[e * 2 + 1], v); for (const o of S.l[e]) {
        const y = DY - (o.d - s), L_ = o.len ?? 0; if (y < -8 || y - L_ > 108) continue; const x = X(S.voie(o, n)); if (o.len) { box(c, x - 4.6, y - L_ - 4.4, 9.2, L_ + 8.8, 2, T.ink); c.fillStyle = T.sub; c.globalAlpha = .5; for (let q = y - 3; q > y - L_ - 2; q -= 7) c.fillRect(x - 2.6, q, 5.2, 1); c.globalAlpha = 1; continue; }
        if (o.de !== undefined && n < o.t - .6) { const q = Math.sign(o.lane - o.de), m = X(.5); c.strokeStyle = T.sub; c.lineWidth = 1; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(m - q * .4 - 1.2 * q, y - 1.8); c.lineTo(m + q * 1, y); c.lineTo(m - q * .4 - 1.2 * q, y + 1.8); c.stroke(); }
        const nu = o.boite ? clamp((n - o.t + .72) / .16, 0, 1) : 1; if (nu < 1) { const z = 9.4 * (1 - nu * .4); c.globalAlpha = 1 - nu; box(c, x - z / 2, y - z / 2, z, z, 1.6, COL[7]); box(c, x - z / 2, y - 1, z, 2, 0, '#fff'); box(c, x - 1, y - z / 2, 2, z, 0, '#fff'); c.globalAlpha = 1; } if (nu <= 0) continue;
        if (o.good) { const k = nu * (this.demo ? +(y < DY - 4) : o.got ? clamp(1 - (n - o.got) / .18, 0, 1) : 1); if (k > 0) { dot(c, x, y, 4.6 * k, COL[2 - e]); dot(c, x, y, 2.3 * k, T.cell); } } else this.bl(c, x - 4.4 * nu, y - 4.4 * nu, 8.8 * nu, 9);
      }
    }
    for (const o of S.its) { const y = DY - (o.d - s); if (y > -6 && y < 106 && !S.had.has(o) && !(this.demo && y > DY - 4)) gift(c, o.k, DX[o.e * 2 + o.lane], y, 3.2, n); }
    if (S.rate && n - S.rate[2] < .8) { c.strokeStyle = COL[1]; c.lineWidth = 1.2; c.lineCap = 'round'; const x = DX[S.rate[0] * 2 + S.rate[1]], y = DY + 9; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x - 2.6, y - 2.6 * q); c.lineTo(x + 2.6, y + 2.6 * q); c.stroke(); } }
    if (S.tordu && !this.demo) { const k = Math.min(1, (S.croix + 4 - n) * 3); c.globalAlpha = k; c.strokeStyle = COL[4]; c.lineWidth = 1.5; c.lineCap = c.lineJoin = 'round'; for (const q of [-1, 1]) { const x = 28 + q * 9, X = 28 - q * 9; c.beginPath(); c.moveTo(x, 97); c.bezierCurveTo(x, 91, X, 95, X, 89.5); c.stroke(); c.beginPath(); c.moveTo(X - 2, 91.6); c.lineTo(X, 89.4); c.lineTo(X + 2, 91.6); c.stroke(); } c.globalAlpha = 1; }
  }
  hero(c, s, id, a) { for (const e of [0, 1]) if (a < 1) guy(this, c, s[e], DY + 11, 5, id, .6, 0, 0); else { guy(this, c, s[e], DY, 8.4, id, 1, id === this.g.id ? clamp((DX[e * 2 + this.s.w[e]] - s[e]) * .05, -.4, .4) : 0); if (id === this.g.id) this.halo(c, s[e], DY, 6.8); } }
}
export const voies = epreuve({
  id: 'voies', geste: 'Un pouce par côté', calm: .5, name: 'Deux voies', rule: 'Un pouce par côté. Prends tous les ronds, évite les carrés.',
  how: 'Tu conduis deux blocs à la fois : toucher un côté fait changer de voie le bloc de ce côté. Un rond manqué ou un carré touché coûte une vie. Toutes les sept secondes, autre chose descend : rafales, longs murs, ronds qui changent de voie, boîtes qui ne s\'ouvrent qu\'au dernier moment. Les étoiles sont facultatives : trois points, et cinq croisent les pouces de celui qui mène. À ta dernière vie, une bulle t\'est offerte. Le dernier entier gagne.',
  art: Q(2.5, 14.500, 7, 'R', 1.4) + Q(14.500, 14.5, 7, 'B', 1.4) + O(6, 5, 3.2, 'R') + Q(15.200, 2, 5.6, 'K') + L('M12 2V22', 'G', 1.6), demo: film(Twin, Twins, { from: 4, wide: DW, secs: 4, at: .8 }),
}, Twin, Twins);

/* ---------- Tunnel ----------
 * Des murs qui se referment sur le centre. Toutes les sept secondes, une autre figure, parfois à quatre ou cinq côtés. */
const TR = 17, TV = 6.4, TAU = Math.PI * 2;
const FIGURES = { zigzag: 'Zigzag', colimacon: 'Colimaçon', etoile: 'Étoile', demi: 'Demi-tours', tourne: 'Murs qui tournent', ferme: 'Portes qui se ferment', long: 'Longs couloirs', deux: 'Deux passages', carre: 'Carré' };
const ecart = (a, b) => { const d = mod(b - a, TAU); return d > Math.PI ? d - TAU : d; };
export class Hexa extends Piste {
  constructor(seed) { super(seed, 5600, Object.keys(FIGURES)); Object.assign(this, { l: [], its: [], a: -Math.PI / 2, dir: 0, T: 1.5, at: 0, k: 0, fou: -9 }); }
  /** Le mauvais tour : le tunnel tourne comme une toupie pendant quatre secondes. */
  recv() { this.fou = this.t + .3; }
  /** l : { t, dur, N, open, c }, spin : le mur tourne en venant, clos : cette porte-là se ferme. its : des cadeaux, à l'angle a. */
  grow() {
    const r = this.r, z = this.Z.length ? this.zone() : 'zigzag', lv = Math.min(1, this.T / 65), end = this.T + 7, N = z === 'carre' ? 4 : z === 'zigzag' || z === 'colimacon' || z === 'demi' ? r.pick([5, 6]) : 6, c = 1 + this.Z.length % 7, p = lerp(1, .6, lv); this.Z.push({ d: this.T - (this.Z.length ? .7 : 9), z, N, c });
    let i = Math.round(mod(this.at, TAU) / TAU * N) % N, t = this.T + (this.Z.length > 1 ? .35 : 0); const sens = r.pick([-1, 1]), put = (open, x) => { this.l.push({ t, dur: .11, N, open: open.map(v => mod(v, N)), c, ...x }); this.at = i * TAU / N; }, lot = (s, v, q = .5) => { const g = this.lot(q); if (g) this.its.push(Object.assign(g, { t: s, a: mod(v, N) * TAU / N })); };
    for (let n = 0; t < end; n++) {
      const a = r(), b = r(), v = a < .5 ? -1 : 1, was = i; let e = p;
      if (z === 'zigzag') { i = mod(i + v * (b < .35 ? 2 : 1), N); put([i]); lot(t + p * .4, was - v, .35); }
      else if (z === 'colimacon') { const k = n % 7 < 6; i = mod(i + sens * (k ? 1 : -1), N); put([i]); e = p * (n % 7 === 5 ? 1.15 : .62); if (n % 7 === 6) lot(t + e * .5, i + sens, .9); }
      else if (z === 'etoile') { i = mod(i + v, 6); put([i, i + 2, i + 4]); e = p * .72; if (n % 3 === 2) { lot(t + e * .55, i + v * 2, .7); e = p * 1.1; } }
      else if (z === 'demi') { i = mod(i + (b < .7 ? Math.floor(N / 2) : 1) * v, N); put([i]); e = p * 1.05 + .16; lot(t - e * .5, was + (v > 0 ? 1 : -1), .4); }
      else if (z === 'tourne') { i = mod(i + v * (b < .4 ? 2 : 1), 6); put([i, i + 1], { spin: (b < .5 ? -1 : 1) * (1.5 + a * 1.3) }); e = p * 1.12; lot(t + e * .5, i + 3, .3); }
      else if (z === 'ferme') { i = mod(i + v * (1 + (b * 2 | 0)), 6); put([i], { clos: mod(was - v * (b < .5 ? 0 : 1), 6) }); e = p * 1.2; lot(t + e * .4, i - v, .35); }
      else if (z === 'long') { i = mod(i + v * (b < .4 ? 2 : 1), 6); const L = lerp(.5, .85, b); put([i], { dur: L }); lot(t + L + p * .32, i + 2 * v, .6); e = L + p * .78; }
      else if (z === 'deux') { i = mod(i + v, 6); const far = i + 3 - (b < .5 ? 1 : 0); put([i, far]); lot(t + .16, far, 1); e = p * 1.25; }
      else { if (b >= .6) t += p * .32; i = mod(i + (b < .6 ? v : 2), 4); put(b > .85 ? [i, i + 2] : [i]); e = p * (b < .6 ? .74 : 1.05); lot(t - e * .45, i + 1, .25); }
      t += e;
    }
    this.T = t + .35; this.its.sort((a, b) => a.t - b.t);
  }
  until(t) { while (this.T < t) this.grow(); }
  sect(a, N) { return mod(Math.round(mod(a, TAU) / TAU * N), N); }
  /** L'angle ajouté à un mur qui tourne : nul quand il arrive. */
  biais(o, t) { return o.spin ? Math.max(0, o.t - t) * o.spin : 0; }
  step(dt) {
    this.t += dt; const t = this.t; this.until(t + 4); this.score = t * 10 + this.stars * 3; const o = this.l[this.k], b = this.a + this.dir * TV * dt; if (o && t > o.t && t < o.t + o.dur && !o.open.includes(this.sect(b, o.N))) { if (!o.open.includes(this.sect(this.a, o.N))) { if (this.die()) return; this.a = b; } } else this.a = b;
    for (const e of this.its) if (Math.abs(e.t - t) < .07 && Math.abs(ecart(this.a, e.a)) < .5) this.take(e); while (this.its[0]?.t < t - 1) this.its.shift(); if (o && t >= o.t + o.dur) { this.k++; this.ev.push('pass'); }
  }
  /** Relâché par un choc : on se retrouve devant l'ouverture. */
  reset() { const o = this.l[this.k]; if (o) this.a = o.open[0] * TAU / o.N; }
  tap(d) { this.dir = d; } free() { this.dir = 0; }
  auto() {
    const t = this.t, o = this.l[this.k]; if (!o) return; const near = a => o.open.map(i => ecart(a, i * TAU / o.N)).reduce((m, d) => Math.abs(d) < Math.abs(m) ? d : m, 9); let d = near(this.a); if (o.t > t && this.wob > .25) { const e = this.its.find(e => !this.had.has(e) && e.t > t && e.t < o.t + .3); if (e) { const g = ecart(this.a, e.a); if (e.t < o.t ? Math.abs(g) / TV + .04 < e.t - t && Math.abs(near(e.a)) / TV + .12 < o.t - e.t : Math.abs(near(e.a)) < .2 && Math.abs(g) / TV + .1 < o.t - t) d = g; } }
    this.dir = Math.abs(d) < .1 ? 0 : Math.sign(d);
  }
  ou() { return this.nom(this.t); }
  etat() { return [this.a]; }
}
class Hexed extends Suivi {
  TOUR = 'Le tunnel s\'emballe';
  constructor(...a) { super(...a); this.held = []; }
  tourne(n) { const k = clamp((n - this.s.fou) / 4, 0, 1); return n * .5 + Math.sin(n * .43) * 1.6 + (this.demo ? 0 : Math.sin(k * Math.PI) ** 2 * 5); }
  place(s, t, n) { const a = s[0] + this.tourne(n); return [this.w / 2 + Math.cos(a) * TR, 50 + Math.sin(a) * TR]; }
  down(p) { this.held.push([p.id, p.x < this.g.W / 2 ? -1 : 1]); this.s.tap(this.held.at(-1)[1]); } up(p) { this.held = this.held.filter(e => e[0] !== p.id); this.s.dir = this.held.at(-1)?.[1] ?? 0; } cancel() { this.held = []; this.s.free(); }
  key(e) { if (e.key === 'ArrowLeft') this.s.dir = -1; if (e.key === 'ArrowRight') this.s.dir = 1; if (e.key === 'ArrowDown') this.s.dir = 0; }
  world(c, n, w) {
    const S = this.s, R = Math.hypot(w / 2, 50) + 6, A = this.tourne(n), v = lerp(38, 53, Math.min(1, n / 80)), pt = (r, i, N, x = 0) => { const a = A + x + (i - .5) * TAU / N; return [Math.cos(a) * r, Math.sin(a) * r]; }, wedge = (i, N, r0, r1, col, x = 0, k0 = 0, k1 = 1.006) => { c.fillStyle = col; c.beginPath(); const p = (r, q) => { const [ax, ay] = pt(r, i, N, x), [bx, by] = pt(r, i + 1, N, x); return [lerp(ax, bx, q), lerp(ay, by, q)]; }; c.moveTo(...p(r0, k0)); c.lineTo(...p(r1, k0)); c.lineTo(...p(r1, k1)); c.lineTo(...p(r0, k1)); c.fill(); };
    S.until(n + 4); const Z = S.Z[S.rang(n)], N = Z.N; if (!this.demo) this.say(S.rang(n), FIGURES[Z.z]); c.save(); c.translate(w / 2, 50); for (let i = 0; i < N; i++) wedge(i, N, 0, R * 1.6, i % 2 ? T.panel : N === 5 && !i ? T.bg : T.cell);
    for (const o of S.l) { const r = TR + (o.t - n) * v, e = o.dur * v; if (r > R || r + e < 8) continue; const x = S.biais(o, n), col = COL[o.c]; for (let i = 0; i < o.N; i++) { if (o.open.includes(i)) continue; if (i === o.clos) { const q = clamp((n - o.t + 1) / .45, 0, 1); if (q < 1) { c.globalAlpha = n % .2 < .1 ? .5 : .15; wedge(i, o.N, Math.max(8, r), r + e, col, x); c.globalAlpha = 1; } wedge(i, o.N, Math.max(8, r), r + e, col, x, 0, q / 2); wedge(i, o.N, Math.max(8, r), r + e, col, x, 1 - q / 2, 1.006); } else wedge(i, o.N, Math.max(8, r), r + e, col, x); } }
    for (const e of S.its) { const r = TR + (e.t - n) * v; if (r < R && r > 9 && !S.had.has(e) && !(this.demo && r < TR)) gift(c, e.k, Math.cos(e.a + A) * r, Math.sin(e.a + A) * r, 2.7, n); }
    const p = 8.5 + (n % .5 < .1 ? .8 : 0); for (const [q, col] of [[p, T.ink], [p - 1.6, T.panel]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < N; i++) c.lineTo(...pt(q, i, N)); c.fill(); } c.restore();
  }
  hero(c, s, id, a, n, t = n) { const [x, y] = this.place(s, t, n), z = a < 1 ? 2.2 : 3; c.save(); c.globalAlpha *= a; c.translate(x, y); if (id === this.g.id) this.halo(c, 0, 0, 4.4); c.rotate(s[0] + this.tourne(n)); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.moveTo(z, 0); c.lineTo(-z * .8, -z * .95); c.lineTo(-z * .8, z * .95); c.fill(); if (a === 1) { c.strokeStyle = T.ink; c.lineWidth = .6; c.stroke(); } c.restore(); }
}
export const tunnel = epreuve({
  id: 'tunnel', geste: 'Appuie sur un côté', calm: .7, name: 'Tunnel', rule: 'Tiens à gauche ou à droite pour tourner. Glisse-toi par l\'ouverture.',
  how: 'Les murs se referment sur le centre, l\'un après l\'autre, et tout tourne. Le doigt à gauche tourne d\'un côté, à droite de l\'autre. Toutes les sept secondes, une autre figure : colimaçon, carré, longs couloirs, murs qui tournent, portes qui se ferment. Une étoile oblige à un détour : trois points, et cinq étoiles affolent le tunnel de celui qui mène. À ta dernière vie, une bulle t\'est offerte.',
  art: L('M12 1.500L21 6.800V17.200L12 22.500L3 17.200V11', 'V', 2.8) + P('M12 8.500L15.200 10.300V13.700L12 15.500L8.800 13.700V10.300Z', 'K') + P('M5.500 5L9.500 5.500L7 9Z', 'R'), demo: film(Hexa, Hexed, { from: 9, zoom: 1 }),
}, Hexa, Hexed);

/* ---------- Averse ----------
 * Tout tombe. Le doigt déplace le bloc, où l'on veut dans la fenêtre. Le temps change toutes les sept secondes. */
const AW = 62;
const CIEL = { blocs: 'Blocs', barres: 'Barres à trou', cotes: 'Par les côtés', rideau: 'Rideau', balles: 'Balles', eclairs: 'Éclairs', etau: 'Étau' };
export class Rain extends Piste {
  constructor(seed) { super(seed, 5700, Object.keys(CIEL)); Object.assign(this, { l: [], its: [], x: AW / 2, y: 74, T: .8, j: 0, tirs: [] }); }
  /** Le mauvais tour : trois blocs tombent droit sur moi, l'un après l'autre. */
  recv() { for (const k of [.7, 1.25, 1.8]) this.tirs.push(this.t + k); }
  /** l : { t, k, … }, où boite(o, t) dit la place de chacun à chaque instant. */
  grow() {
    const r = this.r, z = this.Z.length ? this.zone() : 'blocs', a = this.T, hard = Math.min(1, a / 68), end = a + 6.6, v = lerp(30, 58, hard), put = (t, o) => this.l.push({ t, vx: 0, vy: 0, c: 1 + this.l.length % 7, ...o }); this.Z.push({ d: a, z }); let t = a, g = 3, n = 0;
    const bloc = (x, m = 1) => { const s = r.range(6, lerp(10, 15, hard)); put(t, { x: x ?? r.range(s / 2, AW - s / 2), y: -s, vy: v * r.range(.8, 1.25) * m, vx: r() < .3 ? r.range(-13, 13) : 0, w: s, h: s, life: 5 }); };
    if (z === 'etau') for (const e of [-1, 1]) put(a + .2, { k: 'mur', e, W: lerp(10, 14.5, hard), end: 6.4, life: 6.6 });
    while (t < end) {
      n++; if (z === 'blocs') { bloc(); t += lerp(.42, .15, hard) * r.range(.7, 1.3); }
      else if (z === 'barres') { const G = r.range(lerp(20, 16, hard), 20), x = r.range(8, AW - G - 8), A = r() < .25 + hard * .6 ? r.range(5, 11) : 0, o = r.range(1.6, 2.6), f = r() * 6; for (const [p, q] of [[-24, x], [x + G, AW + 24]]) put(t, { x: (p + q) / 2, y: -6, vy: v * .8, w: q - p, h: 5, c: 9, A, o, f, life: 5 }); t += lerp(1.4, .78, hard); if (r() < hard * .5) bloc(); }
      else if (z === 'cotes') { const e = r.pick([-1, 1]), s = r.range(6, 9), low = r() < .5; put(t, { x: e < 0 ? -9 : AW + 9, y: low ? r.range(56, 94) : r.range(10, 60), vx: -e * v * r.range(.7, 1.05), w: s * 1.9, h: s * .8, life: 4.5, side: 1 }); t += lerp(.5, .25, hard) * r.range(.7, 1.3); }
      else if (z === 'rideau') { const q = AW / 9; g = clamp(g + (r() < .72 ? r.pick([-1, 1]) : 0), 0, 6); for (const [i, k] of [[0, g], [g + 3, 9 - g - 3]]) if (k > 0) put(t, { x: (i + k / 2) * q, y: -5, vy: lerp(32, 44, hard), w: k * q, h: 6.2, k: 'rang', n: k, life: 4.5, c: 1 + n % 7 }); t += lerp(.62, .47, hard); }
      else if (z === 'balles') { const e = r.pick([-1, 1]), R = r.range(3.6, 5.4); put(t, { k: 'balle', x: e < 0 ? -6 : AW + 6, vx: -e * r.range(14, 24) * lerp(1, 1.35, hard), R, H: r.range(28, 74), P: r.range(1, 1.5), w: R * 1.8, h: R * 1.8, f: r() * .5, life: 5.5 }); t += lerp(.78, .42, hard) * r.range(.8, 1.2); }
      else if (z === 'eclairs') { const w = r.range(11, 16), x = r.range(w / 2, AW - w / 2); put(t, { k: 'eclair', x, w, h: 130, life: 1.5 }); if (r() < hard * .7) put(t + .06, { k: 'eclair', x: (x + r.range(20, 42)) % AW, w: 11, h: 130, life: 1.5 }); if (r() < .3) bloc(undefined, .8); t += lerp(.72, .47, hard) * r.range(.85, 1.2); }
      else { bloc(r.range(18, AW - 18), .85); t += lerp(.66, .4, hard) * r.range(.8, 1.2); }
    }
    for (let i = 0; i < 4; i++) { const g = this.lot(.85), x = this.o(), y = this.o(); if (g) this.its.push(Object.assign(g, { t: a + .7 + i * 1.55, x: z === 'etau' ? 22 + x * 18 : 7 + x * (AW - 14), y: 16 + y * 46 })); }
    this.T = t + .5;
  }
  until(t) { while (this.T < t) this.grow(); }
  /** [centre x, centre y, largeur, hauteur] à l'instant t, ou rien si c'est sans danger. */
  boite(o, t) {
    const d = t - o.t; if (d < 0 || d > o.life) return null; if (o.k === 'eclair') return d > .95 && d < 1.3 ? [o.x, 50, o.w, 130] : null; if (o.k === 'mur') { const W = o.W * clamp(Math.min(d, o.end - d) / .9, 0, 1); return [o.e < 0 ? W / 2 - 3 : AW - W / 2 + 3, 50, W + 6, 130]; }
    if (o.k === 'balle') { const u = (d / o.P + o.f) % 1; return [o.x + o.vx * d, 100 - o.R - 4 * o.H * u * (1 - u), o.w, o.h]; } return [o.x + o.vx * d + (o.A ? Math.sin(t * o.o + o.f) * o.A : 0), o.y + o.vy * d, o.w, o.h];
  }
  step(dt) {
    this.t += dt; const t = this.t; this.until(t + 1.7); this.score = t * 10 + this.stars * 3; const m = 2.6; let k = false; while (this.tirs[0] <= t) { this.tirs.shift(); this.l.push({ t, x: this.x, y: -8, vx: 0, vy: 82, w: 10, h: 10, c: this.de ?? 9, tir: 1, life: 1.5 }); this.ev.push(['tir']); }
    for (const o of this.l) { const b = this.boite(o, t); if (b && Math.abs(b[0] - this.x) < b[2] / 2 + m && Math.abs(b[1] - this.y) < b[3] / 2 + m) this.die(); if (o.k === 'eclair' && !o.vu && t - o.t > .95) { o.vu = 1; this.ev.push(['eclair']); } if (t - o.t > o.life) k = true; } if (k) this.l = this.l.filter(o => t - o.t <= o.life);
    for (const e of this.its) if (t > e.t && t < e.t + 3.2 && Math.hypot(e.x - this.x, e.y - this.y) < 6.4) this.take(e); while (this.its[0]?.t < t - 4) this.its.shift();
  }
  go(x, y) { this.x = clamp(x, 3.4, AW - 3.4); this.y = clamp(y, 4, 96); }
  /** Le pilote regarde 1,5 s devant lui, case par case, et remonte le temps depuis les cases sûres. */
  auto() {
    if (this.j++ % 6 === 0 || !this.to) {
      const G = 5, X0 = 3.5, NX = 12, NY = 18, N = NX * NY, K = 15, D = .1, busy = new Uint8Array(N * K), it = this.wob > .25 && this.its.find(e => !this.had.has(e) && this.t > e.t - .2 && this.t < e.t + 2.4); for (const o of this.l) for (let k = 0; k < K; k++) { const b = this.boite(o, this.t + k * D); if (!b) continue; const [x, y] = b, w = b[2] / 2 + 3.9 + (o.k === 'eclair' ? 0 : Math.abs(o.vx) * D + (o.A ? 1.6 : 0)), h = b[3] / 2 + 3.9 + (o.k === 'balle' ? 5 : o.vy * D); for (let i = Math.max(0, Math.ceil((x - w - X0) / G)); i < NX && X0 + i * G < x + w; i++) for (let j = Math.max(0, Math.ceil((y - h - 8) / G)); j < NY && 8 + j * G < y + h; j++) busy[k * N + j * NX + i] = 1; }
      let V = new Float32Array(N), W = new Float32Array(N); const like = it ? c => -Math.hypot(X0 + c % NX * G - it.x, 8 + (c / NX | 0) * G - it.y) * .07 : c => -Math.abs(c % NX - 5.5) * .06 - Math.abs((c / NX | 0) - 12) * .05, top = c => { let m = -1e9; const x = c % NX, y = c / NX | 0; for (let j = Math.max(0, y - 1); j <= Math.min(NY - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(NX - 1, x + 1); i++) m = Math.max(m, V[j * NX + i]); return m; };
      for (let k = K - 1; k > 0; k--) { for (let c = 0; c < N; c++) W[c] = like(c) + (busy[k * N + c] ? -60 : 0) + (k < K - 1 ? top(c) : 0); [V, W] = [W, V]; }
      const x = clamp(Math.round((this.x - X0) / G), 0, NX - 1), y = clamp(Math.round((this.y - 8) / G), 0, NY - 1); let m = -1e9; for (let j = Math.max(0, y - 1); j <= Math.min(NY - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(NX - 1, x + 1); i++) { const v = V[j * NX + i] - (busy[j * NX + i] ? 20 : 0); if (v > m + (i === x && j === y ? -.01 : .01)) { m = v; this.to = [X0 + i * G, 8 + j * G]; } }
    }
    const dx = this.to[0] - this.x, dy = this.to[1] - this.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, 1.05); this.go(this.x + dx / d * v, this.y + dy / d * v);
  }
  ou() { return this.nom(this.t); }
  etat() { return [this.x, this.y]; }
}
class Rainy extends Suivi {
  constructor(...a) { super(...a); this.wide = AW; }
  TOUR = 'Trois blocs pour toi';
  on(f, d) { if (d?.a) this.s.de = SLOT[f]; super.on(f, d); }
  fait(e) { if (e[0] === 'eclair') this.g.sfx('zap', { vol: .3, rate: 1.5 }); else if (e[0] === 'tir') this.g.sfx('drop', { vol: .5, rate: .8 }); }
  place(s) { return [s[0], s[1]]; }
  down(p) { if (!this.f) this.f = { id: p.id, x: p.x, y: p.y }; }
  move(p) { const f = this.f, s = this.s, k = 1.25 / this.u; if (f?.id !== p.id || s.dead) return; s.go(s.x + (p.x - f.x) * k, s.y + (p.y - f.y) * k); f.x = p.x; f.y = p.y; }
  up(p) { if (this.f?.id === p.id) this.f = null; } cancel() { this.f = null; }
  key(e) { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (d) this.s.go(this.s.x + d[0], this.s.y + d[1]); }
  world(c, n, w) {
    const S = this.s; S.until(n + 1); if (!this.demo) this.say(S.rang(n), CIEL[S.nom(n)]); for (let i = 0; i < 16; i++) box(c, (i * .618 % 1) * w, (i * 45.1 + n * (19 + i * 5 % 7 * 2.3)) % 118 - 16, 1.3, 9 + i % 3 * 2.5, .6, T.bg);
    for (const e of S.its) { const d = n - e.t; if (d < 0 || d > 3.2 || S.had.has(e)) continue; const k = Math.min(1, d * 5, (3.2 - d) * 2); if (d > 2.4 && n % .24 < .1) continue; gift(c, e.k, e.x, e.y, 3 * k, n); }
    for (const o of S.l) {
      if (n < o.t) continue; const d = n - o.t; if (o.k === 'eclair') { const x = o.x - o.w / 2; if (d < .95) { c.globalAlpha = .12 + .2 * (d / .95) + (d > .6 && n % .14 < .07 ? .16 : 0); c.fillStyle = COL[3]; c.fillRect(x, -2, o.w, 106); c.globalAlpha = 1; c.fillStyle = COL[3]; c.fillRect(x, -2, .9, 106); c.fillRect(x + o.w - .9, -2, .9, 106); } else if (d < 1.42) { const k = d < 1.3 ? 1 : (1.42 - d) / .12, q = o.w * k; box(c, o.x - q / 2, -2, q, 106, 1, COL[3]); box(c, o.x - q * .28, -2, q * .56, 106, 1, '#fff'); } continue; }
      const b = S.boite(o, n); if (!b || b[1] - b[3] / 2 > 104) continue; const [x, y, W, H] = b; if (o.k === 'mur') { box(c, x - W / 2, -3, W, 108, 1, T.ink); c.fillStyle = T.panel; const X = o.e < 0 ? x + W / 2 : x - W / 2; for (let i = 0; i < 13; i++) { c.beginPath(); c.moveTo(X, i * 8 + 1); c.lineTo(X + o.e * 3, i * 8 + 5); c.lineTo(X, i * 8 + 9); c.fill(); } } else if (o.k === 'balle') { dot(c, x, y, o.R, COL[o.c]); dot(c, x - o.R * .3, y - o.R * .35, o.R * .25, 'rgba(255,255,255,.55)'); box(c, x - o.R * .7, 98.6, o.R * 1.4, 1, .5, T.line); }
      else if (o.k === 'rang') for (let i = 0; i < o.n; i++) this.bl(c, x - W / 2 + i * AW / 9 + .25, y - 3.2, AW / 9 - .5, o.c); else if (o.w === o.h) { if (o.tir) { c.globalAlpha = .3; c.fillStyle = COL[o.c]; c.fillRect(x - 3.4, y - 26, 6.8, 26); c.globalAlpha = 1; } this.bl(c, x - W / 2, y - H / 2, W, o.c); } else box(c, x - W / 2, y - H / 2, W, H, 1.6, o.c === 9 ? T.ink : COL[o.c]);
    }
    if (S.tirs.length && !this.demo) { const col = COL[S.de ?? 9]; c.fillStyle = n % .2 < .1 ? col : T.ink; c.beginPath(); c.moveTo(S.x - 4, 2); c.lineTo(S.x + 4, 2); c.lineTo(S.x, 7); c.fill(); }
  }
  hero(c, s, id, a) { guy(this, c, s[0], s[1], 6.6, id, a); if (id === this.g.id) this.halo(c, s[0], s[1], 5.6); }
}
export const averse = epreuve({
  id: 'averse', geste: 'Glisse pour bouger', calm: 1.9, name: 'Averse', rule: 'Glisse le doigt n\'importe où pour bouger. Ne touche rien de ce qui tombe.',
  how: 'La même averse pour tous, et le temps change toutes les sept secondes : barres à trou, rideau, balles qui rebondissent, étau, éclairs annoncés par une bande jaune. Les étoiles restent trois secondes, souvent mal placées : trois points chacune, et cinq lâchent trois blocs droit sur celui qui mène. La bulle encaisse un choc, le cœur rend une vie, et une bulle t\'est offerte à ta dernière vie. Le dernier au sec gagne.',
  art: Q(2, 2, 6, 'B') + Q(13, 5, 7, 'Y') + Q(6.500, 10.5, 4.5, 'L') + Q(9, 17, 5.6, 'R', 1.4) + L('M4.500 11V14M16.500 15V18', 'G', 1.6),
  demo: [4, (c, t) => {
    for (const [x, y, s, k, v] of [[14, 0, 15, 3, 44], [42, -34, 12, 5, 40], [74, -12, 18, 2, 38], [30, -76, 17, 6, 46], [58, -92, 14, 7, 44], [88, -64, 13, 1, 42]]) { const Y = y + t * v; if (Y > -20 && Y < 116) block(c, x - s / 2, Y - s / 2, s, k); }
    const X = [[0, 72], [.5, 72], [1.3, 34], [1.6, 34], [2.2, 57], [3.1, 57], [3.6, 72], [4, 72]]; let i = 1; while (i < X.length - 1 && t > X[i][0]) i++; const k = ease.io(clamp((t - X[i - 1][0]) / (X[i][0] - X[i - 1][0]), 0, 1)); guy({ bl: block }, c, lerp(X[i - 1][1], X[i][1], k), 82, 13, 1);
  }],
}, Rain, Rainy);

/* ---------- Rebond ----------
 * On rebondit de plateforme en plateforme, le rouge monte. Tous les quinze sauts environ, un autre étage. */
const RW = 58, RG = 165, RV = 101, rise = pace(7, .5, 46), ETAGE = 175;
const ETAGES = { simple: 'Plateformes', mobile: 'Ça bouge', verre: 'Verre', ressort: 'Ressorts', vent: 'Vent de côté', bete: 'Hérissons', miette: 'Miettes' };
/** Un joueur hors de l'écran, au-dessus ou au-dessous : une flèche à sa couleur, et l'écart. */
export const fleche = (v, c, id, x, up, n, w) => { x = clamp(x, 5, w - 5); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.moveTo(x, up ? 1 : 99); c.lineTo(x - 2.4, up ? 4 : 96); c.lineTo(x + 2.4, up ? 4 : 96); c.fill(); const s = v.u; c.save(); c.scale(1 / s, 1 / s); text(c, String(Math.round(n)), x * s, (up ? 7 : 93) * s, 17, T.ink, { w: 800 }); c.restore(); };
export class Hop extends Piste {
  constructor(seed) { super(seed, 5800, Object.keys(ETAGES)); Object.assign(this, { l: [{ i: 0, y: 0, x: RW / 2, w: 60 }], bt: [], its: [], h: 0, x: RW / 2, y: 3, v: RV * .8, vx: 0, top: 0, bonus: 0, mince: -9, vol: -9, broke: new Set() }); }
  /** Le mauvais tour : les plateformes rétrécissent de moitié pendant cinq secondes. */
  recv() { this.mince = this.t + .3; }
  large(o, t = this.t) { return o.i && t > this.mince && t < this.mince + 5 ? Math.max(5, o.w * .52) : o.w; }
  /** l : les plateformes, k : boost, move, thin. bt : les hérissons. its : les cadeaux, k peut être « fusee ». */
  grow() {
    const r = this.r, z = this.Z.length ? this.zone() : 'simple', H = Math.min(1, this.h / 1150), a = this.h, end = a + ETAGE; this.Z.push({ d: a ? a + 5 : -99, z, s: r.pick([-1, 1]) }); let n = 0;
    const put = (y, x, w, x2) => { const o = { i: this.l.length, y, x, w, ...x2 }; this.l.push(o); return o; }, lot = (x, y, p = .5) => { const g = this.lot(p); if (g) this.its.push(Object.assign(g, { x, y })); }, bouge = x => { const m = Math.max(0, Math.min(x - 6, RW - 6 - x, r.range(7, 15))); return { k: 'move', f: r() * 6, m, s: r.range(1.1, 2) }; };
    while (this.h < end) {
      const o = this.l.at(-1), q = r(), b = r(), c = r(); n++; let x = r.range(7, RW - 7); if (Math.abs(x - o.x) > 33) x = o.x + Math.sign(x - o.x) * 33; let dy = lerp(11, 22, H) * r.range(.82, 1.12), w = lerp(15, 10.5, H), k = null;
      if (z === 'mobile' && q < .78) k = bouge(x); else if (z === 'verre' && q < .66) k = { k: 'thin' }; else if (z === 'miette') { w = 6.6; dy = Math.min(dy, 17); } else if (z === 'ressort' && n % 3 === 0) k = { k: 'boost' }; else if (z !== 'miette' && q > .93) k = { k: 'boost' }; else if (H > .35 && q < .18) k = bouge(x);
      this.h = o.y + dy; if (z === 'ressort' && o.k === 'boost') { this.h = o.y + 50; lot(clamp(o.x + (b - .5) * 30, 5, RW - 5), o.y + 30, .85); } put(this.h, x, w, k);
      if (z === 'bete' && n % 2) { const m = r.range(8, 20), X = clamp(RW / 2 + (b - .5) * 30, m + 5, RW - m - 5); this.bt.push({ i: this.bt.length, x: X, y: this.h + lerp(8, 12, c), m, f: r() * 6, s: r.range(.9, 1.6) }); }
      const X = (x + RW / 2 + (b - .5) * 12) % RW; if (c < .34 && n > 1) { put(this.h + 1, X, 9, { k: 'thin' }); lot(X, this.h + 13, 1); } else lot(clamp(x + (b - .5) * 34, 5, RW - 5), this.h + 11, .28);
    }
    this.l.sort((a, b) => a.y - b.y); if (this.Z.length % 2 === 0) { const o = this.l[this.l.length - 3 - r.int(3)], x = clamp(o.x + r.pick([-18, 18]), 5, RW - 5); this.its.push({ k: 'fusee', x, y: o.y + 13 }); this.its.sort((a, b) => a.y - b.y); }
  }
  until(y) { while (this.h < y) this.grow(); }
  px(o, t) { return o.k === 'move' || o.m && !o.w ? o.x + Math.sin(t * o.s + o.f) * o.m : o.x; }
  vent(t = this.t) { const Z = this.Z[this.rang(this.y)]; return Z?.z === 'vent' ? Z.s * (15 + 5 * Math.sin(t * 1.3)) : 0; }
  lava(t) { return rise.at(t) - 26; }
  loin(a, b) { const d = Math.abs(a - b); return Math.min(d, RW - d); }
  step(dt) {
    this.t += dt; const t = this.t; this.until(this.y + 130); const y0 = this.y, fly = t < this.vol; if (fly) { this.v = 118; this.y += this.v * dt; } else { this.v -= RG * dt; this.y += this.v * dt; } this.x = mod(this.x + (this.vx + this.vent()) * dt, RW);
    if (this.v < 0) for (const o of this.l) { if (o.y > y0) break; if (o.y < this.y || this.broke.has(o.i)) continue; if (this.loin(this.x, this.px(o, t)) > this.large(o) / 2 + 2.2) continue; this.y = o.y; this.v = o.k === 'boost' ? RV * 1.5 : RV; if (o.k === 'thin') { this.broke.add(o.i); this.snap = [o.i, t]; } this.ev.push(o.k === 'boost' ? 'boost' : 'hop'); break; }
    for (const o of this.bt) { if (o.y > this.y + 12) break; if (o.mort || o.y < this.y - 8 || fly) continue; if (this.loin(this.x, this.px(o, t)) > 5.6 || Math.abs(o.y - this.y - 3) > 5.8) continue; if (this.v < 0 && this.y > o.y - 1.2) { o.mort = t; this.v = RV * 1.2; this.bonus += 3; this.ev.push(['plouf', 0, o]); } else this.die(); }
    for (const e of this.its) { if (e.y > this.y + 12) break; if (Math.abs(e.y - this.y - 3) < 6.4 && this.loin(this.x, e.x) < 6.6 && !this.had.has(e)) { if (e.k === 'fusee') { this.had.add(e); this.vol = t + 1.15; this.ev.push(['fusee']); } else this.take(e); } } while (this.its[0]?.y < this.y - 200) this.its.shift(); while (this.bt[0]?.y < this.y - 200) this.bt.shift();
    this.top = Math.max(this.top, this.y); this.score = this.top / 5 + this.bonus + this.stars * 3; if (this.y < Math.max(this.lava(t), this.top - 78)) { if (!this.dead && !this.die()) this.reset(); }
  }
  reset() { const y = Math.max(this.lava(this.t) + 34, this.top - 40), o = this.l.find(o => o.y > y && !o.k && !this.bt.some(b => Math.abs(b.y - o.y - 14) < 20)) ?? this.l.at(-1); this.x = o.x; this.y = o.y + 1; this.v = RV; this.top = Math.min(this.top, this.y + 30); }
  drift() { this.vx = 46 * Math.sin(this.t * 3 + this.wob * 9); }
  /** Vise la plus haute plateforme encore à portée, sans hérisson sur la route. */
  auto() {
    let b = null; const W = this.vent(); for (const o of this.l) { if (o.y > this.y + 78) break; if (this.broke.has(o.i) || o.y < this.y - 60) continue; const d = this.v * this.v - 2 * RG * (o.y - this.y); if (d < 0) continue; const e = (this.v + Math.sqrt(d)) / RG; if (e < .02) continue; let dx = this.px(o, this.t + e) - this.x - W * e; if (dx > RW / 2) dx -= RW; if (dx < -RW / 2) dx += RW; dx += Math.sin(this.t * .9 + this.wob * 9) * 3 * this.wob; let n = o.y + (o.k === 'boost' ? 24 : 0); if (this.wob > .35 && this.its.some(g => !this.had.has(g) && Math.abs(g.y - o.y - 12) < 9 && this.loin(g.x, o.x) < (g.k === 'fusee' ? 22 : 9))) n += 16; if (this.bt.some(q => !q.mort && Math.abs(q.y - o.y) < 15 && this.loin(this.px(q, this.t + e), this.px(o, this.t + e)) < 11)) n -= 40; if (Math.abs(dx) < 62 * e + 3 && (!b || n > b.n)) b = { n, dx, e }; }
    this.vx = b ? clamp(b.dx / Math.max(.04, b.e * .8), -78, 78) : 0; if (this.v > 0) for (const q of this.bt) if (!q.mort && q.y > this.y && q.y < this.y + 24) { const X = this.px(q, this.t + .15); if (this.loin(X, this.x) < 10) this.vx = mod(this.x - X, RW) < RW / 2 ? 78 : -78; }
  }
  ou() { return this.nom(this.y); }
  etat() { return [this.x, this.y, this.v]; }
}
class Hopper extends Suivi {
  constructor(...a) { super(...a); this.wide = RW; }
  TOUR = 'Plateformes rétrécies';
  suit(a) { this.vu = a[1]; }
  cam(n) { const s = this.s, k = s.dead && !this.demo && this.vu ? this.vu + 8 : s.top; return this.eye = this.demo ? this.eye : lerp(this.eye ?? 0, Math.max(k - 52, s.lava(n) - 2), .12); }
  place(s, t, n) { return [s[0], 93 - (s[1] - (this.eye ?? 0))]; }
  down(p) { if (!this.f) this.f = { id: p.id, x: p.x }; } up(p) { if (this.f?.id === p.id) this.f = null; } cancel() { this.f = null; }
  move(p) { const f = this.f, s = this.s; if (f?.id !== p.id) return; s.x = mod(s.x + (p.x - f.x) * 1.3 / this.u, RW); if (p.x !== f.x) this.face = p.x < f.x ? -1 : 1; f.x = p.x; }
  key(e) { this.s.vx = e.key === 'ArrowLeft' ? -55 : e.key === 'ArrowRight' ? 55 : 0; }
  ev(e) { const g = this.g; if (e === 'hop') { g.sfx('drop', { vol: .4, rate: 1.25 }); g.buzz('tick'); } else if (e === 'boost') { g.sfx('swish', { rate: 1.2 }); g.note(7); g.buzz('click'); } else super.ev(e); }
  fait(e, p) { const g = this.g; if (e[0] === 'plouf') { g.sfx('pop', { rate: .8 }); g.buzz('heavy'); g.fx.burst(p.x, p.y + 14, 6, 12, 240, 8); g.gain(3, p.x, p.y - 20); } else if (e[0] === 'fusee') { g.sfx('swish', { rate: .7 }); g.sfx('go', { vol: .5, rate: 1.3 }); g.buzz('heavy'); g.fx.burst(p.x, p.y + 14, 7, 14, 260, 9); } }
  world(c, n) {
    const e = this.cam(n), S = this.s, Y = y => 96 - (y - e); S.until(e + 130); const zi = this.zi = Math.max(this.zi ?? 0, S.rang(S.dead ? this.vu ?? S.y : S.y)); if (!this.demo) this.say(zi, ETAGES[S.Z[zi].z]); for (let i = Math.floor(e * .4 / 24) - 1; 96 - (i * 24 - e * .4) > -24; i++) box(c, 6 + ((i * 7919 % 5) + 5) % 5 * 9, 96 - (i * 24 - e * .4), 13, 13, 2.2, T.bg);
    S.Z.forEach((o, i) => { if (o.z !== 'vent') return; const a = Y(o.d), b = Y((S.Z[i + 1]?.d ?? 1e6)); if (a < 0 || b > 100) return; c.save(); c.beginPath(); c.rect(0, Math.max(b, -2), RW, Math.min(a, 102) - Math.max(b, -2)); c.clip(); c.globalAlpha = .5; c.strokeStyle = T.dark ? '#9FB6E8' : COL[2]; c.lineWidth = .9; c.lineCap = 'round'; for (let j = 0; j < 14; j++) { const x = mod(j * 23 + n * o.s * 34, RW + 16) - 8, y = Y(Math.floor(e / 98 + j / 14) * 98 + j * 7) % 110; c.beginPath(); c.moveTo(x - o.s * 5, y); c.lineTo(x, y); c.lineTo(x - o.s * 1.6, y - 1.4); c.stroke(); } c.restore(); });
    for (const o of S.l) {
      const y = Y(o.y), cut = S.broke.has(o.i) && !this.demo; if (y > 104 || y < -8 || cut && S.snap[0] !== o.i) continue; const x = S.px(o, n), k = cut ? 1 - (n - S.snap[1]) / .3 : 1, z = S.large(o, n); if (k <= 0) continue; c.globalAlpha = Math.min(1, k); const col = o.k === 'boost' ? COL[7] : o.k === 'move' ? COL[5] : o.k === 'thin' ? T.line : T.ink;
      for (const w of [0, -RW, RW]) if (x + w > -o.w && x + w < RW + o.w) { if (o.k === 'thin') for (const q of [0, 1, 2]) box(c, x + w - z / 2 + q * (z + .9) / 3, y + (1 - k) * (8 + q * 5), z / 3 - .6, 3, .9, col); else box(c, x + w - z / 2, y + (1 - k) * 12, z, 3, 1.5, col); if (o.k === 'boost') { c.strokeStyle = COL[7]; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(x + w + (i % 2 ? 2.2 : -2.2), y - i * .9); c.stroke(); } } c.globalAlpha = 1;
    }
    for (const o of S.bt) { const y = Y(o.y) - 3; if (y > 106 || y < -8 || o.mort && !this.demo && n - o.mort > .25) continue; const x = S.px(o, n), f = Math.cos(n * o.s + o.f) < 0 ? -1 : 1, q = o.mort && !this.demo ? 1 - (n - o.mort) / .25 : 1; c.save(); c.translate(x, y + (1 - q) * 3); c.scale(f, q); c.fillStyle = COL[6]; c.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI + i * Math.PI / 12, R = i % 2 ? 5.6 : 3.8; c.lineTo(Math.cos(a) * R, 1.4 + Math.sin(a) * R); } c.lineTo(3.8, 2.8); c.lineTo(-3.8, 2.8); c.fill(); dot(c, 2.6, .8, 1.1, '#fff'); dot(c, 2.9, .9, .55, '#16181D'); dot(c, 4.6, 2, .7, '#16181D'); c.restore(); }
    for (const o of S.its) { const y = Y(o.y) - 3; if (y > 106 || y < -8 || S.had.has(o)) continue; if (o.k !== 'fusee') { gift(c, o.k, o.x, y, 2.9, n); continue; } c.save(); c.translate(o.x, y + Math.sin(n * 4) * .5); c.rotate(.35); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(3, -2, 2.2, 3); c.lineTo(-2.2, 3); c.quadraticCurveTo(-3, -2, 0, -5); c.fill(); c.fillStyle = COL[7]; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 2.1, .6); c.lineTo(q * 4, 4); c.lineTo(q * 1.6, 3); c.fill(); } dot(c, 0, -1, 1.1, '#fff'); c.restore(); }
    const l = Y(S.lava(n)); if (l < 104) { c.fillStyle = COL[1]; c.beginPath(); c.moveTo(-1, 102); for (let x = -1; x <= RW + 3; x += 3) c.lineTo(x, l + Math.sin(x * .5 + n * 4) * .9); c.lineTo(RW + 3, 102); c.fill(); }
  }
  /** Ceux qui sont hors de l'écran : une flèche au bord, et de combien ils sont plus haut ou plus bas. */
  front(c, n) { super.front(c, n); if (this.demo) return; const me = this.s.dead ? this.vu ?? 0 : this.s.y; this.gh.each((id, a) => { const y = this.place(a.slice(1), a[0], n)[1]; if (y < -2 || y > 102) fleche(this, c, id, a[1], y < 0, Math.abs(a[2] - me) / 5, RW); }); }
  hero(c, s, id, a, n, t = n) { const [x, y] = this.place(s, t, n), k = clamp(1 - s[2] / 500, .8, 1.14), me = id === this.g.id, fly = s[2] > 112; for (const w of [0, -RW, RW]) if (x + w > -6 && x + w < RW + 6) { c.save(); c.translate(x + w, y); if (fly) { c.globalAlpha *= a; c.fillStyle = COL[3]; c.beginPath(); c.moveTo(-2, 3); c.lineTo(0, 9 + Math.sin(n * 60) * 1.6); c.lineTo(2, 3); c.fill(); c.globalAlpha /= a; } c.scale(k, 2 - k); guy(this, c, 0, 0, 6.6, id, a, 0, (me && this.face) || 1); if (me) this.halo(c, 0, 0, 5.6); c.restore(); } }
}
export const rebond = epreuve({
  id: 'rebond', geste: 'Glisse pour viser', calm: .5, name: 'Rebond', rule: 'Glisse le doigt pour viser la plateforme suivante. Le rouge monte.',
  how: 'Ton bloc rebondit tout seul, tu le diriges en glissant. Sors par un côté, tu reviens par l\'autre. Chaque étage change : verre qui casse, vent de côté, miettes, ressorts, hérissons sur lesquels il faut retomber. Les étoiles valent trois points, une fusée t\'envoie très haut. Cinq étoiles rétrécissent les plateformes de celui qui mène. À ta dernière vie, une bulle t\'est offerte. Le rouge monte de plus en plus vite.',
  art: Q(8.5, 3, 7.5, 'R', 1.5) + L('M12 14V16M8 13.500L7 15.500M16 13.500L17 15.500', 'G', 1.6) + L('M3 21H10M14 18.500H21', 'K', 2.8), demo: film(Hop, Hopper, { from: 3, wide: RW, secs: 4 }),
}, Hop, Hopper);
