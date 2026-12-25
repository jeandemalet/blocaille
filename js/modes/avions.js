import { rng, mix } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, l as L, o as O } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, group, aim, dist, kinds, seat, turn, tint, TAU, T, COL, clamp } from '../core/ring.js';
import { rgb } from '../core/gl.js';

/* ---------- Escadrille ----------
 * Des avions qui ne s'arrêtent jamais. On tire tout seul sur ce qu'on a dans le nez ; le bouton fait un looping. */
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const HP = 10, ALT = 2.6, SPEED = 24, REACH = 10.5, LOOP = .85, DARK = rgb('#2B2F37'), WHITE = [1, 1, 1], INK = [.09, .095, .115], r2 = v => Math.round(v * 100) / 100, BONUS = [[1, 'Réparé'], [6, 'Triple tir'], [3, 'Tir rapide']];
/** Le ciel : des nuages où l'on ne se fait plus viser, des îles pour le décor. */
const scenery = (seed, R) => { const r = rng(mix(seed, 5200)), l = []; for (let i = 0; i < 300 && l.length < 5 + R * .12; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 3), x = Math.cos(a) * d, z = Math.sin(a) * d, s = r.range(2, 2.9); if (l.some(e => Math.hypot(e.x - x, e.z - z) < e.s + s + 3)) continue; l.push({ x, z, s, p: [[0, 0, r.range(1.2, 1.45)], ...Array.from({ length: 6 }, (_, j) => [Math.cos(j * 1.05) * s * r.range(.35, .72), Math.sin(j * 1.05) * s * r.range(.3, .62), r.range(.7, 1.15)])] }); } const isles = Array.from({ length: Math.round(R * .55) }, () => { const a = r() * TAU, d = Math.sqrt(r()) * (R - 2); return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: r.range(1.1, 2.7), k: r.int(3), a: r() * TAU }; }); return { clouds: l, isles }; };
class Sky extends World {
  constructor(seed, n, k) { super({ R: 14.5 + n * 1.7, v: 7.6 * k.fast, auto: false }); this.w = 2.45 * k.fast; Object.assign(this, scenery(seed, this.R)); }
  drive(b, dt) {
    b.ghost = true; let to = b.a ?? b.dir; const d = Math.hypot(b.x, b.z); if (d > this.R - 2.6 && b.x * Math.cos(b.dir) + b.z * Math.sin(b.dir) > -.2 * d) to = Math.atan2(-b.z, -b.x) + (turn(Math.atan2(-b.z, -b.x), b.dir) > 0 ? .5 : -.5);
    const u = clamp(turn(b.dir, to), -this.w * dt, this.w * dt); b.dir += u; b.bank = (b.bank ?? 0) + (clamp(turn(b.dir, to) * 1.3, -1, 1) - (b.bank ?? 0)) * Math.min(1, dt * 6); b.lp = Math.max(0, (b.lp ?? 0) - dt); const v = this.v * (b.lp > 0 ? .3 : 1); b.vx = Math.cos(b.dir) * v; b.vz = Math.sin(b.dir) * v;
  }
  step(dt) { super.step(dt); const l = this.l; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, q = 2.1 - d; if (q <= 0 || a.lp > 0 || b.lp > 0) continue; const k = Math.min(.5, dt * 3.5) * q / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  press(b) { b.lp = LOOP; b.cd = 4; this.ev.push(['loop', b]); }
  hid(b) { return this.clouds.some(c => Math.hypot(c.x - b.x, c.z - b.z) < c.s * .95); }
  /** Celui qu'on a dans le nez. */
  prey(b, l = this.l, wide = .24) { let o = null, top = REACH; if (b.lp > 0) return null; for (const e of l) { if (e === b || e.lp > 0 || e.safe > this.t) continue; const d = dist(b, e); if (d > top || d < .8 || Math.abs(turn(b.dir, aim(b, e, d / SPEED))) > wide || this.hid(e)) continue; top = d; o = e; } return o; }
}
const base = {
  id: 'escadrille', name: 'Escadrille', arena: true, referee: true, cat: 'arenes',
  how: 'L\'avion ne s\'arrête jamais : ton pouce donne le cap. Il tire dès qu\'un autre est dans ton nez. Suivi de près, fais un looping : on ne peut plus te toucher, et tu te retrouves derrière. Dans un nuage, personne ne te vise. Les ballons réparent ou renforcent le tir.',
  art: P('M12 1.500C13.600 1.500 14.400 3.500 14.400 6V9L23 13V15.800L14.400 14V18.500L17.200 20.600V22.500L12 21.300L6.800 22.500V20.600L9.600 18.500V14L1 15.800V13L9.600 9V6C9.600 3.500 10.400 1.500 12 1.500Z', 'R') + O(12, 7.4, 1.5, 'K'),
  server(s, k) {
    const W = new Sky(s.seed, s.ids.length, k), S = [], box = new Map(); let no = 0, bid = 0, next = 5; const J = judge(s, k, W, {
      seat: (id, i) => { const [x, z] = seat(s.ids.length, i, W.R * .7); return [x, z]; }, fresh: () => ({ hp: HP, up: 0, till: 0, r: .7, lp: 0, gun: 0 }), more: b => [b.hp, b.till > W.t ? b.up : 0, r2(b.dir), b.lp > 0 ? 1 : 0], dead(id, by) { if (by !== null) s.add(by, 5); }, ev() { },
      tick(t, dt) {
        for (const b of W.l) { b.gun -= dt; if (b.gun > 0 || t < 1) continue; const o = W.prey(b); if (!o) continue; const up = b.till > W.t ? b.up : 0; b.gun = up === 2 ? .13 : .21; b.safe = 0; const lead = clamp(turn(b.dir, aim(b, o, dist(b, o) / SPEED)), -.13, .13) * .8; for (const q of up === 1 ? [-.16, 0, .16] : [0]) { const a = b.dir + lead + q + (s.rng() - .5) * .07, x = b.x + Math.cos(a) * 1.1, z = b.z + Math.sin(a) * 1.1; S.push({ id: ++no, w: b.id, x, z, vx: Math.cos(a) * SPEED, vz: Math.sin(a) * SPEED, t: 0 }); s.all({ f: [no, b.id, r2(x), r2(z), r2(a)], t: Math.round(s.now()) }); } }
        for (let i = S.length - 1; i >= 0; i--) { const e = S[i]; let off = false; for (let j = 0; j < 3 && !off; j++) { e.x += e.vx * dt / 3; e.z += e.vz * dt / 3; e.t += dt / 3; if (e.t > .5) { off = true; break; } for (const b of W.l) if (b.id !== e.w && b.lp <= 0 && b.safe < W.t && Math.hypot(b.x - e.x, b.z - e.z) < .85) { off = true; b.hp--; s.all({ h: b.id, n: e.id, hp: b.hp, by: e.w }); s.add(e.w, 1); if (b.hp < 1) J.kill(b.id, e.w); break; } } if (off) S.splice(i, 1); }
        if (t > next && box.size < 2 + s.ids.length / 2) { next = t + 4; const [x, z] = W.spot(s.rng, 2.5), q = s.rng.int(3); box.set(++bid, { x, z, q }); s.all({ g: [bid, r2(x), r2(z), q] }); }
        for (const b of W.l) for (const [i, o] of box) if (b.lp <= 0 && Math.hypot(b.x - o.x, b.z - o.z) < 1.35) { box.delete(i); if (o.q === 0) b.hp = HP; else { b.up = o.q; b.till = W.t + 8; } s.all({ u: i, w: b.id, q: o.q, hp: b.hp }); }
      },
    }); return J;
  },
  client: (g, k) => new Flight(g, k),
  bot(b, k) {
    const W = new Sky(b.seed, b.ids.length, k), box = new Map(); let way = null, till = 0, foe = null, keep = 0; return pilot(b, k, W, (me, l, t) => {
      const tail = l.find(o => { const d = dist(o, me); return d < 7.5 && Math.abs(turn(o.dir, aim(o, me))) < .4 && Math.abs(turn(me.dir, aim(me, o))) > 1.4; }), f = !!tail && b.rng() < .02 + b.level * .13; if (tail && b.rng() < .3) return [me.dir + (Math.sin(t * 2.2 + b.id) > 0 ? 1.4 : -1.4), f];
      if (t > keep || !W.b.get(foe)?.on) { keep = t + 2.5 + b.rng() * 2.5; foe = [...l].filter(o => !W.hid(o)).sort((x, y) => dist(me, x) * (1 + Math.abs(turn(me.dir, aim(me, x))) * .3) - dist(me, y) * (1 + Math.abs(turn(me.dir, aim(me, y))) * .3))[0]?.id; }
      let near = null, top = me.hp < 4 ? 14 : 6; for (const e of box.values()) { const d = dist(me, e); if (d < top) { top = d; near = e; } } if (near) return [aim(me, near), f]; const o = W.b.get(foe); if (o?.on) { const d = dist(me, o); if (d < 3 && Math.abs(turn(me.dir, aim(me, o))) > 2) return [me.dir + 1.2, f]; return [aim(me, o, d / SPEED * (.4 + b.level) + .15) + (b.rng() - .5) * (1 - b.level) * .5, f]; }
      if (t > till || !way || dist(me, way) < 2) { till = t + 3; const a = b.rng() * TAU, d = b.rng() * W.R * .7; way = { x: Math.cos(a) * d, z: Math.sin(a) * d }; } return [aim(me, way), f];
    }, { raw: true, more(o, [hp, up, dir, lp]) { o.hp = hp; o.dir = dir; o.lp = lp; }, on(d) { if (d.g) box.set(d.g[0], { x: d.g[1], z: d.g[2] }); if (d.u) box.delete(d.u); } });
  },
};
export const escadrille = kinds({ ...base, demo: reel(() => escadrille[0], { n: 4, span: 13, seed: 6 }) }, ['Donne le cap d\'un pouce, l\'avion tire tout seul. Un looping te sort d\'affaire.', 'Trois vies, et le ciel rétrécit. Le dernier avion en vol gagne.', 'Avions plus rapides, une minute seulement.']);
class Flight extends Ring {
  constructor(g, k) { super(g, k, new Sky(g.seed, g.ids.length, k), true); this.S = new Map(); this.box = new Map(); this.smoke = []; this.fly = []; this.th.icon = 'loop'; }
  body() { return { r: .7, hp: HP, up: 0, lp: 0, bank: 0 }; } born(b) { b.hp = HP; b.up = 0; b.lp = 0; b.gun = 0; }
  more(b, [hp, up, dir, lp]) { b.hp = hp; b.up = up; const me = b.id === this.g.id; b.dir += turn(b.dir, dir) * (me ? .1 : .5); if (lp && b.lp <= 0 && b.cd < 2.8) this.W.press(b); }
  ev(e) { if (e[0] === 'loop') { const m = e[1].id === this.g.id; this.g.sfx('swish', { vol: m ? .8 : .25, rate: .75 }); if (m) this.g.buzz('heavy'); } }
  hear(d, now) {
    const { g, W } = this; if (d.f) { const [n, w, x, z, a] = d.f, late = clamp((g.now() - d.t) / 1000, 0, .15); this.S.set(n, { w, x: x + Math.cos(a) * SPEED * late, z: z + Math.sin(a) * SPEED * late, vx: Math.cos(a) * SPEED, vz: Math.sin(a) * SPEED, t: late }); const b = W.b.get(w); if (b) b.shot = now; if (w === g.id) { g.sfx('tick', { vol: .5, rate: .7 + Math.random() * .1 }); g.buzz('tick'); } else if (now - (this.pan ?? 0) > 90) { this.pan = now; g.sfx('tick', { vol: .16, rate: .6 }); } }
    if (d.h !== undefined) { const b = W.b.get(d.h), e = this.S.get(d.n); this.S.delete(d.n); b.hp = d.hp; b.ouch = now; this.boom(e?.x ?? b.x, ALT + .2, e?.z ?? b.z, this.col(d.h), 4, 4, .2); if (d.h === g.id) { g.sfx('hit', { vol: .8 }); g.buzz('click'); g.fx.shake(6); } else if (d.by === g.id) { g.sfx('hit', { vol: .5, rate: 1.4 }); g.buzz('tick'); } }
    if (d.g) { const [i, x, z, q] = d.g; this.box.set(i, { x, z, q, t: now }); } if (d.u) { const o = this.box.get(d.u); this.box.delete(d.u); if (d.w === g.id) { chord(2, 5, .7); g.buzz('click'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, BONUS[d.q][1], { size: 26, color: COL[BONUS[d.q][0]] }); } if (o) this.boom(o.x, ALT, o.z, rgb(COL[BONUS[o.q][0]]), 12, 5, .24); }
  }
  fell(b, d) { const now = performance.now(); this.boom(b.x, ALT, b.z, this.col(b.id), 22, 8, .4); this.boom(b.x, ALT, b.z, DARK, 12, 6, .34); this.fly.push({ id: b.id, x: b.x, z: b.z, vx: b.vx * .25, vz: b.vz * .25, t: now }); if (d.by === this.g.id) { chord(3, 6, .9); this.g.gain(5, this.g.W / 2, this.g.area.y + this.g.area.h * .32, { size: 42 }); } }
  plane(x, y, z, a, bank, pitch, col, { dim = 1, hurt = false, up = 0, t = 0 } = {}) {
    const q = qmul([0, Math.sin(-a / 2), 0, Math.cos(-a / 2)], qmul([0, 0, Math.sin(pitch / 2), Math.cos(pitch / 2)], [Math.sin(bank / 2), 0, 0, Math.cos(bank / 2)])), put = group(this.sc, x, y, z, q), o = { a: dim }, H = hurt ? WHITE : col, W = tint(col, .55);
    put('box', -.1, -.24, 0, 1.75, .5, .56, H, { b: .16, ...o }); put('box', .1, .02, 0, .56, .1, 2.7, H, { b: .05, ...o }); for (const d of [-1.12, 1.12]) put('box', .1, .04, d, .58, .1, .3, W, { b: .05, ...o }); put('box', -.86, -.02, 0, .32, .08, 1, H, { b: .04, ...o }); put('box', -.88, .04, 0, .3, .5, .1, W, { b: .05, ...o });
    for (const d of [-.17, .17]) { put('ball', .26, .16, d, .3, .34, .28, WHITE, { b: 0, ...o }); put('ball', .37, .24, d, .14, .19, .15, INK, { b: 0, ...o }); } put('box', .8, -.12, 0, .16, .28, .28, DARK, { b: .06, ...o }); const s = t * 26; for (const e of [0, 1]) put('box', .92, .02 + Math.cos(s + e * 1.57) * .0 - .06, 0, .05, e ? .1 : Math.abs(Math.cos(s)) * 1 + .1, e ? 1 : Math.abs(Math.sin(s)) * 1 + .1, tint(DARK, .25), { b: .02, a: dim * .6 }); if (up === 1) for (const d of [-.62, .62]) put('box', .5, -.04, d, .5, .14, .14, DARK, { b: .04, ...o });
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), dark = T.dark; this.shoot(w.x + Math.cos(w.dir ?? 0) * 1.6, w.z + Math.sin(w.dir ?? 0) * 1.6, 14, dt); const G = sc.ground; G.a = rgb(dark ? '#22394A' : '#BFDDEA'); G.b = rgb(dark ? '#2B475B' : '#A9D0E1');
    for (const e of W.isles) if (Math.hypot(e.x, e.z) < this.R - 1 && this.seen(e.x, e.z, 3)) { const s = e.s; sc.put('cyl', e.x, -.02, e.z, s * 2.3, .1, s * 2, rgb(dark ? '#8A7A55' : '#EFDDB0'), { b: .04 }); sc.put('cyl', e.x, .04, e.z, s * 1.6, .22, s * 1.4, rgb(dark ? '#5E8F6B' : '#9CCB95'), { b: .08 }); if (e.k) for (let i = 0; i < 3; i++) { const a = e.a + i * 2.1, X = e.x + Math.cos(a) * s * .4, Z = e.z + Math.sin(a) * s * .34; sc.put('cone', X, .2, Z, .55, .9 + i * .15, .55, rgb(dark ? '#4C7B5B' : '#7DB57F'), { b: 0 }); } else sc.put('box', e.x, .2, e.z, .7, .6, .7, tint(rgb(COL[1 + (e.s * 9 | 0) % 7]), .2), { b: .08, yaw: e.a }); }
    for (let i = 0; i < 26; i++) { const a = i * 2.399, d = Math.sqrt((i + .5) / 26) * this.R * .95, x = Math.cos(a) * d, z = Math.sin(a) * d; if (this.seen(x, z, 1)) sc.put('box', x + Math.sin(now / 1900 + i) * .4, .01, z, .9, .02, .1, WHITE, { b: 0, a: .5 }); }
    for (const [i, e] of this.S) { e.x += e.vx * dt; e.z += e.vz * dt; e.t += dt; if (e.t > .52) { this.S.delete(i); continue; } const a = -Math.atan2(e.vz, e.vx); sc.put('box', e.x, ALT - .05, e.z, 1.15, .24, .24, this.col(e.w), { b: .1, yaw: a, pat: 5 }); sc.put('box', e.x, ALT + .06, e.z, .8, .16, .14, WHITE, { b: .05, yaw: a, pat: 5 }); }
    for (const [, o] of this.box) { const k = Math.min(1, (now - o.t) / 500), y = ALT - .7 - (1 - k) * 3 + Math.sin(now / 600 + o.x) * .12, col = rgb(COL[BONUS[o.q][0]]); sc.put('ball', o.x, y + .5, o.z, 1.35 * k, 1.5 * k, 1.35 * k, col, { b: 0 }); sc.put('ball', o.x, y + .48, o.z, .6 * k, 1.56 * k, 1.38 * k, tint(col, .5), { b: 0 }); sc.put('box', o.x, y - .05, o.z, .5, .38, .5, rgb('#9A6B43'), { b: .07 });  }
    for (const b of W.l) {
      const u = b.lp > 0 ? 1 - b.lp / LOOP : 0, y = ALT + Math.sin(u * Math.PI) * 3 + Math.sin(now / 420 + b.id) * .06, ca = Math.cos(b.dir), sa = Math.sin(b.dir);
      this.plane(b.x, y, b.z, b.dir, (b.bank ?? 0) * .75, u * TAU, this.col(b.id), { dim: this.dim(b), hurt: now - (b.ouch ?? 0) < 80, up: b.up, t: now / 1000 }); const low = b.hp < 4; if (now - (b.puff ?? 0) > (low ? 55 : 95)) { b.puff = now; for (const e of low ? [0] : [-1.15, 1.15]) this.smoke.push({ x: b.x - ca * .9 - sa * e, y: y + .05, z: b.z - sa * .9 + ca * e, t: 0, k: low ? 1 : 0 }); } const hid = b.id !== g.id && W.hid(b); if (!hid) this.name(b.id, b.x, y + 1.3, b.z);
    }
    this.smoke = this.smoke.filter(e => { e.t += dt; const m = e.k ? .8 : .45; if (e.t > m) return false; const s = (e.k ? .28 : .13) + e.t * (e.k ? .7 : .12); sc.put('ball', e.x, e.y + e.t * e.k, e.z, s, s, s, e.k ? rgb('#5A606B') : WHITE, { b: 0, a: (1 - e.t / m) * .75 }); return true; }); if (this.smoke.length > 220) this.smoke.splice(0, 60);
    this.fly = this.fly.filter(e => { const u = (now - e.t) / 1000; if (u > 2.6) return false; const y = Math.max(0, ALT + .6 - u * 1.1), x = e.x + e.vx * u + Math.sin(u * 3) * .2, z = e.z + e.vz * u; hero(sc, x, y, z, 1.57, this.col(e.id), { s: .55 }); const k = Math.min(1, u * 5); sc.put('ball', x, y + 1.15, z, 1.7 * k, .8 * k, 1.7 * k, WHITE, { b: 0 }); sc.put('ball', x, y + 1.18, z, .7 * k, .84 * k, 1.72 * k, this.col(e.id), { b: 0 }); return true; });
    const me = this.me, inside = me?.on && W.hid(me); for (const e of W.clouds) if (Math.hypot(e.x, e.z) < this.R + 2 && this.seen(e.x, e.z, 4)) { const near = inside && Math.hypot(e.x - me.x, e.z - me.z) < e.s; for (const [i, [x, z, s]] of e.p.entries()) sc.put('ball', e.x + x + Math.sin(now / 2600 + e.x) * .2, ALT + .5, e.z + z, 2 * s, 1.3 * s, 1.8 * s, dark ? [.72, .77, .83] : WHITE, { b: 0, a: near ? .35 : .92 }); }
    this.shards(dt); this.gone.length = 0; this.end(c); if (this.demo) return; for (const b of W.l) { if (b.id !== g.id && W.hid(b)) continue; const p = sc.spot(b.x, ALT - .4, b.z + 1.5); if (p.y < g.area.y + 6) continue; c.fillStyle = T.dark ? '#00000066' : '#FFFFFFAA'; c.fillRect(p.x - 21, p.y - 1, 42, 6.5); c.fillStyle = b.hp > 3 ? g.color(b.id) : COL[1]; c.fillRect(p.x - 20, p.y, 40 * Math.max(0, b.hp) / HP, 4.5); }
  }
}
