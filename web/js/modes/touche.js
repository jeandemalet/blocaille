// Touche-à-tout : tous les téléphones au milieu de la table, et chacun tape sa couleur sur n'importe quel écran.
// On ne sait jamais qui a posé le doigt : c'est la couleur du bloc qui dit à qui vont les points.
import { T, COL, SLOT, onColor, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, o as O } from '../core/art.js';
import { box, dot, eyes, tip } from '../core/mini.js';

const SECS = 72, POSE = 5, CELLS = 24, PAY = 5, TRAP = -2, GOLD = 3, TAU = Math.PI * 2;
const SAY = { essaim: ['Par ici !', 'C\'est ailleurs !'], pieges: ['Gare aux pièges'], memoire: ['Retiens bien'], fuite: ['Ils filent !'], echange: ['Nouvelles couleurs'], disque: ['Tape sur ta part'], fin: ['Tout compte double'] };
/** Le déroulé : trois moments tirés au sort entre des passages libres, et une fin qui compte double. */
const phases = seed => { const m = sac(seed, ['essaim', 'pieges', 'memoire', 'fuite', 'echange', 'disque'], 3, 81); return [{ a: POSE, b: 17, k: 'libre' }, { a: 18.6, b: 25, k: m[0] }, { a: 26, b: 35, k: 'libre' }, { a: 36.6, b: 43, k: m[1] }, { a: 44.6, b: 51, k: m[2] }, { a: 52.8, b: SECS - 2.4, k: 'fin' }]; };
/** Tout ce qui sort, sur quel écran, quand et pour qui : le même calcul chez l'hôte, sur les téléphones et pour les robots. */
function plan(seed, ids, boards) {
  const r = rng(mix(seed, 9710)), out = [], n = ids.length, nb = boards.length, busy = boards.map(() => []), pace = Math.max(.85, n / (nb * 2.3)), L = phases(seed);
  const put = (at, life, who, o = {}) => {
    const bd = o.bd ?? r.int(nb), rot = r.int(4), z = r(), free = []; for (let c = 0; c < CELLS; c++) if (!busy[bd].some(e => (e.c === c || e.c2 === c) && e.a < at + life + .3 && e.b + .3 > at)) free.push(c);
    if (!free.length) return; const c = free[Math.floor(z * free.length)], b = { k: out.length, bd, c, at, life, who, v: 1, rot, ...o }; if (o.run) { const l = free.filter(e => e !== c && Math.abs(e % 4 - c % 4) + Math.abs((e >> 2) - (c >> 2)) > 1); b.c2 = l.length ? r.pick(l) : c; } busy[bd].push({ c, c2: b.c2, a: at, b: at + life }); out.push(b);
  };
  /** Un tour : une chose de la même sorte pour chacun, donc personne n'est servi mieux que les autres. */
  const turn = (at, d, sort, o = {}) => { const l = r.shuffle([...ids]); l.forEach((id, i) => { const t = at + d * (i + r() * .7) / n; if (sort === 'piege') put(t, 2.6, id, { v: TRAP, ...o }); else if (sort === 'or') put(t, 1.5, id, { v: GOLD, ...o }); else if (sort === 'deux') put(t, 2.4, id, { v: 2, two: l[(i + 1) % n], ...o }); else put(t, 2.7, id, o); }); };
  const kind = () => { const x = r(); return x < .14 ? 'piege' : x < .28 && n > 1 ? 'deux' : x < .38 ? 'or' : 'bloc'; };
  L.forEach((e, i) => {
    if (e.k === 'libre' || e.k === 'fin') { const d = pace * (e.k === 'fin' ? .72 : i ? .9 : 1); for (let t = e.a, k = 0; t < e.b - 1.6; t += d, k++) turn(t, d, i === 0 && k < 3 ? 'bloc' : kind(), e.k === 'fin' ? { x: 2 } : {}); }
    if (e.k === 'essaim') { e.bd = r.int(nb); const m = clamp(Math.round(30 / n), 5, 11); for (let k = 0; k < m; k++) turn(e.a + (e.b - e.a - 2.6) * k / m, (e.b - e.a - 2.6) / m, k % 5 === 4 ? 'or' : 'bloc', { bd: e.bd }); }
    if (e.k === 'pieges') for (let t = e.a; t < e.b - 1.6; t += pace * .8) turn(t, pace * .8, r() < .6 ? 'piege' : 'bloc');
    if (e.k === 'memoire') for (let w = 0; w < 3; w++) { const m = Math.max(1, Math.round(nb * 4.5 / n)); let q = r.int(nb); for (let k = 0; k < m; k++) for (const id of r.shuffle([...ids])) put(e.a + w * 2.2, 2, id, { hide: .85, v: 2, bd: q++ % nb }); }
    if (e.k === 'fuite') for (let t = e.a; t < e.b - 2; t += pace) turn(t, pace, r() < .3 ? 'or' : 'bloc', { run: 1, life: 2.7 });
    if (e.k === 'echange') { e.turn = 1 + r.int(Math.max(1, n - 1)); for (let t = e.a + 1.4; t < e.b - 1.6; t += pace * .85) turn(t, pace * .85, r() < .2 ? 'or' : 'bloc', { sw: e.turn }); }
  });
  return { L, l: out };
}
/** Le joueur dont ce bloc porte la couleur : le sien, sauf pendant l'échange. */
const skin = (ids, id, sw) => sw ? ids[(ids.indexOf(id) + sw) % ids.length] : id;
const spike = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 20; i++) { const a = i * TAU / 20, q = i % 2 ? r * .74 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.lineJoin = 'round'; c.fill(); dot(c, x, y, r * .6, shade(col, -.16)); };
const star = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
/** Un bloc, centré en 0, de côté s. */
function piece(c, b, s, ids, dim) {
  const k = SLOT[skin(ids, b.who, b.sw)];
  if (dim) { box(c, -s / 2, -s / 2, s, s, s * .17, T.line); text(c, '?', 0, s * .04, s * .5, T.sub, { w: 800 }); return; }
  if (b.two !== undefined) { const j = SLOT[b.two]; c.save(); rrect(c, -s / 2, -s / 2, s, s, s * .17); c.clip(); c.fillStyle = COL[k]; c.fillRect(-s / 2, -s / 2, s / 2 - 1.5, s); c.fillStyle = COL[j]; c.fillRect(1.5, -s / 2, s / 2, s); c.restore(); eyes(c, 0, -s * .06, s * .12); return; }
  if (b.v < 0) { spike(c, 0, 0, s * .58, COL[k]); const q = s * .13; c.strokeStyle = '#fff'; c.lineWidth = s * .08; c.lineCap = 'round'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * q - q * .55, -q * .55); c.lineTo(d * q + q * .55, q * .55); c.moveTo(d * q + q * .55, -q * .55); c.lineTo(d * q - q * .55, q * .55); c.stroke(); } return; }
  block(c, -s / 2, -s / 2, s, k); if (b.v === GOLD) { star(c, 0, 0, s * .4, '#fff'); star(c, 0, 0, s * .31, '#F2B705'); } else eyes(c, 0, -s * .05, s * .15);
}

export const touche = {
  id: 'touche', name: 'Touche-à-tout', cat: 'nous', secs: SECS, referee: true, min: 2, wide: true, trio: true,
  rule: 'Tous les téléphones au milieu de la table. Touche ta couleur, sur n\'importe quel écran.',
  how: 'Pose ton téléphone à plat avec les autres, puis cherche ta couleur partout : un bloc rapporte un point, une étoile trois, un bloc à deux couleurs va au plus rapide des deux. Les boules à piques coûtent deux points à leur couleur, alors tape celles des autres. Trois moments tirés au sort sur six bousculent la partie, et la fin compte double. Les robots tapent aussi sur ton écran.',
  art: P('M2 5.500Q2 4 3.500 4H8.500Q10 4 10 5.500V15Q10 16.500 8.500 16.500H3.500Q2 16.500 2 15Z', 'K') + P('M14 8.500Q14 7 15.500 7H20.500Q22 7 22 8.500V18.500Q22 20 20.500 20H15.500Q14 20 14 18.500Z', 'K') + O(4.6, 7.6, 1.5, 'R') + O(7.4, 12.4, 1.5, 'B') + O(16.6, 11, 1.5, 'Y') + O(19.4, 16, 1.5, 'R'),
  demo: [6, (c, t) => { const F = [[6, 14, 26, 46, -.12], [37, 8, 26, 46, .05], [68, 16, 26, 46, .14]], E = [[0, .5, .34, 1, .6], [1, .32, .66, 2, .9], [2, .6, .3, 3, 1.4], [1, .66, .3, 1, 2.3], [0, .4, .7, 2, 2.7], [2, .38, .66, 1, 3.4], [1, .5, .5, 3, 4], [0, .6, .36, 3, 4.5], [2, .62, .34, 2, 4.9]], at = (f, x, y) => { const [X, Y, w, h, a] = F[f], dx = (x - .5) * w, dy = (y - .5) * h; return [X + w / 2 + dx * Math.cos(a) - dy * Math.sin(a), Y + h / 2 + dx * Math.sin(a) + dy * Math.cos(a)]; }; for (const [X, Y, w, h, a] of F) { c.save(); c.translate(X + w / 2, Y + h / 2); c.rotate(a); box(c, -w / 2 - 1.5, -h / 2 - 1.5, w + 3, h + 3, 5.5, T.ink); box(c, -w / 2, -h / 2, w, h, 4, T.panel); c.restore(); } const N = [0, 0, 0]; for (const [f, x, y, k, a] of E) { const u = t - a, [X, Y] = at(f, x, y); if (u > .75) N[k - 1]++; if (u < 0 || u > 1.15) continue; const z = 11 * (u < .75 ? ease.back(clamp(u / .2, 0, 1)) : 1 - clamp((u - .75) / .15, 0, 1)); if (z > .5) block(c, X - z / 2, Y - z / 2, z, k); if (u > .35) { c.globalAlpha = clamp(1.15 - u, 0, .3) / .3; dot(c, X + 2, Y + 4 + Math.max(0, .75 - u) * 26, 5, COL[k]); c.globalAlpha = 1; } } [1, 2, 3].forEach((k, i) => { block(c, 14 + i * 27, 78, 12, k); text(c, String(N[i]), 34 + i * 27, 85, 11, T.ink, { w: 800 }); }); }],
  server(s) {
    let G = null, B = [], took = new Set(), C = null, sent = 0, paid = null; const bots = new Set(), start = () => { B = s.ids.filter(i => !bots.has(i)); if (!B.length) B = [...s.ids]; G = plan(s.seed, s.ids, B); s.all({ b: B }); };
    const disc = t => G?.L.find(e => e.k === 'disque' && t >= e.a && t < e.b + .3);
    return {
      on(id, d) {
        if (d.bot) return void bots.add(id); if (!G) return; const t = s.t();
        if (Array.isArray(d.h)) { const q = d.b ?? B.indexOf(id); if (!disc(t) || !(q >= 0 && q < B.length)) return; C ??= B.map(() => s.ids.map(() => 0)); d.h.forEach((v, i) => { if (i < s.ids.length && v > 0) C[q][i] += Math.min(6, v | 0); }); C.dirty = true; return; }
        const b = G.l[d.k]; if (!b || took.has(d.k) || t < b.at - .15 || t > b.at + b.life + .7) return; took.add(d.k); const who = d.s && b.two !== undefined ? b.two : b.who, v = b.v * (b.x ?? 1); s.all({ x: d.k, w: who }); s.add(who, v < 0 ? -Math.min(-v, Math.max(0, s.score[who] ?? 0)) : v);
      },
      tick() { if (!G && s.t() > .4) start(); if (!C) return; const t = s.t(), e = disc(t); if (C.dirty && s.now() > sent + 160) { C.dirty = false; sent = s.now(); s.all({ p: C.map(l => [...l]) }); } if (!e && !paid) { paid = C.map(l => { const m = Math.max(...l); return m ? l.map((v, i) => v === m ? s.ids[i] : -1).filter(i => i >= 0) : []; }); s.all({ g: paid }); for (const l of paid) for (const i of l) s.add(i, PAY); C = null; paid = null; } },
    };
  },
  client: g => new Table(g),
  bot(b) {
    let hi = true, G = null, B = [], jobs = [], last = -9, beat = 0; const me = b.id, L = b.level;
    return {
      on(_, d) {
        if (!d.b || G) return; B = d.b; G = plan(b.seed, b.ids ?? [me, ...b.foes()].sort((x, y) => x - y), B);
        for (const e of G.l) { const mine = e.who === me || e.two === me, bad = e.v < 0; if (bad ? mine || b.rng() > lerp(.06, .2, L) : !mine || b.rng() > lerp(.42, .82, L) * (e.hide ? .75 : 1) * (e.run ? .85 : 1)) continue; const w = lerp(1.35, .6, L) + b.rng() * .9; if (w < e.life) jobs.push([e.at + (e.hide ? Math.max(w, .95) : w), { k: e.k, s: e.two === me ? 1 : 0 }]); }
        jobs.sort((x, y) => x[0] - y[0]);
      },
      tick() {
        if (hi) { hi = false; b.send({ bot: 1 }); } if (!G) return; const t = b.t(); while (jobs[0] && t > jobs[0][0]) { const [at, m] = jobs.shift(); if (at - last > lerp(.62, .34, L)) { last = at; b.send(m); } }
        const e = G.L.find(e => e.k === 'disque' && t > e.a + .4 && t < e.b); if (e && t > beat) { beat = t + .3; const n = Math.round(lerp(.7, 1.9, L) + b.rng() * .7), h = IDS(b).map(i => i === me ? n : 0); if (n) b.send({ h, b: (Math.floor((t - e.a) / 2.4) + me) % B.length }); }
      },
    };
  },
};
const IDS = b => b.ids ?? [b.id, ...b.foes()].sort((x, y) => x - y);

class Table {
  constructor(g) { this.g = g; this.ids = g.ids; this.L = phases(g.seed); this.gone = new Map(); this.sent = new Set(); this.hits = null; this.sum = null; this.got = null; this.push = 0; this.said = -1; }
  on(f, d) {
    if (f !== -1) return; const g = this.g; if (d.b) { this.G = plan(g.seed, this.ids, d.b); this.L = this.G.L; this.me = d.b.indexOf(g.id); this.mine = this.G.l.filter(b => b.bd === this.me); return; }
    if (d.x !== undefined && this.G) { const b = this.G.l[d.x]; if (b.bd === this.me && !this.gone.has(d.x)) this.pop(b, d.w, true); }
    if (d.p && this.me >= 0) this.sum = d.p[this.me]; if (d.g && this.me >= 0) { const l = d.g[this.me] ?? [], A = g.area; this.sum = null; this.got = null; for (const i of l) { g.fx.text(A.x + A.w / 2 + (l.indexOf(i) - (l.length - 1) / 2) * 90, A.y + A.h * .4, '+' + PAY, { size: 46, color: g.color(i) }); g.fx.burst(A.x + A.w / 2, A.y + A.h / 2, SLOT[i], 26, 420, 12); } if (l.length) chord(3, 5, .8); }
  }
  /** Vingt-quatre places : quatre sur six, dans le sens de l'écran. */
  place(i) { const A = this.g.area, lie = A.w > A.h, n = lie ? 6 : 4, m = lie ? 4 : 6, w = A.w / n, h = A.h / m, x = lie ? i >> 2 : i % 4, y = lie ? i % 4 : i >> 2; return { x: A.x + (x + .5) * w, y: A.y + (y + .5) * h, s: Math.min(w, h, 112) * .76 }; }
  spot(b, t) { const p = this.place(b.c); if (b.c2 === undefined) return p; const q = this.place(b.c2), u = ease.io(clamp((t - b.at) / b.life, 0, 1)); return { x: lerp(p.x, q.x, u), y: lerp(p.y, q.y, u), s: p.s }; }
  phase(t) { return this.L.find(e => t >= e.a - (e.k === 'libre' ? 0 : 1.5) && t < e.b + (e.k === 'disque' ? .3 : 0)); }
  begin() { this.g.sfx('flag', { vol: .6 }); }
  /** Un bloc touché, par un doigt ou par un robot. */
  pop(b, who, far) {
    const g = this.g, t = g.t(), p = this.spot(b, Math.min(t, b.at + b.life)), v = b.v * (b.x ?? 1), k = SLOT[skin(this.ids, who, b.sw)]; this.gone.set(b.k, t); g.fx.burst(p.x, p.y, k, v < 0 ? 18 : 9, v < 0 ? 340 : 240, 8); g.fx.text(p.x, p.y - 26, (v < 0 ? '\u2212' : '+') + Math.abs(v), { size: 24 + Math.min(3, Math.abs(v)) * 5, color: COL[k] });
    if (v < 0) { g.sfx('bad', { vol: far ? .4 : .7 }); if (!far) g.fx.shake(7); } else if (v >= GOLD) chord(this.ids.indexOf(who) + 2, 4, far ? .3 : .7); else g.note(this.ids.indexOf(who) * 2 + 3, { vol: far ? .3 : .8 });
  }
  down(p) {
    const g = this.g, t = g.t(); if (!this.G || this.me < 0) return; const e = this.phase(t);
    if (e?.k === 'disque' && t >= e.a) { const i = this.part(p); if (i < 0) return; this.hits ??= this.ids.map(() => 0); this.hits[i]++; this.sum ??= this.ids.map(() => 0); this.sum[i]++; g.note(i * 2 + 3, { vol: .6 }); g.buzz('tick'); g.fx.burst(p.x, p.y, SLOT[this.ids[i]], 4, 200, 6); return; }
    let best = null, near = 1e9; for (const b of this.mine) { if (t < b.at || t > b.at + b.life || this.gone.has(b.k)) continue; const q = this.spot(b, t), d = Math.hypot(p.x - q.x, p.y - q.y); if (d < q.s * .72 && d < near) { near = d; best = [b, q]; } }
    if (!best) { g.sfx('tap', { vol: .25 }); return; } const [b, q] = best, a = -b.rot * Math.PI / 2, x = (p.x - q.x) * Math.cos(a) - (p.y - q.y) * Math.sin(a), side = b.two !== undefined && x > 0 ? 1 : 0; g.send({ k: b.k, s: side }); this.pop(b, side ? b.two : b.who); g.buzz(b.v < 0 ? 'fall' : 'click');
  }
  /** Le disque : la part de chacun grandit avec ses coups. */
  shares() { const n = this.ids.length, l = this.sum ?? this.ids.map(() => 0), all = l.reduce((a, v) => a + v, 0); return l.map(v => .38 / n + .62 * (all ? v / all : 1 / n)); }
  part(p) { const A = this.g.area, x = p.x - A.x - A.w / 2, y = p.y - A.y - A.h / 2, R = Math.min(A.w, A.h) * .47, d = Math.hypot(x, y); if (d > R + 14 || d < R * .2) return -1; let a = ((Math.atan2(y, x) - this.g.t() * .25) % TAU + TAU) % TAU / TAU; const S = this.shown ?? this.shares(); for (let i = 0; i < S.length; i++) { if (a < S[i]) return i; a -= S[i]; } return 0; }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), e = this.phase(t); if (this.hits && now - this.push > 120) { this.push = now; g.send({ h: this.hits }); this.hits = null; } g.side = e?.k === 'fin' && t >= e.a - 1.5 ? 'Compte double' : ''; box(c, A.x, A.y, A.w, A.h, 18, T.panel);
    if (t < POSE) return this.pose(c, t); if (this.me === undefined || this.me < 0) return;
    if (this.pilot && t > (this.pt ?? 0)) { this.pt = t + .4; const b = this.mine.find(b => (b.who === g.id || b.two === g.id) && b.v > 0 && t > b.at + .6 && t < b.at + b.life && !this.gone.has(b.k)); if (b) { const q = this.spot(b, t), d = b.two === g.id ? 12 : -12, a = b.rot * Math.PI / 2; this.down({ x: q.x + d * Math.cos(a), y: q.y + d * Math.sin(a), id: 1 }); } else if (e?.k === 'disque' && t > e.a) for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, p = { x: A.x + A.w / 2 + Math.cos(a) * 90, y: A.y + A.h / 2 + Math.sin(a) * 90, id: 1 }; if (this.part(p) === this.ids.indexOf(g.id)) { this.down(p); break; } } }
    if (e?.k === 'disque' && t >= e.a - .4) this.disc(c, A, t, e, dt);
    for (const b of this.mine) { if (t < b.at || t > b.at + b.life || this.gone.has(b.k)) continue; const u = t - b.at, w = b.at + b.life - t, p = this.spot(b, t), z = Math.max(.02, ease.back(clamp(u / .2, 0, 1))) * (w < .35 ? ease.out(w / .35) : 1), shy = b.v === GOLD || w < .8 ? Math.sin(t * 26) * .05 : 0; c.save(); c.translate(p.x, p.y); c.rotate(b.rot * Math.PI / 2 + shy); c.scale(z, z); if (b.x) { rrect(c, -p.s / 2 - 5, -p.s / 2 - 5, p.s + 10, p.s + 10, p.s * .24); c.strokeStyle = T.ink; c.lineWidth = 2.5; if (b.v > 0) c.stroke(); } piece(c, b, p.s, this.ids, b.hide && u > b.hide); c.restore(); }
    if (e && e.k !== 'libre') this.announce(c, A, t, e);
  }
  announce(c, A, t, e) {
    const g = this.g, here = e.k !== 'essaim' || e.bd === this.me, s = SAY[e.k][here ? 0 : 1], u = t - e.a + 1.5; if (this.said !== e.a && u > 0) { this.said = e.a; g.sfx(here ? 'flag' : 'swish', { vol: here ? .9 : .4 }); if (here) g.buzz('heavy'); }
    const stay = !here ? e.b - e.a + 1.5 : e.k === 'echange' ? 3 : 1.7, k = ease.back(clamp(u / .25, 0, 1)) * (1 - clamp((u - stay) / .2, 0, 1)); if (k <= .02) return; const x = A.x + A.w / 2, y = A.y + A.h * (e.k === 'disque' ? .08 : .4), fs = Math.min(38, (A.w - 76) / (s.length * .57)); c.save(); c.translate(x, y); c.scale(k, k);
    if (e.k === 'echange') { const n = this.ids.length, h = 40; box(c, -112, -34, 224, 62 + n * h, 18, T.ink); text(c, s, 0, -4, 19, T.bg, { w: 800, max: 200 }); this.ids.forEach((id, i) => { const Y = 24 + i * h; block(c, -78, Y, 32, SLOT[id]); c.strokeStyle = T.bg; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-22, Y + 16); c.lineTo(18, Y + 16); c.moveTo(8, Y + 6); c.lineTo(18, Y + 16); c.lineTo(8, Y + 26); c.stroke(); block(c, 46, Y, 32, SLOT[skin(this.ids, id, e.turn)]); }); }
    else { c.font = `800 ${fs}px Lexend, sans-serif`; const w = c.measureText(s).width + 44; box(c, -w / 2, -fs * .95, w, fs * 1.9, 18, here ? T.ink : T.cell); text(c, s, 0, fs * .06, fs, here ? T.bg : T.sub, { w: 800 }); if (!here) eyes(c, 0, fs * 2.1, 15, Math.sin(t * 3) * 1.1, 0); }
    c.restore();
  }
  disc(c, A, t, e, dt) {
    const S = this.shares(), n = S.length, X = A.x + A.w / 2, Y = A.y + A.h / 2, R = Math.min(A.w, A.h) * .47 * ease.back(clamp((t - e.a + .4) / .3, 0, 1)); this.shown ??= S; this.shown = this.shown.map((v, i) => v + (S[i] - v) * Math.min(1, dt * 10)); let a = t * .25; const top = Math.max(...S);
    if (R < 4) return; for (let i = 0; i < n; i++) { const w = this.shown[i] * TAU, k = SLOT[this.ids[i]]; c.fillStyle = COL[k]; c.beginPath(); c.moveTo(X, Y); c.arc(X, Y, R, a, a + w); c.closePath(); c.fill(); c.strokeStyle = T.panel; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(); const m = a + w / 2, q = R * .66; eyes(c, X + Math.cos(m) * q, Y + Math.sin(m) * q, clamp(R * w * .06, 5, 12)); a += w; }
    dot(c, X, Y, R * .24, T.panel); text(c, '+' + PAY, X, Y + 2, R * .2, T.ink, { w: 800 }); const left = clamp((e.b - t) / (e.b - e.a), 0, 1); c.strokeStyle = T.ink; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(X, Y, R * .24, -Math.PI / 2, -Math.PI / 2 + left * TAU); c.stroke();
  }
  /** L'accueil : les téléphones se rejoignent au milieu, puis chacun retient sa couleur. */
  pose(c, t) {
    const g = this.g, A = g.area, lie = A.w > A.h, X = A.x + A.w * (lie ? .27 : .5), Y = A.y + A.h * (lie ? .5 : .3), n = Math.max(2, this.ids.length), z = Math.min(A.w * (lie ? .5 : 1), A.h * (lie ? 1 : .6)) / 340, u = ease.out(clamp((t + 2.2) / 1.6, 0, 1));
    this.ids.forEach((id, i) => { const a = i * TAU / n - Math.PI / 2 + .3, d = lerp(190, n > 4 ? 84 : 62, u) * z; c.save(); c.translate(X + Math.cos(a) * d * 1.25, Y + Math.sin(a) * d); c.rotate(a + Math.PI / 2 + (i % 2 ? .1 : -.08)); const w = 46 * z, h = 82 * z; box(c, -w / 2, -h / 2, w, h, 9 * z, T.ink); box(c, -w / 2 + 3 * z, -h / 2 + 3 * z, w - 6 * z, h - 6 * z, 7 * z, T.cell); block(c, -10 * z, -10 * z, 20 * z, SLOT[id]); c.restore(); });
    const x = A.x + A.w * (lie ? .73 : .5), y = A.y + A.h * (lie ? .3 : .66), w = A.w * (lie ? .5 : 1) - 32; ['Tous les téléphones', 'au milieu de la table'].forEach((s, i) => text(c, s, x, y + i * 28, 23, T.ink, { w: 800, max: w }));
    const k = ease.back(clamp((t - 1) / .3, 0, 1)); if (k > .02 && g.plays) { const s = 54 * k; block(c, x - s / 2, y + 86 - s / 2, s, SLOT[g.id]); if (k > .5) eyes(c, x, y + 84, 8); text(c, 'Ta couleur, sur tous les écrans', x, y + 134, 17, T.sub, { w: 700, max: w }); }
  }
}
