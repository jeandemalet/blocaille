// Le distributeur : une seule machine pour tous. On la secoue en cadence, ce qui tombe est au plus vif, et trop secouée elle s'écrase sur un côté.
import { T, COL, SLOT, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, dot, line, k01, tip } from '../core/mini.js';
import { p as P, q as Q, o as O, l as L } from '../core/art.js';
import { Theatre } from './theatre.js';
import { guy, tag, shout, twice, INK, CREAM, TAU } from './bonhomme.js';

const SECS = 85, DBL = 70, COLS = 4, ROWS = 4, RUN = .55, WAIT = .34, DOWN = .62, FLAT = 2.7, LIFE = 3, OUT = .55, MW = 43, MH = 84, r3 = v => Math.round(v * 1000) / 1000;
const SHOW = { vigile: ['Le vigile regarde, ne pousse plus', 2, 5], panne: ['Panne, tout glisse', 6, 7], metro: ['Un métro passe dessous', 8, 6], fou: ['Le distributeur s\'affole', 3, 6], colle: ['Semelles collées, on reste de ce côté', 4, 6] };
/* ---------- Ce qu'on y trouve ---------- */
/** v : ce qu'il rapporte ; h : jusqu'où il faut pencher pour qu'il glisse ; d : son dessin, de rayon 1. */
const KIND = {
  bonbon: { v: 1, h: .07, d(c) { for (const u of [-1, 1]) { c.fillStyle = COL[4]; c.beginPath(); c.moveTo(u * .4, 0); c.lineTo(u * .95, -.42); c.lineTo(u * .95, .42); c.fill(); } dot(c, 0, 0, .56, COL[1]); line(c, CREAM, .13, [-.22, -.34], [.1, .4]); } },
  sucette: { v: 2, h: .11, d(c) { line(c, CREAM, .15, [0, .1], [0, .98]); dot(c, 0, -.32, .6, COL[7]); c.strokeStyle = CREAM; c.lineWidth = .12; c.beginPath(); c.arc(0, -.32, .32, 0, 4.6); c.stroke(); } },
  chips: { v: 2, h: .12, d(c) { box(c, -.66, -.86, 1.32, 1.72, .14, COL[3]); box(c, -.66, -.86, 1.32, .26, .08, COL[1]); box(c, -.66, .64, 1.32, .22, .08, COL[1]); c.fillStyle = '#C98B2A'; c.beginPath(); c.ellipse(0, .04, .42, .3, -.4, 0, TAU); c.fill(); } },
  canette: { v: 3, h: .17, d(c) { box(c, -.48, -.88, .96, 1.76, .2, COL[1]); box(c, -.42, -.94, .84, .18, .06, '#C3C8D0'); box(c, -.42, .78, .84, .14, .05, '#C3C8D0'); box(c, -.48, -.2, .96, .4, 0, CREAM); } },
  soda: { v: 3, h: .17, d(c) { box(c, -.48, -.88, .96, 1.76, .2, COL[5]); box(c, -.42, -.94, .84, .18, .06, '#C3C8D0'); box(c, -.42, .78, .84, .14, .05, '#C3C8D0'); dot(c, 0, 0, .3, COL[3]); } },
  glace: { v: 4, h: .2, d(c) { c.fillStyle = '#C98B4E'; c.beginPath(); c.moveTo(-.44, 0); c.lineTo(.44, 0); c.lineTo(0, 1); c.fill(); dot(c, 0, -.3, .54, COL[4]); dot(c, .16, -.5, .16, CREAM); } },
  sandwich: { v: 4, h: .21, d(c) { c.fillStyle = '#D9A566'; c.beginPath(); c.moveTo(-.9, .62); c.lineTo(0, -.8); c.lineTo(.9, .62); c.closePath(); c.fill(); line(c, '#8DB52B', .16, [-.72, .52], [.72, .52]); line(c, COL[1], .13, [-.56, .3], [.56, .3]); line(c, CREAM, .13, [-.42, .1], [.42, .1]); } },
  canard: { v: 5, h: .25, d(c) { c.fillStyle = COL[3]; c.beginPath(); c.ellipse(-.1, .36, .74, .48, 0, 0, TAU); c.fill(); dot(c, .3, -.3, .42, COL[3]); box(c, .6, -.32, .36, .2, .08, COL[7]); dot(c, .4, -.4, .075, INK); } },
  gateau: { v: 6, h: .29, d(c) { box(c, -.8, -.1, 1.6, .86, .16, '#8A5A44'); box(c, -.8, -.2, 1.6, .36, .16, COL[4]); box(c, -.8, .3, 1.6, .12, 0, CREAM); line(c, CREAM, .12, [0, -.2], [0, -.62]); dot(c, 0, -.76, .13, COL[7]); } },
  ours: { v: 8, h: .32, d(c) { for (const u of [-1, 1]) dot(c, u * .46, -.62, .24, '#A9714B'); dot(c, 0, -.2, .66, '#A9714B'); c.fillStyle = '#E3C09B'; c.beginPath(); c.ellipse(0, .04, .3, .24, 0, 0, TAU); c.fill(); for (const u of [-1, 1]) dot(c, u * .25, -.32, .085, INK); dot(c, 0, -.04, .1, INK); box(c, -.5, .42, 1, .5, .24, '#A9714B'); } },
  coupe: { v: 12, h: .345, d(c) { c.strokeStyle = '#F2C230'; c.lineWidth = .16; for (const u of [-1, 1]) { c.beginPath(); c.arc(u * .5, -.42, .28, 0, TAU); c.stroke(); } c.fillStyle = '#F2C230'; c.beginPath(); c.moveTo(-.58, -.86); c.lineTo(.58, -.86); c.quadraticCurveTo(.5, .3, 0, .3); c.quadraticCurveTo(-.5, .3, -.58, -.86); c.fill(); box(c, -.1, .2, .2, .42, 0, '#D9A41E'); box(c, -.44, .56, .88, .34, .08, INK); line(c, '#FFF3C4', .12, [-.3, -.62], [-.22, -.1]); } },
  poisson: { v: -4, h: .14, d(c) { c.fillStyle = '#7E9A6B'; c.beginPath(); c.ellipse(-.14, .1, .66, .4, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(.4, .1); c.lineTo(.96, -.3); c.lineTo(.96, .5); c.fill(); for (const u of [-1, 1]) line(c, INK, .08, [-.54 - .1, .02 - u * .1], [-.54 + .1, .02 + u * .1]); for (const u of [-.4, 0, .4]) line(c, T.sub, .07, [u, -.46], [u + .1, -.62], [u - .06, -.76], [u + .06, -.94]); } },
};
const NAMES = Object.keys(KIND);
/** Les machines : k la raideur (petite, elle balance lentement), lim l'angle où elle verse, l ce qu'elle vend. */
const MACH = [
  { n: 'Boissons', c: 2, k: 6.4, lim: .42, l: 'canette canette canette soda soda soda chips chips bonbon sandwich poisson'.split(' ') },
  { n: 'Bonbons', c: 1, k: 10.5, lim: .37, l: 'bonbon bonbon bonbon sucette sucette sucette chips gateau canard poisson'.split(' ') },
  { n: 'Peluches', c: 6, k: 7.4, lim: .41, l: 'ours ours canard canard canard sucette bonbon bonbon chips poisson'.split(' ') },
  { n: 'Glaces', c: 5, k: 8.4, lim: .39, l: 'glace glace glace glace gateau soda soda sucette bonbon poisson'.split(' ') },
  { n: 'Pique-nique', c: 7, k: 5.6, lim: .44, l: 'sandwich sandwich sandwich chips chips canette soda gateau glace poisson'.split(' ') },
];
/** La k-ième machine de la partie et ce qu'elle contient : une coupe d'or chacune, tout en haut. */
const stock = (seed, no) => { const r = rng(mix(seed, 8810 + no)), m = [...sac(seed, [0, 1, 2, 3, 4], 5, 88)][no % 5], M = MACH[m], l = Array.from({ length: COLS * ROWS }, () => r.pick(M.l)); l[r.int(COLS)] = 'coupe'; l[COLS + r.int(COLS)] = r() < .5 ? 'ours' : 'gateau'; let bad = 0; for (let i = 0; i < l.length; i++) if (l[i] === 'poisson' && ++bad > 2) l[i] = 'bonbon'; return { m, M, l: l.map(k => ({ k, slip: 0, off: false })) }; };
const theatre = seed => new Theatre(seed, SHOW, { first: 13, gap: 14.5, n: 4, until: SECS - 22, salt: 8800 });

/** Ce qui se balance : le même calcul chez l'hôte et sur chaque téléphone. */
class Rock {
  constructor(seed) { this.seed = seed; this.no = 0; this.load(0); }
  load(no) { this.no = no; Object.assign(this, stock(this.seed, no)); this.a = 0; this.v = 0; this.fell = 0; this.at = 0; this.hit = false; }
  /** 0 debout, sinon le côté où elle tombe. */
  step(dt, t) {
    if (this.fell) { this.v += this.fell * 9 * dt; this.a = clamp(this.a + this.v * dt, -1.5, 1.5); return; }
    const q = this.a / this.M.lim; this.v += (-this.M.k * this.a * (1 - q * q) - .22 * this.v) * dt; this.a += this.v * dt;
  }
  push(side, p) { if (!this.fell) this.v -= side * p; }
  get risk() { const e = this.a / this.M.lim; return clamp(Math.sqrt(this.v * this.v / this.M.k / this.M.lim ** 2 * 2 + e * e * (2 - Math.min(1, e * e))), 0, 1.2); }
}

/** La machine de la vignette. */
const VITRINE = { M: MACH[1], l: 'coupe bonbon ours canard bonbon sucette canard gateau sucette bonbon chips sucette bonbon sucette bonbon chips'.split(' ').map(k => ({ k, slip: 0, off: false })) };

export const distributeur = {
  id: 'distributeur', name: 'Le distributeur', cat: 'adresse', secs: SECS, referee: true, trio: true, min: 2,
  rule: 'Pousse la machine en cadence, attrape ce qui tombe de ton côté, et file si elle bascule.',
  how: 'Glisse le doigt vers la machine pour la pousser : en suivant le balancement, elle penche de plus en plus. Ce qui tombe roule du côté où elle penche, et seuls ceux de ce côté peuvent le toucher. Trop secouée, elle s\'écrase : ceux de dessous perdent un dixième de leurs points, ceux d\'en face ramassent ce qu\'elle recrache. Le bouton te fait passer de l\'autre côté, et les places changent à chaque nouvelle machine. Laisse le poisson pourri par terre. Les quinze dernières secondes comptent double.',
  art: P('M6 2.500H18Q19.500 2.500 19.500 4V20.500H4.500V4Q4.500 2.500 6 2.500Z', 'B') + Q(6.500, 5, 8.5, 'W', 1) + Q(7.500, 6, 2.6, 'R', .8) + Q(11.200, 6, 2.6, 'Y', .8) + Q(7.500, 10, 2.6, 'L', .8) + O(17.300, 7, 1.1, 'Y') + Q(6.500, 15.500, 11, 'K', 1).replace('height="11"', 'height="3"') + L('M1.500 8L3 10M1.500 13L3 11.500M22.500 8L21 10M22.500 13L21 11.500', 'O', 1.8),
  demo: [6, (c, t) => {
    const w = t * 3.1, big = .1 + Math.min(1, t / 3.9) * .3, u = k01(t, 4.1, 4.65), a = t < 4.1 ? Math.sin(w) * big : lerp(Math.sin(4.1 * 3.1) * .4, 1.45, u * u), X = 38, push = t < 4.1 ? Math.max(0, Math.sin(w + 1.3)) ** 3 : 0, flat = u >= 1, shake = flat ? Math.sin(t * 60) * Math.exp(-(t - 4.65) * 9) * 3 : 0;
    box(c, 0, 82, 100, 18, 0, T.cell); c.save(); c.translate(shake, shake); if (!flat) guy(c, 72, 84, 21, 1, { dx: -1, dy: -.4, face: t > 3.6 ? 'peur' : '' }); c.save(); c.translate(X, 82); c.scale(.68, .68); machine(c, VITRINE, a, t, { risk: t < 4.1 ? big * 2.2 : 1 }); c.restore();
    guy(c, 12 + push * 5, 84, 21, 2, { dx: 1, a: push * .2, face: flat ? 'joie' : push > .3 ? 'effort' : '' }); if (flat) for (const d of [-1, 1]) box(c, 84 + d * 5 - 2.5, 80, 5, 7, 2, shade(COL[1], -.35));
    if (t > 1.5 && t < 4) { const k = t - 1.5; item(c, 'canette', 22 - k * 3, 88 - Math.abs(Math.cos(k * 5)) * 16 * Math.exp(-k * 2), 6, -k * 3); } if (flat) ['coupe', 'ours', 'glace'].forEach((e, i) => { const k = t - 4.65; item(c, e, 34 - i * 11 - Math.min(1, k * 2) * 8, 88 - Math.abs(Math.cos(k * 5 + i)) * 15 * Math.exp(-k * 2), 6, k * 1.5 * (1 - Math.min(1, k * .8))); }); c.restore(); if (push > .3) tip(c, 14 + push * 8, 68, 1);
  }],
  server(s) {
    const n = s.ids.length, r = s.rng, th = theatre(s.seed), K = new Rock(s.seed), B = new Map(), G = new Map(), power = .14 / Math.max(1, n / 2) ** .7 + .015, seats = r.shuffle([...s.ids]); let old = 0, no = 0, tick = 0, up = 0, spit = 0, jolt = 0;
    seats.forEach((id, i) => B.set(id, { id, side: i % 2 ? 1 : -1, cd: 0, run: 0, flat: 0 })); const two = () => s.t() > DBL ? 2 : 1, here = (b, t) => t > b.run && t > b.flat && s.alive().includes(b.id);
    const shed = (k, side, t) => { G.set(++no, { k, side, t: t + OUT, end: t + OUT + LIFE }); s.all({ d: [no, NAMES.indexOf(k), side, r3(.25 + r() * .75)] }); };
    const drop = (i, side, t) => { const e = K.l[i]; e.off = true; s.all({ o: i }); shed(e.k, side, t); };
    /** À chaque machine, les places tournent : à nombre impair, chacun a son tour d'être seul de son côté. */
    const next = t => { K.load(K.no + 1); up = 0; const l = seats.filter(i => B.has(i)), S = []; if (l.length > 2) l.forEach((id, i) => { const b = B.get(id), e = (i + K.no) % l.length % 2 ? 1 : -1; if (b.side !== e) { b.side = e; b.run = t + RUN; } S.push([id, e]); }); s.all({ nw: K.no, ...S.length && { sd: S } }); };
    return {
      init() { s.all({ sd: [...B.values()].map(b => [b.id, b.side]) }); },
      lost(id) { B.delete(id); s.all({ by: id }); },
      on(id, d) {
        const t = s.t(), b = B.get(id); if (!b || t < 0 || t > SECS) return;
        if (d.p !== undefined) { if (!here(b, t) || t < b.cd || K.fell) return; b.cd = t + WAIT - .06; const p = clamp(+d.p || 0, .35, 1); K.push(b.side, power * p); if (th.has('vigile') && th.on.end - t < SHOW.vigile[2] - .5) { const v = Math.min(5, s.score[id] ?? 0); s.add(id, -v); s.all({ pv: [id, v] }); } s.all({ p: [id, r3(p)] }); }
        else if (d.c) { if (!here(b, t) || th.has('colle')) return; b.side = -b.side; b.run = t + RUN; s.all({ c: [id, b.side] }); }
        else if (d.g !== undefined) { const e = G.get(d.g); if (!e || t < e.t - .15 || !here(b, t) || e.side !== b.side) return; G.delete(d.g); const v = KIND[e.k].v * two(), w = v < 0 ? -Math.min(-v, s.score[id] ?? 0) : v; s.add(id, w); s.all({ g: [d.g, id, w] }); }
      },
      tick(t) {
        const dt = clamp(t - old, 0, .12); old = t; th.tick(t); if (up) { if (t > up) next(t); } else {
          if (th.has('metro') && t > jolt) { jolt = t + .16; K.v += (r() - .5) * .3; } for (let i = 0; i < 4; i++) K.step(dt / 4); const A = Math.abs(K.a), S = Math.sign(K.a);
          if (!K.fell) {
            const f = th.has('panne') ? 3 : 1; K.l.forEach((e, i) => { if (e.off) return; const h = KIND[e.k].h * K.M.lim / .4 * (f > 1 ? .8 : 1); if (A > h) { e.slip += ((A - h) * 8 + .16) * dt * f; if (e.slip >= 1) drop(i, S, t); } });
            if (th.has('fou') && t > spit) { spit = t + .5; const l = K.l.map((e, i) => i).filter(i => !K.l[i].off); if (l.length) drop(r.pick(l), r() < .5 ? -1 : 1, t); }
            if (A > K.M.lim) { K.fell = S; K.at = t; s.all({ f: S }); } else if (K.l.filter(e => !e.off).length < 4 && A < .09) { up = t + .5; s.all({ em: 1 }); }
          } else if (!K.hit && t > K.at + DOWN) {
            K.hit = true; const under = [...B.values()].filter(b => b.side === K.fell && t > b.run && s.alive().includes(b.id)), l = under.map(b => { b.flat = t + FLAT; const v = s.score[b.id] ?? 0, w = Math.min(v, Math.max(3, Math.round(v * .1))); s.add(b.id, -w); return [b.id, w]; }); s.all({ cr: l, sd: K.fell }); for (const [i, e] of G) if (e.side === K.fell) { G.delete(i); s.all({ z: i }); }
            const rest = K.l.map((e, i) => i).filter(i => !K.l[i].off && K.l[i].k !== 'poisson').sort((a, b) => KIND[K.l[b].k].v - KIND[K.l[a].k].v), take = r.shuffle(rest.slice(0, 7)).slice(0, 2 + Math.ceil(n / 2)); take.forEach((i, j) => drop(i, -K.fell, t + .15 + j * .12)); up = t + 3.1;
          }
        }
        for (const [i, e] of G) if (t > e.end) { G.delete(i); s.all({ z: i }); }
        if (tick++ % 2 === 0) s.all({ s: [r3(t), r3(K.a), r3(K.v), K.no], ...tick % 6 === 1 && { q: K.l.map(e => e.off ? '-' : Math.min(9, Math.floor(e.slip * 10))).join('') } });
      },
    };
  },
  client: g => new Kiosk(g),
  bot(b) {
    const K = new Rock(b.seed), th = theatre(b.seed), G = new Map(), side = new Map(), L = b.level, r = b.rng; let cd = 1 + r(), think = 0, run = 0, flat = 0, mood = 0, till = 0; const me = () => side.get(b.id) ?? 1;
    return {
      on(_, d) { const t = b.t(); if (Array.isArray(d.sd)) for (const [i, e] of d.sd) side.set(i, e); if (d.c) side.set(...d.c); if (d.by !== undefined) side.delete(d.by); if (d.nw !== undefined) K.load(d.nw); if (d.f) { K.fell = d.f; K.at = t; if (d.f === me() && r() < .25 + L * .55) run = t + .08 + r() * .35 * (1.2 - L); } if (d.cr) { for (const [i] of d.cr) if (i === b.id) flat = t + FLAT; } if (d.o !== undefined && K.l[d.o]) K.l[d.o].off = true; if (d.s) { K.a = d.s[1]; K.v = d.s[2]; } if (d.d) G.set(d.d[0], { k: NAMES[d.d[1]], side: d.d[2], at: t + OUT + lerp(1.1, .3, L) * (.6 + r() * .9), bad: r() < (1 - L) * .3 }); if (d.g) G.delete(d.g[0]); if (d.z !== undefined) G.delete(d.z); },
      tick(t) {
        th.tick(t); if (t < flat || t < think || !b.live()) return; think = t + .06 + r() * .07; const S = me(), e = K.a / K.M.lim * S, inn = K.v * S; if (run && t > run) { run = 0; b.send({ c: 1 }); think = t + RUN; return; }
        for (const [i, o] of r.shuffle([...G])) if (o.side === S && t > o.at && (o.k !== 'poisson' || o.bad)) { G.delete(i); b.send({ g: i }); think = t + .16 + (1 - L) * .3; return; }
        if (!run && e > .62 && inn > 0 && K.risk > .93 && r() < .1 + L * .35) { run = t + .1 + r() * .3 * (1.1 - L); return; } const far = [...G.values()].filter(o => o.side === -S && KIND[o.k].v > 3).length; if (!run && far > 1 && r() < .05 + L * .08) { run = t + .1; return; }
        if (t > till) { till = t + 3 + r() * 4; mood = r(); } if (t < cd || K.fell) return; if (th.has('vigile') && r() < .6 + L * .42) return; const out = -S * K.v > -.02 || Math.abs(K.v) < .04, save = e > .5 && inn > 0; if (save && mood < .7 || out && (mood > .25 || Math.abs(K.a) < .2)) { cd = t + WAIT + r() * (.75 - L * .55); b.send({ p: .55 + r() * .45 }); }
      },
    };
  },
};

/* ---------- Dessin ---------- */
export const item = (c, k, x, y, s, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); KIND[k].d(c); c.restore(); };
/** La machine, posée en 0,0 et penchée de a autour du coin qui touche le sol. */
function machine(c, K, a, t, { dark = false, risk = 0, hit = 0, wild = false } = {}) {
  const w = MW, h = MH, S = Math.sign(a) || 1, col = COL[K.M.c], deep = shade(col, -.28), px = S * w / 2; c.save(); c.translate(px, 0); c.rotate(a); c.translate(-px + hit, 0);
  for (const u of [-1, 1]) box(c, u * w * .36 - 3, -3, 6, 3, 1, INK); box(c, -w / 2 + .8, -h - 1.2, w, h - 1, 3, deep); box(c, -w / 2, -h - 2, w, h - 1, 3, col);
  box(c, -w / 2 + 2, -h + .2, w - 4, 6.4, 1.6, dark ? shade(col, -.45) : CREAM); text(c, K.M.n, 0, -h + 3.7, 4.6, dark ? shade(col, -.1) : INK, { w: 800, max: w - 8 });
  const gx = -w / 2 + 2.6, gy = -h + 8.6, gw = w - 13, gh = 57; box(c, gx, gy, gw, gh, 1.6, dark ? '#101216' : T.dark ? '#343A45' : '#EEF1F4'); for (let y = 0; y < ROWS; y++) box(c, gx, gy + (y + 1) * gh / ROWS - 1.2, gw, 1.2, 0, dark ? '#23262D' : '#A9B0BB');
  K.l.forEach((e, i) => { if (e.off) return; const x = i % COLS, y = i / COLS | 0, q = e.show ?? e.slip ?? 0, z = 3.55 * (1 + q * .38), X = gx + (x + .5) * gw / COLS + S * q * 1.4, Y = gy + (y + 1) * gh / ROWS - 1.2 - 3.5 + q * .9; c.globalAlpha = dark ? .22 + q * .5 : 1; item(c, e.k, X, Y, z, S * q * .34 + (q > .55 ? Math.sin(t * 30) * .07 : 0)); }); c.globalAlpha = 1;
  if (!dark) { c.globalAlpha = .2; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(gx + gw * .68, gy); c.lineTo(gx + gw * .92, gy); c.lineTo(gx + gw * .5, gy + gh); c.lineTo(gx + gw * .26, gy + gh); c.fill(); c.globalAlpha = 1; }
  const kx = w / 2 - 8.6; box(c, kx, gy, 6.2, 8, 1, INK); text(c, wild ? '?!' : risk > .8 ? '!!' : 'ok', kx + 3.1, gy + 4.3, 4, risk > .8 || wild ? '#FF7A5C' : '#CFE04A', { w: 800 }); for (let i = 0; i < 9; i++) box(c, kx + i % 3 * 2.15, gy + 10.4 + (i / 3 | 0) * 2.5, 1.7, 1.9, .4, i === 4 && risk > .5 ? COL[3] : shade(col, .45)); box(c, kx + 1.6, gy + 20, 3, 6, 1, INK); box(c, kx + 2.8, gy + 21, .7, 4, .3, '#868C96');
  box(c, -w / 2 + 3.4, -13.2, w - 6.8, 7.6, 1.6, INK); box(c, -w / 2 + 4.4, -12.4, w - 8.8, 3.4, 1, '#3A3F49');
  const on = risk > .55 && Math.sin(t * (8 + risk * 16)) > 0; box(c, -4.4, -h - 5, 8.8, 3.4, 1.4, on ? risk > .85 ? '#FF5A3C' : COL[3] : shade(col, -.1)); c.restore();
}
class Kiosk {
  constructor(g) { this.g = g; this.K = new Rock(g.seed); this.th = theatre(g.seed); this.P = new Map(g.ids.map((id, i) => [id, { id, side: i % 2 ? 1 : -1, x: 0, push: -9, run: -9, flat: -9, joy: -9, from: 0 }])); this.G = new Map(); this.cd = 0; this.swipe = null; this.say = null; this.hitX = 0; this.sol = -9; this.tak = 0; }
  get me() { return this.P.get(this.g.id); }
  layout() { const A = this.g.area, land = this.g.bar, u = this.u = Math.min(A.w / 100, A.h / (land ? 112 : 128), 5.4); this.x0 = A.x + A.w / 2; this.y0 = A.y + (land ? A.h - 15 * u : Math.min(A.h - 100, A.h * .5 + 46 * u)); this.btn = land ? { x: A.x + 6, y: A.y + A.h - 58, w: 64, h: 52 } : { x: this.x0 - 80, y: Math.min(this.y0 + 22 * u, A.y + A.h - 62), w: 160, h: 56 }; }
  px(x, y) { return { x: this.x0 + x * this.u, y: this.y0 + y * this.u }; }
  /** Où se tient chacun : les plus anciens de ce côté contre la machine. */
  spot(p) { const l = [...this.P.values()].filter(o => o.side === p.side), n = l.length, i = l.sort((a, b) => (b.id === this.g.id) - (a.id === this.g.id) || a.id - b.id).indexOf(p), gap = Math.min(10, 14.5 / Math.max(1, n - 1)); p.row = n > 2 ? i % 2 : 0; return p.side * (MW / 2 + 7.3 + i * gap); }
  on(f, d) {
    if (f !== -1) return; const g = this.g, K = this.K, t = g.t(), now = performance.now() / 1000;
    if (Array.isArray(d.sd)) { for (const [i, e] of d.sd) { const p = this.P.get(i); if (p && d.nw === undefined) p.side = e; else if (p && p.side !== e) this.cross(p, e); } if (d.nw === undefined) for (const p of this.P.values()) p.x = this.spot(p); }
    if (d.s) { const [T0, a, v, no] = d.s; if (no !== K.no) K.load(no); if (!K.fell) { const k = new Rock.Lite(K, a, v), late = clamp(t - T0, 0, .25); for (let i = 0; i < 4; i++) k.step(late / 4); const e = Math.abs(k.a - K.a) > .12 ? 1 : .3; K.a = lerp(K.a, k.a, e); K.v = lerp(K.v, k.v, e); } }
    if (d.q) [...d.q].forEach((e, i) => { if (K.l[i]) { if (e === '-') K.l[i].off = true; else K.l[i].slip = +e / 10; } });
    if (d.p) { const [id, p] = d.p, o = this.P.get(id); if (id !== g.id && o) { o.push = now; this.shove(o.side, .35); } }
    if (d.c) { const [id, e] = d.c, o = this.P.get(id); if (o && o.side !== e) this.cross(o, e); }
    if (d.by !== undefined) this.P.delete(d.by);
    if (d.o !== undefined && K.l[d.o]) K.l[d.o].off = true;
    if (d.d) { const [i, k, side, x] = d.d; this.G.set(i, { i, k: NAMES[k], side, X: side * (MW / 2 + 4 + x * 21), t0: now, z: (i * 37 % 10) / 10 }); g.sfx('drop', { vol: .5, rate: 1.1 + (i % 5) * .06 }); }
    if (d.g) { const [i, id, v] = d.g, e = this.G.get(i), o = this.P.get(id); this.G.delete(i); if (e) { const p = this.where(e, now), q = this.px(p.x, p.y); if (id === g.id) { g.gain(v, q.x, q.y - 20, { size: 24 + Math.min(22, Math.abs(v) * 1.6), color: v < 0 ? COL[1] : undefined }); if (v < 0) { g.sfx('bad'); g.buzz('fall'); } else { g.sfx('pick'); g.buzz('click'); if (v > 7) { chord(3, 5, .8); g.fx.burst(q.x, q.y, 3, 18, 300, 9); } } } else { g.sfx('steal', { vol: .3 }); g.fx.text(q.x, q.y - 12, (v < 0 ? '\u2212' : '+') + Math.abs(v), { size: 18, color: g.color(id), dur: .7 }); } } if (o) o.joy = v < 0 ? -9 : now; }
    if (d.z !== undefined) { const e = this.G.get(d.z); if (e) e.bye = now; }
    if (d.f) { K.fell = d.f; K.v = Math.max(Math.abs(K.v), .5) * d.f; this.fall0 = now; g.sfx('warn'); g.buzz('twice'); if (this.me?.side === d.f && g.plays) this.say = { s: 'Elle tombe !', t: now, col: COL[1], ink: '#fff', dur: .7 }; }
    if (d.cr) { this.sol = now; g.sfx('boom'); g.sfx('crash', { vol: .6 }); g.fx.shake(20); g.buzz('heavy'); for (const [id, v] of d.cr) { const o = this.P.get(id); if (!o) continue; o.flat = now; const q = this.px(this.spot(o), -10); if (id === g.id) { g.buzz('fall'); this.say = { s: 'Écrabouillé', t: now, col: COL[1], ink: '#fff', dur: 1.3 }; } if (v) g.fx.text(q.x, q.y - 30, '\u2212' + v, { size: id === g.id ? 34 : 22, color: id === g.id ? COL[1] : g.color(id), dur: 1.2 }); } const q = this.px(K.fell * 40, -2); g.fx.burst(q.x, q.y, 8, 22, 320, 8); }
    if (d.pv) { const [id, v] = d.pv, o = this.P.get(id); if (o) { const q = this.px(this.spot(o), -18); g.fx.text(q.x, q.y, v ? '\u2212' + v : 'Pris !', { size: id === g.id ? 30 : 20, color: COL[1] }); } if (id === g.id) { g.sfx('bad'); g.buzz('twice'); this.say = { s: 'Le vigile t\'a vu', t: now, col: COL[2], ink: '#fff', dur: 1 }; } }
    if (d.em) this.bye = now; if (d.nw !== undefined) { K.load(d.nw); K.hit = false; this.bye = 0; this.came = now; this.sol = -9; g.sfx('swish', { rate: .7, vol: .5 }); }
  }
  cross(o, e) { o.side = e; o.run = performance.now() / 1000; o.from = o.x; this.g.sfx('swish', { vol: o.id === this.g.id ? .6 : .2, rate: 1.4 }); }
  shove(side, vol) { this.hitX = -side * 1.1; this.g.sfx('hit', { vol, rate: .75 + Math.random() * .1 }); }
  get free() { const o = this.me, n = performance.now() / 1000; return o && this.g.live() && n > o.flat + FLAT && n > o.run + RUN; }
  push(p) { const g = this.g, n = performance.now() / 1000, o = this.me; if (!this.free || n < this.cd || this.K.fell) return; this.cd = n + WAIT; o.push = n; g.send({ p: p }); this.shove(o.side, .3 + p * .4); g.buzz('click'); }
  flee() { const g = this.g; if (!this.free) return; if (this.th.has('colle')) { g.sfx('bad', { vol: .5 }); g.buzz('twice'); this.say = { s: 'Collé au sol', t: performance.now() / 1000, col: COL[4], ink: INK, dur: .8 }; return; } this.cross(this.me, -this.me.side); g.send({ c: 1 }); g.buzz('click'); }
  /** Où en est un objet : il descend dans la machine, sort par la trappe, puis rebondit. */
  where(e, now) { const u = now - e.t0; if (u < .22) return { x: 0, y: -34 + u / .22 * 24, a: 0, s: 3, inn: true }; const k = u - .22, v = clamp(k / .5, 0, 1), x = lerp(0, e.X, ease.out(v)), h = Math.abs(Math.cos(Math.min(k * 5.2, 40))) * 20 * Math.exp(-k * 2.1); let y = -3 - h + e.z * 15; const out = e.bye ? clamp((now - e.bye) / .35, 0, 1) : 0; return { x: x + e.side * out * 34, y, a: (e.X - x) * -.12 + out * 4 * e.side, s: 5.2, out }; }
  down(p) {
    const g = this.g, now = performance.now() / 1000, b = this.btn; if (p.x > b.x - 6 && p.x < b.x + b.w + 6 && p.y > b.y - 6 && p.y < b.y + b.h + 6) { this.flee(); return; }
    let best = null, m = Math.max(34, this.u * 7.5); for (const e of this.G.values()) { if (e.bye || e.sent && now - e.sent < .5) continue; const w = this.where(e, now); if (w.inn) continue; const q = this.px(w.x, w.y), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < m) { m = d; best = e; } }
    if (best) { if (best.side !== this.me?.side) { g.sfx('bad', { vol: .3 }); this.say = { s: 'C\'est de l\'autre côté', t: now, dur: .8 }; } else if (this.free) { best.sent = now; g.send({ g: best.i }); g.buzz('tick'); } return; } this.swipe = { id: p.id, x: p.x, t: p.t ?? performance.now() };
  }
  move(p) { const w = this.swipe; if (!w || w.id !== p.id || w.used || !this.me) return; const d = (p.x - w.x) * -this.me.side; if (d < -6) { w.x = p.x; w.t = performance.now(); return; } if (d > 26) { w.used = true; const v = d / Math.max(20, performance.now() - w.t); this.push(clamp(.4 + v * .5, .4, 1)); } }
  up(p) { if (this.swipe?.id === p.id) this.swipe = null; }
  cancel() { this.swipe = null; }
  key(e) { const S = this.me?.side; if (e.key === ' ' || e.key === 'ArrowDown') this.flee(); if (e.key === (S > 0 ? 'ArrowLeft' : 'ArrowRight')) this.push(.8); if (e.key === 'ArrowUp') { const o = [...this.G.values()].find(o => o.side === S && !o.bye); if (o) this.g.send({ g: o.i }); } }
  /** Le robot qui joue à ma place sur les photos. */
  play(t, now) { if (t < (this.next ?? .6)) return; this.next = t + .12; const K = this.K, S = this.me.side; if (K.fell === S || K.risk > .97 && K.a * S > 0 && K.v * S > 0) return this.flee(); const o = [...this.G.values()].find(o => o.side === S && !o.bye && now - o.t0 > .7 && o.k !== 'poisson'); if (o) { this.g.send({ g: o.i }); this.next = t + .3; return; } if (-S * K.v > -.03 && !this.th.has('vigile')) this.push(.9); }
  draw(c, dt, t) {
    const { g, K, u } = this, A = g.area, now = performance.now() / 1000, live = g.live(); if (!u) this.layout(); this.th.tick(t); if (this.pilot && live && this.me) this.play(t, now);
    if (t > 0) for (let i = 0; i < 2; i++) K.step(Math.min(.05, dt) / 2); if (K.fell && now - (this.fall0 ?? now) > DOWN) K.a = K.fell * 1.45; this.hitX *= Math.exp(-dt * 16); const risk = K.fell ? 1 : K.risk, dark = this.th.has('panne');
    if (!K.fell && t > 0 && live) { const S = Math.sign(K.v); if (S !== this.dir && Math.abs(K.a) > .1) { g.sfx('tap', { rate: .45, vol: clamp(Math.abs(K.a) * 1.6, 0, .6) }); } this.dir = S; if (risk > .85 && now > this.tak) { this.tak = now + .28; g.sfx('tick', { rate: 1.3, vol: .6 }); } }
    // le hall : un mur, un sol, des carreaux
    const fx = A.x - (g.ox ?? 0) - 20, fw = A.w + (g.ox ?? 0) + 60, gy = this.y0; box(c, fx, gy - 5 * u, fw, g.H - gy + 5 * u + 20, 0, T.cell); const R = rng(mix(g.seed, 3)); for (let i = 0; i < 9; i++) { const x = A.x + R() * A.w, y = gy - (30 + R() * 80) * u; box(c, x, y, 7 * u, 4.2 * u, 3, T.dark ? '#1A1D22' : '#DDE0E5'); } box(c, fx, gy - 5 * u, fw, 3, 0, T.line);
    c.save(); c.translate(this.x0, this.y0); c.scale(u, u);
    // l'ombre de la chute à venir : elle rougit avec le risque
    const S = K.fell || Math.sign(K.a); if (risk > .5 && !(this.sol > 0)) { const q = clamp((risk - .5) * 2, 0, 1); c.globalAlpha = q * (.25 + .2 * Math.abs(Math.sin(now * 9))); box(c, S > 0 ? MW / 2 : -MW / 2 - MH * .62, -3, MH * .62, 14, 4, COL[1]); c.globalAlpha = 1; }
    if (!K.fell && !this.bye && !this.came) { c.globalAlpha = .14; c.fillStyle = INK; c.beginPath(); c.ellipse(0, 1, MW * .62, 3.4, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
    const l = [...this.P.values()].sort((a, b) => Math.abs(b.x) - Math.abs(a.x)), body = o => {
      const run = (now - o.run) / RUN, back = run >= 0 && run < 1, to = this.spot(o), flat = now - o.flat, k = clamp((now - o.push) / .26, 0, 1), sh = Math.sin(k * Math.PI); o.x = back ? lerp(o.from, to, ease.io(run)) : lerp(o.x, to, Math.min(1, dt * 12)); const y = back ? -Math.abs(Math.sin(run * Math.PI * 3)) * 2 - 5 : 0, out = g.outs.includes(o.id), fear = K.fell === o.side || risk > .85 && S === o.side, X = o.x - o.side * sh * 4.2;
      if (flat < FLAT && this.sol > 0 || flat < FLAT) { const z = flat > FLAT - .3 ? (FLAT - flat) / .3 : 1; guy(c, o.x, 5, 13, SLOT[o.id], { q: 2.05 * z, face: 'ko', dim: out ? .3 : 1 }); for (let i = 0; i < 3; i++) { const a = now * 4 + i * TAU / 3; dot(c, o.x + Math.cos(a) * 7, -2 + Math.sin(a) * 2, .9, COL[3]); } }
      else { if (sh > .05) for (const d of [-1, 1]) line(c, shade(COL[SLOT[o.id]], -.3), 2.4, [X - o.side * 5, -7 + d * 2.4 + 4], [X - o.side * (5 + sh * 5), -7 + d * 2.4 + 4]); guy(c, X, 4 + y, 13, SLOT[o.id], { a: -o.side * sh * .22, dx: -o.side, dy: fear ? -.8 : 0, legs: back ? run * 22 + 1 : 0, face: fear ? 'peur' : k < 1 ? 'effort' : now - o.joy < .9 ? 'joie' : '', dim: out ? .3 : 1, t: now }); } return [o.id, o.x, y - 13.5 - (o.row ?? 0) * 6.4 - (flat < FLAT ? -9 : 0)];
    };
    const tags = []; for (const o of l) if (now - o.run < RUN) tags.push(body(o));
    const gone = this.bye ? clamp((now - this.bye) / .5, 0, 1) : 0, inn = this.came ? clamp((now - this.came) / .38, 0, 1) : 1, Y = -(gone * gone) * 130 - (1 - inn * inn) * 130; if (inn >= 1 && this.came) { this.came = 0; g.sfx('hit', { rate: .6 }); g.fx.shake(6); g.buzz('click'); }
    const lifted = K.fell && this.sol > 0 && now - this.sol > 2.5 ? clamp((now - this.sol - 2.5) / .5, 0, 1) : 0; const M = () => { c.save(); c.translate(0, Y - lifted * lifted * 130); if (Y < -2 || lifted > .02) line(c, T.sub, .8, [0, -MH - 200], [0, -MH]); machine(c, K, K.a + (this.th.has('metro') ? Math.sin(now * 60) * .008 : 0), now, { dark, risk, hit: this.hitX, wild: this.th.has('fou') }); c.restore(); };
    const flat = K.fell && this.sol > 0; if (!flat) M(); else { M(); } for (const o of l) if (!(now - o.run < RUN)) tags.push(body(o));
    // ce qui est par terre
    for (const [i, e] of this.G) { const w = this.where(e, now); if (w.out >= 1) { this.G.delete(i); continue; } if (!w.inn) { c.globalAlpha = .16 * (1 - w.out); c.fillStyle = INK; c.beginPath(); c.ellipse(w.x, 2.4 + e.z * 15, 4, 1.2, 0, 0, TAU); c.fill(); } c.globalAlpha = 1 - w.out; item(c, e.k, w.x, w.y, w.s, w.a); if (!w.inn && now - e.t0 > .7 && KIND[e.k].v > 3) { box(c, w.x - 4.2, w.y - 11.6, 8.4, 5, 1.8, T.ink); text(c, '+' + KIND[e.k].v * (t > DBL ? 2 : 1), w.x, w.y - 8.9, 4, T.bg, { w: 800 }); } c.globalAlpha = 1; }
    if (this.th.has('vigile')) { const x = -44 + Math.sin(now * 1.5) * 1.5; guy(c, x + 2, -14, 12, 8, { dx: 1, t: now }); box(c, x - 4.8, -29.6, 13.6, 3.6, 1.4, COL[2]); box(c, x + 4, -27.4, 7, 1.7, .8, COL[2]); c.globalAlpha = .22; c.fillStyle = COL[3]; c.beginPath(); c.moveTo(x + 8, -20); c.lineTo(60, -46); c.lineTo(60, 8); c.fill(); c.globalAlpha = 1; }
    c.restore(); for (const [id, x, y] of tags) { const q = this.px(x, y - 3.5); if (id === g.id || t < 6 || this.P.get(id)?.row === 0 && g.ids.length < 5) tag(c, g, id, q.x, q.y, 12); }
    // le bouton, les annonces
    const b = this.btn, no = this.th.has('colle') || !this.free && live, hot = this.K.fell && this.sol < 0 && this.K.fell === this.me?.side || risk > .9 && S === this.me?.side; if (g.plays) { c.globalAlpha = no ? .4 : 1; box(c, b.x, b.y, b.w, b.h, 16, hot ? COL[1] : T.panel); const X = b.x + b.w / 2, Yb = b.y + b.h / 2, z = 17, ink = hot ? '#fff' : T.ink; for (const d of [-1, 1]) { line(c, ink, 4, [X - d * z, Yb + d * 7], [X + d * z, Yb + d * 7]); line(c, ink, 4, [X + d * (z - 7), Yb + d * 7 - 7], [X + d * z, Yb + d * 7], [X + d * (z - 7), Yb + d * 7 + 7]); } c.globalAlpha = 1; }
    const y = A.y + 8; if (!this.th.draw(c, g, t, y)) twice(c, g, t, DBL, SECS, y); if (t > DBL && !this.dbl && live) { this.dbl = true; g.sfx('warn'); this.say = { s: 'Points doubles', t: now, col: COL[3], ink: INK, dur: 1.2 }; }
    if (live && t < 5 && !this.hinted) { const p = this.px(this.me.side * 34, -34), S = this.me.side, k = (t * .9) % 1; text(c, 'Pousse', p.x, p.y, 18, T.ink, { w: 800 }); line(c, T.ink, 5, [p.x + S * 22, p.y + 26], [p.x + S * 22 - S * 44 * ease.out(k), p.y + 26]); if (this.cd) this.hinted = true; }
    if (this.say) shout(c, this.say.s, this.x0, this.px(0, -MH - 12).y > A.y + 60 ? this.px(0, -MH - 14).y : A.y + 66, now - this.say.t, { ...this.say, size: 22 });
  }
}
/** Une copie légère qui ne sert qu'à rattraper le retard d'un message. */
Rock.Lite = class { constructor(K, a, v) { this.M = K.M; this.a = a; this.v = v; } step(dt) { const q = this.a / this.M.lim; this.v += (-this.M.k * this.a * (1 - q * q) - .22 * this.v) * dt; this.a += this.v * dt; } };
