import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { clamp, ease, lerp } from '../core/util.js';
import { chord, sfx } from '../core/audio.js';

// Des jeux pensés pour trois : terrains à trois côtés égaux, rôles en boucle, alliances d'un instant. Jouables de deux à six.
const TAU = Math.PI * 2;

/* ---------- Ruche ---------- */
const HD = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], SEATS = [[0], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]];
/** Une case prise tient au moins ce temps-là. */
const HARD = 1500;
/** Plateau hexagonal, départ dans les coins : à trois, tout le monde est à égale distance de tout. */
export function hive(ids) {
  const R = ids.length < 3 ? 4 : 5, cells = [], ix = new Map(); for (let r = -R; r <= R; r++) for (let q = -R; q <= R; q++) if (Math.abs(q + r) <= R) { ix.set(q + '|' + r, cells.length); cells.push({ q, r, x: q + r / 2, y: r * .866 }); }
  const near = cells.map(e => HD.map(([a, b]) => ix.get((e.q + a) + '|' + (e.r + b))).filter(i => i !== undefined)), corner = [[0, R], [-R, R], [-R, 0], [0, -R], [R, -R], [R, 0]].map(([q, r]) => ix.get(q + '|' + r)), seat = SEATS[ids.length];
  const base = new Map(ids.map((id, i) => [id, corner[seat[i]]])), gold = new Set([ix.get('0|0'), ...corner.filter((_, i) => !seat.includes(i))]), own = new Int8Array(cells.length).fill(-1), lock = new Float64Array(cells.length); for (const [id, c] of base) own[c] = id; const bases = new Set(base.values());
  return {
    R, cells, near, base, bases, gold, own, lock, price: c => own[c] < 0 ? 1 : 2,
    /** Toute case voisine des miennes se prend, même à un autre, sauf sa base et ce qu'il vient de poser. */
    can(id, c, now = 1e15) { const o = own[c]; return o !== id && !bases.has(c) && !(o >= 0 && now < lock[c]) && near[c].some(n => own[n] === id); },
    /** La case passe à id. Ce que les autres n'ont plus relié à leur base tombe, puis les poches se remplissent. */
    take(id, c, now) { const was = own[c]; own[c] = id; lock[c] = now + HARD; const x = was < 0 ? [] : this.loose(was); for (const i of x) own[i] = -1; return { x, f: this.fill(id) }; },
    loose(id) { const seen = new Set([base.get(id)]), q = [...seen]; while (q.length) for (const n of near[q.pop()]) if (own[n] === id && !seen.has(n)) { seen.add(n); q.push(n); } const l = []; own.forEach((o, i) => { if (o === id && !seen.has(i)) l.push(i); }); return l; },
    /** Poches vides que seul ce joueur touche : elles sont à lui. */
    fill(id) {
      if (ids.length < 2) return []; const seen = new Set(), all = []; for (let i = 0; i < cells.length; i++) { if (own[i] >= 0 || seen.has(i)) continue; const l = [], q = [i]; let mine = true; seen.add(i); while (q.length) { const x = q.pop(); l.push(x); for (const n of near[x]) if (own[n] < 0) { if (!seen.has(n)) { seen.add(n); q.push(n); } } else if (own[n] !== id) mine = false; } if (mine) all.push(...l); }
      for (const c of all) own[c] = id; return all;
    },
    count() { const n = {}; own.forEach((o, i) => { if (o >= 0) n[o] = (n[o] ?? 0) + (gold.has(i) ? 3 : 1); }); return n; },
  };
}
export const ruche = {
  id: 'ruche', name: 'Ruche', rule: 'Prends les cases à côté des tiennes, même celles des autres. Coupées de leur base, elles tombent.', secs: 50, referee: true, trio: true,
  server(s) {
    const h = hive(s.ids), tally = () => { const n = h.count(); for (const i of s.ids) s.set(i, n[i] ?? 0); };
    return { init: tally, on(id, d) { const c = d.c; if (!Number.isInteger(c) || c < 0 || c >= h.cells.length) return; const now = s.now(); if (!h.can(id, c, now + 60)) { if (h.own[c] !== id) s.to(id, { no: c, w: h.own[c] }); return; } s.all({ c, w: id, t: Math.round(now), ...h.take(id, c, now) }); tally(); }, lost(id) { const x = []; h.own.forEach((o, i) => { if (o === id && !h.bases.has(i)) { h.own[i] = -1; x.push(i); } }); s.all({ x }); } };
  },
  client: g => new Hive(g),
  bot(b) {
    const h = hive(b.ids); let next = .6 + b.rng();
    return {
      on(_, d) { if (d.c !== undefined) { h.own[d.c] = d.w; h.lock[d.c] = d.t + HARD; } if (d.x) for (const c of d.x) h.own[c] = -1; if (d.f) for (const c of d.f) h.own[c] = d.w; },
      tick(t) {
        if (t < next || !b.live()) return; let best = -1, top = -1e9; const now = b.now();
        /** Combien de cases tomberaient si je prenais celle-ci. */
        const cut = c => { const o = h.own[c]; if (o < 0) return 0; h.own[c] = b.id; const n = h.loose(o).length; h.own[c] = o; return n; };
        for (let c = 0; c < h.cells.length; c++) { if (!h.can(b.id, c, now)) continue; const e = h.cells[c], v = (h.gold.has(c) ? 5 : 0) + (h.own[c] < 0 ? 2 : Math.min(8, cut(c)) * b.level * 1.3) + (h.R - Math.hypot(e.x, e.y)) * .3 + b.rng() * (5 - b.level * 3); if (v > top) { top = v; best = c; } }
        if (best < 0) { next = t + .4; return; } next = t + (1 - b.level * .42) * (.85 + b.rng() * .4) * (h.own[best] < 0 ? 1 : 1.7); b.send({ c: best });
      },
    };
  },
};
const hex = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };
class Hive {
  constructor(g) { this.g = g; this.h = hive(g.ids); this.pop = new Float64Array(this.h.cells.length); this.e = 3; this.gone = new Map(); this.hold = null; this.layout(); }
  layout() { const A = this.g.area, R = this.h.R, side = this.side = !!this.g.bar; this.w = Math.min((A.w - (side ? 90 : 16)) / (2 * R + 1), (A.h - (side ? 14 : 64)) / (R * 1.732 + 1.2)); this.cx = A.w / 2 - (side ? 24 : 0); this.cy = side ? A.y + A.h / 2 : A.y + (A.h - 54) * .47; }
  /** Réserve d'énergie : cinq alvéoles sous le plateau, ou debout à sa droite. */
  cellAt(i) { const R = this.h.R; return this.side ? { x: this.cx + (R + .5) * this.w + 40, y: this.cy + (2 - i) * 32 } : { x: this.g.W / 2 + (i - 2) * 31, y: this.cy + (R * .866 + 1.05) * this.w + 12 }; }
  at(i) { const e = this.h.cells[i]; return { x: this.cx + e.x * this.w, y: this.cy + e.y * this.w }; }
  pick(p) { let best = -1, top = this.w * .62; for (let i = 0; i < this.h.cells.length; i++) { const q = this.at(i), d = Math.hypot(p.x - q.x, p.y - q.y); if (d < top) { top = d; best = i; } } return best; }
  down(p) { this.hold = this.pick(p); this.first = true; this.grab(); } move(p) { if (this.hold === null) return; const c = this.pick(p); if (c !== this.hold) { this.hold = c; this.first = true; this.grab(); } } up() { this.hold = null; } cancel() { this.hold = null; }
  grab() {
    const { g, h, hold: c } = this; if (c === null || c < 0) return; if (!h.can(g.id, c, g.now())) { if (this.first && h.own[c] !== g.id) { g.sfx('tap', { rate: .7, vol: .5 }); this.no = { c, t: performance.now() }; } this.first = false; return; } // sinon la prise attend sous le doigt
    const k = h.price(c); if (this.e < k) { if (this.first) this.dry = performance.now(); this.first = false; return; } this.e -= k; const p = this.at(c), was = h.own[c]; h.own[c] = g.id; this.pop[c] = performance.now(); g.send({ c }); g.sfx('pop', { rate: 1 + (5 - this.e) * .08, vol: .8 }); g.buzz('click');
    if (was >= 0) { g.fx.burst(p.x, p.y, SLOT[was], 9, 210, this.w * .2); g.sfx('hit', { vol: .5 }); } if (h.gold.has(c)) { chord(3, 3, .8); g.gain(3, p.x, p.y - 14); }
  }
  on(_, d) {
    const { g, h } = this, now = performance.now(); if (d.x) for (const c of d.x) this.drop(c, now); if (d.no !== undefined) { h.own[d.no] = d.w; this.e = Math.min(5, this.e + (d.w < 0 ? 1 : 2)); this.pop[d.no] = now; g.sfx('bad', { vol: .6 }); return; } if (d.c === undefined) return;
    const mine = d.w === g.id, p = this.at(d.c); if (h.own[d.c] !== d.w) { if (h.own[d.c] === g.id) { g.sfx('steal', { vol: .7 }); g.buzz('twice'); g.fx.burst(p.x, p.y, SLOT[g.id], 9, 210, this.w * .2); } h.own[d.c] = d.w; this.pop[d.c] = now; } h.lock[d.c] = d.t + HARD;
    if (d.x.length) { g.sfx('drop', { vol: .8 }); if (mine) { g.buzz('heavy'); g.fx.text(p.x, p.y - 40, 'Coupé', { size: 28 }); } }
    if (d.f.length) { const o = h.cells[d.c]; for (const c of d.f) { h.own[c] = d.w; this.pop[c] = now + Math.hypot(h.cells[c].x - o.x, h.cells[c].y - o.y) * 45; } if (mine) { chord(2, Math.min(6, 2 + d.f.length), .9); g.buzz('heavy'); g.fx.shake(5); g.gain(d.f.length, p.x, p.y - 20, { size: 34 }); } else g.sfx('splash', { vol: .4 }); }
  }
  /** Une case coupée de sa base se décroche et tombe. */
  drop(c, now) { const { g, h } = this, o = h.own[c]; if (o < 0) return; const p = this.at(c); h.own[c] = -1; this.pop[c] = now; this.gone.set(c, { o, t: now + Math.random() * 160, x: p.x, y: p.y, v: (Math.random() - .5) * 120, a: (Math.random() - .5) * 5 }); if (o === g.id) { g.buzz('twice'); g.fx.shake(6); } }
  draw(c, dt) {
    const { g, h, w } = this, now = performance.now(), gn = g.now(), r = w / 1.732; if (g.live()) { this.e = Math.min(5, this.e + dt * 1.7); if (this.hold !== null) this.grab(); }
    h.cells.forEach((_, i) => {
      const p = this.at(i), o = h.own[i], k = clamp((now - this.pop[i]) / 190, 0, 1), dx = this.no?.c === i && now - this.no.t < 240 ? Math.sin((now - this.no.t) / 17) * 3 : 0, can = g.live() && h.can(g.id, i, gn), hard = o >= 0 && !h.bases.has(i) && h.near[i].some(n => h.own[n] >= 0 && h.own[n] !== o) ? clamp((h.lock[i] - gn) / HARD, 0, 1) : 0;
      if (o < 0 || k < 1) { c.fillStyle = can && o < 0 ? T.line : T.cell; hex(c, p.x + dx, p.y, r * .94); c.fill(); }
      if (o >= 0 && k > 0) { c.fillStyle = COL[SLOT[o]]; hex(c, p.x + dx, p.y, r * .94 * ease.back(k)); c.fill(); if (can && this.e >= 2) { c.fillStyle = T.bg; c.beginPath(); c.arc(p.x, p.y, r * .17, 0, 7); c.fill(); } if (hard > 0 && k >= 1) { c.globalAlpha = .75; c.strokeStyle = SLOT[o] === 3 || SLOT[o] === 4 ? '#16181D' : '#fff'; c.lineWidth = Math.max(1.5, r * .11); c.lineCap = 'round'; c.beginPath(); c.arc(p.x, p.y, r * .42, -Math.PI / 2, -Math.PI / 2 + hard * TAU); c.stroke(); c.globalAlpha = 1; } }
      if (h.gold.has(i)) { const s = r * (o < 0 ? .5 + Math.sin(now / 260) * .05 : .42); c.fillStyle = o < 0 ? COL[3] : SLOT[o] === 3 ? T.ink : '#fff'; c.beginPath(); c.moveTo(p.x, p.y - s); c.lineTo(p.x + s, p.y); c.lineTo(p.x, p.y + s); c.lineTo(p.x - s, p.y); c.fill(); }
      if (h.bases.has(i)) { c.lineWidth = Math.max(2, r * .16); c.strokeStyle = SLOT[o] === 3 || SLOT[o] === 4 ? '#16181D' : '#fff'; hex(c, p.x, p.y, r * .5); c.stroke(); }
    });
    for (const [i, e] of this.gone) { const u = (now - e.t) / 620; if (u >= 1) { this.gone.delete(i); continue; } const q = Math.max(0, u); c.save(); c.translate(e.x + e.v * q, e.y - 60 * q + 420 * q * q); c.rotate(e.a * q); c.globalAlpha = q > .6 ? (1 - q) / .4 : 1; c.fillStyle = COL[SLOT[e.o]]; hex(c, 0, 0, r * .94 * (1 - q * .3)); c.fill(); c.restore(); }
    if (g.t() < 1) for (const [id, i] of h.base) { const p = this.at(i); text(c, id === g.id ? 'Toi' : g.name(id), clamp(p.x, 34, g.W - 34), p.y + (p.y > this.cy ? 1 : -1) * r * 1.6, 14, COL[SLOT[id]], { w: 700 }); }
    const dry = this.dry && now - this.dry < 260 ? Math.sin((now - this.dry) / 17) * 4 : 0; for (let i = 0; i < 5; i++) { const e = this.cellAt(i), x = e.x + dry, y = e.y, k = clamp(this.e - i, 0, 1); c.fillStyle = T.cell; hex(c, x, y, 13); c.fill(); if (k > 0) { c.fillStyle = COL[SLOT[g.id]]; c.globalAlpha = k < 1 ? .45 : 1; hex(c, x, y, 13 * k); c.fill(); c.globalAlpha = 1; } }
  }
}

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
