// Dévisse : des plaques tenues par des vis, les unes sur les autres. On range les vis par trois, et les plaques se balancent puis tombent.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, rrect } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { o as O, p as P } from '../core/art.js';

const H = 152, HALF = 6.6, HEAD = 4.3, SPARE = 5, HUES = [1, 2, 3, 5, 6, 7], BX = [33, 67], BY = 12, SY = 31, slotX = i => 50 + (i - 2) * 11, holeX = (b, i) => BX[b] + (i - 1) * 9;
const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k); };
/** À quelle distance du cœur de la plaque se trouve ce point. */
const far = (l, x, y) => { let d = 1e9, inside = l.length > 2; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; d = Math.min(d, seg(x, y, a, b)); if (inside && (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) inside = false; } return inside ? 0 : d; };
const SHAPE = [r => { const L = r.range(11, 21); return [[-L, 0], [L, 0]]; }, r => { const s = r.range(11, 14); return [0, 1, 2].map(i => [Math.cos(i * 2.094) * s, Math.sin(i * 2.094) * s]); }, r => { const w = r.range(9, 13), h = r.range(9, 13); return [[-w, -h], [w, -h], [w, h], [-w, h]]; }];
class Etabli extends Play {
  constructor(seed) { super(seed, 9800); this.H = H; this.n = 0; this.fly = []; this.shut = []; this.build(); }
  /** Un nouvel assemblage. Il se défait toujours en partant du dessus, et les couleurs suivent cet ordre-là. */
  build() {
    const { r } = this, N = Math.min(13, 6 + this.n * 2); this.n++; for (let go = 0; ; go++) {
      const L = this.l = [], S = []; let bad = false; for (let i = 0; i < N && !bad; i++) { bad = true; for (let k = 0; k < 90; k++) { const p = SHAPE[r() < .56 ? 0 : r() < .6 ? 1 : 2](r), a = r() * 6.28, x = r.range(18, 82), y = r.range(58, 128), l = p.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]); if (l.some(([u, v]) => u < 9 || u > 91 || v < 48 || v > 140 || S.some(q => Math.hypot(q[0] - u, q[1] - v) < 9.4))) continue; S.push(...l); L.push({ p, a, x, y, w: 0, vy: 0, c: r.pick([2, 5, 4, 8, 3]), s: p.map(() => ({ c: 0 })), z: i }); bad = false; break; } }
      if (!bad && S.length % 3 === 0 || go > 200) break; }
    const order = []; for (const p of [...this.l].reverse()) order.push(...r.shuffle([...p.s])); const m = Math.floor(order.length / 3), kinds = r.shuffle([...HUES]).slice(0, Math.min(6, 3 + this.n)); for (let mess = 1.7; ; mess -= .12) {
      this.q = []; for (let i = 0; i < m; i++) { let c; do c = r.pick(kinds); while (c === this.q[i - 1]); this.q.push(c); } const l = this.q.flatMap((c, i) => [0, 1, 2].map(() => [i + r() * Math.max(0, mess), c])).sort((a, b) => a[0] - b[0]).map(e => e[1]); order.forEach((s, i) => s.c = l[i] ?? this.q[0]); if (mess <= 0 || this.sure(order.map(s => s.c))) break; }
    this.box = [{ c: this.q.shift(), n: 0 }, { c: this.q.shift(), n: 0 }]; this.slot = Array(SPARE).fill(0); this.born = this.t; this.end = 0; this.ready = this.t + .35;
  }
  /** Cet ordre passe-t-il sans remplir la réserve ? */
  sure(l) { const q = [...this.q], b = [[q.shift(), 0], [q.shift(), 0]], s = []; for (const c of l) { const o = b.find(e => e[0] === c); if (!o) { s.push(c); if (s.length > SPARE - 2) return false; continue; } o[1]++; while (true) { const f = b.find(e => e[1] === 3); if (!f) break; f[0] = q.shift(); f[1] = 0; for (let i = s.length - 1; i >= 0; i--) if (s[i] === f[0] && f[1] < 3) { s.splice(i, 1); f[1]++; } } } return true; }
  /** Où sont les coins d'une plaque, maintenant. */
  pts(p) { const c = Math.cos(p.a), s = Math.sin(p.a); return p.p.map(([u, v]) => [p.x + u * c - v * s, p.y + u * s + v * c]); }
  /** Cette vis est-elle cachée par une plaque du dessus ? */
  hid(p, x, y) { return this.l.some(o => o.z > p.z && !o.free && far(this.pts(o), x, y) < HALF + 1.2); }
  /** Les vis qu'on peut prendre. */
  open() { const l = []; for (const p of this.l) { if (p.free) continue; const q = this.pts(p); p.s.forEach((s, i) => { if (s.c && !this.hid(p, ...q[i])) l.push({ p, s, i, x: q[i][0], y: q[i][1] }); }); } return l; }
  recv(k) { for (let i = 0; i < k; i++) { const l = this.open().filter(e => !e.s.rust); if (l.length) this.rb.pick(l).s.rust = 2; } }
  down(x, y) { if (this.t < this.ready || this.end) return; let o = null, best = 8; for (const e of this.open()) { const d = Math.hypot(e.x - x, e.y - y); if (d < best) { best = d; o = e; } } if (o) this.take(o); else this.ev.push(['sfx', 'tap', { vol: .25 }]); }
  take({ p, s, i, x, y }) {
    if (s.rust) { s.rust--; s.jolt = this.t; this.ev.push(['sfx', 'hit', { vol: .5, rate: 1.5 }, 'click'], ['burst', 7, x, y, 6, 160, 5]); return; } const c = s.c; s.c = 0; const k = this.box.findIndex(b => b.c === c); this.ev.push(['sfx', 'tick', { vol: .7, rate: 1.4 }, 'click']);
    if (k >= 0) { this.ship(c, x, y, k, this.box[k].n++); this.ev.push(['note', 2 + this.box[k].n * 2]); } else { const j = this.slot.indexOf(0); if (j < 0) return; this.slot[j] = c; this.fly.push({ c, x, y, X: slotX(j), Y: SY, t: this.t, j }); }
    const left = p.s.filter(e => e.c).length; if (!left) { p.free = true; p.vy = -14; p.w += (this.rb() - .5) * 1.6; this.add(1, x, y - 8); this.ev.push(['sfx', 'drop', { vol: .5, rate: .8 }, 'heavy']); } else if (left === 1) { const h = p.s.findIndex(e => e.c); p.pin = this.pts(p)[h]; p.h = h; }
    this.tidy(); if (this.slot.every(e => e) && !this.end) { for (let j = 0; j < SPARE; j++) this.ev.push(['burst', this.slot[j], slotX(j), SY, 7, 220, 7]); this.lose = this.t; this.back(); this.add(-3, 50, 44); this.hurt(1.5); }
  }
  ship(c, x, y, k, i) { this.fly.push({ c, x, y, X: holeX(k, i), Y: BY, t: this.t, box: this.box[k], i }); }
  /** Une caisse pleine s'en va, la suivante arrive et prend ce qui l'attendait. */
  tidy() {
    for (let go = true; go;) { go = false; for (const [k, b] of this.box.entries()) if (b.n >= 3) { go = true; this.shut.push({ c: b.c, k, t: this.t + .3 }); this.combo = this.t - (this.lastBox ?? -9) < 4 ? this.combo + 1 : 1; this.lastBox = this.t; this.add(3, BX[k], BY + 14); this.ev.push(['chord', this.combo], ['sfx', 'done', { vol: .4 }, 'heavy']); if (this.combo > 1) this.ev.push(['send', 1]); const o = this.box[k] = { c: this.q.shift() ?? 0, n: 0, at: this.t + .3 }; if (o.c) this.slot.forEach((c, j) => { if (c === o.c && o.n < 3) { this.slot[j] = 0; this.ship(c, slotX(j), SY, k, o.n++); } }); } }
    if (!this.end && this.l.every(p => p.free)) { this.end = this.t + .9; this.add(5, 50, 80); this.ev.push(['say', 'Tout est démonté', 50, 70, 3], ['ring', 3, 50, 90, 140], ['sfx', 'win', { vol: .7 }, 'heavy']); }
  }
  /** Réserve pleine : ces vis-là sont perdues, et celles qui restent changent de couleur pour que tout se démonte encore. */
  back() { this.slot.fill(0); const l = []; for (const p of [...this.l].reverse()) for (const s of p.s) if (s.c) l.push(s); const kinds = [...new Set(l.map(s => s.c))]; for (const c of HUES) if (kinds.length < 3 && !kinds.includes(c)) kinds.push(c); this.q = []; for (let i = 0; i < Math.max(2, Math.ceil(l.length / 3)); i++) { let c; do c = this.rb.pick(kinds); while (c === this.q[i - 1]); this.q.push(c); } l.forEach((s, i) => s.c = this.q[Math.floor(i / 3)]); this.box = [0, 1].map(() => ({ c: this.q.shift(), n: 0, at: this.t })); }
  step(dt) {
    this.t += dt; this.fly = this.fly.filter(f => this.t - f.t < .3); this.shut = this.shut.filter(b => this.t - b.t < .5); for (const p of this.l) {
      if (p.free) { p.vy += 210 * dt; p.y += p.vy * dt; p.a += p.w * dt; } else if (p.pin) { const [u, v] = p.p[p.h], c = Math.cos(p.a), s = Math.sin(p.a), dx = -(u * c - v * s), dy = -(u * s + v * c), d2 = dx * dx + dy * dy; p.w += 133 * dx / d2 * dt; p.w *= Math.exp(-1.5 * dt); p.a += p.w * dt; const C = Math.cos(p.a), S = Math.sin(p.a); p.x = p.pin[0] - (u * C - v * S); p.y = p.pin[1] - (u * S + v * C); } }
    if (this.end && this.t > this.end) this.build();
  }
  auto() {
    if (this.t < this.ready || this.end) return; this.mind ??= this.t + lerp(1.25, .34, this.lv) * (.7 + this.rb() * .7); if (this.t < this.mind) return; this.mind = null; const l = this.open(); if (!l.length) return; const full = this.slot.filter(e => e).length, val = e => (this.box.some(b => b.c === e.s.c) ? 10 : this.q[0] === e.s.c ? 4 - full : 1 - full) + e.p.z * .12 + (e.s.rust ? -2 : 0) - e.p.s.filter(s => s.c).length * .3; this.take(this.rb() < .05 + (1 - this.lv) * .16 ? this.rb.pick(l) : l.reduce((a, b) => val(b) > val(a) ? b : a));
  }
  look() { const l = []; for (const p of this.l) { if (p.free) continue; for (const [i, [x, y]] of this.pts(p).entries()) if (p.s[i].c) l.push(x, y, 5, p.s[i].c); } return l; }
}
class Atelier extends Stand {
  ev([k, n]) { if (k === 'chord') for (let i = 0; i < 3; i++) this.g.note(4 + n + i * 2, { vol: .5 }); }
  screw(c, x, y, col, a = 0, k = 1, rust) { const r = HEAD * k; dot(c, x, y + .6 * k, r, 'rgba(14,16,20,.28)'); dot(c, x, y, r, rust ? '#8A5A3A' : COL[col]); c.globalAlpha *= .3; dot(c, x - r * .22, y - r * .26, r * .62, '#FFFFFF'); c.globalAlpha /= .3; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = rust ? '#4B2F1E' : shade(COL[col], -.55); const w = r * .3, h = r * 1.2; c.fillRect(-h / 2, -w / 2, h, w); c.fillRect(-w / 2, -h / 2, w, h); if (rust) dot(c, 0, 0, r * .46, COL[col]); c.restore(); }
  crate(c, k, col, n, y, lid = 0) { const x = BX[k], w = 30; box(c, x - w / 2, y - 7.5, w, 15, 4, COL[col]); c.globalAlpha *= .2; box(c, x - w / 2, y - 7.5, w, 4, 3, '#FFFFFF'); c.globalAlpha /= .2; for (let i = 0; i < 3; i++) dot(c, holeX(k, i), y, 3.6, shade(COL[col], -.45)); if (lid > 0) box(c, x - w / 2, y - 7.5 - (1 - lid) * 16, w, 15, 4, shade(COL[col], .16)); }
  world(c, s, t) {
    const D = T.dark, now = s.t, u = ease.out(clamp((now - s.born) / .4, 0, 1)); box(c, 3, 42, 94, H - 45, 6, T.cell);
    // Les plaques, de la plus basse à la plus haute
    c.save(); rrect(c, 3, 42, 94, H - 45, 6); c.clip(); c.translate(0, (1 - u) * -80); c.lineJoin = c.lineCap = 'round'; for (const p of s.l) {
      if (p.free && p.y > H + 40) continue; const l = s.pts(p), path = (dx, dy) => { c.beginPath(); l.forEach(([x, y], i) => i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)); if (l.length > 2) c.closePath(); }, base = shade(COL[p.c], D ? -.42 : .46), lay = (dx, dy, w, col) => { path(dx, dy); c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.stroke(); if (l.length > 2) c.fill(); };
      c.globalAlpha = D ? .4 : .16; lay(.9, 2, HALF * 2, '#0E1014'); c.globalAlpha = 1; lay(0, .9, HALF * 2, shade(COL[p.c], D ? -.62 : .12)); lay(0, 0, HALF * 2, base); c.globalAlpha = D ? .12 : .4; lay(0, -.5, HALF * 2 - 3.4, '#FFFFFF'); c.globalAlpha = 1; lay(0, 0, HALF * 2 - 4.2, base);
      l.forEach(([x, y], i) => { const e = p.s[i]; if (!e.c) { dot(c, x, y, 2.7, D ? '#14171C' : shade(COL[p.c], -.35)); return; } const j = e.jolt ? clamp(1 - (now - e.jolt) / .2, 0, 1) : 0, dim = !p.free && s.hid(p, x, y); this.screw(c, x + Math.sin(now * 70) * j * .8, y, e.c, p.z + i + p.a, 1, e.rust); if (dim) { c.globalAlpha = .45; dot(c, x, y, HEAD, base); c.globalAlpha = 1; } }); }
    c.restore();
    // Les caisses, puis la réserve
    s.box.forEach((b, k) => { const a = b.at ? ease.out(clamp((now - b.at - .15) / .3, 0, 1)) : 1; if (!b.c || a <= 0) return; const y = BY - (1 - a) * 26; this.crate(c, k, b.c, b.n, y); const air = s.fly.filter(f => f.box === b).map(f => f.i); for (let i = 0; i < b.n; i++) if (!air.includes(i)) this.screw(c, holeX(k, i), y, b.c, i, .84); });
    for (const b of s.shut) { const q = now - b.t, lid = clamp(q / .16, 0, 1), y = BY - clamp((q - .2) / .28, 0, 1) ** 3 * 28; if (q > -.02) this.crate(c, b.k, b.c, 3, y, lid); else { this.crate(c, b.k, b.c, 3, BY); for (let i = 0; i < 3; i++) if (i < 2 || q > -.05) this.screw(c, holeX(b.k, i), BY, b.c, i, .84); } }
    if (!this.demo) s.q.slice(0, 1).forEach(q => { box(c, 91, BY - 4, 7, 7, 2, COL[q]); }); const n = s.slot.filter(e => e).length, hot = n >= 4 ? .5 + .5 * Math.sin(t * 10) : 0; box(c, 50 - 29, SY - 6.5, 58, 13, 6.5, T.cell); if (hot) { c.globalAlpha = hot * .45; box(c, 50 - 29, SY - 6.5, 58, 13, 6.5, COL[1]); c.globalAlpha = 1; } for (let j = 0; j < SPARE; j++) { dot(c, slotX(j), SY, 3.7, T.line); if (s.slot[j] && !s.fly.some(f => f.j === j)) this.screw(c, slotX(j), SY, s.slot[j], j, .9); }
    for (const f of s.fly) { const k = ease.io(clamp((now - f.t) / .3, 0, 1)); this.screw(c, lerp(f.x, f.X, k), lerp(f.y, f.Y, k) - Math.sin(k * Math.PI) * 7, f.c, k * 9, 1 + Math.sin(k * Math.PI) * .35 - k * .12); }
  }
}
export const vis = stand({
  id: 'vis', name: 'Dévisse', cat: 'tete', secs: 80, rule: 'Touche les vis pour remplir les caisses de leur couleur. Fais tomber toutes les plaques.',
  how: 'Une caisse se ferme avec trois vis de sa couleur, et la suivante arrive. Une vis sans caisse attend dans la réserve : cinq d\'un coup, et tu perds trois points et du temps. Une vis cachée sous une plaque ne se prend pas. Deux caisses coup sur coup rouillent une vis chez un autre : il lui faudra trois touches.',
  art: P('M5.500 3.500L18.500 14.500', 'B') + `<path d="M6 7L18 17" stroke="#4B9AB3" stroke-width="7" stroke-linecap="round" fill="none"/>` + O(6, 7, 2.6, 'R') + O(18, 17, 2.6, 'Y'), demo: booth(Etabli, Atelier, { seed: 6, from: 1, secs: 9, top: 0, zoom: .66, left: -26 }),
}, Etabli, Atelier);
