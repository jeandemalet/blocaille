// Remue-ménage : une seule grille à fusions pour tous. Chacun la pousse à son tour de recharge, et ce qui fusionne prend sa couleur. Un 128 éclate et reste acquis.
import { T, COL, SLOT, onColor, rrect, text } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { rng, mix, clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, dot, io, k01, tip } from '../core/mini.js';
import { q as Q, l as L } from '../core/art.js';
import { Theatre } from './theatre.js';
import { glisse, chez } from './aide.js';

const SHOW = { melange: ['Tout se mélange', 6], libre: ['Pousse sans attendre', 1, 5], couronne: ['Le plus gros redevient gris', 7], jokers: ['Pluie de jokers', 4] }, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
/** Plus on est nombreux, plus la recharge est longue : la grille reste lisible. */
const rest = n => clamp(n * .42, .85, 2.3), wide = n => n > 4 ? 6 : 5, BANK = 128;
/** La case d'une rangée poussée : l, la rangée ; k, le rang depuis le bord où l'on pousse. */
const spot = (n, d, l, k) => d === 0 ? k * n + l : d === 2 ? (n - 1 - k) * n + l : d === 3 ? l * n + k : l * n + n - 1 - k;

/** La grille, tenue pareil par l'arbitre, les joueurs et les robots. Un joker vaut 0 ; w est le propriétaire, -1 pour personne. */
export class Heap {
  constructor(seed, players) {
    this.bank = {}; const r = rng(mix(seed, 9100)), n = this.n = wide(players), k = r.int(4); this.a = Array(n * n).fill(null); const m = (n - 1) / 2;
    for (let i = 0; i < n * n; i++) { const x = i % n - m, y = (i / n | 0) - m, u = r(), v = [2, 2, 4, 4, 8, 8, 16][r.int(7)]; if ([Math.abs(x) + Math.abs(y) <= 2, Math.max(Math.abs(x), Math.abs(y)) > m - .6 && u < .7, u < .4, (x + y + 9) % 2 === 0][k] && u < .85) this.put(i, v); }
    if (this.stuck) this.a[0] = this.a[1] = null;
  }
  put(i, v, w = -1) { return this.a[i] = { v, w, i, from: i, born: true }; }
  get free() { return [...this.a.keys()].filter(i => !this.a[i]); }
  static pair(p, q) { return p.v === q.v || !p.v || !q.v; }
  /** Essai à blanc : ce que j'y gagne moins ce que les autres y gagnent. */
  peek(d, me) { const { n } = this; let ok = false, gain = 0; for (let l = 0; l < n; l++) { let put = 0, last = null; for (let k = 0; k < n; k++) { const e = this.a[spot(n, d, l, k)]; if (!e) continue; if (last && Heap.pair(last, e)) { const v = Math.max(last.v, e.v) * 2 || 8; gain += v - (last.w === me ? last.v : 0) - (e.w === me ? e.v : 0) + [last, e].reduce((s, o) => s + (o.w >= 0 && o.w !== me ? o.v * .6 : 0), 0); last = null; ok = true; } else { if (put !== k) ok = true; put++; last = e; } } } return { ok, gain }; }
  move(d, w) {
    if (!this.peek(d, w).ok) return null; const { n } = this, out = { made: [], ghosts: [], lost: {}, boom: [], d, w };
    for (let l = 0; l < n; l++) { let put = 0, last = null; for (let k = 0; k < n; k++) { const i = spot(n, d, l, k), e = this.a[i]; if (!e) continue; this.a[i] = null; e.from = i; e.born = false; if (last && Heap.pair(last, e)) { for (const o of [last, e]) if (o.w >= 0 && o.w !== w) out.lost[o.w] = (out.lost[o.w] ?? 0) + o.v; out.ghosts.push({ ...last }, { ...e, i: last.i }); last.v = Math.max(last.v, e.v) * 2 || 8; last.w = w; out.made.push(last); last = null; } else { const j = spot(n, d, l, put++); e.i = j; this.a[j] = e; last = e; } } }
    for (const e of out.made) if (e.v >= BANK) { this.a[e.i] = null; this.bank[w] = (this.bank[w] ?? 0) + e.v; out.boom.push(e); } return out;
  }
  get stuck() { return ![0, 1, 2, 3].some(d => this.peek(d, -1).ok); }
  /** Plus rien ne bouge : les plus petits partent. */
  clear() { const l = this.a.filter(Boolean).sort((p, q) => p.v - q.v || p.i - q.i).slice(0, Math.ceil(this.a.length * .5)); for (const e of l) this.a[e.i] = null; return l; }
  mix(l) { const old = this.a.slice(); this.a.fill(null); l.forEach((j, i) => { const e = old[i]; if (e) { e.from = i; e.i = j; e.born = false; this.a[j] = e; } }); }
  get top() { return this.a.reduce((b, e) => e && e.v > (b?.v ?? 0) ? e : b, null); }
  /** Ce qu'un joueur possède : ses blocs, et ses 128 mis de côté. */
  own(id) { return this.a.reduce((s, e) => s + (e?.w === id ? e.v : 0), this.bank[id] ?? 0); }
}
const theatre = seed => new Theatre(seed, SHOW, { first: 17, gap: 16, n: 5, until: 84, salt: 7799 });

export const remue = {
  id: 'remue', name: 'Remue-ménage', cat: 'blocs', secs: 90, referee: true, rule: 'Une seule grille pour tous. Pousse-la : ce qui fusionne prend ta couleur.',
  how: 'Glisse le doigt pour pousser toute la grille. Deux blocs pareils n\'en font qu\'un, qui vaut le double et devient à toi, même s\'il était à un autre. Tes points, c\'est la somme de tes blocs. Un 128 éclate : ses points sont à toi pour de bon. Après une poussée, il faut recharger ; le dernier recharge plus vite. Le joker va avec tout.',
  art: Q(2, 2, 9, 'R') + Q(13, 2, 9, 'B') + Q(2, 13, 9, 'G') + L('M14 17.500H21M18.500 14.500L21.500 17.500L18.500 20.500', 'K', 2.200),
  demo: [3.6, (c, t) => {
    const q = 28, X = 8, Y = 8, a = io(t, .7, .95), b = io(t, 2, 2.25); box(c, 3, 3, 94, 94, 12, T.panel); for (let i = 0; i < 9; i++) box(c, X + i % 3 * q + 1.5, Y + (i / 3 | 0) * q + 1.5, q - 3, q - 3, 4, T.cell);
    const put = (x, y, v, col, k = 1) => { if (k <= 0) return; const s = (q - 3) * k; box(c, X + (x + .5) * q - s / 2, Y + (y + .5) * q - s / 2, s, s, 4, col === 8 ? T.sub : COL[col]); text(c, String(v), X + (x + .5) * q, Y + (y + .5) * q + 1, 13 * k, '#fff', { w: 800 }); }, bump = u => 1 + Math.sin(k01(t, u, u + .25) * 3.14) * .18;
    if (t < .95) { put(0, 1, 8, 8); put(lerp(2, 0, a), 1, 8, 8); put(lerp(1, 0, a), 0, 4, 8); put(2 - 2 * a, 2, 16, 2); } else { if (t < 2.25) { put(0, 1 + b, 16, 1, bump(.95)); put(0, 2, 16, 2); } else put(0, 2, 32, 1, bump(2.25)); put(0, b, 4, 8); put(1, b * 2, 2, 8, ease.back(k01(t, 1.05, 1.3))); }
    if (t > .35 && t < 1.05) tip(c, lerp(78, 40, a), 60); if (t > 1.65 && t < 2.35) tip(c, 76, lerp(36, 74, b));
  }],
  server(s) {
    const h = new Heap(s.seed, s.ids.length), th = theatre(s.seed), ready = {}, r = s.rng; let jok = 6;
    const pay = () => { for (const id of s.ids) s.set(id, h.own(id)); }, seedOne = t => { const f = h.free; if (!f.length) return null; const u = r(), i = f[r.int(f.length)], big = Math.min(2, t / 35 | 0); let v = [2, 4, 8, 16, 32][big + (u < .6 ? 0 : 1)]; if (t > jok) { jok = t + 9; v = 0; } h.put(i, v); return [i, v]; };
    /** Rien ne bouge plus : on fait de la place tout de suite. */
    const loosen = () => { if (h.stuck) { h.clear(); s.all({ x: 1 }); pay(); } };
    return {
      on(id, { d }) {
        const t = s.t(); if (![0, 1, 2, 3].includes(d) || t > s.secs) return; if (t < (ready[id] ?? 0) - .12) return s.to(id, { no: +(ready[id] - t).toFixed(2) }); const res = h.move(d, id); if (!res) return s.to(id, { no: 0 });
        const last = s.ids.every(o => o === id || s.score[o] > s.score[id]), c = +(th.has('libre') ? .22 : rest(s.ids.length) * (last ? .6 : 1)).toFixed(2); ready[id] = t + c; const l = [seedOne(t)]; if (h.free.length > h.a.length * .55) l.push(seedOne(t)); s.all({ d, w: id, s: l.filter(Boolean), c }); pay(); loosen();
      },
      tick(t) {
        const e = th.tick(t); if (e === 'melange') { const l = r.shuffle([...h.a.keys()]); h.mix(l); s.all({ m: l }); } if (e === 'couronne' && h.top) { const i = h.top.i; h.a[i].w = -1; s.all({ k: i }); pay(); } if (e === 'jokers') { const l = []; for (let i = 0; i < 3; i++) { const f = h.free; if (!f.length) break; const j = f[r.int(f.length)]; h.put(j, 0); l.push([j, 0]); } s.all({ s: l }); } if (e) loosen();
      },
    };
  },
  client: g => new Remue(g),
  bot(b) {
    const h = new Heap(b.seed, b.ids.length), slow = () => (1.9 - b.level * 1.9) * (.5 + b.rng()); let at = 1 + b.rng(), wait = false;
    return {
      on(_, d) {
        if (d.d !== undefined) { h.move(d.d, d.w); for (const [i, v] of d.s) h.put(i, v); if (d.w === b.id) { wait = false; at = b.t() + d.c + slow(); } } else if (d.s) for (const [i, v] of d.s) h.put(i, v); if (d.x) h.clear(); if (d.m) h.mix(d.m); if (d.k !== undefined && h.a[d.k]) h.a[d.k].w = -1; if (d.no !== undefined) { wait = false; at = b.t() + d.no + .1; }
      },
      tick(t) { if (!b.live() || wait || t < at) return; let best = -1, top = -1e9; for (let d = 0; d < 4; d++) { const e = h.peek(d, b.id), v = e.gain + b.rng() * (1 - b.level) * 90; if (e.ok && v > top) { top = v; best = d; } } if (best < 0) return; wait = true; b.send({ d: best }); },
    };
  },
};

class Remue {
  constructor(g) { this.g = g; this.h = new Heap(g.seed, g.ids.length); this.th = theatre(g.seed); this.sw = new Swipe(d => this.go(d), 18); this.moved = 0; this.ghosts = []; this.pop = new Map(); this.ready = 0; this.full = 1; this.push = null; this.flip = new Map(); }
  layout() { const A = this.g.area, n = this.h.n, land = !!this.g.bar, s = Math.min(A.w - 28, A.h - (land ? 58 : 134), 560); this.q = s / n; this.x = A.x + (A.w - s) * (land ? .1 : .5); this.wx = land ? (this.x + s + A.x + A.w) / 2 + 6 : A.x + A.w / 2; this.y = land ? A.y + 12 : A.y + 58 + Math.max(0, A.h - s - 134) * .3; }
  mid(i) { const n = this.h.n; return { x: this.x + (i % n + .5) * this.q, y: this.y + ((i / n | 0) + .5) * this.q }; }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up() { this.sw.up(); } key(e) { this.sw.key(e); } cancel() { this.sw.up(); }
  go(d) {
    const g = this.g, now = performance.now(); if (!g.live() || this.asked && now - this.asked < 700) return; this.nudge = { d, t: now }; this.told = true; if (now < this.ready - 90) { this.flash = now; g.sfx('tap', { rate: .7, vol: .4 }); return; } if (!this.h.peek(d, g.id).ok) { g.sfx('tap', { rate: .7, vol: .4 }); return; }
    this.asked = now; g.buzz('tick'); g.send({ d });
  }
  on(_, d) {
    const { g, h, q } = this, now = performance.now(); if (d.no !== undefined) { this.asked = 0; this.ready = now + d.no * 1000; return; }
    if (d.d !== undefined) {
      const me = d.w === g.id, r = h.move(d.d, d.w); if (me) { this.asked = 0; this.full = d.c * 1000; this.ready = now + this.full; } this.push = { d: d.d, w: d.w, t: now }; if (r) {
        this.moved = now; this.ghosts = r.ghosts; this.pop.clear(); this.flip.clear(); r.made.forEach((e, k) => { const was = [r.ghosts[2 * k], r.ghosts[2 * k + 1]].filter(o => o.w >= 0 && o.w !== d.w); if (was.length) this.flip.set(e, { t: now + 130, w: was[0].w }); const mine = was.filter(o => o.w === g.id).reduce((s, o) => s + o.v, 0); if (mine) this.vole(e, mine, d.w); }); for (const e of r.made) { this.pop.set(e, now + 90); const p = this.mid(e.i), z = Math.log2(e.v); if (me || e.v > 31) { g.fx.burst(p.x, p.y, SLOT[d.w], 5 + z, 210, q * .1); if (e.v > 31) g.fx.ring(p.x, p.y, q * .9, SLOT[d.w]); } }
        g.sfx('swish', { vol: me ? .35 : .12, rate: 1.3 }); if (r.made.length) { const top = r.made.reduce((a, e) => e.v > a.v ? e : a), sum = r.made.reduce((s, e) => s + e.v, 0), p = this.mid(top.i); if (me) { g.note(Math.log2(top.v), { vol: .8, when: .06 }); g.buzz('click'); g.gain(sum, p.x, p.y - q * .5, { size: 18 + Math.min(22, Math.log2(sum) * 2.4) }); if (top.v > 63) { chord(4, 4, .7); g.fx.shake(8); } } }
        for (const e of r.boom) { const p = this.mid(e.i); g.fx.burst(p.x, p.y, SLOT[d.w], 30, 420, q * .17); g.fx.ring(p.x, p.y, q * 2.6, SLOT[d.w]); g.fx.text(p.x, p.y, String(e.v), { size: 54, dur: 1.2, color: g.color(d.w) }); g.sfx('boom', { vol: .6 }); g.fx.shake(16); if (me) { chord(7, 6, 1); g.buzz('fall'); } }
        const mine = r.lost[g.id]; if (mine && !me) { g.sfx('steal', { vol: .6 }); g.buzz('twice'); } if (me) for (const id in r.lost) { const e = g.foeAt(+id), p = this.mid(r.made[0].i); g.fx.fly(e.x, e.y, p.x, p.y, SLOT[id], 4, 14); }
      }
    }
    if (d.s) for (const [i, v] of d.s) { const e = h.put(i, v); this.pop.set(e, now + 70); }
    if (d.x) { for (const e of h.clear()) { const p = this.mid(e.i); g.fx.fall(p.x - q / 2, p.y - q / 2, q * .9, e.w < 0 ? 8 : SLOT[e.w], Math.random() * .15); } g.fx.text(g.W / 2, this.y + q * h.n / 2, 'Tout est bouché', { size: 28, dur: 1.4 }); g.sfx('crash'); g.buzz('fall'); g.fx.shake(14); }
    if (d.m) { h.mix(d.m); this.moved = now; this.slow = now + 420; this.ghosts = []; g.sfx('swish'); g.buzz('heavy'); g.fx.shake(10); } if (d.k !== undefined && h.a[d.k]) { const e = h.a[d.k], p = this.mid(d.k); if (e.w === g.id) g.buzz('twice'); e.w = -1; this.pop.set(e, now); g.fx.ring(p.x, p.y, q * 1.6, 7); g.sfx('zap', { vol: .6 }); }
  }
  /** On me prend un bloc : ce qu'il valait s'en va d'ici, et mes blocs volent chez le voleur. */
  vole(e, v, by) { const g = this.g, p = this.mid(e.i), q = chez(g, by); g.fx.fly(p.x, p.y, q.x, q.y, SLOT[g.id], 5, 20); g.gain(-v, p.x, p.y - this.q * .3, { size: 30, color: COL[1] }); g.fx.ring(p.x, p.y, this.q, SLOT[by]); }
  tile(c, x, y, e, k) {
    const n = this.q, s = (n - 7) * k; if (s <= 1) return; const mine = e.w === this.g.id, col = e.w < 0 ? T.dark ? '#5A6273' : '#9AA1AE' : COL[SLOT[e.w]]; box(c, x - s / 2, y - s / 2, s, s, n * .15 * k, e.v ? col : T.ink);
    if (mine) { c.strokeStyle = T.ink; c.lineWidth = 3; rrect(c, x - s / 2 + 1.5, y - s / 2 + 1.5, s - 3, s - 3, n * .13 * k); c.stroke(); } if (!e.v) { [1, 3, 2, 5].forEach((v, i) => { const a = performance.now() / 600 + i * Math.PI / 2; dot(c, x + Math.cos(a) * s * .2, y + Math.sin(a) * s * .2, s * .13, COL[v]); }); return; }
    text(c, String(e.v), x, y + 2, n * (e.v > 999 ? .3 : e.v > 99 ? .37 : .45) * k, e.w < 0 ? '#fff' : onColor(e.w), { w: 800 });
  }
  draw(c, dt, t) {
    const { g, h, q, x: X, y: Y } = this, n = h.n, w = q * n, now = performance.now(), live = g.live(); this.th.tick(t); if (this.pilot && live && now > this.ready + 250) { let b = 0, top = -1; for (let d = 0; d < 4; d++) { const e = h.peek(d, g.id); if (e.ok && e.gain > top) { top = e.gain; b = d; } } this.go(b); }
    const nd = this.nudge && now - this.nudge.t < 140 ? Math.sin((now - this.nudge.t) / 140 * Math.PI) * 6 : 0, ox = nd * DX[this.nudge?.d ?? 0], oy = nd * DY[this.nudge?.d ?? 0], f = ease.out(clamp((now - this.moved) / (now < (this.slow ?? 0) ? 420 : 105), 0, 1));
    box(c, X - 7, Y - 7, w + 14, w + 14, 16, T.panel); for (let i = 0; i < n * n; i++) box(c, X + i % n * q + 3.5, Y + (i / n | 0) * q + 3.5, q - 7, q - 7, q * .15, T.cell); this.arrow(c, now, w);
    const put = (e, k) => { const a = this.mid(e.from), b = this.mid(e.i); this.tile(c, lerp(a.x, b.x, f) + ox, lerp(a.y, b.y, f) + oy, e, k); const fl = this.flip.get(e); if (fl && k) { const u = clamp((now - fl.t) / 420, 0, 1); if (u < 1) this.tile(c, b.x + ox, b.y + oy, { ...e, w: fl.w }, k * (1 - ease.io(u))); } }; if (f < 1) for (const e of this.ghosts) put(e, 1);
    for (const e of h.a) if (e) { const p = this.pop.get(e); if (p === undefined) put(e, 1); else if (now >= p) put(e, e.born ? ease.back(clamp((now - p) / 200, 0, 1)) : 1 + Math.sin(clamp((now - p) / 190, 0, 1) * Math.PI) * .15); }
    // Mon bouton, sous la grille : il se remplit, et plein, je peux pousser
    const k = clamp(1 - (this.ready - now) / this.full, 0, 1), by = Y + w + 14, bh = g.bar ? 26 : 46, br = g.bar ? 9 : 15, fl = now - (this.flash ?? -1e9) < 260 && (now / 60 | 0) % 2; box(c, X, by, w, bh, br, T.cell); if (g.plays && k > .02) { c.save(); rrect(c, X, by, w, bh, br); c.clip(); c.globalAlpha = k < 1 ? .45 : 1; c.fillStyle = fl ? T.ink : COL[SLOT[g.id]]; c.fillRect(X, by, w * k, bh); c.restore(); } if (k === 1 && live) { if (!this.said) { this.said = true; g.sfx('tick', { vol: .25, rate: 1.4 }); } } else this.said = false;
    if (g.plays) text(c, k < 1 ? 'Recharge' : this.told ? 'Pousse' : 'Glisse la grille', X + w / 2, by + bh / 2 + 1, g.bar ? 15 : 20, k < 1 ? T.ink : onColor(g.id), { w: 800 });
    // Tant que je n'ai rien poussé, un doigt montre le meilleur sens, et ce qui va fusionner est cerclé
    if (live && !this.told && t > .4) { let b = -1, top = 0; if (f >= 1) for (let d = 0; d < 4; d++) { const e = h.peek(d, g.id); if (e.ok && e.gain > top) { top = e.gain; b = d; } } if (b >= 0) { const m = w * .26, cx = X + w / 2, cy = Y + w / 2; for (const i of this.pairs(b)) { const p = this.mid(i), z = q - 4; c.strokeStyle = T.ink; c.lineWidth = 3.5; rrect(c, p.x - z / 2, p.y - z / 2, z, z, q * .16); c.stroke(); } glisse(c, cx - DX[b] * m, cy - DY[b] * m, cx + DX[b] * m, cy + DY[b] * m, t, 17); } } this.th.draw(c, g, t, Y - (g.bar ? 8 : 58), this.wx);
  }
  /** Les cases qui fusionneraient en poussant par là. */
  pairs(d) { const { n, a } = this.h, o = []; for (let l = 0; l < n; l++) { let last = -1; for (let k = 0; k < n; k++) { const i = spot(n, d, l, k); if (!a[i]) continue; if (last >= 0 && Heap.pair(a[last], a[i])) { o.push(last, i); last = -1; } else last = i; } } return o; }
  /** Qui vient de pousser, et dans quel sens. */
  arrow(c, now, w) {
    const p = this.push; if (!p) return; const u = (now - p.t) / 520; if (u > 1) return; const cx = this.x + w / 2 + DX[p.d] * w * .3 * (ease.out(u) - .5), cy = this.y + w / 2 + DY[p.d] * w * .3 * (ease.out(u) - .5), s = w * .16; c.save(); c.translate(cx, cy); c.rotate(p.d * Math.PI / 2); c.globalAlpha = (1 - u) * .5; c.strokeStyle = COL[SLOT[p.w]]; c.lineWidth = s * .3; c.lineCap = c.lineJoin = 'round'; for (const o of [-1, 0, 1]) { c.beginPath(); c.moveTo(-s, o * s * .8 + s * .5); c.lineTo(0, o * s * .8 - s * .5); c.lineTo(s, o * s * .8 + s * .5); c.stroke(); } c.restore(); c.globalAlpha = 1;
  }
}
