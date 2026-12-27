// À peu près : une question dont la réponse est un nombre que personne ne connaît vraiment. Le plus proche marque.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { sac, clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box, line } from '../core/mini.js';
import { GUESS } from '../core/savoirs.js';

const N = 7, SECS = 16, SHOW = 5.6, PAY = [5, 3, 1], PILE = 3, MAXD = 9, FEE = 2;
const deal = seed => sac(seed, GUESS, N), nice = v => String(v).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
/** L'écart en proportion : le double et la moitié sont aussi loin l'un que l'autre. */
const gap = (a, v) => a > 0 ? Math.abs(Math.log(a / v)) : 99;

export const apeupres = {
  id: 'apeupres', name: 'À peu près', cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Personne ne sait vraiment. Tape un nombre : le plus proche marque.',
  how: 'Sept questions, la même pour tous. Le plus proche marque cinq points, le deuxième trois, le troisième un. Tomber presque pile en rapporte trois de plus. L\'écart se compte en proportion : dire le double ou la moitié, c\'est pareil. Sûr de toi ? Touche ×2 avant de valider : premier, tes points doublent, sinon tu en perds deux. La dernière question compte double.',
  art: L('M3 9.500C5.500 5 9 5 12 8S18.500 11 21 6.500M3 18C5.500 13.500 9 13.500 12 16.500S18.500 19.500 21 15', 'R', 3.4),
  demo: [6, (c, t) => { const l = [[2, 250, 1.2], [3, 420, 1.7], [1, 310, 2.2]]; box(c, 8, 8, 84, 24, 5, T.cell); text(c, 'Hauteur de', 50, 15, 8, T.ink, { w: 700 }); text(c, 'la tour Eiffel ?', 50, 25, 8, T.ink, { w: 700 }); const ok = t > 3.4; l.forEach(([s, v, a], i) => { const u = ease.back(clamp((t - a) / .3, 0, 1)), y = 41 + i * 15, win = ok && s === 1; if (u <= 0) return; box(c, 8, y, 84 * u, 13, 4, win ? COL[1] : T.cell); if (u > .8) { block(c, 11, y + 2, 9, win ? 4 : s); text(c, String(v), 26, y + 7, 9, win ? '#fff' : T.ink, { w: 800, al: 'left' }); if (win) text(c, '+5', 87, y + 7, 9, '#fff', { w: 800, al: 'right' }); } }); if (ok) text(c, '330', 50, 91, 14 * ease.back(clamp((t - 3.4) / .3, 0, 1)), T.ink, { w: 800 }); }],
  server(s) {
    const R = deal(s.seed); let i = -1, a = {}, bet = new Set(), end = 0, on = false, full = 0; const live = () => s.alive();
    const next = () => { if (++i >= N || !live().length) { on = false; return s.end(.2); } a = {}; bet.clear(); full = 0; end = Math.max(s.now(), s.at) + SECS * 1000 + (i ? 300 : 900); on = true; s.all({ i, end }); };
    const close = () => { on = false; const { v } = R[i], l = live().filter(id => a[id] > 0).sort((x, y) => gap(a[x], v) - gap(a[y], v)), p = {}; let rank = 0; l.forEach((id, k) => { if (k && gap(a[id], v) - gap(a[l[k - 1]], v) > 1e-9) rank = k; const w = (l.length > 1 || s.ids.length < 2 ? PAY[rank] ?? 0 : PAY[0]) + (gap(a[id], v) < .031 ? PILE : 0), x = i === N - 1 ? 2 : 1, z = bet.has(id) ? rank ? -Math.min(FEE, Math.max(0, s.score[id] ?? 0)) : w * 2 * x : w * x; if (z) p[id] = z; }); s.all({ i, a, p, o: l, b: [...bet] }); s.after(2, () => { for (const id in p) s.add(+id, p[id]); }); s.after(SHOW, next); };
    return { init: next, lost(id) { delete a[id]; }, on(id, d) { if (!on || d.i !== i || s.now() > end + 350) return; const v = Math.floor(+d.a); if (!Number.isFinite(v) || v < 0 || v >= 10 ** MAXD) return; const was = a[id]; a[id] = v; if (d.x) bet.add(id); else bet.delete(id); if (d.ok && was === undefined || d.ok) s.all({ d: id }); if (d.ok) (a.ok ??= new Set()).add(id); if (live().every(j => a.ok?.has(j))) full ||= s.now(); }, tick() { if (!on) return; const n = s.now(); if (n > end + 350 || full && n > full + 500) { delete a.ok; close(); } } };
  },
  client: g => new Pad(g),
  bot(b) {
    const R = deal(b.seed); let jobs = []; return { on(_, d) { if (d.end === undefined) return; const { v } = R[d.i], t0 = Math.max(b.now(), b.at), z = lerp(.95, .22, b.level), e = (b.rng() + b.rng() + b.rng() - 1.5) * 1.5 * z, w = Math.max(1, v * Math.exp(e)), k = 10 ** Math.max(0, Math.floor(Math.log10(w)) - 1), a = Math.max(1, Math.round(w / k) * k), sure = b.rng() < .5 - Math.min(.45, Math.abs(e)); jobs = [[t0 + 3500 + b.rng() * 7500, () => b.send({ i: d.i, a, ok: 1, ...(sure ? { x: 1 } : {}) })]]; }, tick() { while (jobs[0] && b.now() > jobs[0][0]) jobs.shift()[1](); } };
  },
};
/** Un texte réparti sur autant de lignes qu'il faut, le plus gros possible. */
const wrap = (c, s, w, h, max) => { for (let z = max; z > 9; z -= 1) { c.font = `800 ${z}px Lexend, sans-serif`; const l = []; let a = ''; for (const m of s.replace(/ ([?!:;])/g, '\u00a0$1').split(' ')) { const b = a ? a + ' ' + m : m; if (a && c.measureText(b).width > w) { l.push(a); a = m; } else a = b; } l.push(a); if (l.length * z * 1.2 <= h && l.every(e => c.measureText(e).width <= w)) return { z, l }; } return { z: 9, l: [s] }; };

class Pad {
  constructor(g) { this.g = g; this.R = deal(g.seed); this.i = -1; this.v = ''; this.done = new Set(); this.hits = new Map(); }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  lay() {
    const A = this.g.area, land = this.land, kw = land ? Math.min(A.w * .46, 330) : Math.min(A.w - 20, 360), kh = land ? Math.min(A.h - 14, 300) : clamp(A.h * .46, 210, 320), kx = land ? A.x + A.w - kw - 10 : A.x + (A.w - kw) / 2, ky = land ? A.y + (A.h - kh) / 2 : A.y + A.h - kh - 6, w = kw / 3, h = kh / 4, keys = [...'123456789', '<', '0', '>'].map((k, i) => ({ k, x: kx + (i % 3) * w + 4, y: ky + (i / 3 | 0) * h + 4, w: w - 8, h: h - 8 }));
    const x = land ? A.x + 10 : A.x + 12, W = land ? A.w - kw - 40 : A.w - 24, top = A.y + 6, H = land ? A.h - 12 : ky - A.y - 14, field = Math.min(72, H * .27); return { keys, ask: { x, y: top, w: W, h: H - field - 52 }, bar: { x: x + W * .5 - Math.min(W, 280) / 2, y: top + H - field - 40, w: Math.min(W, 280) }, field: { x: x + W / 2 - Math.min(W, 340) / 2, y: top + H - field, w: Math.min(W, 340) - field - 8, h: field }, twin: { x: x + W / 2 + Math.min(W, 340) / 2 - field, y: top + H - field, w: field, h: field } };
  }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now(); if (d.end !== undefined) { Object.assign(this, { i: d.i, end: d.end, v: '', ok: false, sure: false, res: null, born: now }); this.done.clear(); g.side = d.i === N - 1 ? 'Compte double' : `${d.i + 1} sur ${N}`; g.sfx('flag', { vol: .5 }); return; }
    if (d.d !== undefined && !this.done.has(d.d)) { this.done.add(d.d); if (d.d !== g.id) g.sfx('tap', { vol: .3 }); } if (d.o) { this.res = { ...d, at: now, k: 0 }; g.sfx('swish', { vol: .5 }); }
  }
  tell(ok) { if (this.v !== '') this.g.send({ i: this.i, a: +this.v, ...(ok ? { ok: 1 } : {}), ...(this.sure ? { x: 1 } : {}) }); }
  press(k) {
    const g = this.g; if (this.i < 0 || !g.plays || this.res || g.t() < 0) return; if (k === '>') { if (this.v === '') return g.sfx('bad', { vol: .3 }); this.ok = true; this.tell(true); g.sfx('place', { vol: .6 }); g.buzz('click'); return; }
    if (this.ok) { this.ok = false; if (k !== '<') this.v = ''; } if (k === '<') this.v = this.v.slice(0, -1); else if (this.v === '0') this.v = k; else if (this.v.length < MAXD) this.v += k; else return g.sfx('bad', { vol: .3 }); g.sfx('tap', { vol: .4, rate: k === '<' ? .8 : 1.1 }); g.buzz('tick');
  }
  /** Le pari : on le prend ou on le retire tant que la question est ouverte. */
  dare() { const g = this.g; if (this.i < 0 || !g.plays || this.res || g.t() < 0) return; this.sure = !this.sure; this.dared = performance.now(); g.sfx(this.sure ? 'flag' : 'tap', { vol: .5 }); g.buzz(this.sure ? 'click' : 'tick'); if (this.ok) this.tell(true); }
  down(p) { const L = this.lay(); if (inRect(p, L.twin, 4)) return this.dare(); const b = L.keys.find(b => inRect(p, b, 4)); if (b) { this.hits.set(b.k, performance.now()); this.press(b.k); } }
  key(e) { if (e.key === 'x') return this.dare(); const k = e.key === 'Backspace' ? '<' : e.key === 'Enter' ? '>' : e.key; if (/^[0-9<>]$/.test(k)) { this.hits.set(k, performance.now()); this.press(k); } }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(); if (this.i < 0) return; const { keys, ask, bar, field, twin } = this.lay(), q = this.R[this.i], left = (this.end - g.now()) / 1000, u = ease.out(clamp((now - this.born) / 280, 0, 1));
    if (this.pilot && !this.res && t > 0 && left < SECS - 3 && !this.ok) { this.v = String(Math.round(q.v * 1.3)); this.press('>'); }
    if (!this.res && !this.ok && g.plays && left < .2 && this.sent !== this.i) { this.sent = this.i; this.tell(); } const full = this.res ? { ...ask, h: this.land ? ask.h * .7 : ask.h * .74 } : ask, { z, l } = wrap(c, q.q, full.w - 8, full.h, this.land ? 28 : 32); c.save(); c.globalAlpha = u; l.forEach((s, i) => text(c, s, full.x + full.w / 2 + (1 - u) * 30, full.y + full.h / 2 + (i - (l.length - 1) / 2) * z * 1.2, z, T.ink, { w: 800 })); c.restore(); if (this.res) return this.reveal(c, q, now, full);
    const k = clamp(left / SECS, 0, 1), sec = Math.ceil(left); box(c, bar.x, bar.y, bar.w, 8, 4, T.cell); if (k > .02) box(c, bar.x, bar.y, Math.max(8, bar.w * k), 8, 4, left < 4 ? COL[1] : T.ink); if (sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 5 && g.live()) g.sfx('tick', { vol: .5 }); } const o = [...this.done].filter(i => g.ids.includes(i)); o.forEach((id, i) => block(c, bar.x + bar.w / 2 - o.length * 11 + i * 22 + 2, bar.y + 13, 18, SLOT[id]));
    if (!g.plays) return; box(c, field.x, field.y, field.w, field.h, 16, this.ok ? COL[SLOT[g.id]] : T.panel); const ink = this.ok ? onColor(g.id) : T.ink, s = this.v === '' ? '' : nice(this.v), fs = Math.min(38, field.h * .52); c.font = `800 ${fs}px Lexend, sans-serif`; const vw = c.measureText(s).width; c.font = '700 17px Lexend, sans-serif'; const uw = Math.min(field.w * .42, c.measureText(q.u).width), x0 = field.x + field.w / 2 - (vw + uw + 12) / 2, Y = field.y + field.h / 2 + 1; text(c, s, x0, Y, fs, ink, { w: 800, al: 'left' }); if (!this.ok && now % 1000 < 550) box(c, x0 + vw + 3, Y - fs * .5, 3, fs, 1.5, ink); text(c, q.u, x0 + vw + 13, Y + fs * .1, 17, this.ok ? ink : T.sub, { w: 700, al: 'left', max: field.w * .42 });
    { const z = 1 + .16 * Math.max(0, 1 - (now - (this.dared ?? -1e6)) / 180), s = twin.w * z; box(c, twin.x + (twin.w - s) / 2, twin.y + (twin.h - s) / 2, s, s, 16, this.sure ? COL[3] : T.cell); text(c, '×2', twin.x + twin.w / 2, twin.y + twin.h / 2 + 1, twin.h * .38, this.sure ? '#16181D' : T.sub, { w: 800 }); }
    for (const b of keys) { const hot = now - (this.hits.get(b.k) ?? -999) < 110, X = b.x + b.w / 2, Y = b.y + b.h / 2 + (hot ? 2 : 0), go = b.k === '>', live = go && this.v !== '' && !this.ok; box(c, b.x, b.y + (hot ? 2 : 0), b.w, b.h, 13, hot ? T.line : live ? T.ink : go || b.k === '<' ? T.cell : T.panel); if (go) line(c, live ? T.bg : T.sub, 5, [X - 12, Y], [X - 3, Y + 9], [X + 13, Y - 9]); else if (b.k === '<') line(c, T.ink, 3.6, [X + 13, Y], [X - 13, Y], [X - 4, Y - 8], [X - 13, Y], [X - 4, Y + 8]); else text(c, b.k, X, Y + 1, Math.min(30, b.h * .5), T.ink, { w: 700 }); }
  }
  /** Le nombre monte jusqu'à la réponse, puis chacun est rangé du plus près au plus loin. */
  reveal(c, q, now, top) {
    const g = this.g, A = g.area, r = this.res, e = (now - r.at) / 1000, u = clamp((e - .25) / 1.25, 0, 1), v = u >= 1 ? q.v : Math.round(q.v * (1 - (1 - u) ** 3)), land = this.land, x = land ? top.x + top.w / 2 : A.x + A.w / 2, y = top.y + top.h + 34, pop = u >= 1 ? 1 + Math.max(0, 1 - (e - 1.5) / .25) * .18 : 1; if (u < 1 && Math.floor(u * 14) !== r.k) { r.k = Math.floor(u * 14); g.sfx('tick', { vol: .3, rate: 1 + u * .5 }); }
    const w0 = (land ? top.w : A.w) - 30; c.font = '800 50px Lexend, sans-serif'; const s = nice(v), vw = c.measureText(s).width; c.font = '700 20px Lexend, sans-serif'; const uw = c.measureText(q.u).width, k = Math.min(1, w0 / (vw + uw + 12)); c.save(); c.translate(x, y); c.scale(k * pop, k * pop); text(c, s, -(vw + uw + 12) / 2, 0, 50, T.ink, { w: 800, al: 'left' }); text(c, q.u, -(vw + uw + 12) / 2 + vw + 12, 9, 20, T.sub, { w: 700, al: 'left' }); c.restore();
    if (u >= 1 && !r.rung) { r.rung = true; const p = r.p[g.id]; if (p > 4) { chord(3, 6, .9); g.buzz('heavy'); } else g.sfx(p > 0 ? 'done' : p < 0 ? 'bad' : 'drop', { vol: .5 }); }
    const l = [...r.o, ...g.ids.filter(i => !r.o.includes(i) && !g.outs.includes(i))], W = land ? Math.min(A.w - top.w - 40, 360) : Math.min(A.w - 24, 400), X = land ? A.x + A.w - W - 10 : A.x + (A.w - W) / 2, y0 = land ? A.y + 10 : y + 44, H = A.y + A.h - y0 - 10, rh = Math.min(62, H / l.length), Y0 = land ? y0 + (H - rh * l.length) / 2 : y0;
    l.forEach((id, i) => { const a = ease.out(clamp((e - .1 - i * .05) / .25, 0, 1)), n = r.a[id], p = u >= 1 ? r.p[id] : 0, h = rh - 8, Y = Y0 + i * rh, on = u >= 1 && !i && p > 0, bet = r.b?.includes(id), S = Math.min(30, h - 14), ink = on ? onColor(id) : T.ink; c.globalAlpha = a; box(c, X, Y, W, h, 14, on ? g.color(id) : T.cell); if (on) box(c, X + 8, Y + h / 2 - S / 2 - 3, S + 6, S + 6, 9, T.panel); block(c, X + 11, Y + h / 2 - S / 2, S, SLOT[id]); text(c, n > 0 ? nice(n) : 'Rien', X + S + 26, Y + h / 2 + 1, Math.min(25, h * .5), n > 0 ? ink : T.sub, { w: 800, al: 'left', max: W * .5 }); if (bet && u >= 1) { const w = 34, tx = X + W * .56; box(c, tx, Y + h / 2 - 11, w, 22, 7, p > 0 ? COL[3] : COL[1]); text(c, '×2', tx + w / 2, Y + h / 2 + 1, 13, p > 0 ? '#16181D' : '#fff', { w: 800 }); } if (p) text(c, (p > 0 && gap(n, q.v) < .031 ? 'Pile ' : '') + (p > 0 ? '+' : '\u2212') + Math.abs(p), X + W - 14, Y + h / 2 + 1, 21, ink, { w: 800, al: 'right' }); c.globalAlpha = 1; });
  }
}
