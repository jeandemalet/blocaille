import { T, COL, SLOT, text, rrect } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { PAL, fine } from './arena.js';

/* ---------- La gelée ----------
 * Un cube de gelée glisse tout seul. Le pouce monte ou descend : il s'étire ou s'étale, toujours avec le même volume, pour passer les murs.
 * Le parcours est tiré au sort, le même pour tous : murs, tunnels, murs qui respirent, rails, vents, éclats à ramasser. */
const SECS = 90, AREA = 2.3, MID = 1.5, POW = 1.12, V0 = 9.5, V1 = 13.5, END = 640, HW = 2.5, LANE = 6.1, TALL = 4, WAIT = 1;
/** Hauteur et largeur de la gelée : q de -1 (étalée) à 1 (étirée). */
const high = q => MID * 2 ** (q * POW), wide = q => AREA / high(q);
const f2 = v => Math.round(v * 100) / 100;
class Track {
  constructor(seed) {
    const r = rng(mix(seed, 9470)), bag = [], KINDS = ['mur', 'mur', 'duo', 'duo', 'trio', 'tunnel', 'souffle', 'rails', 'face', 'dos', 'haut', 'large']; this.l = []; let s = 26, was = 0, last = '', tone = r.int(5); const far = lv => { let q; do q = r.range(-1, 1); while (Math.abs(q - was) < .55 + lv * .25); q = Math.abs(q) > .86 ? Math.sign(q) : q; return was = f2(q); };
    for (let n = 0; s < END - 34; n++) {
      const lv = s / END, tol = lerp(.24, .15, lv); if (!bag.length) bag.push(...r.shuffle([...KINDS])); let k = n < 2 ? 'mur' : bag.pop(); if (k === last && k !== 'mur') { bag.unshift(k); k = 'mur'; } if (lv < .16 && ['trio', 'souffle', 'rails'].includes(k)) { bag.unshift(k); k = 'duo'; } last = k; const add = o => this.l.push({ i: this.l.length, tol, tone: [5, 3, 6, 7, 4][tone++ % 5], ...o });
      if (k === 'mur') { add({ k: 'mur', s, e: s + 1, q: far(lv) }); s += 17; }
      else if (k === 'duo' || k === 'trio') { const m = k === 'duo' ? 2 : 3 + (lv > .6), gap = lerp(8.5, 7, lv); for (let i = 0; i < m; i++) { add({ k: 'mur', s, e: s + 1, q: far(lv) }); s += gap; } s += 9; }
      else if (k === 'tunnel') { const q = r() < .5 ? r.range(.45, .9) : r.range(-.9, -.35); was = q; add({ k, s, e: s + 9, q: f2(q), tol: tol + .03 }); s += 25; }
      else if (k === 'souffle') { const a = r.range(-.25, .25); add({ k, s, e: s + 1, q: f2(a), amp: f2(r.range(.55, .72)), T: f2(r.range(1.9, 2.6)), ph: f2(r()), tol: tol + .06 }); was = 0; s += 19; }
      else if (k === 'rails') { add({ k, s, e: s + 9, q: -.52 }); was = -.7; s += 21; }
      else if (k === 'face' || k === 'dos') { add({ k, s, e: s + 17 }); was = k === 'face' ? -1 : 1; s += 27; }
      else { const m = 6; for (let i = 0; i < m; i++) add({ k: 'eclat', s: s + i * 1.7, e: s + i * 1.7, up: k === 'haut' }); was = k === 'haut' ? 1 : -1; s += 19; }
    }
  }
  /** L'ouverture d'un mur à l'instant t. */
  hole(o, t) { return o.k === 'souffle' ? o.q + o.amp * Math.sin((t / o.T + o.ph) * Math.PI * 2) : o.q; }
  /** Ce qui vient devant s : les obstacles à franchir. */
  next(s) { return this.l.find(o => o.e > s && o.k !== 'eclat' && o.k !== 'face' && o.k !== 'dos'); }
}
/** Une gelée : mêmes règles pour le pouce et pour les robots. */
class Jelly {
  constructor(K) { Object.assign(this, { K, t: 0, s: 0, v: 0, q: 0, want: 0, boost: 0, stun: 0, out: 0, done: 0, i: 0, got: new Set(), ev: [], row: 0, broke: new Map(), hits: new Map(), fail: 0 }); }
  to(t) { while (this.t < t - 1e-6) this.step(Math.min(1 / 90, t - this.t)); }
  step(dt) {
    this.t += dt; const K = this.K; this.q += clamp(this.want - this.q, -dt * 9, dt * 9); if (this.done) { this.v = Math.max(0, this.v - 8 * dt); this.s = Math.min(END + 12, this.s + this.v * dt); return; } if (this.out) { if (this.t < this.out) return; this.out = 0; this.v = 4; this.ev.push(['repart']); }
    let top = lerp(V0, V1, clamp(this.s / END, 0, 1)); this.boost = Math.max(0, this.boost - dt); if (this.boost) top += 4.5; const l = K.l; while (this.i < l.length && l[this.i].e < this.s - 14) this.i++; let q = this.q, wind = null, tun = null; for (let i = this.i; i < l.length && l[i].s < this.s + 3; i++) { const o = l[i]; if (this.s >= o.s && this.s <= o.e) { if (o.k === 'face') { wind = o; top *= lerp(1.38, .42, (q + 1) / 2); } else if (o.k === 'dos') { wind = o; top *= lerp(.55, 1.45, (q + 1) / 2); } else if (o.k === 'tunnel' && !this.broke.has(o.i)) { tun = o; const c = clamp(q, o.q - o.tol, o.q + o.tol); if (Math.abs(this.want - c) > .22) top *= .5; this.q = q = c; } } } this.wind = wind; this.tun = tun;
    if (this.stun > 0) { this.stun -= dt; this.v += (0 - this.v) * Math.min(1, dt * 5); } else this.v += clamp(top - this.v, -26 * dt, (wind ? 26 : 15) * dt); const was = this.s, r = .5; this.s = Math.max(0, this.s + this.v * dt);
    for (let i = this.i; i < l.length && l[i].s < this.s + 3; i++) {
      const o = l[i]; if (o.k === 'eclat') { if (!this.got.has(o.i) && Math.abs(o.s - this.s) < .75 && (o.up ? high(q) > 2.35 : wide(q) > 2.25)) { this.got.add(o.i); this.boost = Math.min(1.6, this.boost + .28); this.ev.push(['eclat', o]); } continue; }
      if (o.k === 'rails') { if (this.s > o.s + .4 && this.s < o.e - .2 && q > o.q + .1) { this.out = this.t + WAIT; this.fell = this.t; this.at0 = o.s - 4.5; this.boost = 0; this.row = 0; this.fail++; this.ev.push(['tombe', this.s]); this.s = this.at0; this.v = 0; return; } continue; }
      if (o.k !== 'mur' && o.k !== 'tunnel' && o.k !== 'souffle') continue; const face = o.s - r; if (was <= face && this.s > face && !this.broke.has(o.i)) {
        const h = K.hole(o, this.t), d = Math.abs(q - h), over = q > .97 && h > .97 - o.tol || q < -.97 && h < -.97 + o.tol; if (d > o.tol && !over) { const n = (this.hits.get(o.i) ?? 0) + 1; this.hits.set(o.i, n); this.fail++; this.boost = 0; this.row = 0; if (n > 1) { this.broke.set(o.i, this.t); this.v = 2.5; this.stun = .22; this.ev.push(['casse', o]); } else { this.s = face - .02; this.v = -9; this.stun = .42; this.ev.push(['cogne', o]); } } else { const p = d < .075; this.row = p ? this.row + 1 : 0; if (p) this.boost = Math.min(1.8, this.boost + .7 + Math.min(4, this.row) * .1); this.ev.push(['passe', o, p]); }
      }
    }
    if (this.s >= END) { this.done = this.t; this.ev.push(['fin']); }
  }
  /** Un joueur habile : il vise la prochaine forme utile, avec un peu de retard. */
  auto(sharp, r) {
    const K = this.K, s = this.s; let goal = 0, o = null; for (let i = this.i; i < K.l.length; i++) { const e = K.l[i]; if (e.e + .5 < s || this.broke.has(e.i) || e.k === 'eclat' && (this.got.has(e.i) || e.s < s)) continue; o = e; break; } if (!o || o.s - s > lerp(9, 17, sharp)) goal = this.want; else if (o.k === 'face') goal = -1; else if (o.k === 'dos') goal = 1; else if (o.k === 'eclat') goal = o.up ? .8 : -.8; else if (o.k === 'rails') goal = -.85; else goal = K.hole(o, this.t + Math.max(0, (o.s - .5 - s) / Math.max(4, this.v)));
    if (o && this.mind !== o.i) { this.mind = o.i; this.slip = (r() + r() - 1) * lerp(.36, .06, sharp) * (o.k === 'mur' || o.k === 'souffle' || o.k === 'tunnel' ? 1 : .3); this.lag = this.t + (1 - sharp) * r() * .4; } if (this.t < (this.lag ?? 0)) return; const w = clamp(goal + (this.slip ?? 0), -1, 1); this.want += clamp(w - this.want, -.07 - sharp * .05, .07 + sharp * .05);
  }
}
const pack = (m, t) => [Math.round(t), f2(m.s), f2(m.q), m.out ? 2 : m.done ? 3 : m.boost > 0 ? 1 : 0];
export const gelee = {
  id: 'gelee', name: 'La gelée', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Glisse le doigt vers le haut pour t\'étirer, vers le bas pour t\'étaler, et passe les murs.',
  how: 'Ta gelée glisse toute seule et garde toujours le même volume : plus elle est haute, plus elle est fine. Le cadre devant toi montre ta forme sur le prochain mur : il prend ta couleur quand tu passes. Pile dans le trou, tu accélères. Étale-toi contre le vent et sur les rails, étire-toi quand le vent pousse. Le parcours change à chaque partie.',
  art: L('M3 22V3H21V22', 'G', 3) + Q(7.500, 8, 9, 'R', 2.600) + O(10.200, 8, 1.900, 'W') + O(14.600, 8, 1.900, 'W') + O(10.200, 7.600, .9, 'K') + O(14.600, 7.600, .9, 'K') + L('M12 20V22M9.500 20H14.500', 'K', 1.4),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f && !fin.has(id)) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 12000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Slide(g),
  bot(b) { const m = new Jelly(new Track(b.seed)), sharp = .15 + b.level * .75; let said = 0, end = false; return { tick(t) { if (t <= 0 || !b.live()) return; while (m.t < t - 1e-6) { m.auto(sharp, b.rng); m.step(Math.min(t - m.t, 1 / 60)); } m.ev.length = 0; if (!end && m.done) { end = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } if (t - said > .09) { said = t; if (!end) b.score(Math.floor(Math.min(1, m.s / END) * 1000)); b.cast(pack(m, b.now())); } } }; },
};
gelee.demo = (() => { let v = null, was = 1e9; return [7, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; v = new Slide({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 12, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.rob = rng(3); } was = t; v.fin_ = c.getTransform().a; v.draw(c, .033, t + 1.4); }]; })();

const PURE = [1, 1, 1], INK = [.09, .095, .115], SIDE = [-1, 1, -2, 2, -3];
class Slide {
  constructor(g) { this.g = g; this.K = new Track(g.seed); this.me = new Jelly(this.K); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = .1; this.gh = {}; this.bits = []; this.said = 0; this.jig = { y: 0, v: 0 }; this.look = {}; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0, m = this.me; m.t = t; m.s = n >= 1000 ? END : clamp(n / 1000, 0, 1) * END; const o = this.K.next(m.s); if (o && o.s - m.s < 6) m.s = Math.max(0, o.s - 6); if (n >= 1000) m.done = t; } }
  close() { this.sc.close(); }
  down(p) { if (this.p != null) return; this.p = p.id ?? 0; this.y = p.y; } up(p) { if ((p?.id ?? 0) === this.p) this.cancel(); } cancel() { this.p = null; }
  move(p) { if ((p.id ?? 0) !== this.p) return; const n = clamp(this.g.area.h * .3, 95, 190), d = this.y - p.y; this.y = p.y; if (Math.abs(d) > .5) this.used = true; this.me.want = clamp(this.me.want + d / n * 2, -1, 1); }
  key(e) { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { this.used = true; this.me.want = clamp(this.me.want + d * .16, -1, 1); } }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [] }; G.l.push(d); if (G.l.length > 14) G.l.shift(); return; }
    if (d?.p !== undefined) { const mine = d.p === g.id; g.fx.text(g.W / 2, g.area.y + g.area.h * (mine ? .3 : .16), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est arrivé', { size: mine ? 46 : 20, color: COL[SLOT[d.p]] }); if (mine) { chord(3, 6, 1); g.buzz('heavy'); } }
  }
  ghost(id, now) { const l = this.gh[id]?.l; if (!l?.length) return null; const t = now - 150; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.4); return Math.abs(b[1] - a[1]) > 6 ? b : [t, lerp(a[1], b[1], k), lerp(a[2], b[2], Math.min(1, k)), b[3]]; } return l[0]; }
  splash(x, y, z, n, col, k = 1) { for (let i = 0; i < n && this.bits.length < 130; i++) this.bits.push({ x, y, s: z, vx: (Math.random() - .5) * 8 * k, vy: 1.5 + Math.random() * 6 * k, vz: (Math.random() - .3) * 7 * k, col, t: 0, z: .12 + Math.random() * .18 }); }
  events() {
    const g = this.g, m = this.me, col = PAL[SLOT[g.id]]; for (const [e, o, p] of m.ev.splice(0)) {
      if (e === 'passe') { this.jig.v += p ? 7 : 3; if (p) { g.note(Math.min(14, m.row + 2), { vol: .7 }); g.sfx('swish', { vol: .6, rate: 1.2 }); g.buzz('click'); if (m.row > 1) { const q = this.sc.vp && this.sc.spot(0, high(m.q) + 1.5, 0); g.fx.text(g.W / 2, Math.max(g.area.y + 60, q ? q.y : g.H / 2), m.row > 1 ? 'Pile \u00d7' + m.row : 'Pile', { size: 20 + Math.min(16, m.row * 2), color: g.color(g.id) }); } for (const k of [-1, 1]) this.splash(k * (wide(m.q) / 2 + .3), high(m.q) * .6, o.s, 4, PURE, .6); } else { g.sfx('place', { vol: .45, rate: 1.2 }); g.buzz('tick'); } }
      else if (e === 'eclat') { g.note(4 + (o.i % 6) * 2, { vol: .5 }); g.buzz('tick'); this.splash(o.up ? 0 : 1.05, o.up ? 2.3 : .5, o.s, 3, PAL[3], .5); if (!o.up) this.splash(-1.05, .5, o.s, 3, PAL[3], .5); }
      else if (e === 'cogne') { this.jig.v -= 16; (this.look[o.i] ??= {}).hit = performance.now(); g.sfx('drop', { vol: .9, rate: .8 }); g.sfx('hit', { vol: .7 }); g.buzz('heavy'); g.fx.shake(11); this.splash(0, 1.2, o.s - 1, 12, col, 1); }
      else if (e === 'casse') { this.jig.v -= 10; g.sfx('crash'); g.buzz('fall'); g.fx.shake(13); this.splash(0, 2, o.s, 34, PAL[o.tone], 1.5); }
      else if (e === 'tombe') { g.sfx('swish', { vol: .8, rate: .6 }); g.sfx('splash', { vol: .4, when: .35 }); g.buzz('fall'); this.dropAt = o; } else if (e === 'repart') { g.sfx('join', { vol: .5 }); this.jig.v += 6; }
      else if (e === 'fin') { g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); for (const c of [1, 3, 5, 6]) this.splash(0, 2, END, 12, PAL[c], 1.6); }
    }
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, sc = this.sc, { W, H } = g, now = performance.now(), dark = T.dark, tall = W / H < 1.05; if (!g.demo) fine.feel(dt);
    if (t > 0 && g.live() && g.plays) { if (this.rob || this.pilot) while (m.t < t - 1e-6) { m.auto(this.rob ? 1 : .85, this.rob ?? g.rng); m.step(Math.min(1 / 60, t - m.t)); } else m.to(t); this.events(); if (now - this.said > 80) { this.said = now; if (!m.done) g.score(Math.floor(Math.min(1, m.s / END) * 1000)); g.cast(pack(m, g.now())); } } else if (t > m.t && !g.plays) m.t = t;
    const clock = Math.max(0, t), J = this.jig, n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) { const d = Math.min(.05, dt) / n; J.v += (-J.y * 260 - J.v * 9) * d; J.y += J.v * d; } J.y = clamp(J.y, -.5, .5);
    let ws = m.s, col0 = 0; if (!g.plays || m.done && t > m.done + 2) { const id = g.foes().filter(i => this.gh[i]?.l.at(-1)?.[3] !== 3).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = id !== undefined && this.ghost(id, g.now()); if (q) { ws = q[1]; col0 = SIDE[g.others.indexOf(id)] * LANE; } } if (m.out) ws = lerp(this.eye ?? ws, m.at0, .12); this.eye = ws; this.lane = lerp(this.lane ?? col0, col0, Math.min(1, dt * 5)); this.fast = lerp(this.fast ?? 0, m.boost > 0 ? 1 : 0, Math.min(1, dt * 5));
    sc.view(this.lane, g.demo ? 1.7 : 1.9, g.demo ? -2.5 : tall ? -4.5 : -3, (g.demo ? 9 : tall ? 13.5 : 10.5) - this.fast * .9, g.demo ? .3 : .46, W, H, (tall ? 1.04 : .86) + this.fast * .07); sc.bend = [.0034, 0, -14]; sc.far = 62; sc.span = 19; sc.at = [this.lane, 0, -9]; sc.clear();
    const Z = s => ws - s, base = rgb(dark ? '#333A46' : '#F7F8FA'), alt = tint(base, dark ? .07 : -.05), post = rgb(dark ? '#5B6472' : '#C3C9D2'), far = rgb(T.bg), fade = (v, z) => { const k = clamp((-z - 26) / 26, 0, .92); return k ? v.map((a, i) => lerp(a, far[i], k)) : v; }, put = (k, x, y, s, w, h, d, v, o) => { const z = Z(s); sc.put(k, x, y, z, w, h, d, fade(v, z), o); };
    const near = K.l.filter(o => o.e > ws - 9 && o.s < ws + 54), wall = near.filter(o => o.k !== 'eclat'), holes = near.filter(o => o.k === 'rails');
    const lanes = [[0, g.plays ? m : null, g.id], ...g.others.map((id, i) => [SIDE[i] * LANE, null, id])]; if (g.demo) lanes.length = 1;
    for (const [X, me, id] of lanes) {
      const tone = PAL[SLOT[id]], main = Math.abs(X - this.lane) < 1, broke = me ? m.broke : null, deep = main ? 54 : 40; if (!main && !g.plays && !g.others.includes(id)) continue; const a0 = Math.floor((ws - 8) / 4) * 4;
      for (let s = a0; s < ws + deep; s += 4) { let a = s, b = Math.min(s + 4, END + 16); if (s < -6 || s >= END + 16) continue; const o = holes.find(o => o.s < b && o.e > a), cut = o ? [[a, Math.min(b, o.s)], [Math.max(a, o.e), b]] : [[a, b]]; for (const [u, v] of cut) if (v - u > .05) { put('box', X, -.5, (u + v) / 2, HW * 2, .5, v - u + .02, (s / 4) & 1 ? base : alt, { b: 0 }); for (const e of [-1, 1]) put('box', X + e * (HW + .1), -.56, (u + v) / 2, .34, .74, v - u + .04, (s / 4) & 1 ? tone : tint(tone, dark ? -.25 : .35), { b: .05 }); } }
      for (const o of holes) if (main || o.s < ws + 30) { for (const e of [-1, 1]) { put('box', X + e * 1.12, -.4, (o.s + o.e) / 2, .3, .4, o.e - o.s + .4, PAL[7], { b: .06 }); put('box', X + e * 1.12, -.02, (o.s + o.e) / 2, .16, .06, o.e - o.s + .4, tint(PAL[7], .5), { b: .02 }); } }
      if (Z(END) > -56 && Z(END) < 12) { for (let i = 0; i < 6; i++) for (const j of [0, 1]) put('box', X + (i - 2.5) * HW / 3, .01, END + j * .8, HW / 3, .03, .8, (i + j) & 1 ? INK : PURE, { b: 0 }); for (const e of [-1, 1]) put('box', X + e * (HW + .3), -.4, END, .4, 5.4, .4, tone, { b: .08 }); put('box', X, 4.6, END, HW * 2 + 1.1, .9, .4, tone, { b: .1 }); }
      for (const o of wall) { if (!main && (o.s > ws + 30 || o.k === 'face' || o.k === 'dos')) continue; if (o.k === 'mur' || o.k === 'souffle' || o.k === 'tunnel') { const b = broke?.get(o.i); if (b !== undefined) { this.ruin(put, X, o, m.t - b); continue; } this.gate(put, X, o, K.hole(o, clock), post, ws, main && me, now); } else if (main && o.k !== 'rails') this.wind(put, X, o, clock, dark); }
      if (me) for (const o of near) if (o.k === 'eclat' && !m.got.has(o.i)) { const y = Math.sin(now / 260 + o.i) * .06, sp = { yaw: now / 500 + o.i * .5, b: .04, pat: 0 }; if (o.up) put('box', X, 2.45 + y, o.s, .42, .42, .42, PAL[3], sp); else for (const e of [-1, 1]) put('box', X + e * 1.12, .3 + y, o.s, .42, .42, .42, PAL[3], sp); }
    }
    if (g.plays) {
      const o = K.next(m.s - .4), lie = m.out ? clamp((m.t - (m.out - WAIT)) / WAIT, 0, 1) : 0; if (m.out) { const s = this.dropAt ?? m.s; this.jelly(0, Z(s) - lie * 2, -lie * lie * 16, m.q, g.id, 0, 0, now); } else { this.jelly(0, Z(m.s), 0, m.q, g.id, J.y, m.boost > 0 ? 1 : 0, now); if (o && !m.done && !m.broke.has(o.i) && o.k !== 'rails' && o.s > m.s && o.s - m.s < 34) this.aim(put, o, m, K, clock); }
      if (m.boost > 0 && this.bits.length < 90 && !m.done) this.bits.push({ x: (Math.random() - .5) * wide(m.q), y: Math.random() * high(m.q), s: m.s - .8, vx: 0, vy: .4, vz: -5, col: tint(PAL[SLOT[g.id]], .3), t: 0, z: .13 });
    }
    const tags = []; g.others.forEach((id, i) => { const q = this.ghost(id, g.now()); if (!q || Math.abs(q[1] - ws) > 40) return; const x = SIDE[i] * LANE; if (q[3] === 2) return; this.jelly(x, Z(q[1]), 0, q[2], id, 0, q[3] === 1 ? 1 : 0, now); tags.push([id, x, high(q[2]) + .9, Z(q[1])]); });
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.s += b.vz * dt; if (b.t > .9) return false; const s = b.z * (1 - b.t) * 1.7; sc.put('box', b.x, b.y, Z(b.s), s, s, s, b.col, { b: .02, yaw: b.t * 8 }); return true; });
    if (!sc.render(c, this.fin_ ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const A = g.area, Y0 = A.y - (g.land ? 8 : 12), gr = c.createLinearGradient(0, Y0, 0, Y0 + 26); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, Y0 + 20.5); c.fillStyle = gr; c.fillRect(-20, Y0, W + 40, 26);
    for (const [id, x, h, z] of tags) { const p = sc.spot(x, h, z); if (p.y < A.y + 20 || p.x < 4 || p.x > W - 4) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const w = c.measureText(g.name(id)).width / 2 + 6, X = clamp(p.x, w, W - w); c.strokeText(g.name(id), X, p.y); text(c, g.name(id), X, p.y, 13, g.color(id), { w: 700 }); }
    { const x = A.x + 18, n = A.w - 36, Y = A.y + 8; c.fillStyle = T.line; rrect(c, x, Y - 2.5, n, 5, 2.5); c.fill(); for (const id of [...g.others, ...(g.plays ? [g.id] : [])]) { const me = id === g.id, s = me ? m.s : this.gh[id]?.l.at(-1)?.[1] ?? 0, X = x + clamp(s / END, 0, 1) * n; c.fillStyle = T.bg; c.beginPath(); c.arc(X, Y, me ? 9 : 7.5, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(X, Y, me ? 7 : 5.5, 0, 7); c.fill(); } }
    if (t > -1 && t < 5 && g.plays && !this.used) { const x = A.x + A.w - 44, y = A.y + A.h * .62, u = Math.sin(t * 3.4) * 30; c.fillStyle = T.panel; rrect(c, x - 24, y - 74, 48, 148, 24); c.fill(); c.strokeStyle = T.sub; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x - 8, y + d * 50); c.lineTo(x, y + d * 58); c.lineTo(x + 8, y + d * 50); c.stroke(); } c.fillStyle = g.color(g.id); c.beginPath(); c.arc(x, y + u, 15, 0, 7); c.fill(); }
  }
  /** Un mur et son trou : deux joues, un linteau. Le tunnel est le même, en long. */
  gate(put, X, o, q, post, ws, mine, now) {
    const h = Math.min(TALL - .3, high(Math.min(1, q + o.tol)) + .06), w = Math.min(HW * 2 - .5, wide(Math.max(-1, q - o.tol)) + .08), W = HW * 2 + .5, len = o.e - o.s, hit = mine && this.look[o.i]?.hit ? clamp(1 - (now - this.look[o.i].hit) / 400, 0, 1) : 0, sh = Math.sin(now / 18) * hit * .12, a = o.s < ws - .3 ? clamp(.42 - (ws - o.s) * .1, .12, .42) : 1, col = tint(PAL[o.tone], .22), n = Math.max(1, Math.round(len / 1.5)), d = len / n;
    for (let i = 0; i < n; i++) { const s = o.s + d * (i + .5), v = i & 1 ? tint(col, .18) : col, t = { b: .09, a: s < ws + .6 ? clamp(.42 - (ws - s) * .1, .12, .42) : a }, e = (W - w) / 2; for (const k of [-1, 1]) put('box', X + k * (w + e) / 2 + sh, -.02, s, e, h + .02, d + .01, v, t); put('box', X + sh, h, s, W, TALL - h, d + .01, i & 1 ? tint(v, .1) : tint(v, .12), t); if (!i) { const r = tint(col, -.38), z = o.s - .03, u = { b: .02, a: t.a }; for (const k of [-1, 1]) put('box', X + k * (w / 2 + .07) + sh, 0, z, .14, h, .1, r, u); put('box', X + sh, h, z, w + .28, .14, .1, r, u); } }
    if (o.k === 'souffle') for (const k of [-1, 1]) { put('cyl', X + k * (HW + .55), -.4, o.s + .5, .5, TALL + .7, .5, post, { b: .06, a }); put('cyl', X + k * (HW + .55), Math.min(TALL - .3, h - .2), o.s + .5, .72, .4, .72, PAL[3], { b: .06, a }); }
  }
  /** Un mur éclaté s'écroule en cubes. */
  ruin(put, X, o, u) { if (u > 1.1) return; const col = PAL[o.tone]; for (let i = 0; i < 24; i++) { const a = (i * 37 % 24) / 24, x = ((i % 6) - 2.5) * .92, y = (i / 6 | 0) * 1.1, z = .85 * (1 - clamp((u - .6) / .5, 0, 1)); put('box', X + x + x * u * 2.6, y + u * (3 + a * 6) - 15 * u * u, o.s + .5 + u * (4 + a * 7), z, z, z, i & 1 ? col : tint(col, .2), { b: .08, q: tilt(1, a - .5, u * (5 + a * 6), a) }); } }
  /** Le vent : des traits qui filent et des flèches au sol. */
  wind(put, X, o, t, dark) {
    const f = o.k === 'face', d = f ? -1 : 1, v = f ? 16 : 20, len = o.e - o.s, col = f ? PAL[5] : PAL[3]; put('box', X, 0, (o.s + o.e) / 2, HW * 1.7, .025, len, tint(col, dark ? -.55 : .72), { b: 0 }); for (let i = 0; i < 5; i++) { const u = ((i / 5 * len + t * d * 5) % len + len) % len, k = Math.min(1, u / 1.5, (len - u) / 1.5); for (const e of [-1, 1]) put('box', X + e * .48, .03, o.s + u, .28, .03, 1.25 * k + .01, col, { b: 0, yaw: e * d * .75 }); }
    for (let i = 0; i < 16; i++) { const a = i * .618 % 1, u = ((a * len * 3 + t * d * (v + a * 9)) % len + len) % len, k = Math.min(1, u / 2, (len - u) / 2, (o.s + u - this.eye) / 3); if (k > .05) put('box', X + ((i * .37 % 1) - .5) * 5.4, .4 + (i * .53 % 1) * 3.6, o.s + u, .05, .05, 1.9 * k + .01, dark ? [.6, .66, .74] : f ? tint(PAL[5], .15) : tint(PAL[3], -.05), { b: 0 }); }
    for (const e of [-1, 1]) for (const s of f ? [o.e] : [o.s]) { put('cyl', X + e * (HW + .75), -.5, s, .3, 2.6, .3, [.5, .53, .58], { b: .04 }); for (let i = 0; i < 3; i++) { const a = t * 14 * d + i * 2.094; put('box', X + e * (HW + .75) + Math.cos(a) * .45, 2 + Math.sin(a) * .45, s - .2 * d * (f ? -1 : 1), .95, .26, .08, col, { b: .03, q: [0, 0, Math.sin(a / 2), Math.cos(a / 2)] }); } }
  }
  /** Ma forme, dessinée d'avance sur le prochain mur : à ma couleur si elle passe. */
  aim(put, o, m, K, t) {
    const q = m.q, h = K.hole(o, t), ok = Math.abs(q - h) <= o.tol, top = Math.abs(q - h) < .075, col = ok ? PAL[SLOT[this.g.id]] : T.dark ? [.8, .83, .88] : [.35, .38, .44], H = high(q), W = wide(q), s = o.s - .14, e = top ? .17 : .1, u = { b: 0 }; for (const k of [-1, 1]) put('box', k * (W / 2 - e / 2), 0, s, e, H, .06, col, u); put('box', 0, H - e, s, W, e, .06, col, u); put('box', 0, .02, s, W, e * .6, .06, col, u); if (top) put('box', 0, 0, s + .03, W, H, .03, tint(col, .3), { b: 0, a: .45 });
  }
  /** La gelée : un bloc mou, deux yeux qui dépassent. */
  jelly(x, z, y, q, id, wob, hot, now) {
    const sc = this.sc, col = PAL[SLOT[id]], h = high(q) * (1 + wob * .32), w = wide(q) / Math.sqrt(1 + wob * .32) * .98, d = clamp(w * .72, .8, 1.5), br = Math.sin(now / 210 + id) * .025; sc.put('box', x, y, z, w * (1 - br), h * (1 + br), d, col, { b: Math.min(.34, w * .3, h * .3) }); sc.put('box', x, y + h * (1 + br) - .05, z, w * .74, .1, d * .7, tint(col, .22), { b: .05 }); const e = Math.min(.42, w * .4), o = Math.min(.42, w * .25); for (const k of [-1, 1]) { sc.put('ball', x + k * o, y + h * (1 + br) - e * .42, z - d * .1, e, e, e, PURE, { b: 0 }); sc.put('ball', x + k * o, y + h * (1 + br) - e * .08, z - d * .1 + e * .24, e * .52, e * .56, e * .52, INK, { b: 0 }); } if (hot) sc.put('box', x, y + .02, z + d * .5 + .5, w * .8, .05, 1.1, tint(col, .45), { b: .02, a: .5 });
  }
}
