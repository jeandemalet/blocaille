import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { onColor, rrect } from '../core/theme.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, turn, tint, TAU, T, COL, SLOT, text, clamp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { rng, mix } from '../core/util.js';
import { solo, blocksOf, seatsOf, drawWall, fence, stone } from './cogne.js';

/* ---------- La chasse au dix ----------
 * Chacun porte un chiffre, les passants aussi. On attrape celui qui fait dix avec le sien, et entre joueurs c'est un duel. */
const SECS = 75, WR = .5, DAZE = .85, FELL = 1.3, STEAL = 3, RICH = 3, r2 = v => Math.round(v * 100) / 100, many = n => 9 + n * 3, WOOL = ['#A9B4C6', '#C4B5A5', '#9FB0A6', '#B8A9BC', '#C9BFA0'].map(rgb), GOLD = rgb('#E4AF33');
class Meadow extends World {
  pace(b) { return this.v; }
  drive(b, dt) { b.free = b.daze > this.t ? 2.8 : 0; super.drive(b, dt); }
  press(b) { if (!(b.daze > this.t)) super.press(b); }
}
const field = (seed, n) => { const R = 10.5 + n * .7; return new Meadow({ R, fix: true, v: 7.4, acc: 48, moods: ['glisse', 'vite', 'choc', 'eclair'], dash: 9, cool: 2.2, bump: .7, walls: blocksOf(seed, R, 2 + (n >> 1), seatsOf(n, R * .6), { min: 1.5, max: 2.4, mid: 2.6, pillar: .7, far: 2.6 }) }); };
/** La promenade d'un passant : des bouts droits tirés de la graine et de son numéro. Rien d'autre à envoyer que son départ. */
class Walk {
  constructor(W, seed, [k, n, t0, rich]) {
    Object.assign(this, { k, n, t0, rich: !!rich, dir: 0, go: 0, x: 0, z: 0 }); const r = rng(mix(seed, 7000 + k * 13)), v = rich ? 5.6 : 2.3 + r() * 1.5, free = (x, z) => Math.hypot(x, z) < W.R - 1 && W.walls.every(w => Math.hypot(x - w.x, z - w.z) > (w.r ?? Math.hypot(w.w, w.h) / 2) + .8); let x, z; do { const a = r() * TAU, d = Math.sqrt(r()) * (W.R - 1.4); x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!free(x, z));
    let t = t0 + .5, a = r() * TAU; this.l = [[t0, x, z, a, 0]]; while (t < SECS + 6) { let X, Z, c = 0; do { const u = a + r.range(-1.6, 1.6) * (1 + c * .2), d = r.range(2.5, 7) / (1 + c * .08); X = x + Math.cos(u) * d; Z = z + Math.sin(u) * d; } while (++c < 40 && !(free(X, Z) && W.clear(x, z, X, Z, .7))); if (c >= 40) { t += 1; a += 1; this.l.push([t, x, z, a, 0]); continue; } a = Math.atan2(Z - z, X - x); this.l.push([t, x, z, a, 1]); t += Math.hypot(X - x, Z - z) / v; x = X; z = Z; if (!rich && r() < .35) { this.l.push([t, x, z, a, 0]); t += r.range(.3, 1.3); } }
    this.l.push([t + 99, x, z, a, 0]); this.i = 0; this.at(t0);
  }
  at(t) { const l = this.l; if (l[this.i][0] > t) this.i = 0; while (this.i < l.length - 2 && l[this.i + 1][0] <= t) this.i++; const a = l[this.i], b = l[this.i + 1], u = a[4] ? clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1) : 0; this.x = a[1] + (b[1] - a[1]) * u; this.z = a[2] + (b[2] - a[2]) * u; this.go = a[4]; this.to = a[3]; return this; }
}
export const chasse = solo({
  id: 'chasse', name: 'La chasse au dix', cat: 'calcul', secs: SECS, rule: 'Tu portes un chiffre. Cours attraper celui qui fait dix avec le tien.',
  how: 'Un bon passant vaut un point et te donne un nouveau chiffre ; un passant doré en vaut trois. Te cogner au mauvais t\'étourdit. Un joueur dont le chiffre fait dix avec le tien est une proie, et toi la sienne : le premier qui fonce sur l\'autre lui prend trois points. L\'éclair donne un élan.',
  art: Q(1.500, 3, 9.500, 'B', 2.600) + Q(13, 11.500, 9.500, 'Y', 2.600) + L('M4.500 5.500H8L5.800 10.500', 'W', 1.700) + L('M16 14H19.300L18 16.200C20 16.300 20.200 19 17.800 19C16.900 19 16.300 18.700 16 18.200', 'K', 1.600) + L('M14 7.500H20M17 4.500V10.500', 'K', 1.900), demo: reel(() => chasse, { n: 3, span: 9, seed: 7, from: 1.4, secs: 8 }),
  server(s, k) {
    const W = field(s.seed, s.ids.length), M = many(s.ids.length), F = new Map(); let key = 0, look = 0, gold = 14; const num = o => { let n; do n = 1 + s.rng.int(9); while (n === o); return n; };
    const need = () => W.l.map(b => 10 - b.n).filter(n => ![...F.values()].some(f => f.n === n)), come = (n, rich = 0) => { const a = [key++, n, r2(Math.max(0, s.t())), rich]; F.set(a[0], new Walk(W, s.seed, a)); s.all({ w: a }); }, more = () => { const l = need(); come(l.length ? s.rng.pick(l) : num()); };
    const J = judge(s, k, W, {
      body: () => ({ r: .72, n: 5, miss: new Map(), run: 0 }), fresh: b => ({ n: num(b.n), daze: 0, run: 0 }), born: b => ({ n: b.n }), init() { for (let i = 0; i < M; i++) more(); },
      hit(a, b) { if (a.n + b.n !== 10 || a.daze > W.t || b.daze > W.t || a.safe > W.t || b.safe > W.t) return; const to = (p, q) => (p.vx * (q.x - p.x) + p.vz * (q.z - p.z)) + (p.hot > 0 ? 50 : 0), [w, l] = (a.push ?? to(a, b)) >= (b.push ?? to(b, a)) ? [a, b] : [b, a], u = aim(w, l); w.n = num(w.n); l.n = num(l.n); l.daze = W.t + FELL; l.safe = W.t + FELL + 1.2; l.run = 0; l.vx = Math.cos(u) * 13; l.vz = Math.sin(u) * 13; w.vx *= .3; w.vz *= .3; s.add(w.id, STEAL); if (s.score[l.id] > 0) s.add(l.id, -Math.min(STEAL, s.score[l.id])); s.all({ d: [w.id, l.id, w.n, l.n, r2(u)] }); },
      tick(t) {
        for (const f of F.values()) f.at(t); if (t > look) { look = t + .7; const l = need(); if (l.length && F.size < M + 5) come(s.rng.pick(l)); const c = {}; for (const f of F.values()) if (!f.rich) (c[f.n] ??= []).push(f); const much = Object.values(c).sort((a, b) => b.length - a.length)[0]; if (much?.length > 3) { F.delete(much[0].k); s.all({ g: much[0].k }); if (F.size < M) come(num(much[0].n)); } if (t > gold && t < SECS - 8) { gold = t + 11 + s.rng() * 5; come(num(), 1); } }
        for (const b of W.l) { b.push = b.vx * b.vx + b.vz * b.vz + (b.hot > 0 ? 200 : 0); if (b.daze > W.t) continue; for (const f of F.values()) { if (t < f.t0 + .7 || dist(b, f) > b.r + WR || (b.miss.get(f.k) ?? 0) > t) continue; if (b.n + f.n === 10) { F.delete(f.k); b.n = num(b.n); b.run++; s.add(b.id, f.rich ? RICH : 1); s.all({ c: [b.id, f.k, b.n] }); s.after(.6, () => F.size < M && more()); break; } const u = aim(f, b); if (b.vx * Math.cos(u) + b.vz * Math.sin(u) > -1.5) continue; b.miss.set(f.k, t + DAZE + 1); b.daze = W.t + DAZE; b.run = 0; b.vx = Math.cos(u) * 8; b.vz = Math.sin(u) * 8; s.all({ m: [b.id, f.k, r2(u)] }); break; } }
      },
    }); return J;
  },
  client: (g, k) => new Fair(g, k),
  bot(b, k) {
    const W = field(b.seed, b.ids.length), F = new Map(), N = {}; let tg = null, slip = null, stop = 0, seen = 0; return pilot(b, k, W, (me, l, t) => {
      const n = N[b.id]; for (const f of F.values()) f.at(t); if (t < stop) return [null, 0]; const foe = l.filter(o => N[o.id] + n === 10).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (foe) { const d = dist(me, foe); if (d < 4.5 + b.level * 3.5) { if (b.level > .4 || d < 2.5) return [aim(me, foe, d / 14), d < 3.2 && b.rng() < .3 + b.level * .6 ? 1 : 0]; } }
      if (seen !== n) { seen = n; tg = null; slip = b.rng() < (1 - b.level) * .16 ? n + 1 : null; stop = t + .15 + (1 - b.level) * .75 * b.rng(); return [null, 0]; }
      const f = F.get(tg); if (!f || b.rng() < .06) { let best = 1e9; tg = null; for (const o of F.values()) { if (o.n + (slip ?? n) !== 10 || t < o.t0 + .3) continue; const d = dist(me, o) - (o.rich ? 6 : 0) + b.rng() * 3 * (1 - b.level); if (d < best) { best = d; tg = o.k; } } } const o = F.get(tg); if (!o) return [Math.atan2(-me.z, -me.x) + 1, 0];
      const v = o.rich ? 5.6 : 3, e = dist(me, o) / 7.4, X = o.x + (o.go ? Math.cos(o.to) * v * e * .7 : 0), Z = o.z + (o.go ? Math.sin(o.to) * v * e * .7 : 0); let a = Math.atan2(Z - me.z, X - me.x); for (const q of F.values()) { if (q === o || q.n + n === 10) continue; const d = dist(me, q); if (d > 2.7 || d > dist(me, o) + .4) continue; const u = turn(a, aim(me, q)); if (Math.abs(u) < 1) a -= Math.sign(u || 1) * (1.15 - Math.abs(u)) * (b.rng() < .35 + b.level * .6 ? 1 : 0); } return [a, o.rich && dist(me, o) < 5 && b.rng() < .1 ? 1 : 0];
    }, { pace: .1, on(d) { if (d.w) F.set(d.w[0], new Walk(W, b.seed, d.w)); if (d.b && d.n) N[d.b[0]] = d.n; if (d.g !== undefined) F.delete(d.g); if (d.c) { F.delete(d.c[1]); N[d.c[0]] = d.c[2]; } if (d.d) { N[d.d[0]] = d.d[2]; N[d.d[1]] = d.d[3]; if (d.d[1] === b.id) stop = b.t() + FELL; } if (d.m?.[0] === b.id) { stop = b.t() + DAZE; slip = null; } } });
  },
});

class Fair extends Ring {
  constructor(g, k) { super(g, k, field(g.seed, g.ids.length), true); this.F = new Map(); this.puffs = []; this.row = 0; }
  body() { return { r: .72, n: 5 }; } born(b, d) { Object.assign(b, { n: d.n, daze: 0, nt: performance.now() }); }
  hear(d, now) {
    const { g, W } = this; if (d.w) { const f = new Walk(W, g.seed, d.w); f.dir = f.l[0][3]; this.F.set(f.k, f); if (f.rich) g.note(11, { vol: .35 }); }
    if (d.g !== undefined) { const f = this.F.get(d.g); this.F.delete(d.g); if (f && this.sc.vp && this.seen(f.x, f.z, 0)) this.boom(f.x, .6, f.z, WOOL[f.k % WOOL.length], 6, 3, .2); }
    const y = g.area.y + g.area.h * .34;
    if (d.c) { const [id, k, n] = d.c, b = W.b.get(id), f = this.F.get(k), me = id === g.id; this.F.delete(k); if (b) { b.was = b.n; b.n = n; b.nt = now; } if (f) { this.puffs.push({ x: f.x, z: f.z, t: now, n: f.n }); this.boom(f.x, .7, f.z, f.rich ? GOLD : this.col(id), f.rich ? 20 : 9, 5, .24); } if (me) { this.row++; g.note(Math.min(15, this.row), { vol: .75 }); if (f?.rich) chord(3, 6, .7); g.buzz(f?.rich ? 'heavy' : 'click'); g.gain(f?.rich ? RICH : 1, g.W / 2, y, { size: f?.rich ? 42 : 30 }); this.sum = { a: b.was, b: 10 - b.was, t: now }; } else if (f && this.sc.vp && this.seen(f.x, f.z, 0)) g.sfx('pop', { vol: .2 }); }
    if (d.m) { const [id, k, a] = d.m, b = W.b.get(id), me = id === g.id; if (b) { b.daze = W.t + DAZE; b.vx = Math.cos(a) * 8; b.vz = Math.sin(a) * 8; } if (me) { this.row = 0; g.sfx('bad', { vol: .7 }); g.buzz('twice'); g.fx.shake(7); const f = this.F.get(k); if (f && b) this.sum = { a: b.n, b: f.n, t: now, bad: true }; } }
    if (d.d) { const [w, l, nw, nl, a] = d.d, A = W.b.get(w), B = W.b.get(l); if (A) { A.n = nw; A.nt = now; } if (B) { B.n = nl; B.nt = now; B.daze = W.t + FELL; B.vx = Math.cos(a) * 13; B.vz = Math.sin(a) * 13; this.boom(B.x, .8, B.z, this.col(l), 20, 8, .32); } const me = w === g.id; g.sfx('boom', { vol: me || l === g.id ? .7 : .25 }); if (me) { chord(3, 7, .8); g.buzz('heavy'); g.gain(STEAL, g.W / 2, y, { size: 44 }); g.fx.text(g.W / 2, y - 46, 'Volés à ' + g.name(l), { size: 22 }); } else if (l === g.id) { this.row = 0; g.buzz('fall'); g.fx.shake(16); g.fx.text(g.W / 2, y - 10, g.name(w) + ' faisait dix avec toi', { size: 22, color: COL[1] }); } }
  }
  /** Les chiffres, par-dessus l'image : de petites plaques qui suivent chacun. */
  finish(c) {
    super.finish(c); const { g, sc, W } = this, now = performance.now(), l = [], A = g.area, put = (x, y, z, n, o) => { const p = sc.spot(x, y, z), q = sc.spot(x + 1, y, z); l.push({ ...o, x: p.x, y: p.y, s: this.demo ? q.x - p.x : clamp(q.x - p.x, 22, 60), n }); };
    for (const f of this.F.values()) if (f.near) put(f.x, 1.75, f.z, f.n, { z: f.z, rich: f.rich, k: Math.min(1, f.age * 3) }); for (const b of W.l) if (this.seen(b.x, b.z, 1)) { const e = clamp(1 - (now - (b.nt ?? 0)) / 320, 0, 1); put(b.x, 2.2, b.z, b.n, { z: b.z + .1, id: b.id, k: 1 + Math.sin(e * Math.PI) * .45 }); }
    for (const e of this.puffs) { const u = (now - e.t) / 420; if (u < 1) put(e.x, 2 + u * 1.6, e.z, e.n, { z: e.z + 9, k: 1 + u * .3, a: 1 - u, rich: true }); } this.puffs = this.puffs.filter(e => now - e.t < 420);
    for (const e of l.sort((a, b) => a.z - b.z)) { if (!this.demo && (e.y < A.y + 6 || e.y > g.H + 20)) continue; const s = e.s * (e.id === undefined ? 1.05 : 1.22) * e.k, me = e.id === g.id; c.globalAlpha = e.a ?? 1; if (e.id !== undefined) { c.fillStyle = T.panel; rrect(c, e.x - s * .62, e.y - s * .62, s * 1.24, s * 1.24, s * .36); c.fill(); } c.fillStyle = e.rich ? COL[3] : e.id === undefined ? T.panel : COL[SLOT[e.id]]; rrect(c, e.x - s / 2, e.y - s / 2, s, s, s * .28); c.fill(); text(c, String(e.n), e.x, e.y + s * .03, s * .72, e.rich ? '#16181D' : e.id === undefined ? T.ink : onColor(e.id), { w: 800 }); if (me && !this.demo) { c.strokeStyle = T.ink; c.lineWidth = Math.max(1.5, s * .06); rrect(c, e.x - s * .62, e.y - s * .62, s * 1.24, s * 1.24, s * .36); c.stroke(); } c.globalAlpha = 1; }
  }
  /** En haut : mon chiffre, et ce qu'il lui manque. */
  card(c, now) {
    const g = this.g, b = this.me; if (!b?.on || !g.plays) return; const x = g.W / 2, y = g.area.y + 28, e = this.sum && now - this.sum.t < 750 ? this.sum : null, hot = clamp(1 - (now - (b.nt ?? 0)) / 300, 0, 1); c.fillStyle = e ? e.bad ? COL[1] : COL[3] : T.panel; rrect(c, x - 66, y - 25, 132, 50, 16); c.fill(); const ink = e ? e.bad ? '#fff' : '#16181D' : T.ink; text(c, String(e ? e.a : b.n), x - 38, y + 1, 32 * (1 + (e ? 0 : Math.sin(hot * Math.PI) * .3)), ink, { w: 800 }); text(c, '+', x, y, 26, e ? ink : T.sub, { w: 700 }); if (e) text(c, String(e.b), x + 38, y + 1, 32, ink, { w: 800 }); else { c.strokeStyle = T.sub; c.lineWidth = 3; c.setLineDash([5, 5]); rrect(c, x + 23, y - 15, 30, 30, 8); c.stroke(); c.setLineDash([]); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W } = this, now = performance.now(), mt = Math.max(0, t); this.shoot(w.x, w.z, 13.2, dt); fence(sc, this.R, (a, i) => [i % 2 ? rgb(COL[4]) : tint(stone(), .3)]); for (const e of W.walls) if (this.seen(e.x, e.z, 3)) drawWall(sc, e);
    for (const f of this.F.values()) { f.at(mt); f.age = Math.max(0, mt - f.t0); f.dir += turn(f.dir, f.to) * Math.min(1, dt * 12); f.near = this.seen(f.x, f.z, 1); if (!f.near) continue; const u = Math.min(1, f.age * 3), y = (1 - u) * (1 - u) * 5; hero(sc, f.x, y, f.z, f.dir, f.rich ? GOLD : WOOL[f.k % WOOL.length], { s: .88, run: f.go ? f.rich ? 1 : .6 : 0, t: mt + f.k * .37, squash: u < 1 ? 0 : clamp(1 - (f.age - .33) * 5, 0, 1) }); }
    let top = 3.75; if (sc.vp) { const p = sc.spot(w.x, 2.2, w.z), hs = clamp(sc.spot(w.x + 1, 2.2, w.z).x - p.x, 22, 60), vs = p.y - sc.spot(w.x, 3.2, w.z).y; if (vs > 2) top = 2.2 + (hs * .78 + 15) / vs; }
    for (const b of W.l) { const out = b.daze > W.t, col = this.col(b.id), run = Math.min(1, Math.hypot(b.vx, b.vz) / 7); hero(sc, b.x, 0, b.z, out ? b.dir + Math.sin(W.t * 16) * .5 : b.dir, col, { s: 1.12, run: out ? 0 : run, t: W.t + b.id, dim: this.dim(b), squash: out ? .5 : 0 }); if (out) for (let i = 0; i < 4; i++) { const a = W.t * 6 + i * TAU / 4; sc.put('ball', b.x + Math.cos(a) * .72, 1.5, b.z + Math.sin(a) * .72, .2, .2, .2, GOLD, { b: 0, pat: 5 }); } if (b.hot > 0) sc.put('ball', b.x - Math.cos(b.dir) * .9, .3, b.z - Math.sin(b.dir) * .9, .5, .5, .5, tint(col, .4), { b: 0, a: .5 }); if (b.id !== this.g.id || t < 4) this.name(b.id, b.x, top, b.z); }
    this.gone.length = 0; this.shards(dt); this.end(c); if (!this.demo) this.card(c, now);
  }
}
