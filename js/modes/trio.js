import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { READ, RULES, plan, announce, chip } from './regles.js';

// Des jeux pensés pour trois : terrains à trois côtés égaux, rôles en boucle, alliances d'un instant. Jouables de deux à six.
/* ---------- Bluff ---------- */
const BLUFFS = 9;
export const bluff = {
  id: 'bluff', name: 'Bluff', rule: 'Choisis un nombre en secret. À deux dessus, personne ne l\'a.', secs: 0, referee: true, rounds: true, trio: true,
  how: 'Chacun touche une case en secret, puis tout se découvre. Seul sur ta case, tu gagnes son nombre. À deux ou plus, personne ne l\'a. Une case que personne ne prend grossit de deux. Certaines manches ont leur propre règle, annoncée en grand, et la dernière compte double.',
  server(s) {
    const m = s.ids.length + 2, P = plan(s.seed, BLUFFS, ['cache', 'masque', 'ferme', 'cache', ...s.ids.length > 2 ? ['paire'] : ['masque']], 5); let w = null, r = -1, v = [], pick = {}, open = false, end = 0; const fresh = () => { let x; do x = 1 + s.rng.int(8); while (v.includes(x)); return x; }; for (let i = 0; i < m; i++) v[i] = fresh();
    const begin = () => { if (++r >= BLUFFS || !s.alive().length) return s.end(.2); pick = {}; open = true; const k = P[r], o = s.rng.shuffle([...v.keys()]); w = k ? { k } : null;
      if (k === 'cache') { w.h = o.slice(0, 2); for (const i of w.h) v[i] = 1 + s.rng.int(15); } if (k === 'masque') w.m = o[0]; if (k === 'ferme') w.c = o.slice(Math.max(2, s.alive().length - 1));
      end = Math.max(s.now(), s.at) + (r ? 7000 : 9000) + (w ? READ : 0); s.all({ r, v: v.map((x, i) => w?.h?.includes(i) || w?.m === i ? 0 : x), end, ...w && { w } }); };
    const show = () => {
      if (!open) return; open = false; const by = v.map((_, i) => s.ids.filter(id => pick[id] === i)), pts = {}, k = w?.k, X = k === 'double' ? 2 : 1; by.forEach((l, i) => { if (i !== w?.m && (k === 'paire' ? l.length > 1 : l.length === 1)) for (const id of l) pts[id] = v[i] * X; });
      let from; if (k === 'masque' && by[w.m].length === 1) { const top = Math.max(0, ...Object.values(pts)); from = s.ids.find(i => top && pts[i] === top); if (from !== undefined) { pts[by[w.m][0]] = top; pts[from] = 0; } }
      s.all({ rev: pick, v, pts, ...from !== undefined && { from } }); s.after(.75, () => { for (const id of s.alive()) if (pts[id]) s.add(id, pts[id]); });
      s.after(w ? 3 : 2.5, () => { v = v.map((x, i) => i === w?.m ? x : by[i].length ? 0 : Math.min(15, x + 2)); for (let i = 0; i < m; i++) if (!v[i]) v[i] = fresh(); begin(); });
    };
    const all = () => open && s.alive().every(i => pick[i] !== undefined) && s.after(.3, show);
    return { init: begin, lost: all, on(id, d) { if (!open || d.r !== r || pick[id] !== undefined || !Number.isInteger(d.p) || d.p < 0 || d.p >= m || w?.c?.includes(d.p)) return; pick[id] = d.p; s.all({ in: id }); all(); }, tick() { if (open && s.now() > end + 250) show(); } };
  },
  client: g => new Bluff(g),
  bot(b) { let r = -1, v = [], q = null, at = 1e15; return { on(_, d) { if (d.r !== undefined) { r = d.r; v = d.v; q = d.w; at = Math.max(b.now(), b.at) + 900 + b.rng() * 2600 + (q ? READ : 0); } }, tick() { if (b.now() < at) return; at = 1e15; const w = v.map((x, i) => q?.c?.includes(i) ? 0 : (x || (q?.m === i ? 7 : 8)) ** (q?.k === 'paire' ? 2 : 1.3 - b.level * .5)), t = w.reduce((p, q) => p + q, 0); let k = b.rng() * t, i = 0; while (i < v.length - 1 && (k -= w[i]) > 0) i++; b.send({ r, p: i }); } }; },
};
class Bluff {
  constructor(g) { this.g = g; this.v = []; this.r = -1; this.in = new Set(); }
  layout() { const A = this.g.area, m = this.g.ids.length + 2, cols = this.g.bar ? m < 6 ? m : Math.ceil(m / 2) : m < 5 ? 2 : 3, rows = Math.ceil(m / cols); this.cols = cols; const up = this.lift = this.tw ? 30 : 0; this.q = Math.min((A.w - 32) / cols, (A.h - 96 - up) / rows, 150); this.y = A.y + 62 + up + Math.max(0, A.h - 96 - up - this.q * rows) * .35; this.rows = rows; }
  box(i) { const n = this.v.length || this.g.ids.length + 2, row = i / this.cols | 0, k = Math.min(this.cols, n - row * this.cols), x = (this.g.W - k * this.q) / 2 + (i % this.cols) * this.q; return { x, y: this.y + row * this.q, cx: x + this.q / 2, cy: this.y + (row + .5) * this.q }; }
  seat(id) { const g = this.g, n = g.ids.length, w = Math.min(64, (g.W - 24) / n); return { x: g.W / 2 + (g.ids.indexOf(id) - (n - 1) / 2) * w, y: g.area.y + 22 + this.lift }; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.r !== undefined) { this.old = this.v; this.tw = d.w ?? null; this.twAt = now; Object.assign(this, { r: d.r, v: d.v, end: d.end, in: new Set(), mine: null, rev: null, pts: null, from: undefined, born: now + (d.w ? READ - 200 : 0), done: false }); this.layout(); if (d.w) { g.sfx('warn', { vol: .55, rate: 1.2 }); g.buzz('twice'); } else if (d.r) g.sfx('swish', { vol: .5 }); g.side = `${d.r + 1} sur ${BLUFFS}`; }
    if (d.in !== undefined) { this.in.add(d.in); if (d.in !== g.id) g.sfx('tick', { vol: .6 }); } if (d.rev) { this.rev = d.rev; this.v = d.v; this.pts = d.pts; this.from = d.from; this.rt = now; this.done = false; g.sfx('swish'); }
  }
  down(p) {
    const g = this.g; if (this.rev || this.mine !== null || this.r < 0 || performance.now() < this.born - 60) return; const i = this.v.findIndex((_, i) => { const b = this.box(i); return p.x >= b.x && p.x < b.x + this.q && p.y >= b.y && p.y < b.y + this.q; }); if (i < 0) return; if (this.tw?.c?.includes(i)) { g.sfx('bad', { vol: .4 }); return; }
    this.mine = i; this.mt = performance.now(); g.send({ r: this.r, p: i }); g.sfx('place'); g.buzz('click');
  }
  draw(c) {
    const { g, q } = this, now = performance.now(); if (this.r < 0) return; const e = this.rev ? now - this.rt : -1, on = i => g.ids.filter(id => this.rev?.[id] === i), hit = e > 700, w = this.tw, pair = w?.k === 'paire', lost = (l, i) => pair ? l.length === 1 : l.length > 1;
    if (w) { chip(c, g, w, now - this.twAt, g.area.y + 14); announce(c, g, w, now - this.twAt, { x: 0, y: this.y, w: g.area.w, h: Math.max(this.rows * q, g.bar ? 150 : 270) }, g.area.y + 14); } if (this.pilot && !this.rev && this.mine === null && now > this.born + 1400) { const o = this.v.map((_, i) => i).filter(i => !w?.c?.includes(i)), b = this.box(o[this.r * 3 % o.length]); this.down({ x: b.cx, y: b.cy }); }
    if (hit && !this.done) { this.done = true; let good = 0, bad = 0; this.v.forEach((x, i) => { const l = on(i), b = this.box(i); l.forEach((id, j) => { const p = this.pts[id]; if (!p) return; g.gain(p, b.cx + (j - (l.length - 1) / 2) * 40, b.cy - q * .2, { size: id === g.id ? 44 : 26, color: g.color(id) }); if (id === g.id) good = p; }); if (i === w?.m && l.length === 1 && this.from !== undefined) { const f = this.box(this.rev[this.from]); g.sfx('steal'); g.fx.fly(f.cx, f.cy, b.cx, b.cy, SLOT[this.from], 8); if (this.from === g.id) { g.buzz('fall'); g.fx.shake(10); } } if (lost(l, i)) { bad = 1; for (const id of l) g.fx.burst(b.cx, b.cy, SLOT[id], 12, 280, 12); if (l.includes(g.id)) bad = 2; } }); if (bad) { g.sfx('crash', { vol: bad > 1 ? 1 : .5 }); g.fx.shake(bad > 1 ? 14 : 5); if (bad > 1) g.buzz('fall'); } if (good) { chord(2, Math.min(6, 2 + (good / 3 | 0)), .9); g.buzz('heavy'); } }
    this.v.forEach((x, i) => {
      const b = this.box(i), k = ease.back(clamp((now - this.born - i * 45) / 260, 0, 1)), l = hit ? on(i) : [], bad = l.length && lost(l, i), shut = w?.c?.includes(i), veil = !this.rev && w?.h?.includes(i), face = i === w?.m, up = !veil && !face && this.old?.[i] && x === Math.min(15, this.old[i] + 2), z = q * k * (this.mine === i && !this.rev ? .94 : 1), dx = bad && e < 1000 ? Math.sin(e / 16) * 6 : 0; if (k <= 0) return;
      const own = l.length && !bad ? pair ? 2 : SLOT[l[0]] : 0, tint = !own && this.mine !== i && (veil || w?.h?.includes(i) ? COL[6] : face ? COL[1] : 0); c.fillStyle = own ? COL[own] : this.mine === i ? T.ink : shut ? T.cell : tint || T.panel; c.globalAlpha = bad ? .4 : 1; rrect(c, b.cx - z / 2 + 5 + dx, b.cy - z / 2 + 5, z - 10, z - 10, q * .14); c.fill();
      const ink = own ? (own === 3 || own === 4 ? '#16181D' : '#fff') : this.mine === i ? T.bg : shut ? T.line : tint ? '#fff' : T.ink, y = b.cy + (this.rev ? -q * .1 : 2); if (face) RULES.masque.i(c, b.cx + dx, y, q * .3 * k, ink, c.fillStyle); else { const flip = this.rev && w?.h?.includes(i) ? ease.back(clamp((e - 100) / 300, 0, 1)) : 1; text(c, veil ? '?' : String(x), b.cx + dx, y, q * .42 * k * flip, ink, { w: 800 }); } if (up && !this.rev && now - this.born < 1500) text(c, '+2', b.cx + q * .3, b.cy - q * .3, q * .14, COL[1], { w: 800 }); c.globalAlpha = 1;
    });
    for (const id of g.ids) {
      if (g.outs.includes(id)) continue; const s = this.seat(id), i = this.rev?.[id], z = 30; if (i === undefined) { const k = this.in.has(id) || id === g.id && this.mine !== null; block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id], k ? 1 : .8, k ? 1 : .35); if (k) { c.strokeStyle = SLOT[id] === 3 || SLOT[id] === 4 ? '#16181D' : '#fff'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x - 6, s.y); c.lineTo(s.x - 1, s.y + 5); c.lineTo(s.x + 7, s.y - 5); c.stroke(); } continue; }
      const l = on(i), b = this.box(i), j = l.indexOf(id), f = ease.io(clamp((e - 80 - j * 60) / 480, 0, 1)), w = Math.min(34, (q - 16) / l.length), x = lerp(s.x, b.cx + (j - (l.length - 1) / 2) * w, f), y = lerp(s.y, b.cy + q * .26, f) - Math.sin(f * 3.14) * 24; block(c, x - z / 2, y - z / 2, z, SLOT[id]);
    }
    if (!this.rev) { const k = clamp((this.end - g.now()) / 7000, 0, 1), w = Math.min(g.W - 60, 300), y = this.y + this.rows * q + 14; c.fillStyle = T.cell; rrect(c, (g.W - w) / 2, y, w, 8, 4); c.fill(); if (k > .01) { c.fillStyle = k < .3 ? COL[1] : T.ink; rrect(c, (g.W - w * k) / 2, y, w * k, 8, 4); c.fill(); } }
  }
}
