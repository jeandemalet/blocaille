// Qui mène ? Un orchestre où tout le monde joue pareil. Un seul, en secret, change d'instrument le premier : il faut le trouver, et suivre sans se faire remarquer.
// Chaque téléphone joue l'instrument de son musicien : à l'oreille, on entend d'où vient le changement. Les instruments se voient aussi.
import { T, COL, SLOT, shade, text, block } from '../core/theme.js';
import { clamp, ease, sac } from '../core/util.js';
import { piano, cloche, drum, voice, note, sfx, chord } from '../core/audio.js';
import { box, dot, line } from '../core/mini.js';
import { q as Q, p as P, o as O } from '../core/art.js';
import { RULES, announce, chip, READ } from './regles.js';
import { bell } from './carillon.js';

const LEN = 17, KINDS = ['projo', 'vite', 'etourdis', 'six'], HUE = [2, 3, 1, 7, 6, 5], dbl = s => (g, w) => s + (w.z ? ' Et tout compte double.' : ''), TEMPO = 380;
Object.assign(RULES, {
  'men-projo': { n: 'Le projecteur', t: dbl('La salle est dans le noir. On ne voit que les musiciens éclairés.'), col: 6, i: RULES.poursuite.i },
  'men-vite': { n: 'Le meneur pressé', t: dbl('Il doit changer d\'instrument toutes les trois secondes.'), col: 5, i: RULES.presto.i },
  'men-etourdis': { n: 'Des étourdis', t: dbl('Certains musiciens se trompent d\'instrument. Ne les accuse pas trop vite.'), col: 1, i: RULES.clown.i },
  'men-six': { n: 'Le grand orchestre', t: dbl('Six instruments au lieu de quatre, et plus de musiciens.'), col: 7, i: RULES.canon.i },
});
/** Un instrument dans un rond de rayon r, sur sa couleur. b : de 0 à 1, le coup qu'on vient de jouer. */
function tool(c, k, x, y, r, b = 0) {
  dot(c, x, y + r * .08, r, shade(COL[HUE[k]], -.25)); dot(c, x, y, r, COL[HUE[k]]); c.save(); c.translate(x, y); c.scale(r * (1 + b * .1), r * (1 + b * .1)); const w = '#fff', n = '#16181D';
  if (k === 0) { box(c, -.62, -.42, 1.24, .84, .1, w); for (const a of [-.31, 0, .31]) line(c, n, .035, [a, -.4], [a, .4]); for (const a of [-.31, 0, .31]) box(c, a - .09, -.42, .18, .5, .04, n); if (b > .3) box(c, -.6, .2, .27, .2, .05, COL[3]); }
  else if (k === 1) bell(c, 0, -.7, 1.3, Math.sin(b * 6) * .3, '#FFF6DD');
  else if (k === 2) { box(c, -.56, -.2, 1.12, .68, .16, w); c.fillStyle = shade(COL[3], .1); c.beginPath(); c.ellipse(0, -.2, .56, .22, 0, 0, 7); c.fill(); line(c, w, .06, [-.45, .05], [-.2, .42], [0, .1], [.2, .42], [.45, .05]); for (const s of [-1, 1]) line(c, n, .1, [s * .62, -.78 + b * .12], [s * .16, -.3 + (1 - b) * -.14]); }
  else if (k === 3) { c.rotate(-.35); line(c, w, .13, [-.35, -.12], [.6 + b * .14, -.12], [.6 + b * .14, .16], [-.35, .16]); c.fillStyle = w; c.beginPath(); c.moveTo(-.3, .07); c.lineTo(-.78, -.2); c.lineTo(-.78, .5); c.lineTo(-.3, .24); c.fill(); }
  else if (k === 4) { for (let i = 0; i < 5; i++) box(c, -.62 + i * .26, -.5 + i * .07, .2, 1 - i * .14, .08, i === Math.floor(b * 4.9) && b > 0 ? COL[3] : w); }
  else for (const s of [-1, 1]) { const q = .12 + (1 - b) * .2; c.fillStyle = s < 0 ? w : '#FBE3A8'; c.beginPath(); c.ellipse(s * q, 0, .2, .62, s * .1, 0, 7); c.fill(); dot(c, s * q, 0, .08, n); }
  c.restore();
}
const SKIN = ['#F0C9A4', '#C98F63', '#8C5A3C', '#F6DCC0'], HAIR = ['#3A2A20', '#B5562B', '#16181D', '#D9B45B', '#8A919E', '#565E6C'];
/** Un musicien en queue-de-pie, son instrument devant lui. */
function player(c, i, k, x, y, s, t, { beat = 0, lit = 1, me = false, crown = 0, out = false, night = false } = {}) {
  const hop = Math.abs(Math.sin(t * Math.PI * 1000 / TEMPO / 2)) * s * .035, Y = y - hop, coat = T.dark ? '#4A515D' : '#2A2E36', sk = SKIN[i * 7 % 4], hr = HAIR[i * 3 % 5 + (i * 3 % 5 === 2 && (T.dark || night) ? 3 : 0)]; c.globalAlpha = lit * (out ? .4 : 1); box(c, x - s * .34, Y - s * .06, s * .68, s * .56, s * .17, coat); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - s * .12, Y - s * .05); c.lineTo(x + s * .12, Y - s * .05); c.lineTo(x, Y + s * .2); c.fill();
  dot(c, x, Y - s * .25, s * .235, sk); c.fillStyle = hr; c.beginPath(); if (i % 3 === 0) { c.arc(x, Y - s * .28, s * .245, Math.PI, 0); c.fill(); } else if (i % 3 === 1) { c.arc(x, Y - s * .3, s * .24, Math.PI * .92, Math.PI * .08); c.fill(); dot(c, x + s * .2, Y - s * .44, s * .09, hr); } else { for (const a of [-1, 0, 1]) dot(c, x + a * s * .15, Y - s * .43 + Math.abs(a) * s * .05, s * .115, hr); }
  for (const e of [-1, 1]) dot(c, x + e * s * .085, Y - s * .24, s * .032, '#16181D'); box(c, x - s * .09, Y - s * .045, s * .08, s * .06, s * .02, COL[1]); box(c, x + s * .01, Y - s * .045, s * .08, s * .06, s * .02, COL[1]); tool(c, k, x, Y + s * .24, s * .3, beat);
  if (me) { c.strokeStyle = night ? '#fff' : T.ink; c.lineWidth = 3; c.beginPath(); c.arc(x, Y + s * .24, s * .36, 0, 7); c.stroke(); } if (out) { line(c, COL[1], s * .07, [x - s * .16, Y - s * .4], [x + s * .16, Y - s * .1]); line(c, COL[1], s * .07, [x + s * .16, Y - s * .4], [x - s * .16, Y - s * .1]); }
  if (crown > 0) RULES.couronne.i(c, x, Y - s * .58, s * .2 * crown, COL[3]); c.globalAlpha = 1;
}
export const meneur = {
  id: 'meneur', name: 'Qui mène ?', cat: 'nous', secs: 0, referee: true, rounds: true, min: 2,
  rule: 'L\'orchestre suit un meneur caché. Touche celui qui change d\'instrument le premier.',
  how: 'Tu es l\'un des musiciens, et les autres joueurs aussi, on ne sait pas où. Un seul mène en secret : il change d\'instrument quand il veut, et tout l\'orchestre le suit. Suis vite, un point à chaque fois, et touche celui qui change toujours le premier : huit points, mais deux de moins si tu te trompes. Le meneur marque tant qu\'il reste caché. Chaque téléphone joue l\'instrument de son musicien, alors tends l\'oreille. Sans le son, tout se voit aussi. Chacun mène à son tour, et la fin compte double.',
  art: O(6, 8, 2.700, 'K') + Q(2.500, 12, 7, 'K', 2) + O(18, 8, 2.700, 'K') + Q(14.500, 12, 7, 'K', 2) + O(12, 11, 3, 'R') + Q(8, 15, 8, 'R', 2.200) + P('M8.600 6.800L8 2.600L10.200 4.300L12 1.800L13.800 4.300L16 2.600L15.400 6.800Z', 'Y'),
  server(s) {
    const n = s.ids.length, N = n === 2 ? 4 : Math.min(8, n), order = s.rng.shuffle([...s.ids]), kinds = sac(s.seed, KINDS, 4, 3); let r = -1, on = false, M = 0, K = 4, lead = -1, boss = -1, seats = {}, inst = [], now_ = 0, since = 0, t0 = 0, moves = [], paid = new Set(), lock = {}, dumb = 0, x, gap = 5; const Z = () => r === N - 1 ? 2 : 1;
    const put = (seat, i) => { if (inst[seat] === i) return; inst[seat] = i; s.all({ m: [seat, i] }); };
    const next = () => {
      const l = s.alive(); if (++r >= N || !l.length) return s.end(.4); x = r ? kinds[(r - 1) % 4] : undefined; boss = order[r % n]; if (!l.includes(boss)) boss = l[r % l.length]; K = x === 'six' ? 6 : 4; M = Math.min(12, Math.max(x === 'six' ? 10 : 8, n + 4)); gap = x === 'vite' ? 3 : 5; const f = s.rng.shuffle(Array.from({ length: M }, (_, i) => i)); seats = {}; l.forEach((id, i) => { seats[id] = f[i]; }); lead = seats[boss]; now_ = s.rng.int(K); inst = Array(M).fill(now_); moves = []; paid = new Set(); lock = {};
      const at = Math.max(s.now(), s.at) + (x ? READ + 1300 : 2600); s.all({ r, n: N, x, M, K, i: now_, at, end: at + LEN * 1000, gap }); for (const id of l) s.to(id, { me: seats[id], lead: id === boss ? 1 : 0 }); t0 = since = at; dumb = at + 2500 + s.rng() * 2500; on = true;
    };
    const change = i => { now_ = i; since = s.now(); paid = new Set([boss]); put(lead, i); const men = new Set(Object.values(seats)); moves = moves.filter(m => m.back); for (let k = 0; k < M; k++) if (!men.has(k)) moves.push({ at: s.now() + 420 + s.rng() * 950, k, i }); };
    const stop = by => { if (!on) return; on = false; const u = clamp((s.now() - t0) / 1000, 0, LEN), gain = { [boss]: (by < 0 ? 12 : Math.floor(u / 2)) * Z() }; if (by >= 0) gain[by] = 8 * Z(); for (const id in gain) s.add(+id, gain[id]); s.all({ fin: r, lead, boss, by, seats, gain }); s.after(4, () => r === N - 1 ? s.end(.3) : next()); };
    return {
      init: () => s.after(0, next),
      tick() {
        if (!on) return; const t = s.now(); if (t < t0) return; if (!s.alive().includes(boss) || t > t0 + LEN * 1000) return stop(-1); for (const m of moves.filter(m => m.at <= t)) { moves.splice(moves.indexOf(m), 1); put(m.k, m.back ? now_ : m.i); }
        if (t - since > gap * 1000) { let i = s.rng.int(K - 1); if (i >= now_) i++; s.add(boss, -1); s.to(boss, { late: 1 }); change(i); }
        if (t > dumb) { dumb = t + (x === 'etourdis' ? 1300 : 4200) + s.rng() * 1500; const men = new Set(Object.values(seats)), l = [...Array(M).keys()].filter(k => !men.has(k) && inst[k] === now_); if (l.length && t - since > 700) { const k = s.rng.pick(l); let i = s.rng.int(K - 1); if (i >= now_) i++; put(k, i); moves.push({ at: t + 700 + s.rng() * 700, k, back: 1 }); } }
      },
      on(id, d) {
        if (!on || seats[id] === undefined || s.now() < t0) return; if (Number.isInteger(d.i) && d.i >= 0 && d.i < K) { if (id === boss) { if (d.i !== now_ && s.now() - since > 700) change(d.i); } else { put(seats[id], d.i); if (d.i === now_ && !paid.has(id) && s.now() - since < 2200) { paid.add(id); s.add(id, Z()); s.to(id, { ok: 1 }); } } }
        if (Number.isInteger(d.who) && id !== boss && d.who !== seats[id] && s.now() > (lock[id] ?? 0)) { if (d.who === lead) return stop(id); lock[id] = s.now() + 3500; s.add(id, -2 * Z()); s.all({ no: id, s: d.who }); }
      },
      lost(id) { if (id === boss) stop(-1); },
    };
  },
  client: g => new Band(g),
  bot(b) {
    let R = null, me = -1, lead = false, cur = 0, seen = {}, q = [], bad = new Set(), nxt = 0, free = 0, t0 = 0; const put = (at, f) => q.push({ at, f });
    return {
      on(f, d) {
        if (f !== -1) return; if (d.M) { R = d; cur = d.i; seen = {}; q = []; bad = new Set(); t0 = d.at; free = d.at + 3000; } if (d.me !== undefined) { me = d.me; lead = !!d.lead; nxt = t0 + 900 + b.rng() * 1500; }
        if (d.m && R) { const [k, i] = d.m; if (i !== cur) { if (k !== me && !lead) { if (b.rng() < .3 + b.level * .5) seen[k] = (seen[k] ?? 0) + 1; } const j = i; cur = i; if (!lead && k !== me) put(b.now() + 450 + b.rng() * (1500 - b.level * 700), () => { if (cur === j) b.send({ i: j }); }); } }
        if (d.no !== undefined) { bad.add(d.s); if (d.no === b.id) free = b.now() + 3800; } if (d.fin !== undefined) { R = null; q = []; }
      },
      tick() {
        if (!R || !b.live()) return; const t = b.now(); for (const e of [...q]) if (t >= e.at) { q.splice(q.indexOf(e), 1); e.f(); } if (t < t0) return; if (lead) { if (t > nxt) { nxt = t + (900 + b.rng() * 2600) * (R.gap / 5 + .2); let i = b.rng.int(R.K - 1); if (i >= cur) i++; b.send({ i }); } return; }
        if (t > free) { const l = Object.entries(seen).filter(e => !bad.has(+e[0])).sort((x, y) => y[1] - x[1]); if (l.length && l[0][1] >= (b.level > .6 ? 2 : 3) && l[0][1] > (l[1]?.[1] ?? 0) && b.rng() < .035) { b.send({ who: +l[0][0] }); free = t + 1500; } }
      },
    };
  },
};
/** L'accompagnement, sur quatre accords : chaque instrument a sa partie. */
const CH = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
function sound(k, step, v) { const h = CH[(step >> 3) % 4], e = step % 8; if (k === 0) { if (e % 2 === 0) piano(h[e / 2 % 3] + 12, .75); else if (e === 7) piano(h[1] + 12, .5); } else if (k === 1) { if (e === 0 || e === 3 || e === 6) cloche(h[e / 3] + 12, .7); } else if (k === 2) { if ([0, 3, 4, 6].includes(e)) drum(e === 0 || e === 4 ? 0 : 9, e ? .75 : 1); } else if (k === 3) v.set(h[0] - 12 + (e > 5 ? 2 : 0), e === 5 || e === 7 ? 0 : .8); else if (k === 4) note([5, 7, 8, 7, 6, 8, 7, 5][e] + (step >> 3) % 4, { vol: .8 }); else if (e % 4 === 2) sfx('tick', { vol: .9, rate: .7 }); else if (e % 2 === 0) sfx('tick', { vol: .5, rate: 1.1 }); if (k !== 3) v.set(0, 0); }
class Band {
  constructor(g) { this.g = g; this.R = null; this.v = voice(); this.step = -1; this.inst = []; this.bad = new Set(); }
  close() { this.v.stop(); }
  layout() {
    const A = this.g.area, R = this.R, land = A.w > A.h * 1.1, K = R?.K ?? 4, M = R?.M ?? 8; this.land = land; const hb = land ? 0 : clamp(A.h * .17, 78, 116), wb = land ? clamp(A.w * .16, 96, 150) : 0, top = A.y + (R?.x ? 94 : 72); this.Z = { x: A.x + 6, y: top, w: A.w - 12 - wb - (land ? 10 : 0), h: A.y + A.h - 4 - top - hb };
    const Z = this.Z; let best = null; for (let C = 2; C <= M; C++) { const L = Math.ceil(M / C), s = Math.min(Z.w / (C + .15), Z.h / (L * 1.16)); if (!best || s > best.s) best = { C, L, s }; } const { C, L } = best, s = Math.min(best.s, 128); this.s = s; this.P = Array.from({ length: M }, (_, i) => { const r = Math.floor(i / C), n = r === L - 1 ? M - C * (L - 1) : C, w = Math.min(Z.w / C, s * 1.25); return [Z.x + Z.w / 2 + (i % C - (n - 1) / 2) * w, Z.y + Z.h / 2 + (r - (L - 1) / 2) * Math.min(Z.h / L, s * 1.24) + s * .06]; });
    if (land) { const h = Math.min(74, (A.h - 16) / Math.ceil(K / 2) - 8), w = (wb - 8) / 2; this.B = Array.from({ length: K }, (_, i) => ({ x: A.x + A.w - wb - 8 + i % 2 * (w + 8), y: A.y + A.h / 2 - Math.ceil(K / 2) * (h + 8) / 2 + (i >> 1) * (h + 8), w, h })); } else { const w = Math.min((A.w - 16) / K - 8, 92), h = Math.min(hb - 14, 88), x0 = A.x + A.w / 2 - (K * (w + 8) - 8) / 2; this.B = Array.from({ length: K }, (_, i) => ({ x: x0 + i * (w + 8), y: A.y + A.h - hb + 4, w, h })); }
  }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now();
    if (d.M) { this.R = d; this.inst = Array(d.M).fill(d.i); this.came = now; this.bad = new Set(); this.me = -1; this.lead = 0; this.fin = null; this.hot = {}; this.lock = 0; this.since = d.at; g.side = `Tour ${d.r + 1} sur ${d.n}`; this.layout(); if (d.r) g.sfx('flag', { vol: .4 }); }
    if (d.me !== undefined) { this.me = d.me; this.lead = d.lead; if (d.lead) { g.buzz('twice'); } }
    if (d.m) { this.inst[d.m[0]] = d.m[1]; this.hot[d.m[0]] = now; if (d.m[0] === this.me) { if (this.lead) this.since = g.now(); } }
    if (d.ok) { const p = this.P[this.me]; g.gain(this.z, p[0], p[1] - this.s * .5, { size: 20 }); g.sfx('pick', { vol: .5 }); } if (d.late) { g.sfx('bad'); g.buzz('fall'); g.fx.text(g.W / 2, this.Z.y + 24, 'Trop long, −1', { size: 24, color: COL[1] }); }
    if (d.no !== undefined && this.P[d.s]) { this.bad.add(d.s); const p = this.P[d.s]; if (d.no === g.id) { this.lock = now + 3500; g.sfx('bad'); g.buzz('fall'); g.fx.shake(7); g.gain(-2 * this.z, p[0], p[1] - this.s * .4, { color: COL[1] }); } else { const a = g.foeAt(d.no); g.fx.fly(a.x, a.y, p[0], p[1], SLOT[d.no], 1, 20); g.fx.text(p[0], p[1] - this.s * .5, `Raté, ${g.name(d.no)}`, { size: 17, color: g.color(d.no) }); g.sfx('pop', { vol: .5 }); } }
    if (d.fin !== undefined) { this.fin = { ...d, t: now }; const p = this.P[d.lead]; g.fx.burst(p[0], p[1], 3, 18, 330, 11); g.fx.ring(p[0], p[1], this.s, 3); const w = d.gain[g.id]; if (w) g.gain(w, g.W / 2, this.Z.y + this.Z.h * .5, { size: 40 }); chord(4, d.by >= 0 ? 5 : 3, .55); g.sfx(d.by >= 0 ? 'done' : 'swish'); g.buzz(w ? 'heavy' : 'tick'); }
  }
  get z() { return this.R.r === this.R.n - 1 ? 2 : 1; }
  get go() { return this.R && !this.fin && this.g.now() >= this.R.at && this.g.live(); }
  down(p) { if (!this.R || !this.P || !this.go) return; const i = this.B.findIndex(b => p.x > b.x - 4 && p.x < b.x + b.w + 4 && p.y > b.y - 6 && p.y < b.y + b.h + 8); if (i >= 0) return this.take(i); let b = -1, m = this.s * .62; this.P.forEach(([x, y], k) => { const d = Math.hypot(p.x - x, p.y - y); if (d < m) { m = d; b = k; } }); if (b >= 0) this.accuse(b); }
  key(e) { const i = +e.key - 1; if (i >= 0 && i < (this.R?.K ?? 0) && this.go) this.take(i); }
  take(i) { const g = this.g; if (this.inst[this.me] === i) return; if (this.lead && g.now() - this.since < 700) return; g.send({ i }); g.buzz('click'); this.tap = [i, performance.now()]; }
  accuse(k) { const g = this.g; if (this.lead || k === this.me || performance.now() < this.lock || this.bad.has(k)) return; g.send({ who: k }); g.buzz('click'); g.sfx('tap'); }
  draw(c, dt, t) {
    const g = this.g, R = this.R, now = performance.now(), n = g.now(); if (!R) return; if (!this.P) this.layout(); const A = g.area, Z = this.Z, s = this.s, wait = n < R.at, F = this.fin;
    if (this.pilot && this.go) this.auto(now, n); const step = Math.floor((n - R.at) / TEMPO); if (step !== this.step) { this.step = step; if (step >= 0 && !F && this.me >= 0 && !g.over) sound(this.inst[this.me], step, this.v); else this.v.set(0, 0); }
    const f = clamp(1 - ((n - R.at) / TEMPO % 1 + 1) % 1 * 1.7, 0, 1), dark = R.x === 'projo' && !F && !wait, spots = dark ? [0, 1].map(i => { const u = (n - R.at) / 1000 * .42 + i * 1.9; return [Z.x + Z.w * (.5 + .42 * Math.sin(u * 1.7 + i)), Z.y + Z.h * (.5 + .4 * Math.sin(u * 1.13 + i * 2.4))]; }) : [];
    if (dark) { box(c, Z.x - 4, Z.y - 6, Z.w + 8, Z.h + 12, 20, '#101216'); c.save(); c.beginPath(); c.roundRect(Z.x - 4, Z.y - 6, Z.w + 8, Z.h + 12, 20); c.clip(); for (const [x, y] of spots) dot(c, x, y, s * 1.15, '#4A4230'); c.restore(); }
    this.P.forEach(([x, y], k) => { const h = this.hot[k] ? clamp(1 - (now - this.hot[k]) / 420, 0, 1) : 0, near = dark ? Math.max(...spots.map(p => clamp(1.7 - Math.hypot(p[0] - x, p[1] - y) / (s * 1.05), 0, 1))) : 1, lit = Math.max(k === this.me ? 1 : .0, near), show = !F || k === F.lead; if (lit > .03) player(c, k + R.r * 5, this.inst[k], x, y - ease.out(h) * s * .09, s, t + k * .02, { beat: wait ? 0 : f, lit: lit * (F && !show && !Object.values(F.seats).includes(k) ? .35 : 1), me: k === this.me && !F, night: dark, out: this.bad.has(k) && !F, crown: F && k === F.lead ? ease.back(clamp((now - F.t) / 350, 0, 1)) : 0 }); });
    if (this.me >= 0 && !F) { const [x, y] = this.P[this.me]; text(c, 'Toi', x + s * .4, y - s * .26, 13, dark ? '#fff' : T.ink, { w: 800 }); }
    if (F) for (const id of g.ids) { const k = F.seats[id]; if (k === undefined || !this.P[k]) continue; const [x, y] = this.P[k], q = s * .26 * ease.back(clamp((now - F.t - 250) / 300, 0, 1)); block(c, x + s * .3 - q / 2, y - s * .3 - q / 2, q, SLOT[id]); }
    // La consigne, et le temps
    const cx = A.x + (A.w - (this.land ? A.w - Z.w - 12 : 0)) / 2, y0 = A.y + (R.x ? 50 : 26), says = F ? F.by >= 0 ? `${F.by === g.id ? 'Tu as trouvé' : g.name(F.by) + ' a trouvé'}` : `${F.boss === g.id ? 'Personne ne t\'a trouvé' : 'Personne n\'a trouvé'}` : this.lead ? 'Tu mènes' : now < this.lock ? 'Raté, attends un peu' : wait ? 'Trouve qui mène' : 'Qui change le premier ?'; const col = F ? T.ink : this.lead ? COL[1] : T.ink;
    text(c, says, cx, y0, 23, col, { w: 800, max: Z.w - 8 }); if (F) text(c, F.boss === g.id ? 'C\'était toi' : `C'était ${g.name(F.boss)}`, cx, y0 + 22, 15, g.color(F.boss), { w: 700 }); else if (this.lead) { const k = clamp((n - Math.max(this.since, R.at)) / (R.gap * 1000), 0, 1), W = Math.min(220, Z.w * .6); if (!wait) { box(c, cx - W / 2, y0 + 17, W, 7, 3.5, T.line); box(c, cx - W / 2, y0 + 17, Math.max(7, W * (1 - k)), 7, 3.5, k > .7 ? COL[1] : T.ink); } else text(c, 'Change quand tu veux, ils te suivront', cx, y0 + 22, 15, T.sub, { w: 600, max: Z.w - 8 }); } else { const k = clamp((R.end - n) / (R.end - R.at), 0, 1), W = Math.min(220, Z.w * .6); if (wait) text(c, 'Joue comme les autres, et ouvre l\'œil', cx, y0 + 22, 15, T.sub, { w: 600, max: Z.w - 8 }); else { box(c, cx - W / 2, y0 + 17, W, 5, 2.5, T.line); box(c, cx - W / 2, y0 + 17, Math.max(5, W * k), 5, 2.5, T.sub); } }
    // Les instruments à prendre
    if (g.plays) this.B.forEach((b, i) => { const mine = this.inst[this.me] === i, a = this.tap?.[0] === i ? clamp(1 - (now - this.tap[1]) / 160, 0, 1) : 0, o = a * 3; c.globalAlpha = F || wait ? .5 : 1; box(c, b.x, b.y + 4, b.w, b.h, 15, shade(T.panel, T.dark ? -.3 : -.14)); box(c, b.x, b.y + o, b.w, b.h - 1, 15, mine ? COL[HUE[i]] : T.panel); tool(c, i, b.x + b.w / 2, b.y + b.h / 2 + o, Math.min(b.w, b.h) * .36, mine ? f : 0); c.globalAlpha = 1; });
    if (R.x) { const w = { k: 'men-' + R.x, z: R.r === R.n - 1 }; chip(c, g, w, now - this.came, A.y + 16); announce(c, g, w, now - this.came, { x: A.x, y: A.y + 30, w: A.w, h: A.h - 40 }, A.y + 16); } void dt;
  }
  /** Le pilote des essais : il mène ou il suit. */
  auto(now, n) { if (now < (this.next ?? 0)) return; const c = {}; for (const i of this.inst) c[i] = (c[i] ?? 0) + 1; if (this.lead) { this.next = now + 2400; this.take((this.inst[this.me] + 1) % this.R.K); } else { this.next = now + 500; const m = +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; if (m !== this.inst[this.me]) this.take(m); } void n; }
}
meneur.demo = [6, (c, t) => {
  const P_ = [[20, 26], [50, 26], [80, 26], [20, 68], [50, 68], [80, 68]], L = 4, C = [[1, 2], [3, 1]]; c.save(); P_.forEach(([x, y], i) => { let k = 0; const late = i === L ? 0 : .35 + (i * 7 % 5) * .11; for (const [at, v] of C) if (t > at + late) k = v; const l = C.map(e => e[0] + late).filter(a => t > a).at(-1), h = l === undefined ? 0 : clamp(1 - (t - l) / .4, 0, 1); player(c, i, k, x, y + 2 - h * 3, 30, t, { beat: clamp(1 - t * 2.4 % 1 * 1.6, 0, 1), crown: i === L && t > 4.4 ? ease.back(clamp((t - 4.4) / .3, 0, 1)) : 0, lit: t > 4.4 && i !== L ? .4 : 1 }); }); c.restore();
  if (t > 3.6 && t < 5.4) { const k = ease.io(clamp((t - 3.6) / .6, 0, 1)), x = 88 - 32 * k, y = 94 - 18 * k, d = t > 4.3 && t < 4.6; c.globalAlpha = .3; dot(c, x, y, d ? 7 : 9, T.ink); c.globalAlpha = 1; if (d) { c.strokeStyle = T.ink; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); } }
}];
