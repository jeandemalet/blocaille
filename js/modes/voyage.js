// Deux jeux de carte : le grand tour, où l'on cherche la boucle la plus courte, et la boussole, où l'on se dispute les questions de géographie.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { o as O, p as P, l as L } from '../core/art.js';
import { MAPS, frame, at, land, sheet, km } from './france.js';
import { vif } from './vif.js';
import { lab } from './savoir.js';
import { VUES } from '../core/cartes.js';

const ODD = /^(La tour|Disneyland|Le mont |Le Mont-|Le Vésuve|Les |L'|L[ea] [a-zéè]|Versailles|Monaco|Saint-Marin|Vaduz)/, hyp = Math.hypot;
/** Les villes d'une carte, des plus connues aux moins connues. */
const towns = (key, deep = 0) => { const S = MAPS[key].spots, B = MAPS[key].box; return [...S[0], ...S[1].slice(0, key === 'france' ? 60 + deep * 30 : 58)].filter(p => !ODD.test(p.n) && p.x > B[0] && p.x < B[1] && p.y > B[2] && p.y < B[3]); };

/* ---------- Le grand tour ---------- */
const H = 150, TOP = 14, LAST = 20, KINDS = ['aller', 'barre', 'or'], WORLD = { nord: 'L\'Amérique du Nord', sud: 'L\'Amérique du Sud', afrique: 'L\'Afrique', orient: 'L\'Orient', asie: 'L\'Asie' };
/** Les villes d'un coin du monde. */
const afar = k => [...MAPS.monde.spots[0], ...MAPS.monde.spots[1]].filter(p => p.box === VUES[k] && !ODD.test(p.n) && !/^(Le [KGMT]|Cap Can|Angkor|Pétra|Zanzibar)/.test(p.n));
/** La plus courte boucle, à coup sûr : neuf villes au plus. */
const shortest = d => {
  const n = d.length, full = 1 << n - 1, best = Array.from({ length: full }, () => new Float64Array(n - 1).fill(1e9)), from = Array.from({ length: full }, () => new Int8Array(n - 1).fill(-1)); for (let i = 0; i < n - 1; i++) best[1 << i][i] = d[n - 1][i];
  for (let m = 1; m < full; m++) for (let i = 0; i < n - 1; i++) { if (!(m >> i & 1) || best[m][i] > 1e8) continue; for (let j = 0; j < n - 1; j++) { if (m >> j & 1) continue; const v = best[m][i] + d[i][j], M = m | 1 << j; if (v < best[M][j]) { best[M][j] = v; from[M][j] = i; } } }
  let top = 1e9, e = 0, m = full - 1; for (let i = 0; i < n - 1; i++) { const v = best[m][i] + d[i][n - 1]; if (v < top) { top = v; e = i; } } const l = [n - 1]; while (e >= 0) { l.push(e); const p = from[m][e]; m ^= 1 << e; e = p; } return { l, len: top };
};
class Tour extends Play {
  constructor(seed) { super(seed, 7681); this.H = H; this.no = -1; this.fresh(); }
  fresh() {
    const { r } = this, k = ++this.no; if (!this.bag?.length) this.bag = r.shuffle([...KINDS]); if (!this.away?.length) this.away = r.shuffle(['europe', ...Object.keys(WORLD)]); const key = this.map = k % 2 ? this.away.pop() : 'france', kind = this.kind = k ? this.bag.pop() : '', F = this.F = frame(VUES[key] ?? MAPS[key].box, 3, TOP, 94, 126, .4), n = Math.min(9, 5 + (k + 1 >> 1)), pool = r.shuffle(WORLD[key] ? afar(key) : towns(key, Math.min(3, k / 2 | 0))); let l = [];
    for (let gap = 18; l.length < n; gap -= 2) { l = []; for (const p of pool) { const q = at(F, p); if (q.x > 8 && q.x < 92 && l.every(o => hyp(o.x - q.x, o.y - q.y) > gap)) l.push({ n: p.n, x: q.x, y: q.y }); if (l.length === n) break; } }
    this.c = l; const d = l.map(a => l.map(b => hyp(a.x - b.x, a.y - b.y))); this.d = d; this.shut = []; this.best = shortest(d); this.path = [];
    // un aller simple : l'arrivée et le départ se touchent, d'office, dans la boucle cherchée. Des routes barrées : deux de celles que tout le monde prendrait.
    if (kind === 'aller') { let a = 0, b = 1; d.forEach((e, i) => e.forEach((v, j) => { if (v > d[a][b]) { a = i; b = j; } })); if (l[a].x > l[b].x) [a, b] = [b, a]; const D = d.map(e => [...e]); D[a][b] = D[b][a] = -1e4; const o = shortest(D), i = o.l.indexOf(a), q = o.l.map((_, j) => o.l[(i + j) % n]); this.best = { l: q[1] === b ? [a, ...q.slice(1).reverse()] : q, len: o.len + 1e4 }; this.gate = [a, b]; }
    if (kind === 'barre') { const b = this.best.l, i = r.int(n), D = d.map(e => [...e]), no = [[b[i], b[(i + 1) % n]], [b[(i + 2) % n], b[(i + 3) % n]]]; for (const [x, y] of no) D[x][y] = D[y][x] = 1e5; const o = shortest(D); if (o.len < 1e5) { this.shut = no; this.best = o; } } this.st = 'trace'; this.from = this.t; this.f = null; this.name(); this.plan = null;
  }
  /** Chaque nom se met du côté où il ne gêne personne. */
  name() { const put = []; for (const p of this.c) { const w = p.n.length * 2.55 + 1, h = 5.4, spots = [[p.x + 3.6, p.y - h / 2], [p.x - 3.6 - w, p.y - h / 2], [p.x - w / 2, p.y - 4 - h], [p.x - w / 2, p.y + 3.8]]; let top = 1e9; spots.forEach(([x, y], i) => { let bad = i * .4 + (x < 2 || x + w > 98 ? 60 : 0); for (const [X, Y, W] of put) bad += Math.max(0, Math.min(x + w, X + W) - Math.max(x, X)) * Math.max(0, Math.min(y + h, Y + h) - Math.max(y, Y)); for (const o of this.c) if (o !== p && o.x > x - 3 && o.x < x + w + 3 && o.y > y - 2.4 && o.y < y + h + 2.4) bad += 25; if (bad < top) { top = bad; p.l = [x, y, w]; } }); put.push(p.l); } }
  near(x, y, m) { let best = -1, top = m; this.c.forEach((p, i) => { const q = hyp(p.x - x, p.y - y); if (q < top) { top = q; best = i; } }); return best; }
  get open() { return this.kind === 'aller'; } get twice() { return this.t > 90 - LAST ? 2 : 1; }
  barred(a, b) { return this.shut.some(([x, y]) => x === a && y === b || x === b && y === a); }
  /** Peut-on aller là, maintenant ? */
  may(k) { const l = this.path, n = this.c.length; if (this.open) return l.length ? k !== this.gate[1] || l.length === n - 1 : k === this.gate[0]; return !l.length || !this.barred(l.at(-1), k) && !(l.length === n - 1 && this.barred(k, l[0])); }
  long(l) { let v = 0; for (let i = 0; i < l.length - this.open; i++) v += this.d[l[i]][l[(i + 1) % l.length]]; return v; }
  down(x, y, id) { if (this.st !== 'trace') return; this.pen = id; this.f = [x, y]; const k = this.near(x, y, 9), l = this.path, i = l.indexOf(k); if (k < 0) return; if (i >= 0 && i < l.length - 1) { l.length = i + 1; this.ev.push(['sfx', 'tap', { vol: .5, rate: .8 }, 'click']); } else this.touch(k); }
  move(x, y, id) { if (this.pen !== id || this.st !== 'trace') return; this.f = [x, y]; const k = this.near(x, y, 6); if (k >= 0) this.touch(k); }
  up() { this.pen = null; this.f = null; }
  touch(k) {
    const l = this.path; if (l.at(-1) === k) return; if (l.length > 1 && l.at(-2) === k) { l.pop(); this.ev.push(['sfx', 'tap', { vol: .4, rate: .8 }, 'tick']); return; } if (l.includes(k)) return; if (!this.may(k)) { if (this.wrong !== k || this.t - this.wt > .7) { this.wrong = k; this.wt = this.t; this.ev.push(['sfx', 'bad', { vol: .35 }, 'tick']); } return; } l.push(k); this.c[k].t = this.t; this.ev.push(['note', 1 + l.length, .6]); if (l.length < this.c.length) return;
    const q = this.over = this.long(l) / this.best.len, p = Math.max(1, Math.round(10 - (q - 1) * 70)); this.top = q < 1.004; this.st = 'route'; this.from = this.t; this.f = null; this.combo = this.top ? this.combo + 1 : 0; this.add(p * (this.kind === 'or' ? 2 : 1) * this.twice, 50, 30); this.ev.push(['sfx', this.top ? 'done' : 'place', { vol: .6 }, 'heavy']); if (this.top) { this.ev.push(['burst', 3, 50, 70, 20, 380, 10]); if (this.combo > 1) this.ev.push(['send', 1]); }
  }
  recv() { if (this.st !== 'trace' || !this.path.length) return; this.path = []; this.plan = null; this.ev.push(['say', 'Route barrée', 50, 40]); }
  step(dt) { this.t += dt; if (this.st === 'route' && this.t - this.from > (this.top ? 1.25 : 2)) this.fresh(); }
  /** Le robot : la meilleure boucle s'il la voit, sinon de proche en proche. */
  auto() {
    const { t, rb, lv, c } = this; if (this.st !== 'trace') return; if (!this.plan) { let l = [...this.best.l]; if (rb() > .15 + lv * .55) { l = [rb.int(c.length)]; while (l.length < c.length) l.push(c.map((_, i) => i).filter(i => !l.includes(i)).sort((a, b) => this.d[l.at(-1)][a] - this.d[l.at(-1)][b])[0]); if (this.kind === 'aller' || this.shut.length) { l = [...this.best.l]; const i = 1 + rb.int(l.length - 3); if (this.open || !l.some((_, j) => { const q = [...l]; [q[i], q[i + 1]] = [q[i + 1], q[i]]; return this.barred(q[j], q[(j + 1) % q.length]); })) [l[i], l[i + 1]] = [l[i + 1], l[i]]; } } this.plan = l; this.due = t + lerp(2.6, 1, lv) + rb(); }
    if (t < this.due) return; this.due = t + lerp(.95, .42, lv) * (.7 + rb() * .6); this.touch(this.plan[this.path.length]);
  }
  look() { return this.c.flatMap((p, i) => [p.x, p.y, 4, this.path.includes(i) ? 2 : 0]); }
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const road = (c, s, l, col, w, loop) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (const i of l) c.lineTo(s.c[i].x, s.c[i].y); if (loop) c.closePath(); c.stroke(); };
class TourView extends Stand {
  world(c, s, t) {
    void t; const come = ease.out(clamp((s.t - s.from) / .35, 0, 1)), col = COL[SLOT[this.g.id]], M = MAPS[s.map] ?? MAPS.monde; if (!this.demo) this.g.side = s.twice > 1 ? 'Tout compte double' : WORLD[s.map] ?? (s.map === 'europe' ? 'L\'Europe' : 'La France'); c.save(); if (s.st === 'trace') c.translate((1 - come) * (s.no ? 100 : 0), 0); if (M.sea) { c.save(); sheet(c, s.F, 5); land(c, s.F, M, T.cell, T.panel); c.restore(); } else land(c, s.F, M, T.cell, T.panel);
    const done = s.st === 'route', l = s.path, u = s.t - s.from; if (l.length > 1 || done) { road(c, s, l, shade(col, T.dark ? -.3 : .1), 3.4, done && !s.open); c.setLineDash([2.6, 2.4]); road(c, s, l, T.panel, .7, done && !s.open); c.setLineDash([]); }
    for (const [a, b] of s.shut) { const p = s.c[a], q = s.c[b], k = ease.back(clamp((s.t - s.from - .3) / .3, 0, 1)); c.setLineDash([1.6, 2.6]); line(c, COL[1], 1.3, [p.x, p.y], [q.x, q.y]); c.setLineDash([]); c.save(); c.translate((p.x + q.x) / 2, (p.y + q.y) / 2); c.scale(k, k); dot(c, 0, 0, 3.6, COL[1]); line(c, '#fff', 1.5, [-1.8, 0], [1.8, 0]); c.restore(); } if (!done && s.f && l.length) { const p = s.c[l.at(-1)]; c.globalAlpha = .5; line(c, col, 2, [p.x, p.y], s.f); c.globalAlpha = 1; }
    if (done && !s.top && u > .75) { const k = clamp((u - .75) / .4, 0, 1); c.globalAlpha = k; road(c, s, s.best.l, '#8DB52B', 1.8, !s.open); c.globalAlpha = 1; }
    s.c.forEach((p, i) => { const j = l.indexOf(i), on = j >= 0, k = on ? ease.back(clamp((s.t - (p.t ?? -9)) / .22, 0, 1)) : 1; dot(c, p.x, p.y, on ? 3 * k + .4 : 3, T.panel); dot(c, p.x, p.y, on ? 2.5 * k : 2.3, on ? col : T.ink); if (s.open && s.gate.includes(i) && !done) { const go = i === s.gate[0], n = go && !l.length ? Math.sin(s.t * 7) * .5 : 0; dot(c, p.x, p.y, 4.6 + n, go ? '#8DB52B' : COL[1]); dot(c, p.x, p.y, 2.1, '#fff'); if (on) dot(c, p.x, p.y, 2.1, col); } if (on && j === 0 && !done && !s.open) { c.strokeStyle = col; c.lineWidth = .8; c.beginPath(); c.arc(p.x, p.y, 4.3 + Math.sin(s.t * 6) * .4, 0, 7); c.stroke(); } const [x, y, w] = p.l; c.globalAlpha = .78; box(c, x - .6, y, w + 1.2, 5.4, 1.6, s.kind === 'or' ? COL[3] : T.panel); c.globalAlpha = 1; text(c, p.n, x + w / 2, y + 2.9, 4.3, s.kind === 'or' ? '#16181D' : T.ink, { w: 700, max: w }); });
    if (done) { const run = clamp(u / .95, 0, 1), tot = s.long(l); let v = ease.io(run) * tot, i = 0; while (i < l.length - 1 - s.open && v > s.d[l[i]][l[i + 1]]) { v -= s.d[l[i]][l[i + 1]]; i++; } const a = s.c[l[i]], b = s.c[l[(i + 1) % l.length]], k = clamp(v / hyp(a.x - b.x, a.y - b.y), 0, 1); c.save(); c.translate(lerp(a.x, b.x, k), lerp(a.y, b.y, k)); c.rotate(Math.atan2(b.y - a.y, b.x - a.x)); box(c, -3.6, -2.2, 7.2, 4.4, 1.4, '#16181D'); box(c, -3.1, -1.7, 6.2, 3.4, 1.1, '#fff'); box(c, .4, -1.3, 1.6, 2.6, .5, '#4C78D0'); c.restore(); }
    c.restore(); const n = s.c.length, msg = done ? s.top ? 'La plus courte !' : `${Math.max(1, Math.round((s.over - 1) * 100))} % de route en trop` : ''; if (msg) text(c, msg, 50, 7.6, 6.2, s.top ? T.dark ? '#A8D83A' : '#6F9320' : T.ink, { w: 800, max: 90 }); else { const say = s.kind === 'aller' ? cap(de(s.c[s.gate[0]].n)) + ' ' + to(s.c[s.gate[1]].n) : s.kind === 'barre' && s.shut.length ? 'Deux routes barrées' : s.kind === 'or' ? 'Boucle dorée : points doublés' : 'La boucle la plus courte'; text(c, say, 50, 5, 5.2, s.kind ? T.ink : T.sub, { w: 800, max: 94 }); for (let i = 0; i < n; i++) dot(c, 50 + (i - (n - 1) / 2) * 5, 11, i < l.length ? 1.7 : 1.2, i < l.length ? col : T.line); }
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 8 && !this.s.score && this.s.path.length < 2) text(c, 'Relie toutes les villes, au plus court', g.W / 2, this.F.y + this.F.h - 16, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const voyage = stand({
  id: 'voyage', name: 'Le grand tour', secs: 90, cat: 'culture', trio: true, rule: 'Passe par toutes les villes et reviens au départ, par le chemin le plus court.',
  how: 'Glisse ton doigt de ville en ville, ou touche-les une par une ; la boucle se ferme toute seule. La plus courte vaut dix points, chaque détour en coûte. À chaque carte sa règle : un aller simple d\'une ville à l\'autre, deux routes barrées, ou une boucle dorée qui vaut double. Pour corriger, reviens sur tes pas ou touche une ville déjà reliée. On passe de la France à l\'Europe ou au bout du monde, avec de plus en plus de villes, et les vingt dernières secondes comptent double. Deux boucles parfaites de suite barrent la route à un autre.',
  art: P('M4 5L10 2.5L15 5L21 3L22 15L16 18L10 15.5L3 18Z', 'G') + L('M6 13L10 6.5L17.5 8L15.5 14Z', 'R', 2) + O(6, 13, 2.1, 'K') + O(10, 6.5, 2.1, 'K') + O(17.5, 8, 2.1, 'K') + O(15.5, 14, 2.1, 'K'), demo: booth(Tour, TourView, { seed: 3, from: .6, secs: 9, top: 20, zoom: .98, left: -1 }),
}, Tour, TourView);

/* ---------- La boussole ---------- */
const de = n => /^Le /.test(n) ? 'du ' + n.slice(3) : /^[AEÉIOUYÎH]/.test(n) && !/^(Ha|Hon|Hu|Y)/.test(n) ? 'd\'' + n : 'de ' + n, to = n => /^Le /.test(n) ? 'au ' + n.slice(3) : 'à ' + n;
const WAY = [['nord', p => p.y, 0], ['sud', p => -p.y, 2], ['est', p => p.x, 1], ['ouest', p => -p.x, 3]];
/** Une question : au plus au nord, au plus près, au plus loin, quel est ce point, ou combien de kilomètres. */
const ask = (r, k) => {
  const key = r() < .6 ? 'france' : 'europe', eu = key === 'europe', pool = towns(key, k > 8 ? 3 : 0), m = [0, 1, 3, 2, 4][k % 5], c = r.sac(pool, eu ? 1 : 0, 22), others = r.shuffle(pool.filter(p => p !== c && km(p, c) > (eu ? 120 : 45)));
  if (m === 0) { const w = r.int(4), f = WAY[w][1]; for (let i = 0; i < 400; i++) { const l = r.shuffle([...pool]).slice(0, 4).sort((a, b) => f(b) - f(a)), e = f(l[0]) - f(l[1]); if (e < (eu ? 1.8 : .5) || e > (eu ? 9 : 2.6)) continue; const o = r.shuffle([...l]); return { m, key, w, l: o, o: o.map(p => p.n), k: o.indexOf(l[0]), ti: `La plus ${w < 2 ? 'au' : 'à l\''}${w < 2 ? ' ' : ''}${WAY[w][0]} ?` }; } }
  if (m === 1 || m === 2 || m === 0) { const s = m === 2 ? -1 : 1; for (let i = 0; i < 400; i++) { const l = r.shuffle(others).slice(0, 4).sort((a, b) => s * (km(a, c) - km(b, c))), u = km(l[0], c), v = km(l[1], c), q = s > 0 ? v / u : u / v; if (q < 1.18 || q > 2.2) continue; const o = r.shuffle([...l]); return { m: s > 0 ? 1 : 2, key, c, l: o, o: o.map(p => p.n), k: o.indexOf(l[0]), ti: `La plus ${s > 0 ? 'près' : 'loin'} ${de(c.n)} ?` }; } }
  if (m === 4) { const b = others.find(p => km(p, c) > (eu ? 500 : 180)) ?? others[0], d = Math.round(km(b, c) / 10) * 10, f = r.pick([[.42, .68, 1], [.6, 1, 1.5], [1, 1.5, 2.1], [.68, 1, 1.45]]), l = [...new Set([...f.filter(v => v !== 1), r() < .5 ? 2.4 : .3].map(v => Math.max(20, Math.round(d * v / 10) * 10)))].slice(0, 3), o = [d, ...l].sort((x, y) => x - y); return { m, key, c, b, l: [], o: o.map(v => v + ' km'), k: o.indexOf(d), ti: `${de(c.n)[0].toUpperCase() + de(c.n).slice(1)} ${to(b.n)} ?` }; }
  const by = others.sort((a, b) => km(a, c) - km(b, c)), l = [...r.shuffle(by.slice(0, 9)).slice(0, 2), r.pick(by.slice(10, 30))], o = r.shuffle([c, ...l]); return { m: 3, key, c, l: o, o: o.map(p => p.n), k: o.indexOf(c), ti: 'Quelle est cette ville ?' };
};
const needle = (c, x, y, r, a) => { dot(c, x, y, r, T.panel); c.strokeStyle = T.line; c.lineWidth = r * .1; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.save(); c.translate(x, y); c.rotate(a); for (const [s, col] of [[1, COL[1]], [-1, T.sub]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -s * r * .8); c.lineTo(r * .24, 0); c.lineTo(-r * .24, 0); c.fill(); } c.restore(); dot(c, x, y, r * .1, T.panel); };
/** Un nom à côté de son point, du côté où il y a de la place. */
const tagged = (c, F, p, s, col, ink, z = 4.6) => { const q = at(F, p), w = s.length * z * .58 + 3, R = q.x + w + 5 > F.x + F.w, x = R ? q.x - w - 3.4 : q.x + 3.4; dot(c, q.x, q.y, 2.6, T.panel); dot(c, q.x, q.y, 2, col); box(c, x, q.y - z * .72, w, z * 1.44, z * .4, col); text(c, s, x + w / 2, q.y + .25, z, ink, { w: 700, max: w - 1.6 }); return q; };
const BOX = lie => lie ? [100, 100] : [100, 98];
const chart = (c, q, t, end, win) => {
  const M = MAPS[q.key], F = frame(M.box, 2, 1, 96, 96, .4), u = end ? ease.out(clamp(end, 0, 1)) : 0; c.save(); if (M.sea) { sheet(c, F, 5); } land(c, F, M, T.cell, M.sea ? T.panel : T.bg); c.restore(); const ink = T.ink, inkOn = T.bg;
  if (q.m === 0) needle(c, F.x + 11, F.y + F.h - 11, 9, [0, Math.PI, Math.PI / 2, -Math.PI / 2][q.w] * ease.back(clamp(t / .5, 0, 1)) + Math.sin(t * 5) * .06);
  if (u > 0) { if (q.m === 1 || q.m === 2) for (const p of q.l) { const a = at(F, q.c), b = at(F, p); c.globalAlpha = u; line(c, p === q.l[q.k] ? win : T.sub, p === q.l[q.k] ? 1.6 : .7, [a.x, a.y], [lerp(a.x, b.x, u), lerp(a.y, b.y, u)]); c.globalAlpha = 1; } c.globalAlpha = u; for (const p of q.l) if (p !== q.l[q.k]) tagged(c, F, p, p.n, T.sub, T.bg, 4); if (q.l.length) tagged(c, F, q.l[q.k], q.m === 1 || q.m === 2 ? `${q.o[q.k]}, ${Math.round(km(q.c, q.l[q.k]))} km` : q.o[q.k], win, win === COL[3] || win === COL[4] ? '#16181D' : '#fff', 5); c.globalAlpha = 1; }
  if (q.m === 1 || q.m === 2) tagged(c, F, q.c, q.c.n, ink, inkOn, 5); else if (q.m === 3 && !u) { const p = at(F, q.c), w = (t * .9) % 1; c.strokeStyle = COL[1]; c.lineWidth = 1.2; c.globalAlpha = 1 - w; c.beginPath(); c.arc(p.x, p.y, 2.5 + w * 9, 0, 7); c.stroke(); c.globalAlpha = 1; dot(c, p.x, p.y, 3.4, T.panel); dot(c, p.x, p.y, 2.7, COL[1]); }
  else if (q.m === 4) { const a = at(F, q.c), b = at(F, q.b), k = ease.io(clamp((t - .1) / .7, 0, 1)); c.setLineDash([2.4, 2.2]); line(c, u ? win : T.ink, 1.3, [a.x, a.y], [lerp(a.x, b.x, k), lerp(a.y, b.y, k)]); c.setLineDash([]); tagged(c, F, q.c, q.c.n, ink, inkOn, 4.8); if (k > .9) tagged(c, F, q.b, q.b.n, ink, inkOn, 4.8); }
};
const G = {
  id: 'boussole', name: 'La boussole', cat: 'culture', trio: true, secs: 90, gap: 2.6, max: 24, slow: 7, fast: 2.6, make: ask, n: q => q.o.length, good: (q, a) => a === q.k, solve: q => q.k, hard: q => q.m === 4 ? 1.3 : 1, lab, size: BOX,
  rule: 'Une question de géographie, quatre réponses : la première juste marque.', title: q => q.ti,
  how: 'La plus au nord, la plus près de Lyon, la plus loin de Rome, quelle est cette ville, combien de kilomètres à vol d\'oiseau : la France et l\'Europe, sans jamais les mêmes villes. Une fois trouvée, la carte montre où elles sont. Une erreur te bloque un instant.',
  play: (c, q, t, v) => chart(c, q, t, v.end ? (performance.now() - v.end.t) / 500 : 0, v.end && v.end.by !== null ? COL[SLOT[v.end.by]] : T.ink),
  art: O(12, 12, 10.6, 'L') + O(12, 12, 8.6, 'W') + P('M12 4.6L14.8 12H9.2Z', 'R') + P('M12 19.4L14.8 12H9.2Z', 'B') + O(12, 12, 1.3, 'W'),
};
export const boussole = vif(G);
const SHOW = (() => { const f = n => MAPS.france.spots[0].find(p => p.n === n), l = ['Bordeaux', 'Strasbourg', 'Marseille', 'Lille'].map(f); return { m: 1, key: 'france', c: f('Lyon'), l, o: l.map(p => p.n), k: 2 }; })();
boussole.demo = [5, (c, t) => { text(c, 'La plus près de Lyon ?', 50, 7, 7.4, T.ink, { w: 800, max: 96 }); c.save(); c.translate(11, 13); c.scale(.78, .78); chart(c, SHOW, t, t > 2.4 ? (t - 2.4) / .5 : 0, COL[2]); c.restore(); }];
export { Tour, ask };
