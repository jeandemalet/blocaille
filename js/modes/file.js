// La file d'attente : seize clients qui se ressemblent, dont les joueurs. À chaque place son ticket : on double pour prendre le bon,
// on laisse passer pour refiler le mauvais, et on dénonce ceux qui resquillent un peu trop bien.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, sac, clamp, lerp, ease, inRect } from '../core/util.js';
import { q as Q, o as O_, p as P, l as L } from '../core/art.js';
import { box, dot, line, eyes, k01 } from '../core/mini.js';
import { hero, craft } from '../core/ring.js';
import { PAL, fine } from './arena.js';

const N = 16, SECS = 80, SHUT = 15, COOL = 1250, LOCK = 2600, OUT = 2300, DX = 1.5, SNITCH = 2, INK = [.09, .095, .115], GOLD = 6, LOT = 9, HOP = 400;
/** Les places : quatre rangs de quatre, en serpentin. Les deux guichets sont à gauche, un à chaque bout. */
const place = (p, dz) => { const r = p >> 2, k = p & 3; return { x: ((r & 1 ? 3 - k : k) - 1.5) * DX + .75, z: (r - 1.5) * dz }; };
/** Ce qui arrive pendant la partie : quatre surprises sur six, à des moments tirés au sort, puis la fermeture. */
const LONG = { autre: 1.6, cohue: 5, vigile: 9.5, solde: 9, lot: 3, panne: 6.5 };
const agenda = seed => { const r = rng(mix(seed, 4711)); return r.shuffle(['autre', ...sac(seed, ['cohue', 'vigile', 'solde', 'lot', 'panne'], 3, 9)]).map((k, i) => ({ k, t: 9 + i * 14.2 + r.range(0, 4), a: r() * 6 })); };
const live = (plan, k, t) => plan.find(e => e.k === k && t >= e.t && t < e.t + LONG[k]), mult = (plan, t) => t >= SECS - SHUT || live(plan, 'solde', t) ? 2 : 1;
/** Les tickets, par paquets de dix : toujours les mêmes, jamais dans le même ordre. */
const roll = seed => { const r = rng(mix(seed, 4712)), l = []; return i => { while (l.length <= i) l.push(...r.shuffle([1, 1, 1, 2, 2, 3, 3, -2, -3, GOLD])); return l[i]; }; };
/** Le rang que le vigile éclaire : il va et vient, sans prévenir. */
const gaze = (e, t) => clamp(1.5 + 1.8 * Math.sin((t - e.t) * 1.15 + e.a) + .5 * Math.sin((t - e.t) * 2.3 + e.a * 2), 0, 3), lit = (plan, p, t) => { const e = live(plan, 'vigile', t); return e && t > e.t + .7 && Math.abs((p >> 2) - gaze(e, t)) < .55; };
const gap = t => t >= SECS - SHUT ? 1.05 : lerp(1.75, 1.35, t / (SECS - SHUT));

export const file = {
  id: 'file', name: 'La file d\'attente', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Double pour prendre les bons tickets, sans que personne devine lequel tu es.',
  how: 'Tu es un des seize clients, et toi seul sais lequel. Arrivé au guichet, tu gagnes les points écrits sur ton ticket. Les tickets restent à leur place : double pour prendre celui de devant, ou laisse passer pour refiler un mauvais ticket. Les clients de l\'ordinateur resquillent aussi. Touche celui qui te paraît louche : si c\'est un joueur, il est mis dehors et tu gagnes deux points, sinon tu en perds un et tout le monde te voit. Servi ou mis dehors, tu reviens sous les traits d\'un autre client. Et quand l\'autre guichet ouvre, les derniers deviennent les premiers.',
  art: Q(1.500, 11, 6, 'G', 1.400) + Q(9, 11, 6, 'R', 1.400) + Q(16.500, 11, 6, 'G', 1.400) + O_(10.800, 13.500, .9, 'W') + O_(13.200, 13.500, .9, 'W') + P('M2.500 17.500H22V20H2.500Z', 'K') + L('M19 8Q12.500 1.500 6 7M6 3.500V7.200H9.700', 'Y', 2.200),
  server(s) {
    const n = s.ids.length, plan = agenda(s.seed), ticket = roll(s.seed), done = new Set(), cool = {}, lock = {}, last = new Map(), won = {}; let ph = '', go = 0, dir = 1, uid = 0, kn = 0, O = [], K = [], at = new Map(), next = 0, busy = 0;
    const add = (id, v) => { if (!v) return; s.add(id, v); won[id] = (won[id] ?? 0) + v; }, who = b => [...at].find(([, v]) => v === b)?.[0], T0 = () => (s.now() - go) / 1000, post = x => s.all({ o: [...O], k: [...K], d: dir, nx: Math.round(next), ...x });
    /** Un joueur entre dans la peau d'un client, quelque part dans la file. */
    const enter = id => { if (ph === 'fin' || !s.alive().includes(id)) return; const l = O.filter((b, p) => who(b) === undefined && (dir > 0 ? p > 4 && p < 14 : p < 11 && p > 1)); if (!l.length) return; const b = s.rng.pick(l); at.set(id, b); last.set(b, 0); s.to(id, { me: b }); };
    const throwOut = (id, x) => { const b = at.get(id), p = O.indexOf(b); at.delete(id); if (p >= 0) { O.splice(p, 1); dir > 0 ? O.push(uid++) : O.unshift(uid++); } post(x); s.after(OUT / 1000, () => enter(id)); };
    /** m : 1 pour doubler, -1 pour laisser passer. */
    const move = (b, m) => { const p = O.indexOf(b), q = p - m * dir; if (p < 0 || q < 0 || q >= N) return -1; const o = O[q]; O[q] = b; O[p] = o; last.set(b, s.now()); post({ a: [b, m, o] }); return q; };
    const serve = t => {
      const f = dir > 0 ? 0 : N - 1, b = O[f], v = K[f] * mult(plan, t), id = who(b); O.splice(f, 1); K.splice(f, 1); if (dir > 0) { O.push(uid++); K.push(ticket(kn++)); } else { O.unshift(uid++); K.unshift(ticket(kn++)); }
      next = s.now() + gap(t) * 1000; post({ sv: [b, v] }); if (id !== undefined) { at.delete(id); add(id, v); s.to(id, { v }); s.after(1, () => enter(id)); }
    };
    return {
      init() { go = Math.round(Math.max(s.now(), s.at) + 700); O = Array.from({ length: N }, () => uid++); K = O.map(() => ticket(kn++)); for (let i = 0; i < 4; i++) if (K[i] === GOLD) { const j = 5 + s.rng.int(7); [K[i], K[j]] = [K[j], K[i]]; } next = go + 2400; busy = go + 900; ph = 'wait'; s.all({ go }); post({}); for (const id of s.rng.shuffle([...s.ids])) enter(id); },
      lost(id) { at.delete(id); if (!s.alive().length) s.end(.2); },
      on(id, d) {
        if (ph !== 'play') return; const now = s.now(), b = at.get(id), t = T0(); if (b === undefined) return;
        if (Number.isInteger(d.x)) {
          if (d.x === b || !O.includes(d.x) || now < (lock[id] ?? 0)) return; lock[id] = now + LOCK - 100; const v = who(d.x); if (v !== undefined) { const w = SNITCH * mult(plan, t); add(id, w); throwOut(v, { c: [d.x, v, id, w] }); } else { add(id, -1); s.all({ no: [d.x, id, b] }); }
        } else if (d.m === 1 || d.m === -1) {
          if (now < (cool[id] ?? 0)) return; const p = O.indexOf(b), q = move(b, d.m); if (q < 0) return; cool[id] = now + (live(plan, 'cohue', t) ? 420 : COOL) - 90; if (lit(plan, p, t) || lit(plan, q, t)) { add(id, -1); throwOut(id, { c: [b, id, -1, 0] }); }
        }
      },
      tick() {
        const now = s.now(); if (ph === 'wait' && now >= go) ph = 'play'; if (ph !== 'play') return; const t = T0(); if (t >= SECS) { ph = 'fin'; s.all({ z: [...at], won }); s.after(3.8, () => s.end(.3)); return; }
        for (const e of plan) if (!done.has(e) && t >= e.t) { done.add(e); if (e.k === 'autre') { dir = -dir; next = now + 1900; post({}); } else if (e.k === 'lot') { K[dir > 0 ? 7 : N - 8] = LOT; post({}); } else if (e.k === 'panne') { next = now + LONG.panne * 1000 + 300; post({}); } }
        if (now >= next) serve(t);
        // Les clients de l'ordinateur resquillent aussi, un peu plus quand il y a quelque chose à gagner
        if (now >= busy) {
          const rush = live(plan, 'cohue', t); busy = now + (rush ? 170 : 1000 / Math.max(.75, n * .34) * (.35 + s.rng() * 1.3)); for (let i = 0; i < 9; i++) { const p = s.rng.int(N), b = O[p]; if (who(b) !== undefined || now - (last.get(b) ?? 0) < (rush ? 600 : 1500)) continue; const f = p - dir, r = p + dir, ok = q => q >= 0 && q < N && !lit(plan, q, t), gf = ok(f) ? K[f] - K[p] : 0, gb = ok(r) ? K[r] - K[p] : 0; if (lit(plan, p, t)) continue; const x = s.rng(); if (ok(f) && x < (rush ? .9 : gf > 0 ? .3 + gf * .1 : .1)) { move(b, 1); break; } if (ok(r) && gb > 0 && x > .8 - gb * .07) { move(b, -1); break; } }
        }
      },
    };
  },
  client: g => new Queue(g),
  bot(b) {
    const plan = agenda(b.seed), slack = 1 - b.level; let go = 1e15, O = [], K = [], dir = 1, me = null, nx = 0, act = 0, see = 0, acts = 0, sus = new Map(), jobs = []; const later = (ms, f) => jobs.push([b.now() + ms, f]);
    return {
      on(f, d) {
        if (f !== -1) return; const now = b.now(); if (d.go) { go = d.go; act = go + 700 + b.rng() * 1800; see = go + 4000 + b.rng() * 4000; } if (d.o) { O = d.o; dir = d.d; nx = d.nx; } if (d.k) K = d.k; if (d.me !== undefined) { me = d.me; act = Math.max(act, now + 500 + b.rng() * 900); acts = 0; } if (d.v !== undefined || d.c?.[1] === b.id) me = null; if (d.z) { go = 1e15; jobs = []; }
        // Celui qui double souvent, et toujours pour un meilleur ticket, devient louche
        if (d.a && d.a[0] !== me) { const [c, m] = d.a, p = O.indexOf(c), was = p + m * dir, g = (K[p] ?? 0) - (K[was] ?? 0), v = (sus.get(c) ?? 0) + (g > 0 ? .45 + g * .12 : .1) * (.55 + b.level * .6); sus.set(c, v); const t = (now - go) / 1000; if (!live(plan, 'cohue', t) && v > 1.5 + b.level * 1.1 + b.rng() * 1.1 && now > see) { see = now + LOCK + 2500 + b.rng() * 7000; later(450 + b.rng() * 700, () => { if (me !== null && O.includes(c) && c !== me) b.send({ x: c }); sus.delete(c); }); } }
        if (d.no && d.no[1] !== b.id && b.rng() < .1 + b.level * .4) { const c = d.no[2]; later(500 + b.rng() * 700, () => { if (now + 2400 > see && O.includes(c)) { b.send({ x: c }); see = b.now() + LOCK + 1500; } }); }
      },
      tick() {
        const now = b.now(), t = (now - go) / 1000; for (const j of jobs.filter(j => now >= j[0])) { jobs.splice(jobs.indexOf(j), 1); j[1](); } for (const [k, v] of sus) sus.set(k, v - .0016); if (t < 0 || now < act || me === null) return; act = now + 160;
        const p = O.indexOf(me), f = p - dir, r = p + dir; if (p < 0) return; const gf = f >= 0 && f < N ? K[f] - K[p] : -9, gb = r >= 0 && r < N ? K[r] - K[p] : -9, rush = live(plan, 'cohue', t), left = nx - now, front = f < 0 || f >= N, flip = plan.find(e => e.k === 'autre'), wait = flip.t - t; if (lit(plan, p, t) || lit(plan, f, t)) { if (b.rng() > slack * .02) return; }
        let m = 0; if (wait > 0 && wait < 4.5) { if (b.rng() < b.level * .05) m = -1; } else if (front && K[p] < 0 && gb > 0 || gb > 3.6 - b.level * 2.4 && b.rng() < .1 + b.level * .3) m = -1; else if (gf >= 0 && b.rng() < (rush ? .5 : .1 + Math.max(0, gf) * .06 + (left < 700 && Math.abs(p - (dir > 0 ? 0 : N - 1)) === 1 ? .1 : 0)) || gf === -1 && b.rng() < .03) m = 1; else if (K[p] < 0 && gb > 1 && b.rng() < .1) m = -1;
        if (m) { b.send({ m }); acts++; act = now + (rush ? 500 : COOL + 100 + b.rng() * (500 + slack * 1600) + (b.level > .4 ? acts % 3 * 350 : 0)); }
      },
    };
  },
};

const HATS = ['#3B414C', '#8C5B3E', '#D2BC8E', '#5E6E8C', '#7A4A5E', '#B9BEC8', '#A8624A'].map(rgb), SAY = {
  autre: ['L\'autre guichet ouvre', 'Les derniers sont les premiers'], cohue: ['Bousculade !', 'Tout le monde se double'], vigile: ['Le vigile fait sa ronde', 'Ne bouge pas dans sa lumière'], solde: ['Tickets doublés', 'Tous les points comptent double'], lot: ['Le gros lot !', `Un ticket à ${LOT} points dans la file`], panne: ['Guichet en panne', 'Place-toi pour la réouverture'],
};

class Queue {
  constructor(g) { this.g = g; this.sc = new Scene(); this.sc.ground.mode = 3; this.plan = agenda(g.seed); this.B = new Map(); this.off = []; this.o = []; this.k = []; this.d = 1; this.me = null; this.known = new Map(); this.puff = []; this.cams = {}; this.go = 1e15; this.cd = 0; this.lk = 0; this.look0 = g.seed >>> 3; this.pads(); }
  layout() { this.cams = {}; this.pads(); for (const e of this.B.values()) e.p = -1; }
  close() { this.sc.close(); }
  pads() {
    const A = this.g.area, land = this.land = A.w > A.h * 1.1; this.dz = land ? 2.1 : 2.75; if (land) { const w = 128, x = A.x + A.w - w - 6, h = Math.min(104, (A.h - 24) / 2); this.b = [{ x, y: A.y + A.h / 2 - h - 5, w, h, m: 1 }, { x, y: A.y + A.h / 2 + 5, w, h, m: -1 }]; this.zone = { x: A.x + 104, y: A.y + 2, w: A.w - 104 - w - 12, h: A.h - 4 }; }
    else { const w = Math.min(A.w - 24, 440), x = A.x + (A.w - w) / 2, q = (w - 10) / 2, y = A.y + A.h - 82; this.b = [{ x: x + q + 10, y, w: q, h: 78, m: 1 }, { x, y, w: q, h: 78, m: -1 }]; this.zone = { x: A.x, y: A.y + 66, w: A.w, h: A.h - 66 - 90 }; }
  }
  t() { return (this.g.now() - this.go) / 1000; }
  get on_() { const t = this.t(); return this.g.live() && t >= 0 && t < SECS && !this.fin; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now(); if (d.go) this.go = d.go; if (d.nx) { this.nx = d.nx; this.nx0 = g.now(); }
    if (d.o) { if (d.d !== this.d) { this.d = d.d; this.flip = now; g.sfx('flag', { vol: .8 }); g.buzz('twice'); } this.o = d.o; }
    if (d.a) { const [b, m, o] = d.a, e = this.B.get(b), x = this.B.get(o); if (e) e.act = { m, t: now }; if (x) x.act = { m: 0, t: now }; const mine = b === this.me, hurt = o === this.me; g.sfx(m > 0 ? 'swish' : 'tap', { vol: mine ? .6 : hurt ? .5 : .16, rate: m > 0 ? 1.3 : .9 }); if (hurt) { g.buzz(m > 0 ? 'heavy' : 'click'); this.hurt = m > 0 ? now : 0; } if (mine) g.buzz('click'); }
    if (d.sv) { const [b, v] = d.sv, e = this.B.get(b); if (e) { this.off.push({ ...e, b, t: now, v, k: 'servi', me: b === this.me }); this.B.delete(b); } g.sfx('pass', { vol: .3, rate: 1.2 }); this.slid = now; }
    if (d.k) this.k = d.k;
    if (d.me !== undefined) { this.me = d.me; this.meAt = now; this.wait = 0; if (g.live()) { g.sfx('join', { vol: .5 }); g.buzz('click'); } }
    if (d.v !== undefined) { const p = this.at2(place(this.d > 0 ? 3 : 15, this.dz), 1.6); this.me = null; this.wait = now + 1000; if (d.v) g.gain(d.v, p.x, p.y, { size: Math.min(54, 30 + Math.abs(d.v) * 2), color: d.v < 0 ? COL[1] : undefined }); if (d.v >= GOLD) { g.sfx('win', { vol: .7 }); g.buzz('heavy'); } else if (d.v < 0) { g.sfx('bad', { vol: .7 }); g.buzz('twice'); } else g.note(4 + d.v, { vol: .6 }); }
    if (d.c) { const [b, id, by, v] = d.c, e = this.B.get(b); if (e) { this.off.push({ ...e, b, t: now, id, k: 'dehors' }); this.B.delete(b); const q = this.at2(e, 1.4); if (by === g.id) { g.gain(v, q.x, q.y - 24, { size: 40, color: COL[SLOT[id]] }); g.buzz('heavy'); } } g.sfx('crash', { vol: id === g.id || by === g.id ? .8 : .35 }); if (id === g.id) { this.me = null; this.wait = now + OUT; this.why = by < 0 ? 'Le vigile t\'a vu' : `${g.name(by)} t'a dénoncé`; g.buzz('fall'); g.fx.shake(14); if (by < 0) g.gain(-1, q0(g).x, q0(g).y, { size: 34, color: COL[1] }); } }
    if (d.no) { const [b, id, m] = d.no, e = this.B.get(b); if (e) e.huff = now; this.known.set(m, { id, t: now }); if (id === g.id) { const q = e ? this.at2(e, 1.5) : q0(g); g.gain(-1, q.x, q.y - 20, { size: 34, color: COL[1] }); g.sfx('bad', { vol: .7 }); g.buzz('twice'); } else g.sfx('bad', { vol: .25 }); }
    if (d.z) { this.fin = { l: new Map(d.z.map(([id, b]) => [b, id])), t: now }; this.won = d.won; g.sfx('done', { vol: .8 }); g.buzz('heavy'); }
  }
  at2(e, y = 1) { return this.sc.vp ? this.sc.spot(e.x, y, e.z) : q0(this.g); }
  down(p) {
    if (!this.on_ || this.me === null) return; const b = this.b.find(b => inRect(p, b, 5)); if (b) return this.act(b.m); if (performance.now() < this.lk) { this.g.sfx('tap', { vol: .2, rate: .7 }); return; } let best = null, d = Math.max(30, this.unit * .8); for (const [i, e] of this.B) { const q = this.at2(e, .6), k = Math.hypot(q.x - p.x, q.y - p.y); if (k < d) { d = k; best = i; } } if (best !== null && best !== this.me) this.tell(best);
  }
  key(e) { const m = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (m && this.on_ && this.me !== null) this.act(m); }
  /** Doubler ou laisser passer. */
  act(m) { const g = this.g, t = performance.now(), p = this.o.indexOf(this.me), q = p - m * this.d; if (t < this.cd) return; if (q < 0 || q >= N) { g.sfx('tap', { vol: .2, rate: .6 }); return; } this.cd0 = t; this.cd = t + (live(this.plan, 'cohue', this.t()) ? 420 : COOL); this.hit = { m, t }; g.send({ m }); g.buzz('tick'); }
  tell(b) { const g = this.g, t = performance.now(); this.lk = t + LOCK; this.point = { b, t }; g.send({ x: b }); g.sfx('warn', { vol: .5, rate: 1.4 }); g.buzz('click'); }
  frame() {
    const { g, sc } = this, Z = this.demo ? g.area : this.zone, pitch = this.land ? .98 : .78, fov = .42, key = [g.W, g.H, Z.x, Z.y, Z.w, Z.h].join(); let k = this.cams[key]; if (!k) {
      const D = this.dz * 1.5, P0 = [[-4.1, 0, D + 1.15], [3.75, 0, D + 1.15], [-4.1, 2.1, -D - .5], [3.75, 2.1, -D - .5]]; let X = 0, z = 0, d = 24; for (let i = 0; i < 18; i++) { sc.view(X, 0, z, d, pitch, g.W, g.H, fov); const p = P0.map(e => sc.spot(...e)), x0 = Math.min(...p.map(e => e.x)), x1 = Math.max(...p.map(e => e.x)), y0 = Math.min(...p.map(e => e.y)), y1 = Math.max(...p.map(e => e.y)), q = sc.spot(X + 1, 0, z).x - sc.spot(X, 0, z).x; X -= (Z.x + Z.w / 2 - (x0 + x1) / 2) / q; z -= (Z.y + Z.h / 2 - (y0 + y1) / 2) / (q * Math.sin(pitch)); d *= Math.max((x1 - x0) / (Z.w - 6), (y1 - y0) / (Z.h - 6)); } k = this.cams[key] = { X, z, d };
    } sc.view(k.X, 0, k.z, k.d, pitch, g.W, g.H, fov); sc.far = k.d * 4; this.unit = sc.spot(1, 0, 0).x - sc.spot(0, 0, 0).x;
  }
  /** Un client : un manteau gris, et une tête bien à lui pour qu'on puisse le suivre des yeux. */
  body(b, x, y, z, a, col, { run = 0, t = 0, arm = 0, sq = 0, roll = 0 } = {}) {
    const { sc } = this, h = HATS[(b * 5 + (b >> 3) + this.look0) % 7], kind = (b * 3 + this.look0 % 11) % 8, s = .98; hero(sc, x, y, z, a, col, { s, run, t: t + b * .37, squash: sq }); const up = y + (run ? Math.abs(Math.sin((t + b * .37) * 13)) * .2 * run : 0) - sq * .28, put = craft(sc, x, up, z, a, s);
    if (kind === 0) { put('cyl', 0, .93, 0, 1.2, .09, 1.2, h, { b: .03 }); put('cyl', 0, 1, 0, .8, .4, .8, h, { b: .06 }); } else if (kind === 1) { put('cyl', -.05, .92, 0, .96, .24, .96, h, { b: .08 }); put('cyl', .42, .95, 0, .5, .07, .76, h, { b: .03 }); } else if (kind === 2) { put('ball', -.03, .74, 0, 1.06, .62, 1.06, h, { b: 0 }); put('ball', -.03, 1.26, 0, .3, .3, .3, tint(h, .5), { b: 0 }); } else if (kind === 3) { put('box', -.12, .93, 0, .84, .14, 1.02, h, { b: .06 }); put('ball', -.2, 1, 0, .48, .46, .48, h, { b: 0 }); } else if (kind === 4) for (let k = -1; k < 2; k++) put('cone', -.05 - Math.abs(k) * .06, .92, k * .28, .42, .44, .42, h, { b: 0 }); else if (kind === 5) { put('cyl', 0, .93, 0, 1.36, .07, 1.36, h, { b: .03 }); put('cyl', 0, .96, 0, .72, .22, .72, tint(h, .25), { b: .06 }); } else if (kind === 6) { put('box', -.1, .92, 0, .9, .2, 1.06, h, { b: .08 }); for (const d of [-.56, .56]) put('ball', -.1, .66, d, .38, .5, .38, h, { b: 0 }); } else { put('box', 0, .94, 0, .3, .1, 1.14, h, { b: .04 }); for (const d of [-.56, .56]) put('cyl', 0, .5, d, .42, .42, .2, h, { b: .05 }); }
    if (b % 3 === 0) { put('box', -.05, .1, .64, .5, .36, .16, tint(h, -.15), { b: .05 }); } else if (b % 3 === 1) put('box', .53, .1, 0, .06, .3, .66, tint(col, -.22), { b: .02 }); if (arm > .05) put('box', .3, .62, -.58, .7 * arm, .2, .2, tint(col, -.12), { b: .07 });
  }
  /** Un guichet : comptoir, auvent rayé, et l'employé derrière. */
  booth(z, open, now) {
    const { sc } = this, x = -3.45, w = rgb(T.dark ? '#7A5A3A' : '#C99E68'), k = clamp((now - (this.flip ?? -1e4)) / 420, 0, 1), o = open ? k : 1 - k, c = open ? PAL[1] : rgb(COL[8]); sc.put('box', x, 0, z, 1.05, .82, 1.7, w, { b: .06 }); sc.put('box', x + .1, .82, z, 1.2, .1, 1.84, tint(w, .3), { b: .03 }); for (const d of [-.86, .86]) sc.put('box', x - .42, 0, z + d, .14, 2.05, .14, tint(w, -.35), { b: .03 }); for (let i = 0; i < 5; i++) sc.put('box', x - .1, 1.98, z + (i - 2) * .37, 1.05, .12, .37, i % 2 ? [.96, .96, .95] : c, { b: .03 });
    if (o > .05) { hero(sc, x - .32, .45 - (1 - o) * .8, z, 0, rgb(T.dark ? '#8E96A4' : '#5E6E8C'), { s: .74, squash: Math.max(0, Math.sin(now / 260)) * .1 }); } if (o < .95) sc.put('box', x + .12, .9 + o * 1.05, z, .1, 1.08 * (1 - o), 1.56, tint(rgb(COL[8]), .15), { b: .02, pat: 2 });
  }
  scene(c, dt, now, t) {
    const { g, sc, dz } = this, D = dz * 1.5, floor = rgb(T.dark ? '#3C414B' : '#FFFFFF'), alt = rgb(T.dark ? '#444A55' : '#EDEFF2'), rope = PAL[1]; this.frame(); sc.clear(); sc.put('box', -.2, -.3, .1, 8.5, .3, D * 2 + 2.5, floor, { b: .12 }); for (let r = 0; r < 4; r++) sc.put('box', .62, -.005, (r - 1.5) * dz, 6.1, .02, 1.25, alt, { b: 0 });
    for (let r = 0; r < 3; r++) { const z = (r - 1) * dz, x0 = r % 2 ? -.85 : -2.4, x1 = r % 2 ? 3.6 : 2.05; for (let i = 0; i < 4; i++) { const x = lerp(x0, x1, i / 3); sc.put('cyl', x, 0, z, .42, .06, .42, rgb(COL[8]), { b: .02 }); sc.put('cyl', x, 0, z, .12, .8, .12, rgb(T.dark ? '#D9A53A' : '#E4AF33'), { b: .02 }); sc.put('ball', x, .74, z, .2, .2, .2, rgb('#E4AF33'), { b: 0 }); if (i < 3) sc.put('box', x + (x1 - x0) / 6, .52, z, (x1 - x0) / 3, .09, .09, rope, { b: .03 }); } }
    this.booth(-D, this.d > 0, now); this.booth(D, this.d < 0, now);
    // Le vigile et sa lampe
    const v = live(this.plan, 'vigile', t); if (v && !this.fin) { const r = gaze(v, t), z = (r - 1.5) * dz, k = Math.min(1, (t - v.t) / .6, (v.t + LONG.vigile - t) / .4); for (let i = 0; i < 4; i++) if (lit(this.plan, i * 4, t)) sc.put('box', .62, .002, (i - 1.5) * dz, 6.2, .03, 1.7, rgb(T.dark ? '#8A7435' : '#F3D98E'), { b: 0 }); hero(sc, 4.25 - k * .72, 0, z, Math.PI, INK.map(e => e + .1), { s: 1.05, run: .5, t }); const put = craft(sc, 4.25 - k * .72, 0, z, Math.PI, 1.05); put('cyl', -.05, .94, 0, .98, .16, .98, rgb('#2C54A6'), { b: .04 }); put('cyl', .4, .94, 0, .5, .06, .8, INK, { b: .02 }); put('cyl', .66, .4, -.4, .2, .2, .2, rgb('#E4AF33'), { b: .02 }); }
    const grey = rgb(T.dark ? '#A9AFBA' : '#B7BDC7'); this.o.forEach((b, p) => {
      const s = place(p, dz), q = p - this.d, f = q >= 0 && q < N ? place(q, dz) : { x: s.x - 1, z: s.z }; let e = this.B.get(b); if (!e) { const first = this.B.size < N - 2 && !this.fed; e = { x: s.x, z: first ? s.z : s.z + this.d * 2.2, a: Math.atan2(f.z - s.z, f.x - s.x), t0: now, p: -1 }; this.B.set(b, e); if (this.B.size >= N) this.fed = true; }
      if (e.p !== p) { e.fx = e.x; e.fz = e.z; e.t0 = now; e.p = p; } const u = clamp((now - e.t0) / HOP, 0, 1), k = ease.io(u), A = e.act && now - e.act.t < HOP + 80 ? e.act : null, side = A ? Math.sin(u * Math.PI) * (A.m === 1 ? 0 : .5) : 0, dx = s.x - (e.fx ?? s.x), dz_ = s.z - (e.fz ?? s.z), l = Math.hypot(dx, dz_) || 1; e.x = lerp(e.fx ?? s.x, s.x, k) - dz_ / l * side; e.z = lerp(e.fz ?? s.z, s.z, k) + dx / l * side;
      let y = A?.m === 1 ? Math.sin(u * Math.PI) * 1.1 : 0, want = Math.atan2(f.z - s.z, f.x - s.x); // De petits gestes : regarder autour, trépigner, tendre le cou
      const beat = Math.floor(now / 1000 / 2.6 + b * .37), r = rng(mix(b * 131 + beat, 9)), g_ = r(), w = (now / 1000 / 2.6 + b * .37) % 1; if (!A && u >= 1) { if (g_ < .16) want += Math.sin(w * Math.PI) * (r() < .5 ? 1.2 : -1.2); else if (g_ < .24) y += Math.abs(Math.sin(w * Math.PI * 4)) * .16; } const huff = now - (e.huff ?? -1e4); if (huff < 900) y += Math.abs(Math.sin(huff / 70)) * .2;
      const da = Math.atan2(Math.sin(want - e.a), Math.cos(want - e.a)); e.a += da * Math.min(1, dt * 11); const kn = this.known.get(b), out = kn && now - kn.t < 2300, id = this.fin ? this.fin.l.get(b) : undefined, mine = b === this.me; if (mine && !this.fin) sc.put('cyl', e.x, .01, e.z, 1.36, .05, 1.36, PAL[SLOT[g.id]], { b: .02 });
      const col = id !== undefined ? PAL[SLOT[id]] : out ? PAL[SLOT[kn.id]] : mine && (t < 1.4 || now - this.meAt < 1300) ? PAL[SLOT[g.id]] : grey; if (id !== undefined) y += Math.abs(Math.sin(now / 160 + b)) * .5; this.body(b, e.x, y, e.z, e.a, col, { run: u < 1 && A?.m !== 1 ? .7 : 0, t: now / 1000, arm: A?.m === -1 ? Math.sin(u * Math.PI) : 0, sq: A?.m === -1 ? Math.sin(u * Math.PI) * .6 : 0 });
    }); for (const b of [...this.B.keys()]) if (!this.o.includes(b)) this.B.delete(b);
    this.off = this.off.filter(e => { const u = (now - e.t) / 1000; if (e.k === 'servi') { if (u > .9) return false; this.body(e.b, e.x - Math.min(1, u * 2) * .4, Math.sin(Math.min(1, u * 1.6) * Math.PI) * .5, e.z - this.d * Math.max(0, u - .3) * 5, u < .3 ? Math.PI : -Math.PI / 2 * this.d, grey, { run: .8, t: now / 1000 }); return true; } if (u > 1.1) return false; this.body(e.b, e.x + u * 6, u * 7 - u * u * 6 + .2, e.z - u * 1.5, e.a + u * 13, PAL[SLOT[e.id]]); return true; }); return sc.render(c, this.q ?? fine.q);
  }
  /** Un ticket : son nombre, gris, coloré, doré ou rouge. */
  stub(c, x, y, v, s, k = 1) { const col = v < 0 ? COL[1] : v >= GOLD ? COL[3] : v >= 3 ? COL[2] : T.dark ? '#E6E8EB' : '#16181D', ink = v < 0 || v === 3 || v === 4 || v === 5 ? '#fff' : v >= GOLD ? '#16181D' : T.dark ? '#16181D' : '#fff', w = s * (Math.abs(v) > 9 || v < 0 ? 1.5 : 1.25); box(c, x - w * k / 2, y - s * k / 2, w * k, s * k, s * .26, col); text(c, v < 0 ? '\u2212' + -v : String(v), x, y + 1, s * .7 * k, ink, { w: 800 }); }
  over(c, now, t) {
    const { g } = this, tag = (p, s, id, z = 14) => { c.font = `700 ${z}px Lexend, sans-serif`; const w = c.measureText(s).width + 16, x = clamp(p.x, w / 2 + 4, g.W - w / 2 - 4); box(c, x - w / 2, p.y - z * .8, w, z * 1.6, 7, g.color(id)); text(c, s, x, p.y + .5, z, onColor(id), { w: 700 }); };
    if (this.fin) { if (now - this.fin.t > 200) for (const [b, id] of this.fin.l) { const e = this.B.get(b); if (e) tag(this.at2(e, 1.9), id === g.id ? 'Toi' : g.name(id), id, 15); } return; }
    const x2 = mult(this.plan, t), s = clamp(this.unit * .5, 19, 29), k = ease.io(clamp((now - (this.slid ?? -1e4)) / HOP, 0, 1)); this.o.forEach((b, p) => { const q = place(p, this.dz), o = p + this.d, f = o >= 0 && o < N ? place(o, this.dz) : { x: q.x, z: q.z + this.d * 2 }, a = this.at2({ x: lerp(f.x, q.x, k), z: lerp(f.z, q.z, k) + (this.land ? .78 : .96) }, 0), v = this.k[p] * x2, hot = v >= GOLD ? 1 + Math.sin(now / 170) * .07 : 1; this.stub(c, a.x, a.y, v, s * (b === this.me ? 1.2 : 1), hot); });
    for (const [b, kn] of this.known) { if (now - kn.t > 2300) { this.known.delete(b); continue; } const e = this.B.get(b); if (e) { const q = this.at2(e, 1.75); tag({ x: q.x, y: q.y - 24 }, kn.id === g.id ? 'On te voit' : g.name(kn.id), kn.id); }; }
    for (const e of this.off) if (e.k === 'dehors' && now - e.t < 1000) { const u = (now - e.t) / 1000; tag(this.at2({ x: clamp(e.x + u * 2, -3, 2.6), z: e.z }, 1.8 + u), e.id === g.id ? 'Toi' : g.name(e.id), e.id, 15); } else if (e.k === 'servi' && e.v) { const u = (now - e.t) / 1000, p = this.at2(e, 1.9 + u * .9); c.globalAlpha = clamp((.9 - u) * 4, 0, 1); this.stub(c, p.x - 10, p.y, e.v, s * 1.15); c.globalAlpha = 1; }
    if (this.point) { const u = (now - this.point.t) / 420, e = this.B.get(this.point.b); if (u > 1 || !e) { if (u > 1) this.point = null; } else { const p = this.at2(e, 1.1); c.strokeStyle = COL[1]; c.lineWidth = 5; c.beginPath(); c.arc(p.x, p.y, this.unit * lerp(1.2, .72, ease.out(u)), 0, 7); c.stroke(); } }
    // Le sens de la file, peint au sol dans les tournants
    for (let i = 0; i < 3; i++) { const q = this.at2({ x: i % 2 ? -1.62 : 3.52, z: (i - 1) * this.dz }, 0), s = this.unit * .15; line(c, T.dark ? '#7C8493' : '#B4BAC4', s * .7, [q.x - s, q.y + s * .5 * this.d], [q.x, q.y - s * .5 * this.d], [q.x + s, q.y + s * .5 * this.d]); }
    // Moi : une flèche au-dessus de la tête, et mon nom les premières secondes
    const e = this.B.get(this.me); if (e) { const p = this.at2(e, 1.75), y = p.y + Math.sin(now / 200) * 3; c.fillStyle = g.color(g.id); c.beginPath(); c.moveTo(p.x - 9, y - 11); c.lineTo(p.x + 9, y - 11); c.lineTo(p.x, y); c.fill(); if (t < 1.4 || now - this.meAt < 1500) tag({ x: p.x, y: y - 24 }, 'Toi', g.id); }
    // Le guichet qui sert, et le temps avant le prochain
    const z = this.dz * 1.5, b = this.at2({ x: -3.5, z: -z * this.d }, this.land ? 2.5 : 2.65), panne = live(this.plan, 'panne', t), fr = clamp((this.nx - g.now()) / Math.max(400, this.nx - this.nx0), 0, 1), r = this.land ? 11 : 14; if (t > 0 && !panne) { dot(c, b.x, b.y, r + 3, T.panel); c.strokeStyle = T.line; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.y, r - 1, 0, 7); c.stroke(); c.strokeStyle = COL[1]; c.lineCap = 'round'; c.beginPath(); c.arc(b.x, b.y, r - 1, -Math.PI / 2, -Math.PI / 2 + (1 - fr) * Math.PI * 2); c.stroke(); } else if (panne) { dot(c, b.x, b.y, r + 3, COL[1]); line(c, '#fff', 4, [b.x - 6, b.y - 6], [b.x + 6, b.y + 6]); line(c, '#fff', 4, [b.x + 6, b.y - 6], [b.x - 6, b.y + 6]); }
    const w = this.plan.find(e => e.k === 'autre'), left = w.t - t; if (left > 0 && left < 4.2) { const q = this.at2({ x: -3.5, z: z * this.d }, this.land ? 2.5 : 2.65), h = 1 + Math.sin(now / 90) * .1; dot(c, q.x, q.y, 17 * h, COL[3]); text(c, String(Math.ceil(left)), q.x, q.y + 1, 18 * h, '#16181D', { w: 800 }); }
  }
  hud(c, now, t) {
    const { g, land } = this, A = g.area, x = land ? A.x + 50 : A.x + A.w / 2, mw = land ? 100 : A.w - 30, e = this.plan.find(e => t >= e.t && t < e.t + Math.max(2.6, LONG[e.k])), w = this.plan.find(e => e.k === 'autre'), left = Math.max(0, SECS - t), pre = w.t - t; let s = 'Prends les bons tickets', sub = 'Et touche les resquilleurs', col = T.ink;
    if (this.fin) { s = 'Bas les masques'; sub = ''; } else if (this.wait > now) { s = this.wait - now > 0 && this.why ? 'Dehors !' : 'Servi !'; sub = this.why ?? 'Tu changes de tête'; col = this.why ? COL[1] : T.dark ? '#A9C95B' : '#6F9120'; } else if (e) { [s, sub] = SAY[e.k]; col = e.k === 'vigile' || e.k === 'panne' ? COL[1] : T.ink; if (this.said !== e.k) { this.said = e.k; if (e.k !== 'autre') { g.sfx(e.k === 'vigile' ? 'warn' : 'flag', { vol: .6 }); g.buzz('click'); } } } else if (pre > 0 && pre < 4.2) { s = 'L\'autre guichet va ouvrir'; sub = 'Il vaudra mieux être derrière'; if (Math.ceil(pre) !== this.sec2) { this.sec2 = Math.ceil(pre); g.sfx('cloche4', { vol: .5 }); } } else if (left < SHUT) { s = 'On ferme !'; sub = 'Tous les points comptent double'; col = COL[1]; if (this.said !== 'fin') { this.said = 'fin'; g.sfx('flag', { vol: .8 }); g.buzz('twice'); } } else if (now - (this.hurt ?? -1e4) < 1300) { s = 'On t\'a doublé !'; sub = 'Regarde bien qui'; } if (!(this.wait > now)) this.why = null;
    if (land) { this.wrap(c, s, x, A.y + 52, 17, mw, col, 800); if (sub) this.wrap(c, sub, x, A.y + 122, 13, mw, T.sub, 600); } else { text(c, s, x, A.y + 14, 22, col, { w: 800, max: mw }); if (sub) text(c, sub, x, A.y + 37, 14, T.sub, { w: 600, max: mw }); }
    if (!this.fin) { const k = clamp(left / SECS, 0, 1), sec = Math.ceil(left); if (land) text(c, String(Math.min(SECS, sec)), x, A.y + A.h - 26, 26, left < SHUT ? COL[1] : T.ink, { w: 800 }); else { box(c, A.x + 12, A.y + 54, A.w - 24, 5, 2.5, T.line); box(c, A.x + 12, A.y + 54, Math.max(5, (A.w - 24) * k), 5, 2.5, left < SHUT ? COL[1] : T.ink); } if (sec < 6 && sec > 0 && sec !== this.sec) { this.sec = sec; g.sfx('tick', { vol: .5 }); } }
    if (this.fin) return; const p = this.o.indexOf(this.me), x2 = mult(this.plan, t), k = clamp(1 - (this.cd - now) / Math.max(1, this.cd - this.cd0), 0, 1);
    for (const b of this.b) { const q = p - b.m * this.d, ok = p >= 0 && q >= 0 && q < N && t >= 0, on = this.hit?.m === b.m && now - this.hit.t < 130, z = on ? .95 : 1, main = b.m > 0, f = main ? g.color(g.id) : T.panel, ink = main ? onColor(g.id) : T.ink; c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(z, z); c.globalAlpha = ok ? 1 : .4; box(c, -b.w / 2, -b.h / 2, b.w, b.h, 18, f); if (k < 1 && ok) { c.save(); c.beginPath(); c.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 18); c.clip(); c.globalAlpha = .28; c.fillStyle = main ? '#000' : T.sub; c.fillRect(-b.w / 2 + b.w * k, -b.h / 2, b.w, b.h); c.restore(); }
      const X = -b.w * .2, Y = -b.h * .13; c.strokeStyle = c.fillStyle = ink; c.lineWidth = 4.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (main) { c.moveTo(X - 17, Y + 9); c.quadraticCurveTo(X, Y - 20, X + 15, Y + 4); c.moveTo(X + 17, Y - 9); c.lineTo(X + 15, Y + 6); c.lineTo(X + 1, Y + 2); } else { c.moveTo(X + 17, Y); c.lineTo(X - 15, Y); c.moveTo(X - 5, Y - 11); c.lineTo(X - 16, Y); c.lineTo(X - 5, Y + 11); } c.stroke(); if (ok) { if (main) box(c, b.w * .22 - 21, Y - 17, 42, 34, 10, T.panel); this.stub(c, b.w * .22, Y, this.k[q] * x2, 25); } text(c, main ? 'Doubler' : 'Laisser passer', 0, b.h * .31, 14, ink, { w: 700, max: b.w - 10 }); c.restore(); c.globalAlpha = 1; }
  }
  wrap(c, s, x, y, z, w, col, W) { c.font = `${W} ${z}px Lexend, sans-serif`; const l = ['']; for (const m of s.split(' ')) { const v = l.at(-1) ? l.at(-1) + ' ' + m : m; if (c.measureText(v).width > w && l.at(-1)) l.push(m); else l[l.length - 1] = v; } l.forEach((e, i) => text(c, e, x, y + (i - (l.length - 1) / 2) * z * 1.25, z, col, { w: W, max: w })); }
  draw(c, dt) {
    const g = this.g, now = performance.now(), t = this.t(); if (!g.demo) fine.feel(dt); if (!this.o.length) return; if (this.pilot) this.auto(now, t); if (!this.scene(c, dt, now, t)) text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, g.H / 2, 18, T.ink, { max: g.W - 40 }); this.over(c, now, t); this.hud(c, now, t);
  }
  /** Partie jouée toute seule, pour les essais. */
  auto(now, t) { if (!this.on_ || this.me === null || now < (this.nextA ?? 0)) return; this.nextA = now + 300; const p = this.o.indexOf(this.me), f = p - this.d, r = p + this.d, v = q => q >= 0 && q < N ? this.k[q] - this.k[p] : -9; if (lit(this.plan, p, t)) return; if (now > (this.nextX ?? 6000) && Math.random() < .06) { this.nextX = now + 9000; const l = this.o.filter(b => b !== this.me); this.tell(l[Math.floor(Math.random() * l.length)]); return; } if (v(f) >= 0) this.act(1); else if (v(r) > 1) this.act(-1); if (this.cd > now) this.nextA = now + 1800; }
}
const q0 = g => ({ x: g.W / 2, y: g.area.y + g.area.h * .4 });
file.demo = [5.4, (c, t) => {
  const wood = T.dark ? '#7A5A3A' : '#C99E68', G = T.dark ? '#A9AFBA' : '#A4ABB7', stub = (x, y, v) => { box(c, x - 7, y - 5, 14, 10, 3, v < 0 ? COL[1] : v > 5 ? COL[3] : T.ink); text(c, v < 0 ? '\u2212' + -v : String(v), x, y + .5, 7.500, v > 5 ? '#16181D' : v < 0 ? '#fff' : T.bg, { w: 800 }); }; c.save(); c.translate(0, -4); c.scale(1.05, 1.05); for (const x of [6, 16]) box(c, x, 44, 1.6, 16, 0, wood); box(c, 3, 40, 17, 6, 1.500, COL[1]); for (const i of [1, 3]) box(c, 3 + i * 3.4, 40, 3.4, 6, 0, '#F4F4F2'); box(c, 5, 58, 13, 20, 2, wood); box(c, 3, 78, 94, 4, 2, T.cell);
  const serve = 3.5, u = k01(t, .9, 1.4), w = k01(t, serve, serve + .4), step = ease.io(w) * 20, gone = k01(t, serve, serve + .4), xs = [32, 52, 72, 92], me = lerp(72, 52, ease.io(u)) - step - (0), other = lerp(52, 72, ease.io(u)) - step, hop = Math.sin(u * Math.PI) * 22; const man = (x, y, col, a = 1, hat = '#3B414C') => { c.globalAlpha = a; box(c, x - 7.500, y - 15, 15, 15, 3.500, col); box(c, x - 9, y - 17, 18, 3, 1.500, hat); box(c, x - 5.500, y - 22, 11, 6, 2, hat); eyes(c, x - 2, y - 9, 2.700, -1, 0); c.globalAlpha = 1; };
  man(32 - gone * 22, 78, G, 1 - gone, '#8C5B3E'); man(other, 78, G, 1, '#5E6E8C'); man(92 - step, 78, G, 1, '#7A4A5E'); man(me, 78 - hop, t < 4.4 ? COL[1] : COL[1]); if (w > 0) man(112 - step, 78, G, 1, '#D2BC8E');
  const S = [1, 6, 2, -2]; S.forEach((v, i) => { const x = xs[i] - step; if (i || !gone) stub(x, 48, v); }); if (t > 4 && t < 5.2) { const k = k01(t, 4, 5.1); c.globalAlpha = 1 - k * k; text(c, '+6', 32, 34 - k * 14, 15, T.ink, { w: 800 }); c.globalAlpha = 1; } if (t > 1.5 && t < 2.5) text(c, '!', other, 30 + Math.sin(t * 20), 13, COL[1], { w: 800 }); c.restore();
}];
