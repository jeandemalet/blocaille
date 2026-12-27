// Écho : la même mélodie pour tous, à refaire de mémoire. Chaque tour a sa règle, et c'est le dernier du classement qui la choisit.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, inRect, sac } from '../core/util.js';
import { piano, cloche, sfx } from '../core/audio.js';
import { box, dot, line, now, since } from '../core/kit.js';
import { tip } from '../core/mini.js';
import { q as Q } from '../core/art.js';

const PADS = [1, 2, 3, 5, 6, 7], ROUNDS = 7, SIZE = [4, 5, 5, 6, 6, 7, 8], CHOOSE = 5;
/** Le timbre et la gamme changent à chaque partie. */
const VOX = [(n, v) => sfx('note', { rate: 2 ** (n / 12), vol: v }), (n, v) => piano(n, v), (n, v) => cloche(n, v)], SCALES = [[0, 2, 4, 7, 9, 12], [0, 3, 5, 7, 10, 12], [0, 1, 5, 7, 8, 12], [-5, 0, 4, 7, 12, 16], [0, 2, 3, 7, 9, 12]];
/** Les règles de tour : nom, explication, couleur, dessin. len : notes en plus ou en moins ; more : points de plus pour une mélodie entière. */
const swirl = (c, r, k, d) => { c.strokeStyle = k; c.lineWidth = r * .24; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-d * r * .8, r * .45); c.lineTo(-d * r * .8, -r * .1); c.quadraticCurveTo(-d * r * .8, -r * .5, -d * r * .4, -r * .5); c.lineTo(d * r * .7, -r * .5); c.moveTo(d * r * .3, -r * .9); c.lineTo(d * r * .75, -r * .5); c.lineTo(d * r * .3, -r * .1); c.stroke(); };
const four = (c, r, f) => { for (let i = 0; i < 4; i++) f(i, (i % 2 ? 1 : -1) * r * .48, (i > 1 ? 1 : -1) * r * .48, r * .84); }, sq = (c, x, y, s, k) => box(c, x - s / 2, y - s / 2, s, s, s * .22, k);
export const KINDS = {
  envers: { n: 'À l\'envers', t: 'De la dernière note à la première', col: 1, len: -1, i: (c, r, k) => swirl(c, r, k, -1) },
  bouge: { n: 'Ça bouge', t: 'Les touches changent de place avant ton tour', col: 5, len: -1, i: (c, r, k) => { for (const d of [-1, 1]) line(c, k, r * .22, [-d * r * .75, d * r * .42], [d * r * .75, d * r * .42], [d * r * .35, d * r * .85]); } },
  duo: { n: 'À deux doigts', t: 'Certaines notes vont par deux', col: 6, len: -1, i: (c, r, k) => { for (const d of [-1, 1]) { dot(c, d * r * .48, 0, r * .4, k); } } },
  noire: { n: 'La note noire', t: 'Elle sonne faux et devient noire : saute-la', col: 9, len: 0, i: (c, r, k) => { line(c, k, r * .26, [-r * .6, -r * .6], [r * .6, r * .6]); line(c, k, r * .26, [r * .6, -r * .6], [-r * .6, r * .6]); } },
  presto: { n: 'Presto', t: 'Deux fois plus vite, et cinq points de plus', col: 7, len: 0, more: 5, i: (c, r, k) => { for (const d of [-.6, .1]) line(c, k, r * .24, [d * r, -r * .6], [(d + .55) * r, 0], [d * r, r * .6]); } },
  six: { n: 'Six touches', t: 'Deux touches de plus à retenir', col: 2, len: -1, i: (c, r, k) => { for (let i = 0; i < 6; i++) sq(c, (i % 3 - 1) * r * .7, ((i / 3 | 0) - .5) * r * .72, r * .54, k); } },
  miroir: { n: 'En miroir', t: 'Ce qui était à gauche se joue à droite', col: 4, len: -1, i: (c, r, k) => { line(c, k, r * .13, [0, -r * .9], [0, r * .9]); for (const d of [-1, 1]) { c.fillStyle = k; c.beginPath(); c.moveTo(d * r * .25, -r * .55); c.lineTo(d * r * .95, 0); c.lineTo(d * r * .25, r * .55); c.fill(); } } },
  grise: { n: 'Sans les couleurs', t: 'Toutes les touches se ressemblent', col: 8, len: 0, i: (c, r, k) => four(c, r, (i, x, y, s) => sq(c, x, y, s, k)) },
};
const FIN = { n: 'Dernière mélodie', t: 'La plus longue, et tout compte double', col: 3, len: 0, i: (c, r, k) => text(c, '×2', 0, r * .08, r * 1.3, k, { w: 800 }) }, ruleOf = x => x === 'fin' ? FIN : KINDS[x];
const tempo = (k, x) => x === 'presto' ? .23 : lerp(.47, .34, k / 6);
/** La mélodie d'un tour : ce qu'on entend (l), et ce qu'il faut toucher (want). Une note est une liste d'une ou deux touches. */
export const compose = (seed, k, x) => {
  const r = rng(mix(seed, 7300 + k)), P = x === 'six' ? 6 : 4, n = Math.max(3, SIZE[k] + (ruleOf(x)?.len ?? 0)), l = []; while (l.length < n) { const v = r.int(P), a = l.at(-1)?.p[0], b = l.at(-2)?.p[0]; if (v === a && (v === b || r() < .5)) { l.push({ p: [(v + 1 + r.int(P - 1)) % P] }); continue; } l.push({ p: [v] }); }
  if (x === 'duo') for (const i of r.shuffle([...l.keys()]).slice(0, Math.max(2, Math.round(n * .45)))) l[i].p.push((l[i].p[0] + 1 + r.int(3)) % 4);
  if (x === 'noire') { const at = 1 + r.int(n - 1); l.splice(at, 0, { p: [r.int(4)], no: 1 }); if (k > 3) l.splice(at > n / 2 ? 1 : l.length - 1, 0, { p: [r.int(4)], no: 1 }); }
  const want = l.filter(e => !e.no).map(e => x === 'miroir' ? e.p.map(v => v ^ 1) : e.p); if (x === 'envers') want.reverse();
  const at = [...Array(P).keys()]; if (x === 'bouge') { do r.shuffle(at); while (at.filter((v, i) => v === i).length > 1); } return { P, l, want, at };
};
const worth = (S, i, first, k, x) => (i + (i >= S.want.length ? S.want.length + (ruleOf(x)?.more ?? 0) + (first ? 3 : 0) : 0)) * (k === ROUNDS - 1 ? 2 : 1);

export const echo = {
  id: 'echo', name: 'Écho', rule: 'Écoute, regarde, puis refais la mélodie. À chaque tour, une nouvelle règle.', secs: 0, referee: true, rounds: true, cat: 'tete',
  how: 'Tout le monde a la même mélodie, et elle s\'allonge. Chaque note juste vaut un point, une mélodie entière compte double, et le premier qui la finit en gagne trois de plus. Une fausse note arrête ton tour. Entre deux tours, le dernier du classement choisit la règle suivante parmi deux : à l\'envers, deux notes à la fois, touches qui changent de place, note noire à sauter. La dernière mélodie compte double.',
  art: Q(1.500, 1.500, 9.700, 'R', 2.500) + Q(12.800, 1.500, 9.700, 'B', 2.500) + Q(1.500, 12.800, 9.700, 'Y', 2.500) + Q(12.800, 12.800, 9.700, 'L', 2.500),
  demo: [5.4, (c, t) => { const l = [0, 3, 1, 2], on = t < 2.4 ? l.findIndex((_, i) => t > .3 + i * .5 && t < .65 + i * .5) : l.findIndex((_, i) => t > 2.8 + i * .55 && t < 3.1 + i * .55); for (let i = 0; i < 4; i++) { const x = 12 + i % 2 * 39, y = 12 + (i >> 1) * 39, lit = on >= 0 && l[on] === i; c.globalAlpha = lit ? 1 : .35; box(c, x, y, 37, 37, 8, COL[PADS[i]]); c.globalAlpha = 1; if (lit && t > 2.4) tip(c, x + 18, y + 20); } }],
  server(s) {
    const deck = s.rng.shuffle(Object.keys(KINDS)); let k = -1, x = null, S = null, got = {}, first = null, open = false, until = 0, pick = null;
    const play = kind => { k++; x = kind; S = compose(s.seed, k, x); got = {}; first = null; pick = null; const at = s.now() + (x ? 1500 : 800); until = at + S.l.length * tempo(k, x) * 1000 + 2400 + S.want.length * 900; open = true; s.all({ k, x, at: Math.round(at) }); };
    const close = () => { open = false; const p = {}; for (const i of s.alive()) { p[i] = worth(S, got[i]?.i ?? 0, first === i, k, x); s.add(i, p[i]); } s.all({ r: k, p, f: first }); if (k + 1 >= ROUNDS) return s.end(2.2); s.after(1.9, k + 2 === ROUNDS ? () => play('fin') : ask); };
    /** Le dernier du classement choisit entre deux règles pas encore jouées. */
    const ask = () => { const l = s.alive(); if (!l.length) return s.end(.3); const id = s.rng.shuffle([...l]).sort((a, b) => (s.score[a] ?? 0) - (s.score[b] ?? 0))[0]; pick = { id, l: deck.splice(0, 2), t: s.now() + CHOOSE * 1000 }; s.all({ c: id, l: pick.l, t: Math.round(pick.t) }); };
    const take = i => { const [a] = pick.l.splice(i, 1); deck.push(...pick.l); play(a); };
    return {
      tick() { if (k < 0 && !open) return play(null); if (pick && s.now() > pick.t) return take(0); if (open && (s.now() > until || s.alive().every(i => got[i]?.end))) close(); },
      on(id, d) {
        if (pick && pick.id === id && (d.p === 0 || d.p === 1)) return take(d.p); if (!open || d.k !== k || got[id]?.end || !Number.isInteger(d.i)) return;
        const i = clamp(d.i, 0, S.want.length), full = i >= S.want.length, end = full || !!d.no; got[id] = { i, end }; if (full && first === null) first = id; s.all({ h: [id, i, end ? full ? 1 : 2 : 0] });
      },
      lost() { if (!s.alive().length) s.end(.2); },
    };
  },
  client: g => new Echo(g),
  bot(b) {
    let l = [], ch = 0; return {
      on(f, d) {
        if (f !== -1) return; if (d.c === b.id) ch = b.now() + 900 + b.rng() * 1100; if (d.k === undefined) return; ch = 0; const S = compose(b.seed, d.k, d.x), n = S.want.length; let at = d.at + S.l.length * tempo(d.k, d.x) * 1000 + 350 + b.rng() * 450; l = [];
        const slip = clamp((n - 2.5) * lerp(.034, .008, b.level) * (d.x && d.x !== 'fin' ? 1.5 : 1), .005, .3); for (let i = 1; i <= n; i++) { at += lerp(520, 300, b.level) * (.75 + b.rng() * .5) * (d.x === 'envers' ? 1.25 : 1); if (b.rng() < slip) { l.push([at, { k: d.k, i: i - 1, no: 1 }]); break; } l.push([at, { k: d.k, i }]); }
      },
      tick() { if (ch && b.now() > ch) { ch = 0; b.send({ p: b.rng.int(2) }); } while (l.length && b.now() > l[0][0]) b.send(l.shift()[1]); },
    };
  },
};
class Echo {
  constructor(g) { this.g = g; this.k = -1; this.i = 0; this.lit = Array(6).fill(-1e9); this.noir = Array(6).fill(-1e9); this.H = {}; this.run = {}; this.vox = VOX[sac(g.seed, [0, 1, 2], 1, 3)[0]]; this.scale = sac(g.seed, SCALES, 1, 4)[0]; }
  layout() {
    const A = this.g.area, N = this.g.ids.length, land = this.land = A.w > A.h * 1.1, h = this.lh = clamp(96 / N, 16, 24), w = land ? Math.min(A.w * .38, 300) : A.w; this.Tp = { x: A.x, y: A.y, w }; this.L = { x: A.x + 14, y: A.y + (land ? 78 : 64), w: w - 28, h: N * h };
    const P = this.S?.P ?? 4, cols = P === 6 && land ? 3 : 2, rows = P / cols, top = land ? A.y + 4 : this.L.y + this.L.h + 12, W = land ? A.w - w - 20 : A.w - 12, H = A.y + A.h - top - 4, u = Math.min(W / cols, H / rows, 260), x = land ? A.x + w + 6 + (W - u * cols) / 2 : A.x + (A.w - u * cols) / 2, y = top + (H - u * rows) / 2; this.G = { x, y, w: u * cols, h: u * rows, u };
    this.B = Array.from({ length: P }, (_, i) => ({ x: x + i % cols * u + 5, y: y + (i / cols | 0) * u + 5, w: u - 10, h: u - 10 })); const cw = land ? Math.min(W, 420) : Math.min(A.w - 24, 420), ch = Math.min(150, (H - 14) / 2), cx = land ? A.x + w + 6 + (W - cw) / 2 : A.x + (A.w - cw) / 2, cy = top + (H - 2 * ch - 14) / 2; this.C = [0, 1].map(i => ({ x: cx, y: cy + i * (ch + 14), w: cw, h: ch }));
  }
  pitch(i) { return this.scale[this.S.P === 6 ? i : [0, 2, 3, 5][i]]; }
  flash(i, vol = 1) { this.lit[i] = now(); this.vox(this.pitch(i), vol); }
  on(_, d) {
    const g = this.g;
    if (d.k !== undefined) { this.k = d.k; this.x = d.x; this.S = compose(g.seed, d.k, d.x); this.at = d.at; this.i = 0; this.hit = []; this.H = {}; this.run = {}; this.st = 'see'; this.sh = -1; this.res = null; this.pick = null; this.born = now(); g.side = `${d.k + 1} sur ${ROUNDS}`; if (d.x) g.sfx('flag', { vol: .5 }); if (g.area) this.layout(); }
    if (d.h) { const [id, i, e] = d.h; this.H[id] = { i, e }; if (id !== g.id && e) g.sfx(e === 1 ? 'pick' : 'drop', { vol: .25 }); }
    if (d.c !== undefined) { this.pick = { id: d.c, l: d.l, t: d.t, born: now() }; this.st = 'pick'; if (d.c === g.id) { g.sfx('join', { vol: .6 }); g.buzz('twice'); } else g.sfx('swish', { vol: .4 }); }
    if (d.r !== undefined) { this.res = { p: d.p, f: d.f, t: now() }; this.st = 'end'; const v = d.p[g.id] ?? 0; if (v && g.plays) { g.gain(v, g.W / 2, this.G.y + this.G.h / 2, { size: 44 }); g.sfx(d.f === g.id ? 'win' : 'done', { vol: .5 }); } }
  }
  down(p) {
    const g = this.g; if (this.st === 'pick') { if (this.pick.id !== g.id || this.pick.sent) return; const i = this.C.findIndex(b => inRect(p, b, 4)); if (i >= 0) { this.pick.sent = 1; this.pick.i = i; g.send({ p: i }); g.sfx('place'); g.buzz('heavy'); } return; }
    if (this.st !== 'play') return; const i = this.B.findIndex((_, i) => inRect(p, this.spot(i), 4)); if (i >= 0) this.tap(i);
  }
  key(e) { const i = +e.key - 1; if (this.st === 'pick' && this.pick.id === this.g.id && (i === 0 || i === 1)) return this.down({ x: this.C[i].x + 9, y: this.C[i].y + 9 }); if (this.st === 'play' && i >= 0 && i < this.S.P) this.tap(i); }
  tap(i) {
    const g = this.g, w = this.S.want[this.i], b = this.spot(i), X = b.x + b.w / 2, Y = b.y + b.h / 2;
    if (!w.includes(i) || this.hit.includes(i)) { this.st = 'ko'; for (const j of w) if (!this.hit.includes(j)) this.lit[j] = now() + 180; g.sfx('crash', { vol: .6 }); g.buzz('fall'); g.fx.shake(12); g.fx.text(X, Y - 24, 'Raté', { size: 30, color: COL[1] }); this.H[g.id] = { i: this.i, e: 2 }; g.send({ k: this.k, i: this.i, no: 1 }); return; }
    this.flash(i); g.buzz('click'); g.fx.ring(X, Y, b.w * .6, this.x === 'grise' ? 8 : PADS[i]); this.hit.push(i); if (this.hit.length < w.length) return; this.hit = []; this.i++; const full = this.i >= this.S.want.length; this.H[g.id] = { i: this.i, e: full ? 1 : 0 }; g.send({ k: this.k, i: this.i }); if (full) { this.st = 'ok'; g.buzz('heavy'); }
  }
  /** Où est la touche i : à sa place, ou à la nouvelle quand les touches ont bougé. */
  spot(i) { const a = this.B[i]; if (this.x !== 'bouge') return a; const b = this.B[this.S.at[i]], k = this.st === 'see' ? 0 : ease.io(since(this.moved, 520)); return { ...a, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; }
  draw(c, dt) {
    const { g, S } = this; if (!S || !this.B) return; const gn = g.now(), d = tempo(this.k, this.x) * 1000, h = now(), Tp = this.Tp, mid = Tp.x + Tp.w / 2, grey = this.x === 'grise';
    if (this.st === 'see') { const j = Math.floor((gn - this.at) / d); if (j !== this.sh && j >= 0) { this.sh = j; if (j < S.l.length) { const e = S.l[j]; if (e.no) { this.noir[e.p[0]] = h; g.sfx('bad', { vol: .5, rate: .8 }); } else for (const i of e.p) this.flash(i, .8); } else { this.st = 'play'; this.moved = h; this.auto = h + 700; if (this.x === 'bouge') g.sfx('swish', { vol: .5 }); } } }
    if (this.pilot && g.live()) { if (this.st === 'play' && h > this.auto) { this.auto = h + 330; const w = S.want[this.i], i = w.find(v => !this.hit.includes(v)); this.tap(this.k % 3 === 2 && this.i === 3 ? (i + 1) % S.P : i); } if (this.st === 'pick' && this.pick.id === g.id && h - this.pick.born > 1200) this.down({ x: this.C[1].x + 9, y: this.C[1].y + 9 }); } // le pilote des essais
    const say = this.st === 'play' ? this.x === 'envers' ? 'À toi, à l\'envers' : this.x === 'miroir' ? 'À toi, en miroir' : 'À toi' : this.st === 'see' ? gn < this.at - 100 ? '' : 'Écoute' : this.st === 'pick' ? this.pick.id === g.id ? 'Choisis la règle' : `${g.name(this.pick.id)} choisit` : ''; text(c, say, mid, Tp.y + 17, 25, T.ink, { w: 800, max: Tp.w - 20 });
    const R = ruleOf(this.x); if (R && this.st !== 'pick') this.chip(c, R, mid, Tp.y + 46, h); this.lanes(c, dt); if (this.st === 'pick') return this.cards(c, h, gn);
    const play = this.st === 'play' || this.st === 'ok', wait = this.st === 'see' && gn < this.at - 100 && R ? ease.back(since(this.born, 260)) * (1 - clamp((gn - this.at + 420) / 320, 0, 1)) : 0;
    this.B.forEach((_, i) => { const b = this.spot(i), k = 1 - since(this.lit[i], 300), on = h >= this.lit[i] && k > 0, e = on ? ease.out(k) : 0, m = (1 - e) * 3, z = 1 - since(this.noir[i], 420), col = COL[grey ? 8 : PADS[i]]; c.globalAlpha = (play ? .62 + .38 * e : .26 + .74 * e) * (1 - wait * .7); box(c, b.x + m, b.y + m, b.w - 2 * m, b.h - 2 * m, b.w * .13, col); if (e > 0) { c.globalAlpha = e * .35; box(c, b.x + m, b.y + m, b.w - 2 * m, b.h - 2 * m, b.w * .13, '#fff'); } if (z > 0) { const q = b.w * .2, X = b.x + b.w / 2, Y = b.y + b.h / 2; c.globalAlpha = Math.min(1, z * 2); box(c, b.x, b.y, b.w, b.h, b.w * .13, '#16181D'); line(c, '#fff', b.w * .07, [X - q, Y - q], [X + q, Y + q]); line(c, '#fff', b.w * .07, [X + q, Y - q], [X - q, Y + q]); } c.globalAlpha = 1; if (this.hit?.includes(i)) { c.strokeStyle = T.ink; c.lineWidth = 4; c.beginPath(); c.roundRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, b.w * .13); c.stroke(); } });
    if (wait > .02) this.card(c, { x: this.G.x + 2, y: this.G.y + this.G.h / 2 - 75, w: this.G.w - 4, h: 150 }, R, wait);
  }
  /** Une règle, en grand. */
  card(c, b, R, k = 1, dim = 1) { const ink = R.col === 3 || R.col === 4 ? '#16181D' : '#fff', s = b.h * .27; c.save(); c.globalAlpha = Math.min(1, k * 1.5) * dim; c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(k, k); box(c, -b.w / 2, -b.h / 2, b.w, b.h, 20, R.col === 9 && T.dark ? '#4A515D' : COL[R.col]); c.save(); c.translate(-b.w / 2 + b.h * .42, 0); R.i(c, s, ink); c.restore(); const x = -b.w / 2 + b.h * .8, w = b.w - b.h * .8 - 14; c.font = '500 16px Lexend, sans-serif'; const L = ['']; for (const m of R.t.split(' ')) { const t = L.at(-1) ? L.at(-1) + ' ' + m : m; if (c.measureText(t).width > w && L.at(-1)) L.push(m); else L[L.length - 1] = t; } text(c, R.n, x, -L.length * 10 - 4, 23, ink, { w: 800, al: 'left', max: w }); L.forEach((e, i) => text(c, e, x, 20 - L.length * 10 + i * 21 + 4, 16, ink, { w: 500, al: 'left', max: w })); c.restore(); }
  chip(c, R, x, y, h) { const k = ease.back(clamp((h - this.born - 200) / 260, 0, 1)); if (k <= 0) return; const ink = R.col === 3 || R.col === 4 ? '#16181D' : '#fff'; c.font = '700 15px Lexend, sans-serif'; const w = c.measureText(R.n).width + 50; c.save(); c.translate(x, y); c.scale(k, k); box(c, -w / 2, -13, w, 26, 13, R.col === 9 && T.dark ? '#4A515D' : COL[R.col]); c.save(); c.translate(-w / 2 + 19, 0); R.i(c, 8, ink); c.restore(); text(c, R.n, -w / 2 + 35, 1, 15, ink, { w: 700, al: 'left' }); c.restore(); }
  cards(c, h, gn) { const p = this.pick, g = this.g, me = p.id === g.id; p.l.forEach((x, i) => { const b = this.C[i], k = ease.back(clamp((h - p.born - i * 120) / 280, 0, 1)); if (k <= 0) return; this.card(c, b, KINDS[x], k * (p.sent && p.i !== i ? .92 : 1), p.sent && p.i !== i ? .35 : me ? 1 : .8); }); const u = clamp((p.t - gn) / (CHOOSE * 1000), 0, 1), w = Math.min(180, this.C[0].w), x = this.Tp.x + this.Tp.w / 2; box(c, x - w / 2, this.Tp.y + 42, w, 5, 2.5, T.cell); if (u > .02) box(c, x - w / 2, this.Tp.y + 42, w * u, 5, 2.5, me ? COL[1] : T.ink); }
  /** Où en est chacun dans la mélodie, puis ce que le tour lui rapporte. */
  lanes(c, dt) {
    const { g, L, S, lh } = this, n = S.want.length, x0 = L.x + 8, w = L.w - 62, z = Math.min(18, lh - 3); [g.id, ...g.others].filter(i => g.ids.includes(i)).forEach((id, j) => {
      const y = L.y + (j + .5) * lh, o = this.H[id], v = this.run[id] = lerp(this.run[id] ?? 0, o?.i ?? 0, Math.min(1, dt * 14)), X = x0 + w * v / n, col = COL[SLOT[id]]; line(c, T.line, 2, [x0, y], [x0 + w, y]); for (let i = 1; i <= n; i++) dot(c, x0 + w * i / n, y, 3.2, i <= v + .05 ? col : T.line);
      const out = g.outs.includes(id); block(c, X - z / 2, y - z / 2, z, SLOT[id], 1, out ? .2 : o?.e === 2 ? .45 : 1); if (o?.e) { const k = z * .24; if (o.e === 2) { line(c, onColor(id), 2.6, [X - k, y - k], [X + k, y + k]); line(c, onColor(id), 2.6, [X + k, y - k], [X - k, y + k]); } else line(c, onColor(id), 2.8, [X - k * 1.2, y], [X - k * .2, y + k], [X + k * 1.3, y - k]); }
      const R = this.res; if (R) { const a = clamp((now() - R.t - j * 60) / 220, 0, 1); if (a > 0) { if (R.f === id) box(c, L.x + L.w - 42, y - 10, 42, 20, 10, COL[3]); text(c, '+' + (R.p[id] ?? 0), L.x + L.w - 21, y + 1, 15 * ease.back(a), R.f === id ? '#16181D' : T.ink, { w: 800 }); } }
    });
  }
}
