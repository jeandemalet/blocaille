// La mise : on ne voit que le thème, on pose une carte, et seulement après vient la question.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { rng, sac, clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box, line } from '../core/mini.js';
import { QUIZ } from '../core/questions.js';

const N = 5, BET = 10, ASK = 14, SHOW = 4.8, GOOD = '#8DB52B', INK = '#16181D', PART = ['Rien', 'La moitié', 'Tout'];
/** Six thèmes différents, une question neuve dans chacun, les quatre réponses mélangées. */
const deal = seed => { const r = rng((seed ^ 0x51ed) >>> 0); return sac(seed, QUIZ, N + 1).map(th => { const e = sac(seed, th.l, 1, 40 + QUIZ.indexOf(th))[0], o = r.shuffle([0, 1, 2, 3]); return { th, q: e.q, o: o.map(k => e.o[k]), ok: o.indexOf(0) }; }); };
const TINT = { film: 6, note: 1, ballon: 7, globe: 5, sablier: 3, fiole: 2, coeur: 4, toque: 7, feuille: GOOD, livre: 2, lettres: 5, manette: 6, fusee: 2, palette: 4, cadeau: 1, ampoule: 3 }, tint = k => COL[TINT[k]] ?? TINT[k], over = k => [3, 4, GOOD].includes(TINT[k]) ? INK : '#fff';
const SHAPE = {
  film: 'M3 9H21V20H3ZM3 9L4 5L20 3L21 7M8 9L10 4.5M14 9L16 4', note: 'M9 18A3 2.5 0 1 1 9 17.9V5L20 3V16A3 2.5 0 1 1 20 15.9',
  ballon: 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3ZM12 8L15.8 10.8L14.3 15.2H9.7L8.2 10.8ZM12 8V3.2M15.8 10.8L20.4 9M14.3 15.2L17.2 19.2M9.7 15.2L6.8 19.2M8.2 10.8L3.6 9',
  globe: 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3ZM3 12H21M12 3C7 8 7 16 12 21M12 3C17 8 17 16 12 21', sablier: 'M6 3H18M6 21H18M7 3C7 9 11 10 11 12C11 14 7 15 7 21M17 3C17 9 13 10 13 12C13 14 17 15 17 21',
  fiole: 'M9 3H15M10 3V9L4.5 18.5C3.8 20 4.6 21 6 21H18C19.4 21 20.2 20 19.5 18.5L14 9V3M7 15H17', coeur: 'M12 20C4 14.5 3 11 3 8.5A4.5 4.5 0 0 1 12 7A4.5 4.5 0 0 1 21 8.5C21 11 20 14.5 12 20Z',
  toque: 'M7 14V20H17V14C20.5 14 21.5 8.5 17 8C16 4 8 4 7 8C2.5 8.5 3.5 14 7 14ZM7 17H17', feuille: 'M4 20C4 9 10 4 20 4C20 14 15 20 6 18M4 20C7 15 10 12 14 10',
  livre: 'M12 6C9.5 4 6 4 3 5V19C6 18 9.5 18 12 20C14.5 18 18 18 21 19V5C18 4 14.5 4 12 6ZM12 6V20', lettres: 'M2.5 18L7 6L11.5 18M4.2 14H9.8M20.5 10.5V18M20.5 14.3A3.3 3.6 0 1 1 20.5 14.2',
  manette: 'M7 8H17C20 8 22 17 20 18.5C18 20 16 16 14.5 16H9.5C8 16 6 20 4 18.5C2 17 4 8 7 8ZM8 10.5V13.5M6.5 12H9.5M15 11H15.01M17 13H17.01', fusee: 'M12 3C16 6 17 10 16 15H8C7 10 8 6 12 3ZM8 12L5 16V19L8.5 16M16 12L19 16V19L15.5 16M10.5 18V21M13.5 18V21M12 8.5A1.3 1.3 0 1 0 12 11.1A1.3 1.3 0 1 0 12 8.5',
  palette: 'M12 3A9 9 0 1 0 12 21C14.5 21 13.5 18.5 14 17C14.7 15 21 17 21 12A9 9 0 0 0 12 3ZM8 9H8.01M12 7H12.01M16 9H16.01M7 13.5H7.01', cadeau: 'M4 11H20V21H4ZM3 7H21V11H3ZM12 7V21M12 7C9 7 7 3 9.5 3C11.5 3 12 7 12 7C12 7 12.5 3 14.5 3C17 3 15 7 12 7', ampoule: 'M9 17C9 14 6 13 6 9A6 6 0 0 1 18 9C18 13 15 14 15 17ZM9.5 21H14.5',
}, PATHS = {};
const sketch = (c, k, x, y, z, col, w = 2) => { c.save(); c.translate(x, y); c.scale(z / 24, z / 24); c.translate(-12, -12); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(PATHS[k] ??= new Path2D(SHAPE[k])); c.restore(); };
/** Une carte à jouer : son nombre au milieu, son ombre dessous. */
const carte = (c, x, y, w, h, s, bg, ink, z = h * .46) => { box(c, x - w / 2, y - h / 2 + h * .05, w, h, w * .18, T.dark ? 'rgb(0 0 0 / .35)' : 'rgb(20 24 34 / .13)'); box(c, x - w / 2, y - h / 2, w, h, w * .18, bg); text(c, String(s), x, y + h * .02, z, ink, { w: 800, max: w - 6 }); };

export const mise = {
  id: 'mise', name: 'La mise', cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Tu ne vois que le thème. Pose ta carte, et seulement après vient la question.',
  how: 'Six thèmes, annoncés dès le départ. Avant chaque question, pose une de tes cartes, de un à cinq : chacune ne sert qu\'une fois, alors garde les grosses pour les thèmes que tu connais. Bonne réponse, tu gagnes ta carte, et elle compte double si tu es seul à trouver. À la dernière question, tu mises rien, la moitié ou tous tes points.',
  art: Q(2, 5, 12, 'B', 3) + Q(9, 2, 13, 'Y', 3) + L('M13.5 6.5L16 5V12.5', 'K', 2.4) + L('M5 22H19', 'R', 2.8),
  demo: [6.4, (c, t) => {
    const u = ease.back(clamp(t / .35, 0, 1)), ask = t > 2.5; if (!ask) { box(c, 50 - 17 * u, 24 - 17 * u, 34 * u, 34 * u, 8 * u, COL[5]); if (u > .6) sketch(c, 'globe', 50, 24, 25, '#fff'); text(c, 'Géographie', 50, 51, 10, T.ink, { w: 800 }); for (let i = 0; i < 5; i++) { const on = i === 4 && t > 1.3, k = on ? ease.out(clamp((t - 1.3) / .2, 0, 1)) : 0; carte(c, 14 + i * 18, 78 - k * 8, 15, 21, i + 1, on ? COL[2] : T.panel, on ? '#fff' : T.ink); } return; }
    text(c, 'Le plus grand océan ?', 50, 14, 8.6, T.ink, { w: 800, max: 92 }); const ok = t > 4.1; ['Atlantique', 'Pacifique', 'Indien', 'Arctique'].forEach((s, i) => { const y = 25 + i * 18, on = i === 1 && t > 3.3, a = ease.out(clamp((t - 2.6 - i * .06) / .2, 0, 1)); c.globalAlpha = a * (ok && i !== 1 ? .4 : 1); box(c, 7, y, 86, 15.5, 4.5, ok && i === 1 ? GOOD : on ? COL[2] : T.cell); text(c, s, 50, y + 8.4, 8, ok && i === 1 ? INK : on ? '#fff' : T.ink, { w: 800 }); c.globalAlpha = 1; }); const p = clamp((t - 4.3) / .9, 0, 1); if (p > 0 && p < 1) { c.globalAlpha = 1 - p * p; text(c, '+5', 80, 44 - p * 18, 16, COL[1], { w: 800 }); c.globalAlpha = 1; }
  }],
  server(s) {
    const R = deal(s.seed), hand = {}; let i = -1, step = '', bets = {}, ans = {}, end = 0, full = 0, base = {}; const live = () => s.alive(), left = id => hand[id] ??= new Set([1, 2, 3, 4, 5]), stake = (id, k) => [0, Math.ceil(base[id] / 2), base[id]][k];
    const next = () => {
      if (++i > N || !live().length) { step = ''; return s.end(.2); } step = 'bet'; bets = {}; ans = {}; full = 0; end = Math.max(s.now(), s.at) + BET * 1000 + (i ? 300 : 1200); if (i === N) for (const id of s.ids) base[id] = Math.max(3, s.score[id] ?? 0);
      s.all({ i, m: end, ...(i === N ? { z: base } : {}) });
    };
    const ask = () => { step = 'ask'; full = 0; const b = {}; for (const id of live()) { if (i < N) { const v = bets[id] ?? Math.min(...left(id)); left(id).delete(v); b[id] = v; } else b[id] = stake(id, bets[id] ?? 0); } bets = b; end = s.now() + ASK * 1000 + 900; s.all({ q: i, end, b }); };
    const show = () => {
      step = 'show'; const l = live(), won = l.filter(id => ans[id] === R[i].ok), p = {}, solo = won.length === 1 && l.length > 1; for (const id of l) { const v = bets[id] ?? 0, ok = won.includes(id); p[id] = i < N ? ok ? v * (solo ? 2 : 1) : 0 : ok ? v : -Math.min(v, s.score[id] ?? 0); }
      s.all({ r: i, a: ans, p, solo }); s.after(1.9, () => { for (const id in p) if (p[id]) s.add(+id, p[id]); }); s.after(SHOW, next);
    };
    return {
      init: next, lost(id) { delete bets[id]; delete ans[id]; },
      on(id, d) {
        if (d.i !== i || s.now() > end + 350) return; if (step === 'bet' && d.b !== undefined) { const v = d.b | 0; if (i < N ? !left(id).has(v) : v < 0 || v > 2) return; const was = bets[id] !== undefined; bets[id] = v; if (!was) s.all({ d: id }); full = 0; if (live().every(j => bets[j] !== undefined)) full = s.now(); }
        else if (step === 'ask' && d.a !== undefined) { const v = d.a | 0; if (v < 0 || v > 3 || ans[id] !== undefined) return; ans[id] = v; s.all({ d: id }); if (live().every(j => ans[j] !== undefined)) full = s.now(); }
      },
      tick() { if (step !== 'bet' && step !== 'ask') return; const n = s.now(), l = live(), a = step === 'bet' ? bets : ans; if (!full && l.length && l.every(j => a[j] !== undefined)) full = n; if (n > end + 350 || full && n > full + (step === 'bet' ? 1100 : 500)) step === 'bet' ? ask() : show(); },
    };
  },
  client: g => new Mise(g),
  bot(b) {
    const R = deal(b.seed), know = R.map(() => clamp(lerp(.34, .88, b.level) + (b.rng() - .5) * .6, .12, .97)), rank = know.slice(0, N).map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]).map(e => e[1]); let jobs = []; return {
      on(_, d) { const t = Math.max(b.now(), b.at); if (d.m) { const v = d.i < N ? rank.indexOf(d.i) + 1 : know[N] > .72 ? 2 : know[N] > .42 ? 1 : 0; jobs = [[t + 1200 + b.rng() * 3800, () => b.send({ i: d.i, b: v })]]; } if (d.q !== undefined) { const ok = R[d.q].ok, a = b.rng() < know[d.q] ? ok : (ok + 1 + Math.floor(b.rng() * 3)) % 4; jobs = [[t + 2600 + b.rng() * 6200, () => b.send({ i: d.q, a })]]; } },
      tick() { while (jobs[0] && b.now() > jobs[0][0]) jobs.shift()[1](); },
    };
  },
};
/** Un texte réparti sur autant de lignes qu'il faut, le plus gros possible. */
const wrap = (c, s, w, h, max) => { for (let z = max; z > 9; z -= 1) { c.font = `800 ${z}px Lexend, sans-serif`; const l = []; let a = ''; for (const m of s.replace(/ ([?!:;])/g, '\u00a0$1').split(' ')) { const b = a ? a + ' ' + m : m; if (a && c.measureText(b).width > w) { l.push(a); a = m; } else a = b; } l.push(a); if (l.length * z * 1.2 <= h && l.every(e => c.measureText(e).width <= w)) return { z, l }; } return { z: 9, l: [s] }; };

class Mise {
  constructor(g) { this.g = g; this.R = deal(g.seed); this.i = -1; this.step = ''; this.used = new Map(); this.done = new Map(); this.past = {}; this.hits = new Map(); }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  lay() {
    const A = this.g.area, land = this.land, M = 12, pw = land ? Math.min(A.w * .48, 420) : Math.min(A.w - M * 2, 440), ph = land ? Math.min(A.h - 16, 330) : clamp(A.h * .44, 190, 290), P = { x: land ? A.x + A.w - pw - M : A.x + (A.w - pw) / 2, y: land ? A.y + (A.h - ph) / 2 : A.y + A.h - ph - 8, w: pw, h: ph };
    const x = A.x + M, w = land ? A.w - pw - M * 3 : A.w - M * 2, y = A.y + 6, h = (land ? A.y + A.h - 10 : P.y - 12) - y, top = Math.min(44, w / 7), row = clamp(h * .17, 38, 54); return { P, strip: { x, y, w, h: top }, body: { x, y: y + top + 6, w, h: h - top - row - 30 }, bar: { x: x + w / 2 - Math.min(w, 300) / 2, y: y + h - row - 18, w: Math.min(w, 300) }, row: { x, y: y + h - row, w, h: row } };
  }
  cards() { const { P } = this.lay(), last = this.i === N, n = last ? 3 : N, gap = 9, w = Math.min(last ? 118 : 78, (P.w - gap * (n - 1)) / n), h = Math.min(w * (last ? 1.1 : 1.38), P.h * .8), x0 = P.x + (P.w - n * w - (n - 1) * gap) / 2, y = P.y + (P.h - h) / 2; return Array.from({ length: n }, (_, k) => ({ v: last ? k : k + 1, x: x0 + k * (w + gap), y, w, h })); }
  replies() { const { P } = this.lay(), gap = 8, h = Math.min(66, (P.h - gap * 3) / 4), y = P.y + (P.h - h * 4 - gap * 3) / 2; return [0, 1, 2, 3].map(k => ({ k, x: P.x, y: y + k * (h + gap), w: P.w, h })); }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now();
    if (d.m) { Object.assign(this, { i: d.i, step: 'bet', end: d.m, span: BET, bet: undefined, ans: undefined, bets: null, res: null, born: now, base: d.z }); this.done.clear(); g.side = d.i === N ? 'Dernière' : `${d.i + 1} sur ${N + 1}`; g.sfx('flag', { vol: .5 }); }
    else if (d.q !== undefined) { Object.assign(this, { i: d.q, step: 'ask', end: d.end, span: ASK, bets: d.b, ans: undefined, res: null, born: now }); this.done.clear(); if (d.q < N && d.b[g.id]) { this.used.set(d.b[g.id], d.q); this.bet = d.b[g.id]; } g.sfx('swish', { vol: .6 }); }
    else if (d.r !== undefined) { this.step = 'show'; this.res = { ...d, at: now }; this.past[d.r] = d.a[g.id] === this.R[d.r].ok; }
    else if (d.d !== undefined && !this.done.has(d.d)) { this.done.set(d.d, now); if (d.d !== g.id) g.sfx('tap', { vol: .3 }); }
  }
  get free() { const g = this.g; return g.plays && !g.outs.includes(g.id) && g.t() >= 0 && this.i >= 0; }
  play(v) { const g = this.g; if (!this.free || this.step !== 'bet' || this.used.has(v) && this.i < N || this.bet === v) return; this.bet = v; this.hits.set('c' + v, performance.now()); g.send({ i: this.i, b: v }); g.sfx('place', { vol: .6, rate: .9 + v * .06 }); g.buzz('click'); }
  reply(k) { const g = this.g; if (!this.free || this.step !== 'ask' || this.ans !== undefined || performance.now() - this.born < 350) return; this.ans = k; this.hits.set('r' + k, performance.now()); g.send({ i: this.i, a: k }); g.sfx('pick', { vol: .6 }); g.buzz('click'); }
  down(p) { if (this.step === 'bet') { const b = this.cards().find(b => inRect(p, b, 4)); if (b) this.play(b.v); } else if (this.step === 'ask') { const b = this.replies().find(b => inRect(p, b, 3)); if (b) this.reply(b.k); } }
  key(e) { const n = +e.key; if (!(n > 0)) return; if (this.step === 'bet') { if (n <= (this.i === N ? 3 : N)) this.play(this.i === N ? n - 1 : n); } else if (n < 5) this.reply(n - 1); }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(); if (this.i < 0) return; const Z = this.lay(), { th, q, o, ok } = this.R[this.i], left = (this.end - g.now()) / 1000, e = (now - this.born) / 1000, r = this.res, since = r ? (now - r.at) / 1000 : 0;
    if (this.pilot && t > .5 && e > 2.2) { if (this.step === 'bet' && this.bet === undefined) this.play(this.i === N ? 1 : [3, 5, 1, 4, 2][this.i]); if (this.step === 'ask' && this.ans === undefined && e > 3.5) this.reply(this.i === 2 ? (ok + 1) % 4 : ok); }
    // Les six thèmes de la partie, celui d'en ce moment en avant
    { const { x, y, w, h } = Z.strip, s = Math.min(h - 6, (w - 5 * 8) / 6), x0 = x + (w - s * 6 - 40) / 2; this.R.forEach((R, k) => { const on = k === this.i, was = k < this.i || on && r && since > 1, X = x0 + k * (s + 8), z = on ? 1.1 : 1, S = s * z, col = tint(R.th.icon); c.globalAlpha = k < this.i ? .5 : 1; box(c, X + (s - S) / 2, y + (h - S) / 2, S, S, S * .26, on ? col : T.cell); sketch(c, R.th.icon, X + s / 2, y + h / 2, S * .62, on ? over(R.th.icon) : T.ink, 2.2); c.globalAlpha = 1; if (was && this.past[k] !== undefined) { const cx = X + s - 2, cy = y + (h - s) / 2 + 2; box(c, cx - 7, cy - 7, 14, 14, 7, this.past[k] ? GOOD : COL[1]); if (this.past[k]) line(c, INK, 2, [cx - 3, cy], [cx - .8, cy + 2.4], [cx + 3.2, cy - 2.6]); else { line(c, '#fff', 2, [cx - 2.4, cy - 2.4], [cx + 2.4, cy + 2.4]); line(c, '#fff', 2, [cx - 2.4, cy + 2.4], [cx + 2.4, cy - 2.4]); } } }); }
    const B = Z.body, cx = B.x + B.w / 2, u = ease.back(clamp(e / .35, 0, 1));
    if (this.step === 'bet') { const s = Math.min(B.h * .5, B.w * .4, 128) * u, last = this.i === N, name = clamp(B.h * .15, 18, 34), cy = B.y + B.h / 2 - name * (last ? 1 : .55); box(c, cx - s / 2, cy - s / 2, s, s, s * .24, tint(th.icon)); if (u > .3) sketch(c, th.icon, cx, cy, s * .66, over(th.icon), 1.8); text(c, th.name, cx, cy + s / 2 + name * .95, name, T.ink, { w: 800, max: B.w - 10 }); if (last) text(c, 'Combien tu mises ?', cx, cy + s / 2 + name * 1.95, name * .62, T.sub, { w: 700, max: B.w - 10 }); }
    else { const { z, l } = wrap(c, q, B.w - 8, B.h, this.land ? 27 : 30), v = ease.out(clamp(e / .28, 0, 1)); c.save(); c.globalAlpha = v; l.forEach((s, k) => text(c, s, cx + (1 - v) * 26, B.y + B.h / 2 + (k - (l.length - 1) / 2) * z * 1.2, z, T.ink, { w: 800 })); c.restore(); }
    if (!r) { const { x, y, w } = Z.bar, k = clamp(left / this.span, 0, 1), sec = Math.ceil(left); box(c, x, y, w, 8, 4, T.cell); if (k > .02) box(c, x, y, Math.max(8, w * k), 8, 4, left < 4 ? COL[1] : T.ink); if (sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 5 && g.live()) g.sfx('tick', { vol: .5 }); } }
    this.players(c, Z.row, now, e, since); this.step === 'bet' ? this.hand(c, now, e) : this.board(c, o, ok, now, e, since);
    if (r && since > .9 && !r.rung) { r.rung = true; const p = r.p[g.id] ?? 0; if (p > 0) { chord(3, p > 7 ? 8 : 5, .9); g.buzz('heavy'); } else g.sfx(p < 0 ? 'bad' : 'drop', { vol: .5 }); }
  }
  /** Chacun et sa mise : cachée tant que tous n'ont pas posé, retournée avec la question. */
  players(c, z, now, e, since) {
    const g = this.g, ids = g.ids.filter(i => !g.outs.includes(i)), w = Math.min(104, z.w / ids.length), x0 = z.x + (z.w - w * ids.length) / 2, S = Math.min(26, z.h * .56, w * .34), H = Math.min(z.h - 4, 42), W = Math.min(w - S - 14, 46), Y = z.y + z.h / 2, r = this.res;
    ids.forEach((id, k) => { const X = x0 + k * w + (w - S - W - 5) / 2, at = this.done.get(id), pop = at ? 1 + .25 * Math.max(0, 1 - (now - at) / 200) : 1, b = this.bets?.[id], ask = this.step !== 'bet', f = ask ? clamp((e - .15 - k * .07) / .28, 0, 1) : 0, flip = Math.abs(Math.cos(f * Math.PI)), face = f > .5, p = r && since > 1 ? r.p[id] : undefined; block(c, X + S / 2 - S * pop / 2, Y - S * pop / 2, S * pop, SLOT[id], 1, !ask && !at || this.step === 'ask' && !at ? .4 : 1);
      if (!ask && !at) { c.strokeStyle = T.line; c.lineWidth = 2; c.setLineDash([4, 4]); rrect(c, X + S + 6, Y - H / 2 + 1, W - 2, H - 2, 8); c.stroke(); c.setLineDash([]); return; } if (b === undefined && ask) return;
      c.save(); c.translate(X + S + 5 + W / 2, Y); c.scale(Math.max(.05, ask ? flip : pop), 1); const won = p > 0, bad = p !== undefined && !won; carte(c, 0, 0, W, H, face ? p !== undefined ? (p > 0 ? '+' : p < 0 ? '\u2212' : '') + Math.abs(p) : b : '', !face ? g.color(id) : won ? GOOD : bad ? T.cell : T.panel, won ? INK : bad ? T.sub : T.ink, Math.min(20, W * .48)); c.restore(); });
    if (r?.solo && since > 1.3) { const id = ids.find(i => r.p[i] > 0); if (id !== undefined) { const u = ease.back(clamp((since - 1.3) / .3, 0, 1)), s = (id === g.id ? 'Toi seul' : g.name(id) + ' seul') + ' : double', { x, y, w } = this.lay().bar; c.save(); c.translate(x + w / 2, y + 3); c.scale(u, u); text(c, s, 0, 0, 17, T.ink, { w: 800, max: w + 40 }); c.restore(); } }
  }
  hand(c, now, e) {
    const g = this.g; if (!g.plays) return; const last = this.i === N, mine = this.base?.[g.id] ?? 0; this.cards().forEach((b, k) => {
      const X = b.x + b.w / 2, Y = b.y + b.h / 2, gone = !last && this.used.has(b.v), on = this.bet === b.v && !gone, u = ease.out(clamp((e - .1 - k * .05) / .25, 0, 1)); if (gone) { c.strokeStyle = T.line; c.lineWidth = 2; c.setLineDash([5, 5]); rrect(c, b.x + 1, b.y + 1, b.w - 2, b.h - 2, b.w * .18); c.stroke(); c.setLineDash([]); return; }
      const hit = this.hits.get('c' + b.v) ?? -1e6, up = on ? 14 * ease.back(clamp((now - hit) / 200, 0, 1)) : 0, bg = on ? g.color(g.id) : T.panel, ink = on ? onColor(g.id) : T.ink; c.globalAlpha = u * (this.bet !== undefined && !on ? .6 : 1); const y = Y + (1 - u) * 40 - up; if (last) { const v = [0, Math.ceil(mine / 2), mine][b.v]; carte(c, X, y, b.w, b.h, '', bg, ink); text(c, String(v), X, y - b.h * .1, Math.min(46, b.h * .4), ink, { w: 800, max: b.w - 12 }); text(c, PART[b.v], X, y + b.h * .28, Math.min(17, b.w * .16), ink, { w: 700, max: b.w - 12 }); } else carte(c, X, y, b.w, b.h, b.v, bg, ink); c.globalAlpha = 1;
    });
  }
  board(c, o, ok, now, e, since) {
    const g = this.g, r = this.res, open = r && since > .9; this.replies().forEach(({ k, x, y, w, h }) => {
      const u = ease.out(clamp((e - .3 - k * .07) / .25, 0, 1)), mine = this.ans === k, good = open && k === ok, hit = this.hits.get('r' + k) ?? -1e6, z = 1 - .03 * Math.max(0, 1 - (now - hit) / 140) + (good ? .03 * Math.max(0, 1 - (since - .9) / .3) : 0), bg = good ? GOOD : mine ? g.color(g.id) : T.panel, ink = good ? INK : mine ? onColor(g.id) : T.ink; if (u <= 0) return;
      const who = r ? g.ids.filter(i => r.a[i] === k) : [], S = Math.min(22, h * .42), room = who.length * (S + 4); c.save(); c.globalAlpha = u * (open && !good ? .45 : this.ans !== undefined && !mine && !r ? .7 : 1); c.translate(x + w / 2 + (1 - u) * 30, y + h / 2); c.scale(z, z); box(c, -w / 2, -h / 2, w, h, 15, bg); const l = wrap(c, o[k], w - 28 - room, h - 8, Math.min(22, h * .42)); l.l.forEach((s, j) => text(c, s, -room / 2, (j - (l.l.length - 1) / 2) * l.z * 1.15 + 1, l.z, ink, { w: 700 }));
      who.forEach((id, j) => { const v = ease.back(clamp((since - .1 - j * .06) / .25, 0, 1)), X = w / 2 - 10 - S - j * (S + 4); if (v <= 0) return; box(c, X - 2, -S / 2 - 2, S + 4, S + 4, 7, T.panel); block(c, X + S * (1 - v) / 2, -S * v / 2, S * v, SLOT[id]); }); c.restore();
    });
  }
}
