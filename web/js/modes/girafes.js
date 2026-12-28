// Les girafes : un seul arbre pour tout le monde. La tête suit le doigt avec de l'élan, chaque fruit allonge le cou, et un coup de tête fait lâcher un fruit au voisin.
import { T, COL, SLOT, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, dot, line, tip, k01 } from '../core/mini.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { Theatre } from './theatre.js';
import { tag, shout, twice, INK, CREAM, TAU } from './bonhomme.js';

const SECS = 84, DBL = 69, BASE = 27, L0 = 44, LMAX = 82, TOP = 124, RIPE = 2.4, ROT = 9, GONE = 11.5, WALK = 1.5, SWAPS = [26, 51], HEAD = 5, r1 = v => Math.round(v * 10) / 10;
const SHOW = { vent: ['Coup de vent', 5, 8], pluie: ['Pluie de fruits', 7, 7], hoquet: ['Tout le monde a le hoquet', 4, 8], or: ['Que des fruits d\'or', 3, 7] };
const theatre = seed => new Theatre(seed, SHOW, { first: 13, gap: 17, n: 3, until: DBL - 6, salt: 8950 });
const row = n => Array.from({ length: n }, (_, i) => 50 + (i - (n - 1) / 2) * Math.min(26, 84 / n));
/** Ce que vaut un fruit mûr selon sa hauteur. */
const prize = y => y > 92 ? 5 : y > 70 ? 3 : 2;
/** Où en est un fruit à l'instant t : sa sorte et sa place. f : fruit, o : or, n : nid, t : fruit qui tombe. */
const state = (f, t) => { const u = t - f.t; if (f.k === 't') { const y = f.y - 9 * u - 20 * u * u; return { s: y < 3 ? 'fini' : 'mur', x: f.x, y }; } if (f.k === 'o') return { s: u > 6 ? 'fini' : 'or', x: f.x, y: f.y }; if (f.k === 'n') return { s: u > 12 ? 'fini' : 'nid', x: f.x, y: f.y }; return { s: u > GONE ? 'fini' : u > ROT ? 'pourri' : u > RIPE ? 'mur' : 'vert', x: f.x, y: f.y }; };
/** Le cou d'une girafe : la courbe de l'épaule à la tête, plus ou moins molle selon ce qu'il reste de longueur. */
const neck = (b, u) => { const d = Math.hypot(b.x - b.bx, b.y - BASE), slack = Math.max(0, b.L - d), s = b.x >= b.bx ? 1 : -1, cx = lerp(b.bx, b.x, .28) - s * slack * .34, cy = lerp(BASE, b.y, .62) + slack * .12, v = 1 - u; return [v * v * b.bx + 2 * v * u * cx + u * u * b.x, v * v * BASE + 2 * v * u * cy + u * u * b.y]; };

/** Le troupeau : le même calcul chez l'hôte et sur chaque téléphone. */
class Herd {
  constructor(ids) { const X = row(ids.length); this.l = ids.map((id, i) => ({ id, bx: X[i], fx: X[i], tx: X[i], w: -9, x: X[i], y: BASE + L0 * .8, vx: 0, vy: 0, qx: X[i], qy: BASE + L0 * .8, L: L0, daze: -9, safe: -9 })); this.b = new Map(this.l.map(b => [b.id, b])); this.ev = []; }
  mass(b) { return 1 + (b.L - L0) / (LMAX - L0) * 1.25; }
  place(order, t) { const X = row(order.length); order.forEach((id, i) => { const b = this.b.get(id); if (b) { b.fx = b.bx; b.tx = X[i]; b.w = t; } }); }
  step(dt, t, wind = 0, hic = false) {
    const l = this.l; for (const b of l) {
      const u = clamp((t - b.w) / WALK, 0, 1), ox = b.bx; b.bx = lerp(b.fx, b.tx, ease.io(u)); const m = this.mass(b), k = t < b.daze ? 6 : 78 / m, c = 2 * Math.sqrt(k) * (t < b.daze ? .16 : .5); let X = clamp(b.qx, 3, 97) - b.bx, Y = clamp(b.qy, 6, TOP) - BASE; const d = Math.hypot(X, Y), R = b.L * .985; if (d > R) { X *= R / d; Y *= R / d; }
      b.vx += ((b.bx + X - b.x) * k - b.vx * c + wind * 230) * dt; b.vy += ((BASE + Y - b.y) * k - b.vy * c - (t < b.daze ? 40 : 0)) * dt; if (hic) b.vy += 62; b.x += b.vx * dt + (b.bx - ox) * .7; b.y += b.vy * dt; const dx = b.x - b.bx, dy = b.y - BASE, D = Math.hypot(dx, dy); if (D > b.L) { b.x = b.bx + dx / D * b.L; b.y = BASE + dy / D * b.L; const v = (b.vx * dx + b.vy * dy) / D; if (v > 0) { b.vx -= dx / D * v; b.vy -= dy / D * v; } } if (b.y < 6) { b.y = 6; b.vy = Math.max(0, b.vy); } b.x = clamp(b.x, 5, 95);
    }
    for (let i = 0; i < l.length; i++) for (let j = 0; j < l.length; j++) {
      if (i === j) continue; const a = l[i], b = l[j]; if (j > i) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .1; if (d < HEAD * 1.75) { const x = dx / d, y = dy / d, q = HEAD * 1.75 - d, M = this.mass(a), N = this.mass(b); a.x -= x * q * .5; a.y -= y * q * .5; b.x += x * q * .5; b.y += y * q * .5; const va = a.vx * x + a.vy * y, vb = -(b.vx * x + b.vy * y), v = va + vb; if (v > 0) { const J = 1.75 * v * M * N / (M + N); a.vx -= x * J / M; a.vy -= y * J / M; b.vx += x * J / N; b.vy += y * J / N; this.ev.push(['choc', va > vb ? a : b, va > vb ? b : a, v, (a.x + b.x) / 2, (a.y + b.y) / 2]); } } }
      for (let k = 2; k < 8; k++) { const [x, y] = neck(b, k / 9), dx = a.x - x, dy = a.y - y, d = Math.hypot(dx, dy) || .1; if (d < 5) { const f = (5 - d) * 210 * dt; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f * .25; } }
    }
  }
}

export const girafes = {
  id: 'girafes', name: 'Les girafes', cat: 'adresse', secs: SECS, referee: true, trio: true, min: 2,
  rule: 'Attrape les fruits mûrs avec ta tête. Chaque bouchée allonge ton cou.',
  how: 'Glisse le doigt n\'importe où, ta tête suit avec de l\'élan. Un fruit mûr vaut deux, trois ou cinq points selon sa hauteur, un fruit d\'or huit, mais un fruit marron en coûte deux et un nid d\'abeilles trois. Plus ton cou est long, plus tu montes haut, et plus ta tête est lourde. Un coup de tête bien lancé sonne l\'autre et lui fait lâcher un fruit. Les girafes changent de place deux fois. Les quinze dernières secondes comptent double.',
  art: P('M1 2H23V6Q20 9 17 6.500Q14 9.500 11 6.500Q8 9 5 6.500Q3 8 1 6Z', 'L') + O(17.500, 9, 1.9, 'R') + P('M5 22V15H11L12.500 10H15.500L14 22H12V18H7V22Z', 'O') + Q(11.600, 7.600, 5.2, 'O', 1.6) + L('M12.800 7.500V5.800M15 7.500V5.800', 'O', 1.1) + O(14.600, 9.700, .8, 'K') + O(8, 16.500, .9, 'Y') + O(13, 14, .8, 'Y'),
  demo: [6, (c, t) => tree(c, t)],
  server(s) {
    const H = new Herd(s.rng.shuffle([...s.ids])), r = s.rng, th = theatre(s.seed), F = new Map(), n = s.ids.length, hx = new Map(); let old = 0, no = 0, next = .2, bag = [], tick = 0, swap = 0, hop = 0, nest = 9 + r() * 5, gold = 12 + r() * 6; const two = () => s.t() > DBL ? 2 : 1, live = b => s.alive().includes(b.id);
    const grow = (k, x, y, t) => { F.set(++no, { k, x, y, t }); s.all({ fr: [no, k, r1(x), r1(y), Math.round(t * 100) / 100] }); };
    /** Un fruit à portée d'une girafe, chacune son tour. */
    const bud = (t, k) => { if (!bag.length) bag = r.shuffle(H.l.filter(live).map(b => b.id)); const b = H.b.get(bag.pop()); if (!b) return; for (let i = 0; i < 9; i++) { const a = Math.PI / 2 + (r() - .5) * 1.7, d = b.L * (.5 + r() * .47) + (r() < .2 ? 9 : 0), x = clamp(b.tx + Math.cos(a) * d, 6, 94), y = clamp(BASE + Math.sin(a) * d, 46, 112); if ([...F.values()].every(f => Math.hypot(f.x - x, f.y - y) > 9) && H.l.every(o => Math.hypot(o.x - x, o.y - y) > 9)) return grow(k, x, y, t); } };
    return {
      init() { s.all({ pl: H.l.map(b => b.id), w: -9 }); },
      lost(id) { H.l = H.l.filter(b => b.id !== id); H.b.delete(id); s.all({ by: id }); },
      on(id, d) { const b = H.b.get(id); if (b && Array.isArray(d.q)) { b.qx = clamp(+d.q[0] || 0, 0, 100); b.qy = clamp(+d.q[1] || 0, 0, TOP); } },
      tick(t) {
        const dt = clamp(t - old, 0, .12); old = t; th.tick(t); const wind = th.has('vent') ? Math.sin(t * 2.1) : 0, hic = th.has('hoquet') && t > hop; if (hic) { hop = t + 1.5; s.all({ hq: 1 }); } for (let i = 0; i < 4; i++) H.step(dt / 4, t, wind, hic && !i);
        if (swap < SWAPS.length && t > SWAPS[swap] && n > 1) { swap++; const X = H.l.slice().sort((a, b) => a.tx - b.tx).map(b => b.id), j = X.length < 4 ? 1 : 1 + r.int(X.length - 1), o = X.map((_, i) => X[(i + j) % X.length]); if (X.length > 3 && r() < .5) o.reverse(); H.place(o, t); s.all({ pl: o, w: Math.round(t * 100) / 100 }); }
        for (const [, a, b, v, x, y] of H.ev.splice(0)) { if (v < 115 || t < b.safe) continue; b.daze = t + .75; b.safe = t + 4; const have = Math.min(2, s.score[b.id] ?? 0); if (have) { s.add(b.id, -have); grow('t', clamp(b.x, 6, 94), b.y + 3, t); } s.all({ cx: [a.id, b.id, have, r1(x), r1(y), Math.round(t * 100) / 100] }); }
        const pool = [...F.values()].filter(f => f.k !== 't').length; if (t > next && pool < n * 2 + 3 && t < SECS - 2) { next = t + (th.has('or') ? 1 : 2) / Math.sqrt(n) * (.7 + r() * .6); bud(t, th.has('or') ? 'o' : 'f'); } if (th.has('pluie') && r() < dt * (1.3 + n * .7)) grow('t', 6 + r() * 88, 116, t); if (t > gold) { gold = t + 12 + r() * 6; bud(t, 'o'); } if (t > nest && t < DBL) { nest = t + 13 + r() * 7; bud(t, 'n'); }
        for (const [i, f] of F) { const e = state(f, t); if (e.s === 'fini') { F.delete(i); continue; } if (e.s === 'vert') continue; let w = null, m = HEAD + 1.4; for (const b of H.l) { const d = Math.hypot(b.x - e.x, b.y - e.y); if (d < m && t > b.daze && live(b) && !(f.k === 't' && t - f.t < .35)) { m = d; w = b; } } if (!w) continue; F.delete(i); let v = e.s === 'or' ? 8 : e.s === 'pourri' ? -2 : e.s === 'nid' ? -3 : f.k === 't' ? 3 : prize(f.y); v *= two(); if (v < 0) v = -Math.min(-v, s.score[w.id] ?? 0); s.add(w.id, v); if (e.s === 'nid') w.daze = t + 1.3; else if (e.s !== 'pourri') w.L = Math.min(LMAX, w.L + 2.4); s.all({ e: [i, w.id, v, e.s, r1(w.L)] }); }
        if (tick++ % 2 === 0) s.all({ s: [Math.round(t * 1000) / 1000, ...H.l.flatMap(b => [b.id, r1(b.x), r1(b.y), Math.round(b.vx), Math.round(b.vy), Math.round(b.qx), Math.round(b.qy)])] });
      },
    };
  },
  client: g => new Savanna(g),
  bot(b) {
    const F = new Map(), pos = new Map(), Lv = b.level, r = b.rng, X = row(b.ids.length); let LN = L0, bx = 50, next = .5 + r() * .5, goal = null, till = 0, butt = 0, daze = 0; const say = (x, y) => b.send({ q: [r1(x), r1(y)] });
    return {
      on(_, d) { if (d.fr) { const [i, k, x, y, t] = d.fr; F.set(i, { k, x, y, t }); } if (d.e) { F.delete(d.e[0]); if (d.e[1] === b.id) { LN = d.e[4]; goal = null; next = Math.min(next, b.t() + .1 + (1 - Lv) * .35); } } if (d.pl) { const i = d.pl.indexOf(b.id); if (i >= 0) bx = X[i]; } if (d.s) for (let i = 1; i < d.s.length; i += 7) pos.set(d.s[i], [d.s[i + 1], d.s[i + 2]]); if (d.by !== undefined) pos.delete(d.by); if (d.cx?.[1] === b.id) daze = b.t() + .8; },
      tick(t) {
        const p = pos.get(b.id); if (!p || t < next || t < daze) return; next = t + .12 + (1 - Lv) * .2; if (t < butt) return; if (goal && (!F.has(goal) || state(F.get(goal), t).s === 'fini' || state(F.get(goal), t).s === 'pourri' && Lv > .3 || t > till)) goal = null;
        if (!goal) { let top = 0; for (const [i, f] of F) { const e = state(f, t); if (e.s === 'fini') { F.delete(i); continue; } const v = e.s === 'or' ? 8 : e.s === 'mur' ? f.k === 't' ? 2.4 : prize(f.y) : e.s === 'vert' ? RIPE - t + f.t < Lv * .5 ? 1.4 : 0 : r() < (1 - Lv) * .07 ? 3 : 0; if (!v || Math.hypot(e.x - bx, e.y - BASE) > LN + HEAD) continue; let d = Math.hypot(e.x - p[0], e.y - p[1]); for (const [id, q] of pos) if (id !== b.id && Math.hypot(q[0] - e.x, q[1] - e.y) < d * .6) d += 14 * Lv; const q = v / (12 + d) * (1 + (r() - .5) * 1.2 * (1 - Lv)); if (q > top) { top = q; goal = i; } } till = t + 2.4; }
        const f = goal && F.get(goal); if (f) { const e = state(f, t + (f.k === 't' ? .3 : 0)), m = (1 - Lv) * 9; let x = e.x + (r() - .5) * m, y = e.y + (r() - .5) * m; if (e.s === 'vert') { y -= 9; } return say(x, y); }
        const foe = [...pos].filter(([id, q]) => id !== b.id && Math.hypot(q[0] - bx, q[1] - BASE) < LN && Math.hypot(q[0] - p[0], q[1] - p[1]) < 34)[0]; if (foe && r() < .12 + Lv * .22) { butt = t + .45; const q = foe[1], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return say(q[0] + (q[0] - p[0]) / d * 26, q[1] + (q[1] - p[1]) / d * 26); } if (r() < .1) say(bx + (r() - .5) * 26, BASE + LN * (.6 + r() * .25));
      },
    };
  },
};

/* ---------- Dessin : tout en unités du monde, vers le haut ---------- */
const FRUIT = { mur: '#C5402D', or: '#F2C230', pourri: '#6E5443', vert: '#A9CC52' };
function fruit(c, f, t, x, y) {
  const e = state(f, t), u = t - f.t; if (e.s === 'fini') return; const X = x ?? e.x, Y = -(y ?? e.y), hang = f.k !== 't', sw = Math.sin(t * 2.2 + f.x) * .1; c.save(); c.translate(X, Y); if (hang) { c.rotate(sw); line(c, '#8A5A44', .7, [0, -2], [0, -7.5]); c.fillStyle = '#7FA32A'; c.beginPath(); c.ellipse(2.2, -5, 2.4, 1.2, -.5, 0, TAU); c.fill(); } else c.rotate(u * 5);
  if (e.s === 'nid') { c.scale(1 + Math.sin(t * 20) * .02, 1); for (const [w, h] of [[2.4, -3.6], [3.8, -1.6], [4.3, .6], [3.4, 2.6], [1.9, 4.2]]) box(c, -w, h - 1.05, w * 2, 2.1, 1, h > 0 && h < 1 ? '#D9A03A' : '#C98B2E'); dot(c, 0, 1.6, 1.15, INK); c.restore(); for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; bee(c, X + Math.cos(a) * 7, Y + Math.sin(a * 1.4) * 4.5, 1.1, t); } return; }
  const ripe = clamp(u / RIPE, 0, 1), s = f.k === 'f' ? lerp(1.5, 3.7, ripe) : f.k === 'o' ? 4.1 * ease.back(clamp(u / .3, 0, 1)) : 3.5, fresh = e.s === 'mur' && hang ? 1 + .16 * Math.max(0, 1 - (u - RIPE) * 3) : 1, col = FRUIT[e.s]; dot(c, 0, 0, s * fresh, col); if (e.s !== 'pourri') dot(c, -s * .3, -s * .35, s * .26, shade(col, .45)); else { dot(c, s * .3, s * .2, s * .24, '#4A372C'); dot(c, -s * .35, s * .35, s * .16, '#4A372C'); for (let i = 0; i < 2; i++) { const a = t * 6 + i * 3; dot(c, Math.cos(a) * 5.4, -3 + Math.sin(a * 1.6) * 2, .6, INK); } }
  if (e.s === 'mur' && hang && u > ROT - 1.6 && Math.sin(t * 16) > 0) dot(c, 0, 0, s, FRUIT.pourri); if (e.s === 'or') for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + t * 1.5; line(c, '#F2C230', .8, [Math.cos(a) * 5.4, Math.sin(a) * 5.4], [Math.cos(a) * 6.9, Math.sin(a) * 6.9]); } c.restore();
}
const bee = (c, x, y, s, t) => { dot(c, x, y - s * .9, s * .8, 'rgba(255,255,255,.75)'); dot(c, x, y, s, '#F2C230'); line(c, INK, s * .5, [x, y - s * .8], [x, y + s * .8]); };
/** Une girafe : b porte son épaule, sa tête et la longueur de son cou. */
function giraffe(c, b, k, t, { gape = 0, daze = false, joy = false, walk = 0, bees = false, dim = 1 } = {}) {
  const col = COL[k], dark = shade(col, -.28), pale = shade(col, .4), old = c.globalAlpha; c.globalAlpha = old * dim; const s = b.face ?? 1, X = b.bx, W = walk ? 1 : 0; c.lineJoin = 'round'; for (const [d, p] of [[-6.4, 0], [-3, 2], [3, 1], [6.4, 3]]) { const u = W ? Math.sin(t * 17 + p * 1.6) * 2.4 : 0; line(c, p % 2 ? col : dark, 2.7, [X + d, -14], [X + d + u, -1.4]); box(c, X + d + u - 1.7, -1.9, 3.4, 1.9, .7, INK); }
  line(c, dark, 1.1, [X - s * 9, -20], [X - s * 12, -15 + Math.sin(t * 4) * 1.2]); dot(c, X - s * 12, -14.6 + Math.sin(t * 4) * 1.2, 1.1, INK); box(c, X - 9.5, -24, 19, 12.5, 4.5, col); for (const [x, y, r] of [[-5.6, -20, 1.9], [-.8, -16, 2.1], [4.6, -19.5, 1.7], [6, -14.8, 1.2]]) dot(c, X + x * s, y, r, dark);
  // le cou, en tranches tachées
  const n = 13, pts = Array.from({ length: n + 1 }, (_, i) => neck(b, i / n)); c.strokeStyle = col; c.lineCap = 'round'; for (let i = 0; i < n; i++) { c.lineWidth = lerp(7.6, 4.8, i / n); c.beginPath(); c.moveTo(pts[i][0], -pts[i][1]); c.lineTo(pts[i + 1][0], -pts[i + 1][1]); c.stroke(); } for (let i = 1; i < n; i++) dot(c, pts[i][0] + (i % 2 ? 1 : -1) * .9, -pts[i][1], lerp(1.7, 1, i / n), dark);
  // la tête
  const a = clamp(b.vy * -.006 * s, -.5, .5); c.save(); c.translate(b.x, -b.y); c.scale(s, 1); c.rotate(a + (daze ? Math.sin(t * 18) * .25 : 0)); for (const d of [-1.9, .9]) { line(c, col, 1.3, [d, -3], [d - .3, -7]); dot(c, d - .3, -7.3, 1.15, INK); } c.fillStyle = pale; c.beginPath(); c.ellipse(-4.6, -3, 2.5, 1.2, .5, 0, TAU); c.fill(); if (gape > .05) { box(c, .6, 1, 7, 2.2 + gape * 2.6, 1.3, shade(col, -.4)); line(c, '#E37A80', 1.6, [3, 2.4 + gape * 1.4], [8.4 + gape * 2.2, 3 + gape]); } box(c, -4.6, -4.4, 9.4, 8, 2.8, col); box(c, 1.6, -1.4, 7, 5 - gape * 1.6, 2.1, pale); dot(c, 7, -.1, .55, INK); dot(c, 5.4, -.1, .55, INK);
  if (daze) for (const u of [-1, 1]) line(c, INK, .8, [-1.1, -2.6 - u * 1.2], [1.5, -2.6 + u * 1.2]); else if (joy) { c.strokeStyle = INK; c.lineWidth = .9; c.beginPath(); c.arc(.3, -1.6, 1.4, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } else { dot(c, .3, -2.2, 1.9, '#fff'); dot(c, .9, -2.2, 1, INK); } c.restore(); if (daze) for (let i = 0; i < 3; i++) { const u = t * 5 + i * 2.1; dot(c, b.x + Math.cos(u) * 7, -b.y - 9 + Math.sin(u) * 1.8, 1, COL[3]); } if (bees) for (let i = 0; i < 5; i++) { const u = t * 7 + i * 1.26; bee(c, b.x + Math.cos(u) * 8, -b.y + Math.sin(u * 1.3) * 7, 1.1, t); } c.globalAlpha = old;
}
/** L'herbe et l'arbre. lo, hi : jusqu'où dessiner à gauche, à droite ; up : jusqu'où le feuillage monte. */
function scene(c, seed, lo, hi, up, t, wind = 0) {
  const r = rng(mix(seed, 31)), D = T.dark, leaf = [['#5F7A2C', '#6E8C33', '#7FA03D'], ['#B9D672', '#A9CB5C', '#C8E08B']][D ? 0 : 1]; box(c, lo, -5, hi - lo, 60, 0, D ? '#2C3122' : '#DCE6C0'); box(c, lo, -5, hi - lo, 1.2, 0, D ? '#3C4430' : '#C6D59E'); for (let i = 0; i < 12; i++) { const x = lerp(lo, hi, r()); for (const d of [-1, 0, 1]) line(c, D ? '#4A5438' : '#B7CB84', .8, [x + d, 6 + r() * 6], [x + d * 2, 2 + r() * 2]); }
  const bark = D ? '#4B3A30' : '#D9BFA6'; c.strokeStyle = bark; c.lineCap = 'round'; for (const [x, y, X, Y, w] of [[50, 0, 50, 50, 9], [50, 42, 26, 78, 5.5], [50, 46, 76, 82, 5.5], [50, 50, 52, 96, 5]]) { c.lineWidth = w; c.beginPath(); c.moveTo(x, -y); c.quadraticCurveTo(lerp(x, X, .2), -lerp(y, Y, .7), X, -Y); c.stroke(); }
  for (let z = 0; z < 3; z++) for (let i = 0; i < 15; i++) { const x = lerp(lo - 4, hi + 4, (i + r() * .8) / 15), y = 126 - z * 17 + r() * 11 + Math.sin(x * .09) * 5, w = 13 + r() * 8, s = Math.sin(t * 1.3 + i + z) * .6 + wind * (4 - z); c.globalAlpha = z ? .55 : 1; box(c, x - w / 2 + s, -y - w * .35, w, w * .7, w * .3, leaf[z]); c.globalAlpha = 1; } if (up > 126) box(c, lo, -up - 4, hi - lo, up - 122, 0, leaf[0]);
}
/** Vignette : la bleue mange, son cou s'allonge, et elle sonne la rouge pour le fruit d'or. */
function tree(c, t) {
  const Z = .74; c.save(); c.translate(50 - 50 * Z, 97); c.scale(Z, Z); scene(c, 5, -20, 120, 150, t); const path = (l, t) => { for (let i = 1; i < l.length; i++) if (t < l[i][0]) { const a = l[i - 1], b = l[i], u = ease.io(k01(t, a[0], b[0])); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; } return l.at(-1).slice(1); };
  const A = path([[0, 30, 60], [.6, 30, 60], [1.1, 18, 70], [1.6, 24, 66], [2.3, 44, 78], [2.8, 38, 72], [3.6, 34, 76], [3.9, 60, 92], [4.3, 56, 90], [4.9, 52, 104], [6, 46, 92]], t), B = path([[0, 76, 66], [1.2, 80, 74], [2, 72, 80], [3.6, 65, 92], [3.92, 65, 92], [4.15, 84, 78], [4.8, 82, 60], [6, 78, 62]], t), LA = L0 + (t > 1.1 ? 5 : 0) + (t > 2.3 ? 6 : 0) + (t > 4.9 ? 9 : 0); const F = [[18, 71, 1.1, 'f'], [45, 79, 2.3, 'f'], [52, 105, 4.9, 'o'], [90, 88, 9, 'f'], [68, 60, 9, 'f']];
  const a = { bx: 30, x: A[0], y: A[1], L: Math.max(LA, Math.hypot(A[0] - 30, A[1] - BASE)), vx: 0, vy: 0, face: 1 }, b = { bx: 74, x: B[0], y: B[1], L: Math.max(52, Math.hypot(B[0] - 74, B[1] - BASE)), vx: 0, vy: 0, face: -1 }; for (const [x, y, e, k] of F) if (t < e) fruit(c, { k, x, y, t: k === 'o' ? t - 1 : -4 }, k === 'o' ? t : Math.min(t, 1)); const close = F.some(f => t < f[2] && t > f[2] - .3); giraffe(c, b, 1, t, { daze: t > 3.92 && t < 5.4 }); giraffe(c, a, 2, t, { gape: close ? 1 : 0, joy: t > 4.9 }); if (t > 3.9 && t < 4.2) for (let i = 0; i < 6; i++) { const q = i * TAU / 6, u = (t - 3.9) / .3; line(c, '#fff', 1.4, [64 + Math.cos(q) * (4 + u * 5), -92 + Math.sin(q) * (4 + u * 5)], [64 + Math.cos(q) * (7 + u * 9), -92 + Math.sin(q) * (7 + u * 9)]); } c.restore(); if (t < 3.6) tip(c, 14 + (A[0] - 18) * .5, 94 - (A[1] - 60) * .4, 1);
}

class Savanna {
  constructor(g) { this.g = g; this.H = new Herd(g.ids); this.th = theatre(g.seed); this.F = new Map(); this.f = null; this.said = 0; this.say = null; this.joy = {}; this.bees = {}; this.first = true; }
  get me() { return this.H.b.get(this.g.id); }
  layout() { const A = this.g.area, land = !!this.g.bar, u = this.u = Math.min(A.w / 100, (A.h - (land ? 6 : 60)) / 126); this.x0 = A.x + (A.w - 100 * u) / 2; this.y0 = A.y + A.h - (land ? 8 * u : Math.max(9 * u, Math.min(96, (A.h - 126 * u) * .55))); }
  px(x, y) { return { x: this.x0 + x * this.u, y: this.y0 - y * this.u }; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, H = this.H, now = performance.now() / 1000, t = g.t();
    if (d.pl) { H.place(d.pl, d.w); if (d.w < 0) for (const b of H.l) { b.bx = b.fx = b.tx; b.x = b.qx = b.tx; b.y = b.qy = BASE + L0 * .8; } else { this.f = null; g.sfx('swish', { rate: .7 }); g.buzz('twice'); this.say = { s: 'On change de place', t: now, col: COL[6], ink: '#fff', dur: 1.2 }; } }
    if (d.fr) { const [i, k, x, y, t] = d.fr; this.F.set(i, { k, x, y, t }); if (k === 'o' && !this.th.has('or')) { g.sfx('flag', { vol: .5, rate: 1.4 }); } }
    if (d.by !== undefined) { H.l = H.l.filter(b => b.id !== d.by); H.b.delete(d.by); }
    if (d.hq) { for (const b of H.l) b.vy += 62; g.sfx('pop', { rate: 1.5, vol: .5 }); g.buzz('click'); }
    if (d.s) { const late = clamp(t - d.s[0], 0, .22); for (let i = 1; i < d.s.length; i += 7) { const [id, x, y, vx, vy, qx, qy] = d.s.slice(i, i + 7), b = H.b.get(id); if (!b) continue; const me = id === g.id && g.plays, X = x + vx * late, Y = y + vy * late, e = Math.hypot(X - b.x, Y - b.y), k = e > 22 ? 1 : me ? .14 : .35; b.x = lerp(b.x, X, k); b.y = lerp(b.y, Y, k); b.vx = lerp(b.vx, vx, me ? .15 : .5); b.vy = lerp(b.vy, vy, me ? .15 : .5); if (!me) { b.qx = qx; b.qy = qy; } } }
    if (d.e) { const [i, id, v, s, L] = d.e, f = this.F.get(i), b = H.b.get(id), me = id === g.id; this.F.delete(i); if (b) { b.L = L; const p = this.px(b.x, b.y + 9); if (s === 'nid') { b.daze = t + 1.3; this.bees[id] = now; g.sfx('zap', { vol: me ? .9 : .3, rate: 1.4 }); } else if (s !== 'pourri') this.joy[id] = now; if (me) { g.gain(v, p.x, p.y - 12, { size: 24 + Math.min(20, Math.abs(v) * 2), color: v < 0 || s === 'pourri' || s === 'nid' ? COL[1] : undefined }); if (s === 'pourri' || s === 'nid') { g.sfx('bad'); g.buzz('fall'); this.say = { s: s === 'nid' ? 'Les abeilles !' : 'Pourri !', t: now, col: COL[1], ink: '#fff', dur: .9 }; } else { g.sfx('pick', { rate: 1 + (b.L - L0) / 60 }); g.buzz('click'); if (s === 'or') chord(3, 5, .8); const q = this.px(b.x, b.y); g.fx.burst(q.x, q.y, s === 'or' ? 3 : 1, 9, 200, 6); } } else { g.sfx('tap', { vol: .2, rate: 1.4 }); g.fx.text(p.x, p.y, (v < 0 ? '\u2212' : '+') + Math.abs(v), { size: 17, color: v < 0 ? COL[1] : g.color(id), dur: .7 }); } } }
    if (d.cx) { const [a, b, v, x, y, T0] = d.cx, o = H.b.get(b), p = this.px(x, y); if (o) o.daze = T0 + .75; g.sfx('hit', { vol: a === g.id || b === g.id ? .9 : .35, rate: .8 }); g.fx.burst(p.x, p.y, 3, 10, 260, 7); if (a === g.id) { g.buzz('heavy'); this.say = { s: 'Coup de tête', t: now, col: COL[SLOT[g.id]], ink: SLOT[g.id] === 3 || SLOT[g.id] === 4 ? INK : '#fff', dur: .7 }; } if (b === g.id) { g.buzz('fall'); g.fx.shake(12); if (v) g.fx.text(p.x, p.y - 22, '\u2212' + v, { size: 28, color: COL[1] }); } }
  }
  down(p) { if (this.f || !this.me) return; this.f = { id: p.id, x: p.x, y: p.y, X: p.x, Y: p.y }; this.me.qx = this.me.x; this.me.qy = this.me.y; }
  move(p) { const f = this.f, b = this.me; if (!f || f.id !== p.id || !b) return; const k = 1.35 / this.u; b.qx += (p.x - f.x) * k; b.qy -= (p.y - f.y) * k; f.x = f.X = p.x; f.y = f.Y = p.y; const dx = b.qx - b.bx, dy = b.qy - BASE, d = Math.hypot(dx, dy), R = b.L + 5; if (d > R) { b.qx = b.bx + dx / d * R; b.qy = BASE + dy / d * R; } b.qx = clamp(b.qx, 0, 100); b.qy = clamp(b.qy, 5, TOP); this.first = false; this.tellHost(); }
  up(p) { if (this.f?.id === p.id) { this.f = null; this.tellHost(true); } }
  cancel() { this.f = null; }
  tellHost(force) { const n = performance.now(), b = this.me; if (!b || !force && n - this.said < 48) return; this.said = n; this.g.send({ q: [r1(b.qx), r1(b.qy)] }); }
  key(e) { const d = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, 9], ArrowDown: [0, -9] }[e.key], b = this.me; if (d && b) { b.qx = clamp(b.qx + d[0], 0, 100); b.qy = clamp(b.qy + d[1], 5, TOP); this.first = false; this.tellHost(true); } }
  play(t) { if (t < (this.next ?? .5)) return; this.next = t + .25; const b = this.me; let top = 0, w = null; for (const f of this.F.values()) { const e = state(f, t + .2), v = e.s === 'or' ? 8 : e.s === 'mur' ? 3 : 0, d = Math.hypot(e.x - b.x, e.y - b.y); if (!v || Math.hypot(e.x - b.bx, e.y - BASE) > b.L + 4) continue; if (v / (10 + d) > top) { top = v / (10 + d); w = e; } } if (w) { b.qx = w.x; b.qy = w.y; this.first = false; this.tellHost(true); } }
  draw(c, dt, t) {
    const { g, H, u } = this, A = g.area, now = performance.now() / 1000; if (!u) this.layout(); this.th.tick(t); const live = g.live(); if (this.pilot && live && this.me) this.play(t); const wind = this.th.has('vent') ? Math.sin(t * 2.1) : 0; if (t > 0 && live) { const n = Math.min(6, Math.max(1, Math.round(dt * 120))); for (let i = 0; i < n; i++) H.step(Math.min(.1, dt) / n, t, wind); for (const [, a, b, v] of H.ev.splice(0)) if (v > 14 && (a.id === g.id || b.id === g.id) && now > (this.bump ?? 0)) { this.bump = now + .12; g.sfx('tap', { vol: clamp(v / 90, .15, .6), rate: .7 }); g.buzz('tick'); } }
    const lo = -(this.x0 + (g.ox ?? 0)) / u - 4, hi = (g.W - this.x0) / u + 4; c.save(); c.beginPath(); c.rect(g.bar ? A.x : -20, A.y - (g.bar ? 20 : 0), g.W + 40, g.H + 40); c.clip(); c.translate(this.x0, this.y0); c.scale(u, u); scene(c, g.seed, g.bar ? (A.x - this.x0) / u : lo, hi, (this.y0 - A.y) / u + 6, now, wind);
    if (this.th.has('vent')) for (let i = 0; i < 7; i++) { const q = (now * .7 + i * .37) % 1, x = wind > 0 ? lerp(lo, hi, q) : lerp(hi, lo, q); line(c, T.dark ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.8)', 1, [x, -30 - i * 13], [x + 13, -30 - i * 13]); }
    const back = [], front = []; for (const b of H.l) { const v = b.x - b.bx; if (Math.abs(b.vx) > 14) b.face = Math.sign(b.vx); b.face ??= v < 0 ? -1 : 1; (b.id === g.id ? front : back).push(b); } for (const [i, f] of this.F) { if (state(f, t).s === 'fini') { this.F.delete(i); continue; } if (f.k !== 't') fruit(c, f, t); }
    for (const b of [...back, ...front]) { let gape = 0; for (const f of this.F.values()) { const e = state(f, t); if (e.s === 'mur' || e.s === 'or') gape = Math.max(gape, clamp(1.6 - Math.hypot(e.x - b.x, e.y - b.y) / 12, 0, 1)); } const me = b.id === g.id; if (me && g.plays && Math.hypot(b.qx - b.x, b.qy - b.y) > 9 && live) { c.globalAlpha = .4; dot(c, b.qx, -b.qy, 1.5, T.ink); c.globalAlpha = 1; } giraffe(c, b, SLOT[b.id], now + b.id, { gape, daze: t < b.daze, joy: now - (this.joy[b.id] ?? -9) < .6, walk: t > 0 && t - b.w < WALK, bees: now - (this.bees[b.id] ?? -9) < 1.6, dim: g.outs.includes(b.id) ? .35 : 1 }); }
    for (const f of this.F.values()) if (f.k === 't') fruit(c, f, t); if (this.me && g.plays && g.ids.length > 1) { const b = this.me, y = -b.y - 14 + Math.sin(now * 6) * .8; if (t < 7 || t - b.w < 3) { c.fillStyle = COL[SLOT[g.id]]; c.beginPath(); c.moveTo(b.x - 3.2, y - 4); c.lineTo(b.x + 3.2, y - 4); c.lineTo(b.x, y); c.fill(); } } c.restore();
    for (const b of H.l) { const p = this.px(b.bx, -4.5); if (t < 6 || g.ids.length < 5 || b.id === g.id) tag(c, g, b.id, p.x, p.y + 6, 12); }
    if (this.f && g.plays) { c.globalAlpha = .14; dot(c, this.f.X, this.f.Y, 30, T.ink); c.globalAlpha = 1; } if (live && this.first && g.plays && t < 7) text(c, 'Glisse le doigt pour bouger ta tête', g.W / 2 + (g.bar ? A.x / 2 : 0), A.y + A.h - (g.bar ? 12 : 26), 17, T.ink, { w: 700, max: A.w - 20 });
    const y = A.y + 8, nx = SWAPS.find(s => s > t && s - t < 3), X = A.x + A.w / 2; if (!this.th.draw(c, g, t, y)) twice(c, g, t, DBL, SECS, y); if (nx && live && g.ids.length > 1) text(c, 'Changement de place dans ' + Math.ceil(nx - t), X, y + 46, 15, T.ink, { w: 700 }); if (t > DBL && !this.dbl && live) { this.dbl = true; g.sfx('warn'); this.say = { s: 'Points doubles', t: now, col: COL[3], ink: INK, dur: 1.1 }; } if (this.say) shout(c, this.say.s, X, A.y + (g.bar ? 62 : 74), now - this.say.t, { ...this.say, size: 21 });
  }
}
