import { T, COL, SLOT, block, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { trial, Trial, Run, pace, guy, film } from '../core/trial.js';
import { box, dot } from '../core/kit.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

/* ---------- Battement ----------
 * Une aile, des colonnes, des trous de plus en plus étroits. */
const BP = pace(24, .2, 42), BX = 7, BR = 3.4;
export class Flap extends Run {
  constructor(seed) { super(seed, 5100); Object.assign(this, { l: [], k: 0, y: 44, v: 0 }); }
  col(i) { const r = this.r; while (this.l.length <= i) { const n = this.l.length, o = this.l.at(-1), gap = lerp(31, 20.5, Math.min(1, n / 36)), w = lerp(16, 30, Math.min(1, n / 22)), y = clamp((o?.y ?? 46) + r.range(-Math.min(w, 21), w), 12 + gap / 2, 80 - gap / 2); this.l.push({ d: (o?.d ?? 6) + lerp(38, 50, Math.min(1, n / 40)), y, gap, m: n > 13 && r() < .42 ? r.range(3, 7) : 0, f: r() * 6, c: 1 + r.int(7) }); } return this.l[i]; }
  mid(o, t) { return o.y + (o.m ? Math.sin(t * 1.8 + o.f) * o.m : 0); }
  step(dt) {
    this.t += dt; const s = BP.at(this.t), o = this.col(this.k), e = s - o.d, calm = this.t < this.idle; if (calm) { this.v = -8; this.y += (this.mid(o, this.t) - this.y) * Math.min(1, dt * 6); } else { this.v += 175 * dt; this.y += this.v * dt; if (this.y < BR) { this.y = BR; this.v = 0; } }
    if (calm) ; else if (this.y > 90 - BR) { this.y = 90 - BR; this.v = -40; this.die(); } else if (Math.abs(e) < BX / 2 + BR - .4 && Math.abs(this.y - this.mid(o, this.t)) > o.gap / 2 - BR + .5) this.die(); if (e > BX / 2 + BR) { this.k++; this.score++; this.ev.push('pass'); }
  }
  reset() { this.y = this.mid(this.col(this.k), this.t); this.v = -30; }
  tap() { this.idle = 0; this.v = -53; this.ev.push('jump'); }
  auto() { const o = this.col(this.k); if (this.y > this.mid(o, this.t) + o.gap * .5 - BR - 3.2 && this.v > -8) this.tap(); }
  state() { return [this.y, this.v]; }
}
class Flappy extends Trial {
  place(s, t, n) { return [this.w * .28 + BP.at(t) - BP.at(n), s[0]]; }
  world(c, n, w) {
    const s = BP.at(n), x0 = w * .28; for (let i = Math.floor(s * .25 / 14) - 1; i * 14 - s * .25 < w + 14; i++) { const h = 14 + ((i * 7919 % 11) + 11) % 11 * 2.6; box(c, i * 14 - s * .25, 90 - h, 13, h + 2, 1.4, T.bg); }
    for (let i = 0, o; (o = this.s.col(i)).d - s < w; i++) {
      const x = x0 + o.d - s - BX / 2; if (x < -BX - 3) continue; const m = this.s.mid(o, n), a = m - o.gap / 2, b = m + o.gap / 2, k = COL[o.c], e = shade(k, -.16); box(c, x, -4, BX, a + 4, 1.2, k); box(c, x, b, BX, 94 - b, 1.2, k); c.fillStyle = e;
      for (let y = a - 11; y > -8; y -= 8) c.fillRect(x, y, BX, 1); for (let y = b + 10; y < 90; y += 8) c.fillRect(x, y, BX, 1); box(c, x - 1.3, a - 4, BX + 2.6, 4, 1.1, k); box(c, x - 1.3, b, BX + 2.6, 4, 1.1, k); c.fillStyle = e; c.fillRect(x, a - 4.6, BX, .8); c.fillRect(x, b + 4, BX, .8);
    }
    c.fillStyle = T.line; c.fillRect(-2, 90, w + 4, 12); c.fillStyle = T.cell; for (let i = Math.floor(s / 6); i * 6 - s < w + 6; i++) c.fillRect(i * 6 - s, 90, 3, 2);
  }
  hero(c, s, id, a, n, t = n) {
    const [x, y] = this.place(s, t, n), r = clamp(s[1] / 90, -.45, .9); c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(r); c.fillStyle = COL[7]; c.beginPath(); c.moveTo(3, -.4); c.lineTo(6.2, .9); c.lineTo(3, 2); c.fill(); guy(this, c, 0, 0, 7, id);
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-2.4, 1 + (s[1] < 0 ? 1 : -.6), 2.5, 1.5, s[1] < 0 ? .5 : -.4, 0, 7); c.fill(); c.restore();
  }
}
export const battement = trial({
  id: 'battement', calm: 1.7, name: 'Battement', rule: 'Touche pour battre des ailes. Passe dans les trous, ils rétrécissent.',
  how: 'Chaque toucher donne un coup d\'aile, et le bloc retombe tout seul. Tout le monde vole dans le même couloir : les trous rétrécissent, puis se mettent à bouger. Le dernier en l\'air gagne.',
  art: Q(17, 1.5, 5.5, 'B') + Q(17, 17, 5.5, 'B') + Q(3.5, 8, 8, 'R', 1.6) + O(9.2, 10.8, 1.2, 'K') + P('M11.5 11.500L15 13L11.500 14.500Z', 'O'), demo: film(Flap, Flappy, { from: 3 }),
}, Flap, Flappy);

/* ---------- Vague ----------
 * Appuyé on monte, relâché on descend, tout droit, en zigzag dans un couloir. */
const WP = pace(30, .34, 62), WK = .92;
export class Wave extends Run {
  constructor(seed) { super(seed, 5200); Object.assign(this, { l: [{ d: -40, y: 50, h: 24 }, { d: 34, y: 50, h: 24 }], y: 50, up: false, k: 0 }); }
  at(d) {
    const r = this.r; let i = this.k; while (this.l.at(-1).d < d + 1) { const n = this.l.length, o = this.l.at(-1), e = r.range(13, 25), h = lerp(20, 9.5, Math.min(1, n / 60)), y = clamp(o.y + r.pick([-1, 1]) * r.range(.25, .82) * e, 8 + h, 92 - h); this.l.push({ d: o.d + e, y, h, c: 1 + r.int(7) }); }
    while (this.l[i + 1].d <= d) i++; const a = this.l[i], b = this.l[i + 1], k = (d - a.d) / (b.d - a.d); return { y: lerp(a.y, b.y, k), h: lerp(a.h, b.h, k), i };
  }
  step(dt) { this.t += dt; const v = WP.v(this.t), s = WP.at(this.t), e = this.at(s); if (this.t < this.idle) this.y += (e.y - this.y) * Math.min(1, dt * 12); else this.y += (this.up ? -1 : 1) * v * WK * dt; if (e.i > this.k + 1) { this.k = e.i - 1; this.ev.push('pass'); } this.score = s / 10; const m = e.h - 1.5; if (Math.abs(this.y - e.y) > m && !this.die()) this.y = clamp(this.y, e.y - m, e.y + m); }
  reset() { this.y = this.at(WP.at(this.t)).y; }
  tap() { this.idle = 0; this.up = true; this.ev.push('tap'); } free() { this.up = false; }
  auto() { const s = WP.at(this.t), e = this.at(s + 5.5), g = this.at(s), m = (e.y * 2 + g.y) / 3; if (this.y > m + 1.4) this.up = true; else if (this.y < m - 1.4) this.up = false; }
  state() { return [this.y, this.t < this.idle ? .5 : this.up ? 1 : 0]; }
}
class Wavy extends Trial {
  place(s, t, n) { return [this.w * .34 + WP.at(t) - WP.at(n), s[0]]; }
  up() { this.s.free(); } cancel() { this.s.free(); }
  world(c, n, w) {
    const s = WP.at(n), x0 = w * .34, S = this.s; S.at(s + w); const l = S.l.filter((o, i) => S.l[i + 1]?.d > s - x0 - 2 && (S.l[i - 1]?.d ?? -99) < s + w), X = o => x0 + o.d - s, col = COL[[2, 6, 5, 1, 7, 2, 4][(n * .12 | 0) % 7]];
    for (const e of [-1, 1]) { const y = e < 0 ? -2 : 102; c.fillStyle = col; c.beginPath(); c.moveTo(X(l[0]), y); for (const o of l) c.lineTo(X(o), o.y + e * o.h); c.lineTo(X(l.at(-1)), y); c.fill(); c.strokeStyle = shade(col, .35); c.lineWidth = 1.1; c.lineJoin = 'round'; c.beginPath(); for (const o of l) c.lineTo(X(o), o.y + e * o.h); c.stroke(); }
  }
  hero(c, s, id, a, n, t = n) {
    const [x, y] = this.place(s, t, n), h = this.path(id, s, t), col = COL[SLOT[id]]; c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath(); for (const [T0, Y] of h) c.lineTo(x + WP.at(T0) - WP.at(t), Y); c.lineTo(x, y); c.stroke();
    c.translate(x, y); c.rotate(s[1] > .8 ? -.74 : s[1] < .2 ? .74 : 0); c.fillStyle = col; c.beginPath(); c.moveTo(3.6, 0); c.lineTo(-2.6, -2.7); c.lineTo(-1.3, 0); c.lineTo(-2.6, 2.7); c.fill(); c.strokeStyle = T.ink; c.lineWidth = .7; c.stroke(); c.restore();
  }
  path(id, s, t) { const m = (this.trs ??= {})[id] ??= []; if (m.length && m.at(-1)[0] > t) m.length = 0; if (!m.length || t - m.at(-1)[0] > .03) m.push([t, s[0]]); while (m.length > 60) m.shift(); return m; }
}
export const vague = trial({
  id: 'vague', name: 'Vague', rule: 'Appuie pour monter, relâche pour descendre. Reste dans le couloir.',
  how: 'Ton trait monte tant que tu appuies et plonge dès que tu lâches. Le couloir est le même pour tous, il serre et il accélère. Le dernier trait gagne.',
  art: L('M1.500 16L7 9.500L12 15.500L17.500 8', 'R', 2.6) + P('M22.500 3L20.500 11L14.500 6Z', 'R') + L('M1.500 22.500H22.500M1.500 1.500H11', 'B', 2.6), demo: film(Wave, Wavy, { from: 6, zoom: 1.5 }),
}, Wave, Wavy);

/* ---------- Cube ----------
 * Un cube qui court et qui saute. Les pointes tuent, les blocs portent. */
const CP = pace(45, .4, 68), U = 8, JH = 18.5, JT = .23, CG = 2 * JH / JT / JT, FLOOR = 82;
export class Cube extends Run {
  constructor(seed) { super(seed, 5300); Object.assign(this, { l: [], y: 0, v: 0, on: true, a: 0, d: 62, n: 0 }); }
  /** l : { d, w, h (dessus), b (dessous) }, un bloc ou, avec sp, une pointe. */
  until(d) {
    const r = this.r; while (this.d < d) {
      const v = CP.v(CP.when(this.d)), J = v * JT * 2, s = this.d, n = this.n++, k = n < 3 ? 0 : r.int(n < 9 ? 4 : 7), sp = (x, h = 0) => this.l.push({ d: x, w: U, h: h + U * .9, b: h, sp: 1 }), bk = (x, w, h) => this.l.push({ d: x, w, h, b: 0, c: 1 + (n + this.l.length) % 7 }); let e = s;
      if (k === 0) { sp(s); e = s + U; } else if (k === 1) { sp(s); if (v > 47) sp(s + U); e = s + U * 2; }
      else if (k === 2) { const a = J * 1.25; bk(s, a, U); sp(s + a); if (r() < .5) { bk(s + a + U, a, U); e = s + 2 * a + U; } else e = s + a + U; }
      else if (k === 3) { const w = J * .95; bk(s, w, U); bk(s + w, w, U * 2); bk(s + 2 * w, w * .9, U); e = s + w * 2.9; }
      else if (k === 4) { const m = 3 + r.int(3), g = J * .98; bk(s, U * 1.5, U); for (let i = 1; i < m; i++) bk(s + i * g, U * 1.5, U * (1 + (i % 2 && r() < .6 ? 1 : 0))); for (let i = 1; i < m; i++) { const a = s + (i - 1) * g + U * 1.5, q = Math.floor((g - U * 1.5) / U); for (let j = 0; j < q; j++) sp(a + (g - U * 1.5 - q * U) / 2 + j * U); } e = s + (m - 1) * g + U * 1.5; }
      else if (k === 5) { const w = J * 2.6; bk(s, w, U); sp(s + w * .5 - U / 2, U); sp(s + w); e = s + w + U; } else { sp(s); sp(s + J * 1.15); sp(s + J * 2.3); e = s + J * 2.3 + U; }
      this.d = e + J * r.range(1.25, 2) + 4; if (k === 4) this.l.sort((a, b) => a.d - b.d);
    }
  }
  hits(y, s, y0 = y) {
    let h = 0; for (const o of this.l) {
      if (o.d > s + U + 40) break; if (o.d > s + U / 2 + .1 || o.d + o.w < s - U / 2) continue; if (o.sp) { if (o.d + U * .3 < s + U / 2 - 1.2 && o.d + U * .7 > s - U / 2 + 1.2 && y < o.h - 1.6 && y + U > o.b) return -1; }
      else if (y < o.h - 1.5 && y0 < o.h - .1 && o.d < s + U / 2 - .8) return -1; else if (o.d < s + U / 2 - .6 && o.d + o.w > s - U / 2 + .6) h = Math.max(h, o.h);
    } return h;
  }
  step(dt) {
    this.t += dt; const s = CP.at(this.t); this.until(s + 200); while (this.l.length && this.l[0].d + this.l[0].w < s - 90) this.l.shift();
    const y0 = this.y; this.v -= CG * dt; this.y += this.v * dt; let h = this.hits(this.y, s, y0); if (h < 0) { if (this.die()) return; h = Math.max(0, ...this.l.filter(o => o.d < s + U / 2 && o.d + o.w > s - U / 2).map(o => o.h)); } if (this.y <= h && (this.v <= 0 || this.t < this.safe)) { if (!this.on) this.ev.push('land'); this.y = h; this.v = 0; this.on = true; this.a = Math.round(this.a / (Math.PI / 2)) * Math.PI / 2; } else if (this.v < -CG * dt * 1.5) this.on = false;
    if (!this.on) this.a += Math.PI / 2 / JT * .52 * dt; this.score = s / 10; if (this.keep && this.on) this.jump();
  }
  jump() { this.v = CG * JT; this.on = false; this.ev.push('jump'); }
  tap() { this.keep = true; if (this.on) this.jump(); } free() { this.keep = false; }
  /** Combien de temps tient-on ainsi, en sautant au mieux dep fois ensuite ? */
  ahead(y, v, t, on, dep) {
    const D = 1 / 60, tries = []; let end = t; for (let i = 0; i < 34; i++) { if (on) tries.push([y, end]); v -= CG * D; const y0 = y; y += v * D; end += D; const h = this.hits(y, CP.at(end), y0); if (h < 0) break; if (y <= h && v <= 0) { y = h; v = 0; on = true; } else if (v < -CG * D * 1.5) on = false; if (i === 33) return 9; }
    if (!dep) return end - t; let top = end - t; for (let j = tries.length - 1; j >= 0; j -= 2) { const [Y, e] = tries[j], q = e - t + this.ahead(Y + 1e-3, CG * JT, e, false, dep - 1); if (q > 8) return 9; top = Math.max(top, q); } return top;
  }
  auto() { this.keep = false; if (!this.on) return; const D = 1 / 60; if (this.ahead(this.y, this.v, this.t, true, 0) > .5) return; let v = this.v - CG * D, y = this.y + v * D, on = true; const h = this.hits(y, CP.at(this.t + D), this.y); if (y <= h) { y = h; v = 0; } else on = v >= -CG * D * 1.5; const wait = h < 0 ? 0 : this.ahead(y, v, this.t + D, on, 4), go = this.ahead(this.y, CG * JT, this.t, false, 4); if (go > wait || go > 8 && wait < 8) this.jump(); }
  state() { return [this.y, this.a]; }
}
class Cubic extends Trial {
  place(s, t, n) { return [this.w * .28 + CP.at(t) - CP.at(n), FLOOR - s[0] - U / 2]; }
  up() { this.s.free(); } cancel() { this.s.free(); }
  world(c, n, w) {
    const s = CP.at(n), x0 = w * .28; this.s.until(s + 220); for (let i = Math.floor(s * .3 / 20) - 1; i * 20 - s * .3 < w + 20; i++) { const h = ((i * 7919 % 9) + 9) % 9 * 5; box(c, i * 20 - s * .3, 12 + h, 15, 15, 2.4, T.bg); }
    for (const o of this.s.l) { const x = x0 + o.d - s; if (x > w + 2 || x + o.w < -2) continue; if (o.sp) { c.fillStyle = T.ink; c.beginPath(); c.moveTo(x + .4, FLOOR - o.b); c.lineTo(x + U / 2, FLOOR - o.h); c.lineTo(x + U - .4, FLOOR - o.b); c.fill(); } else { const y = FLOOR - o.h, k = COL[o.c]; box(c, x, y, o.w, o.h, 1.3, k); c.fillStyle = shade(k, -.17); c.fillRect(x + .8, y + 2.1, o.w - 1.6, .9); } }
    c.fillStyle = T.line; c.fillRect(-2, FLOOR, w + 4, 30); c.fillStyle = T.cell; for (let i = Math.floor(s / 14); i * 14 - s < w + 14; i++) c.fillRect(i * 14 - s, FLOOR + 1.6, 11, 11);
  }
  hero(c, s, id, a, n, t = n) { const [x, y] = this.place(s, t, n); guy(this, c, x, y, U, id, a, s[1]); }
}
export const cube = trial({
  id: 'cube', calm: 1.4, name: 'Cube', rule: 'Touche pour sauter. Les pointes tuent, les blocs te portent.',
  how: 'Ton cube court tout seul. Un toucher, un saut ; doigt posé, il saute dès qu\'il retombe. Escaliers, piliers, doubles pointes, toujours plus vite. Le dernier cube entier gagne.',
  art: Q(4, 3.500, 9, 'R', 1.6) + P('M13 21.500L17.500 13L22 21.500Z', 'K') + L('M2 22.500H22', 'G', 2), demo: film(Cube, Cubic, { from: 3, zoom: 1.8, at: .62 }),
}, Cube, Cubic);

/* ---------- À l'envers ----------
 * On court au sol ou au plafond. Un toucher renverse la gravité. */
const GP = pace(47, .5, 92), GS = 7, LOW = 82, HIGH = 18, GA = 470;
export class Flip extends Run {
  constructor(seed) { super(seed, 5400); Object.assign(this, { l: [], y: LOW - GS / 2, v: 0, g: 1, on: true, T: 1.5, side: 1, n: 0 }); }
  until(t) {
    const r = this.r; while (this.T < t) {
      const n = this.n++, step = lerp(1.05, .66, Math.min(1, n / 60)) * r.range(1, 1.35), v = GP.v(this.T), hole = n > 3 && r() < .5, w = v * (hole ? r.range(.16, .3) : r.range(.08, .3));
      this.l.push({ d: GP.at(this.T), w, side: this.side, hole, h: r.range(9, 24), c: 1 + r.int(7) }); this.T += w / v + step; if (r() < .78) this.side *= -1;
    }
  }
  step(dt) {
    this.t += dt; this.until(this.t + 4); const s = GP.at(this.t); this.score = s / 10; this.v += this.g * GA * dt; this.y += this.v * dt; const a = LOW - GS / 2, b = HIGH + GS / 2; let hole = 0;
    while (this.l.length && this.l[0].d + this.l[0].w < s - 90) this.l.shift(); for (const o of this.l) { if (o.d > s + GS) break; if (o.d + o.w < s - GS / 2) continue; if (o.hole) { if (o.d < s - GS * .2 && o.d + o.w > s + GS * .2) hole = o.side; } else if (o.d < s + GS / 2 - .8 && (o.side > 0 ? this.y + GS / 2 > LOW - o.h + .8 : this.y - GS / 2 < HIGH + o.h - .8)) if (this.die()) return; }
    if (this.t < this.safe) hole = 0; const land = y => { if (!this.on) this.ev.push('land'); this.y = y; this.v = 0; this.on = true; }; if (this.y > a && this.g > 0 && (hole < 1 && this.y < a + (this.t < this.safe ? 99 : 3))) land(a); else if (this.y < b && this.g < 0 && (hole > -1 && this.y > b - (this.t < this.safe ? 99 : 3))) land(b); else if (this.y > a + 1 || this.y < b - 1) this.on = false; if (this.y > 108 || this.y < -8) this.die();
  }
  reset() { this.y = this.g > 0 ? LOW - GS / 2 : HIGH + GS / 2; this.v = 0; this.on = true; }
  tap() { if (!this.on) return; this.g *= -1; this.v = this.g * 30; this.on = false; this.ev.push('jump'); }
  auto() { if (!this.on) return; const v = GP.v(this.t), s = GP.at(this.t), o = this.l.find(o => o.side === this.g && o.d + o.w > s - GS / 2); if (!o || o.d - s > v * .36) return; const X = this.l.find(o => o.side === -this.g && o.d + o.w > s - GS); if (X && X.d < s + v * .3 && o.d - s > v * .16) return; this.tap(); }
  state() { return [this.y, this.g]; }
}
class Flipped extends Trial {
  place(s, t, n) { return [this.w * .28 + GP.at(t) - GP.at(n), s[0]]; }
  world(c, n, w) {
    const s = GP.at(n), x0 = w * .28; this.s.until(n + 5); for (let i = Math.floor(s * .3 / 21) - 1; i * 21 - s * .3 < w + 21; i++) box(c, i * 21 - s * .3, HIGH + 7 + ((i * 7919 % 7) + 7) % 7 * 5.6, 13.5, 13.5, 2.2, T.bg); for (const [y, h] of [[LOW, 30], [-12, HIGH + 12]]) { c.fillStyle = T.line; c.fillRect(-2, y, w + 4, h); c.fillStyle = T.cell; for (let i = Math.floor(s / 12); i * 12 - s < w + 12; i++) c.fillRect(i * 12 - s, y > 0 ? LOW + 1.6 : HIGH - 11.1, 9.5, 9.5); }
    for (const o of this.s.l) { const x = x0 + o.d - s; if (x > w + 4 || x + o.w < -8) continue; if (o.hole) { c.fillStyle = T.panel; o.side > 0 ? c.fillRect(x, LOW - .3, o.w, 40) : c.fillRect(x, -20, o.w, HIGH + 20.3); } else { const y = o.side > 0 ? LOW - o.h : HIGH - 3, k = COL[o.c]; box(c, x, y, o.w, o.h + 3, 1.4, k); c.fillStyle = shade(k, -.17); c.fillRect(x + .8, o.side > 0 ? y + 2 : HIGH + o.h - 2.9, o.w - 1.6, .9); } }
  }
  hero(c, s, id, a, n, t = n) { const [x, y] = this.place(s, t, n); c.save(); c.translate(x, y); if (s[1] < 0) c.scale(1, -1); guy(this, c, 0, 0, GS, id, a); c.restore(); }
}
export const envers = trial({
  id: 'envers', calm: .7, name: 'À l\'envers', rule: 'Touche pour renverser la gravité. Évite les blocs, ne tombe pas dans les trous.',
  how: 'Tu cours au sol, un toucher et tu cours au plafond. Le parcours est le même pour tous et ne ferme jamais les deux côtés à la fois. À toi de choisir le bon à temps.',
  art: Q(2, 1.5, 7, 'B', 1.4) + Q(15, 15.500, 7, 'R', 1.4) + L('M12 7V17M9 14L12 17.500L15 14M9 10L12 6.500L15 10', 'K', 2), demo: film(Flip, Flipped, { from: 5, zoom: 1.25 }),
}, Flip, Flipped);

/* ---------- Deux voies ----------
 * Deux wagons, deux pouces. Prendre les ronds, éviter les carrés. */
const DW = 56, DX = [7, 21, 35, 49], DY = 82, DP = pace(48, .8, 110);
export class Twin extends Run {
  constructor(seed) { super(seed, 5500); Object.assign(this, { l: [[], []], T: [1.5, 1.95], w: [0, 1], x: [DX[0], DX[3]], k: [0, 0] }); this.r = [rng(mix(seed, 5501)), rng(mix(seed, 5502))]; }
  until(t) { for (const e of [0, 1]) while (this.T[e] < t) { const r = this.r[e], n = this.l[e].length; this.l[e].push({ t: this.T[e], d: DP.at(this.T[e]), lane: r.int(2), good: r() < .5 }); this.T[e] += lerp(1, .46, Math.min(1, n / 60)) * r.range(.85, 1.25); } }
  step(dt) {
    this.t += dt; this.until(this.t + 4); const s = DP.at(this.t); for (const e of [0, 1]) {
      const X = DX[e * 2 + this.w[e]]; this.x[e] += clamp(X - this.x[e], -115 * dt, 115 * dt); const o = this.l[e][this.k[e]]; if (!o || o.d > s + 6) continue; const near = Math.abs(this.x[e] - DX[e * 2 + o.lane]) < 7.4;
      if (o.good) { if (near && Math.abs(o.d - s) < 6) { o.got = this.t; this.k[e]++; this.score++; this.ev.push('pass'); } else if (o.d < s - 9) { this.k[e]++; this.die(); } } else if (near && Math.abs(o.d - s) < 6.4) { this.k[e]++; this.die(); } else if (o.d < s - 9) this.k[e]++;
    }
  }
  tap(d) { this.w[d < 0 ? 0 : 1] ^= 1; this.ev.push('tap'); }
  auto() { const s = DP.at(this.t), v = DP.v(this.t); for (const e of [0, 1]) { const o = this.l[e][this.k[e]]; if (!o || o.d - s > v * .4 || o.d < s - 6.5) continue; const want = o.good ? o.lane : 1 - o.lane; if (this.w[e] !== want) this.tap(e ? 1 : -1); } }
  state() { return [this.x[0], this.x[1]]; }
}
class Twins extends Trial {
  constructor(...a) { super(...a); this.wide = DW; }
  place(s) { return [s[0], DY]; }
  key(e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') this.s.tap(e.key === 'ArrowLeft' ? -1 : 1); }
  world(c, n) {
    const s = DP.at(n); this.s.until(n + 5); for (const e of [0, 1]) { box(c, e * 28 + 1, -6, 26, 112, 2, T.cell); c.strokeStyle = T.panel; c.lineWidth = .9; c.setLineDash([5, 5]); c.lineDashOffset = -s % 10; c.beginPath(); c.moveTo(e * 28 + 14, 106); c.lineTo(e * 28 + 14, -6); c.stroke(); c.setLineDash([]); }
    for (const e of [0, 1]) for (const o of this.s.l[e]) { const y = DY - (o.d - s); if (y < -8 || y > 108) continue; const x = DX[e * 2 + o.lane]; if (o.good) { const k = this.demo ? +(y < DY - 4) : o.got ? clamp(1 - (n - o.got) / .18, 0, 1) : 1; if (k > 0) { dot(c, x, y, 4.6 * k, COL[2 - e]); dot(c, x, y, 2.3 * k, T.cell); } } else this.bl(c, x - 4.4, y - 4.4, 8.8, 9); }
  }
  hero(c, s, id, a) { for (const e of [0, 1]) a < 1 ? guy(this, c, s[e], DY + 11, 5, id, .6, 0, 0) : guy(this, c, s[e], DY, 8.4, id, 1, clamp((DX[e * 2 + this.s.w[e]] - s[e]) * .05, -.4, .4)); }
}
export const voies = trial({
  id: 'voies', calm: .8, name: 'Deux voies', rule: 'Un pouce par côté. Prends tous les ronds, évite les carrés.',
  how: 'Tu conduis deux blocs à la fois, un par pouce. Toucher un côté fait changer de voie le bloc de ce côté. Un rond manqué ou un carré touché, et c\'est fini.',
  art: Q(2.5, 14.500, 7, 'R', 1.4) + Q(14.500, 14.5, 7, 'B', 1.4) + O(6, 5, 3.2, 'R') + Q(15.200, 2, 5.6, 'K') + L('M12 2V22', 'G', 1.6), demo: film(Twin, Twins, { from: 4, wide: DW, secs: 4, at: .8 }),
}, Twin, Twins);

/* ---------- Tunnel ----------
 * Des murs qui se referment sur le centre, un seul passage. */
const TR = 17, TV = 6.4, TAU = Math.PI * 2;
export class Hexa extends Run {
  constructor(seed) { super(seed, 5600); Object.assign(this, { l: [], a: -Math.PI / 2, dir: 0, T: 1.6, at: 0, k: 0, how: 0, left: 0 }); }
  until(t) {
    const r = this.r; while (this.T < t) {
      if (!this.left) { this.how = this.l.length < 4 ? 0 : r.int(4); this.left = 3 + r.int(4); this.turn = r.pick([-1, 1]); } this.left--; const h = this.how, fast = this.T > 40 ? 2 : 3; let open;
      if (h === 0) { this.at = (this.at + r.pick([-1, 1]) * (1 + r.int(fast)) + 12) % 6; open = [this.at]; } else if (h === 1) { this.at = (this.at + this.turn + 6) % 6; open = [this.at]; } else if (h === 2) { this.at = (this.at + 1) % 6; open = [this.at, (this.at + 2) % 6, (this.at + 4) % 6]; } else { this.at = (this.at + 2 * this.turn + 6) % 6; open = [this.at, (this.at + 1) % 6]; }
      this.l.push({ t: this.T, open, c: 1 + (this.l.length / 5 | 0) % 7 }); this.T += lerp(.98, .56, Math.min(1, this.T / 75)) * (!this.left ? 1 : h === 1 ? .62 : h === 2 ? .72 : 1);
    }
  }
  sect(a) { return Math.floor(((a + Math.PI / 6) / TAU * 6 % 6 + 6) % 6); }
  step(dt) {
    this.t += dt; this.until(this.t + 3); this.score = this.t * 10; const o = this.l[this.k], b = this.a + this.dir * TV * dt; if (o && this.t > o.t && this.t < o.t + .11 && !o.open.includes(this.sect(b))) { if (!o.open.includes(this.sect(this.a))) { if (this.die()) return; this.a = b; } } else this.a = b;
    if (o && this.t >= o.t + .11) { this.k++; this.ev.push('pass'); }
  }
  tap(d) { this.dir = d; } free() { this.dir = 0; }
  auto() { const o = this.l[this.k]; if (!o) return; let b = 9; for (const i of o.open) { let d = (i * TAU / 6 - this.a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; if (Math.abs(d) < Math.abs(b)) b = d; } this.dir = Math.abs(b) < .12 ? 0 : Math.sign(b); }
  state() { return [this.a]; }
}
class Hexed extends Trial {
  constructor(...a) { super(...a); this.held = []; }
  turn(n) { return n * .5 + Math.sin(n * .43) * 1.6; }
  place(s, t, n) { const a = s[0] + this.turn(n); return [this.w / 2 + Math.cos(a) * TR, 50 + Math.sin(a) * TR]; }
  down(p) { this.held.push([p.id, p.x < this.g.W / 2 ? -1 : 1]); this.s.tap(this.held.at(-1)[1]); } up(p) { this.held = this.held.filter(e => e[0] !== p.id); this.s.dir = this.held.at(-1)?.[1] ?? 0; } cancel() { this.held = []; this.s.free(); }
  key(e) { if (e.key === 'ArrowLeft') this.s.dir = -1; if (e.key === 'ArrowRight') this.s.dir = 1; if (e.key === 'ArrowDown') this.s.dir = 0; }
  world(c, n, w) {
    const R = Math.hypot(w / 2, 50) + 6, A = this.turn(n), v = lerp(52, 88, Math.min(1, n / 80)), pt = (r, i) => { const a = A - Math.PI / 6 + i * TAU / 6; return [Math.cos(a) * r, Math.sin(a) * r]; }, wedge = (i, r0, r1, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(...pt(r0, i)); c.lineTo(...pt(r1, i)); c.lineTo(...pt(r1, i + 1.004)); c.lineTo(...pt(r0, i + 1.004)); c.fill(); };
    c.save(); c.translate(w / 2, 50); this.s.until(n + 3); for (let i = 0; i < 6; i++) wedge(i, 0, R * 1.2, i % 2 ? T.panel : T.cell); for (const o of this.s.l) { const r = TR + (o.t - n) * v, e = .11 * v; if (r > R || r + e < 8) continue; for (let i = 0; i < 6; i++) if (!o.open.includes(i)) wedge(i, Math.max(8, r), r + e, COL[o.c]); }
    const p = 8.5 + (n % .5 < .1 ? .8 : 0); for (const [q, col] of [[p, T.ink], [p - 1.6, T.panel]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(...pt(q, i)); c.fill(); } c.restore();
  }
  hero(c, s, id, a, n, t = n) { const [x, y] = this.place(s, t, n), z = a < 1 ? 2.2 : 3; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(s[0] + this.turn(n)); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.moveTo(z, 0); c.lineTo(-z * .8, -z * .95); c.lineTo(-z * .8, z * .95); c.fill(); if (a === 1) { c.strokeStyle = T.ink; c.lineWidth = .6; c.stroke(); } c.restore(); }
}
export const tunnel = trial({
  id: 'tunnel', calm: 1.6, name: 'Tunnel', rule: 'Tiens à gauche ou à droite pour tourner. Glisse-toi par l\'ouverture.',
  how: 'Les murs se referment sur le centre, l\'un après l\'autre, et tout tourne. Le doigt à gauche tourne d\'un côté, à droite de l\'autre. Les ouvertures arrivent de plus en plus vite.',
  art: L('M12 1.500L21 6.800V17.200L12 22.500L3 17.200V11', 'V', 2.8) + P('M12 8.500L15.200 10.300V13.700L12 15.500L8.800 13.700V10.300Z', 'K') + P('M5.500 5L9.500 5.500L7 9Z', 'R'), demo: film(Hexa, Hexed, { from: 9, zoom: 1 }),
}, Hexa, Hexed);

/* ---------- Averse ----------
 * Tout tombe. Le doigt déplace le bloc, où l'on veut dans la fenêtre. */
const AW = 62;
export class Rain extends Run {
  constructor(seed) { super(seed, 5700); Object.assign(this, { l: [], x: AW / 2, y: 74, T: .8, n: 0, j: 0 }); }
  until(t) {
    const r = this.r; while (this.T < t) {
      const n = this.n++, t0 = this.T, hard = Math.min(1, t0 / 70), v = lerp(30, 66, hard) * r.range(.8, 1.25), k = n < 8 ? 0 : r();
      if (k < .62) { const s = r.range(6, lerp(10, 16, hard)); this.l.push({ t: t0, x: r.range(s / 2, AW - s / 2), y: -s, vx: k < .2 ? r.range(-14, 14) : 0, vy: v, w: s, h: s, c: 1 + r.int(7) }); this.T += lerp(.42, .15, hard) * r.range(.7, 1.3); }
      else if (k < .8) { const g = r.range(16, 20), x = r.range(2, AW - g - 2); for (const [a, b] of [[-2, x], [x + g, AW + 2]]) this.l.push({ t: t0, x: (a + b) / 2, y: -6, vx: 0, vy: v * .8, w: b - a, h: 5, c: 9 }); this.T += lerp(1.5, .72, hard); }
      else { const e = r.pick([-1, 1]), s = r.range(6, 9); this.l.push({ t: t0, x: e < 0 ? -8 : AW + 8, y: r.range(30, 90), vx: -e * v * .8, vy: 0, w: s * 1.8, h: s * .8, c: 1 + r.int(7), side: 1 }); this.T += lerp(.6, .28, hard); }
    }
  }
  pos(o, t) { return [o.x + o.vx * (t - o.t), o.y + o.vy * (t - o.t)]; }
  step(dt) { this.t += dt; this.until(this.t + .1); this.score = this.t * 10; const m = 2.7; let k = false; for (const o of this.l) { const [x, y] = this.pos(o, this.t); if (Math.abs(x - this.x) < o.w / 2 + m && Math.abs(y - this.y) < o.h / 2 + m) this.die(); if (y > 114 || o.side && this.t - o.t > .3 && Math.abs(x - AW / 2) > AW / 2 + 14) o.off = k = true; } if (k) this.l = this.l.filter(o => !o.off); }
  go(x, y) { this.x = clamp(x, 3.4, AW - 3.4); this.y = clamp(y, 4, 96); }
  /** Le pilote regarde 1,5 s devant lui, case par case, et remonte le temps depuis les cases sûres. */
  auto() {
    if (this.j++ % 6 === 0 || !this.to) {
      const G = 5, X0 = 3.5, NX = 12, NY = 18, N = NX * NY, K = 15, D = .1, busy = new Uint8Array(N * K); for (const o of this.l) for (let k = 0; k < K; k++) { const [x, y] = this.pos(o, this.t + k * D), w = o.w / 2 + 3.9 + Math.abs(o.vx) * D, h = o.h / 2 + 3.9 + o.vy * D; for (let i = Math.max(0, Math.ceil((x - w - X0) / G)); i < NX && X0 + i * G < x + w; i++) for (let j = Math.max(0, Math.ceil((y - h - 8) / G)); j < NY && 8 + j * G < y + h; j++) busy[k * N + j * NX + i] = 1; }
      let V = new Float32Array(N), W = new Float32Array(N); const like = c => -Math.abs(c % NX - 5.5) * .06 - Math.abs((c / NX | 0) - 12) * .05, top = c => { let m = -1e9; const x = c % NX, y = c / NX | 0; for (let j = Math.max(0, y - 1); j <= Math.min(NY - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(NX - 1, x + 1); i++) m = Math.max(m, V[j * NX + i]); return m; };
      for (let k = K - 1; k > 0; k--) { for (let c = 0; c < N; c++) W[c] = like(c) + (busy[k * N + c] ? -60 : 0) + (k < K - 1 ? top(c) : 0); [V, W] = [W, V]; }
      const x = clamp(Math.round((this.x - X0) / G), 0, NX - 1), y = clamp(Math.round((this.y - 8) / G), 0, NY - 1); let m = -1e9; for (let j = Math.max(0, y - 1); j <= Math.min(NY - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(NX - 1, x + 1); i++) { const v = V[j * NX + i] - (busy[j * NX + i] ? 20 : 0); if (v > m + (i === x && j === y ? -.01 : .01)) { m = v; this.to = [X0 + i * G, 8 + j * G]; } }
    }
    const dx = this.to[0] - this.x, dy = this.to[1] - this.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, 1.05); this.go(this.x + dx / d * v, this.y + dy / d * v);
  }
  state() { return [this.x, this.y]; }
}
class Rainy extends Trial {
  constructor(...a) { super(...a); this.wide = AW; }
  place(s) { return [s[0], s[1]]; }
  down(p) { if (!this.f) this.f = { id: p.id, x: p.x, y: p.y }; }
  move(p) { const f = this.f, s = this.s, k = 1.25 / this.u; if (f?.id !== p.id || s.dead) return; s.go(s.x + (p.x - f.x) * k, s.y + (p.y - f.y) * k); f.x = p.x; f.y = p.y; }
  up(p) { if (this.f?.id === p.id) this.f = null; } cancel() { this.f = null; }
  key(e) { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (d) this.s.go(this.s.x + d[0], this.s.y + d[1]); }
  world(c, n, w) { const S = this.s; S.until(n + .1); for (let i = 0; i < 16; i++) box(c, (i * .618 % 1) * w, (i * 45.1 + n * (19 + i * 5 % 7 * 2.3)) % 118 - 16, 1.3, 9 + i % 3 * 2.5, .6, T.bg); for (const o of S.l) { if (n < o.t) continue; const [x, y] = S.pos(o, n); if (y > 114) continue; if (o.w === o.h) this.bl(c, x - o.w / 2, y - o.h / 2, o.w, o.c); else box(c, x - o.w / 2, y - o.h / 2, o.w, o.h, 1.6, o.c === 9 ? T.ink : COL[o.c]); } }
  hero(c, s, id, a) { guy(this, c, s[0], s[1], 6.6, id, a); }
}
export const averse = trial({
  id: 'averse', calm: 2, name: 'Averse', rule: 'Glisse le doigt n\'importe où pour bouger. Ne touche rien de ce qui tombe.',
  how: 'Des blocs tombent, des barres descendent, d\'autres arrivent par les côtés. La même averse pour tous, de plus en plus drue. Le dernier au sec gagne.',
  art: Q(2, 2, 6, 'B') + Q(13, 5, 7, 'Y') + Q(6.500, 10.5, 4.5, 'L') + Q(9, 17, 5.6, 'R', 1.4) + L('M4.500 11V14M16.500 15V18', 'G', 1.6),
  demo: [4, (c, t) => {
    for (const [x, y, s, k, v] of [[14, 0, 15, 3, 44], [42, -34, 12, 5, 40], [74, -12, 18, 2, 38], [30, -76, 17, 6, 46], [58, -92, 14, 7, 44], [88, -64, 13, 1, 42]]) { const Y = y + t * v; if (Y > -20 && Y < 116) block(c, x - s / 2, Y - s / 2, s, k); }
    const X = [[0, 72], [.5, 72], [1.3, 34], [1.6, 34], [2.2, 57], [3.1, 57], [3.6, 72], [4, 72]]; let i = 1; while (i < X.length - 1 && t > X[i][0]) i++; const k = ease.io(clamp((t - X[i - 1][0]) / (X[i][0] - X[i - 1][0]), 0, 1)); guy({ bl: block }, c, lerp(X[i - 1][1], X[i][1], k), 82, 13, 1);
  }],
}, Rain, Rainy);

/* ---------- Rebond ----------
 * On rebondit de plateforme en plateforme, le rouge monte. */
const RW = 58, RG = 165, RV = 101, rise = pace(7, .5, 46);
export class Hop extends Run {
  constructor(seed) { super(seed, 5800); Object.assign(this, { l: [{ i: 0, y: 0, x: RW / 2, w: 60 }], x: RW / 2, y: 3, v: RV * .8, vx: 0, top: 0, broke: new Set() }); }
  until(y) {
    const r = this.r; while (this.l.at(-1).y < y) {
      const o = this.l.at(-1), n = this.l.length, h = Math.min(1, n / 70), k = n < 6 ? 0 : r(); let x = r.range(7, RW - 7); if (Math.abs(x - o.x) > 34) x = o.x + Math.sign(x - o.x) * 34; const e = { i: n, y: o.y + lerp(10, 22.5, h) * r.range(.8, 1.15), x, w: lerp(15, 10, h) };
      if (k > .9) e.k = 'boost'; else if (k > .9 - h * .3) { e.k = 'move'; e.f = r() * 6; e.m = Math.max(0, Math.min(e.x - 6, RW - 6 - e.x, r.range(6, 14))); e.s = r.range(1.1, 2); } else if (k > .62 - h * .2 && k < .72) e.k = 'thin'; this.l.push(e);
    }
  }
  px(o, t) { return o.k === 'move' ? o.x + Math.sin(t * o.s + o.f) * o.m : o.x; }
  lava(t) { return rise.at(t) - 26; }
  step(dt) {
    this.t += dt; this.until(this.y + 130); const y0 = this.y; this.v -= RG * dt; this.y += this.v * dt; this.x = ((this.x + this.vx * dt) % RW + RW) % RW;
    if (this.v < 0) for (const o of this.l) { if (o.y > y0) break; if (o.y < this.y || this.broke.has(o.i)) continue; const d = Math.abs(this.x - this.px(o, this.t)); if (Math.min(d, RW - d) > o.w / 2 + 2.2) continue; this.y = o.y; this.v = o.k === 'boost' ? RV * 1.5 : RV; if (o.k === 'thin') { this.broke.add(o.i); this.snap = [o.i, this.t]; } this.ev.push(o.k === 'boost' ? 'boost' : 'hop'); break; }
    this.top = Math.max(this.top, this.y); this.score = this.top / 5; if (this.y < Math.max(this.lava(this.t), this.top - 78)) this.die();
  }
  reset() { const y = Math.max(this.lava(this.t) + 34, this.top - 40), o = this.l.find(o => o.y > y && !o.k) ?? this.l.at(-1); this.x = o.x; this.y = o.y + 1; this.v = RV; this.top = Math.min(this.top, this.y + 30); this.score = Math.max(this.score, this.top / 5); }
  drift() { this.vx = 46 * Math.sin(this.t * 3 + this.wob * 9); }
  /** Vise la plus haute plateforme encore à portée. */
  auto() {
    let b = null; for (const o of this.l) { if (this.broke.has(o.i) || o.y > this.y + 60) continue; const d = this.v * this.v - 2 * RG * (o.y - this.y); if (d < 0) continue; const e = (this.v + Math.sqrt(d)) / RG; if (e < .02) continue; let dx = this.px(o, this.t + e) - this.x; if (dx > RW / 2) dx -= RW; if (dx < -RW / 2) dx += RW; dx += Math.sin(this.t * .9 + this.wob * 9) * 5 * this.wob; if (Math.abs(dx) < 62 * e + 3 && (!b || o.y > b.y)) b = { y: o.y, dx, e }; }
    this.vx = b ? clamp(b.dx / Math.max(.04, b.e * .8), -78, 78) : 0;
  }
  state() { return [this.x, this.y, this.v]; }
}
class Hopper extends Trial {
  constructor(...a) { super(...a); this.wide = RW; }
  cam(n) { const s = this.s, g = this.g, k = !s.dead || this.demo ? s.top : Math.max(0, ...g.others.filter(i => !g.outs.includes(i)).map(i => this.gh.at(i)?.[2] ?? 0)); return this.eye = this.demo ? this.eye : lerp(this.eye ?? 0, Math.max(k - 52, s.lava(n) - 2), .12); }
  place(s, t, n) { return [s[0], 93 - (s[1] - (this.eye ?? 0))]; }
  down(p) { if (!this.f) this.f = { id: p.id, x: p.x }; } up(p) { if (this.f?.id === p.id) this.f = null; } cancel() { this.f = null; }
  move(p) { const f = this.f, s = this.s; if (f?.id !== p.id) return; s.x = ((s.x + (p.x - f.x) * 1.3 / this.u) % RW + RW) % RW; if (p.x !== f.x) this.face = p.x < f.x ? -1 : 1; f.x = p.x; }
  key(e) { this.s.vx = e.key === 'ArrowLeft' ? -55 : e.key === 'ArrowRight' ? 55 : 0; }
  ev(e) { const g = this.g; if (e === 'hop') { g.sfx('drop', { vol: .4, rate: 1.25 }); g.buzz('tick'); } else { g.sfx('swish', { rate: 1.2 }); g.note(7); g.buzz('click'); } }
  world(c, n) {
    const e = this.cam(n), S = this.s, Y = y => 96 - (y - e); S.until(e + 130); for (let i = Math.floor(e * .4 / 24) - 1; 96 - (i * 24 - e * .4) > -24; i++) box(c, 6 + ((i * 7919 % 5) + 5) % 5 * 9, 96 - (i * 24 - e * .4), 13, 13, 2.2, T.bg);
    for (const o of S.l) {
      const y = Y(o.y), cut = S.broke.has(o.i) && !this.demo; if (y > 104 || y < -8 || cut && S.snap[0] !== o.i) continue; const x = S.px(o, n), k = cut ? 1 - (n - S.snap[1]) / .3 : 1; if (k <= 0) continue; c.globalAlpha = Math.min(1, k); const col = o.k === 'boost' ? COL[7] : o.k === 'move' ? COL[5] : o.k === 'thin' ? T.line : T.ink;
      for (const w of [0, -RW, RW]) if (x + w > -o.w && x + w < RW + o.w) { box(c, x + w - o.w / 2, y + (1 - k) * 12, o.w, 3, 1.5, col); if (o.k === 'boost') { c.strokeStyle = COL[7]; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(x + w + (i % 2 ? 2.2 : -2.2), y - i * .9); c.stroke(); } } c.globalAlpha = 1;
    }
    const l = Y(S.lava(n)); if (l < 104) { c.fillStyle = COL[1]; c.beginPath(); c.moveTo(-1, 102); for (let x = -1; x <= RW + 3; x += 3) c.lineTo(x, l + Math.sin(x * .5 + n * 4) * .9); c.lineTo(RW + 3, 102); c.fill(); }
  }
  hero(c, s, id, a, n, t = n) { const [x, y] = this.place(s, t, n), k = clamp(1 - s[2] / 500, .8, 1.14); for (const w of [0, -RW, RW]) if (x + w > -6 && x + w < RW + 6) { c.save(); c.translate(x + w, y); c.scale(k, 2 - k); guy(this, c, 0, 0, 6.6, id, a, 0, (id === this.g.id && this.face) || 1); c.restore(); } }
}
export const rebond = trial({
  id: 'rebond', calm: .6, name: 'Rebond', rule: 'Glisse le doigt pour viser la plateforme suivante. Le rouge monte.',
  how: 'Ton bloc rebondit tout seul, tu le diriges en glissant. Les ressorts orange envoient très haut, les plateformes claires cassent. Sors par un côté, tu reviens par l\'autre. Le rouge monte de plus en plus vite.',
  art: Q(8.5, 3, 7.5, 'R', 1.5) + L('M12 14V16M8 13.500L7 15.500M16 13.500L17 15.500', 'G', 1.6) + L('M3 21H10M14 18.500H21', 'K', 2.8), demo: film(Hop, Hopper, { from: 3, wide: RW, secs: 4 }),
}, Hop, Hopper);
