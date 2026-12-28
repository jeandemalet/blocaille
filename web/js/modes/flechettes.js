import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, text, rrect } from '../core/stand.js';
import { o as O, l as L } from '../core/art.js';

/* ---------- Fléchettes ----------
 * On part d'un nombre, chaque fléchette retire ses points, et il faut tomber sur zéro pile. */
const H = 156, CX = 50, CY = 100.5, RING = [10, 1, 9, 2, 8, 3, 7, 4, 6, 5], STEP = Math.PI / 5, R = { bull: 4.8, ring: 9.5, t0: 21, t1: 27.5, d0: 34, d1: 41, num: 45.5 }, FLY = .2, SHAKY = 5, LATE = 65, WHITE = '#fff', INK = '#16181D';
/** Toutes les cases : la valeur, et où viser (rayon, rang du secteur). */
const SPOTS = [...RING.flatMap((v, i) => [{ v, r: 30.8, i, w: 0 }, { v: v * 2, r: 37.5, i, w: 1 }, { v: v * 3, r: 24.2, i, w: 1.4 }]), { v: 25, r: 7.2, i: 0, w: 2 }, { v: 50, r: 0, i: 0, w: 2.4 }];
class Board extends Play {
  constructor(seed) { super(seed, 9900); this.H = H; this.leg = -1; this.aim = [CX, CY + 8]; this.fly = null; this.rot = 0; this.shaky = 0; this.wait = 0; this.held = 0; this.idle = true; this.turn(); }
  turn() { const n = ++this.leg; this.from = this.rem = n ? 24 + this.r.int(18) + Math.min(24, n * 3) : 30 + this.r.int(8); this.darts = []; this.n = 0; this.spin = n < 3 ? 0 : (n % 2 ? 1 : -1) * Math.min(.6, .12 + n * .035); this.goal = null; this.won = 0; this.gold = n ? this.r.int(10) : -1; }
  pay(v, x, y) { this.add(v * (this.t > LATE ? 2 : 1), x, y); }
  recv() { this.shaky = this.t + SHAKY; this.ev.push(['say', 'La tremblote !', 50, 40, 1]); }
  /** La main tremble, et de plus en plus quand on garde le doigt posé. */
  hand() { const t = this.t, a = (.75 + (this.from_ ? Math.min(1.6, (t - this.held) * .45) : 0)) * (t < this.shaky ? 3.4 : 1); return [this.aim[0] + (Math.sin(t * 3.1) + Math.sin(t * 7.3 + 1) * .5) * a, this.aim[1] + (Math.cos(t * 2.7) + Math.sin(t * 6.1) * .5) * a]; }
  down(x, y) { this.from_ = [x, y]; this.base = [...this.aim]; this.held = this.t; this.idle = false; }
  move(x, y) { if (this.from_) this.aim = [clamp(this.base[0] + (x - this.from_[0]) * .85, 3, 97), clamp(this.base[1] + (y - this.from_[1]) * .85, 46, 154)]; }
  up(x, y, id, off) { if (!this.from_) return; this.from_ = null; if (!off) this.shoot(); }
  shoot() { if (this.fly || this.out || this.t < this.wait) return; const [x, y] = this.hand(); this.idle = false; this.fly = { x, y, t: this.t }; this.ev.push(['sfx', 'swish', { vol: .5, rate: 1.4 }, 'tick']); }
  zone(x, y) { const dx = x - CX, dy = y - CY, r = Math.hypot(dx, dy); if (r > R.d1) return [0, 0]; if (r < R.bull) return [50, 1]; if (r < R.ring) return [25, 1]; const i = Math.round((Math.atan2(dx, -dy) - this.rot) / STEP), v = RING[((i % 10) + 10) % 10]; return r > R.d0 ? [v, 2] : r > R.t0 && r < R.t1 ? [v, 3] : [v, 1]; }
  step(dt) {
    this.t += dt; if (this.t > LATE && !this.late) { this.late = this.t; this.ev.push(['say', 'Tout compte double', 50, 62, 1], ['sfx', 'go', { vol: .5 }, 'heavy']); } this.rot += this.spin * dt; if (this.won && this.t > this.wait) this.turn(); if (!this.fly || this.t < this.fly.t + FLY) return; const { x, y } = this.fly, [v, k] = this.zone(x, y), n = v * k; this.fly = null; this.n++;
    const d = { r: Math.hypot(x - CX, y - CY), a: Math.atan2(y - CY, x - CX) - this.rot, t: this.t, ok: n > 0 && n <= this.rem }; this.darts.push(d);
    if (!n) { this.ev.push(['sfx', 'bad', { vol: .5 }]); return; } if (n > this.rem) { this.stun = this.t + .9; this.ev.push(['sfx', 'bad', { vol: .8 }, 'twice'], ['shake', 7], ['say', `${n}, c'est trop`, clamp(x, 22, 78), y - 7, 1]); return; }
    this.rem -= n; this.ev.push(['sfx', 'drop', { vol: .7 }, 'click'], ['hit', x, y, v, k, n]); if (this.gold >= 0 && v === RING[this.gold]) { this.gold = -1; this.pay(2, x, y + 9); this.ev.push(['sfx', 'win', { vol: .35 }], ['burst', 3, x, y, 10, 240, 7]); } if (this.rem) return;
    const p = Math.max(3, 11 - this.n); this.won = this.t; this.wait = this.t + .85; this.pay(p, 50, 30); this.ev.push(['zero', this.n]); if (this.n <= 2) this.ev.push(['send', 1]);
  }
  /** Le robot : finir d'un coup s'il peut, sinon enlever le plus possible sans dépasser. */
  auto(dt) {
    if (this.fly || this.t < this.wait || !this.rem) return; if (!this.goal) { const l = SPOTS.filter(s => s.v <= this.rem), end = l.filter(s => s.v === this.rem).sort((a, b) => a.w - b.w)[0], one = n => SPOTS.some(s => s.v === n && s.w < 2), bold = this.rb() < this.lv; const s = end ?? l.sort((a, b) => (one(this.rem - b.v) ? 7 : 0) + b.v - b.w * (bold ? 2 : 9) - (one(this.rem - a.v) ? 7 : 0) - a.v + a.w * (bold ? 2 : 9))[0]; this.goal = s; this.due = this.t + .7 + this.rb() * (1.7 - this.lv) + (end ? .2 : 0); const e = 1.2 + (1 - this.lv) * 5.5; this.err = [(this.rb() + this.rb() - 1) * e, (this.rb() + this.rb() - 1) * e]; }
    const s = this.goal, a = s.i * STEP + this.rot, k = Math.min(1, dt * 7); this.aim[0] = lerp(this.aim[0], CX + Math.sin(a) * s.r + this.err[0], k); this.aim[1] = lerp(this.aim[1], CY - Math.cos(a) * s.r + this.err[1], k); if (this.t > this.due) { this.goal = null; this.shoot(); }
  }
  look() { return [this.rem, this.from, this.n, this.leg]; }
  /** Un secteur doré par manche : y planter une fléchette vaut deux points de plus. */
  get star() { return this.gold; }
}
/** Une fléchette plantée en (x, y) : k va de 1, encore en l'air, à 0. */
const dart = (c, x, y, col, k = 0, a = 1) => {
  c.save(); c.globalAlpha *= a; c.translate(x + k * 9, y + k * 26); const z = 1 + k * 1.5; c.scale(z, z); c.rotate(.62 - k * .4); c.lineCap = 'round'; c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(1.6, 3.4, 1.2, 3.6, 0, 0, 7); c.fill(); c.strokeStyle = T.dark ? '#C9CED7' : '#868C96'; c.lineWidth = .7; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 3.4); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.moveTo(0, 3.6); c.lineTo(0, 6.6); c.stroke(); c.fillStyle = COL[col]; c.beginPath(); c.moveTo(0, 6.2); c.lineTo(2.6, 8.4); c.lineTo(2.6, 11.6); c.lineTo(0, 10.2); c.lineTo(-2.6, 11.6); c.lineTo(-2.6, 8.4); c.closePath(); c.fill(); c.restore();
};
/** La cible : dix secteurs, un anneau qui double, un autre qui triple. */
const face = (c, x, y, z, rot, num = true, gold = -1) => {
  const D = T.dark, pale = D ? '#3A414D' : '#FFFFFF', deep = D ? '#262B34' : '#D5D9E1', arc = (r0, r1, i, col) => { const a = i * STEP + rot - Math.PI / 2; c.fillStyle = col; c.beginPath(); c.arc(x, y, r1 * z, a - STEP / 2, a + STEP / 2); c.arc(x, y, r0 * z, a + STEP / 2, a - STEP / 2, true); c.closePath(); c.fill(); };
  c.fillStyle = D ? '#0B0D11' : '#2A2E37'; c.beginPath(); c.arc(x, y, (num ? 50 : 43.5) * z, 0, 7); c.fill(); for (let i = 0; i < 10; i++) { const o = i % 2; arc(R.ring, R.d0, i, i === gold ? COL[3] : o ? deep : pale); arc(R.t0, R.t1, i, COL[o ? 1 : 2]); arc(R.d0, R.d1, i, COL[o ? 1 : 2]); } c.fillStyle = COL[3]; c.beginPath(); c.arc(x, y, R.ring * z, 0, 7); c.fill(); c.fillStyle = COL[1]; c.beginPath(); c.arc(x, y, R.bull * z, 0, 7); c.fill();
  if (num) RING.forEach((v, i) => { const a = i * STEP + rot; text(c, String(v), x + Math.sin(a) * R.num * z, y - Math.cos(a) * R.num * z + .2, 6, WHITE, { w: 800 }); });
};
class Pub extends Stand {
  ev(e) {
    const g = this.g; if (e[0] === 'hit') { const [, x, y, v, k, n] = e, p = this.px(clamp(x, 16, 84), y); g.fx.text(p.x, p.y - 26, k > 1 ? `${k} × ${v} = ${n}` : String(n), { size: k > 1 || n > 24 ? 26 : 22 }); g.note(3 + Math.min(9, Math.floor(n / 4)), { vol: .5 }); if (k > 1 || n > 24) g.fx.ring(p.x, p.y, 44, SLOT[g.id]); this.pop = performance.now(); }
    else if (e[0] === 'zero') { const p = this.px(CX, CY); g.fx.ring(p.x, p.y, 190, SLOT[g.id]); g.fx.burst(p.x, p.y, SLOT[g.id], 18, 340, 11); g.sfx('win', { vol: .5 }); g.buzz('heavy'); g.fx.text(p.x, p.y, e[1] < 2 ? 'D\'un seul coup !' : `Zéro en ${e[1]}`, { size: 34, dur: 1.2 }); }
  }
  world(c, s, t) {
    const now = performance.now(), col = this.demo ? 1 : SLOT[this.g.id], pop = clamp(1 - (now - (this.pop ?? 0)) / 260, 0, 1), [hx, hy] = s.hand();
    if (!this.demo) { text(c, String(s.rem), 50, 21, 27 * (1 + pop * .16), s.rem ? T.ink : COL[3], { w: 800 }); const w = 56, k = 1 - s.rem / s.from; c.fillStyle = T.cell; rrect(c, 50 - w / 2, 36.5, w, 3, 1.5); c.fill(); if (k > .01) { c.fillStyle = COL[col]; rrect(c, 50 - w / 2, 36.5, w * k, 3, 1.5); c.fill(); } for (let i = 0; i < Math.min(8, s.n); i++) dart(c, 86 + i % 4 * 3.4, 12 + (i >> 2) * 13, col); }
    face(c, CX, CY, 1, s.rot, true, s.star); if (s.late) text(c, 'x2', 12, 21, 11, COL[1], { w: 800 }); for (const d of s.darts) { const a = d.a + s.rot, u = s.t - d.t, x = CX + Math.cos(a) * d.r, y = CY + Math.sin(a) * d.r; if (d.ok) dart(c, x + Math.sin(u * 60) * Math.max(0, .25 - u) * 2, y, col); else if (u < .8) dart(c, x + u * 8, y + u * u * 90, col, 0, 1 - u / .8); }
    if (s.fly) dart(c, s.fly.x, s.fly.y, col, 1 - (s.t - s.fly.t) / FLY); if (!s.fly && !s.out && s.t >= s.wait) { const hot = s.t < s.shaky; for (const [w, k] of [[2.4, WHITE], [1.1, hot ? COL[1] : INK]]) { c.strokeStyle = k; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(hx, hy, 4.2, 0, 7); c.stroke(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(hx + a * 2.4, hy + b * 2.4); c.lineTo(hx + a * 6.6, hy + b * 6.6); c.stroke(); } } c.fillStyle = COL[1]; c.beginPath(); c.arc(hx, hy, .8, 0, 7); c.fill(); }
    if (s.idle && !this.demo && t > .2 && this.g.plays) text(c, 'Glisse pour viser, lâche pour lancer', 50, 45, 4.8, T.sub, { w: 600 });
  }
}
/** En petit : ce qu'il reste à un autre, et le chemin fait. */
const peek = (c, m, x, y, s) => { c.save(); rrect(c, x, y, s, s, 4); c.fillStyle = T.cell; c.fill(); if (m) { const [, rem, from] = m, X = x + s / 2, Y = y + s / 2, r = s * .4; c.lineCap = 'round'; c.lineWidth = s * .09; c.strokeStyle = T.line; c.beginPath(); c.arc(X, Y, r, 0, 7); c.stroke(); const k = 1 - rem / from; if (k > .02) { c.strokeStyle = COL[3]; c.beginPath(); c.arc(X, Y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke(); } text(c, String(rem), X, Y + s * .02, s * .36, T.ink, { w: 800 }); } c.restore(); };
export const flechettes = stand({
  id: 'flechettes', name: 'Fléchettes', cat: 'calcul', secs: 80, peek, rule: 'Glisse pour viser, lâche pour lancer. Chaque fléchette retire ses points : tombe sur zéro pile.',
  how: 'Glisse le doigt n\'importe où pour viser, lâche pour lancer. L\'anneau du bord compte double, celui du milieu compte triple, le centre vaut 25 puis 50. Si tu dépasses, la fléchette tombe et tu perds un instant. Moins tu en lances, plus ça rapporte, et zéro en deux fléchettes donne la tremblote à un autre. Une fléchette dans le quartier doré vaut deux points de plus, s\'il t\'arrange. La cible se met à tourner, et la fin compte double.',
  art: O(12, 12, 10.800, 'K') + O(12, 12, 9, 'B') + O(12, 12, 6.600, 'W') + O(12, 12, 4.200, 'R') + O(12, 12, 1.800, 'Y') + L('M12 12L19 19', 'K', 2) + L('M18.500 18.500L22 22M18.500 21.500L21.500 18.500', 'O', 2),
  demo: booth(Board, Pub, { seed: 6, from: .3, secs: 7, top: 50.5 }),
}, Board, Pub);
