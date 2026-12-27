// Les fantômes : un labyrinthe plein de pastilles, des fantômes qui rôdent, et une grosse pastille qui renverse la chasse.
import { rng, mix, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { o as O, p as P } from '../core/art.js';
import { World, Ring, pilot, reel, hero, craft, kinds, turn, tint, TAU, T, COL, clamp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { edge } from './cogne.js';
import { fair, ear, Show, pale } from './tumulte.js';

/** Les moments : des fruits partout, un géant qui suit le meneur, la force au dernier, des pastilles d'or. */
const EVENTS = { fruits: ['Pluie de fruits', 1, 14], geant: ['Le fantôme géant', 6, 17], revanche: ['La force au dernier', 5, 9], or: ['Pastilles d\'or', 3, 11] }, TITAN = 99, CHILL = 3.6;
const Z = 1.6, POWER = 6.5, NAP = 3.2, SPOOK = 90, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], WHITE = [1, 1, 1], INK = [.09, .095, .115], PINK = rgb('#E8786B');
const quant = a => ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
/** Le labyrinthe : une moitié tirée au sort sans cul-de-sac, l'autre en miroir. */
export const plan = (seed, n) => {
  const N = n < 3 ? 13 : n < 5 ? 15 : 17, m = (N + 1) / 2, H = (N - 1) / 2, half = Math.ceil(m / 2), r = rng(mix(seed, 6500)), g = new Uint8Array(N * N).fill(1), id = (x, y) => y * N + x, open = (x, y) => { g[id(x, y)] = g[id(N - 1 - x, y)] = 0; };
  const near = (x, y) => DIRS.map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < half && b < m), exits = (x, y) => DIRS.filter(([a, b]) => { const u = 2 * x + a, v = 2 * y + b; return u >= 0 && v >= 0 && u < N && v < N && !g[id(u, v)]; }).length;
  const seen = new Set(), pile = [[r.int(half), r.int(m)]]; seen.add(pile[0].join()); open(pile[0][0] * 2, pile[0][1] * 2); while (pile.length) { const [x, y] = pile.at(-1), l = near(x, y).filter(e => !seen.has(e.join())); if (!l.length) { pile.pop(); continue; } const e = r.pick(l); seen.add(e.join()); open(x + e[0], y + e[1]); open(e[0] * 2, e[1] * 2); pile.push(e); }
  if (m % 2 === 0) for (const y of r.shuffle([...Array(m).keys()]).slice(0, 3)) g[id(H, y * 2)] = 0; for (let x = 0; x < half; x++) for (let y = 0; y < m; y++) { const shut = near(x, y).filter(e => g[id(x + e[0], y + e[1])]); if (exits(x, y) < 2 && shut.length || shut.length && r() < .13) { const e = r.pick(shut); open(x + e[0], y + e[1]); } }
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) g[id(H + a, H + b)] = 0;
  const pos = i => [(i % N - H) * Z, ((i / N | 0) - H) * Z], cell = (x, z) => { const a = Math.round(x / Z + H), b = Math.round(z / Z + H); return a < 0 || b < 0 || a >= N || b >= N ? -1 : b * N + a; }, step = (i, d) => { const x = i % N + DIRS[d][0], y = (i / N | 0) + DIRS[d][1]; return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; }, wall = (i, d) => { const c = step(i, d); return c < 0 || g[c] === 1; };
  const at = (x, z) => { const c = cell(x, z); if (c >= 0 && !g[c]) return c; let best = id(H, H), top = 1e9; for (let i = 0; i < N * N; i++) { if (g[i]) continue; const [u, v] = pos(i), q = (u - x) ** 2 + (v - z) ** 2; if (q < top) { top = q; best = i; } } return best; }, gap = (a, b) => Math.abs(a % N - b % N) + Math.abs((a / N | 0) - (b / N | 0));
  const nodes = []; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) nodes.push(id(x * 2, y * 2)); const homes = []; for (let i = 0; i < n; i++) { const a = Math.PI / 2 + i * TAU / n, x = H + clamp(Math.cos(a) * 1.3, -1, 1) * H, y = H + clamp(Math.sin(a) * 1.3, -1, 1) * H; homes.push(nodes.filter(c => !homes.includes(c)).sort((a, b) => Math.hypot(a % N - x, (a / N | 0) - y) - Math.hypot(b % N - x, (b / N | 0) - y))[0]); }
  const mid = id(H, H), big = []; for (const c of r.shuffle(nodes.filter(c => c % N < H))) { if (big.length >= (n < 5 ? 4 : 6)) break; const o = (c / N | 0) * N + N - 1 - c % N; if (gap(c, mid) > 3 && [...homes, ...big].every(e => gap(e, c) > 3 && gap(e, o) > 3)) big.push(c, o); }
  const dots = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) if (!g[i] && !homes.includes(i) && Math.max(Math.abs(i % N - H), Math.abs((i / N | 0) - H)) > 1) dots[i] = 1; for (const c of big) dots[c] = 2;
  /** Murs en longues barres : une par suite de cases, dans un sens puis dans l'autre. */
  const bars = []; for (const flip of [0, 1]) for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const w = (u, v) => u >= 0 && u < N && g[flip ? id(v, u) : id(u, v)] === 1; if (!w(a, b) || w(a - 1, b)) continue; let l = 1; while (w(a + l, b)) l++; if (l < 2 && (flip || [[0, 1], [0, -1]].some(([, d]) => b + d >= 0 && b + d < N && w(a, b + d)))) continue; const c = (a + (l - 1) / 2 - H) * Z, e = (b - H) * Z; bars.push(flip ? [e, c, 0, l] : [c, e, l, 0]); }
  return { N, H, g, pos, cell, step, wall, at, gap, homes, mid, big, dots, bars };
};
/** On roule sur des rails : la direction demandée attend le prochain croisement. */
const world = (seed, n, k) => {
  const F = plan(seed, n), W = new World({ R: 60, fix: true, v: 5.5 * k.fast, bump: 0, moods: ['nuit', 'vite'] }); W.F = F; W.fury = 1; W.pace = b => W.v * (b.zip > W.t ? 1.35 : 1) * (b.id >= SPOOK ? b.st === 2 || W.ice > W.t ? 0 : b.st === 1 ? .52 : (b.id === TITAN ? .7 : .84) * W.fury : b.st ? 1.14 : 1);
  const holes = [...F.g.keys()].filter(i => !F.g[i]); W.spot = r => F.pos(holes[Math.floor(r() * holes.length)]);
  W.drive = (b, dt) => {
    if (b.a !== null && b.a !== undefined) b.want = quant(b.a); b.h ??= -1; b.want ??= -1; const x0 = b.x, z0 = b.z; let x = x0, z = z0, left = W.pace(b) * dt;
    for (let n = 0; n < 8 && left > 1e-5; n++) {
      const i = F.at(x, z), [cx, cz] = F.pos(i); if (b.h >= 0 && b.want === (b.h + 2) % 4) b.h = b.want; if (b.h < 0) { if (b.want < 0 || F.wall(i, b.want)) break; b.h = b.want; } const d = DIRS[b.h], on = (x - cx) * d[0] + (z - cz) * d[1];
      if (b.want >= 0 && b.want !== b.h && on > -1e-4 && on < Z * .36 && !F.wall(i, b.want)) { b.h = b.want; continue; } if (on < -1e-4) { const m = Math.min(left, -on); x += d[0] * m; z += d[1] * m; left -= m; continue; }
      if (F.wall(i, b.h)) { if (d[0]) x = cx; else z = cz; b.h = -1; if (b.want >= 0 && F.wall(i, b.want)) break; continue; } const m = Math.min(left, Z / 2 - on + .01); x += d[0] * m; z += d[1] * m; left -= m;
    }
    const [cx, cz] = F.pos(F.at(x, z)), k = Math.exp(-dt * 18); if (b.h < 0 || !DIRS[b.h][0]) x = cx + (x - cx) * k; if (b.h < 0 || DIRS[b.h][0]) z = cz + (z - cz) * k; b.vx = (x - x0) / dt; b.vz = (z - z0) / dt; if (b.h >= 0) b.dir += turn(b.dir, b.h * Math.PI / 2) * Math.min(1, dt * 15);
  }; return W;
};
const base = {
  id: 'fantomes', name: 'Les fantômes', arena: true, referee: true, cat: 'arenes', how: 'Glisse dans une direction, ton bloc tourne au prochain croisement et continue tout seul. Une pastille vaut un point, un fruit huit. La grosse pastille te rend fort six secondes : les fantômes pâlissent, cinq points chacun, et les autres joueurs aussi se mangent, le double pour le meneur, qui porte la couronne. Le labyrinthe change à chaque partie, et deux moments sont annoncés : une pluie de fruits, un fantôme géant qui suit le meneur et vaut quinze points, la force donnée au dernier, ou des pastilles d\'or. Le gel arrête tous les fantômes. À la fin, tout compte double.',
  art: P('M3 21V11A9 9 0 0 1 21 11V21L18 18.600L15 21L12 18.600L9 21L6 18.600Z', 'V') + O(8.6, 10.5, 2.7, 'W') + O(15.4, 10.5, 2.7, 'W') + O(9.5, 11, 1.3, 'B') + O(16.3, 11, 1.3, 'B'),
  server(s, k) {
    const n = s.ids.length, W = world(s.seed, n, k), F = W.F, dots = F.dots.slice(), back = [], G = n < 3 ? 2 : n < 5 ? 3 : 4, basket = new Set(); let fruit = -1, ripe = 9, more = k.one ? 24 : 1e9, count = 0; const strong = b => b.pw > W.t, men = () => W.l.filter(b => b.id < SPOOK), spooks = () => W.l.filter(b => b.id >= SPOOK), far = (c, l) => Math.min(99, ...l.map(b => F.gap(c, F.at(b.x, b.z))));
    /** À chaque case, un fantôme choisit : fuir le plus fort, errer un moment, ou couper la route de sa proie. */
    const steer = b => {
      const c = F.at(b.x, b.z); if (c === b.c && b.h >= 0) return; b.c = c; const all = [0, 1, 2, 3].filter(d => !F.wall(c, d)), l = all.filter(d => b.h < 0 || d !== (b.h + 2) % 4), go = l.length ? l : all, [x, z] = [b.x, b.z], P = men().filter(o => o.safe < W.t); let goal = null, sign = 1;
      if (b.st === 1) { const o = P.filter(strong).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; if (o) { goal = [o.x, o.z]; sign = -1; } }
      else if ((W.t + b.id * 3) % 19 > 4.5 && P.length) { const kin = b.id % 4, taken = spooks().filter(o => o !== b).map(o => o.prey), o = P.sort((p, q) => Math.hypot(p.x - x, p.z - z) + (taken.includes(p.id) ? 9 : 0) - Math.hypot(q.x - x, q.z - z) - (taken.includes(q.id) ? 9 : 0))[0]; b.prey = o.id; const u = kin === 1 ? 4 * Z : kin === 3 ? 2 * Z : 0, d = DIRS[o.h] ?? [0, 0]; goal = [o.x + d[0] * u, o.z + d[1] * u]; const K = b.id === TITAN ? W.b.get(pot.king()) : null; if (K?.on) goal = [K.x, K.z]; }
      if (!goal || s.rng() < .08) { b.want = s.rng.pick(go); return; } let top = 1e9; for (const d of go) { const [X, Y] = F.pos(F.step(c, d)), q = sign * Math.hypot(X - goal[0], Y - goal[1]) + s.rng() * .2; if (q < top) { top = q; b.want = d; } }
    };
    const pot = fair(s, k, W, {
      ev: EVENTS, gifts: ['bulle', 'gel', 'eclair'], gap: 9, min: 20, take(b, q) { if (q === 'gel') W.ice = W.t + CHILL; },
      start(e) {
        if (e === 'fruits') { const l = []; for (const c of s.rng.shuffle([...F.g.keys()].filter(i => !F.g[i] && !(i % 2)))) { if (l.length >= 6 + n) break; if (l.every(o => F.gap(o, c) > 2) && far(c, men()) > 1) l.push(c); } for (const c of l) basket.add(c); s.all({ fr: l }); }
        else if (e === 'geant') J.birth(TITAN, true);
        else if (e === 'revanche') { const b = pot.last(); if (b) { b.pw = W.t + 8.5; b.st = 1; b.safe = 0; s.all({ rg: b.id }); } }
      },
      stop(e) { if (e === 'fruits') { basket.clear(); s.all({ fr: [] }); } if (e === 'geant' && W.b.has(TITAN)) { W.b.delete(TITAN); s.all({ ti: 0 }); } },
    });
    const J = pot.judge({
      seat: (id, i) => F.pos(id >= SPOOK ? F.mid : F.homes[i]), spot() { const l = W.l, ok = [...F.g.keys()].filter(i => !F.g[i]); let best = F.mid, top = -1; for (const c of ok) { const q = Math.min(9, far(c, l)) + s.rng() * 2; if (q > top) { top = q; best = c; } } return F.pos(best); },
      fresh: b => ({ r: .56, ghost: true, h: -1, want: b.id >= SPOOK ? b.id % 4 : -1, st: b.id >= SPOOK ? 2 : 0, pw: 0, nap: W.t + (b.id === TITAN ? 1.2 : 1 + (b.id - SPOOK) * 1.2), c: -1 }), more: b => [b.h ?? -1, b.want ?? -1, b.st], init() { for (let i = 0; i < G; i++) J.birth(SPOOK + count++, true); },
      dead(id, by) { if (by !== null && by !== id) s.all({ kp: [by, pot.pay(by, 6, id)] }); },
      tick(t) {
        const now = W.t; if (k.one) W.fury = 1 + Math.min(.32, Math.max(0, t) * .0035); if (t > more && count < 7) { more = t + 22; J.birth(SPOOK + count++, true); }
        const P = men(), S = spooks(), power = P.filter(strong); for (const b of P) b.st = strong(b) ? 1 : 0;
        for (const b of S) { if (b.st === 2) { if (now < b.nap) continue; b.st = 0; b.c = -1; } const was = b.st; b.st = power.some(o => Math.hypot(o.x - b.x, o.z - b.z) < 9) ? 1 : 0; if (b.st && !was && b.h >= 0) { b.want = (b.h + 2) % 4; b.c = F.at(b.x, b.z); } steer(b); }
        for (const b of P) {
          const c = F.at(b.x, b.z), [x, z] = F.pos(c); if (Math.hypot(b.x - x, b.z - z) < .62) { if (dots[c]) { const v = dots[c]; dots[c] = 0; back.push([now + (v === 2 ? 17 : 14) / k.fast, c, v]); pot.pay(b.id, (v === 2 ? 3 : 1) * (W.now === 'or' ? 2 : 1)); if (v === 2) { b.pw = now + POWER; b.st = 1; } s.all({ u: c, w: b.id, v }); } if (c === fruit) { fruit = -1; ripe = t + 8; s.all({ f: -1, w: b.id, p: pot.pay(b.id, 8) }); } if (basket.delete(c)) s.all({ fe: c, w: b.id, p: pot.pay(b.id, 4) }); }
          if (b.safe > now) continue; for (const o of S) { const huge = o.id === TITAN; if (o.st === 2 || !W.b.has(o.id) || W.ice > now || Math.hypot(o.x - b.x, o.z - b.z) > (huge ? 1.35 : .95)) continue; if (o.st === 1) { if (!strong(b)) continue; const pp = pot.pay(b.id, huge ? 15 : 5); s.all({ e: o.id, w: b.id, p: [r2(o.x), r2(o.z)], pp }); if (huge) { W.b.delete(TITAN); continue; } const [X, Y] = F.pos(F.mid); Object.assign(o, { x: X, z: Y, st: 2, nap: now + NAP, h: -1, c: -1 }); } else if (b.on && !(b.safe > now) && !pot.save(b)) J.kill(b.id, null); }
          if (b.on && strong(b)) for (const o of P) if (o !== b && o.on && !strong(o) && o.safe < now && Math.hypot(o.x - b.x, o.z - b.z) < 1 && !pot.save(o)) J.kill(o.id, b.id);
        }
        const grown = []; for (let i = back.length; i--;) { const [u, c, v] = back[i]; if (now < u || far(c, P) < 3) continue; back.splice(i, 1); dots[c] = v; grown.push(c, v); } if (grown.length) s.all({ n: grown });
        if (fruit < 0 && t > ripe) { const l = [...F.g.keys()].filter(i => !F.g[i] && !(i % 2) && far(i, P) > 3); if (l.length) { fruit = s.rng.pick(l); s.all({ f: fruit }); } }
      },
    }); return J;
  },
  client: (g, k) => new Dedale(g, k),
  bot(b, k) {
    const W = world(b.seed, b.ids.length, k), E = ear(W, EVENTS, b), basket = new Set(), F = W.F, dots = F.dots.slice(); let fruit = -1, brave = 0;
    return pilot(b, k, W, (me, l, t) => {
      const at = F.at(me.x, me.z), hunt = me.st === 1, bad = l.filter(o => o.id >= SPOOK ? o.st === 0 : o.st === 1 && !hunt), prey = hunt ? new Set(l.filter(o => o.id >= SPOOK ? o.st === 1 : o.st !== 1).map(o => F.at(o.x, o.z))) : null, risk = new Map(); if (b.rng() < (1 - b.level) * .05) brave = t + .8;
      if (t > brave) for (const o of bad) { let ring = [F.at(o.x, o.z)]; risk.set(ring[0], 0); for (let d = 1; d <= 3; d++) { const next = []; for (const c of ring) for (let q = 0; q < 4; q++) { const e = F.wall(c, q) ? -1 : F.step(c, q); if (e >= 0 && !(risk.get(e) <= d)) { risk.set(e, d); next.push(e); } } ring = next; } }
      const gifts = new Set([...E.G.values()].map(e => F.at(e.x, e.z))), order = me.h >= 0 ? [me.h, (me.h + 1) % 4, (me.h + 3) % 4, (me.h + 2) % 4] : [0, 1, 2, 3], from = new Map([[at, -1]]), q = [at], tight = (risk.get(at) ?? 9) < 4; let best = -1, top = -1e9; for (let i = 0; i < q.length && i < 150; i++) { const c = q[i], [d, f] = c === at ? [0, -1] : from.get(c); if (c !== at) { const v = (prey?.has(c) ? 9 : 0) + (dots[c] === 2 ? tight ? 14 : 4 : dots[c] ? 1.5 : 0) + (c === fruit ? 9 : 0) + (basket.has(c) ? 5 : 0) + (gifts.has(c) ? 5 : 0); if (v) { const s = v - d * .9; if (s > top) { top = s; best = f; } } } for (const e of order) { if (F.wall(c, e)) continue; const n = F.step(c, e); if (from.has(n) || (risk.get(n) ?? 9) <= (d < 2 ? 2 : 1)) continue; from.set(n, [d + 1, f < 0 ? e : f]); q.push(n); } }
      if (best < 0) { let far = -1; for (const e of order) { if (F.wall(at, e)) continue; const v = (risk.get(F.step(at, e)) ?? 9); if (v > far) { far = v; best = e; } } } return best < 0 ? null : [best * Math.PI / 2, false];
    }, { raw: true, pace: .06 + (1 - b.level) * .1, more(o, m) { o.h = m[0]; o.st = m[2]; }, on(d) { E.hear(d); if (d.fr) { basket.clear(); for (const c of d.fr) basket.add(c); } if (d.fe !== undefined) basket.delete(d.fe); if (d.ti === 0 || d.e === TITAN) W.b.delete(TITAN); if (d.u !== undefined) dots[d.u] = 0; if (d.n) for (let i = 0; i < d.n.length; i += 2) dots[d.n[i]] = d.n[i + 1]; if (d.f !== undefined) fruit = d.f; } });
  },
};
const r2 = v => Math.round(v * 100) / 100;
export const fantomes = kinds({ ...base, demo: reel(() => fantomes[0], { span: 11, seed: 9, secs: 9 }) }, ['Mange les pastilles, fuis les fantômes, et croque-les après la grosse pastille.', 'Trois vies. Les fantômes accélèrent, et il en arrive d\'autres. Sans vie, croque un joueur pour lui prendre la sienne.', 'Tout va plus vite, une minute seulement.']); fantomes[1].secs = 90;
const TONE = [2, 6, 5, 7, 4];
class Dedale extends Ring {
  constructor(g, k) { super(g, k, world(g.seed, g.ids.length, k)); const F = this.W.F; this.pills = F.dots.slice(); this.seenAt = new Map(); this.ate = new Map(); this.fruit = -1; this.R = this.R0 = (F.H + 1) * Z * 1.2; this.tone = TONE[(g.seed >>> 3) % TONE.length]; this.beat = 0; this.th.hint = 'Glisse pour tourner'; this.S = new Show(this, EVENTS, k); this.basket = new Map(); }
  dim(b) { return super.dim(b) * (b.rev ? .72 : 1); }
  body() { return { r: .56, ghost: true, h: -1, want: -1, st: 0 }; }
  born(b) { this.S.born(b); b.h = b.want = -1; b.st = b.id >= SPOOK ? 2 : 0; if (b.id >= SPOOK) b.safe = 0; }
  more(b, [h, want, st]) { if (b.id >= SPOOK && st === 2 && b.st !== 2) { b.h = -1; } b.st = st; if (b.id !== this.g.id) { b.h = h; b.want = want; } }
  on(f, d) { const me = this.me; if (d.s && me?.on) { const o = d.s.find(e => e?.[0] === this.g.id && e.length > 5); if (o && Math.hypot(o[1] - me.x, o[2] - me.z) > 2) { me.x = o[1]; me.z = o[2]; me.h = o[7]; } } super.on(f, d); }
  hear(d, now) {
    const { g, W } = this, F = W.F, mine = d.w === g.id, H = g.area.y + g.area.h * .34; this.S.hear(d, now); if (d.gx?.[2] === 'gel') { W.ice = W.t + CHILL; g.sfx('done', { vol: .6 }); for (const b of W.l) if (b.id >= SPOOK) this.boom(b.x, .8, b.z, rgb(COL[5]), 8, 4, .2); }
    if (d.kp && d.kp[0] === g.id && d.kp[1]) { chord(3, 6, .9); g.gain(d.kp[1], g.W / 2, H, { size: 42 }); }
    if (d.fr) { this.basket.clear(); for (const [i, c] of d.fr.entries()) this.basket.set(c, now + i * 45); } if (d.fe !== undefined) { const [x, z] = F.pos(d.fe); this.basket.delete(d.fe); this.boom(x, .5, z, rgb(COL[1]), 8, 5, .22); if (mine) { g.gain(d.p, g.W / 2, H, { size: 34 }); chord(2, 3, .8); g.buzz('click'); } }
    if (d.rg !== undefined) { if (d.rg === g.id) { this.till = now + 8500; chord(1, 6, .9); g.buzz('heavy'); this.S.pop('Croque tout le monde', COL[5], 26); } else if (g.live()) this.S.pop(`${g.name(d.rg)} est fort`, g.color(d.rg), 24); } if (d.ti === 0 && W.b.has(TITAN)) { const b = W.b.get(TITAN); this.boom(b.x, 1, b.z, WHITE, 20, 7, .3); W.b.delete(TITAN); } if (d.u !== undefined) { const had = !this.ate.has(d.u); this.pills[d.u] = 0; this.ate.delete(d.u); if (mine) { if (d.v === 2) { chord(1, 5, .9); g.buzz('heavy'); g.fx.shake(5); this.till = now + POWER * 1000; } else if (had) this.crunch(); } else if (d.v === 2) { g.sfx('join', { vol: .5 }); const [x, z] = F.pos(d.u); this.boom(x, .4, z, rgb(COL[3]), 8, 5, .22); } }
    if (d.n) for (let i = 0; i < d.n.length; i += 2) { this.pills[d.n[i]] = d.n[i + 1]; this.seenAt.set(d.n[i], now); this.ate.delete(d.n[i]); }
    if (d.f !== undefined) { if (d.f < 0) { const [x, z] = F.pos(this.fruit); this.boom(x, .5, z, rgb(COL[1]), 10, 5, .24); if (mine) { g.gain(d.p, g.W / 2, H, { size: 42 }); chord(3, 6, .8); g.buzz('click'); } } else { this.ripe = now; g.sfx('drop', { vol: .4 }); } this.fruit = d.f; }
    if (d.e) { const [x, z] = d.p; this.boom(x, .6, z, rgb('#A9C4EE'), 18, 7, .32); if (mine) { g.gain(d.pp, g.W / 2, H, { size: d.e === TITAN ? 54 : 42 }); g.sfx('splash', { vol: .7, rate: 1.3 }); g.buzz('heavy'); chord(2, 5, .7); } else g.sfx('pop', { vol: .3 }); const o = W.b.get(d.e); if (d.e === TITAN) { W.b.delete(TITAN); g.fx.shake(9); } else if (o) { [o.x, o.z] = F.pos(F.mid); o.st = 2; o.h = -1; } }
  }
  crunch() { this.g.sfx('tick', { vol: .5, rate: this.beat++ % 2 ? 1.25 : .95 }); }
  fell(b, d) { this.gone.length = 0; this.boom(b.x, .5, b.z, this.col(b.id), 26, 7, .38); }
  /** Un fantôme : un dôme, une jupe qui ondule, deux yeux qui regardent où il va. */
  spook(b, now) {
    const { sc } = this, ice = this.W.ice > this.W.t, huge = b.id === TITAN, scared = b.st === 1 && !ice, nap = b.st === 2, late = scared && this.till && this.till - now < 1600 && now % 300 < 150, col = ice ? rgb(COL[5]) : nap ? rgb(T.dark ? '#5B6474' : '#C3C9D3') : scared ? late ? WHITE : rgb('#8FB2EC') : huge ? rgb(COL[6]) : rgb(T.dark ? '#E9ECF2' : '#2B303A'), a = nap ? .55 : 1, y = .16 + Math.sin(now / 210 + b.id * 2) * .07, put = craft(sc, b.x, y, b.z, b.dir, huge ? 2.3 : 1.22), o = { b: 0, a };
    put('cyl', 0, .1, 0, .98, .7, .98, col, o); put('ball', 0, .26, 0, .98, 1.08, .98, col, o); for (let i = 0; i < 7; i++) { const e = i / 7 * TAU + now / 900, u = .07 * Math.sin(now / 130 + i * 1.8); put('ball', Math.cos(e) * .33, -.06 + u, Math.sin(e) * .33, .34, .36, .34, col, o); }
    for (const d of [-.21, .21]) { put('ball', .3, .72, d, .42, scared ? .3 : .5, .38, scared ? PINK : T.dark && !nap ? INK : WHITE, o); if (!scared) put('ball', .45, .86, d * 1.02, .2, .26, .2, T.dark && !nap ? WHITE : INK, o); } if (!nap) sc.put('cyl', b.x, .012, b.z, huge ? 2 : 1.05, .02, huge ? 2 : 1.05, tint(rgb(T.bg), -.3), { b: 0, a: .35 });
  }
  draw(c, dt, t) {
    if (this.k.one) this.W.fury = 1 + Math.min(.32, Math.max(0, t) * .0035); this.run(dt, t); const w = this.view, { sc, W, g } = this, F = W.F, now = performance.now(), e = F.H * Z, lim = Math.max(0, e - 4.6); this.shoot(this.demo ? w.x : clamp(w.x, -lim, lim), this.demo ? w.z : clamp(w.z, -Math.max(0, e - 6), Math.max(0, e - 4.6)), 13, dt, 1.14); sc.l.rim.n = 0; sc.ground.R = 60; sc.ground.mode = 0; sc.ground.a = sc.ground.b = rgb(T.dark ? '#1C2027' : '#EEF0F3');
    const tone = rgb(COL[this.tone]), wall = T.dark ? tint(tone, -.35) : tint(tone, .28), cap = T.dark ? tint(tone, -.1) : tint(tone, .5), S = (F.N + .4) * Z;
    for (const [x, z, a, b] of F.bars) { const u = a ? a * Z - Z + .74 : .74, v = b ? b * Z - Z + .74 : .74; sc.put('box', x, 0, z, u, .62, v, wall, { b: .16 }); sc.put('box', x, .58, z, u - .3, .1, v - .3, cap, { b: .05 }); } for (const s of [-1, 1]) { const q = s * (F.H * Z + Z * .92); sc.put('box', q, 0, 0, .5, .7, S + .3, wall, { b: .14 }); sc.put('box', 0, 0, q, S + .3, .7, .5, wall, { b: .14 }); }
    const me = this.me; if (me?.on && !this.demo && t > 0) { const i = F.at(me.x, me.z), [x, z] = F.pos(i); if (this.pills[i] && !this.ate.has(i) && Math.hypot(me.x - x, me.z - z) < .62) { this.ate.set(i, now); if (this.pills[i] === 1) this.crunch(); } }
    this.S.floor(sc); const gold = W.now === 'or', dot = rgb(gold ? COL[3] : T.dark ? '#F0C75A' : '#D9971E'), fat = gold ? 1.55 + Math.sin(now / 160) * .15 : 1; for (let i = 0; i < F.N * F.N; i++) { const v = this.pills[i]; if (!v || this.ate.has(i) && now - this.ate.get(i) < 600) continue; const [x, z] = F.pos(i); if (!this.seen(x, z, .5)) continue; const u = ease.back(clamp((now - (this.seenAt.get(i) ?? 0)) / 260, 0, 1)); if (v === 1) sc.put('ball', x, .22, z, .3 * u * fat, .3 * u * fat, .3 * u * fat, dot, { b: 0, pat: gold ? 5 : 0 }); else { const q = (.82 + Math.sin(now / 190) * .09) * u; sc.put('ball', x, .1, z, q, q, q, rgb(COL[1]), { b: 0 }); sc.put('ball', x - .12, .1 + q * .62, z + .1, q * .3, q * .22, q * .3, tint(rgb(COL[1]), .55), { b: 0 }); } }
    for (const [c, t0] of this.fruit >= 0 ? [...this.basket, [this.fruit, this.ripe]] : this.basket) { const [x, z] = F.pos(c), u = ease.back(clamp((now - t0) / 320, 0, 1)), y = .12 + Math.abs(Math.sin(now / 260)) * .16, red = rgb('#D8443A'), stem = rgb('#7FA23A'); for (const d of [-.24, .24]) { sc.put('ball', x + d, y, z + d * .3, .56 * u, .56 * u, .56 * u, red, { b: 0 }); sc.put('box', x + d * .55, y + .5 * u, z, .07, .42 * u, .07, stem, { b: .02 }); } sc.put('ball', x + .16, y + .82 * u, z, .42 * u, .14 * u, .24 * u, stem, { b: 0 }); }
    for (const b of W.l) { if (!this.seen(b.x, b.z, 2)) continue; if (b.id >= SPOOK) { this.spook(b, now); continue; } const p = b.st === 1, end = p && b.id === g.id && this.till - now < 1600 && now % 300 < 150; if (p && !end) sc.put('cyl', b.x, .014, b.z, 1.9 + Math.sin(now / 90) * .12, .03, 1.9 + Math.sin(now / 90) * .12, rgb(COL[3]), { b: 0 }); this.S.worn(sc, b, 2.1); hero(sc, b.x, 0, b.z, b.dir, pale(b, this.col(b.id)), { s: p ? 1.28 : 1.06, run: Math.hypot(b.vx, b.vz) / 5, t: W.t + b.id, dim: this.dim(b) }); this.name(b.id, b.x, p ? 2.1 : 1.8, b.z); }
    this.shards(dt); this.end(c, W.l.filter(b => b.id < SPOOK).map(b => [b.id, b.x, b.z, 3.6]), (x, y, r) => { const q = r / this.R0; c.strokeStyle = COL[this.tone]; c.globalAlpha = .55; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); for (const [X, Y, a, b] of F.bars) { const u = Math.max(0, a - 1) * Z / 2, v = Math.max(0, b - 1) * Z / 2; c.moveTo(x + (X - u) * q, y + (Y - v) * q); c.lineTo(x + (X + u) * q + .01, y + (Y + v) * q); } c.stroke(); c.globalAlpha = 1; this.S.dots(c, x, y, r); c.fillStyle = COL[1]; for (const i of this.basket.keys()) { const [X, Y] = F.pos(i); c.beginPath(); c.arc(x + X * q, y + Y * q, 2, 0, 7); c.fill(); } for (const b of W.l) if (b.id >= SPOOK && b.st !== 2) { c.fillStyle = b.st ? '#8FB2EC' : b.id === TITAN ? COL[6] : T.ink; c.beginPath(); c.arc(x + b.x * q, y + b.z * q, b.id === TITAN ? 5 : 2.6, 0, 7); c.fill(); } });
    if (this.demo) return; this.S.top(c, t); const T9 = W.b.get(TITAN); if (T9 && me?.on && g.live()) edge(this, c, T9, COL[6], c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -1, 7, Math.PI, 0); c.lineTo(7, 8); c.lineTo(3.5, 5); c.lineTo(0, 8); c.lineTo(-3.5, 5); c.lineTo(-7, 8); c.fill(); });
    if (me?.st === 1 && this.till > now) { const A = g.area, u = (this.till - now) / POWER / 1000, L = Math.min(180, g.W * .42); c.fillStyle = T.line; c.beginPath(); c.roundRect(g.W / 2 - L / 2, A.y + 48, L, 7, 3.5); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.roundRect(g.W / 2 - L / 2, A.y + 48, Math.max(7, L * u), 7, 3.5); c.fill(); }
  }
}
