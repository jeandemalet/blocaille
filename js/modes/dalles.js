// Dix ou le vide : des dalles numérotées, un nombre en haut. Il faut être debout sur ce qui complète à dix quand tout le reste tombe.
import { ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { rrect, onColor } from '../core/theme.js';
import { p as P, q as Q } from '../core/art.js';
import { World, Ring, pilot, reel, hero, dist, tint, TAU, T, COL, SLOT, text, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo } from './cogne.js';
import { fair, ear, Show, chip, pale } from './tumulte.js';

const S = 2.9, HOLE = 1.7, SECS = 120, r2 = v => Math.round(v * 100) / 100, side = n => n < 3 ? 4 : n < 5 ? 5 : 6;
/** Le plateau : M dalles sur M, numérotées de gauche à droite. */
const board = n => { const M = side(n), H = M * S / 2; return { M, H, l: Array.from({ length: M * M }, (_, i) => [(i % M + .5) * S - H, ((i / M | 0) + .5) * S - H]), at(x, z) { const a = Math.floor((x + H) / S), b = Math.floor((z + H) / S); return a < 0 || b < 0 || a >= M || b >= M ? -1 : b * M + a; } }; };
const pack = () => new World({ R: 60, fix: true, acc: 40, v: 7, bump: 1.25, moods: ['glisse', 'vite', 'choc', 'eclair'], dash: 12.5, cool: 1.4, auto: false });
const sum = l => l.reduce((a, b) => a + b, 0), wait = r => lerp(6.8, 2.6, clamp(r / 14, 0, 1));
/** Un tour sur deux après les premiers : ce qui change, sa couleur, et le temps ajouté. */
const KINDS = { cache: ['Les chiffres vont se cacher', 6, .9], decale: ['Les chiffres vont glisser', 5, 1.1], une: ['Une seule bonne dalle', 2, .3], moins: ['Cette fois, on enlève', 7, .5], coeur: ['Un seul vrai cœur', 1, .5] }, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], MID = .5, HIDE = .45;
/** Tous les chiffres avancent d'une dalle ; celui du bord revient de l'autre côté. */
const slide = (d, M, w) => { const [a, b] = DIRS[w]; return d.map((_, i) => d[((i / M | 0) - b + M) % M * M + (i % M - a + M) % M]); };
/** Le chiffre en cubes : trois colonnes, cinq rangées, lues par rangée. */
const FONT = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717'];
const digit = (sc, n, x, y, z, p, col, a = 1) => { const f = FONT[n]; for (let r = 0; r < 5; r++) { const v = +f[r]; for (let i = 0; i < 3;) { if (!(v & 4 >> i)) { i++; continue; } let j = i; while (j < 3 && v & 4 >> j) j++; sc.put('box', x + ((i + j) / 2 - 1.5) * p, y, z + (r - 2) * p, (j - i) * p, .07, p * 1.01, col, { b: 0, a }); i = j; } } };

export const dalles = solo({
  id: 'dalles', name: 'Dix ou le vide', cat: 'calcul', secs: SECS, last: true, rule: 'Cours sur le chiffre qui complète à dix. Le reste tombe.',
  how: 'Un nombre s\'affiche en haut. Trouve une dalle qui le complète à dix et tiens-toi dessus avant la fin du temps : toutes les autres tombent. Il y a de moins en moins de bonnes dalles, et l\'éclair pousse les voisins dehors. Un tour sur deux a sa surprise : des chiffres qui se cachent, qui glissent d\'une dalle, une seule bonne dalle, un nombre à enlever, ou des cœurs dont un seul est sur une bonne dalle et rend une vie. Trois vies, le dernier debout gagne. Sans vie, tu reviens en revenant : fais tomber quelqu\'un et tu reprends une vie.',
  art: Q(2, 2, 9.500, 'G', 2) + Q(12.500, 2, 9.500, 'Y', 2) + Q(2, 12.500, 9.500, 'B', 2) + P('M15 5H19.500V6.500L17.300 9.500H15.600L17.500 6.500H15Z', 'K') + P('M5.500 15H8V20H6.500V16.500H5.500Z', 'W'), demo: reel(() => dalles, { n: 4, seed: 9, from: 2.6, secs: 9 }),
  server(s, k0) {
    const k = { ...k0, one: true }, W = pack(), B = board(s.ids.length); let r = -1, d = [], want = 0, at = 0, L = 0, ph = '', bad = new Set(), e = null, w = 0, hx = -1, slid = false; const bag = [], F = fair(s, k, W, {});
    const ask = t => { r++; e = null; hx = -1; slid = false; if (r > 2 && r % 2) { if (!bag.length) bag.push(...s.rng.shuffle(Object.keys(KINDS))); let i = bag.length - 1; if (bag[i] === 'coeur' && !W.l.some(b => !b.rev && (b.left ?? 3) < 3)) i = Math.max(0, i - 1); e = bag.splice(i, 1)[0]; }
      if (e === 'moins') { const v = 1 + s.rng.int(9); return put(t, null, v, 10 + v); } const q = r < 4 || s.rng() < .4 ? [1 + s.rng.int(9)] : (() => { const v = 2 + s.rng.int(7), a = 1 + s.rng.int(v - 1); return [a, v - a]; })(); put(t, q, 10 - sum(q)); };
    const put = (t, q, v, mo) => { want = v; const n = Math.max(1, s.alive().length), good = e === 'une' ? 1 : clamp(Math.round(n * lerp(1.7, .5, clamp(r / 10, 0, 1)) + .3), 1, 9), ok = new Set(s.rng.shuffle(B.l.map((_, i) => i)).slice(0, good)); d = B.l.map((_, i) => { if (ok.has(i)) return want; let v; do v = 1 + s.rng.int(9); while (v === want); return v; }); at = t; L = wait(r) + ((q?.length ?? 1) - 1) * .7 + (e ? KINDS[e][2] : 0); ph = 'cours'; bad = new Set(); const m = { d, at: r2(t), L: r2(L), r }; if (q) m.q = q; else m.mo = mo; if (e) m.e = e; if (e === 'decale') m.w = w = s.rng.int(4); if (e === 'coeur') { hx = s.rng.pick([...ok]); m.hx = s.rng.shuffle([hx, ...s.rng.shuffle(d.flatMap((v, i) => v === want ? [] : [i])).slice(0, 3)]); } s.all(m); };
    const J = F.judge({
      seat: (_, i) => { const a = i / s.ids.length * TAU; return [Math.cos(a) * B.H * .5, Math.sin(a) * B.H * .5]; }, body: () => ({ r: .72 }), spot: () => { const l = B.l.map((p, i) => i).filter(i => d[i] === want), [x, z] = B.l[l.length ? s.rng.pick(l) : s.rng.int(B.l.length)]; return [x + (s.rng() - .5), z + (s.rng() - .5)]; },
      tick(t) {
        if (r < 0 ? t > .1 : ph === 'trou' && t > at + L + HOLE) ask(t); else if (ph === 'cours' && t > at + L) { ph = 'trou'; bad = new Set(d.flatMap((v, i) => v === want ? [] : [i])); s.all({ f: r }); for (const b of W.l) if (hx >= 0 && b.on && !b.rev && B.at(b.x, b.z) === hx && (b.left ?? 3) < 3) { b.left++; s.set(b.id, b.left); s.all({ li: [b.id, b.left] }); } }
        if (e === 'decale' && !slid && t > at + L * MID) { slid = true; d = slide(d, B.M, w); }
        for (const b of W.l) { const i = B.at(b.x, b.z); if (i < 0 || bad.has(i) && t > at + L + .12) J.kill(b.id, W.t - b.byT < 2.2 ? b.by : null); }
      },
    }); return J;
  },
  client: (g, k) => new Tiles(g, { ...k, one: true }),
  bot(b) {
    const B = board(b.ids.length); let d = null, want = 0, at = 0, L = 0, go = null, think = 0, shove = 0, wrong = false, kd = null, w = 0, slid = false; const W = pack(), E = ear(W, {}, b); return pilot(b, {}, W, (me, l, t) => {
      if (kd === 'decale' && !slid && t > at + L * MID) { slid = true; const ahead = b.level > .7; d = slide(d, B.M, w); if (!ahead) { go = null; think = t + .25 + (1 - b.level) * .7; } }
      if (!d) return [null, false]; const here = B.at(me.x, me.z), hole = t > at + L - .05; if (t < think) return hole ? [null, false] : Math.hypot(me.x, me.z) > 2.5 ? [Math.atan2(-me.z, -me.x), false] : [null, false];
      if (go === null) { const D = kd === 'decale' && !slid && b.level > .7 ? slide(d, B.M, w) : d, l2 = B.l.map((_, i) => i).filter(i => D[i] === want); go = wrong && L > 3 ? b.rng.int(B.l.length) : l2.sort((x, y) => { const f = i => Math.hypot(B.l[i][0] - me.x, B.l[i][1] - me.z) + l.filter(o => B.at(o.x, o.z) === i).length * 1.5; return f(x) - f(y); })[0]; if (go === undefined) { go = null; return [null, false]; } }
      if (wrong && t > at + L * .62) { wrong = false; go = null; return [null, false]; } const [x, z] = B.l[go], e = Math.hypot(x - me.x, z - me.z), foe = l.find(o => dist(o, me) < 2 && B.at(o.x, o.z) === go); if (here === go && foe && t > shove && b.rng() < .1 + b.level * .25) { shove = t + 2.2; return [Math.atan2(foe.z - me.z, foe.x - me.x), true]; }
      if (e < .4) return [null, false]; return [Math.atan2(z - me.z, x - me.x) + (b.rng() - .5) * (1 - b.level) * .8, false];
    }, { raw: true, pace: .1, on(m) { if (m.d) { d = m.d; want = m.mo ? m.mo - 10 : 10 - sum(m.q); kd = m.e ?? null; w = m.w ?? 0; slid = false; at = m.at; L = m.L; go = null; wrong = b.rng() < (1 - b.level) * .3; think = at + .35 + (1 - b.level) * (1.1 + b.rng() * 1.4) + ((m.q?.length ?? 2) - 1) * .4; } E.hear(m); if (m.b?.[0] === b.id) { go = null; think = Math.max(think, b.t() + .5); } } });
  },
});
class Tiles extends Ring {
  constructor(g, k) { super(g, k, pack(), true); this.B = board(g.ids.length); this.R = this.R0 = this.B.H; this.sc.deep = .1; this.at = 0; this.L = 0; this.said = 0; this.show = new Show(this, {}, k); if (g.land) this.show.pop = (s, color, size = 24) => g.fx.text(g.W / 2, g.area.y + g.area.h * .46, s, { size, color, dur: 1 }); }
  born(b) { this.show.born(b); }
  body() { return { r: .72 }; }
  hear(d, now) { const g = this.g; this.show.hear(d, now); if (d.li) { const [id, n] = d.li, b = this.W.b.get(id); if (b) this.boom(b.x, 1.4, b.z, rgb(COL[1]), 12, 5, .26); if (id === g.id) { if (g.lives) g.lives.n = n; chord(3, 5, .8); g.buzz('heavy'); this.show.pop('Une vie de plus', COL[1], 28); } }
    if (d.d) { this.old = this.d; Object.assign(this, { d: d.d, quiz: d.q ?? null, mo: d.mo ?? 0, kind: d.e ?? null, w: d.w ?? 0, hx: d.hx ?? [], slid: 0, hid: false, at: d.at, L: d.L, r: d.r, said: 9 }); if (this.kind) { g.sfx('warn', { vol: .5 }); g.buzz('click'); } this.want = d.mo ? d.mo - 10 : 10 - sum(d.q); if (g.t() > .5) g.sfx('swish', { vol: .5 }); } if (d.f !== undefined) { g.sfx('drop'); g.sfx('crash', { vol: .35 }); g.fx.shake(7); const m = this.me; if (m?.on && this.d && this.d[this.B.at(m.x, m.z)] === this.want) { this.nice = g.t() + .5; } } }
  shoot(dt) { const { g, sc, B } = this, A = g.area, tall = A.h / A.w > 1.1, span = tall ? B.H * 2 + 1.7 : (B.H * 2 + 2.6) * (g.H / (A.h - 30)); super.shoot(0, tall ? -.6 : -1.5, this.demo ? B.H * 2 + 4 : span, dt, 1.06); sc.clear(); sc.ground.mode = 3; }
  draw(c, dt, t) {
    this.run(dt, t); this.shoot(dt); const { sc, W, B, g } = this, mt = Math.max(0, t), u = mt - this.at, D = T.dark, end = u - this.L, M = B.M; if (this.nice && mt > this.nice) { this.nice = 0; if (this.me?.on) { chord(2, 4, .7); g.buzz('click'); this.boom(this.me.x, .3, this.me.z, rgb(COL[3]), 8, 5, .2); } }
    if (this.kind === 'decale' && !this.slid && this.d && u > this.L * MID) { this.slid = u; this.d = slide(this.d, M, this.w); g.sfx('swish', { vol: .7, rate: .8 }); g.buzz('click'); } if (this.kind === 'cache' && !this.hid && u > this.L * HIDE) { this.hid = true; g.sfx('drop', { vol: .5 }); } const [wx, wz] = DIRS[this.w ?? 0], nudge = this.kind === 'decale' && end < 0 ? this.slid ? -Math.max(0, 1 - (u - this.slid) / .4) : Math.max(0, Math.sin(u * 7)) * .16 : 0, veil = this.kind === 'cache' && end < 0 ? clamp(1 - (u - this.L * HIDE) / .25, 0, 1) : 1;
    const left = Math.ceil((this.L - u) * 2); if (this.d && left < this.said && left > 0 && left <= 5 && g.live()) { this.said = left; g.sfx('tick', { vol: .35 + (5 - left) * .1, rate: 1 + (5 - left) * .08 }); }
    B.l.forEach(([x, z], i) => {
      const v = this.d?.[i], ok = v === this.want, base = rgb(D ? '#3A414D' : '#F4F5F7'), alt = rgb(D ? '#444C5A' : '#DDE1E7'); let col = (i % M + (i / M | 0)) % 2 ? base : alt, y = 0, a = 1; if (this.d && end > 0) { if (ok) { col = rgb(COL[3]); y = Math.sin(Math.min(1, end * 4) * Math.PI) * .18; } else { const e = Math.max(0, end - (i * 7 % 5) * .02); y = -e * e * 16; a = Math.max(0, 1 - e * .7); } } else if (this.r > 0 && u < .32 && this.old) { const k = 1 - ease.out(u / .32); if (this.old[i] !== this.wasWant) y = -k * 6; } if (a <= 0 || y < -14) return;
      sc.put('box', x, y - .5, z, S * .955, .5, S * .955, veil < 1 ? tint(col, -.12 * (1 - veil)) : col, { b: .12, a }); const love = this.hx?.includes(i); if (love && a > .2) for (const [m, X, Z, p] of [['cyl', -.27, -.2, .68], ['cyl', .27, -.2, .68], ['box', 0, .1, .7]]) sc.put(m, x + S * .27 + X, y, z - S * .25 + Z, p, .16 + Math.sin(mt * 5) * .06, p, rgb(COL[1]), { b: 0, a, yaw: m === 'box' ? Math.PI / 4 : 0 }); if (v && veil > .05) { const k = (end > 0 || u > .3 || !this.r ? 1 : u / .3) * veil; if (k > .3) digit(sc, v, x + wx * nudge * S - (love ? .5 : 0), y - .02, z + wz * nudge * S + (love ? .3 : 0), .4 * k * (love ? .78 : 1), ok && end > 0 ? rgb('#16181D') : rgb(D ? '#E8EAEE' : '#2B2F37'), a); }
    }); if (end > 1.4) this.wasWant = this.want;
    for (const b of W.l) { sc.put('halo', b.x, .02, b.z, 2.1, .01, 2.1, this.col(b.id), { pat: 6, a: b.id === g.id ? .9 : 0 }); hero(sc, b.x, 0, b.z, b.dir, pale(b, this.col(b.id)), { s: 1.12, run: Math.hypot(b.vx, b.vz) / 7, t: mt + b.id, dim: this.dim(b), squash: b.hot > 0 ? .7 : 0 }); if (t < 3) this.name(b.id, b.x, 1.9, b.z); }
    this.falls(dt, (b, y) => hero(sc, b.x, y, b.z, b.dir, this.col(b.id), { s: 1.12 })); this.shards(dt); this.finish(c); if (this.demo) { this.ask(c, 50, 13, .42); return; } const A = g.area; this.ask(c, A.x + A.w / 2, A.y + (g.land ? 34 : 44), g.land ? .85 : 1.15, u); if (this.kind && end < 0) this.note(c, u); this.th.draw(c, !this.me || this.me.cd <= 0); if (this.me && !this.me.on && this.wait) this.back(c, this.by, this.wait);
  }
  /** L'attente après une chute, sous le plateau pour ne rien cacher. */
  back(c, by, at) { const g = this.g, n = Math.ceil((at - g.now()) / 1000); if (!g.live() || n < 1 || n > 9) return; const s = (by != null && by !== g.id ? `${g.name(by)} t'a poussé, retour dans ` : 'Raté, retour dans ') + n, A = g.area, y = A.y + A.h - (g.land ? 34 : 150); c.font = '700 18px Lexend, sans-serif'; const w = Math.min(A.w - 20, c.measureText(s).width + 36); c.fillStyle = T.ink; rrect(c, A.x + (A.w - w) / 2, y - 21, w, 42, 14); c.fill(); text(c, s, A.x + A.w / 2, y + 1, 18, T.bg, { w: 700, max: w - 20 }); }
  /** La surprise de ce tour, sous la question ; une flèche dit où glissent les chiffres. */
  note(c, u) { const g = this.g, A = g.area, [s, col] = KINDS[this.kind], y = A.y + (g.land ? 19 : 86), k = this.kind === 'cache' ? HIDE : this.kind === 'decale' ? MID : 1; c.save(); c.font = '700 14px Lexend, sans-serif'; const lw = c.measureText(s).width / 2, way = this.kind === 'decale' && !this.slid; if (g.land) c.translate(Math.min(lw + 14 + (this.quiz?.length > 1 ? 142 : 104), g.W / 2 - lw - (way ? 64 : 24)), 0); chip(c, g, s, clamp(1 - u / (this.L * k), 0, 1), y, col); if (!way) return c.restore(); const x = A.x + A.w / 2 + lw + 34, [a, b] = DIRS[this.w]; c.translate(x, y + 15); c.rotate(Math.atan2(b, a)); c.fillStyle = COL[col]; rrect(c, -15, -15, 30, 30, 9); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-7, 0); c.lineTo(7, 0); c.moveTo(1, -6); c.lineTo(7, 0); c.lineTo(1, 6); c.stroke(); c.restore(); }
  /** La question du haut : 3 + 4 + ? = 10, et le temps qui fond. */
  ask(c, x, y, s, u = 0) {
    if (!this.quiz && !this.mo) return; const l = this.mo ? [this.mo, '−', '?', '=', 10] : [...this.quiz.flatMap(v => [v, '+']), '?', '=', 10], g = this.g, W = l.map(v => v === '+' || v === '=' || v === '−' ? 26 : v > 9 ? 52 : 44), w = W.reduce((a, b) => a + b, 0) + 28, me = SLOT[g.id], done = u > this.L, k = 1 + Math.max(0, .3 - u) * .8; c.save(); c.translate(x, y); c.scale(s * k, s * k); c.fillStyle = T.panel; rrect(c, -w / 2, -31, w, 62, 16); c.fill(); let X = -w / 2 + 14; l.forEach((v, i) => { const cx = X + W[i] / 2; X += W[i]; if (v === '?') { c.fillStyle = COL[me]; rrect(c, cx - 20, -21, 40, 40, 10); c.fill(); text(c, done ? String(this.want) : '?', cx, 0, 28, onColor(g.id), { w: 800 }); } else text(c, String(v), cx, 0, typeof v === 'number' ? 34 : 24, typeof v === 'number' ? T.ink : T.sub, { w: 800 }); }); if (!done && !this.demo) { const q = clamp(1 - u / this.L, 0, 1); c.fillStyle = q < .35 ? COL[1] : T.ink; rrect(c, -w / 2 + 14, 23, (w - 28) * q, 4, 2); c.fill(); } c.restore();
  }
}
