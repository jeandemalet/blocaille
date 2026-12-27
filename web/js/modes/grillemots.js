// Grille de mots : la même grille pour tous. On glisse d'une lettre à sa voisine ; un mot pris disparaît, et les lettres du dessus tombent.
import { T, COL, SLOT, onColor, rrect, text } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, line } from '../core/mini.js';
import { q as Q, l as L } from '../core/art.js';
import * as lex from '../core/lexique.js';
import { known } from './petitbac.js';
import { tile } from './pluslong.js';

const S = 5, U = 6, SECS = 100, BAG = 'E'.repeat(14) + 'A'.repeat(9) + 'I'.repeat(8) + 'S'.repeat(7) + 'N'.repeat(6) + 'R'.repeat(7) + 'T'.repeat(6) + 'O'.repeat(6) + 'U'.repeat(5) + 'L'.repeat(5) + 'DDDDCCCCMMMPPPGGBBFFHHVVJXZYQ', RARE = 'JXZYQHVFB', PTS = [0, 0, 0, 1, 2, 4, 7, 11, 15], pay = (w, gold) => PTS[Math.min(8, w.length)] * (gold ? 2 : 1), LAST = 20, DARE = 6, NUM = { 4: 'quatre', 5: 'cinq', 6: 'six', 7: 'sept' };
/** Un défi : tiré d'un mot qui se trouve dans la grille au moment où il est lancé. */
const meets = (q, w) => q[0] === 'n' ? w.length === q[1] : q[0] === 'a' ? w.length > 3 && w.startsWith(q[1]) : q[0] === 'z' ? w.length > 3 && w.endsWith(q[1]) : w.length > 3 && w.includes(q[1]);
const dare = q => q[0] === 'n' ? `Un mot de ${NUM[q[1]]} lettres` : q[0] === 'a' ? `Un mot qui commence par ${q[1]}` : q[0] === 'z' ? `Un mot qui finit par ${q[1]}` : `Un mot avec ${q[1]} dedans`;
/** La grille : des colonnes de tuiles, du bas vers le haut. */
export class Board {
  constructor() { this.col = Array.from({ length: S }, () => []); }
  put(l) { for (const [x, i, k, g] of l) this.col[x].push({ i, k, g }); }
  cut(ids) { this.col = this.col.map(l => l.filter(e => !ids.includes(e.i))); }
  find(i) { for (let x = 0; x < S; x++) for (let y = 0; y < this.col[x].length; y++) if (this.col[x][y].i === i) return { x, y, ...this.col[x][y] }; return null; }
  /** Un chemin tient-il encore : des tuiles présentes, voisines, jamais deux fois la même ? */
  read(ids) { let w = '', p = null, gold = false; if (new Set(ids).size !== ids.length) return null; for (const i of ids) { const e = this.find(i); if (!e || p && Math.max(Math.abs(p.x - e.x), Math.abs(p.y - e.y)) !== 1) return null; w += e.k; gold ||= !!e.g; p = e; } return { w, gold }; }
  /** Tous les mots de la grille, avec leur chemin. */
  words(min = 3) {
    const out = new Map(), go = (x, y, node, w, path) => { const e = this.col[x]?.[y]; if (!e || path.includes(e.i)) return; let v = 0, n = node; for (const k of e.k) { v = lex.arc(n, k.charCodeAt(0) - 65); if (!v) return; n = lex.next(v); } const u = w + e.k, p = [...path, e.i]; if (lex.ends(v) && u.length >= min && !out.has(u)) out.set(u, p); if (n && u.length < 9) for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) if (dx || dy) go(x + dx, y + dy, n, u, p); };
    for (let x = 0; x < S; x++) for (let y = 0; y < U; y++) go(x, y, lex.start(), '', []); return out;
  }
}
const SPOTS = [1.5, 8.9, 16.3];
export const grillemots = {
  id: 'grillemots', name: 'Grille de mots', cat: 'culture', secs: SECS, referee: true, trio: true, wide: true, rule: 'Glisse de lettre en lettre pour écrire un mot. Le premier qui le trouve prend les lettres.',
  how: 'Tout le monde joue sur la même grille. Glisse d\'une lettre à sa voisine, même en diagonale, pour écrire un mot d\'au moins trois lettres, puis lâche. Les lettres prises disparaissent, celles du dessus tombent et cassent parfois le mot d\'un autre. Plus le mot est long, plus il rapporte, et une lettre dorée double le tout. Un défi s\'affiche de temps en temps : le premier qui le remplit prend six points. Les vingt dernières secondes comptent double.',
  art: SPOTS.map((y, j) => SPOTS.map((x, i) => Q(x, y, 6.2, i === 2 && !j ? 'Y' : 'B', 1.4)).join('')).join('') + L('M4.600 4.600L12 12H19.400L12 19.400', 'R', 3),
  server(s) {
    const B = new Board(), used = new Set(); let id = 0, going = false, n = 0, q = null, due = 9, last = '';
    /** Le défi suivant, d'un autre genre que le précédent. */
    const ask = () => { const l = [...B.words(4).keys()].filter(w => !used.has(w) && w.length < 8); if (!l.length) { due = s.t() + 4; return; } const w = s.rng.pick(l), m = [...w].slice(1, -1).filter(c => !'AEIOU'.includes(c)), o = ['n', 'a', 'z', 'x'].filter(k => k !== last && (k !== 'n' || w.length > 4) && (k !== 'x' || m.length)), k = s.rng.pick(o); last = k; q = [k, k === 'n' ? w.length : k === 'a' ? w[0] : k === 'z' ? w.slice(-2) : s.rng.pick(m)]; due = s.t() + 17; s.all({ q }); };
    /** Une lettre du sac : jamais deux fois la même rare, trois rares au plus, et assez de voyelles. */
    const draw_ = all => { const rare = all.filter(k => RARE.includes(k)), vow = all.filter(k => 'AEIOU'.includes(k)).length; let c; do c = s.rng.pick([...BAG]); while (RARE.includes(c) && (rare.length > 2 || rare.includes(c)) || vow < all.length * .42 && !'AEIOU'.includes(c)); all.push(c); return c; };
    /** De nouvelles lettres : la meilleure de plusieurs pioches, pour qu'il reste toujours des mots. */
    const fill = () => { const hole = B.col.map(l => U - l.length); let best = null, top = -1; for (let k = 0; k < 7 && top < 90; k++) { const add = [], all = B.col.flat().map(e => e.k[0]); hole.forEach((h, x) => { for (let y = 0; y < h; y++) { const c = draw_(all); add.push([x, id + add.length, c === 'Q' ? 'QU' : c, 0]); } }); const C = new Board(); C.col = B.col.map(l => [...l]); C.put(add); const v = [...C.words().keys()].filter(w => !used.has(w)).reduce((a, w) => a + (w.length > 3 ? 2 : 1), 0); if (v > top) { top = v; best = add; } } if (n++ % 3 === 0 && best.length && B.col.flat().filter(e => e.g).length < 3) best[s.rng.int(best.length)][3] = 1; id += best.length; B.put(best); return best; };
    return {
      init: () => { going = true; }, tick(t) { if (going && lex.ready()) { going = false; s.all({ a: fill() }); } if (!going && t > due && t < SECS - 6) ask(); },
      on(who, d) { if (!Array.isArray(d.w) || d.w.length < 2 || d.w.length > 9 || s.t() > SECS || s.t() < 0) return; const e = B.read(d.w); if (!e) return s.to(who, { no: 0 }); if (e.w.length < 3 || !lex.has(e.w)) return s.to(who, { no: 1 }); if (used.has(e.w)) return s.to(who, { no: 2 }); used.add(e.w); const won = q && meets(q, e.w), v = (pay(e.w, e.gold) + (won ? DARE : 0)) * (s.t() > SECS - LAST ? 2 : 1); if (won) { q = null; due = s.t() + 7; } B.cut(d.w); s.add(who, v); s.all({ m: [who, e.w, v], x: d.w, a: fill(), ...(won ? { won: 1 } : {}) }); },
    };
  },
  client: g => new Grid(g),
  bot(b) {
    const B = new Board(), used = new Set(); let at = 1e15, p = null, k = 0, easy = null, q = null; const wait = () => lerp(8200, 3000, b.level) * (.55 + b.rng() * .9); return {
      on(f, d) { if (f !== -1) return; if (d.q) q = d.q; if (d.won) q = null; if (d.x) { B.cut(d.x); used.add(d.m[1]); } if (d.a) { B.put(d.a); if (at > 1e14) at = Math.max(b.now(), b.at) + wait(); } if (p && !B.read(p) || d.no !== undefined) { p = null; b.cast({ p: [] }); at = b.now() + wait() * .5; } },
      tick() {
        if (b.now() < at) return; if (!p) { easy ??= new Set(known()); const l = [...B.words()].filter(([w]) => !used.has(w)); if (!l.length) { at = b.now() + 1500; return; } const cap = 3 + Math.round(b.level * 2.2 + b.rng() * 1.4 - .4), e = l.filter(([w]) => easy.has(w) && w.length <= cap + 1), m = l.filter(([w]) => w.length <= cap && w.length >= Math.min(cap - 1, 4)), z = l.filter(([w]) => w.length < 5); const T_ = q && b.rng() < lerp(.15, .5, b.level) ? l.filter(([w]) => meets(q, w) && w.length <= cap + 1) : []; p = b.rng.pick(T_.length ? T_ : e.length && b.rng() < .6 ? e : m.length ? m : z.length ? z : l)[1]; k = 0; }
        if (k < p.length) { b.cast({ p: p.slice(0, ++k) }); at = b.now() + lerp(260, 130, b.level) + b.rng() * 60; return; } b.send({ w: p }); b.cast({ p: [] }); p = null; at = b.now() + wait();
      },
    };
  },
};
class Grid {
  constructor(g) { this.g = g; this.B = new Board(); this.path = []; this.others = {}; this.pos = new Map(); this.gone = []; this.feed = []; this.used = new Set(); }
  layout() { const A = this.g.area, land = A.w > A.h * 1.1, q = Math.min(land ? A.w * .6 / S : (A.w - 14) / S, (A.h - (land ? 14 : 118)) / U, 92), x = land ? A.x + A.w - q * S - Math.max(14, (A.w * .5 - q * S) / 2) : A.x + (A.w - q * S) / 2, y = land ? A.y + (A.h - q * U) / 2 : A.y + 106 + Math.max(0, (A.h - 118 - q * U) * .4); this.G = { q, x, y }; this.H = land ? { x: A.x + (x - A.x) / 2, y: A.y + 30 + A.h * .2, w: x - A.x - 24, land, dy: A.y + 24 + A.h * .06 } : { x: A.x + A.w / 2, y: y - 36, w: A.w - 24, land, dy: y - 84 }; this.pos.clear(); }
  xy(x, y) { const G = this.G; return { x: G.x + (x + .5) * G.q, y: G.y + (U - .5 - y) * G.q }; }
  tellMe(s) { this.say = { s, t: performance.now() }; }
  on(f, d) {
    const g = this.g, now = performance.now(); if (f !== -1) { if (Array.isArray(d.p)) this.others[f] = { p: d.p, t: now }; return; }
    if (d.no !== undefined) { this.tellMe(['Trop tard', 'Pas dans le dictionnaire', 'Déjà pris'][d.no]); g.sfx(d.no ? 'bad' : 'drop', { vol: .5 }); g.buzz('twice'); }
    if (d.x) {
      const [id, w, v] = d.m, me = id === g.id; this.used.add(w); let cx = 0, cy = 0; d.x.forEach((i, j) => { const e = this.B.find(i), p = this.pos.get(i); if (!e || !p) return; cx += p.x / d.x.length; cy += p.y / d.x.length; this.gone.push({ x: p.x, y: p.y, k: e.k, id, t: now + j * 26 }); this.pos.delete(i); }); this.B.cut(d.x); delete this.others[id]; this.feed.unshift({ w, v, id, t: now }); if (this.feed.length > 7) this.feed.pop(); if (cx) { g.gain(v, cx, cy, { color: g.color(id), size: me ? 34 + v * 1.4 : 24 }); g.fx.burst(cx, cy, SLOT[id], me ? 18 : 10, 300, 9); }
      if (me) { chord(clamp(w.length - 3, 0, 6), 3 + (w.length > 5), .8); g.buzz('heavy'); if (v > 6) g.fx.shake(8); } else g.note(w.length, { vol: .3 }); if (d.x.some(i => this.path.includes(i))) { this.path = []; this.tellMe(`${g.name(id)} l'a pris`); g.sfx('steal', { vol: .6 }); g.buzz('fall'); }
    }
    if (d.q) { this.q = d.q; this.qt = now; g.sfx('flag', { vol: .5 }); g.buzz('click'); } if (d.won) { this.took = { id: d.m[0], t: now }; this.q = null; g.sfx(d.m[0] === g.id ? 'win' : 'steal', { vol: .5 }); }
    if (d.a) { this.B.put(d.a); if (this.path.length && !this.B.read(this.path)) { this.path = []; this.tellMe('Les lettres sont tombées'); g.sfx('drop', { vol: .5 }); g.buzz('click'); } }
  }
  /** La tuile sous le doigt ; en glissant, il faut passer près du centre pour garder les diagonales faciles. */
  under(p, near) { const G = this.G; if (!G) return null; const x = Math.floor((p.x - G.x) / G.q), y = U - 1 - Math.floor((p.y - G.y) / G.q), e = this.B.col[x]?.[y]; if (!e) return null; const o = this.xy(x, y); return !near || Math.hypot(p.x - o.x, p.y - o.y) < G.q * .43 ? e.i : null; }
  tell() { this.g.cast({ p: this.path }); }
  down(p) { const g = this.g, i = this.under(p); if (i == null || !g.plays || g.t() < 0) return; this.path = [i]; this.hold = true; this.say = null; this.was = p; g.note(0, { vol: .5 }); g.buzz('tick'); this.tell(); }
  move(p) { if (!this.hold) return; const a = this.was ?? p, n = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / (this.G.q * .2)) || 1; for (let k = 1; k <= n; k++) this.reach({ x: lerp(a.x, p.x, k / n), y: lerp(a.y, p.y, k / n) }); this.was = p; }
  reach(p) {
    const g = this.g, l = this.path, i = l.length ? this.under(p, true) : null; if (i == null || i === l.at(-1)) return; if (i === l.at(-2)) { l.pop(); g.sfx('tap', { vol: .3, rate: .8 }); this.tell(); return; } if (l.includes(i) || l.length >= 9 || !this.B.read([...l, i])) return; l.push(i); g.note(l.length - 1, { vol: .55 }); g.buzz('tick'); this.tell();
  }
  up() {
    if (!this.hold) return; this.hold = false; const g = this.g, l = this.path, e = l.length > 1 ? this.B.read(l) : null; this.path = []; this.tell(); if (!e) return; if (e.w.length < 3) { this.tellMe('Trois lettres au moins'); g.sfx('drop', { vol: .4 }); return; }
    if (this.used.has(e.w) || lex.ready() && !lex.has(e.w)) { this.tellMe(this.used.has(e.w) ? `${e.w} est déjà pris` : `${e.w} n'existe pas`); g.sfx('bad', { vol: .45 }); g.buzz('twice'); return; } g.send({ w: l }); g.sfx('place', { vol: .6 });
  }
  draw(c, dt) {
    const g = this.g, now = performance.now(); if (!this.G) this.layout(); const G = this.G, H = this.H, q = G.q, z = q - 7;
    if (this.pilot && g.live() && now > (this.pn ?? 0)) { this.pn = now + 200; if (!this.go) { const l = [...this.B.words(4)].filter(([w]) => !this.used.has(w)); this.go = l.length ? [...g.rng.pick(l)[1]] : null; this.gi = 0; this.pn = now + 900; } else { const e = this.B.find(this.go[this.gi]), o = e && this.xy(e.x, e.y); if (!o) { this.up(); this.go = null; } else { this.gi++ ? this.move(o) : this.down(o); if (this.gi >= this.go.length) { this.up(); this.go = null; this.pn = now + 1300; } } } }
    box(c, G.x - 5, G.y - 5, q * S + 10, q * U + 10, 16, T.cell); const sel = {}; for (const [f, e] of Object.entries(this.others)) if (now - e.t < 4000) for (const i of e.p) sel[i] = +f;
    c.save(); rrect(c, G.x - 5, G.y - 5, q * S + 10, q * U + 10, 16); c.clip(); let thud = false;
    this.B.col.forEach((l, x) => l.forEach((e, y) => {
      const o = this.xy(x, y); let p = this.pos.get(e.i); if (!p) this.pos.set(e.i, p = { x: o.x, y: Math.min(o.y, G.y) - q * (1 + y * .35), v: 0 }); p.x = o.x; if (p.y < o.y - .5 && (g.live() || g.t() < 0)) { p.v += dt * 3400; p.y += p.v * dt; if (p.y >= o.y) { thud ||= p.v > 500; p.y = o.y; p.v = 0; } } else { p.y = o.y; p.v = 0; }
      const mine = this.path.includes(e.i), w = sel[e.i], s = z * (mine ? .94 : 1); tile(c, p.x - s / 2, p.y - s / 2, s, e.k === 'QU' ? 'Qu' : e.k, mine ? { col: g.color(g.id), ink: onColor(g.id), lift: .03 } : e.g ? { col: COL[3], ink: '#16181D' } : undefined); if (w !== undefined && !mine) { c.strokeStyle = g.color(w); c.lineWidth = 4; rrect(c, p.x - z / 2 + 2, p.y - z / 2 + 2, z - 4, z - 4, z * .15); c.stroke(); }
    })); if (thud && now - (this.tt ?? 0) > 90) { this.tt = now; g.sfx('place', { vol: .22, rate: .8 }); }
    const link = (l, col, w, a) => { const P = l.map(i => this.pos.get(i)).filter(Boolean); if (P.length < 2) return; c.globalAlpha = a; line(c, col, w, ...P.map(p => [p.x, p.y])); c.globalAlpha = 1; }; for (const [f, e] of Object.entries(this.others)) if (now - e.t < 4000) link(e.p, g.color(+f), 7, .5); link(this.path, onColor(g.id), q * .1, .4); c.restore();
    this.gone = this.gone.filter(e => now - e.t < 300); for (const e of this.gone) { const k = clamp((now - e.t) / 300, 0, 1), s = z * (1 + k * .25) * (1 - k * k); if (s > 2) tile(c, e.x - s / 2, e.y - s / 2, s, e.k, { col: g.color(e.id), ink: onColor(e.id) }); }
    this.dare(c, now); if (!this.dbl && g.t() > SECS - LAST) { this.dbl = true; g.side = 'Compte double'; g.sfx('warn', { vol: .6 }); g.buzz('heavy'); }
    const w = this.path.length ? this.B.read(this.path) : null, say = this.say && now - this.say.t < 1300 ? this.say : null; if (w) { const ok = w.w.length > 2 && lex.has(w.w) && !this.used.has(w.w); c.font = '800 28px Lexend, sans-serif'; const W = Math.min(H.w - 60, c.measureText(w.w).width + 34); box(c, H.x - W / 2, H.y - 23, W, 46, 13, ok ? g.color(g.id) : T.panel); text(c, w.w, H.x, H.y + 1, 28, ok ? onColor(g.id) : T.ink, { w: 800, max: W - 20 }); if (ok) text(c, '+' + (pay(w.w, w.gold) + (this.q && meets(this.q, w.w) ? DARE : 0)) * (this.dbl ? 2 : 1), H.x + W / 2 + 8, H.y + 1, 20, T.ink, { w: 800, al: 'left' }); }
    else if (say) text(c, say.s, H.x, H.y, 19, T.ink, { w: 700, max: H.w }); else if (!this.feed.length) text(c, g.plays ? 'Glisse sur les lettres' : '', H.x, H.y, 18, T.sub, { w: 700, max: H.w }); else if (!H.land) this.last(c, now, H.x, H.y, H.w);
    if (H.land) this.feed.slice(0, 5).forEach((e, i) => this.chip(c, e, H.x, H.y + 58 + i * 36, i ? 1 : ease.back(clamp((now - e.t) / 260, 0, 1)), 1 - i * .16));
  }
  /** Le défi en cours, ou celui qui vient de le prendre. */
  dare(c, now) {
    const g = this.g, H = this.H, w = this.took && now - this.took.t < 1700 ? this.took : null, s = w ? (w.id === g.id ? 'Défi rempli' : `${g.name(w.id)} l'a eu`) : this.q ? dare(this.q) : null; if (!s) return; const k = ease.back(clamp((now - (w ? w.t : this.qt)) / 300, 0, 1)), col = w ? g.color(w.id) : COL[2], ink = w ? onColor(w.id) : '#fff';
    c.font = '700 17px Lexend, sans-serif'; const m = c.measureText(s).width, W = Math.min(H.w, m + (w ? 28 : 66)); c.save(); c.translate(H.x, H.dy); c.scale(k, k); box(c, -W / 2, -17, W, 34, 11, col); text(c, s, w ? 0 : -19, 1, 17, ink, { w: 700, max: W - (w ? 20 : 60) }); if (!w) { box(c, W / 2 - 42, -12, 36, 24, 8, '#fff'); text(c, '+' + DARE, W / 2 - 24, 1, 15, COL[2], { w: 800 }); } c.restore();
  }
  chip(c, e, x, y, k, a = 1) { c.font = '800 17px Lexend, sans-serif'; const w = c.measureText(e.w).width + 22; c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(k, k); box(c, -w / 2, -15, w, 30, 9, this.g.color(e.id)); text(c, e.w, 0, 1, 17, onColor(e.id), { w: 800 }); c.restore(); }
  /** Les derniers mots pris, à la file. */
  last(c, now, x, y, max) { c.font = '800 17px Lexend, sans-serif'; const l = []; let W = 0; for (const e of this.feed) { const w = c.measureText(e.w).width + 30; if (W + w > max) break; W += w; l.push([e, w]); } let X = x - W / 2; l.forEach(([e, w], i) => { this.chip(c, e, X + w / 2, y, i ? 1 : ease.back(clamp((now - e.t) / 260, 0, 1)), 1 - i * .14); X += w; }); }
}
grillemots.demo = [5.6, (c, t) => {
  const M = ['LURE', 'MATU', 'PION', 'ESRA'], NEW = ['S', 'CAT', 'I', 'M'], W = [[0, 1], [1, 1], [1, 2], [1, 3], [2, 2], [3, 2]], z = 20.5, x0 = 9, y0 = 13, n = clamp(Math.floor((t - .5) / .3), 0, 6), off = t > 2.9, k = clamp((t - 2.9) / .25, 0, 1), f = Math.max(0, t - 3.1); box(c, x0 - 2, y0 - 2, z * 4 + 4, z * 4 + 4, 5, T.cell);
  c.save(); rrect(c, x0 - 2, y0 - 2, z * 4 + 4, z * 4 + 4, 5); c.clip(); const P = (x, y) => [x0 + x * z + 1, y0 + y * z + 1], hit = (x, y) => W.findIndex(p => p[0] === x && p[1] === y), put = (x, from, to, l, o) => { const y = off ? Math.min(to, from + 34 * f * f) : from, p = P(x, y); tile(c, p[0], p[1], z - 2, l, o); };
  for (let x = 0; x < 4; x++) { let lost = 0; for (let y = 3; y >= 0; y--) { const i = hit(x, y), on = i >= 0 && i < n; if (i >= 0) { lost++; if (k < 1) { const s = (z - 2) * (1 - k * k), p = P(x, y); tile(c, p[0] + (z - 2 - s) / 2, p[1] + (z - 2 - s) / 2, s, M[y][x], on ? { col: COL[1], ink: '#fff', lift: .03 } : undefined); } } else put(x, y, y + lost, M[y][x], x === 2 && y === 0 ? { col: COL[3], ink: '#16181D' } : undefined); } if (off) [...NEW[x]].forEach((l, j) => put(x, -1 - j, lost - 1 - j, l)); }
  if (!off && n > 1) { c.globalAlpha = .45; line(c, '#fff', 2.4, ...W.slice(0, n).map(([x, y]) => [x0 + (x + .5) * z, y0 + (y + .5) * z])); c.globalAlpha = 1; } c.restore(); if (off && t < 4.2) text(c, '+7', 50, 50 - (t - 2.9) * 9, 15 * ease.back(clamp((t - 2.9) / .25, 0, 1)), COL[1], { w: 800 });
}];
