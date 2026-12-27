// Le tam-tam : à tour de rôle, on invente un rythme sur les tambours. Tout le monde l'écoute, puis le refait en même temps.
// Chaque coup se voit autant qu'il s'entend : le jeu se joue aussi sans le son.
import { T, COL, SLOT, shade, text, block, onColor } from '../core/theme.js';
import { clamp, lerp, ease, sac } from '../core/util.js';
import { drum, chord } from '../core/audio.js';
import { box, dot, line } from '../core/mini.js';
import { p as P, o as O, l as L } from '../core/art.js';
import { RULES, announce, chip, READ } from './regles.js';
import { de } from './airs.js';

const MAX = 4.2, HITS = 12, WAIT = 7, KINDS = ['croise', 'galop', 'trois', 'muet', 'lent'], TONE = [0, 7, 14], dbl = s => (g, w) => s + (w.z ? ' Et tout compte double.' : '');
Object.assign(RULES, {
  'tam-croise': { n: 'Mains croisées', t: dbl('Pour le refaire, échange les tambours : gauche devient droite.'), col: 2, i: RULES.envers.i },
  'tam-galop': { n: 'Au galop', t: dbl('Il faut le refaire bien plus vite qu\'on ne l\'a entendu.'), col: 5, i: RULES.presto.i },
  'tam-trois': { n: 'Trois tambours', t: dbl('Un tambour de plus, et un rythme plus tordu.'), col: 7, i: (c, x, y, r, k) => { for (const [a, b] of [[-.55, .35], [.55, .35], [0, -.5]]) dot(c, x + a * r, y + b * r, r * .48, k); } },
  'tam-muet': { n: 'Oreilles bouchées', t: dbl('Le rythme ne fait aucun bruit. Regarde bien les tambours.'), col: 6, i: RULES.ouvert.i },
  'tam-lent': { n: 'Au ralenti', t: dbl('Il faut le refaire deux fois plus lentement.'), col: 1, i: RULES.petit.i },
});
const SPEED = { galop: .62, lent: 1.7 };
/** Ce qu'il faut refaire : le rythme inventé, passé par la règle. */
const goal = (h, x) => h.map(([t, k]) => [t * (SPEED[x] ?? 1), x === 'croise' ? 1 - k : k]);
/** La justesse d'une copie, de 0 à 1 : on pardonne un tempo un peu différent, pas les coups en trop ni le mauvais tambour. */
export function judge(want, got) {
  if (!got.length || !want.length) return 0; let best = 0;
  for (let s = .84; s <= 1.17; s += .03) for (let j = 0; j < Math.min(3, got.length); j++) for (let i = 0; i < Math.min(3, want.length); i++) {
    const o = got[j][0] - want[i][0] * s, used = new Set(); let v = 0; for (const [t, k] of want) { let b = -1, e = .2; got.forEach(([u, q], m) => { const d = Math.abs(u - o - t * s); if (q === k && !used.has(m) && d < e) { e = d; b = m; } }); if (b >= 0) { used.add(b); v += e < .065 ? 1 : e < .115 ? .8 : e < .16 ? .5 : .25; } }
    best = Math.max(best, (v - (got.length - used.size) * .5) / want.length);
  } return clamp(best, 0, 1);
}
/** Un rythme de machine, régulier et reconnaissable. */
const invent = (r, D, hard) => { const u = lerp(.3, .2, hard), l = []; let t = 0; const n = 5 + r.int(3) + Math.round(hard * 2); for (let i = 0; i < n && t < MAX - .3; i++) { l.push([+t.toFixed(3), r.int(D)]); t += u * r.pick([1, 1, 2, 2, 3]); } return l; };
const clean = (l, D, max = MAX) => (Array.isArray(l) ? l : []).filter(e => Number.isFinite(e?.[0]) && e[0] >= 0 && e[0] <= max && Number.isInteger(e[1]) && e[1] >= 0 && e[1] < D).slice(0, 24);
export const tamtam = {
  id: 'tamtam', name: 'Le tam-tam', cat: 'nous', secs: 0, referee: true, rounds: true, min: 2,
  rule: 'Invente un rythme que les autres rateront, mais que tu sauras refaire.',
  how: 'Chacun son tour, on invente un rythme sur les tambours, quatre secondes au plus. Tout le monde l\'écoute, puis le refait de mémoire, en même temps, l\'inventeur aussi. Dix points pour une copie parfaite. L\'inventeur gagne trois points de plus par joueur qui fait moins bien que lui. Les coups se voient autant qu\'ils s\'entendent. D\'un tour à l\'autre, une règle s\'ajoute, et le dernier tour compte double.',
  art: P('M3 9.500H21L18.600 20.500H5.400Z', 'R') + '<ellipse cx="12" cy="9.500" rx="9" ry="3.600" fill="#E4AF33"/>' + L('M4.200 12.500L8 20.500L12 12.500L16 20.500L19.800 12.500', 'Y', 1.400) + L('M13 8L19.500 2.500', 'K', 2) + O(20, 2.300, 1.700, 'K'),
  server(s) {
    let r = -1, ph = '', rec = [], got = {}, turn = 0; const n = s.ids.length, order = s.rng.shuffle([...s.ids]), N = n === 2 ? 4 : Math.min(8, Math.max(3, n)), kinds = sac(s.seed, KINDS, 5, 4), pts = {};
    const drums = () => kindOf(r) === 'trois' ? 3 : 2, kindOf = i => i > 0 ? kinds[(i - 1) % kinds.length] : undefined;
    const next = () => { if (++r >= N) return; const l = s.alive(); if (!l.length) return; let who = order[r % order.length]; if (!l.includes(who)) who = l[r % l.length]; ph = 'invente'; turn++; const me = turn, x = kindOf(r); got = {}; rec = []; s.all({ r, n: N, who, x, D: drums(), at: Math.max(s.now(), s.at) + (x ? READ + 500 : 1500) }); s.after(Math.max(0, (s.at - s.now()) / 1000) + (x ? READ / 1000 + .5 : 1.5) + WAIT + MAX, () => { if (turn === me && ph === 'invente') listen(invent(s.rng, drums(), .4), 1); }); };
    const listen = (h, auto) => { ph = 'ecoute'; rec = h; const me = turn, x = kindOf(r), len = h.at(-1)[0], w = goal(h, x), L2 = w.at(-1)[0], a = s.now() + 1300, b = a + len * 1000 + 2300; s.all({ h, auto, a, b, end: b + (L2 + 1.5) * 1000 }); s.after((b - s.now()) / 1000, () => { if (turn === me) ph = 'refais'; }); s.after((b - s.now()) / 1000 + L2 + 2.2, () => turn === me && result()); };
    const result = () => { if (ph === 'fini') return; ph = 'fini'; const x = kindOf(r), w = goal(rec, x), D = drums(), z = r === N - 1 ? 2 : 1, who = whoIs(), q = {}, gain = {}; for (const id of s.alive()) q[id] = +judge(w, clean(got[id], D, 9)).toFixed(3); for (const id in q) gain[id] = Math.round(q[id] * 10) * z; let less = 0; if (q[who] !== undefined && q[who] > .35) { less = Object.keys(q).filter(i => +i !== who && q[i] < q[who] - .05).length; gain[who] += less * 3 * z; } for (const id in gain) { pts[id] = (pts[id] ?? 0) + gain[id]; s.set(+id, pts[id]); } s.all({ q, gain, less, got: Object.fromEntries(Object.keys(q).map(i => [i, clean(got[i], D, 9)])), fini: r }); s.after(4, () => { if (r === N - 1) s.end(.4); else next(); }); };
    const whoIs = () => { const l = s.alive(), w = order[r % order.length]; return l.includes(w) ? w : l[r % l.length]; };
    return { init: () => s.after(0, next), on(id, d) { if (d.h && ph === 'invente' && id === whoIs()) { const h = clean(d.h, drums()).slice(0, HITS); if (h.length >= 3) { const t0 = h[0][0]; listen(h.map(([t, k]) => [+(t - t0).toFixed(3), k])); } } if (d.c && (ph === 'refais' || ph === 'ecoute') && !got[id]) { got[id] = d.c; if (s.alive().every(i => got[i])) result(); } } };
  },
  client: g => new Drums(g),
  bot(b) {
    let q = [], D = 2, x; const put = (at, f) => q.push({ at, f });
    return {
      on(f, d) {
        if (f !== -1) return; if (d.who !== undefined) { D = d.D; x = d.x; q = []; if (d.who === b.id) { const h = invent(b.rng, D, b.level * .8), t0 = d.at + 900; h.forEach(([t, k]) => put(t0 + t * 1000, () => b.cast({ t: k }))); put(t0 + (h.at(-1)[0] + .5) * 1000, () => b.send({ h })); } }
        if (d.h) { const w = goal(d.h, x), e = lerp(.13, .035, b.level) * (x === 'muet' || x === 'croise' ? 1.4 : 1), c = [], drift = 1 + (b.rng() - .5) * lerp(.3, .1, b.level); for (const [t, k] of w) { if (b.rng() < lerp(.2, .02, b.level)) continue; c.push([+Math.max(0, .3 + t * drift + (b.rng() + b.rng() - 1) * e).toFixed(3), b.rng() < lerp(.2, .03, b.level) ? b.rng.int(D) : k]); } c.forEach(([t, k]) => put(d.b + t * 1000, () => b.cast({ t: k, r: 1 }))); put(d.b + (w.at(-1)[0] + .9) * 1000, () => b.send({ c })); }
      },
      tick() { for (const e of [...q]) if (b.now() >= e.at) { q.splice(q.indexOf(e), 1); if (b.live()) e.f(); } },
    };
  },
};
const HUE = [1, 2, 3];
/** Un tambour vu de dessus : le cercle, la peau, et l'onde du dernier coup. */
function skin(c, x, y, r, col, a, lit = 1) {
  const h = a < .5 ? Math.exp(-a * 9) : 0, f = COL[col], R = r * (1 - h * .05); c.globalAlpha = lit; dot(c, x, y + r * .07, r, shade(f, -.3)); dot(c, x, y, R, f); dot(c, x, y, R * .8, T.dark ? '#E9DFC9' : '#FBF4E4'); if (h > .02) { c.globalAlpha = lit * h; dot(c, x, y, R * .8, f); c.globalAlpha = lit; } if (a < .45) { c.globalAlpha = lit * (1 - a / .45); c.strokeStyle = f; c.lineWidth = r * .07; c.beginPath(); c.arc(x, y, r * (1.04 + a * .5), 0, 7); c.stroke(); } c.globalAlpha = lit; for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4 + .39; dot(c, x + Math.cos(q) * R * .9, y + Math.sin(q) * R * .9, r * .035, shade(f, .5)); } c.globalAlpha = 1;
}
class Drums {
  constructor(g) { this.g = g; this.D = 2; this.last = []; this.mineT = []; this.they = {}; this.ph = ''; }
  layout() { const A = this.g.area, land = A.w > A.h * 1.1; this.land = land; this.top = A.y + 34; this.S = land ? { x: A.x + 10, y: A.y + 40, w: A.w * .4, h: A.h - 52 } : { x: A.x + 14, y: A.y + 40, w: A.w - 28, h: Math.max(120, A.h * .36) }; this.B = land ? { x: A.x + A.w * .43, y: A.y + 20, w: A.w * .55, h: A.h - 30 } : { x: A.x + 10, y: A.y + 52 + this.S.h, w: A.w - 20, h: A.h - this.S.h - 60 }; this.put(); }
  put() { const B = this.B, D = this.D; if (!B) return; const r = D === 3 ? Math.min(B.w * .235, B.h * .235) : Math.min(B.w * .235, B.h * .44), cx = B.x + B.w / 2, cy = B.y + B.h / 2, d = r * 1.08; this.P = D === 3 ? [[cx - d, cy + r * .92], [cx + d, cy + r * .92], [cx, cy - r * .92]] : [[cx - d, cy], [cx + d, cy]]; this.r = r; }
  on(f, d) {
    const g = this.g, now = performance.now(); if (f !== -1) { if (d.t !== undefined && f !== g.id) { (this.they[f] ??= []).push([now, d.t]); if (this.ph === 'invente' && f === this.who) { if (this.t0 === undefined) this.t0 = now; this.live.push([(now - this.t0) / 1000, d.t]); this.hit(d.t, .7); } } return; }
    if (d.who !== undefined) { Object.assign(this, { r: this.r, n: d.n, k: d.r, who: d.who, x: d.x, D: d.D, at: d.at, came: now, ph: 'invente', h: null, live: [], t0: undefined, res: null, mineT: [], sent: false, they: {}, played: 0, auto: 0, lit: 0 }); this.put(); g.side = `Tour ${d.r + 1} sur ${d.n}`; g.sfx('flag', { vol: .4 }); if (d.who === g.id) g.buzz('twice'); }
    if (d.h) { this.h = d.h; this.w = goal(d.h, this.x); this.a = d.a; this.b = d.b; this.end = d.end; this.ph = 'ecoute'; this.played = 0; this.auto = d.auto; this.mineT = []; this.sent = false; this.beat = 3; this.they = {}; }
    if (d.q) { this.res = d; this.ph = 'fini'; this.t1 = now; const q = d.q[g.id] ?? 0; chord(3, q > .85 ? 5 : q > .5 ? 4 : 2, .5); if (d.gain[g.id]) g.gain(d.gain[g.id], this.B.x + this.B.w / 2, this.B.y + this.B.h * .3); if (q > .85) g.buzz('heavy'); }
  }
  hit(k, vol = 1, mute) { this.last[k] = performance.now(); if (!mute) drum(TONE[k], vol); }
  down(p) { if (!this.P) return; let b = -1, m = 1e9; this.P.forEach(([x, y], i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < m) { m = d; b = i; } }); if (m < this.r * 1.28) this.strike(b); }
  key(e) { const k = 'fjy'.indexOf(e.key.toLowerCase()); if (k >= 0 && k < this.D && !e.repeat) this.strike(k); }
  get may() { const g = this.g; if (!g.live()) return false; const n = g.now(); return this.ph === 'invente' ? this.who === g.id && n > this.at && !this.sent : this.ph === 'ecoute' && n > this.b - 250 && !this.sent; }
  strike(k) { const g = this.g, now = performance.now(); if (!this.may) return; this.hit(k); g.buzz('click'); if (this.t0 === undefined || this.ph === 'ecoute' && !this.mineT.length) this.t0 = now; const t = (now - this.t0) / 1000; if (this.ph === 'invente') { if (t > MAX || this.live.length >= HITS) return; this.live.push([+t.toFixed(3), k]); g.cast({ t: k }); if (this.live.length >= HITS) this.done(); } else { this.mineT.push([+t.toFixed(3), k]); g.cast({ t: k, r: 1 }); } }
  /** L'inventeur a fini : le rythme part chez tout le monde. */
  done() { if (this.sent) return; if (this.live.length < 3) { this.live = []; this.t0 = undefined; this.g.fx.text(this.B.x + this.B.w / 2, this.B.y + 30, 'Trois coups au moins', { size: 20 }); return; } this.sent = true; this.g.send({ h: this.live }); }
  draw(c, dt) {
    const g = this.g, now = performance.now(), n = g.now(); if (!this.S) this.layout(); if (!this.ph) return; const S = this.S, B = this.B, cx = S.x + S.w / 2, me = this.who === g.id, muet = this.x === 'muet';
    if (this.pilot && this.may) this.auto_(now, n); if (this.ph === 'invente' && me && !this.sent && this.t0 !== undefined && (now - this.t0) / 1000 > (this.live.at(-1)?.[0] ?? 0) + 1.1) this.done();
    if (this.ph === 'ecoute') { while (this.played < this.h.length && n >= this.a + this.h[this.played][0] * 1000) this.hit(this.h[this.played++][1], 1, muet); while (this.beat > 0 && n >= this.b - this.beat * 450) { if (n < this.b) g.sfx('count', { vol: .4, rate: this.beat === 1 ? 1.26 : 1 }); this.beat--; } if (!this.sent && n > this.end) { this.sent = true; if (g.plays) g.send({ c: this.mineT }); } }
    const play = this.ph === 'ecoute' && n > this.b - 250, may = this.may; this.P.forEach(([x, y], i) => skin(c, x, y, this.r, HUE[i], (now - (this.last[i] ?? -1e5)) / 1000, may || !g.plays || this.ph !== 'invente' || this.live.length ? 1 : .55));
    // Le bandeau : qui, quoi, et le rythme en pastilles
    const line2 = (a, b, col = T.ink) => { text(c, a, cx, S.y + 24, 27, col, { w: 800, max: S.w - 10 }); if (b) text(c, b, cx, S.y + 52, 16, T.sub, { w: 600, max: S.w - 10 }); };
    if (this.ph === 'invente') { line2(me ? 'Invente un rythme' : `${g.name(this.who)} invente`, me ? 'Et tu devras le refaire' : this.live.length ? 'Écoute déjà' : 'Prépare-toi', g.color(this.who)); this.strip(c, this.live, S.y + 92, MAX, this.t0 === undefined ? null : (now - this.t0) / 1000, this.who); if (me && this.t0 !== undefined && !this.sent) { const k = clamp(((now - this.t0) / 1000 - (this.live.at(-1)?.[0] ?? 0)) / 1.1, 0, 1); box(c, cx - 60, S.y + 124, 120, 6, 3, T.line); box(c, cx - 60, S.y + 124, Math.max(6, 120 * (1 - k)), 6, 3, T.ink); } }
    else if (this.ph === 'ecoute' && !play) { line2(muet ? 'Regarde bien' : 'Écoute bien', this.auto ? 'Rythme de secours' : me ? 'Le rythme à refaire' : `Le rythme ${de(g.name(this.who))}`); this.strip(c, this.h.slice(0, this.played), S.y + 92, Math.max(1.5, this.h.at(-1)[0]), (n - this.a) / 1000, this.who); }
    else if (play) { line2('À vous !', { croise: 'Tambours échangés', galop: 'Au galop', lent: 'Au ralenti' }[this.x] ?? 'Le même, de mémoire'); this.strip(c, this.mineT, S.y + 92, Math.max(1.5, this.w.at(-1)[0]) * 1.15, this.mineT.length ? (now - this.t0) / 1000 : null, g.id); this.crowd(c, S, now); }
    else if (this.res) this.results(c, now);
    if (this.x) { const w = { k: 'tam-' + this.x, z: this.k === this.n - 1 }; chip(c, g, w, now - this.came, g.area.y + 16); announce(c, g, w, now - this.came, { x: g.area.x, y: g.area.y + 30, w: g.area.w, h: g.area.h - 40 }, g.area.y + 16); }
  }
  /** Un rythme en pastilles sur une ligne de temps. */
  strip(c, l, y, len, u, id, W = this.S.w - 30, x = this.S.x + 15, r = 9) { line(c, T.line, 3, [x, y], [x + W, y]); for (const [t, k] of l) dot(c, x + clamp(t / len, 0, 1) * W, y + (this.D === 3 ? (k - 1) * r * .7 : (k ? 1 : -1) * r * .45), r, COL[HUE[k]]); if (u !== null && u >= 0 && u <= len + .1) line(c, T.ink, 2.5, [x + clamp(u / len, 0, 1) * W, y - r * 2], [x + clamp(u / len, 0, 1) * W, y + r * 2]); void id; }
  /** Les autres en train de taper : leur bloc saute à chaque coup. */
  crowd(c, S, now) { const g = this.g, l = g.others, q = Math.min(30, (S.w - 20) / Math.max(1, l.length) - 8), x0 = S.x + S.w / 2 - (l.length * (q + 8) - 8) / 2, y = S.y + Math.min(S.h - q - 4, 126); l.forEach((id, i) => { const h = this.they[id]?.at(-1), a = h ? (now - h[0]) / 1000 : 9, j = a < .25 ? Math.sin(a / .25 * Math.PI) * 9 : 0; block(c, x0 + i * (q + 8), y - j, q, SLOT[id]); }); }
  /** Les copies de chacun sous le modèle. */
  results(c, now) {
    const g = this.g, R = this.res, S = this.S, a = now - this.t1, l = Object.keys(R.q).map(Number).sort((x, y) => R.q[y] - R.q[x]), A = g.area, x0 = this.land ? A.x + 12 : S.x, w = this.land ? A.w - 24 : S.w, y0 = A.y + 40, H = A.h - 48, h = Math.min(52, (H - 74) / Math.max(1, l.length)), len = Math.max(1.5, this.w.at(-1)[0]) * 1.12, tx = x0 + 100, tw = w - 178, r = Math.min(7.5, h * .19);
    c.globalAlpha = clamp(a / 200, 0, 1); box(c, x0 - 6, y0 - 4, w + 12, 78 + l.length * h, 18, T.panel); text(c, 'Modèle', x0 + 8, y0 + 30, 16, T.ink, { w: 800, al: 'left', max: 86 }); this.strip(c, this.w, y0 + 30, len, null, 0, tw, tx, r + 1.5); line(c, T.line, 2, [x0 + 8, y0 + 58], [x0 + w - 8, y0 + 58]);
    l.forEach((id, i) => { const k = ease.out(clamp((a - 200 - i * 90) / 260, 0, 1)); if (k <= 0) return; c.globalAlpha = k; const y = y0 + 66 + h * (i + .5), got = R.got[id] ?? [], [s, o] = fit(this.w, got); block(c, x0 + 6, y - 11, 22, SLOT[id]); text(c, id === g.id ? 'Toi' : g.name(id), x0 + 34, y + 1, 14, T.ink, { w: id === g.id ? 800 : 600, al: 'left', max: 60 }); this.strip(c, got.map(([t, k]) => [(t - o) / s, k]).filter(e => e[0] > -.2 && e[0] < len + .2), y, len, null, 0, tw, tx, r); const v = '+' + (R.gain[id] ?? 0), ok = R.q[id] > .85; if (ok) box(c, x0 + w - 62, y - 14, 56, 28, 10, g.color(id)); text(c, v, x0 + w - 34, y + 1, 18, ok ? onColor(id) : T.ink, { w: 800 }); if (id === this.who && R.less) text(c, `dont ${R.less * 3 * (this.k === this.n - 1 ? 2 : 1)} d'invention`, x0 + 34, y + 15, 12, T.sub, { w: 600, al: 'left', max: 200 }); }); c.globalAlpha = 1;
  }
  /** Le pilote des essais : il invente et recopie juste. */
  auto_(now, n) { const L_ = [[0, 0], [.3, 0], [.6, 1], [1.05, 0], [1.35, 1], [1.8, 1]]; if (this.ph === 'invente') { this.p0 ??= now + 400; const u = (now - this.p0) / 1000, i = this.live.length; if (i < L_.length && u >= L_[i][0]) this.strike(L_[i][1]); } else { this.p0 = undefined; const u = (n - this.b) / 1000 - .2, i = this.mineT.length; if (i < this.w.length && u >= this.w[i][0]) this.strike(this.w[i][1]); } }
}
/** Le calage d'une copie sur le modèle, pour les dessiner l'une sous l'autre. */
function fit(want, got) { let best = -1, r = [1, got[0]?.[0] ?? 0]; for (let s = .84; s <= 1.17; s += .03) for (const g of got.slice(0, 3)) for (const w of want.slice(0, 3)) { const o = g[0] - w[0] * s; let v = 0; for (const [t, k] of want) if (got.some(([u, q]) => q === k && Math.abs(u - o - t * s) < .16)) v++; if (v > best) { best = v; r = [s, o]; } } return r; }
tamtam.demo = [6, (c, t) => {
  const H = [[.3, 0], [.6, 0], [.9, 1], [1.4, 0], [1.7, 1]], two = t > 3, u = two ? t - 3 : t, on = [0, 1].map(k => { const l = H.filter(e => e[1] === k && e[0] <= u); return l.length ? u - l.at(-1)[0] : 9; }); box(c, 2, 4, 96, 42, 7, T.cell); for (const [j, y] of [15, 34].entries()) { line(c, T.line, 1.4, [26, y], [93, y]); const done = j ? two : true, w = j ? u : two ? 9 : u; box(c, 7, y - 5.5, 11, 11, 2.6, COL[j ? 2 : 1]); if (done) for (const [a, k] of H) if (a <= w) dot(c, 30 + a * 33, y + (k ? 2 : -2), 4, COL[HUE[k]]); }
  skin(c, 27, 73, 20, 1, on[0]); skin(c, 73, 73, 20, 2, on[1]); if (two) for (const k of [0, 1]) if (on[k] < .25) { c.globalAlpha = 1 - on[k] / .25; dot(c, 27 + k * 46, 73, 7, T.ink); c.globalAlpha = 1; }
}];
