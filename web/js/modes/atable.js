// À table ! Un plateau tournant pour tous. Chacun le fait tourner pour avoir le bon plat devant soi quand le gong sonne, et tout le monde tire dans un sens différent.
import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp, sac } from '../core/util.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { hero, craft, reel } from '../core/ring.js';
import { fine } from './arena.js';
import { chord } from '../core/audio.js';
import { box, line } from '../core/mini.js';
import { q as Q, o as O, l as L, p as P } from '../core/art.js';
import { chip } from './tumulte.js';
import { tag, shout, force, INK, TAU } from './bonhomme.js';

const LAST = 6, PLAY = 8, SHOW = 1.4, EAT = 2.9, MORE = 4.4, GRIP = 2, WILD = 2.7, RT = 3.35, RS = 5.15, HIT = 1.5, r3 = v => Math.round(v * 1000) / 1000, mod = (a, n) => ((a % n) + n) % n;
/** Les plats et ce qu'ils rapportent. */
const V = { montee: 8, burger: 5, pizza: 4, glace: 4, pasteque: 3, oeuf: 2, soupe: 1, brocoli: 1, aretes: -2, piment: -3, chaussette: -4, vide: 0 }, GOOD = ['burger', 'pizza', 'glace', 'pasteque', 'burger', 'pizza'], SOSO = ['oeuf', 'soupe', 'brocoli', 'pasteque'], BAD = ['aretes', 'piment', 'chaussette'];
const TWIST = { simple: ['Bon appétit', 2], cloches: ['Tout est sous cloche', 8], huile: ['Plateau huilé, ça file', 3], voisin: ['Tu manges le plat de ton voisin de gauche', 6], secret: ['Le gong sonne sans prévenir', 1], deux: ['Deux coups de gong', 5], dessert: ['Dessert, tout compte double', 4] };
/** Le menu : ce qui arrive à chaque service. */
const menu = seed => ['simple', ...sac(seed, ['cloches', 'huile', 'voisin', 'secret', 'deux'], LAST - 1, 57), 'dessert'];
const plates = n => n < 3 ? 6 : n * 2;
/** Les plats d'un service : un très bon, autant de mauvais que de très bons, et le préféré de chacun parmi ceux qui sont là. */
function serve(r, n, tw, ids) { const p = plates(n), l = tw === 'dessert' ? ['montee', 'montee'] : ['montee']; while (l.length < Math.round(p * .45)) l.push(tw === 'dessert' ? 'glace' : r.pick(GOOD)); const b = Math.round(p * .34); for (let i = 0; i < b; i++) l.push(BAD[(i + r.int(3)) % 3]); while (l.length < p) l.push(r.pick(SOSO)); const good = [...new Set(l)].filter(k => V[k] > 1 && k !== 'montee'); return { p: r.shuffle(l), fav: Object.fromEntries(ids.map(id => [id, r.pick(good.length ? good : ['montee'])])) }; }
/** Le plateau : chaque main l'entraîne vers sa vitesse. La même marche chez l'hôte et ici. */
const turn = (S, dt, holds, oil) => { for (const h of holds) S.w += (h.v - S.w) * Math.min(1, GRIP * h.f * dt); S.w *= Math.exp(-(oil ? .22 : .95) * dt); S.a += S.w * dt; };
const tire = (b, dt, v, w) => { if (v !== null) b.e = Math.max(0, b.e - dt * (.07 + .13 * Math.min(5, Math.abs(v - w)))); else b.e = Math.min(1, b.e + dt * .4); }, zeal = e => .25 + .75 * Math.min(1, e * 2);
/** Le plat devant la place i, sur n places. */
const front = (a, i, n, p) => mod(Math.round((i * TAU / n - a) / (TAU / p)), p);
const worth = (k, fav, x) => V[k] * (V[k] > 0 && k === fav ? 2 : 1) * x;

export const atable = {
  id: 'atable', name: 'À table !', cat: 'adresse', secs: 0, referee: true, rounds: true, trio: true, min: 2,
  rule: 'Fais tourner le plateau pour avoir un bon plat devant toi quand le gong sonne.',
  how: 'Glisse le doigt autour du plateau pour le faire tourner, ou garde-le posé sans bouger pour freiner. Tout le monde tourne le même plateau, et les bras fatiguent. Au gong, chacun mange ce qu\'il a devant lui : huit points pour la pièce montée, quatre de perdus pour la chaussette. Le plat dont tu rêves, sur une assiette dorée, compte double. Tourné trop vite, le plateau envoie un plat dans la figure de quelqu\'un. Sept services, et le dessert compte double.',
  art: O(12, 13, 10, 'B') + O(12, 13, 7.6, 'W') + O(12, 7.8, 2.2, 'R') + O(17, 14.500, 2.2, 'Y') + O(7, 14.500, 2.2, 'O') + O(12, 13.200, 1.3, 'K') + L('M3 5.500A11.500 11.500 0 0 1 8.500 1.600M8.500 1.600L5.800 1.500M8.500 1.600L7.600 4.200', 'O', 1.7),
  demo: reel(() => atable, { n: 4, secs: 8.5, seed: 14, from: 1.6 }),
  server(s) {
    const M = menu(s.seed), r = s.rng, n = s.ids.length, seat = Object.fromEntries(r.shuffle([...s.ids]).map((id, i) => [id, i])), B = new Map(s.ids.map(id => [id, { id, e: 1, v: null, at: 0, out: 0 }])), S = { a: r() * TAU, w: 0 }; let k = -1, D = null, from = 0, gong = 0, on = false, old = 0, tick = 0, second = false, hot = 0, flown = 0; const now = () => s.now(), x = () => k === LAST ? 2 : 1;
    const start = () => { if (++k > LAST || s.alive().length < 2 && n > 1) return s.end(.4); const tw = M[k]; D = serve(r, n, tw, s.ids); second = false; hot = flown = 0; from = Math.max(now(), s.at) + SHOW * 1000; gong = from + (tw === 'secret' ? 4.6 + r() * 5.4 : PLAY) * 1000; on = true; for (const b of B.values()) { b.v = null; b.e = 1; } S.w = 0; s.all({ k, from, gong: tw === 'secret' ? 0 : gong, d: D.p, fav: s.ids.map(id => [id, D.fav[id]]), seat: s.ids.map(id => [id, seat[id]]), a: r3(S.a) }); };
    const ring = () => {
      const p = D.p.length, st = TAU / p, to = Math.round((S.a + S.w * .3) / st) * st; S.a = to; S.w = 0; on = false; const l = []; for (const id of s.alive()) { const i = seat[id], j = M[k] === 'voisin' ? (i + 1) % n : i, q = front(to, j, n, p); let v = worth(D.p[q], D.fav[id], x()); if (v < 0) v = -Math.min(-v, s.score[id] ?? 0); l.push([id, q, v, D.p[q]]); if (v) s.add(id, v); } for (const e of l) D.p[e[1]] = 'vide'; const again = M[k] === 'deux' && !second; s.all({ g: l, to: r3(to), w8: again ? 1 : 0 });
      if (again) { second = true; s.after(EAT - .5, () => { from = now(); gong = from + MORE * 1000; on = true; for (const b of B.values()) b.v = null; s.all({ g2: gong, from }); }); } else s.after(EAT, start);
    };
    return {
      init: start,
      lost(id) { B.delete(id); s.all({ by: id }); },
      on(id, d) { const b = B.get(id); if (!b || !on || now() < Math.min(from, gong)) return; if (d.v === null || d.v === undefined) { b.v = null; return; } if (now() < b.out || b.v === null && b.e < .06) return; b.v = clamp(+d.v || 0, -7, 7); b.at = now(); },
      tick() {
        const t = now(), dt = clamp((t - old) / 1000, 0, .12); old = t; if (!on || t < from) return; if (t >= gong) return ring(); const holds = [];
        for (const b of B.values()) { if (b.v !== null && (t - b.at > 420 || b.e <= 0)) { if (b.e <= 0) b.out = t + 700; b.v = null; } tire(b, dt, b.v, S.w); if (b.v !== null) holds.push({ v: b.v, f: zeal(b.e) }); } const oil = M[k] === 'huile'; for (let i = 0; i < 3; i++) turn(S, dt / 3, holds, oil);
        hot = Math.max(0, hot + (Math.abs(S.w) > WILD ? dt : -dt * .5)); if (hot > .55 && flown < 3 && gong - t > 900) { const l = D.p.map((e, i) => i).filter(i => D.p[i] !== 'vide'); if (l.length > n + 1) { hot = 0; flown++; const i = r.pick(l), a = S.a + i * TAU / D.p.length + Math.sign(S.w) * .8, live = s.alive().filter(id => B.has(id)), id = live.sort((p, q) => Math.cos(seat[q] * TAU / n - a) - Math.cos(seat[p] * TAU / n - a))[0], b = B.get(id); s.all({ f: [i, id, D.p[i]] }); D.p[i] = 'vide'; if (b) { b.v = null; b.out = t + HIT * 1000 + 450; } } }
        if (tick++ % 2 === 0) s.all({ s: [Math.round(t), r3(S.a), r3(S.w)], h: [...B.values()].map(b => [b.id, b.v === null ? null : Math.round(b.v * 10) / 10, Math.round(b.e * 20)]) });
      },
    };
  },
  client: g => new Diner(g),
  bot(b) {
    const M = menu(b.seed), Lv = b.level, r = b.rng, n = b.ids.length; let k = -1, D = null, fav = null, me = 0, from = 0, gong = 0, on = false, S = { a: 0, w: 0 }, e = 1, next = 0, stroke = 0, rest = 0, goal = null, till = 0, out = 0, held = false, fun = 0, dir = 1;
    return {
      on(_, d) { const t = b.now(); if (d.k !== undefined) { k = d.k; D = [...d.d]; from = d.from; gong = d.gong || from + 7500; fav = d.fav.find(f => f[0] === b.id)?.[1]; me = d.seat.find(f => f[0] === b.id)[1]; on = true; goal = null; till = 0; S.a = d.a; S.w = 0; held = false; next = from + 200 + r() * 900 * (1.2 - Lv); fun = r() < .38 - Lv * .3 ? from + 1500 + r() * 1800 : 0; dir = r() < .5 ? -1 : 1; } if (d.g) { on = false; for (const l of d.g) D[l[1]] = 'vide'; } if (d.g2) { gong = d.g2; from = d.from; on = true; next = t + 300; goal = null; } if (d.s) { S.a = d.s[1]; S.w = d.s[2]; const h = d.h.find(h => h[0] === b.id); if (h) e = h[2] / 20; } if (d.f) { D[d.f[0]] = 'vide'; if (d.f[1] === b.id) { out = t + HIT * 1000 + 500; held = false; } } },
      tick() {
        const t = b.now(); if (!on || t < from || t < next || t < out) return; next = t + 66; const p = D.length, st = TAU / p, left = (gong - t) / 1000, seat = M[k] === 'voisin' && Lv > .4 ? (me + 1) % n : me, blind = M[k] === 'cloches' && left > 3.2; if (blind) { if (held) { held = false; b.send({ v: null }); } return; }
        if (t < fun && e > .1) { held = true; goal = null; b.send({ v: 5.5 * dir }); return; }
        if (t > till || goal === null) { till = t + 500 + r() * 900 * (1.4 - Lv); let top = -1e9; for (let q = 0; q < p; q++) { let a = seat * TAU / n - q * st, dif = mod(a - S.a + Math.PI, TAU) - Math.PI; const v = worth(D[q], fav, 1) - Math.abs(dif) * (left < 2.5 ? 2.4 : .7) + (r() - .5) * 9 * (1 - Lv); if (v > top) { top = v; goal = S.a + dif; } } }
        const dif = mod(goal - S.a + Math.PI, TAU) - Math.PI, glide = S.w * (Lv > .4 ? .35 : 0), err = dif - glide, soon = left < 2.6; if (Math.abs(err) < st * .3 && Math.abs(S.w) < .5 || e < (soon ? .05 : .24 + Lv * .34) || rest > t) { if (held) { held = false; b.send({ v: null }); if (e < .1) rest = t + 500; } return; } if (!soon && r() < .25 * (1.1 - Lv)) return;
        if (!held) { held = true; stroke = t + 250 + r() * 300; } if (t > stroke && Math.abs(err) > st) { held = false; rest = t + 120 + r() * 260 * (1.3 - Lv); b.send({ v: null }); return; } b.send({ v: Math.round(clamp(err * (1.6 + Lv * 2), -4.2, 4.2) * 100) / 100 });
      },
    };
  },
};

/* ---------- Les plats en volume ---------- */
const C = h => rgb(h), BUN = C('#D9964A'), CREME = C('#FBF3E4'), PINK = C('#EFA3A0'), RED = C('#C5402D'), GRASS = C('#8DB52B'), YEL = C('#F0BE3C'), CHOC = C('#7A4B36'), BONE = C('#E9EBEE'), CHINA = C('#FFFFFF');
const DISH = {
  vide(p) { for (const [x, z] of [[.1, .12], [-.16, -.05], [.05, -.2]]) p('ball', x, .1, z, .07, .05, .07, BUN, { b: 0 }); },
  montee(p, t) { p('cyl', 0, .08, 0, .92, .3, .92, PINK, { b: .05 }); p('cyl', 0, .3, 0, .95, .09, .95, CREME, { b: .04 }); p('cyl', 0, .38, 0, .66, .28, .66, CREME, { b: .05 }); p('cyl', 0, .58, 0, .69, .08, .69, PINK, { b: .03 }); p('cyl', 0, .66, 0, .4, .24, .4, PINK, { b: .05 }); p('ball', 0, .88, 0, .2, .2, .2, RED, { b: 0 }); for (let i = 0; i < 6; i++) p('ball', Math.cos(i * 1.047) * .4, .36, Math.sin(i * 1.047) * .4, .11, .11, .11, RED, { b: 0 }); },
  burger(p) { p('cyl', 0, .08, 0, .82, .16, .82, BUN, { b: .06 }); p('cyl', 0, .23, 0, .92, .06, .92, GRASS, { b: .02 }); p('cyl', 0, .28, 0, .84, .14, .84, CHOC, { b: .05 }); p('box', 0, .41, 0, .7, .05, .7, YEL, { b: .01, yaw: .6 }); p('ball', 0, .32, 0, .86, .52, .86, BUN, { b: 0 }); for (const [x, z] of [[.12, .1], [-.16, .08], [0, -.18], [.2, -.1]]) p('ball', x, .8 - (x * x + z * z) * .7, z, .07, .05, .05, CREME, { b: 0 }); },
  pizza(p) { p('cyl', 0, .08, 0, 1.02, .1, 1.02, BUN, { b: .04 }); p('cyl', 0, .15, 0, .86, .06, .86, YEL, { b: .02 }); for (let i = 0; i < 5; i++) p('cyl', Math.cos(i * 1.257) * .27, .19, Math.sin(i * 1.257) * .27, .2, .05, .2, RED, { b: .01 }); p('ball', .02, .19, .02, .13, .06, .13, GRASS, { b: 0 }); },
  glace(p) { p('cup', 0, .06, 0, .72, .34, .72, C('#4B9AB3'), { b: 0 }); for (const [x, z, c] of [[.17, .1, PINK], [-.17, .1, CREME], [0, -.17, CHOC]]) p('ball', x, .3, z, .42, .4, .42, c, { b: 0 }); p('ball', 0, .62, 0, .16, .16, .16, RED, { b: 0 }); p('box', .2, .5, -.12, .06, .4, .06, BUN, { b: .01 }); },
  pasteque(p) { for (const [z, a] of [[.17, .3], [-.17, -.3]]) { p('cyl', 0, .08, z, .84, .13, .84, GRASS, { b: .03, yaw: a }); p('cyl', 0, .2, z, .72, .05, .72, RED, { b: .01 }); for (let i = 0; i < 4; i++) p('ball', Math.cos(i * 1.6 + a) * .2, .23, z + Math.sin(i * 1.6 + a) * .18, .06, .03, .04, [.1, .1, .12], { b: 0 }); } },
  oeuf(p) { p('ball', 0, .04, 0, .84, .1, .74, CHINA, { b: 0 }); p('ball', .22, .04, .14, .5, .09, .48, CHINA, { b: 0 }); p('ball', 0, .06, 0, .38, .3, .38, YEL, { b: 0 }); p('box', -.3, .08, .2, .5, .07, .13, C('#B7503C'), { b: .02, yaw: .5 }); },
  soupe(p, t) { p('cup', 0, .05, 0, .92, .36, .92, C('#6A5196'), { b: 0 }); p('cyl', 0, .3, 0, .78, .06, .78, C('#D8B25A'), { b: 0 }); p('box', .12, .35, .05, .16, .06, .16, GRASS, { b: .02 }); p('ball', -.15, .34, -.1, .13, .08, .13, C('#DE7B34'), { b: 0 }); p('box', -.3, .3, .2, .09, .5, .09, BONE, { b: .03 }); },
  brocoli(p) { for (const [x, z, s] of [[0, .02, 1], [.24, .16, .7], [-.22, -.14, .75]]) { p('cyl', x, .06, z, .17 * s, .3 * s, .17 * s, C('#B7CF77'), { b: .03 }); for (const [i, j] of [[0, 0], [.13, .06], [-.12, .08], [.02, -.13]]) p('ball', x + i * s, .24 * s + (i ? 0 : .1 * s), z + j * s, .3 * s, .28 * s, .3 * s, GRASS, { b: 0 }); } },
  aretes(p) { p('box', 0, .12, 0, .86, .07, .07, BONE, { b: .02 }); for (let i = 0; i < 4; i++) p('box', -.24 + i * .15, .12, 0, .05, .06, .46 - i * .07, BONE, { b: .02 }); p('ball', -.44, .08, 0, .28, .2, .3, C('#9DB2BD'), { b: 0 }); p('ball', -.5, .2, .06, .07, .06, .07, [.1, .1, .12], { b: 0 }); p('box', .44, .11, 0, .1, .08, .34, C('#9DB2BD'), { b: .02 }); },
  piment(p, t) { for (const [z, a] of [[-.15, .25], [.15, -.25]]) { p('ball', .16, .08, z, .4, .26, .26, RED, { b: 0 }); p('ball', -.06, .08, z + a * .1, .36, .2, .2, RED, { b: 0 }); p('ball', -.26, .09, z + a * .3, .26, .12, .12, RED, { b: 0 }); p('box', .4, .15, z, .16, .07, .07, GRASS, { b: .02 }); } const f = .9 + Math.sin(t * 17) * .12; p('cone', 0, .28, 0, .26, .42 * f, .26, C('#F08A2E'), { b: 0, pat: 5 }); p('cone', 0, .3, 0, .14, .24 * f, .14, YEL, { b: 0, pat: 5 }); },
  chaussette(p, t) { const s = C('#8E9AA6'); p('box', -.16, .1, 0, .3, .66, .3, s, { b: .1 }); p('box', .08, .1, 0, .66, .26, .3, s, { b: .1 }); p('box', -.16, .64, 0, .33, .16, .33, CHINA, { b: .04 }); p('box', -.16, .5, 0, .32, .07, .32, RED, { b: .02 }); p('ball', .34, .1, 0, .22, .24, .3, RED, { b: 0 }); for (let i = 0; i < 2; i++) { const a = t * 5 + i * 3; p('ball', Math.cos(a) * .42, .75 + Math.sin(a * 1.7) * .12, Math.sin(a) * .42, .08, .07, .08, [.12, .13, .15], { b: 0 }); } },
};

class Diner {
  constructor(g) { this.g = g; this.M = menu(g.seed); this.sc = new Scene(); this.sc.ground.mode = 3; this.S = { a: 0, w: 0 }; this.k = -1; this.e = 1; this.v = null; this.H = []; this.seat = Object.fromEntries(g.ids.map((id, i) => [id, i])); this.d = null; this.fly = []; this.splat = {}; this.meal = null; this.said = 0; this.spin = 0; this.lift = 0; this.rho = 0; }
  close() { this.sc.close(); }
  get n() { return this.g.ids.length; }
  ang(i) { return i * TAU / this.n + this.rho; }
  get live3() { return this.d && this.g.now() >= this.from && !this.meal; }
  on(f, m) {
    if (f !== -1) return; const g = this.g, now = performance.now() / 1000, S = this.S;
    if (m.k !== undefined) { this.k = m.k; this.from = m.from; this.gong = m.gong; this.d = [...m.d]; this.fav = Object.fromEntries(m.fav); this.seat = Object.fromEntries(m.seat); this.rho = Math.PI / 2 - (this.seat[g.id] ?? 0) * TAU / this.n; S.a = m.a; S.w = 0; this.meal = null; this.H = []; this.v = null; this.e = 1; this.tik = 9; this.born = now; this.to = null; this.fly = []; this.bare = false; g.side = `Plat ${m.k + 1} sur ${LAST + 1}`; g.sfx('join', { vol: .5, rate: 1.2 }); const [s, col] = TWIST[this.M[m.k]]; this.say = { s: s.length > 26 && !g.bar ? s.replace('Tu manges le plat de ton', 'Tu manges celui du') : s, t: now, col: COL[col], ink: col === 3 || col === 4 ? INK : '#fff', dur: 1.7, size: 20 }; }
    if (m.s && this.d && !this.to) { const late = clamp((g.now() - m.s[0]) / 1000, 0, .25), a = m.s[1] + m.s[2] * late, e = a - S.a; S.a += Math.abs(e) > .5 ? e : e * .3; S.w += (m.s[2] - S.w) * (this.v !== null ? .2 : .55); this.H = m.h; const me = m.h.find(h => h[0] === g.id); if (me) this.e = lerp(this.e, me[2] / 20, .35); }
    if (m.f) { const [i, id, k] = m.f; this.d[i] = 'vide'; this.fly.push({ i, id, k, t: now, a: S.a + i * TAU / this.d.length + this.rho }); g.sfx('swish', { rate: .8 }); if (id === g.id) { this.v = null; this.out = now + HIT + .45; } }
    if (m.g) { this.meal = { l: m.g, t: now, w8: m.w8 }; this.to = { a: S.a, b: m.to, t: now }; this.v = null; this.gulp = false; g.sfx('cloche4', { vol: 1, rate: .7 }); g.buzz('heavy'); }
    if (m.g2) { this.gong = m.g2; this.from = m.from; this.meal = null; this.to = null; this.tik = 9; this.say = { s: 'Encore un coup', t: now, col: COL[5], ink: '#fff', dur: 1, size: 20 }; }
    if (m.by !== undefined) this.H = this.H.filter(h => h[0] !== m.by);
  }
  layout() { this.frame(); }
  frame() {
    const { W, H, area: A } = this.g, sc = this.sc, r = W / H, land = !!this.g.bar; if (this.demo) { sc.view(0, .3, -.1, 18.6, .98, W, H); sc.far = 90; return; }
    const wide = RS * 2 + 2.9, tall = land ? 13.9 : 13.4, d = Math.max(wide / (r * A.w / W), tall / (A.h / H)) / .753, mid = (A.y + A.h * (land ? .535 : .49)) / H - .5, off = ((A.x + A.w / 2) / W - .5) * d * .753 * r; sc.view(-off, 0, -mid * d * .753 / Math.sin(.98), d, .98, W, H); sc.far = 200;
  }
  /** Du doigt au plateau. */
  ground(p) { const m = this.sc.vp, y = .8, X = p.x / this.sc.W * 2 - 1, Y = 1 - p.y / this.sc.H * 2, cw = m[7] * y + m[15], a = m[0] - X * m[3], b = m[8] - X * m[11], c = X * cw - m[4] * y - m[12], d = m[1] - Y * m[3], e = m[9] - Y * m[11], f = Y * cw - m[5] * y - m[13], D = a * e - b * d; return Math.abs(D) < 1e-9 ? { x: 0, z: 1 } : { x: (c * e - b * f) / D, z: (a * f - c * d) / D }; }
  down(p) { const g = this.g, now = performance.now() / 1000; if (!this.sc.vp || this.v !== null || !this.live3) return; if (now < (this.out ?? 0) || this.e < .08) { g.sfx('tap', { rate: .6, vol: .4 }); return; } this.f = { id: p.id, p: this.ground(p), t: performance.now(), s: 0, T: performance.now() }; this.v = 0; g.sfx('pick', { vol: .4 }); g.buzz('tick'); this.tellHost(true); }
  move(p) { const f = this.f; if (!f || f.id !== p.id || this.v === null) return; const q = this.ground(p), o = f.p, l = Math.hypot(q.x, q.z); f.s += (o.x * q.z - o.z * q.x) / Math.max(1.4, l) / Math.max(1.4, Math.min(l, RT)); f.p = q; }
  up(p) { if (this.f?.id === p.id) { this.f = null; if (this.v !== null) { this.v = null; this.tellHost(true); } } }
  cancel() { if (this.f) this.up({ id: this.f.id }); }
  key(e) { if (!this.live3) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { this.v = e.key === 'ArrowLeft' ? 3.5 : -3.5; this.keyed = performance.now(); this.tellHost(true); } if (e.key === ' ') { this.v = 0; this.keyed = performance.now(); this.tellHost(true); } }
  /** La vitesse du doigt, lue vingt fois par seconde. */
  feel(now) { if (this.f && this.v !== null) { const f = this.f, dt = (performance.now() - f.T) / 1000; if (dt > .045) { this.v = lerp(this.v, clamp(f.s / dt, -7, 7), .6); f.s = 0; f.T = performance.now(); this.tellHost(); } } else if (this.keyed && performance.now() - this.keyed > 260) { this.keyed = 0; this.v = null; this.tellHost(true); } if (this.v !== null && (this.e <= .01 || !this.live3)) { this.v = null; this.f = null; this.tellHost(true); if (this.live3) { this.g.buzz('twice'); this.out = now + .7; this.say = { s: 'Tes bras lâchent', t: now, col: COL[1], ink: '#fff', dur: .8, size: 20 }; } } }
  tellHost(force) { const n = performance.now(); if (!force && n - this.said < 48) return; this.said = n; this.g.send({ v: this.v === null ? null : Math.round(this.v * 100) / 100 }); }
  /** Ce que j'aurais si le gong sonnait maintenant. */
  mine() { const i = this.seat[this.g.id]; return i === undefined ? -1 : front(this.S.a, this.M[this.k] === 'voisin' ? (i + 1) % this.n : i, this.n, this.d.length); }
  play(now) { if (!this.live3) return; const u = now % 1.3; if (u < .55) { let q = 0, top = -99; this.d.forEach((k, i) => { const v = worth(k, this.fav[this.g.id], 1); if (v > top) { top = v; q = i; } }); const a = (this.seat[this.g.id] ?? 0) * TAU / this.n - q * TAU / this.d.length, dif = mod(a - this.S.a + Math.PI, TAU) - Math.PI; this.v = clamp(dif * 2.4, -4, 4); this.tellHost(); } else if (this.v !== null) { this.v = null; this.tellHost(true); } }
  draw(c, dt, t) {
    const { g, sc, S } = this, now = performance.now() / 1000, D = T.dark, n = this.n; if (!this.d) return; if (!this.demo) fine.feel(dt); const tw = this.M[this.k], p = this.d.length, left = this.gong ? (this.gong - g.now()) / 1000 : 9; if (this.pilot && g.live()) this.play(now); this.feel(now); if (this.to) { const u = clamp((now - this.to.t) / .5, 0, 1); S.a = lerp(this.to.a, this.to.b, ease.out(u)); S.w = 0; } else if (this.live3) { const holds = this.H.filter(h => h[0] !== g.id && h[1] !== null).map(h => ({ v: h[1], f: zeal(h[2] / 20) })); const me = { e: this.e }; tire(me, dt, this.v, S.w); this.e = me.e; if (this.v !== null) holds.push({ v: this.v, f: zeal(this.e) }); turn(S, Math.min(.1, dt), holds, tw === 'huile'); }
    const at = Math.floor(S.a / (TAU / p)); if (at !== this.at && this.live3) { g.sfx('tick', { vol: clamp(.15 + Math.abs(S.w) * .1, 0, .6), rate: clamp(.8 + Math.abs(S.w) * .16, .8, 1.6) }); if (this.v !== null) g.buzz('tick'); } this.at = at;
    this.frame(); sc.clear(); const put = craft(sc, 0, 0, 0, 0), wood = C(D ? '#6B4C38' : '#C99A6B'), cloth = rgb(COL[TWIST[tw][1]]);
    // la table, sa nappe, et le plateau rayé qu'on voit tourner
    put('cyl', 0, -1.7, 0, 1.6, 1.7, 1.6, tint(wood, -.25), { b: .05 }); put('cyl', 0, -.02, 0, 9.3, .34, 9.3, wood, { b: .12 }); put('cyl', 0, .3, 0, 8.7, .05, 8.7, tint(cloth, D ? -.3 : .62), { b: .02 }); put('cyl', 0, .34, 0, 1.6, .22, 1.6, [.3, .32, .36], { b: .04 }); put('cyl', 0, .52, 0, RT * 2 + .5, .2, RT * 2 + .5, D ? C('#454C59') : C('#E3E7ED'), { b: .07 });
    const A = S.a + this.rho; for (let i = 0; i < p; i++) { const a = A + (i + .5) * TAU / p; put('box', Math.cos(a) * 1.95, .715, Math.sin(a) * 1.95, 2.9, .02, .09, D ? C('#5B6474') : C('#BCC4D0'), { b: .005, yaw: -a }); } for (let i = 0; i < p * 3; i++) { const a = A + i * TAU / p / 3; put('box', Math.cos(a) * (RT + .25), .55, Math.sin(a) * (RT + .25), .1, .15, .2, tint(cloth, i % 2 ? .1 : -.15), { b: .03, yaw: -a }); } put('cyl', 0, .7, 0, 1.15, .1, 1.15, cloth, { b: .04 }); put('ball', 0, .75, 0, .5, .5, .5, tint(cloth, .2), { b: 0 }); if (tw === 'huile') for (let i = 0; i < 7; i++) put('ball', Math.cos(A + i * 2.1) * (1 + i * .33), .7, Math.sin(A + i * 2.1) * (1 + i * .33), .6, .05, .45, YEL, { b: 0 });
    // les plats
    const inn = clamp((now - this.born) / .7, 0, 1), cover = tw === 'cloches' && !this.meal ? clamp((left - 2.9) / .35, 0, 1) : 0, my = this.mine(), labels = [], eatU = this.meal ? now - this.meal.t - .55 : -1, eaten = new Map(this.meal?.l.map(e => [e[1], e]) ?? []); if (tw === 'cloches' && cover < 1 && !this.bare && this.live3) { this.bare = true; g.sfx('pop'); g.buzz('click'); }
    this.d.forEach((k, i) => {
      const a = A + i * TAU / p, x = Math.cos(a) * 2.72, z = Math.sin(a) * 2.72, drop = (1 - ease.back(clamp(inn * 1.8 - i / p * .8, 0, 1))) * 5, e = eaten.get(i), s = n > 4 ? .82 : 1.04, spin = clamp(Math.abs(S.w) - 2.2, 0, 2) * .1, y = .72 + drop + (S.w ? Math.abs(Math.sin(now * 23 + i * 2)) * spin : 0); put('cyl', x, y, z, 1.3 * s, .08, 1.3 * s, k === this.fav[g.id] && !cover && V[k] > 1 && !e ? YEL : CHINA, { b: .03 }); put('cyl', x, y + .06, z, 1.06 * s, .035, 1.06 * s, D ? C('#D5DAE2') : C('#F2F4F7'), { b: .01 });
      let X = x, Y = y + .04, Z = z, big = s, kind = k; if (e) { kind = eatU < .05 ? e[3] : 'vide'; if (eatU >= .05 && eatU < .5) { const u = (eatU - .05) / .4, b = this.ang(this.seat[e[0]] ?? 0), q = craft(sc, lerp(x, Math.cos(b) * (RS - .4), u), lerp(Y, 1.1, u) + Math.sin(u * Math.PI) * 1.3, lerp(z, Math.sin(b) * (RS - .4), u), -a, s * lerp(1, .55, u)); DISH[e[3]](q, now); } } if (cover < 1 || !live(cover)) DISH[kind](craft(sc, X, Y, Z, a, big), now); if (cover > 0) { const h = (1 - cover) * 3; put('ball', x, y - .52 * s + h, z, 1.16 * s, 1.16 * s, 1.16 * s, C('#AEB7C4'), { b: 0 }); put('ball', x, y + .6 * s + h, z, .2, .2, .2, C('#868C96'), { b: 0 }); }
      if (!e && !cover && inn >= 1 && !this.meal && k !== 'vide') labels.push([worth(k, this.fav[g.id], this.k === LAST ? 2 : 1), x * 1.0, y + .1, z, i === my]);
    });
    // ma place : une flèche au bord, devant ce que je mangerai
    const sm = tw === 'voisin' ? this.ang(((this.seat[g.id] ?? 0) + 1) % n) : Math.PI / 2; if (g.plays && !this.meal) { const b = Math.sin(now * 6) * .06; for (const e of [-1, 1]) { const q = sm + e * .8; put('box', Math.cos(sm) * (3.76 + b) + Math.cos(q) * .27, .36, Math.sin(sm) * (3.76 + b) + Math.sin(q) * .27, .66, .13, .2, rgb(COL[SLOT[g.id]]), { b: .05, yaw: -q }); } }
    // les convives, une serviette au cou, les bras sur le plateau
    const tags = []; for (const id of g.ids) {
      const i = this.seat[id], a = this.ang(i), out = g.outs.includes(id), me = id === g.id, h = this.H.find(h => h[0] === id), v = me ? this.v : h?.[1] ?? null, col = rgb(COL[SLOT[id]]), e = this.meal?.l.find(e => e[0] === id), sp = this.splat[id], hit = sp && now - sp < HIT, bad = e && V[e[3]] < 0 && eatU > .5, yum = e && V[e[3]] > 2 && eatU > .5, x = Math.cos(a) * RS, z = Math.sin(a) * RS, y = -.35 + (yum ? Math.abs(Math.sin(now * 9)) * .5 : 0), lean = v !== null ? clamp(v - S.w, -3, 3) * .06 : bad ? Math.sin(now * 40) * .07 : 0, q = craft(sc, x + Math.cos(a + 1.57) * lean * 3, y, z + Math.sin(a + 1.57) * lean * 3, a + Math.PI, 1.22);
      hero(sc, x + Math.cos(a + 1.57) * lean * 3, y, z + Math.sin(a + 1.57) * lean * 3, a + Math.PI + lean, bad && e[3] === 'piment' ? RED : col, { s: 1.22, t: now + id, dim: out ? .4 : 1, squash: hit ? .4 : 0 }); q('box', .5, .12, 0, .06, .34, .6, CHINA, { b: .03 }); q('cyl', -.95, -.6, 0, .8, .7, .8, tint(wood, -.15), { b: .05 });
      if (v !== null) for (const d of [-1, 1]) q('box', .92, .42, d * .4, .95, .17, .18, tint(col, -.14), { b: .06, yaw: -(a + Math.PI) - clamp(v - S.w, -3, 3) * .08 }); else { q('box', .5, .4, .62, .12, .42, .12, tint(col, -.14), { b: .04 }); q('box', .5, .8, .62, .06, .4, .06, BONE, { b: .02 }); q('box', .5, 1.12, .62, .06, .16, .24, BONE, { b: .02 }); }
      if (hit || sp && now - sp < 4) { const k = 1 - clamp((now - sp - 2.5) / 1.5, 0, 1); q('ball', .42, .5, 0, .34, .5 * k, .8 * k, CREME, { b: 0 }); q('ball', .5, .3 * k, .25, .16, .4 * k, .2, CREME, { b: 0 }); q('ball', .1, .86, 0, .55 * k, .3 * k, .5 * k, YEL, { b: 0 }); } if (bad && e[3] === 'piment') for (let j = 0; j < 4; j++) { const u = (now * 2.2 + j / 4) % 1; q('ball', .7 + u * 1.7, .35 + u * .3, Math.sin(j * 9 + now * 9) * .2 * u, .3 + u * .5, .3 + u * .5, .3 + u * .5, j % 2 ? YEL : C('#F08A2E'), { b: 0, pat: 5 }); }
      tags.push([id, sc.spot(x, y + 1.75, z), e, sp]); // son plat rêvé, dans une bulle au-dessus de lui
      if (this.fav[id] && !this.meal && !out && (!cover || cover >= 1)) { const top = me ? 0 : 2.55, B = me ? 1.05 : .95, bx = me ? x + 2.1 : x * .97, bz = me ? z - .1 : z - .2, by = me ? .2 : top + Math.sin(now * 2 + id) * .06; sc.put('cyl', bx, by, bz, 1.35 * B, .1, 1.35 * B, me ? YEL : D ? C('#59627A') : CHINA, { b: .04, q: tilt(1, 0, .5) }); DISH[this.fav[id]](craft(sc, bx, by + .1, bz, now * .8, B), now); if (!me) sc.put('ball', x * 1.0, top - .5, z, .22, .22, .22, D ? C('#59627A') : CHINA, { b: 0 }); }
    }
    // ce qui vole
    this.fly = this.fly.filter(f => { const u = (now - f.t) / .5, b = this.ang(this.seat[f.id] ?? 0); if (u >= 1) { this.splat[f.id] = now; const me = f.id === g.id, q = sc.spot(Math.cos(b) * RS, .8, Math.sin(b) * RS); g.sfx('splash', { vol: me ? .9 : .5 }); if (me) { g.buzz('fall'); g.fx.shake(12); this.say = { s: 'En pleine figure', t: now, col: COL[1], ink: '#fff', dur: 1, size: 20 }; } g.fx.burst(q.x, q.y, 3, 14, 260, 8); return false; } const x = lerp(Math.cos(f.a) * 2.7, Math.cos(b) * (RS - .5), u), z = lerp(Math.sin(f.a) * 2.7, Math.sin(b) * (RS - .5), u); DISH[f.k](craft(sc, x, .8 + Math.sin(u * Math.PI) * 2.4, z, u * 9, 1, tilt(1, .4, u * 7)), now); return true; });
    if (!sc.render(c, this.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, g.H / 2, 18, T.ink, { max: g.W - 40 });
    // la bouchée : les points
    if (this.meal && eatU > .5 && !this.gulp) { this.gulp = true; for (const [id, , v, k] of this.meal.l) { const b = this.ang(this.seat[id] ?? 0), q = sc.spot(Math.cos(b) * RS, 1.9, Math.sin(b) * RS); if (id === g.id) { g.gain(v, g.W / 2, q.y - 46, { size: Math.min(50, 28 + Math.abs(v) * 2), color: v < 0 || V[k] < 0 ? COL[1] : undefined }); if (V[k] < 0) { g.sfx('bad'); g.buzz('fall'); this.say = { s: k === 'chaussette' ? 'Une chaussette !' : k === 'piment' ? 'Ça brûle !' : 'Des arêtes !', t: now, col: COL[1], ink: '#fff', dur: 1.1, size: 22 }; } else if (V[k] > 3 || v > 5) { chord(2, 4, .8); g.buzz('click'); g.fx.burst(q.x, q.y, 3, 16, 280, 8); } else g.sfx('done', { vol: .5 }); } else g.fx.text(clamp(q.x, 30, g.W - 30), q.y, v ? (v < 0 ? '\u2212' : '+') + Math.abs(v) : '0', { size: 22, color: v < 0 ? COL[1] : g.color(id), dur: 1.2 }); } }
    if (this.demo) return; for (const [v, x, y, z, me] of labels) { const q = sc.spot(x, y, z + .62), s = (v < 0 ? '\u2212' : '') + Math.abs(v), w = me ? 40 : 25, h = me ? 27 : 18; box(c, q.x - w / 2, q.y - h / 2, w, h, h * .35, v < 0 ? COL[1] : me ? '#8DB52B' : T.ink); text(c, me && v > 0 ? '+' + s : s, q.x, q.y + 1, me ? 19 : 13, v < 0 ? '#fff' : me ? INK : T.bg, { w: 800 }); }
    for (const [id, q] of tags) if (t < 6 || this.meal || id !== g.id) tag(c, g, id, clamp(q.x, 38, g.W - 38), id === g.id ? sc.spot(0, -.6, RS + .9).y : sc.spot(Math.cos(this.ang(this.seat[id])) * RS, -.6, Math.sin(this.ang(this.seat[id])) * RS + .75).y, 12);
    const Ar = g.area, y = Ar.y + 8; if (g.now() < this.from && this.k >= 0) { /* on découvre les plats */ } else if (!this.meal) { if (this.gong) { const N = Math.ceil(left); chip(c, g, TWIST[tw][0], clamp(left / (tw === 'deux' && left <= MORE ? MORE : PLAY), 0, 1), y, TWIST[tw][1]); if (N < 4 && N > 0) { if (N !== this.tik) { this.tik = N; g.sfx('tick', { rate: 1 + (3 - N) * .2, vol: .9 }); g.buzz('tick'); } const k = 1 + (1 - ease.out(clamp((N - left) * 4, 0, 1))) * .5; text(c, String(N), Ar.x + Ar.w / 2, y + 62, 48 * k, T.ink, { w: 800 }); } } else chip(c, g, TWIST[tw][0], 1, y, TWIST[tw][1]); }
    if (g.plays && !this.meal && !g.outs.includes(g.id)) { const hint = this.k === 0 && !this.moved && t < 5; if (this.v !== null && Math.abs(this.v) > 1) this.moved = true; force(c, g, this.e, hint ? 'Fais tourner le plateau' : 'Tes bras', hint); if (Math.abs(S.w) > WILD * .85 && this.live3) shout(c, 'Trop vite !', Ar.x + Ar.w / 2, y + 62, .5, { size: 18, col: COL[7], ink: INK }); }
    if (this.say) shout(c, this.say.s, Ar.x + Ar.w / 2, g.bar ? Ar.y + 60 : Ar.y + 58, now - this.say.t, this.say);
  }
}
const live = u => u >= 1;
