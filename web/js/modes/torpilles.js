// Torpilles : une bataille navale sans tour de jeu. Tous les tirs se voient : un navire touché attire tout le monde.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, p as P } from '../core/art.js';

const N = 7, FLEET = [4, 3, 3, 2], LOAD = 1.35, QUICK = .3, SECS = 90, SEA = '#3E8FB0', DEEP = '#2F7796', FOAM = '#EAF4F8', HULL = '#868C96', DECK = '#5E646E';
const col = i => i % N, row = i => i / N | 0, near = i => [col(i) > 0 && i - 1, col(i) < N - 1 && i + 1, i - N, i + N].filter(j => j !== false && j >= 0 && j < N * N);
/** Une flotte au hasard, deux navires ne se touchent jamais. */
const fleet = r => { for (;;) { const used = new Set(), out = []; for (const n of FLEET) for (let k = 0; k < 60; k++) { const h = r() < .5, x = r.int(h ? N - n + 1 : N), y = r.int(h ? N : N - n + 1), l = Array.from({ length: n }, (_, i) => (y + (h ? 0 : i)) * N + x + (h ? i : 0)); if (l.some(i => used.has(i) || near(i).some(j => used.has(j)))) continue; for (const i of l) used.add(i); out.push(l); break; } if (out.length === FLEET.length) return out; } };
const cross = i => [i, ...near(i)];
/** Là où un bon joueur tirerait : autour d'un navire touché, dans l'axe s'il est connu, sinon une case sur deux. */
const best = (marks, r, k) => { const open = Array.from({ length: N * N }, (_, i) => i).filter(i => marks[i] === undefined); if (!open.length) return null; const hits = Object.keys(marks).filter(i => marks[i] === 1).map(Number); if (hits.length && r() < .35 + k * .65) { const line = hits.flatMap(i => near(i).filter(j => marks[2 * i - j] === 1 && near(i).includes(2 * i - j))).filter(j => marks[j] === undefined), l = line.length ? line : hits.flatMap(near).filter(j => marks[j] === undefined); if (l.length) return r.pick(l); } const dry = open.filter(i => (col(i) + row(i)) % 2 === 0 && !near(i).some(j => marks[j] === 2)); return r.pick(dry.length && r() < k ? dry : open); };

export const torpilles = {
  id: 'torpilles', name: 'Torpilles', cat: 'arenes', secs: SECS, referee: true, trio: true, wide: true, rule: 'Trouve et coule les flottes des autres. Tout le monde tire en même temps.',
  how: 'Touche une case pour y envoyer une torpille. Un navire touché rapporte un point et te laisse retirer aussitôt ; le couler en rapporte trois de plus, même si un autre l\'avait trouvé. La caisse qui flotte donne un tir en croix. Une flotte coulée est remplacée.',
  art: P('M2 13H22L19 19H5Z', 'K') + Q(7, 8.5, 9, 'R', .6) + Q(10, 4.5, 3.4, 'Y', .5) + L('M2 21.500C5 20 7 23 10 21.500S16 20 22 21.500', 'L', 2),
  demo: [5, (c, t) => { const z = 13, X = 17, Y = 14, C = i => [X + (i % 5) * z, Y + (i / 5 | 0) * z]; for (let i = 0; i < 25; i++) { const [x, y] = C(i); c.fillStyle = SEA; rrect(c, x + .6, y + .6, z - 1.2, z - 1.2, 2.4); c.fill(); } if (t > 3.6) boat(c, X, Y + 3 * z, z, 3, true, clamp((t - 3.6) * 3, 0, 1), true); [[7, .5, 0], [17, 1.2, 1], [16, 2, 1], [12, 2.6, 0], [15, 3.3, 1]].forEach(([i, at, k]) => { const [x, y] = C(i), e = t - at; if (e < 0) return; if (e < .3) shell(c, x + z / 2, y + z / 2, z * (1.6 - e * 3.6)); else mark(c, x + z / 2, y + z / 2, z, k, e - .3, t); }); }],
  server(s) {
    const seas = {}, ready = {}, salvo = {}; let crate = null, next = 7;
    const fresh = id => { seas[id] = { l: fleet(s.rng), hit: new Set(), done: new Set(), busy: false }; s.to(id, { my: seas[id].l }); };
    return {
      init() { for (const id of s.ids) fresh(id); },
      lost(id) { s.all({ off: id }); if (crate?.[0] === id) crate = null; },
      on(id, d) {
        const t = s.t(), l = s.alive(); if (!Array.isArray(d.f) || !l.includes(id) || t < (ready[id] ?? 0) - .12) return; const [to, i] = d.f, S = seas[to]; if (to === id || !l.includes(to) || !S || S.busy || !Number.isInteger(i) || i < 0 || i >= N * N || S.hit.has(i) && !salvo[id]) return;
        const big = salvo[id], out = [], sunk = []; let pts = 0; salvo[id] = false; let box = false;
        for (const j of big ? cross(i) : [i]) { if (S.hit.has(j)) continue; S.hit.add(j); const b = S.l.findIndex(b => b.includes(j)); out.push([j, b < 0 ? 0 : 1]); if (crate && crate[0] === to && crate[1] === j) { box = true; crate = null; next = t + 6; } if (b >= 0) { pts++; if (S.l[b].every(k => S.hit.has(k))) { S.done.add(b); sunk.push(S.l[b]); pts += 3; } } }
        if (box) salvo[id] = true; ready[id] = t + (pts || box ? QUICK : LOAD); if (pts) s.add(id, pts); const all = S.done.size === FLEET.length; s.all({ h: [id, to, i], o: out, k: sunk, p: pts, b: box ? 1 : 0, w: +(ready[id]).toFixed(2), x: big ? 1 : 0, a: all ? 1 : 0 });
        if (all) { S.busy = true; if (crate?.[0] === to) crate = null; s.after(2.4, () => { if (!s.alive().includes(to)) return; s.all({ new: to }); fresh(to); }); }
      },
      tick(t) { if (t > next && !crate) { const l = s.alive().filter(i => !seas[i].busy), to = l.length ? s.rng.pick(l) : null; next = t + 4; if (to === null) return; const S = seas[to], o = Array.from({ length: N * N }, (_, i) => i).filter(i => !S.hit.has(i) && !S.l.some(b => b.includes(i))); if (o.length < 6) return; crate = [to, s.rng.pick(o)]; s.all({ c: crate }); } },
    };
  },
  client: g => new Seas(g),
  bot(b) {
    const m = {}, busy = new Set(); let at = 1.2 + b.rng(), to = null, crate = null; for (const i of b.ids) m[i] = {}; return {
      on(_, d) { if (d.h) { const [f, k] = d.h; for (const [i, v] of d.o) m[k][i] = v; for (const l of d.k) for (const i of l) m[k][i] = 2; if (d.a) busy.add(k); if (crate && d.o.some(([i]) => crate[0] === k && crate[1] === i)) crate = null; if (f === b.id) at = d.w + lerp(1.7, .35, b.level) * (.5 + b.rng()); } if (d.new !== undefined) { m[d.new] = {}; busy.delete(d.new); } if (d.c) crate = d.c; },
      tick(t) { if (t < at) return; const l = b.foes().filter(i => !busy.has(i)); at = t + 1; if (!l.length) return; if (crate && l.includes(crate[0]) && b.rng() < .25 + b.level * .5) { b.send({ f: crate }); return; } const hot = l.filter(i => Object.values(m[i]).includes(1)); if (!l.includes(to) || b.rng() < .2) to = b.rng.pick(l); if (hot.length && b.rng() < .3 + b.level * .5) to = b.rng.pick(hot); const i = best(m[to], b.rng, b.level); if (i !== null) b.send({ f: [to, i] }); },
    };
  },
};
/** Un navire vu du dessus, couché sur n cases. up : 0 coulé d'un bloc, 1 bien visible. */
const boat = (c, x, y, z, n, flat, up = 1, dead = false, tint = HULL) => { c.save(); c.globalAlpha *= up; c.translate(x, y); if (!flat) { c.translate(z, 0); c.rotate(Math.PI / 2); } const w = n * z, p = z * .15, h = z - p * 2, X = p * .6, W = w - p * 1.2; c.fillStyle = dead ? DECK : tint; c.beginPath(); c.moveTo(X + h * .35, p); c.lineTo(X + W - h * .6, p); c.quadraticCurveTo(X + W - h * .1, p + h * .12, X + W, z / 2); c.quadraticCurveTo(X + W - h * .1, p + h * .88, X + W - h * .6, z - p); c.lineTo(X + h * .35, z - p); c.quadraticCurveTo(X, z - p, X, z - p - h * .3); c.lineTo(X, p + h * .3); c.quadraticCurveTo(X, p, X + h * .35, p); c.fill(); c.fillStyle = 'rgba(0,0,0,.2)'; rrect(c, X + h * .3, z / 2 - h * .16, W - h * 1.1, h * .32, h * .16); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; const m = X + W * .42; rrect(c, m - h * .3, z / 2 - h * .27, h * .6, h * .54, h * .14); c.fill(); if (n > 2) for (const k of [.2, .7]) { c.beginPath(); c.arc(X + W * k, z / 2, h * .17, 0, 7); c.fill(); } c.restore(); };
const shell = (c, x, y, r) => { c.fillStyle = '#16181D'; c.beginPath(); c.arc(x, y, Math.max(1, r * .3), 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, r * .08); c.beginPath(); c.arc(x, y, Math.max(1, r * .62), 0, 7); c.stroke(); };
/** Dans l'eau : un cercle d'écume. Touché : une braise. */
const mark = (c, x, y, z, k, e, t) => { const u = ease.back(clamp(e / .22, 0, 1)); if (!k) { c.strokeStyle = FOAM; c.lineWidth = z * .07; c.beginPath(); c.arc(x, y, z * .17 * u, 0, 7); c.stroke(); if (e < .5) { c.globalAlpha *= 1 - e * 2; c.beginPath(); c.arc(x, y, z * (.17 + e * .7), 0, 7); c.stroke(); c.globalAlpha /= Math.max(.001, 1 - e * 2); } return; } const f = 1 + Math.sin(t * 9 + x) * .07; c.fillStyle = COL[1]; c.beginPath(); c.arc(x, y, z * .36 * u, 0, 7); c.fill(); c.fillStyle = COL[7]; c.beginPath(); c.arc(x, y + z * .03, z * .25 * u * f, 0, 7); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.arc(x, y + z * .06, z * .13 * u * f, 0, 7); c.fill(); };
const crateOf = (c, x, y, z, t) => { const s = z * .56, Y = y + Math.sin(t * 2.6) * z * .05; c.save(); c.translate(x, Y); c.rotate(Math.sin(t * 1.9) * .1); c.fillStyle = COL[3]; rrect(c, -s / 2, -s / 2, s, s, s * .16); c.fill(); c.strokeStyle = '#16181D'; c.lineWidth = s * .15; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -s * .27); c.lineTo(0, s * .27); c.moveTo(-s * .27, 0); c.lineTo(s * .27, 0); c.stroke(); c.restore(); };
class Seas {
  constructor(g) { this.g = g; this.m = {}; this.sunk = {}; this.my = []; this.shots = []; this.wake = {}; this.busy = new Set(); for (const i of g.ids) { this.m[i] = {}; this.sunk[i] = []; } this.to = g.foe(); this.until = 0; this.from = 0; this.want = null; this.big = false; }
  get rest() { return this.g.ids.filter(i => i !== this.g.id && !this.g.outs.includes(i)); }
  boxes() {
    const A = this.g.area, l = this.rest, tabs = l.length > 1 || !this.g.plays, land = A.w > A.h * 1.12, out = { tabs: [], land }; if (land) { const q = tabs ? Math.min(86, (A.h - 2) / l.length - 31) : 0, o = Math.min(116, A.w * .2), w = Math.min(A.h - 14, A.w - (tabs ? q + 30 : 0) - o - 34), W = (tabs ? q + 26 : 0) + w + 24 + o, X = A.x + (A.w - W) / 2; out.big = { x: X + (tabs ? q + 26 : 0), y: A.y + (A.h - w) / 2 - 3, w }; out.own = { x: X + W - o, y: A.y + A.h / 2 - o / 2, w: o }; if (tabs) { const H = l.length * (q + 31) - 6; l.forEach((id, i) => out.tabs.push({ id, x: X, y: A.y + (A.h - H) / 2 + i * (q + 31), w: q })); } }
    else { const q = tabs ? Math.min(80, (A.w - 12 * (l.length - 1)) / l.length - 2) : 0, up = tabs ? q + 40 : 6, w = Math.min(A.w - 12, A.h - up - 116), o = Math.min(128, A.h - up - w - 56), H = up + w + 50 + o, Y = A.y + Math.max(0, (A.h - H) / 2); out.big = { x: A.x + (A.w - w) / 2, y: Y + up, w }; out.own = { x: A.x + A.w / 2 - o / 2, y: Y + up + w + 34, w: o }; const W = l.length * (q + 12) - 12; if (tabs) l.forEach((id, i) => out.tabs.push({ id, x: A.x + (A.w - W) / 2 + i * (q + 12), y: Y + 4, w: q })); }
    return out;
  }
  at(b, i) { const z = b.w / N; return { x: b.x + (col(i) + .5) * z, y: b.y + (row(i) + .5) * z, z }; }
  spot(id, i, B = this.boxes()) { if (id === this.g.id) return this.at(B.own, i); if (id === this.to) return this.at(B.big, i); const b = B.tabs.find(b => b.id === id); return b ? this.at(b, i) : null; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.my) this.my = d.my; if (d.c) { this.crate = d.c; if (d.c[0] === this.to || d.c[0] !== g.id) g.sfx('pop', { vol: .35 }); } if (d.off !== undefined) { this.busy.delete(d.off); if (this.to === d.off) this.to = this.rest.find(i => i !== d.off) ?? null; if (this.crate?.[0] === d.off) this.crate = null; }
    if (d.new !== undefined) { this.m[d.new] = {}; this.sunk[d.new] = []; this.busy.delete(d.new); this.wake[d.new] = now; if (d.new === this.to) g.sfx('swish', { vol: .5 }); }
    if (d.h) { const [f, to] = d.h; if (f === g.id) { this.from = g.t(); this.until = d.w; this.big = !!d.b; } if (this.crate && d.b) this.crate = null; if (d.a) this.busy.add(to); this.shots.push({ ...d, t: now }); if (f === g.id) { g.sfx('drop', { vol: .5 }); g.buzz('tick'); } }
  }
  /** La torpille arrive : on marque, on fait du bruit. */
  land(e, B, now) {
    const g = this.g, [f, to, i] = e.h, me = f === g.id, mine = to === g.id; for (const [j, v] of e.o) { this.m[to][j] = [v, now]; const p = this.spot(to, j, B); if (p && v) g.fx.burst(p.x, p.y, 1, me || mine ? 12 : 5, p.z * 7, Math.max(3, p.z * .18)); }
    for (const l of e.k) this.sunk[to].push({ l, t: now }); const p = this.spot(to, i, B), hot = e.p > 0; if (me) { if (hot) { g.sfx(e.k.length ? 'boom' : 'hit', { vol: .8 }); g.buzz(e.k.length ? 'heavy' : 'click'); if (p) g.gain(e.p, p.x, p.y - p.z * .5, { size: e.k.length ? 44 : 30, color: g.color(f) }); if (e.k.length) { g.fx.shake(9); chord(3, 4, .7); } } else g.sfx('splash', { vol: .4 }); if (e.b) g.sfx('done', { vol: .6 }); }
    else if (mine) { if (hot) { g.sfx('crash', { vol: e.k.length ? .7 : .4 }); g.buzz(e.k.length ? 'fall' : 'click'); if (e.k.length) g.fx.shake(7); } } else if (hot && to === this.to) { g.sfx('hit', { vol: .25 }); if (p) g.gain(e.p, p.x, p.y - p.z * .4, { size: 20, color: g.color(f) }); }
  }
  get ready() { return this.g.t() >= this.until; }
  fire(i) { const g = this.g, m = this.m[this.to]; if (this.to === null || !m || this.busy.has(this.to) || m[i] && !this.big) return; if (!this.ready || this.sent && performance.now() - this.sent < 400) { this.want = [this.to, i]; return; } this.want = null; this.sent = performance.now(); g.send({ f: [this.to, i] }); }
  down(p) {
    const g = this.g, B = this.boxes(), b = B.tabs.find(b => inRect(p, { x: b.x - 5, y: b.y - 5, w: b.w + 10, h: b.w + 32 })); if (b) { if (this.to !== b.id) { this.to = b.id; this.want = null; g.sfx('tap', { vol: .5 }); g.buzz('tick'); } return; } const q = B.big, z = q.w / N, x = Math.floor((p.x - q.x) / z), y = Math.floor((p.y - q.y) / z); if (x < 0 || y < 0 || x >= N || y >= N) return; const i = y * N + x; if (this.m[this.to]?.[i] && !this.big) { g.sfx('bad', { vol: .25 }); return; } if (!this.ready) g.sfx('tick', { vol: .4 }); this.fire(i);
  }
  key(e) { const n = +e.key; if (n >= 1 && this.rest[n - 1] !== undefined) this.to = this.rest[n - 1]; }
  sea(c, id, b, t, now, big) {
    const g = this.g, z = b.w / N, mine = id === g.id, wake = this.wake[id] ? clamp((now - this.wake[id]) / 700, 0, 1) : 1; c.fillStyle = DEEP; rrect(c, b.x - (big ? 5 : 2.5), b.y - (big ? 5 : 2.5), b.w + (big ? 10 : 5), b.w + (big ? 10 : 5), big ? 14 : 7); c.fill();
    if (big) { for (let i = 0; i < N * N; i++) { const x = b.x + col(i) * z, y = b.y + row(i) * z, k = wake < 1 ? clamp(wake * 2.4 - (col(i) + row(i)) / 9, 0, 1) : 1, r = z * (.03 + (1 - k) * .4); c.fillStyle = SEA; rrect(c, x + r, y + r, z - r * 2, z - r * 2, z * .16); c.fill(); if ((i * 7 + 3) % 5 === 0 && k === 1) { const u = Math.sin(t * 1.3 + i) * z * .06; c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = z * .045; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + z * .28 + u, y + z * .62); c.quadraticCurveTo(x + z * .4 + u, y + z * .5, x + z * .52 + u, y + z * .62); c.stroke(); } } }
    else { c.fillStyle = SEA; rrect(c, b.x, b.y, b.w, b.w, 5); c.fill(); }
    const s = l => [b.x + col(l[0]) * z, b.y + row(l[0]) * z, z, l.length, l[1] - l[0] === 1]; if (mine) for (const l of this.my) { const [x, y, q, n, f] = s(l); boat(c, x, y, q, n, f, 1, false, '#E9EBEF'); } for (const e of this.sunk[id]) { const [x, y, q, n, f] = s(e.l); boat(c, x, y, q, n, f, clamp((now - e.t) / 350, 0, 1), true); }
    if (this.crate?.[0] === id) crateOf(c, b.x + (col(this.crate[1]) + .5) * z, b.y + (row(this.crate[1]) + .5) * z, z, t); for (const i in this.m[id]) { const [v, at] = this.m[id][i]; mark(c, b.x + (col(+i) + .5) * z, b.y + (row(+i) + .5) * z, z, v, (now - at) / 1000, t); }
  }
  tag(c, id, x, y, max, on) { const g = this.g, s = id === g.id ? 'Ta flotte' : g.name(id); c.font = '700 13px Lexend, sans-serif'; const w = Math.min(max, c.measureText(s).width + 18); if (on) { c.fillStyle = COL[SLOT[id]]; rrect(c, x - w / 2, y - 10.5, w, 21, 8); c.fill(); } text(c, s, x, y + .5, 13, on ? onColor(id) : T.sub, { w: 700, max: w - 8 }); }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(), B = this.boxes(), b = B.big, z = b.w / N; t = Math.max(0, t); if (this.to === null || g.outs.includes(this.to)) this.to = this.rest[0] ?? null; for (const e of [...this.shots]) if (now - e.t > 300) { this.shots.splice(this.shots.indexOf(e), 1); this.land(e, B, now); }
    if (g.live() && this.want && this.ready) { const [to, i] = this.want; this.want = null; if (to === this.to) this.fire(i); } if (this.pilot && g.live() && this.ready && !this.shots.length && now - (this.pt ?? 0) > 650) { this.pt = now; const l = this.rest.filter(i => !this.busy.has(i)), hot = l.filter(i => Object.values(this.m[i]).some(v => v[0] === 1)); if (l.length) { if (!l.includes(this.to)) this.to = l[0]; if (hot.length) this.to = hot[0]; const m = {}; for (const i in this.m[this.to]) m[i] = this.m[this.to][i][0]; for (const e of this.sunk[this.to]) for (const i of e.l) m[i] = 2; const r = Object.assign(() => Math.random(), { pick: a => a[Math.random() * a.length | 0] }), i = best(m, r, 1); if (i !== null) this.fire(i); } }
    for (const q of B.tabs) { const on = q.id === this.to; if (on) { c.fillStyle = COL[SLOT[q.id]]; rrect(c, q.x - 6, q.y - 6, q.w + 12, q.w + 12, 11); c.fill(); } this.sea(c, q.id, q, t, now, false); this.tag(c, q.id, q.x + q.w / 2, q.y + q.w + 14, q.w + 10, on); }
    if (this.to !== null) this.sea(c, this.to, b, t, now, true);
    // Les torpilles en l'air
    for (const e of this.shots) { const [f, to, i] = e.h, u = (now - e.t) / 300, p = this.spot(to, i, B); if (!p) continue; for (const [j] of e.o) { const o = this.spot(to, j, B); shell(c, o.x, o.y, o.z * (1.7 - u * 1.1)); } if (f !== g.id && to === this.to) { c.globalAlpha = 1 - u * .5; block(c, p.x - p.z * .2, p.y - p.z * 1.05, p.z * .4, SLOT[f]); c.globalAlpha = 1; } }
    if (this.want && this.want[0] === this.to) for (const i of this.big ? cross(this.want[1]) : [this.want[1]]) { const p = this.at(b, i); c.strokeStyle = '#fff'; c.lineWidth = 3; rrect(c, p.x - z * .4, p.y - z * .4, z * .8, z * .8, z * .18); c.stroke(); }
    if (this.busy.has(this.to) && now - (this.sunk[this.to].at(-1)?.t ?? now) > 500) { const u = ease.back(clamp((now - this.sunk[this.to].at(-1).t - 500) / 260, 0, 1)); text(c, 'Flotte coulée', b.x + b.w / 2, b.y + b.w / 2, 34 * u, '#fff', { w: 800 }); }
    // Le chargement, et le tir en croix gagné
    const k = this.ready ? 1 : clamp((t - this.from) / Math.max(.05, this.until - this.from), 0, 1), W = B.land ? B.own.w : b.w * .5, X = B.land ? B.own.x : b.x + b.w / 2 - W / 2, Y = B.land ? B.own.y - 26 : b.y + b.w + 15; if (g.plays) { c.fillStyle = T.line; rrect(c, X, Y, W, 8, 4); c.fill(); if (k > .03) { c.fillStyle = this.big ? COL[3] : k >= 1 ? COL[SLOT[g.id]] : T.sub; rrect(c, X, Y, W * k, 8, 4); c.fill(); } if (this.big) { const x = B.land ? X + W / 2 : X - 24, y = B.land ? Y - 26 : Y + 4; crateOf(c, x, y, 40, t); } this.sea(c, g.id, B.own, t, now, false); this.tag(c, g.id, B.own.x + B.own.w / 2, B.own.y + B.own.w + 13, 120, false); }
  }
}
