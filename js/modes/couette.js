// La couette : tout le monde dans le même grand lit rond, et une seule couette, trop petite. On tire, on retient, on fatigue. Trois nuits, trois couettes, trois ennuis.
import { T, COL, SLOT, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, dot, line, tip } from '../core/mini.js';
import { q as Q, o as O, l as L, p as P } from '../core/art.js';
import { soon } from './surprises.js';
import { chip } from './tumulte.js';
import { guy, tag, shout, force, INK, CREAM, TAU } from './bonhomme.js';

const NIGHTS = 3, LEN = 22, BREAK = 4.4, FROM = 6, GRID = 6, STEP = 1 / 60, FORCE = 150, REACH = 1.05, RISE = [10, 6, 4, 2, 1, 0], r2 = v => Math.round(v * 100) / 100;
/** Les points du corps, des pieds aux épaules : [distance au centre du lit, part de la chaleur]. */
const BODY = [[.2, .2], [.35, .25], [.5, .3], [.64, .25]];
/* ---------- Les couettes ---------- */
const SHAPES = {
  carree: ['######', '######', '######', '######', '######', '######'], ronde: ['.####.', '######', '######', '######', '######', '.####.'], croix: ['..##..', '..##..', '######', '######', '..##..', '..##..'],
  trouee: ['######', '######', '##..##', '##..##', '######', '######'], coeur: ['##..##', '######', '######', '######', '.####.', '..##..'], coin: ['###...', '###...', '######', '######', '######', '######'],
  papillon: ['##..##', '######', '.####.', '.####.', '######', '##..##'], longue: ['######', '######', '######', '######', '######', '######'], echarpe: ['######', '######', '......', '......', '......', '......'],
};
/** Ce qui trouble la nuit : l'annonce, sa couleur, sa durée (jusqu'au réveil sinon). */
const TROUBLE = { canicule: ['Canicule, découvre-toi', 1, 8], chat: ['Le chat double les points', 7], moustique: ['Un moustique cherche les découverts', 6], satin: ['Couette en satin, tout glisse', 5], lavage: ['Elle a rétréci au lavage', 2, 99], somnambule: ['On a changé de place', 4, 1.6] };
/** Le programme de la partie : une couette et un ennui par nuit. */
const nights = seed => { const a = sac(seed, Object.keys(SHAPES).filter(k => k !== 'echarpe'), 3, 61), b = sac(seed, Object.keys(TROUBLE), 3, 62), r = rng(mix(seed, 8900)), hues = [[2, 3], [1, 5], [6, 4], [7, 2], [5, 3], [1, 4]]; return a.map((shape, i) => ({ shape, trouble: b[i], turn: r() * TAU, hue: r.pick(hues), x: i === NIGHTS - 1 ? 2 : 1 })); };

/** L'étoffe : des nœuds liés deux à deux, qui se tendent sans casser et frottent sur le drap. Le même calcul chez l'hôte et sur chaque téléphone. */
class Quilt {
  constructor(shape, n, turn) {
    const g = SHAPES[shape], N = GRID + 1, wide = shape === 'longue' ? 1.55 : 1, live = this.live = []; for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (g[y][x] === '#') live.push([x, y]);
    const area = .82 + Math.min(n, 6) * .055, q = Math.sqrt(area / live.length), w = q * Math.sqrt(wide), h = q / Math.sqrt(wide), at = new Map(); this.p = []; this.links = []; let X = 0, Y = 0; for (const [x, y] of live) { X += x + .5; Y += y + .5; } X /= live.length; Y /= live.length; const ca = Math.cos(turn), sa = Math.sin(turn);
    const node = (x, y) => { const k = y * N + x; if (!at.has(k)) { const u = (x - X) * w, v = (y - Y) * h; at.set(k, this.p.length); this.p.push({ x: u * ca - v * sa, y: u * sa + v * ca, vx: 0, vy: 0 }); } return at.get(k); }, seen = new Set(), tie = (a, b, d, s) => { const k = Math.min(a, b) + ',' + Math.max(a, b); if (seen.has(k)) return; seen.add(k); this.links.push([a, b, d, s]); };
    this.quads = live.map(([x, y]) => { const l = [node(x, y), node(x + 1, y), node(x + 1, y + 1), node(x, y + 1)]; tie(l[0], l[1], w, 1); tie(l[3], l[2], w, 1); tie(l[0], l[3], h, 1); tie(l[1], l[2], h, 1); tie(l[0], l[2], Math.hypot(w, h), .5); tie(l[1], l[3], Math.hypot(w, h), .5); return l; });
    const on = new Set(live.map(e => e + '')); this.hem = []; live.forEach(([x, y], i) => { const l = this.quads[i]; if (!on.has(x + ',' + (y - 1))) this.hem.push([l[0], l[1]]); if (!on.has(x + 1 + ',' + y)) this.hem.push([l[1], l[2]]); if (!on.has(x + ',' + (y + 1))) this.hem.push([l[2], l[3]]); if (!on.has(x - 1 + ',' + y)) this.hem.push([l[3], l[0]]); });
    this.area = w * h; this.k = 1; this.slick = false; this.cat = -1; this.acc = 0;
  }
  /** grips : [{ n: nœud, x, y: où va la main, f: sa force }]. */
  run(dt, grips) { this.acc += Math.min(dt, .12); while (this.acc >= STEP) { this.acc -= STEP; this.step(grips); } }
  step(grips) {
    const p = this.p, dt = STEP, fr = this.slick ? 1.1 : 5.2, heavy = this.cat >= 0 ? new Set(this.quads[this.cat]) : null;
    for (let i = 0; i < p.length; i++) { const e = p[i], q = Math.exp(-fr * (heavy?.has(i) ? 3.4 : 1) * dt); e.vx *= q; e.vy *= q; e.ox = e.x; e.oy = e.y; }
    for (const g of grips) { const e = p[g.n]; if (!e) continue; const dx = g.x - e.x, dy = g.y - e.y, d = Math.hypot(dx, dy); if (d < .002) { g.load = 0; continue; } const f = Math.min(FORCE * g.f, d * 900); g.load = f / FORCE; e.vx += dx / d * f * dt; e.vy += dy / d * f * dt; const v = Math.hypot(e.vx, e.vy), m = 2.6; if (v > m) { e.vx *= m / v; e.vy *= m / v; } }
    for (const e of p) { e.x += e.vx * dt; e.y += e.vy * dt; }
    for (let k = 0; k < 9; k++) for (const [a, b, r0, s] of this.links) { const A = p[a], B = p[b], r = r0 * this.k, dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6; let c = 0; if (d > r * 1.05) c = (d - r * 1.05) / d * .5 * s; else if (d < r * .97) c = (d - r * .97) / d * .5 * s * (d < r * .55 ? .3 : .025); if (c) { A.x += dx * c; A.y += dy * c; B.x -= dx * c; B.y -= dy * c; } }
    for (const e of p) { const d = Math.hypot(e.x, e.y); if (d > 1.12) { e.x *= 1.12 / d; e.y *= 1.12 / d; } e.vx = (e.x - e.ox) / dt; e.vy = (e.y - e.oy) / dt; }
  }
  over(x, y) { for (const q of this.quads) { let s = 0; for (let i = 0; i < 4; i++) { const a = this.p[q[i]], b = this.p[q[(i + 1) % 4]], v = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x); s += v > 0 ? 1 : -1; } if (s === 4 || s === -4) return true; } return false; }
  /** Couvert de 0 à 1, pour un corps couché dans la direction a. */
  warm(a) { const X = Math.cos(a), Y = Math.sin(a); let v = 0; for (const [r, w] of BODY) for (const d of [-.045, .045]) if (this.over(X * r - Y * d, Y * r + X * d)) v += w / 2; return v; }
  near(x, y) { let m = 1e9, k = 0; this.p.forEach((e, i) => { const d = Math.hypot(e.x - x, e.y - y); if (d < m) { m = d; k = i; } }); return k; }
  mid(i) { const l = this.quads[i].map(k => this.p[k]); return { x: (l[0].x + l[1].x + l[2].x + l[3].x) / 4, y: (l[0].y + l[1].y + l[2].y + l[3].y) / 4 }; }
}
/** La main : du geste au lit. a : la direction de la tête, le doigt descend pour tirer vers soi. */
const toBed = (dx, dy, a) => { const c = Math.cos(a - Math.PI / 2), s = Math.sin(a - Math.PI / 2); return [dx * c - dy * s, dx * s + dy * c]; };
const hand = (Z, a) => { const n = Z.near(Math.cos(a) * .5, Math.sin(a) * .5), e = Z.p[n]; return { n, X: e.x, Y: e.y, x: e.x, y: e.y, f: 1, load: 0 }; };
const pull = (h, dx, dy, a) => { const [x, y] = toBed(dx, dy, a); let X = h.X + x, Y = h.Y + y; const cx = Math.cos(a) * .66, cy = Math.sin(a) * .66, d = Math.hypot(X - cx, Y - cy); if (d > REACH) { X = cx + (X - cx) * REACH / d; Y = cy + (Y - cy) * REACH / d; } h.x = X; h.y = Y; };
const tired = (b, dt, h) => { if (h) { b.e = Math.max(0, b.e - dt * (.07 + .34 * (h.load ?? 0))); h.f = .45 + .55 * Math.min(1, b.e * 2.2); } else b.e = Math.min(1, b.e + dt * .42); };

export const couette = {
  id: 'couette', name: 'La couette', cat: 'adresse', secs: 0, referee: true, rounds: true, trio: true, min: 2,
  rule: 'Glisse le doigt vers toi pour tirer la couette. Plus tu es couvert, plus tu marques.',
  how: 'Tout le monde dort dans le même lit, et la couette est trop petite. Pose le doigt pour la tenir, glisse vers le bas pour la tirer : tes bras fatiguent, relâche pour les reposer. Tu marques tant que tu as chaud, et le mieux couvert quand le réveil sonne gagne dix points de plus. Trois nuits, chacune avec sa couette et son ennui : le chat, un moustique qui pique les découverts, ou une canicule où il faut au contraire la repousser sur les autres. La troisième nuit compte double.',
  art: Q(2, 3, 20, 'L', 5) + Q(4, 14.500, 6, 'W', 1.5) + Q(14, 14.500, 6, 'W', 1.5) + Q(4.700, 13.500, 4.6, 'R', 1.2) + Q(14.700, 13.500, 4.6, 'B', 1.2) + O(6, 15.500, .7, 'W') + O(8, 15.500, .7, 'W') + L('M15.600 15.600H16.400M17.600 15.600H18.400', 'W', .9) + P('M2 5Q12 2 22 5V9.500Q17 14 12 10.500Q7 8 2 11Z', 'Y') + Q(6, 5, 3, 'O', .6) + Q(13.500, 5.500, 3, 'O', .6),
  demo: [6, (c, t) => vitrine(c, t)],
  server(s) {
    const N = nights(s.seed), r = s.rng, B = new Map(s.ids.map(id => [id, { id, e: 1, h: null, w: 0, sum: 0, slip: 0 }])); let k = -1, Z = null, seats = [], a = {}, end = 0, from = 0, on = false, old = 0, tick = 0, hop = 0, bite = 0, mark = null; const live = () => s.alive(), it = () => N[k].trouble, now = () => s.now();
    const place = () => { const n = seats.length; a = {}; seats.forEach((id, i) => { a[id] = Math.PI / 2 + i * TAU / n; }); };
    const start = () => {
      if (++k >= NIGHTS || live().length < 2 && s.ids.length > 1) { on = false; return s.end(.4); } from = Math.max(now(), s.at) + (k ? 700 : 0); end = from + LEN * 1000; seats = r.shuffle([...live()]); place(); Z = new Quilt(N[k].shape, seats.length, N[k].turn); on = true; hop = bite = 0; mark = null; for (const b of B.values()) { b.e = 1; b.h = null; b.w = 0; b.sum = 0; } s.all({ k, from, end, seats });
    };
    const wake = () => {
      on = false; const l = live().map(id => [id, r2(Z.warm(a[id]))]).sort((x, y) => y[1] - x[1]), out = []; let rank = 0; l.forEach(([id, w], i) => { if (i && w < l[i - 1][1]) rank = i; const v = (l.length > 1 && rank === l.length - 1 && rank ? 0 : RISE[rank]) * (w > .04 ? 1 : 0) * N[k].x; out.push([id, Math.round(w * 100), v]); if (v) s.add(id, v); }); s.all({ wk: k, out }); s.after(BREAK, start);
    };
    return {
      init: start,
      lost(id) { seats = seats.filter(i => i !== id); B.delete(id); s.all({ by: id }); },
      on(id, d) { const b = B.get(id); if (!b || !on || a[id] === undefined || now() < s.at) return; if (!d.h) { b.h = null; return; } if (now() < b.slip) return; if (!b.h) { if (b.e < .08) return; b.h = hand(Z, a[id]); } pull(b.h, clamp(+d.h[0] || 0, -2, 2), clamp(+d.h[1] || 0, -2, 2), a[id]); },
      tick() {
        const t = now(), dt = clamp((t - old) / 1000, 0, .12); old = t; if (!on || !Z || t < from) return; if (t > end) return wake(); const u = (t - from) / 1000, E = it(), D = TROUBLE[E][2] ?? 99, hot = u > FROM && u < FROM + D;
        Z.slick = E === 'satin' && hot; Z.k = E === 'lavage' ? lerp(1, .74, ease.io(clamp((u - FROM) / 1.2, 0, 1))) : 1;
        if (E === 'somnambule' && hot && !hop) { hop = 1; const j = 1 + r.int(Math.max(1, seats.length - 1)); seats = seats.map((_, i) => seats[(i + j) % seats.length]); place(); for (const b of B.values()) b.h = null; s.all({ mv: seats }); }
        if (E === 'chat' && hot && u > hop) { hop = u + 5.2; let c = 0, top = -1; for (let i = 0; i < 6; i++) { const q = r.int(Z.quads.length), m = Z.mid(q), v = Math.min(...seats.map(id => Math.abs(Math.hypot(m.x, m.y) - .5) + Math.hypot(m.x / (Math.hypot(m.x, m.y) || 1) - Math.cos(a[id]), m.y / (Math.hypot(m.x, m.y) || 1) - Math.sin(a[id])))); if (-v > top || i === 0) { top = -v; c = q; } } Z.cat = c; s.all({ ct: c }); }
        const grips = []; for (const id of seats) { const b = B.get(id); if (!b) continue; tired(b, dt, b.h); if (b.h && b.e <= 0) { b.h = null; b.slip = t + 1100; s.all({ sl: id }); } if (b.h) grips.push(b.h); } Z.run(dt, grips);
        const flip = E === 'canicule' && hot, m = Z.cat >= 0 ? Z.mid(Z.cat) : null; let cat = null; if (m) { let d = .2; for (const id of seats) { const X = Math.cos(a[id]), Y = Math.sin(a[id]), q = clamp(m.x * X + m.y * Y, .16, .72), e = Math.hypot(m.x - X * q, m.y - Y * q); if (e < d) { d = e; cat = id; } } }
        for (const id of seats) { const b = B.get(id); if (!b) continue; b.w = Z.warm(a[id]); b.sum += (flip ? 1 - b.w : b.w) * dt * 1.7 * N[k].x * (cat === id ? 2 : 1); if (b.sum >= 1) { const v = Math.floor(b.sum); b.sum -= v; s.add(id, v); } }
        if (E === 'moustique' && hot) { bite ||= u + 3.6; const l = [...seats].sort((x, y) => (B.get(x)?.w ?? 0) - (B.get(y)?.w ?? 0)), v = l[0]; if (v !== mark) { mark = v; s.all({ mq: v }); } if (u > bite && LEN - u > 1.4) { bite = u + 3.6; const x = Math.min(5, s.score[v] ?? 0); s.add(v, -x); s.all({ pq: [v, x] }); } }
        if (tick++ % 3 === 0) s.all({ s: [Math.round(t), ...Z.p.flatMap(e => [Math.round(e.x * 250), Math.round(e.y * 250)])], b: seats.map(id => { const b = B.get(id); return [id, b?.h ? b.h.n : -1, b?.h ? Math.round(b.h.x * 100) : 0, b?.h ? Math.round(b.h.y * 100) : 0, Math.round((b?.e ?? 1) * 20), Math.round((b?.w ?? 0) * 20), cat === id ? 1 : 0]; }) });
      },
    };
  },
  client: g => new Bed(g),
  bot(b) {
    const N = nights(b.seed), L = b.level, r = b.rng; let k = -1, from = 0, end = 0, w = 0, e = 1, on = false, h = null, next = 0, d = 0, aim = 0, side = 0, slip = 0; const off = () => { if (h) { h = null; b.send({ h: 0 }); } };
    return {
      on(_, m) { if (m.k !== undefined) { k = m.k; from = m.from; end = m.end; on = true; h = null; next = Math.max(b.now(), from) + 500 + r() * 900 * (1.3 - L); } if (m.wk !== undefined) { on = false; h = null; } if (m.b) { const o = m.b.find(o => o[0] === b.id); if (o) { e = o[4] / 20; w = o[5] / 20; } } if (m.sl === b.id) { h = null; slip = b.now() + 1200; } if (m.mv) h = null; },
      tick() {
        const t = b.now(); if (!on || t < from || t < next || t < slip) return; next = t + 90; const u = (t - from) / 1000, left = (end - t) / 1000, hot = N[k].trouble === 'canicule' && u > FROM - .6 * L && u < FROM + 8, want = hot ? 1 - w : w;
        if (!h) { if (e < .3 + L * .35 && left > 3) return; if (want > .93 && r() < .8) return; if (left > 3.4 && left < 3.4 + L * 2.6 && e < .95) return; h = 1; d = 0; aim = hot ? -.75 - r() * .3 : .28 + r() * .4; side = (r() - .5) * .5 * (1.2 - L); }
        d += (aim > 0 ? 1 : -1) * (.05 + L * .06) * (.7 + r() * .6); if (Math.abs(d) > Math.abs(aim)) d = aim; const low = left < 3.2 ? .02 : .1 + L * .16; b.send({ h: [Math.round(side * d * 100) / 100, Math.round(d * 100) / 100] }); if (d === aim && (r() < (want > .8 ? .05 : .16 + (1 - L) * .1)) || e < low) { off(); next = t + 140 + r() * (700 - L * 500); }
      },
    };
  },
};

/* ---------- Dessin ---------- */
/** Un dormeur, vu de dessus : couché du centre vers le bord, tête dehors. R : rayon du lit en px. */
function body(c, R, a, k, wide, t) { const col = COL[k], pale = shade(col, .38); c.save(); c.rotate(a - Math.PI / 2); const w = R * wide, y0 = R * .2, y1 = R * .72; for (const d of [-1, 1]) dot(c, d * w * .24, R * .165 + Math.sin(t * 2 + d) * R * .008, w * .2, '#F1C9A5'); c.fillStyle = pale; c.beginPath(); c.moveTo(-w * .4, y0); c.lineTo(w * .4, y0); c.quadraticCurveTo(w * .42, R * .45, w * .62, y1 - R * .06); c.quadraticCurveTo(w * .6, y1, 0, y1); c.quadraticCurveTo(-w * .6, y1, -w * .62, y1 - R * .06); c.quadraticCurveTo(-w * .42, R * .45, -w * .4, y0); c.fill(); c.save(); c.clip(); for (let i = 0; i < 7; i++) box(c, -w, y0 + R * (.025 + i * .078), w * 2, R * .03, 0, col); c.restore(); line(c, shade(col, -.2), R * .012, [0, y0], [0, R * .4]); c.restore(); }
/** La couette en morceaux cousus. px : du lit à l'écran. */
function quilt(c, Z, px, R, hue, seed) {
  const p = Z.p.map(px), path = l => { c.moveTo(p[l[0]].x, p[l[0]].y); for (let i = 1; i < 4; i++) c.lineTo(p[l[i]].x, p[l[i]].y); c.closePath(); }; c.save(); c.translate(R * .015, R * .035); c.globalAlpha = .2; c.fillStyle = INK; c.beginPath(); for (const l of Z.quads) path(l); c.fill('nonzero'); c.restore(); c.globalAlpha = 1; const A = Z.area * R * R * Z.k * Z.k;
  Z.quads.forEach((l, i) => { const [x, y] = Z.live[i], h = (x + y) % 2, a = p[l[0]], b = p[l[1]], d = p[l[2]], e = p[l[3]], S = Math.abs((d.x - a.x) * (e.y - b.y) - (d.y - a.y) * (e.x - b.x)) / 2 / A, base = h ? COL[hue[0]] : (x * 3 + y * 5 + seed) % 4 ? COL[hue[1]] : CREAM, col = shade(base, clamp((S - 1) * .5, -.34, .12)); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 1.2; c.lineJoin = 'round'; c.beginPath(); path(l); c.fill(); c.stroke(); const X = (a.x + b.x + d.x + e.x) / 4, Y = (a.y + b.y + d.y + e.y) / 4, q = R * .022 * Math.sqrt(Math.min(1, S)); if (h) dot(c, X, Y, q, shade(base, .4)); else for (const u of [-1, 1]) line(c, shade(base, base === CREAM ? -.25 : -.22), q * .7, [X - q * 1.2, Y - q * 1.2 * u], [X + q * 1.2, Y + q * 1.2 * u]); });
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = Math.max(1, R * .008); c.setLineDash([R * .025, R * .022]); c.lineCap = 'butt'; c.beginPath(); for (const l of Z.quads) { c.moveTo(p[l[0]].x, p[l[0]].y); c.lineTo(p[l[1]].x, p[l[1]].y); c.moveTo(p[l[0]].x, p[l[0]].y); c.lineTo(p[l[3]].x, p[l[3]].y); } c.stroke(); c.setLineDash([]); c.strokeStyle = shade(COL[hue[0]], -.3); c.lineWidth = R * .028; c.lineCap = 'round'; c.beginPath(); for (const [a, b] of Z.hem) { c.moveTo(p[a].x, p[a].y); c.lineTo(p[b].x, p[b].y); } c.stroke();
}
/** Une tête sur son oreiller, toujours droite à l'écran. */
function head(c, x, y, s, k, w, t, { hot = false, grip = 0, me = false, awake = false } = {}) {
  const cold = hot ? 0 : clamp((.42 - w) / .42, 0, 1), shiver = cold > .35 ? Math.sin(t * 46 + k) * s * .035 * cold : 0, bake = hot && w > .5; guy(c, x + shiver, y + s * .5, s, k, { face: awake ? w > .6 ? 'joie' : '' : bake ? 'peur' : grip > .25 ? 'effort' : w > .72 && !hot ? 'dodo' : cold > .35 ? 'froid' : hot && w < .3 ? 'dodo' : '', t, q: Math.sin(t * 2 + k) * .03, dy: -.4 });
  if (cold > .35) { c.globalAlpha = .28 * cold; box(c, x + shiver - s * .47, y - s * .6, s * .94, s * .94, s * .16, '#7FC4E8'); c.globalAlpha = 1; } if (bake) for (let i = 0; i < 2; i++) { const u = (t * .9 + i * .5) % 1; c.globalAlpha = 1 - u; dot(c, x + (i ? .42 : -.42) * s, y - s * .3 + u * s * .5, s * .075, '#5FB4E0'); c.globalAlpha = 1; }
  if (!awake && (w > .72 && !hot || hot && w < .3)) for (let i = 0; i < 2; i++) { const u = (t * .45 + i * .5 + k * .13) % 1; c.globalAlpha = Math.sin(u * Math.PI); text(c, 'z', x + s * (.45 + u * .35), y - s * (.45 + u * .7), s * (.3 + u * .22), T.ink, { w: 800 }); c.globalAlpha = 1; }
}
/** Le chat roulé en boule sur la couette. */
function puss(c, x, y, s, t) { const o = COL[7], d = shade(o, -.25), a = 1 + Math.sin(t * 2.6) * .03; c.save(); c.translate(x, y); c.scale(s * a, s * a); c.fillStyle = 'rgba(12,14,20,.18)'; c.beginPath(); c.ellipse(.08, .2, .95, .78, 0, 0, TAU); c.fill(); c.fillStyle = o; c.beginPath(); c.ellipse(0, 0, .92, .76, 0, 0, TAU); c.fill(); for (const u of [-.1, .24, .56]) line(c, d, .1, [u, -.62], [u + .07, -.34]); line(c, d, .22, [.82, .3], [.5, .7], [0, .76], [-.4, .66]); for (const u of [-1, 1]) { c.fillStyle = o; c.beginPath(); c.moveTo(-.42 + u * .42, .02); c.lineTo(-.42 + u * .4, -.5); c.lineTo(-.42 + u * .05, -.2); c.fill(); } dot(c, -.42, .14, .44, o); for (const u of [-1, 1]) line(c, INK, .06, [-.42 + u * .2 - .09, .1], [-.42 + u * .2, .17], [-.42 + u * .2 + .09, .1]); dot(c, -.42, .25, .055, COL[4]); c.restore(); }
const bug = (c, x, y, s, t) => { for (const d of [-1, 1]) { c.save(); c.translate(x, y); c.rotate(d * (.7 + Math.sin(t * 70) * .5)); c.fillStyle = 'rgba(134,140,150,.55)'; c.beginPath(); c.ellipse(0, -s * .7, s * .26, s * .7, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = INK; c.beginPath(); c.ellipse(x, y, s * .34, s * .6, 0, 0, TAU); c.fill(); dot(c, x, y + s * .6, s * .3, INK); line(c, INK, s * .1, [x, y + s * .7], [x, y + s * 1.35]); for (const d of [-1, 1]) { line(c, INK, s * .08, [x, y], [x + d * s * .7, y + s * .3]); dot(c, x + d * s * .12, y + s * .62, s * .09, '#fff'); } };
/** Le lit, vu de dessus. */
function bed(c, x, y, R, u, night) { dot(c, x + R * .02, y + R * .05, R * 1.045, T.dark ? '#0B0C0F' : '#C3C8D0'); dot(c, x, y, R * 1.045, shade('#B98A5E', T.dark ? -.3 : 0)); dot(c, x, y, R * 1.005, T.dark ? '#3A4252' : '#FFFFFF'); c.strokeStyle = T.dark ? '#444D5F' : '#E8EBF0'; c.lineWidth = R * .012; for (const q of [.3, .6, .88]) { c.beginPath(); c.arc(x, y, R * q, 0, TAU); c.stroke(); } if (u > 0) { c.strokeStyle = night; c.lineWidth = R * .035; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, R * 1.026, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(.9999, u)); c.stroke(); } }

let shop = null;
/** Vignette : trois dormeurs, la vraie étoffe, et le petit bleu qui tire tout à lui. */
function vitrine(c, t) {
  if (!shop || t < shop.t) { shop = { t: 0, Z: new Quilt('carree', 3, .4), h: null, g: null }; } const Z = shop.Z, a = [Math.PI / 2, Math.PI / 2 + TAU / 3, Math.PI / 2 + 2 * TAU / 3], R = 45, px = e => ({ x: 50 + e.x * R, y: 48 + e.y * R }); let u = 0; const slot = [2, 1, 3];
  while (shop.t < t) { shop.t += STEP; const v = shop.t; u = v < .5 ? 0 : v < 1.6 ? (v - .5) / 1.1 : v < 3 ? 1 : 0; if (u > 0) { shop.h ??= hand(Z, a[0]); pull(shop.h, 0, .62 * u, a[0]); } else shop.h = null; const w = v < 3.2 ? 0 : v < 4.2 ? v - 3.2 : v < 5.5 ? 1 : 0; if (w > 0) { shop.g ??= hand(Z, a[1]); pull(shop.g, 0, .7 * w, a[1]); } else shop.g = null; Z.step([shop.h, shop.g].filter(Boolean)); }
  bed(c, 50, 48, R, 0); c.save(); c.translate(50, 48); a.forEach((e, i) => { c.save(); c.rotate(e - Math.PI / 2); box(c, -R * .19, R * .73, R * .38, R * .24, 3, T.dark ? '#59627A' : '#DCE3EE'); c.restore(); body(c, R, e, slot[i], .27, t); }); c.restore(); quilt(c, Z, px, R, [5, 3], 1); a.forEach((e, i) => { const h = i ? i === 1 ? shop.g : null : shop.h, x = 50 + Math.cos(e) * R * .84, y = 48 + Math.sin(e) * R * .84; if (h) { const p = px(Z.p[h.n]); for (const d of [-1, 1]) line(c, shade(COL[slot[i]], -.2), 3, [x + d * 5, y - 2], [p.x + d * 2, p.y]); dot(c, p.x, p.y, 3, '#F1C9A5'); } head(c, x, y, 14, slot[i], Z.warm(e), t, { grip: h ? .5 : 0 }); }); if (t > .3 && t < 3) tip(c, 66, 50 + 26 * clamp((t - .5) / 1.1, 0, 1), 1);
}

class Bed {
  constructor(g) { this.g = g; this.N = nights(g.seed); this.k = -1; this.seats = [...g.ids]; this.a = {}; this.st = new Map(); this.h = null; this.e = 1; this.say = null; this.said = 0; this.sent = ''; this.turned = null; this.tik = 9; }
  layout() { const A = this.g.area, land = !!this.g.bar; this.R = Math.min((A.w - 26) / 2 / 1.05, (A.h - (land ? 58 : 130)) / 2 / 1.05); this.cx = A.x + A.w / 2; this.cy = land ? A.y + A.h / 2 + 22 : A.y + 52 + this.R * 1.05 + (A.h - 130 - this.R * 2.1) * .3; }
  /** Le lit tourne pour que ma tête soit en bas. */
  get rho() { return Math.PI / 2 - (this.view ?? Math.PI / 2); }
  px = e => { const r = this.rho, c = Math.cos(r), s = Math.sin(r); return { x: this.cx + (e.x * c - e.y * s) * this.R, y: this.cy + (e.x * s + e.y * c) * this.R }; };
  place(seats) { this.seats = seats; const n = seats.length; this.a = {}; seats.forEach((id, i) => { this.a[id] = Math.PI / 2 + i * TAU / n; }); this.view = this.a[this.g.id] ?? Math.PI / 2; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now() / 1000;
    if (d.k !== undefined) { this.k = d.k; this.from = d.from; this.end = d.end; this.res = null; this.place(d.seats); this.Z = new Quilt(this.N[d.k].shape, d.seats.length, this.N[d.k].turn); this.st.clear(); this.h = null; this.sent = ''; this.e = 1; this.tik = 9; this.born = now; this.told = false; this.ring = 0; g.side = `Nuit ${d.k + 1} sur ${NIGHTS}`; g.sfx('join', { vol: .5, rate: .8 }); if (d.k) this.say = { s: d.k === NIGHTS - 1 ? 'Dernière nuit, tout double' : 'Autre lit, autre couette', t: now, dur: 1.5 }; }
    if (d.by !== undefined) this.seats = this.seats.filter(i => i !== d.by); if (!this.Z) return;
    if (d.mv) { this.place(d.mv); this.h = null; this.jump = now; g.sfx('swish', { rate: .8 }); g.buzz('heavy'); }
    if (d.ct !== undefined) { const Z = this.Z; this.catFrom = Z.cat >= 0 ? this.catAt : { x: 1.3, y: -.9 }; Z.cat = d.ct; this.catT = now; g.sfx('pop', { vol: .4, rate: 1.6 }); }
    if (d.mq !== undefined) this.mark = d.mq; if (d.pq) { const [id, v] = d.pq, p = this.face(id); this.bit = { id, t: now }; g.sfx('zap', { vol: id === g.id ? .8 : .25, rate: 1.5 }); g.fx.text(p.x, p.y - 30, v ? '\u2212' + v : 'Piqué', { size: id === g.id ? 32 : 20, color: id === g.id ? COL[1] : g.color(id) }); if (id === g.id) { g.buzz('fall'); g.fx.shake(6); } }
    if (d.sl !== undefined && d.sl === g.id) { this.h = null; this.slip = now + 1.1; g.sfx('drop', { rate: 1.4 }); g.buzz('twice'); this.say = { s: 'Tes bras lâchent', t: now, col: COL[1], ink: '#fff', dur: .9 }; }
    if (d.s) { const p = this.Z.p, late = 1; d.s.slice(1).forEach((v, i) => { const e = p[i >> 1], q = v / 250; if (!e) return; if (i & 1) { const x = q - e.y; e.y += x * (Math.abs(x) > .25 ? late : .3); } else { const x = q - e.x; e.x += x * (Math.abs(x) > .25 ? late : .3); } }); for (const o of d.b) { const was = this.st.get(o[0]); this.st.set(o[0], { n: o[1], x: o[2] / 100, y: o[3] / 100, e: o[4] / 20, w: o[5] / 20, cat: o[6], show: was?.show ?? o[5] / 20 }); if (o[0] === g.id) { this.e = lerp(this.e, o[4] / 20, .3); if (o[1] < 0 && this.h && now - this.h.t > .5) this.h = null; } } }
    if (d.wk !== undefined) { this.res = { l: d.out, t: now }; this.h = null; this.sent = ''; g.sfx('warn', { vol: .8 }); g.buzz('twice'); g.fx.shake(7); }
  }
  face(id) { const a = this.a[id] ?? 0; return this.px({ x: Math.cos(a) * .85, y: Math.sin(a) * .85 }); }
  get night() { return this.k >= 0 && !this.res && this.g.now() >= this.from && this.g.now() < this.end; }
  down(p) { const now = performance.now() / 1000, g = this.g; if (!this.night || this.h || now < (this.slip ?? 0) || this.e < .1) { if (now < (this.slip ?? 0) || this.e < .1) g.sfx('tap', { rate: .6, vol: .4 }); return; } this.h = { ...hand(this.Z, this.view), id: p.id, x0: p.x, y0: p.y, t: now, px: p.x, py: p.y }; g.sfx('pick', { vol: .5 }); g.buzz('tick'); this.tellHost(true); }
  move(p) { const h = this.h; if (!h || h.id !== p.id) return; h.px = p.x; h.py = p.y; const k = 1.25 / this.R; h.dx = (p.x - h.x0) * k; h.dy = (p.y - h.y0) * k; pull(h, h.dx, h.dy, this.view); this.tellHost(); }
  up(p) { if (this.h?.id === p.id) { this.h = null; this.tellHost(true); } }
  cancel() { if (this.h) { this.h = null; this.tellHost(true); } }
  tellHost(force) { const n = performance.now(); if (!force && n - this.said < 50) return; const s = this.h ? [r2(this.h.dx ?? 0), r2(this.h.dy ?? 0)] : 0, k = JSON.stringify(s); if (k === this.sent && !force) return; this.sent = k; this.said = n; this.g.send({ h: s }); }
  key(e) { const now = performance.now() / 1000; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!this.h && this.night) this.h = { ...hand(this.Z, this.view), id: 'k', t: now, dx: 0, dy: 0 }; if (this.h) { this.h.dy = clamp((this.h.dy ?? 0) + (e.key === 'ArrowDown' ? .12 : -.12), -1, 1); pull(this.h, this.h.dx ?? 0, this.h.dy, this.view); this.tellHost(true); } } if (e.key === ' ') this.cancel(); }
  /** Le robot des photos : il tire, tient, relâche. */
  play(now) { const u = now % 2.4, hot = this.hot && this.N[this.k].trouble === 'canicule'; if (u < 1.7 && this.e > .15) { if (!this.h && this.night) this.h = { ...hand(this.Z, this.view), id: 'p', t: now, px: this.cx + 60, py: this.cy + 60 }; if (this.h) { this.h.dx = 0; this.h.dy = Math.min(1, u) * (hot ? -.8 : .6); this.h.py = this.cy + 60 + this.h.dy * 90; pull(this.h, 0, this.h.dy, this.view); this.tellHost(); } } else if (this.h) { this.h = null; this.tellHost(true); } }
  get hot() { if (this.k < 0) return false; const u = (this.g.now() - this.from) / 1000; return u > FROM && u < FROM + (TROUBLE[this.N[this.k].trouble][2] ?? 99); }
  draw(c, dt, t) {
    const { g, R, cx, cy, Z } = this, A = g.area, now = performance.now() / 1000; if (!Z) return; const N = this.N[this.k], E = N.trouble, u = (g.now() - this.from) / 1000, left = (this.end - g.now()) / 1000, hot = this.hot && !this.res, flip = hot && E === 'canicule', live = g.live() && this.seats.includes(g.id); if (this.pilot && live) this.play(now);
    // l'étoffe avance ici aussi, avec les mains de chacun
    Z.slick = hot && E === 'satin'; Z.k = E === 'lavage' && u > FROM ? lerp(1, .74, ease.io(clamp((u - FROM) / 1.2, 0, 1))) : 1; if (this.night && g.t() > 0) { const l = []; for (const [id, o] of this.st) if (id !== g.id && o.n >= 0) l.push({ n: o.n, x: o.x, y: o.y, f: .45 + .55 * Math.min(1, o.e * 2.2) }); const me = { e: this.e }; tired(me, dt, this.h); this.e = me.e; if (this.h) l.push(this.h); Z.run(dt, l); if (this.h?.load > .7 && now > (this.creak ?? 0)) { this.creak = now + .34; g.sfx('swish', { vol: .22, rate: .6 }); g.buzz('tick'); } }
    if (u > FROM - .02 && !this.told && !this.res) { this.told = true; const [s, col] = TROUBLE[E]; g.sfx(flip ? 'warn' : 'flag', { vol: .7 }); g.buzz('click'); if (E !== 'somnambule') this.say = { s: s.split(',')[0], t: now, col: COL[col], ink: col === 3 || col === 4 ? INK : '#fff', dur: 1.2 }; }
    // la chambre, la nuit qui passe
    const dawn = this.res ? clamp((now - this.res.t) * 2, 0, 1) : clamp((u - LEN + 2) / 2, 0, 1), dark = 1 - dawn; if (dark > 0) { c.globalAlpha = dark * (T.dark ? .5 : .13); c.fillStyle = '#1B2A55'; c.fillRect(-(g.ox ?? 0) - 20, -20, g.W + (g.ox ?? 0) + 60, g.H + 40); c.globalAlpha = 1; } if (flip) { c.globalAlpha = .12 + Math.sin(now * 5) * .03; c.fillStyle = COL[7]; c.fillRect(-(g.ox ?? 0) - 20, -20, g.W + (g.ox ?? 0) + 60, g.H + 40); c.globalAlpha = 1; }
    const jig = this.res && now - this.res.t < .9 ? Math.sin(now * 70) * 2.5 : 0; c.save(); c.translate(jig, 0); bed(c, cx, cy, R, this.res ? 1 : clamp(u / LEN, 0, 1), left < 5 && !this.res ? COL[1] : COL[3]);
    const n = this.seats.length, wide = n > 4 ? .22 : .27, s = R * (n > 4 ? .2 : .23), rho = this.rho; c.save(); c.translate(cx, cy); for (const id of this.seats) { const a = this.a[id] + rho; c.save(); c.rotate(a - Math.PI / 2); box(c, -R * wide * .78, R * .745, R * wide * 1.56, R * .23, R * .05, T.dark ? '#59627A' : '#DCE3EE'); c.restore(); body(c, R, a, SLOT[id], wide, now + id); } c.restore();
    quilt(c, Z, this.px, R, N.hue, g.seed & 3);
    // on devine les corps dessous
    c.save(); c.beginPath(); for (const l of Z.quads) { const p = l.map(i => this.px(Z.p[i])); c.moveTo(p[0].x, p[0].y); for (let i = 1; i < 4; i++) c.lineTo(p[i].x, p[i].y); c.closePath(); } c.clip(); c.globalAlpha = .13; for (const id of this.seats) { const a = this.a[id]; line(c, '#fff', R * wide * .8, Object.values(this.px({ x: Math.cos(a) * .24 - .012, y: Math.sin(a) * .24 - .012 })), Object.values(this.px({ x: Math.cos(a) * .62 - .012, y: Math.sin(a) * .62 - .012 }))); } c.restore(); c.globalAlpha = 1;
    // le chat, les bras, les têtes
    if (Z.cat >= 0) { const m = Z.mid(Z.cat), k = clamp((now - this.catT) / .5, 0, 1), f = this.catFrom, q = this.catAt = { x: lerp(f.x, m.x, k), y: lerp(f.y, m.y, k) }, p = this.px(q); puss(c, p.x, p.y - Math.sin(k * Math.PI) * R * .2, R * .115, now); }
    for (const id of this.seats) {
      const me = id === g.id, o = this.st.get(id), w = o ? (o.show = lerp(o.show, o.w, Math.min(1, dt * 7))) : .5, f = this.face(id), a = this.a[id], grip = me ? this.h ? { n: this.h.n, x: this.h.x, y: this.h.y } : null : o?.n >= 0 ? o : null, col = COL[SLOT[id]], bend = this.jump && now - this.jump < .5 ? Math.sin((now - this.jump) * TAU) * R * .2 : 0;
      if (grip) { const p = this.px(Z.p[grip.n]), S = this.px({ x: Math.cos(a) * .68, y: Math.sin(a) * .68 }), e = me ? this.e : o.e, tense = Math.hypot(grip.x - Z.p[grip.n].x, grip.y - Z.p[grip.n].y) > .06, z = tense ? Math.sin(now * 50 + id) * R * .006 * (1.6 - e) : 0, X = -Math.sin(a + rho) * R * .085, Y = Math.cos(a + rho) * R * .085; for (const d of [-1, 1]) line(c, shade(col, -.22), R * .052, [S.x + X * d, S.y + Y * d], [p.x + X * d * .35 + z, p.y + Y * d * .35]); for (const d of [-1, 1]) dot(c, p.x + X * d * .35 + z, p.y + Y * d * .35, R * .042, '#F1C9A5'); }
      head(c, f.x, f.y - bend, s, SLOT[id], w, now, { hot: flip, grip: grip ? .5 : 0, me, awake: !!this.res || u < 0 }); if (o?.cat && !this.res) text(c, 'x2', f.x + s * .72, f.y - s * .45, s * .42, COL[7], { w: 800 }); if (this.bit?.id === id && now - this.bit.t < 5) dot(c, f.x + s * .24, f.y - s * .42, s * .13, '#FF6B5A'); if (me ? u < 3 || this.res : u < 3) tag(c, g, id, f.x, f.y - s * .95, 12);
    }
    if (hot && E === 'moustique' && this.mark !== undefined) { const f = this.face(this.mark); this.bx = lerp(this.bx ?? cx, f.x + Math.sin(now * 5) * s, Math.min(1, dt * 3)); this.by = lerp(this.by ?? A.y, f.y - s * .7 + Math.cos(now * 7) * s * .4, Math.min(1, dt * 3)); bug(c, this.bx, this.by, s * .42, now); } c.restore();
    // le réveil a sonné : qui avait la couette
    if (this.res) { const q = now - this.res.t; this.res.l.forEach(([id, w, v], i) => { const z = ease.back(clamp((q - .5 - i * .1) / .25, 0, 1)); if (z <= .02 || this.a[id] === undefined) return; const a = this.a[id], p = this.px({ x: Math.cos(a) * .48, y: Math.sin(a) * .48 }); c.save(); c.translate(p.x, p.y); c.scale(z, z); box(c, -30, -17, 60, 34, 11, v ? COL[SLOT[id]] : T.panel); text(c, v ? '+' + v : '0', 0, 1, 20, v ? SLOT[id] === 3 || SLOT[id] === 4 ? INK : '#fff' : T.sub, { w: 800 }); c.restore(); }); if (q > .5 && !this.ring) { this.ring = 1; const m = this.res.l.find(e => e[0] === g.id); if (m && m === this.res.l[0] && m[2]) { chord(3, 6, .9); g.buzz('heavy'); g.fx.burst(cx, cy, SLOT[g.id], 22, 340, 9); } else g.sfx(m?.[2] ? 'done' : 'lose', { vol: .5 }); } shout(c, 'Debout !', cx, cy - R * .02 - (g.bar ? 0 : 0), q, { size: 26, dur: .5 }); }
    else if (left < 5 && left > 0 && live) { const k = Math.ceil(left); if (k !== this.tik) { this.tik = k; g.sfx('tick', { rate: k < 3 ? 1.5 : 1.1, vol: .8 }); g.buzz('tick'); } }
    // en haut l'ennui de la nuit, en bas mes bras
    const y = g.bar ? A.y + 6 : A.y + 8, X = g.W / 2, D = TROUBLE[E]; if (!this.res && live) { const w8 = FROM - u; if (w8 > 0 && w8 <= 3.6) soon(c, g, D[0], w8, y, D[1]); else if (hot && (D[2] ?? 99) > 2) chip(c, g, flip ? D[0] : D[0], clamp(((D[2] < 90 ? D[2] : LEN - FROM) - (u - FROM)) / (D[2] < 90 ? D[2] : LEN - FROM), 0, 1), y, D[1]); }
    if (g.plays && !this.res && this.seats.includes(g.id)) { const hint = live && u < 4.5 && this.k === 0; force(c, g, this.e, hint ? 'Tire la couette vers toi' : 'Tes bras', hint); }
    if (this.h && this.h.id !== 'p' && this.h.px !== undefined && Math.hypot(this.h.px - this.h.x0, this.h.py - this.h.y0) > 8) { c.globalAlpha = .22; line(c, T.ink, 6, [this.h.x0, this.h.y0], [this.h.px, this.h.py]); c.globalAlpha = 1; }
    if (this.say) shout(c, this.say.s, X, g.bar ? cy : cy - R * .02, now - this.say.t, { ...this.say, size: 22 });
  }
}
