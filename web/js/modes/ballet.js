// Le ballet : une troupe de dix-huit danseurs tous pareils, et chacun y tient une place en secret.
// Il faut danser en mesure pour rester invisible, tout en guettant celui qui se trompe : il reçoit une tomate.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, sac, clamp, lerp, ease, inRect } from '../core/util.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { box, dot, line, k01 } from '../core/mini.js';
import { hero, craft } from '../core/ring.js';
import { PAL, fine } from './arena.js';
import { plan, announce, chip, READ } from './regles.js';

const N = 18, BEATS = 40, BARS = BEATS / 4, ACTS = 3, LAG = 130, OK = 240, STEP = 430, BOW = 900, LOAD = 2600, FLY = 360, TEMPO = [.76, .68, .6], INK = [.09, .095, .115], WHITE = [.97, .97, .97];
const LEFT = 1, RIGHT = 2, UP = 3, SPIN = 4, HUE = [0, 5, 7, 3, 6], KINDS = ['miroir', 'memoire', 'canon', 'poursuite', 'presto'];
/** Les places : des rangs de cinq et de quatre, en quinconce. Le rang 0 est devant. */
const PLACE = [5, 4, 5, 4].flatMap((n, r) => Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 1.6, z: 2.9 - r * 2, r })));
const DRESS = ['tutu', 'poule', 'robot', 'pirate', 'pingouin', 'chef'];
/** Le temps qui passe : chaque acte accélère un peu. */
const pace = (act, k) => TEMPO[act] * (k === 'presto' ? .84 : 1), when = (act, k, b) => { const p = pace(act, k); return 1000 * p * (b - .0018 * b * b); }, beatAt = (act, k, ms) => { const y = ms / 1000 / pace(act, k), D = 1 - 4 * .0018 * y; return D < 0 ? 99 : (1 - Math.sqrt(D)) / .0036; };
/** La chorégraphie d'un acte : quarante temps, 0 pour un repos. */
const steps = (seed, act, k) => { const r = rng(mix(seed, 600 + act)), bar = i => { const m = () => 1 + r.int(4), a = m(), b = m(), c = m(); return i < 2 && !act ? [a, 0, b, 0] : r() < .3 ? [a, a, b, 0] : r() < .5 ? [a, b, c, 0] : i > 4 && r() < .5 ? [a, b, a, c] : [a, b, a, 0]; }, out = []; let last; for (let i = 0; i < BARS; i++) { if (k !== 'memoire' || i % 3 === 0 || !last) last = bar(i); out.push(...last); } return out; };
/** Ce que la place p doit faire au temps b. */
const due = (S, k, p, b) => { const m = S[k === 'canon' && PLACE[p].r > 1 ? b - 1 : b] ?? 0; return k === 'miroir' && m < 3 && m ? 3 - m : m; };
/** Un danseur de l'ordinateur n'est pas parfait non plus : en retard, ailleurs, ou perdu. */
const slip = (seed, act, p, b, m) => { if (!m) return { k: 0, o: 0 }; const r = rng(mix(seed + act * 977, p * 64 + b)), x = r(); if (x < .022) return { k: 1 + (m - 1 + 1 + r.int(3)) % 4, o: 0, bad: 1 }; if (x < .04) return { k: 0, o: 0, bad: 1 }; return { k: m, o: x < .065 ? 170 + r() * 130 : (r() + r() - 1) * 75, bad: x < .065 }; };
const plot = seed => plan(seed, ACTS, KINDS, 1, 'double'), hues = seed => sac(seed, DRESS, ACTS, 31);

export const ballet = {
  id: 'ballet', name: 'Le ballet', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Danse en mesure pour te fondre dans la troupe, et jette une tomate à qui se trompe.',
  how: 'Tu es l\'un des dix-huit danseurs, et toi seul sais lequel. Suis les pas en haut de l\'écran avec les quatre boutons, pile en mesure : quatre temps sans faute rapportent un point. Les danseurs de l\'ordinateur se trompent aussi, mais rarement. Touche un danseur pour lui lancer une tomate : trois points si c\'est un joueur, un point de moins sinon. Une rose à tes pieds ? Touche ton danseur pour saluer : trois points, mais tout le monde te voit t\'arrêter.',
  art: Q(8, 8, 8, 'P', 1.800) + P('M3.500 17.500Q12 11 20.500 17.500Q12 20.500 3.500 17.500Z', 'R') + O(12, 5.500, 2.300, 'K') + L('M8 11L3.500 6.500M16 11L20.500 6.500', 'P', 2) + L('M10.500 19V22M13.500 19V22', 'P', 1.800) + O(10.300, 11.300, 1, 'K') + O(13.700, 11.300, 1, 'K'),
  server(s) {
    const rules = plot(s.seed); let a = -1, k, S = [], ph = '', go = 0, end = 0, bar = 0, at = new Map(), log = new Map(), sick = new Map(), load = {}, won = {}, roses = [], calls = [];
    const mult = () => k === 'double' ? 2 : 1, add = (id, v) => { s.add(id, v); won[id] = (won[id] ?? 0) + v; }, who = p => [...at].find(([, v]) => v === p)?.[0], free = () => { const u = [...at.values()], l = Array.from({ length: N }, (_, i) => i).filter(i => !u.includes(i) && !roses.some(e => e.p === i)); return s.rng.pick(l); };
    const start = () => {
      if (++a >= ACTS || s.alive().length < 1) return s.end(.3); k = rules[a] ?? null; S = steps(s.seed, a, k); const l = s.rng.shuffle(Array.from({ length: N }, (_, i) => i)); at = new Map(s.alive().map(id => [id, l.pop()])); log = new Map(); sick = new Map(); won = {}; roses = []; bar = 0; ph = 'play';
      go = Math.round(Math.max(s.now(), s.at) + (k ? READ + 1500 : 3000)); end = go + when(a, k, BEATS) + 500; const many = s.ids.length > 3 ? 1 : 2; calls = s.alive().flatMap(id => Array.from({ length: many }, (_, i) => [5 + i * 16 + s.rng.int(many > 1 ? 13 : 28), id])).sort((x, y) => x[0] - y[0]);
      s.all({ a, k, go, end, hu: [...at.values()] }); for (const [id, p] of at) s.to(id, { me: p });
    };
    const finish = () => { ph = 'fin'; s.all({ z: [...at], won }); s.after(3.8, start); };
    return {
      init: start, lost(id) { const p = at.get(id); at.delete(id); if (p !== undefined) s.all({ hu: [...at.values()] }); if (!s.alive().length) s.end(.2); },
      on(id, d) {
        const now = s.now(), p = at.get(id); if (ph !== 'play') return;
        if (Array.isArray(d.m) && p !== undefined) { const [b, m, o] = d.m; if (!Number.isInteger(b) || b < 0 || b >= BEATS || !(m > 0 && m < 5) || !(Math.abs(o) < 700)) return; const l = log.get(id) ?? log.set(id, {}).get(id); if (l[b]) return; l[b] = [m, o]; s.all({ m: [p, b, m, Math.round(o)] }); }
        else if (d.b && p !== undefined) { const i = roses.findIndex(e => e.p === p && now < e.t); if (i < 0) return; roses.splice(i, 1); s.all({ bw: p }); add(id, 3 * mult()); s.to(id, { v: 3 * mult(), rose: 1 }); }
        else if (Number.isInteger(d.x) && d.x >= 0 && d.x < N && d.x !== p && now >= go && now >= (load[id] ?? 0)) {
          load[id] = now + LOAD - 80; s.all({ x: [d.x, id] }); const A = a, P0 = d.x; s.after(FLY / 1000, () => {
            if (A !== a || ph !== 'play') return; const v = who(P0); if (v === undefined) { add(id, -1); s.all({ h: [P0, id, -1, 1] }); return; } add(id, 3 * mult()); at.delete(v); s.all({ h: [P0, id, v, 3 * mult()] });
            s.after(1.9, () => { if (A !== a || ph !== 'play' || !s.alive().includes(v)) return; const q = free(); at.set(v, q); sick.set(v, Math.ceil(beatAt(a, k, s.now() - go))); s.all({ hu: [...at.values()] }); s.to(v, { me: q }); });
          });
        }
      },
      tick() {
        if (ph !== 'play') return; const now = s.now(), b = beatAt(a, k, now - go); if (now >= end) return finish(); if (now < go) return;
        // Quatre temps sans faute : un point
        while (bar < BARS && now > go + when(a, k, bar * 4 + 3) + 520) { for (const [id, p] of at) { if ((sick.get(id) ?? -1) > bar * 4) continue; const l = log.get(id) ?? {}; let ok = true, n = 0; for (let i = bar * 4; i < bar * 4 + 4; i++) { const m = due(S, k, p, i); if (m) { n++; if (l[i]?.[0] !== m || Math.abs(l[i][1]) > OK + 30) ok = false; } else if (l[i]) ok = false; } if (ok && n) { add(id, mult()); s.to(id, { v: mult(), bar }); } } bar++; }
        // Les roses : pour chacun à son tour, et toujours aussi pour des danseurs de l'ordinateur
        while (calls.length && b >= calls[0][0]) { const [, id] = calls.shift(), p = at.get(id); if (p === undefined) continue; const till = now + 3600, l = [p]; for (let i = 0; i < 2; i++) { const q = free(); if (l.includes(q)) continue; l.push(q); if (s.rng() < .7) s.after(.7 + s.rng() * 2.2, () => { const j = roses.findIndex(e => e.p === q); if (j >= 0 && ph === 'play') { roses.splice(j, 1); s.all({ bw: q }); } }); } for (const q of l) roses.push({ p: q, t: till }); s.all({ rs: s.rng.shuffle(l), t: Math.round(till) }); }
        roses = roses.filter(e => now < e.t + 200);
      },
    };
  },
  client: g => new Stage(g),
  bot(b) {
    const slack = 1 - b.level, rules = plot(b.seed); let a = -1, k, S = [], go = 1e15, end = 0, me = null, nextB = 0, hu = [], fear = [], shot = 0, jobs = [], busy = 0; const later = (ms, f) => jobs.push([b.now() + ms, f]);
    /** Une faute remarquée : à la deuxième, il lance. */
    const spot = p => { if (p === me || b.rng() > .2 + b.level * .55) return; fear[p] = (fear[p] ?? 0) + 1; if (fear[p] >= 1.6 && b.now() > shot) { shot = b.now() + LOAD + 200 + b.rng() * 1500 + slack * 1500; fear[p] = 0; later(350 + b.rng() * 700, () => b.send({ x: p })); } };
    return {
      on(f, d) {
        if (f !== -1) return; if (d.a !== undefined) { a = d.a; k = d.k; S = steps(b.seed, a, k); go = d.go; end = d.end; me = null; nextB = 0; fear = []; jobs = []; shot = go + 3000 + b.rng() * 3000; } if (d.hu) hu = d.hu; if (d.me !== undefined) { me = d.me; nextB = Math.max(nextB, Math.ceil(beatAt(a, k, b.now() - go))); }
        if (d.h) { fear[d.h[0]] = 0; if (d.h[2] === b.id) me = null; } if (d.rs && d.rs.includes(me) && b.rng() < .45 + slack * .3) later(500 + b.rng() * 1800, () => { b.send({ b: 1 }); busy = b.now() + BOW; }); if (d.m && a >= 0) { const [p, i, m, o] = d.m; if (due(S, k, p, i) !== m || Math.abs(o) > 190) spot(p); } if (d.z) { go = 1e15; jobs = []; }
      },
      tick() {
        const now = b.now(); for (const j of jobs.filter(j => now >= j[0])) { jobs.splice(jobs.indexOf(j), 1); j[1](); } if (now < go - 300 || now > end) return;
        while (nextB < BEATS && now > go + when(a, k, nextB) - 160) { const i = nextB++; for (let p = 0; p < N; p++) if (!hu.includes(p) && slip(b.seed, a, p, i, due(S, k, p, i)).bad) later(LAG + 160, () => spot(p)); if (me === null || busy > now) continue; let m = due(S, k, me, i); if (!m) { if (b.rng() < slack * .04) m = 1 + b.rng.int(4); else continue; } const x = b.rng(), miss = .015 + slack * .09; if (x < miss) continue; if (x < miss * 2.2) m = 1 + b.rng.int(4); const o = (b.rng() + b.rng() - 1) * (70 + slack * 210); later(160 + o, () => { if (me !== null) b.send({ m: [i, m, o] }); }); }
        for (let p = 0; p < N; p++) if (fear[p]) fear[p] = Math.max(0, fear[p] - .0025);
      },
    };
  },
};

class Stage {
  constructor(g) { this.g = g; this.sc = new Scene(); this.sc.ground.mode = 3; this.a = -1; this.me = null; this.M = new Map(); this.bows = new Map(); this.splash = new Map(); this.tom = []; this.roses = []; this.bits = []; this.hu = []; this.cams = {}; this.dress = hues(g.seed); this.pads(); }
  layout() { this.cams = {}; this.pads(); }
  close() { this.sc.close(); }
  get on_() { const n = this.g.now(); return this.g.live() && n < this.end && !this.fin; }
  pads() {
    const A = this.g.area, land = this.land = A.w > A.h * 1.1; if (land) { const q = clamp((A.h - 60) / 3, 56, 82), x = A.x + A.w - q * 2 - 14, y = A.y + A.h - q * 2 - 16; this.b = [null, { x, y: y + q + 8 }, { x: x + q + 8, y: y + q + 8 }, { x, y }, { x: x + q + 8, y }].map(e => e && { ...e, w: q, h: q }); this.zone = { x: A.x + 4, y: A.y + 62, w: A.w - q * 2 - 30, h: A.h - 64 }; this.bar_ = { x: A.x + 8, y: A.y + 2, s: 50 }; this.ammo = { x: x + q + 4, y: y - 36 }; }
    else { const w = Math.min(A.w - 20, 440), q = (w - 24) / 4, x = A.x + (A.w - w) / 2, y = A.y + A.h - 82; this.b = [null, 0, 3, 1, 2].map((c, i) => i ? { x: x + c * (q + 8), y, w: q, h: 74 } : null); this.zone = { x: A.x, y: A.y + 72, w: A.w, h: A.h - 72 - 92 }; this.bar_ = { x: A.x + Math.max(15, (A.w - 362) / 2), y: A.y + 5, s: 50 }; this.ammo = { x: A.x + A.w - 32, y: A.y + 98 }; }
  }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = g.now(), t = performance.now();
    if (d.a !== undefined) { this.a = d.a; this.k = d.k; this.go = d.go; this.end = d.end; this.S = steps(g.seed, d.a, d.k); this.M = new Map(); this.bows = new Map(); this.splash = new Map(); this.tom = []; this.roses = []; this.fin = null; this.me = null; this.mine = {}; this.marks = {}; this.snd = 0; this.load = 0; this.good = -1; this.won = {}; g.side = `Acte ${d.a + 1} sur ${ACTS}`; g.sfx('flag', { vol: .5 }); }
    if (d.hu) this.hu = d.hu; if (d.me !== undefined) { const late = this.back; this.me = d.me; this.meAt = t; this.back = 0; this.from = late ? Math.ceil(this.pos(now)) : 0; if (late) { g.sfx('join', { vol: .6 }); g.buzz('click'); } }
    if (d.m) { const [p, b, m, o] = d.m; if (p !== this.me) this.M.set(p * 64 + b, { k: m, o }); }
    if (d.rs) { for (const p of d.rs) this.roses.push({ p, t, till: d.t }); g.sfx('swish', { vol: .3, rate: .8 }); if (d.rs.includes(this.me)) { g.buzz('click'); g.sfx('pick', { vol: .7 }); } }
    if (d.bw !== undefined) { this.roses = this.roses.filter(e => e.p !== d.bw); if (d.bw !== this.me || !(this.bows.get(d.bw) > t - BOW)) this.bows.set(d.bw, t); g.sfx('pass', { vol: .3 }); }
    if (d.x) this.lob(...d.x); if (d.h) this.splat(...d.h);
    if (d.v !== undefined) { const p = this.spot2(this.me ?? 0, 1.9); g.gain(d.v, p.x, p.y, { size: d.rose ? 38 : 24 }); if (d.rose) { g.sfx('win', { vol: .5 }); g.buzz('heavy'); } else { this.good = d.bar; g.buzz('tick'); } }
    if (d.z) { this.fin = { l: d.z, t }; this.won = d.won; g.sfx('done', { vol: .8 }); g.buzz('heavy'); }
  }
  pos(now) { return beatAt(this.a, this.k, now - this.go); }
  lob(p, id) { const g = this.g; if (id !== g.id) { this.tom.push({ p, id, t: performance.now() }); g.sfx('swish', { vol: .2, rate: 1.4 }); } }
  splat(p, by, v, pts) {
    const g = this.g, t = performance.now(), q = this.spot2(p, 1), human = v >= 0; this.splash.set(p, { t, v, by }); this.tom = this.tom.filter(e => e.p !== p); for (let i = 0; i < 12; i++) { const a = PLACE[p]; this.bits.push({ x: a.x, y: .9, z: a.z + .5, u: (Math.random() - .5) * 6, v: 2 + Math.random() * 4, w: Math.random() * 4, t: 0 }); } g.sfx('splash', { vol: v === g.id || by === g.id ? .8 : .35, rate: 1.2 });
    if (by === g.id) { if (human) { g.gain(pts, q.x, q.y - 40, { size: 42, color: COL[SLOT[v]] }); g.buzz('heavy'); } else { g.fx.text(q.x, q.y - 40, '\u22121', COL[1], 32); g.sfx('bad', { vol: .6 }); g.buzz('click'); } } if (v === g.id) { this.me = null; this.back = t + 1900; g.sfx('crash', { vol: .8 }); g.buzz('fall'); g.fx.shake(16); }
  }
  spot2(p, y = 1) { const a = PLACE[p]; return this.sc.vp ? this.sc.spot(a.x, y, a.z) : { x: this.g.W / 2, y: this.g.H / 2 }; }
  down(p) {
    if (!this.on_ || this.a < 0) return; const i = this.b.findIndex(b => b && inRect(p, b, 4)); if (i > 0) return this.press(i); const now = this.g.now(); if (now < this.go) return; let best = -1, d = Math.max(30, this.unit * .95); for (let j = 0; j < N; j++) { const q = this.spot2(j, .6), e = Math.hypot(q.x - p.x, q.y - p.y); if (e < d) { d = e; best = j; } } if (best < 0) return; if (best === this.me) this.bow(); else this.shoot(best);
  }
  key(e) { const i = { ArrowLeft: 1, ArrowRight: 2, ArrowUp: 3, ArrowDown: 4 }[e.key]; if (i && this.on_) this.press(i); else if (e.key === ' ' && this.on_) this.bow(); }
  /** Un pas : il compte pour le temps le plus proche. */
  press(m) {
    const g = this.g, now = g.now(), t = performance.now(); this.hit = { m, t }; g.buzz('tick'); if (this.me === null || this.bows.get(this.me) > t - BOW) return; const b = Math.round(this.pos(now)); if (b < 0 || b >= BEATS || b < (this.from ?? 0) || this.mine[b]) return; const o = Math.round(now - this.go - when(this.a, this.k, b)); this.mine[b] = { k: m, o }; const w = due(this.S, this.k, this.me, b), ok = w === m && Math.abs(o) <= OK; this.marks[b] = ok ? 1 : -1; if (!ok) { g.sfx('bad', { vol: .3 }); g.buzz('heavy'); } g.send({ m: [b, m, o] });
  }
  bow() { const g = this.g; if (!this.roses.some(e => e.p === this.me && g.now() < e.till)) return; this.bows.set(this.me, performance.now()); this.roses = this.roses.filter(e => e.p !== this.me); g.send({ b: 1 }); g.buzz('click'); }
  shoot(p) { const g = this.g, t = performance.now(); if (t < this.load) { g.sfx('bad', { vol: .2 }); return; } if (this.back) return; this.load = t + LOAD; this.tom.push({ p, id: g.id, t }); g.send({ x: p }); g.sfx('swish', { vol: .6 }); g.buzz('click'); }
  /** Ce que fait la place p au temps b, et avec quel écart. */
  step(p, b) { if (p === this.me) return this.mine[b]; if (this.hu.includes(p)) return this.M.get(p * 64 + b); const m = due(this.S, this.k, p, b); return m ? slip(this.g.seed, this.a, p, b, m) : null; }
  dancer(p, now, t) {
    const { sc } = this, a = PLACE[p], id = this.fin ? this.fin.l.find(e => e[1] === p)?.[0] : undefined, h = this.splash.get(p), ht = h ? (t - h.t) / 1000 : 9, mine = p === this.me, dress = this.dress[this.a]; let x = a.x, y = 0, z = a.z, yaw = Math.PI / 2, sq = 0, arms = 0, side = 0, lean = 0;
    const pos = this.pos(now), bow = (t - (this.bows.get(p) ?? -9e9)) / BOW; if (bow < 1) { const k = Math.sin(bow * Math.PI); sq = .55 * k; lean = .3 * k; } else if (!this.fin && pos > -1 && pos < BEATS + 2) { const b0 = Math.floor(pos); for (let b = Math.max(0, b0 - 1); b <= b0 + 1 && b < BEATS; b++) { const m = this.step(p, b); if (!m?.k) continue; const u = (now - this.go - when(this.a, this.k, b) - m.o - (mine ? 0 : LAG)) / STEP; if (u <= 0 || u >= 1) continue; const k = Math.sin(u * Math.PI); if (m.k === LEFT) { x -= k * .52; side = -k; y += k * .16; } else if (m.k === RIGHT) { x += k * .52; side = k; y += k * .16; } else if (m.k === UP) { y += k * .95; arms = k; sq = -.25 * k; } else { yaw += ease.io(u) * Math.PI * 2; y += k * .22; arms = k * .6; } } sq += Math.max(0, .1 - Math.abs(pos - Math.round(pos)) * .4); }
    if (this.fin && id !== undefined) { const u = (t - this.fin.t) / 1000; y += Math.abs(Math.sin(u * 5 + p)) * .7; yaw += Math.sin(u * 3) * .4; arms = 1; } if (ht < .5) x += Math.sin(ht * 50) * .1 * (1 - ht * 2);
    const suit = { tutu: '#E9C3BE', poule: '#F4F4F2', robot: '#9FB4C4', pirate: '#C9A88B', pingouin: '#2C3140', chef: '#D9B79B' }[dress]; let col = rgb(suit); if (id !== undefined) col = PAL[SLOT[id]]; else if (h && h.v >= 0 && ht < 1.9) col = PAL[SLOT[h.v]]; else if (h && ht < 3) col = tint(col, 0); if (T.dark && col[0] > .5 && id === undefined) col = tint(col, -.12);
    if (mine && !this.fin) { sc.put('cyl', a.x, .01, a.z, 1.4, .05, 1.4, PAL[SLOT[this.g.id]], { b: .02 }); }
    z += lean; hero(sc, x, y, z, yaw, col, { s: .95, squash: sq }); const put = craft(sc, x, y - sq * .25, z, yaw, .95), dk = tint(col, -.16);
    if (arms > .05) for (const d of [-1, 1]) put('box', .02, .5, d * .62, .2, .75 * arms, .2, dk, { b: .07 }); else for (const d of [-1, 1]) if (side && Math.sign(side) === -d) put('box', .02, .62, d * .82, .2, .2, .6, dk, { b: .07 }); else put('box', .04, .34, d * .58, .2, .34, .18, dk, { b: .07 });
    if (dress === 'tutu') { const pink = T.dark ? [.78, .42, .44] : [.93, .58, .6]; put('cyl', 0, .24, 0, 1.75, .09, 1.75, pink, { b: .03 }); put('cyl', 0, .33, 0, 1.4, .07, 1.4, tint(pink, .3), { b: .02 }); put('box', -.06, .93, 0, .94, .12, 1.04, INK, { b: .05 }); put('ball', -.1, .98, 0, .46, .44, .46, INK, { b: 0 }); }
    else if (dress === 'poule') { for (const f of [-.22, 0, .22]) put('ball', f, .9, 0, .26, .34 - Math.abs(f) * .3, .2, [.8, .2, .16], { b: 0 }); put('box', .56, .36, 0, .3, .16, .24, [.9, .66, .2], { b: .04 }); put('ball', .52, .2, 0, .14, .24, .16, [.8, .2, .16], { b: 0 }); put('box', -.56, .45, 0, .2, .5, .5, [.86, .86, .84], { b: .07 }); }
    else if (dress === 'robot') { put('box', 0, .95, 0, .5, .08, .5, [.35, .4, .46], { b: .02 }); put('cyl', 0, 1, 0, .07, .34, .07, [.35, .4, .46], { b: 0 }); put('ball', 0, 1.28, 0, .2, .2, .2, [.88, .3, .22], { b: 0 }); put('box', .5, .16, 0, .08, .14, .6, [.3, .34, .4], { b: .01 }); }
    else if (dress === 'pirate') { put('box', -.12, .92, 0, .8, .14, 1.24, INK, { b: .06 }); put('box', -.16, 1.02, 0, .34, .34, .8, INK, { b: .1 }); put('box', .04, 1.08, 0, .04, .18, .22, WHITE, { b: .02 }); put('box', .56, .58, .22, .06, .28, .32, INK, { b: .02 }); put('box', 0, .3, 0, 1.06, .1, 1.06, [.75, .24, .18], { b: .02 }); }
    else if (dress === 'pingouin') { put('box', .3, .06, 0, .5, .42, .8, WHITE, { b: .12 }); put('box', .58, .38, 0, .28, .12, .26, [.9, .55, .2], { b: .04 }); }
    else { put('cyl', -.04, .92, 0, .86, .26, .86, WHITE, { b: .04 }); put('ball', -.04, 1.06, 0, 1.08, .56, 1.08, WHITE, { b: 0 }); put('box', .52, .3, 0, .06, .14, .4, [.75, .24, .18], { b: .03 }); }
    if (h && ht < 2.6) { put('ball', .3, .74, .1, .62, .34, .6, [.8, .18, .12], { b: 0 }); put('ball', .5, .42, -.18, .22, .4, .26, [.8, .18, .12], { b: 0 }); put('cone', .1, .95, .2, .3, .2, .3, [.45, .6, .2], { b: 0 }); }
  }
  frame() {
    const { g, sc } = this, Z = this.demo ? g.area : this.zone, pitch = this.land ? .5 : .66, fov = .44, key = [g.W, g.H, Z.x, Z.y, Z.w, Z.h].join(); let k = this.cams[key]; if (!k) {
      const P0 = [-1, 1].flatMap(d => [[d * 3.95, 0, 3.7], [d * 4.1, this.land ? 2.5 : 2.8, -4.4]]), mid = i => (Math.min(...P0.map(e => e[i])) + Math.max(...P0.map(e => e[i]))) / 2; let X = mid(0), z = mid(2), d = 24; for (let i = 0; i < 18; i++) { sc.view(X, 0, z, d, pitch, g.W, g.H, fov); const p = P0.map(e => sc.spot(...e)), x0 = Math.min(...p.map(e => e.x)), x1 = Math.max(...p.map(e => e.x)), y0 = Math.min(...p.map(e => e.y)), y1 = Math.max(...p.map(e => e.y)), q = sc.spot(X + 1, 0, z).x - sc.spot(X, 0, z).x; X -= (Z.x + Z.w / 2 - (x0 + x1) / 2) / q; z -= (Z.y + Z.h / 2 - (y0 + y1) / 2) / (q * Math.sin(pitch)); d *= Math.max((x1 - x0) / (Z.w - 4), (y1 - y0) / (Z.h - 4)); } k = this.cams[key] = { X, z, d };
    } sc.view(k.X, 0, k.z, k.d, pitch, g.W, g.H, fov); sc.far = k.d * 4; this.unit = sc.spot(1, 0, 0).x - sc.spot(0, 0, 0).x;
  }
  scene(c, dt, now) {
    const { g, sc } = this, t = performance.now(), wood = rgb(T.dark ? '#8A6844' : '#DDB27C'), red = rgb(T.dark ? '#6E2630' : '#A63A44'); this.frame(); sc.clear(); sc.put('box', 0, -.5, -.6, 9.6, .5, 10, wood, { b: .08 }); for (let i = -2; i < 3; i++) sc.put('box', i * 1.92, -.01, -.6, .04, .02, 9.9, tint(wood, -.16), { b: 0 }); sc.put('box', 0, -.5, 4.45, 9.7, .52, .22, tint(wood, -.3), { b: .05 });
    for (let i = 0; i < 13; i++) sc.put('cyl', (i - 6) * .76, 0, -5.1 + (i % 2) * .12, .84, 4.4, .6, i % 2 ? red : tint(red, -.14), { b: .1 }); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) sc.put('cyl', d * (4.75 + i * .1), 0, -4.4 + i * .7, .7, 4.4 - i * .1, .7, i % 2 ? tint(red, -.1) : tint(red, .06), { b: .1 }); for (let i = 0; i < 7; i++) sc.put('ball', (i - 3) * 1.3, 0, 4.1, .3, .26, .3, Math.floor(this.pos(now)) % 2 === i % 2 ? [1, .92, .62] : [.85, .72, .42], { b: 0, pat: 5 });
    for (let p = 0; p < N; p++) this.dancer(p, now, t); this.roses = this.roses.filter(e => now < e.till); for (const e of this.roses) { const a = PLACE[e.p], u = clamp((t - e.t) / 420, 0, 1), x = a.x + .1, z = lerp(6.5, a.z + .82, u), y = Math.sin(u * Math.PI) * 1.6 + .04, put = craft(sc, x, y, z, .5 + (1 - u) * 6, 1.15); put('box', -.2, .03, 0, .62, .07, .07, [.4, .58, .2], { b: .01 }); put('ball', .2, 0, 0, .3, .28, .3, [.85, .2, .24], { b: 0 }); put('ball', .3, .08, 0, .18, .18, .2, [.95, .45, .45], { b: 0 }); }
    this.tom = this.tom.filter(e => t - e.t < FLY + 60); for (const e of this.tom) { const a = PLACE[e.p], u = clamp((t - e.t) / FLY, 0, 1), i = g.ids.indexOf(e.id), X = (i - (g.ids.length - 1) / 2) * 1.5; sc.put('ball', lerp(X, a.x, u), lerp(1, .8, u) + Math.sin(u * Math.PI) * 1.7, lerp(7, a.z + .4, u), .5, .46, .5, [.84, .2, .13], { b: 0 }); sc.put('cone', lerp(X, a.x, u), lerp(1.4, 1.2, u) + Math.sin(u * Math.PI) * 1.7, lerp(7, a.z + .4, u), .24, .12, .24, [.4, .58, .2], { b: 0 }); }
    this.bits = this.bits.filter(b => { b.t += dt; b.v -= 15 * dt; b.x += b.u * dt; b.y += b.v * dt; b.z += b.w * dt; if (b.y < 0) return false; sc.put('box', b.x, b.y, b.z, .15, .15, .15, [.84, .2, .13], { b: .03 }); return true; }); return sc.render(c, this.q ?? fine.q);
  }
  /** Un pas : flèche ou tour sur soi-même. */
  mark(c, m, x, y, s, col) { c.strokeStyle = c.fillStyle = col; c.lineWidth = s * .2; c.lineCap = c.lineJoin = 'round'; if (m === SPIN) { c.beginPath(); c.arc(x, y, s * .36, -.5, 4.300); c.stroke(); const a = -.5, X = x + Math.cos(a) * s * .36, Y = y + Math.sin(a) * s * .36; c.beginPath(); c.moveTo(X + s * .2, Y - s * .06); c.lineTo(X - s * .2, Y - s * .1); c.lineTo(X + s * .02, Y - s * .34); c.fill(); return; } const r = m === LEFT ? Math.PI : m === RIGHT ? 0 : -Math.PI / 2; c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.moveTo(-s * .38, 0); c.lineTo(s * .34, 0); c.moveTo(s * .02, -s * .3); c.lineTo(s * .36, 0); c.lineTo(s * .02, s * .3); c.stroke(); c.restore(); }
  /** La partition : la mesure en cours, puis la suivante en petit. */
  sheet(c, now) {
    const { g } = this, B = this.bar_; if (this.land) box(c, B.x - 14, B.y - 8, 392, B.s + 22, 16, T.bg); const pos = this.pos(now), at = clamp(Math.round(pos), 0, BEATS - 1), bar = Math.floor(at / 4), late = this.k === 'canon' && this.me !== null && PLACE[this.me].r > 1 ? 1 : 0, get = b => this.S[b - late] ?? 0, hidden = b => this.k === 'memoire' && Math.floor(b / 4) % 3 !== 0 && b < BEATS - 4; const card = (b, x, y, s, now_) => { const m = get(b), h = hidden(b), k = this.marks[b], f = h ? T.sub : m ? COL[HUE[m]] : T.cell; box(c, x - s / 2, y - s / 2, s, s, s * .22, f); if (h) text(c, '?', x, y + 1, s * .56, T.bg, { w: 800 }); else if (m) this.mark(c, m, x, y, s * .72, m === UP ? '#16181D' : '#fff'); else dot(c, x, y, s * .08, T.sub); if (b < pos - .3 && now_ && (m || k)) { const good = k === 1; c.globalAlpha = .9; dot(c, x + s * .4, y - s * .4, s * .17, T.bg); dot(c, x + s * .4, y - s * .4, s * .13, good ? T.dark ? '#A9C95B' : '#8DB52B' : COL[1]); c.globalAlpha = 1; } };
    for (let i = 0; i < 4; i++) { const b = bar * 4 + i, x = B.x + B.s / 2 + i * (B.s + 7), y = B.y + B.s / 2 + 4, cur = b === at && pos > -.5; if (cur) { const u = clamp((pos - b + .5) * 2, 0, 1), s = B.s * (1.42 - .28 * u); c.strokeStyle = T.ink; c.lineWidth = 3; c.beginPath(); c.roundRect(x - s / 2, y - s / 2, s, s, s * .24); c.stroke(); } c.globalAlpha = b < at ? .45 : 1; card(b, x, y, B.s * (cur ? 1.06 : .94), true); c.globalAlpha = 1; }
    const x0 = B.x + 4 * (B.s + 7) + 12, s = B.s * .52; if (bar < BARS - 1) for (let i = 0; i < 4; i++) { c.globalAlpha = .75; card(bar * 4 + 4 + i, x0 + s / 2 + i * (s + 5), B.y + B.s / 2 + 4, s); c.globalAlpha = 1; }
  }
  music(now) {
    const g = this.g; if (!g.live() || this.fin || now > this.end) return; while (this.snd < BEATS && now > this.go + when(this.a, this.k, this.snd) - 110) { const b = this.snd++, w = Math.max(0, (this.go + when(this.a, this.k, b) - now) / 1000), m = this.S[b], root = [0, 3, 4, 2][Math.floor(b / 8) % 4]; if (w > .2 && b) continue; if (b % 4 === 0) g.note(root, { vol: .7, when: w }); else if (b % 4 === 2) g.note(root + 2, { vol: .4, when: w }); g.sfx('tap', { vol: b % 4 ? .16 : .3, rate: b % 4 ? 1.5 : 1.1, when: w }); if (m) g.note(root + [0, 5, 7, 10, 8][m], { vol: .5, when: w }); }
  }
  draw(c, dt) {
    const g = this.g, A = g.area, now = g.now(), t = performance.now(), { land } = this; if (!g.demo) fine.feel(dt); if (this.a < 0) return; this.music(now); if (this.back && t > this.back + 3000) this.back = 0; if (this.pilot) this.auto(now, t);
    if (this.me !== null) { const b = Math.floor(this.pos(now) - .4); if (b >= 0 && b < BEATS && b >= (this.from ?? 0) && !this.mine[b] && !this.marks[b] && due(this.S, this.k, this.me, b)) this.marks[b] = -1; } if (!this.scene(c, dt, now)) text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, g.H / 2, 18, T.ink, { max: g.W - 40 });
    if (this.k === 'poursuite' && !this.fin && now > this.go - 200) this.beam(c, now); this.over(c, now, t); const wait = now < this.go - 900, k = this.k ? READ + 1500 : 3000, age = now - (this.go - k); if (!wait || !this.k) if (!this.fin) this.sheet(c, now);
    if (this.fin) { const x = land ? this.zone.x + this.zone.w / 2 : A.x + A.w / 2, top = Object.entries(this.won).sort((a, b) => b[1] - a[1])[0]; if (land) box(c, x - 150, A.y + 4, 300, 64, 14, T.bg); text(c, 'Bas les masques', x, A.y + 24, 24, T.ink, { w: 800 }); if (top && top[1] > 0) text(c, `Meilleur score de l'acte : ${+top[0] === g.id ? 'toi' : g.name(+top[0])}`, x, A.y + 50, 14, T.sub, { w: 600, max: A.w - 30 }); }
    if (!this.fin) this.keys(c, now, t);
    if (now < this.go && age > 0) { if (this.k) announce(c, g, { k: this.k }, age, { x: A.x, y: A.y + 60, w: A.w, h: A.h - 150 }, A.y + 14); const n = Math.ceil((this.go - now) / 1000); if (n < 3 && n > 0 && (!this.k || age > READ)) { const Z = this.zone; box(c, Z.x + Z.w / 2 - 34, Z.y + Z.h / 2 - 34, 68, 68, 18, T.ink); text(c, String(n), Z.x + Z.w / 2, Z.y + Z.h / 2 + 1, 36, T.bg, { w: 800 }); } }
  }
  beam(c, now) { const Z = this.zone, r = this.unit * (this.land ? 1.5 : 1.7), u = now / 1000; c.save(); for (let i = 0; i < 3; i++) { c.beginPath(); c.rect(0, 0, this.g.W, this.g.H); const a = this.sc.spot(Math.sin(u * (.5 + i * .17) + i * 2.1) * 3.2, .5, Math.cos(u * (.43 + i * .13) + i * 1.3) * 2.7); c.moveTo(a.x + r, a.y); c.arc(a.x, a.y, r, 0, Math.PI * 2, true); c.clip('evenodd'); } c.fillStyle = '#0B0D11'; c.globalAlpha = .9; this.land ? c.fillRect(Z.x - 2, 0, Z.w + 52, this.g.H) : c.fillRect(Z.x - 20, Z.y - 2, Z.w + 40, Z.h + 6); c.restore(); }
  over(c, now, t) {
    const g = this.g, tag = (p, s, id, z = 14) => { c.font = `700 ${z}px Lexend, sans-serif`; const w = c.measureText(s).width + 16, x = clamp(p.x, w / 2 + 4, g.W - w / 2 - 4); box(c, x - w / 2, p.y - z * .8, w, z * 1.6, 7, g.color(id)); text(c, s, x, p.y + .5, z, onColor(id), { w: 700 }); };
    if (this.fin) { if (t - this.fin.t > 200) for (const [id, p] of this.fin.l) { const v = this.won[id] ?? 0; tag(this.spot2(p, 2.3), `${id === g.id ? 'Toi' : g.name(id)} ${v < 0 ? '\u2212' : '+'}${Math.abs(v)}`, id, 15); } return; }
    for (const [p, h] of this.splash) { const u = t - h.t; if (u > 2600) this.splash.delete(p); else if (h.v >= 0 && u < 1900) tag(this.spot2(p, 1.9), h.v === g.id ? 'Toi' : g.name(h.v), h.v); }
    if (this.me !== null) { const p = this.spot2(this.me, 1.75), b = Math.sin(t / 200) * 3; if (this.roses.some(e => e.p === this.me)) { const s = 'Salue !', k = 1 + Math.sin(t / 110) * .05; c.save(); c.translate(clamp(p.x, 44, g.W - 44), p.y - 12); c.scale(k, k); box(c, -40, -15, 80, 28, 10, COL[4]); text(c, s, 0, 0, 15, '#16181D', { w: 800 }); c.restore(); } else { c.fillStyle = g.color(g.id); c.beginPath(); c.moveTo(p.x - 8, p.y - 10 + b); c.lineTo(p.x + 8, p.y - 10 + b); c.lineTo(p.x, p.y + b); c.fill(); } if (now < this.go + 600 || t - this.meAt < 1500) tag({ x: p.x, y: p.y - 24 + b }, 'Toi', g.id); }
    else if (this.back) { const Z = this.zone; box(c, Z.x + Z.w / 2 - 104, Z.y + Z.h / 2 - 34, 208, 68, 16, T.ink); text(c, 'Démasqué !', Z.x + Z.w / 2, Z.y + Z.h / 2 - 10, 22, T.bg, { w: 800 }); text(c, 'Tu changes de place', Z.x + Z.w / 2, Z.y + Z.h / 2 + 16, 14, T.bg, { w: 600 }); }
  }
  keys(c, now, t) {
    const { g } = this; this.b.forEach((b, m) => { if (!b) return; const on = this.hit?.m === m && t - this.hit.t < 130, f = COL[HUE[m]], z = on ? .94 : 1; c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(z, z); c.globalAlpha = this.me === null ? .45 : 1; box(c, -b.w / 2, -b.h / 2, b.w, b.h, 18, f); this.mark(c, m, 0, 0, Math.min(b.w, b.h) * .62, m === UP ? '#16181D' : '#fff'); c.restore(); c.globalAlpha = 1; });
    const a = this.ammo, k = clamp(1 - (this.load - t) / LOAD, 0, 1); dot(c, a.x, a.y, 23, T.panel); c.strokeStyle = T.line; c.lineWidth = 4; c.beginPath(); c.arc(a.x, a.y, 21, 0, 7); c.stroke(); c.strokeStyle = COL[1]; c.beginPath(); c.arc(a.x, a.y, 21, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke(); c.globalAlpha = k < 1 ? .4 : 1; dot(c, a.x, a.y + 1, 11, COL[1]); line(c, '#8DB52B', 3, [a.x - 5, a.y - 9], [a.x, a.y - 7], [a.x + 5, a.y - 10]); c.globalAlpha = 1;
  }
  /** Partie jouée toute seule, pour les essais. */
  auto(now, t) { if (!this.on_ || this.me === null) return; const pos = this.pos(now), b = Math.round(pos); if (b >= 0 && b < BEATS && pos >= b - .03 && !this.mine[b] && this.tried !== this.a * 100 + b) { this.tried = this.a * 100 + b; const m = due(this.S, this.k, this.me, b); if (m && Math.random() > .05) this.press(Math.random() < .06 ? 1 + Math.floor(Math.random() * 4) : m); } if (this.roses.some(e => e.p === this.me && t - e.t > 1200)) this.bow(); if (t > (this.nextA ?? 0) && now > this.go + 3000) { this.nextA = t + 3400; const l = this.hu.filter(p => p !== this.me); this.shoot(Math.random() < .6 && l.length ? l[Math.floor(Math.random() * l.length)] : (this.me + 5) % N); } }
}
ballet.demo = [5.6, (c, t) => {
  const B = .7, b = Math.floor(t / B), u = (t % B) / B, seq = [1, 3, 2, 3, 1, 3, 2, 3], k = u < .7 ? Math.sin(u / .7 * Math.PI) : 0, pink = T.dark ? '#D9ADA8' : '#E39590', red = T.dark ? '#6E2630' : '#A63A44'; box(c, 6, 6, 88, 88, 8, red); for (let i = 0; i < 6; i++) box(c, 11 + i * 14, 6, 5, 62, 2, T.dark ? '#7D2E39' : '#B84A54'); box(c, 6, 66, 88, 28, 8, T.dark ? '#8A6844' : '#DDB27C');
  const at = t > 3.9 ? 1 : 0; [[20, 52, 0], [50, 52, 0], [80, 52, 0], [35, 76, 0], [65, 76, 1]].forEach(([x, y, me]) => { let m = seq[b % 8]; if (me && b === 4) m = 3; const X = x + (m === 1 ? -7 : m === 2 ? 7 : 0) * k, Y = y - (m === 3 ? 13 : 2) * k, col = me && at ? COL[1] : pink; box(c, X - 11, Y + 1, 22, 4, 2, T.dark ? '#C7605F' : '#F6D5D2'); box(c, X - 7, Y - 8, 14, 14, 3.500, col); dot(c, X, Y - 10, 3.500, '#16181D'); for (const d of [-1, 1]) { dot(c, X + d * 3, Y - 2, 2, '#fff'); dot(c, X + d * 3, Y - 1.500, 1, '#16181D'); } if (me && at) { dot(c, X - 2, Y - 8, 5, '#D8432C'); dot(c, X + 4, Y - 5, 3, '#D8432C'); } });
  if (t > 3.4 && t < 3.9) { const v = k01(t, 3.4, 3.9); dot(c, lerp(20, 65, v), lerp(100, 70, v) - Math.sin(v * Math.PI) * 26, 5, '#D8432C'); line(c, '#8DB52B', 1.6, [lerp(20, 65, v) - 2, lerp(100, 70, v) - Math.sin(v * Math.PI) * 26 - 4.500], [lerp(20, 65, v) + 2, lerp(100, 70, v) - Math.sin(v * Math.PI) * 26 - 5]); }
}];
