// La pièce montée : on empile des étages sur sa tête. Plus la pile est haute, plus elle penche dans les virages, et plus elle rapporte une fois servie.
import { clamp, lerp, ease, rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, aim, dist, seat, turn, tint, TAU, T, COL, SLOT } from '../core/ring.js';
import { rgb, tilt } from '../core/gl.js';
import { solo, fence, edge, blocksOf, seatsOf } from './cogne.js';
import { fair, ear, Show, Fast } from './tumulte.js';
import { say, geste, pilote } from './outils5.js';

const r2 = v => Math.round(v * 100) / 100, SECS = 90, MAX = 14, LEAST = 3, STEP = .36, REACH = 2.1, CHIEN = 90, WHITE = [.98, .97, .95], GOLD = rgb('#F2C230'), INK = [.1, .105, .13], CREAM = [.96, .89, .76];
const EV = { pluie: ['Pluie de gâteaux', 4, 11], honneur: ['La table d\'honneur paie double', 3, 15], chiens: ['Les chiens sont lâchés', 7, 13], cire: ['Le parquet vient d\'être ciré', 5, 12] };
/** Les étages : 0 fraise, 1 chocolat, 2 pistache, 3 citron, 4 myrtille, 5 le doré qui vaut trois points de plus. */
const CAKE = ['#E39590', '#7A4A33', '#8DB52B', '#EBC65A', '#6A5196', '#F2C230'].map(rgb), HALLS = [['#EFE3D2', '#38302A', '#DCC7A8', '#453B31', 1], ['#E9EDF2', '#252A31', '#CBD5E0', '#343C46', 2], ['#F2E6EA', '#332A2F', '#E2CBD2', '#44363D', 6], ['#E8EEDF', '#282D24', '#CFDBBD', '#38402F', 7]];
/** Ce que rapporte une pile de n étages : chaque étage de plus vaut plus que le précédent. */
export const pay = (n, gold = 0) => n + Math.floor(n * n / 6) + gold * 3;

/** Le monde et l'équilibre : la pile est un ressort que chaque coup de volant, chaque choc fait pencher. */
class Hall extends Fast {
  constructor(seed, n) { const R = 11.5 + n * 1.2; super({ R, v: 7.3, acc: 26, bump: .75, dash: 8.5, cool: 2, fix: true, moods: ['vite', 'nuit'], walls: blocksOf(seed, R, 3 + n, seatsOf(n, R * .62), { min: 1.8, max: 3.2, mid: 2.6, pillar: .7, far: 3.2 }).map(w => ({ ...w, y: .75 })) }); }
  pace(b) { return super.pace(b) * (b.id >= CHIEN ? 1.35 : b.sad > this.t ? .4 : 1 - Math.min(MAX, b.n ?? 0) * .013); }
  drive(b, dt) { const a = this.acc; if (this.now === 'cire' && b.id < CHIEN) this.acc = a * .32; super.drive(b, dt); this.acc = a; }
  step(dt) {
    for (const b of this.l) { b.px = b.vx; b.pz = b.vz; } super.step(dt);
    for (const b of this.l) {
      if (b.id >= CHIEN) continue; const n = b.n ?? 0; if (!n) { b.lx = b.lz = b.lu = b.lw = 0; continue; } b.lx ??= 0; b.lz ??= 0; b.lu ??= 0; b.lw ??= 0;
      const w = Math.max(4.6, 9.4 - n * .42), g = n * .024 * w, k = Math.exp(-w * .62 * dt); b.lu = (b.lu - w * w * b.lx * dt) * k - g * (b.vx - b.px); b.lw = (b.lw - w * w * b.lz * dt) * k - g * (b.vz - b.pz); b.lx += b.lu * dt; b.lz += b.lw * dt;
      if (Math.hypot(b.lx, b.lz) > 1 && !(b.calm > this.t)) this.ev.push(['tip', b]);
    }
  }
}
const FRESH = () => ({ n: 0, lx: 0, lz: 0, lu: 0, lw: 0, calm: 0, sad: 0 });

export const piecemontee = solo({
  id: 'piecemontee', name: 'La pièce montée', secs: SECS, rule: 'Empile des gâteaux sur ta tête, sans pencher, et porte-les à une table.',
  how: 'Passe sur un gâteau, il monte sur ta pile. Tourne doucement : plus la pile est haute, plus elle balance, et si elle penche trop, la moitié du haut tombe. Une table se sert à partir de trois étages, et chaque étage de plus rapporte davantage : trois font quatre points, six douze, douze trente-six. La première pile arrivée prend la table, qui disparaît et revient ailleurs. Bouscule les autres pour renverser leur pile : un point par étage tombé, et le gâteau est à qui le ramasse. L\'étage doré vaut trois points de plus. Deux moments par partie : pluie de gâteaux, table d\'honneur, chiens, ou parquet ciré. La fin compte double.',
  art: Q(3, 17.500, 18, 'G', 1.5).replace('height="18"', 'height="3.500"') + Q(4.500, 12, 15, 'P', 2).replace('height="15"', 'height="6"') + Q(7, 7, 10, 'Y', 1.8).replace('height="10"', 'height="5.500"') + Q(9, 2.800, 6, 'V', 1.5).replace('height="6"', 'height="4.700"') + O(12, 2.300, 1.700, 'R'), demo: reel(() => piecemontee, { n: 4, secs: 9, seed: 17, span: 12, from: 9 }),
  server(s, k) {
    const n = s.ids.length, W = new Hall(s.seed, n), items = new Map(), spots = new Map(), N = 30 + n * 9, M = n < 3 ? 2 : n < 5 ? 3 : 4; let no = 0, tn = 0, think = 0, rich = 5;
    const lay = (kind, at, own) => { const [x, z] = at ?? (() => { for (let i = 0; i < 24; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1), x = Math.cos(a) * d, z = Math.sin(a) * d; if (W.open(x, z, .5) && [...spots.values()].every(e => Math.hypot(e.x - x, e.z - z) > 1.6)) return [x, z]; } return W.spot(s.rng, 1); })(), e = [++no, kind ?? (--rich < 0 ? (rich = 9 + s.rng.int(6), 5) : s.rng.int(5)), r2(x), r2(z)]; items.set(e[0], { k: e[1], x: e[2], z: e[3], own }); return e; };
    const table = (big, at) => { let b = at ?? [0, 0], top = -1; for (let i = 0; !at && i < 26; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 2.4), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!W.open(x, z, 1.5)) continue; const q = Math.min(9, ...[...spots.values()].map(e => Math.hypot(e.x - x, e.z - z))) + Math.min(5, ...W.l.map(o => Math.hypot(o.x - x, o.z - z))) + s.rng(); if (q > top) { top = q; b = [x, z]; } } spots.set(++tn, { x: r2(b[0]), z: r2(b[1]), big }); return [tn, r2(b[0]), r2(b[1]), big ? 1 : 0]; };
    /** La pile perd sa moitié du haut, qui se répand du côté où elle penchait. */
    const topple = (b, why) => { const l = b.st.splice(Math.floor(b.n / 2)), a = Math.atan2(b.lz, b.lx); b.n = b.st.length; b.lx = b.lz = b.lu = b.lw = 0; b.calm = W.t + 1; b.sad = W.t + .5; const by = W.t - b.byT < 1.1 && b.by !== null && b.by !== b.id && b.by < CHIEN ? b.by : null, it = l.map((q, i) => { let x = b.x, z = b.z; for (let j = 0; j < 8; j++) { const u = a + (s.rng() - .5) * 1.5, d = 1.5 + i * .5 + s.rng() * .8, X = b.x + Math.cos(u) * d, Z = b.z + Math.sin(u) * d; if (Math.hypot(X, Z) < W.R - .6 && W.open(X, Z, .3)) { x = X; z = Z; break; } } return lay(q, [x, z], W.t + .55); }); s.all({ tp: [b.id, b.n, by, by === null ? 0 : F.pay(by, l.length, b.id), l.length], it, fall: 1 }); };
    const F = fair(s, k, W, {
      ev: EV, gifts: ['bulle', 'eclair', 'onde'], first: 9, gap: 10, min: 12,
      start(e) { if (e === 'pluie') for (let i = 0; i < 5; i++) s.after(i * 1.7, () => s.all({ it: Array.from({ length: 3 + n }, () => lay(s.rng() < .14 ? 5 : s.rng.int(5))) })); if (e === 'honneur') s.all({ ta: [table(true, W.open(0, 0, 1.4) ? [0, 0] : null)] }); if (e === 'chiens') for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + s.rng(), x = Math.cos(a) * (W.R - 1), z = Math.sin(a) * (W.R - 1), c = W.add(CHIEN + i, x, z, { r: .62, m: .7, a: a + Math.PI }); s.all({ ch: [c.id, r2(x), r2(z)] }); } },
      stop(e) { if (e === 'chiens') { for (let i = 0; i < 3; i++) W.b.delete(CHIEN + i); s.all({ ch: 0 }); } if (e === 'honneur') { const l = [...spots].filter(([, e]) => e.big).map(([i]) => i); for (const i of l) spots.delete(i); s.all({ td: l }); } },
    });
    return F.judge({
      seat: (_, i) => seat(n, i, W.R * .62), body: () => ({ ...FRESH(), st: [] }), fresh: () => ({ ...FRESH(), st: [] }), more: b => b.id >= CHIEN ? [] : [b.n, r2(b.lx), r2(b.lz)],
      init() { s.all({ it: Array.from({ length: N }, () => lay()), ta: Array.from({ length: M }, () => table()) }); },
      ev(e) { if (e[0] === 'tip' && !(e[1].calm > W.t) && e[1].n) { if (F.save(e[1])) { Object.assign(e[1], { lx: 0, lz: 0, lu: 0, lw: 0, calm: W.t + 1 }); return; } topple(e[1]); } },
      tick(t) {
        const got = [], fresh = [];
        for (const b of W.l) {
          if (b.id >= CHIEN) continue;
          if (b.n < MAX && !(b.eat > W.t)) for (const [i, e] of items) if (Math.hypot(b.x - e.x, b.z - e.z) < 1.2 && !(e.own > W.t)) { items.delete(i); b.st.push(e.k); b.n = b.st.length; b.eat = W.t + .18; got.push(i, b.id, e.k); s.after(2 + s.rng() * 3, () => { if (items.size < N) s.all({ it: [lay()] }); }); break; }
          if (b.n >= LEAST) for (const [i, e] of spots) if (Math.hypot(b.x - e.x, b.z - e.z) < (e.big ? REACH + .5 : REACH)) { const m = b.n, v = F.pay(b.id, pay(m, b.st.filter(q => q === 5).length) * (e.big ? 2 : 1)); b.st = []; Object.assign(b, FRESH(), { zip: b.zip }); if (!e.big) spots.delete(i); s.all({ sv: [b.id, i, m, v, e.big ? 1 : 0] }); if (!e.big) s.after(1.1, () => s.all({ ta: [table()] })); break; }
        }
        if (got.length) s.all({ pk: got }); if (t > think && W.b.has(CHIEN)) { think = t + .3; for (let i = 0; i < 3; i++) { const c = W.b.get(CHIEN + i); if (!c) continue; if (Math.hypot(c.x, c.z) > W.R - 2 || !(c.till > t) || !W.clear(c.x, c.z, c.x + Math.cos(c.a) * 1.6, c.z + Math.sin(c.a) * 1.6, .5)) { c.till = t + 2.6; const o = s.rng.pick(W.l.filter(b => b.id < CHIEN)); c.a = o && s.rng() < .7 ? aim(c, o, .4) : Math.atan2(-c.z, -c.x) + (s.rng() - .5) * 1.6; } } }
      },
    });
  },
  client: (g, k) => new Feast(g, k),
  bot(b, k) {
    const W = new Hall(b.seed, b.ids.length), E = ear(W, EV, b), items = new Map(), spots = new Map(), Lv = b.level, r = b.rng; let want = 0, goal = null, till = 0, dashT = 2; const plan = () => { want = Math.round(lerp(4, 8, Lv) + (r() - .45) * 4); }; plan();
    return pilot(b, k, W, (me, l, t) => {
      W.t = t; const n = me.n ?? 0, lean = Math.hypot(me.lx ?? 0, me.lz ?? 0), foes = l.filter(o => o.id < CHIEN); let a = null, f = false;
      const near = (m, v) => { let best = null, top = 1e9; for (const [i, e] of m) { const d = v(e, dist(me, e)); if (d < top) { top = d; best = i; } } return best; };
      // Une grosse pile passe tout près et je n'ai presque rien : je fonce dedans
      const prey = n < 4 ? foes.filter(o => (o.n ?? 0) > 4 && dist(o, me) < 3 + Lv * 4.5).sort((x, y) => y.n - x.n)[0] : null; if (prey) { a = aim(me, prey, .25); f = t > dashT && dist(me, prey) < 3.4 && Math.abs(turn(me.dir, a)) < .4 && r() < .3 + Lv * .6; if (f) dashT = t + 2.2; return [a, f]; }
      const left = SECS - t, home = n >= LEAST && (n >= want || left < 9 + n * .3 || lean > .8) ? near(spots, (e, d) => d - (e.big ? 7 : 0) - foes.filter(o => (o.n ?? 0) >= LEAST && dist(o, e) < d).length * -4) : null, gift = E.near(me, 4);
      if (home !== null) a = aim(me, spots.get(home)); else if (gift) a = aim(me, gift); else { if (!items.has(goal) || t > till) { till = t + 1.6; goal = near(items, (e, d) => d - (e.k === 5 ? 4 : 0) + Math.abs(turn(me.dir, aim(me, e))) * (.4 + n * .22 * Lv) + r() * 2 * (1 - Lv)); } const e = items.get(goal); if (e) a = aim(me, e); }
      if (a === null) return [me.dir + .3, false]; if (r() < (1 - Lv) * .16) a += (r() - .5) * 2.4; if (n > 3 && Lv > .4) { const m = clamp(lerp(3.6, 1.7, Lv) - n * .13 - lean * .8, .22, 2); a = me.dir + clamp(turn(me.dir, a), -m, m); } return [a, false];
    }, { more(o, [n, x, z]) { if (n === undefined) return; if (o.id === b.id && !n && o.n) plan(); o.n = n; o.lx = x; o.lz = z; }, on(d) { E.hear(d); if (d.it) for (const [i, q, x, z] of d.it) items.set(i, { k: q, x, z }); if (d.pk) for (let i = 0; i < d.pk.length; i += 3) items.delete(d.pk[i]); if (d.ta) for (const [i, x, z, big] of d.ta) spots.set(i, { x, z, big }); if (d.sv && !d.sv[4]) spots.delete(d.sv[1]); if (d.td) for (const i of d.td) spots.delete(i); if (d.ch) W.add(...d.ch); else if (d.ch === 0) for (let i = 0; i < 3; i++) W.b.delete(CHIEN + i); } });
  },
});

class Feast extends Ring {
  constructor(g, k) { super(g, k, new Hall(g.seed, g.ids.length), true); this.S = new Show(this, EV, k); this.items = new Map(); this.spots = new Map(); this.drops = []; this.hall = sac(g.seed, HALLS, 1, 83)[0]; this.th.hint = ''; }
  body(id) { return id >= CHIEN ? { r: .62, m: .7 } : { ...FRESH(), st: [] }; }
  born(b) { this.S.born(b); Object.assign(b, FRESH(), { st: [] }); }
  more(b, [n, x, z]) { if (n === undefined) return; const me = b.id === this.g.id; b.n = n; b.st ??= []; while (b.st.length > n) b.st.pop(); while (b.st.length < n) b.st.push(b.st.length % 5); const q = me ? .12 : .3; b.lx = lerp(b.lx ?? 0, x, q); b.lz = lerp(b.lz ?? 0, z, q); }
  echo() { return [{ it: [...this.items].map(([i, e]) => [i, e.k, e.x, e.z]), ta: [...this.spots].map(([i, e]) => [i, e.x, e.z, e.big]) }]; }
  /** Le monde local penche tout seul, mais seul l'hôte fait tomber. */
  ev(e) { if (e[0] === 'tip') { const b = e[1], q = Math.hypot(b.lx, b.lz); b.lx /= q; b.lz /= q; b.lu *= .5; b.lw *= .5; } }
  hear(d, now) {
    const { g, W } = this, H = g.area.y + g.area.h * .34; this.S.hear(d, now);
    if (d.it) for (const [i, k, x, z] of d.it) { const b = d.fall ? W.b.get(d.tp[0]) : null; this.items.set(i, { k, x, z, t: now, from: b ? [b.x, 1.4 + (b.n ?? 0) * STEP, b.z] : null }); }
    if (d.ta) for (const [i, x, z, big] of d.ta) this.spots.set(i, { x, z, big, t: now });
    if (d.pk) for (let i = 0; i < d.pk.length; i += 3) { const [j, id, k] = d.pk.slice(i, i + 3), b = W.b.get(id); this.items.delete(j); if (!b) continue; b.st ??= []; b.st.push(k); b.n = b.st.length; b.put = now; if (id === g.id) { this.did = true; g.sfx('place', { vol: .55, rate: .85 + b.n * .06 }); g.note(b.n - 1, { vol: .5 }); g.buzz('tick'); } }
    if (d.tp) { const [id, n, by, v, m] = d.tp, b = W.b.get(id); if (b) { b.st = (b.st ?? []).slice(0, n); b.n = n; b.lx = b.lz = b.lu = b.lw = 0; b.calm = W.t + 1; b.sad = W.t + .5; this.boom(b.x, 1.6 + n * STEP, b.z, CAKE[id % 5], 14, 6, .26); } if (id === g.id) { g.sfx('crash', { vol: .8 }); g.buzz('fall'); g.fx.shake(12); this.S.pop(by === null ? `${m} étages par terre` : `${g.name(by)} te renverse`, by === null ? COL[1] : g.color(by), 24); } else { g.sfx('splash', { vol: by === g.id ? .8 : .25 }); if (by === g.id) { g.gain(v, g.W / 2, H, { size: 42 }); chord(3, 5, .8); g.buzz('heavy'); this.S.pop(`${g.name(id)} perd ${m} étage${m > 1 ? 's' : ''}`, g.color(id), 24); } } }
    if (d.sv) { const [id, i, m, v, big] = d.sv, e = this.spots.get(i), b = W.b.get(id); if (e) { const st = b?.st ?? []; st.forEach((k, j) => this.drops.push({ k, x: b.x, z: b.z, X: e.x, Z: e.z, h: 1.3 + j * STEP, H: .85 + j * STEP, j, n: m, t: now + j * 35, id })); if (!big) { this.spots.delete(i); this.drops.push({ table: true, X: e.x, Z: e.z, t: now }); } } if (b) Object.assign(b, FRESH(), { st: [] }); if (id === g.id) { g.gain(v, g.W / 2, H, { size: Math.min(64, 30 + m * 3) }); chord(2, Math.min(9, 2 + m), .9); g.buzz('heavy'); if (m > 7) { g.fx.shake(9); this.S.pop(`${m} étages servis`, COL[3], 28); } } else g.sfx('done', { vol: .3 }); }
    if (d.ch) { const b = W.add(d.ch[0], d.ch[1], d.ch[2], { r: .62, m: .7 }); this.boom(b.x, .5, b.z, WHITE, 8, 4, .2); if (d.ch[0] === CHIEN) g.sfx('chien', { vol: .7 }); } else if (d.ch === 0) for (let i = 0; i < 3; i++) W.b.delete(CHIEN + i);
  }
  /** Un étage : le biscuit, le glaçage, trois cerises. */
  tier(k, x, y, z, s, q = null, a = 1, dots = true) { const { sc } = this, c = k === 5 ? GOLD : T.dark ? tint(CAKE[k], -.06) : CAKE[k], o = { b: .07, q, a, pat: k === 5 ? 5 : 0 }; sc.put('cyl', x, y, z, s, STEP * .98, s, k === 5 ? tint(GOLD, -.12) : CREAM, o); sc.put('cyl', x, y + STEP * .56, z, s * 1.06, STEP * .48, s * 1.06, c, { b: .09, q, a, pat: k === 5 ? 5 : 0 }); if (dots) for (let i = 0; i < 3; i++) { const u = i / 3 * TAU + k; sc.put('ball', x + Math.cos(u) * s * .36, y + STEP * .92, z + Math.sin(u) * s * .36, .15, .15, .15, WHITE, { b: 0, a }); } }
  size(i) { return Math.max(.56, 1.16 - i * .05); }
  /** La pile sur une tête : chaque étage un peu plus décalé que celui du dessous. */
  stack(b, now, dim) { const n = b.st?.length ?? 0; if (!n) return 1.2; const L = Math.hypot(b.lx, b.lz), ax = b.lz / (L || 1), az = -b.lx / (L || 1), far = .25 + n * .17, y0 = 1.3; let y = y0; for (let i = 0; i < n; i++) { const u = (i + 1) / n, e = u ** 1.7 * far, wob = L > .62 ? Math.sin(now / 38 + i) * .035 * u : 0, pop = i === n - 1 ? ease.back(clamp((now - (b.put ?? 0)) / 170, 0, 1)) : 1; this.tier(b.st[i], b.x + b.lx * e + wob, y, b.z + b.lz * e, this.size(i) * pop, L > .04 ? tilt(ax, az, Math.min(1, L) * u * .5) : null, dim, i === n - 1); y += STEP * (1 - L * u * .1); } return y; }
  dog(b, now) { const { sc } = this, t = now / 1000, c = rgb(['#B98355', '#E9E4DB', '#4B4650'][b.id - CHIEN]), d = tint(c, -.25), put = craft(sc, b.x, Math.abs(Math.sin(t * 13)) * .26, b.z, Math.atan2(b.vz, b.vx), 1.25); for (const x of [-.34, .34]) for (const z of [-.17, .17]) put('box', x + Math.sin(t * 26 + (x > 0 ? 0 : 2.4)) * .22, 0, z, .14, .34, .14, d, { b: .04 }); put('box', 0, .26, 0, 1, .42, .46, c, { b: .15 }); put('box', .6, .5, 0, .5, .46, .5, c, { b: .13 }); put('box', .88, .5, 0, .26, .2, .28, c, { b: .06 }); put('ball', 1.02, .6, 0, .13, .12, .15, INK, { b: 0 }); for (const e of [-1, 1]) { put('box', .5, .62, e * .28, .22, .36, .1, d, { b: .04 }); put('ball', .84, .76, e * .13, .09, .12, .09, INK, { b: 0 }); } put('box', .92, .4, 0, .2, .05, .12, rgb(COL[4]), { b: .02 }); put('box', -.6, .6 + Math.sin(t * 24) * .06, Math.sin(t * 24) * .12, .34, .12, .12, d, { b: .05 }); }
  table(e, now) { const { sc } = this, u = ease.back(clamp((now - e.t) / 380, 0, 1)), D = T.dark, w = e.big ? 2.7 : 2; if (u <= 0) return; const cloth = e.big ? GOLD : rgb(COL[1]); sc.put('cyl', e.x, 0, e.z, (w + 1.7) * u, .03, (w + 1.7) * u, tint(cloth, D ? -.35 : .5), { b: 0, pat: 4 }); sc.put('cyl', e.x, .01, e.z, (w + 1.2) * u, .03, (w + 1.2) * u, rgb(D ? '#2A2E36' : '#F7F8F9'), { b: 0, pat: 4 }); sc.put('cyl', e.x, 0, e.z, w * u, .72 * u, w * u, WHITE, { b: .12 }); sc.put('cyl', e.x, .66 * u, e.z, w * 1.06 * u, .12, w * 1.06 * u, cloth, { b: .05 }); sc.put('cyl', e.x, .76 * u, e.z, w * .62 * u, .05, w * .62 * u, WHITE, { b: .02 }); const y = 1.5 + Math.abs(Math.sin(now / 260 + e.x)) * .35; sc.put('box', e.x, y + .42, e.z, .3, .6, .3, cloth, { b: .06, pat: 5 }); sc.put('box', e.x, y, e.z, .5, .5, .5, cloth, { b: .06, pat: 5, q: tilt(1, 0, Math.PI / 4, 0) }); }
  draw(c, dt, t) {
    const { sc, W, g } = this, now = performance.now(), D = T.dark ? 1 : 0, hall = this.hall; if (this.pilot) pilote(this, piecemontee); this.run(dt, t); const w = this.view, tall = w.st?.length ?? 0; this.shoot(w.x, w.z - tall * .09, 12.8 + tall * .22, dt); sc.ground.a = rgb(hall[D]); sc.ground.b = rgb(hall[2 + D]); if (W.now === 'cire') { sc.ground.a = tint(sc.ground.a, D ? .1 : .5); sc.ground.b = tint(rgb(COL[5]), D ? -.4 : .5); }
    const base = tint(rgb(COL[hall[4]]), D ? -.25 : .15); fence(sc, this.R, (a, i) => [i % 4 ? base : WHITE, .6]);
    for (const e of W.walls) if (this.seen(e.x, e.z, 3)) { const q = tint(base, i(e) ? .25 : .05); if (e.r) { sc.put('cyl', e.x, 0, e.z, e.r * 2, .7, e.r * 2, q, { b: .12 }); sc.put('cyl', e.x, .68, e.z, e.r * 1.5, .16, e.r * 1.5, rgb('#8DB52B'), { b: .06 }); for (let j = 0; j < 5; j++) { const u = j / 5 * TAU + e.x; sc.put('ball', e.x + Math.cos(u) * e.r * .5, .74, e.z + Math.sin(u) * e.r * .5, .42, .42, .42, j % 2 ? WHITE : rgb(COL[4]), { b: 0 }); } } else { sc.put('box', e.x, 0, e.z, e.w, .7, e.h, q, { b: .1 }); sc.put('box', e.x, .68, e.z, e.w - .3, .14, e.h - .3, WHITE, { b: .05 }); } }
    this.S.floor(sc); for (const e of this.spots.values()) if (this.seen(e.x, e.z, 3)) this.table(e, now);
    for (const [j, e] of this.items) { const u = clamp((now - e.t) / (e.from ? 520 : 300), 0, 1); if (!this.seen(e.x, e.z, 1)) continue; if (e.from && u < 1) { this.tier(e.k, lerp(e.from[0], e.x, u), Math.max(0, lerp(e.from[1], 0, u) + Math.sin(u * Math.PI) * .9), lerp(e.from[2], e.z, u), .92, tilt(1, j % 3 - 1, u * TAU), 1, false); continue; } const fall = e.from ? 0 : (1 - ease.out(u)) * 2.6; this.tier(e.k, e.x, .04 + fall + (e.k === 5 ? .14 + Math.sin(now / 240 + j) * .09 : 0), e.z, .92, null, 1); }
    this.drops = this.drops.filter(e => { if (e.table) { const u = (now - e.t - 900) / 300; if (u > 1) return false; const f = u < 0 ? 1 : 1 - u; sc.put('cyl', e.X, 0, e.Z, 2 * f, .72, 2 * f, WHITE, { b: .1 }); return true; } const u = clamp((now - e.t) / 260, 0, 1), out = (now - e.t + e.j * 35 - 900) / 300; if (out > 1) return false; const f = out > 0 ? 1 - out : 1; this.tier(e.k, lerp(e.x, e.X, u), lerp(e.h, e.H, u) + Math.sin(u * Math.PI) * .7, lerp(e.z, e.Z, u), this.size(e.j) * f, null, 1, e.j === e.n - 1); return true; });
    const tops = []; for (const b of W.l) { if (!this.seen(b.x, b.z, 4)) continue; if (b.id >= CHIEN) { this.dog(b, now); continue; } const dim = this.dim(b), sad = b.sad > W.t, col = this.col(b.id); this.S.worn(sc, b, 2.6); hero(sc, b.x, 0, b.z, b.dir, col, { s: 1.14, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim, squash: sad ? .8 : Math.min(.5, (b.n ?? 0) * .03) }); const put = craft(sc, b.x, 0, b.z, b.dir, 1.14); if (b.n) { put('cyl', 0, 1.06, 0, 1.3, .08, 1.3, WHITE, { b: .03, a: dim }); for (const d of [-1, 1]) put('box', 0, .6, d * .62, .2, .56, .2, tint(col, -.12), { b: .07, a: dim }); } const y = this.stack(b, now, dim); tops.push([b, y]); this.name(b.id, b.x + (b.lx ?? 0) * .4, y + .55, b.z + (b.lz ?? 0) * .4); }
    this.shards(dt); this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; for (const e of this.spots.values()) { c.fillStyle = COL[e.big ? 3 : 1]; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, e.big ? 5 : 4, 0, 7); c.fill(); c.fillStyle = T.panel; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, 1.7, 0, 7); c.fill(); } this.S.dots(c, x, y, r); }); if (this.demo) return; 
    const me = this.me, n = me?.st?.length ?? 0; if (!me?.on || !g.live()) { this.S.top(c, t); return; } const dbl = t > this.S.dbl ? 2 : 1, worth = pay(n, me.st.filter(k => k === 5).length) * dbl;
    // Ce que vaut ma pile, écrit sur chaque table ; les tables hors champ, au bord
    for (const e of this.spots.values()) { if (n >= LEAST) edge(this, c, e, COL[e.big ? 3 : 1], c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 4, 8, Math.PI, 0); c.fill(); c.fillRect(-10, 5, 20, 3); }); if (this.seen(e.x, e.z)) { const p = sc.spot(e.x, 3, e.z); say(c, n >= LEAST ? `+${worth * (e.big ? 2 : 1)}` : `${LEAST - n} de plus`, p.x, p.y, n >= LEAST ? 19 : 14, n >= LEAST ? T.ink : T.sub); } }
    this.S.top(c, t); const L = Math.hypot(me.lx, me.lz); if (L > .6 && n > 1) { if (now - (this.rang ?? 0) > 330) { this.rang = now; g.sfx('warn', { vol: .3, rate: 1.2 }); g.buzz('tick'); } const p = sc.spot(me.x, 1.3 + n * STEP * .6, me.z); say(c, '!', p.x + (me.lx > 0 ? -44 : 44), p.y, 34 + Math.sin(now / 40) * 4, COL[1]); }
    if (!this.did) geste(c, g, 'Glisse ton pouce, passe sur les gâteaux', t); else if (n >= LEAST && !this.fed) geste(c, g, 'Porte ta pile à une table', t); if (g.scores[g.id] > 0) this.fed = true;
  }
}
const i = e => (e.c ?? 0) % 2;
