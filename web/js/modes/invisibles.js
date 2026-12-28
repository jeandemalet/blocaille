// Les invisibles : personne ne se voit. Il ne reste que les traces de pas, les gâteaux qui diminuent, et l'endroit d'où part un sac de farine.
// On mange pour marquer, on lance de la farine là où l'on croit que quelqu'un se cache. Des chiens invisibles se promènent aussi, et laissent les mêmes pas.
import { T, COL, SLOT, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, o as O, p as P } from '../core/art.js';
import { box, dot, line, eyes, k01 } from '../core/mini.js';
import { Theatre } from './theatre.js';

const W = 100, H = 154, SECS = 80, BODY = 3.6, RUN = 27, HUSH = 13.5, PACE = 5, LOAD = 1.6, BLAST = 10, WHITE = 3.2, BITE = .8, NEAR = 8.5, LAST = 15, DOG = 20, TAU = Math.PI * 2, LIFE = [1.3, 2.8, 6.5], r1 = v => Math.round(v * 10) / 10;
const SHOW = { poivre: ['Du poivre : atchoum !', 7], farine: ['De la farine partout', 2, 10], sacs: ['Farine à volonté', 1, 7], festin: ['Une pièce montée', 4] };
const dogs = n => n < 3 ? 3 : 2, theatre = seed => new Theatre(seed, SHOW, { first: 14, gap: 16, n: 4, until: SECS - 8, salt: 7955 }), fly = d => .42 + d * .0035;
/** La salle : des tables, deux tapis où l'on ne laisse rien, des flaques de farine où l'on laisse tout. */
const room = seed => {
  const r = rng(mix(seed, 9900)), t = [], hit = (l, x, y, w, h, m) => l.some(e => x < e.x + e.w + m && x + w + m > e.x && y < e.y + e.h + m && y + h + m > e.y); for (let i = 0; i < 300 && t.length < 7; i++) { const w = 11 + r.int(17), h = 9 + r.int(12), x = 9 + r() * (W - w - 18), y = 9 + r() * (H - h - 18); if (!hit(t, x, y, w, h, 11)) t.push({ x, y, w, h, k: r.int(3) }); }
  const zone = (n, a, b, l = []) => { for (let i = 0; i < 200 && l.length < n; i++) { const w = a + r() * b, h = a + r() * b, x = 4 + r() * (W - w - 8), y = 4 + r() * (H - h - 8); if (!hit(l, x, y, w, h, 6)) l.push({ x, y, w, h }); } return l; }, rugs = zone(2, 24, 16), flour = zone(4, 17, 13, [...rugs]).slice(rugs.length), spots = [];
  for (let i = 0; i < 900 && spots.length < 16; i++) { const x = 9 + r() * (W - 18), y = 9 + r() * (H - 18); if (!hit(t, x - 5, y - 5, 10, 10, 2) && spots.every(e => Math.hypot(e[0] - x, e[1] - y) > 17)) spots.push([r1(x), r1(y)]); } return { t, rugs, flour, spots };
};
const inside = (l, x, y) => l.some(e => x > e.x && x < e.x + e.w && y > e.y && y < e.y + e.h);
/** On glisse le long des murs et des tables. */
const slide = (R, x, y) => { x = clamp(x, BODY, W - BODY); y = clamp(y, BODY, H - BODY); for (const e of R.t) { const a = x - clamp(x, e.x, e.x + e.w), b = y - clamp(y, e.y, e.y + e.h), d = Math.hypot(a, b); if (d >= BODY) continue; if (d > .01) { x += a / d * (BODY - d); y += b / d * (BODY - d); } else { const l = [[x - e.x, -1, 0], [e.x + e.w - x, 1, 0], [y - e.y, 0, -1], [e.y + e.h - y, 0, 1]].sort((p, q) => p[0] - q[0])[0]; x += l[1] * (l[0] + BODY); y += l[2] * (l[0] + BODY); } } return [x, y]; };
const seats = (seed, ids, R) => { const l = rng(mix(seed, 9950)).shuffle([...R.spots]); return Object.fromEntries(ids.map((id, i) => [id, l[(l.length - 1 - i + l.length) % l.length]])); };

export const invisibles = {
  id: 'invisibles', name: 'Les invisibles', cat: 'nous', secs: SECS, referee: true, trio: true, wide: true, min: 2,
  rule: 'Personne ne te voit, mais tes pas te trahissent. Mange les gâteaux, et lance de la farine sur les autres.',
  how: 'Glisse le pouce pour marcher : loin, tu cours et tes pas se voient bien ; près, tu marches sans presque rien laisser. Arrêté, tu ne laisses rien. À côté d\'un gâteau, tu manges tout seul : un point la bouchée, mais tout le monde voit le gâteau rétrécir. Touche la salle pour y lancer de la farine : six points si tu touches quelqu\'un, qui en perd trois et reste visible trois secondes. Tout le monde voit d\'où part ton sac. Rien ne se voit sur les tapis, tout se voit dans la farine. Des chiens invisibles se promènent aussi. Les quinze dernières secondes comptent double.',
  art: P('M4 21L4 10Q4 3 11 3Q18 3 18 10V21L15.500 19L13.300 21L11 19L8.700 21L6.500 19Z', 'G') + O(8.500, 10, 1.7, 'W') + O(13.500, 10, 1.7, 'W') + O(9, 10.300, .8, 'K') + O(14, 10.300, .8, 'K') + P('M20.500 12.500Q22.200 12.500 22 15Q21.800 16.500 20.600 16.500Q19.500 16.500 19.300 15Q19.200 12.500 20.500 12.500Z', 'R') + O(20.700, 18.300, 1.1, 'R'),
  demo: [5, (c, t) => {
    box(c, 3, 3, 94, 94, 12, ground()); box(c, 8, 60, 30, 28, 5, COL[6]); box(c, 11.500, 63.500, 23, 21, 3, shade(COL[6], .18)); const cut = t < 1.9 ? 8 : 8 - Math.min(4, Math.floor((t - 1.9) / .3) + 1); cake(c, 70, 34, 13, cut, 8, 0);
    const at = u => [lerp(14, 54, u), 40 - Math.sin(u * 3) * 14]; for (let i = 0; i < 9; i++) { const u = i / 8, b = .2 + u * 1.6, a = clamp((t - b) * 8, 0, 1) * (1 - clamp((t - b - 1.7) / .8, 0, 1)); if (a > 0) { const [x, y] = at(u), [X, Y] = at(u + .05); foot(c, x, y, Math.atan2(Y - y, X - x), 3.4, i % 2, T.ink, a * .6); } }
    if (t > 2.4 && t < 3) { const u = (t - 2.4) / .6; sack(c, lerp(84, 55, u), lerp(88, 30, u) - Math.sin(u * 3.14) * 16, 9, u * 7); } if (t > 3) { const k = ease.out(k01(t, 3, 3.3)), f = 1 - k01(t, 4.5, 4.9); c.globalAlpha = f; for (let i = 0; i < 9; i++) { const a = i * .7; dot(c, 54 + Math.cos(a) * 13 * k, 31 + Math.sin(a) * 11 * k, 6.5, '#fff'); } const s = 17 * ease.back(k01(t, 3, 3.25)); snowy(c, 54, 31, s, 1, 1, Math.sin(t * 30) * (t < 3.6 ? 1.2 : 0)); c.globalAlpha = 1; } if (t > 3.2 && t < 4.3) text(c, '+6', 80, 66, 15, T.ink, { w: 800 });
  }],
  server(s) {
    const n = s.ids.length, r = s.rng, R = room(s.seed), th = theatre(s.seed), start = seats(s.seed, s.ids, R), E = new Map(), gate = {}, cakes = new Map(); let no = 0, bags = [], ink = [], last = 0, sent = 0, told = 0, more = 1;
    for (const id of s.ids) E.set(id, { id, x: start[id][0], y: start[id][1], run: 0, foot: 0, white: 0, eat: 0, t: 0 }); for (let i = 0; i < dogs(n); i++) { const [x, y] = R.spots[i % R.spots.length]; E.set(DOG + i, { id: DOG + i, x, y, run: 0, foot: 0, white: 0, rest: i, gx: x, gy: y, v: RUN }); }
    const twice = t => t > SECS - LAST ? 2 : 1, alive = e => e.id >= DOG || s.alive().includes(e.id);
    /** Un déplacement : des pas tous les cinq, plus ou moins nets. */
    const walk = (e, x, y, v) => { const d = Math.hypot(x - e.x, y - e.y); if (d < .02) return; const a = Math.atan2(y - e.y, x - e.x), k = th.has('farine') ? 2 : 0; e.run += d; for (let i = 0; e.run >= PACE && i < 8; i++) { e.run -= PACE; const u = 1 - e.run / d, X = lerp(e.x, x, clamp(u, 0, 1)), Y = lerp(e.y, y, clamp(u, 0, 1)); e.foot ^= 1; if (!k && inside(R.rugs, X, Y)) continue; const w = k || inside(R.flour, X, Y) ? 2 : v > HUSH ? 1 : 0; ink.push(Math.round(X + Math.sin(a) * (e.foot ? 1.5 : -1.5)), Math.round(Y - Math.cos(a) * (e.foot ? 1.5 : -1.5)), Math.round(a * 10), w * 2 + e.foot, e.id); } e.x = x; e.y = y; };
    const bake = (big = 0) => { const l = [...cakes.values()], far = r.shuffle(R.spots.filter(p => l.every(c => Math.hypot(c.x - p[0], c.y - p[1]) > 8))).sort((a, b) => big ? Math.hypot(a[0] - 50, a[1] - H / 2) - Math.hypot(b[0] - 50, b[1] - H / 2) : 0)[0]; if (!far) return; const c = { x: far[0], y: far[1], big, m: big ? 16 : 6 + r.int(3) }; c.n = c.m; cakes.set(++no, c); s.all({ c: [no, c.x, c.y, c.m, big] }); };
    const burst = (b, t) => {
      const h = [], dg = []; let v = 0; for (const e of E.values()) { if (!alive(e) || t < e.white + .9 || Math.hypot(e.x - b.x, e.y - b.y) > BLAST) continue; e.white = t + WHITE; if (e.id >= DOG) { dg.push(e.id); e.rest = 0; continue; } const mine = e.id === b.id; if (!mine) { v += 6 * twice(t); const m = Math.min(s.score[e.id], 3 * twice(t)); if (m) s.add(e.id, -m); h.push([e.id, r1(e.x), r1(e.y), m]); } else h.push([e.id, r1(e.x), r1(e.y), 0]); } if (v) s.add(b.id, v); s.all({ l: [b.x, b.y], by: b.id, h, dg, v });
    };
    return {
      init() { for (let i = 0; i < 2 + (n >> 1); i++) bake(); },
      on(id, d) {
        const t = s.t(), e = E.get(id); if (!e || t < 0) return; if (Array.isArray(d.p)) { const [x, y] = slide(R, +d.p[0] || 0, +d.p[1] || 0), dt = Math.max(.03, t - e.t), v = Math.hypot(x - e.x, y - e.y) / dt; e.t = t; walk(e, x, y, v); }
        if (Array.isArray(d.t) && t > (gate[id] ?? 0)) { gate[id] = t + (th.has('sacs') ? .35 : LOAD) - .1; const x = r1(clamp(+d.t[0] || 0, 2, W - 2)), y = r1(clamp(+d.t[1] || 0, 2, H - 2)), ms = fly(Math.hypot(x - e.x, y - e.y)); bags.push({ id, x, y, at: t + ms }); s.all({ f: [r1(e.x), r1(e.y), x, y], d: +ms.toFixed(2), by: id }); }
      },
      tick(t) {
        const dt = clamp(t - last, 0, .1); last = t; const ev = th.tick(t); if (ev === 'festin') bake(1); if (ev === 'poivre') { s.all({ a: [...E.values()].filter(alive).map(e => [r1(e.x), r1(e.y)]) }); }
        for (const e of E.values()) if (e.id >= DOG) { if (t < e.rest) continue; const a = e.gx - e.x, b = e.gy - e.y, d = Math.hypot(a, b); if (d < 3 || t > e.till) { const p = r() < .5 && cakes.size ? r.pick([...cakes.values()]) : { x: 6 + r() * (W - 12), y: 6 + r() * (H - 12) }; e.gx = clamp(p.x + (r() - .5) * 16, 6, W - 6); e.gy = clamp(p.y + (r() - .5) * 16, 6, H - 6); e.v = r() < .72 ? RUN * .9 : 11; e.till = t + 5; e.rest = t + (r() < .55 ? r() * 1.8 : 0); continue; } const [x, y] = slide(R, e.x + a / d * e.v * dt, e.y + b / d * e.v * dt); walk(e, x, y, e.v); }
        const l = bags.filter(b => t >= b.at); if (l.length) { bags = bags.filter(b => t < b.at); for (const b of l) burst(b, t); }
        for (const id of s.alive()) { const e = E.get(id); const q = [...cakes].find(([, c]) => Math.hypot(c.x - e.x, c.y - e.y) < NEAR + (c.big ? 3 : 0)); if (!q) { e.near = false; continue; } if (!e.near) { e.near = true; e.eat = t + .35; } if (t < e.eat) continue; const [i, c] = q; e.eat = t + BITE; c.n--; const v = (c.big ? 2 : 1) * twice(t); s.add(id, v); s.to(id, { v, i }); s.all({ k: [i, c.n] }); if (c.n <= 0) { cakes.delete(i); more = Math.min(more, t + 1.2); } }
        if (t > more) { more = t + 1; if ([...cakes.values()].filter(c => !c.big).length < 2 + (n >> 1)) bake(); }
        const now = s.now(); if (ink.length && now > sent + 100) { sent = now; s.all({ n: ink }); ink = []; } if (now > told + 90) { const w = [...E.values()].filter(e => t < e.white && alive(e)); if (w.length) { told = now; s.all({ w: w.map(e => [e.id, r1(e.x), r1(e.y)]) }); } }
      },
    };
  },
  client: g => new Unseen(g),
  bot(b) {
    const R = room(b.seed), Lv = b.level, cakes = new Map(), clue = [], r = b.rng, th = theatre(b.seed); let [x, y] = seats(b.seed, b.ids, R)[b.id], last = 0, said = 0, goal = null, till = 0, bites = 0, off = 0, gate = 3 + r() * 3, flee = null, stuck = 0, side = 0;
    const think = t => { const l = [...cakes].filter(([i]) => i !== off); if (l.length) { const [i, c] = l.reduce((a, e) => Math.hypot(e[1].x - x, e[1].y - y) - (e[1].big ? 40 : 0) < Math.hypot(a[1].x - x, a[1].y - y) - (a[1].big ? 40 : 0) ? e : a); goal = { i, x: c.x + (r() - .5) * 8, y: c.y + (r() - .5) * 8 }; } else goal = { x: 10 + r() * 80, y: 10 + r() * (H - 20) }; till = t + 6; bites = 2 + r() * lerp(9, 4, Lv); off = 0; };
    return {
      on(_, d) {
        const t = b.t(); if (d.c) cakes.set(d.c[0], { x: d.c[1], y: d.c[2], big: d.c[4] }); if (d.v !== undefined && d.i !== undefined) { if (--bites <= 0) { off = goal?.i; goal = null; } }
        if (d.k) { const c = cakes.get(d.k[0]); if (c && Math.hypot(c.x - x, c.y - y) > 14) clue.push({ x: c.x, y: c.y, t, w: 2.4, vx: 0, vy: 0 }); if (d.k[1] <= 0) { cakes.delete(d.k[0]); if (goal?.i === d.k[0]) goal = null; } }
        if (d.n) for (let i = 0; i < d.n.length; i += 5) { if (d.n[i + 4] === b.id) continue; const w = d.n[i + 3] >> 1; if (r() < [.25, .7, .9][w]) clue.push({ x: d.n[i], y: d.n[i + 1], t, w: 1, vx: Math.cos(d.n[i + 2] / 10) * (w ? RUN : 9), vy: Math.sin(d.n[i + 2] / 10) * (w ? RUN : 9) }); }
        if (d.f && d.by !== b.id) { clue.push({ x: d.f[0], y: d.f[1], t, w: 3, vx: 0, vy: 0 }); if (Math.hypot(d.f[2] - x, d.f[3] - y) < BLAST + 3 && r() < lerp(.15, .75, Lv)) { const a = Math.atan2(y - d.f[3], x - d.f[2]) + (r() - .5); flee = { x: Math.cos(a), y: Math.sin(a), t: t + .7 }; } }
        if (d.h?.some(e => e[0] === b.id)) { const a = r() * TAU; flee = { x: Math.cos(a), y: Math.sin(a), t: t + 1.6 }; goal = null; }
      },
      tick(t) {
        const dt = clamp(t - last, 0, .1); last = t; th.tick(t); if (!b.live()) return; while (clue.length && t - clue[0].t > 2.2) clue.shift(); if (!goal || t > till) think(t);
        let a = goal.x - x, c = goal.y - y, d = Math.hypot(a, c), v = Lv > .4 && d < 26 && d > 3 ? 12 : RUN * lerp(.75, .97, Lv); if (flee && t < flee.t) { a = flee.x; c = flee.y; d = 1; v = RUN; } else if (d < 2.5) v = 0; if (goal.i === undefined && d < 3) goal = null;
        if (v) { if (side && t < stuck) { const q = a; a = -c * side; c = q * side; } const [X, Y] = slide(R, x + a / d * v * dt, y + c / d * v * dt); if (Math.hypot(X - x, Y - y) < v * dt * .35 && t > stuck) { side = r() < .5 ? -1 : 1; stuck = t + .8; } x = X; y = Y; } if (t - said > .1) { said = t; b.send({ p: [r1(x), r1(y)] }); }
        if (t > gate && clue.length) { const l = clue.filter(e => t - e.t < lerp(1.5, .7, Lv) && Math.hypot(e.x - x, e.y - y) > 13); if (l.length) { const e = l.reduce((p, q) => q.w + q.t * .8 + r() * 1.5 > p.w + p.t * .8 ? q : p), u = (t - e.t + fly(Math.hypot(e.x - x, e.y - y))) * lerp(0, .85, Lv), z = lerp(15, 5, Lv); gate = t + (th.has('sacs') ? .5 : LOAD) + lerp(5.5, 1.2, Lv) * r(); b.send({ t: [clamp(e.x + e.vx * u + (r() - .5) * 2 * z, 3, W - 3), clamp(e.y + e.vy * u + (r() - .5) * 2 * z, 3, H - 3)] }); } }
      },
    };
  },
};

const ground = () => T.dark ? '#30353F' : '#CDD2D9', tile = () => T.dark ? '#383E49' : '#D8DCE2';
/** Une trace de pas, tournée de a. */
function foot(c, x, y, a, s, left, col, alpha) { c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(s * .3, 0, s * .52, s * .36, left ? .12 : -.12, 0, 7); c.fill(); c.beginPath(); c.arc(-s * .52, 0, s * .27, 0, 7); c.fill(); c.restore(); }
/** Un gâteau rond, à qui il manque des parts. */
function cake(c, x, y, r, n, m, big) { dot(c, x, y, r * 1.18, T.dark ? '#F0F1F3' : '#FFFFFF'); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * TAU / m, b = a + TAU / m; c.fillStyle = shade(COL[big ? 7 : 4], -.3); c.beginPath(); c.moveTo(x, y + r * .1); c.arc(x, y + r * .1, r, a, b); c.fill(); } for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * TAU / m, b = a + TAU / m, h = (a + b) / 2; c.fillStyle = COL[big ? 3 : 4]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a, b); c.fill(); c.strokeStyle = shade(COL[big ? 3 : 4], .45); c.lineWidth = r * .1; c.beginPath(); c.arc(x, y, r * .42, a, b); c.stroke(); dot(c, x + Math.cos(h) * r * .74, y + Math.sin(h) * r * .74, r * .17, '#FFFFFF'); } if (n > m * .6) { dot(c, x, y, r * .24, COL[1]); dot(c, x - r * .07, y - r * .08, r * .06, '#FFFFFF'); } }
function sack(c, x, y, s, a) { c.save(); c.translate(x, y); c.rotate(a); box(c, -s * .5, -s * .42, s, s * .95, s * .3, '#EDEAE2'); box(c, -s * .22, -s * .68, s * .44, s * .34, s * .1, '#C9A77C'); line(c, '#B9B3A6', s * .08, [-s * .2, 0], [s * .2, 0]); c.restore(); }
/** Quelqu'un couvert de farine : son bloc, blanc par le haut, et deux yeux ahuris. */
function snowy(c, x, y, s, slot, k, z = 0) { block(c, x - s / 2 + z, y - s / 2, s, slot); c.save(); rrect(c, x - s / 2 + z, y - s / 2, s, s, s * .16); c.clip(); c.globalAlpha *= k; box(c, x - s / 2 + z, y - s / 2, s, s * .4, 0, '#FFFFFF'); for (let i = 0; i < 4; i++) dot(c, x - s / 2 + z + s * (.12 + i * .25), y - s * .1, s * (.13 + (i & 1) * .05), '#FFFFFF'); c.restore(); eyes(c, x + z, y - s * .04, s * .19, 0, .2); }

class Unseen {
  constructor(g) { this.g = g; this.R = room(g.seed); this.th = theatre(g.seed); this.s = seats(g.seed, g.ids, this.R)[g.id] ?? [50, H / 2]; [this.x, this.y] = this.s; this.v = 0; this.a = 0; this.ink = []; this.cakes = new Map(); this.bags = []; this.spots = []; this.white = new Map(); this.sneeze = []; this.th0 = null; this.load = 0; this.moved = 0; this.thrown = 0; this.said = 0; }
  layout() { const A = this.g.area, lie = this.lie = A.w > A.h, w = lie ? H : W, h = lie ? W : H, u = this.u = Math.min((A.w - 10) / w, (A.h - (lie ? 6 : 30)) / h); this.X = A.x + (A.w - w * u) / 2; this.Y = A.y + (lie ? 3 : 26) + Math.max(0, (A.h - (lie ? 6 : 30) - h * u) * .4); this.bw = w * u; this.bh = h * u; }
  /** Lu par le contrôle de coupure : le terrain doit être le même partout. */
  get food() { return this.cakes; }
  /** De la salle à l'écran, et retour. Couché, la salle est tournée d'un quart. */
  px(x, y) { return this.lie ? [this.X + y * this.u, this.Y + (W - x) * this.u] : [this.X + x * this.u, this.Y + y * this.u]; }
  back(p) { const a = (p.x - this.X) / this.u, b = (p.y - this.Y) / this.u; return this.lie ? [W - b, a] : [a, b]; }
  rect(e) { return this.lie ? [this.X + e.y * this.u, this.Y + (W - e.x - e.w) * this.u, e.h * this.u, e.w * this.u] : [this.X + e.x * this.u, this.Y + e.y * this.u, e.w * this.u, e.h * this.u]; }
  /** Un doigt qui glisse fait marcher, un doigt qui touche fait lancer ; les deux peuvent aller ensemble. */
  down(p) { const t = this.g.t(); (this.taps ??= new Map()).set(p.id, { x: p.x, y: p.y, t }); if (!this.th0) this.th0 = { id: p.id, x: p.x, y: p.y, X: p.x, Y: p.y, on: false }; }
  move(p) { const d = this.taps?.get(p.id); if (d && Math.hypot(p.x - d.x, p.y - d.y) > 12) this.taps.delete(p.id); const o = this.th0; if (!o || o.id !== p.id) return; o.X = p.x; o.Y = p.y; const a = p.x - o.x, b = p.y - o.y, m = Math.hypot(a, b); if (m > 12) o.on = true; if (m > 54) { o.x = p.x - a / m * 54; o.y = p.y - b / m * 54; } }
  up(p) { const d = this.taps?.get(p.id); this.taps?.delete(p.id); if (this.th0?.id === p.id) this.th0 = null; if (d && this.g.t() - d.t < .4) this.toss(d); } cancel() { this.th0 = null; this.taps?.clear(); this.keys = null; }
  key(e) { const k = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] }[e.key]; if (k) this.keys = k; if (e.key === 'Escape') this.keys = null; }
  toss(p) { const g = this.g, t = g.t(), [x, y] = this.back(p); if (!g.live() || x < -3 || y < -3 || x > W + 3 || y > H + 3) return; if (t < this.load) { g.sfx('tap', { vol: .3, rate: .7 }); return; } this.full = this.th.has('sacs') ? .35 : LOAD; this.load = t + this.full; this.thrown++; g.send({ t: [r1(x), r1(y)] }); g.buzz('click'); }
  on(_, d) {
    const g = this.g, t = g.t(), me = g.id, u = this.u;
    if (d.n) for (let i = 0; i < d.n.length; i += 5) this.ink.push({ x: d.n[i], y: d.n[i + 1], a: d.n[i + 2] / 10, k: d.n[i + 3] >> 1, f: d.n[i + 3] & 1, me: d.n[i + 4] === me, t }); if (this.ink.length > 700) this.ink.splice(0, 200);
    if (d.c) this.cakes.set(d.c[0], { x: d.c[1], y: d.c[2], m: d.c[3], n: d.c[3], big: d.c[4], at: t, bit: -9 });
    if (d.k) { const c = this.cakes.get(d.k[0]); if (c) { c.n = d.k[1]; c.bit = t; const [x, y] = this.px(c.x, c.y); g.fx.burst(x, y, 4, 5, 150, u * 1.3); g.sfx('dig', { vol: .22, rate: 1.5 }); if (c.n <= 0) this.cakes.delete(d.k[0]); } }
    if (d.v !== undefined && d.i !== undefined) { const [x, y] = this.px(this.x, this.y); g.gain(d.v, x, y - u * 6, { size: 21 + d.v }); g.buzz('tick'); g.sfx('pick', { vol: .5 }); }
    if (d.f) { this.bags.push({ f: d.f, at: t, ms: d.d, by: d.by }); g.sfx('swish', { vol: d.by === me ? .7 : .35 }); }
    if (d.l) {
      const [x, y] = this.px(...d.l), hit = d.h.length || d.dg.length; this.spots.push({ x: d.l[0], y: d.l[1], at: t, r: 0 }); if (this.spots.length > 14) this.spots.shift(); this.puffs = (this.puffs ?? []).filter(e => t < e.at + .7); this.puffs.push({ x: d.l[0], y: d.l[1], at: t }); g.sfx('drop', { vol: .5, rate: .8 }); if (hit) g.sfx('hit', { vol: .8 });
      for (const [id, a, b, m] of d.h) { const [X, Y] = this.px(a, b); this.white.set(id, { x: a, y: b, X: a, Y: b, till: t + WHITE, at: t }); g.fx.ring(X, Y, u * 17, SLOT[id]); g.fx.burst(X, Y, SLOT[id], 12, 300, u * 1.7); if (id === me) { g.buzz('fall'); g.fx.shake(12); g.fx.text(X, Y - u * 9, d.by === me ? 'Sur toi-même !' : 'Enfariné !', { size: 24, color: COL[1] }); if (m) g.gain(-m, X, Y + u * 5, { color: COL[1] }); } else g.fx.text(X, Y - u * 9, g.name(id), { size: 20, dur: 1.3, color: g.color(id) }); }
      for (const id of d.dg) { this.white.set(id, { x: d.l[0], y: d.l[1], X: d.l[0], Y: d.l[1], till: t + WHITE, at: t }); g.sfx('chien', { vol: d.by === me ? .9 : .4 }); if (d.by === me && !d.v) g.fx.text(x, y - u * 9, 'C\'est un chien !', { size: 22 }); } if (d.by === me && d.v) { chord(5, 5, .9); g.buzz('heavy'); g.fx.text(x, y + u * 6, '+' + d.v, { size: 34, dur: 1.2 }); }
    }
    if (d.w) for (const [id, x, y] of d.w) { const e = this.white.get(id); if (e) { e.X = x; e.Y = y; } }
    if (d.a) { this.sneeze = d.a.map(([x, y]) => ({ x, y, at: t })); g.sfx('zap', { vol: .4, rate: .6 }); g.sfx('splash', { vol: .7 }); g.buzz('heavy'); }
  }
  walk(dt, t) {
    const g = this.g, o = this.th0; let a = 0, b = 0, m = 0; if (o?.on) { a = o.X - o.x; b = o.Y - o.y; m = Math.hypot(a, b); if (m) { a /= m; b /= m; } m = clamp(m / 48, 0, 1); } if (this.keys) { [a, b] = this.keys; m = 1; } if (this.pilot) [a, b, m] = this.robot(t); else if (this.lie && m) [a, b] = [-b, a]; const v = m < .18 ? 0 : lerp(7, RUN, (m - .18) / .82); this.v = v;
    if (v) { this.moved += dt; [this.x, this.y] = slide(this.R, this.x + a * v * dt, this.y + b * v * dt); this.a = Math.atan2(b, a); } const n = performance.now(); if (n - this.said > 95 && (this.x !== this.px0 || this.y !== this.py0)) { this.said = n; this.px0 = this.x; this.py0 = this.y; g.send({ p: [r1(this.x), r1(this.y)] }); }
  }
  draw(c, dt, t) {
    const { g, R, u, X, Y } = this, me = g.id; this.th.tick(t); if (g.live()) this.walk(dt, t); g.side = t > SECS - LAST ? 'Compte double' : ''; c.save(); rrect(c, X, Y, this.bw, this.bh, 14); c.clip(); const dust = this.th.has('farine');
    // Le sol, les tapis, la farine renversée
    c.fillStyle = ground(); c.fillRect(X, Y, this.bw, this.bh); c.fillStyle = tile(); const z = 10 * u; for (let i = 0; i * z < this.bw; i++) for (let j = i & 1; j * z < this.bh; j += 2) c.fillRect(X + i * z, Y + j * z, z, z);
    for (const e of R.rugs) { const [x, y, w, h] = this.rect(e); box(c, x, y, w, h, u * 3, COL[6]); box(c, x + u * 1.8, y + u * 1.8, w - u * 3.6, h - u * 3.6, u * 2, shade(COL[6], .2)); box(c, x + u * 3, y + u * 3, w - u * 6, h - u * 6, u * 1.5, COL[6]); }
    const pale = T.dark ? '#B9C0CB' : '#FFFFFF'; for (const e of R.flour) { const [x, y, w, h] = this.rect(e); c.fillStyle = pale; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, k = .72 + ((i * 37) % 10) / 40; c.beginPath(); c.ellipse(x + w / 2 + Math.cos(a) * w * .27, y + h / 2 + Math.sin(a) * h * .27, w * .24 * k, h * .24 * k, 0, 0, 7); c.fill(); } c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w * .32, h * .32, 0, 0, 7); c.fill(); }
    if (dust) { c.globalAlpha = .55 * Math.min(1, (this.th.on.end - t) * 2, (this.th.on.d - this.th.on.end + t) * 2); c.fillStyle = pale; c.fillRect(X, Y, this.bw, this.bh); c.globalAlpha = 1; } for (const e of this.spots) { const k = 1 - clamp((t - e.at - 5) / 2, 0, 1); if (k <= 0) continue; const [x, y] = this.px(e.x, e.y); c.globalAlpha = k * .8; for (let i = 0; i < 7; i++) dot(c, x + Math.cos(i * .9) * u * 5, y + Math.sin(i * .9) * u * 5, u * (2.6 + i % 3), pale); c.globalAlpha = 1; }
    // Les pas : ceux de tout le monde se ressemblent, les miens ont ma couleur
    this.ink = this.ink.filter(e => t - e.t < LIFE[e.k]); const white = (x, y) => dust || inside(R.flour, x, y); for (const e of this.ink) { const k = 1 - ((t - e.t) / LIFE[e.k]) ** 2, [x, y] = this.px(e.x, e.y); foot(c, x, y, e.a - (this.lie ? Math.PI / 2 : 0), u * 2.6, e.f, e.me ? COL[SLOT[me]] : white(e.x, e.y) ? '#16181D' : T.ink, k * [.22, .62, .8][e.k]); }
    // Les tables et les gâteaux
    for (const e of R.t) { const [x, y, w, h] = this.rect(e); box(c, x, y + u * 1.6, w, h, u * 2.4, T.dark ? '#14161A' : '#8A93A1'); box(c, x, y, w, h, u * 2.4, T.dark ? '#525A69' : '#A9B0BC'); box(c, x + u * 1.5, y + u * 1.5, w - u * 3, h - u * 3, u * 1.6, T.dark ? '#5D6676' : '#B7BDC8'); const cx = x + w / 2, cy = y + h / 2; if (e.k) { dot(c, cx, cy, u * 2.8, '#FFFFFF'); dot(c, cx, cy, u * 1.9, COL[e.k === 1 ? 5 : 3]); } }
    for (const [, e] of this.cakes) { const [x, y] = this.px(e.x, e.y), k = ease.back(clamp((t - e.at) / .3, 0, 1)), w = t - e.bit < .25 ? Math.sin((t - e.bit) * 50) * u * .7 : 0; cake(c, x + w, y, u * (e.big ? 7 : 4.8) * k, e.n, e.m, e.big); }
    // Moi, à demi effacé, sur mon écran seulement
    const blanc = this.white.get(me), [mx, my] = this.px(this.x, this.y), s = u * 7.4; if (g.plays && !(blanc && t < blanc.till)) { c.globalAlpha = .5; block(c, mx - s / 2, my - s / 2, s, SLOT[me]); c.globalAlpha = .9; const a = this.a - (this.lie ? Math.PI / 2 : 0); eyes(c, mx, my - s * .04, s * .18, this.v ? Math.cos(a) : 0, this.v ? Math.sin(a) : 0); c.globalAlpha = 1; c.strokeStyle = T.ink; c.lineWidth = 2; c.setLineDash([5, 4]); rrect(c, mx - s / 2 - 3, my - s / 2 - 3, s + 6, s + 6, s * .22); c.stroke(); c.setLineDash([]); if (t < 3) { const q = s * (1 + ((t + 5) % 1) * .9); c.globalAlpha = 1 - (t + 5) % 1; c.strokeStyle = COL[SLOT[me]]; c.lineWidth = 3; rrect(c, mx - q / 2, my - q / 2, q, q, 10); c.stroke(); c.globalAlpha = 1; } }
    // Ceux qui sont couverts de farine
    for (const [id, e] of this.white) { if (t > e.till) { this.white.delete(id); continue; } if (id === me) { e.x = this.x; e.y = this.y; } else { e.x = lerp(e.x, e.X, Math.min(1, dt * 14)); e.y = lerp(e.y, e.Y, Math.min(1, dt * 14)); } const [x, y] = this.px(e.x, e.y), k = Math.min(1, (e.till - t) * 2.5), q = s * 1.1 * ease.back(clamp((t - e.at) / .2, 0, 1)), jit = t - e.at < .6 ? Math.sin(t * 60) * 2 : 0; c.globalAlpha = k; if (id >= DOG) dog(c, x + jit, y, q); else snowy(c, x, y, q, SLOT[id], 1, jit); c.globalAlpha = 1; }
    // Les sacs en l'air : l'ombre dit où ils tombent
    this.bags = this.bags.filter(b => t < b.at + b.ms); for (const b of this.bags) { const k = clamp((t - b.at) / b.ms, 0, 1), [x, y] = this.px(b.f[0], b.f[1]), [A, B] = this.px(b.f[2], b.f[3]); c.globalAlpha = .12 + k * .16; dot(c, A, B, u * BLAST * (.5 + k * .5), '#16181D'); c.globalAlpha = 1 - k; c.strokeStyle = T.ink; c.lineWidth = 3; c.beginPath(); c.arc(x, y, u * (4 + k * 7), 0, 7); c.stroke(); c.globalAlpha = 1; sack(c, lerp(x, A, k), lerp(y, B, k) - Math.sin(k * Math.PI) * u * 18, u * (5.5 + Math.sin(k * Math.PI) * 3), k * 8); }
    for (const e of this.puffs ?? []) { const k = (t - e.at) / .7; if (k > 1) continue; const [x, y] = this.px(e.x, e.y), q = ease.out(k); c.globalAlpha = (1 - k) * .9; for (let i = 0; i < 9; i++) dot(c, x + Math.cos(i * .7) * q * u * BLAST * .8, y + Math.sin(i * .7) * q * u * BLAST * .8, u * 4.4 * (1 - k * .4), '#FFFFFF'); dot(c, x, y, u * 6 * (1 - k * .4), '#FFFFFF'); c.globalAlpha = 1; }
    for (const e of this.sneeze) { const k = (t - e.at) / 1.3; if (k > 1) continue; const [x, y] = this.px(e.x, e.y), q = ease.back(clamp(k * 6, 0, 1)) * (k > .8 ? (1 - k) * 5 : 1); c.save(); c.translate(clamp(x, X + 40, X + this.bw - 40), y - u * 5); c.scale(q, q); box(c, -36, -13, 72, 24, 9, T.ink); c.fillStyle = T.ink; c.beginPath(); c.moveTo(-5, 9); c.lineTo(5, 9); c.lineTo(0, 17); c.fill(); text(c, 'Atchoum', 0, 0, 13, T.bg, { w: 700 }); c.restore(); }
    // La recharge, et les deux premiers gestes
    const free = t >= this.load; if (g.plays && !free) { c.strokeStyle = COL[SLOT[me]]; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(mx, my, s * .95, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - (this.load - t) / this.full, 0, 1)); c.stroke(); } c.restore();
    const o = this.th0; if (o?.on) { c.globalAlpha = .14; dot(c, o.x, o.y, 48, T.ink); c.globalAlpha = .22; dot(c, o.x, o.y, 26, T.ink); c.globalAlpha = .45; dot(c, o.X, o.Y, 17, T.ink); c.globalAlpha = 1; }
    if (!this.th.draw(c, g, t, this.lie ? Y + 4 : Y - 32) && g.live() && (this.moved < .5 || !this.thrown)) { const q = this.moved < .5 ? 'Glisse le pouce pour marcher' : 'Touche la salle pour lancer de la farine', w = Math.min(this.bw - 16, this.moved < .5 ? 280 : 350), y = Y + this.bh - 40; box(c, X + (this.bw - w) / 2, y, w, 32, 10, T.ink); text(c, q, X + this.bw / 2, y + 17, 16, T.bg, { w: 700, max: w - 20 }); }
  }
  /** Pour les photos : il va d'un gâteau à l'autre et vise les pas des autres. */
  robot(t) {
    const l = [...this.cakes.values()]; if (!this.aim || t > this.aim.t) { const e = l.length ? l[Math.floor(t * 7) % l.length] : { x: 50, y: H / 2 }; this.aim = { x: e.x + 4, y: e.y + 2, t: t + 5 }; } if (t > (this.jet ?? 5)) { const e = this.ink.filter(e => !e.me && t - e.t < .4 && Math.hypot(e.x - this.x, e.y - this.y) > 14).at(-1); if (e) { this.jet = t + 4; const [x, y] = this.px(clamp(e.x + Math.cos(e.a) * 12, 3, W - 3), clamp(e.y + Math.sin(e.a) * 12, 3, H - 3)); this.toss({ x, y }); } } const a = this.aim.x - this.x, b = this.aim.y - this.y, d = Math.hypot(a, b); return d < 3 ? [0, 0, 0] : [a / d, b / d, d < 20 ? .35 : 1];
  }
}
/** Le chien, enfariné lui aussi. */
function dog(c, x, y, s) { const f = '#F4F1EA', d = '#8A6A4C'; box(c, x - s * .5, y - s * .3, s, s * .72, s * .28, f); for (const k of [-1, 1]) { c.save(); c.translate(x + k * s * .44, y - s * .2); c.rotate(k * .35); box(c, -s * .14, 0, s * .28, s * .56, s * .14, d); c.restore(); } eyes(c, x, y - s * .02, s * .13, 0, .3); dot(c, x, y + s * .2, s * .1, '#16181D'); box(c, x - s * .07, y + s * .28, s * .14, s * .2, s * .06, COL[4]); }
