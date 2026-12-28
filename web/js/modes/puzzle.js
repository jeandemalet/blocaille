// Le puzzle des pays : une terre sans frontières, des pays à remettre à leur place. La même carte pour tous, le premier qui pose le bon pays le garde.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, inRect } from '../core/util.js';
import { PAYS } from '../core/pays.js';
import { chord } from '../core/audio.js';
import { p as P } from '../core/art.js';
import { box, line, dot, badge, tip, k01, io } from '../core/mini.js';
import { frame, sheet } from './france.js';

const short = n => n.replace(/^(Le |La |Les |L')/, ''), RAD = Math.PI / 180, north = y => Math.log(Math.tan(Math.PI / 4 + y * RAD / 2)) / RAD, SECS = 58, WAIT = 13, SHOW = 5, STUN = 1.5, NAMES = { europe: 'L\'Europe', afrique: 'L\'Afrique', amerique: 'L\'Amérique latine', asie: 'L\'Asie' };
/** Les pays d'une carte, à plat : contours, milieu, taille et voisins. */
const MAPS = {}; const map = k => MAPS[k] ??= (M => {
  const by = {}, l = M.pays.map((p, i) => { for (const a of p.a) (by[a] ??= new Set()).add(i); const r = p.r.map(l => l.map(([x, y]) => [x, -north(y)])), f = r.flat(), X = f.map(e => e[0]), Y = f.map(e => e[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); return { i, n: p.n, d: p.d, r, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }; });
  M.pays.forEach((p, i) => { l[i].nb = [...new Set(p.a.flatMap(a => [...by[a]]))].filter(j => j !== i && l[j].n); }); const [w, e, s, n] = M.box; return { k, box: M.box, l, W: e - w, H: north(n) - north(s), o: w, t: -north(n) };
})(PAYS[k]);
/** L'écart permis quand on lâche une pièce. */
const slack = (M, p) => M.W * .05 + Math.min(p.w, p.h) * .16;
const LADDER = [0, 0, 1, 0, 0, 1, 2, 1, 0, 1, 2, 1, 2, 2, 1, 0, 1, 2];
/** Deux cartes, et pour chacune quatorze pays, dix-huit à cinq ou six joueurs, de plus en plus retors, plutôt voisins les uns des autres. La seconde change de règle : des pièces sans nom, ou à l'envers. */
const deal = seed => {
  const r = rng(mix(seed, 8900)), K = r.shuffle(Object.keys(PAYS)); return K.slice(0, 2).map((k, m) => {
    const M = map(k), got = []; for (const d of LADDER) { let l = M.l.filter(p => p.n && p.d === d && !got.includes(p.i)); if (!l.length) l = M.l.filter(p => p.n && !got.includes(p.i)); const near = l.filter(p => p.nb.some(j => got.includes(j))); got.push(r.pick(near.length && r() < .72 ? near : l).i); }
    return { M, l: got, gold: got[4 + r.int(7)], kind: m ? r.pick(['muet', 'tour']) : 'nom', turn: got.map(() => 1 + r.int(3)) };
  });
};
/** Les plus grands morceaux d'un seul tenant. */
const empire = (M, own, id) => { const mine = new Set(Object.keys(own).filter(k => own[k] === id).map(Number)); let best = []; while (mine.size) { const [a] = mine, q = [a]; mine.delete(a); for (let i = 0; i < q.length; i++) for (const j of M.l[q[i]].nb) if (mine.delete(j)) q.push(j); if (q.length > best.length) best = q; } return best; };
const paths = p => p.path ??= (() => { const o = new Path2D(); for (const l of p.r) { l.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); o.closePath(); } return o; })();
/** Un pays posé là, à cette échelle : px et py pour son milieu. */
const shape = (c, p, px, py, s, fill, edge, w = 1.4, a = 0) => { c.save(); c.translate(px, py); c.rotate(a); c.scale(s, s); c.translate(-p.x, -p.y); const o = paths(p); c.lineJoin = 'round'; if (fill) { c.fillStyle = fill; c.fill(o); } if (edge) { c.strokeStyle = edge; c.lineWidth = w / s; c.stroke(o); } c.restore(); };

const DEMO = [6, (c, t) => {
  const M = map('europe'), F = frame([-10.5, 19.5, 36, 55.6], 8, 3, 84, 66), top = -north(55.6), X = p => F.x + (p.x + 10.5) * F.s, Y = p => F.y + (p.y - top) * F.s, by = n => M.l.find(p => p.n === n), l = [['L\'Italie', 'L\'Allemagne', 0, 2], ['L\'Espagne', 'La France', 3, 1]]; c.save(); sheet(c, F, 6); for (const p of M.l) shape(c, p, X(p), Y(p), F.s, T.cell, T.cell, .6);
  for (const [a, , at, col] of l) if (t > at + 1.7) shape(c, by(a), X(by(a)), Y(by(a)), F.s, COL[col], T.panel, .7); c.restore();
  l.forEach(([a, , at, col], i) => { const p = by(a), u = io(t, at + .5, at + 1.5), x0 = 27 + i * 46, y0 = 85; box(c, x0 - 20, 72, 40, 26, 5, T.cell); if (t < at + 1.7) { const x = lerp(x0, X(p), u), y = lerp(y0, Y(p), u); shape(c, p, x, y, F.s * lerp(.72, 1, u), COL[col], T.panel, .7); if (t > at + .3) tip(c, x, y + 8, k01(t, at + .3, at + .5)); } else if (t < at + 2.8) text(c, i ? '+2' : '+2', X(p), Y(p) - 9 * k01(t, at + 1.7, at + 2), 10, T.ink, { w: 800 }); });
}];

export const puzzle = {
  id: 'puzzle-pays', name: 'Le puzzle des pays', cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true,
  rule: 'Une carte sans frontières. Glisse chaque pays à sa place avant les autres.',
  how: 'Les pièces sont les mêmes pour tous : le premier qui pose un pays au bon endroit le prend, deux points. Chaque voisin déjà à toi en ajoute un, et le plus grand empire d\'un seul tenant en gagne trois à la fin de la carte. Une pièce qui traîne montre sa place, et ne vaut plus qu\'un point. La pièce dorée vaut triple. Il y a deux cartes : sur la seconde, qui compte double, les pièces perdent leur nom ou arrivent tournées.',
  art: P('M2.5 6.5H8a3 3 0 1 1 5.6 0H18V11a3 3 0 1 1 0 5.6V21.5H2.5Z', 'B') + P('M6 12.5L9 10.5L12 12L14 16L10 18.5L6.5 17Z', 'Y'),
  demo: DEMO,
  server(s) {
    const D = deal(s.seed), big = s.ids.length > 4, n = big ? 5 : 4, N = big ? 18 : 14; let m = -1, R, tray = [], at = [], next = 0, own = {}, end = 0, on = false, dead = {}, hint = new Set();
    const go = () => { if (++m >= D.length || !s.alive().length) { on = false; return s.end(.2); } R = D[m]; own = {}; dead = {}; hint = new Set(); next = n; tray = R.l.slice(0, n); const t0 = Math.max(s.now(), s.at) + (m ? 300 : 900); at = tray.map((_, i) => t0 + i * 2600); end = t0 + SECS * 1000; on = true; s.all({ m, end, tray: [...tray] }); };
    const close = () => { on = false; const e = {}, k = m + 1; for (const id of s.alive()) e[id] = empire(R.M, own, id); const top = Math.max(0, ...Object.values(e).map(l => l.length)), win = top > 1 ? Object.keys(e).filter(id => e[id].length === top).map(Number) : []; s.all({ fin: 1, top, win, l: win.map(id => e[id]) }); s.after(1.3, () => { for (const id of win) s.add(id, 3 * k); }); s.after(SHOW, go); };
    return {
      init: go,
      on(id, d) {
        const n = s.now(); if (!on || d.m !== m || n < (dead[id] ?? 0) || n < s.at || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return; const i = tray.indexOf(d.k); if (i < 0 || !(d.k >= 0)) return; const p = R.M.l[d.k];
        if (Math.hypot(d.x - p.x, d.y - p.y) > slack(R.M, p)) { dead[id] = n + STUN * 1000; s.all({ no: [+d.x.toFixed(1), +d.y.toFixed(1)], id }); return; }
        const nb = p.nb.filter(j => own[j] === id).length, v = ((hint.has(d.k) ? 1 : 2) + nb) * (d.k === R.gold ? 3 : 1) * (m + 1); own[d.k] = id; tray[i] = next < N ? R.l[next++] : -1; at[i] = n; s.add(id, v); s.all({ k: d.k, id, i, v, nx: tray[i] });
      },
      tick() { if (!on) return; const n = s.now(); tray.forEach((k, i) => { if (k >= 0 && !hint.has(k) && n > at[i] + WAIT * 1000) { hint.add(k); s.all({ h: k }); } }); if (n > end || tray.every(k => k < 0)) close(); },
    };
  },
  client: g => new Puzzle(g),
  bot(b) {
    const D = deal(b.seed); let m = -1, tray = [], hint = new Set(), when = 0, end = 0; const think = k => lerp(8.5, 3.6, b.level) * (.55 + b.rng() * .9) * k * 1000;
    return {
      on(_, d) { if (d.tray) { m = d.m; tray = [...d.tray]; hint = new Set(); end = d.end; when = Math.max(b.now(), b.at) + 900 + think(.6); } if (d.k !== undefined && d.nx !== undefined) tray[d.i] = d.nx; if (d.h !== undefined) hint.add(d.h); if (d.fin) end = 0; },
      tick() {
        const n = b.now(); if (n < when || n > end) return; when = n + think(1); const R = D[m], M = R.M, l = tray.filter(k => k >= 0); if (!l.length) return; const know = k => hint.has(k) ? .9 : [.8, .5, .28][M.l[k].d] * lerp(.7, 1.15, b.level), k = b.rng.shuffle(l).sort((a, c) => know(c) - know(a))[b.rng() < .6 ? 0 : b.rng.int(l.length)], p = M.l[k], e = slack(M, p);
        if (b.rng() < know(k)) b.send({ m, k, x: p.x + (b.rng() - .5) * e, y: p.y + (b.rng() - .5) * e }); else if (b.rng() < .5) { const o = b.rng.pick(M.l); b.send({ m, k, x: clamp(o.x, M.o, M.o + M.W), y: clamp(o.y, M.t, M.t + M.H) }); }
      },
    };
  },
};

class Puzzle {
  constructor(g) { this.g = g; this.D = deal(g.seed); this.m = -1; this.tray = []; this.held = {}; this.hint = new Map(); this.miss = []; this.hold = this.sent = null; this.stun = 0; }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  plan() {
    const A = this.g.area, M = this.D[this.m].M, lie = this.land, n = this.tray.length, b = M.box, gap = 8; if (lie) { const w = Math.min(A.w * .42, 300), F = frame(b, A.x + w + 14, A.y + 6, A.w - w - 24, A.h - 14), C = 2, L = Math.ceil(n / C), q = (w - gap) / C, h = Math.min(118, (A.h - 74) / L - gap); return { F, S: this.tray.map((_, i) => ({ x: A.x + 8 + i % C * (q + gap / 2), y: A.y + 66 + (i / C | 0) * (h + gap), w: q - gap / 2, h })), tx: A.x + 8 + w / 2, ty: A.y + 24, tw: w - 10 }; }
    const h = Math.min(122, A.h * .2), F = frame(b, A.x + 8, A.y + 46, A.w - 16, A.h - 46 - h - 26, .5), w = (Math.min(A.w - 20, 520) + gap) / n - gap, x = A.x + (A.w - (w + gap) * n + gap) / 2; return { F, S: this.tray.map((_, i) => ({ x: x + i * (w + gap), y: A.y + A.h - h - 12, w, h })), tx: A.x + A.w / 2, ty: A.y + 16, tw: A.w - 130 };
  }
  px(F, x, y) { const M = this.D[this.m].M; return [F.x + (x - M.o) * F.s, F.y + (y - M.t) * F.s]; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now();
    if (d.tray) { Object.assign(this, { m: d.m, end: d.end, tray: d.tray, held: {}, hint: new Map(), miss: [], hold: null, sent: null, fin: null, born: now, came: d.tray.map((_, i) => now + 200 + i * 90), stun: 0 }); g.side = d.m ? 'Compte double' : 'Carte 1 sur 2'; g.sfx(d.m ? 'warn' : 'flag', { vol: .5 }); return; } if (this.m < 0) return; const R = this.D[this.m];
    if (d.h !== undefined) { this.hint.set(d.h, now); g.sfx('tick', { vol: .4 }); }
    if (d.no) { this.miss.push({ x: d.no[0], y: d.no[1], id: d.id, t: now }); if (d.id === g.id) { this.stun = now + STUN * 1000; this.sent = null; g.sfx('bad', { vol: .7 }); g.buzz('heavy'); } else g.sfx('drop', { vol: .25 }); }
    if (d.nx !== undefined) {
      const L = this.plan(), p = R.M.l[d.k], [x, y] = this.px(L.F, p.x, p.y), me = d.id === g.id; this.held[d.k] = { id: d.id, t: now, v: d.v }; this.tray[d.i] = d.nx; this.came[d.i] = now; if (this.sent?.k === d.k) this.sent = null;
      if (this.hold?.k === d.k) { this.hold = null; g.sfx('steal', { vol: .5 }); g.fx.text(x, y - 34, 'Trop tard', { size: 18, dur: .9, color: T.ink }); } g.fx.burst(x, y, SLOT[d.id], me ? 14 : 7, 200, 7); if (me) { chord(2 + Math.min(4, d.v), 5, .8); g.gain(d.v, x, y - 16, { size: 26 + Math.min(12, d.v) }); g.buzz('click'); } else g.sfx('place', { vol: .45 });
    }
    if (d.fin) { this.fin = { ...d, t: now }; this.hold = this.sent = null; if (d.win.length) { g.sfx('win', { vol: .5 }); if (d.win.includes(g.id)) g.gain(3 * (this.m + 1), g.W / 2, g.area.y + g.area.h * .45, { size: 34 }); } }
  }
  down(p) { const g = this.g, now = performance.now(); if (this.m < 0 || !g.plays || !g.live() || this.fin || g.t() < 0 || this.hold || now < this.stun) return; const i = this.plan().S.findIndex(b => inRect(p, b, 4)); if (i < 0 || !(this.tray[i] >= 0) || now < this.came[i]) return; this.hold = { k: this.tray[i], i, x: p.x, y: p.y, x0: p.x, y0: p.y, pid: p.id, t: now }; g.sfx('pick', { vol: .6 }); g.buzz('tick'); }
  move(p) { const h = this.hold; if (h && p.id === h.pid) { h.x = p.x; h.y = p.y; } }
  up(p) {
    const h = this.hold; if (!h || p.id !== h.pid) return; this.move(p); this.hold = null; const { F } = this.plan(), M = this.D[this.m].M, y = h.y - this.lift(h); if (h.x < F.x - 6 || h.x > F.x + F.w + 6 || y < F.y - 6 || y > F.y + F.h + 6) { this.g.sfx('tap', { vol: .4 }); return; }
    const X = (h.x - F.x) / F.s + M.o, Y = (y - F.y) / F.s + M.t; this.sent = { k: h.k, x: X, y: Y, t: performance.now() }; this.g.send({ m: this.m, k: h.k, x: Math.round(X * 100) / 100, y: Math.round(Y * 100) / 100 });
  }
  cancel() { this.hold = null; }
  /** La pièce se tient au-dessus du doigt. */
  lift(h) { return 54 * ease.out(clamp((performance.now() - h.t) / 160, 0, 1)); }
  angle(k) { const R = this.D[this.m]; return R.kind === 'tour' ? R.turn[R.l.indexOf(k)] * Math.PI / 2 : 0; }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(); if (this.m < 0) return; const R = this.D[this.m], M = R.M, L = this.plan(), { F, S } = L, left = (this.end - g.now()) / 1000, fin = this.fin, me = g.color(g.id), lie = this.land;
    if (this.pilot && !fin && !this.sent && t > 1.5 && now > (this.pt ?? 0)) { this.pt = now + 3400; const k = this.tray.find(k => k >= 0 && M.l[k].d < 2); if (k !== undefined) { const p = M.l[k]; this.sent = { k, x: p.x, y: p.y, t: now }; g.send({ m: this.m, k, x: p.x, y: p.y }); } }
    text(c, NAMES[M.k], L.tx, L.ty, 24, T.ink, { w: 800, max: L.tw }); badge(c, lie ? L.tx + L.tw / 2 - 10 : F.x + F.w - 20, L.ty, this.m + 1, 1); const bw = lie ? L.tw * .8 : Math.min(180, L.tw), k = clamp(left / SECS, 0, 1); if (!fin) { box(c, L.tx - bw / 2, L.ty + 18, bw, 6, 3, T.cell); if (k > .02) box(c, L.tx - bw / 2, L.ty + 18, Math.max(6, bw * k), 6, 3, left < 8 ? COL[1] : T.ink); }
    c.save(); sheet(c, F, 14); const put = (p, ...a) => { const [x, y] = this.px(F, p.x, p.y); shape(c, p, x, y, F.s, ...a); }; c.globalAlpha = .5; for (const p of M.l) if (!p.n) put(p, T.cell); c.globalAlpha = 1; for (const p of M.l) if (p.n && !this.held[p.i]) put(p, T.line, T.line, 1.6);
    if (fin) { c.globalAlpha = clamp((now - fin.t) / 400, 0, 1); for (const p of M.l) if (p.n) put(p, null, T.panel, 1.2); c.globalAlpha = 1; } const big = new Set(fin && now > fin.t + 700 ? fin.l.flat() : []);
    for (const [k, e] of this.hint) if (!this.held[k] && !fin) { const a = clamp((now - e) / 300, 0, 1); c.globalAlpha = a * (.65 + .35 * Math.sin((now - e) / 260)); put(M.l[k], null, T.ink, 2.4); c.globalAlpha = 1; }
    for (const k in this.held) { const e = this.held[k], p = M.l[k], u = ease.back(clamp((now - e.t) / 260, 0, 1)), [x, y] = this.px(F, p.x, p.y); if (big.size && !big.has(+k)) c.globalAlpha = .45; shape(c, p, x, y, F.s * lerp(1.25, 1, u), g.color(e.id), T.panel, 1.5, R.kind === 'tour' ? this.angle(+k) * (1 - Math.min(1, u)) : 0); c.globalAlpha = 1; } c.restore();
    const tags = []; for (const k of Object.keys(this.held).sort((a, b) => fin ? M.l[b].w - M.l[a].w : this.held[b].t - this.held[a].t)) { const e = this.held[k], p = M.l[k], a = fin ? 1 : clamp((1.9 - (now - e.t) / 1000) * 3, 0, 1); if (a > 0) { const [x, y] = this.px(F, p.x, p.y), s = short(p.n), z = fin ? 12 : 15; c.font = `800 ${z}px Lexend, sans-serif`; const w = c.measureText(s).width + 12; const X = clamp(x, F.x + w / 2 + 2, F.x + F.w - w / 2 - 2), small = w > p.w * F.s + 26, Y = small ? y - p.h * F.s / 2 - z * .9 : y, b = [X - w / 2, Y - z * .72, w, z * 1.44]; if (fin && small || tags.some(o => o[0] < b[0] + b[2] && b[0] < o[0] + o[2] && o[1] < b[1] + b[3] && b[1] < o[1] + o[3])) continue; tags.push(b); c.globalAlpha = a; box(c, ...b, 6, T.panel); text(c, s, X, Y + 1, z, T.ink, { w: 800 }); c.globalAlpha = 1; } }
    this.miss = this.miss.filter(e => now - e.t < 1500); for (const e of this.miss) { const [x, y] = this.px(F, e.x, e.y), a = clamp((1500 - now + e.t) / 300, 0, 1); c.globalAlpha = a; dot(c, x, y, 13, g.color(e.id)); for (const d of [-5, 5]) line(c, onColor(e.id), 3.4, [x - 5, y - d], [x + 5, y + d]); c.globalAlpha = 1; }
    // le tiroir commun
    const off = now < this.stun; S.forEach((b, i) => {
      const k = this.tray[i], u = ease.back(clamp((now - this.came[i]) / 280, 0, 1)); box(c, b.x, b.y, b.w, b.h, 12, T.cell); if (!(k >= 0) || fin || u <= 0) return; const p = M.l[k], gold = k === R.gold, mute = R.kind === 'muet', a = this.angle(k), side = R.turn[R.l.indexOf(k)] % 2 && a, pw = side ? p.h : p.w, ph = side ? p.w : p.h, name = short(p.n), cut = name.search(/[ -]/), two = !mute && cut > 0 && (c.font = '700 13px Lexend, sans-serif', c.measureText(name).width > b.w - 8), H = b.h - (mute ? 14 : two ? 43 : 30), s = Math.min((b.w - 16) / pw, H / ph, F.s * 2.6) * u, away = this.hold?.k === k || this.sent?.k === k; box(c, b.x + 2, b.y + 2, b.w - 4, b.h - 4, 10, gold ? COL[3] : T.panel); c.globalAlpha = off ? .35 : away ? .2 : 1; shape(c, p, b.x + b.w / 2, b.y + 7 + H / 2, s, gold ? '#16181D' : me, null, 0, a); c.globalAlpha = off ? .5 : 1; if (!mute) for (const [e, y] of two ? [[name.slice(0, cut + (name[cut] === '-')), 26], [name.slice(cut + 1), 12]] : [[name, 13]]) text(c, e, b.x + b.w / 2, b.y + b.h - y, 13, gold ? '#16181D' : T.ink, { w: 700, max: b.w - 8 }); c.globalAlpha = 1; if (gold) badge(c, b.x + b.w - 14, b.y + 6, 3, u);
    });
    const s = this.sent; if (s) { if (now - s.t > 1300) this.sent = null; else { const [x, y] = this.px(F, s.x, s.y); shape(c, M.l[s.k], x, y, F.s, me, T.panel, 1.5, this.angle(s.k)); } }
    const h = this.hold; if (h) { const y = h.y - this.lift(h), a = clamp((now - h.t) / 160, 0, 1), p = M.l[h.k]; c.globalAlpha = .92; shape(c, p, h.x, y, F.s * lerp(1.5, 1, a), h.k === R.gold ? COL[3] : me, T.ink, 1.6, this.angle(h.k)); c.globalAlpha = 1; if (this.end && left < 0) this.hold = null; }
    if (this.m === 0 && !fin && t > .4 && t < 6 && !Object.keys(this.held).length && !h && !off && g.plays) this.say(c, F, 'Glisse un pays à sa place'); if (this.m && !fin && !off && now - this.born < 3200) this.say(c, F, R.kind === 'muet' ? 'Les pièces n\'ont plus de nom' : 'Les pièces arrivent tournées'); if (off && !fin) this.say(c, F, 'Raté');
    if (fin) { const n = fin.win.length, a = ease.back(clamp((now - fin.t - 500) / 300, 0, 1)), y = lie ? L.ty + 46 : S[0].y + S[0].h / 2, x = L.tx; if (a > 0 && n) { const q = 34; if (!lie) { fin.win.forEach((id, i) => block(c, x - (n * (q + 6) - 6) / 2 + i * (q + 6), y - 40, q * Math.min(1, a), SLOT[id])); text(c, `Le plus grand empire : ${fin.top} pays`, x, y + 16, 19, T.ink, { w: 800, max: g.area.w - 40 }); text(c, `+${3 * (this.m + 1)}`, x, y + 42, 19, T.ink, { w: 800 }); } else { fin.win.forEach((id, i) => block(c, x - (n * (q + 6) - 6) / 2 + i * (q + 6), y + 16, q * Math.min(1, a), SLOT[id])); text(c, 'Le plus grand empire', x, y + 76, 19, T.ink, { w: 800, max: L.tw }); text(c, `${fin.top} pays, +${3 * (this.m + 1)}`, x, y + 102, 19, T.ink, { w: 800 }); } } }
  }
  say(c, F, s) { c.font = '800 17px Lexend, sans-serif'; const w = Math.min(F.w - 16, c.measureText(s).width + 26), x = F.x + F.w / 2, y = F.y + 24; box(c, x - w / 2, y - 16, w, 32, 10, T.ink); text(c, s, x, y + 1, 17, T.bg, { w: 800, max: w - 16 }); }
}
