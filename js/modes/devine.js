// Devine : un nombre secret à deux chiffres, le même pour tous. Quatre façons de le trouver : l'étau, l'écart, les indices et la devinette.
import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { C, q as Q } from '../core/art.js';
import { k01, pop } from '../core/mini.js';
import { key, press, box, line, now, born, inkOn } from '../core/kit.js';
import { Rush } from './coups.js';

const SECS = 100, LAST = 15, LO = 10, HI = 99, NAME = { etau: 'Plus ou moins', ecart: 'Chaud ou froid', indices: 'Les indices', enigme: 'La devinette' }, HOLD = { etau: 1.5, ecart: 1.5, indices: 2.6, enigme: 2.6 }, CAP = { etau: 34, ecart: 26, indices: 28, enigme: 18 }, EACH = 4.6;
const digits = v => (v / 10 | 0) + v % 10, CLUE = {
  par: [a => v => v % 2 === a, a => a ? 'Il est impair' : 'Il est pair'], mul: [a => v => v % a === 0, a => `C'est un multiple de ${a}`], som: [a => v => digits(v) === a, a => `Ses deux chiffres font ${a}`], has: [a => v => String(v).includes(String(a)), a => `Il a un ${a}`],
  sup: [a => v => v > a, a => `Plus grand que ${a}`], inf: [a => v => v < a, a => `Plus petit que ${a}`], pre: [a => v => Math.abs(v - a) <= 5, a => `À cinq près de ${a}`], dif: [a => v => Math.abs((v / 10 | 0) - v % 10) === a, a => a ? `Ses chiffres ont ${a} d'écart` : 'Deux chiffres pareils'], not: [a => v => !String(v).includes(String(a)), a => `Il n'a pas de ${a}`],
}, fits = ([t, a], v) => CLUE[t][0](a)(v), tells = ([t, a]) => CLUE[t][1](a), ALL = Array.from({ length: HI - LO + 1 }, (_, i) => i + LO);
/** Le secret numéro k, le même sur tous les téléphones, et de quoi le trouver. */
const secret = (seed, k) => {
  const r = rng(mix(seed, 6100 + k)), R = rng(mix(seed, 6099)), bag = [...R.shuffle(['enigme', 'indices', 'ecart']), ...R.shuffle(['enigme', 'indices', 'etau', 'ecart'])], kind = k ? bag[(k - 1) % bag.length] : 'etau', v = LO + 1 + r.int(HI - LO - 1), G = { k, kind, v };
  if (kind === 'enigme') {
    const a = 3 + r.int(38), l = [v <= 50 && ['Son double fait', 2 * v], v <= 48 && ['Son double, plus cinq :', 2 * v + 5], v % 2 === 0 && ['Sa moitié fait', v / 2], ['Avec ' + a + ', il fait', v + a], v > a + 5 && ['Pour faire cent, il lui manque', 100 - v], v < 34 && ['Son triple fait', 3 * v], v < 50 && ['Lui et le suivant font', 2 * v + 1], v > a + 11 && [`Si on lui retire ${a}, il reste`, v - a], v % 3 === 0 && v > 29 && ['Son tiers fait', v / 3], v % 5 === 0 && ['Un cinquième de lui, c\'est', v / 5], v < 26 && ['Quatre fois lui font', 4 * v]].filter(Boolean); G.ask = r.pick(l);
  }
  if (kind === 'indices') {
    for (let t = 0; t < 80; t++) {
      const m = [3, 4, 5, 6, 7, 8, 9, 11].filter(d => v % d === 0), d = r.pick(String(v).split('')), no = r.pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter(x => !String(v).includes(x))), l = r.shuffle([['par', v % 2], m.length && ['mul', r.pick(m)], ['som', digits(v)], ['has', +d], v > 25 && ['sup', (v - 3 - r.int(14)) / 5 | 0], v < 85 && ['inf', 1 + (v + 3 + r.int(14)) / 5 | 0], ['pre', 5 * Math.round((v + r.int(7) - 3) / 5)], ['dif', Math.abs((v / 10 | 0) - v % 10)], ['not', no]].filter(Boolean)).map(([t, a]) => [t, t === 'sup' || t === 'inf' ? a * 5 : a]).filter(e => fits(e, v)).slice(0, 4), left = [1, 2, 3, 4].map(n => ALL.filter(x => l.slice(0, n).every(e => fits(e, x))).length);
      G.clues = l; if (l.length === 4 && left[0] > 7 && left[1] > 2 && left[3] < 4 && left[3] < left[1]) break;
    }
  } return G;
};
/** Ce que vaut le secret : l'étau grossit à chaque essai raté, les indices font baisser. */
const worth = (G, n, c) => ({ etau: Math.min(9, 2 + n), ecart: 4, enigme: 3, indices: [6, 6, 5, 4, 3][c] })[G.kind];
export const devine = {
  id: 'devine', name: 'Devine', cat: 'calcul', rule: 'Un nombre secret à deux chiffres. Trouve-le avant les autres.', secs: SECS, referee: true, trio: true,
  how: 'Tape deux chiffres et l\'essai part tout seul. Tout le monde voit tous les essais, alors ne donne pas la réponse au voisin, et il faut attendre un peu entre deux. Quatre épreuves se mélangent. Plus ou moins : chaque essai raté resserre l\'étau et fait grossir le lot. Chaud ou froid : on te dit seulement de combien tu t\'es trompé. Les indices : ils arrivent un par un, et le lot baisse à chaque fois. La devinette : un petit calcul à l\'envers. La fin compte double.',
  art: `<text x="12" y="17.5" font-family="Lexend" font-weight="800" font-size="18" text-anchor="middle" fill="${C.K}">?</text>` + Q(1, 9.5, 5, 'B') + Q(18, 9.5, 5, 'R'),
  demo: [5, (c, t) => {
    const two = t > 2.6, u = two ? t - 2.6 : t; text(c, two ? 'Chaud ou froid' : 'Plus ou moins', 50, 10, 10, T.sub, { w: 700 }); box(c, 8, 74, 84, 7, 3.5, T.cell); const g = two ? [[30, 'à 12', 2, .4], [42, '', 1, 1.5]] : [[60, 'trop grand', 1, .3], [24, 'trop petit', 2, 1.1], [42, '', 1, 1.9]]; if (!two) { const lo = u > 1.4 ? 24 : 10, hi = u > .6 ? 60 : 99; box(c, 8 + (lo - 10) * .94, 74, (hi - lo) * .94, 7, 3.5, T.sub); }
    g.forEach(([v, s, w, a]) => { if (u < a) return; block(c, 8 + (v - 10) * .94 - 6, 71.5, 12, w, pop(u, a, .15)); }); const e = g.filter(e => u >= e[3]).at(-1); if (e) { text(c, String(e[0]), 50, 38, 34 * (.8 + .2 * pop(u, e[3], .2)), e[1] ? T.ink : COL[e[2]], { w: 800 }); if (e[1]) text(c, e[1], 50, 60, 10.5, T.sub, { w: 700 }); else text(c, '+4', 82, 34, 15, COL[e[2]], { w: 800 }); } else text(c, '?', 50, 38, 34, T.sub, { w: 800 });
  }],
  server(s) {
    let G = null, k = -1, open = false, lo, hi, n, c, at, last; const ask = () => { G = secret(s.seed, ++k); lo = LO; hi = HI; n = 0; c = G.kind === 'indices' ? 1 : 0; at = s.t(); last = {}; open = true; s.all({ k, c }); };
    return {
      tick(t) { if (k < 0) return ask(); if (!open) return; if (G.kind === 'indices' && c < 4 && t > at + c * EACH) { c++; s.all({ k, c, more: 1 }); } if (t > at + CAP[G.kind]) { open = false; s.all({ k, no: 1 }); s.after(2, ask); } },
      on(id, d) {
        const t = s.t(), v = d.v; if (!open || d.k !== k || !Number.isInteger(v) || v < LO || v > HI || t < (last[id] ?? -9) + HOLD[G.kind] - .3) return; last[id] = t; if (v === G.v) { open = false; const p = worth(G, n, c) * (t > SECS - LAST ? 2 : 1); s.add(id, p); s.all({ k, w: id, v, p }); s.after(1.8, ask); return; }
        n++; if (G.kind !== 'ecart') { if (v < G.v) lo = Math.max(lo, v + 1); else hi = Math.min(hi, v - 1); } s.all({ k, f: id, v, n });
      },
    };
  },
  client: g => new Devine(g),
  bot(b) {
    let G = null, tried = [], c = 0, at = 1e9, last = -9; const can = () => ALL.filter(v => tried.every(x => x !== v && (G.kind === 'ecart' ? Math.abs(x - G.v) === Math.abs(x - v) : (x < G.v) === (x < v))) && (G.clues ?? []).slice(0, c).every(e => fits(e, v)));
    const plan = () => { const t = Math.max(0, b.t()), lv = b.level, m = can().length; let w = { etau: lerp(3, 1, lv), ecart: lerp(5.4, 2, lv), indices: m <= lerp(2, 8, lv) ? lerp(5, 2, lv) + m * .15 : c > 3 ? 4 : 99, enigme: lerp(10, 3.6, lv) }[G.kind]; at = Math.max(t, last + HOLD[G.kind]) + w * (.45 + b.rng() * .95); };
    return {
      on(_, d) { if (d.w !== undefined || d.no) { at = 1e9; return; } if (d.f !== undefined) { tried.push(d.v); if (at > 1e8 || G.kind !== 'enigme') plan(); return; } if (d.more) { c = d.c; plan(); return; } if (d.k !== undefined) { G = secret(b.seed, d.k); tried = []; c = d.c; last = -9; plan(); } },
      tick(t) { if (t < at || !b.live()) return; const l = can(); last = t; at = 1e9; let v = b.rng.pick(l); if (G.kind === 'etau') v = l[Math.round(clamp(.5 + (b.rng() - .5) * (1.2 - b.level * .7), 0, 1) * (l.length - 1))]; if (G.kind === 'enigme') v = b.rng() < .2 * (1.3 - b.level) ? clamp(G.v + b.rng.pick([1, -1, 10, -10]), LO, HI) : G.v; b.send({ k: G.k, v }); },
    };
  },
};
class Devine {
  constructor(g) { this.g = g; this.G = null; this.a = LO; this.z = HI; this.log = []; this.typed = ''; this.next = 0; this.won = null; this.rush = new Rush(g, SECS, LAST); }
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar, C = lie ? 3 : 5, R = 10 / C; let s; if (lie) { s = Math.min((A.h - 10) / 4, A.w * .36 / 3, 88); const x = A.x + A.w - s * 3 - 8, y = A.y + (A.h - 4 * s) / 2; this.pad = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, i) => ({ d, x: x + (i === 9 ? 1 : i % 3) * s, y: y + (i / 3 | 0) * s, w: s - 8, h: s - 8 })); this.B = { x: A.x + 10, y: A.y + 4, w: x - A.x - 34, h: A.h - 12 }; }
    else { s = Math.min((A.w - 20) / 5, 84, A.h * .15); const y = A.y + A.h - 2 * s - 6; this.pad = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, i) => ({ d, x: A.x + (A.w - 5 * s) / 2 + i % 5 * s + 4, y: y + (i / 5 | 0) * s, w: s - 8, h: s - 8 })); this.B = { x: A.x + 16, y: A.y, w: A.w - 32, h: y - A.y - 10 }; }
    const B = this.B, x = B.x + B.w / 2, w = Math.min(B.w - 16, 560); this.S = { x, y: B.y + B.h * (lie ? .56 : .58), s: Math.min(B.h * .28, 120) }; this.R = { x: x - w / 2, w, y: B.y + B.h * .84 }; this.rows = { x, y: B.y + Math.max(44, B.h * .13), h: Math.min(34, B.h * .3 / 4 + 4), w: Math.min(B.w, 420) };
  }
  on(_, d) {
    const g = this.g, n = now(), S = this.S; if (d.k === undefined) return; if (d.w !== undefined || d.no) { this.won = { w: d.w ?? -1, v: d.v ?? this.G?.v, t: n }; this.typed = ''; if (d.no) { g.sfx('pass', { vol: .6 }); return; } this.log.push({ id: d.w, v: d.v, t: n, ok: 1 }); if (d.w === g.id) { chord(4, 4, .9); g.buzz('heavy'); g.gain(d.p, S.x + S.s, S.y - S.s * .4, { size: 34 + d.p }); } else g.sfx('steal', { vol: .6 }); g.fx.burst(S.x, S.y, SLOT[d.w], 24, 340, 12); g.fx.shake(8); return; }
    if (d.f !== undefined) { const v = this.G.v, up = d.v < v; this.n = d.n; this.log.push({ id: d.f, v: d.v, t: n, up, d: Math.abs(d.v - v) }); if (this.G.kind !== 'ecart') { if (up) this.lo = Math.max(this.lo, d.v + 1); else this.hi = Math.min(this.hi, d.v - 1); } g.sfx(d.f === g.id ? 'place' : 'tap', { vol: d.f === g.id ? .8 : .5, rate: up ? 1.25 : .8 }); if (d.f === g.id) g.buzz('twice'); return; }
    if (d.more) { this.c = d.c; this.ct = n; g.sfx('pick', { vol: .5 }); return; } this.G = secret(g.seed, d.k); this.c = d.c; this.n = 0; this.won = null; this.lo = LO; this.hi = HI; this.log = []; this.typed = ''; this.next = 0; this.t = this.ct = n; g.sfx('swish', { vol: .5 });
  }
  down(p) { const b = press(this.pad, p, 3); if (b) this.type(b.d); }
  key(e) { if (e.key !== ' ' && +e.key >= 0 && +e.key < 10) this.type(+e.key); if (e.key === 'Backspace') this.typed = ''; }
  type(d) {
    const g = this.g, n = now(); if (!this.G || this.won || !this.typed && !d) return; if (n < this.next) { g.sfx('bad', { vol: .35 }); this.no = n; return; } this.typed += d; g.buzz('click'); g.sfx('tap', { rate: 1.3 }); if (this.typed.length < 2) return; const v = +this.typed; this.typed = '';
    if (v < this.lo || v > this.hi || this.log.some(e => e.v === v)) { this.no = n; this.nv = v; g.sfx('bad', { vol: .5 }); g.fx.shake(5); return; } this.sent = { v, t: n }; this.next = n + HOLD[this.G.kind] * 1000; g.send({ k: this.G.k, v });
  }
  draw(c, dt, t) {
    const { g, R, S, G, B } = this, n = now(); this.pad.forEach(o => key(c, o, String(o.d), { size: o.h * .46, off: n < this.next || !!this.won })); this.rush.look(t); if (!G) return;
    if (this.pilot && g.live() && !this.won && n > Math.max(this.next, this.pn ?? 0)) { this.pn = n + 3000; const l = ALL.filter(v => v >= this.lo && v <= this.hi && this.log.every(e => e.v !== v && (G.kind !== 'ecart' || Math.abs(e.v - v) === e.d)) && (G.clues ?? []).slice(0, this.c).every(e => fits(e, v))), v = G.kind === 'enigme' ? G.v : l[l.length * (.3 + Math.random() * .4) | 0]; for (const d of String(v)) this.type(+d); }
    // L'épreuve, et le lot en jeu
    const p = worth(G, this.n ?? 0, this.c) * this.rush.k, u = born(this.t, 260), z = Math.min(24, B.w * .06), y0 = B.y + 18; text(c, NAME[G.kind], B.x + B.w / 2 - 22, y0, z * (.7 + .3 * u), T.ink, { w: 800 }); if (p !== this.pot) { this.pot = p; this.pt = n; } c.font = `800 ${z}px Lexend, sans-serif`; const w = c.measureText(NAME[G.kind]).width, q = 34 * (.75 + .25 * born(this.pt, 300)), px = B.x + B.w / 2 - 22 + w / 2 + 28; box(c, px - q / 2, y0 - q / 2, q, q, q * .3, this.rush.on ? COL[1] : COL[3]); text(c, String(p), px, y0 + 1, q * .56, this.rush.on ? '#fff' : '#16181D', { w: 800 });
    // Les indices, la devinette, ou les derniers essais
    const L = this.rows, put = (i, s, k, col, o = {}) => { const h = L.h, y = L.y + i * (h + 5), W = Math.min(L.w, s.length * h * .29 + h + (o.pre ? 60 : 0)); c.save(); c.translate(L.x, y + h / 2); c.scale(k, k); box(c, -W / 2, -h / 2, W, h, h * .34, col); text(c, s, o.pre ? 16 : 0, 1, h * .48, o.ink ?? T.ink, { w: 700, max: W - 12 }); if (o.pre) { block(c, -W / 2 + h * .2, -h * .3, h * .6, SLOT[o.pre.id]); text(c, String(o.pre.v), -W / 2 + h * 1.35, 1, h * .56, T.ink, { w: 800 }); } c.restore(); };
    if (G.kind === 'indices') G.clues.slice(0, this.c).forEach((e, i) => put(i, tells(e), i === this.c - 1 ? born(this.ct, 280) : 1, T.panel)); else if (G.kind === 'enigme') { const s = Math.min(24, B.w / G.ask[0].length * 1.7), y = L.y + L.h * 1.3; text(c, G.ask[0], L.x, y, s * u, T.ink, { w: 700 }); text(c, String(G.ask[1]), L.x, y + s * 1.9, s * 1.9 * u, T.ink, { w: 800 }); } else this.log.filter(e => !e.ok).slice(-3).forEach((e, i, l) => put(i, G.kind === 'ecart' ? `à ${e.d}` : e.up ? 'trop petit' : 'trop grand', i === l.length - 1 ? born(e.t, 240) : 1, T.panel, { pre: e, ink: T.sub }));
    if (G.kind !== 'indices' && G.kind !== 'enigme' && !this.log.length) text(c, G.kind === 'etau' ? 'Un essai, et l\'étau se resserre' : 'On te dit de combien tu te trompes', L.x, L.y + L.h * 1.4, 16, T.sub, { w: 600, max: L.w });
    // Le nombre qu'on tape, ou le secret
    const W = this.won, no = n - (this.no ?? 0) < 260 ? Math.sin(n / 14) * 6 : 0, fly = this.sent && n - this.sent.t < 420 ? this.sent.v : null, s = W ? String(W.v) : this.typed ? this.typed + ' ' : fly ?? '?'; text(c, String(s), S.x + no, S.y, S.s * (W ? .9 + .1 * born(W.t) : .9), W ? W.w < 0 ? T.sub : COL[SLOT[W.w]] : this.typed || fly ? T.ink : T.line, { w: 800 }); if (W && W.w >= 0) text(c, W.w === g.id ? 'Trouvé !' : g.name(W.w), S.x, S.y + S.s * .62, 18, T.sub, { w: 700 });
    // La règle, de dix à quatre-vingt-dix-neuf : ce qui reste possible, et tous les essais
    const e = Math.min(1, dt * 9), zoom = G.kind === 'etau', M = (this.hi - this.lo) * .04; this.a = lerp(this.a, zoom ? Math.max(LO, this.lo - M) : LO, e); this.z = lerp(this.z, zoom ? Math.min(HI, this.hi + M) : HI, e); const X = v => R.x + (v - this.a) / (this.z - this.a || 1) * R.w, lo = X(this.lo), hi = X(this.hi); box(c, R.x - 8, R.y - 8, R.w + 16, 16, 8, T.cell); box(c, lo - 6, R.y - 8, hi - lo + 12, 16, 8, T.sub); text(c, String(this.lo), lo, R.y + 30, 19, T.ink, { w: 800 }); if (this.hi > this.lo) text(c, String(this.hi), Math.max(hi, lo + 34), R.y + 30, 19, T.ink, { w: 800 });
    for (const m of this.log) { const x = X(m.v); if (x < R.x - 30 || x > R.x + R.w + 30) continue; const k = born(m.t, 240); block(c, x - 11, R.y - 11, 22, SLOT[m.id], k, m.ok ? 1 : .75); if (G.kind === 'ecart' && !m.ok) text(c, String(m.v), x, R.y - 23, 14, T.ink, { w: 700 }); }
    if (W) { const x = X(W.v), k = born(W.t, 260); line(c, W.w < 0 ? T.sub : COL[SLOT[W.w]], 4, [x, R.y - 14 * k], [x, R.y + 14 * k]); } const cool = clamp((this.next - n) / (HOLD[G.kind] * 1000), 0, 1); if (cool > 0 && !W) box(c, S.x - 70 * cool, S.y + S.s * .55, 140 * cool, 6, 3, COL[SLOT[g.id]]);
  }
}
export { secret, tells };
