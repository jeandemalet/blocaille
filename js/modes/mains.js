// Des cartes numérotées qu'on est seul à voir : La sixième (on pose tous en même temps) et Sans un mot (du plus petit au plus grand, sans se parler).
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { Table } from './nous.js';
import { dot, line } from '../core/mini.js';
import { READ, RULES, plan, announce, chip } from './regles.js';

/** Une carte : son nombre, et sous lui autant de points qu'elle a d'épines. */
const card = (c, x, y, w, h, v, { bg = T.panel, ink = T.ink, pips = 0, a = 1 } = {}) => {
  c.globalAlpha *= a; c.fillStyle = bg; rrect(c, x - w / 2, y - h / 2, w, h, Math.min(w, h) * .17); c.fill(); if (v !== '') text(c, String(v), x, y - (pips ? h * .1 : 0) + 1, Math.min(w * (String(v).length > 2 ? .4 : .5), h * .52), ink, { w: 800 });
  if (pips) { const n = pips, r = Math.min(w * .058, h * .06, w * .33 / n); c.fillStyle = ink; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(x + (i - (n - 1) / 2) * r * 2.5, y + h * .3, r, 0, 7); c.fill(); } } c.globalAlpha /= a;
};

/* ---------- La sixième ---------- */
const heads = v => v % 55 === 0 ? 7 : v % 11 === 0 ? 5 : v % 10 === 0 ? 3 : v % 5 === 0 ? 2 : 1, sum = l => l.reduce((a, v) => a + heads(v), 0), hue = v => ({ 1: [T.panel, T.ink], 2: [COL[5], '#fff'], 3: [COL[3], '#16181D'], 5: [COL[7], '#16181D'], 7: [COL[6], '#fff'] })[heads(v)];
const HANDS = 8, START = 40, SHAPE = { 1: [3, 3], 2: [3, 3], 3: [3, 2], 4: [4, 2], 5: [4, 1], 6: [4, 1] }, STEP = .72;
/** Où va cette carte : la rangée dont la dernière carte est juste en dessous, ou la moins chère si aucune ne convient. */
const home = (rows, v) => { let k = -1; rows.forEach((l, i) => { if (l.at(-1) < v && (k < 0 || l.at(-1) > rows[k].at(-1))) k = i; }); if (k >= 0) return [k, rows[k].length >= 5]; k = 0; rows.forEach((l, i) => { if (sum(l) < sum(rows[k])) k = i; }); return [k, true]; };
export const sixieme = {
  id: 'sixieme', name: 'La sixième', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Chacun pose une carte en secret. Celui qui pose la sixième d\'une rangée la ramasse.',
  how: 'Ta carte va dans la rangée dont le dernier nombre est juste en dessous du tien. Si elle y est la sixième, tu ramasses les cinq autres et tu perds un point par épine. Trop petite pour toutes les rangées, elle te fait ramasser la moins chère. On part de quarante points.',
  art: Q(1.500, 4, 5, 'W', 1) + Q(7, 4, 5, 'W', 1) + Q(12.500, 4, 5, 'W', 1) + Q(18, 4, 5, 'R', 1) + Q(1.500, 13, 5, 'B', 1) + Q(7, 13, 5, 'B', 1) + L('M20.500 21V13M17.500 16L20.500 13L23.500 16', 'R', 2),
  demo: [5, (c, t) => { const k = ease.io(clamp((t - 1) / .6, 0, 1)), u = ease.io(clamp((t - 2.6) / .7, 0, 1)), l = [12, 19, 23, 30, 31]; [[4, 9], l, [40, 52, 53]].forEach((r, j) => { for (let i = 0; i < 6; i++) { c.strokeStyle = i === 5 ? COL[1] : T.line; c.lineWidth = 1; rrect(c, 5.500 + i * 15.200, 14 + j * 21, 13, 17, 3); c.stroke(); } r.forEach((v, i) => { const f = j === 1 ? u : 0; if (f < 1) card(c, lerp(12 + i * 15.200, 50, f), lerp(22.500 + j * 21, 92, f), 13, 17, v, { bg: T.cell, a: 1 - f * .9 }); }); }); card(c, lerp(50, lerp(88, 12, u), k), lerp(90, 43.500, k), 13, 17, 34, { bg: COL[1], ink: '#fff' }); if (t > 3.2) text(c, '\u22125', 50, 88 - Math.min(5, (t - 3.2) * 8), 13, COL[1], { w: 800 }); }],
  server(s) {
    const [K, J] = SHAPE[s.ids.length] ?? [4, 1], D = s.rng.shuffle(Array.from({ length: s.ids.length * HANDS + K * J + 8 }, (_, i) => i + 1)), hand = Object.fromEntries(s.ids.map(i => [i, D.splice(0, HANDS).sort((a, b) => a - b)])), rows = Array.from({ length: K }, () => D.splice(0, J).sort((a, b) => a - b)); let r = -1, end = 0, open = false, pick = {}, shut = 0;
    const begin = () => { if (++r >= HANDS || !s.alive().length) return s.end(.4); pick = {}; open = true; shut = 0; end = Math.max(s.now(), s.at) + (r ? 14 : 22) * 1000; s.all({ r, q: rows.map(l => [...l]), end, of: HANDS }); for (const i of s.alive()) s.to(i, { h: hand[i] }); };
    const show = () => { if (!open) return; open = false; const l = s.alive().map(i => { const v = pick[i] ?? s.rng.pick(hand[i]); hand[i].splice(hand[i].indexOf(v), 1); return [v, i]; }).sort((a, b) => a[0] - b[0]), seq = []; l.forEach(([v, i], j) => { const [k, take] = home(rows, v), lost = take ? sum(rows[k]) : 0; if (take) { rows[k] = [v]; s.after(1.5 + j * STEP, () => s.add(i, -lost)); } else rows[k].push(v); seq.push([i, v, k, lost]); }); s.all({ rev: Object.fromEntries(l.map(([v, i]) => [i, v])), seq }); s.after(2.3 + l.length * STEP, begin); };
    return { init() { for (const i of s.ids) s.set(i, START); begin(); }, lost() { if (open && s.alive().every(i => pick[i])) shut = s.now() + 900; }, on(i, d) { if (!open || d.r !== r || !hand[i]?.includes(d.p)) return; if (!pick[i]) s.all({ in: i }); pick[i] = d.p; if (s.alive().every(i => pick[i])) shut = s.now() + 900; }, tick() { if (open && (shut && s.now() > shut || s.now() > end + 300)) show(); } };
  },
  client: g => new Sixieme(g),
  bot(b) { let at = 1e15, r = 0, rows = [], h = []; return { on(_, d) { if (d.q) { r = d.r; rows = d.q; } if (d.h) { h = d.h; at = Math.max(b.now(), b.at) + 1500 + b.rng() * 3500; } }, tick() { if (b.now() < at || !h.length) return; at = 1e15; let best = h[0], z = 1e9; for (const v of h) { const [k, take] = home(rows, v), l = rows[k], gap = v - l.at(-1), e = (take ? 3 + sum(l) * 2 : Math.max(0, gap - 1) * .25 * l.length + (l.length + b.ids.length > 5 && gap > 2 ? l.length : 0)) + b.rng() * 9 * (1.1 - b.level); if (e < z) { z = e; best = v; } } b.send({ r, p: best }); } }; },
};
class Sixieme extends Table {
  constructor(g) { super(g, HANDS); this.h = []; this.rows = []; }
  on(f, d) { const g = this.g; if (d.of) { this.rows = d.q.map(l => [...l]); this.step = 0; this.seq = null; this.fall = []; this.fly = null; } super.on(f, d); if (d.of) g.side = d.r === HANDS - 1 ? 'Dernière carte' : `Encore ${HANDS - d.r}`; if (d.h) { this.h = [...d.h]; this.hs = this.h.length; } if (d.seq) { this.seq = d.seq; this.step = 0; const m = d.rev[g.id]; this.sunk = m; } }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  /** Les rangées, les cartes jouées, puis la main. */
  lay() {
    const A = this.g.area, land = this.land, K = this.rows.length || 4, W = land ? A.w * .56 : A.w - 16, X = A.x + 8, H = land ? A.h - 12 : (A.h - 196) - 8, w = Math.min(W / 6, (H / K) * .92), h = Math.min(H / K, w * 1.34), x = X + (W - w * 6) / 2, hand = land ? 0 : clamp(A.h - h * K - 100, 116, 226), rest = land ? H - h * K : A.h - h * K - hand - 84, y = A.y + 6 + rest / 2; const hx = land ? X + W + 12 : A.x + 10, hw = land ? A.x + A.w - hx - 8 : A.w - 20, hy = land ? A.y + 74 : A.y + A.h - hand - 22, hh = land ? A.h - 100 : hand; return { x, y, w, h, K, hx, hw, hy, hh, sy: land ? A.y + 38 : hy - 28, land };
  }
  slot(k, i) { const l = this.G; return [l.x + (i + .5) * l.w, l.y + (k + .5) * l.h]; }
  /** Ma main reste à sa place : une carte jouée laisse un vide jusqu'à la manche suivante. */
  tiles() { const l = this.G ??= this.lay(), n = this.h.length, k = Math.min(4, Math.ceil(n / (n > 4 || l.land && n > 3 ? 2 : 1))), m = Math.ceil(n / k) || 1, w = Math.min(l.hw / k, 104), h = Math.min(l.hh / m, w * 1.2); return this.h.map((v, i) => { const row = i / k | 0, c = Math.min(k, n - row * k); return { i: v, x: l.hx + (l.hw - c * w) / 2 + i % k * w + 4, y: l.hy + (l.hh - m * h) / 2 + row * h + 4, w: w - 8, h: h - 8 }; }); }
  seat(id) { const l = this.G, ids = this.g.ids.filter(i => !this.g.outs.includes(i)), w = Math.min(54, l.hw / ids.length); return { x: l.hx + l.hw / 2 + (ids.indexOf(id) - (ids.length - 1) / 2) * w, y: l.sy, w: Math.min(46, w - 6) }; }
  down(p) { if (this.rev || this.r < 0 || !this.g.plays) return; const b = this.tiles().find(b => inRect(p, b, 4)); if (b) this.say(b.i); }
  say(v) { const g = this.g; if (this.mine === v) return; this.mine = v; this.mt = performance.now(); g.send({ r: this.r, p: v }); g.sfx('place'); g.buzz('click'); }
  key(e) { const n = +e.key; if (n >= 1 && n <= this.h.length && !this.rev) this.say(this.h[n - 1]); }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(); this.G = this.lay(); if (this.r < 0) return; const l = this.G, W = l.w * .88, H = l.h * .88; if (this.pilot && !this.rev && this.mine === null && this.h.length && now - this.born > 1600) this.say(this.h[this.r % this.h.length]);
    const e = this.rev ? (now - this.rt) / 1000 : -1, n = this.seq?.length ?? 0, at = j => 1.05 + j * STEP; const aim = !this.rev && this.mine !== null ? home(this.rows, this.mine) : null;
    this.rows.forEach((r, k) => { const full = r.length >= 5; for (let i = 0; i < 6; i++) { const [x, y] = this.slot(k, i); if (i < r.length) continue; c.strokeStyle = i === 5 ? COL[1] : T.line; c.lineWidth = i === 5 && full ? 3 : 2; c.globalAlpha = i === 5 && !full ? .4 : 1; rrect(c, x - W / 2, y - H / 2, W, H, W * .17); c.stroke(); c.globalAlpha = 1; } r.forEach((v, i) => { const [x, y] = this.slot(k, i), [bg, ink] = hue(v), z = ease.back(clamp((now - this.born - i * 40 - k * 50) / 260, 0, 1)), s = this.r === 0 && !this.seq ? z : 1; if (s > .02) card(c, x, y, W * s, H * s, v, { bg, ink, pips: heads(v) }); }); });
    // La place où ma carte irait maintenant
    if (aim) { const [k, take] = aim, [x, y] = this.slot(k, take ? this.rows[k].length >= 5 ? 5 : this.rows[k].length : this.rows[k].length), a = .55 + Math.sin(now / 220) * .18; card(c, x, y, W, H, this.mine, { bg: g.color(g.id), ink: onColor(g.id), a }); if (take) { c.strokeStyle = COL[1]; c.lineWidth = 3; const [X0, Y0] = this.slot(k, 0); rrect(c, X0 - l.w / 2 + 1, Y0 - l.h / 2 + 1, l.w * this.rows[k].length - 2, l.h - 2, W * .2); c.stroke(); if (this.rows[k].length < 5) text(c, '\u2212' + sum(this.rows[k]), x + l.w, y + 1, W * .5, COL[1], { w: 800 }); else text(c, '\u2212' + sum(this.rows[k]), x, y - H * .36, W * .3, '#fff', { w: 800 }); } }
    // Les cartes tombées dans la main de quelqu'un
    this.fall = this.fall.filter(f => now - f.t < 620); for (const f of this.fall) { const k = ease.io(clamp((now - f.t - f.i * 30) / 420, 0, 1)), s = this.seat(f.id), [bg, ink] = hue(f.v); if (k < 1) card(c, lerp(f.x, s.x, k), lerp(f.y, s.y, k) - Math.sin(k * 3.14) * 30, W * (1 - k * .55), H * (1 - k * .55), f.v, { bg, ink, pips: heads(f.v), a: 1 - k * .5 }); }
    // Les joueurs, puis leurs cartes retournées, puis posées l'une après l'autre
    if (this.rev) while (this.step < n && e >= at(this.step) + STEP * .62) this.land_(this.seq[this.step++], now); const order = this.seq?.map(q => q[0]) ?? []; for (const id of g.ids) { if (g.outs.includes(id)) continue; const s = this.seat(id), j = order.indexOf(id), z = s.w; if (!this.rev) { const k = this.in.has(id) || id === g.id && this.mine !== null; block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id], k ? 1 : .8, k ? 1 : .35); if (k) { c.strokeStyle = onColor(id); c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x - 7, s.y); c.lineTo(s.x - 1.500, s.y + 6); c.lineTo(s.x + 8, s.y - 6); c.stroke(); } continue; } if (j < 0) continue; const [, v, k, lost] = this.seq[j], f = ease.io(clamp((e - at(j)) / (STEP * .62), 0, 1)); block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id], .8, .35); if (this.step > j) continue; const flip = clamp((e - .1) / .4, 0, 1), sx = Math.abs(1 - 2 * flip), row = this.rows[k], idx = lost && f > 0 ? row.length >= 5 ? 5 : 0 : row.length, [X, Y] = this.slot(k, idx), x = lerp(s.x, X, f), y = lerp(s.y, Y, f) - Math.sin(f * 3.14) * 34, big = lerp(1, W / z, f), h = lerp(z * 1.1, H, f); c.save(); c.translate(x, y); c.scale(Math.max(.05, sx), 1); card(c, 0, 0, z * big, h, flip > .5 ? v : '', { bg: g.color(id), ink: onColor(id) }); c.restore(); }
    // Ma main
    for (const b of this.tiles()) { const on = this.mine === b.i, gone = this.rev && b.i === this.sunk, [bg, ink] = hue(b.i), k = ease.back(clamp((now - this.born - 60) / 240, 0, 1)), s = this.r === 0 ? k : 1; if (gone || s < .03) continue; const up = on ? Math.min(8, (now - this.mt) / 14) : 0; if (on) { c.fillStyle = g.color(g.id); rrect(c, b.x - 4, b.y - 4 - up, b.w + 8, b.h + 8, 15); c.fill(); } card(c, b.x + b.w / 2, b.y + b.h / 2 - up, b.w * s, b.h * s, b.i, { bg, ink, pips: heads(b.i), a: this.rev ? .5 : 1 }); }
    if (!this.rev) this.clock(c, this.zone); else if (this.G.land === false && n && e > at(n) + .1 && this.r === HANDS - 1) text(c, 'Terminé', A.x + A.w / 2, l.hy + l.hh / 2, 24, T.ink, { w: 800 });
  }
  clock(c) { const g = this.g, l = this.G, k = clamp((this.end - g.now()) / 9000, 0, 1), w = Math.min(l.hw - 20, 300), y = g.area.y + g.area.h - 12; c.fillStyle = T.cell; rrect(c, l.hx + (l.hw - w) / 2, y, w, 7, 3.5); c.fill(); if (k > .01) { c.fillStyle = k < .3 ? COL[1] : T.ink; rrect(c, l.hx + (l.hw - w * k) / 2, y, w * k, 7, 3.5); c.fill(); } }
  /** Une carte arrive dans sa rangée. */
  land_([id, v, k, lost], now) { const g = this.g, r = this.rows[k], me = id === g.id; if (lost) { r.forEach((v, i) => { const [x, y] = this.slot(k, i); this.fall.push({ v, i, x, y, id, t: now }); }); const [x, y] = this.slot(k, 2); g.gain(-lost, x, y, { size: me ? 46 : 32, color: COL[1] }); g.sfx(me ? 'bad' : 'steal', { vol: me ? .9 : .6 }); g.fx.shake(me ? 14 : 5); g.buzz(me ? 'heavy' : 'click'); this.rows[k] = [v]; } else { r.push(v); g.sfx('tap', { vol: .7, rate: .8 + r.length * .09 }); if (me) g.buzz('tick'); } }
}

/* ---------- Sans un mot ---------- */
Object.assign(RULES, {
  recul: { n: 'À reculons', t: () => 'De la plus grande à la plus petite, cette fois.', col: 6, i: RULES.petit.i },
  flou: { n: 'Chiffre effacé', t: () => 'Tu ne vois que les dizaines de tes cartes. Fie-toi au rythme.', col: 7, i: (c, x, y, r, k) => text(c, '4?', x, y + r * .08, r * 1.35, k, { w: 800 }) },
  loupe: { n: 'Coup d\'œil', t: () => 'Tu connais la première carte d\'un autre joueur. Il ne sait pas que c\'est lui.', col: 5, i: RULES.ouvert.i },
  course: { n: 'Vingt secondes', t: () => 'Tout doit être posé en vingt secondes. Comptez plus vite.', col: 1, i: (c, x, y, r, k, f) => { dot(c, x, y + r * .08, r * .85, k); line(c, k, r * .24, [x - r * .3, y - r], [x + r * .3, y - r]); line(c, f, r * .17, [x, y - r * .4], [x, y + r * .1], [x + r * .35, y + r * .3]); } },
});
/** À reculons, l'ordre des nombres s'inverse. */
const rank = (v, k) => k === 'recul' ? 100 - v : v;
const ROUNDS = 6, LIMIT = 45, deal = (n, r) => Math.max(1, Math.min(6, Math.round((n < 3 ? 3 : n < 5 ? 2 : 1) + r * (n < 4 ? .6 : .45))));
export const sansmot = {
  id: 'sansmot', name: 'Sans un mot', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, rule: 'Posez toutes vos cartes de la plus petite à la plus grande, sans rien vous dire.',
  how: 'Personne ne connaît les cartes des autres. Attends le bon moment, puis touche ta plus petite carte. Deux points si elle était bien la plus petite de toutes. Trop tôt, tu en perds deux, et les cartes que tu as sautées partent sans rien rapporter. Ta main est vide ? Parie sur la prochaine carte : ça passe, un point, ça casse, trois. Certaines manches se jouent à reculons, ou sans voir tous tes chiffres, et la dernière compte double.',
  art: Q(2, 8, 11, 'B', 2) + Q(11, 8, 11, 'R', 2) + L('M5 4H19M16 1.500L19 4L16 6.500', 'K', 2) + L('M7.500 11V16', 'W', 2) + L('M14 11H19L16 16', 'W', 2),
  demo: [6, (c, t) => { const l = [[8, 1, .8], [23, 2, 2], [41, 3, 3.4]]; let top = null, hue_ = 0; l.forEach(([v, k, at], i) => { const f = ease.io(clamp((t - at) / .4, 0, 1)), x = lerp(20 + i * 30, 50, f), y = lerp(80, 36, f); if (f >= 1) { top = v; hue_ = k; return; } card(c, x, y, lerp(20, 30, f), lerp(25, 38, f), f > .4 ? v : '', { bg: COL[k], ink: k === 3 ? '#16181D' : '#fff' }); }); if (top !== null) { card(c, 50, 36, 34, 43, top, { bg: COL[hue_], ink: hue_ === 3 ? '#16181D' : '#fff' }); text(c, '+2', 80, 24, 12, COL[2], { w: 800 }); } else { c.strokeStyle = T.line; c.lineWidth = 1.500; rrect(c, 33, 14.500, 34, 43, 6); c.stroke(); } }],
  server(s) {
    const P = plan(s.seed, ROUNDS, ['recul', 'flou', 'loupe', 'course'], 3); let r = -1, k, end = 0, open = 0, hand = {}, bets = {}, quiet = false; const left = () => s.alive().filter(i => hand[i]?.length), by = (a, b) => rank(a, k) - rank(b, k);
    const begin = () => {
      if (++r >= ROUNDS || !s.alive().length) return s.end(.3); k = P[r]; const l = s.alive(), m = deal(l.length, r), D = s.rng.shuffle(Array.from({ length: 99 }, (_, i) => i + 1)); hand = Object.fromEntries(l.map(i => [i, D.splice(0, m).sort(by)])); bets = {}; quiet = false; open = Math.max(s.now(), s.at) + (r ? 1200 : 2600) + (k ? READ : 0); end = open + (k === 'course' ? 20 : LIMIT) * 1000; s.all({ r, q: m, end, of: ROUNDS, open, ...k && { w: { k } } });
      const o = s.rng.shuffle([...l]); for (const i of l) { const j = o[(o.indexOf(i) + 1) % o.length]; s.to(i, { h: hand[i], ...k === 'loupe' && j !== i && { eye: [j, hand[j][0]] } }); }
    };
    const fin = () => { if (quiet) return; quiet = true; const l = left().flatMap(i => hand[i].map(v => [i, v])).sort((a, b) => by(a[1], b[1])); s.all({ rest: l }); s.after(1.6 + l.length * .16, begin); }, check = () => { if (left().length < 2 && (s.alive().length > 1 || !left().length)) s.after(.5, fin); };
    return {
      init: begin, lost(i) { hand[i] = []; check(); },
      on(i, d) {
        const now = s.now(), x = k === 'double' ? 2 : 1; if (d.r !== r || quiet || now < open) return; if (d.bet !== undefined) { if (hand[i] && !hand[i].length) bets[i] = d.bet ? 1 : 0; return; } if (hand[i]?.[0] !== d.p) return; hand[i].shift(); const miss = left().flatMap(j => j === i ? [] : hand[j].filter(v => by(v, d.p) < 0).map(v => [j, v])).sort((a, b) => by(a[1], b[1])); for (const [j] of miss) hand[j] = hand[j].filter(v => by(v, d.p) > 0); s.add(i, (miss.length ? -2 : 2) * x); if (miss.length) open = now + 1500;
        // Ceux qui n'ont plus de cartes avaient parié
        const bt = {}; for (const [j, b] of Object.entries(bets)) if (+j !== i) { bt[j] = (b === (miss.length ? 0 : 1) ? b ? 1 : 3 : -1) * x; s.add(+j, bt[j]); } bets = {}; s.all({ c: [i, d.p], miss, n: Object.fromEntries(Object.entries(hand).map(([k, l]) => [k, l.length])), ...Object.keys(bt).length && { bt } }); check();
      }, tick() { if (s.now() > end + 300) fin(); },
    };
  },
  client: g => new Muet(g),
  bot(b) {
    let r = 0, k, h = [], top = 0, at = 0, f = 1, n = 1, sure = 1e15, had = false, bet = 1e15; const pace = () => f = 1 + (b.rng() - .5) * (1.15 - b.level) * 1.1, see = v => rank(k === 'flou' ? (v / 10 | 0) * 10 + 5 : v, k);
    return {
      on(_, d) {
        if (d.of) { r = d.r; k = d.w?.k; top = 0; at = d.open + 500; n = d.q * b.ids.length; had = false; bet = 1e15; pace(); } if (d.h) { h = [...d.h]; had = true; sure = d.eye ? rank(d.eye[1], k) : 1e15; }
        if (d.c) { h = h.filter(v => rank(v, k) > rank(d.c[1], k)); top = rank(d.c[1], k); if (top >= sure) sure = 1e15; at = b.now() + (d.miss.length ? 1700 : 250); pace(); if (!h.length && had) bet = b.now() + 500 + b.rng() * 900 + (d.miss.length ? 1500 : 0); } if (d.rest) { h = []; bet = 1e15; }
      },
      tick() { if (b.now() > bet) { bet = 1e15; b.send({ r, bet: b.rng() < .72 ? 1 : 0 }); } if (!h.length) return; const v = see(h[0]), wait = v > sure ? 9e9 : 0; if (b.now() > at + wait + Math.max(0, v - top) * (k === 'course' ? 150 : 330) * f * Math.min(1.2, 8 / n)) { b.send({ r, p: h[0] }); at = b.now() + 1500; } },
    };
  },
};
class Muet extends Table {
  constructor(g) { super(g, ROUNDS); this.h = []; this.n = {}; this.pile = []; this.air = []; }
  on(f, d) {
    const g = this.g, now = performance.now(); super.on(f, d); if (d.of) { this.go = d.open; this.pile = []; this.air = []; this.n = Object.fromEntries(g.ids.map(i => [i, g.outs.includes(i) ? 0 : d.q])); this.rest = null; this.mark = null; this.eye = null; this.bet = null; } if (d.h) { this.h = [...d.h]; if (d.eye) this.eye = d.eye; }
    if (d.c) { const [id, v] = d.c, bad = d.miss.length > 0, me = id === g.id; this.n = d.n; this.sent = null; this.h = this.h.filter(e => rank(e, this.tw?.k) > rank(v, this.tw?.k)); if (this.eye && rank(this.eye[1], this.tw?.k) <= rank(v, this.tw?.k)) this.eye = null; this.bet = null; const x = this.tw?.k === 'double' ? 2 : 1; for (const j in d.bt) { const s = this.seatOf(+j); g.gain(d.bt[j], s.x, +j === g.id ? this.low.y : s.y + 40, { size: +j === g.id ? 40 : 22, color: d.bt[j] < 0 ? COL[1] : g.color(+j) }); } this.air.push({ id, v, t: now, from: this.seatOf(id), bad }); if (bad) { this.mark = { t: now, l: d.miss, id }; this.wait = now + 1500; g.sfx(me ? 'bad' : 'warn', { vol: .8 }); g.fx.shake(me ? 14 : 8); g.buzz(me || d.miss.some(e => e[0] === g.id) ? 'heavy' : 'click'); } else { g.note(Math.min(14, this.pile.length + 1), { vol: .8 }); g.buzz(me ? 'heavy' : 'tick'); } if (me || !bad) { const A = g.area; g.gain((bad ? -2 : 2) * x, A.x + A.w / 2 + this.Z * .85, A.y + A.h * .4 - this.Z * .7, { size: me ? 40 : 24, color: bad ? COL[1] : g.color(id) }); } this.pile.push({ v, id, a: (this.pile.length * 37 % 13 - 6) * .02 }); }
    if (d.rest) { this.rest = d.rest; this.rs = now; g.sfx('done', { vol: .5 }); }
  }
  get Z() { const A = this.g.area; return Math.min(A.h * (A.w > A.h ? .38 : .24), 150); }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  seatOf(id) { const g = this.g, A = g.area, l = g.ids.filter(i => i !== g.id || !g.plays), i = l.indexOf(id); if (i < 0) { const C = this.low; return { x: C.x + C.w / 2, y: C.y + C.h / 2 }; } const n = l.length; if (this.land) return { x: A.x + 46, y: A.y + A.h * (.5 + (i - (n - 1) / 2) * Math.min(.2, .9 / n)) }; return { x: A.x + A.w / 2 + (i - (n - 1) / 2) * Math.min(96, (A.w - 20) / n), y: A.y + 34 + this.lift }; }
  /** Les deux paris de celui qui n'a plus de cartes. */
  get stakes() { if (this.h.length || !this.g.plays || this.rest || !this.pile.length || performance.now() - (this.air.at(-1)?.t ?? 0) < 380 || Object.values(this.n).filter(n => n).length < 2) return []; const A = this.g.area, land = this.land, w = land ? 210 : Math.min(A.w - 28, 360), h = land ? 74 : 86, x = land ? A.x + A.w - w - 14 : A.x + (A.w - w) / 2, y = land ? A.y + A.h * .28 : A.y + A.h - h - 44; return [1, 0].map((v, i) => land ? { v, x, y: y + i * (h + 10), w, h } : { v, x: x + i * (w / 2 + 5), y, w: w / 2 - 5, h }); }
  /** Ma plus petite carte, en grand, là où tombe le pouce. */
  get low() { const A = this.g.area, land = this.land, h = Math.min(land ? A.h * .54 : A.h * .27, 170), w = h * .8; return land ? { x: A.x + A.w - w - 40, y: A.y + A.h * .1, w, h } : { x: A.x + A.w / 2 - w / 2, y: A.y + A.h - h - 34, w, h }; }
  tiles() { return []; }
  down(p) { const g = this.g; if (this.r < 0) return; const b = this.stakes.find(b => inRect(p, b, 5)); if (b) { if (this.bet !== b.v) { this.bet = b.v; g.send({ r: this.r, bet: b.v }); g.sfx('place', { vol: .5 }); g.buzz('click'); } return; } if (!g.plays || this.rest || !this.h.length || this.sent === this.h[0]) return; const C = this.low; if (!inRect(p, C, 26)) return; if (g.now() < this.go || performance.now() < (this.wait ?? 0)) { g.sfx('bad', { vol: .3 }); return; } this.laid = true; this.sent = this.h[0]; this.st = performance.now(); g.send({ r: this.r, p: this.h[0] }); g.sfx('place'); g.buzz('click'); }
  key(e) { if (e.key === ' ' || e.key === 'Enter') { const C = this.low; this.down({ x: C.x + 9, y: C.y + 9 }); } }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), Z = this.Z, x = A.x + A.w / 2 - (this.land ? 34 : 0), y = A.y + A.h * (this.land ? .47 : .4), H = Z * 1.25; if (this.r < 0) return; if (this.pilot && this.h.length && !this.sent && g.now() > this.go + 900 + (rank(this.h[0], this.tw?.k) - (this.pile.length ? rank(this.pile.at(-1).v, this.tw?.k) : 0)) * 160) { const C = this.low; this.down({ x: C.x + 9, y: C.y + 9 }); } if (this.sent && now - this.st > 1500) this.sent = null;
    const flying = this.air.at(-1), k = flying ? ease.io(clamp((now - flying.t) / 260, 0, 1)) : 1; c.strokeStyle = T.line; c.lineWidth = 3; if (!this.pile.length || this.pile.length === 1 && k < 1) { rrect(c, x - Z / 2, y - H / 2, Z, H, Z * .17); c.stroke(); }
    this.pile.slice(-4).forEach((e, i, l) => { const last = i === l.length - 1; if (last && k < 1) return; c.save(); c.translate(x, y); c.rotate(last ? 0 : e.a * 3); card(c, 0, 0, Z, H, e.v, { bg: last ? g.color(e.id) : T.cell, ink: last ? onColor(e.id) : T.sub }); c.restore(); }); if (flying && k < 1) { const f = flying.from; card(c, lerp(f.x, x, k), lerp(f.y, y, k), lerp(Z * .5, Z, k), lerp(H * .5, H, k), flying.v, { bg: g.color(flying.id), ink: onColor(flying.id) }); }
    // Les cartes sautées, montrées un instant
    if (this.mark && now - this.mark.t < 1700) { const e = now - this.mark.t, l = this.mark.l.slice(0, 5), w = Math.min(Z * .5, (A.w - 30) / l.length - 8); l.forEach(([id, v], i) => { const f = ease.back(clamp((e - 160 - i * 90) / 260, 0, 1)), o = clamp((1700 - e) / 260, 0, 1); if (f > .02) card(c, x + (i - (l.length - 1) / 2) * (w + 8), y + H * .5 + w * .75, w * f, w * 1.2 * f, v, { bg: g.color(id), ink: onColor(id), a: o }); }); text(c, 'Trop tôt', x, y - H / 2 - 24, 23, COL[1], { w: 800 }); }
    else if (g.now() < this.go) now > this.born && text(c, `${this.q} carte${this.q > 1 ? 's' : ''} chacun`, x, y - H / 2 - 24, 21, T.ink, { w: 700 }); else if (this.rest) text(c, this.rest.length ? 'Restaient' : 'Toutes posées', x, y - H / 2 - 24, 21, T.ink, { w: 700 }); else if (g.plays && !this.laid && this.h.length) text(c, 'Pose au bon moment', x, y - H / 2 - 24, 21, T.ink, { w: 700 });
    if (this.rest?.length && !(this.mark && now - this.mark.t < 1700)) { const l = this.rest.slice(0, 8), w = Math.min(Z * .46, (A.w - 20) / l.length - 6); l.forEach(([id, v], i) => { const f = ease.back(clamp((now - this.rs - i * 160) / 240, 0, 1)); if (f > .02) card(c, x + (i - (l.length - 1) / 2) * (w + 6), y + H * .5 + w * .8, w * f, w * 1.2 * f, v, { bg: g.color(id), ink: onColor(id) }); }); }
    // Les autres, et combien il leur en reste
    for (const id of g.ids) { if (id === g.id && g.plays || g.outs.includes(id)) continue; const s = this.seatOf(id), n = this.n[id] ?? 0, z = 32; block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id], 1, n ? 1 : .35); for (let i = 0; i < n; i++) { const w = 9, X = s.x + (i - (n - 1) / 2) * (w + 2.500), Y = s.y + 28; c.fillStyle = T.ink; rrect(c, X - w / 2, Y - 6, w, 12, 2.500); c.fill(); } if (this.eye?.[0] === id && now > this.born) { const f = ease.back(clamp((now - this.born) / 300, 0, 1)); const tight = !this.land && g.ids.length > 5; card(c, tight ? s.x : s.x + (this.land ? 42 : 34), s.y + (tight ? 54 : 0), 28 * f, 34 * f, this.eye[1], { bg: g.color(id), ink: onColor(id) }); } }
    // Ma main
    const face = v => this.tw?.k === 'flou' ? `${v / 10 | 0}?` : v; if (this.h.length && g.plays && !this.rest) { const C = this.low, able = g.now() >= this.go && now >= (this.wait ?? 0), s = this.sent ? .92 : 1; this.h.slice(1).reverse().forEach((v, i, l) => { const j = l.length - i, z = this.land ? Math.min(.44, 1.5 / l.length) : .62, w = C.w * z, h = C.h * z, X = this.land ? C.x + C.w / 2 + (j - (l.length + 1) / 2) * (w + 6) : C.x + C.w / 2 + (j % 2 ? 1 : -1) * (C.w * .5 + w * .5 + 8 + ((j - 1) / 2 | 0) * w * .5); card(c, X, this.land ? C.y + C.h + 10 + h / 2 : C.y + C.h - h / 2, w, h, face(v), { bg: T.panel, a: .9 }); }); card(c, C.x + C.w / 2, C.y + C.h / 2, C.w * s, C.h * s, face(this.h[0]), { bg: g.color(g.id), ink: onColor(g.id), a: able ? 1 : .45 }); }
    const B = this.stakes; if (B.length) { text(c, 'Et la prochaine carte ?', this.land ? B[0].x + B[0].w / 2 : A.x + A.w / 2, B[0].y - 22, 17, T.ink, { w: 700 }); for (const b of B) { const on = this.bet === b.v, x2 = this.tw?.k === 'double' ? 2 : 1, ink = on ? '#fff' : T.ink; c.fillStyle = on ? COL[b.v ? 5 : 1] : T.panel; rrect(c, b.x, b.y, b.w, b.h, 16); c.fill(); text(c, b.v ? 'Ça passe' : 'Ça casse', b.x + b.w / 2, b.y + b.h * .36, 20, ink, { w: 800 }); text(c, `+${(b.v ? 1 : 3) * x2}`, b.x + b.w / 2, b.y + b.h * .71, 17, ink, { w: 700 }); } }
    if (this.tw) { chip(c, g, this.tw, now - this.twAt, A.y + 14); announce(c, g, this.tw, now - this.twAt, { x: A.x, y: A.y + 40, w: A.w, h: A.h - 60 }, A.y + 14); }
  }
}
