import { T, COL, SLOT, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { box } from '../core/mini.js';
import { hero, craft } from '../core/ring.js';
import { PAL, fine } from './arena.js';

/* ---------- Penaltys ----------
 * Chacun son tour dans les buts, tous les autres tirent. Le gardien juge ses arrêts sur son téléphone : ce qu'il voit est vrai. */
const SECS = 90, GZ = 9, GW = 3.7, GH = 2.6, REACH = 1.12, TALL = 1.95, GAP = 1.7, RUN = 9.5, WHITE = [1, 1, 1], GOLD = rgb('#E4AF33'), r2 = v => Math.round(v * 100) / 100;
const turnsOf = n => n < 4 ? 6 : n, coolOf = n => 1.15 + .42 * Math.max(1, n - 1);
/** Où en est un ballon : u va de 0, le point de tir, à 1, la ligne de but. */
const along = (b, u) => ({ x: lerp(b.sx, b.gx, u) + b.cv * Math.sin(Math.min(1, u) * Math.PI), y: .28 + (b.gy - .28) * u + (1.1 + b.gy * .25) * u * (1 - u) * 1.6, z: GZ * u });
const seen = (b, k) => Math.abs(b.gx - k.x) < REACH && b.gy > k.y - .25 && b.gy < k.y + TALL, inside = (x, y) => Math.abs(x) < GW - .16 && y < GH - .16;
/** La cible dorée, dans un coin du but, qui change toutes les quatre secondes. */
const mark = (seed, t) => { const r = rng(mix(seed, 8800 + Math.floor(t / 4))); return { x: (r() < .5 ? -1 : 1) * r.range(1.9, 2.9), y: r.range(.6, 1.9), k: t % 4 }; };
const spots = (ids, k) => { const l = ids.filter(i => i !== k); return Object.fromEntries(l.map((id, i) => [id, (i - (l.length - 1) / 2) * 1.35])); };
export const penaltys = {
  id: 'penaltys', name: 'Penaltys', cat: 'adresse', secs: SECS, referee: true, wide: true, trio: true, rule: 'Chacun son tour dans les buts. Tous les autres tirent.',
  how: 'Pour tirer, un coup de doigt vers le haut : la direction, la force et même l\'effet comptent. Trop long, c\'est au-dessus. Le gardien glisse son doigt pour se jeter. Un but ou un arrêt vaut un point, la cible dorée trois.',
  art: L('M3 20V4H21V20', 'K', 2.6) + L('M8 4V12M12 4V12M16 4V12M3 8H21M3 12H21', 'G', 1) + O(12, 17.500, 4.400, 'R') + Q(10.600, 16.100, 2.800, 'K', .8),
  server(s) {
    const n = s.ids.length, N = turnsOf(n), LEN = SECS / N, order = s.rng.shuffle([...s.ids]), fly = new Map(), cd = {}; let turn = -1, keep = null, from = 0, id = 0, at = { x: 0, y: 0 };
    const next = t => { turn++; from = t; fly.clear(); const l = s.alive(); keep = order[turn % n]; if (!l.includes(keep)) keep = l[turn % l.length]; at = { x: 0, y: 0 }; s.all({ k: keep, n: turn, t0: Math.round(s.now()) }); };
    const close = (b, kind) => { fly.delete(b.n); if (kind === 1) s.add(keep, 1); else if (kind === 0 || kind === 4) s.add(b.id, kind ? 3 : 1); s.all({ e: [b.n, kind, b.id] }); };
    return {
      tick(t) { if (turn < 0 || t - from > LEN && turn < N - 1) next(turn < 0 ? 0 : t); const now = s.now(); for (const b of fly.values()) if (now > b.t0 + b.dur * 1000 + (b.out ? 40 : n < 2 ? 0 : 550)) close(b, b.out ? 2 : seen(b, at) ? 1 : b.gold ? 4 : 0); },
      lost(i) { if (i === keep && s.alive().length > 1) { turn--; next(s.t()); } },
      on(i, d) {
        if (d.p && i === keep) { at = { x: d.p[0], y: d.p[1] }; return; } if (d.r && i === keep) { const b = fly.get(d.r[0]); if (b && !b.out) close(b, d.r[1] ? 1 : b.gold ? 4 : 0); return; }
        if (!d.s || i === keep || s.t() - from < GAP - .2 || s.now() < (cd[i] ?? 0)) return; const [gx, gy, cv, dur] = d.s.map(Number); if (![gx, gy, cv, dur].every(Number.isFinite)) return; cd[i] = s.now() + coolOf(n) * 1000 - 250; const b = { n: id++, id: i, sx: spots(s.ids, keep)[i], gx: clamp(gx, -8, 8), gy: clamp(gy, .2, 6), cv: clamp(cv, -3, 3), dur: clamp(dur, .55, 1.2), t0: Math.round(s.now()) }; b.out = !inside(b.gx, b.gy); const m = mark(s.seed, s.t() + b.dur); b.gold = !b.out && m.k > b.dur * .5 && Math.hypot(b.gx - m.x, b.gy - m.y) < .72; fly.set(b.n, b); s.all({ b: [b.n, i, r2(b.gx), r2(b.gy), r2(b.cv), r2(b.dur), b.t0] });
      },
    };
  },
  client: g => new Goal(g),
  bot(b) {
    const n = b.ids.length; let keep = null, from = 0, next = 0, x = 0, y = 0, kx = 0, said = 0, l = [], old = 0; return {
      on(f, d) { if (d.k !== undefined) { keep = d.k; from = b.t(); next = from + GAP + b.rng() * 1.2; x = y = kx = 0; l = []; } if (d.p) kx = d.p[0]; if (d.b) { const [n, id, gx, gy, cv, dur, t0] = d.b; l.push({ n, id, gx, gy, cv, dur, t0, sx: 0, see: b.now() + 130 + (1 - b.level) * 260, err: (b.rng() - .5) * (1.5 - b.level) * 1.9 }); } },
      tick(t) {
        const dt = clamp(t - old, 0, .1); old = t; if (!b.live() || keep === null) return; const now = b.now();
        if (keep === b.id) { l = l.filter(o => !o.done); const o = l.find(o => now > o.see && inside(o.gx, o.gy)), v = RUN * (.5 + b.level * .32) * dt; const X = o ? o.gx + o.err : 0, Y = o ? clamp(o.gy - .9, 0, 1.4) : 0; x += clamp(X - x, -v, v); y += clamp(Y - y, -v, v); for (const o of l) if (now >= o.t0 + o.dur * 1000) { o.done = true; if (inside(o.gx, o.gy)) b.send({ r: [o.n, seen(o, { x, y }) ? 1 : 0] }); } if (t - said > .07) { said = t; b.send({ p: [r2(x), r2(y)] }); b.cast({ p: [r2(x), r2(y)] }); } return; }
        if (t < next) return; next = t + coolOf(n) + b.rng() * 1.1; const e = 1.15 - b.level, m = mark(b.seed, t + .8), gold = b.rng() < .35, side = kx > .3 ? -1 : kx < -.3 ? 1 : b.rng() < .5 ? -1 : 1, gx = gold ? m.x : side * b.rng.range(1.4, 3.1), gy = gold ? m.y : b.rng.range(.4, 2.1); b.send({ s: [r2(gx + (b.rng() - .5) * 2.6 * e), r2(Math.max(.25, gy + (b.rng() - .5) * 1.7 * e)), r2((b.rng() - .5) * 2.4), r2(b.rng.range(.68, .95))] });
      },
    };
  },
};
class Goal {
  constructor(g) { this.g = g; this.sc = new Scene(); this.sc.ground.mode = 3; this.keep = null; this.turn = 0; this.t0 = 0; this.b = new Map(); this.k = { x: 0, y: 0, tx: 0, ty: 0, vx: 0 }; this.next = 0; this.said = 0; this.net = []; this.bits = []; this.flash = {}; this.kick = {}; }
  close() { this.sc.close(); }
  get mine() { return this.keep === this.g.id; }
  on(f, d) {
    const g = this.g, now = performance.now(); if (d.k !== undefined) { this.keep = d.k; this.turn = d.n; this.t0 = d.t0; this.b.clear(); this.k = { x: 0, y: 0, tx: 0, ty: 0, vx: 0 }; this.drag = this.path = null; this.sp = spots(g.ids, d.k); this.next = 0; this.swap = now; if (this.demo) return; const me = d.k === g.id; setTimeout(() => { if (g.over) return; g.fx.text(g.W / 2, g.area.y + g.area.h * .3, me ? 'À toi les buts !' : g.name(d.k) + ' dans les buts', { size: 29, dur: 1.4, color: g.color(d.k) }); g.sfx(me ? 'warn' : 'join', { vol: .7 }); g.buzz(me ? 'twice' : 'click'); }, d.n ? 0 : 300); }
    if (d.p && f === this.keep && f !== g.id) { this.k.tx = d.p[0]; this.k.ty = d.p[1]; }
    if (d.b) { const [n, id, gx, gy, cv, dur, t0] = d.b; this.b.set(n, { n, id, gx, gy, cv, dur, t0, sx: this.sp?.[id] ?? 0, out: !inside(gx, gy) }); this.kick[id] = now; if (id !== g.id) g.sfx('hit', { vol: this.mine ? .5 : .2, rate: 1.1 }); }
    if (d.e) { const [n, kind, id] = d.e, b = this.b.get(n); if (!b) return; b.end = kind; b.et = now; const p = along(b, 1), me = id === g.id, my = this.mine; if (kind === 1) { this.boom(p, WHITE, 8); if (my) { g.sfx('steal', { vol: .8 }); g.buzz('heavy'); g.gain(1, g.W / 2, g.area.y + g.area.h * .3, { size: 38 }); } else g.sfx('place', { vol: me ? .7 : .25, rate: .8 }); this.k.save = now; } else if (kind === 2) { if (me) g.sfx('bad', { vol: .5 }); } else { this.net.push({ x: b.gx, y: b.gy, t: now }); this.boom(p, PAL[SLOT[id]], kind === 4 ? 26 : 14); if (me) { chord(kind === 4 ? 6 : 3, kind === 4 ? 6 : 4, .8); g.buzz('heavy'); g.gain(kind === 4 ? 3 : 1, g.W / 2, g.area.y + g.area.h * .28, { size: kind === 4 ? 52 : 38 }); } else g.sfx('drop', { vol: my ? .6 : .25 }); if (my) { g.fx.shake(7); g.buzz('click'); } } }
  }
  boom(p, col, n) { for (let i = 0; i < n; i++) this.bits.push({ ...p, vx: (Math.random() - .5) * 7, vy: Math.random() * 5, vz: -Math.random() * 5, t: 0, col, s: .1 + Math.random() * .14 }); if (this.bits.length > 120) this.bits.splice(0, 40); }
  get open() { return this.keep !== null && this.g.live() && this.g.now() - this.t0 > GAP * 1000; }
  down(p) { if (this.pid !== undefined) return; this.pid = p.id; if (this.mine) this.drag = { x: p.x, y: p.y, kx: this.k.tx, ky: this.k.ty }; else this.path = [[p.x, p.y, performance.now()]]; }
  move(p) { if (p.id !== this.pid) return; const { W, H } = this.g; if (this.drag) { const u = Math.min(W, 520) * .3 / GW, d = this.drag; let x = d.kx - (p.x - d.x) / u, y = d.ky - (p.y - d.y) / u; const X = clamp(x, -GW + .5, GW - .5), Y = clamp(y, 0, 1.4); if (x !== X) { d.kx = X; d.x = p.x; } if (y !== Y) { d.ky = Y; d.y = p.y; } this.k.tx = X; this.k.ty = Y; } else this.path?.push([p.x, p.y, performance.now()]); }
  up(p) { if (p.id !== this.pid) return; this.pid = undefined; const l = this.path; this.drag = this.path = null; if (l) { l.push([p.x, p.y, performance.now()]); this.shoot(l); } }
  cancel() { this.pid = undefined; this.drag = this.path = null; }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (this.mine && d) this.k.tx = clamp(this.k.tx - d * 1.4, -GW + .5, GW - .5); else if (e.key === ' ' || e.key === 'ArrowUp') this.fire((Math.random() - .5) * 6, 1 + Math.random(), 0, .75); }
  /** Du geste au tir : la pente vise, la longueur élève, la vitesse presse, la courbe donne l'effet. */
  shoot(l) {
    const { g } = this, a = l[0], n = l.length; let z = l[n - 1]; const from = l.findLast(e => z[2] - e[2] > 450) ?? a, dx = z[0] - from[0], dy = from[1] - z[1], len = Math.hypot(dx, dy), H = Math.min(g.H, 760); if (dy < 34 || len < 44) return; let dev = 0; for (const e of l) { if (e[2] < from[2]) continue; const q = ((e[0] - from[0]) * dy + (e[1] - from[1]) * dx) / len; if (Math.abs(q) > Math.abs(dev)) dev = q; } const v = len / Math.max(40, z[2] - from[2]);
    this.fire((this.sp?.[g.id] ?? 0) + clamp(dx / dy, -1.2, 1.2) * GZ * .82, .25 + Math.max(0, len / H - .07) * 7.6, clamp(dev / len * 11, -2.6, 2.6), clamp(1.02 - v * .16, .62, 1));
  }
  fire(gx, gy, cv, dur) { const g = this.g; if (!this.open || this.mine || performance.now() < this.next) return; this.next = performance.now() + coolOf(g.ids.length) * 1000; g.send({ s: [r2(gx), r2(gy), r2(cv), r2(dur)] }); g.sfx('hit', { vol: .8, rate: .9 }); g.buzz('heavy'); this.kick[g.id] = performance.now(); }
  draw(c, dt, t) {
    const { g, sc, k } = this, { W, H } = g, now = performance.now(), D = T.dark, my = this.mine && g.plays, F = my ? -1 : 1, clock = g.now(); if (!g.demo) fine.feel(dt); const v = RUN * dt, ox = k.x; if (my) { k.x += clamp(k.tx - k.x, -v, v); k.y += clamp(k.ty - k.y, -v, v); if (now - this.said > 55 && this.open) { this.said = now; const p = [r2(k.x), r2(k.y)]; g.cast({ p }); g.send({ p }); } } else { k.x = lerp(k.x, k.tx, Math.min(1, dt * 16)); k.y = lerp(k.y, k.ty, Math.min(1, dt * 16)); } k.vx = lerp(k.vx, (k.x - ox) / Math.max(dt, .001), Math.min(1, dt * 14));
    const tall = W / H < 1, me = this.sp?.[g.id] ?? 0; if (g.demo) sc.view(0, 1.25, -7, 7.2, .22, W, H, .84); else if (my) sc.view(-k.x * .1, tall ? .9 : 1.5, GZ - 1, tall ? 18.5 : 8.6, .36, W, H, tall ? .98 : .84); else sc.view(me * (tall ? .75 : .5), tall ? .8 : 1, tall ? -3.9 : -4, tall ? 13.2 : 10, tall ? .34 : .33, W, H, tall ? .94 : .82); sc.far = 70; sc.span = 13; sc.at = [0, 0, my ? 3 : -4]; sc.clear();
    const put = (m, x, y, z, w, h, d, col, o) => sc.put(m, x * F, y, -z * F, w, h, d, col, o), lawn = rgb(D ? '#2C313A' : '#F1F3F6'), lawn2 = rgb(D ? '#333944' : '#E4E8ED'), ink = rgb(D ? '#5A6272' : '#C3CAD4'), post = rgb(D ? '#E8EBF0' : '#FFFFFF');
    for (let i = 0; i < 13; i++) put('box', 0, -.4, -13 + i * 2.6, 34, .4, 2.6, i % 2 ? lawn : lawn2, { b: 0 }); put('box', 0, .004, GZ, 30, .012, .14, ink, { b: 0 }); for (const e of [-1, 1]) { put('box', e * 6.4, .004, GZ - 2.1, .14, .012, 4.2, ink, { b: 0 }); } put('box', 0, .004, GZ - 4.2, 12.94, .012, .14, ink, { b: 0 });
    // Le but, son filet, et la cible dorée
    for (const e of [-1, 1]) { put('cyl', e * GW, 0, GZ, .2, GH, .2, post, { b: .03 }); put('box', e * GW, 0, GZ + 1.5, .07, GH * .62, .07, ink, { b: 0 }); } put('box', 0, GH - .1, GZ, GW * 2 + .2, .2, .2, post, { b: .06 }); const a = my ? .22 : .75; this.net = this.net.filter(e => now - e.t < 500); const push = (x, y) => { let q = 0; for (const e of this.net) { const u = (now - e.t) / 500; q += Math.max(0, 1 - Math.hypot(e.x - x, e.y - y) / 1.5) * Math.sin(u * Math.PI) * (1 - u) * 1.5; } return q; };
    for (let i = 0; i <= 14; i++) { const x = -GW + i * GW * 2 / 14; for (let j = 0; j < 4; j++) { const y = j * GH / 4; put('box', x, y, GZ + 1.35 + push(x, y + .3) - j * .16, .035, GH / 4, .035, ink, { b: 0, a }); } } for (let j = 0; j <= 5; j++) for (let i = 0; i < 7; i++) { const x = -GW + (i + .5) * GW * 2 / 7, y = j * GH / 5; put('box', x, y, GZ + 1.35 + push(x, y) - y * .24, GW * 2 / 7, .035, .035, ink, { b: 0, a }); }
    if (this.keep !== null) { const m = mark(g.seed, Math.max(0, t)), z = ease.back(clamp(m.k * 4, 0, 1)) * clamp((4 - m.k) * 5, 0, 1), q = [Math.SQRT1_2, 0, 0, Math.SQRT1_2]; if (z > .03 && t > 0) { put('cyl', m.x, m.y, GZ + .55, 1.36 * z, .08, 1.36 * z, GOLD, { b: .02, q, a: my ? .4 : 1 }); put('cyl', m.x, m.y, GZ + .52 - (my ? -.06 : .02), .86 * z, .08, .86 * z, WHITE, { b: .02, q, a: my ? .4 : 1 }); put('cyl', m.x, m.y, GZ + .5 - (my ? -.1 : .04), .42 * z, .08, .42 * z, GOLD, { b: .02, q, a: my ? .4 : 1 }); } this.man(k, F, now, t); }
    // Les tireurs attendent derrière leur ballon
    const cool = clamp((this.next - now) / 500, 0, 1); for (const id of g.ids) { if (id === this.keep || !this.sp || g.outs.includes(id)) continue; const x = this.sp[id], u = clamp((now - (this.kick[id] ?? 0)) / 420, 0, 1), go = Math.sin(u * Math.PI), own = id === g.id && !g.demo; if (my) hero(sc, x * F, 0, -(-1.5 + go * 1.1) * F, my ? Math.PI / 2 : -Math.PI / 2, this.col(id), { s: .95, run: go, t: now / 1000 }); if (u >= 1 && !(own && cool > 0)) this.ball(put, x, .28, 0, 0, own ? 1 : .9); }
    for (const b of this.b.values()) {
      const u = (clock - b.t0) / 1000 / b.dur; if (u < 0) continue; if (b.end === undefined || u < 1) { if (my && u >= 1 && !b.told) { b.told = true; if (!b.out) { const ok = seen(b, k); g.send({ r: [b.n, ok ? 1 : 0] }); b.held = ok; } } const p = along(b, b.held ? 1 : Math.min(u, b.out ? 2.2 : 1.12)); this.ball(put, p.x, p.y, p.z, u * 9 * (b.cv > 0 ? 1 : -1)); if (u < 1) for (let i = 1; i < 7; i++) { const q = along(b, Math.max(0, u - i * .035)); put('ball', q.x, q.y + .08, q.z, .34 - i * .045, .34 - i * .045, .34 - i * .045, PAL[SLOT[b.id]], { b: 0, a: .5 - i * .07 }); } if (u < 1) put('cyl', p.x, .012, p.z, .5, .01, .5, rgb(D ? '#15181D' : '#B9C0CB'), { b: 0, a: .7 }); continue; }
      const w = (now - b.et) / 1000; if (w > .9) { this.b.delete(b.n); continue; } const p = along(b, 1); if (b.end === 1) { const s = b.gx >= k.x ? 1 : -1; this.ball(put, p.x + s * w * 4.5, Math.abs(p.y + 3 * w - 9 * w * w), p.z - w * 6, w * 12); } else if (b.end === 2) { const q = along(b, u); this.ball(put, q.x, Math.max(.28, q.y), q.z, u * 9); } else this.ball(put, p.x, Math.max(.28, p.y - 5 * w * w), p.z + 1.1 - Math.max(0, w - .2) * .6, w * 6);
    }
    this.bits = this.bits.filter(b => (b.t += dt) < .7); for (const b of this.bits) { b.vy -= 14 * dt; b.x += b.vx * dt; b.y = Math.max(.05, b.y + b.vy * dt); b.z += b.vz * dt; const s = b.s * (1 - b.t / .7); put('box', b.x, b.y, b.z, s, s, s, b.col, { b: 0, yaw: b.t * 9 }); }
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return; this.hud(c, t, my, now);
  }
  col(id) { return PAL[SLOT[id]]; }
  ball(put, x, y, z, a, s = 1) { const r = .56 * s, q = [Math.sin(a / 2), 0, 0, Math.cos(a / 2)]; put('ball', x, y - r / 2, z, r, r, r, WHITE, { b: 0 }); for (const [u, v] of [[0, 0], [1.35, .5], [2.6, -.6], [3.9, .4], [5.1, -.3]]) { const A = a + u, X = Math.cos(v) * Math.sin(A), Y = Math.cos(v) * Math.cos(A), Z = Math.sin(v); put('ball', x + Z * r * .36, y - r * .15 + Y * r * .36, z + X * r * .36, r * .32, r * .32, r * .32, [.13, .14, .17], { b: 0 }); } }
  /** Le gardien : un bloc, deux grands gants, qui penche quand il se jette. */
  man(k, F, now, t) {
    const sc = this.sc, col = this.col(this.keep), x = k.x * F, z = -(GZ - .45) * F, face = F > 0 ? Math.PI / 2 : -Math.PI / 2, lean = clamp(k.vx / RUN, -1, 1) * F, hop = k.save ? Math.max(0, 1 - (now - k.save) / 260) : 0, put = craft(sc, x, k.y, z, face, 1); hero(sc, x, k.y, z, face, col, { s: 1.24, run: Math.min(.6, Math.abs(k.vx) / 8), t: now / 1000, squash: hop }); const up = clamp(k.y / 1.4, 0, 1), side = F > 0 ? 1 : -1;
    for (const e of [-1, 1]) { const w = e * side === Math.sign(lean) ? Math.abs(lean) : -Math.abs(lean) * .4, X = x + e * (.86 + w * .16), Y = k.y + .72 + up * .72 + w * .22 + hop * .15; sc.put('box', X, Y, z + .16 * F, .46, .52, .3, WHITE, { b: .13 }); sc.put('box', X - e * .12, Y - .16, z + .16 * F, .3, .2, .28, tint(col, -.25), { b: .06 }); sc.put('box', x + e * .62, k.y + .6 + up * .4, z + .05 * F, .34, .26, .26, col, { b: .08 }); }
  }
  hud(c, t, my, now) {
    const g = this.g, A = g.area, x = g.W / 2, n = turnsOf(g.ids.length), len = SECS / n, y = A.y + (g.land ? 2 : 10); for (const id of g.others) if (id !== this.keep && this.sp && !g.outs.includes(id) && t < 20) { const F = my ? -1 : 1, q = this.sc.spot(this.sp[id] * F, my ? 1.5 : .85, my ? -1.5 : 0); this.word(c, g.name(id), q.x, q.y, id); } if (this.keep !== null && !my) { const q = this.sc.spot(this.k.x, this.k.y + 2.2, -(GZ - .45)); this.word(c, g.name(this.keep), q.x, q.y, this.keep); }
    if (this.keep === null) return; const w = 26, l = n * w; for (let i = 0; i < n; i++) { const X = x - l / 2 + i * w + 2; box(c, X, y, w - 4, 6, 3, T.line); const k = clamp((g.now() - this.t0) / 1000 / len, 0, 1), v = i < this.turn ? 1 : i === this.turn ? k : 0; if (v > 0) box(c, X, y, Math.max(6, (w - 4) * v), 6, 3, i === this.turn ? g.color(this.keep) : T.sub); }
    if (!g.plays) return; const u = clamp(1 - (this.next - now) / (coolOf(g.ids.length) * 1000), 0, 1), Y = A.y + A.h - (g.land ? 14 : 26); if (!my && u < 1) { box(c, x - 45, Y, 90, 7, 3.5, T.line); box(c, x - 45, Y, Math.max(7, 90 * u), 7, 3.5, g.color(g.id)); } if (this.path?.length > 1) { c.strokeStyle = g.color(g.id); c.lineCap = c.lineJoin = 'round'; c.globalAlpha = .55; c.lineWidth = 7; c.beginPath(); for (const e of this.path) if (now - e[2] < 450) c.lineTo(e[0], e[1]); c.stroke(); c.globalAlpha = 1; }
    if (now - this.swap < 3600 && this.turn < 3 && t > .3) text(c, my ? 'Glisse le doigt pour te jeter' : 'Tire d\'un coup de doigt vers le haut', x, Y - 18, 17, T.ink, { w: 700, max: g.W - 24 });
  }
  word(c, s, x, y, id) { c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(s, x, y); text(c, s, x, y, 13, this.g.color(id), { w: 700 }); }
}
{ let v = null, was = 1e9, n = 0, at = 0, r = null; penaltys.demo = [8, (c, t) => { const none = () => { }; if (t < was) { v?.close(); let clock = 0; r = rng(9); v = new Goal({ id: 1, ids: [0, 1, 2], others: [0, 2], outs: [], scores: {}, seed: 14, plays: false, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, live: () => true, now: () => v.clock, name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, fx: new Proxy({}, { get: () => none }) }); v.demo = true; v.clock = 0; v.on(-1, { k: 0, n: 0, t0: -9e3 }); n = 0; at = .5; } const dt = clamp(t - was, 0, .1); was = t; v.clock = t * 1000;
  if (t > at) { at = t + 1.15; const id = 1 + n % 2, m = mark(14, t + .8), gx = n % 3 === 2 ? m.x : r.range(-3, 3), gy = n % 3 === 2 ? m.y : r.range(.5, 2); v.on(-1, { b: [n++, id, gx, gy, r.range(-1.6, 1.6), .85, t * 1000] }); } for (const b of v.b.values()) if (b.end === undefined) { const u = (v.clock - b.t0) / 1000 / b.dur; if (u > .3) { v.k.tx = b.gx * (b.n % 2 ? .95 : .35); v.k.ty = b.n % 2 ? clamp(b.gy - .9, 0, 1.4) : 0; } if (u >= 1) { const g = mark(14, t); v.on(-1, { e: [b.n, seen(b, v.k) ? 1 : Math.hypot(b.gx - g.x, b.gy - g.y) < .72 ? 4 : 0, b.id] }); } } v.q = c.getTransform().a; v.draw(c, dt || .016, t); }]; }
