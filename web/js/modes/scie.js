// La scie : on découpe le plancher en restant appuyé. Dès qu'un morceau ne tient plus à rien, il tremble puis tombe avec tout ce qu'il porte, au profit de celui qui a donné le dernier trait.
import { clamp, lerp, ease, rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, aim, dist, seat, turn, tint, TAU, T, COL, SLOT } from '../core/ring.js';
import { rgb, tilt } from '../core/gl.js';
import { solo, fence, seatsOf } from './cogne.js';
import { fair, ear, Show, Fast, gift } from './tumulte.js';
import { say, geste, pilote, bouton } from './outils5.js';

const r2 = v => Math.round(v * 100) / 100, SECS = 90, CELL = .42, TOP = 1.5, REST = 212, LIFT = TOP * REST / 255, LEN = 18, SHAKE = 1, BACK = 8, HEAL = 12, WHITE = [.98, .98, .97], INK = [.1, .105, .13], GOLD = rgb('#F2C230'), STEEL = rgb('#C3CAD4');
const EV = { craque: ['Ça craque de partout, finis les traits', 1, 14], turbo: ['La lame ne s\'use plus', 5, 12], pluie: ['Pluie de cartons', 7, 10], coffre: ['Un coffre géant, vingt points', 3, 16] };
/** Ce qui traîne sur le plancher : carton, plante, chaise, trophée, et le coffre géant. */
const VAL = [1, 1, 2, 5, 20], WOODS = [['#D9B68A', '#CDA678'], ['#C9CED6', '#BAC1CC'], ['#C7A9D6', '#B998CB'], ['#A9CFC0', '#99C2B1']], NIGHTS = [['#6E573E', '#634D36'], ['#464E5B', '#3D4551'], ['#594769', '#4F3E5E'], ['#3D5C51', '#355147']];
/** Les plans du plancher : trous de départ, en parts de rayon [angle, distance, rayon, combien]. */
const SHAPES = [[], [[0, 0, .19]], [[0, .4, .1, 3]], [[0, 1, .3, 2]], [[0, 1, .2, 5]], [[0, 0, .12], [.4, 1, .24, 3]], [[0, .34, .11, 2], [1.57, 1, .28, 2]], [[0, 1, .34, 3]]];

/** Le plancher : 0 vide, 1 bois, 2 trait de scie, 3 morceau qui tremble. */
export class Floor {
  constructor(seed, R, seats) {
    this.R = R; const n = this.n = Math.ceil(R / CELL) * 2 + 6, r = rng(mix(seed, 9811)), a0 = r() * TAU, H = []; for (const [a, d, q, m = 1] of sac(seed, SHAPES, 1, 86)[0]) for (let i = 0; i < m; i++) { const w = a0 + a + i / m * TAU, e = { x: Math.cos(w) * d * R, z: Math.sin(w) * d * R, r: q * R }; if (seats.every(([x, z]) => Math.hypot(x - e.x, z - e.z) > e.r + 1.9)) H.push(e); }
    this.s = new Uint8Array(n * n); this.age = new Float32Array(n * n); this.own = new Int8Array(n * n).fill(-1); this.lab = new Int32Array(n * n); this.st = new Int32Array(n * n); for (let i = 0; i < n * n; i++) { const x = this.x(i), z = this.z(i); this.s[i] = Math.hypot(x, z) < R && !H.some(e => Math.hypot(x - e.x, z - e.z) < e.r) ? 1 : 0; } this.base = this.s.slice();
  }
  x(i) { return (i % this.n - this.n / 2 + .5) * CELL; }
  z(i) { return ((i / this.n | 0) - this.n / 2 + .5) * CELL; }
  at(x, z) { const n = this.n, i = Math.floor(x / CELL + n / 2), j = Math.floor(z / CELL + n / 2); return i < 0 || j < 0 || i >= n || j >= n ? 0 : j * n + i; }
  who(x, z) { return this.s[this.at(x, z)]; }
  firm(x, z, m = .5) { for (const [u, w] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) { const v = this.who(x + u, z + w); if (v !== 1 && v !== 2) return false; } return true; }
  /** Un trait de scie, d'un point à l'autre. */
  cut(x, z, X, Z, id, t) { const m = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / .1)); let k = 0; for (let j = 0; j <= m; j++) { const i = this.at(lerp(x, X, j / m), lerp(z, Z, j / m)); if (this.s[i] === 1) { this.s[i] = 2; this.own[i] = id; this.age[i] = t; k++; } } return k; }
  /** Le vide ou le vieux trait le plus proche : la lame va le mordre toute seule. */
  bite(x, z, m, id, t) { const k = Math.ceil(m / CELL), c = this.at(x, z), n = this.n; let best = null, top = m; for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const q = c + j * n + i; if (q < 0 || q >= n * n) continue; const v = this.s[q]; if (v === 1 || v === 3 || v === 2 && this.own[q] === id && t - this.age[q] < 1.1) continue; const d = Math.hypot(this.x(q) - x, this.z(q) - z); if (d < top) { top = d; best = q; } } return best === null ? null : [r2(this.x(best)), r2(this.z(best))]; }
  /** Les morceaux qui ne tiennent plus au plus grand. */
  parts() {
    const { n, s, lab, st } = this; lab.fill(0); const P = []; let k = 0; for (let i = 0; i < n * n; i++) { if (s[i] !== 1 || lab[i]) continue; k++; let h = 0; st[h++] = i; lab[i] = k; const l = []; while (h) { const c = st[--h]; l.push(c); for (const d of [c - 1, c + 1, c - n, c + n]) if (s[d] === 1 && !lab[d]) { lab[d] = k; st[h++] = d; } } P.push(l); } if (P.length < 2) return []; let big = 0; P.forEach((l, i) => { if (l.length > P[big].length) big = i; }); return P.filter((_, i) => i !== big);
  }
  /** Les traits que plus rien ne borde partent avec le morceau. */
  loose(l) { const { n, s } = this, o = []; for (const c of new Set(l.flatMap(c => [c - 1, c + 1, c - n, c + n, c - n - 1, c - n + 1, c + n - 1, c + n + 1]))) if (s[c] === 2 && ![c - 1, c + 1, c - n, c + n].some(d => s[d] === 1)) o.push(c); return o; }
}
const runs = l => { l = [...l].sort((a, b) => a - b); const o = []; let end = 0; for (let i = 0; i < l.length;) { let k = 1; while (l[i + k] === l[i] + k) k++; o.push(l[i] - end, k); end = l[i] + k; i += k; } return o; };
const cells = r => { const l = []; let p = 0; for (let i = 0; i < r.length; i += 2) { p += r[i]; for (let k = 0; k < r[i + 1]; k++) l.push(p++); } return l; };

class Yard extends Fast {
  constructor(seed, n) { const R = 10.6 + n * 1.2; super({ R, v: 7.6, acc: 38, bump: .7, fix: true, moods: ['vite', 'nuit'] }); this.F = new Floor(seed, R, seatsOf(n, R * .62)); }
  press() { }
  saws(b) { return !!b.f && !b.dry && b.a !== null; }
  pace(b) { return super.pace(b) * (this.saws(b) ? .84 : 1); }
  open(x, z, m = .6) { return super.open(x, z, m) && this.F.firm(x, z, Math.min(1, m)); }
  step(dt) {
    super.step(dt); for (const b of this.l) { b.j ??= 1; if (this.saws(b)) { b.j -= this.now === 'turbo' ? 0 : Math.hypot(b.vx, b.vz) * dt / LEN; if (b.j <= 0) { b.j = 0; b.dry = true; this.ev.push(['use', b]); } } else { b.j = Math.min(1, b.j + dt / 2.8); if (b.dry && (b.j > .3 || !b.f)) b.dry = b.j < .12; } if (!this.F.who(b.x, b.z)) this.ev.push(['out', b]); }
  }
}
const FRESH = () => ({ j: 1, dry: false, last: null, tie: 0 });

export const scie = solo({
  id: 'scie', name: 'La scie', secs: SECS, rule: 'Reste appuyé pour scier le plancher : le morceau qui se détache tombe, et tout ce qu\'il porte est à toi.',
  how: 'Pars du bord et reviens au bord, ou ferme une boucle. Le morceau tremble une seconde : sors de là avant qu\'il tombe. Tu gagnes ce qui était posé dessus, un à cinq points l\'objet, et cinq points par joueur. Les traits restent plusieurs secondes, et n\'importe qui peut les finir : c\'est le dernier coup de scie qui prend tout. La lame s\'use, lâche pour la recharger. Le plancher repousse, avec de nouveaux objets. Deux moments par partie : des traits tout prêts à finir, une lame qui ne s\'use plus, une pluie de cartons, ou un coffre géant. La fin compte double.',
  art: Q(1.500, 14, 21, 'O', 1.500).replace('height="21"', 'height="7"') + P('M12.500 1.500L14.700 3.800L17.900 3.300L18.300 6.500L21 8.300L19.500 11.200L20.500 14H4.500L5.500 11.200L4 8.300L6.700 6.500L7.100 3.300L10.300 3.800Z', 'G') + O(12.500, 9.500, 2.600, 'R'), demo: reel(() => scie, { n: 4, secs: 9, seed: 23, span: 13, from: 6 }),
  server(s, k) {
    const n = s.ids.length, W = new Yard(s.seed, n), F0 = W.F, items = new Map(), pieces = [], area = F0.s.reduce((a, v) => a + (v === 1), 0) * CELL * CELL, N = Math.round(area * .27); let no = 0, pn = 0, rich = 6, beat = 0;
    const lay = (at, kind) => { const u = s.rng(), e = [++no, kind ?? (--rich < 0 ? (rich = 11 + s.rng.int(9), 3) : u < .2 ? 2 : u < .5 ? 1 : 0), r2(at[0]), r2(at[1])]; items.set(e[0], { k: e[1], x: e[2], z: e[3] }); return e; };
    const some = () => { for (let i = 0; i < 20; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - .8), x = Math.cos(a) * d, z = Math.sin(a) * d; if (F0.firm(x, z, .5)) return [x, z]; } return W.spot(s.rng, 1); };
    /** Après un trait : ce qui ne tient plus se met à trembler. */
    const check = by => { for (const l of F0.parts()) { for (const c of l) F0.s[c] = 3; const p = { id: ++pn, l, by, t: W.t + (l.length < 12 ? .15 : SHAKE) }; pieces.push(p); s.all({ tr: [p.id, by, runs(l)] }); } };
    const drop = p => {
      const set = new Set(p.l), got = []; let v = 0; for (const [i, e] of items) if (set.has(F0.at(e.x, e.z))) { items.delete(i); got.push(i); v += VAL[e.k]; }
      const edge = F0.loose(p.l), all = [...p.l, ...edge], who = W.l.filter(b => set.has(F0.at(b.x, b.z)) || edge.includes(F0.at(b.x, b.z))); for (const c of all) F0.s[c] = 0; for (const b of who) if (p.by !== null && p.by !== b.id) { b.by = p.by; b.byT = W.t; }
      const pay = p.by !== null && v ? F.pay(p.by, v) : 0; s.all({ fa: [p.id, p.by, pay, runs(all)], g: got });
      s.after(BACK, () => { const l = all.filter(c => !F0.s[c]); for (const c of l) { F0.s[c] = 1; F0.own[c] = -1; } const it = []; for (let i = 0; i < 2 + got.length * 2 && items.size < N && it.length < got.length + 2; i++) { const c = s.rng.pick(l); if (c !== undefined && F0.firm(F0.x(c), F0.z(c), .4)) it.push(lay([F0.x(c), F0.z(c)])); } s.all({ up: runs(l), it, soft: 1 }); });
    };
    const F = fair(s, k, W, {
      ev: EV, gifts: ['bulle', 'eclair'], first: 9, gap: 11, min: 12,
      start(e) {
        if (e === 'pluie') for (let i = 0; i < 5; i++) s.after(i * 1.6, () => s.all({ it: Array.from({ length: 5 + n * 2 }, () => lay(some(), s.rng() < .1 ? 3 : undefined)), sky: 1 })); if (e === 'coffre') s.all({ it: [lay(W.open(0, 0, .8) ? [0, 0] : W.spot(s.rng, 1.2, W.R * .6), 4)], sky: 1 });
        // De grands traits tout prêts, avec des trous à combler
        if (e === 'craque') { const cu = []; for (let i = 0; i < 3 + (n >> 2); i++) { const a = s.rng() * TAU, u = a + 1.3 + s.rng() * 1.6, A = [Math.cos(a) * W.R, Math.sin(a) * W.R], B = [Math.cos(u) * W.R, Math.sin(u) * W.R], m = 3; for (let j = 0; j < m; j++) { const p = (j + .07) / m, q = (j + .93) / m, l = [lerp(A[0], B[0], p), lerp(A[1], B[1], p), lerp(A[0], B[0], q), lerp(A[1], B[1], q)].map(r2); F0.cut(...l, 99, W.t); cu.push(99, ...l); } } s.all({ cu }); check(null); }
      },
      stop(e) { if (e === 'coffre') for (const [i, e] of items) if (e.k === 4) { items.delete(i); s.all({ dl: i }); } },
    });
    return F.judge({
      seat: (_, i) => seat(n, i, W.R * .62), body: FRESH, fresh: FRESH, more: b => [r2(b.j), b.dry ? 1 : 0],
      init() { s.all({ it: Array.from({ length: N }, () => lay(some())) }); },
      out(b) { if (b.on && F.save(b)) { const [x, z] = W.spot(s.rng, 1); Object.assign(b, { x, z, vx: 0, vz: 0 }); return; } if (b.on) F.J.kill(b.id, W.t - b.byT < 2.5 ? b.by : null); },
      dead(id, by) { if (by !== null && by !== undefined && by !== id) s.all({ ko: [id, by, F.pay(by, 5, id)] }); },
      tick(t) {
        const cu = []; for (const b of W.l) {
          if (!W.saws(b)) { if (b.last) { const q = F0.bite(b.x, b.z, 1.15, b.id, W.t); if (q) { const l = [r2(b.x), r2(b.z), ...q]; F0.cut(...l, b.id, W.t); cu.push(b.id, ...l); check(b.id); } b.last = null; } continue; }
          const x = r2(b.x), z = r2(b.z); if (!b.last) { b.last = [x, z]; b.tie = W.t; const q = F0.bite(x, z, 1.15, b.id, W.t); if (q) { F0.cut(...q, x, z, b.id, W.t); cu.push(b.id, ...q, x, z); } } if (Math.hypot(x - b.last[0], z - b.last[1]) < .16) continue;
          const l = [...b.last, x, z]; b.last = [x, z]; F0.cut(...l, b.id, W.t); cu.push(b.id, ...l); if (W.t - b.tie > .7) { const q = F0.bite(x, z, .8, b.id, W.t); if (q) { b.tie = W.t; F0.cut(x, z, ...q, b.id, W.t); cu.push(b.id, x, z, ...q); } } check(b.id);
        }
        if (cu.length) s.all({ cu }); for (let i = pieces.length - 1; i >= 0; i--) if (W.t > pieces[i].t) { const p = pieces[i]; pieces.splice(i, 1); drop(p); }
        if (t > beat) { beat = t + 1; const l = []; for (let i = 0; i < F0.s.length; i++) if (F0.s[i] === 2 && W.t - F0.age[i] > HEAL) { F0.s[i] = 1; l.push(i); } if (l.length) s.all({ hl: runs(l) }); if (items.size < N * .8) s.all({ it: [lay(some()), lay(some())], sky: 1 }); }
      },
    });
  },
  client: (g, k) => new Cut(g, k),
  bot(b, k) {
    const W = new Yard(b.seed, b.ids.length), F = W.F, E = ear(W, EV, b), items = new Map(), Lv = b.level, r = b.rng; let plan = [], cut = false, from = 0, away = null, wait = .5;
    const worth = (x, z, q) => { let v = 0; for (const e of items.values()) if (Math.hypot(e.x - x, e.z - z) < q) v += VAL[e.k]; return v; };
    /** Un tour de scie : un demi-cercle posé sur le bord, ou une boucle autour d'un tas. */
    const draw = me => {
      let best = null, top = -1e9; for (let i = 0; i < 8 + Lv * 20; i++) {
        const bite = r() < .72, a = r() * TAU, q = bite ? lerp(1.9, 3.6, Lv) + r() * 1.5 : 1.7 + r() * .8, d = bite ? W.R : Math.sqrt(r()) * (W.R - q - .7), x = Math.cos(a) * d, z = Math.sin(a) * d, dir = r() < .5 ? 1 : -1, l = [], half = bite ? Math.PI * .5 - Math.asin(q / W.R / 2) * .6 : Math.PI, a0 = bite ? a + Math.PI : Math.atan2(me.z - z, me.x - x) + Math.PI; let ok = true;
        for (let j = 0; j <= 9; j++) { const u = a0 + dir * lerp(-half, half * (bite ? 1 : 1.06), j / 9), X = x + Math.cos(u) * q, Z = z + Math.sin(u) * q, f = Math.hypot(X, Z), m = Math.min(1, (W.R - .65) / f), p = [X * m, Z * m]; if (!F.firm(...p, .15)) { ok = false; break; } l.push(p); } if (!ok) continue;
        const v = worth(x, z, q - .3) * 1.5 - Math.hypot(l[0][0] - me.x, l[0][1] - me.z) * .6 + r() * 7 * (1 - Lv); if (v > top) { top = v; best = { l, c: { x, z } }; }
      } return best;
    };
    /** Le cap le plus proche qui ne mène pas au trou. */
    const safe = (me, a) => { for (let i = 0; i < 8; i++) for (const g of i ? [1, -1] : [1]) { const q = a + g * i * .4; if ([.7, 1.3, 1.9].every(d => { const v = F.who(me.x + Math.cos(q) * d, me.z + Math.sin(q) * d); return v === 1 || v === 2 || Math.hypot(me.x + Math.cos(q) * d, me.z + Math.sin(q) * d) > W.R - .4 && d > 1; })) return q; } return a; };
    return pilot(b, k, W, (me, l, t) => {
      W.t = t; const here = F.who(me.x, me.z); if (here === 3 || here === 2 && !cut) { let best = null, top = 1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; for (let d = .5; d < 6; d += .5) if (F.who(me.x + Math.cos(a) * d, me.z + Math.sin(a) * d) === 1) { if (d < top) { top = d; best = a; } break; } } plan = []; cut = false; if (best !== null && (here === 3 ? r() < .25 + Lv : true)) return [best, false]; }
      if (away && t < away.t) return [safe(me, aim(away, me)), false]; const gift = !cut && E.near(me, 4); if (gift) return [safe(me, aim(me, gift)), false];
      if (!plan.length) { if (t < wait) return [null, false]; const p = draw(me); if (!p) return [safe(me, aim(me, { x: 0, z: 0 }) + 1), false]; plan = p.l; away = null; plan.c = p.c; cut = false; from = t; }
      const p = plan[0], d = Math.hypot(p[0] - me.x, p[1] - me.z); if (d < (cut ? .75 : .6)) { const c = plan.c; plan.shift(); plan.c = c; if (!cut) cut = true; if (!plan.length) { cut = false; wait = t + .2 + (1 - Lv) * (1.2 + r() * 2.2); away = { ...c, t: t + .5 }; return [aim(c, me), false]; } } if (t - from > 9) { plan = []; cut = false; return [me.dir, false]; }
      const q = plan[0], a = Math.atan2(q[1] - me.z, q[0] - me.x) + (r() - .5) * (1 - Lv) * .8; return [cut ? a : safe(me, a), cut];
    }, { raw: true, pace: .08 + (1 - Lv) * .09, more(o, [j]) { o.j = j; }, on(d) {
      E.hear(d); if (d.it) for (const [i, q, x, z] of d.it) items.set(i, { k: q, x, z }); if (d.dl) items.delete(d.dl); if (d.g) for (const i of d.g) items.delete(i); if (d.cu) for (let i = 0; i < d.cu.length; i += 5) F.cut(d.cu[i + 1], d.cu[i + 2], d.cu[i + 3], d.cu[i + 4], d.cu[i], b.t()); if (d.tr) for (const c of cells(d.tr[2])) F.s[c] = 3; if (d.fa) for (const c of cells(d.fa[3])) F.s[c] = 0; if (d.up) for (const c of cells(d.up)) F.s[c] = 1; if (d.hl) for (const c of cells(d.hl)) F.s[c] = 1; if (d.b && d.b[0] === b.id) { plan = []; cut = false; away = null; }
    } });
  },
});

class Cut extends Ring {
  constructor(g, k) {
    super(g, k, new Yard(g.seed, g.ids.length), true); const F = this.F = this.W.F; this.S = new Show(this, EV, k); this.items = new Map(); this.lines = []; this.sink = []; this.th.hint = ''; const w = sac(g.seed, WOODS.map((_, i) => i), 1, 87)[0]; this.wood = w; this.px = new Uint8Array(F.s.length * 2); this.low = new Uint8Array(F.s.length); this.hot = new Map(); this.trem = new Map(); this.dirty = true;
    this.tone = new Uint8Array(F.s.length); for (let i = 0; i < F.s.length; i++) this.tone[i] = 1 + ((Math.floor(F.x(i) / 3.36) + Math.floor(F.z(i) / 3.36)) & 1); for (let i = 0; i < F.s.length; i++) if (F.s[i]) { this.px[i * 2] = this.tone[i]; this.px[i * 2 + 1] = REST; }
    // Tout ce qui se pose est relevé de l'épaisseur du plancher
    this.lift = 0; const sc = this.sc, put = sc.put.bind(sc), spot = sc.spot.bind(sc); sc.put = (m, x, y, ...r) => put(m, x, y + this.lift, ...r); sc.spot = (x, y, z) => spot(x, y + LIFT, z);
  }
  body() { return FRESH(); } born(b) { this.S.born(b); Object.assign(b, FRESH()); }
  more(b, [j, dry]) { if (j === undefined) return; b.j = b.id === this.g.id ? lerp(b.j ?? 1, j, .2) : j; b.dry = !!dry; }
  echo() { return [{ it: [...this.items].map(([i, e]) => [i, e.k, e.x, e.z]) }]; }
  ev(e) { if (e[0] === 'use' && e[1].id === this.g.id) { this.g.sfx('drop', { vol: .5, rate: .7 }); this.g.buzz('click'); this.dryT = performance.now(); } }
  rise(l, x, z, up) { const now = performance.now(); for (const i of l) { this.low[i] = this.px[i * 2 + 1]; this.hot.set(i, now + (up ? Math.min(400, Math.hypot(this.F.x(i) - x, this.F.z(i) - z) * 60) : 0)); } }
  hear(d, now) {
    const { g, W, F } = this, H = g.area.y + g.area.h * .34; this.S.hear(d, now);
    if (d.it) for (const [i, k, x, z] of d.it) this.items.set(i, { k, x, z, t: now + (d.soft ? 420 + Math.random() * 200 : d.sky ? Math.random() * 400 : 0), sky: d.sky }); if (d.dl) this.items.delete(d.dl);
    if (d.cu) { for (let i = 0; i < d.cu.length; i += 5) { const [id, x, z, X, Z] = d.cu.slice(i, i + 5); F.cut(x, z, X, Z, id, W.t); this.lines.push({ id, x, z, X, Z, t: now }); if (id === g.id) this.did = true; } if (this.lines.length > 900) this.lines.splice(0, this.lines.length - 900); }
    if (d.hl) for (const c of cells(d.hl)) F.s[c] = 1;
    if (d.tr) { const [id, by, r] = d.tr, l = cells(r); for (const c of l) F.s[c] = 3; this.trem.set(id, { l, by, t: now }); const me = this.me, on = me?.on && F.who(me.x, me.z) === 3; if (l.length > 11) { g.sfx('crash', { vol: on || by === g.id ? .55 : .2, rate: 1.4 }); if (on) { g.buzz('twice'); g.fx.shake(7); this.flee = now; } else if (by === g.id) g.buzz('click'); } }
    if (d.fa) {
      const [id, by, v, r] = d.fa, l = cells(r); this.trem.delete(id); for (const c of l) F.s[c] = 0; this.rise(l, 0, 0, false); let x = 0, z = 0; for (const c of l) { x += F.x(c); z += F.z(c); } x /= l.length || 1; z /= l.length || 1; for (const i of d.g) { const e = this.items.get(i); this.items.delete(i); if (e) this.sink.push({ ...e, t: now, w: Math.random() * TAU }); }
      if (l.length > 25) { g.sfx('boom', { vol: by === g.id ? .7 : .3, rate: clamp(1.5 - l.length / 700, .6, 1.4) }); for (let i = 0; i < Math.min(16, l.length / 12); i++) { const c = l[Math.floor(Math.random() * l.length)]; this.boom(F.x(c), .1, F.z(c), rgb((T.dark ? NIGHTS : WOODS)[this.wood][0]), 1, 3, .4); } }
      if (by === g.id && v) { const p = this.sc.vp ? this.sc.spot(x, .5, z) : { x: g.W / 2, y: H }; g.gain(v, clamp(p.x, 60, g.W - 60), clamp(p.y, H * .7, g.H - 130), { size: clamp(24 + v * 1.1, 26, 66) }); chord(1, clamp(1 + (v >> 1), 2, 9), .85); g.buzz('heavy'); if (v > 14) { g.fx.shake(12); this.S.pop('Quel morceau !', COL[7], 30); } }
    }
    if (d.up) { const l = cells(d.up); for (const c of l) F.s[c] = 1; if (l.length) this.rise(l, F.x(l[l.length >> 1]), F.z(l[l.length >> 1]), true); }
    if (d.ko) { const [id, by, v] = d.ko; if (by === g.id) { g.gain(v, g.W / 2, H, { size: 44 }); this.S.pop(`${g.name(id)} tombe avec`, g.color(id), 24); chord(3, 5, .8); } }
  }
  /** Le relief du plancher : ce qui tombe s'enfonce, ce qui repousse remonte, ce qui tremble clignote. */
  relief(now) {
    const { px, F } = this; for (const [i, t] of this.hot) { const up = F.s[i] !== 0, u = (now - t) / (up ? 360 : 420); if (u < 0) continue; this.dirty = true; if (up) { px[i * 2] = this.tone[i]; px[i * 2 + 1] = clamp(lerp(this.low[i], REST, ease.back(Math.min(1, u))), 1, 255); } else { px[i * 2 + 1] = this.low[i] * (1 - Math.min(1, u * u)); if (u >= 1) px[i * 2] = 0; } if (u >= 1) this.hot.delete(i); }
    for (const p of this.trem.values()) { this.dirty = true; const u = (now - p.t) / 1000, on = (now / 90 | 0) % 2, h = REST - 10 - u * 22 + Math.sin(now / 17) * 7; for (const i of p.l) { px[i * 2] = on ? 3 : this.tone[i]; px[i * 2 + 1] = h; } }
  }
  thing(k, x, y, z, i, s = 1, q = null) {
    const { sc } = this, put = craft(sc, x, y, z, i * 2.4, s, q); if (k === 0) { const c = rgb(T.dark ? '#A87B4C' : '#C99A66'), w = .5 + (i % 3) * .08; put('box', 0, 0, 0, w + .12, w, w, c, { b: .04 }); put('box', 0, w * .9, 0, w + .14, .07, .16, tint(c, .45), { b: .01 }); }
    else if (k === 1) { put('cyl', 0, 0, 0, .46, .36, .46, rgb(COL[7]), { b: .06 }); put('ball', 0, .28, 0, .66, .7, .66, rgb('#8DB52B'), { b: 0 }); put('ball', .14, .62, .1, .36, .36, .36, tint(rgb('#8DB52B'), .25), { b: 0 }); }
    else if (k === 2) { const c = rgb(COL[[2, 6, 5, 1][i % 4]]); put('box', 0, .22, 0, .62, .2, .62, c, { b: .07 }); put('box', -.26, .3, 0, .16, .66, .62, c, { b: .07 }); for (const a of [-.2, .2]) for (const e of [-.2, .2]) put('box', a, 0, e, .09, .24, .09, INK, { b: .02 }); }
    else if (k === 3) { put('cyl', 0, 0, 0, .5, .18, .5, INK, { b: .04 }); put('cyl', 0, .16, 0, .16, .24, .16, GOLD, { b: .03, pat: T.dark ? 0 : 5 }); put('ball', 0, .34, 0, .66, .64, .66, GOLD, { b: 0, pat: T.dark ? 0 : 5 }); for (const e of [-1, 1]) put('box', 0, .54, e * .36, .1, .24, .14, GOLD, { b: .04, pat: T.dark ? 0 : 5 }); }
    else { put('box', 0, 0, 0, 1.6, .8, 1.15, rgb(COL[7]), { b: .1 }); put('box', 0, .74, 0, 1.66, .5, 1.2, tint(rgb(COL[7]), .15), { b: .2 }); for (const e of [-.55, .55]) put('box', e, .02, 0, .18, 1.24, 1.24, GOLD, { b: .05, pat: 5 }); put('box', .84, .6, 0, .1, .32, .3, GOLD, { b: .04, pat: 5 }); }
  }
  chart(c, x, y, r) { const { F } = this, n = F.n, now = performance.now(); if (!this.mc) { this.mc = document.createElement('canvas'); this.mc.width = this.mc.height = n; } if (now - (this.mt ?? 0) > 240) { this.mt = now; const q = this.mc.getContext('2d'), im = this.im ??= q.createImageData(n, n), d = im.data, W = (T.dark ? NIGHTS : WOODS)[this.wood].map(rgb); for (let i = 0; i < n * n; i++) { const s = F.s[i], p = s === 3 ? [.77, .25, .18] : s === 2 ? [.08, .09, .11] : W[this.tone[i] - 1]; d[i * 4] = p[0] * 255; d[i * 4 + 1] = p[1] * 255; d[i * 4 + 2] = p[2] * 255; d[i * 4 + 3] = s ? 255 : 0; } q.putImageData(im, 0, 0); } const s = r * n * CELL / this.R0; c.drawImage(this.mc, x - s / 2, y - s / 2, s, s); }
  draw(c, dt, t) {
    const { sc, W, g, F } = this, now = performance.now(), D = T.dark; if (this.pilot) pilote(this, scie); this.run(dt, t); const w = this.view; this.lift = 0; this.shoot(w.x, w.z, 14, dt); sc.l.rim.n = 0; const G = sc.ground, pal = (D ? NIGHTS : WOODS)[this.wood].map(rgb), red = rgb(D ? '#8E3528' : '#E58A78'); Object.assign(G, { mode: 2, top: TOP, cell: CELL, pal: [pal[0], pal[0], pal[1], red, red, red, red, red], a: rgb(D ? '#0B0D10' : '#3A404B'), b: rgb(D ? '#14171C' : '#4A515E') }); this.relief(now); if (this.dirty) { this.dirty = false; sc.land(F.n, this.px); }
    this.lift = LIFT; const post = rgb(D ? '#4A515D' : '#868C96'); { const m = Math.round(this.R * 2.2); for (let i = 0; i < m; i++) { const a = (i + .5) / m * TAU, x = Math.cos(a) * (this.R + .45), z = Math.sin(a) * (this.R + .45); if (this.seen(x, z, 1)) sc.put('box', x, -LIFT, z, .4, LIFT + .5, .4, i % 2 ? rgb(COL[3]) : post, { b: .1, yaw: -a }); } }
    // Les traits de scie : chauds quand ils viennent d'être faits, sombres ensuite
    let k = 0; for (const e of this.lines) { const x = (e.x + e.X) / 2, z = (e.z + e.Z) / 2, v = F.who(x, z), d = Math.hypot(e.X - e.x, e.Z - e.z); if (now - e.t > 300 && v !== 2 && F.who(e.x, e.z) !== 2 && F.who(e.X, e.Z) !== 2) continue; this.lines[k++] = e; if (v === 0 || !this.seen(x, z, d / 2 + .5)) continue; const u = clamp((now - e.t) / 900, 0, 1), hot = e.id < 90 ? this.col(e.id) : [.9, .4, .2], old = D ? [.02, .02, .03] : [.16, .13, .11], col = [0, 1, 2].map(i => lerp(tint(hot, .25)[i], old[i], u)); sc.put('box', x, .004, z, d + .2, .03, .24, col, { b: 0, pat: 4, yaw: -Math.atan2(e.Z - e.z, e.X - e.x) }); } this.lines.length = k;
    for (const e of this.S.G.values()) if (this.seen(e.x, e.z, 2)) gift(sc, e.k, e.x, e.z, e.t);
    for (const [i, e] of this.items) { const u = clamp((now - e.t) / 340, 0, 1); if (now < e.t || !this.seen(e.x, e.z, 1)) continue; const tr = F.who(e.x, e.z) === 3; this.thing(e.k, e.x + (tr ? Math.sin(now / 15 + i) * .06 : 0), e.sky ? (1 - u * u) * 7 : Math.sin(u * Math.PI) * .4, e.z, i, (e.sky ? 1 : u) * 1.12); }
    this.sink = this.sink.filter(e => { const u = (now - e.t) / 620; if (u >= 1) return false; this.thing(e.k, e.x, -u * u * 3.4 + u * .5, e.z, 3, 1.1 * (1 - u * .4), tilt(Math.cos(e.w), Math.sin(e.w), u * 2.4)); return true; });
    for (const b of W.l) {
      if (!this.seen(b.x, b.z, 3)) continue; const on = W.saws(b) && t > 0, col = this.col(b.id), dim = this.dim(b), tr = F.who(b.x, b.z) === 3, jig = on ? Math.sin(now / 14) * .03 : tr ? Math.sin(now / 17) * .07 : 0; this.S.worn(sc, b, 2.5); hero(sc, b.x + jig, 0, b.z, b.dir, col, { s: 1.16, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim }); const put = craft(sc, b.x + jig, 0, b.z, b.dir, 1.16), a = b.dir, X = b.x + Math.cos(a) * 1.12, Z = b.z + Math.sin(a) * 1.12, y = on ? -.26 : .3, q = tilt(Math.cos(a), Math.sin(a), Math.PI / 2); put('box', .66, on ? .3 : .5, 0, .62, .18, .2, INK, { b: .05, a: dim }); sc.put('cyl', X + Math.sin(a) * -.05, y + .5, Z + Math.cos(a) * .05, 1.02, .09, 1.02, b.dry ? tint(STEEL, -.3) : STEEL, { b: .02, q, a: dim }); sc.put('cyl', X + Math.sin(a) * -.09, y + .5, Z + Math.cos(a) * .09, .34, .17, .34, col, { b: .03, q, a: dim });
      for (let i = 0; i < 7; i++) { const u = i / 7 * TAU + (on ? now / 45 : 0), e = .52; sc.put('box', X + Math.cos(a) * Math.cos(u) * e, y + .44 + Math.sin(u) * e, Z + Math.sin(a) * Math.cos(u) * e, .15, .15, .08, STEEL, { b: .02, yaw: -a, a: dim }); } if (on && now - (b.sp ?? 0) > 45) { b.sp = now; this.boom(X, .1, Z, Math.random() < .5 ? GOLD : pal[1], 1, 4, .17); if (b.id === g.id && now - (this.buz ?? 0) > 95) { this.buz = now; g.sfx('zap', { vol: .1, rate: .55 + Math.random() * .1 }); g.buzz('tick'); } } this.name(b.id, b.x, 2, b.z);
    }
    this.falls(dt, (b, y, u) => { if (y > -LIFT - 3) hero(sc, b.x, y * .5, b.z, b.dir + u * 7, this.col(b.id), { s: 1.16 * (1 - u * .3), t: u * 3 }); }); this.shards(dt); this.end(c, this.dots(), (x, y, r) => { this.chart(c, x, y, r); const q = r / this.R0; for (const e of this.items.values()) if (e.k > 2) { c.fillStyle = COL[3]; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, e.k > 3 ? 4 : 1.8, 0, 7); c.fill(); } this.S.dots(c, x, y, r); }); if (this.demo) return; this.S.top(c, t);
    const me = this.me, u = clamp(me?.j ?? 1, 0, 1); bouton(c, this, c => { c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + (me && W.saws(me) ? now / 60 : 0), q = i % 2 ? 13 : 17; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.fillStyle = this.th.fast ? '#E4AF33' : T.panel; c.beginPath(); c.arc(0, 0, 4.5, 0, 7); c.fill(); }, me && !me.dry ? 1 : 0);
    if (g.plays !== false && me) { const b = this.th.button(); c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = T.line; c.beginPath(); c.arc(b.x, b.y, b.r + 7, 0, 7); c.stroke(); if (u > .02) { c.strokeStyle = me.dry || now - (this.dryT ?? -999) < 300 ? COL[1] : g.color(g.id); c.beginPath(); c.arc(b.x, b.y, b.r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); } }
    if (!me?.on || !g.live()) return; if (F.who(me.x, me.z) === 3) say(c, 'Sors de là !', g.W / 2, g.area.y + g.area.h * .3, 30 + Math.sin(now / 40) * 3, COL[1]);
    if (this.th.a !== null) this.moved = true; if (!this.moved) geste(c, g, 'Glisse ton pouce pour bouger', t); else if (!this.did) geste(c, g, 'Reste appuyé sur la scie pour découper', t); else if (!(g.scores[g.id] > 0) && t < 25) geste(c, g, 'Reviens au bord, ou ferme la boucle', t);
  }
}
