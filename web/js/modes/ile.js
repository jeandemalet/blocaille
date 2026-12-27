import { chord } from '../core/audio.js';
import { l as L, o as O, q as Q } from '../core/art.js';
import { World, Ring, pilot, reel, hero, craft, aim, dist, tint, seat, TAU, T, COL, clamp, lerp, text } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { rng, mix, sac } from '../core/util.js';
import { fair, ear, Show, pale } from './tumulte.js';
import { seatsOf, stone } from './cogne.js';

/* ---------- L'île ----------
 * Tous parachutés, un cercle qui se referme. On ne fait que courir et rouler : ça tire tout seul sur le plus proche. */
const LIFE = 100, MAX = 50, HOLD = 10, LAST = 80, WILD = 90, r2 = v => Math.round(v * 100) / 100, K = { fast: 1, one: true };
/** Les armes : dégâts, cadence, vitesse, portée, dispersion, plombs. */
const GUN = [{ n: 'Pistolet', d: 9, cd: .5, v: 17, r: 7.6, s: .05 }, { n: 'Fusil à pompe', d: 9, cd: 1.05, v: 18, r: 5.2, s: 0, fan: [-.2, -.1, 0, .1, .2] }, { n: 'Mitraillette', d: 4.5, cd: .13, v: 18, r: 7.8, s: .12 }, { n: 'Longue portée', d: 34, cd: 1.6, v: 30, r: 13, s: .01 }, { n: 'Bazooka', d: 40, cd: 1.9, v: 11.5, r: 9.5, s: .03, blast: 2.3 }];
const HEAL = 5, ARMOR = 6, LOOT = [1, 1, 2, 2, 3, 5, 5, 6, 6];
/** Quatre îles : maisons, rochers, fourrés, arbres, et la couleur du feuillage. */
const ISLES = [{ n: [6, 9, 12, 16], c: '#8DB52B' }, { n: [12, 3, 7, 7], c: '#E07B35' }, { n: [2, 5, 20, 28], c: '#E8A0A8' }, { n: [1, 24, 9, 5], c: '#C9D4DE' }], isleOf = seed => sac(seed, ISLES, 1, 77)[0];
/** Les moments. L'avion fait trois passages : une ligne de bombes, annoncées au sol. */
const EVENTS = { avion: ['Le bombardier', 1, 13], bazooka: ['Tous au bazooka', 7, 12], caisses: ['Pluie de caisses', 3, 9], cadence: ['Tir deux fois plus vite', 5, 12] }, BOMBS = 9, STEP = 3.1, BLAST = 2.6;
const bombOf = ([x, z, a, t], i) => [x + Math.cos(a) * (i - (BOMBS - 1) / 2) * STEP, z + Math.sin(a) * (i - (BOMBS - 1) / 2) * STEP, t + 1.7 + i * .16];
class Isle extends World {
  constructor(o) { super(o); this.shots = []; this.fix = true; }
  /** Le cercle à l'instant t : [x, z, rayon]. */
  zone(t) { const u = clamp((t - HOLD) / (LAST - HOLD), 0, 1); return [this.goal[0] * u, this.goal[1] * u, lerp(this.R + .6, 3.2, u)]; }
  solid(x, z, m = 0) { return this.walls.some(w => w.r ? Math.hypot(x - w.x, z - w.z) < w.r + m : Math.abs(x - w.x) < w.w / 2 + m && Math.abs(z - w.z) < w.h / 2 + m); }
  leafy(b) { return this.bush.some(e => Math.hypot(e.x - b.x, e.z - b.z) < e.r * .92); }
  /** Un fourré cache, sauf de tout près, ou quand on vient d'en tirer. */
  sees(a, o) { return !this.leafy(o) || (o.loud ?? 0) > this.t || dist(a, o) < 2.7; }
  fire(id, x, z, a, w) { const G = GUN[w], b = this.b.get(id); if (b) { b.loud = this.t + .7; b.look = a; } for (const f of G.fan ?? [0]) this.shots.push({ by: id, w, x: x + Math.cos(a) * .75, z: z + Math.sin(a) * .75, a: a + f, u: Math.cos(a + f) * G.v, v: Math.sin(a + f) * G.v, d: 0 }); }
  step(dt) {
    super.step(dt); const l = this.l; this.shots = this.shots.filter(s => {
      const G = GUN[s.w], n = G.v > 20 ? 2 : 1; for (let i = 0; i < n; i++) {
        s.x += s.u * dt / n; s.z += s.v * dt / n; s.d += G.v * dt / n; const o = l.find(b => b.id !== s.by && b.safe <= this.t && !(b.hot > 0) && Math.hypot(b.x - s.x, b.z - s.z) < b.r + .14); if (o || s.d > G.r + 1 || this.solid(s.x, s.z)) { if (G.blast) this.ev.push(['blast', s]); else if (o) this.ev.push(['hurt', s, o]); else if (s.d <= G.r + 1) this.ev.push(['wood', s]); return false; }
      } return true;
    });
  }
  /** Qui tire maintenant, et vers où : le plus proche à portée, si rien ne le cache. */
  mark(b) { const G = GUN[b.w ?? 0]; let best = null, top = G.r; for (const o of this.l) { if (o === b || o.safe > this.t) continue; const d = dist(b, o); if (d < top && this.sees(b, o) && this.clear(b.x, b.z, o.x, o.z, .05)) { top = d; best = o; } } return best && [aim(b, best, top / G.v * .65), best]; }
  /** Un endroit libre dans le cercle. */
  place(r, t, m = 1, far = 0) { const [X, Z, D] = this.zone(t); let best = [X, Z], top = -1; for (let i = 0; i < 40; i++) { const a = r() * TAU, d = Math.sqrt(r()) * Math.max(1, Math.min(D, this.R) - 1.6), x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d; if (Math.hypot(x, z) > this.R - 1 || this.solid(x, z, m)) continue; if (!far) return [r2(x), r2(z)]; const q = Math.min(9, ...this.l.map(b => Math.hypot(b.x - x, b.z - z))); if (q > top) { top = q; best = [r2(x), r2(z)]; } } return best; }
}
const crowd = n => Math.max(8, n + 3);
const isle = (seed, n) => {
  const N = crowd(n), R = 20 + N * .4, r = rng(mix(seed, 4400)), seats = seatsOf(N, R * .72), walls = [], bush = [], [HN, RN, BN, TN] = isleOf(seed).n, a = r() * TAU, d = r() * R * .45, all = [], add = (s, gap, o) => { for (let i = 0; i < 60; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - s - .8), x = Math.cos(a) * d, z = Math.sin(a) * d; if (seats.some(([X, Z]) => Math.hypot(X - x, Z - z) < s + 1.7) || all.some(e => Math.hypot(e.x - x, e.z - z) < e.s + s + gap)) continue; const e = { x, z, s, ...o }; all.push(e); return e; } };
  for (let i = 0; i < HN; i++) { const w = r.range(2.8, 4.4), h = r.range(2.6, 3.8), e = add(Math.hypot(w, h) / 2, 1.5, { w, h, y: 1.7, c: [1, 2, 3, 4, 6, 7][i % 6], kind: 'house' }); if (e) walls.push(e); } for (let i = 0; i < RN; i++) { const q = r.range(.7, 1.2), e = add(q, 1.4, { r: q, y: q * 1.2, kind: 'rock' }); if (e) walls.push(e); } for (let i = 0; i < BN; i++) { const q = r.range(1.25, 1.75), e = add(q, .3, { r: q }); if (e) bush.push(e); } for (let i = 0; i < TN; i++) { const e = add(.42, 1.3, { r: .42, y: 2, big: r.range(.85, 1.25), kind: 'tree' }); if (e) walls.push(e); }
  return Object.assign(new Isle({ R, acc: 42, v: 5.7, bump: .3, moods: ['glisse', 'vite', 'eclair'], dash: 8.5, cool: 2, lives: 3, walls }), { bush, goal: [Math.cos(a) * d, Math.sin(a) * d] });
};
const fresh = () => ({ w: 0, hp: LIFE, sh: 0 }), body = () => ({ r: .66, ...fresh() }), more = b => [b.w, Math.ceil(b.hp), Math.ceil(b.sh)];
/** La tête d'un robot, la même pour les sauvages de l'hôte. it : les objets par terre, m : sa mémoire. */
const think = (W, me, l, t, it, m, r, lv) => {
  const G = GUN[me.w ?? 0], [X, Z, D] = W.zone(t + 2.5), c = { x: X, z: Z }; if (Math.hypot(me.x - X, me.z - Z) > D - .9) return [aim(me, c) + (r() - .5) * .3, Math.hypot(me.x - X, me.z - Z) > D + 1.5 && r() < .05 ? 1 : 0]; if (r() < .03) m.side = -(m.side ?? 1); m.side ??= r() < .5 ? 1 : -1;
  const foe = l.filter(o => W.sees(me, o) && dist(me, o) < 13).sort((a, b) => dist(me, a) - dist(me, b))[0], d = foe ? dist(me, foe) : 99, near = f => [...it.values()].filter(f).filter(e => Math.hypot(e.x - X, e.z - Z) < D).sort((a, b) => dist(me, a) - dist(me, b))[0]; let to = null;
  if (me.hp < 45) to = near(e => e.k === HEAL && dist(me, e) < 11); if (!to && !me.w) to = near(e => e.k > 0 && e.k < HEAL && dist(me, e) < (d < 5 ? 3 : 15)); if (!to && d > 8) to = near(e => (e.k === ARMOR && me.sh < 30 || e.k === HEAL && me.hp < 80) && dist(me, e) < 12); if (to) return [aim(me, to), 0];
  if (foe) { const a = aim(me, foe), fit = G.r * (me.w === 1 ? .55 : .74), hit = me.hp < (m.hp ?? 101); m.hp = me.hp; const f = hit && r() < lv * .55 ? 1 : 0; if (me.hp < 30 && lv > .4 && d < 6) return [a + Math.PI + m.side * .5, f]; if (d > G.r && !(m.mad > t)) { if (!m.shy || t > m.shy) { m.shy = t + 4; if (r() < .3 + t / 110) m.mad = t + 5; } if (!(m.mad > t)) return [d < 9.5 && G.r < 9 ? a + Math.PI + m.side * .9 : a + m.side * 1.5, 0]; } if (d > fit) return [a + m.side * .45, 0]; if (d < fit * .5) return [a + Math.PI - m.side * .6, f]; return [a + m.side * 1.45, f]; }
  if (!m.go || t > m.till || dist(me, m.go) < 1) { const [x, z] = W.place(r, t + 4, .8); m.go = { x, z }; m.till = t + 5; } return [aim(me, m.go), 0];
};

export const ile = {
  id: 'ile', name: 'L\'île', cat: 'arenes', secs: 100, arena: true, referee: true, trio: true, last: true, rule: 'Cours, ramasse une arme, reste dans le cercle. Ça tire tout seul. Le dernier en vie gagne.',
  how: 'Ton bloc tire de lui-même sur le plus proche : à toi de bouger, de prendre une meilleure arme et de te mettre à couvert. Le bouton fait une roulade, les balles te passent au travers. Les fourrés te cachent tant que tu ne tires pas, et dehors le cercle fait perdre de la vie. Trois vies chacun ; les gris sont des sauvages. Sans vie, tu reviens tout pâle, et sortir un vivant te rend une vie. Il y a quatre îles, et deux moments annoncés : un bombardier, tous au bazooka, une pluie de caisses, ou le tir deux fois plus vite.',
  art: O(12, 12, 10.500, 'L') + O(12, 12, 7.200, 'Y') + Q(8.500, 9.500, 7, 'R', 1.600) + L('M14 13H22', 'K', 2.800) + L('M16.500 14V17', 'K', 2.200),
  server(s) {
    const n = s.ids.length, N = crowd(n), W = isle(s.seed, n), it = new Map(), mind = new Map(); let id = 0, T0 = [], H = [], drops = [22, 44, 66], box = [], burn = 0, raids = [], bombs = [];
    const lay = l => { if (!l.length) return; for (const e of l) it.set(e[0], { k: e[1], x: e[2], z: e[3] }); s.all({ n: l }); }, item = (k, x, z, far = 0) => { for (let i = 0; i < 12; i++) { const a = s.rng() * TAU, X = x + Math.cos(a) * far, Z = z + Math.sin(a) * far; if (Math.hypot(X, Z) < W.R - .8 && !W.solid(X, Z, .5)) return [++id, k, r2(X), r2(Z)]; } return [++id, k, r2(x), r2(z)]; };
    const fall = b => { const l = [], w = b.old ?? b.w; if (w) l.push(item(w, b.x, b.z, .7)); if (s.rng() < .5) l.push(item(s.rng() < .6 ? HEAL : ARMOR, b.x, b.z, 1.2)); lay(l); };
    const harm = (o, v, by) => { if (!o.on || o.safe > W.t) return; const a = Math.min(o.sh, v); o.sh -= a; o.hp -= v - a; H.push([o.id, Math.max(0, Math.ceil(o.hp)), Math.ceil(o.sh), by]); if (o.hp > 0) return; const own = by === o.id || by === null; if (o.id >= WILD) { o.on = false; s.all({ x: o.id, by, at: 0, left: 0 }); fall(o); } else { J.kill(o.id, own ? null : by); } };
    const drop = late => { const [x, z] = W.place(s.rng, s.t() + 8, 1.3), at = r2(s.t() + late); box.push([x, z, at]); s.all({ c: [x, z, at] }); };
    const pot = fair(s, K, W, { ev: EVENTS, start(e) { const t = s.t(); if (e === 'caisses') for (let i = 0; i < 4 + (n > 3); i++) drop(3 + i * .9); if (e === 'avion') raids = [t + .1, t + 4, t + 8]; } });
    const J = pot.judge({
      seat: (_, i) => seat(N, Math.floor(i * N / n), W.R * .72), body, fresh, more, spot: () => W.place(s.rng, s.t() + 4, 1.2, 1), dead(i, by, b) { fall(b); },
      init() { const used = new Set(s.ids.map((_, i) => Math.floor(i * N / n))); let q = WILD; for (let i = 0; i < N; i++) if (!used.has(i)) { const [x, z, a] = seat(N, i, W.R * .72); W.add(q, x, z, { ...body(), dir: a, safe: W.t + 1.6, wild: true }); mind.set(q, {}); s.all({ b: [q++, r2(x), r2(z), r2(a)] }); } const l = []; for (let i = 0; i < 12 + N; i++) l.push([++id, LOOT[i % LOOT.length], ...W.place(s.rng, 0, .7)]); lay(l); },
      ev(e) { const [k, a, o] = e; if (k === 'hurt') harm(o, GUN[a.w].d * (W.b.get(a.by)?.wild ? .5 : 1), a.by); else if (k === 'blast') for (const b of W.l) { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < GUN[a.w].blast + b.r) { const v = GUN[a.w].d * (1 - Math.max(0, d - b.r) / (GUN[a.w].blast + .4)) * (b.id === a.by ? .5 : 1), q = d || 1; b.vx += (b.x - a.x) / q * 7; b.vz += (b.z - a.z) / q * 7; harm(b, v, a.by); } } },
      tick(t) {
        if (raids.length && t > raids[0]) { raids.shift(); const l = W.l.filter(b => b.id < WILD && !b.rev), o = l.length ? s.rng.pick(l) : { x: 0, z: 0 }, R = [r2(o.x), r2(o.z), r2(s.rng() * TAU), r2(t)]; for (let i = 0; i < BOMBS; i++) bombs.push(bombOf(R, i)); s.all({ av: R }); }
        for (const e of bombs.splice(0)) if (t < e[2]) bombs.push(e); else for (const b of W.l) { const d = Math.hypot(b.x - e[0], b.z - e[1]); if (d < BLAST + b.r) { b.vx += (b.x - e[0]) / (d || 1) * 8; b.vz += (b.z - e[1]) / (d || 1) * 8; harm(b, 38, null); } }
        for (const b of W.l) {
          if (W.now === 'bazooka') { if (b.w !== 4) { b.old = b.w; b.w = 4; } } else if (b.old !== undefined) { b.w = b.old; b.old = undefined; }
          if (b.wild) { const m = mind.get(b.id); if (t > (m.next ?? 0)) { m.next = t + .24; [b.a, b.f] = think(W, b, W.l.filter(o => o !== b), t, it, m, s.rng, .3); } } if (t > .4 && b.safe <= W.t && t > (b.fire ?? 0) && !(b.hot > 0)) { const q = W.mark(b); if (q) { const G = GUN[b.w], a = r2(q[0] + (s.rng() - .5) * 2 * (G.s + (b.wild ? .13 : 0))); b.fire = t + G.cd * (b.wild ? 1.5 : 1) / (W.now === 'cadence' ? 2 : W.now === 'bazooka' ? 1.3 : 1); W.fire(b.id, b.x, b.z, a, b.w); T0.push([b.id, r2(b.x), r2(b.z), a, b.w]); } }
          for (const [i, e] of it) { if (dist(b, e) > .95) continue; const gun = e.k < HEAL; if (gun ? W.now === 'bazooka' || e.k === b.w || t < (b.swap ?? 0) || b.wild && b.w : e.k === HEAL ? b.hp >= LIFE : b.sh >= MAX) continue; it.delete(i); s.all({ p: [i, b.id, e.k] }); if (gun) { const old = b.w; b.w = e.k; b.swap = t + 1.4; b.fire = t + .3; if (old) lay([item(old, b.x, b.z, 1.1)]); } else if (e.k === HEAL) b.hp = Math.min(LIFE, b.hp + 45); else b.sh = MAX; break; }
        }
        if (t > burn) { burn = t + .5; const [X, Z, D] = W.zone(t); for (const b of W.l) if (Math.hypot(b.x - X, b.z - Z) > D) harm(b, 4 + t / 20, null); }
        if (drops.length && t > drops[0]) { drops.shift(); drop(4); } for (const q of box.splice(0)) if (t < q[2]) box.push(q); else lay([item(s.rng() < .5 ? 4 : 3, q[0], q[1]), item(ARMOR, q[0], q[1], 1.2), item(HEAL, q[0], q[1], 1.2)]);
        if (T0.length || H.length) { s.all({ t: T0, h: H }); T0 = []; H = []; }
      },
    }); return J;
  },
  client: g => new Shore(g),
  bot(b) {
    const W = isle(b.seed, b.ids.length), it = new Map(), m = {}, E = ear(W, EVENTS, b); let raid = null; return pilot(b, K, W, (me, l, t) => { W.t = t; if (raid && t > raid[3] + .5 && t < raid[3] + 3.2) for (let i = 0; i < BOMBS; i++) { const [x, z, at] = bombOf(raid, i); if (t < at && Math.hypot(me.x - x, me.z - z) < BLAST + .9 && b.rng() < .3 + b.level) { const q = raid[2] + Math.PI / 2, side = (me.x - raid[0]) * Math.cos(q) + (me.z - raid[1]) * Math.sin(q) > 0 ? 0 : Math.PI; return [q + side, 1]; } } return think(W, me, l, t, it, m, b.rng, b.level); }, { more(o, [w, hp, sh]) { Object.assign(o, { w, hp, sh }); }, on(d) { E.hear(d); if (d.av) raid = d.av; if (d.n) for (const [i, k, x, z] of d.n) it.set(i, { k, x, z }); if (d.p) it.delete(d.p[0]); if (d.t) for (const e of d.t) { const o = W.b.get(e[0]); if (o) o.loud = b.t() + .7; } if (d.b) Object.assign(W.b.get(d.b[0]), body()); } });
  },
};
ile.demo = reel(() => ile, { span: 12.5, seed: 4, n: 4, secs: 9, from: 7 });

const STEEL = [.42, .45, .52], WOOD = rgb('#A06F42'), SKY = rgb(COL[5]), RED = rgb(COL[1]), WHITE = [.97, .97, .97], GOLD = rgb(COL[3]), INK = [.09, .095, .115];
class Shore extends Ring {
  constructor(g) { super(g, K, isle(g.seed, g.ids.length), true); this.it = new Map(); this.box = []; this.blasts = []; this.raids = []; this.S = new Show(this, EVENTS, K); this.leaf = rgb(isleOf(g.seed).c); }
  dim(b) { return super.dim(b) * (b.rev ? .72 : 1); }
  body() { return body(); } born(b) { this.S.born(b); Object.assign(b, body()); b.birth = this.W.t; } more(b, [w, hp, sh]) { b.w = w; b.hp = hp; b.sh = sh; }
  quiet(key, ms) { const n = performance.now(); if (n - (this[key] ?? 0) < ms) return false; this[key] = n; return true; }
  far(x, z) { const w = this.view; return clamp(1.1 - Math.hypot(x - w.x, z - w.z) / 15, 0, 1); }
  /** Ce que mes yeux voient. */
  spy(b) { const m = this.me; return this.demo || !m?.on || b === m || this.W.sees(m, b); }
  hear(d, now) {
    const { g, W } = this; this.S.hear(d, now); if (d.av) { this.raids.push(d.av); g.sfx('swish', { vol: .7, rate: .5 }); } if (d.n) for (const [i, k, x, z] of d.n) this.it.set(i, { k, x, z, t: now }); if (d.c) { this.box.push({ x: d.c[0], z: d.c[1], at: d.c[2] }); if (g.t() > 0) { g.sfx('flag', { vol: .7 }); if (W.now !== 'caisses') g.fx.text(g.W / 2, g.area.y + g.area.h * .16, 'Une caisse tombe', { size: 23, color: COL[7] }); } }
    if (d.p) { const [i, id, k] = d.p, e = this.it.get(i); this.it.delete(i); if (id === g.id) { g.sfx('pick', { vol: .9 }); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .34, k < HEAL ? GUN[k].n : k === HEAL ? 'Soin' : 'Bouclier', { size: 24, color: k < HEAL ? T.ink : k === HEAL ? COL[1] : COL[5] }); if (k >= HEAL) g.note(k === HEAL ? 6 : 8); } else if (e) { const v = this.far(e.x, e.z); if (v > .3) g.sfx('tap', { vol: v * .3 }); } }
    for (const [id, x, z, a, w] of d.t ?? []) { W.fire(id, x, z, a, w); const v = this.far(x, z) * (id === g.id ? 1 : .55); if (v > .06 && this.quiet('bang' + w, w === 2 ? 60 : 30)) { if (w === 0) g.sfx('tap', { vol: .5 * v, rate: 1.1 }); else if (w === 1) g.sfx('hit', { vol: .8 * v, rate: .8 }); else if (w === 2) g.sfx('tap', { vol: .4 * v, rate: 1.6 }); else if (w === 3) g.sfx('slice', { vol: .8 * v, rate: .7 }); else g.sfx('swish', { vol: .8 * v, rate: .6 }); } if (id === g.id) { g.buzz('tick'); const b = this.me; if (b) b.kick = now; } }
    for (const [id, hp, sh, by] of d.h ?? []) { const b = W.b.get(id); if (!b) continue; const armor = sh < b.sh; b.hp = hp; b.sh = sh; b.ouch = now; if (this.spy(b)) this.boom(b.x, .7, b.z, armor ? SKY : id >= WILD ? stone() : this.col(id), 3, 4, .18); if (id === g.id) { g.sfx('hit', { vol: .6, rate: .8 }); g.buzz('click'); g.fx.shake(5); } else if (by === g.id && this.quiet('mark', 50)) g.sfx('tick', { vol: .5, rate: 1.3 }); }
    if (d.x !== undefined && d.by === g.id && d.x !== g.id) { const v = d.x >= WILD ? 1 : 3; g.fx.text(g.W / 2, g.area.y + g.area.h * .34, v > 1 ? `${g.name(d.x)} touché` : 'Un sauvage de moins', { size: v > 1 ? 28 : 19, color: v > 1 ? g.color(d.x) : T.ink }); chord(v > 1 ? 2 : 0, v > 1 ? 5 : 3, .7); }
  }
  ev(e) { const g = this.g; if (e[0] === 'wood') { if (this.seen(e[1].x, e[1].z)) this.boom(e[1].x, .6, e[1].z, [1, .93, .7], 2, 3, .12); } else if (e[0] === 'blast') { const s = e[1], v = this.far(s.x, s.z); this.blasts.push({ x: s.x, z: s.z, t: performance.now() }); if (v) { this.boom(s.x, .4, s.z, rgb(COL[7]), 18, 8, .34); g.sfx('boom', { vol: v }); g.fx.shake(v * 12); } } }
  /** Une arme, dans les mains ou par terre. */
  gun(w, x, y, z, a, s = 1, dim = 1) {
    const put = craft(this.sc, x, y, z, a, s), o = { b: .03, a: dim }; if (w === 0) { put('box', .3, .1, 0, .5, .17, .15, STEEL, o); put('box', .14, -.08, 0, .15, .24, .13, INK, o); } else if (w === 1) { put('box', .5, .1, 0, .95, .15, .24, STEEL, o); put('box', .42, 0, 0, .42, .16, .22, WOOD, o); put('box', -.1, 0, 0, .4, .22, .16, WOOD, o); } else if (w === 2) { put('box', .3, .06, 0, .66, .22, .17, tint(STEEL, -.2), o); put('box', .74, .12, 0, .3, .1, .1, INK, o); put('box', .34, -.24, 0, .15, .34, .12, INK, o); }
    else if (w === 3) { put('box', .72, .13, 0, 1.3, .11, .11, INK, o); put('box', .12, .04, 0, .66, .2, .15, rgb(COL[6]), o); put('box', .3, .28, 0, .36, .13, .13, STEEL, o); } else { put('box', .3, .06, 0, 1.25, .34, .34, rgb('#6E8C3C'), { ...o, b: .1 }); put('box', .96, .02, 0, .2, .42, .42, tint(rgb('#6E8C3C'), -.25), { ...o, b: .08 }); put('box', .1, -.2, 0, .14, .26, .14, INK, o); }
  }
  thing(e, now) {
    const { sc } = this, u = clamp((now - e.t) / 300, 0, 1), y = .42 + Math.sin(now / 320 + e.x) * .08 + Math.sin(u * Math.PI) * .9, a = now / 900 + e.z, col = e.k === HEAL ? RED : e.k === ARMOR ? SKY : e.k > 2 ? rgb(COL[6]) : GOLD; sc.put('cyl', e.x, .01, e.z, 1.35, .05, 1.35, col, { b: .01 }); sc.put('cyl', e.x, .03, e.z, 1.1, .05, 1.1, tint(col, T.dark ? -.55 : .72), { b: .01 });
    if (e.k < HEAL) this.gun(e.k, e.x - Math.cos(a) * .4, y + .1, e.z - Math.sin(a) * .4, a, 1.4); else if (e.k === HEAL) { sc.put('box', e.x, y, e.z, .66, .5, .5, WHITE, { b: .08, yaw: -a }); sc.put('box', e.x, y + .15, e.z, .12, .38, .53, RED, { b: .01, yaw: -a }); sc.put('box', e.x, y + .19, e.z, .4, .12, .53, RED, { b: .01, yaw: -a }); } else { sc.put('hex', e.x, y, e.z, .72, .5, .72, SKY, { b: .08, yaw: -a }); sc.put('ball', e.x, y + .3, e.z, .36, .36, .36, tint(SKY, .6), { b: 0 }); }
  }
  chute(x, y, z, col, s = 1) { const { sc } = this; for (const k of [-1, 1]) for (const q of [-1, 1]) sc.put('box', x + k * .5 * s, y + 1 * s, z + q * .5 * s, .05, 1.2 * s, .05, stone(), { b: 0 }); sc.put('ball', x, y + 1.7 * s, z, 2.7 * s, 1.5 * s, 2.7 * s, col, { b: 0 }); sc.put('ball', x, y + 1.86 * s, z, 1.5 * s, 1.44 * s, 2.72 * s, tint(col, .5), { b: 0 }); }
  scenery(w, t, my) {
    const { sc } = this; for (const e of this.W.walls) {
      if (!this.seen(e.x, e.z, 3)) continue; if (e.kind === 'house') { const c = tint(rgb(COL[e.c]), T.dark ? -.12 : .1); sc.put('box', e.x, 0, e.z, e.w, e.y, e.h, tint(stone(), T.dark ? .12 : .6), { b: .08 }); sc.put('box', e.x, 0, e.z, e.w + .06, .34, e.h + .06, stone(), { b: .04 }); sc.put('roof', e.x, e.y, e.z, e.w + .4, 1.1, e.h + .4, c, { b: .05 }); sc.put('box', e.x, .1, e.z + e.h / 2, .7, 1.1, .1, WOOD, { b: .03 }); for (const k of [-1, 1]) sc.put('box', e.x + k * e.w * .32, .75, e.z + e.h / 2, .5, .5, .08, SKY, { b: .02 }); }
      else if (e.kind === 'rock') { const c = tint(stone(), T.dark ? .05 : -.12); sc.put('bead', e.x, -.2, e.z, e.r * 2.1, e.y + .2, e.r * 2, c, { b: 0, yaw: e.x }); sc.put('bead', e.x + e.r * .5, -.1, e.z + e.r * .35, e.r * 1.1, e.y * .6, e.r * 1.1, tint(c, .14), { b: 0, yaw: e.z }); }
      else { const k = e.big, a = my && Math.hypot(my.x - e.x, my.z + 1.2 - e.z) < 2.2 ? .5 : 1; sc.put('cyl', e.x, 0, e.z, .5, 1.5 * k, .5, WOOD, { b: .05 }); sc.put('cone', e.x, 1 * k, e.z, 2.3 * k, 1.7 * k, 2.3 * k, tint(this.leaf, -.14), { b: 0, a }); sc.put('cone', e.x, 1.9 * k, e.z, 1.7 * k, 1.6 * k, 1.7 * k, tint(this.leaf, .05), { b: 0, a }); }
    }
    for (const e of this.W.bush) if (this.seen(e.x, e.z, 2)) { const a = my && Math.hypot(my.x - e.x, my.z - e.z) < e.r + .2 ? .45 : 1; for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + e.x, k = i % 2 ? .95 : 1.15; sc.put('ball', e.x + Math.cos(q) * e.r * .55, -.15, e.z + Math.sin(q) * e.r * .55, e.r * k, e.r * .95 * k, e.r * k, tint(this.leaf, i % 3 * .1 - .06), { b: 0, a }); } sc.put('ball', e.x, 0, e.z, e.r * 1.2, e.r * 1.25, e.r * 1.2, tint(this.leaf, .12), { b: 0, a }); }
  }
  draw(c, dt, t) {
    if (this.demo && t - (this.was ?? 0) > .3) { this.W.shots = []; for (const b of this.W.l) b.birth = -9; } this.was = t; // la vignette saute dans le temps
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), my = this.me; this.shoot(w.x, w.z, w.w === 3 ? 16 : 13.4, dt); const on = W.l, [ZX, ZZ, ZR] = W.zone(Math.max(0, t)), sea = T.dark ? tint(SKY, -.5) : SKY; sc.put('tube', 0, -.3, 0, this.R * 2 + 5, .1, this.R * 2 + 5, sea, { b: 0 }); this.scenery(w, t, my?.on ? my : null);
    if (ZR < W.R + .5) { const n = Math.round(ZR * 5), col = rgb(COL[6]); for (let i = 0; i < n; i++) { const a = i / n * TAU + now / 9000, x = ZX + Math.cos(a) * ZR, z = ZZ + Math.sin(a) * ZR; if (this.seen(x, z, 1)) { sc.put('box', x, 0, z, .12, .5 + (i % 3) * .25, TAU * ZR / n * .55, tint(col, .15), { yaw: -a, b: .02, pat: 5 }); } } sc.put('rim', ZX, 0, ZZ, ZR * 2, 1.7, ZR * 2, col, { b: 0, a: .3 }); }
    for (const e of this.it.values()) if (this.seen(e.x, e.z)) this.thing(e, now);
    this.box = this.box.filter(e => t < e.at); for (const e of this.box) { const u = clamp((e.at - t) / 4, 0, 1), y = u * 15; sc.put('cyl', e.x, .01, e.z, 2.2, .05, 2.2, rgb(COL[7]), { b: .01, a: .6 }); sc.put('box', e.x, y, e.z, 1.2, 1, 1.2, rgb(COL[7]), { b: .08 }); sc.put('box', e.x, y + .4, e.z, 1.24, .2, 1.24, WHITE, { b: .02 }); this.chute(e.x, y + .4, e.z, rgb(COL[7]), 1.1); }
    for (const s of W.shots) { if (!this.seen(s.x, s.z)) continue; const col = s.by >= WILD ? tint(stone(), -.1) : this.col(s.by), G = GUN[s.w]; if (s.w === 4) { sc.put('box', s.x, .5, s.z, .62, .26, .26, INK, { yaw: -s.a, b: .08 }); this.boom(s.x - Math.cos(s.a) * .4, .6, s.z - Math.sin(s.a) * .4, stone(), 1, 1, .2); } else sc.put('box', s.x, .58, s.z, G.v > 20 ? 1.5 : .5, .13, .13, tint(col, .2), { yaw: -s.a, b: .04, pat: 5 }); }
    // Le bombardier : son ombre, les cibles au sol, puis les bombes
    this.raids = this.raids.filter(e => t < e[3] + 4.4); for (const e of this.raids) { const [x, z, a, t0] = e, u = (t - t0 - 1.35) / .16 - (BOMBS - 1) / 2, px = x + Math.cos(a) * u * STEP, pz = z + Math.sin(a) * u * STEP, put = craft(sc, px, 5.2, pz, a, 2.1), M = rgb(COL[1]); put('box', 0, 0, 0, 2.6, .5, .5, M, { b: .18 }); put('box', .25, .12, 0, .8, .14, 3.4, tint(M, .2), { b: .05 }); put('box', -1.15, .12, 0, .4, .12, 1.2, tint(M, .2), { b: .04 }); put('box', -1.2, .3, 0, .4, .55, .12, M, { b: .04 }); put('ball', .75, .32, 0, .6, .36, .4, SKY, { b: 0 }); put('box', 1.36, .1, 0, .08, 1.2 * Math.abs(Math.sin(now / 30)) + .1, .12, INK, { b: .02 });
      for (let i = 0; i < BOMBS; i++) { const [X, Z, at] = bombOf(e, i); if (!this.seen(X, Z, 3)) continue; if (t < at) { const q = clamp((t - t0) / .4, 0, 1), k = clamp((at - t) / .45, 0, 1); sc.put('cyl', X, .02, Z, BLAST * 2 * q, .03, BLAST * 2 * q, RED, { b: 0, a: .22 }); sc.put('rim', X, .02, Z, BLAST * 2 * q, .06, BLAST * 2 * q, RED, { b: 0, pat: 5 }); if (k < 1) { sc.put('ball', X, k * 5, Z, .5, .8, .5, INK, { b: 0 }); } } else if (!(e[4]?.has(i))) { (e[4] ??= new Set()).add(i); this.blasts.push({ x: X, z: Z, t: now }); this.boom(X, .4, Z, rgb(COL[7]), 12, 8, .34); const v = this.far(X, Z); if (v > .1) { g.sfx('boom', { vol: v * .6 }); g.fx.shake(v * 7); } } } }
    this.blasts = this.blasts.filter(e => now - e.t < 380); for (const e of this.blasts) { const u = (now - e.t) / 380, q = 4.8 * (1 - (1 - u) ** 3); sc.put('rim', e.x, .05, e.z, q, .3, q, rgb(COL[7]), { b: 0, a: 1 - u }); }
    const bars = []; for (const b of on) {
      if (!this.spy(b)) continue; const col = this.col(b.id), age = b.birth !== undefined ? W.t - b.birth : 9, air = clamp(1 - age / 1.15, 0, 1), y = air ** 1.6 * 9, hot = b.hot > 0, roll = hot ? (1 - b.hot / .38) * TAU : 0, a = !hot && (b.loud ?? 0) > W.t - .3 && b.look !== undefined ? b.look : b.dir, dim = (my?.on && b === my && W.leafy(b) ? .55 : 1) * this.dim(b), ouch = now - (b.ouch ?? -999) < 90; if (!this.seen(b.x, b.z, 2)) continue;
      if (hot) { sc.put('box', b.x, .1 + Math.sin(roll / 2) * .5, b.z, .95, .95, .95, col, { b: .2, q: [Math.sin(roll / 2) * Math.sin(b.dir), 0, -Math.sin(roll / 2) * Math.cos(b.dir), Math.cos(roll / 2)] }); } else { hero(sc, b.x, y, b.z, a, ouch ? tint(col, .6) : pale(b, col), { s: 1.14, run: Math.hypot(b.vx, b.vz) / 5.5, t: W.t + b.id, dim }); const k = b === my ? clamp((now - (b.kick ?? 0)) / 110, 0, 1) : 1; this.gun(b.w ?? 0, b.x + Math.cos(a) * (.46 + k * .1) - Math.sin(a) * .48, y + .46, b.z + Math.sin(a) * (.46 + k * .1) + Math.cos(a) * .48, a, 1.2, dim); if (b.sh > 0) sc.put('cyl', b.x, y + .02, b.z, 1.6, .06, 1.6, SKY, { b: 0, a: .7 }); } if (air > 0) this.chute(b.x, y + .5, b.z, col); if (b.id < WILD) this.name(b.id, b.x, 2 + y, b.z); if (!air) bars.push(b);
    }
    this.gone = this.gone.filter(b => now - b.t < 460); for (const b of this.gone) { const u = (now - b.t) / 460; if (!b.bye) { b.bye = true; this.boom(b.x, .5, b.z, b.id >= WILD ? stone() : this.col(b.id), 14, 6, .3); } sc.put('box', b.x, u * 1.6, b.z, 1 - u, 1 - u, 1 - u, this.col(b.id), { b: .1, yaw: u * 9 }); }
    this.shards(dt); this.th.icon = 'loop'; const live = g.ids.filter(i => !g.outs.includes(i) && !W.b.get(i)?.rev).length; if (!this.demo) g.side = g.ids.length > 1 ? `Encore ${live}` : ''; const out = my?.on && t > 0 && Math.hypot(my.x - ZX, my.z - ZZ) > ZR; this.end(c, my?.on ? [[g.id, my.x, my.z, 4]] : [], (x, y, r) => { const k = r / this.R0; c.fillStyle = COL[6]; c.globalAlpha = .3; c.beginPath(); c.arc(x, y, r, 0, 7); c.arc(x + ZX * k, y + ZZ * k, Math.min(r, ZR * k), 0, 7, true); c.fill('evenodd'); c.globalAlpha = 1; c.fillStyle = COL[7]; for (const e of this.box) { c.beginPath(); c.arc(x + e.x * k, y + e.z * k, 4, 0, 7); c.fill(); } }); if (this.demo) return; this.S.top(c, t);
    for (const b of bars) { const p = sc.spot(b.x, 0, b.z + 1), W0 = b === my ? 54 : 36, h = b === my ? 7 : 5, x = p.x - W0 / 2, y = p.y; if (y < g.area.y + 6) continue; c.fillStyle = T.bg; c.beginPath(); c.roundRect(x - 1.500, y - 1.500, W0 + 3, h + 3 + (b.sh > 0 ? 5 : 0), 4); c.fill(); c.fillStyle = T.line; c.beginPath(); c.roundRect(x, y, W0, h, 3); c.fill(); c.fillStyle = b.id >= WILD ? COL[8] : b.hp < 35 && b === my && now % 400 < 200 ? COL[1] : g.color(b.id); c.beginPath(); c.roundRect(x, y, Math.max(3, W0 * b.hp / LIFE), h, 3); c.fill(); if (b.sh > 0) { c.fillStyle = COL[5]; c.beginPath(); c.roundRect(x, y + h + 1.500, Math.max(3, W0 * b.sh / MAX), 3.500, 1.700); c.fill(); } }
    if (out) { c.fillStyle = `rgba(106,81,150,${.16 + Math.sin(now / 160) * .05})`; c.fillRect(0, 0, g.W, g.H); text(c, 'Reviens dans le cercle', g.W / 2, g.area.y + g.area.h * .2, 23, T.ink, { w: 800 }); const a = Math.atan2(ZZ - my.z, ZX - my.x), p = sc.spot(my.x, .3, my.z), x = p.x + Math.cos(a) * 78, y = p.y + Math.sin(a) * 66; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = COL[6]; c.beginPath(); c.moveTo(18, 0); c.lineTo(-9, -14); c.lineTo(-9, 14); c.closePath(); c.fill(); c.restore(); if (this.quiet('alarm', 900)) g.sfx('warn', { vol: .3 }); }
  }
}
