import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';

// Des jeux pensés pour trois : terrains à trois côtés égaux, rôles en boucle, alliances d'un instant. Jouables de deux à six.
/* ---------- Bluff ---------- */
const BLUFFS = 9;
export const bluff = {
  id: 'bluff', name: 'Bluff', rule: 'Choisis un nombre en secret. À deux dessus, personne ne l\'a.', secs: 0, referee: true, rounds: true, trio: true,
  server(s) {
    const m = s.ids.length + 2; let r = -1, v = [], pick = {}, open = false, end = 0; const fresh = () => { let x; do x = 1 + s.rng.int(8); while (v.includes(x)); return x; }; for (let i = 0; i < m; i++) v[i] = fresh();
    const begin = () => { if (++r >= BLUFFS || !s.alive().length) return s.end(.2); pick = {}; open = true; end = Math.max(s.now(), s.at) + (r ? 7000 : 9000); s.all({ r, v, end }); };
    const show = () => {
      if (!open) return; open = false; const by = v.map((_, i) => s.ids.filter(id => pick[id] === i)); s.all({ rev: pick, v }); s.after(.75, () => by.forEach((l, i) => l.length === 1 && s.add(l[0], v[i])));
      s.after(2.5, () => { v = v.map((x, i) => by[i].length ? 0 : Math.min(15, x + 2)); for (let i = 0; i < m; i++) if (!v[i]) v[i] = fresh(); begin(); });
    };
    const all = () => open && s.alive().every(i => pick[i] !== undefined) && s.after(.3, show);
    return { init: begin, lost: all, on(id, d) { if (!open || d.r !== r || pick[id] !== undefined || !Number.isInteger(d.p) || d.p < 0 || d.p >= m) return; pick[id] = d.p; s.all({ in: id }); all(); }, tick() { if (open && s.now() > end + 250) show(); } };
  },
  client: g => new Bluff(g),
  bot(b) { let r = -1, v = [], at = 1e15; return { on(_, d) { if (d.r !== undefined) { r = d.r; v = d.v; at = Math.max(b.now(), b.at) + 900 + b.rng() * 2600; } }, tick() { if (b.now() < at) return; at = 1e15; const w = v.map(x => x ** (1.3 - b.level * .5)), t = w.reduce((p, q) => p + q, 0); let k = b.rng() * t, i = 0; while (i < v.length - 1 && (k -= w[i]) > 0) i++; b.send({ r, p: i }); } }; },
};
class Bluff {
  constructor(g) { this.g = g; this.v = []; this.r = -1; this.in = new Set(); }
  layout() { const A = this.g.area, m = this.g.ids.length + 2, cols = this.g.bar ? m < 6 ? m : Math.ceil(m / 2) : m < 5 ? 2 : 3, rows = Math.ceil(m / cols); this.cols = cols; this.q = Math.min((A.w - 32) / cols, (A.h - 96) / rows, 150); this.y = A.y + 62 + Math.max(0, A.h - 96 - this.q * rows) * .35; this.rows = rows; }
  box(i) { const n = this.v.length || this.g.ids.length + 2, row = i / this.cols | 0, k = Math.min(this.cols, n - row * this.cols), x = (this.g.W - k * this.q) / 2 + (i % this.cols) * this.q; return { x, y: this.y + row * this.q, cx: x + this.q / 2, cy: this.y + (row + .5) * this.q }; }
  seat(id) { const g = this.g, n = g.ids.length, w = Math.min(64, (g.W - 24) / n); return { x: g.W / 2 + (g.ids.indexOf(id) - (n - 1) / 2) * w, y: g.area.y + 22 }; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.r !== undefined) { this.old = this.v; Object.assign(this, { r: d.r, v: d.v, end: d.end, in: new Set(), mine: null, rev: null, born: now, done: false }); this.layout(); if (d.r) g.sfx('swish', { vol: .5 }); g.side = `${d.r + 1} sur ${BLUFFS}`; }
    if (d.in !== undefined) { this.in.add(d.in); if (d.in !== g.id) g.sfx('tick', { vol: .6 }); } if (d.rev) { this.rev = d.rev; this.rt = now; this.done = false; g.sfx('swish'); }
  }
  down(p) {
    const g = this.g; if (this.rev || this.mine !== null || this.r < 0) return; const i = this.v.findIndex((_, i) => { const b = this.box(i); return p.x >= b.x && p.x < b.x + this.q && p.y >= b.y && p.y < b.y + this.q; }); if (i < 0) return;
    this.mine = i; this.mt = performance.now(); g.send({ r: this.r, p: i }); g.sfx('place'); g.buzz('click');
  }
  draw(c) {
    const { g, q } = this, now = performance.now(); if (this.r < 0) return; const e = this.rev ? now - this.rt : -1, on = i => g.ids.filter(id => this.rev?.[id] === i), hit = e > 700;
    if (hit && !this.done) { this.done = true; let good = 0, bad = 0; this.v.forEach((x, i) => { const l = on(i), b = this.box(i); if (l.length === 1) { g.gain(x, b.cx, b.cy - q * .2, { size: l[0] === g.id ? 44 : 26, color: g.color(l[0]) }); if (l[0] === g.id) good = x; } if (l.length > 1) { bad = 1; for (const id of l) g.fx.burst(b.cx, b.cy, SLOT[id], 12, 280, 12); if (l.includes(g.id)) bad = 2; } }); if (bad) { g.sfx('crash', { vol: bad > 1 ? 1 : .5 }); g.fx.shake(bad > 1 ? 14 : 5); if (bad > 1) g.buzz('fall'); } if (good) { chord(2, Math.min(6, 2 + (good / 3 | 0)), .9); g.buzz('heavy'); } }
    this.v.forEach((x, i) => {
      const b = this.box(i), k = ease.back(clamp((now - this.born - i * 45) / 260, 0, 1)), l = hit ? on(i) : [], up = this.old?.[i] && x === Math.min(15, this.old[i] + 2), z = q * k * (this.mine === i && !this.rev ? .94 : 1), dx = l.length > 1 && e < 1000 ? Math.sin(e / 16) * 6 : 0; if (k <= 0) return;
      const own = l.length === 1 ? SLOT[l[0]] : 0; c.fillStyle = own ? COL[own] : this.mine === i ? T.ink : T.panel; c.globalAlpha = l.length > 1 ? .4 : 1; rrect(c, b.cx - z / 2 + 5 + dx, b.cy - z / 2 + 5, z - 10, z - 10, q * .14); c.fill();
      text(c, String(x), b.cx + dx, b.cy + (this.rev ? -q * .1 : 2), q * .42 * k, own ? (own === 3 || own === 4 ? '#16181D' : '#fff') : this.mine === i ? T.bg : T.ink, { w: 800 }); if (up && !this.rev && now - this.born < 1500) text(c, '+2', b.cx + q * .3, b.cy - q * .3, q * .14, COL[1], { w: 800 }); c.globalAlpha = 1;
    });
    for (const id of g.ids) {
      if (g.outs.includes(id)) continue; const s = this.seat(id), i = this.rev?.[id], z = 30; if (i === undefined) { const k = this.in.has(id) || id === g.id && this.mine !== null; block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id], k ? 1 : .8, k ? 1 : .35); if (k) { c.strokeStyle = SLOT[id] === 3 || SLOT[id] === 4 ? '#16181D' : '#fff'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x - 6, s.y); c.lineTo(s.x - 1, s.y + 5); c.lineTo(s.x + 7, s.y - 5); c.stroke(); } continue; }
      const l = on(i), b = this.box(i), j = l.indexOf(id), f = ease.io(clamp((e - 80 - j * 60) / 480, 0, 1)), w = Math.min(34, (q - 16) / l.length), x = lerp(s.x, b.cx + (j - (l.length - 1) / 2) * w, f), y = lerp(s.y, b.cy + q * .26, f) - Math.sin(f * 3.14) * 24; block(c, x - z / 2, y - z / 2, z, SLOT[id]);
    }
    if (!this.rev) { const k = clamp((this.end - g.now()) / 7000, 0, 1), w = Math.min(g.W - 60, 300), y = this.y + this.rows * q + 14; c.fillStyle = T.cell; rrect(c, (g.W - w) / 2, y, w, 8, 4); c.fill(); if (k > .01) { c.fillStyle = k < .3 ? COL[1] : T.ink; rrect(c, (g.W - w * k) / 2, y, w * k, 8, 4); c.fill(); } }
  }
}
