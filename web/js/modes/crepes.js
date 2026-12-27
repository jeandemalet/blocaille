// Les crêpes : un nombre sur chaque face. On les fait sauter jusqu'à ce que celles du dessus fassent le compte.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { o as O, l as L } from '../core/art.js';

const H = 150, SECS = 75, LATE = SECS - 15, AIR = .46, PAY = [0, 0, 1, 2, 4, 6, 9], HIGH = [0, 0, 0, 7, 5, 4, 3], RAD = [0, 0, 0, 19, 19, 16.5, 16], hyp = Math.hypot;
const SPOTS = { 3: [[27, 60], [73, 60], [50, 111]], 4: [[27, 58], [73, 58], [27, 111], [73, 111]], 5: [[25, 50], [75, 50], [50, 87], [25, 124], [75, 124]], 6: [[27, 49], [73, 49], [27, 87], [73, 87], [27, 125], [73, 125]] };
const top = e => e.up ? e.a : e.b, under = e => e.up ? e.b : e.a;
class Crepes extends Play {
  constructor(seed) { super(seed, 7821); this.H = H; this.no = 0; this.done = 0; this.gone = []; this.batch(); }
  /** Une fournée, la même pour tous : au moins deux crêpes à retourner, et toujours une solution. */
  batch() {
    const { r } = this, k = this.no++, n = k < 2 ? 3 : k < 5 ? 4 : r.pick([4, 5, 5, 6]), hi = HIGH[n], other = r() < .45, w = 7 + r.int(8), gold = r() < .3 ? r.int(n) : -1; this.want = k > 2 && other ? w : 10; let l = null, need = 0;
    for (let i = 0; i < 90; i++) { l = Array.from({ length: n }, () => { const a = 1 + r.int(hi), b = 1 + (a + r.int(hi - 1)) % hi; return { a, b, up: r() < .5 }; }); need = this.plan(l)?.length ?? 0; if (need >= (k ? 2 : 1)) break; } if (!need) { l = Array.from({ length: n }, () => ({ a: 1, b: 2, up: true })); this.want = n + 2; }
    this.l = l.map((e, i) => ({ ...e, x: SPOTS[n][i][0], y: SPOTS[n][i][1], R: RAD[n], gold: i === gold, f: -9, dx: 0, i })); this.born = this.t; this.life = 13 + n * 2; this.wait = 0; this.todo = null;
  }
  /** Les crêpes à retourner, le moins possible, pour tomber juste. */
  plan(l = this.l) { let best = null; const now = l.reduce((s, e) => s + top(e), 0); for (let m = 1; m < 1 << l.length; m++) { let s = now, o = []; for (let i = 0; i < l.length; i++) if (m >> i & 1) { s += under(l[i]) - top(l[i]); o.push(i); } if (s === this.want && (!best || o.length < best.length)) best = o; } return best; }
  /** Ce qu'on lit : une crêpe en l'air montre encore son ancienne face jusqu'au milieu du saut. */
  get sum() { return this.l.reduce((s, e) => s + (this.t - e.f < AIR / 2 ? under(e) : top(e)), 0); }
  flip(e, dx = 0) { if (this.wait || this.t - e.f < AIR) return; e.up = !e.up; e.f = this.t; e.dx = clamp(dx, -1, 1); this.ev.push(['sfx', 'swish', { vol: .5, rate: 1.1 + e.i * .06 }, 'tick']); }
  recv() { if (this.wait) return; const o = this.l.filter(e => this.t - e.f > AIR); this.rb.shuffle(o); for (const e of o.slice(0, 2)) this.flip(e, this.rb() * 2 - 1); this.ev.push(['say', 'Courant d\'air !', 50, 84], ['shake', 5]); }
  down(x, y, id) { const e = this.l.map(e => ({ e, d: hyp(e.x - x, e.y - y) - e.R })).sort((p, q) => p.d - q.d)[0]; if (!e || e.d > 5 || this.pen) return; this.pen = { e: e.e, x, y, id }; }
  move(x, y, id) { const p = this.pen; if (!p?.e || p.id !== id || hyp(x - p.x, y - p.y) < 5) return; this.flip(p.e, (x - p.x) / 9); p.e = null; }
  up(x, y, id, off) { const p = this.pen; if (!p || p.id !== id && !off) return; this.pen = null; if (!off && p.e) this.flip(p.e); }
  serve() {
    const { l, t } = this, n = l.length, quick = t - this.born < 3 + n, x2 = t > LATE ? 2 : 1, gold = l.some(e => e.gold), v = (PAY[n] + (quick ? 2 : 0) + (gold ? 3 : 0)) * x2; this.add(v, 50, 80); this.combo++; this.done++; this.wait = t + .6; this.pen = null; for (const e of l) { this.gone.push({ ...e, t: t + e.i * .05 }); this.ev.push(['burst', e.gold ? 3 : 0, e.x, e.y, 5, 190, 7]); } if (quick) this.ev.push(['say', 'Toutes chaudes', 50, 62]); this.ev.push(['note', 2 + n, .8], ['note', 5 + n, .6], ['sfx', 'done', { vol: .4 }, 'heavy']);
    if (n > 4 && t > (this.sentAt ?? 0)) { this.sentAt = t + 7; this.ev.push(['send', 1]); }
  }
  step(dt) {
    const t = this.t += dt; if (this.wait) { if (t > this.wait) this.batch(); } else if (t - this.born > this.life) { this.combo = 0; this.wait = t + .9; this.lost = t; this.ev.push(['say', 'Brûlées !', 50, 80, 1], ['sfx', 'bad', { vol: .7 }, 'twice'], ['shake', 7]); } else for (const e of this.l) if (e.f > 0 && !e.down && t - e.f >= AIR) { e.f = -9; this.ev.push(['sfx', 'pop', { vol: .35, rate: .8 }, 'tick']); }
    if (!this.wait && this.l.every(e => t - e.f >= AIR) && this.sum === this.want) this.serve(); if (t > LATE && !this.rush) { this.rush = t; this.ev.push(['say', 'Coup de feu, tout compte double', 50, 34, 1], ['sfx', 'go', { vol: .5 }, 'heavy']); } this.gone = this.gone.filter(e => t - e.t < .7);
  }
  /** Le robot cherche quelles crêpes retourner, puis les lance une à une ; il se trompe parfois. */
  auto() {
    const { rb, lv, t } = this; if (this.wait) { this.todo = null; return; } if (!this.todo) { this.todo = []; this.wt = t + lerp(3.4, 1.1, lv) + this.l.length * lerp(.75, .22, lv) * (.6 + rb() * .8); this.go = false; return; } if (t < this.wt) return;
    if (!this.go) { this.go = true; this.todo = this.plan() ?? []; if (rb() > .72 + lv * .3) this.todo[0] = rb.int(this.l.length); } const i = this.todo.shift(); if (i === undefined) { if (this.l.every(e => t - e.f > AIR)) this.todo = null; return; } this.flip(this.l[i], rb() * 2 - 1); this.wt = t + lerp(.42, .2, lv);
  }
  look() { return this.wait ? [] : this.l.flatMap(e => [e.x, e.y - (this.t - e.f < AIR ? 9 : 0), e.R * .86, e.gold ? 3 : 7]); }
}
const DARK = '#33291F';
/** Une crêpe : ronde à peu près, tachée, le nombre de sa face. flat de -1 à 1 : on la voit tourner. */
const crepe = (c, x, y, R, e, v, flat = 1, burn = 0, k = 1) => {
  const under = flat < 0, base = shade(under ? '#E9B967' : '#F2CC84', -burn * .62), edge = shade('#C98B3C', -burn * .6); c.save(); c.translate(x, y); c.scale(k, k * Math.max(.06, Math.abs(flat))); const blob = r => { c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, q = r * (1 + .025 * Math.sin(a * 3 + e.i * 2) + .02 * Math.sin(a * 5 + e.i)); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); };
  c.fillStyle = edge; blob(R); c.fillStyle = base; blob(R * .91); c.globalAlpha *= .5; for (let i = 0; i < 7; i++) { const a = i * 2.4 + e.i * 1.7, q = R * (.6 + .2 * ((i * 37 + e.i * 11) % 7) / 7); dot(c, Math.cos(a) * q, Math.sin(a) * q, R * (.05 + .035 * (i % 3)), edge); } c.globalAlpha *= 2; if (e.gold) { c.save(); c.translate(R * .48, -R * .46); c.rotate(.5); box(c, -R * .17, -R * .15, R * .34, R * .32, R * .06, '#D9A21F'); box(c, -R * .17, -R * .19, R * .34, R * .32, R * .06, '#FFE27A'); c.restore(); } text(c, String(v), 0, R * .05, R * 1.02, burn > .55 ? '#F7E7CB' : '#4A2A0E', { w: 800 }); c.restore();
};
class CrepesView extends Stand {
  world(c, s) {
    const t = s.t, D = T.dark, pan = D ? '#434954' : '#3B4049', rim = D ? '#5B626E' : '#565D69', age = s.wait ? 0 : clamp((t - s.born) / s.life, 0, 1), burn = s.lost && s.wait && t - s.lost < 1 ? 1 : clamp((age - .55) / .45, 0, 1); c.fillStyle = D ? '#1D2026' : '#DDE1E6'; c.fillRect(0, 27, 100, H);
    const show = !s.wait || burn === 1 ? s.l : [], n = s.l.length; for (const e of s.l) { const side = e.x < 40 ? -1 : e.x > 60 ? 1 : 0; dot(c, e.x, e.y, e.R + 3.4, D ? '#2A2E36' : '#C9CED6'); c.save(); c.translate(e.x, e.y); c.rotate(side < 0 ? Math.PI * .82 : side > 0 ? Math.PI * .18 : Math.PI / 2); box(c, e.R, -2.2, 14, 4.4, 2.2, '#8A5A33'); box(c, e.R - 1, -1.8, 5, 3.6, 1, rim); c.restore(); dot(c, e.x, e.y, e.R + 1.6, rim); dot(c, e.x, e.y, e.R, pan); }
    for (const e of [...show].sort((a, b) => a.f - b.f)) {
      const u = (t - e.f) / AIR, fly = u < 1, up = fly ? Math.sin(u * Math.PI) : 0, z = ease.back(clamp((t - s.born - e.i * .05) / .3, 0, 1)), flat = fly ? Math.cos(u * Math.PI) : 1, v = fly && u < .5 ? under(e) : top(e); if (fly) { c.globalAlpha = .25; dot(c, e.x, e.y, e.R * .86 * (1 - up * .3), '#000'); c.globalAlpha = 1; } const sh = burn > .3 && !fly ? Math.sin(t * 50 + e.i) * .3 * burn : 0;
      crepe(c, e.x + e.dx * up * 9 + sh, e.y - up * 20, e.R * .88, e, v, fly && u > .5 ? -flat : flat, burn, z * (1 + up * .22)); if (!fly && burn > .25) for (let i = 0; i < 2; i++) { const q = (t * .7 + i * .5 + e.i * .3) % 1; c.globalAlpha = (1 - q) * .35 * burn; dot(c, e.x + Math.sin(q * 5 + i * 3) * 4, e.y - e.R * .6 - q * 13, 2 + q * 3.4, D ? '#9AA2AE' : '#7A818D'); c.globalAlpha = 1; }
      // Le dessous dépasse un peu : on sait ce qu'on aura
      if (z > .5) { const bx = e.x + e.R * .82, by = e.y + e.R * .78; dot(c, bx, by, 6.4, D ? '#1D2026' : '#DDE1E6'); dot(c, bx, by, 5.5, D ? '#5A4B34' : '#EBD9B4'); text(c, String(fly && u < .5 ? top(e) : under(e)), bx, by + .3, 6.8, D ? '#F2DFB9' : '#6B4A24', { w: 800 }); }
    }
    for (const e of s.gone) { const u = clamp((t - e.t) / .55, 0, 1); if (t < e.t) { crepe(c, e.x, e.y, e.R * .88, e, top(e)); continue; } c.globalAlpha = 1 - u * u * u; crepe(c, lerp(e.x, 50, ease.io(u)), lerp(e.y, 14, u) - Math.sin(u * Math.PI) * 26, e.R * .88 * (1 - u * .55), e, top(e), Math.cos(u * Math.PI * 4) || .1); c.globalAlpha = 1; }
    // En haut : le compte à faire, le total du moment, et le temps avant que ça brûle
    box(c, 0, 0, 100, 27, 0, T.panel); const sum = s.sum, sent = s.wait && s.gone.length > 0, ok = sum === s.want || sent, q = sent ? s.want : sum, z = 1 + Math.max(0, .3 - (t - s.born)) * 1.2, w = 19 * z; box(c, 50 - w - 3, 11 - 7.5 * z, w, 15 * z, 4.5, T.ink); text(c, String(s.want), 50 - w / 2 - 3, 11.4, 10.5 * z, T.bg, { w: 800 }); box(c, 53, 3.5, 19, 15, 4.5, ok ? '#8DB52B' : sum > s.want ? COL[1] : T.cell); text(c, String(q), 62.5, 11.4, 10.5, ok || sum > s.want ? '#fff' : T.ink, { w: 800 }); if (t > LATE) text(c, 'x2', 88, 11.4, 9.5, COL[1], { w: 800 });
    box(c, 12, 22, 76, 2, 1, T.cell); if (age < 1 && !s.wait) box(c, 12, 22, 76 * (1 - age), 2, 1, age > .62 ? COL[1] : T.sub);
  }
  after(c, t) { const g = this.g; if (g.live() && t > .3 && t < 9 && !this.s.score) { const p = this.px(50, 145); text(c, 'Fais-en sauter : le dessus doit faire dix', p.x, p.y, 16, T.ink, { w: 700, max: g.W - 40 }); } }
}
export const crepes = stand({
  id: 'crepes', name: 'Les crêpes', cat: 'calcul', secs: SECS, trio: true, rule: 'Fais sauter les crêpes : les nombres du dessus doivent faire dix.',
  how: 'Chaque crêpe porte un nombre sur chaque face, celui du dessous dépasse en petit. Glisse ou touche pour la faire sauter et la retourner. Dès que le dessus fait le compte, la fournée part toute seule. Plus il y a de crêpes, plus elle rapporte, avec deux points de plus si elles partent toutes chaudes et trois s\'il y a du beurre. Trop lent, tout brûle. Une fournée de cinq ou six envoie un courant d\'air chez un autre : il retourne deux de ses crêpes.',
  art: O(9.5, 12.5, 9, 'K') + O(9.5, 12.5, 6.6, 'Y') + L('M18.500 15L22.500 16.500', 'O', 3),
  demo: booth(Crepes, CrepesView, { seed: 6, from: 6, secs: 10, top: 0, zoom: .667, left: -25 }),
}, Crepes, CrepesView);
export { Crepes };
