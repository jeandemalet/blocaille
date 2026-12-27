// Le mot le plus long : neuf lettres, les mêmes pour tous, et une pile qui monte d'un bloc par lettre. On ne montre les mots qu'à la fin.
import { T, COL, SLOT, onColor, block, shade, text } from '../core/theme.js';
import { clamp, lerp, ease, inRect, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, line } from '../core/mini.js';
import { q as Q } from '../core/art.js';
import { typed } from '../core/clavier.js';
import * as lex from '../core/lexique.js';
import { known } from './petitbac.js';

const N = 9, ROUNDS = 3, SECS = 42, SHOW = 6.2, BONUS = 5, GOLD = 3, ALONE = 4, DRIP = 4000, FILL = 'AEIOULNRSTDCMPE';
/** Neuf lettres dont on est sûr qu'elles cachent au moins un long mot de tous les jours. */
const pull = (rng, past) => { const w = rng.pick(known().filter(w => w.length >= N - 1 && w.length <= N && !past.includes(w) && lex.has(w))); past.push(w); const a = [...w]; while (a.length < N) a.push(rng.pick([...FILL])); let s; for (let k = 0; k < 20 && (!s || s.includes(w)); k++) s = rng.shuffle([...a]).join(''); return s; };
/** Ce que chaque manche a de particulier : une lettre dorée, des lettres au compte-gouttes, un bonus au mot que personne d'autre n'a. */
const kinds = seed => sac(seed, ['or', 'goutte', 'seul', ''], ROUNDS, 5), SAY = { or: `La lettre dorée vaut ${GOLD} points de plus`, goutte: 'Les lettres arrivent une par une', seul: `Un mot que toi seul as trouvé : ${ALONE} points de plus` };
const got = (t0, now, k) => k === 'goutte' ? clamp(5 + Math.floor((now - t0) / DRIP), 5, N) : N, worth = (w, gold) => w.length + (gold && w.includes(gold) ? GOLD : 0);
/** Peut-on écrire w avec ces lettres ? */
const fits = (w, l) => { const a = [...l]; return [...w].every(c => { const i = a.indexOf(c); if (i < 0) return false; a.splice(i, 1); return true; }); };
/** Une lettre sur sa tuile. */
export function tile(c, x, y, z, l, { col = T.panel, ink = T.ink, lift = .07, size = .56 } = {}) { const d = z * lift, r = z * .17; box(c, x, y + d, z, z - d, r, T.dark && col === T.panel ? '#0C0E11' : shade(col, -.2)); box(c, x, y, z, z - d, r, col); if (l) text(c, l, x + z / 2, y + (z - d) / 2 + z * .03, z * (l.length > 1 ? size * .78 : size), ink, { w: 800 }); }

export const pluslong = {
  id: 'pluslong', name: 'Le mot le plus long', cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Neuf lettres pour tout le monde. Trouve le mot le plus long.',
  how: 'Les mêmes neuf lettres s\'affichent chez tout le monde. Touche-les pour écrire un mot, autant de fois que tu veux : on garde ton plus long. Les piles montrent combien de lettres chacun a trouvées, mais pas son mot. Une lettre vaut un point, et le premier à atteindre la plus grande longueur en gagne cinq de plus. Selon la manche, une lettre est dorée, les lettres tombent au compte-gouttes, ou un mot que personne d\'autre n\'a rapporte davantage. La dernière compte double.',
  art: Q(1.2, 16.2, 6.6, 'R', 1.4) + Q(8.7, 16.2, 6.6, 'B', 1.4) + Q(16.2, 16.2, 6.6, 'Y', 1.4) + Q(1.2, 8.7, 6.6, 'R', 1.4) + Q(8.7, 8.7, 6.6, 'B', 1.4) + Q(1.2, 1.2, 6.6, 'R', 1.4),
  server(s) {
    let r = -1, L = '', max = 0, end = 0, on = false, best = {}, lead = null, going = false, gold = '', t0 = 0; const past = [], K = kinds(s.seed);
    const begin = () => { if (++r >= ROUNDS || !s.alive().length) return s.end(.2); L = pull(s.rng, past); max = lex.best(L, 1)[0].length; best = {}; lead = null; on = true; t0 = Math.max(s.now(), s.at); end = t0 + SECS * 1000;
      gold = K[r] === 'or' ? s.rng.pick([...L].filter(c => !'AEIOU'.includes(c)).concat([...L]).slice(0, 4)) : ''; if (K[r] === 'goutte') for (let k = 0; k < 40 && !(lex.best(L.slice(0, 5), 1)[0]?.length > 3); k++) L = s.rng.shuffle([...L]).join('');
      s.all({ r, l: L, end, t0, ...(gold ? { gold } : {}) }); };
    const show = () => { on = false; const p = {}; const mul = r === ROUNDS - 1 ? 2 : 1; for (const i of s.ids) if (best[i]) p[i] = (worth(best[i], gold) + (i === lead ? BONUS : 0) + (K[r] === 'seul' && s.ids.every(j => j === i || best[j] !== best[i]) ? ALONE : 0)) * mul; s.all({ w: best, p, top: lex.best(L, 2) }); s.after(1.6, () => { for (const i in p) s.add(+i, p[i]); }); s.after(SHOW, begin); };
    return {
      init: () => { going = true; }, tick() { if (going && lex.ready()) { going = false; begin(); } if (on && s.now() > end + 250) show(); },
      on(id, d) { if (!on || d.r !== r || typeof d.w !== 'string' || !s.alive().includes(id)) return; const w = lex.plain(d.w); if (w.length < 2 || worth(w, gold) <= (best[id] ? worth(best[id], gold) : 0) || !fits(w, L.slice(0, got(t0, s.now() + 300, K[r]))) || !lex.has(w)) return; if (lead === null || worth(w, gold) > worth(best[lead], gold)) lead = id; best[id] = w; if (w.length === max) end = Math.min(end, s.now() + 7000); s.all({ b: [id, w.length], end, lead, full: w.length === max ? 1 : 0 }); },
    };
  },
  client: g => new Longest(g),
  bot(b) {
    let r = -1, l = [], at = 1e15, n = 0, cap = 0, L = '', t0 = 0; const K = kinds(b.seed), next = k => b.now() + lerp(9500, 5200, b.level) * (.5 + b.rng()) * (1 + k * .12); return {
      on(f, d) { if (f !== -1) return; if (d.r !== undefined) { r = d.r; L = d.l; t0 = d.t0; l = lex.every(d.l, 3); n = 0; cap = Math.round(lerp(5, 7.6, b.level) + b.rng() * 1.6 - .5); at = Math.max(b.now(), b.at) + 3500 + b.rng() * 6000; } if (d.w) at = 1e15; },
      tick() { if (b.now() < at) return; const have = L.slice(0, got(t0, b.now(), K[r])), can = have.length < N ? l.filter(w => fits(w, have)) : l, max = can.at(-1)?.length ?? 0, want = Math.min(cap, max, n ? n + 1 : 4 + b.rng.int(2)); if (want <= n) { at = have.length < N ? b.now() + 1500 : 1e15; return; } const k = can.filter(w => w.length === want); at = next(want); n = want; if (k.length) b.send({ r, w: b.rng.pick(k) }); },
    };
  },
};
class Longest {
  constructor(g) { this.g = g; this.r = -1; this.n = {}; this.t = {}; this.w = null; this.pick = []; this.pos = []; this.bt = {}; this.home = [...Array(N).keys()]; this.K = kinds(g.seed); this.gold = ''; }
  get have() { return got(this.t0 ?? 0, this.g.now(), this.K[this.r]); }
  get writing() { return this.r >= 0 && !this.w && this.g.plays && this.g.t() > 0; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now();
    if (d.r !== undefined) { Object.assign(this, { r: d.r, l: d.l, end: d.end, t0: d.t0, gold: d.gold ?? '', had: 5, fell: {}, n: {}, w: null, p: null, pick: [], born: now, lead: null, mine: '', note: null, want: null, seen: -1, home: [...Array(N).keys()] }); this.pos = []; g.side = d.r === ROUNDS - 1 ? 'Compte double' : `${d.r + 1} sur ${ROUNDS}`; g.sfx('swish', { vol: .6 }); }
    if (d.b) { const [id, n] = d.b, me = id === g.id, over = this.lead !== d.lead; this.n[id] = n; this.end = d.end; this.lead = d.lead; this.t[id] = now; if (me) { chord(clamp(n - 3, 0, 6), 3, .7); g.buzz('heavy'); } else { g.note(n, { vol: .3 }); if (over) g.buzz('tick'); } if (d.full) { if (!me) g.sfx('warn', { vol: .6 }); this.note = { s: me ? 'Impossible de faire mieux' : `${g.name(id)} a trouvé le plus long`, t: now + 900 }; } }
    if (d.w) { this.w = d.w; this.p = d.p; this.top = d.top; this.wt = now; this.pick = []; this.paid = false; this.seen = -1; g.sfx('done', { vol: .5 }); }
  }
  get cur() { return this.pick.map(i => this.l[i]).join(''); }
  layout() {
    const g = this.g, A = g.area, land = A.w > A.h * 1.1, w = land ? Math.min(A.w * .52, 480) : Math.min(A.w - 20, 440), cols = land ? 5 : 3, rows = land ? 2 : 3, bh = clamp(A.h * .075, 44, 56), H = land ? A.h - 24 : A.h * .62, wz = Math.min(46, w / N), q = Math.min(w / cols, (H - bh - wz - 30) / rows, 92), h = wz + 14 + q * rows + 12 + bh, x = land ? A.x + A.w - w - 14 : A.x + (A.w - w) / 2, y = land ? A.y + (A.h - h) / 2 + 6 : A.y + A.h - h - 6;
    this.P = { x, y, w, wz, q, cols, gx: x + (w - q * cols) / 2, gy: y + wz + 14, z: q - 8 }; const bw = Math.min(w, 420), bx = x + (w - bw) / 2, by = y + h - bh; this.b = [{ k: '<', x: bx, y: by, w: bw * .2, h: bh }, { k: '~', x: bx + bw * .2 + 8, y: by, w: bw * .2, h: bh }, { k: '>', x: bx + bw * .4 + 16, y: by, w: bw * .6 - 16, h: bh }];
    this.C = land ? { x: A.x + 8, y: A.y + 30, w: x - A.x - 22, h: A.h - 36 } : { x: A.x + 10, y: A.y + 30, w: A.w - 20, h: y - A.y - 48 }; this.pos = []; this.A = { ...A, land };
  }
  /** La k-ième place du tas ; la dernière ligne est centrée. */
  slot(k) { const P = this.P, row = k / P.cols | 0, n = row === (N / P.cols | 0) ? N % P.cols : P.cols; return { x: P.gx + (P.cols - n) * P.q / 2 + (k % P.cols) * P.q + 4, y: P.gy + row * P.q + 4, z: P.z }; }
  /** Où va la tuile i : dans le mot, ou à sa place dans le tas. */
  goal(i) { const P = this.P, k = this.pick.indexOf(i); return k < 0 ? this.slot(this.home.indexOf(i)) : { x: P.x + (P.w - P.wz * this.pick.length) / 2 + k * P.wz + 1.5, y: P.y, z: P.wz - 3 }; }
  take(i) { const g = this.g; if (this.pick.includes(i)) return; this.pick.push(i); this.pt = performance.now(); g.note(this.pick.length - 1, { vol: .4 }); g.sfx('tap', { vol: .4 }); g.buzz('tick'); }
  act(k) {
    const g = this.g, now = performance.now(), b = this.b?.find(b => b.k === k); if (b) b.t = now; if (k === '<') { if (this.pick.length) { this.pick.pop(); g.sfx('tap', { vol: .4, rate: .8 }); g.buzz('tick'); } return; }
    if (k === '~') { this.home = g.rng.shuffle([...this.home]); g.sfx('swish', { vol: .5 }); g.buzz('tick'); return; }
    const w = this.cur, best = this.mine ? worth(this.mine, this.gold) : 0; if (w.length < 2) return; if (!lex.has(w)) { this.note = { s: 'Pas dans le dictionnaire', t: now, bad: true }; this.shake = now; g.sfx('bad', { vol: .5 }); g.buzz('twice'); return; }
    if (worth(w, this.gold) <= best) { this.note = { s: this.gold ? 'Tu as déjà mieux' : `Tu as déjà ${best} lettres`, t: now, bad: true }; this.shake = now; g.sfx('drop', { vol: .5 }); g.buzz('click'); return; } this.mine = w; this.pick = []; g.send({ r: this.r, w }); g.sfx('place', { vol: .6 });
  }
  down(p) {
    if (!this.writing || !this.P) return; const b = this.b.find(b => inRect(p, b, 4)); if (b) return this.act(b.k);
    for (let i = 0; i < this.have; i++) { const t = this.goal(i); if (!inRect(p, { x: t.x, y: t.y, w: t.z, h: t.z }, 3)) continue; const k = this.pick.indexOf(i); if (k < 0) this.take(i); else { this.pick.splice(k, 1); this.g.sfx('tap', { vol: .4, rate: .8 }); this.g.buzz('tick'); } return; }
  }
  key(e) { if (!this.writing) return; if (e.key === ' ') return this.act('~'); const k = typed(e); if (k === '<' || k === '>') return this.act(k); const i = this.home.find(i => this.l[i] === k && i < this.have && !this.pick.includes(i)); if (k && i !== undefined) this.take(i); }
  draw(c, dt) {
    const g = this.g, now = performance.now(); if (!this.P) this.layout(); if (this.r < 0) return; if (this.w) return this.reveal(c, now); const P = this.P, C = this.C, left = (this.end - g.now()) / 1000;
    if (this.pilot && this.writing && g.live() && now > (this.pn ?? 0)) { this.pn = now + 330; if (!this.want) { const n = this.mine.length; this.want = lex.every(this.l.slice(0, this.have), 3).find(w => w.length > n) ?? ''; } if (this.want && this.pick.length < this.want.length) this.take(this.home.find(i => i < this.have && this.l[i] === this.want[this.pick.length] && !this.pick.includes(i))); else if (this.want) { this.act('>'); this.want = null; this.pn = now + 2600; } }
    this.piles(c, now, dt); const sec = Math.max(0, Math.ceil(left)), low = left < 8, bw = Math.min(300, C.w - 60), bx = C.x + (C.w - bw) / 2 - 16, by = C.y - 22; if (sec !== this.sec) { this.sec = sec; if (low && g.live() && sec) g.sfx('tick', { vol: .5 }); } box(c, bx, by, bw, 7, 3.5, T.cell); box(c, bx, by, Math.max(7, bw * clamp(left / SECS, 0, 1)), 7, 3.5, low ? COL[1] : T.ink); text(c, String(Math.min(sec, SECS)), bx + bw + 10, by + 4, 18, low ? COL[1] : T.ink, { w: 800, al: 'left' });
    if (!g.plays) return; const sh = Math.sin((now - (this.shake ?? 0)) / 22) * 6 * clamp(1 - (now - (this.shake ?? 0)) / 260, 0, 1), w = this.cur, ok = w.length > 1 && lex.has(w), N_ = this.note, note = N_ && now - N_.t < 1500 && !(N_.bad && (this.pt ?? 0) > N_.t) ? N_ : null; box(c, P.x - 4, P.y - 5, P.w + 8, P.wz + 7, 12, T.cell); if (note && this.pick.length) text(c, note.s, P.x + P.w / 2, P.y - 16, 14, note.bad ? COL[1] : T.ink, { w: 700, max: P.w }); else if (!this.pick.length) text(c, note?.s ?? (this.mine ? `${this.mine}, ${this.mine.length} lettres` : SAY[this.K[this.r]] ?? 'Touche les lettres'), P.x + P.w / 2, P.y + P.wz / 2 - 1, 17, note ? T.ink : T.sub, { w: 700, max: P.w - 20 });
    const have = this.have; while (this.had < have) { this.fell[this.had++] = now; g.sfx('pop', { vol: .6 }); g.buzz('tick'); }
    for (let k = 0; k < N; k++) { const s = this.slot(k); box(c, s.x, s.y, s.z, s.z, s.z * .17, T.cell); }
    for (let i = 0; i < N; i++) { const G = this.goal(i), p = this.pos[i] ??= { ...G }, f = 1 - Math.exp(-dt * 24), u = i >= have ? 0 : ease.back(clamp((now - (this.fell[i] ?? this.born + 200 + i * 60)) / 280, 0, 1)), on = this.pick.includes(i), au = this.gold && this.l[i] === this.gold; p.x = lerp(p.x, G.x, f); p.y = lerp(p.y, G.y, f); p.z = lerp(p.z, G.z, f); if (u <= .02) continue; const z = p.z * u; tile(c, p.x + (p.z - z) / 2 + (on ? sh : 0), p.y + (p.z - z) / 2, z, this.l[i], on && ok && !au ? { col: g.color(g.id), ink: onColor(g.id) } : au ? { col: COL[3], ink: '#16181D' } : undefined); }
    for (const b of this.b) { const go = b.k === '>', full = go && ok && worth(w, this.gold) > (this.mine ? worth(this.mine, this.gold) : 0), d = clamp(1 - (now - (b.t ?? 0)) / 130, 0, 1) * 3, X = b.x + b.w / 2, Y = b.y + b.h / 2 + d, ink = full ? '#fff' : T.ink; box(c, b.x, b.y + d, b.w, b.h, 12, full ? COL[1] : T.panel); if (go) text(c, 'Valider', X, Y + 1, 19, w ? ink : T.sub, { w: 800 }); else if (b.k === '<') line(c, ink, 3, [X + 11, Y], [X - 11, Y], [X - 3, Y - 7], [X - 11, Y], [X - 3, Y + 7]); else { line(c, ink, 3, [X - 12, Y - 5], [X - 5, Y - 5], [X + 5, Y + 5], [X + 12, Y + 5]); line(c, ink, 3, [X - 12, Y + 5], [X - 5, Y + 5], [X + 5, Y - 5], [X + 12, Y - 5]); for (const s of [-5, 5]) line(c, ink, 3, [X + 8, Y + s - 4], [X + 12, Y + s], [X + 8, Y + s + 4]); } }
  }
  /** Une pile par joueur : un bloc par lettre. */
  piles(c, now, dt) {
    const g = this.g, C = this.C, n = g.ids.length, w = Math.min(C.w / n, 92), x0 = C.x + (C.w - w * n) / 2, q = Math.min(w - 10, (C.h - 60) / N), base = C.y + C.h - 22; g.ids.forEach((id, i) => {
      const x = x0 + (i + .5) * w, v = this.n[id] ?? 0; this.bt[id] = v ? Math.min(v, lerp(this.bt[id] ?? 0, v + .3, Math.min(1, dt * 9))) : 0; const f = this.bt[id]; box(c, x - q / 2, base - q * N, q, q * N, q * .2, T.cell); for (let k = 0; k < Math.ceil(f); k++) { const d = clamp(f - k, 0, 1); c.globalAlpha = Math.min(1, d * 2); block(c, x - q / 2 + 1, base - (k + 1) * q + 1 - (1 - d) * 26, q - 2, SLOT[id]); } c.globalAlpha = 1;
      if (v) { const y = base - q * f - 13, s = 1 + clamp(1 - (now - (this.t[id] ?? 0)) / 260, 0, 1) * .4; if (id === this.lead) { const Y = y - 18 + Math.sin(now / 260) * 1.5; c.fillStyle = COL[3]; c.beginPath(); [[-10, 5], [-11, -6], [-5, -1], [0, -9], [5, -1], [11, -6], [10, 5]].forEach(([a, b]) => c.lineTo(x + a, Y + b)); c.fill(); } text(c, String(v), x, y, 20 * s, T.ink, { w: 800 }); } text(c, id === g.id ? 'Toi' : g.name(id), x, base + 13, 13, id === g.id ? T.ink : T.sub, { w: 700, max: w - 4 });
    });
  }
  /** Les mots de chacun, du moins long au plus long, puis ce qu'on pouvait trouver. */
  reveal(c, now) {
    const g = this.g, A = this.A, e = now - this.wt, l = [...g.ids].sort((a, b) => (this.p[b] ?? 0) - (this.p[a] ?? 0)), n = l.length, two = A.land && n > 2, C = two ? 2 : 1, R = Math.ceil(n / C), W = Math.min(A.w - 20, two ? 760 : 460), w = (W - (C - 1) * 14) / C, h = Math.min(70, (A.h - 108) / R), y0 = A.y + Math.max(8, (A.h - 108 - h * R) * .35), step = Math.floor((e - 150) / 170);
    if (step > this.seen && step < n) { this.seen = step; g.sfx('pick', { vol: .35, rate: 1 + step * .08 }); }
    l.forEach((id, i) => { const o = n - 1 - i, u = ease.out(clamp((e - 150 - o * 170) / 300, 0, 1)), x = A.x + (A.w - W) / 2 + (i / R | 0) * (w + 14), y = y0 + (i % R) * h, m = y + (h - 7) / 2, W_ = this.w[id] ?? '', s = Math.min(30, h - 18), z = Math.min(h - 18, 38, (w - s - 80) / N); if (u <= 0) return; c.globalAlpha = u; box(c, x, y, w, h - 7, 14, id === g.id ? T.panel : T.cell); block(c, x + 9, m - s / 2, s, SLOT[id]); if (W_) [...W_].forEach((k, j) => { const v = ease.back(clamp((e - 300 - o * 170 - j * 45) / 220, 0, 1)); if (v > .02) tile(c, x + s + 20 + j * z + (z - z * v) / 2, m - z * v / 2 + 1, (z - 2) * v, k, k === this.gold ? { col: COL[3], ink: '#16181D' } : { col: g.color(id), ink: onColor(id) }); }); else text(c, 'Aucun mot', x + s + 22, m + 1, 16, T.sub, { w: 700, al: 'left' }); if (this.p[id]) text(c, '+' + this.p[id], x + w - 12, m + 1, 21, T.ink, { w: 800, al: 'right' }); c.globalAlpha = 1; });
    const v = ease.out(clamp((e - 500 - n * 170) / 350, 0, 1)), Y = y0 + R * h + 22; if (v > 0) { c.globalAlpha = v; const x = A.x + A.w / 2, z = Math.min(40, (A.w - 40) / N), [a, b] = this.top; text(c, 'On pouvait trouver', x, Y, 15, T.sub, { w: 700 }); [...a].forEach((k, j) => tile(c, x - z * a.length / 2 + j * z + 1.5, Y + 15, z - 3, k)); if (b && Y + z + 36 < A.y + A.h) text(c, `ou ${b}`, x, Y + z + 28, 16, T.sub, { w: 700 }); c.globalAlpha = 1; }
    if (e > 1600 && !this.paid) { this.paid = true; if (this.p[g.id]) { chord(this.lead === g.id ? 5 : 2, 4, .8); g.buzz('heavy'); } }
  }
}
pluslong.demo = [6.8, (c, t) => {
  const L = 'TAMESIONC', at = [2, 1, 5, 4, 6, 7], n = clamp(Math.floor((t - .7) / .42), 0, 6), ok = t > 3.9, z = 15.5;
  box(c, 6, 28.5, 88, 14, 3.6, T.cell); for (let i = 0; i < 9; i++) box(c, 25 + (i % 3) * 17, 46 + (i / 3 | 0) * 17, z, z, 2.6, T.cell);
  for (let i = 0; i < 9; i++) { const k = at.indexOf(i), u = k >= 0 && k < n ? ease.out(clamp((t - .7 - (k + 1) * .42) / .2, 0, 1)) : 0; tile(c, lerp(25 + (i % 3) * 17, 50 - n * 6.6 + k * 13.2, u), lerp(46 + (i / 3 | 0) * 17, 29.5, u), lerp(z, 12, u), L[i], u && n === 6 ? { col: COL[1], ink: '#fff' } : undefined); }
  const a = ok ? clamp(Math.floor((t - 3.9) / .09), 0, 6) : 0, H = [a, t > 2 ? 4 : 0, t > 5 ? 5 : t > 1.4 ? 3 : 0]; H.forEach((h, i) => { for (let k = 0; k < 6; k++) box(c, 30 + i * 15, 22.5 - k * 4, 10, 3.6, .8, k < h ? COL[i + 1] : T.cell); });
}];
