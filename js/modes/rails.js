// Les aiguillages : les trains descendent tout seuls, on bascule les voies pour que chacun rentre dans la gare de sa couleur.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 150, TOP = 2, END = 131, CAR = 7.2, HUES = [1, 2, 3, 6, 7, 5], hyp = Math.hypot, soft = u => u * u * (3 - 2 * u);
class Rails extends Play {
  constructor(seed) { super(seed, 7631); this.H = H; this.n = -1; this.good = 0; this.extra = 0; this.jobs = []; this.fresh(); }
  /** Un réseau tiré au sort : un arbre de voies, une gare au bout de chacune. */
  fresh() {
    const { r } = this, n = ++this.n, k = this.k = Math.min(6, [3, 4, 4, 5, 5, 6][n] ?? 5 + r.int(2)), hues = r.shuffle([...HUES]).slice(0, k), w = 100 / k; this.knots = []; let leaf = 0;
    const grow = (m, deep) => { if (m === 1) { const i = leaf++; return { x: w * (i + .5), y: END, c: hues[i], deep }; } const cut = m === 2 ? 1 : clamp(Math.round(m / 2 + r.range(-1, 1)), Math.max(1, m - 4), Math.min(m - 1, 4)), o = { deep, sel: r.int(2) }; o.a = [grow(cut, deep + 1), grow(m - cut, deep + 1)]; o.x = (o.a[0].x + o.a[1].x) / 2; this.knots.push(o); return o; };
    const root = grow(k, 0), far = Math.max(...this.knots.map(o => o.deep)); for (const o of this.knots) o.y = 30 + o.deep * (END - 34 - 20) / Math.max(1, far) * (far ? 1 : 0) + (far ? 0 : 26) + (o.deep ? r.range(-3, 3) : 0); this.root = root; this.gate = { x: clamp(root.x + r.range(-16, 16), 14, 86), y: TOP - 16 }; this.hues = hues; this.trains = []; this.todo = Math.min(16, 7 + n * 2); this.next = this.t + .7; this.last = 0; this.from = this.t; this.over = 0;
  }
  get speed() { return Math.min(37, 21 + this.t * .13 + this.n); } get gap() { return Math.max(1.05, 2.55 - this.t * .013 - this.n * .07); }
  recv() { this.extra++; this.ev.push(['say', 'Un express', 50, 60]); }
  at(tr, d) { let i = 0; while (i < tr.L.length - 1 && d > tr.L[i]) d -= tr.L[i++]; const a = tr.R[i], b = tr.R[i + 1], u = d / tr.L[i], q = clamp(u, 0, 1), dx = (b.x - a.x) * 6 * q * (1 - q), dy = b.y - a.y; return [lerp(a.x, b.x, soft(q)), lerp(a.y, b.y, u < 0 ? u : u), Math.atan2(dy, dx)]; }
  lead(tr, b) { const a = tr.R.at(-1); tr.R.push(b); tr.L.push(hyp(b.x - a.x, b.y - a.y) * 1.03); tr.sum += tr.L.at(-1); }
  launch(c, fast) { const tr = { c, fast, R: [this.gate], L: [], sum: 0, d: 0, id: this.todo }; this.lead(tr, this.root); this.trains.push(tr); }
  down(x, y) { let best = null, z = 13; for (const o of this.knots) { const d = hyp(o.x - x, o.y - y); if (d < z) { z = d; best = o; } } if (best) this.flip(best); }
  flip(o) { o.sel ^= 1; o.when = this.t; this.ev.push(['sfx', 'place', { vol: .5, rate: 1.3 }, 'click']); }
  step(dt) {
    const t = this.t += dt; if (this.over) { if (t > this.over) this.fresh(); return; } if (this.todo > 0 && t > this.next) { const fast = this.extra > 0 && this.todo > 1; if (fast) this.extra--; else this.todo--; let c; do c = this.r.pick(this.hues); while (c === this.last && this.r() < .7); this.last = c; this.launch(c, fast); this.next = t + (fast ? .9 : this.gap) * this.r.range(.85, 1.2); }
    for (const tr of this.trains) {
      tr.d += this.speed * (tr.fast ? 1.45 : 1) * dt; if (tr.d < tr.sum) continue; const o = tr.R.at(-1); if (o.a) { this.lead(tr, o.a[o.sel]); this.ev.push(['clac']); continue; } if (tr.done) { if (tr.d > tr.sum + CAR * 2) tr.dead = true; continue; } tr.done = true; const ok = o.c === tr.c; o.hit = t; o.ok = ok;
      if (ok) { this.good++; this.combo++; this.add(2 + (tr.fast ? 2 : 0) + (this.combo >= 6 ? 1 : 0), o.x, END - 14); this.ev.push(['note', 2 + Math.min(12, this.combo), .7], ['ring', o.c, o.x, END + 5, 60]); if (this.combo % 8 === 0) this.ev.push(['send', 1]); } else { this.combo = 0; this.add(-2, o.x, END - 14); this.ev.push(['sfx', 'crash', { vol: .5 }, 'fall'], ['shake', 7], ['burst', tr.c, o.x, END + 3, 12, 300, 9]); }
    }
    this.trains = this.trains.filter(tr => !tr.dead); if (!this.todo && !this.trains.length) { this.over = t + .75; this.add(3, 50, 70); this.ev.push(['say', 'Réseau suivant', 50, 58], ['sfx', 'done', { vol: .6 }, 'heavy']); }
  }
  leads(o, c) { return o.c === c || !!o.a?.some(e => this.leads(e, c)); }
  /** Un robot règle chaque aiguillage pour le prochain train qui y passe. */
  auto() {
    const { t, lv, rb } = this; if (t < (this.think ?? 0)) return; this.think = t + lerp(.5, .14, lv) * (.7 + rb() * .6); const due = []; for (const tr of this.trains) { if (tr.done) continue; let o = tr.R.at(-1), left = tr.sum - tr.d; while (o.a) { const i = o.a.findIndex(e => this.leads(e, tr.c)); due.push([left / this.speed, o, i, tr]); const e = o.a[i]; if (!e) break; left += hyp(e.x - o.x, e.y - o.y); o = e; } } due.sort((a, b) => a[0] - b[0]); const seen = new Set();
    for (const [w, o, i, tr] of due) { if (seen.has(o)) continue; seen.add(o); if (w > 2.4 || o.sel === i) continue; tr.slip ??= rb() < (1 - lv) * .2 ? new Set([o]) : new Set(); if (tr.slip.has(o)) continue; this.flip(o); return; }
  }
  look() { return [...this.knots.flatMap(o => [o.x, o.y, 4, 0]), ...this.knots.flatMap(o => o.a.filter(e => e.c).flatMap(e => [e.x, END + 6, 6, e.c])), ...this.trains.flatMap(tr => { const [x, y] = this.at(tr, tr.d); return y > 0 && y < END ? [x, y, 4, tr.c] : []; })]; }
}
class RailsView extends Stand {
  ev([k]) { if (k === 'clac') this.g.sfx('tick', { vol: .35, rate: .7 }); }
  track(c, a, b, on, live) { const dark = T.dark, bed = dark ? '#2B313C' : '#D9DDE4', tie = dark ? '#3A4250' : '#C3C9D3', rail = on ? dark ? '#C3C9D3' : '#5B6371' : dark ? '#4B5464' : '#AEB5C0', P = [], n = 16; for (let i = 0; i <= n; i++) { const u = i / n; P.push([lerp(a.x, b.x, soft(u)), lerp(a.y, b.y, u)]); } line(c, bed, 7, ...P); const l = hyp(b.x - a.x, b.y - a.y), m = Math.round(l / 3.6); for (let i = 1; i < m; i++) { const u = i / m, x = lerp(a.x, b.x, soft(u)), y = lerp(a.y, b.y, u), q = Math.atan2(b.y - a.y, (b.x - a.x) * 6 * u * (1 - u)) + Math.PI / 2; line(c, tie, 1.1, [x - Math.cos(q) * 2.7, y - Math.sin(q) * 2.7], [x + Math.cos(q) * 2.7, y + Math.sin(q) * 2.7]); } void live; for (const s of [-1.6, 1.6]) line(c, rail, .9, ...P.map(([x, y], i) => { const u = i / n, q = Math.atan2(b.y - a.y, (b.x - a.x) * 6 * u * (1 - u)) + Math.PI / 2; return [x + Math.cos(q) * s, y + Math.sin(q) * s]; })); }
  car(c, x, y, a, k, head, fast) { c.save(); c.translate(x, y); c.rotate(a - Math.PI / 2); const col = COL[k]; box(c, -2.9, -3.1, 5.8, 6.6, 1.6, shade(col, -.3)); box(c, -2.9, -3.3, 5.8, 6, 1.6, col); if (head) { eyes(c, 0, .9, 1.05, 0, .8, false); if (fast) { c.fillStyle = COL[3]; c.beginPath(); c.moveTo(-1.6, -4.4); c.lineTo(1.6, -4.4); c.lineTo(0, -8.4 - Math.random() * 1.6); c.fill(); } } else box(c, -1.7, -1.9, 3.4, 3.2, .8, shade(col, .28)); c.restore(); }
  world(c, s, t) {
    const dark = T.dark, turn = clamp((s.t - s.from) / .4, 0, 1), out = s.over ? clamp(1 - (s.over - s.t) / .35, 0, 1) : 0; void t; c.save(); c.translate((1 - ease.out(turn)) * (s.n ? 104 : 0) - ease.io(out) * 104, 0); this.track(c, s.gate, s.root, true); const l = [...s.knots].sort((a, b) => b.deep - a.deep); for (const o of l) { this.track(c, o, o.a[1 - o.sel], false); } for (const o of l) this.track(c, o, o.a[o.sel], true);
    for (const o of s.knots) for (const e of o.a) if (e.c) { const k = COL[e.c], h = clamp(1 - (s.t - (e.hit ?? -9)) / .35, 0, 1), w = Math.min(8, 47 / s.k), y = END + 3 - (e.ok ? Math.sin(h * Math.PI) * 2.4 : 0), x = e.x + (e.ok ? 0 : Math.sin(h * 24) * h * 1.6); box(c, x - w, y, w * 2, 17, 2, shade(k, -.28)); box(c, x - w, y, w * 2, 15, 2, k); c.fillStyle = shade(k, -.18); c.beginPath(); c.moveTo(x - w - 1.4, y + 2.6); c.lineTo(x, y - 5.4); c.lineTo(x + w + 1.4, y + 2.6); c.fill(); box(c, x - w * .46, y + 5, w * .92, 12, w * .4, dark ? '#0E1014' : '#2B303A'); }
    for (const tr of s.trains) for (let i = 2; i >= 0; i--) { const d = tr.d - i * CAR; if (d < -20) continue; const [x, y, a] = s.at(tr, d); if (y > END + 1) continue; this.car(c, x, y, a, tr.c, !i, tr.fast); }
    for (const o of s.knots) { const u = clamp((s.t - (o.when ?? -9)) / .16, 0, 1), to = o.a[o.sel], back = o.a[1 - o.sel], A = e => Math.atan2(26, clamp(e.x - o.x, -24, 24)), a = lerp(A(back), A(to), ease.out(u)), q = 1 + (1 - u) * .16; dot(c, o.x, o.y + .8, 6.4 * q, dark ? '#0B0D10' : '#9AA3B2'); dot(c, o.x, o.y, 6.4 * q, dark ? '#F1F3F6' : '#16181D'); c.save(); c.translate(o.x, o.y); c.rotate(a); const k = dark ? '#16181D' : '#fff'; line(c, k, 1.7, [-3, 0], [2.4, 0]); line(c, k, 1.7, [.4, -2.3], [3, 0], [.4, 2.3]); c.restore(); } c.restore();
    for (let i = 0; i < Math.min(16, s.todo); i++) dot(c, 5 + i % 8 * 3.4, 6 + (i / 8 | 0) * 3.4, 1.1, i < 0 ? T.cell : COL[SLOT[this.g.id]]);
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 6 && !this.s.n) text(c, 'Touche un rond pour changer la voie', g.W / 2, this.F.y + this.u * 141 - this.u * 24, 17, T.ink, { w: 700, max: g.W - 40 }); }
}
export const rails = stand({
  id: 'rails', name: 'Aiguillages', secs: 90, trio: true, rule: 'Bascule les voies pour que chaque train rentre dans la gare de sa couleur.',
  how: 'Touche un rond pour changer de côté. Un train bien rentré rapporte deux points, trois à partir de six d\'affilée ; une erreur en coûte deux. Quand tout le monde est passé, un nouveau réseau arrive, avec plus de gares. Huit trains de suite envoient un express chez un autre.',
  art: L('M12 1V7C12 11 5.5 10 5.5 15', 'G', 2.6) + L('M12 7C12 11 18.5 10 18.5 15', 'K', 2.6) + O(12, 7.4, 3, 'K') + O(12, 7.4, 1.3, 'W') + Q(1.5, 15, 8, 'B') + Q(14.5, 15, 8, 'R') + Q(4, 18.5, 3, 'K') + Q(17, 18.5, 3, 'K'), demo: booth(Rails, RailsView, { seed: 12, from: 25, secs: 8, top: 18, zoom: .76, left: -16 }),
}, Rails, RailsView);
export { Rails };
