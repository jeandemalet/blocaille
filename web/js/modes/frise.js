// La frise : un événement, une ligne du temps, et chacun pose son jeton à la bonne année. Le plus près marque le plus.
import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease, prime, primeSay } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box, line, dot, badge } from '../core/mini.js';
import { DATES } from '../core/dates.js';
import { lines } from './savoir.js';

const N = 8, SECS = 10, SHOW = 4.4;
/** Deux échelles. marks : [année, place sur la ligne] ; entre deux, c'est régulier. */
const LINES = {
  histoire: { marks: [[-800, 0], [0, .13], [1000, .3], [1500, .48], [1800, .7], [1900, .84], [2025, 1]], ticks: [-500, 0, 500, 1000, 1250, 1500, 1600, 1700, 1800, 1900, 2000], names: [['Antiquité', -800, 476, 7], ['Moyen Âge', 476, 1492, 5], ['Temps modernes', 1492, 1789, 6], ['Depuis 1789', 1789, 2025, 3]] },
  siecle: { marks: [[1850, 0], [2025, 1]], ticks: [1850, 1875, 1900, 1925, 1950, 1975, 2000, 2025], names: [['XIXe', 1850, 1900, 5], ['1900 à 1945', 1900, 1945, 7], ['1945 à 2000', 1945, 2000, 6], ['XXIe', 2000, 2025, 3]] },
};
for (const k in LINES) { const M = LINES[k]; M.pool = DATES.filter(([, y]) => y >= M.marks[0][0] && y <= 2025); }
const posOf = (M, y) => { const l = M.marks; let i = 0; while (i < l.length - 2 && y > l[i + 1][0]) i++; const [a, p] = l[i], [b, q] = l[i + 1]; return p + (y - a) / (b - a) * (q - p); };
const yearAt = (M, p) => { const l = M.marks; let i = 0; while (i < l.length - 2 && p > l[i + 1][1]) i++; const [a, u] = l[i], [b, v] = l[i + 1]; return Math.round(a + (p - u) / (v - u) * (b - a)); };
const say = y => y < 0 ? `${-y} av. J.-C.` : String(y), apart = d => d === 0 ? 'Pile' : d === 1 ? '1 an' : d + ' ans';
/** Dix points pile dessus, puis un de moins par pas sur la ligne. */
const worth = (M, a, y) => Math.max(0, Math.round(10 - Math.max(0, Math.abs(posOf(M, a) - posOf(M, y)) - .006) / .022));
/** Huit événements du sac de l'hôte. */
const deal = (seed, M) => { const l = sac(seed, M.pool, N), r = rng(mix(seed, 8450)); return r.shuffle([...l]); };

const film = M => [6, (c, t) => {
  const E = M === LINES.siecle ? [['Un homme sur la Lune', 1969], ['Le Titanic', 1912]] : [['La prise de la Bastille', 1789], ['Jeanne d\'Arc', 1429]], [n, y] = E[t < 3 ? 0 : 1], u = t % 3, F = { x: 24, y: 20, w: 20, h: 76 }; text(c, n, 50, 9, 9, T.ink, { w: 800, max: 94 }); rail(c, F, M, 5.4, 7); const p = posOf(M, y), off = .06 * (t < 3 ? 1 : -1), k = ease.io(clamp((u - .3) / .9, 0, 1)), Y = F.y + F.h * lerp(.5, p + off, k); if (u > .3) { line(c, COL[2], 1, [F.x, Y], [62, Y]); block(c, 60, Y - 5, 10, 2); if (u < 1.8) text(c, say(yearAt(M, lerp(.5, p + off, k))), 84, Y, 8, T.ink, { w: 800 }); } if (u > 1.8) { const R = F.y + F.h * p; line(c, T.ink, 1.2, [F.x, R], [56, R]); dot(c, F.x, R, 2.4, T.ink); text(c, say(y), 84, R + (off > 0 ? -3 : 3), 9, T.ink, { w: 800 }); if (u > 2.1) text(c, '+8', 74, Y + (off > 0 ? 9 : -9), 9, COL[2], { w: 800 }); }
}];
/** La ligne : ses époques en couleur, ses années. */
const rail = (c, F, M, fs, w) => { for (const [n, a, b, col] of M.names) { const y0 = F.y + F.h * posOf(M, a), y1 = F.y + F.h * posOf(M, b); c.globalAlpha = .9; box(c, F.x - w / 2, y0 + 1, w, y1 - y0 - 2, Math.min(w / 2, 7), COL[col]); c.globalAlpha = 1; if (w > 14) { c.save(); c.translate(F.x, (y0 + y1) / 2); c.rotate(-Math.PI / 2); text(c, n, 0, 1, Math.min(13, w * .5), col === 3 ? '#16181D' : '#fff', { w: 700, max: y1 - y0 - 10 }); c.restore(); } } for (const y of M.ticks) { const Y = F.y + F.h * posOf(M, y); line(c, T.line, 1, [F.x + w / 2 + 2, Y], [F.x + w / 2 + 6, Y]); text(c, String(y), F.x - w / 2 - 5, Y + 1, fs, T.sub, { w: 600, al: 'right' }); } };

const frise = (id, label, name, key, rule, how) => { const M = LINES[key]; return {
  id, label, name, cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule, how, art: L('M7 2V22', 'K', 3.4) + Q(5, 4, 4, 'V') + Q(5, 16, 4, 'V') + L('M7 11H15', 'R', 2) + Q(13, 7, 9, 'R', 2) + L('M16 11.5L17.2 12.7L19.5 10.2', 'W', 1.4), demo: film(M),
  server(s) {
    const R = deal(s.seed, M); let i = -1, a = {}, end = 0, calm = 0, on = false; const live = () => s.alive();
    const next = () => { if (++i >= N || !live().length) { on = false; return s.end(.2); } a = {}; calm = 0; end = Math.max(s.now(), s.at) + SECS * 1000 + (i ? 300 : 900); on = true; s.all({ i, end }); };
    const close = () => { on = false; const p = {}; for (const id of live()) if (a[id] !== undefined) p[id] = worth(M, a[id], R[i][1]) * prime(s.seed, N, i); s.all({ i, a, p }); s.after(.9, () => { for (const id in p) if (p[id]) s.add(+id, p[id]); }); s.after(SHOW, next); };
    return { init: next, lost(id) { delete a[id]; }, on(id, d) { if (!on || d.i !== i || !Number.isFinite(d.a) || s.now() > end + 300) return; const was = a[id]; a[id] = clamp(Math.round(d.a), M.marks[0][0], 2025); calm = s.now(); if (was === undefined) s.all({ d: id }); }, tick() { if (!on) return; const n = s.now(); if (n > end + 250 || calm && n > calm + 1700 && live().every(id => a[id] !== undefined)) close(); } };
  },
  client: g => new Frieze(g, M),
  bot(b) { const R = deal(b.seed, M); let jobs = []; return { on(_, d) { if (d.end === undefined) return; const y = R[d.i][1], t0 = Math.max(b.now(), b.at), e = (b.rng() + b.rng() + b.rng() - 1.5) * lerp(.2, .06, b.level), a = yearAt(M, clamp(posOf(M, y) + e, 0, 1)); jobs = [[t0 + 1700 + b.rng() * 4200, () => b.send({ i: d.i, a })]]; }, tick() { while (jobs[0] && b.now() > jobs[0][0]) jobs.shift()[1](); } }; },
}; };
const HOW = 'Huit événements, jamais les mêmes d\'une partie à l\'autre. Glisse le doigt le long de la ligne, l\'année suit. Pile dessus, dix points, et de moins en moins à mesure qu\'on s\'éloigne. Tu peux changer d\'avis tant que le temps n\'est pas écoulé. Un événement doré, on ne sait jamais lequel, vaut triple, et le dernier double.';
export const frises = [
  frise('frise', 'L\'histoire', 'La frise', 'histoire', 'Un événement, une ligne du temps. Pose ton jeton à la bonne année.', HOW),
  frise('frise-siecle', 'Depuis 1850', 'La frise, depuis 1850', 'siecle', 'Un événement depuis 1850. Pose ton jeton à la bonne année.', HOW),
];

class Frieze {
  constructor(g, M) { this.g = g; this.M = M; this.R = deal(g.seed, M); this.i = -1; this.done = new Set(); }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  frame() { const A = this.g.area, lie = this.land, w = lie ? A.w * .56 : A.w, x0 = lie ? A.x + A.w - w : A.x, top = lie ? 18 : 118; return { x: x0 + 76, y: A.y + top, w: w - 90, h: A.h - top - (lie ? 18 : 26), x0, W: w }; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now(); if (d.end !== undefined) { Object.assign(this, { i: d.i, end: d.end, me: null, res: null, born: now, held: false }); this.done.clear(); this.x = prime(g.seed, N, d.i); g.side = primeSay(g.seed, N, d.i); g.sfx(this.x > 1 ? 'warn' : 'flag', { vol: .5 }); return; }
    if (d.d !== undefined) { this.done.add(d.d); if (d.d !== g.id) g.sfx('tap', { vol: .3 }); } if (d.p) { this.res = { ...d, at: now }; this.held = false; g.sfx('swish', { vol: .6 }); }
  }
  put(p) { const F = this.frame(), y = yearAt(this.M, clamp((p.y - F.y) / F.h, 0, 1)); if (y !== this.me && performance.now() - (this.tk ?? 0) > 45) { this.tk = performance.now(); this.g.sfx('tick', { vol: .18, rate: 1.4 }); } this.me = y; }
  down(p) { const g = this.g; if (this.i < 0 || !g.plays || this.res || g.t() < 0 || p.y < this.frame().y - 30 || p.x < this.frame().x0) return; this.held = true; this.pid = p.id; this.put(p); g.buzz('tick'); }
  move(p) { if (this.held && p.id === this.pid) this.put(p); }
  up(p) { if (!this.held || p.id !== this.pid) return; this.held = false; this.say(); this.g.sfx('place', { vol: .5 }); this.g.buzz('click'); } cancel() { if (this.held) { this.held = false; this.say(); } }
  say() { if (this.me !== null) this.g.send({ i: this.i, a: this.me }); }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(); if (this.i < 0) return; const F = this.frame(), [name, year] = this.R[this.i], M = this.M, left = (this.end - g.now()) / 1000, res = this.res, lie = this.land, tw = lie ? A.w - F.W - 24 : A.w - 24, tx = lie ? A.x + 8 + tw / 2 : A.x + A.w / 2, u = ease.back(clamp((now - this.born) / 300, 0, 1)), at = y => F.y + F.h * posOf(M, y);
    if (this.held && left < .2 && !res) { this.held = false; this.say(); } if (this.pilot && !res && this.me === null && t > 0 && left < SECS - 2.5) { this.me = yearAt(M, clamp(posOf(M, year) + .035, 0, 1)); this.say(); }
    const ty = lie ? A.y + A.h * .26 : A.y + 34, { z, l } = lines(c, name, tw, lie ? 90 : 62, 30); l.forEach((e, i) => text(c, e, tx, ty + (i - (l.length - 1) / 2) * z * 1.14, z * (.75 + .25 * u), T.ink, { w: 800 })); const by = lie ? ty + 62 : A.y + 76;
    badge(c, tx - Math.min(tw, 260) / 2 - (lie ? -17 : 26), lie ? by - 28 - z : by + 4, this.x, u);
    if (!res) { const bw = Math.min(tw, 260), k = clamp(left / SECS, 0, 1), sec = Math.ceil(left); box(c, tx - bw / 2, by, bw, 8, 4, T.cell); if (k > .02) box(c, tx - bw / 2, by, Math.max(8, bw * k), 8, 4, left < 3 ? COL[1] : T.ink); if (sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 4 && g.live()) g.sfx('tick', { vol: .5 }); } const o = [...this.done].filter(i => g.ids.includes(i)); o.forEach((id, i) => block(c, lie ? tx - o.length * 13 + i * 26 + 3 : F.x0 + F.W - 28 - i * 25, lie ? by + 22 : by + 15, 20, SLOT[id])); }
    rail(c, F, M, 14, 26); if (this.me === null && !res && g.plays && this.i === 0 && t > .5) text(c, 'Glisse le long de la ligne', F.x + F.w / 2 + 16, F.y + F.h * .5, 18, T.sub, { w: 700, max: F.w - 30 });
    if (this.me !== null && !res) { const Y = at(this.me), s = say(this.me), X = F.x + 13; line(c, g.color(g.id), 3, [X, Y], [X + 58, Y]); dot(c, X, Y, 5, g.color(g.id)); block(c, X + 48, Y - 17, 34, SLOT[g.id]); c.font = '800 34px Lexend, sans-serif'; const w = c.measureText(s).width, x = X + 96, fs = Math.min(34, 34 * (F.x0 + F.W - 10 - x) / w); text(c, s, x, clamp(Y, F.y + 4, F.y + F.h - 4) + 1, fs, T.ink, { w: 800, al: 'left' }); }
    if (res) this.reveal(c, F, year, now, at, tx, lie ? by : by - 2, tw);
  }
  reveal(c, F, year, now, at, tx, by, tw) {
    const g = this.g, r = this.res, e = now - r.at, M = this.M, Y = at(year), X = F.x + 13, ids = Object.keys(r.a).map(Number).sort((a, b) => Math.abs(posOf(M, r.a[a]) - posOf(M, year)) - Math.abs(posOf(M, r.a[b]) - posOf(M, year))), end = F.x0 + F.W - 10;
    const b = ease.back(clamp((e - 350) / 280, 0, 1)), show = ids.map(id => ({ id, y: at(r.a[id]) })).sort((a, b) => a.y - b.y), H = 31; if (b > 0) { line(c, T.ink, 3, [F.x - 13, Y], [lerp(X, end, Math.min(1, b)), Y]); dot(c, X, Y, 7 * b, T.ink); text(c, say(year), tx, by + 7, 34 * b, T.ink, { w: 800, max: tw }); }
    // chacun à sa place, écarté des autres et de la ligne quand ils se touchent
    for (let k = 0; k < 24; k++) for (let i = 0; i < show.length; i++) { const a = show[i], n = show[i + 1]; if (n && n.y - a.y < H) { const q = (H - n.y + a.y) / 2; a.y -= q; n.y += q; } a.y = clamp(a.y, F.y + 8 + i * H * .5, F.y + F.h - 8); }
    for (const { id, y } of show) { const n = ids.indexOf(id), u = ease.back(clamp((e - 60 * n) / 240, 0, 1)), real = at(r.a[id]), d = Math.abs(r.a[id] - year), k = ease.out(clamp((e - 700 - n * 90) / 220, 0, 1)), z = 26 * u; line(c, g.color(id), 2.4, [X, real], [X + 30, y]); dot(c, X, real, 4, g.color(id)); rrect(c, X + 26, y - 15, end - X - 26, 30, 8); c.globalAlpha = .9 * u; c.fillStyle = T.panel; c.fill(); c.globalAlpha = 1; block(c, X + 30, y - z / 2, z, SLOT[id]); if (k > 0) { c.globalAlpha = k; text(c, apart(d), X + 64, y + 1, 17, T.ink, { w: 700, al: 'left', max: end - X - 118 }); text(c, '+' + (r.p[id] ?? 0), end - 8, y + 1, 18, T.ink, { w: 800, al: 'right' }); c.globalAlpha = 1; } }
    if (b > 0 && !r.rung) { r.rung = true; const v = r.p[g.id]; if (v > 7 * this.x) { chord(3, 6, .9); g.buzz('heavy'); g.fx.burst(X, Y, SLOT[g.id], 16, 280, 8); } else g.sfx(v ? 'done' : 'drop', { vol: .5 }); if (v) g.gain(v, end - 40, Y - 30, { size: 24 + Math.min(12, v) * 2 }); }
  }
}
export { LINES, posOf, yearAt, worth };
