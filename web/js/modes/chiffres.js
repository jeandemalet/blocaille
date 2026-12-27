import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { TenSim, Ten, DW, DH } from './solo.js';
import { shot, struck } from './coups.js';

/* ---------- Cible ----------
 * Une seule grille pour tous et un nombre à faire : le premier qui l'entoure prend les cases, puis le nombre change. */
const NEWS = [1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9];
export const cible = {
  id: 'dix-cible', name: 'Cible', rule: 'Une grille pour tous. Entoure des chiffres qui font la cible, avant les autres.', secs: 75, referee: true, trio: true,
  server(s) {
    const g = new TenSim(s.seed); let k = 0, old = 0;
    const aim = () => { let best = 10; for (let i = 0; i < 40; i++) { const w = 6 + s.rng.int(13); if (w === old) continue; g.want = w; if (g.moves(5).length >= 5) { best = w; break; } } g.want = old = best; };
    const say = o => s.all({ ...o, k, w: g.want });
    return {
      init() { aim(); say({ a: g.a.join('') }); },
      on(id, d) {
        if (d.k !== k || !Array.isArray(d.r)) return; const [x, y, X, Y] = d.r; if (!(x >= 0 && y >= 0 && X < DW && Y < DH && x <= X && y <= Y) || g.box(x, y, X, Y) !== g.want) return;
        k++; const n = (X - x + 1) * (Y - y + 1); let v = ''; for (let j = y; j <= Y; j++) for (let i = x; i <= X; i++) v += g.a[j * DW + i] = s.rng.pick(NEWS); aim(); s.add(id, n); say({ by: id, r: d.r, v });
      },
    };
  },
  client: g => new Target(g),
  bot(b) {
    const s = new TenSim(b.seed); let k = -1, at = 1e9, pick = null, shown = false;
    return {
      on(_, d) { if (d.w === undefined) return; if (d.a) s.a = [...d.a].map(Number); if (d.r) put(s, d); k = d.k; s.want = d.w; shown = false; const m = s.moves(24); pick = m.length ? b.rng.pick(m) : null; at = Math.max(b.t(), 0) + 5.6 - b.level * 3.4 + b.rng() * 3.4; },
      tick(t) { if (!pick || !b.live()) return; if (!shown && t > at - .7) { shown = true; b.cast({ h: pick }); } if (t < at) return; b.send({ r: pick, k }); b.cast({ h: 0 }); at = 1e9; },
    };
  },
};
const put = (s, d) => { const [x, y, X, Y] = d.r; let n = 0; for (let j = y; j <= Y; j++) for (let i = x; i <= X; i++) s.a[j * DW + i] = +d.v[n++]; };
class Target extends Ten {
  constructor(g) { super(g); this.s.a.fill(0); this.k = -1; this.hands = new Map(); this.fresh = new Map(); this.said = 0; }
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar; this.nx = lie ? DH : DW; this.ny = lie ? DW : DH; this.fit(A.w - (lie ? 110 : 0), A.h - (lie ? 10 : 78));
    this.x = (A.w - this.q * this.nx - (lie ? 104 : 0)) / 2 + (lie ? 104 : 0); this.y = lie ? A.y + (A.h - this.q * this.ny) / 2 : A.y + 68 + Math.max(0, A.h - 78 - this.q * this.ny) * .35; this.sign = lie ? { x: this.x - 62, y: A.y + A.h / 2 } : { x: A.w / 2, y: this.y - 40 };
  }
  get goal() { return this.s.want; }
  on(f, d) {
    const g = this.g, now = performance.now(); if (d.h !== undefined) { if (d.h) this.hands.set(f, { r: d.h, t: now }); else this.hands.delete(f); return; }
    if (d.a) { this.s.a = [...d.a].map(Number); this.born = now; } if (d.r) {
      const [x, y, X, Y] = d.r, mine = d.by === g.id, n = (X - x + 1) * (Y - y + 1); this.hands.delete(d.by); let w = 0; for (let j = y; j <= Y; j++) for (let i = x; i <= X; i++) { const p = this.pt(i + .5, j + .5); g.fx.burst(p.x, p.y, SLOT[d.by], 6, 210, this.q * .2); this.fresh.set(j * DW + i, now + 160 + w++ * 45); } put(this.s, d);
      const m = this.rc(d.r); g.gain(n, m.x + m.w / 2, m.y + this.q / 2, { size: mine ? 26 + n * 3 : 22, color: g.color(d.by) }); if (mine) { chord(n, Math.min(n + 1, 6), .8); g.sfx('pop'); g.buzz('heavy'); } else { g.sfx('steal', { vol: .5 }); g.buzz('click'); }
    }
    this.k = d.k; this.s.want = d.w; this.wt = now; if (this.sel) this.sum();
  }
  tell() { const n = performance.now(); if (this.sel && n - this.said > 60) { this.said = n; this.g.cast({ h: this.rect() }); } }
  down(p) { if (this.k < 0) return; super.down(p); this.tell(); }
  move(p) { super.move(p); this.tell(); }
  up(p) { const s = this.sel, g = this.g; if (!s || s.id !== p.id) return; const r = this.rect(); this.sel = null; g.cast({ h: 0 }); if (s.n === this.goal) { g.send({ r, k: this.k }); g.sfx('place', { vol: .6 }); g.buzz('click'); } else if (s.a !== s.b) g.sfx('tap', { rate: .7, vol: .6 }); }
  cancel() { if (this.sel) this.g.cast({ h: 0 }); this.sel = null; }
  draw(c) {
    const { q, sign: o } = this, now = performance.now(); if (this.k < 0) return; const k = ease.back(clamp((now - this.wt) / 280, 0, 1)), z = 54 * (.7 + .3 * k); c.fillStyle = T.ink; rrect(c, o.x - z * .75, o.y - z / 2, z * 1.5, z, 13); c.fill(); text(c, String(this.goal), o.x, o.y + 2, 34 * (.7 + .3 * k), T.bg, { w: 800 });
    super.draw(c);
    for (const [id, h] of this.hands) { if (now - h.t > 4000) { this.hands.delete(id); continue; } const { x, y, w, h: e } = this.rc(h.r); c.fillStyle = COL[SLOT[id]]; c.globalAlpha = .2; rrect(c, x, y, w, e, q * .2); c.fill(); c.globalAlpha = 1; c.strokeStyle = COL[SLOT[id]]; c.lineWidth = 3.5; rrect(c, x, y, w, e, q * .2); c.stroke(); }
  }
}

/* ---------- Balance ----------
 * Deux plateaux, des chiffres : toucher le plus lourd. Des ballons allègent, les plateaux sont parfois égaux. Les mêmes pesées pour tous, chacun à son rythme. */
export function scale(seed, i) {
  const r = rng(mix(seed, 7000 + i)), d = 1 + r.int(i < 8 ? 4 : 3), side = r.int(2), k = r(), lift = r(), even = i > 4 && r() < .14, up = 1 + r.int(5), n = i < 3 ? [1, 2] : i < 9 ? [2, 2] : k < .45 ? [2, 3] : k < .75 ? [2, 2] : [0, 2 + r.int(2)];
  const split = (v, k) => { for (; ;) { const l = Array.from({ length: k }, () => 1 + r.int(9)); l[k - 1] = v - l.slice(0, -1).reduce((a, b) => a + b, 0); if (l[k - 1] > 0 && l[k - 1] < 10) return l; } };
  let a, A; if (n[0]) { const lo = n[1] === 3 ? 10 : 6, hi = i < 3 ? 9 : i < 9 ? 15 : 17; a = lo + r.int(hi - lo + 1); A = n[0] === 1 ? [a] : split(a, 2); } else { const x = 2 + r.int(3), y = 3 + r.int(4); a = x * y; A = [[x, y]]; }
  let b = r() < .5 ? a + d : a - d; if (b < 3 || b > (n[1] === 3 ? 26 : 18)) b = b < 3 ? a + d : a - d; if (n[1] === 2 && b > 18) b = 18;
  // Un ballon : le plateau a l'air plus lourd qu'il n'est
  const air = i > 2 && lift < .6 && n[0] === 2 && n[1] === 2 && a + up <= 18; let u = 0; if (air) { a += up; A = split(a, 2); u = up; } if (even) b = clamp(a - u, 3, n[1] === 3 ? 26 : 18); const B = split(b, b > 18 ? 3 : n[1]), wa = a - u, l = side ? [B, A] : [A, B], v = side ? [b, wa] : [wa, b], up2 = side ? [0, u] : [u, 0]; return { l, v, up: up2, heavy: v[0] === v[1] ? 2 : v[0] > v[1] ? 0 : 1 };
}
const STUN = 1100, LONG = 4, worth = (run, q) => (run >= LONG ? 2 : 1) + (q.heavy === 2 ? 2 : 0), KICK = 7;
export const balance = {
  id: 'dix-balance', name: 'Balance', rule: 'Touche le plateau le plus lourd, ou le milieu s\'ils pèsent pareil. Les ballons allègent.', secs: 50,
  how: 'Deux plateaux, quelques chiffres : touche le plus lourd. Un ballon retire son nombre, et s\'ils pèsent pareil, touche le milieu. À partir de cinq bonnes réponses de suite chacune vaut deux points. Sept de suite secouent la balance d\'un autre. Une erreur casse ta série et t\'arrête une seconde.',
  client: g => new Scale(g),
  bot(b) { let n = 0, i = 0, run = 0, at = 1, dizzy = 0; return { on(_, d) { if (d?.a) dizzy = b.t() + 4.5; }, tick(t) { if (t < at || !b.live()) return; const q = scale(b.seed, i), slow = t < dizzy ? 1.35 : 1; if (b.rng() < (.72 + b.level * .2) * (t < dizzy ? .92 : 1)) { n += worth(run, q); run++; i++; b.score(n); at = t + (2.3 - b.level * 1.3 + b.rng() * .7 + i * .006) * slow; if (run % KICK === 0) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } } else { run = 0; at = t + STUN / 1000 + 1; } } }; },
};
class Scale {
  constructor(g) { this.g = g; this.i = 0; this.n = 0; this.t = 0; this.a = 0; this.stop = 0; this.q = scale(g.seed, 0); this.run = {}; this.combo = 0; this.dizzy = 0; }
  layout() { const A = this.g.area, n = this.g.ids.length; this.lane = clamp(150 / n, 22, 34); this.top = A.y + 6; const y = this.g.bar ? A.y : this.top + n * this.lane + 14; this.box = { x: 0, y, w: A.w, h: A.y + A.h - y }; }
  get geo() { const g = this.g, b = this.box, s = Math.min(g.area.w, g.bar ? b.h * 1.75 : 460, 560); return { cx: g.bar ? g.area.x + g.area.w / 2 : g.W / 2, s, cy: b.y + b.h * .3 }; }
  on(f, d) { if (!d?.a) return; const o = this.geo; this.dizzy = performance.now() + 4500; struck(this.g, f, { x: o.cx, y: o.cy }, 'Ça tangue !'); }
  down(p) { if (p.y < this.box.y) return; const { cx, cy, s } = this.geo; if (Math.abs(p.x - cx) < 34 && p.y > cy - 46) this.pick(2); else this.pick(p.x < cx ? 0 : 1); }
  key(e) { const k = ['ArrowLeft', 'ArrowRight', 'ArrowDown'].indexOf(e.key); if (k >= 0) this.pick(k); if (e.key === ' ') this.pick(2); }
  pick(s) {
    const g = this.g, now = performance.now(); if (now < this.stop || this.won) return; const ok = s === this.q.heavy, { cx, cy, s: z } = this.geo; this.side = s; this.told = now; if (!ok) { this.stop = now + STUN; if (this.combo > 4) g.fx.text(cx, cy - 40, 'Série perdue', { size: 24, color: COL[1] }); this.combo = 0; g.sfx('bad'); g.buzz('twice'); g.fx.shake(10); return; }
    const v = worth(this.combo, this.q); this.won = now; this.n += v; this.combo++; g.score(this.n); if (v > 1) g.gain(v, s === 2 ? cx : cx + (s ? 1 : -1) * z * .29, cy + this.box.h * .08, { size: 22 + v * 4 }); g.note(Math.min(this.combo, 14), { vol: .8 }); g.sfx('place', { vol: .6 }); g.buzz(s === 2 ? 'heavy' : 'click'); if (this.combo === LONG) g.sfx('done', { vol: .4 }); if (this.combo % KICK === 0) shot(g, { x: cx, y: cy });
  }
  /** Où en est chacun : le bloc de chaque joueur avance sur sa piste. */
  race(c, dt) {
    const g = this.g, h = this.lane, best = Math.max(...g.ids.map(i => g.scores[i] ?? 0)), len = Math.max(30, best + 4), x0 = 16, w = g.W - 32; g.ids.forEach((id, i) => {
      const y = this.top + i * h, v = this.run[id] = lerp(this.run[id] ?? 0, (g.scores[id] ?? 0) / len, Math.min(1, dt * 10)), z = h - 6, X = x0 + v * (w - z); c.fillStyle = T.cell; rrect(c, x0, y + h / 2 - 3, w, 6, 3); c.fill(); c.fillStyle = COL[SLOT[id]]; rrect(c, x0, y + h / 2 - 3, X - x0 + z / 2, 6, 3); c.fill(); block(c, X, y + 3, z, SLOT[id]);
      if (g.t() < 3) text(c, id === g.id ? 'Toi' : g.name(id), X + z + 8, y + h / 2 + 1, 13, T.sub, { al: 'left' });
    });
  }
  draw(c, dt) {
    const g = this.g, now = performance.now(), b = this.box; if (!g.bar) this.race(c, dt); if (this.won && now - this.won > 230) { this.won = 0; this.q = scale(g.seed, ++this.i); this.t = now; this.a *= .3; } if (this.pilot && g.live() && now > (this.pn ?? 0)) { this.pn = now + 900; this.pick(this.q.heavy); }
    const q = this.q, show = this.won || now < this.stop, wild = now < this.dizzy && !show ? Math.min(1, (this.dizzy - now) / 500) : 0, aim = show ? (q.heavy === 2 ? 0 : q.heavy ? 1 : -1) * .2 : Math.sin(now / 170) * .3 * wild; this.a = lerp(this.a, aim, Math.min(1, dt * (show ? 16 : 9))); const { cx, s, cy } = this.geo, L = s * .29, py = b.y + b.h * .8, inn = ease.out(clamp((now - this.t) / 170, 0, 1)), ink = T.ink;
    // Pied, fléau, plateaux
    c.fillStyle = ink; rrect(c, cx - 6, cy, 12, py - cy, 4); c.fill(); rrect(c, cx - s * .16, py - 4, s * .32, 14, 7); c.fill(); c.save(); c.translate(cx, cy); c.rotate(this.a); rrect(c, -L - 8, -6, 2 * L + 16, 12, 6); c.fill(); c.restore();
    for (const e of [0, 1]) {
      const k = e ? 1 : -1, X = cx + k * L * Math.cos(this.a), y0 = cy + k * L * Math.sin(this.a), w = s * .4, Y = y0 + b.h * .3, bad = now < this.stop && this.side === e, good = this.won && (this.side === e || q.heavy === 2); c.strokeStyle = ink; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(X - w * .46, Y); c.lineTo(X, y0); c.lineTo(X + w * .46, Y); c.stroke(); c.fillStyle = bad ? COL[1] : good ? COL[2] : ink; rrect(c, X - w / 2, Y, w, 15, 7.5); c.fill();
      const l = q.l[e], z = Math.min(w / 2.12, b.h * .15, 66), top = l.length === 3; l.forEach((v, i) => {
        const pair = Array.isArray(v), W = pair ? z * 1.9 : z, hop = wild * Math.abs(Math.sin(now / 130 + i * 2 + e)) * z * .32, px = pair || l.length === 1 ? X - W / 2 : top && i === 2 ? X - z / 2 : X - z + i * z, Q = Y - hop - z * (top && i === 2 ? 2 : 1) - (1 - inn) * 40; c.globalAlpha = inn; c.fillStyle = COL[[5, 7][e]]; rrect(c, px + 1.5, Q + 1.5, W - 3, z - 3, z * .18); c.fill(); text(c, pair ? v.join(' × ') : String(v), px + W / 2, Q + z * .53, z * (pair ? .46 : .56), '#fff', { w: 800 }); c.globalAlpha = 1;
      });
      // Le ballon, attaché au bord du plateau, qui tire vers le haut
      if (q.up[e]) { const R = z * .46, bx = X + k * w * .25 + Math.sin(now / 420) * 3, by = Y - z * 1.62 + Math.sin(now / 600) * 3 - (1 - inn) * -30; c.globalAlpha = inn; c.strokeStyle = T.sub; c.lineWidth = 2; c.beginPath(); c.moveTo(X + k * w * .42, Y); c.quadraticCurveTo(X + k * w * .47, Y - z * .6, bx, by + R); c.stroke(); c.fillStyle = COL[4]; c.beginPath(); c.ellipse(bx, by, R * .94, R * 1.06, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(bx, by + R * .95); c.lineTo(bx - R * .18, by + R * 1.28); c.lineTo(bx + R * .18, by + R * 1.28); c.fill(); text(c, '\u2212' + q.up[e], bx, by + 1, R * .92, '#16181D', { w: 800 }); c.globalAlpha = 1; }
      if (show) text(c, String(q.v[e]), X, Y + 38, 24, e === q.heavy || q.heavy === 2 ? ink : T.sub, { w: 800 });
    }
    const hit = this.side === 2 && show, R = 21; c.fillStyle = hit ? COL[this.won ? 2 : 1] : COL[3]; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.fillStyle = hit ? '#fff' : '#16181D'; for (const d of [-5, 5]) { rrect(c, cx - 9, cy + d - 2, 18, 4, 2); c.fill(); }
    // La série : sept crans, et la balance d'un autre se met à danser ; dès le cinquième les points doublent
    const m = this.combo < LONG ? 1 : 2, from = this.combo - this.combo % KICK, next = from + KICK, y = b.y + (g.bar ? 16 : 12); for (let i = from; i < next; i++) { c.fillStyle = i < this.combo ? COL[SLOT[g.id]] : T.cell; rrect(c, cx + (i - (from + next - 1) / 2) * 20 - 7, y - 7, 14, 14, 4); c.fill(); } text(c, 'x' + m, cx + KICK * 10 + 20, y + 1, m > 1 ? 24 : 16, m > 1 ? COL[SLOT[g.id]] : T.sub, { w: 800 });
    if (now < this.stop) { const k = (this.stop - now) / STUN; c.fillStyle = COL[1]; rrect(c, cx - s * .3 * k, py + 26, s * .6 * k, 7, 3.5); c.fill(); }
  }
}
