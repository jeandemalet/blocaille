import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, text, box, dot, rrect } from '../core/stand.js';
import { o as O, q as Q, l as L } from '../core/art.js';
import { ease, rng, mix } from '../core/util.js';

/* ---------- Volée ----------
 * Toutes les balles partent d'un coup dans la même direction. Chaque choc retire un à la brique, et le mur descend à chaque tir. */
const N = 7, C = 100 / N, ROWS = 9, H = 156, FLOOR = 146, BR = 1.75, V = 165, GAP = .05, LOW = .16, EVERY = 12, RING = new Set(['ball', 'split', 'rang', 'trio', 'force']), soft = o => RING.has(o.k) || o.k === 'mur';
/** Les rangées rares : un rond qui dédouble les balles, un rayon qui balaie la rangée, deux ronds reliés dont on ne prend qu'un, une brique d'or, un bloc d'acier. */
const RARE = ['split', 'rang', 'duo', 'or', 'mur', 'duo', 'split', 'rang', 'or'];
const tone = v => v < 6 ? 5 : v < 12 ? 2 : v < 20 ? 6 : v < 32 ? 1 : v < 50 ? 7 : 3;
class Wall extends Play {
  constructor(seed) { super(seed, 7950); this.seed = seed; this.H = H; this.pow = 1; this.l = []; this.b = []; this.n = 7; this.lx = 50; this.k = 0; this.ph = 'aim'; this.a = null; this.left = 0; this.pend = 0; this.done = 0; this.fall = 0; this.wait = 0; this.pop = []; this.row(); this.row(); this.row(); this.fall = 0; }
  /** Une rangée de plus en haut : la même suite pour tout le monde. */
  row() {
    for (const o of this.l) o.r++; const k = this.k++, r = this.r, cols = r.shuffle([...Array(N).keys()]), m = Math.min(5, 3 + r.int(2) + (k > 9 ? r.int(2) : 0)), hp = 2 + k * 1.05; for (let i = 0; i < m; i++) { const v = Math.max(1, Math.round(hp * r.range(.65, 1.25) * (r() < .16 ? 2 : 1))); this.l.push({ c: cols[i], r: 0, hp: v, top: v, hit: 0, k: k > 2 && i === 0 && k % 4 === 0 ? 'boom' : 'brick' }); } this.l.push({ c: cols[m], r: 0, k: 'ball', hit: 0 }); this.rare(k, cols.slice(m + 1)); this.grid();
  }
  /** Ce que la k-ième rangée a de rare, le même pour tous. free : les colonnes encore vides. */
  rare(k, free) {
    const q = rng(mix(this.seed, 7960 + k)), go = q(), pick = q(), u = q(), deck = rng(mix(this.seed, 7959)).shuffle([...RARE]); if (k < 1 || go > .62) return; const kind = pick < .7 ? deck[k % deck.length] : RARE[Math.floor(u * RARE.length)], line = this.l.filter(o => !o.r && o.k === 'brick');
    if (kind === 'or') line[0].k = 'or'; else if (kind === 'mur') Object.assign(line.at(-1), { k: 'mur', hp: 1e9 }); else if (kind === 'duo') { if (free.length < 2) return; const a = { c: free[0], r: 0, k: 'trio', hit: 0 }, b = { c: free[1], r: 0, k: 'force', hit: 0 }; a.mate = b; b.mate = a; this.l.push(a, b); } else if (free.length) this.l.push({ c: free[0], r: 0, k: kind, hit: 0 });
  }
  /** Une rangée envoyée par un autre : pleine, sauf un trou. */
  stone() { for (const o of this.l) o.r++; const hole = this.rb.int(N), v = Math.max(2, Math.round((2 + this.k) * .7)); for (let c = 0; c < N; c++) if (c !== hole) this.l.push({ c, r: 0, hp: v, top: v, hit: 0, k: 'brick', by: 1 }); this.grid(); }
  grid() { this.g = new Map(); for (const o of this.l) this.g.set(o.c + o.r * N, o); }
  at(x, y) { return x < 0 || x >= 100 || y < 0 ? null : this.g.get((x / C | 0) + (y / C | 0) * N) ?? null; }
  recv() { this.pend++; this.ev.push(['say', 'Une rangée pour toi', 50, 46, 1]); }
  /** Du doigt à l'angle du tir : vers le doigt, ou en tirant en arrière s'il est sous la balle. */
  aim(x, y) { let dx = x - this.lx, dy = y - (FLOOR - BR); if (dy > -5) { dx = -dx; dy = -Math.abs(dy) - .01; if (Math.hypot(dx, dy) < 5) return null; } const a = Math.atan2(dy, dx); return clamp(a, -Math.PI + LOW, -LOW); }
  down(x, y, id) { if (this.ph === 'fly') { if (!this.left && this.t > this.t0 + .5) this.call(); return; } this.hold = id; this.a = this.aim(x, y); } move(x, y, id) { if (this.hold === id) this.a = this.aim(x, y); }
  up(x, y, id, off) { if (this.hold !== id && id !== -1) return; this.hold = undefined; if (!off && this.ph === 'aim' && this.a !== null) this.shoot(this.a); this.a = null; }
  shoot(a) { this.ph = 'fly'; this.hitBy = this.pow; this.pow = 1; this.dir = [Math.cos(a), Math.sin(a)]; this.left = this.n; this.next = 0; this.t0 = this.t; this.land = null; this.chain = 0; this.idle = false; this.ev.push(['sfx', 'swish', { vol: .5 }, 'click']); }
  /** On rappelle les balles : elles tombent tout droit. */
  call() { if (this.called) return; this.called = true; for (const b of this.b) if (!b.home) { b.down = true; b.vx = 0; b.vy = V * 1.8; } this.ev.push(['sfx', 'drop', { vol: .4 }]); }
  hurtBrick(o, v = 1) {
    if (o.hp <= 0) return; o.hit = 1; if (o.k === 'mur') return; o.hp -= v; if (o.hp > 0) return; this.l.splice(this.l.indexOf(o), 1); this.g.delete(o.c + o.r * N); const x = (o.c + .5) * C, y = (o.r + .5) * C; if (o.k === 'or') { this.add(6, x, y); this.ev.push(['sfx', 'win', { vol: .4 }]); } else this.score++; this.done++; this.pop.push({ x, y, t: 0, c: tone(o.top) }); this.ev.push(['burst', tone(o.top), x, y, o.k === 'boom' ? 18 : 8, 220, 9], ['note', Math.min(15, ++this.chain), .5]);
    if (o.k === 'boom') { this.ev.push(['ring', 1, x, y, 90], ['shake', 8], ['sfx', 'boom', { vol: .5 }, 'heavy']); for (const e of [...this.l]) if (!soft(e) && Math.abs(e.c - o.c) < 2 && Math.abs(e.r - o.r) < 2) this.hurtBrick(e, Math.max(4, Math.round(o.top * 1.2))); } if (this.done % EVERY === 0) this.ev.push(['send', 1]);
  }
  drop1(o) { const i = this.l.indexOf(o); if (i >= 0) this.l.splice(i, 1); this.g.delete(o.c + o.r * N); }
  take(o, b) {
    if (o.k === 'split' || o.k === 'rang') {
      if (b.in === o) return; b.in = o; o.used = true; o.hit = 1; const y = (o.r + .5) * C; if (o.k === 'rang') { o.beam = this.t; this.ev.push(['toc', 50, y]); for (const e of this.l.filter(e => e.r === o.r && !soft(e))) this.hurtBrick(e, 1); return; }
      if (b.tmp || this.b.length > 130) return; const a = Math.atan2(b.vy, b.vx), v = Math.hypot(b.vx, b.vy); this.b.push({ x: b.x, y: b.y, vx: Math.cos(a + .32) * v, vy: Math.sin(a + .32) * v, tmp: true, in: o }); b.vx = Math.cos(a - .32) * v; b.vy = Math.sin(a - .32) * v; this.ev.push(['toc', b.x, b.y]); return;
    }
    if (o.mate) { this.drop1(o.mate); this.ev.push(['burst', 8, (o.mate.c + .5) * C, (o.r + .5) * C, 6, 160, 6]); } this.drop1(o); this.more = (this.more ?? 0) + (o.k === 'trio' ? 3 : o.k === 'ball' ? 1 : 0); if (o.k === 'force') this.pow = 2; if (o.k !== 'ball') this.ev.push(['say', o.k === 'trio' ? '+3 balles' : 'Force double', (o.c + .5) * C, (o.r + .5) * C - 4]); this.ev.push(['ring', SLOT[1], (o.c + .5) * C, (o.r + .5) * C, 40], ['sfx', 'pick', { vol: .5 }, 'tick']); }
  /** Une balle avance d'un petit pas, un axe après l'autre. */
  move1(b, d, sim) {
    if (!b.down) { const x = b.x + b.vx * d, sx = Math.sign(b.vx) * BR; let o = null; if (x < BR || x > 100 - BR) { b.vx *= -1; this.tap(sim); } else if ((o = this.solid(x + sx, b.y - BR * .7) ?? this.solid(x + sx, b.y + BR * .7))) { b.vx *= -1; this.touch(o, sim); } else b.x = x; }
    const y = b.y + b.vy * d, sy = Math.sign(b.vy) * BR; let o = null; if (y < BR) { b.vy = Math.abs(b.vy); this.tap(sim); } else if (!b.down && (o = this.solid(b.x - BR * .7, y + sy) ?? this.solid(b.x + BR * .7, y + sy))) { b.vy *= -1; this.touch(o, sim); } else b.y = y;
    if (!sim) { const e = this.at(b.x, b.y); if (e && RING.has(e.k)) this.take(e, b); else if (b.in && b.in !== e) b.in = null; }
  }
  tap() { } solid(x, y) { const o = this.at(x, y); return o && !RING.has(o.k) ? o : null; }
  touch(o, sim) { if (sim) { sim.v += o.k === 'mur' ? .1 : 1 + o.r * .3 + (o.k === 'boom' ? 1 : o.k === 'or' ? 2 : 0); sim.n++; } else { this.ev.push(['toc', (o.c + .5) * C, (o.r + .5) * C]); this.hurtBrick(o, this.hitBy); } }
  step(dt) {
    const t = this.t += dt; for (const o of this.l) o.hit = Math.max(0, o.hit - dt * 8); this.pop = this.pop.filter(p => (p.t += dt) < .25); this.fall = Math.max(0, this.fall - dt * 4.5); if (this.wait > 0) { this.wait -= dt; return; }
    if (this.ph !== 'fly') return; const u = t - this.t0, k = 1 + clamp((u - 2.2) * .55, 0, 2.6), d = dt * k; if (u > 11) this.call(); this.next -= dt; while (this.left && this.next <= 0) { this.next += GAP; this.left--; this.b.push({ x: this.lx, y: FLOOR - BR, vx: this.dir[0] * V, vy: this.dir[1] * V }); }
    for (const b of this.b) { if (b.home) { b.x = lerp(b.x, this.land, Math.min(1, dt * 16)); continue; } const m = Math.ceil(V * d / 1.6); for (let i = 0; i < m && !b.home; i++) { this.move1(b, d / m); if (b.y >= FLOOR - BR && b.vy > 0) { b.home = true; b.y = FLOOR - BR; this.land ??= clamp(b.x, 4, 96); } } }
    if (!this.left && this.b.every(b => b.home)) { this.lx = this.land ?? this.lx; this.b = []; this.l = this.l.filter(o => !o.used); this.n += 1 + (this.more ?? 0); this.more = 0; this.called = false; this.row(); this.fall = 1; this.wait = .16; if (this.pend) { this.pend--; this.stone(); this.fall = 2; } this.ph = 'aim'; this.ev.push(['sfx', 'place', { vol: .35, rate: .8 }]); if (this.l.some(o => o.r >= ROWS && !soft(o))) { const l = this.l.filter(o => o.r >= ROWS - 4); this.l = this.l.filter(o => o.r < ROWS - 4); this.grid(); for (const o of l) if (!soft(o)) this.ev.push(['burst', 8, (o.c + .5) * C, (o.r + .5) * C, 6, 240, 9]); this.hurt(1.6); this.add(-5, 50, 100); } else this.l = this.l.filter(o => o.r < ROWS); this.grid(); }
  }
  /** Le robot essaie des angles dans sa tête et garde le plus utile. */
  auto(dt) {
    if (this.ph === 'fly') { if (!this.left && this.t > this.t0 + 3.4 + (1 - this.lv) * 2) this.call(); return; } if (this.wait > 0) return; this.think = (this.think ?? .8) - dt; if (this.think > 0) return; this.think = .45 + (1 - this.lv) * 1.5 + this.rb() * .4;
    let best = -Math.PI / 2, top = -1; const m = 9 + Math.round(this.lv * 13); for (let i = 0; i < m; i++) { const a = -LOW - (i + this.rb()) / m * (Math.PI - LOW * 2), b = { x: this.lx, y: FLOOR - BR, vx: Math.cos(a) * V, vy: Math.sin(a) * V }, sim = { v: 0, n: 0 }; for (let j = 0; j < 260 && sim.n < 14; j++) { this.move1(b, .0095, sim); if (b.y > FLOOR - BR && b.vy > 0) break; } const v = sim.v * (1 + (this.rb() - .5) * (1.4 - this.lv)); if (v > top) { top = v; best = a; } } this.shoot(clamp(best + (this.rb() - .5) * (1 - this.lv) * .1, -Math.PI + LOW, -LOW));
  }
  look() { const l = []; for (const o of this.l) l.push((o.c + .5) * C, (o.r + .5) * C, RING.has(o.k) ? 2 : 6, RING.has(o.k) ? 0 : o.k === 'mur' ? 8 : o.k === 'or' ? 3 : tone(o.hp)); l.push(this.lx, FLOOR - 2, 4, 9); return l; }
}
class Bat extends Stand {
  ev(e) { const g = this.g, n = performance.now(); if (e[0] === 'toc' && n - (this.toc ?? 0) > 45) { this.toc = n; g.sfx('hit', { vol: .16, rate: 1.5 + Math.random() * .5 }); if (n - (this.bz ?? 0) > 120) { this.bz = n; g.buzz('tick'); } } }
  /** La visée : des points jusqu'au premier choc, puis un bout du rebond. */
  sight(c, s, t) {
    const a = s.a, b = { x: s.lx, y: FLOOR - BR, vx: Math.cos(a) * V, vy: Math.sin(a) * V }, col = COL[SLOT[this.g.id]]; let hits = 0, left = 1e9, d = 0; const sim = { get v() { return 0; }, set v(_) { }, get n() { return 0; }, set n(_) { hits++; } }; const off = (t * 22) % 5; for (let i = 0; i < 700 && left > 0; i++) { const vx = b.vx, vy = b.vy; s.move1(b, .004, sim); d += V * .004; left -= V * .004; if ((vx !== b.vx || vy !== b.vy) && left > 100) left = 22; if (b.y > FLOOR) break; if ((d - off) % 5 < V * .004 && d > 4) dot(c, b.x, b.y, left > 100 ? 1 : .55 + left / 50, left > 100 ? T.ink : col); }
  }
  world(c, s, t, dt) {
    const g = this.g, col = COL[SLOT[g.id]], off = -ease.io(clamp(s.fall, 0, 1)) * C - Math.max(0, s.fall - 1) * C, danger = s.l.some(o => o.r >= ROWS - 2 && !soft(o)); c.fillStyle = T.cell; c.fillRect(0, FLOOR, 100, H - FLOOR); c.fillStyle = danger ? COL[1] : T.line; c.globalAlpha = danger ? .55 + Math.sin(t * 8) * .35 : 1; for (let x = 1; x < 100; x += 5) c.fillRect(x, ROWS * C - .4, 3, .8); c.globalAlpha = 1; c.fillStyle = T.line; c.fillRect(0, FLOOR, 100, 1);
    if (s.a !== null && s.ph === 'aim' && s.wait <= 0) this.sight(c, s, t);
    for (const o of s.l) {
      const x = (o.c + .5) * C, y = (o.r + .5) * C + off; if (y < -C) continue; if (o.k === 'ball') { const z = 3.4 + Math.sin(t * 4 + o.c) * .35; c.strokeStyle = col; c.lineWidth = 1.1; c.beginPath(); c.arc(x, y, z + 1.6, 0, 7); c.stroke(); dot(c, x, y, z * .62, col); continue; }
      if (o.k === 'mur') { const z = C - 1.1, q = 1 + o.hit * .04; c.save(); c.translate(x, y); c.scale(q, q); box(c, -z / 2, -z / 2, z, z, 2.6, T.dark ? '#5B6371' : '#7C8594'); box(c, -z / 2, -z / 2, z, z - 2, 2.6, T.dark ? '#7C8594' : '#A9B1BD'); for (const a of [-1, 1]) for (const b of [-1, 1]) dot(c, a * z * .3, b * z * .3 - .8, .9, T.dark ? '#5B6371' : '#7C8594'); c.restore(); continue; }
      if (RING.has(o.k)) { const z = 4.6 + o.hit * .8, hue = COL[{ split: 5, rang: 7, trio: 2, force: 1 }[o.k]]; if (o.k === 'rang' && t - (o.beam ?? -9) < .12) { c.fillStyle = hue; c.fillRect(0, y - .9, 100, 1.8); } if (o.k === 'trio' && o.mate) { const X = (o.mate.c + .5) * C, a = Math.min(x, X) + 5.4, b = Math.max(x, X) - 5.4; c.strokeStyle = T.sub; c.lineWidth = .7; c.setLineDash([1.8, 1.8]); c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); c.setLineDash([]); } dot(c, x, y, z, hue); if (o.k === 'trio') text(c, '+3', x, y + .2, 5, '#fff', { w: 800 }); else if (o.k === 'force') text(c, 'x2', x, y + .2, 4.8, '#fff', { w: 800 }); else { c.strokeStyle = '#fff'; c.lineWidth = 1.1; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (o.k === 'split') { c.moveTo(x, y + 2.6); c.lineTo(x, y + .4); c.lineTo(x - 2.3, y - 2.2); c.moveTo(x, y + .4); c.lineTo(x + 2.3, y - 2.2); } else { c.moveTo(x - 2.9, y); c.lineTo(x + 2.9, y); c.moveTo(x - 1.6, y - 1.5); c.lineTo(x - 3, y); c.lineTo(x - 1.6, y + 1.5); c.moveTo(x + 1.6, y - 1.5); c.lineTo(x + 3, y); c.lineTo(x + 1.6, y + 1.5); } c.stroke(); } continue; }
      const k = o.k === 'or' ? 3 : tone(o.hp), z = C - 1.1, q = 1 + o.hit * .05; c.save(); c.translate(x, y); c.scale(q, q); box(c, -z / 2, -z / 2, z, z, 2.6, COL[k]); c.fillStyle = '#0000001f'; rrect(c, -z / 2, z / 2 - 2.2, z, 2.2, 1.1); c.fill(); if (o.hit > .2) { c.globalAlpha = o.hit * .45; box(c, -z / 2, -z / 2, z, z, 2.6, '#FFFFFF'); c.globalAlpha = 1; } const ink = k === 3 ? '#16181D' : '#FFFFFF', n = String(o.hp); if (o.k === 'boom') { c.strokeStyle = ink; c.lineWidth = .9; rrect(c, -z / 2 + 1.3, -z / 2 + 1.3, z - 2.6, z - 2.6, 1.7); c.setLineDash([2.2, 1.6]); c.stroke(); c.setLineDash([]); } if (o.k === 'or') { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.6 : 5.9, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r + .3); } c.fill(); } text(c, n, 0, .3, n.length > 2 ? 5.4 : 6.8, ink, { w: 800 }); c.restore();
    }
    for (const p of s.pop) { const u = p.t / .25; c.globalAlpha = 1 - u; const z = (C - 1) * (1 + u * .35); c.strokeStyle = COL[p.c]; c.lineWidth = 1.6 * (1 - u); rrect(c, p.x - z / 2, p.y - z / 2, z, z, 3); c.stroke(); c.globalAlpha = 1; }
    const big = (s.ph === 'aim' ? s.pow : s.hitBy) > 1 ? 1.35 : 1; for (const b of s.b) dot(c, b.x, b.y, BR * big, b.tmp ? COL[5] : col); if (s.ph === 'aim' || s.left) { dot(c, s.lx, FLOOR - BR * big, BR * big * (s.ph === 'aim' ? 1.35 : 1), col); const n = s.ph === 'aim' ? s.n : s.left; if (n) text(c, '\u00d7' + n, clamp(s.lx, 9, 91), FLOOR + 5.6, 5.4, T.ink, { w: 800 }); }
    if (s.ph === 'fly' && !s.left && t > s.t0 + 2.6 && !s.called && g.plays && !this.demo) { const y = FLOOR + 3.6 + Math.sin(t * 7) * .6; c.strokeStyle = T.sub; c.lineWidth = 1.2; c.lineCap = c.lineJoin = 'round'; for (const e of [0, 2.6]) { c.beginPath(); c.moveTo(47, y + e); c.lineTo(50, y + 2.4 + e); c.lineTo(53, y + e); c.stroke(); } if (!this.told) text(c, 'Touche pour rappeler les balles', 50, 134, 5, T.ink, { w: 700 }); } if (s.called) this.told = true;
    if (s.k < 4 && s.ph === 'aim' && s.a === null && !this.demo && t > .2 && g.plays) text(c, 'Glisse pour viser, lâche pour tirer', 50, 112, 5.4, T.ink, { w: 700 });
  }
}
export const volee = stand({
  id: 'volee', name: 'Volée', cat: 'blocs', secs: 90, trio: true, rule: 'Vise, lâche : toutes tes balles partent. Chaque choc retire un aux briques.',
  how: 'Le nombre dit combien de chocs il faut pour casser la brique. Une brique cassée rapporte un point. Le mur descend d\'un cran après chaque tir : s\'il passe la ligne, tu perds cinq points. Un rond vide donne une balle de plus, la fourche dédouble les balles, la double flèche balaie la rangée. Deux ronds reliés : tu n\'en prends qu\'un, trois balles ou un tir deux fois plus fort. La brique étoilée vaut six points, celle en pointillé explose, l\'acier ne casse pas. Douze briques cassées envoient une rangée chez un autre. Touche l\'écran pour rappeler les balles.',
  art: Q(2, 2, 9, 'B', 2) + Q(13, 2, 9, 'R', 2) + L('M12 21.500L7.500 13.500', 'K', 1.8) + O(12, 21, 2.300, 'K') + O(9.600, 17, 1.500, 'K') + O(7.200, 13.400, 1.500, 'K') + O(17.500, 15, 1.800, 'Y'), demo: booth(Wall, Bat, { seed: 6, from: 12, secs: 8 }),
}, Wall, Bat);
