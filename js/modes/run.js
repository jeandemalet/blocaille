import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { clamp, ease } from '../core/util.js';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

/* ---------- Traînées ----------
 * Chaque téléphone avance le sien sur l'horloge commune : aucun retard sous le doigt.
 * L'hôte tranche : une case appartient à qui y est entré le premier. */
const TW = 24, TH = 32, ROUNDS = 5, SPEED = [122, 110, 98, 88, 78];
function starts(ids, k) {
  const n = ids.length; return ids.map((id, i) => { const a = (i + (k % n)) * 2 * Math.PI / n + (n === 2 ? 0 : -Math.PI / 2), tx = -Math.sin(a), ty = Math.cos(a); return { id, x: Math.round(TW / 2 + Math.cos(a) * TW * .34), y: Math.round(TH / 2 + Math.sin(a) * TH * .34), d: Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 1 : 3) : (ty > 0 ? 2 : 0) }; });
}
const step = (c, d, W, H) => { const x = c % W + DX[d], y = (c / W | 0) + DY[d]; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };

export const trainees = {
  id: 'trainees', name: 'Traînées', rule: 'Glisse pour tourner. Ne touche ni les murs ni les traces.', secs: 0, referee: true, rounds: true,
  server(s) {
    let k = -1, R = null;
    const begin = () => {
      if (++k >= ROUNDS || !s.alive().length) return s.end(.3); const p = starts(s.alive(), k), t0 = k ? s.now() + 2100 : s.at + 250;
      R = { t0, dt: SPEED[k], own: new Int8Array(TW * TH).fill(-1), tk: new Int32Array(TW * TH), p: new Map(p.map(e => [e.id, { k: 0, on: true, c: e.y * TW + e.x }])), n: p.length };
      for (const [id, e] of R.p) R.own[e.c] = id; s.all({ r: k, t0, dt: R.dt, p });
    };
    const kill = ids => {
      ids = ids.filter(i => R.p.get(i)?.on); if (!ids.length) return; for (const i of ids) { R.p.get(i).on = false; for (let c = 0; c < R.own.length; c++) if (R.own[c] === i) R.own[c] = -1; }
      s.all({ x: ids }); const live = [...R.p].filter(([, e]) => e.on).map(([i]) => i); for (const i of live) s.add(i, ids.length);
      if (live.length <= (R.n > 1 ? 1 : 0)) { if (live.length) s.all({ win: live[0] }); R.over = true; s.after(1, begin); }
    };
    return {
      init: begin, lost: id => R && !R.over && kill([id]),
      on(id, d) {
        const p = R?.p.get(id); if (d.k === undefined || d.r !== k || !p?.on || R.over || d.k !== p.k + 1) return; const c = d.c; p.k = d.k;
        if (c < 0 || c >= TW * TH) return kill([id]);
        const o = R.own[c]; if (o >= 0) { const t = R.tk[c]; if (o === id || t < d.k) { s.all({ c: [id, d.k, c] }); return kill([id]); } if (t === d.k) { s.all({ c: [id, d.k, c] }); return kill([id, o]); } kill([o]); s.to(id, { ok: 1 }); if (R.over) return; }
        R.own[c] = id; R.tk[c] = d.k; p.c = c; s.all({ c: [id, d.k, c] });
      },
      tick() { if (!R || R.over) return; const now = s.now(); for (const [id, p] of R.p) if (p.on && now > R.t0 + (p.k + 1) * R.dt + 1100) kill([id]); },
    };
  },
  client: g => new Trails(g),
  bot(b) {
    let R = null; const own = new Int8Array(TW * TH);
    const room = c => { const seen = new Set([c]), q = [c]; while (q.length && seen.size < 90) { const x = q.shift(); for (let d = 0; d < 4; d++) { const n = step(x, d, TW, TH); if (n >= 0 && !own[n] && !seen.has(n)) { seen.add(n); q.push(n); } } } return seen.size; };
    return {
      on(_, d) { if (d.r !== undefined) { own.fill(0); const me = d.p.find(e => e.id === b.id); R = { ...d, k: 0, on: !!me, c: me && me.y * TW + me.x, d: me?.d, mine: {} }; for (const e of d.p) { own[e.y * TW + e.x] = e.id + 1; } } else if (d.c) own[d.c[2]] = d.c[0] + 1; else if (d.x) { for (const i of d.x) { if (i === b.id && R) R.on = false; for (let c = 0; c < own.length; c++) if (own[c] === i + 1) own[c] = 0; } } },
      tick() {
        if (!R?.on) return; const now = b.now(); while (R.on && now >= R.t0 + R.k * R.dt) {
          const l = [R.d, (R.d + 1) % 4, (R.d + 3) % 4].map((d, i) => { const n = step(R.c, d, TW, TH); return { d, n, v: n < 0 || own[n] ? -1 : room(n) + (i ? 0 : 3) + b.rng() * (i ? 4 : 0) + (b.rng() < .02 * (1.2 - b.level) ? 60 : 0) }; }).sort((x, y) => y.v - x.v)[0];
          R.d = l.d; R.k++; R.c = l.n; if (l.n >= 0) own[l.n] ||= b.id + 1; else R.on = false; b.send({ r: R.r, k: R.k, c: l.n });
        }
      },
    };
  },
};

class Trails {
  constructor(g) { this.g = g; this.want = []; this.sw = new Swipe(d => this.turn(d)); this.layout(); }
  layout() { const A = this.g.area; this.q = Math.min((A.w - 20) / TW, (A.h - 6) / TH); this.x = (A.w - this.q * TW) / 2; this.y = A.y + (A.h - this.q * TH) / 2; }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up() { this.sw.up(); } key(e) { this.sw.key(e); } cancel() { this.sw.up(); }
  turn(d) { const me = this.R?.p.get(this.g.id); if (!me?.on) return; const last = this.want.at(-1) ?? me.d; if (d === last || d === (last + 2) % 4) return; if (this.want.length < 3) { this.want.push(d); this.g.sfx('tick', { vol: .5 }); this.g.buzz('tick'); } }
  on(_, d) {
    const g = this.g, R = this.R;
    if (d.r !== undefined) { this.want = []; this.own = new Int8Array(TW * TH).fill(-1); this.R = { ...d, p: new Map(d.p.map(e => { const c = e.y * TW + e.x; this.own[c] = e.id; return [e.id, { on: true, d: e.d, k: 0, l: [c] }]; })) }; this.win = null; if (d.r) g.sfx('count'); return; }
    if (!R) return;
    if (d.c) { const [id, k, c] = d.c, p = R.p.get(id); if (id !== g.id && p) { p.k = k; p.l.push(c); if (this.own[c] < 0) this.own[c] = id; } }
    if (d.ok) { const p = R.p.get(g.id); if (p) p.crash = false; }
    if (d.x) for (const i of d.x) {
      const p = R.p.get(i); if (!p?.on) continue; p.on = false; p.dead = performance.now(); for (let c = 0; c < this.own.length; c++) if (this.own[c] === i) this.own[c] = -1;
      const h = this.pos(p.l.at(-1)); g.fx.burst(h.x, h.y, SLOT[i], 26, 330, 10); g.fx.ring(h.x, h.y, this.q * 5, SLOT[i]); g.sfx('crash', { vol: i === g.id ? 1 : .6 }); if (i === g.id) { g.buzz('fall'); g.fx.shake(14); }
    }
    if (d.win !== undefined) { this.win = d.win; if (d.win === g.id) { g.sfx('done'); g.buzz('heavy'); } }
  }
  pos(c) { return { x: this.x + (c % TW + .5) * this.q, y: this.y + ((c / TW | 0) + .5) * this.q }; }
  walk() {
    const R = this.R, me = R?.p.get(this.g.id); if (!me?.on || me.crash) return; const now = this.g.now(); let guard = 0;
    while (now >= R.t0 + me.k * R.dt && !me.crash && guard++ < 40) {
      if (this.want.length) me.d = this.want.shift(); const c = step(me.l.at(-1), me.d, TW, TH); me.k++; this.g.send({ r: R.r, k: me.k, c });
      if (c < 0 || this.own[c] >= 0) me.crash = true; if (c < 0) me.wall = true; if (c >= 0) { me.l.push(c); if (this.own[c] < 0) this.own[c] = this.g.id; }
    }
  }
  draw(c) {
    const g = this.g, q = this.q, R = this.R; if (g.live()) this.walk();
    c.fillStyle = T.panel; rrect(c, this.x - 4, this.y - 4, q * TW + 8, q * TH + 8, 10); c.fill(); if (!R) return; g.side = `${R.r + 1} sur ${ROUNDS}`; const now = g.now();
    for (const [id, p] of R.p) {
      const gone = p.dead ? clamp((performance.now() - p.dead) / 450, 0, 1) : 0; if (gone >= 1) continue; c.globalAlpha = 1 - gone; c.strokeStyle = COL[SLOT[id]]; c.lineWidth = q * .74; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      const l = p.l, f = p.wall ? 1 : clamp((now - (R.t0 + (p.k - 1) * R.dt)) / R.dt, 0, 1), a = this.pos(l[0]); c.moveTo(a.x, a.y); for (let i = 1; i < l.length - 1; i++) { const z = this.pos(l[i]); c.lineTo(z.x, z.y); }
      const e = this.pos(l.at(-1)), b = this.pos(l.at(-2) ?? l[0]), hx = b.x + (e.x - b.x) * f, hy = b.y + (e.y - b.y) * f; c.lineTo(hx + .01, hy); c.stroke();
      c.fillStyle = T.ink; c.beginPath(); c.arc(hx, hy, q * .56, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(hx, hy, q * .3, 0, 7); c.fill(); c.globalAlpha = 1;
      const w = (R.t0 - now) / 1000; if (w > 0 && p.on) { text(c, id === g.id ? 'Toi' : g.name(id), hx, hy - q * 1.7, 14, COL[SLOT[id]], { w: 700 }); const s = this.pos(l[0]), z = q * (1.8 + Math.sin(now / 130) * .3); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(s.x + DX[p.d] * z, s.y + DY[p.d] * z, q * .22, 0, 7); c.arc(s.x + DX[p.d] * z * 1.5, s.y + DY[p.d] * z * 1.5, q * .16, 0, 7); c.fill(); }
    }
    if (this.win != null) text(c, this.win === g.id ? 'Gagné' : g.name(this.win), g.W / 2, this.y + q * TH / 2, 38, COL[SLOT[this.win]], { w: 800 });
  }
}

/* ---------- Peinture ---------- */
const PW = 13, PH = 18;
export const peinture = {
  id: 'peinture', name: 'Peinture', rule: 'Glisse pour rouler et couvrir la grille. Tu vas plus vite chez toi.', secs: 45, referee: true,
  server(s) {
    const own = new Int8Array(PW * PH).fill(-1), gifts = []; let next = 5, dirty = false; const ids = s.ids;
    const at = i => { const n = ids.length, a = i * 2 * Math.PI / n - (n === 2 ? 0 : Math.PI / 2); return Math.round((PH - 1) / 2 + Math.sin(a) * PH * .36) * PW + Math.round((PW - 1) / 2 + Math.cos(a) * PW * .36); };
    const say = () => s.all({ b: gifts });
    return {
      init() { const p = ids.map((id, i) => { own[at(i)] = id; return [id, at(i)]; }); s.all({ p }); dirty = true; },
      on(id, d) {
        const c = d.c; if (!Number.isInteger(c) || c < 0 || c >= PW * PH) return; own[c] = id; dirty = true; s.all({ c, w: id });
        const i = gifts.findIndex(b => b[0] === c); if (i < 0) return; const [, k] = gifts.splice(i, 1)[0], x = c % PW, y = c / PW | 0, l = [];
        for (let a = 0; a < PH; a++) for (let b = 0; b < PW; b++) if (k ? a === y || b === x : Math.hypot(a - y, b - x) < 2.6) { l.push(a * PW + b); own[a * PW + b] = id; } s.all({ sp: l, w: id }); say();
      },
      tick(t) {
        if (t > next && gifts.length < 2) { next = t + 4.5; let c; do c = s.rng.int(PW * PH); while (gifts.some(b => b[0] === c)); gifts.push([c, s.rng.int(2)]); say(); }
        if (dirty) { dirty = false; const n = {}; for (const o of own) if (o >= 0) n[o] = (n[o] ?? 0) + 1; for (const i of ids) s.set(i, n[i] ?? 0); }
      },
    };
  },
  client: g => new Paint(g),
  bot(b) {
    const own = new Int8Array(PW * PH).fill(-1); let c = -1, gifts = [], at = 0, d = 0;
    return {
      on(_, m) { if (m.p) for (const [i, x] of m.p) { own[x] = i; if (i === b.id) c = x; } if (m.c !== undefined) own[m.c] = m.w; if (m.sp) for (const x of m.sp) own[x] = m.w; if (m.b) gifts = m.b; },
      tick(t) {
        if (c < 0 || !b.live()) return; if (!at) at = t; while (t >= at) {
          let to = -1, top = 1e9; if (gifts.length && b.level > .3) to = gifts[0][0]; else for (let k = 0; k < 24; k++) { const x = b.rng.int(PW * PH); if (own[x] === b.id) continue; const q = Math.abs(x % PW - c % PW) + Math.abs((x / PW | 0) - (c / PW | 0)) + b.rng() * 3; if (q < top) { top = q; to = x; } }
          if (to >= 0) { const dx = to % PW - c % PW, dy = (to / PW | 0) - (c / PW | 0); d = Math.abs(dx) > Math.abs(dy) || !dy ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }
          const n = step(c, d, PW, PH); if (n < 0) { at += .1; continue; } at += (own[n] === b.id ? .085 : .125) * (1.35 - b.level * .3); c = n; own[c] = b.id; b.send({ c });
        }
      },
    };
  },
};
class Paint {
  constructor(g) { this.g = g; this.own = new Int8Array(PW * PH).fill(-1); this.pop = new Float64Array(PW * PH); this.p = new Map(); this.b = []; this.want = -1; this.sw = new Swipe(d => { this.want = d; g.buzz('tick'); }); this.steps = 0; this.layout(); }
  layout() { const A = this.g.area; this.q = Math.min((A.w - 20) / PW, (A.h - 6) / PH); this.x = (A.w - this.q * PW) / 2; this.y = A.y + (A.h - this.q * PH) / 2; }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up() { this.sw.up(); } key(e) { this.sw.key(e); } cancel() { this.sw.up(); }
  dye(c, id, wait = 0) { if (this.own[c] !== id) { this.own[c] = id; this.pop[c] = performance.now() + wait; } }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.p) for (const [id, c] of d.p) { this.p.set(id, { a: c, c, t: 0, ms: 100 }); this.dye(c, id); }
    if (d.b) { if (d.b.length > this.b.length) g.sfx('pop', { rate: 1.3, vol: .5 }); this.b = d.b.map(b => ({ c: b[0], k: b[1], t: this.b.find(o => o.c === b[0])?.t ?? now })); }
    if (d.c !== undefined) { this.dye(d.c, d.w); const p = this.p.get(d.w); if (d.w !== g.id && p) { p.a = p.c; p.c = d.c; p.t = now; } }
    if (d.sp) { const p = this.p.get(d.w); for (const c of d.sp) this.dye(c, d.w, p ? Math.hypot(c % PW - p.c % PW, (c / PW | 0) - (p.c / PW | 0)) * 22 : 0); g.sfx('splash', { vol: d.w === g.id ? 1 : .5 }); if (d.w === g.id) { g.buzz('heavy'); g.fx.shake(7); } }
  }
  walk() {
    const g = this.g, me = this.p.get(g.id), now = performance.now(); if (!me || this.want < 0) return; let n = 0;
    while (now >= me.t + me.ms && n++ < 6) { const c = step(me.c, this.want, PW, PH); if (c < 0) { me.a = me.c; return; } const late = me.t && now - me.t - me.ms < 40 ? me.t + me.ms : now; me.a = me.c; me.c = c; me.ms = this.own[c] === g.id ? 82 : 122; me.t = late; if (this.own[c] !== g.id && this.steps++ % 2 === 0) g.sfx('pop', { vol: .22, rate: .8 + Math.random() * .5 }); this.dye(c, g.id); g.send({ c }); }
  }
  draw(c) {
    const g = this.g, q = this.q, now = performance.now(); if (g.live()) this.walk(); c.fillStyle = T.panel; rrect(c, this.x - 4, this.y - 4, q * PW + 8, q * PH + 8, 10); c.fill();
    for (let i = 0; i < this.own.length; i++) { const x = this.x + i % PW * q, y = this.y + (i / PW | 0) * q, o = this.own[i], k = clamp((now - this.pop[i]) / 170, 0, 1); if (o < 0 || k < 1) { c.fillStyle = T.cell; rrect(c, x + 1.2, y + 1.2, q - 2.4, q - 2.4, 3); c.fill(); } if (o >= 0) block(c, x, y, q, SLOT[o], ease.back(k)); }
    for (const b of this.b) { const x = this.x + (b.c % PW + .5) * q, y = this.y + ((b.c / PW | 0) + .5) * q, k = ease.back(clamp((now - b.t) / 260, 0, 1)) * (1 + Math.sin(now / 160) * .08), r = q * .46 * k; c.fillStyle = T.ink; c.beginPath(); c.arc(x, y, r * 1.12, 0, 7); c.fill(); c.fillStyle = T.bg; if (b.k) { c.fillRect(x - r * .75, y - r * .17, r * 1.5, r * .34); c.fillRect(x - r * .17, y - r * .75, r * .34, r * 1.5); } else for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.047) * r * .55, y + Math.sin(i * 1.047) * r * .55, r * .2, 0, 7); c.fill(); } }
    for (const [id, p] of this.p) { const f = p.t ? clamp((now - p.t) / p.ms, 0, 1) : 1, x = this.x + (p.a % PW + (p.c % PW - p.a % PW) * f + .5) * q, y = this.y + ((p.a / PW | 0) + ((p.c / PW | 0) - (p.a / PW | 0)) * f + .5) * q; c.fillStyle = T.ink; c.beginPath(); c.arc(x, y, q * .58, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(x, y, q * .4, 0, 7); c.fill(); if (g.t() < 1.5 || id === g.id && this.want < 0) text(c, id === g.id ? 'Toi' : g.name(id), x, y - q, 14, T.ink, { w: 700 }); }
  }
}
