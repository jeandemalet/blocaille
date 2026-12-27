// Deux jeux de regard : l'avis de recherche, un visage dans une foule qui bouge ; le zoom arrière, un dessin vu de trop près.
import { T, COL, SLOT, text, shade } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { box, dot, line, inkOn } from '../core/kit.js';
import { k01, tip } from '../core/mini.js';
import { q as Q, o as O, l as L, p as P } from '../core/art.js';
import { vif } from './vif.js';
import { lab, say } from './savoir.js';
import { PLAN, trace } from './croquis.js';

const TAU = Math.PI * 2;

/* ---------- Avis de recherche ---------- */
const SKIN = ['#F3CDA8', '#E2AE80', '#B97B50', '#855334'], HAIR = ['#24201E', '#6B4226', '#D9A441', '#B5532A', '#B9BDC3'], WEAR = [1, 2, 3, 5, 6, 7];
/** Un visage : peau, coupe, cheveux, chapeau et sa couleur, lunettes, bouche, barbe. */
const FIELDS = ['skin', 'cut', 'hair', 'hat', 'hue', 'eye', 'mouth', 'beard'], SIZE = { skin: 4, cut: 5, hair: 5, hat: 5, hue: 6, eye: 3, mouth: 3, beard: 3 };
const person = r => ({ skin: r.int(4), cut: r.int(5), hair: r.int(5), hat: r() < .45 ? 1 + r.int(4) : 0, hue: r.int(6), eye: r() < .4 ? 1 + r.int(2) : 0, mouth: r.int(3), beard: r() < .3 ? 1 + r.int(2) : 0 });
/** Ce qui se voit vraiment : sans chapeau, sa couleur ne compte pas ; un chauve sans barbe n'a pas de couleur de cheveux. */
const sight = f => [f.skin, f.hat === 3 ? 9 : f.cut, f.cut || f.beard ? f.hair : 9, f.hat, f.hat ? f.hue : 9, f.eye, f.beard === 2 ? 9 : f.mouth, f.beard].join();
const face = (c, f, x, y, r) => {
  const h = HAIR[f.hair], k = '#16181D', w = COL[WEAR[f.hue]]; c.save(); c.translate(x, y); c.scale(r / 10, r / 10); c.lineCap = c.lineJoin = 'round';
  if (f.cut === 2) { c.fillStyle = h; c.beginPath(); c.roundRect(-9.6, -9, 19.2, 18.5, 8); c.fill(); } if (f.cut === 4) for (const s of [-1, 1]) dot(c, s * 8.8, -5.5, 3.7, h);
  dot(c, -7.9, .8, 1.9, SKIN[f.skin]); dot(c, 7.9, .8, 1.9, SKIN[f.skin]); c.fillStyle = SKIN[f.skin]; c.beginPath(); c.roundRect(-7.8, -8.6, 15.6, 17.4, 7.6); c.fill();
  if (f.beard === 2) { c.fillStyle = h; c.beginPath(); c.moveTo(-7.8, 0); c.lineTo(-7.8, 2.4); c.quadraticCurveTo(-7.4, 9.8, 0, 9.8); c.quadraticCurveTo(7.4, 9.8, 7.8, 2.4); c.lineTo(7.8, 0); c.quadraticCurveTo(5.4, 3, 0, 3); c.quadraticCurveTo(-5.4, 3, -7.8, 0); c.fill(); }
  if (f.cut && f.hat !== 3) { c.fillStyle = h; c.beginPath(); if (f.cut === 3) { for (let i = 0; i < 6; i++) { const a = Math.PI * (1.02 + i * .192); c.moveTo(0, -4); c.arc(Math.cos(a) * 7, -3.4 + Math.sin(a) * 6, 3.4, 0, TAU); } } else { c.moveTo(-8.3, -1.4); c.quadraticCurveTo(-9.2, -10.4, 0, -10.4); c.quadraticCurveTo(9.2, -10.4, 8.3, -1.4); if (f.cut === 1) { c.quadraticCurveTo(6.6, -5.6, 1, -5.4); c.quadraticCurveTo(-5, -5.4, -8.3, -1.4); } else { c.quadraticCurveTo(6, -5.4, 0, -5.4); c.quadraticCurveTo(-6, -5.4, -8.3, -1.4); } } c.fill(); }
  dot(c, -3, -.4, 1.15, k); dot(c, 3, -.4, 1.15, k); if (f.eye === 1) { c.strokeStyle = k; c.lineWidth = 1.1; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 3.4, -.4, 2.8, 0, TAU); c.stroke(); } c.beginPath(); c.moveTo(-.7, -.6); c.lineTo(.7, -.6); c.stroke(); } if (f.eye === 2) { box(c, -7, -2.6, 6.3, 4.4, 1.7, k); box(c, .7, -2.6, 6.3, 4.4, 1.7, k); box(c, -1.4, -2.1, 2.8, 1.2, 0, k); }
  if (f.beard === 2) { c.strokeStyle = SKIN[f.skin]; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-1.9, 5.6); c.lineTo(1.9, 5.6); c.stroke(); } else { c.strokeStyle = c.fillStyle = k; c.lineWidth = 1.2; c.beginPath(); if (f.mouth === 0) { c.moveTo(-2.4, 4.5); c.quadraticCurveTo(0, 6.7, 2.4, 4.5); c.stroke(); } else if (f.mouth === 1) { c.moveTo(-2, 5.3); c.lineTo(2, 5.3); c.stroke(); } else { c.arc(0, 5.2, 1.5, 0, TAU); c.fill(); } }
  if (f.beard === 1) { c.fillStyle = h; c.beginPath(); c.moveTo(0, 2.3); c.quadraticCurveTo(3, 1.6, 4.9, 4.4); c.quadraticCurveTo(2.2, 4.6, 0, 3.7); c.quadraticCurveTo(-2.2, 4.6, -4.9, 4.4); c.quadraticCurveTo(-3, 1.6, 0, 2.3); c.fill(); }
  if (f.hat === 1) { c.fillStyle = w; c.beginPath(); c.moveTo(-8.4, -4.8); c.quadraticCurveTo(-8, -12.2, 0, -12.2); c.quadraticCurveTo(8, -12.2, 8.4, -4.8); c.closePath(); c.fill(); box(c, -8.6, -6.4, 19.2, 2.5, 1.2, shade(w, -.25)); } if (f.hat === 2) { box(c, -11.2, -7.4, 22.4, 2.7, 1.3, shade(w, -.25)); box(c, -6.4, -15.6, 12.8, 9.2, 1.4, w); } if (f.hat === 3) { c.fillStyle = w; c.beginPath(); c.moveTo(-8.8, -3.8); c.quadraticCurveTo(-9, -12.8, 0, -12.8); c.quadraticCurveTo(9, -12.8, 8.8, -3.8); c.closePath(); c.fill(); box(c, -9.4, -6.6, 18.8, 3.6, 1.8, shade(w, .35)); dot(c, 0, -13.2, 2.4, shade(w, .35)); } if (f.hat === 4) { c.fillStyle = COL[3]; c.beginPath(); c.moveTo(-7.6, -5.4); c.lineTo(-8.6, -13.4); c.lineTo(-4.2, -9.6); c.lineTo(0, -14.6); c.lineTo(4.2, -9.6); c.lineTo(8.6, -13.4); c.lineTo(7.6, -5.4); c.closePath(); c.fill(); dot(c, 0, -7.6, 1.4, w); }
  c.restore();
};
/** Six façons de bouger, de plus en plus pénibles. */
const MOVES = ['rang', 'houle', 'files', 'manege', 'rebond', 'vrac'], LOOK = 1.35, tri = v => { v = (v % 2 + 2) % 2; return v < 1 ? v : 2 - v; };
const crowd = (r, k) => {
  const n = Math.min(54, 16 + k * 5), move = k < 2 ? MOVES[k] : r.pick(MOVES.slice(1)), t = person(r), seen = new Set([sight(t)]), l = []; let guard = 0;
  while (l.length < n - 1 && guard++ < 4000) { let f; if (r() < clamp(.25 + k * .06, 0, .7)) { f = { ...t }; for (let j = 1 + r.int(2); j--;) { const a = r.pick(FIELDS); f[a] = r.int(SIZE[a]); } } else f = person(r); const s = sight(f); if (s === sight(t)) continue; if (l.length < 40 && seen.has(s) && r() < .8) continue; seen.add(s); l.push(f); }
  const x = r.int(l.length + 1); l.splice(x, 0, t); return { l, x, move, p: l.map(() => [r(), r(), r.range(-1, 1), r.range(-1, 1)]), way: r() < .5 ? -1 : 1 };
};
const sizeOf = v => [v.S.w, v.S.h];
/** Où est le visage i, et de quelle taille, à l'instant t. */
const spot = (q, i, t, W, H) => {
  const n = q.l.length, C = Math.max(1, Math.round(Math.sqrt(n * W / H))), R = Math.ceil(n / C), w = W / C, h = H / R, X = i % C, Y = i / C | 0, r = Math.min(w, h) * .355, last = n - (R - 1) * C, off = Y === R - 1 ? (C - last) * w / 2 : 0, cx = (X + .5) * w + off, cy = (Y + .56) * h, u = q.way; t = Math.max(0, t - LOOK);
  if (q.move === 'rang') return [cx, cy, r];
  if (q.move === 'houle') return [W / 2 + (cx - W / 2) * (1 - .9 / C) + Math.sin(t * 1.5 + Y * .9) * w * .4 * u, cy + Math.cos(t * 1.1 + X * .7) * h * .16, r];
  if (q.move === 'files') { const L = W + w, s = (Y % 2 ? 1 : -1) * u * (5 + Y % 3 * 2.4), a = ((X + .5) * L / C + s * t) % L; return [(a < 0 ? a + L : a) - w / 2, cy, r]; }
  if (q.move === 'manege') { const k = Math.sqrt((i + .7) / n), a = i * 2.39996 + t * u * (.34 - k * .16), m = Math.min(W, H) / 2, z = Math.min(m * 1.62 / Math.sqrt(n), 11) * .72; return [W / 2 + Math.cos(a) * k * (W / 2 - z * 1.3), H / 2 + Math.sin(a) * k * (H / 2 - z * 1.4) + 1, z]; }
  const z = Math.min(Math.sqrt(W * H / n) * .36, 9), [a, b, vx, vy] = q.p[i], M = z * 1.35, fast = q.move === 'rebond' ? 1 : .16; const px = tri(a * 2 + t * fast * vx * .16), py = tri(b * 2 + t * fast * vy * .16); return [M + px * (W - 2 * M), M + 1 + py * (H - 2 * M - 1), z];
};
const poster = (c, f, x, y, s) => { box(c, x - s * .62, y - s * .72, s * 1.24, s * 1.44, s * .1, T.dark ? '#E9DDC4' : '#fff'); box(c, x - s * .5, y - s * .6, s, s * 1.0, s * .07, '#D9DEE5'); face(c, f, x, y - s * .03, s * .33); line(c, '#16181D', s * .05, [x - s * .34, y + s * .55], [x + s * .34, y + s * .55]); };
export const avis = vif({
  id: 'avis', name: 'Avis de recherche', cat: 'oeil', trio: true, rule: 'Regarde bien l\'affiche, puis trouve ce visage dans la foule avant les autres.', secs: 90, max: 24, gap: 1.7, size: lie => lie ? [150, 88] : [100, 150],
  how: 'Le visage recherché s\'affiche, puis la foule arrive. Chapeau, lunettes, barbe, cheveux : tout compte, et certains lui ressemblent beaucoup. La foule grossit à chaque fois et bouge de six façons. Une erreur te bloque un instant.',
  art: P('M3 2H21V22H3Z', 'Y') + O(12, 11, 5.2, 'P') + P('M6 9.5C6 4 18 4 18 9.5Z', 'R') + O(10, 11.5, .9, 'K') + O(14, 11.5, .9, 'K') + L('M8 19H16', 'K', 1.9),
  make: crowd, title: (q, t) => t < LOOK ? 'Recherché' : '', good: (q, a) => a === q.x, solve: q => q.x, slow: 7.5, fast: 2.6, hold: () => LOOK, hard: q => .55 + q.l.length * .013,
  play(c, q, t, v) {
    const [W, H] = sizeOf(v), end = v.end, k = ease.io(k01(t, LOOK - .3, LOOK + .1)), at = q.l.map((_, i) => spot(q, i, end ? v.stopT ??= t : (v.stopT = undefined, t), W, H)); if (k < 1) { const s = 62; c.save(); c.globalAlpha = 1 - k; const z = ease.back(clamp(t / .3, 0, 1)); c.translate(W / 2, H / 2); c.scale(z, z); poster(c, q.l[q.x], 0, 0, s); c.restore(); } if (t < LOOK - .25) return;
    q.l.forEach((f, i) => { if (end && i === q.x) return; const [x, y, r] = at[i], a = ease.back(clamp((t - LOOK + .25 - (i * 7 % q.l.length) * .008) / .26, 0, 1)); if (a <= 0) return; c.save(); c.globalAlpha = end ? .16 : v.no?.a === i && performance.now() - v.no.t < 1600 ? .3 : 1; face(c, f, x, y, r * a); c.restore(); if (!end && v.no?.a === i && performance.now() - v.no.t < 1600) { line(c, COL[1], 1.6, [x - 3, y - 3], [x + 3, y + 3]); line(c, COL[1], 1.6, [x + 3, y - 3], [x - 3, y + 3]); } });
    if (end) { const [x, y, r] = at[q.x], z = ease.back(clamp((performance.now() - end.t) / 260, 0, 1)), col = end.by === null ? T.ink : COL[SLOT[end.by]]; dot(c, x, y, r * (1.2 + .55 * z), col); face(c, q.l[q.x], x, y + r * .08, r * (1 + .22 * z)); }
  },
  hit(q, x, y, v) { const [W, H] = sizeOf(v), t = v.age; let a = null, near = 1e9; q.l.forEach((_, i) => { const [X, Y, r] = spot(q, i, t, W, H), d = Math.hypot(x - X, y - Y) / r; if (d < 1.45 && (d < 1 || d < near)) { if (d < 1 || near >= 1) a = i; near = Math.min(near, d); } }); return a; }, where: (q, a, v) => spot(q, a, v.age, ...sizeOf(v)),
});
{ const M = { skin: 0, cut: 1, hair: 1, hat: 1, hue: 0, eye: 1, mouth: 0, beard: 1 }, l = [{ ...M, hat: 0 }, { ...M, hat: 3, hue: 1 }, { ...M, eye: 0, beard: 2 }, { ...M, skin: 2, cut: 3, hair: 0, hat: 0 }, M, { ...M, cut: 2, hair: 2, hat: 0, eye: 0, beard: 0 }, { ...M, hue: 3 }, { ...M, hat: 2, hue: 4, eye: 2 }, { ...M, skin: 1, cut: 4, hair: 3, hat: 0, beard: 0, eye: 0 }];
  avis.demo = [5.4, (c, t) => { const k = ease.io(k01(t, 1.2, 1.6)); if (k < 1) { c.save(); c.globalAlpha = 1 - k; poster(c, M, 50, 52, 52 * ease.back(k01(t, 0, .3))); c.restore(); } if (t < 1.3) return; const won = t > 4; l.forEach((f, i) => { const x = 20 + i % 3 * 30 + Math.sin(t * 1.6 + (i / 3 | 0)) * 7, y = 21 + (i / 3 | 0) * 31, a = ease.back(k01(t, 1.3 + i * .03, 1.6 + i * .03)); c.save(); if (won && i !== 4) c.globalAlpha = .18; if (won && i === 4) dot(c, x, y, 16, COL[2]); face(c, f, x, y, 9.5 * a); c.restore(); }); if (t > 3 && t < 4.4) tip(c, 50 + Math.sin(t * 1.6 + 1) * 7, 54, k01(t, 3.7, 4)); }]; }

/* ---------- Zoom arrière ---------- */
const WORDS = Object.keys(PLAN), OUT = 11, DEEP = 9, worth = t => clamp(5 - Math.floor(t / 2.6), 1, 5), memo = new Map(), strokes = w => { if (!memo.has(w)) memo.set(w, trace(w)); return memo.get(w); };
const shot = (c, q, t, W, H) => { const k = 1 - clamp(t / OUT, 0, 1), z = Math.exp(Math.log(DEEP) * k ** .8), s = Math.min(W, H) / 200 * .94, f = clamp((z - 1) / (DEEP - 1), 0, 1), cx = lerp(100, q.at[0], Math.min(1, f * 3)), cy = lerp(100, q.at[1], Math.min(1, f * 3)); c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 7); c.clip(); box(c, 0, 0, W, H, 0, '#fff'); c.translate(W / 2, H / 2); c.rotate(q.a * f); c.scale(z * s, z * s); c.translate(-cx, -cy); for (const e of strokes(q.w)) line(c, COL[e.col] ?? '#16181D', 7.5, ...e.p); c.restore(); };
export const zoom = vif({
  id: 'zoom', name: 'Zoom arrière', cat: 'oeil', trio: true, rule: 'Un dessin vu de beaucoup trop près. Il s\'éloigne : reconnais-le le premier.', secs: 90, max: OUT + 3, gap: 1.8, wide: true, slow: 8, fast: 3.4, stun: 2600, size: lie => lie ? [116, 100] : [112, 92],
  how: 'Plus tu réponds tôt, plus tu gagnes : cinq points au plus près, un seul quand on voit tout. Une erreur te bloque un long moment. Le dessin, l\'endroit et l\'angle changent à chaque fois.',
  art: Q(2, 2, 20, 'W', 3) + O(10.5, 10.5, 5.6, 'B') + O(10.5, 10.5, 3.3, 'W') + L('M15 15L20 20', 'B', 3),
  make(r) { const w = r.sac(WORDS), o = r.shuffle([w, ...r.shuffle(WORDS.filter(e => e !== w)).slice(0, 5)]), l = strokes(w), e = r.pick(l), at = r.pick(e.p); return { w, o, k: o.indexOf(w), at, a: r.range(-1.2, 1.2) }; },
  n: q => q.o.length, good: (q, a) => a === q.k, solve: q => q.k, pts: (q, a, from, t) => worth(t - from), title: () => 'Qu\'est-ce que c\'est ?', lab,
  play(c, q, t, v) { const [W, H] = sizeOf(v); if (v.end) v.stopT = Math.min(OUT, (v.stopT ?? t) + .35); else v.stopT = t; shot(c, q, v.stopT, W, H); if (!v.end) { const n = worth(t); box(c, W - 17, 4, 13, 13, 4, COL[3]); text(c, String(n), W - 10.5, 11, 8.5, '#16181D', { w: 800 }); } },
});
zoom.demo = [6, (c, t) => { const q = { w: 'Escargot', at: strokes('Escargot')[0].p[30], a: .8 }; c.save(); c.translate(3, 3); shot(c, q, t * 2.3, 94, 62); c.restore(); ['Escargot', 'Horloge'].forEach((s, i) => { const on = !i && t > 4.2, x = 3 + i * 48; box(c, x, 70, 46, 22, 5, on ? COL[2] : T.cell); c.save(); c.translate(x + 23, 81); say(c, s, 41, 18, 9, on ? inkOn(2) : T.ink); c.restore(); }); if (t > 3.2 && t < 4.7) tip(c, 26, 84, k01(t, 3.9, 4.2)); }];
export { face, person };
