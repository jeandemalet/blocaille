// Bûcheron : on tape du côté où l'on veut couper, le tronc descend d'un cran, et les branches avec lui.
import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { PAL, fine } from './arena.js';
import { q as Q, l as L, p as P } from '../core/art.js';
import { box, dot } from '../core/mini.js';

const STREAK = 25, HIT = 1.15, APPLE = 3, WILD = 3.2;
/** Le tronc, le même pour tous. Une branche ne suit jamais celle d'en face : il y a toujours un côté libre. b : -1 à gauche, 1 à droite.
 * Il se lit par tronçons, chacun avec son rythme, et des pommes pendent là où il faut changer de côté pour elles. */
class Trunk {
  constructor(seed) { this.r = rng(mix(seed, 9400)); this.b = [0, 0, 0, 0]; this.f = [0, 0, 0, 0]; this.bag = []; this.hung = 0; }
  /** Un tronçon : clair, mur (tout du même côté), zigzag, ou mêlé. */
  grow() {
    const r = this.r, lv = Math.min(1, this.b.length / 160); if (!this.bag.length) this.bag = r.shuffle(['clair', 'mur', 'zigzag', 'mêlé']); const kind = this.b.length < 12 ? 'clair' : this.bag.pop(), n = 14 + r.int(8); let side = r() < .5 ? -1 : 1;
    for (let i = 0; i < n; i++) { const was = this.b.at(-1), [u, v, w, z] = [r(), r(), r(), r()]; let o; if (kind === 'zigzag') { o = was ? 0 : (side = -side); if (was && u < .15 + lv * .2) o = was; } else if (kind === 'mur') { if (u < .1) side = -side; o = was && was !== side ? 0 : v < .8 ? side : 0; } else o = was ? (u < (kind === 'clair' ? .16 : .3 + lv * .14) ? was : 0) : u < (kind === 'clair' ? .34 : .56 + lv * .16) ? (v < .5 ? -1 : 1) : 0; this.b.push(o); this.f.push(!o && was && ++this.hung > 1 && w < .42 ? (this.hung = 0, z < .7 ? was : -was) : 0); }
  }
  get(i) { while (this.b.length <= i) this.grow(); return this.b[i]; }
  /** Une pomme au niveau i : son côté. */
  apple(i) { this.get(i); return this.f[i]; }
}
class Man {
  constructor(seed) { this.tr = new Trunk(seed); this.k = 0; this.side = -1; this.t = 0; this.stun = 0; this.score = 0; this.run = 0; this.iron = new Map(); this.hitAt = -9; this.ev = []; this.left = 0; this.bag = 0; this.wild = -9; this.ate = new Set(); }
  get out() { return this.t < this.stun; }
  get gold() { return this.t < this.wild; }
  /** Un coup de hache du côté d. */
  chop(d) {
    if (this.out) return; this.hitAt = this.t; this.side = d; const k = this.k; if (this.tr.get(k) === d) { if (!this.gold) return this.bump(k); this.score++; this.ev.push(['casse', d, k]); this.tr.b[k] = 0; } this.pick(k); const n = this.iron.get(k) ?? 0; if (n > 0 && !this.gold) { this.iron.set(k, n - 1); this.ev.push(['fer', d, n - 1]); return; }
    this.k++; this.score++; this.run++; this.ev.push(['coup', k, d]); if (this.run % STREAK === 0) this.ev.push(['envoi']); if (this.tr.get(this.k) === d) { if (!this.gold) return this.bump(this.k); this.score++; this.ev.push(['casse', d, this.k]); this.tr.b[this.k] = 0; } this.pick(this.k);
  }
  /** Une pomme à hauteur de tête, du bon côté : trois points, et la troisième donne la hache d'or. */
  pick(k) { if (this.tr.apple(k) !== this.side || this.ate.has(k)) return; this.ate.add(k); this.score += APPLE; if (!this.gold) this.bag++; this.ev.push(['pomme', this.side, this.bag]); if (this.bag >= 3) { this.bag = 0; this.wild = this.t + WILD; this.ev.push(['or']); } }
  bump(k) { this.stun = this.t + HIT; this.run = 0; this.ev.push(['branche', this.side]); this.side = -this.side || 1; }
  /** Une bague de fer passée par un autre : trois coups de plus. */
  ring() { let i = this.k + 7; while (this.iron.has(i)) i++; this.iron.set(i, 2); }
}
/** Le côté libre, d'après la bûche du bas et celle qui va descendre ; à choisir, celui de la pomme. */
const safe = (m, fond = true) => { const a = m.tr.get(m.k), b = m.tr.get(m.k + 1), w = fond && (m.ate.has(m.k) ? 0 : m.tr.apple(m.k)) || fond && m.tr.apple(m.k + 1) || 0; if (m.gold) return w || m.side; return a ? -a : b ? -b : w; };

export const bucheron = {
  id: 'bucheron', name: 'Bûcheron', cat: 'adresse', rule: 'Touche à gauche ou à droite pour couper de ce côté. Évite les branches.', secs: 60, wide: true,
  how: 'Chaque coup de hache vaut un point et fait descendre l\'arbre d\'une bûche. Une branche au-dessus de ta tête, et te voilà sonné une seconde. Une pomme vaut trois points si tu es de son côté quand elle arrive. Trois pommes donnent la hache d\'or : trois secondes à taper sans regarder, elle coupe même les branches. Vingt-cinq coups sans te cogner posent une bague de fer sur le tronc d\'un autre.', trio: true,
  art: Q(8, 1.5, 7, 'O', .8) + Q(8, 9, 7, 'O', .8) + Q(8, 16.5, 6.2, 'Y', .8) + L('M15.500 5H21.500', 'P', 3.4) + L('M2.500 21L6.500 15', 'K', 2) + P('M4.500 12.500L9 15.500L6.800 18.500L3 14.800Z', 'G'),
  client: g => new Wood(g),
  bot(b) {
    const m = new Man(b.seed); let at = .5, said = 0; return { on(f, d) { if (d?.a) m.ring(); }, tick(t) {
      m.t = t; while (t > at) { at += lerp(.40, .185, b.level) * (.65 + b.rng() * .7) * (m.gold ? .72 : 1); if (m.out) { at = m.stun + .15 + b.rng() * .2; break; } const s = safe(m, b.rng() < .35 + b.level * .6); m.chop(b.rng() < .045 * (1.12 - b.level) ? (s ? -s : m.side) : s || m.side); }
      for (const e of m.ev.splice(0)) if (e[0] === 'envoi') { const l = b.foes(); if (l.length) b.to(b.rng.pick(l), { a: 1 }); } b.score(m.score); if (t - said > .1) { said = t; b.cast([+t.toFixed(2), m.k, m.side, m.out ? 1 : 0, +m.hitAt.toFixed(2)]); }
    } };
  },
};
const WOOD = rgb('#C98A55'), CORE = rgb('#EFCF9F'), STEEL = rgb('#C7CEDA'), IRON = rgb('#7D8797'), INK = rgb('#22262E'), GOLD = rgb('#E9B52E'), APPLES = rgb('#C5402D'), LEAF = rgb('#8DB52B'), BARKS = ['#C98A55', '#D9D3C6', '#B5674A', '#A98B6A'].map(rgb), WHITE = [1, 1, 1], SEATS = [[-4.3, -7], [4.3, -7], [-5.4, -14], [5.4, -14], [-9, -22]], WIDE = [[-7.5, -4], [7.5, -4], [-13, -9], [13, -9], [-20, -15]];
class Wood {
  constructor(g) { this.g = g; this.me = new Man(g.seed); this.sc = new Scene(); this.sc.ground.R = 1e4; this.gh = {}; this.said = 0; this.bits = []; this.logs = []; this.drop = 0; this.th = {}; const r = rng(mix(g.seed, 9401)); this.leaf = PAL[r.pick([4, 3, 5])]; this.wood = r.pick(BARKS); this.hill = Array.from({ length: 16 }, (_, i) => [(i - 7.5) * 4.6 + r() * 2, -30 - r() * 14, 5 + r() * 6, 7 + r() * 13, r.int(2)]); }
  close() { this.sc.close(); }
  down(p) { this.hit(p.x < this.g.W / 2 ? -1 : 1); } key(e) { if (e.key === 'ArrowLeft') this.hit(-1); else if (e.key === 'ArrowRight') this.hit(1); }
  hit(d) { const g = this.g; if (!g.live()) return; this.moved = true; this.me.t = g.t(); this.me.chop(d); this.events(); }
  on(f, d) { const g = this.g; if (Array.isArray(d)) { const o = this.gh[f] ??= { k: d[1], y: 0 }; o.y += Math.min(3, Math.max(0, d[1] - o.k)); o.k = d[1]; o.d = d; } else if (d?.a) { this.me.ring(); g.sfx('warn', { vol: .6 }); g.buzz('twice'); const p = g.foeAt(f), q = this.sc.spot(0, 5, 1); g.fx.fly(p.x, p.y, q.x, q.y, 8, 4, 20); } }
  bit(x, y, z, col, n, v, s) { for (let i = 0; i < n; i++) this.bits.push({ x, y, z, vx: (Math.random() - .5) * v, vy: Math.random() * v * .7 + 1, vz: Math.random() * v * .5, t: 0, col, s: s * (.6 + Math.random() * .7) }); if (this.bits.length > 140) this.bits.splice(0, 40); }
  events() {
    const g = this.g, m = this.me; for (const [k, a, b] of m.ev.splice(0)) {
      if (k === 'coup') { this.drop += 1; this.logs.push({ b: m.tr.get(a), x: 0, y: .5, vx: -b * (9 + Math.random() * 3), vy: 4 + Math.random() * 3, w: b * (5 + Math.random() * 4), t: 0 }); if (this.logs.length > 12) this.logs.shift(); this.bit(b * .9, .7, 1, CORE, 4, 6, .2); g.sfx('slice', { vol: .5, rate: .8 + (m.run % STREAK) * .012 }); g.buzz('tick'); g.fx.shake(1.5); if (m.run % 5 === 0) g.note(2 + (m.run / 5 | 0) % 12, { vol: .5 }); }
      else if (k === 'casse') { this.bit(a * 1.6, 1.2, .8, this.leaf, 10, 9, .3); g.sfx('crash', { vol: .35, rate: 1.7 }); }
      else if (k === 'pomme') { const p = this.sc.vp ? this.sc.spot(a * 2, 2.6, 1) : { x: g.W / 2, y: g.H / 2 }; g.gain(APPLE, p.x, p.y, { size: 28 }); g.sfx('done', { vol: .4 }); g.note(7 + b * 2, { vol: .6 }); g.buzz('click'); this.bit(a * 1.9, 1.2, .9, APPLES, 8, 7, .16); }
      else if (k === 'or') { g.sfx('go', { vol: .6 }); g.buzz('heavy'); g.fx.text(g.W / 2, g.H * .3, 'Hache d\'or', { size: 34, color: COL[3] }); }
      else if (k === 'fer') { g.sfx('hit', { vol: .6, rate: b ? 1.3 : 1 }); g.buzz('click'); this.bit(a, .7, 1.1, [1, .88, .45], 6, 8, .12); }
      else if (k === 'branche') { g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(14); this.bit(a * 1.9, 1.7, .6, this.leaf, 12, 7, .3); }
      else if (k === 'envoi') { const id = g.foe(); g.sfx('swish'); if (id !== null && id !== undefined && this.sc.vp) { g.to(id, { a: 1 }); const p = this.sc.spot(0, 4, 1), q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, SLOT[g.id], 5, 22); } g.fx.text(g.W / 2, g.H * .3, `${m.run} d'affilée`, { size: 26 }); }
    }
  }
  /** Un arbre : k la bûche du bas, y ce qu'il reste à descendre. */
  tree(tr, k, y, X, Z, iron, n = 13, s = 1, dim = 0, man) {
    const sc = this.sc, D = T.dark, f = c => tint(c, (D ? -.18 : 0) + dim), bark = f(this.wood); for (let i = 0; i < n; i++) {
      const j = k + i, Y = (i + y) * s, b = tr.get(j), z = 1 + (j * 7 % 3) * .03; sc.put('cyl', X, Y, Z, 2.05 * z * s, .985 * s, 2.05 * z * s, j % 2 ? bark : tint(bark, -.1), { b: .09 }); if (i === 0) sc.put('cyl', X, Y - .02, Z, 1.86 * s, .05, 1.86 * s, f(CORE), { b: 0 });
      if (iron?.get(j) > 0) for (let e = 0; e < iron.get(j) + 1; e++) sc.put('cyl', X, Y + (.1 + e * .3) * s, Z, 2.3 * s, .2 * s, 2.3 * s, IRON, { b: .06, pat: 5 });
      if (b) { sc.put('cyl', X + b * .8 * s, Y + .5 * s, Z, .42 * s, 1.75 * s, .42 * s, tint(bark, -.16), { b: .1, q: tilt(0, 1, -b * (Math.PI / 2 - .12)) }); const lf = f(this.leaf); for (const [x, u, w] of [[2.35, .42, 1.15], [1.9, .7, .8], [2.75, .75, .72]]) sc.put('ball', X + b * x * s, Y + u * s - w * .18 * s, Z + (w - .9) * .5, w * s, w * .86 * s, w * s, lf, { b: 0 }); }
      const a = man ? tr.apple(j) : 0; if (a && !man.ate.has(j)) { sc.put('cyl', X + a * 1.2, Y + .78, Z + .3, .12, .9, .12, tint(bark, -.3), { b: 0, q: tilt(0, 1, -a * 1.45) }); sc.put('ball', X + a * 1.85, Y + .12, Z + .45, .74, .7, .74, APPLES, { b: 0 }); sc.put('ball', X + a * 1.85 + .16, Y + .76, Z + .45, .34, .16, .2, LEAF, { b: 0 }); }
    }
  }
  /** Le bûcheron : un bloc, deux yeux, une hache qui part de derrière. */
  man(X, Z, d, col, at, out, t, s = 1, gold = false) {
    const sc = this.sc, x = X + d * 2.05 * s, k = clamp((t - at) / .16, 0, 1), hop = Math.sin(k * Math.PI) * .12, y = (.12 + hop) * s, w = 1.12 * s, dz = out ? Math.sin(t * 13) * .1 : 0; for (const o of [-.27, .27]) sc.put('box', x + o * s, 0, Z + .05, .34 * s, .26 * s, .46 * s, INK, { b: .08 });
    sc.put('box', x, y + .08 * s, Z, w, w * (1 - Math.sin(k * Math.PI) * .08), w * .92, col, { b: .2, yaw: dz }); for (const o of [-.2, .22]) { const ex = x + (o - d * .1) * s; sc.put('ball', ex, y + .62 * s, Z + .5 * s, .3 * s, out ? .1 * s : .34 * s, .14 * s, WHITE, { b: 0 }); sc.put('ball', ex - d * .05 * s, y + .68 * s, Z + .57 * s, .14 * s, out ? .06 * s : .17 * s, .1 * s, INK, { b: 0 }); } sc.put('box', x, y + 1.1 * s, Z, w * 1.05, .2 * s, w * .98, tint(col, -.35), { b: .08 }); sc.put('box', x, y + 1.22 * s, Z, w * .74, .24 * s, w * .7, tint(col, -.35), { b: .1 });
    const u = k < .35 ? k / .35 : 1 - ease.out((k - .35) / .65), a = lerp(-.75, 1.35, u), q = tilt(0, 1, d * a), hx = x - d * .5 * s, hy = y + .5 * s, hz = Z + .72 * s, L = 1.5 * s, ux = -Math.sin(d * a), uy = Math.cos(d * a); sc.put('box', hx, hy, hz, .15 * s, L, .15 * s, tint(WOOD, -.3), { b: .05, q }); const G = gold ? 1.5 : 1; sc.put('box', hx + ux * L * .74 - d * uy * .2 * s, hy + uy * L * .74 + d * ux * .2 * s, hz, .62 * s * G, .42 * s * G, .2 * s, gold ? GOLD : STEEL, { b: .05, q });
    if (out) for (let i = 0; i < 3; i++) { const v = t * 5 + i * 2.1; sc.put('box', x + Math.cos(v) * .75 * s, y + 1.75 * s, Z + Math.sin(v) * .5 * s, .2 * s, .2 * s, .2 * s, PAL[3], { b: .05, yaw: v, pat: 5 }); }
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g, D = T.dark; if (!g.demo) fine.feel(dt); if (t > 0 && g.live()) { m.t = t; if ((g.demo || this.pilot) && t > (this.beat ?? .4) && !m.out) { this.beat = t + .24; m.chop(safe(m) || m.side); this.events(); } if (!g.demo) { g.score(m.score); const n = performance.now(); if (n - this.said > 90) { this.said = n; g.cast([+t.toFixed(2), m.k, m.side, m.out ? 1 : 0, +m.hitAt.toFixed(2)]); } } }
    this.drop = Math.min(3, this.drop); this.drop = Math.max(0, this.drop - dt * (11 + this.drop * 9)); const tall = W / H < 1; sc.view(0, tall ? 3.7 : 2.7, 0, tall ? 15.5 : 11.5, .13, W, H, tall ? .92 : .72); sc.far = 44; sc.span = 15; sc.ground.a = rgb(D ? '#22262D' : '#DFE3E8'); sc.ground.b = rgb(D ? '#2C313A' : '#CFD5DC'); sc.clear();
    this.tree(m.tr, m.k, this.drop, 0, 0, m.iron, tall ? 14 : 9, 1, 0, m); this.man(0, .35, m.side, this.col(g.id), m.hitAt, m.out, t, 1, m.gold);
    for (const [x, z, w, h, i] of this.hill) sc.put(i ? 'cone' : 'cyl', x, 0, z, w, h, w, tint(i ? this.leaf : this.wood, D ? -.62 : .58), { b: .2 });
    this.logs = this.logs.filter(l => (l.t += dt) < .9); for (const l of this.logs) { l.vy -= 24 * dt; l.x += l.vx * dt; l.y += l.vy * dt; const q = tilt(0, 1, l.w * l.t), bark = tint(this.wood, D ? -.2 : 0); sc.put('cyl', l.x, l.y, .4 + l.t * 3, 2, .98, 2, bark, { b: .09, q }); sc.put('cyl', l.x, l.y - .01, .4 + l.t * 3, 1.8, 1.01, 1.8, CORE, { b: 0, q }); }
    this.bits = this.bits.filter(b => (b.t += dt) < .7); for (const b of this.bits) { b.vy -= 20 * dt; b.x += b.vx * dt; b.y = Math.max(.05, b.y + b.vy * dt); b.z += b.vz * dt; const k = b.s * (1 - (b.t / .7) ** 3); sc.put('box', b.x, b.y, b.z, k, k * .5, k, b.col, { b: .03, yaw: b.t * 9 }); }
    const tags = []; g.others.forEach((id, i) => { const o = this.gh[id]; if (!o || g.outs.includes(id)) return; const [X, Z] = (tall ? SEATS : WIDE)[i % 5]; o.y = Math.max(0, o.y - dt * (9 + o.y * 7)); this.tree(m.tr, o.k, o.y, X, Z, null, 12, .92, D ? -.1 : .12); this.man(X, Z + .4, o.d[2], this.col(id), o.d[4], o.d[3], t - .1, .92); tags.push([id, X + o.d[2] * 1.9, 2.5, Z + .8]); });
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), f = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + f); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, f);
    for (const [id, x, h, z] of tags) { const q = sc.spot(x, h, z); if (q.y < A.y + 14 || q.x < 20 || q.x > W - 20) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), q.x, q.y); text(c, g.name(id), q.x, q.y, 13, g.color(id), { w: 700 }); }
    // Les pommes du panier, ou le temps qui reste à la hache d'or
    if (g.plays) { const x = g.land ? A.x + 22 : W / 2 - 22, Y = A.y + (g.land ? 14 : 18); if (m.gold) { const u = (m.wild - m.t) / WILD, q = g.land ? A.x + 60 : W / 2; box(c, q - 46, Y - 4, 92, 9, 4.5, T.line); box(c, q - 46, Y - 4, Math.max(9, 92 * u), 9, 4.5, COL[3]); } else for (let i = 0; i < 3; i++) { dot(c, x + i * 22, Y, 8, i < m.bag ? COL[1] : T.line); if (i < m.bag) { c.fillStyle = '#8DB52B'; c.beginPath(); c.ellipse(x + i * 22 + 3, Y - 8.500, 4, 2, -.5, 0, 7); c.fill(); } } }
    if (t < 5 && g.plays && !this.moved) { text(c, 'Gauche', W * .22, A.y + A.h * .9, 20, T.ink, { w: 800 }); text(c, 'Droite', W * .78, A.y + A.h * .9, 20, T.ink, { w: 800 }); }
  }
  col(id) { return PAL[SLOT[id]]; }
}
const film = () => { let v = null, was = 1e9; return [5, (c, t) => { if (t < was) { v?.close(); const none = () => { }; v = new Wood({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 11, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, foes: () => [], foe: () => null, name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, to: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) }); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + .3); }]; };
bucheron.demo = film();
