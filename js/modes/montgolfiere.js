// La montgolfière : la hauteur du ballon, c'est son poids. On jette des sacs jusqu'à passer pile dans le trou.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { q as Q, o as O, p as P } from '../core/art.js';

const H = 150, SECS = 75, LATE = SECS - 15, BX = 25, SKY = 116, RACK = 133, STEP = 5.1, GAP = 24.5, THICK = 15, NEXT = 46, GAS = 3.4, hyp = Math.hypot, high = w => 17 + w * STEP, MAX = 17;
class Balloon extends Play {
  constructor(seed) { super(seed, 7861); this.H = H; this.no = 0; this.walls = []; this.bags = []; this.gone = []; this.y = high(9); this.gas = false; this.crows = 0; this.stage(); }
  get sum() { return this.bags.reduce((a, b) => a + b.v, 0); }
  /** Une étape : un chargement et un mur, ou deux murs à la suite. Il y a toujours un moyen de passer, le même pour tous. */
  stage() {
    const { r } = this, k = this.no++, two = k > 3 && r() < .36, n = k < 2 ? 3 : Math.min(6, 4 + (r() < .5) + (two || k > 9 && r() < .5)), late = this.t > LATE; let v = [], A = 0, B = 0, C = 0; const windy = r() < .3, side = r() < .5 ? -1 : 1, lure = r() < .55;
    for (let i = 0; i < 80; i++) { v = Array.from({ length: n }, () => 1 + r.int(k < 2 ? 5 : 6)); const all = v.reduce((a, b) => a + b, 0), drop = 1 + r.int(two ? 2 : Math.min(3, n - 1)), keep = v.slice(drop); A = keep.reduce((a, b) => a + b, 0); B = two ? keep.slice(1 + r.int(Math.max(1, keep.length - 2))).reduce((a, b) => a + b, 0) : 0; if (all > MAX || A < 2 || two && (B < 2 || A - B < 2)) continue; if (two || !lure || k < 2) { C = 0; break; } const s = new Set(); for (let m = 1; m < (1 << n) - 1; m++) { let q = 0; for (let j = 0; j < n; j++) if (m >> j & 1) q += v[j]; if (Math.abs(q - A) > 5 && q > 1) s.add(q); } C = s.size ? r.pick([...s]) : 0; if (C) break; }
    if (v.reduce((a, b) => a + b, 0) > MAX || A < 2) { v = [3, 2, 4]; A = 6; B = C = 0; } r.shuffle(v); const x = 104, hole = (w, gold) => ({ w, gold: gold || late }); this.walls = [...this.walls, { x, holes: C ? [hole(A), hole(C, true)] : [hole(A)] }]; if (two && B) this.walls.push({ x: x + NEXT, holes: [hole(B, true)] });
    // Le vent : le trou monte ou descend d'un cran en route, une flèche le dit
    if (windy && k > 5 && !two && !C && A + side > 1 && A + side < v.reduce((a, b) => a + b, 0)) { const h = this.walls.at(-1).holes[0], s = new Set([0]); for (const b of v) for (const q of [...s]) s.add(q + b); if (s.has(A + side)) { h.wind = side; h.gold = true; } }
    this.bags = v.map((v, i) => ({ v, id: k * 10 + i, t: this.t + i * .05 })); this.k = k; this.plan = null; this.v = 80 / lerp(7.4, 4.6, clamp(k / 14, 0, 1)); this.at = this.t;
  }
  /** Les murs encore devant. */
  get next() { return this.walls.filter(w => !w.ok && !w.hit); }
  recv() { if (this.bags.length > 6 || this.sum + 1 > MAX) return; this.bags.push({ v: this.sum + 2 > MAX ? 1 : 1 + this.rb.int(2), crow: true, id: 9000 + this.crows++, t: this.t }); this.plan = null; this.ev.push(['say', 'Un corbeau !', 50, 70], ['sfx', 'bad', { vol: .4, rate: 1.5 }]); }
  /** Le i-ème sac du plateau. */
  place(i, n = this.bags.length) { const w = Math.min(16.5, 97 / n); return [50 + (i - (n - 1) / 2) * w, RACK]; }
  toss(b, dx = 0) { const i = this.bags.indexOf(b); if (i < 0) return; this.bags.splice(i, 1); this.gone.push({ ...b, x: BX, y: this.y + 8, vx: 8 + dx * 26, t: this.t }); this.ev.push(['sfx', b.crow ? 'pop' : 'drop', { vol: .5, rate: 1.3 - b.v * .08 }, 'click'], ['sfx', 'swish', { vol: .25, rate: 1.4 }]); }
  down(x, y, id) { if (y > SKY) { const n = this.bags.length; let k = -1, d = 11; for (let i = 0; i < n; i++) { const [X, Y] = this.place(i), e = hyp((X - x) * 1.1, (Y - y) * .7); if (e < d) { d = e; k = i; } } if (k >= 0) this.toss(this.bags[k]); return; } this.pen = id; this.gas = true; this.ev.push(['sfx', 'splash', { vol: .15, rate: .5 }, 'tick']); }
  up(x, y, id, off) { if (this.pen === id || off) { this.pen = null; this.gas = false; } }
  pass(w, h) {
    this.combo++; const v = (h.gold ? 5 : 2) + Math.min(3, this.combo >> 1); this.add(v, BX + 12, this.y - 14); w.ok = this.t; this.ev.push(['note', 3 + Math.min(9, this.combo), .8], ['note', 7 + Math.min(9, this.combo), .5], ['sfx', 'done', { vol: .35 }, 'heavy'], ['burst', h.gold ? 3 : 0, BX, this.y, 8, 200, 7]); if (this.combo % 4 === 0) this.ev.push(['send', 1], ['say', 'Un corbeau pour les autres', 50, 40]);
  }
  bump(w) { w.hit = this.t; this.combo = 0; this.ev.push(['burst', 8, BX + 8, this.y, 18, 330, 10], ['sfx', 'crash', { vol: .6 }, 'fall'], ['shake', 9], ['say', this.sum > 0 ? `${this.sum}, raté` : 'À vide', BX + 16, this.y - 14, 1]); this.slow = this.t + 1; }
  step(dt) {
    const t = this.t += dt; if (t > LATE && !this.rush) { this.rush = t; for (const w of this.walls) for (const h of w.holes) h.gold = true; this.ev.push(['say', 'Que des trous dorés', 50, 34, 1], ['sfx', 'go', { vol: .5 }, 'heavy']); } const past = this.walls.some(w => (w.ok || w.hit) && w.x + THICK > BX - 7); if (!past) this.heavy = this.sum; else this.heavy = Math.min(this.heavy ?? 19, this.sum); const to = high(clamp(this.heavy, 0, 19)) + Math.sin(t * 2.2) * .5; // Un nouveau chargement ne pèse qu'une fois le mur derrière
    this.y += (to - this.y) * Math.min(1, dt * 9); const v = this.v * (t < (this.slow ?? 0) ? .25 : this.gas ? GAS : 1) * clamp((t - this.at) * 3, 0, 1); this.speed = v;
    for (const w of this.walls) { const was = w.x; w.x -= v * dt; for (const h of w.holes) if (h.wind && !h.blown && w.x < 72) { h.blown = t; h.w += h.wind; this.plan = null; this.ev.push(['sfx', 'swish', { vol: .5, rate: .6 }]); } if (was > BX + 9 && w.x <= BX + 9) { const h = w.holes.find(h => h.w === this.sum); h ? this.pass(w, h) : this.bump(w); } } this.walls = this.walls.filter(w => w.x > -THICK - 4); if (!this.next.length && !(this.walls.at(-1)?.x > BX + 2)) this.stage(); this.gone = this.gone.filter(b => t - b.t < 1.4);
  }
  /** Quels sacs jeter, le moins possible, pour peser w. */
  best(w) { const l = this.bags, n = l.length; let best = null, over = this.sum - w; if (over < 0) return null; for (let m = 0; m < 1 << n; m++) { let s = 0, o = []; for (let i = 0; i < n; i++) if (m >> i & 1) { s += l[i].v; o.push(l[i]); } if (s === over && (!best || o.length < best.length)) best = o; } return best; }
  auto() {
    const { t, lv, rb } = this, l0 = this.next, w = l0[0]; if (!w) { this.gas = false; return; } if (this.plan?.w !== w) { this.plan = { w, l: null }; this.wt = t + (.35 + this.bags.length * lerp(.5, .16, lv)) * (.7 + rb() * .8); this.gas = false; return; } if (t < this.wt) return;
    if (!this.plan.l) { const hs = w.holes.map(h => ({ h, l: this.best(h.w) })).filter(e => e.l).sort((a, b) => (b.h.gold ? 1 : 0) - (a.h.gold ? 1 : 0)); this.plan.l = hs.length ? [...hs[lv < .4 && hs.length > 1 ? 1 : 0].l] : []; if (rb() > .78 + lv * .22 && this.bags.length) this.plan.l[0] = rb.pick(this.bags); const two = l0[1]; if (two && hs[0]) { // Deux murs : il faut que le reste serve encore
        for (let i = 0; i < 40; i++) { const o = this.r2 ??= rb, l = [...this.bags]; o.shuffle(l); const cut = []; let s = this.sum; while (s > w.holes[0].w) { const b = l.pop(); s -= b.v; cut.push(b); } if (s !== w.holes[0].w) continue; let ok = false; for (let m = 0; m < 1 << l.length; m++) { let q = 0; for (let j = 0; j < l.length; j++) if (m >> j & 1) q += l[j].v; if (q === two.holes[0].w) ok = true; } if (ok) { if (rb() < lv + .25) this.plan.l = cut; break; } } } }
    const b = this.plan.l.shift(); if (b) { this.toss(b, rb()); this.wt = t + lerp(.5, .2, lv); return; } this.gas = lv > .35 && !w.holes.some(h => h.wind && !h.blown) && w.holes.some(h => h.w === this.sum);
  }
  look() { return [BX, this.y, 9, 1, ...this.walls.flatMap(w => w.holes.flatMap(h => [w.x + THICK / 2, high(h.w), 8, h.gold ? 3 : 8])), ...this.bags.flatMap((b, i) => [...this.place(i), 6, b.crow ? 9 : 7])]; }
}
/** Un sac de sable, plus gros quand il pèse plus. */
const bag = (c, x, y, s, v, a = 0, k = 1) => { const z = s * (.72 + v * .05) * k, D = T.dark, col = D ? '#C79A5E' : '#C58F4C', low = shade(col, -.3); c.save(); c.translate(x, y); c.rotate(a); box(c, -z * .2, -z * .66, z * .4, z * .28, z * .08, low); box(c, -z / 2, -z * .42 + z * .06, z, z * .92, z * .28, low); box(c, -z / 2, -z * .42, z, z * .9, z * .28, col); box(c, -z * .27, -z * .47, z * .54, z * .1, z * .05, '#7A5233'); text(c, String(v), 0, z * .06, s * .56 * k, '#2A1A08', { w: 800 }); c.restore(); };
const crow = (c, x, y, s, v, t, k = 1) => { const z = s * k, f = Math.sin(t * 9) * z * .05, body = T.dark ? '#5B626E' : '#2B2F37'; c.save(); c.translate(x, y + f); c.fillStyle = COL[7]; c.beginPath(); c.moveTo(z * .3, -z * .3); c.lineTo(z * .62, -z * .2); c.lineTo(z * .3, -z * .08); c.fill(); box(c, -z * .42, -z * .1, z * .84, z * .56, z * .24, body); dot(c, z * .12, -z * .22, z * .27, body); dot(c, z * .2, -z * .26, z * .085, '#fff'); dot(c, z * .22, -z * .26, z * .04, '#16181D'); text(c, String(v), -z * .06, z * .2, z * .46, '#fff', { w: 800 }); c.restore(); };
class BalloonView extends Stand {
  world(c, s) {
    const t = s.t, D = T.dark, me = SLOT[this.g.id], col = COL[me], sky = D ? '#1D222A' : '#DCE3EA', cloud = D ? '#272D37' : '#EDF1F5'; if (this.demo) { c.beginPath(); c.rect(0, 0, 100, H); c.clip(); } c.fillStyle = sky; c.fillRect(0, 0, 100, SKY); this.far = (this.far ?? 0) + (s.speed ?? 0) * (this.demo ? .016 : Math.min(.05, t - (this.wasT ?? t))); this.wasT = t;
    for (let i = 0; i < 6; i++) { const w = 20 + i * 7 % 13, x = ((i * 47 - this.far * (.25 + i % 3 * .08)) % 140 + 140) % 140 - 25, y = 12 + i * 41 % 92; box(c, x, y, w, 6, 3, cloud); box(c, x + 4, y - 4, w * .5, 7, 3, cloud); }
    if (s.gas && !s.out) { c.strokeStyle = D ? '#3A424F' : '#fff'; c.lineWidth = 1; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = ((i * 31 - this.far * 1.6) % 120 + 120) % 120 - 10; c.beginPath(); c.moveTo(x, 10 + i * 15); c.lineTo(x + 13, 10 + i * 15); c.stroke(); } }
    // Les murs, et le poids qu'il faut pour passer dans chaque trou
    for (const w of s.walls) {
      const age = w.hit ? t - w.hit : 0, wall = D ? '#4A5260' : '#A3ABB8', dark = shade(wall, -.22), sh = age && age < .4 ? Math.sin(t * 70) * (1 - age / .4) * 1.4 : 0, rows = 12, hs = w.holes.map(h => ({ ...h, y: high(h.blown ? h.w - h.wind * (1 - ease.io(clamp((t - h.blown) / .5, 0, 1))) : h.w) })); c.save(); c.translate(w.x + sh, 0); c.save(); c.beginPath(); c.rect(-2, 0, THICK + 4, SKY); for (const h of hs) c.roundRect(-3, h.y - GAP / 2, THICK + 6, GAP, 2); c.clip('evenodd'); for (let i = 0; i < rows; i++) { const y = i * SKY / rows, q = SKY / rows; box(c, 0, y, THICK, q - .7, 1.2, dark); const j = i % 2 ? .38 : .62; box(c, 0, y, THICK * j - .4, q - 1.6, 1.2, wall); box(c, THICK * j + .4, y, THICK * (1 - j) - .4, q - 1.6, 1.2, wall); } c.restore();
      for (const h of hs) { const near = s.sum === h.w && !w.ok && !w.hit, edge = h.gold ? '#E4AF33' : D ? '#8E97A5' : '#5C6470'; for (const y of [h.y - GAP / 2 - 2.2, h.y + GAP / 2]) box(c, -1.4, y, THICK + 2.8, 2.2, .8, near ? '#8DB52B' : edge); if (!w.ok) { text(c, String(h.w), THICK / 2, h.y + .4, 11.5, near ? '#8DB52B' : h.gold ? (D ? '#E4AF33' : '#9A6A00') : T.ink, { w: 800 }); if (h.wind && !h.blown) { const u = Math.sin(t * 8) * .9 * h.wind, Y = h.y + h.wind * 9 + u; c.strokeStyle = COL[1]; c.lineWidth = 1.7; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(THICK / 2 - 3, Y - h.wind * 1.5); c.lineTo(THICK / 2, Y + h.wind * 1.2); c.lineTo(THICK / 2 + 3, Y - h.wind * 1.5); c.stroke(); } } } c.restore();
    }
    // Un second mur, encore loin : son nombre est annoncé en haut
    const far = s.next[1]; if (far && far.x > 92) { const h = far.holes[0], k = ease.back(clamp((t - s.at) / .3, 0, 1)); c.save(); c.translate(83, 9); c.scale(k, k); box(c, -15, -6, 30, 12, 3.6, T.ink); text(c, `puis ${h.w}`, 0, .5, 7.4, T.bg, { w: 800 }); c.restore(); }
    // Le ballon, son poids dessus, la nacelle et ses sacs
    const hurt = t < (s.slow ?? 0), a = (hurt ? Math.sin(t * 24) * .2 : (high(s.heavy ?? s.sum) - s.y) * .018) + (s.gas ? .09 : 0), z = hurt ? .92 : 1; c.save(); c.translate(BX, s.y - 1.5); c.rotate(a); c.scale(1 / z, z); if (s.gas) { c.fillStyle = COL[7]; const f = 4 + Math.sin(t * 60) * 1.2; c.beginPath(); c.moveTo(-1.6, 9.6); c.lineTo(0, 9.6 - f); c.lineTo(1.6, 9.6); c.fill(); } c.strokeStyle = '#7A5233'; c.lineWidth = .6; c.beginPath(); c.moveTo(-5, 4); c.lineTo(-2.6, 9.5); c.moveTo(5, 4); c.lineTo(2.6, 9.5); c.stroke(); dot(c, 0, -1.4, 8.8, shade(col, -.25)); dot(c, 0, -2, 8.8, col); c.save(); c.beginPath(); c.arc(0, -2, 8.8, 0, 7); c.clip(); for (const x of [-9.4, 5.6]) box(c, x, -12, 3.8, 20, 0, shade(col, -.16)); c.restore(); box(c, -3.6, 9, 7.2, 4.2, 1.1, '#8A5A33'); box(c, -4, 8.6, 8, 1.6, .8, '#B07B48'); text(c, String(s.sum), 0, -1.6, 9.2, me === 3 || me === 4 ? '#16181D' : '#fff', { w: 800 }); c.restore();
    for (const b of s.gone) { const u = t - b.t, x = b.x + b.vx * u, y = b.y + 130 * u * u - 14 * u; if (y > SKY + 8) continue; b.crow ? crow(c, BX + 40 * u, b.y - 60 * u, 11, b.v, t * 3) : bag(c, x, y, 10, b.v, u * 6); }
    // Le plateau : les sacs à bord
    box(c, 0, SKY, 100, H - SKY, 0, T.panel); box(c, 0, SKY, 100, 1.4, 0, D ? '#2E333C' : '#CDD3DB'); s.bags.forEach((b, i) => { const [x, y] = s.place(i), k = ease.back(clamp((t - b.t) / .25, 0, 1)); b.sx = b.sx === undefined || this.demo ? x : b.sx + (x - b.sx) * .3; if (k > 0) b.crow ? crow(c, b.sx, y, 14, b.v, t, k) : bag(c, b.sx, y, 14.5, b.v, 0, k); });
  }
  after(c, t) { const g = this.g; if (g.live() && t > .3 && t < 9 && !this.s.score) { const p = this.px(50, 146); text(c, `Jette des sacs pour peser ${this.s.next[0]?.holes[0].w ?? ''}`, p.x, p.y, 17, T.ink, { w: 700, max: g.W - 40 }); } }
}
export const montgolfiere = stand({
  id: 'montgolfiere', name: 'La montgolfière', cat: 'calcul', secs: SECS, trio: true, rule: 'Jette des sacs : ton ballon doit peser juste le nombre du trou.',
  how: 'Plus tu es lourd, plus tu voles bas. Touche un sac pour le jeter, il ne revient pas. Reste appuyé sur le ciel pour mettre les gaz quand tu es prêt. Un trou vaut deux points, un trou doré cinq, et une série ajoute jusqu\'à trois points. Deux murs se suivent parfois : garde de quoi peser les deux nombres. Une flèche rouge annonce un trou qui va monter ou descendre d\'un cran. Quatre trous de suite envoient un corbeau se poser chez un autre.',
  art: O(12, 9, 7.6, 'R') + Q(9, 18.500, 6, 'O', 1.4) + P('M8.200 15.500L10 18.500H14L15.800 15.500Z', 'G') + O(12, 9, 2.6, 'W'),
  demo: booth(Balloon, BalloonView, { seed: 3, from: 1, secs: 11, top: 0, zoom: .667, left: -25 }),
}, Balloon, BalloonView);
export { Balloon };
