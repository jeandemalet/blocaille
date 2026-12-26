// Entre nous : on choisit en secret, tout se découvre d'un coup. Des jeux où l'on se devine plus qu'on ne joue vite.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, inRect, deck } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import * as Q0 from './questions.js';
import * as Q1 from '../core/paroles.js';

/** Les manches, chez l'hôte. deal : la donne ; fits : ce choix est-il permis ; judge : les points de chacun. */
const table = ({ n, secs, wait = 3.4, deal, fits, judge }) => s => {
  const st = {}; let r = -1, q = null, pick = {}, open = false, end = 0;
  const begin = () => { if (++r >= n || !s.alive().length) return s.end(.2); q = deal(s, r, st); pick = {}; open = true; end = Math.max(s.now(), s.at) + secs * 1000 + (r ? 0 : 2000); s.all({ r, q, end }); };
  const show = () => { if (!open) return; open = false; const pts = judge(s, q, pick, st); s.all({ rev: pick, pts }); s.after(1.1, () => { for (const id of s.alive()) if (pts[id]) s.add(id, pts[id]); }); s.after(wait, begin); };
  const all = () => open && s.alive().every(i => pick[i] !== undefined) && s.after(.35, show);
  return { init: begin, lost: all, on(id, d) { if (!open || d.r !== r || pick[id] !== undefined || !Number.isInteger(d.p) || !fits(d.p, q, id, s)) return; pick[id] = d.p; s.all({ in: id }); all(); }, tick() { if (open && s.now() > end + 300) show(); } };
};
/** Un robot : il réfléchit un peu, puis choisit. */
const guest = think => b => { let r = -1, q = null, at = 1e15; return { on(_, d) { if (d.r !== undefined) { r = d.r; q = d.q; at = Math.max(b.now(), b.at) + 1100 + b.rng() * 2900; } }, tick() { if (b.now() < at) return; at = 1e15; b.send({ r, p: think(b, q, r) }); } }; };
const lots = (r, l) => { let k = r() * l.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && (k -= l[i]) > 0) i++; return i; };
const mode = (o, View) => ({ secs: 0, referee: true, rounds: true, trio: true, cat: 'nous', server: table(o.t), client: g => new View(g, o.t.n), bot: guest(o.think), ...o });

export class Table {
  constructor(g, n) { this.g = g; this.N = n; this.r = -1; this.in = new Set(); this.ids = g.ids; }
  /** Les cases à toucher : autant de colonnes qu'il faut pour qu'elles soient bien proportionnées. */
  grid(n, G, want = 1.5, top = 190) { let best = null, z = 0; for (let k = 1; k <= n; k++) { const m = Math.ceil(n / k), w = G.w / k, h = Math.min(top, G.h / m), v = Math.min(w, h * want) * Math.min(w / want, h); if (v > z) { z = v; best = [k, m, Math.min(w, h * 2.6), h]; } } const [k, m, w, h] = best; return Array.from({ length: n }, (_, i) => { const row = i / k | 0, c = Math.min(k, n - row * k); return { i, x: G.x + (G.w - c * w) / 2 + (i % k) * w + 5, y: G.y + (G.h - m * h) / 2 + row * h + 5, w: w - 10, h: h - 10 }; }); }
  get zone() { const A = this.g.area, land = A.w > A.h * 1.1, head = this.head ?? (land ? 74 : 118); return { x: A.x + 11, y: A.y + head, w: A.w - 22, h: A.h - head - 74, head }; }
  seat(id) { const g = this.g, A = g.area, n = g.ids.length, w = Math.min(66, (A.w - 24) / n); return { x: A.x + A.w / 2 + (g.ids.indexOf(id) - (n - 1) / 2) * w, y: A.y + A.h - 42 }; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.r !== undefined) { Object.assign(this, { r: d.r, q: d.q, end: d.end, in: new Set(), mine: null, rev: null, born: now, done: false }); this.fresh?.(); if (d.r) g.sfx('swish', { vol: .5 }); g.side = `${d.r + 1} sur ${this.N}`; }
    if (d.in !== undefined) { this.in.add(d.in); if (d.in !== g.id) g.sfx('tick', { vol: .6 }); } if (d.rev) { this.rev = d.rev; this.pts = d.pts; this.rt = now; g.sfx('swish'); }
  }
  say(p) { const g = this.g; if (this.rev || this.mine !== null || this.r < 0) return false; this.mine = p; this.mt = performance.now(); g.send({ r: this.r, p }); g.sfx('place'); g.buzz('click'); return true; }
  down(p) { if (this.rev || this.r < 0) return; const b = this.tiles().find(b => inRect(p, b, 4)); if (b) this.say(b.i); }
  key(e) { const n = +e.key; if (n >= 1 && n <= this.tiles().length) this.say(this.tiles()[n - 1].i); }
  /** Une phrase sur plusieurs lignes, aussi grande que la place le permet. */
  phrase(c, s, x, y, w, h, big = 30, col = T.ink) { for (let z = big; ; z -= 1.5) { c.font = `700 ${z}px Lexend, sans-serif`; const l = ['']; for (const m of s.split(' ')) { const t = l.at(-1) ? l.at(-1) + ' ' + m : m; if (c.measureText(t).width > w && l.at(-1)) l.push(m); else l[l.length - 1] = t; } if (z > 13 && (l.length * z * 1.24 > h || l.some(e => c.measureText(e).width > w))) continue; l.forEach((e, i) => text(c, e, x, y + (i - (l.length - 1) / 2) * z * 1.24, z, col, { w: 700 })); return; } }
  who(i) { return this.g.ids.filter(id => this.rev?.[id] === i); }
  draw(c, dt, t) {
    const { g } = this, now = performance.now(); if (this.r < 0) return; const e = this.rev ? now - this.rt : -1, l = this.tiles(), Z = this.zone, q = clamp((now - this.born) / 260, 0, 1); c.save(); c.globalAlpha = q; this.title(c, Z, e); c.restore();
    if (e > 800 && !this.done) { this.done = true; this.score(l); }
    for (const b of l) { const k = ease.back(clamp((now - this.born - 60 - b.i * 40) / 260, 0, 1)); if (k <= 0) continue; const on = this.mine === b.i, s = k * (on && !this.rev ? .95 : 1), x = b.x + b.w / 2, y = b.y + b.h / 2; c.save(); c.translate(x, y); c.scale(s, s); c.translate(-x, -y); this.tile(c, b, on, e); c.restore(); }
    for (const id of g.ids) { if (g.outs.includes(id)) continue; this.pawn(c, id, l, e, now); } if (!this.rev) this.clock(c, Z);
  }
  clock(c, Z) { const g = this.g, A = g.area, k = clamp((this.end - g.now()) / 9000, 0, 1), w = Math.min(A.w - 60, 300), y = A.y + A.h - 14; c.fillStyle = T.cell; rrect(c, A.x + (A.w - w) / 2, y, w, 8, 4); c.fill(); if (k > .01) { c.fillStyle = k < .3 ? COL[1] : T.ink; rrect(c, A.x + (A.w - w * k) / 2, y, w * k, 8, 4); c.fill(); } }
  /** Chacun attend en bas, coché quand il a choisi, puis va se poser sur sa case. */
  pawn(c, id, l, e, now) {
    const g = this.g, s = this.seat(id), p = this.rev?.[id], z = 30, b = p === undefined ? null : l.find(b => b.i === p); if (!b) { const k = this.in.has(id) || id === g.id && this.mine !== null; block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id], k ? 1 : .8, k ? 1 : .35); if (k) { c.strokeStyle = onColor(id); c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x - 6, s.y); c.lineTo(s.x - 1, s.y + 5); c.lineTo(s.x + 7, s.y - 5); c.stroke(); } return; }
    const o = this.who(p), j = o.indexOf(id), f = ease.io(clamp((e - 80 - j * 70) / 480, 0, 1)), w = Math.min(37, (b.w - 16) / o.length), x = lerp(s.x, b.x + b.w / 2 + (j - (o.length - 1) / 2) * w, f), y = lerp(s.y, b.y + b.h - (b.h < 100 ? 16 : 24), f) - Math.sin(f * 3.14) * 24; const Z = lerp(z, b.h < 100 ? 21 : z, f); if (e > 700) { c.fillStyle = T.panel; rrect(c, x - Z / 2 - 2.5, y - Z / 2 - 2.5, Z + 5, Z + 5, 8); c.fill(); } block(c, x - Z / 2, y - Z / 2, Z, SLOT[id]);
  }
  /** Les points s'envolent de la case de chacun. */
  score(l) {
    const g = this.g, v = this.pts?.[g.id] ?? 0; for (const id of g.ids) { const p = this.pts?.[id], b = l.find(b => b.i === this.rev?.[id]); if (!p || !b) continue; const o = this.who(b.i), j = o.indexOf(id), w = Math.min(44, b.w / o.length); g.gain(p, b.x + b.w / 2 + (j - (o.length - 1) / 2) * w, b.y + 4, { size: id === g.id ? 42 : 26, color: g.color(id) }); }
    if (v > 0) { chord(2, Math.min(6, 2 + (v / 2 | 0)), .9); g.buzz('heavy'); } else if (this.rev?.[g.id] !== undefined) { g.sfx('bad', { vol: .5 }); g.buzz('click'); }
  }
  back(c, b, on, col) { c.fillStyle = col ?? (on ? T.ink : T.panel); rrect(c, b.x, b.y, b.w, b.h, 14); c.fill(); }
}

/* ---------- Qui de nous ---------- */
class Qui extends Table {
  tiles() { return this.grid(this.g.ids.length, this.zone, 1.35).map((b, i) => ({ ...b, i: this.g.ids[i] })); }
  title(c, Z) { const A = this.g.area; this.phrase(c, `Qui de nous ${this.q}`, A.x + A.w / 2, A.y + Z.head / 2 - 2, A.w - 36, Z.head - 18, 29); }
  tile(c, b, on, e) {
    const g = this.g, n = this.who(b.i).length, top = Math.max(1, ...g.ids.map(i => this.who(i).length)), win = e > 800 && n === top, k = win ? ease.back(clamp((e - 800) / 300, 0, 1)) : 0, low = this.rev && b.h < 130, z = Math.min(b.h * (low ? .3 : .42), 62), x = b.x + b.w / 2, y = b.y + b.h * (low ? .2 : this.rev ? .3 : .4); this.back(c, b, on && !this.rev, win ? COL[SLOT[b.i]] : undefined); const ink = win ? onColor(b.i) : on && !this.rev ? T.bg : T.ink;
    if (!win) block(c, x - z / 2, y - z / 2, z, SLOT[b.i]); else crown(c, x, y, z * .62 * k, SLOT[b.i] === 3 ? '#16181D' : COL[3]); text(c, g.name(b.i), x, y + z / 2 + (low ? 12 : 17), Math.min(20, b.h * .16), ink, { w: 700, max: b.w - 16 });
  }
  score(l) { super.score(l); const g = this.g, top = Math.max(1, ...g.ids.map(i => this.who(i).length)); for (const b of l) if (this.who(b.i).length === top) { g.fx.burst(b.x + b.w / 2, b.y + b.h * .3, SLOT[b.i], 14, 320, 10); if (b.i === g.id) g.buzz('twice'); } }
}
const crown = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - r, y + r * .62); c.lineTo(x - r * 1.08, y - r * .5); c.lineTo(x - r * .5, y); c.lineTo(x, y - r * .8); c.lineTo(x + r * .5, y); c.lineTo(x + r * 1.08, y - r * .5); c.lineTo(x + r, y + r * .62); c.closePath(); c.fill(); };
/** Un point par autre joueur qui a répondu comme nous. */
const same = (s, q, pick) => Object.fromEntries(Object.keys(pick).map(i => [i, Object.keys(pick).filter(j => j !== i && pick[j] === pick[i]).length]));
const QUI = [...Q0.QUI, ...Q1.QUI], PAREIL = [...Q0.PAREIL, ...Q1.PAREIL], drawn = (s, st, l) => (st.l ??= deck(s.seed, l.length, 9)).pop();
export const qui = mode({
  id: 'qui', min: 3, name: 'Qui de nous', rule: 'Vote pour la personne que les autres vont choisir.', how: 'Une question, et chacun désigne quelqu\'un, soi-même compris. On marque un point par joueur qui a voté comme nous. La couronne va à l\'élu.',
  art: Q(2, 11, 9, 'B', 1.6) + Q(13, 11, 9, 'R', 1.6) + P('M13.500 8.500L13 2.500L15.500 5L17.500 1.500L19.500 5L22 2.500L21.500 8.500Z', 'Y'), demo: [4, (c, t) => { [[1, 8, 34], [2, 54, 34]].forEach(([k, x, y]) => { rrect(c, x, y, 38, 50, 6); c.fillStyle = k === 1 && t > 2 ? COL[1] : T.cell; c.fill(); if (k === 1 && t > 2) crown(c, x + 19, y + 17, 9, COL[3]); else block(c, x + 9, y + 7, 20, k); }); text(c, 'Qui de nous ?', 50, 17, 12, T.ink, { w: 700 }); [[3, 14], [5, 28], [4, 42]].forEach(([k, x], i) => { const f = ease.io(clamp((t - .9 - i * .12) / .5, 0, 1)), to = i < 2 ? 16 + i * 14 : 68; block(c, lerp(x + 16, to, f), lerp(88, 66, f), 10, k); }); }],
  t: { n: 8, secs: 11, deal: (s, r, st) => QUI[drawn(s, st, QUI)], fits: (p, q, id, s) => s.ids.includes(p), judge: same }, think: b => b.rng.pick(b.ids),
}, Qui);

/* ---------- Télépathie ---------- */
class Pareil extends Table {
  fresh() { this.o = rng(mix(this.g.seed, 700 + this.r * 9 + this.g.id)).shuffle([0, 1, 2, 3, 4, 5]); }
  tiles() { return this.grid(6, this.zone, 1.5, 170).map((b, i) => ({ ...b, i: this.o[i] })); }
  title(c, Z) { const A = this.g.area; this.phrase(c, PAREIL[this.q][0], A.x + A.w / 2, A.y + Z.head / 2 - 2, A.w - 36, Z.head - 30, 34); }
  tile(c, b, on, e) { const n = this.who(b.i).length, hit = e > 800 && n > 1; this.back(c, b, on && !this.rev, hit ? COL[5] : undefined); if (this.rev && !n) c.globalAlpha *= .45; text(c, PAREIL[this.q][1][b.i], b.x + b.w / 2, b.y + b.h * (this.rev && n ? .3 : .52), Math.min(25, b.h * .27), hit ? '#fff' : on && !this.rev ? T.bg : T.ink, { w: 700, max: b.w - 18 }); }
}
export const telepathie = mode({
  id: 'telepathie', min: 3, name: 'Télépathie', rule: 'Réponds comme les autres, sans vous parler.', how: 'Six réponses, toutes bonnes. Un point par joueur qui a choisi la même que toi. Les cases ne sont pas rangées pareil sur chaque téléphone, inutile de copier le voisin.',
  art: Q(1.5, 9, 9, 'B', 1.6) + Q(13.500, 9, 9, 'R', 1.6) + L('M6 6A8.500 8.500 0 0 1 18 6', 'Y', 2.6) + O(6, 13.500, 1.7, 'W') + O(18, 13.500, 1.7, 'W'), demo: [4, (c, t) => { ['Kiwi', 'Pomme', 'Fraise', 'Poire'].forEach((s, i) => { const x = i % 2 ? 52 : 6, y = i > 1 ? 62 : 28, on = i === 1 && t > 1.9; rrect(c, x, y, 42, 31, 6); c.fillStyle = on ? COL[5] : T.cell; c.fill(); text(c, s, x + 21, y + 11, 9, on ? '#fff' : T.ink, { w: 700 }); }); text(c, 'Un fruit', 50, 14, 12, T.ink, { w: 700 }); [[1, 62, 45], [2, 76, 45], [3, 22, 79]].forEach(([k, X, Y], i) => { const f = ease.io(clamp((t - .9 - i * .12) / .5, 0, 1)); block(c, lerp(30 + i * 15, X - 1, f), lerp(104, Y, f), 10, k); }); }],
  t: { n: 9, secs: 8, wait: 3, deal: (s, r, st) => drawn(s, st, PAREIL), fits: p => p >= 0 && p < 6, judge: same }, think: b => lots(b.rng, [6, 4, 3, 2, 1.5, 1]),
}, Pareil);

/* ---------- Juste en dessous ---------- */
const top = n => Math.max(5, n + 1);
class Dessous extends Table {
  tiles() { return this.grid(top(this.g.ids.length), this.zone, 1.1, 150).map(b => ({ ...b, i: b.i + 1 })); }
  title(c, Z, e) { const A = this.g.area, y = A.y + Z.head / 2 - 2; this.phrase(c, e > 800 ? this.tale() : 'Quel nombre prends-tu ?', A.x + A.w / 2, y, A.w - 40, Z.head - 34, 27); }
  tale() { const g = this.g, m = this.rev[g.id], v = this.pts[g.id] ?? 0; if (m === undefined) return 'Trop tard'; if (v > m) return `Tu voles le ${m + 1}`; if (!v) return `Quelqu'un a joué ${m - 1}`; return v < m ? 'À partager' : `Tu gardes ton ${m}`; }
  tile(c, b, on, e) { const l = this.who(b.i), cut = e > 800 && l.length && this.who(b.i - 1).length, z = Math.min(b.w, b.h), dx = cut && e < 1100 ? Math.sin(e / 16) * 5 : 0; c.translate(dx, 0); this.back(c, b, on && !this.rev, cut ? COL[1] : undefined); if (this.rev && !l.length) c.globalAlpha *= .45; text(c, String(b.i), b.x + b.w / 2, b.y + b.h * (this.rev && l.length ? .36 : .52), z * .46, cut ? '#fff' : on && !this.rev ? T.bg : T.ink, { w: 800 }); }
  score(l) { super.score(l); const g = this.g; if (l.some(b => this.who(b.i).length && this.who(b.i - 1).length)) { g.sfx('steal', { vol: .7 }); g.fx.shake(8); } }
}
export const dessous = mode({
  id: 'dessous', name: 'Juste en dessous', rule: 'Tu gagnes ton nombre, sauf si quelqu\'un a joué juste en dessous.', how: 'Prends grand pour marquer beaucoup, mais celui qui joue un de moins que toi te vole tout. Cinq contre quatre : le quatre prend les neuf points.',
  art: Q(2, 2, 9, 'R', 1.6) + Q(13, 11, 9, 'B', 1.6) + L('M5 6.500H8', 'W', 1.8)+ L('M16 15.500H19', 'W', 1.8) + L('M9.500 20H4.500V14M4.500 14L2.500 16.500M4.500 14L6.500 16.500', 'Y', 2.4), demo: [4, (c, t) => { [3, 4, 5].forEach((v, i) => { const x = 5 + i * 31, cut = v === 5 && t > 2, dx = cut && t < 2.4 ? Math.sin(t * 60) * 1.5 : 0; rrect(c, x + dx, 24, 28, 50, 6); c.fillStyle = cut ? COL[1] : T.cell; c.fill(); text(c, String(v), x + 14 + dx, 42, 20, cut ? '#fff' : T.ink, { w: 800 }); }); [[1, 81], [2, 50]].forEach(([k, X], i) => { const f = ease.io(clamp((t - .9 - i * .15) / .5, 0, 1)); block(c, lerp(36 + i * 18, X - 5, f), lerp(84, 58, f), 10, k); }); if (t > 2.1) text(c, '+9', 50, 14 - Math.min(4, (t - 2.1) * 8), 14, COL[2], { w: 800 }); }],
  t: { n: 9, secs: 8, deal: () => 0, fits: (p, q, id, s) => p >= 1 && p <= top(s.ids.length), judge(s, q, pick) { const o = {}, at = v => s.ids.filter(i => pick[i] === v); for (const i of s.ids) { const v = pick[i]; if (v === undefined) continue; o[i] = (at(v - 1).length ? 0 : v) + (at(v + 1).length ? Math.ceil((v + 1) / at(v).length) : 0); } return o; } }, think: b => 1 + lots(b.rng, Array.from({ length: top(b.ids.length) }, (_, i) => 1 + Math.min(i, 3) * .8 * (i === top(b.ids.length) - 1 ? .8 : 1))),
}, Dessous);

/* ---------- Partage ---------- */
class Partage extends Table {
  constructor(g, n) { super(g, n); this.h = Object.fromEntries(g.ids.map(i => [i, []])); this.head = g.land ? 96 : 190; }
  on(f, d) { super.on(f, d); if (d.rev) for (const i of this.g.ids) if (!this.g.outs.includes(i)) this.h[i].push(d.rev[i] ?? 0); }
  tiles() { return this.grid(2, this.zone, .95, 230); }
  title(c, Z, e) {
    const A = this.g.area, x = A.x + A.w / 2, land = Z.head < 120, y = A.y + (land ? 40 : 82), th = this.thieves(e), s = land ? 24 : 38, n = Math.min(12, Math.ceil(this.q / 3)); for (let i = 0; i < n; i++) { const row = [0, 5, 9, 12].findIndex((v, k, l) => i < l[k + 1]), k = i - [0, 5, 9][row], w = [5, 4, 3][row]; coin(c, x + (k - (Math.min(w, n - [0, 5, 9][row]) - 1) / 2) * s * 1.05, y + s * .7 - row * s * .62, s * .5); }
    text(c, String(this.q), x, y - s * (land ? .1 : .55) - (n > 9 ? s * .4 : 0), land ? 34 : 50, T.ink, { w: 800 }); if (!land) text(c, e > 800 ? th === 0 ? 'Chacun sa part' : th === 1 ? 'Un seul voleur : il prend tout' : 'Trop de voleurs, tout est perdu' : `${this.q / this.g.ids.length} chacun si tout le monde partage`, x, A.y + Z.head - 26, 16, T.sub, { w: 600, max: A.w - 30 });
  }
  thieves(e) { return e > 800 ? this.who(1).length : -1; }
  tile(c, b, on, e) { const th = this.thieves(e), good = th === (b.i ? 1 : 0), l = this.who(b.i).length, col = th >= 0 && l && (good || b.i) ? good ? COL[b.i ? 9 : 5] : COL[1] : undefined, ink = col ? '#fff' : on && !this.rev ? T.bg : T.ink, z = Math.min(b.w * .3, b.h * .22), x = b.x + b.w / 2, y = b.y + b.h * .3; this.back(c, b, on && !this.rev, col); if (this.rev && !l) c.globalAlpha *= .45; if (b.i) mask(c, x, y, z, ink, col ?? (on && !this.rev ? T.ink : T.panel)); else half(c, x, y, z, ink); text(c, b.i ? 'Voler' : 'Partager', x, b.y + b.h * .62, Math.min(24, b.w * .15), ink, { w: 700 }); }
  /** Sous chacun, ce qu'il a fait les fois d'avant : de l'or s'il a partagé, du rouge s'il a volé. */
  draw(c, dt, t) { super.draw(c, dt, t); if (this.r < 0 || this.rev) return; for (const id of this.g.ids) { const s = this.seat(id), l = this.h[id].slice(-4); l.forEach((v, i) => { c.fillStyle = v ? COL[1] : COL[3]; c.beginPath(); c.arc(s.x + (i - (l.length - 1) / 2) * 9, s.y - 23, 3.2, 0, 7); c.fill(); }); } }
}
const coin = (c, x, y, r) => { c.fillStyle = '#B98A1F'; c.beginPath(); c.ellipse(x, y + r * .22, r, r * .62, 0, 0, 7); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.ellipse(x, y, r, r * .62, 0, 0, 7); c.fill(); c.fillStyle = '#F2CB62'; c.beginPath(); c.ellipse(x, y, r * .64, r * .38, 0, 0, 7); c.fill(); };
const half = (c, x, y, r, col) => { c.fillStyle = col; for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * r * .14, y, r, d > 0 ? -Math.PI / 2 : Math.PI / 2, d > 0 ? Math.PI / 2 : Math.PI * 1.5); c.fill(); } };
const mask = (c, x, y, r, col, eye) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - r * 1.5, y - r * .5); c.quadraticCurveTo(x, y - r * .8, x + r * 1.5, y - r * .5); c.quadraticCurveTo(x + r * 1.6, y + r * .7, x + r * .6, y + r * .6); c.quadraticCurveTo(x, y + r * .1, x - r * .6, y + r * .6); c.quadraticCurveTo(x - r * 1.6, y + r * .7, x - r * 1.5, y - r * .5); c.fill(); c.fillStyle = eye; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + d * r * .72, y - r * .02, r * .32, r * .2, d * .2, 0, 7); c.fill(); } };
export const voleurs = mode({
  id: 'voleurs', name: 'Partager ou voler', rule: 'Partager le trésor, ou tout voler ? Un seul voleur prend tout, deux perdent tout.', how: 'Si tout le monde partage, chacun a sa part. S\'il y a un voleur, il emporte tout. S\'il y en a plusieurs, le trésor est perdu. Le trésor grossit à chaque manche, et les points rouges rappellent qui a déjà volé.',
  art: O(12, 12, 10, 'Y') + L('M12 2V22', 'K', 2.4) + P('M14.500 9.500H20.500V12.500Q17.500 14.500 14.500 12.500Z', 'R'), demo: [4, (c, t) => { [0, 1].forEach(i => { const x = i ? 52 : 6, on = i && t > 2; rrect(c, x, 34, 42, 58, 6); c.fillStyle = on ? T.ink : T.cell; c.fill(); (i ? mask : half)(c, x + 21, 51, i ? 9 : 9, on ? T.bg : T.ink, on ? T.ink : T.cell); }); [-1, 0, 1].forEach(i => coin(c, 50 + i * 13, 20, 6)); coin(c, 43, 13, 6); coin(c, 57, 13, 6); [[1, 14], [3, 28], [2, 68]].forEach(([k, X], i) => { const f = ease.io(clamp((t - .9 - i * .12) / .5, 0, 1)); block(c, lerp(30 + i * 15, X, f), lerp(104, 73, f), 11, k); }); }],
  t: { n: 8, secs: 9, wait: 4, deal: (s, r) => s.ids.length * (r === 7 ? 8 : 2 + Math.floor(r * .5) + s.rng.int(4)), fits: p => p === 0 || p === 1, judge(s, q, pick) { const l = s.alive(), th = l.filter(i => pick[i] === 1); return Object.fromEntries(l.map(i => [i, !th.length ? Math.round(q / s.ids.length) : th.length === 1 && th[0] === i ? q : 0])); } }, think: (b, q, r) => b.rng() < (r === 7 ? .5 : .28) ? 1 : 0,
}, Partage);

/* ---------- Enchères ---------- */
const PURSE = 40, SALES = 7;
class Encan extends Table {
  constructor(g, n) { super(g, n); this.head = g.land ? 108 : 236; }
  fresh() { this.v = Math.min(this.v ?? 0, this.max); this.v = 0; this.P = null; this.touched = false; }
  get max() { return this.q?.p[this.g.id] ?? 0; }
  /** À la révélation, une case par joueur ; avant, une réglette et un bouton. */
  tiles() { return []; }
  get bar() { const Z = this.zone, w = Math.min(Z.w - 40, 420); return { x: Z.x + (Z.w - w) / 2, y: Z.y + Z.h * .42, w, h: 22 }; }
  get ok() { const Z = this.zone, B = this.bar; return this.g.land ? { x: B.x + B.w - 140, y: B.y - 72, w: 140, h: 46 } : { x: Z.x + Z.w / 2 - 95, y: Z.y + Z.h * .42 + 66, w: 190, h: 54 }; }
  down(p) { if (this.rev || this.mine !== null || this.r < 0) return; const B = this.bar; if (inRect(p, this.ok, 4)) { this.say(this.v); return; } if (p.y > B.y - 60 && p.y < B.y + 50) { this.P = p.id; this.slide(p); } }
  move(p) { if (this.P === p.id && this.mine === null && !this.rev) this.slide(p); } up(p) { if (this.P === p.id) this.P = null; } cancel() { this.P = null; }
  key(e) { const d = { ArrowRight: 1, ArrowUp: 5, ArrowLeft: -1, ArrowDown: -5 }[e.key]; if (d && this.mine === null && !this.rev) { this.v = clamp(this.v + d, 0, this.max); this.touched = true; } else if (e.key === 'Enter') this.say(this.v); }
  slide(p) { const B = this.bar, v = Math.round(clamp((p.x - B.x) / B.w, 0, 1) * this.max); this.touched = true; if (v !== this.v) { this.v = v; this.g.sfx('tick', { vol: .35, rate: .8 + v / 50 }); this.g.buzz('tick'); } }
  title(c, Z, e) {
    const A = this.g.area, land = Z.head < 130, n = this.q.l.length, w = Math.min(46, (A.w - 30) / n), x = A.x + A.w / 2; this.q.l.forEach((v, i) => { const X = x + (i - (n - 1) / 2) * w, on = i === this.r, y = A.y + 26; if (i < this.r) { c.fillStyle = T.cell; c.beginPath(); c.arc(X, y, 5, 0, 7); c.fill(); return; } c.fillStyle = on ? COL[3] : T.panel; rrect(c, X - w * .42, y - w * .42, w * .84, w * .84, 9); c.fill(); text(c, String(v), X, y + 1, w * .4, on ? '#16181D' : T.sub, { w: 800 }); });
    const y = A.y + (land ? 80 : 142), v = this.q.v, m = this.q.more; gift(c, x, y, land ? 25 : 54); text(c, String(v), x, y + (land ? 5 : 11), land ? 26 : 52, '#16181D', { w: 800 }); if (m) text(c, `dont ${m} du lot précédent`, x + (land ? 110 : 0), y + (land ? 0 : 76), 15, T.sub, { w: 600 });
  }
  draw(c, dt, t) {
    super.draw(c, dt, t); if (this.r < 0) return; const g = this.g, Z = this.zone, now = performance.now(), B = this.bar, x = Z.x + Z.w / 2; if (this.pilot && !this.touched && now - this.born > 900) { this.v = Math.min(this.max, 6); this.touched = true; } if (!this.rev) {
      if (this.touched && this.mine === null && this.end - g.now() < 350) this.say(this.v); const v = this.mine ?? this.v, k = this.max ? v / this.max : 0, a = this.mine === null ? 1 : .5; c.globalAlpha = a; coin(c, x - 40 - String(v).length * 9, B.y - 58, 15); text(c, String(v), x + 6, B.y - 56, 54, T.ink, { w: 800 }); c.fillStyle = T.cell; rrect(c, B.x, B.y, B.w, B.h, 11); c.fill(); c.fillStyle = COL[SLOT[g.id]]; rrect(c, B.x, B.y, Math.max(22, B.w * k), B.h, 11); c.fill(); c.fillStyle = T.ink; c.beginPath(); c.arc(B.x + B.w * k, B.y + 11, 19, 0, 7); c.fill(); c.fillStyle = T.bg; c.beginPath(); c.arc(B.x + B.w * k, B.y + 11, 7, 0, 7); c.fill(); text(c, String(this.max), B.x + B.w, B.y + 42, 15, T.sub, { w: 700, al: 'right' });
      const O = this.ok; if (this.mine === null) { c.fillStyle = T.ink; rrect(c, O.x, O.y, O.w, O.h, 14); c.fill(); text(c, v ? 'Miser' : 'Passer', O.x + O.w / 2, O.y + O.h / 2 + 1, 20, T.bg, { w: 700 }); } c.globalAlpha = 1; for (const id of g.ids) if (!g.outs.includes(id)) { const s = this.seat(id); text(c, String(this.q.p[id]), s.x, s.y - 27, 14, T.sub, { w: 700 }); } return;
    }
    const e = now - this.rt, ids = g.ids.filter(i => !g.outs.includes(i)), h = Math.min(54, Z.h / ids.length), top = Math.max(0, ...ids.map(i => this.rev[i] ?? 0)), first = ids.filter(i => this.rev[i] === top), W = Math.min(Z.w - 20, 400); [...ids].sort((a, b) => (this.rev[a] ?? 0) - (this.rev[b] ?? 0)).forEach((id, j) => { const y = Z.y + (Z.h - h * ids.length) / 2 + (ids.length - 1 - j) * h, k = ease.out(clamp((e - 120 - j * 130) / 420, 0, 1)), v = this.rev[id] ?? 0, won = e > 1000 && first.length === 1 && first[0] === id && v > 0, X = Z.x + (Z.w - W) / 2; if (k <= 0) return; c.fillStyle = won ? COL[SLOT[id]] : T.panel; rrect(c, X, y + 4, W, h - 8, 12); c.fill(); block(c, X + 9, y + h / 2 - 15, 30, SLOT[id]); text(c, g.name(id), X + 50, y + h / 2 + 1, 17, won ? onColor(id) : T.ink, { w: 700, al: 'left', max: W * .5 }); text(c, v ? String(Math.round(v * k)) : 'Passe', X + W - 16, y + h / 2 + 1, v ? 24 : 16, won ? onColor(id) : first.length > 1 && v === top && v && e > 1000 ? COL[1] : v ? T.ink : T.sub, { w: 800, al: 'right' }); });
    if (e > 1000 && (first.length > 1 && top)) text(c, 'Égalité, le lot s\'ajoute au suivant', x, Z.y + Z.h + 10, 16, T.sub, { w: 600, max: Z.w });
  }
  pawn(c, id, l, e, now) { if (!this.rev) super.pawn(c, id, l, e, now); }
  score() { const g = this.g, v = this.pts?.[g.id] ?? 0, id = g.ids.find(i => this.pts?.[i]), A = g.area; if (id === undefined) { g.sfx('bad', { vol: .5 }); return; } g.gain(this.pts[id], A.x + A.w / 2, A.y + this.zone.head * .55, { size: v ? 50 : 32, color: g.color(id) }); if (v) { chord(2, 5, .9); g.buzz('heavy'); g.fx.burst(A.x + A.w / 2, A.y + this.zone.head * .55, 3, 18, 340, 10); } else g.sfx('pass', { vol: .5 }); }
}
const gift = (c, x, y, r) => { c.fillStyle = COL[3]; rrect(c, x - r, y - r * .78, r * 2, r * 1.8, r * .22); c.fill(); c.fillStyle = COL[1]; rrect(c, x - r * 1.12, y - r * .98, r * 2.24, r * .5, r * .14); c.fill(); c.strokeStyle = COL[1]; c.lineWidth = r * .16; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + d * r * .3, y - r * 1.16, r * .3, r * .18, d * .5, 0, 7); c.stroke(); } };
export const encheres = mode({
  id: 'encheres', name: 'Enchères', rule: 'Mise en secret. Le plus offrant paie et emporte les points du lot.', how: 'Quarante pièces pour sept lots, dont tu vois déjà la valeur. Seul celui qui mise le plus paie. À égalité, personne ne l\'a et le lot s\'ajoute au suivant. Les pièces qui restent à la fin ne valent rien.',
  art: P('M3 9H21V21.500H3Z', 'Y') + P('M2 6.500H22V11H2Z', 'R') + L('M12 6.500V21', 'R', 2.4) + L('M12 6.500C8 1 5 3.500 12 6.500C19 3.500 16 1 12 6.500', 'R', 1.8), demo: [4, (c, t) => { gift(c, 50, 27, 15); text(c, '9', 50, 30, 15, '#16181D', { w: 800 }); [[2, 14], [1, 11], [3, 4]].forEach(([k, v], i) => { const f = ease.out(clamp((t - .8 - (2 - i) * .25) / .5, 0, 1)), y = 52 + i * 16, on = !i && t > 2.1; if (f <= 0) return; rrect(c, 14, y, 72, 13, 4); c.fillStyle = on ? COL[2] : T.cell; c.fill(); block(c, 16, y + 2, 9, k); text(c, String(Math.round(v * f)), 81, y + 7, 9, on ? '#fff' : T.ink, { w: 800, al: 'right' }); }); }],
  t: { n: SALES, secs: 13, wait: 4.2, deal(s, r, st) { if (!st.l) { st.l = s.rng.shuffle([3, 5, 6, 8, 9, 11, 14]); st.p = Object.fromEntries(s.ids.map(i => [i, PURSE])); st.more = 0; } const more = st.more; return { l: st.l, v: st.l[r] + more, more, p: { ...st.p } }; }, fits: (p, q, id) => p >= 0 && p <= q.p[id], judge(s, q, pick, st) { const l = s.alive(), top = Math.max(0, ...l.map(i => pick[i] ?? 0)), w = l.filter(i => pick[i] === top); if (!top) { st.more = 0; return {}; } if (w.length > 1) { st.more = q.v; return {}; } st.more = 0; st.p[w[0]] -= top; return { [w[0]]: q.v }; } },
  think(b, q, r) { const left = q.l.slice(r).reduce((a, v) => a + v, 0), p = q.p[b.id]; return clamp(Math.round(p * q.v / left * (.7 + b.rng() * 1.1) * (r === SALES - 1 ? 3 : 1)), 0, p); },
}, Encan);
