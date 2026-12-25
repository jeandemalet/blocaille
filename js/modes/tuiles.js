// Un tas de tuiles qui se recouvrent : on ne prend que celles du dessus. Trois pareilles, ou dix pile.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text, rrect } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { q as Q, o as O, p as P } from '../core/art.js';
import { sign } from './vif.js';

const H = 150, SLOTS = 7, HAND = 131, HUES = [1, 2, 3, 6, 7, 5], TINT = [0, 5, 7, 2, 4, 3, 6, 1, 2, 8], hueOf = v => TINT[v], inkOn = h => h === 3 || h === 4 ? '#16181D' : '#fff';
const over = (a, b) => b.z > a.z && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;
/** Un tas de n tuiles, en couches décalées d'une demi-tuile, le même à gauche et à droite. */
const heap = (r, n) => {
  const W = n < 20 ? 4 : n < 32 ? 5 : 6; for (let p = .5; ; p = Math.min(1, p + .03)) {
    const l = []; for (let z = 0; z < W - 1; z++) { const w = W - z; for (let j = 0; j < w; j++) for (let i = 0; i < w / 2; i++) { const a = { x: z / 2 + i, y: z / 2 + j, z }, m = w - 1 - i; if (r() > p || z && !l.some(o => o.z === z - 1 && over(o, a))) continue; l.push(a); if (m > i) l.push({ x: z / 2 + m, y: a.y, z }); } }
    if (l.length < n || !l.some(o => o.z > 1)) continue; l.length = n; const x0 = Math.min(...l.map(o => o.x)), x1 = Math.max(...l.map(o => o.x)), y0 = Math.min(...l.map(o => o.y)), y1 = Math.max(...l.map(o => o.y)); const Z = Math.min(19.5, 91 / (x1 - x0 + 1), 96 / (y1 - y0 + 1)); return l.map((o, i) => ({ i, Z, z: o.z, x: o.x, y: o.y, X: 50 + (o.x - (x0 + x1) / 2) * Z, Y: 61 + (o.y - (y0 + y1) / 2) * Z - o.z * Z * .11 }));
  }
};
/** Un ordre où chaque tuile est libre quand on la prend. */
const peel = (r, l) => { const left = new Set(l), out = []; while (left.size) { const t = r.pick([...left].filter(a => ![...left].some(b => over(a, b)))); left.delete(t); out.push(t); } return out; };
const THREE = [18, 27, 36, 45, 54], KINDS = [5, 6, 8, 9, 10], TEN = [16, 22, 30, 38, 46];
/** Trois par trois, deux familles ouvertes à la fois : il existe toujours un chemin. */
const threes = (r, l, n) => { const six = r.shuffle([0, 1, 2, 3, 4, 5]), pool = [...six.map(k => k + 6 * r.int(2))]; pool.push(...pool.map(k => (k + 6) % 12)); pool.length = KINDS[Math.min(n, 4)]; const open = []; let bag = [], left = l.length / 3; for (const t of peel(r, l)) { while (left && open.length < 2) { let k; do { if (!bag.length) bag = r.shuffle([...pool]); k = bag.pop(); } while (open.some(o => o.k === k)); open.push({ k, m: 3 }); left--; } const o = r.pick(open); t.k = o.k; if (!--o.m) open.splice(open.indexOf(o), 1); } return l; };
/** Par paquets de deux à quatre, chacun fait dix. */
const tens = (r, l) => { const p = peel(r, l); while (p.length) { let m = r.pick([2, 2, 3, 3, 4]); m = Math.min(m, p.length); if (p.length - m === 1) m += m > 2 ? -1 : 1; let v; do { v = Array.from({ length: m - 1 }, () => 1 + r.int(m === 2 ? 9 : 6)); v.push(10 - v.reduce((a, b) => a + b, 0)); } while (v[m - 1] < 1); for (const k of r.shuffle(v)) p.shift().k = k; } return l; };
const bank = new Map(), layout = (ten, seed, n) => { const key = `${ten} ${seed} ${n}`; if (!bank.has(key)) { if (bank.size > 40) bank.clear(); const r = rng(mix(seed, 7600 + n + (ten ? 50 : 0))), l = heap(r, (ten ? TEN : THREE)[Math.min(n, 4)]); bank.set(key, ten ? tens(r, l) : threes(r, l, n)); } return bank.get(key); };

class Tas extends Play {
  constructor(seed, salt, ten) { super(seed, salt); this.H = H; this.seed = seed; this.ten = ten; this.n = 0; this.pops = []; this.wait = 1; this.last = -9; this.build(); }
  build() { this.l = layout(this.ten, this.seed, this.n).map(o => ({ ...o, on: true, cx: o.X, cy: o.Y })); for (const a of this.l) a.up = this.l.filter(b => over(a, b)); this.hand = []; this.born = this.t; this.next = 0; }
  free(a) { return a.on && !a.up.some(b => b.on); }
  get sum() { return this.hand.reduce((a, o) => a + o.k, 0); }
  slot(i, n = this.hand.length) { if (!this.ten) return 50 + (i - 3) * 13; const g = Math.min(14, 88 / Math.max(1, n)); return 50 + (i - (n - 1) / 2) * g; }
  /** Tout ce qu'on tient retourne d'où il vient. */
  back() { for (const o of this.hand) { o.on = true; o.bk = this.t; } this.hand = []; this.plan = null; }
  recv(k) { const n = this.l.filter(o => o.on && o.hid).length, l = this.r.shuffle(this.l.filter(o => this.free(o) && !o.hid)).slice(0, Math.min(2 + k, 5 - n)); if (!l.length) return; for (const o of l) { o.hid = true; o.fl = this.t; } this.ev.push(['say', 'Retournées', 50, 16, 1]); }
  pick(o) {
    if (!this.free(o)) { o.no = this.t; this.ev.push(['sfx', 'tap', { vol: .3, rate: .6 }, 'tick']); return; } if (o.hid) { o.hid = false; o.fl = this.t; this.ev.push(['sfx', 'swish', { vol: .4, rate: 1.4 }, 'tick']); return; }
    o.on = false; const h = this.hand; if (this.ten) { h.push(o); this.count(); return; }
    let i = h.length; for (let j = 0; j < h.length; j++) if (h[j].k === o.k) i = j + 1; h.splice(i, 0, o); this.ev.push(['sfx', 'pick', { vol: .5, rate: 1 + i * .03 }, 'click']); const g = h.filter(e => e.k === o.k);
    if (g.length === 3) { const at = h.indexOf(g[0]); this.pops.push({ l: g, t: this.t, x: g.map((_, j) => this.slot(at + j)) }); this.hand = h.filter(e => e.k !== o.k); this.combo = this.t - this.last < 4 ? this.combo + 1 : 1; this.last = this.t; const v = 3 + Math.min(4, this.combo - 1); this.add(v, this.slot(at + 1), HAND - 14); this.ev.push(['note', Math.min(15, 4 + this.combo * 2), .8], ['burst', HUES[o.k % 6], this.slot(at + 1), HAND, 14, 260, 8]); if (this.combo % 3 === 0) this.ev.push(['say', `${this.combo} d'affilée`, 50, 112], ['send', 1]); this.clear(); return; }
    if (h.length >= SLOTS) { this.full = this.t + .3; }
  }
  /** La main : à dix elle part, au-delà elle retombe. */
  count() {
    const h = this.hand, s = this.sum; if (s < 10) { this.ev.push(['note', s, .55]); return; } if (s > 10) { this.full = this.t + .25; this.bad = this.t; return; }
    const n = h.length, v = [0, 1, 2, 4, 7, 11][n] ?? 11 + (n - 5) * 5; this.pops.push({ l: h, t: this.t, x: h.map((_, i) => this.slot(i)) }); this.hand = []; this.plan = null; this.add(v, 50, HAND - 16); this.ev.push(['note', Math.min(15, 6 + n * 2), .85], ['sfx', 'place', { vol: .4 }, 'heavy'], ['burst', 0, 50, HAND, 8 + n * 4, 240 + n * 30, 8]); if (n > 3) this.ev.push(['say', `${n} tuiles`, 50, 112], ['send', n - 3]); this.clear(); if (!this.next) this.stuck();
  }
  clear() { if (this.l.some(o => o.on) || this.hand.length) return; this.add(10, 50, 60); this.next = this.t + .8; this.ev.push(['sfx', 'win', { vol: .4 }, 'heavy'], ['ring', 3, 50, 62, 160], ['send', 1]); }
  /** Des tuiles à prendre dans l'ordre, qui font dix ; de préférence want d'un coup. */
  find(want) { const seen = new Set(); let best = null; const go = (l, s) => { if (s === 10) { if (!best || Math.abs(l.length - want) < Math.abs(best.length - want)) best = l; return; } if (l.length > 3 || best?.length === want) return; for (const o of this.l) { if (!o.on || s + o.k > 10 || l.includes(o) || o.up.some(b => b.on && !l.includes(b))) continue; const n = [...l, o], key = n.map(e => e.i).sort((a, b) => a - b).join(' '); if (seen.has(key)) continue; seen.add(key); go(n, s + o.k); } }; go([], 0); return best; }
  /** Plus rien ne fait dix parmi les tuiles libres : elles changent de chiffre. */
  stuck() { if (this.find(4)) return; const l = this.l.filter(o => o.on); tens(this.r, l); for (const o of l) { o.fl = this.t; o.hid = false; } this.ev.push(['say', 'Nouveaux chiffres', 50, 112], ['sfx', 'swish', { vol: .5 }]); }
  step(dt) {
    this.t += dt; if (this.next && this.t > this.next) { this.n++; this.build(); this.ev.push(['sfx', 'drop', { vol: .5 }]); }
    if (this.full && this.t > this.full) { this.full = 0; this.back(); this.hurt(this.ten ? .7 : 1.6); if (!this.ten) this.ev.push(['say', 'Plein', 50, 112, 1]); }
    const k = Math.min(1, dt * 20); for (const o of this.l) if (o.on && (o.cx !== o.X || o.cy !== o.Y)) { o.cx += (o.X - o.cx) * k; o.cy += (o.Y - o.cy) * k; if (Math.abs(o.cx - o.X) + Math.abs(o.cy - o.Y) < .05) { o.cx = o.X; o.cy = o.Y; } } this.hand.forEach((o, i) => { o.cx += (this.slot(i) - o.cx) * k; o.cy += (HAND - o.cy) * k; }); for (const p of this.pops) p.l.forEach((o, i) => { o.cx += (p.x[i] - o.cx) * k; o.cy += (HAND - o.cy) * k; }); if (this.pops.length) this.pops = this.pops.filter(p => this.t - p.t < .42);
  }
  down(x, y) { if (this.next || this.full || this.t < this.born + .3) return; if (y > HAND - 9) { if (this.ten && this.hand.length) { this.back(); this.ev.push(['sfx', 'swish', { vol: .4 }]); } return; } let b = null; for (const o of this.l) if (o.on && Math.abs(x - o.X) < o.Z / 2 + .4 && Math.abs(y - o.Y) < o.Z / 2 + .8 && (!b || o.z > b.z)) b = o; if (b) this.pick(b); }
  auto() {
    if (this.t < this.wait || this.next || this.full || this.t < this.born + .6) return; const lv = this.lv, r = this.rb; this.wait = this.t + lerp(1.35, .46, lv) * (.7 + r() * .6); const f = this.l.filter(o => this.free(o)); if (!f.length) return; const hid = f.find(o => o.hid); if (hid && r() < .6) { this.wait -= .35; return this.pick(hid); }
    if (this.ten) { if (!this.plan?.length) { if (this.hand.length) this.back(); this.plan = this.find(r() < lv * .5 ? 3 : 2); this.wait += lerp(1.4, .5, lv); return; } const o = this.plan[0]; if (r() < (1 - lv) * .07 || !this.free(o)) { this.plan = null; return; } if (!o.hid) this.plan.shift(); this.pick(o); return; }
    const cnt = {}, near = {}; for (const o of this.hand) cnt[o.k] = (cnt[o.k] ?? 0) + 1; for (const o of f) near[o.k] = (near[o.k] ?? 0) + 1; let b = null, top = -1e9; for (const o of f) { if (o.hid) continue; const c = cnt[o.k] ?? 0, m = near[o.k]; let v = c * 6 + (c + m >= 3 ? 9 : 0) - (this.hand.length > 4 && !c ? 8 : 0) + o.z * .6 + r() * (1 - lv) * 9; if (v > top) { top = v; b = o; } } if (b) this.pick(b);
  }
  look() { const m = [0, 0]; for (const o of this.l) if (o.on) m[o.i / 27 | 0] |= 1 << o.i % 27; return [this.n, ...m, ...this.hand.map(o => o.k)]; }
}
class Pareilles extends Tas { constructor(seed) { super(seed, 7601, false); } }
class Dizaine extends Tas { constructor(seed) { super(seed, 7611, true); } }

class TasView extends Stand {
  /** Une tuile : une tranche sombre, une face, un signe ou un chiffre. */
  tile(c, o, x, y, k = 1, dim = false) {
    const D = T.dark, t = this.s.t, u = clamp((t - (o.fl ?? -9)) / .26, 0, 1), e = 7.15, wx = Math.abs(Math.cos(u * Math.PI)), hid = u < .5 ? !o.hid : o.hid, ten = this.s.ten, h = ten ? hueOf(o.k) : 0, face = hid ? D ? '#59606D' : '#8D95A3' : ten ? COL[h] : D ? '#444B58' : '#FFFFFF', side = hid ? D ? '#30353F' : '#6D7583' : ten ? shade(COL[h], -.32) : D ? '#23272F' : '#B4BBC7';
    c.save(); c.translate(x, y); c.scale(k * Math.max(.04, wx), k); box(c, -e, -e + 1.9, e * 2, e * 2, 2.5, side); box(c, -e, -e, e * 2, e * 2, 2.5, face); if (hid) { c.strokeStyle = side; c.lineWidth = 1; rrect(c, -e + 2.4, -e + 2.4, e * 2 - 4.8, e * 2 - 4.8, 1.4); c.stroke(); } else if (ten) text(c, String(o.k), 0, .5, 10.2, inkOn(h), { w: 800 }); else sign(c, o.k, 0, 0, 4.7, HUES[o.k % 6]); if (dim) { c.fillStyle = D ? 'rgba(10,12,15,.58)' : 'rgba(52,60,76,.44)'; rrect(c, -e, -e, e * 2, e * 2 + 1.9, 2.5); c.fill(); } c.restore();
  }
  world(c, s, t) {
    const D = T.dark; for (const o of s.l) if (o.on) { const u = clamp((s.t - s.born - o.z * .09 - o.i % 7 * .015) / .24, 0, 1); if (u <= 0) continue; const no = s.t - (o.no ?? -9), w = no < .3 ? Math.sin(no * 50) * 1.1 * (1 - no / .3) : 0; c.globalAlpha = u; this.tile(c, o, o.cx + w, o.cy - (1 - ease.out(u)) * 16, o.Z / 15, !s.free(o)); } c.globalAlpha = 1;
    // Ce qu'on tient, en bas
    const X = 50 - 3.5 * 13 - 2, W = 7 * 13 + 4, bad = s.full && s.t < s.full || s.out, my = COL[SLOT[this.g.id] ?? 1]; box(c, X, HAND - 9.5, W, 19.5, 4, bad ? shade(COL[1], D ? -.35 : .45) : T.cell); if (s.ten) { const v = this.fill = lerp(this.fill ?? 0, s.pops.length && !s.hand.length ? 1 : Math.min(1, s.sum / 10), .25); if (v > .02) { c.save(); rrect(c, X, HAND - 9.5, W, 19.5, 4); c.clip(); c.fillStyle = bad ? COL[1] : shade(my, D ? -.4 : .55); c.fillRect(X, HAND - 9.5, W * v, 19.5); c.restore(); } if (!this.demo || s.sum) text(c, s.sum ? `${s.sum} sur 10` : 'Fais dix', 50, HAND - 15, 5.6, bad ? COL[1] : T.ink, { w: 700 }); } else for (let i = 0; i < SLOTS; i++) box(c, s.slot(i) - 5.6, HAND - 5.6, 11.2, 11.2, 2.2, D ? '#1A1D22' : '#CBD0D7');
    const small = s.ten ? Math.min(.92, 88 / Math.max(1, s.hand.length) / 14.6) : .82; for (const o of s.hand) this.tile(c, o, o.cx, o.cy, lerp(o.Z / 15, small, clamp((o.cy - o.Y) / (HAND - o.Y), 0, 1))); for (const p of s.pops) { const u = clamp((s.t - p.t - .15) / .22, 0, 1); p.l.forEach(o => this.tile(c, o, o.cx, o.cy - Math.sin(u * Math.PI) * 5, small * (1 + Math.sin(u * 2) * .2) * (1 - u * u))); }
    if (s.t < 3.2 && !this.demo) text(c, s.ten ? 'Prends des tuiles qui font dix' : 'Trois pareilles, et elles partent', 50, 12, 6, T.ink, { w: 700 });
  }
}
/** En petit : ce qui reste du tas, et la main. */
const peek = ten => (c, m, x, y, s, g) => { c.save(); rrect(c, x, y, s, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) { const l = layout(ten, g.seed, m[1]), k = s / 116, X = x + s / 2, Y = y + s * .43, on = o => m[2 + (o.i / 27 | 0)] >> o.i % 27 & 1, e = l[0].Z * .46 * k; for (const o of l) { if (!on(o)) continue; const dim = l.some(b => over(o, b) && on(b)), px = X + (o.X - 50) * k, py = Y + (o.Y - 61) * k; c.fillStyle = dim ? T.dark ? '#22262D' : '#AAB1BD' : ten ? COL[hueOf(o.k)] : T.dark ? '#59606D' : '#fff'; rrect(c, px - e, py - e, e * 2, e * 2, 1); c.fill(); if (!ten && !dim) dot(c, px, py, e * .55, COL[HUES[o.k % 6]]); } const h = m.slice(4); h.forEach((v, i) => box(c, X + (i - (ten ? (h.length - 1) / 2 : 3)) * 13 * k - e * .8, y + s - e * 2.1, e * 1.6, e * 1.6, 1, COL[ten ? hueOf(v) : HUES[v % 6]])); } c.restore(); };

export const pareilles = stand({
  id: 'pareilles', name: 'Trois pareilles', cat: 'tete', secs: 90, aim: true, peek: peek(false), rule: 'Prends les tuiles du dessus. Trois pareilles dans la main, et elles partent.',
  how: 'Seules les tuiles que rien ne recouvre se prennent. Ta main a sept places : si elle est pleine, tout retourne sur le tas et tu perds du temps. Un tas vidé vaut dix points. Trois triplés rapides retournent des tuiles chez un autre ; une touche les remet à l\'endroit.',
  art: Q(1.5, 8, 9.5, 'G', 2) + Q(13, 8, 9.5, 'G', 2) + Q(7.2, 2, 9.6, 'Y', 2) + P('M12 4.200L14.700 9.200H9.300Z', 'K') + Q(1.5, 19, 5, 'R', 1.2) + Q(9.5, 19, 5, 'R', 1.2) + Q(17.5, 19, 5, 'R', 1.2), demo: booth(Pareilles, TasView, { seed: 6, from: 1, secs: 8, top: 9, left: -17, zoom: .745 }),
}, Pareilles, TasView);
export const dizaine = stand({
  id: 'dizaine', name: 'Le tas de dix', cat: 'calcul', secs: 90, aim: true, peek: peek(true), rule: 'Prends les tuiles du dessus jusqu\'à faire dix pile.',
  how: 'Seules les tuiles que rien ne recouvre se prennent. À dix, elles partent ; au-delà, tout retourne sur le tas. Deux tuiles valent deux points, trois en valent quatre, quatre en valent sept. Touche ta main pour tout reposer. Quatre tuiles d\'un coup en retournent chez un autre.',
  art: Q(1.5, 9, 10, 'B', 2) + Q(12.5, 9, 10, 'R', 2) + Q(7, 1.5, 10, 'Y', 2) + P('M1.500 20H22.500V23H1.500Z', 'K') + O(12, 6.5, 2.4, 'K'), demo: booth(Dizaine, TasView, { seed: 3, from: 1, secs: 8, top: 9, left: -17, zoom: .745 }),
}, Dizaine, TasView);
