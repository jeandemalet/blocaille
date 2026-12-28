// Le coup de la nappe : on tire la nappe d'un coup sec, et tout doit rester debout.
// Plus c'est lent, plus ça frotte. Ce qui tombe d'un côté de la table arrive sur la table du voisin de ce côté.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text, rrect } from '../core/stand.js';
import { Corps, Monde } from '../core/corps.js';
import { ease } from '../core/util.js';
import { line, eyes, badge } from '../core/mini.js';
import { block, shade } from '../core/theme.js';
import { q as Q, o as O, l as L, p as P } from '../core/art.js';

const H = 106, U = 7.4, W = 5.2, TY = 69, FLOOR = 100, G = 14, STEP = 1 / 120, THICK = .04, TOPV = 72, LAST = 15;
/** Ce qu'on met sur la table : demi-largeur, demi-hauteur, poids, points. */
const SET = { verre: [.42, .6, .8, 1], assiette: [1, .12, 1, 1], bouteille: [.33, 1.18, .9, 3], bougie: [.25, .88, .8, 2], vase: [.52, .95, .8, 2], gateau: [1.1, .6, 1.6, 3], plat: [1.85, .1, .7, 0], or: [.46, .76, 1, 8], chat: [1.15, .56, 1.3, 6] }, KEYS = Object.keys(SET);
/** Les nappes : ce qu'elles accrochent, et leurs deux couleurs. */
const CLOTH = { coton: [.62, 1, 0], soie: [.4, 5, 5], laine: [.86, 2, 2] }, SAY = { soie: ['La soie glisse', 5], laine: ['La laine accroche !', 2] };

class Trick extends Play {
  constructor(seed) { super(seed, 12300); this.H = H; this.n = 0; this.streak = 0; this.late = []; this.acc = 0; this.best = 0; this.bag = []; this.sac = rng(mix(seed, 12399)); this.lay(); }
  put(k, x, y, o) { const [w, h, d] = SET[k]; return this.W.add(new Corps([[0, 0, w, h]], { x, y: y + h + .003, d, fr: .6, id: this.id++, k, ...o })); }
  /** Les mises en place, sans répétition. */
  next() { if (!this.bag.length) this.bag = this.sac.shuffle(['verres', 'piles', 'pyramide', 'bouteilles', 'fete', 'mele', 'balance', 'marie']); return this.bag.pop(); }
  /** Une table mise : la même suite pour tous, et toujours plus fragile d'un côté que de l'autre. */
  lay() {
    const n = this.n++, r = rng(mix(this.seed, 12400 + n)), M = this.W = new Monde(-G, 14); this.id = 3; this.W.add(new Corps([[0, 0, W, 1]], { fixed: true, id: 0, y: -1 - THICK, base: true, fr: .5 }));
    const kind = n < 2 ? 'coton' : r.pick(['coton', 'coton', 'laine', 'soie', 'laine']), mu = CLOTH[kind][0] * (1 + Math.min(.6, n * .04)); // chaque table accroche un peu plus que la précédente
     this.kind = kind; this.cloth = M.add(new Corps([[0, 0, W + .3, THICK / 2]], { fixed: true, id: 1, y: -THICK / 2, base: true, fr: mu * mu / .6 })); this.mu = mu;
    const s = r() < .5 ? 1 : -1, big = n > 7 ? 1 : 0, at = (k, x, y = 0) => { this.put(k, x * s, y); return y + SET[k][1] * 2; }, tower = (x, l) => { let y = 0; for (const k of l) y = at(k, x, y); }, some = (...l) => r.pick(l);
    const plan = n < 1 ? 'simple' : n < 2 ? 'verres' : this.next(); this.plan = plan;
    if (plan === 'simple') { at('assiette', -2.6); at('assiette', 2.4); at('verre', 0); }
    else if (plan === 'verres') { for (const x of [-4, -2.4, -.6, 1.6, 3.6].slice(big ? 0 : 1)) at('verre', x + r.range(-.2, .2)); }
    else if (plan === 'piles') { tower(-3.4, ['assiette', 'assiette', some('verre', 'assiette')]); tower(.2, ['assiette', 'assiette', 'assiette', some('verre', 'bougie')]); tower(3.5, big ? ['assiette', 'verre'] : ['assiette', 'assiette']); }
    else if (plan === 'pyramide') { const x = r.range(-1.8, -.4), a = 1.2, b = a + .2; for (const e of [-1.25, 0, 1.25]) at('verre', x + e); at('plat', x, a); for (const e of [-.75, .75]) at('verre', x + e, b); if (big) { at('assiette', x, b + a); at(some('verre', 'or'), x, b + a + .24); } at('assiette', 3.6); }
    else if (plan === 'balance') { const x = -2.3; at('vase', x); at('plat', x, 1.9); at('verre', x - 1.1, 2.1); at('verre', x + 1.1, 2.1); at('bougie', 1.6); at('assiette', 3.7); }
    else if (plan === 'marie') { const y = at('gateau', -1.6); at('assiette', -1.6, y); const z = at('verre', -1.6, y + .24); if (big) { at('assiette', -1.6, z); at('bougie', -1.6, z + .24); } at('bouteille', 1.4); at('verre', 3.8); }
    else if (plan === 'bouteilles') { at('bouteille', -3.9); at('bouteille', -2.5); at('assiette', 0); at('assiette', 3); if (big) at('bouteille', 1.7); }
    else if (plan === 'fete') { at('bougie', -3.8); at('gateau', -1.3); at('bougie', 1); if (big) at('vase', 2.3); at('assiette', 3.8); }
    else { at(some('vase', 'bouteille'), -3.8); at(some('verre', 'bougie'), -2.2); at('assiette', -.3); at('verre', -.3, .2); at(some('assiette', 'gateau'), 2.6); }
    const rare = r(); if (n > 1 && rare < .26) { const k = rare < .13 ? 'or' : 'chat', w = SET[k][0], x = [.9, -1.3, 3.9, -4.2, 2, 0].map(x => x * s).find(x => M.l.every(b => b.base || Math.abs(b.x - x) > w + SET[b.k][0] + .1)); if (x !== undefined) this.put(k, x, 0); }
    this.p = 0; this.v = 0; this.dir = 0; this.goal = 0; this.fly = 0; this.born = this.t; this.gone = 0; this.done = 0; this.quiet = 0; this.hold = undefined; this.at = [this.t + .7];
    if (SAY[kind] && !this.told?.[kind]) { (this.told ??= {})[kind] = true; this.ev.push(['say', SAY[kind][0], 50, 16, SAY[kind][1]]); }
  }
  recv(d) { if (!Array.isArray(d) || !SET[d[0]] || this.late.length > 4) return; this.late.push({ k: d[0], s: d[1] > 0 ? 1 : -1 }); }
  down(x, y, id) { if (this.hold !== undefined || this.gone || this.t < this.born + .3) return; this.hold = id; this.from = x; this.at0 = this.p; this.goal = this.p; this.tr = [[this.t, x]]; }
  move(x, y, id) { if (id !== this.hold || this.gone) return; const dx = x - this.from; if (!this.dir) { if (Math.abs(dx) < 2) return; this.dir = Math.sign(dx); this.ev.push(['sfx', 'pick', { vol: .4 }]); } this.goal = Math.max(this.goal, this.at0 + dx * this.dir / U); this.tr.push([this.t, x]); if (this.tr.length > 7) this.tr.shift(); }
  up(x, y, id, off) { if (id !== this.hold && id !== -1) return; const l = this.tr, a = l?.find(e => this.t - e[0] < .09), z = l?.at(-1); this.hold = undefined; if (off || !this.dir || !a || z[0] - a[0] < .004) return; const v = (z[1] - a[1]) * this.dir / U / Math.max(.012, z[0] - a[0]); if (v > 7) this.fly = Math.min(TOPV, v); }
  get mult() { return Math.min(3, 1 + this.streak) * (this.t > 70 - LAST ? 2 : 1); }
  step(dt) {
    this.t += dt; this.acc += dt; if (this.acc < STEP - 1e-6) return; const D = this.acc; this.acc = 0; const M = this.W;
    // La nappe suit le doigt, ou file toute seule après un coup sec
    if (!this.gone) { if (this.fly) this.goal += this.fly * D; const was = this.p; this.p = Math.min(this.goal, this.p + Math.min(TOPV, (this.goal - this.p) / .03 + (this.fly || 0)) * D); this.v = (this.p - was) / D; if (this.p > .02 && !this.pull) { this.pull = true; this.ev.push(['tire']); } this.cloth.vx = this.v * this.dir; this.cloth.x = this.p * this.dir; this.cloth.set(); if (this.v) { M.wake(); this.quiet = 0; } if (this.p > W * 2 + .4) { this.gone = this.t; this.pull = false; M.l = M.l.filter(b => b !== this.cloth); M.wake(); this.quiet = 0; this.ev.push(['sfx', 'swish', { vol: .5 }]); } }
    // Ce qui arrive de chez les voisins : annoncé, puis lancé sur la table
    if (this.late.length && !this.gone && this.t > this.at[0]) { const e = this.late[0]; if (!e.at) { e.at = this.t + .8; this.ev.push(['arrive', e.s]); } else if (this.t > e.at) { this.late.shift(); const b = this.put(e.k, -e.s * 6.6, 2.6 + this.r() * 1.2, { junk: true }); b.vx = e.s * (4 + this.r() * 6.5); b.vy = 3.5; b.w = -e.s * 4; M.wake(); this.quiet = 0; } }
    if (this.quiet < 12) { M.step(D); for (const [a, b, v] of M.hits) if (v > 1.6) this.ev.push(['choc', v, a.k ?? b.k]); let still = true; for (const b of [...M.l]) { if (b.base) continue; if (b.y < -1.1 && !b.off) { b.off = true; const e = Math.sign(b.x) || 1; if (!b.junk && this.dir) { this.fell = (this.fell ?? 0) + 1; } if (this.fell < 4 || b.junk) this.ev.push(['voisin', e, b.k]); } if (b.y < -4.2) { M.l = M.l.filter(e => e !== b); this.ev.push(['casse', b.x, b.k]); } else if (b.rest < .15) still = false; } this.quiet = still ? this.quiet + 1 : 0; }
    if (this.gone && !this.done && this.t > this.gone + .45 && (this.quiet > 6 || this.t > this.gone + 1.5)) this.count(); if (this.done && this.t > this.done) { this.fell = 0; this.lay(); } else if (!this.done && this.t > this.born + 1.2 && !this.items().some(b => !b.off)) { this.streak = 0; this.done = this.t + .5; this.gone ||= this.t; this.ev.push(['sfx', 'lose', { vol: .4 }]); }
  }
  items() { return this.W.l.filter(b => !b.base && !b.junk); }
  /** Debout : sur la table, et pas couché. */
  ok(b) { const a = ((b.a % 6.2832) + 6.2832) % 6.2832; return b.y > -.2 && Math.abs(b.x) < W + .8 && (a < .5 || a > 5.783); }
  count() {
    const l = this.items(), up = l.filter(b => this.ok(b)), all = this.total = l.length + (this.fell ?? 0), full = up.length === all && up.length > 0; const m = this.mult; let v = 0; for (const b of up) { b.won = this.t; v += SET[b.k][3]; } if (full) v += 3; this.last = [up.length, all];
    if (v) this.add(v * m, 50, 28); if (full) { this.streak++; this.best = Math.max(this.best, this.streak); this.ev.push(['say', this.streak > 2 ? 'Quelle maîtrise !' : 'Tout est debout !', 50, 18, 3], ['note', 6 + Math.min(6, this.streak * 2), .8], ['sfx', 'done', { vol: .6 }, 'heavy'], ['burst', 3, 50, 60, 18, 340, 9]); } else { this.streak = 0; this.ev.push(['say', up.length ? up.length + ' sur ' + all : 'Tout par terre !', 50, 18, up.length ? undefined : 1], ['sfx', up.length ? 'pop' : 'lose', { vol: .5 }]); }
    this.done = this.t + .75;
  }
  /** Le robot choisit le côté où le plus fragile est libéré d'abord, puis tire plus ou moins sec. */
  auto(dt) {
    if (this.gone || this.dir && this.fly) return; this.go ??= this.t + lerp(1.5, .75, this.lv) + this.rb() * .5; if (this.t < this.go || this.t < this.born + .5) return; this.go = null;
    let k = 0; for (const b of this.items()) k += b.x * SET[b.k][1] / SET[b.k][0]; const good = k < 0 ? 1 : -1; this.dir = this.rb() < .5 + this.lv * .5 ? good : -good; this.fly = clamp(lerp(18, 54, this.lv) + (this.rb() + this.rb() - 1) * 24, 9, 72);
  }
  look() { const l = [50 + (this.gone ? 200 : this.p * this.dir * U), TY, 5.5 * U, 0]; for (const b of this.W.l) if (!b.base) l.push(50 + b.x * U, TY - b.y * U, b.a * 57.3 % 360, KEYS.indexOf(b.k) + 1); return l; }
}
/** La table d'un autre, en petit. */
const HUE = { verre: COL[5], assiette: COL[8], bouteille: '#5F8A3A', bougie: COL[7], vase: COL[2], gateau: COL[4], plat: COL[8], or: COL[3], chat: COL[7] };
const peek = (c, m, x, y, s) => { const k = s / H, w = 100 * k, X = x + (s - w) / 2; c.save(); rrect(c, X, y, w, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) { c.fillStyle = T.sub; c.fillRect(X + 11 * k, y + TY * k, 78 * k, 4 * k); c.fillStyle = COL[1]; c.fillRect(X + (m[1] - m[3]) * k, y + TY * k, m[3] * 2 * k, 14 * k); for (let i = 5; i < m.length; i += 4) { const n = KEYS[m[i + 3] - 1], [a, b] = SET[n] ?? [.4, .4]; c.save(); c.translate(X + m[i] * k, y + m[i + 1] * k); c.rotate(-m[i + 2] / 57.3); c.fillStyle = HUE[n] ?? T.ink; c.fillRect(-a * U * k, -b * U * k, a * U * k * 2, Math.max(1.5, b * U * k * 2)); c.restore(); } } c.restore(); };
/** Un objet, centré en 0 : w et h sont ses demi-côtés. */
function thing(c, k, w, h, t, junk, D) {
  const glass = D ? '#7FB9C9' : '#7DB8C8';
  if (k === 'verre') { c.fillStyle = glass; c.beginPath(); c.moveTo(-w, -h); c.lineTo(w, -h); c.lineTo(w * .74, h); c.lineTo(-w * .74, h); c.closePath(); c.fill(); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(-w * .82, -h * .3); c.lineTo(w * .82, -h * .3); c.lineTo(w * .64, h * .8); c.lineTo(-w * .64, h * .8); c.closePath(); c.fill(); box(c, -w * .7, -h * .75, w * .28, h * 1.2, .5, '#FFFFFF88'); }
  else if (k === 'assiette' || k === 'plat') { box(c, -w, -h, w * 2, h * 1.2, h, D ? '#E3E7ED' : '#FFFFFF'); box(c, -w * .62, 0, w * 1.24, h, h * .4, D ? '#B9C0CC' : '#C3CAD5'); box(c, -w, -h, w * 2, h * .5, h * .25, COL[2]); }
  else if (k === 'bouteille') { box(c, -w, -h * .3, w * 2, h * 1.3, 1.2, '#4F7A2E'); box(c, -w * .42, -h, w * .84, h * .9, .6, '#4F7A2E'); box(c, -w * .5, -h, w, h * .16, .5, COL[1]); box(c, -w, h * .1, w * 2, h * .46, .3, '#FFFFFF'); }
  else if (k === 'bougie') { box(c, -w * 1.5, h * .8, w * 3, h * .2, .5, COL[3]); box(c, -w, -h * .7, w * 2, h * 1.55, .8, '#FFFFFF'); box(c, -w, h * .1, w * 2, h * .2, .2, COL[4]); if (!junk) { const f = 1 + Math.sin(t * 17) * .12; c.fillStyle = COL[7]; c.beginPath(); c.moveTo(0, -h * (1.35 * f)); c.quadraticCurveTo(w * 1.1, -h * .85, 0, -h * .68); c.quadraticCurveTo(-w * 1.1, -h * .85, 0, -h * 1.35 * f); c.fill(); } }
  else if (k === 'vase') { c.fillStyle = COL[2]; c.beginPath(); c.moveTo(-w * .55, -h * .4); c.quadraticCurveTo(-w * 1.4, h * .35, -w * .6, h); c.lineTo(w * .6, h); c.quadraticCurveTo(w * 1.4, h * .35, w * .55, -h * .4); c.closePath(); c.fill(); for (const [x, y, q] of [[-.5, -.75, 4], [.55, -.7, 3], [0, -.98, 1]]) { line(c, '#8DB52B', .6, [0, -h * .4], [x * w, y * h]); dot(c, x * w, y * h, w * .36, COL[q]); dot(c, x * w, y * h, w * .13, '#FFFFFF'); } }
  else if (k === 'gateau') { box(c, -w, -h * .35, w * 2, h * 1.35, 1, '#D9A066'); box(c, -w, -h * .45, w * 2, h * .55, 1, '#FFFFFF'); for (const x of [-.6, -.1, .45]) box(c, x * w, -h * .1, w * .22, h * .5, .8, '#FFFFFF'); box(c, -w, h * .45, w * 2, h * .2, 0, COL[4]); for (const x of [-.55, 0, .55]) dot(c, x * w, -h * .62, h * .3, COL[1]); }
  else if (k === 'or') { c.fillStyle = COL[3]; c.beginPath(); c.moveTo(-w, -h); c.lineTo(w, -h); c.quadraticCurveTo(w * .9, h * .25, w * .2, h * .3); c.lineTo(w * .2, h * .7); c.lineTo(w * .75, h); c.lineTo(-w * .75, h); c.lineTo(-w * .2, h * .7); c.lineTo(-w * .2, h * .3); c.quadraticCurveTo(-w * .9, h * .25, -w, -h); c.fill(); box(c, -w * .6, -h * .8, w * .3, h * .7, .5, '#FFFFFFAA'); }
  else { const q = COL[7]; box(c, -w, -h * .35, w * 2, h * 1.35, h * .65, q); for (const e of [-1, 1]) { c.fillStyle = q; c.beginPath(); c.moveTo(w * .52 + e * w * .34, -h * .5); c.lineTo(w * .52 + e * w * .3, -h * 1.15); c.lineTo(w * .52, -h * .62); c.fill(); } dot(c, w * .52, -h * .15, h * .62, q); for (const e of [-1, 1]) line(c, '#16181D', .5, [w * .52 + e * 1.4 - .7, -h * .12], [w * .52 + e * 1.4 + .7, -h * .12]); for (const x of [-.6, -.3, 0]) line(c, shade(q, -.25), .8, [x * w, -h * .3], [x * w, h * .15]); line(c, q, 1.6, [-w * .9, h * .7], [-w * 1.25, h * .2 + Math.sin(t * 3) * .8]); }
}
class Room extends Stand {
  init() { this.bits = []; }
  /** Le voisin de ce côté, dans l'ordre des joueurs. */
  near(d) { const g = this.g, l = [g.id, ...(g.foes?.() ?? g.others ?? [])].sort((a, b) => a - b), n = l.length; return n < 2 ? null : l[(l.indexOf(g.id) + d + n) % n]; }
  ev([k, a, b]) {
    const g = this.g, n = performance.now(); if (k === 'voisin') { const id = this.near(a); if (id === null || this.demo) return; g.to(id, { a: [b, a] }); const p = this.px(50 + a * 47, TY + 10), q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, SLOT[g.id], 3, 18); }
    else if (k === 'choc') { if (n - (this.last ?? 0) > 60) { this.last = n; g.sfx(b === 'verre' || b === 'or' ? 'tick' : 'place', { vol: Math.min(.7, .1 + a * .06), rate: b === 'verre' ? 1.7 : 1.1 }); } } else if (k === 'casse') { g.sfx('hit', { vol: .4, rate: 1.5 }); for (let i = 0; i < 8; i++) this.bits.push({ x: 50 + a * U, y: FLOOR, vx: (Math.random() - .5) * 60, vy: -30 - Math.random() * 50, z: 1 + Math.random() * 2, c: HUE[b], t: 0 }); if (this.bits.length > 60) this.bits.splice(0, 20); }
    else if (k === 'tire') { g.sfx('swish', { vol: .7, rate: .7 }); g.buzz('click'); } else if (k === 'arrive') g.sfx('warn', { vol: .4, rate: 1.3 });
  }
  world(c, s, t, dt) {
    const D = T.dark, X = x => 50 + x * U, wood = D ? '#8A5E39' : '#B07A48', dk = D ? '#6B4629' : '#8F5F35'; box(c, 0, FLOOR, 100, H - FLOOR, 0, T.cell); box(c, 0, FLOOR, 100, 1, 0, T.line); for (const x of [18, 50, 82]) { box(c, x - 10, 9, 20, 26, 3, T.cell); box(c, x - 8, 11, 16, 22, 2, T.panel); }
    // La table, puis la nappe qui file
    const u = ease.back(clamp((s.t - s.born) / .35, 0, 1)); for (const e of [-1, 1]) { box(c, X(e * 4.2) - 2, TY + 4, 4, FLOOR - TY - 4, 1, dk); } box(c, X(-W), TY, W * 2 * U, 4.6, 1.6, wood); box(c, X(-W), TY, W * 2 * U, 1.2, .6, D ? '#A87549' : '#C99561');
    if (!s.gone) {
      const [, a] = CLOTH[s.kind], w = W * 2 * U + 4.4, x = X(s.p * s.dir) - w / 2, col = COL[a], lean = clamp(s.v * .1, 0, 7) * s.dir, h = 17 * Math.min(1, u); c.save(); c.beginPath(); c.moveTo(x, TY - .3); c.lineTo(x + w, TY - .3); c.lineTo(x + w - lean, TY + h); const N = 10; for (let i = N; i > 0; i--) c.quadraticCurveTo(x - lean + (i - .5) * w / N, TY + h + 3.4, x - lean + (i - 1) * w / N, TY + h); c.closePath(); c.fillStyle = '#FFFFFF'; c.fill(); c.clip(); c.fillStyle = col;
      if (s.kind === 'coton') { c.globalAlpha = .55; for (let i = 0; i < N; i++) c.fillRect(x + (i + .25) * w / N - lean * .5, TY - 1, w / N / 2, 24); for (let i = 0; i < 3; i++) c.fillRect(x - 9, TY + 1.5 + i * 7, w + 18, 3.5); } else if (s.kind === 'soie') { c.fillRect(x - 9, TY - 1, w + 18, 26); c.fillStyle = '#FFFFFF'; c.globalAlpha = .3; for (let i = 0; i < N; i++) c.fillRect(x + i * w / N, TY - 1, 1.3, 26); } else { c.fillRect(x - 9, TY - 1, w + 18, 26); c.fillStyle = '#FFFFFF'; c.globalAlpha = .55; for (let i = 0; i < 26; i++) for (let k = 0; k < 3; k++) c.fillRect(x + i * 3.3 + (k % 2) * 1.6, TY + 3 + k * 5, 1.5, 2.2); }
      c.globalAlpha = 1; c.restore(); if (s.v > 12) { c.globalAlpha = .4; for (let i = 0; i < 4; i++) line(c, T.sub, .8, [x + (s.dir > 0 ? -3 : w + 3), TY + 3 + i * 4], [x + (s.dir > 0 ? -3 : w + 3) - s.dir * (6 + s.v * .16), TY + 3 + i * 4]); c.globalAlpha = 1; }
    }
    for (const b of s.W.l) { if (b.base) continue; const [w, h] = SET[b.k], drop = b.junk ? 0 : (1 - ease.out(clamp((s.t - s.born) / .3, 0, 1))) * -22; c.save(); c.globalAlpha = b.junk ? 1 : clamp((s.t - s.born) / .15, 0, 1); c.translate(X(b.x), TY - b.y * U + drop); c.rotate(-b.a); const z = b.won ? 1 + Math.sin(clamp((s.t - b.won) / .3, 0, 1) * Math.PI) * .22 : 1; c.scale(z, z); if (b.junk) { rrect(c, -w * U - 1.2, -h * U - 1.2, w * U * 2 + 2.4, h * U * 2 + 2.4, 2); c.fillStyle = COL[1]; c.fill(); } thing(c, b.k, w * U, h * U, t, b.junk, D); c.restore(); }
    this.bits = this.bits.filter(b => (b.t += dt) < .6); for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 240 * dt; if (b.y > FLOOR) b.y = FLOOR; c.globalAlpha = 1 - b.t / .6; box(c, b.x - b.z / 2, b.y - b.z, b.z, b.z, .4, b.c); } c.globalAlpha = 1;
    // Un objet arrive : la flèche dit d'où
    const e = s.late[0]; if (e?.at && s.t < e.at) { const x = 50 - e.s * 40, q = Math.sin(s.t * 18) * 1.6; box(c, x - 7, 38, 14, 14, 4, COL[1]); line(c, '#FFFFFF', 2, [x - 3.2 * e.s + q, 45], [x + 3.2 * e.s + q, 45]); line(c, '#FFFFFF', 2, [x + .6 * e.s + q, 42], [x + 3.4 * e.s + q, 45], [x + .6 * e.s + q, 48]); }
    if (this.demo) return; const m = s.mult; if (m > 1) { c.save(); c.translate(91, 9); c.scale(.36, .36); badge(c, 0, 0, m, 1); c.restore(); }
    // Les voisins, chacun de son côté
    for (const d of [-1, 1]) { const id = this.near(d); if (id === null) continue; const x = 50 + d * 43.5; block(c, x - 4, TY + 12, 8, SLOT[id]); line(c, T.sub, 1.1, [x - d * 1, TY + 25], [x + d * 2.4, TY + 25]); line(c, T.sub, 1.1, [x + d * .6, TY + 23.2], [x + d * 2.4, TY + 25], [x + d * .6, TY + 26.8]); }
    if (s.n < 3 && !s.dir && s.t > .8) { const q = (t * .9) % 1; c.globalAlpha = q < .5 ? .75 : .75 * (1 - q) * 2; dot(c, 30 + ease.out(Math.min(1, q * 2.4)) * 46, TY + 9, 3.2, T.ink); c.globalAlpha = 1; text(c, 'D\'un coup sec !', 50, 40, 7, T.ink, { w: 800 }); }
  }
}
const base = stand({
  id: 'nappe', name: 'Le coup de la nappe', secs: 70, trio: true, peek, rule: 'Tire la nappe d\'un coup sec, à gauche ou à droite. Tout doit rester debout.',
  how: 'Glisse le doigt vite : la nappe file et la vaisselle ne bouge presque pas. Trop lent, tout part avec elle. Ce qui est du côté opposé à ton geste est libéré en premier : choisis le sens qui sauve le plus fragile. Ce qui tombe d\'un côté arrive sur la table du voisin de ce côté, et peut renverser la sienne avant qu\'il ait tiré. Les nappes accrochent de plus en plus. Une table entière debout fait monter tes points, jusqu\'à trois fois, et les quinze dernières secondes comptent double.',
  art: P('M3 13H18L16.500 20H1.500Z', 'R') + L('M18.500 16.500H22M20.500 14.700L22.300 16.500L20.500 18.300', 'K', 1.8) + P('M4 4.500H8.500L7.800 12H4.700Z', 'B') + Q(12.500, 8.500, 3.4, 'Y') + O(14.200, 6.600, 1.4, 'O'), demo: booth(Trick, Room, { seed: 6, from: 0, secs: 7, top: 14, zoom: .94, left: 3 }),
}, Trick, Room);
export const nappe = {
  ...base,
  /** Comme les autres stands, mais ce qui tombe va au voisin du bon côté. */
  bot(b) {
    const s = new Trick(b.seed); let said = 0; s.lv = b.level; s.rb = b.rng; s.robot = true; const near = d => { const l = [b.id, ...b.foes()].sort((x, y) => x - y), n = l.length; return n < 2 ? null : l[(l.indexOf(b.id) + d + n) % n]; };
    return { on(f, d) { if (d?.a) s.recv(d.a); }, tick(t) { while (s.t < t) { s.auto(1 / 60); s.step(1 / 60); } for (const e of s.ev.splice(0)) if (e[0] === 'voisin') { const id = near(e[1]); if (id !== null) b.to(id, { a: [e[2], e[1]] }); } b.score(Math.floor(s.score)); if (t - said > .25) { said = t; b.snap([H, ...s.look().map(v => Math.round(v))]); } } };
  },
};
export { Trick };
