// Le mot du milieu : pomme de … cuite. Un seul mot finit la première expression et commence la seconde.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { clamp, lerp, ease, inRect, sac, rng, mix, prime, primeSay } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, badge } from '../core/mini.js';
import { q as Q, l as L } from '../core/art.js';
import { MILIEUX } from '../core/milieux.js';

const N = 8, MAX = 26, RUSH = 9, SHOW = 2.9, HINT = [9, 15, 20];
const flat = w => w.toUpperCase().replace(/Œ/g, 'OE').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), low = s => s[0].toLowerCase() + s.slice(1);
/** Les deux expressions entières, une fois le mot trouvé. */
const left = (a, w) => a.endsWith('+') ? a.slice(0, -1) + w : /['-]$/.test(a) ? a + w : `${a} ${w}`, right = (w, b) => w[0].toUpperCase() + w.slice(1) + (b[0] === '-' ? b : ` ${b}`);
/** Les lettres à toucher : celles du mot, plus quelques-unes de trop. */
const tray = (w, r) => { const l = [...flat(w)], n = clamp(l.length + 2, 8, 12), more = 'AEIOURSTLNMPCD'; while (l.length < n) l.push(more[r.int(more.length)]); return r.shuffle(l); };

export const milieu = {
  id: 'milieu', name: 'Le mot du milieu', cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, rule: 'Pomme de … cuite. Trouve le mot qui va avec les deux, lettre après lettre.',
  how: 'Un même mot finit la première expression et commence la seconde. Touche ses lettres dans l\'ordre, il y en a toujours quelques-unes en trop. Le premier marque trois points, le deuxième deux, les autres un seul, et dès que quelqu\'un a trouvé, il ne reste que neuf secondes. Une lettre se dévoile de temps en temps. Une question dorée, on ne sait jamais laquelle, vaut le triple, et la dernière compte double.',
  art: Q(1.5, 3, 9, 'B', 2) + Q(13.5, 3, 9, 'O', 2) + Q(5.5, 12.5, 13, 'R', 3) + L('M9 19H15', 'W', 2.2),
  server(s) {
    const W = sac(s.seed, MILIEUX, N).map((e, i) => ({ w: e.w, a: sac(s.seed, e.a, 1, 40 + i)[0], b: sac(s.seed, e.b, 1, 70 + i)[0] })); let r = -1, end = 0, on = false, got = [];
    const begin = () => { if (++r >= N || !s.alive().length) return s.end(.2); got = []; const t0 = Math.round(Math.max(s.now(), s.at)); on = true; end = t0 + MAX * 1000; s.all({ r, q: { ...W[r], l: tray(W[r].w, rng(mix(s.seed, 900 + r))).join('') }, t0, end }); };
    const show = () => { if (!on) return; on = false; s.all({ rev: 1 }); s.after(SHOW, begin); }, check = () => { const k = r; if (on && s.alive().every(i => got.includes(i))) s.after(.9, () => { if (r === k) show(); }); };
    return {
      init: () => s.after(0, begin), lost: check, tick() { if (on && s.now() > end + 250) show(); },
      on(id, d) { if (!on || d.r !== r || got.includes(id) || d.w !== flat(W[r].w)) return; got.push(id); const v = Math.max(1, 4 - got.length) * prime(s.seed, N, r); s.add(id, v); if (got.length === 1) end = Math.min(end, s.now() + RUSH * 1000); s.all({ ok: id, v, end }); check(); },
    };
  },
  client: g => new Milieu(g),
  bot(b) { let at = 1e15, say = null; return { on(_, d) { if (d.q) { const w = flat(d.q.w), k = 1.25 - b.level * .7; at = d.t0 + (4 + w.length * .5 + b.rng() * 22) * 1000 * k; say = { r: d.r, w }; } if (d.rev) at = 1e15; }, tick() { if (b.now() < at) return; at = 1e15; b.send(say); } }; },
};

class Milieu {
  constructor(g) { this.g = g; this.r = -1; this.p = []; this.got = new Map(); this.hit = new Map(); }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.q) { Object.assign(this, { r: d.r, q: d.q, w: flat(d.q.w), t0: d.t0, end: d.end, p: [], got: new Map(), rev: false, born: now, no: 0, given: 0, L: [...d.q.l].map((l, i) => ({ l, i })) }); this.x = prime(g.seed, N, d.r); this.au = this.x > 2; g.side = primeSay(g.seed, N, d.r); if (this.au) g.sfx('flag', { vol: .6 }); if (d.r) g.sfx('swish', { vol: .5 }); g.buzz('tick'); }
    if (d.ok !== undefined) { const first = !this.got.size; this.got.set(d.ok, { v: d.v, t: now }); this.end = d.end; if (d.ok !== g.id) { g.sfx(first && !this.done ? 'warn' : 'tick', { vol: .5 }); if (first && !this.done) g.buzz('twice'); } const s = this.seat(d.ok); g.gain(d.v, s.x, s.y - 26, { size: d.ok === g.id ? 40 : 24, color: g.color(d.ok) }); if (d.ok === g.id) { chord(2, 3 + Math.min(4, d.v), .9); g.buzz('heavy'); } }
    if (d.rev) { this.rev = true; this.rt = now; if (!this.done && g.plays) g.sfx('drop', { vol: .5 }); }
  }
  get done() { return this.p.length === this.w?.length && this.p.map(i => this.L[i].l).join('') === this.w; }
  get lie() { const A = this.g.area; return A.w > A.h * 1.1; }
  seat(id) { const g = this.g, A = g.area, l = g.ids, w = Math.min(54, (A.w - 24) / l.length), F = this.lay().F; return { x: F.x + F.w / 2 + (l.indexOf(id) - (l.length - 1) / 2) * Math.min(w, F.w / l.length), y: A.y + A.h - 24 }; }
  /** L'énigme en haut, les lettres en bas ; côte à côte quand l'écran est couché. */
  lay() {
    const A = this.g.area, lie = this.lie, m = this.L?.length ?? 8, C = Math.ceil(m / 2), F = lie ? { x: A.x + 8, y: A.y + 4, w: A.w * .52, h: A.h - 50 } : { x: A.x + 10, y: A.y + 6, w: A.w - 20, h: A.h * .54 }, B = lie ? { x: F.x + F.w + 14, y: A.y + 4, w: A.w - F.w - 32, h: A.h - 50 } : { x: A.x + 10, y: F.y + F.h + 8, w: A.w - 20, h: A.h - F.h - 66 };
    const z = Math.min(B.w / C, B.h / 2, 92), x = B.x + (B.w - z * C) / 2, y = B.y + (B.h - z * 2) / 2, n = this.w?.length ?? 5, s = Math.min((F.w - 16) / n, 58, F.h * .27), sx = F.x + (F.w - s * n) / 2, sy = F.y + F.h * .5 - s / 2; return { F, z, s, key: Array.from({ length: m }, (_, i) => ({ i, x: x + i % C * z + 4, y: y + (i / C | 0) * z + 4, w: z - 8, h: z - 8 })), slot: Array.from({ length: n }, (_, i) => ({ i, x: sx + i * s + 2.5, y: sy + 2.5, w: s - 5, h: s - 5 })) };
  }
  get open() { return this.g.plays && this.r >= 0 && !this.rev && !this.done && performance.now() - this.no > 420 && this.g.now() > this.t0; }
  put(i) {
    const g = this.g; if (!this.open || this.p.includes(i) || this.p.length >= this.w.length) return; const now = performance.now(); this.p.push(i); this.hit.set(i, now); g.sfx('tap', { vol: .5, rate: 1 + this.p.length * .05 }); g.buzz('tick');
    if (this.p.length < this.w.length) return; if (this.done) { g.send({ r: this.r, w: this.w }); this.dt = now; g.sfx('done', { vol: .7 }); const o = this.lay().slot; g.fx.burst(o[0].x + (o.at(-1).x + o[0].w - o[0].x) / 2, o[0].y + o[0].h / 2, SLOT[g.id], 18, 340, 10); } else { this.no = now; g.sfx('bad', { vol: .5 }); g.buzz('twice'); }
  }
  drop(i) { if (!this.open || i < this.given || i >= this.p.length) return; this.p.length = i; this.g.sfx('tap', { vol: .4, rate: .8 }); this.g.buzz('tick'); }
  down(p) { if (this.r < 0) return; const o = this.lay(), k = o.key.find(b => inRect(p, b, 4)); if (k) return this.p.includes(k.i) ? this.drop(this.p.indexOf(k.i)) : this.put(k.i); const s = o.slot.find(b => inRect(p, b, 3)); if (s) this.drop(s.i); }
  key(e) { if (e.key === 'Backspace') return this.drop(this.p.length - 1); const l = flat(e.key); if (!/^[A-Z]$/.test(l) || !this.L) return; const k = this.L.find(k => k.l === l && !this.p.includes(k.i)); if (k) this.put(k.i); }
  /** Une lettre offerte : les premières cases se remplissent toutes seules. */
  give(n) { const keep = this.p.slice(0, n), ok = keep.length === n && keep.every((i, k) => this.L[i].l === this.w[k]); this.given = n; if (ok) return; this.p = []; for (let k = 0; k < n; k++) this.p.push(this.L.find(e => e.l === this.w[k] && !this.p.includes(e.i)).i); this.g.sfx('pick', { vol: .5 }); }
  draw(c, dt) {
    const g = this.g, now = performance.now(); if (this.r < 0 || g.now() < this.t0 - 400) return; const { F, z, s, key, slot } = this.lay(), age = (g.now() - this.t0) / 1000, q = this.q; void dt;
    if (this.no && now - this.no > 420) { this.no = 0; this.p.length = this.given; } const n = HINT.filter(h => age > h).length; if (!this.rev && !this.done && !this.no && n > this.given && n < this.w.length - 1) this.give(n); if (this.rev && !this.done && now - this.rt > 60) { this.p = []; for (const l of this.w) this.p.push(this.L.find(e => e.l === l && !this.p.includes(e.i)).i); }
    if (this.pilot && this.open && g.live() && now > (this.pn ?? 0) && age > 2.5) { this.pn = now + 420; const e = this.L.find(e => e.l === this.w[this.p.length] && !this.p.includes(e.i)); if (e) this.put(e.i); }
    // Les deux expressions, puis le mot entre les deux
    const u = ease.back(clamp((now - this.born) / 340, 0, 1)), x = F.x + F.w / 2, full = this.done || this.rev, big = Math.min(34, F.h * .13), top = F.y + F.h * .17, bot = F.y + F.h * .83, W = Math.min(F.w, 440); if (this.au) box(c, x - W / 2 - 5, F.y - 5, W + 10, F.h + 10, 24, COL[3]); box(c, x - W / 2, F.y, W, F.h, 20, T.panel); badge(c, x + W / 2 - 24, F.y + 21, this.x, u); const k = full ? ease.io(clamp((now - (this.dt > this.born ? this.dt : this.rt)) / 380, 0, 1)) : 0, say = (str, y, dy, a) => { c.globalAlpha = a; text(c, str, x, y + dy, big * lerp(.7, 1, u), T.ink, { w: 800, max: W - 30 }); c.globalAlpha = 1; };
    const A0 = q.a.endsWith('+') ? q.a.slice(0, -1) : q.a.replace(/-$/, ''), B0 = q.b.replace(/^-/, ''); if (k < 1) { say(`${A0} …`, top, -k * 8, 1 - k); say(`… ${B0}`, bot, k * 8, 1 - k); } if (k > 0) { say(left(q.a, q.w), top, (1 - k) * 8, k); say(right(q.w, q.b), bot, (k - 1) * 8, k); }
    const bad = this.no ? Math.sin((now - this.no) / 20) * 6 * clamp(1 - (now - this.no) / 420, 0, 1) : 0, mine = SLOT[g.id]; slot.forEach((b, i) => { const l = this.p[i] === undefined ? '' : this.L[this.p[i]].l, t = l ? clamp((now - (this.hit.get(this.p[i]) ?? 0)) / 160, 0, 1) : 1, hop = this.done ? Math.sin(clamp((now - this.dt - i * 45) / 300, 0, 1) * Math.PI) * 10 : 0, free = i < this.given && !this.done, col = this.done ? COL[mine] : this.no ? COL[1] : l ? free || this.rev ? COL[3] : T.ink : T.cell; c.save(); c.translate(b.x + b.w / 2 + bad, b.y + b.h / 2 - hop); c.scale(lerp(.7, 1, ease.back(t)) * u, lerp(.7, 1, ease.back(t)) * u); box(c, -b.w / 2, -b.h / 2, b.w, b.h, b.w * .2, col); if (l) text(c, l, 0, s * .03, s * .56, this.done ? onColor(g.id) : this.no ? '#fff' : free || this.rev ? '#16181D' : T.bg, { w: 800 }); c.restore(); });
    // Le temps, qui se vide sous le mot
    if (!this.rev) { const a = clamp((this.end - g.now()) / 1000 / (this.got.size ? RUSH : MAX), 0, 1), w = Math.min(W - 60, 260), y = slot[0].y + s + 6; box(c, x - w / 2, y, w, 6, 3, T.cell); if (a > .02) box(c, x - w / 2, y, w * a, 6, 3, this.got.size ? COL[1] : T.ink); }
    for (const b of key) { const e = this.L[b.i], used = this.p.includes(b.i), v = ease.back(clamp((now - this.born - 80 - b.i * 28) / 240, 0, 1)); if (v <= 0) continue; const t = clamp(1 - (now - (this.hit.get(b.i) ?? 0)) / 150, 0, 1); c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(v * (1 - t * .1), v * (1 - t * .1)); if (used || full || !g.plays) c.globalAlpha = used ? .22 : full || !g.plays ? .4 : 1; box(c, -b.w / 2, -b.h / 2 + 4, b.w, b.h - 1, b.w * .2, T.dark ? 'rgb(0 0 0 / .4)' : 'rgb(20 24 34 / .13)'); box(c, -b.w / 2, -b.h / 2, b.w, b.h - 1, b.w * .2, T.panel); text(c, e.l, 0, z * .01, z * .46, T.ink, { w: 800 }); c.restore(); }
    for (const id of g.ids) { if (g.outs.includes(id)) continue; const p = this.seat(id), o = this.got.get(id), h = o ? Math.sin(clamp((now - o.t) / 300, 0, 1) * Math.PI) * 9 : 0; block(c, p.x - 14, p.y - 14 - h, 28, SLOT[id], 1, o ? 1 : .35); if (o) { c.strokeStyle = onColor(id); c.lineWidth = 3.4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(p.x - 6, p.y - h); c.lineTo(p.x - 1, p.y + 5 - h); c.lineTo(p.x + 7, p.y - 5 - h); c.stroke(); } }
  }
}
milieu.demo = [6.4, (c, t) => {
  const W = 'TERRE', n = clamp(Math.floor((t - 1.2) / .5), 0, 5), done = t > 4, k = ease.io(clamp((t - 4) / .4, 0, 1)); box(c, 3, 4, 94, 62, 8, T.panel); c.globalAlpha = 1 - k; if (k < 1) { text(c, 'Pomme de …', 50, 15, 10, T.ink, { w: 800 }); text(c, '… cuite', 50, 56, 10, T.ink, { w: 800 }); } c.globalAlpha = k; if (k) { text(c, 'Pomme de terre', 50, 15, 10, T.ink, { w: 800 }); text(c, 'Terre cuite', 50, 56, 10, T.ink, { w: 800 }); } c.globalAlpha = 1;
  [...W].forEach((l, i) => { const on = i < n, hop = done ? Math.sin(clamp((t - 4 - i * .06) / .3, 0, 1) * Math.PI) * 4 : 0; box(c, 11 + i * 16, 27 - hop, 14.5, 14.5, 3, done ? COL[2] : on ? T.ink : T.cell); if (on) text(c, l, 18.25 + i * 16, 34.7 - hop, 8.6, done ? '#fff' : T.bg, { w: 800 }); }); const K = 'RTAEERLO', order = [1, 3, 0, 5, 4]; [...K].forEach((l, i) => { const u = order.indexOf(i), used = u >= 0 && u < n; c.globalAlpha = used ? .25 : 1; box(c, 9 + i % 4 * 21, 71 + (i / 4 | 0) * 14.5, 19, 12.5, 3, T.cell); text(c, l, 18.5 + i % 4 * 21, 77.6 + (i / 4 | 0) * 14.5, 8, T.ink, { w: 800 }); c.globalAlpha = 1; });
}];
