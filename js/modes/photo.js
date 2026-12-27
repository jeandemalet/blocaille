// Souriez : un photographe change de place à chaque cliché. Il faut être dans son cadre, devant les autres, et suivre la consigne au moment du déclic.
import { sac, clamp, lerp, ease } from '../core/util.js';
import { rrect } from '../core/theme.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, dist, turn, tint, TAU, T, COL, SLOT, text } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, edge } from './cogne.js';
import { fair, ear, Show, Fast, chip } from './tumulte.js';

const SECS = 88, SET = 4.9, HOLD = 1.45, GAP = .85, BACK = 4.6, WIDE = .36, LOOK = 1.1, TILT = .05, LEAP = .8, HIGH = 1.75, S = 1.15, GW = 72, GH = 32, r2 = v => Math.round(v * 100) / 100;
/** Les consignes : ce qu'on lit, la couleur, l'ouverture du cadre. */
const THEMES = {
  simple: ['Mets-toi bien devant', 2, WIDE], air: ['Saute au déclic', 3, WIDE], dos: ['De dos, cette fois', 6, WIDE], statue: ['Ne bouge plus au déclic', 5, WIDE], serre: ['Serrez-vous', 7, .19],
  seul: ['Une seule vedette, six points', 1, .3], rafale: ['Trois clichés de suite', 4, WIDE], tourne: ['Le photographe tourne', 8, .32],
}, WHY = ['', 'Hors du cadre', 'Caché', 'Pas en l\'air', 'Pas de dos', 'Flou, tu bougeais', 'Pas la vedette'];
/** Les consignes de la partie, dans l'ordre : une simple d'abord, puis trois surprises entre chaque simple. */
const themes = seed => { const l = sac(seed, Object.keys(THEMES).slice(1), 7, 47); return ['simple', l[0], l[1], l[2], 'simple', l[3], l[4], l[5], 'simple', l[6], l[0], l[1], l[2], l[3]]; };
class Studio extends Fast {
  pace(b) { return this.t < (this.stop ?? 0) ? 0 : super.pace(b); }
  /** Pendant la photo, personne ne bouge plus, même en l'air. */
  step(dt) { if (this.t < (this.stop ?? 0)) { this.t += dt; for (const b of this.l) { if (b.up) b.up += dt; b.was = b.f; } return; } super.step(dt); }
  press(b) { if (this.y(b) > 0) return; b.cd = LEAP + .25; b.up = this.t; this.ev.push(['saut', b]); }
  y(b) { const u = (this.t - (b.up ?? -9)) / LEAP; return u > 0 && u < 1 ? 4 * HIGH * u * (1 - u) : 0; }
  pair(a, b) { if (Math.abs(this.y(a) - this.y(b)) < .95) super.pair(a, b); }
}
const stage = n => new Studio({ R: 8.6 + n * .75, v: 7.6, acc: 44, bump: 1.05, moods: ['glisse', 'vite'] });
/** L'angle du photographe à l'instant t. */
const angle = (o, t) => o.a + (o.w ?? 0) * clamp(t - o.t, 0, SET + 3);
/** Ce que voit l'appareil. l : les corps, y compris leur hauteur ; rend, pour chacun, la part visible et la place prise dans l'image. */
function see(l, R, A, H) {
  const D = R + BACK, tx = Math.tan(H), ty = tx / 1.5, X = Math.cos(A), Z = Math.sin(A), G = new Int8Array(GW * GH).fill(-1), out = new Map(), q = l.map((b, i) => { const x = b.x - X * D, z = b.z - Z * D; return { b, i, d: -x * X - z * Z, s: x * Z - z * X }; }).filter(o => o.d > 1.5).sort((a, b) => b.d - a.d);
  for (const o of q) { const { b, d, s } = o, c = LOOK + TILT * (D - d), w = .58 * S / d / tx, u = s / d / tx, lo = (b.y - c) / d / ty, hi = (b.y + 1.02 * S - c) / d / ty; o.own = w * GW * (hi - lo) / 2 * GH; o.u = u; const a = Math.max(0, Math.round((u - w + 1) / 2 * GW)), e = Math.min(GW, Math.round((u + w + 1) / 2 * GW)), f = Math.max(0, Math.round((lo + 1) / 2 * GH)), g = Math.min(GH, Math.round((hi + 1) / 2 * GH)); for (let y = f; y < g; y++) for (let x = a; x < e; x++) G[y * GW + x] = o.i; }
  const n = Array(l.length).fill(0); for (const v of G) if (v >= 0) n[v]++; for (const b of l) out.set(b.id, { part: 0, size: 0, off: true }); for (const o of q) out.set(o.b.id, { part: Math.min(1, n[o.i] / o.own), size: n[o.i], off: Math.abs(o.u) > 1 }); return out;
}
/** La note du cliché : [id, points, raison, vedette] pour chacun. */
function rate(k, l, R, A, H) {
  const m = see(l, R, A, H), D = R + BACK, r = l.map(b => {
    const v = m.get(b.id), to = Math.atan2(Math.sin(A) * D - b.z, Math.cos(A) * D - b.x); let p = v.part > .6 ? 3 : v.part > .27 ? 2 : v.part > .08 ? 1 : 0, why = p ? 0 : v.off ? 1 : 2; if (k === 'rafale') p = Math.min(1, p);
    if (p && k === 'air' && b.y < .4) { p = 0; why = 3; } if (p && k === 'dos' && Math.cos(turn(b.dir, to)) > -.2) { p = 0; why = 4; } if (p && k === 'statue' && b.v > 1.1) { p = 0; why = 5; } return [b.id, p, why, 0, v.size];
  }), top = r.filter(e => e[1]).sort((a, b) => b[4] - a[4])[0]; if (top) { top[3] = 1; top[1] = k === 'seul' ? 6 : top[1] + (k === 'rafale' ? 1 : 2); } if (k === 'seul') for (const e of r) if (e !== top && e[1]) { e[1] = 0; e[2] = 6; } return r.map(e => e.slice(0, 4));
}

export const photo = solo({
  id: 'photo', name: 'Souriez !', secs: SECS, min: 2, rule: 'Au déclic, sois dans le cadre du photographe, et devant les autres.',
  how: 'Le photographe change de place à chaque cliché, et le cadre se voit au sol. Bien visible, tu marques trois points, à moitié caché deux, et celui qu\'on voit le plus en gagne deux de plus. Pousse les autres, ou saute par-dessus. Chaque cliché a sa consigne : sauter, tourner le dos, ne plus bouger, se serrer. Au sol, l\'éclair accélère, l\'onde écarte tout le monde, l\'étoile double ton prochain cliché. Les quinze dernières secondes comptent double.',
  art: Q(2, 7, 20, 'K', 4).replace('height="20"', 'height="14"') + P('M8 4H16L17.500 7H6.500Z', 'K') + O(12, 14, 5.4, 'W') + O(12, 14, 3.8, 'B') + O(10.700, 12.700, 1.2, 'W') + Q(17.600, 9, 2.6, 'Y', 1), demo: reel(() => photo, { n: 4, secs: 9, span: 12, seed: 21, from: 3 }),
  server(s, k) {
    const W = stage(s.ids.length), F = fair(s, k, W, { gifts: ['eclair', 'onde', 'etoile'], first: 4, gap: 7, reach: 6, push: 15, take(b, e) { if (e === 'etoile') b.star = 1; } }), L = themes(s.seed); let o = null, no = -1, next = .4, A0 = s.rng() * TAU;
    const start = t => { no++; const k = L[no % L.length], last = F.last(); let a = A0 + (1.1 + s.rng() * 1.7) * (s.rng() < .5 ? -1 : 1); if (last && s.rng() < .55) { const e = Math.atan2(last.z, last.x); if (Math.abs(turn(A0, e)) > .7) a = e; } A0 = a = r2(((a % TAU) + TAU) % TAU); o = { k, a, w: k === 'tourne' ? (s.rng() < .5 ? -1 : 1) * .42 : 0, t: r2(t), at: r2(t + SET), n: k === 'rafale' ? 3 : 1, j: 0 }; if (o.w) A0 = angle(o, o.at); s.all({ sh: [no, k, o.a, o.w, o.t, o.at] }); };
    const click = t => {
      const l = W.l.map(b => ({ id: b.id, x: b.x, z: b.z, y: W.y(b), dir: b.dir, v: Math.hypot(b.vx, b.vz) })), A = angle(o, t), r = rate(o.k, l, W.R, A, THEMES[o.k][2]), end = ++o.j >= o.n; for (const e of r) { const b = W.b.get(e[0]); if (e[1] && b.star) e[1] *= 2; if (end) b.star = 0; e[1] = F.pay(e[0], e[1]); } if (end) { W.stop = W.t + HOLD; o.done = t; }
      s.all({ ph: [no, r2(A), end ? 1 : 0], r, l: l.map(b => [b.id, r2(b.x), r2(b.z), r2(b.y), r2(b.dir), b.v > 1.1 ? 1 : 0]) });
    };
    return F.judge({ fresh: () => ({ up: -9, star: 0 }), tick(t) { if (!o) { if (t > next && t < s.secs - SET - 5.2) start(t); return; } if (o.done) { if (t > o.done + HOLD) { o = null; next = t + .25; } return; } if (t >= o.at + o.j * GAP) click(t); } });
  },
  client: (g, k) => new Album(g, k),
  bot(b, k) {
    const W = stage(b.ids.length), E = ear(W, {}, b); let o = null, goal = null, till = 0, hop = false, off = 0, wild = 0; return pilot(b, k, W, (me, l, t) => {
      if (!o || t > o.at + (o.n - 1) * GAP + .1) return [null, false]; const left = o.at - t, A = angle(o, Math.max(t, o.at)), X = Math.cos(A), Z = Math.sin(A), H = THEMES[o.k][2], D = W.R + BACK, e = E.near(me, 3 + b.level * 3); if (left > 2.6 && e) return [Math.atan2(e.z - me.z, e.x - me.x), false];
      if (t > till) { // la meilleure place : dans le cadre, peu de monde devant
        till = t + .35 + (1 - b.level) * .6; let top = -1e9; for (let d = BACK + 1.1; d < BACK + 8; d += 1.6) for (let i = -2; i <= 2; i++) { const s = i / 2 * d * Math.tan(H) * .72, x = X * (D - d) + Z * s, z = Z * (D - d) - X * s; if (Math.hypot(x, z) > W.R - .6) continue; let q = -d * 1.1 - Math.hypot(x - me.x, z - me.z) * .35 + b.rng() * 5 * (1.1 - b.level); for (const f of l) { const fx = f.x - X * D, fz = f.z - Z * D, fd = -fx * X - fz * Z, fs = fx * Z - fz * X; if (fd > 1 && fd < d + .6 && Math.abs(fs / fd - s / d) < 1.1 / d) q -= 4; } if (q > top) { top = q; goal = [x, z]; } }
      }
      const g = goal ?? [0, 0], d = Math.hypot(g[0] - me.x, g[1] - me.z), a = d < .45 ? null : Math.atan2(g[1] - me.z, g[0] - me.x), late = left + off;
      if (o.k === 'dos' && late < .5) return [A + Math.PI, false]; if (o.k === 'statue' && late < .4) return [null, false]; if (!hop && late < .42 && (o.k === 'air' || o.k !== 'statue' && wild > .62)) { hop = true; return [a, true]; } return [a, false];
    }, { on(d) { E.hear(d); if (d.sh) { const [, k, a, w, t, at] = d.sh; o = { k, a, w, t, at, n: k === 'rafale' ? 3 : 1 }; goal = null; till = b.t() + (1 - b.level) * .9; hop = false; off = (b.rng() - .5) * (1.05 - b.level) * 1.5; wild = b.rng(); } if (d.ph?.[2]) o = null; }, raw: true });
  },
});

const PAPER = '#FBFBF9', INK = '#16181D', LEAF = rgb('#8DB52B'), BARK = rgb('#8A5A44'), BODY = rgb('#59616F'), PALE = [.96, .97, .98], FIR = rgb('#8FB88A'), SOILS = [[['#E4EED2', '#CDDDB2'], ['#2B2E33', '#3A3F46']], [['#EFDDB8', '#E0C897'], ['#3B352A', '#4A4234']], [['#EEF3F8', '#D5E0EA'], ['#2C343E', '#3A4552']]].map(l => l.map(m => m.map(rgb)));
/** Une tête à chaque cliché : bouche ouverte, bras en l'air, langue tirée, oreilles d'âne. */
const face = (sc, b, col, k, y = b.y) => {
  const put = craft(sc, b.x, y, b.z, b.dir, S), m = (b.id * 7 + k * 3) % 5, arm = (d, h, r) => put('box', .05, h, d * .66, .24, .62, .24, tint(col, -.12), { b: .06, q: [Math.sin(r * d / 2), 0, 0, Math.cos(r * d / 2)] }); if (m === 4) { put('box', .5, .22, 0, .12, .1, .34, [.1, .1, .12], { b: .03 }); put('box', .56, .1, .02, .12, .2, .17, rgb('#E37A80'), { b: .04 }); } else if (m !== 2) put('box', .5, .16, 0, .12, m ? .24 : .13, .36, [.1, .1, .12], { b: .05 });
  if (m === 0 || m === 3) for (const d of [-1, 1]) arm(d, .72, .35); else if (m === 1) { arm(1, .74, .2); put('ball', .05, 1.32, .72, .26, .26, .26, tint(col, .1), { b: 0 }); } if (m === 2) { for (const d of [-1, 1]) arm(d, .5, 1.1); put('box', .5, .2, 0, .1, .08, .3, [.1, .1, .12], { b: .02 }); }
};
class Album extends Ring {
  constructor(g, k) { super(g, k, stage(g.ids.length), true); this.th.icon = 'jump'; this.show = new Show(this, {}, k); this.show.reach = 6; this.show.push = 15; this.shot = null; this.film = []; this.todo = null; this.pic = null; this.beep = 9; this.flash = -1e4; this.no = 0; this.set = sac(g.seed, [0, 1, 2], 1, 53)[0]; }
  born(b) { this.show.born(b); b.up = -9; b.star = 0; }
  ev(e) { if (e[0] !== 'saut') return; const me = e[1].id === this.g.id; this.g.sfx('swish', { vol: me ? .6 : .15, rate: 1.4 }); if (me) this.g.buzz('click'); }
  hear(d, now) {
    const { g, W } = this; this.show.hear(d, now); if (d.gx?.[2] === 'etoile') { const b = W.b.get(d.gx[1]); if (b) b.star = 1; }
    if (d.sh) { const [i, k, a, w, t, at] = d.sh; this.shot = { i, k, a, w, t, at, n: k === 'rafale' ? 3 : 1, born: now }; this.no = i; this.beep = 9; if (g.t() < at) { g.sfx('join', { vol: .5, rate: 1.1 }); g.buzz('tick'); } }
    if (d.ph) { const [i, A, end] = d.ph; this.todo = { i, A, k: this.shot?.k ?? 'simple', r: d.r, l: d.l, t: now }; if (end) { W.stop = W.t + HOLD - .05; for (const b of W.l) b.star = 0; } if (g.now() - (g.start?.at ?? 0) > 0 && now - this.flash > 300) { this.flash = now; g.sfx('tap', { vol: .9, rate: 1.7 }); g.sfx('swish', { vol: .5, rate: 1.9 }); g.buzz('heavy'); } }
  }
  /** Développe le cliché : la même scène, vue de l'appareil. */
  develop(o) {
    const { sc, g } = this, w = this.demo ? 62 : 300, h = w / 1.5, H = THEMES[o.k][2], q = this.demo ? this.q : 2, cv = document.createElement('canvas'), D = this.R + BACK; cv.width = Math.round(w * q); cv.height = Math.round(h * q); const c = cv.getContext('2d'); c.scale(q, q);
    sc.clear(); sc.view(0, LOOK, 0, D / Math.cos(TILT), TILT, w, h, 2 * Math.atan(Math.tan(H) / 1.5), Math.atan2(-Math.cos(o.A), Math.sin(o.A))); sc.far = 90; const G = sc.ground; G.R = this.R; [G.a, G.b] = this.soil(); this.scenery(o.A); const best = o.r.find(e => e[3])?.[0]; o.tags = [];
    for (const [id, x, z, y, dir, blur] of o.l) { const col = this.col(id), b = { id, x, z, y, dir }, soft = o.k === 'statue' && blur; hero(sc, x, y, z, dir, col, { s: S, t: id, dim: soft ? .45 : 1 }); if (soft) for (const e of [-.3, .3]) hero(sc, x + Math.cos(dir) * e, y, z + Math.sin(dir) * e, dir, col, { s: S, dim: .3 }); else face(sc, b, col, o.i); if (id === best) { const put = craft(sc, x, y, z, dir, S); for (const e of [-.23, .23]) put('box', .55, .56, e, .1, .3, .36, [.1, .1, .12], { b: .05 }); put('box', .55, .68, 0, .1, .08, .3, [.1, .1, .12], { b: .02 }); } const e = o.r.find(e => e[0] === id); if (e?.[1]) { const p = sc.spot(x, y + S * 1.02, z); if (p.x > 4 && p.x < w - 4) o.tags.push([id, p.x, clamp(p.y - 10, 12, h - 8), e[1]]); } }
    o.ok = sc.render(c, q); o.cv = cv; o.w = w; o.h = h; this.pic = o; this.film = [...this.film.slice(-5), o]; if (this.demo) return;
    const mine = o.r.find(e => e[0] === g.id); if (mine?.[1]) { g.gain(mine[1], g.W / 2, g.area.y + g.area.h * (g.land ? .8 : .72), { size: mine[3] ? 46 : 34 }); chord(1, 2 + Math.min(4, mine[1]), .8); if (mine[3]) g.buzz('twice'); } else if (mine) g.sfx('bad', { vol: .35 });
  }
  /** Le décor de la partie : un parc, une plage ou la neige. */
  soil() { return SOILS[this.set][T.dark ? 1 : 0]; }
  /** La barrière, des arbres et des fanions autour : le fond des photos. */
  scenery(from) { const { sc } = this, R = this.R, D = T.dark; fence(sc, R, (a, i) => [i % 2 ? rgb(D ? '#5B6472' : '#C3CAD5') : rgb(D ? '#6A7484' : '#DDE2E9'), .5]); for (let i = 0; i < 18; i++) { const a = (i + .5) / 18 * TAU, r = R + 2 + i % 3 * .7, x = Math.cos(a) * r, z = Math.sin(a) * r; if (from !== undefined && Math.abs(turn(a, from)) < 1.1) continue; if (i % 3 === 1) { sc.put('box', x, -.4, z, .16, 3.6, .16, BODY, { b: .03 }); sc.put('box', x + .5, 2.5, z, 1, .6, .08, rgb(COL[[1, 3, 2, 7, 5, 6][i / 3 | 0]]), { b: .03, yaw: Math.sin(performance.now() / 500 + i) * .25 }); } else if (this.set === 1) { const c = rgb(COL[[1, 2, 7, 5, 4, 6][i % 6]]); sc.put('cyl', x, -.4, z, .14, 2.6, .14, PALE, { b: .02 }); sc.put('cyl', x, 1.7, z, 2.7, .22, 2.7, PALE, { b: .04 }); sc.put('cone', x, 1.86, z, 2.8, .95, 2.8, c, { b: 0, pat: 2 }); } else if (this.set === 2) { sc.put('cyl', x, -.4, z, .4, .9, .4, BARK, { b: .04 }); for (const [y, w] of [[.2, 2.1], [1, 1.7], [1.8, 1.2]]) { sc.put('cone', x, y, z, w, 1.3, w, FIR, { b: 0 }); sc.put('cone', x, y + .52, z, w * .62, .82, w * .62, PALE, { b: 0 }); } } else { sc.put('cyl', x, -.4, z, .4, 1.5, .4, BARK, { b: .04 }); sc.put('ball', x, .8, z, 1.9 + i % 2 * .5, 2 + i % 2 * .7, 1.9 + i % 2 * .5, tint(LEAF, i % 2 ? -.12 : .08), { b: 0 }); } } }
  /** Le photographe, son trépied, et le cadre au sol. */
  lens(t, now) {
    const o = this.shot, { sc, R } = this; if (!o) return; const A = angle(o, Math.min(t, o.at + (o.n - 1) * GAP)), X = Math.cos(A), Z = Math.sin(A), H = THEMES[o.k][2], col = rgb(COL[THEMES[o.k][1]]), up = ease.back(clamp((now - o.born) / 350, 0, 1)), D = R + BACK, r = R + 1.75, lean = Math.max(0, 1 - Math.abs(t - o.at) * 5);
    sc.put('cyl', X * r, -.5, Z * r, 2.6, .52, 2.6, tint(col, T.dark ? -.3 : .35), { b: .06 }); hero(sc, X * (r + .3), .02 + (1 - up) * 2, Z * (r + .3), A + Math.PI, BODY, { s: 1.05, t: t, squash: lean }); const put = craft(sc, X * r, 0, Z * r, A + Math.PI, 1.05 * up); put('cyl', -.3, .98, 0, .86, .16, .86, col, { b: .05 }); put('ball', -.3, 1.12, 0, .16, .14, .16, col, { b: 0 }); for (const [a, b] of [[.62, 0], [.36, .26], [.36, -.26]]) put('box', a, 0, b, .07, .66, .07, [.12, .13, .15], { b: .01 }); put('box', .45, .6, 0, .46, .46, .62, [.12, .13, .15], { b: .06 }); put('box', .3, 1.04, 0, .2, .12, .24, [.12, .13, .15], { b: .03 }); put('ball', .72, .64, 0, .24, .38, .38, now - this.flash < 160 ? [1, 1, 1] : rgb('#7FB4D6'), { b: 0, pat: now - this.flash < 160 ? 5 : 0 });
    // Le cadre : des dalles teintées, et deux bords nets
    const E = [X * D, Z * D], q = tint(col, T.dark ? -.52 : .62), g = 1.5, n = Math.ceil(R / g), k = Math.tan(H); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = i * g, z = j * g; if (Math.hypot(x, z) > R - .5 || !this.seen(x, z, 1)) continue; const a = x - E[0], b = z - E[1], d = -a * X - b * Z, s = Math.abs(a * Z - b * X) / k / d; if (s > 1) continue; sc.put('box', x, .004, z, g * .9 * up, .03, g * .9 * up, q, { b: .02 }); }
    for (const e of [-1, 1]) for (let d = BACK * .6; d < R * 2 + BACK; d += 1.05) { const s = e * d * k, x = E[0] - X * d + Z * s, z = E[1] - Z * d - X * s; if (Math.hypot(x, z) > R - .1 || !this.seen(x, z, 1)) continue; sc.put('box', x, .01, z, .8 * up, .1, .2, col, { b: .03, yaw: -Math.atan2(-Z - X * e * k, -X + Z * e * k) }); }
    this.at = { x: X * r, z: Z * r, y: 1, A, H };
  }
  draw(c, dt, t) {
    if (this.todo) { const o = this.todo; this.todo = null; this.develop(o); } this.run(dt, t); const { sc, W, g } = this, w = this.view, now = performance.now(), D = T.dark, mt = Math.max(0, t), G = sc.ground; this.shoot(w.x * .92, w.z * .92, 13.6, dt); [G.a, G.b] = this.soil(); this.scenery(); if (this.shot && mt > this.shot.at + (this.shot.n - 1) * GAP + HOLD) this.shot = null; this.at = null; this.lens(mt, now); this.show.floor(sc);
    const still = W.t < (W.stop ?? 0), o = this.shot, me = this.me; for (const b of W.l) { const y = W.y(b), col = this.col(b.id); hero(sc, b.x, y, b.z, b.dir, col, { s: S, run: still || y ? 0 : Math.hypot(b.vx, b.vz) / 7, t: mt + b.id, dim: this.dim(b) }); if (still && this.pic) face(sc, b, col, this.pic.i, y); this.show.worn(sc, b, 2.3); if (b.star) sc.put('ball', b.x + Math.cos(now / 300) * .9, y + 1.1, b.z + Math.sin(now / 300) * .9, .34, .34, .34, rgb(COL[3]), { b: 0, pat: 5 }); if (y) sc.put('cyl', b.x, .012, b.z, 1, .012, 1, D ? [.1, .11, .13] : [.68, .71, .76], { b: 0 }); this.name(b.id, b.x, y + 1.95, b.z); }
    this.falls(dt, () => { }); this.shards(dt); const A = this.at; this.end(c, this.dots(), (x, y, r) => { if (A) { const q = r / this.R0, E = (this.R + BACK) * q, k = Math.tan(A.H); c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.fillStyle = COL[THEMES[o?.k ?? 'simple'][1]]; c.globalAlpha = .4; c.beginPath(); c.moveTo(x + Math.cos(A.A) * E, y + Math.sin(A.A) * E); for (const e of [-1, 1]) { const L = 90, X = Math.cos(A.A), Z = Math.sin(A.A); c.lineTo(x + X * E - X * L + Z * L * k * e, y + Z * E - Z * L - X * L * k * e); } c.fill(); c.restore(); c.globalAlpha = 1; } this.show.dots(c, x, y, r); });
    if (this.demo) { this.print(c, now); this.burst(c, now); return; } const a = g.area, y0 = a.y + 10;
    if (o && g.live() && mt < o.at + (o.n - 1) * GAP + .05) {
      const [s, col] = THEMES[o.k]; if (A) edge(this, c, A, COL[col], c => { c.fillStyle = col === 3 || col === 4 ? INK : '#fff'; c.beginPath(); c.roundRect(-8, -5, 16, 11, 2.5); c.roundRect(-3.5, -7.5, 7, 4, 1); c.fill(); c.fillStyle = COL[col]; c.beginPath(); c.arc(0, .5, 3, 0, 7); c.fill(); });
      const left = o.at - mt, dbl = o.at > this.show.dbl, u = clamp((now - o.born) / 260, 0, 1) * clamp((1500 - now + o.born) / 200, 0, 1); if (u > 0) { c.font = '800 25px Lexend, sans-serif'; const k = ease.back(u), W = Math.min(g.W - 40, c.measureText(s).width) + 30; c.globalAlpha = Math.min(1, u * 1.5); c.fillStyle = T.panel; rrect(c, g.W / 2 - W / 2 * k, y0 + 16 - 21 * k, W * k, 42 * k, 13); c.fill(); text(c, s, g.W / 2, y0 + 17, 25 * k, T.ink, { w: 800, max: g.W - 40 }); c.globalAlpha = 1; } else chip(c, g, s + (dbl ? ', points doubles' : ''), clamp(left / SET, 0, 1), y0, col); const n = Math.ceil(left); if (n < this.beep && n > 0 && n < 4) { this.beep = n; g.sfx('tick', { vol: .7, rate: 1 + (3 - n) * .15 }); g.buzz('tick'); } if (left < 3 && left > 0) { const k = 1 + (1 - ease.out(clamp((n - left) * 4, 0, 1))) * .5; text(c, String(n), g.W / 2, y0 + 66, 44 * k, T.ink, { w: 800 }); }
      if (me?.on && A && left < SET - .6) { // ce que l'appareil voit de moi
        const v = see(W.l.map(b => ({ id: b.id, x: b.x, z: b.z, y: W.y(b) })), this.R, A.A, A.H).get(me.id), p = sc.spot(me.x, W.y(me) + .6, me.z), e = clamp(p.k * 1.05, 24, 44), q = e * .42; c.strokeStyle = v.part > .6 ? '#8DB52B' : v.part > .08 ? COL[3] : COL[1]; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(p.x + i * e, p.y + j * (e - q)); c.lineTo(p.x + i * e, p.y + j * e); c.lineTo(p.x + i * (e - q), p.y + j * e); c.stroke(); }
      }
    }
    if (g.secs && t > g.secs - 3.6 && !this.shot && this.film.length > 1) this.wall(c, clamp((t - g.secs + 3.6) / .4, 0, 1)); else this.print(c, now); this.burst(c, now);
  }
  burst(c, now) { const u = (now - this.flash) / 260; if (u > 1) return; const g = this.g; c.globalAlpha = (1 - u) * (this.demo ? .35 : .85); c.fillStyle = '#fff'; c.fillRect(-20, g.area.y - (this.demo ? 0 : 20), g.W + 40, g.H + 40); c.globalAlpha = 1; }
  /** Une photo sur papier, à la place voulue. */
  paper(c, o, x, y, w, rot, full) {
    const h = w / 1.5, m = w * .045, foot = w * .15, g = this.g; c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = 'rgba(12,14,20,.22)'; rrect(c, -w / 2 - m + 3, -h / 2 - m + 5, w + m * 2, h + m + foot, 5); c.fill(); c.fillStyle = PAPER; rrect(c, -w / 2 - m, -h / 2 - m, w + m * 2, h + m + foot, 5); c.fill(); c.drawImage(o.cv, -w / 2, -h / 2, w, h); if (!full) return c.restore(); const k = w / o.w;
    for (const [id, X, Y, p] of o.tags) { const s = '+' + p; c.font = '800 17px Lexend, sans-serif'; const W = c.measureText(s).width + 12; c.fillStyle = COL[SLOT[id]]; rrect(c, X * k - w / 2 - W / 2, Y * k - h / 2 - 12, W, 23, 7); c.fill(); text(c, s, X * k - w / 2, Y * k - h / 2 + .5, 17, SLOT[id] === 3 || SLOT[id] === 4 ? INK : '#fff', { w: 800 }); }
    const mine = o.r.find(e => e[0] === g.id), top = o.r.find(e => e[3]), s = mine && g.plays ? mine[3] ? 'On ne voit que toi' : mine[1] ? 'Tu y es' : WHY[mine[2]] : top ? g.name(top[0]) + ' en vedette' : 'Personne'; text(c, s, 0, h / 2 + foot * .48, Math.min(19, foot * .5), INK, { w: 700, max: w - 10 }); c.restore();
  }
  /** Le cliché du moment sort de l'appareil, se montre, puis s'en va. */
  print(c, now) {
    const o = this.pic, g = this.g, a = g.area; if (!o?.ok) return; const u = (now - o.t) / 1000, life = this.demo ? 1.3 : 1.7; if (u > life + .3 || u < 0) return; const w = this.demo ? 62 : Math.min(a.w * .74, g.land ? a.h * .78 : 330), inn = ease.back(clamp((u - .1) / .3, 0, 1)), out = clamp((u - life) / .3, 0, 1); if (inn <= 0) return; this.paper(c, o, a.x + a.w / 2 + out * a.w * .9, a.y + a.h * (this.demo ? .47 : g.land ? .46 : .33) - (1 - inn) * 60, w * lerp(.6, 1, inn), -.05 + out * .4, !this.demo);
  }
  /** À la fin, l'album : les derniers clichés, côte à côte. */
  wall(c, u) { const g = this.g, a = g.area, l = this.film, cols = g.land ? 3 : 2, rows = Math.ceil(l.length / cols), w = Math.min(a.w / cols - 34, (a.h / rows - 40) * 1.4, 240), H = w / 1.5 * 1.28 + 16; l.forEach((o, i) => { if (!o.ok) return; const k = ease.back(clamp(u * 2 - i * .16, 0, 1)); if (k <= 0) return; this.paper(c, o, a.x + a.w / 2 + (i % cols - (cols - 1) / 2) * (w + 30), a.y + a.h / 2 + ((i / cols | 0) - (rows - 1) / 2) * H, w * k, (i * 37 % 9 - 4) * .018, false); }); }
}
