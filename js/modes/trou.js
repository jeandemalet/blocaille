import { T, COL, SLOT, rrect, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { Arena, Ghost, kinds, radius, seat, TAU, PAL, tint, tilt, rgb } from './arena.js';
import { programme, chief, full, soon, chip, gift, bubble, tone, NAMES } from './tumulte.js';
import { edge as sign } from './cogne.js';

/* ---------- Trou noir ----------
 * Chaque joueur est un trou qui avale la ville, du plot au gratte-ciel. La ville naît de la graine ; l'hôte dit qui a eu quoi. */
const field = n => 40 + n * 6, SAFE = 1800, FALL = 620, PITCH = .98;
export const wide = m => Math.min(8, .8 + .08 * Math.sqrt(m));
const pace = r => 4.9 + r * .55;
/** Les moments : tout le monde les connaît par la graine, et l'heure suffit à savoir lequel court. La chasse au premier n'existe pas quand on n'a qu'une vie. */
const EVENTS = { chasse: ['Tous peuvent avaler le premier', 1, 11], or: ['Pluie de lingots', 3, 10], train: ['Le train passe', 6, 15], seisme: ['Le sol s\'affaisse', 7, 11] }, evOf = k => { const { chasse, ...e } = EVENTS; return k.one ? e : EVENTS; };
/** Le moment en cours à l'instant t. */
const moment = (plan, t) => plan.find(([, a, b]) => t > a && t < b)?.[0] ?? null;
/** Quand le sol s'affaisse, un trou avale bien plus gros que lui. */
const SOFT = .58, GIFTS = ['eclair', 'aimant', 'bulle'], ZIP = 6, MAG = 8, BUB = 16, PULL = 1.9;
/** Le premier, quand tout le monde le chasse. */
const hunted = (ids, S, on) => on ? chief(ids.filter(i => S[i].on), Object.fromEntries(ids.map(i => [i, S[i].m])), 10) : null;
/** Le plus gros avale l'autre : 5 % de points d'avance suffisent, et au dernier debout, passé une minute, un seul point. q : le premier, pendant la chasse. */
const beats = (a, b, k, t, q) => q && (a === q || b === q) ? b === q : a.m > (k.one && t > 60 ? b.m : b.m * 1.05 + 1);
/** Le trou avalé, c'est celui dont le centre passe sous l'autre. */
const under = (a, b, ra) => Math.hypot(a.x - b.x, a.z - b.z) < ra * .95;
/** Un peu d'élan quand une proie est tout près : sinon, à tailles voisines, on se court après sans fin. */
const rush = (a, l, k, t, q) => l.some(b => beats(a, b, k, t, q) && Math.hypot(a.x - b.x, a.z - b.z) < wide(a.m) + wide(b.m) + 4) ? 1.18 : 1;
/** need : rayon de trou nécessaire. v : points. */
const KIND = {
  plot: { need: .24, v: 1 }, caisse: { need: .34, v: 1 }, parasol: { need: .78, v: 3 }, fontaine: { need: 1.5, v: 14 }, reservoir: { need: 2, v: 28 }, borne: { need: .26, v: 1 }, poubelle: { need: .3, v: 1 }, buisson: { need: .5, v: 2 }, lampe: { need: .55, v: 2 }, banc: { need: .7, v: 2 }, arbre: { need: .82, v: 3 }, sapin: { need: .9, v: 4 },
  auto: { need: 1.06, v: 6 }, camion: { need: 1.3, v: 9 }, kiosque: { need: 1.35, v: 9 }, maison: { need: 1.75, v: 18 }, immeuble: { need: 2.35, v: 40 }, tour: { need: 3, v: 75 },
  tonneau: { need: .36, v: 1 }, vache: { need: .62, v: 3 }, foin: { need: .56, v: 2 }, tracteur: { need: 1.12, v: 7 }, conteneur: { need: 1.45, v: 12 }, tente: { need: 1.5, v: 14 }, silo: { need: 1.55, v: 17 }, bateau: { need: 1.6, v: 17 }, manege: { need: 2, v: 28 }, grange: { need: 2.1, v: 32 }, grue: { need: 2.7, v: 58 }, roue: { need: 2.8, v: 64 },
  lingot: { need: .42, v: 8 }, wagon: { need: 1.1, v: 14 }, loco: { need: 1.4, v: 26 },
};
/** Quatre endroits, un par partie : le nom, sa couleur, le sol de jour, le sol de nuit. */
const PLACES = [['En ville', 2, '#E3E6EA', '#343A44'], ['Sur le port', 5, '#D3E2EA', '#28384A'], ['À la campagne', 7, '#D3E3B4', '#36422A'], ['À la fête foraine', 4, '#ECDCE4', '#43323F']], placeOf = seed => sac(seed, [0, 1, 2, 3], 1, 19)[0];
/** Le train : une ligne droite dans une rue, les wagons l'un derrière l'autre. */
const line = (seed, R) => { const r = rng(mix(seed, 4180)); return { flat: r() < .5, at: (r.int(5) - 2) * 8, way: r() < .5 ? 1 : -1, v: R * 2.4 / 15 }; };
const roll = (L, t) => { const { line: e, start } = L; for (const o of L.cars) { const u = (-L.R - 1 + (t - start) * e.v - o.n * 2.45) * e.way; o.x = e.flat ? u : e.at; o.z = e.flat ? e.at : u; o.off = !(t > start && t < start + 15) || Math.hypot(o.x, o.z) > L.R - 1; } };
const TALL = { maison: 1, reservoir: 2.4, immeuble: 3, tour: 5.5, conteneur: .7, silo: 2.4, bateau: 1, manege: 1.3, grange: 1.7, grue: 4.5, roue: 4 }, HUES = [1, 2, 3, 4, 5, 6, 7], FOUR = [[-1, -1], [1, 1], [-1, 1], [1, -1]];
export function city(seed, R, plan = []) {
  const r = rng(mix(seed, 4100)), l = [], m = Math.ceil(R / 8), place = placeOf(seed), add = (k, x, z, a = 0) => { if (Math.hypot(x, z) < R - KIND[k].need - .9) l.push({ i: l.length, k, x, z, a, c: r.pick(HUES), h: r(), ...KIND[k] }); };
  for (let i = -m; i < m; i++) for (let j = -m; j < m; j++) {
    const X = i * 8 + 4, Z = j * 8 + 4, q = r(), A = r.int(4) * Math.PI / 2, at = (u, v) => [X + Math.cos(A) * u - Math.sin(A) * v, Z + Math.sin(A) * u + Math.cos(A) * v], own = place && q < .62;
    if (own && place === 1) {
      if (q < .2) { add('grue', X, Z, A); for (const [u, v] of FOUR) add('conteneur', ...at(u * 1.5, v * 2.1), A); }
      else if (q < .4) { for (const u of [-1, 0, 1]) add('conteneur', ...at(0, u * 1.35), A); for (let n = 0; n < 8; n++) add('tonneau', ...at(n < 4 ? -2.1 : 2.1, (n % 4 - 1.5) * .8)); }
      else { for (const u of [-1, 1]) add('bateau', ...at(0, u * 1.4), A + (u > 0 ? 0 : Math.PI)); for (let n = 0; n < 6; n++) add(n % 3 ? 'tonneau' : 'caisse', ...at((n - 2.5) * .8, 0)); }
    } else if (own && place === 2) {
      if (q < .18) { add('grange', ...at(-.8, -.6), A); add('silo', ...at(1.7, -1.3)); add('tracteur', ...at(1.2, 1.7), A); add('foin', ...at(-1.5, 2)); add('foin', ...at(-.7, 2)); }
      else if (q < .44) { for (let n = 0; n < 7; n++) add('vache', X + (n % 3 - 1) * 1.6 + r.range(-.3, .3), Z + ((n / 3 | 0) - 1) * 1.6 + r.range(-.3, .3), r() * TAU); add('foin', ...at(2.3, 2.3)); add('foin', ...at(-2.3, 2.3)); }
      else { for (let n = 0; n < 9; n++) add('arbre', X + (n % 3 - 1) * 1.7, Z + ((n / 3 | 0) - 1) * 1.7); for (let n = 0; n < 4; n++) add('caisse', ...at((n - 1.5) * 1.1, .85)); }
    } else if (own && place === 3) {
      if (q < .16) { add('roue', X, Z); for (const [u, v] of FOUR) add('caisse', X + u * 2.4, Z + v * 2.4, r()); }
      else if (q < .36) { add('manege', X, Z); for (const [u, v] of FOUR) add(r() < .5 ? 'parasol' : 'lampe', X + u * 2.2, Z + v * 2.2); }
      else { add('tente', ...at(-1.2, -1.2)); add('tente', ...at(1.3, 1.2)); add('kiosque', ...at(1.3, -1.3), A); for (let n = 0; n < 4; n++) add(n % 2 ? 'banc' : 'poubelle', ...at(-2 + n * .5, 1.6), A); }
    }
    else if (q < .2) { add('tour', X, Z); for (const [u, v] of FOUR) add(r.pick(['buisson', 'borne', 'poubelle']), X + u * 2.3, Z + v * 2.3); }
    else if (q < .44) { add('immeuble', ...at(-.9, -.8), A); add('arbre', ...at(1.9, 1.8)); add('banc', ...at(1.9, -.4), A + Math.PI / 2); add('buisson', ...at(-.8, 2.1)); add('buisson', ...at(-1.8, 2.1)); add('plot', ...at(1.9, -2)); }
    else if (q < .74) for (const [u, v] of FOUR) { if (r() < .74) add('maison', X + u * 1.4, Z + v * 1.4, r.int(4) * Math.PI / 2); else { add('sapin', X + u * 1.4, Z + v * 1.4); add('buisson', X + u * 1.4 + .8, Z + v * 1.4 + .5); } }
    else if (q < .9) { if (r() < .5) add('fontaine', X, Z); else add('reservoir', X, Z); for (let n = 0; n < 3; n++) add('parasol', ...at((n - 1) * 1.7, 2.1)); for (let n = 0; n < 7; n++) { const b = r() * TAU, d = r.range(1.7, 2.6); add(r() < .6 ? 'arbre' : 'sapin', X + Math.cos(b) * d, Z + Math.sin(b) * d); } for (let n = 0; n < 4; n++) add(r() < .5 ? 'buisson' : 'banc', X + r.range(-2.2, 2.2), Z + r.range(-2.2, 2.2), r() * TAU); }
    else { for (let n = 0; n < 6; n++) add('auto', ...at((n % 3 - 1) * 1.6, n < 3 ? -1.4 : 1.4), A + Math.PI / 2); add('kiosque', X, Z, A); for (const u of [-1, 1]) add('parasol', ...at(u * 1.7, 0)); }
    // La rue : lampadaires au coin, voitures garées, plots en ligne
    add('lampe', X - 2.55, Z - 2.55); add('lampe', X + 2.55, Z + 2.55, Math.PI);
    for (const e of [0, 1]) { const f = r.range(-2, 2), on = r(), x = e ? X + f : X - 3.45, z = e ? Z - 3.45 : Z + f, a = e ? 0 : Math.PI / 2; if (on < .42) add('auto', x, z, a); else if (on < .52) add('camion', x, z, a); else if (on < .8) for (let n = -1; n < 2; n++) add('plot', e ? x + n * .7 : x, e ? z : z + n * .7); else add('poubelle', x, z); }
    // Les trottoirs : de quoi manger dès le départ, en petits tas
    for (let n = 0; n < 5; n++) { const e = r.int(4) * Math.PI / 2, f = r.range(-1.9, 1.9), x = X + Math.cos(e) * 2.62 - Math.sin(e) * f, z = Z + Math.sin(e) * 2.62 + Math.cos(e) * f, k = r.pick(['caisse', 'caisse', 'plot', 'borne', 'buisson']); add(k, x, z, r() * TAU); if (k !== 'buisson') { add(k, x - Math.sin(e) * .55, z + Math.cos(e) * .55, r() * TAU); if (r() < .5) add(k, x + Math.sin(e) * .55, z - Math.cos(e) * .55, r() * TAU); } }
  }
  // Ce qui n'arrive qu'aux moments : les lingots tombent partout, les wagons roulent
  const gold = plan.some(e => e[0] === 'or'), train = plan.find(e => e[0] === 'train'), n0 = l.length; if (gold) for (let n = 0; n < R * 2.2; n++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 3); add('lingot', Math.cos(a) * d, Math.sin(a) * d, r() * TAU); } l.gold = l.slice(n0);
  l.R = R; l.cars = []; if (train) { l.line = line(seed, R); l.start = train[1]; const c = r.pick(HUES); for (let n = 0; n < 11; n++) { const o = { i: l.length, k: n ? 'wagon' : 'loco', x: 0, z: 0, a: (l.line.flat ? 0 : Math.PI / 2) + (l.line.way > 0 ? 0 : Math.PI), c: n ? r.pick(HUES) : c, h: 0, n, off: true, ...KIND[n ? 'wagon' : 'loco'] }; l.push(o); l.cars.push(o); } } for (const o of [...l.gold, ...l.cars]) o.rare = true;
  // Rangée par pâtés : on ne regarde que ce qui est tout près, jamais la ville entière
  const C = new Map(); for (const o of l) { if (o.n !== undefined) continue; const x = Math.round(o.x / 8) * 8, z = Math.round(o.z / 8) * 8, q = x * 1000 + z; if (!C.has(q)) C.set(q, { x, z, l: [] }); C.get(q).l.push(o); } l.cells = [...C.values()];
  return l;
}
/** Les objets des pâtés à moins de r d'un point. */
function* around(L, x, z, r) { for (const o of L.cars) if (!o.off) yield o; for (const c of L.cells) if (Math.abs(c.x - x) < r + 4.1 && Math.abs(c.z - z) < r + 4.1) yield* c.l; }
const fits = (o, r, x, z, soft, mag) => o.need * (soft ? SOFT : 1) <= r && Math.hypot(o.x - x, o.z - z) < Math.max(.35, r - o.need * (soft ? .1 : .3)) + (mag ? PULL : 0);

const base = {
  id: 'trou', name: 'Trou noir', arena: true, referee: true,
  how: 'Tu es un trou. Avale les plots, puis les voitures, puis les immeubles, et enfin les trous plus petits que le tien. Quatre endroits : la ville, le port, la campagne, la fête foraine. Au sol, l\'éclair accélère, l\'aimant attire tout, la bulle te sauve une fois. Deux moments par partie : une pluie de lingots, un train à croquer, le sol qui s\'affaisse et laisse avaler bien plus gros que soi, ou la chasse au premier, que même le plus petit peut avaler. Les quinze dernières secondes comptent double.',
  server(s, k) {
    const R0 = field(s.ids.length), plan = programme(s.seed, evOf(k), s.secs), dbl = full(k, s.secs), L = city(s.seed, R0, plan), gone = new Map(), G = new Map(), S = {}, spot = s.rng.shuffle([...s.ids]); let grow = 0, edge = 0, next = 7, no = 0, was = null; for (const i of s.ids) S[i] = { on: false, m: 0, x: 0, z: 0, safe: 0, zip: 0, mag: 0, bub: 0 }; for (const o of L) if (o.rare) gone.set(o.i, 1e9); const now2 = () => moment(plan, s.t()), two = () => s.t() > dbl ? 2 : 1;
    const birth = (id, first) => {
      let [x, z] = seat(s.ids.length, spot.indexOf(id), R0 * .62); x = Math.round(x / 8) * 8; z = Math.round(z / 8) * 8;
      if (!first) { let top = -1; for (let i = 0; i < 24; i++) { const b = s.rng() * TAU, d = Math.sqrt(s.rng()) * (radius(k, R0, s.t()) - 2), X = Math.cos(b) * d, Z = Math.sin(b) * d, q = Math.min(99, ...s.ids.filter(o => S[o].on).map(o => Math.hypot(S[o].x - X, S[o].z - Z) - wide(S[o].m))); if (q > top) { top = q; x = X; z = Z; } } }
      Object.assign(S[id], { on: true, x, z, safe: (first ? s.at : s.now()) + SAFE }); s.all({ b: [id, +x.toFixed(2), +z.toFixed(2), S[id].m], t: first ? s.at : s.now() });
    };
    const die = (id, by) => {
      const o = S[id]; if (!o.on) return; if (by !== null && o.bub > s.t()) { o.bub = 0; o.safe = s.now() + 1500; s.all({ pb: [id, o.safe] }); return; } o.on = false; o.zip = o.mag = o.bub = 0; const at = s.now() + 2300; if (by === null) s.all({ x: id, by, at });
      else { const v = Math.max(12, Math.round(o.m * .4)) * two(); S[by].m += v; s.set(by, S[by].m); if (!k.one) { o.m = Math.round(o.m * .6); s.set(id, o.m); } s.all({ x: id, by, v, at, m: S[by].m }); }
      if (k.one) s.out(id); else s.after(2.3, () => s.alive().includes(id) && birth(id));
    };
    return {
      init() { for (const i of s.ids) birth(i, true); }, lost: id => S[id].on && die(id, null),
      on(id, d) {
        const o = S[id]; if (!o.on) { if (d.e) s.to(id, { u: d.e.filter(i => !gone.has(i)) }); return; } if (d.p) { o.x = d.p[1]; o.z = d.p[2]; s.all({ p: d.p, w: id }); }
        if (d.e) { const l = [], soft = now2() === 'seisme' || moment(plan, s.t() - .6) === 'seisme' ? SOFT : 1; for (const i of d.e) { const e = L[i]; if (!e || gone.has(i) || e.need * soft > wide(o.m) + .05) continue; gone.set(i, e.rare ? 1e9 : s.t()); l.push(i); o.m += e.v * two(); } s.set(id, o.m); s.all({ e: l, w: id, m: o.m }); }
      },
      tick(t) {
        const R = radius(k, R0, t), now = s.now(), l = s.ids.filter(i => S[i].on), q = S[hunted(s.ids, S, moment(plan, t) === 'chasse')]; if (k.one && t > edge) { edge = t + .25; for (const o of L) if (!gone.has(o.i) && o.n === undefined && Math.hypot(o.x, o.z) > R) gone.set(o.i, t); }
        for (const a of l) for (const b of l) { const A = S[a], B = S[b]; if (a !== b && A.on && B.on && now > B.safe && beats(A, B, k, t, q) && under(A, B, Math.max(wide(A.m), B === q ? 1.5 : 0))) die(b, a); }
        const e = moment(plan, t); if (e !== was) { // un moment commence ou finit
          if (e === 'or') { const u = L.gold.map(o => o.i).filter(i => Math.hypot(L[i].x, L[i].z) < R - 1); for (const i of u) gone.delete(i); s.all({ u }); } if (e === 'train') { const { flat, at } = L.line, v = []; for (const o of L) if (!o.rare && !gone.has(o.i) && Math.abs((flat ? o.z : o.x) - at) < 1.15) { gone.set(o.i, t); v.push(o.i); } for (const o of L.cars) gone.delete(o.i); s.all({ v, u: L.cars.map(o => o.i) }); }
          if (was === 'train') { const v = L.cars.map(o => o.i).filter(i => !gone.has(i)); for (const i of v) gone.set(i, 1e9); s.all({ v }); } was = e;
        }
        if (t > next) { next = t + 7 / k.fast; if (G.size < 2 + (s.ids.length > 3) && l.length) { const o = l.reduce((a, b) => S[b].m < S[a].m ? b : a), n = ++no; let p = null; for (let i = 0; i < 20 && !p; i++) { const a = s.rng() * TAU, d = 5 + s.rng() * 7, X = Math.round((S[o].x + Math.cos(a) * d) / 8) * 8, Z = Math.round((S[o].z + Math.sin(a) * d) / 8) * 8; if (Math.hypot(X, Z) < R - 2 && ![...G.values()].some(e => e.x === X && e.z === Z)) p = { x: X, z: Z }; } if (p) { p.k = s.rng.pick(GIFTS); G.set(n, p); s.all({ gf: [n, p.k, p.x, p.z] }); } } }
        for (const [n, p] of G) for (const i of l) { const o = S[i]; if (!o.on || Math.hypot(o.x - p.x, o.z - p.z) > Math.max(1, wide(o.m)) + .2) continue; G.delete(n); if (p.k === 'eclair') o.zip = t + ZIP; else if (p.k === 'aimant') o.mag = t + MAG; else o.bub = t + BUB; s.all({ gx: [n, i, p.k] }); break; }
        if (t > grow) { // la ville repousse sans cesse, à l'écart des trous : le petit matériel d'abord, les tours un peu après
          grow = t + .4; const u = []; for (const [i, at] of gone) { const o = L[i]; if (t - at > 5 + o.v * .05 && !(was === 'train' && Math.abs((L.line.flat ? o.z : o.x) - L.line.at) < 1.15) && Math.hypot(o.x, o.z) < R - 1 && l.every(i => Math.hypot(S[i].x - o.x, S[i].z - o.z) > wide(S[i].m) + 2.5)) { u.push(i); if (u.length > 40) break; } }
          if (u.length) { for (const i of u) gone.delete(i); s.all({ u }); }
        }
      },
    };
  },
  client: (g, k) => new Holes(g, k),
  bot(b, k) {
    const R0 = field(b.ids.length), plan = programme(b.seed, evOf(k), b.secs), L = city(b.seed, R0, plan), gone = new Set(), G = new Map(), O = {}; for (const o of L) if (o.rare) gone.add(o.i); for (const i of b.ids) O[i] = { on: false, m: 0, x: 0, z: 0, zip: 0, mag: 0 }; const me = O[b.id]; let old = 0, think = 0, said = 0, to = null, wait = 0;
    return {
      on(_, d) {
        if (d.e) { for (const i of d.e) gone.add(i); O[d.w].m = d.m; } if (d.v?.length !== undefined) for (const i of d.v) gone.add(i); if (d.u) for (const i of d.u) gone.delete(i); if (d.gf) G.set(d.gf[0], { k: d.gf[1], x: d.gf[2], z: d.gf[3] }); if (d.gx) { G.delete(d.gx[0]); if (d.gx[2] === 'eclair') O[d.gx[1]].zip = b.t() + ZIP; if (d.gx[2] === 'aimant') O[d.gx[1]].mag = b.t() + MAG; } if (d.p && d.w !== b.id) { O[d.w].x = d.p[1]; O[d.w].z = d.p[2]; }
        if (d.b) { const [i, x, z, m] = d.b; Object.assign(O[i], { on: true, x, z, m }); if (i === b.id) { to = null; wait = d.t; } } if (d.x !== undefined) { O[d.x].on = false; if (d.m) O[d.by].m = d.m; }
      },
      tick(t) {
        const now = b.now(), dt = Math.min(.1, old ? (now - old) / 1000 : 0); old = now; if (!b.live() || !me.on || now < wait) return; const R = radius(k, R0, t), r = wide(me.m), foe = b.ids.filter(i => i !== b.id && O[i].on).map(i => O[i]), ev = moment(plan, t), soft = ev === 'seisme', q0 = O[hunted(b.ids, O, ev === 'chasse')], mag = me.mag > t; if (L.cars.length) roll(L, t);
        if (now > think) {
          think = now + 170 + (1 - b.level) * 320; let top = 0; to = null; for (const o of around(L, me.x, me.z, 13)) { if (gone.has(o.i) || o.need * (soft ? SOFT : 1) > r || Math.hypot(o.x, o.z) > R - .6) continue; const d = Math.hypot(o.x - me.x, o.z - me.z), v = o.v ** .8 / (d + 1) ** 1.25 * (1 + b.rng() * (1.1 - b.level)); if (v > top) { top = v; to = [o.x, o.z]; } }
          for (const p of G.values()) if (Math.hypot(p.x - me.x, p.z - me.z) < 5 + b.level * 5) to = [p.x, p.z];
          for (const f of foe) { const q = wide(f.m), d = Math.hypot(f.x - me.x, f.z - me.z); if (beats(me, f, k, t, q0) && d < r + 3 + b.level * 6 + (f === q0 ? 9 : 0) && b.level > (f === q0 ? .1 : .4)) to = [f.x, f.z]; if (beats(f, me, k, t, q0) && d < q + (me === q0 ? 5.5 : 3.2)) { to = [me.x * 1.75 - f.x, me.z * 1.75 - f.z]; break; } }
        }
        if (to) { const dx = to[0] - me.x, dz = to[1] - me.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, pace(r) * k.fast * rush(me, foe, k, t, q0) * (me.zip > t ? 1.4 : 1) * (.72 + b.level * .28) * dt); me.x += dx / d * v; me.z += dz / d * v; } const q = Math.hypot(me.x, me.z), m = R - .4; if (q > m) { me.x *= m / q; me.z *= m / q; }
        if (now - said > 75) { said = now; b.send({ p: [Math.round(now), +me.x.toFixed(2), +me.z.toFixed(2), 0] }); const e = []; for (const o of around(L, me.x, me.z, r + PULL)) if (!gone.has(o.i) && fits(o, r, me.x, me.z, soft, mag)) { e.push(o.i); gone.add(o.i); } if (e.length) b.send({ e }); }
      },
    };
  },
};
export const trou = kinds(base, ['Tu es un trou : avale la ville pour grandir, puis avale les trous plus petits que toi.', 'Une seule vie, et la ville s\'effondre par les bords. Le dernier trou gagne.', 'Tout va plus vite, une minute pour avaler le plus possible.']);

const ORANGE = rgb('#DE7B34'), RED = rgb('#C5402D'), STEEL = rgb('#8D95A2'), DARK = rgb('#2B2F37'), GREEN = rgb('#86AA5F'), SAGE = rgb('#9DB86E'), PINE = rgb('#72A06A'), WOOD = rgb('#9A6B47'), GLASS = rgb('#5D7C93'), LAMP = rgb('#F6DE9A'), WATER = rgb('#7FB9CC'), STRAW = rgb('#E9BE4E'), GOLD = rgb(COL[3]);
class Holes extends Arena {
  constructor(g, k) { super(g, k, field(g.ids.length)); this.ev = evOf(k); this.plan = programme(g.seed, this.ev, g.secs || 90); this.dbl = full(k, g.secs); this.place = PLACES[placeOf(g.seed)]; this.G = new Map(); this.L = city(g.seed, this.R0, this.plan); for (const o of this.L) { o.t = o.rare ? 1 : 0; o.back = 0; } this.S = Object.fromEntries(g.ids.map(i => [i, { on: false, m: 0, r: 0, gh: new Ghost(), x: 0, z: 0, safe: 0, vx: 0, vz: 0, zip: 0, mag: 0, bub: 0 }])); this.sc.ground.mode = 1; this.run = 0; this.next = 1.2; }
  /** Ce que la caméra voit du sol, en perspective : la ville est trop grande pour être dessinée en entier. */
  seen(x, z, m = 0) { const p = this.g.W / this.g.H, d = Math.max(this.span / p, this.span) / .753, dz = z - this.cam.z, e = (d - dz * Math.cos(PITCH)) * .3765; return Math.abs(x - this.cam.x) < e * p + m + 1 && Math.abs(dz) * Math.sin(PITCH) < e + m + 3; }
  /** Près d'un autre trou, un mot dit qui avale qui. */
  warn(c, me, t) {
    for (const id of this.g.foes()) {
      const o = this.S[id]; if (!o.on || Math.hypot(o.x - me.x, o.z - me.z) > me.r + o.r + 7) continue; const eat = beats(me, o, this.k, t, this.prey), flee = beats(o, me, this.k, t, this.prey); if (!eat && !flee) continue;
      const p = this.sc.spot(o.x, 0, o.z), s = eat ? 'Avale-le' : 'Fuis', w = eat ? 74 : 46; c.fillStyle = eat ? COL[3] : COL[1]; rrect(c, p.x - w / 2, p.y - 13, w, 26, 8); c.fill(); text(c, s, p.x, p.y + 1, 14, eat ? '#16181D' : '#fff', { w: 800 });
    }
  }
  sink(o, id) { if (!o.t) { o.t = performance.now(); o.by = id; const f = this.S[id]; o.far = !!f && Math.hypot(o.x - f.x, o.z - f.z) > (f.r || 1); } }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.p && d.w !== g.id) { const [t, x, z, a] = d.p; this.S[d.w].gh.add(t, x, z, a); }
    if (d.e) { const o = this.S[d.w]; for (const i of d.e) this.sink(this.L[i], d.w); o.m = d.m; } if (Array.isArray(d.v)) for (const i of d.v) { const o = this.L[i]; if (!o.t) { o.t = now; o.by = null; } } if (d.u) for (const i of d.u) { const o = this.L[i]; o.t = 0; o.back = o.n === undefined ? now + (o.rare ? Math.random() * 900 : 0) : -999; }
    if (d.gf) this.G.set(d.gf[0], { k: d.gf[1], x: d.gf[2], z: d.gf[3], t: now }); if (d.gx) { const [n, i, k] = d.gx, o = this.S[i], e = this.G.get(n); this.G.delete(n); if (e && this.sc.vp) this.boom(e.x, .4, e.z, tone(k), 9, 5, .24); if (k === 'eclair') o.zip = g.t() + ZIP; else if (k === 'aimant') o.mag = g.t() + MAG; else o.bub = g.t() + BUB; if (i === g.id) { g.sfx('join', { vol: .8, rate: 1.2 }); g.buzz('click'); g.fx.text(g.W / 2, g.area.y + g.area.h * .27, NAMES[k], { size: 26, color: k === 'eclair' ? T.ink : COL[k === 'aimant' ? 1 : 2], dur: 1 }); } }
    if (d.pb) { const [i, safe] = d.pb, o = this.S[i]; o.bub = 0; o.safe = safe; this.boom(o.x, .5, o.z, tone('bulle'), 14, 6, .26); g.sfx('pop', { vol: i === g.id ? 1 : .3, rate: .7 }); if (i === g.id) { g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .27, 'La bulle t\'a sauvé', { size: 24, color: COL[2], dur: 1 }); } }
    if (d.b) { const [i, x, z, m] = d.b, o = this.S[i]; Object.assign(o, { on: true, x, z, m, r: 0, vx: 0, vz: 0, safe: d.t + SAFE, zip: 0, mag: 0, bub: 0 }); o.gh.jump(d.t, x, z, 0); if (i === g.id) { this.by = null; this.cam = null; } }
    if (d.x !== undefined) {
      const o = this.S[d.x], f = this.S[d.by]; if (this.sc.vp) { const p = this.sc.spot(o.x, 0, o.z); if (p.y > g.area.y) g.fx.ring(p.x, p.y, 130, SLOT[d.x]); } o.on = false; if (f) { f.m = d.m; this.boom(o.x, .3, o.z, this.col(d.x), 30, 7, .4); }
      if (d.x === g.id) { this.by = d.by; this.wait = d.at; g.sfx('crash'); g.buzz('fall'); g.fx.shake(18); }
      else if (d.by === g.id) { chord(3, 7, .9); g.sfx('boom', { vol: .6 }); g.buzz('heavy'); g.fx.shake(14); g.gain(d.v, g.W / 2, g.area.y + g.area.h * .34, { size: 44 }); } else g.sfx('hit', { vol: .5 });
    }
  }
  /** Ce que mon trou avale à cet instant : la chute part tout de suite, l'hôte compte. */
  eat(me, r, now) {
    const g = this.g, l = []; let sum = 0, big = 0; const t = g.t(), mag = me.mag > t, two = t > this.dbl ? 2 : 1; for (const o of around(this.L, me.x, me.z, r + PULL)) if (!o.t && now > o.back + 350 && fits(o, r, me.x, me.z, this.now === 'seisme', mag)) { l.push(o.i); this.sink(o, g.id); sum += o.v * two; big = Math.max(big, o.v); }
    if (!l.length) return; g.send({ e: l }); this.run = now - (this.ate ?? 0) < 800 ? Math.min(12, this.run + 1) : 0; this.ate = now; g.note(this.run, { vol: .55 }); g.buzz(big > 8 ? 'heavy' : 'tick'); big > 15 ? g.sfx('boom', { vol: .5, rate: 1.2 }) : g.sfx('pop', { vol: .45, rate: clamp(1.3 - big * .06, .7, 1.3) }); if (big > 15) g.fx.shake(6 + big / 8);
    if (!this.sc.vp) return; const w = this.sc.spot(me.x, .2, me.z); if (sum > 1) g.gain(sum, w.x, w.y - 40, { size: clamp(17 + sum * .5, 18, 44) }); if (wide(me.m + sum) > this.next) { this.next = wide(me.m + sum) + .3; g.fx.ring(w.x, w.y, 40 + r * 34, SLOT[g.id]); chord(2, 3, .6); }
  }
  draw(c, dt, t) {
    const g = this.g, me = this.S[g.id], now = performance.now(), gn = g.now(), k = this.k; this.now = moment(this.plan, t); if (this.L.cars.length) roll(this.L, t); if (this.now !== this.was) { this.was = this.now; if (this.now && g.live()) { g.sfx(this.now === 'train' ? 'go' : 'boom', { vol: .6, rate: .7 }); g.buzz('click'); if (this.now === 'seisme') g.fx.shake(20); } } this.R = radius(k, this.R0, t);
    for (const id of g.ids) { const o = this.S[id]; o.r = lerp(o.r, o.on ? wide(o.m) : 0, Math.min(1, dt * 9)); if (id === g.id || !o.on) continue; const p = o.gh.read(gn); if (p) { o.x = p[1]; o.z = p[2]; } } const lead = hunted(g.ids, this.S, this.now === 'chasse'); this.prey = this.S[lead];
    if (me?.on && g.live()) {
      const r = wide(me.m), v = this.th.on && this.th.a !== null ? pace(r) * k.fast * rush(me, g.foes().map(i => this.S[i]).filter(o => o.on), k, t, this.prey) * (me.zip > t ? 1.4 : 1) : 0, e = Math.min(1, dt * 13); me.vx = lerp(me.vx, v ? Math.cos(this.th.a) * v : 0, e); me.vz = lerp(me.vz, v ? Math.sin(this.th.a) * v : 0, e); me.x += me.vx * dt; me.z += me.vz * dt; const q = Math.hypot(me.x, me.z), m = this.R - .4; if (q > m) { me.x *= m / q; me.z *= m / q; }
      this.tell(() => g.send({ p: [Math.round(gn), +me.x.toFixed(2), +me.z.toFixed(2), 0] })); this.eat(me, r, now);
    }
    const w = me && !g.outs.includes(g.id) ? me : g.ids.map(i => this.S[i]).find(o => o.on) ?? this.S[g.ids[0]]; this.shoot(w.x, w.z, 9.5 + (w.r || .8) * 3.7, dt, PITCH); const s = this.sc, G = s.ground; G.a = rgb(this.place[T.dark ? 3 : 2]); G.b = rgb(T.dark ? '#22262D' : '#A3AAB6');
    const order = g.ids.filter(i => this.S[i].r > .06).sort((a, b) => this.S[b].r - this.S[a].r); G.holes = order.map(id => { const o = this.S[id]; return { x: o.x, z: o.z, r: o.r, w: .09 + o.r * .045, c: gn < o.safe && now / 120 % 2 < 1 ? [1, 1, 1] : this.col(id) }; });
    const dots = []; for (const id of order) { const o = this.S[id], h = 2.4 + o.r * 1.6; s.put('tube', o.x, -h, o.z, o.r * 2 + .02, h, o.r * 2 + .02, this.col(id), { b: 0, pat: 3 }); if (!o.on) continue; dots.push([id, o.x, o.z, 2.6 + o.r * 1.5]); if (o.bub > t) bubble(s, o, tone('bulle'), o.r * 2 + 1.1, -.2); if (o.mag > t && (o.mag - t > 2 || t % .3 < .18)) for (let i = 0; i < 14; i++) { const u = (t * 1.3 + i * .37) % 1, a = i / 14 * TAU, q = o.r + PULL * (1 - u); s.put('box', o.x + Math.cos(a) * q, .05, o.z + Math.sin(a) * q, .5 * (1 - u * .5), .07, .18, tone('aimant'), { b: 0, yaw: -a }); } if (o.zip > t) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * 5; if (i % 2) s.put('box', o.x + Math.cos(a) * (o.r + .4), .05, o.z + Math.sin(a) * (o.r + .4), .16, .1, .6, tone('eclair'), { b: .02, yaw: -a, pat: 5 }); } this.name(id, o.x, .2, o.z - o.r - .9); }
    for (const e of this.G.values()) if (this.seen(e.x, e.z, 1)) gift(s, e.k, e.x, e.z, e.t);
    if (this.L.line && t > this.L.start - 3 && t < this.L.start + 15) { const { flat, at } = this.L.line; for (let i = -Math.ceil(this.R0); i < this.R0; i += 1.1) { const x = flat ? i : at, z = flat ? at : i; if (Math.hypot(x, z) > this.R || !this.seen(x, z)) continue; s.put('box', x, .01, z, flat ? .3 : 1.5, .05, flat ? 1.5 : .3, WOOD, { b: 0 }); for (const e of [-.5, .5]) s.put('box', x + (flat ? 0 : e), .05, z + (flat ? e : 0), flat ? 1.12 : .1, .07, flat ? .1 : 1.12, STEEL, { b: 0 }); } }
    const cars = { x: w.x, z: w.z, l: this.L.cars.filter(o => !o.off || o.t) };
    for (const cell of [...this.L.cells, cars]) { const on = this.seen(cell.x, cell.z, 6), edge = k.one && cell !== cars && Math.hypot(cell.x, cell.z) > this.R - 6; if (on || edge) for (const o of cell.l) {
      if (!o.t && edge && Math.hypot(o.x, o.z) > this.R) { o.t = on ? now : now - FALL; o.by = null; } if (!on) continue; const u = o.t ? (now - o.t) / FALL : 0; if (u >= 1 || !this.seen(o.x, o.z, 2)) continue; let { x, z } = o, y = 0, q = null, n = 1;
      if (o.t) { const f = this.S[o.by], e = Math.min(1, u * 1.7) * (o.far ? .97 : .55); if (f) { x = lerp(x, f.x, e); z = lerp(z, f.z, e); } y = -u * u * (5 + o.need * 5); const dx = f ? f.x - o.x : o.x, dz = f ? f.z - o.z : o.z; q = tilt(dz, -dx, Math.min(1.25, u * 2.1), -o.a); if (u > .7) n = 1 - (u - .7) * 1.2; }
      else if (now < o.back + 420) { if (now < o.back) continue; y = (1 - ease.out((now - o.back) / 420)) * 7; } else if (o.k === 'lingot') y = .06 + Math.sin(now / 300 + o.x) * .05; if (this.now === 'seisme' && !o.t && o.need > .9) { y -= .1 + Math.sin(now / 45 + o.i) * .05; x += Math.sin(now / 37 + o.i * 2) * .04; } this.thing(o, x, y, z, q ?? [0, Math.sin(-o.a / 2), 0, Math.cos(-o.a / 2)], n, !o.t && o.v > 15 && z > w.z && z - w.z < o.need + w.r + (TALL[o.k] ?? 1) && Math.abs(x - w.x) < o.need * .8 + w.r ? .5 : 1);
    } }
    this.shards(dt); this.finish(c); if (me?.on && g.live()) this.warn(c, me, t); this.map(c, dots, (x, y, r) => { const q = r / this.R0; for (const e of this.G.values()) { c.fillStyle = COL[{ eclair: 3, aimant: 1, bulle: 2 }[e.k]]; c.fillRect(x + e.x * q - 3, y + e.z * q - 3, 6, 6); } if (this.now === 'train') { c.fillStyle = COL[6]; for (const o of this.L.cars) if (!o.off && !o.t) c.fillRect(x + o.x * q - 1.5, y + o.z * q - 1.5, 3, 3); } }); this.th.draw(c); if (me && !me.on && !k.one) this.back(c, this.by, this.wait);
    if (this.demo) return; const y = g.area.y + 10; if (t < 3.2 && t > -3) { c.globalAlpha = clamp((3.2 - t) / .3, 0, 1); chip(c, g, this.place[0], clamp((3.2 - t) / 6.2, 0, 1), y, this.place[1]); c.globalAlpha = 1; }
    let busy = t < 3.2; for (const [e, a, z] of this.plan) { const [s, col] = this.ev[e]; soon(c, g, s, a - t, y, col); if (t > a && t < z && g.live()) { chip(c, g, s, (z - t) / (z - a), y, col); busy = true; } else if (a - t < 3.6 && a > t) busy = true; } if (!busy) { soon(c, g, 'Points doubles', this.dbl - t, y); if (t > this.dbl && g.live()) chip(c, g, 'Points doubles', clamp((g.secs - t) / (g.secs - this.dbl), 0, 1), y, 3); }
    if (this.prey && lead !== g.id && g.live()) sign(this, c, this.prey, g.color(lead), c => { c.fillStyle = SLOT[lead] === 3 || SLOT[lead] === 4 ? '#16181D' : '#fff'; c.beginPath(); for (const [a, b] of [[0, 1], [4, 5], [7.5, 0], [11, 5], [15, 1], [13.5, 11], [1.5, 11]]) c.lineTo(a - 7.5, b - 6); c.fill(); });
  }
  /** Un objet de la ville : quelques formes autour de sa base. a : en trame quand il cache mon trou. */
  thing(o, x, y, z, q, n, a) {
    const s = this.sc, put = (m, X, Y, Z, w, h, d, c, b = .06, pat = 0) => { X *= n; Y *= n; Z *= n; const tx = 2 * (q[1] * Z - q[2] * Y), ty = 2 * (q[2] * X - q[0] * Z), tz = 2 * (q[0] * Y - q[1] * X); s.put(m, x + X + q[3] * tx + q[1] * tz - q[2] * ty, y + Y + q[3] * ty + q[2] * tx - q[0] * tz, z + Z + q[3] * tz + q[0] * ty - q[1] * tx, w * n, h * n, d * n, c, { b, pat, q, a }); };
    const P = PAL[o.c], G = o.c % 2 ? GREEN : SAGE;
    switch (o.k) {
      case 'tonneau': put('cyl', 0, 0, 0, .44, .52, .44, P, .05); put('cyl', 0, .2, 0, .46, .1, .46, tint(P, .5), .01); break;
      case 'conteneur': put('box', 0, 0, 0, 2.2, .98, .98, P, .05); for (let i = 0; i < 5; i++) put('box', (i - 2) * .42, .06, 0, .1, .86, 1.03, tint(P, -.2), .01); put('box', 1.06, .1, 0, .08, .78, .8, tint(P, .35), .01); break;
      case 'grue': for (const b of [-1, 1]) for (const a of [-1, 1]) put('box', a * 1.1, 0, b * 1.1, .26, 1.7, .26, ORANGE, .03); put('box', 0, 1.6, 0, 2.6, .3, 2.6, ORANGE, .05); put('box', 0, 1.9, 0, .56, 3.4, .56, ORANGE, .05); put('box', 0, 2.4, .5, .8, .8, .7, tint(P, .4), .06); put('box', 1.1, 5.1, 0, 4.4, .3, .36, ORANGE, .04); put('box', -1.4, 4.7, 0, .7, .7, .6, DARK, .05); put('box', 2.6, 3.4, 0, .06, 1.8, .06, DARK, 0); put('box', 2.6, 3, 0, .5, .4, .5, P, .04); break;
      case 'bateau': put('cyl', 0, 0, 0, 3, .05, 3, WATER, .01); put('box', -.2, .05, 0, 1.9, .55, 1, P, .12); put('box', .95, .1, 0, .6, .46, .62, P, .14); put('box', -.2, .56, 0, 1.7, .08, .84, tint(P, .65), .02); put('box', -.5, .62, 0, .7, .5, .62, [.95, .95, .95], .06); put('box', -.5, 1.1, 0, .8, .1, .72, tint(P, -.2), .03); put('cyl', .3, .6, 0, .07, 1.1, .07, WOOD, .01); break;
      case 'vache': put('box', 0, .28, 0, .92, .46, .48, [.96, .96, .95], .1); put('box', -.12, .42, .06, .36, .34, .4, DARK, .06); put('box', .58, .44, 0, .3, .32, .32, [.96, .96, .95], .06); put('box', .73, .42, 0, .1, .18, .26, PAL[4], .03); for (const [a, b] of FOUR) put('box', a * .32, 0, b * .15, .13, .3, .13, a > 0 ? DARK : [.9, .9, .88], .02); break;
      case 'foin': put('cyl', 0, 0, 0, .86, .62, .86, STRAW, .05); put('cyl', 0, .6, 0, .56, .05, .56, tint(STRAW, -.15), .01); put('cyl', 0, .62, 0, .26, .05, .26, STRAW, .01); break;
      case 'tracteur': put('box', .3, .4, 0, 1, .42, .56, P, .08); put('box', -.4, .5, 0, .66, .8, .7, GLASS, .08); put('box', -.4, 1.28, 0, .8, .1, .84, P, .03); put('cyl', .55, .8, .12, .1, .5, .1, DARK, .01); for (const b of [-1, 1]) { put('ball', -.45, 0, b * .5, .92, .92, .28, DARK, 0); put('ball', .6, 0, b * .4, .5, .5, .2, DARK, 0); put('ball', -.45, .28, b * .6, .34, .34, .16, LAMP, 0); } break;
      case 'silo': put('cyl', 0, 0, 0, 1.5, 2.6, 1.5, STEEL, .05); put('ball', 0, 1.95, 0, 1.5, 1.3, 1.5, tint(P, .1), 0); for (const y of [.6, 1.5, 2.3]) put('cyl', 0, y, 0, 1.56, .1, 1.56, tint(STEEL, .35), .01); break;
      case 'grange': put('box', 0, 0, 0, 2.7, 1.5, 2.3, RED, .05); put('roof', 0, 1.48, 0, 3.1, 1.25, 2.7, tint(DARK, .25), 0); put('box', 0, 0, 1.16, 1, 1.1, .08, [.96, .95, .93], .02); put('box', 0, .12, 1.2, .8, .86, .07, tint(RED, -.2), .01); put('box', 0, .5, 1.23, .84, .1, .06, [.96, .95, .93], .01); break;
      case 'tente': put('cyl', 0, 0, 0, 2.3, .85, 2.3, tint(P, .7), .04, 2); put('cone', 0, .82, 0, 2.7, 1.25, 2.7, P, 0, 2); put('cyl', 0, 1.9, 0, .06, .5, .06, DARK, .01); put('box', .18, 2.2, 0, .34, .2, .04, RED, .01); break;
      case 'manege': { const w = performance.now() / 900; put('cyl', 0, 0, 0, 3, .26, 3, tint(P, .6), .05); put('cyl', 0, .2, 0, .5, 1.5, .5, LAMP, .04); for (let i = 0; i < 6; i++) { const e = i / 6 * TAU + w, X = Math.cos(e) * 1.1, Z = Math.sin(e) * 1.1; put('cyl', X, .2, Z, .06, 1.4, .06, STEEL, 0); put('box', X, .55 + Math.sin(w * 3 + i * 2) * .16, Z, .42, .34, .3, PAL[HUES[i]], .06); } put('cone', 0, 1.55, 0, 3.4, 1, 3.4, P, 0, 2); put('ball', 0, 2.4, 0, .3, .3, .3, LAMP, 0); break; }
      case 'roue': { const w = performance.now() / 1500; for (const b of [-1, 1]) { put('box', -.8, 0, b * .55, .18, 2.7, .14, STEEL, .02); put('box', .8, 0, b * .55, .18, 2.7, .14, STEEL, .02); put('box', 0, 2.5, b * .55, 1.8, .2, .16, STEEL, .02); } put('box', 0, 0, 0, 3.2, .2, 1.8, tint(P, .5), .05); put('cyl', 0, 2.35, 0, .5, .5, .5, P, .05); for (let i = 0; i < 16; i++) { const e = i / 16 * TAU + w; put('box', Math.cos(e) * 2, 2.55 + Math.sin(e) * 2, 0, .3, .3, .16, P, .02); } for (let i = 0; i < 8; i++) { const e = i / 8 * TAU + w, X = Math.cos(e) * 2, Y = 2.3 + Math.sin(e) * 2; put('box', X, Y - .3, 0, .62, .5, .7, PAL[HUES[i % 7]], .08); put('box', X * .5, 2.55 + Math.sin(e), 0, .1, .1, .1, STEEL, 0); } break; }
      case 'lingot': put('box', 0, .02, 0, .7, .2, .4, GOLD, .05, 5); put('box', 0, .2, 0, .54, .12, .28, tint(GOLD, .35), .04, 5); break;
      case 'loco': put('box', -.2, .2, 0, 2.1, .5, .96, DARK, .06); put('cyl', .4, .55, 0, .82, .55, .82, P, .06); put('box', .35, .5, 0, 1.1, .6, .7, P, .12); put('box', -.72, .5, 0, .84, 1, .98, P, .07); put('box', -.72, 1.48, 0, 1, .12, 1.14, DARK, .03); put('cyl', .66, 1, 0, .3, .55, .3, DARK, .03); put('cone', .66, 1.36, 0, .5, .3, .5, DARK, 0); put('box', .98, .12, 0, .3, .24, .9, RED, .03); for (const a of [-.8, -.1, .5]) for (const b of [-1, 1]) put('ball', a, 0, b * .5, .46, .46, .16, RED, 0); break;
      case 'wagon': put('box', 0, .2, 0, 2.1, .3, .96, DARK, .05); put('box', 0, .45, 0, 2, .62, .94, P, .07); put('box', 0, 1.02, 0, 1.7, .22, .7, o.n % 2 ? GOLD : tint(DARK, .15), .08); for (const a of [-.6, .6]) for (const b of [-1, 1]) put('ball', a, 0, b * .48, .42, .42, .16, STEEL, 0); break;
      case 'plot': put('box', 0, 0, 0, .34, .06, .34, ORANGE, .02); put('cone', 0, .05, 0, .24, .44, .24, ORANGE, .01, 2); break;
      case 'caisse': put('box', 0, 0, 0, .46, .42, .46, WOOD, .03); put('box', 0, .4, 0, .36, .05, .36, tint(WOOD, .3), .01); break;
      case 'parasol': put('cyl', 0, 0, 0, .07, 1.15, .07, DARK, .01); put('cone', 0, .95, 0, 1.35, .42, 1.35, P, 0, 2); put('cyl', 0, 0, 0, .62, .34, .62, tint(P, .6), .04); break;
      case 'fontaine': put('cyl', 0, 0, 0, 2.3, .4, 2.3, STEEL, .06); put('cyl', 0, .3, 0, 1.96, .13, 1.96, WATER, .01); put('cyl', 0, .3, 0, .34, .7, .34, STEEL, .04); put('cyl', 0, .96, 0, 1.05, .14, 1.05, STEEL, .05); put('ball', 0, 1.02, 0, .5, .46, .5, WATER, 0); break;
      case 'reservoir': for (const [a, b] of FOUR) put('cyl', a * .72, 0, b * .72, .16, 2.1, .16, DARK, .02); put('cyl', 0, 2, 0, 2.5, 1.35, 2.5, P, .1); put('cyl', 0, 2.5, 0, 2.54, .3, 2.54, tint(P, .55), .02); put('cone', 0, 3.33, 0, 2.6, .8, 2.6, tint(P, -.2), 0); break;
      case 'borne': put('cyl', 0, 0, 0, .24, .5, .24, RED, .04); put('ball', 0, .4, 0, .24, .24, .24, RED, 0); break;
      case 'poubelle': put('cyl', 0, 0, 0, .34, .5, .34, STEEL, .03); put('cyl', 0, .48, 0, .4, .08, .4, DARK, .02); break;
      case 'buisson': put('ball', 0, -.06, 0, .72, .62, .72, G, 0); put('ball', .26, -.05, .1, .46, .42, .46, tint(G, .12), 0); break;
      case 'lampe': put('cyl', 0, 0, 0, .1, 1.9, .1, DARK, .01); put('box', .2, 1.82, 0, .56, .1, .16, DARK, .03); put('ball', .4, 1.68, 0, .2, .18, .2, LAMP, 0); break;
      case 'banc': put('box', 0, .22, 0, 1, .1, .38, WOOD, .03); put('box', 0, .36, -.19, 1, .3, .07, WOOD, .02); put('box', -.38, 0, 0, .08, .24, .32, DARK, .01); put('box', .38, 0, 0, .08, .24, .32, DARK, .01); break;
      case 'arbre': { const h = .9 + o.h * .4; put('cyl', 0, 0, 0, .17, h * .7, .17, WOOD, .02); put('ball', 0, h * .42, 0, 1.06, 1.05, 1.06, G, 0); put('ball', .22, h * .8, .1, .64, .64, .64, tint(G, .14), 0); break; }
      case 'sapin': put('cyl', 0, 0, 0, .18, .35, .18, WOOD, .02); put('cone', 0, .26, 0, 1.16, .9, 1.16, PINE, .02); put('cone', 0, .72, 0, .9, .8, .9, PINE, .02); put('cone', 0, 1.14, 0, .62, .72, .62, tint(PINE, .1), .02); break;
      case 'auto': put('box', 0, .14, 0, 1.66, .36, .82, P, .11); put('box', -.08, .46, 0, .88, .3, .7, GLASS, .09); put('box', -.08, .68, 0, .74, .09, .62, P, .04); for (const [a, b] of FOUR) put('ball', a * .5, .02, b * .4, .34, .34, .16, DARK, 0); put('box', .8, .3, -.26, .06, .1, .16, LAMP, .02); put('box', .8, .3, .26, .06, .1, .16, LAMP, .02); break;
      case 'camion': put('box', -.3, .22, 0, 1.6, .98, .96, tint(P, .55), .06); put('box', .84, .22, 0, .56, .72, .9, P, .1); put('box', 1.06, .56, 0, .14, .28, .74, GLASS, .04); for (const [a, b] of FOUR) put('ball', a * .71, .02, b * .46, .4, .4, .18, DARK, 0); break;
      case 'kiosque': put('box', 0, 0, 0, 1.3, .9, 1.1, tint(P, .5), .05); put('box', 0, .88, 0, 1.62, .16, 1.42, P, .05); put('box', 0, .4, .5, .9, .36, .14, DARK, .02); break;
      case 'maison': { const h = 1.05 + o.h * .5; put('box', 0, 0, 0, 1.9, h, 1.8, tint(P, .72), .05); put('roof', 0, h - .02, 0, 2.3, .95, 2.2, P, 0); put('box', 0, 0, .9, .42, .72, .08, tint(P, -.3), .02); for (const a of [-.6, .6]) put('box', a, .42, .9, .34, .34, .06, GLASS, .02); put('box', .5, h + .3, -.3, .26, .6, .26, tint(P, .5), .03); break; }
      case 'immeuble': { const h = 3 + o.h * 1.9; put('box', 0, 0, 0, 2.9, h, 2.9, tint(P, .12), .07, 1); put('box', 0, h, 0, 3.05, .16, 3.05, tint(P, .5), .05); put('box', .6, h + .1, .5, .8, .5, .8, STEEL, .05); put('cyl', -.7, h + .1, -.6, .6, .62, .6, tint(P, .3), .04); break; }
      case 'tour': { const h = 5.6 + o.h * 2.8; put('box', 0, 0, 0, 3.9, .8, 3.9, tint(P, .5), .06); put('box', 0, .8, 0, 3.4, h * .62, 3.4, tint(P, .12), .08, 1); put('box', 0, .8 + h * .62, 0, 2.5, h * .38, 2.5, tint(P, .24), .08, 1); put('box', 0, .8 + h, 0, 2.65, .16, 2.65, tint(P, .55), .05); put('cyl', 0, .9 + h, 0, .12, 1.2, .12, DARK, .01); put('ball', 0, 2 + h, 0, .26, .26, .26, RED, 0); break; }
    }
  }
}
