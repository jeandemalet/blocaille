// Le crâne : des fleurs et un crâne posés face cachée, une enchère à toute vitesse, puis quelqu'un retourne les cartes.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q } from '../core/art.js';
import { Table } from './nous.js';
import { de } from './aide.js';

const MAX = 3, CALL = 3.4, OPEN = 10, PICK = 9, FAIL = 2, PETAL = ['#E39590', '#E4AF33', '#4B9AB3'];
const flower = (c, x, y, r, i = 0, col = PETAL[i % 3]) => { c.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k * Math.PI * .4 - Math.PI / 2; c.beginPath(); c.arc(x + Math.cos(a) * r * .56, y + Math.sin(a) * r * .56, r * .43, 0, 7); c.fill(); } c.fillStyle = col === T.line ? T.cell : i % 3 === 1 ? '#C5402D' : '#E4AF33'; c.beginPath(); c.arc(x, y, r * .32, 0, 7); c.fill(); };
const skull = (c, x, y, r, col = T.ink, hole = T.panel) => { c.fillStyle = col; c.beginPath(); c.arc(x, y - r * .16, r * .78, 0, 7); c.fill(); rrect(c, x - r * .44, y + r * .28, r * .88, r * .64, r * .16); c.fill(); c.fillStyle = hole; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * .32, y - r * .08, r * .22, 0, 7); c.fill(); rrect(c, x + s * r * .15 - r * .045, y + r * .58, r * .09, r * .36, 1); c.fill(); } c.beginPath(); c.moveTo(x, y + r * .16); c.lineTo(x - r * .1, y + r * .34); c.lineTo(x + r * .1, y + r * .34); c.fill(); };
/** Une carte : u va de 0, face cachée, à 1, retournée. */
const card = (c, x, y, z, id, kind, i, u = 1) => { const w = Math.max(.04, Math.abs(Math.cos(u * Math.PI))); c.save(); c.translate(x, y); c.scale(w, 1); if (u < .5) block(c, -z / 2, -z / 2, z, SLOT[id]); else { c.fillStyle = kind ? T.ink : T.panel; rrect(c, -z / 2, -z / 2, z, z, z * .2); c.fill(); if (kind) skull(c, 0, 0, z * .36, T.bg, T.ink); else flower(c, 0, 0, z * .38, i); } c.restore(); };
const need = (hi, k) => (hi ? hi[1] : 0) + 1 <= k;

export const crane = {
  id: 'crane', name: 'Le crâne', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, min: 3, wide: true, rule: 'Cache des cartes, puis parie combien de fleurs tu sais retourner sans tomber sur un crâne.',
  how: 'Chacun pose une à trois cartes face cachée : des fleurs, ou son crâne. Puis tout le monde enchérit en même temps sur le nombre de fleurs à retourner. Le plus fort retourne d\'abord toutes ses cartes, puis celles des autres. Réussi, il marque ce nombre. Un crâne, il perd deux points et son propriétaire en gagne deux.',
  art: '<path d="M12 1.500a9 9 0 0 1 5.500 16.100V21a1.600 1.600 0 0 1-1.600 1.600H8.100A1.600 1.600 0 0 1 6.500 21v-3.400A9 9 0 0 1 12 1.500Z" fill="currentColor"/>' + Q(6.600, 8, 4.200, 'R', 2.1) + Q(13.200, 8, 4.200, 'R', 2.1),
  demo: [6, (c, t) => { const L = [[2, 0], [1, 0], [3, 1]], n = clamp(Math.floor((t - 2.2) / .8) + 1, 0, 3); text(c, t < 2 ? '3' : n > 2 ? '\u22122' : `${n} sur 3`, 50, 18, t < 2 ? 24 : 17, n > 2 ? COL[1] : T.ink, { w: 800 }); L.forEach(([s, k], i) => { const u = ease.io(clamp((t - 2.2 - i * .8) / .35, 0, 1)), x = 21 + i * 29, sh = k && t > 4.2 && t < 4.7 ? Math.sin(t * 60) * 1.5 : 0; block(c, x - 6, 77, 12, s); c.save(); c.translate(x + sh, 52 - Math.sin(u * Math.PI) * 6); c.scale(Math.max(.04, Math.abs(Math.cos(u * Math.PI))), 1); if (u < .5) block(c, -12, -12, 24, s); else { c.fillStyle = k ? T.ink : T.cell; rrect(c, -12, -12, 24, 24, 5); c.fill(); if (k) skull(c, 0, 0, 8.6, T.bg, T.ink); else flower(c, 0, 0, 9, i); } c.restore(); }); }],
  server(s) {
    const N = s.ids.length > 4 ? 5 : 6; let r = -1, ph = 0, D = {}, up = {}, hi = null, got = 0, end = 0, busy = false; const live = i => s.alive().includes(i), sum = () => Object.values(D).reduce((a, l) => a + l.length, 0), left = i => (D[i]?.length ?? 0) - (up[i] ?? 0), soon = (t, f) => { const k = r; s.after(t, () => { if (r === k) f(); }); };
    const begin = () => { if (++r >= N || s.alive().length < 2) return s.end(.2); D = {}; up = {}; hi = null; got = 0; busy = false; ph = 0; end = Math.max(s.now(), s.at) + (r ? 12 : 17) * 1000; s.all({ r, q: s.alive(), of: N, end, ph: 0 }); };
    const close = () => { if (ph) return; ph = 1; for (const i of s.alive()) D[i] ??= [0]; end = s.now() + OPEN * 1000; s.all({ ph: 1, k: Object.fromEntries(Object.entries(D).map(([i, l]) => [i, l.length])), end }); }, ready = () => { if (!ph && s.alive().every(i => D[i])) soon(.5, close); };
    const flip = o => { up[o] = (up[o] ?? 0) + 1; const i = D[o].length - up[o], k = D[o][i]; if (!k) got++; s.all({ f: [o, i, k, got] }); if (k) fin(o); else if (got === hi[1]) fin(null); return !k && got < hi[1]; };
    const own = () => { if (ph !== 2) return; if (left(hi[0])) { if (flip(hi[0])) soon(.8, own); } else { busy = false; end = s.now() + PICK * 1000; s.all({ go: hi[0], end }); } };
    const fin = o => { const [id, m] = hi; ph = 3; soon(1, () => { if (live(id)) s.add(id, o === null ? m : -FAIL); if (o !== null && o !== id && live(o)) s.add(o, FAIL); s.all({ z: [id, o === null ? m : -FAIL, o], open: D }); soon(o === null ? 3.2 : 3.8, begin); }); };
    return {
      init: begin, lost(i) { if (s.alive().length < 2) return s.end(.2); if (!ph) ready(); else if (ph === 1 && hi?.[0] === i) { hi = null; end = s.now() + 6000; s.all({ m: null, end }); } else if (ph === 2 && hi[0] === i) { ph = 3; s.all({ z: [null, 0, null], open: D }); soon(1.6, begin); } },
      on(i, d) {
        if (d.r !== r) return; if (!ph && Array.isArray(d.c) && !D[i]) { const l = d.c.slice(0, MAX).map(v => v ? 1 : 0); if (!l.length || l.filter(v => v).length > 1) return; D[i] = l; s.all({ in: i }); ready(); }
        else if (ph === 1 && Number.isInteger(d.m) && D[i] && i !== hi?.[0] && d.m > (hi?.[1] ?? 0) && d.m <= sum()) { hi = [i, d.m]; end = s.now() + (d.m === sum() ? 1 : CALL) * 1000; s.all({ m: hi, end }); }
        else if (ph === 2 && !busy && i === hi[0] && d.t !== i && left(d.t) > 0) { busy = true; if (flip(d.t)) soon(.75, () => { busy = false; end = s.now() + PICK * 1000; s.all({ go: hi[0], end }); }); }
      },
      tick() {
        const n = s.now(); if (!ph && n > end + 300) close(); else if (ph === 1 && n > end + 120) { if (hi) { ph = 2; busy = true; s.all({ ph: 2 }); soon(1.2, own); } else { ph = 3; s.all({ z: [null, 0, null], open: D }); soon(2.4, begin); } }
        else if (ph === 2 && !busy && n > end) { const l = Object.keys(D).map(Number).filter(o => o !== hi[0] && left(o) > 0); busy = true; if (flip(s.rng.pick(l))) soon(.75, () => { busy = false; end = s.now() + PICK * 1000; s.all({ go: hi[0], end }); }); }
      },
    };
  },
  client: g => new Fleurs(g),
  bot(b) {
    let r = 0, c = [0], k = {}, hi = null, up = {}, bold = {}, jobs = []; const later = (ms, f) => { jobs = [[Math.max(b.now(), b.at) + ms, f]]; }, sum = () => Object.values(k).reduce((a, v) => a + v, 0);
    const think = () => { const m = (hi?.[1] ?? 0) + 1; if (hi?.[0] === b.id || m > sum() || !k[b.id]) return; const bad = c.includes(1), p = bad ? 0 : .73 ** Math.max(0, m - c.length), v = p * m - (1 - p) * FAIL; if (bad ? m <= 2 + (b.rng() < .3) && b.rng() < .25 + b.level * .3 : v > .35 + b.rng() * 1.1) b.send({ r, m }); }, pick = () => { const l = Object.keys(k).map(Number).filter(o => o !== b.id && k[o] - (up[o] ?? 0) > 0).sort((x, y) => (bold[y] ?? 0) + b.rng() * 1.6 - (bold[x] ?? 0) - b.rng() * 1.6); if (l.length) b.send({ r, t: l[0] }); };
    return { on(_, d) { if (d.of) { r = d.r; hi = null; up = {}; bold = {}; jobs = []; k = {}; const n = 1 + Math.floor(b.rng() * 2.6), bad = b.rng() < .34; c = Array(n).fill(0); if (bad) c[Math.floor(b.rng() * n)] = 1; later(1800 + b.rng() * 4500, () => b.send({ r, c })); } if (d.k) { k = d.k; later(900 + b.rng() * 3200, think); } if (d.m) { hi = d.m; bold[hi[0]] = (bold[hi[0]] ?? 0) + .8; if (hi[0] !== b.id) later(700 + b.rng() * 2100, think); } if (d.f) up[d.f[0]] = (up[d.f[0]] ?? 0) + 1; if (d.go === b.id) later(900 + b.rng() * 1500, pick); if (d.ph === 2 || d.z) jobs = []; }, tick() { const n = b.now(); for (const j of jobs.splice(0)) if (n >= j[0]) j[1](); else jobs.push(j); } };
  },
};

class Fleurs extends Table {
  constructor(g) { super(g, 6); this.wipe(); }
  wipe() { Object.assign(this, { sel: [], cards: null, k: {}, turned: {}, hi: null, got: 0, ph: 0, z: null, open: null, choose: false, sent: false }); }
  on(f, d) {
    const g = this.g, now = performance.now(); if (d.of) { this.N = d.of; this.wipe(); this.pt = now; } if (d.r !== undefined || d.in !== undefined) super.on(f, d); if (d.end) { this.end = d.end; this.span = Math.max(1, d.end - g.now()); }
    if (d.ph === 1) { this.ph = 1; this.k = d.k; this.pt = now; this.cards ??= [0]; g.sfx('swish', { vol: .7 }); if (g.plays) g.buzz('click'); } if (d.m !== undefined) { this.hi = d.m; this.mt = now; if (d.m) { g.sfx('place', { vol: .7, rate: .8 + d.m[1] * .09 }); if (d.m[0] === g.id) g.buzz('heavy'); } }
    if (d.ph === 2) { this.ph = 2; this.pt = now; g.sfx('count', { vol: .6 }); } if (d.f) { const [o, i, k, n] = d.f; (this.turned[o] ??= {})[i] = { k, t: now }; this.got = n; this.choose = false; if (k) { g.sfx('boom', { vol: .8 }); g.fx.shake(o === g.id || this.hi?.[0] === g.id ? 16 : 7); g.buzz('fall'); } else { g.note(n * 2 + 1, { vol: .8 }); g.buzz('tick'); } }
    if (d.go !== undefined) { this.choose = d.go === g.id; if (this.choose) g.sfx('go', { vol: .4 }); } if (d.z) { this.z = d.z; this.open = d.open; this.zt = now; const [id, v, o] = d.z; if (id === g.id && v > 0) { chord(3, 7, .9); g.buzz('heavy'); } else if (o === g.id && id !== g.id) { chord(1, 5, .8); g.buzz('heavy'); } else if (id === g.id) g.sfx('bad', { vol: .6 }); else g.sfx('done', { vol: .4 }); }
  }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  get total() { return Object.values(this.k).reduce((a, v) => a + v, 0); }
  left(i) { return (this.k[i] ?? 0) - Object.keys(this.turned[i] ?? {}).length; }
  /** Les autres en haut, chacun sa case ; moi en bas, ou à droite quand l'écran est couché. */
  lay() {
    const A = this.g.area, land = this.land, mw = land ? Math.min(A.w * .46, 340) : Math.min(A.w - 20, 400), mh = land ? A.h - 12 : clamp(A.h * .33, 176, 250), me = { x: land ? A.x + A.w - mw - 6 : A.x + (A.w - mw) / 2, y: land ? A.y + 6 : A.y + A.h - mh - 6, w: mw, h: mh }, head = land ? 88 : clamp(A.h * .19, 96, 140), W = land ? A.w - mw - 18 : A.w, foe = this.q.filter(i => i !== this.g.id), G = { x: A.x + 6, y: A.y + head, w: W - 12, h: (land ? A.h : A.h - mh - 6) - head - 6 }; return { me, head: { x: A.x + W / 2, y: A.y, w: W, h: head }, foe: this.grid(foe.length, G, 1.45, 150).map((b, i) => ({ ...b, id: foe[i] })) };
  }
  tiles() {
    const g = this.g, l = [], { me, foe } = this.lay(); if (!g.plays || g.outs.includes(g.id) || this.z) return l; const bh = Math.min(62, me.h * .32), by = me.y + me.h - bh;
    if (this.ph === 0 && !this.sent) { const z = Math.min((me.w - 30) / 4, me.h - bh - 26, 92); for (let i = 0; i < 4; i++) l.push({ k: 'c', i, x: me.x + me.w / 2 + (i - 1.5) * (z + 10) - z / 2, y: me.y + (me.h - bh - z) / 2 + 2, w: z, h: z }); l.push({ k: 'ok', x: me.x, y: by, w: me.w, h: bh }); }
    if (this.ph === 1 && this.hi?.[0] !== g.id && need(this.hi, this.total)) l.push({ k: 'bid', n: (this.hi?.[1] ?? 0) + 1, x: me.x, y: me.y + me.h * .42, w: me.w, h: me.h * .58 });
    if (this.ph === 2 && this.choose) for (const b of foe) if (this.left(b.id) > 0) l.push({ k: 'pick', ...b }); return l;
  }
  down(p) {
    const g = this.g, b = this.tiles().find(b => inRect(p, b, 4)); if (!b || g.t() < 0) return; this.hit = { k: b.k + (b.i ?? ''), t: performance.now() };
    if (b.k === 'c') { if (this.sel.includes(b.i)) { this.sel = this.sel.filter(i => i !== b.i); g.sfx('drop', { vol: .4 }); } else if (this.sel.length < MAX) { this.sel.push(b.i); g.sfx('pick', { vol: .6 }); } else return g.sfx('bad', { vol: .3 }); g.buzz('tick'); }
    else if (b.k === 'ok') { if (!this.sel.length) return g.sfx('bad', { vol: .4 }); this.cards = this.sel.map(i => +(i === 3)); this.sent = true; g.send({ r: this.r, c: this.cards }); g.sfx('place'); g.buzz('click'); }
    else if (b.k === 'bid') { if (performance.now() - (this.mt ?? 0) < 250 || performance.now() - this.pt < 500) return; g.send({ r: this.r, m: b.n }); g.buzz('click'); } else if (b.k === 'pick') { this.choose = false; g.send({ r: this.r, t: b.id }); g.sfx('tap'); }
  }
  key(e) { const n = +e.key, l = this.tiles(), b = e.key === 'Enter' ? l.find(b => b.k === 'ok' || b.k === 'bid') : l.filter(b => b.k === 'c' || b.k === 'pick')[n - 1]; if (b) this.down({ x: b.x + 6, y: b.y + 6 }); }
  /** La pile d'un joueur, la dernière posée à droite. */
  pile(c, id, x, y, z, now) {
    const n = this.k[id] ?? 0, step = z * 1.1, mine = id === this.g.id, D = mine ? this.cards : null; for (let i = 0; i < n; i++) { const f = this.turned[id]?.[i], see = this.open && !f, u = f ? ease.io(clamp((now - f.t) / 320, 0, 1)) : see ? ease.io(clamp((now - this.zt - 700 - i * 60) / 300, 0, 1)) : 0, k = f ? f.k : see ? this.open[id]?.[i] : 0, X = x + (i - (n - 1) / 2) * step, a = f?.k && u >= 1 ? Math.max(0, 1 - (now - f.t - 320) / 400) : 0; c.globalAlpha = see && u > .5 ? .5 : 1; const Y = y - Math.sin(u * Math.PI) * z * .28 - (f ? z * .06 : 0); card(c, X + Math.sin(now / 18) * 5 * a, Y, z, id, k, i, u); c.globalAlpha = 1; if (D && u < .5) { c.fillStyle = T.panel; c.beginPath(); c.arc(X, y, z * .33, 0, 7); c.fill(); D[i] ? skull(c, X, y, z * .23) : flower(c, X, y, z * .25, i); } }
  }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(); if (this.r < 0) return; const { me, head, foe } = this.lay(), l = this.tiles();
    if (this.pilot && t > 0 && now - (this.did ?? 0) > 1300) { this.did = now; const b = l.find(b => b.k === 'pick') ?? (this.hi?.[1] > 2 ? null : l.find(b => b.k === 'bid')) ?? (this.sel.length < 2 ? l.filter(b => b.k === 'c')[this.sel.length] : l.find(b => b.k === 'ok')); if (b) this.down({ x: b.x + 6, y: b.y + 6 }); }
    this.top(c, head, now);
    for (const b of foe) {
      const id = b.id, out = g.outs.includes(id), can = this.choose && this.left(id) > 0, top = this.hi?.[0] === id && this.ph < 3, z = Math.min(34, b.h * .27), y = b.y + b.h * .24, cz = Math.min(b.h * .44, (b.w - 16) / 3.3, 66), Y = b.y + b.h * .7, s = can ? 1 + Math.sin(now / 160) * .015 : 1; c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(s, s); c.translate(-b.x - b.w / 2, -b.y - b.h / 2); c.globalAlpha = out ? .4 : 1; c.fillStyle = top ? g.color(id) : can ? T.panel : T.cell; rrect(c, b.x, b.y, b.w, b.h, 14); c.fill(); if (can) { c.strokeStyle = T.ink; c.lineWidth = 3; rrect(c, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, 13); c.stroke(); }
      c.font = '700 16px Lexend, sans-serif'; const nm = g.name(id), nw = Math.min(b.w - z - 26, c.measureText(nm).width), x0 = b.x + (b.w - nw - z - 8) / 2; if (top) { c.fillStyle = T.panel; rrect(c, x0 - 3, y - z / 2 - 3, z + 6, z + 6, 9); c.fill(); } block(c, x0, y - z / 2, z, SLOT[id]); text(c, nm, x0 + z + 8, y + 1, 16, top ? onColor(id) : T.ink, { w: 700, al: 'left', max: b.w - z - 26 });
      if (this.ph) { if (top) { c.fillStyle = T.bg; rrect(c, b.x + 7, Y - cz / 2 - 6, b.w - 14, cz + 12, 11); c.fill(); } this.pile(c, id, b.x + b.w / 2, Y, cz, now); } else if (this.in.has(id)) this.tick(c, b.x + b.w / 2, Y, 11, T.ink); c.globalAlpha = 1; c.restore(); if (this.z) this.flag(c, id, b.x + b.w / 2, b.y + 4, now);
    }
    if (!g.plays) return; const got = this.k[g.id] ?? 0;
    if (this.ph === 0) { if (this.sent) { const z = Math.min(64, me.h * .34); this.cards.forEach((k, i) => { const x = me.x + me.w / 2 + (i - (this.cards.length - 1) / 2) * z * 1.12; card(c, x, me.y + me.h * .42, z, g.id, k, i, 0); c.fillStyle = T.panel; c.beginPath(); c.arc(x, me.y + me.h * .42, z * .33, 0, 7); c.fill(); k ? skull(c, x, me.y + me.h * .42, z * .23) : flower(c, x, me.y + me.h * .42, z * .25, i); }); text(c, 'On attend les autres', me.x + me.w / 2, me.y + me.h * .84, 16, T.sub, { w: 600 }); } }
    else { const bid = l.some(b => b.k === 'bid'), z = Math.min(bid ? me.h * .3 : me.h * .42, (me.w - 20) / 3.2, 92), y = me.y + (bid ? me.h * .19 : me.h * .5), top = this.hi?.[0] === g.id && this.ph < 3; if (top) { c.fillStyle = g.color(g.id); rrect(c, me.x + 10, y - z / 2 - 12, me.w - 20, z + 24, 18); c.fill(); c.fillStyle = T.bg; rrect(c, me.x + me.w / 2 - got * z * .62, y - z / 2 - 6, got * z * 1.24, z + 12, 14); c.fill(); } this.pile(c, g.id, me.x + me.w / 2, y, z, now); if (this.z) this.flag(c, g.id, me.x + me.w / 2, me.y + 8, now); }
    for (const b of l) {
      const on = this.hit?.k === b.k + (b.i ?? '') && now - this.hit.t < 140, s = on ? .95 : 1; c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(s, s);
      if (b.k === 'c') { const j = this.sel.indexOf(b.i), up = j >= 0; if (up) { c.fillStyle = g.color(g.id); rrect(c, -b.w / 2 - 5, -b.h / 2 - 13, b.w + 10, b.h + 10, b.w * .24); c.fill(); } card(c, 0, up ? -8 : 0, b.w, g.id, +(b.i === 3), b.i, 1); if (up) { c.fillStyle = g.color(g.id); c.beginPath(); c.arc(b.w / 2 - 4, -b.h / 2 - 4, 13, 0, 7); c.fill(); text(c, String(j + 1), b.w / 2 - 4, -b.h / 2 - 3.5, 15, onColor(g.id), { w: 800 }); } }
      if (b.k === 'c' && b.i === 3 && !this.r && me.h - Math.min(62, me.h * .32) - b.h > 58) text(c, 'Piège', 0, b.h / 2 + 15, 14, T.sub, { w: 700 });
      if (b.k === 'ok') { const ok = this.sel.length > 0; c.fillStyle = ok ? g.color(g.id) : T.cell; rrect(c, -b.w / 2, -b.h / 2, b.w, b.h, 16); c.fill(); text(c, 'Cacher', 0, 1, 22, ok ? onColor(g.id) : T.sub, { w: 700 }); }
      else if (b.k === 'bid') { c.fillStyle = g.color(g.id); rrect(c, -b.w / 2, -b.h / 2, b.w, b.h, 20); c.fill(); const tall = b.h > 78, z = Math.min(b.h * (tall ? .52 : .62), 64); if (tall) { text(c, 'J\'en retourne', 0, -b.h / 2 + 17, 16, onColor(g.id), { w: 700 }); c.translate(0, 10); } text(c, String(b.n), -z * .42, z * .04, z, onColor(g.id), { w: 800 }); c.fillStyle = T.panel; c.beginPath(); c.arc(z * .5, 0, z * .42, 0, 7); c.fill(); flower(c, z * .5, 0, z * .34, 0); } c.restore();
    }
  }
  tick(c, x, y, r, col) { c.strokeStyle = col; c.lineWidth = r * .42; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r * .25, y + r * .72); c.lineTo(x + r, y - r * .72); c.stroke(); }
  /** Les trois temps de la manche, toujours visibles : on cache, on parie, on retourne. */
  steps(c, h, now) {
    const w = 46, gap = 20, y = h.y + 13, at = Math.min(2, this.ph), col = SLOT[this.g.plays ? this.g.id : this.g.ids[0]]; for (let i = 0; i < 3; i++) {
      const x = h.x + (i - 1) * (w + gap), on = i === at, k = on ? 1 + .22 * (1 - ease.out(clamp((now - (this.pt ?? 0)) / 420, 0, 1))) : 1, ink = on ? T.bg : T.sub; if (i) { c.strokeStyle = T.sub; c.lineWidth = 2.4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); const X = x - w / 2 - gap / 2; c.moveTo(X - 2.5, y - 5); c.lineTo(X + 2.5, y); c.lineTo(X - 2.5, y + 5); c.stroke(); }
      c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = on ? T.ink : T.cell; rrect(c, -w / 2, -13, w, 26, 9); c.fill(); if (!on) c.globalAlpha = i < at ? .45 : .8;
      if (!i) for (const d of [-1, 1]) block(c, d * 9 - 7.5, -7.5, 15, col); else if (i === 1) { text(c, '3', -9, 1, 17, ink, { w: 800 }); flower(c, 9, 0, 9, 0); } else { flower(c, -10, 0, 9, 1); skull(c, 10, -1, 9.5, ink, on ? T.ink : T.cell); } c.restore();
    }
  }
  /** Le résultat, ou l'enchère en cours, en tête. */
  top(c, h, now) {
    this.steps(c, h, now); const g = this.g, x = h.x, y = h.y + 26 + (h.h - 26) / 2, bar = (k, col) => { const w = Math.min(h.w - 60, 280), Y = h.y + h.h - 16; c.fillStyle = T.cell; rrect(c, x - w / 2, Y, w, 7, 3.5); c.fill(); if (k > .02) { c.fillStyle = col; rrect(c, x - w * k / 2, Y, w * k, 7, 3.5); c.fill(); } }, k = clamp((this.end - g.now()) / this.span, 0, 1), big = Math.min((h.h - 26) * .56, 62);
    if (this.z) { const [id, v, o] = this.z, u = ease.back(clamp((now - this.zt) / 280, 0, 1)); c.save(); c.translate(x, y); c.scale(u, u); text(c, id === null ? 'Personne n\'ose' : v > 0 ? id === g.id ? 'Bien joué' : `${g.name(id)} a réussi` : o === id ? 'Son propre crâne' : o === g.id ? 'Le crâne était à toi' : `Le crâne ${de(g.name(o))}`, 0, 0, 28, T.ink, { w: 800, max: h.w - 24 }); c.restore(); return; }
    if (this.ph === 0) { text(c, 'Cache une à trois cartes', x, y - 9, 24, T.ink, { w: 800, max: h.w - 24 }); bar(k, k < .3 ? COL[1] : T.ink); return; }
    if (this.ph === 1) { if (!this.hi) text(c, 'Qui en retourne le plus ?', x, y - 9, 24, T.ink, { w: 800, max: h.w - 24 }); else { const u = ease.back(clamp((now - this.mt) / 240, 0, 1)); c.save(); c.translate(x, y - 8); c.scale(u, u); text(c, String(this.hi[1]), -big * .44, 0, big, g.color(this.hi[0]), { w: 800 }); flower(c, big * .46, -big * .03, big * .42, 0); c.restore(); } bar(k, this.hi ? g.color(this.hi[0]) : T.ink); return; }
    const m = this.hi[1], z = Math.min(26, (h.w - 40) / m / 2.3), me = this.hi[0] === g.id; text(c, me ? this.choose ? 'Choisis une pile' : 'À toi de retourner' : `${g.name(this.hi[0])} retourne`, x, y - 22, 22, T.ink, { w: 800, max: h.w - 24 }); for (let i = 0; i < m; i++) { const on = i < this.got; flower(c, x + (i - (m - 1) / 2) * z * 2.2, y + 18, z * (on ? 1 : .8), on ? i : 0, on ? undefined : T.line); }
  }
  /** Les points gagnés ou perdus, posés sur chacun. */
  flag(c, id, x, y, now) { const [w, v, o] = this.z, p = id === w ? v : o === id ? FAIL : 0, u = ease.back(clamp((now - this.zt - 120) / 260, 0, 1)); if (!p || u <= 0) return; const s = p > 0 ? `+${p}` : `\u2212${-p}`; c.save(); c.translate(x, y); c.scale(u, u); c.fillStyle = p > 0 ? T.ink : COL[1]; rrect(c, -34, -19, 68, 38, 12); c.fill(); text(c, s, 0, 1, 24, p > 0 ? T.bg : '#fff', { w: 800 }); c.restore(); }
}
