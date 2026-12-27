// Le dico des menteurs : un mot que personne ne connaît. Chacun invente une définition, puis on cherche la vraie au milieu des fausses.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, lerp, ease, inRect, sac, deck } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box } from '../core/mini.js';
import { q as Q, p as P, l as L } from '../core/art.js';
import { Clavier, typed } from '../core/clavier.js';
import { RARES } from '../core/motsrares.js';
import { Table } from './nous.js';

const WRITE = 50, VOTE = 22, SHOW = 7, MAXL = 46;
/** Tout le monde écrit pareil, en capitales sans accent : rien ne trahit la vraie. */
const flat = s => s.toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[«»]/g, '').replace(/’/g, '\'').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9' ,-]/g, ' ').replace(/ +/g, ' ').trim();
const words = n => n < 4 ? 4 : 3;

export const dico = {
  id: 'dico', name: 'Le dico des menteurs', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Un mot rare. Invente sa définition, puis trouve la vraie parmi celles des autres.',
  how: 'Un mot que presque personne ne connaît s\'affiche. Écris une fausse définition qui sonne juste. Toutes les définitions se mélangent ensuite avec la vraie, écrites de la même façon. Trouver la vraie rapporte deux points, et chaque joueur qui choisit la tienne t\'en donne un.',
  art: P('M3 4.5C6 3 9.5 3.2 12 5V20.5C9.5 18.7 6 18.5 3 20Z', 'B') + P('M21 4.5C18 3 14.5 3.2 12 5V20.5C14.5 18.7 18 18.5 21 20Z', 'P') + L('M5.5 8H9.5M5.5 11.5H9.5M14.5 8H18.5', 'W', 1.7) + Q(13.5, 11.5, 6, 'R', 2),
  server(s) {
    const W = sac(s.seed, RARES, words(s.ids.length)), spare = deck(s.seed, RARES.length, 20, 3), bots = new Set(), wrote = new Set(); let r = -1, ph = '', end = 0, txt = {}, pick = {}, L = null, busy = false; const till = v => end = Math.max(s.now(), s.at) + v * 1000;
    const begin = () => { if (++r >= W.length || s.alive().length < 2) { ph = ''; return s.end(.2); } ph = 'mot'; txt = {}; pick = {}; wrote.clear(); L = null; busy = false; s.all({ r, q: { w: W[r].w, n: W.length }, end: till(WRITE + (r ? 0 : 5)) }); };
    /** Les définitions, mélangées : la vraie, celles des joueurs, et de quoi en avoir toujours quatre. */
    const mix = () => {
      if (ph !== 'mot') return; ph = 'vote'; const true_ = flat(W[r].v), own = s.rng.shuffle([...W[r].f]), l = [{ t: true_, a: -1 }], has = t => l.some(e => e.t === t); const fill = () => { while (own.length) { const t = flat(own.pop()); if (!has(t)) return t; } for (let k = 0; k < 40; k++) { const e = RARES[spare.pop() ?? 0], t = flat(s.rng.pick([e.v, ...e.f])); if (e.w !== W[r].w && !has(t)) return t; } return 'PETIT OUTIL DE JARDINIER'; };
      const know = []; for (const id of s.alive()) { let t = bots.has(id) ? fill() : flat(txt[id] ?? ''); if (t && t === true_) { know.push(id); continue; } if (t.length < 3) continue; const e = l.find(e => e.t === t); if (e) { if (e.a >= 0) e.b = id; continue; } l.push({ t, a: id }); } while (l.length < 4) l.push({ t: fill(), a: -2 });
      L = s.rng.shuffle(l); for (const id of know) pick[id] = L.findIndex(e => e.a === -1); s.all({ v: L.map(e => e.t), end: till(VOTE), know }); L.forEach((e, i) => { for (const id of [e.a, e.b]) if (id >= 0) s.to(id, { own: i }); }); done();
    };
    const show = () => { if (ph !== 'vote') return; ph = ''; const ok = L.findIndex(e => e.a === -1), pts = {}; for (const i in pick) { const e = L[pick[i]]; if (pick[i] === ok) pts[i] = (pts[i] ?? 0) + 2; else for (const a of [e.a, e.b]) if (a >= 0) pts[a] = (pts[a] ?? 0) + 1; } s.all({ rev: pick, pts, ok, by: L.map(e => [e.a, e.b].filter(i => i >= 0)), v0: W[r].v }); s.after(1.6, () => { for (const id of s.alive()) if (pts[id]) s.add(id, pts[id]); }); s.after(SHOW, begin); };
    const done = () => { if (busy) return; if (ph === 'mot' && s.alive().every(i => bots.has(i) ? wrote.has(i) : txt[i])) { busy = true; s.after(.7, () => { busy = false; mix(); }); } else if (ph === 'vote' && s.alive().every(i => pick[i] !== undefined)) { busy = true; s.after(.5, () => { busy = false; show(); }); } };
    return {
      init: () => s.after(Math.max(0, s.at - s.now()) / 1000 + .1, begin), lost() { if (s.alive().length < 2 && ph) { ph = ''; s.end(.3); } else done(); },
      on(id, d) { if (d.bot) return void bots.add(id); if (d.r !== r) return; if (ph === 'mot' && typeof d.t === 'string') { const t = flat(d.t).slice(0, MAXL + 6); if (t.length < 3) delete txt[id]; else txt[id] = t; s.all({ in: id, off: t.length < 3 }); done(); } else if (ph === 'mot' && d.wr && bots.has(id)) { wrote.add(id); s.all({ in: id }); done(); } else if (ph === 'vote' && pick[id] === undefined && Number.isInteger(d.p) && L[d.p] && L[d.p].a !== id && L[d.p].b !== id) { pick[id] = d.p; s.all({ in: id }); done(); } },
      tick() { if (busy || !ph || s.now() < end + 350) return; ph === 'mot' ? mix() : show(); },
    };
  },
  client: g => new Dico(g),
  bot(b) {
    let hi = true, jobs = [], r = -1, l = [], own = -1, W = ''; const at = sec => Math.max(b.now(), b.at) + sec * 1000; return {
      on(_, d) { if (d.r !== undefined) { r = d.r; W = d.q.w; own = -1; jobs = [[at(6 + b.rng() * 12), () => b.send({ r, wr: 1 })]]; } if (d.own !== undefined) own = d.own; if (d.v) { l = d.v; jobs = [[at(3 + b.rng() * 7), () => { const ok = l.indexOf(flat(RARES.find(e => e.w === W).v)), o = l.map((_, i) => i).filter(i => i !== own); b.send({ r, p: b.rng() < .1 + b.level * .45 ? ok : b.rng.pick(o) }); }]]; } },
      tick() { if (hi) { hi = false; b.send({ bot: 1 }); } while (jobs[0] && b.now() > jobs[0][0]) jobs.shift()[1](); },
    };
  },
};

class Dico extends Table {
  constructor(g) { super(g, 0); this.t = ''; this.k = new Clavier('Valider', true); this.v = null; }
  get lie() { const A = this.g.area; return A.w > A.h * 1.1; }
  on(f, d) {
    if (f !== -1) return; const g = this.g; if (d.r !== undefined) { this.N = d.q.n; Object.assign(this, { t: '', sent: '', v: null, own: -1, ok: -1, by: null, know: null }); } if (d.in !== undefined && d.off) { this.in.delete(d.in); return; } super.on(f, d); if (d.r !== undefined) g.buzz('click');
    if (d.v) { this.v = d.v; this.end = d.end; this.know = d.know; this.in = new Set(d.know); this.mine = d.know?.includes(g.id) ? -9 : null; this.vt = this.born = performance.now(); g.sfx('flag', { vol: .6 }); g.buzz('twice'); } if (d.own !== undefined) this.own = d.own; if (d.ok !== undefined) { this.ok = d.ok; this.by = d.by; this.v0 = d.v0; }
  }
  // Écrire
  press(k) { const g = this.g; if (!k || this.v || this.sent) return; if (k === '>') { if (flat(this.t).length < 3) { g.sfx('bad', { vol: .3 }); return; } this.sent = this.t; g.send({ r: this.r, t: this.t }); g.sfx('place'); g.buzz('click'); return; } if (k === '<') { this.t = this.t.slice(0, -1); g.sfx('tap', { vol: .35, rate: .8 }); } else { if (this.t.length >= MAXL || /[ ']/.test(k) && (!this.t || /[ ']$/.test(this.t))) return; this.t += k; g.sfx('tap', { vol: .35, rate: 1.1 }); } g.buzz('tick'); }
  key(e) { if (!this.v) { const k = typed(e, true); if (k) { this.k.mark(k); this.press(k); } } else super.key(e); }
  lay() { const A = this.g.area, land = this.lie, b = this.k.place(A, land, .33); return land ? { x: A.x + 12, w: b.x - A.x - 28, wy: A.y + A.h * .3, f: { x: A.x + 12, y: A.y + A.h * .5, w: b.x - A.x - 28, h: 76 }, py: A.y + A.h - 34 } : { x: A.x + 12, w: A.w - 24, wy: A.y + (b.y - A.y) * .25, f: { x: b.x + 2, y: b.y - 96, w: b.w - 4, h: 84 }, py: b.y - 128 }; }
  // Choisir : une colonne debout, deux couché
  get zone() { const A = this.g.area, land = this.lie, head = land ? 58 : 84; return { x: A.x + 10, y: A.y + head, w: A.w - 20, h: A.h - head - (land ? 56 : 62), head }; }
  tiles() { if (!this.v) return []; const Z = this.zone, n = this.v.length, m = this.lie ? 2 : 1, rows = Math.ceil(n / m), h = Math.min(104, Z.h / rows), w = Z.w / m, y0 = Z.y + (Z.h - h * rows) / 2; return this.v.map((_, i) => ({ i, x: Z.x + (i % m) * w + 3, y: y0 + (i / m | 0) * h + 4, w: w - 6, h: h - 8 })); }
  seat(id) { const g = this.g, A = g.area, n = g.ids.length, w = Math.min(52, (A.w - 24) / n); return { x: A.x + A.w / 2 + (g.ids.indexOf(id) - (n - 1) / 2) * w, y: A.y + A.h - (this.lie ? 37 : 38) }; }
  down(p) {
    const g = this.g; if (!g.plays || this.r < 0) return; if (!this.v) { const o = this.lay(); if (this.sent) { if (inRect(p, o.f, 4)) { this.sent = ''; g.send({ r: this.r, t: '' }); g.sfx('swish', { vol: .5 }); } return; } this.press(this.k.hit(p)); return; }
    if (this.rev || this.mine !== null) return; const b = this.tiles().find(b => inRect(p, b, 2)); if (!b) return; if (b.i === this.own) { g.sfx('bad', { vol: .4 }); g.buzz('tick'); return; } this.say(b.i);
  }
  title(c, Z, e) { const A = this.g.area, x = A.x + A.w / 2, land = this.lie, y = A.y + (land ? 26 : 34); text(c, this.q.w, x, y, land ? 32 : 40, T.ink, { w: 800, max: A.w - 30 }); if (!land) text(c, this.rev ? e > 700 ? 'La vraie définition' : ' ' : this.mine === -9 ? 'Tu connaissais ce mot' : 'Quelle est la vraie ?', x, y + 34, 17, T.sub, { w: 700 }); }
  tile(c, b, on, e) {
    const mine = b.i === this.own, open = e > 700, good = open && b.i === this.ok, col = good ? COL[2] : on && !this.rev ? T.ink : T.panel, ink = good ? '#fff' : on && !this.rev ? T.bg : T.ink, who = open ? this.by?.[b.i] ?? [] : []; c.save(); if (open && !good) c.globalAlpha *= .72; this.back(c, b, false, col); const votes = this.rev ? this.who(b.i).length : 0, pad = who.length || mine ? 36 : 10;
    this.phrase(c, good ? this.v0 : this.v[b.i], b.x + b.w / 2 + (pad - 10) / 2, b.y + (b.h - (this.rev && votes ? 22 : 0)) / 2 + 1, b.w - pad - 20, b.h - (this.rev && votes ? 26 : 10), Math.min(21, b.h * .3), ink); const l = who.length ? who : mine ? [this.g.id] : []; l.forEach((id, k) => block(c, b.x + 8, b.y + 8 + k * 28, 24, SLOT[id])); c.restore();
  }
  pawn(c, id, l, e, now) { super.pawn(c, id, l.map(b => ({ ...b, h: Math.min(b.h, 99) })), e, now); }
  /** Les points : deux pour la vraie, un par joueur trompé. */
  score(l) { const g = this.g; for (const id of g.ids) { const p = this.pts?.[id], i = this.rev[id] === this.ok ? this.ok : this.by?.findIndex(o => o.includes(id)), b = l.find(b => b.i === i); if (p && b) g.gain(p, b.x + b.w * (.3 + .5 * g.ids.indexOf(id) / g.ids.length), b.y + 8, { size: id === g.id ? 40 : 25, color: g.color(id) }); } const v = this.pts?.[g.id] ?? 0; if (v) { chord(2, Math.min(6, 3 + v), .9); g.buzz('heavy'); } else g.sfx('drop', { vol: .5 }); }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(); if (this.r < 0) return; if (this.pilot && g.plays && g.live() && now > (this.pn ?? 0)) { this.pn = now + 260; if (!this.v && !this.sent && now - this.born > 1500) { const s = 'PETIT CHAPEAU DE BERGER'; this.t.length < s.length ? this.press(s[this.t.length]) : this.press('>'); } else if (this.v && this.mine === null && now - this.vt > 2600) { const b = this.tiles().find(b => b.i !== this.own); this.say(b.i); } }
    if (this.v) return super.draw(c, dt, t); this.write(c, now);
  }
  write(c, now) {
    const g = this.g, o = this.lay(), u = ease.back(clamp((now - this.born) / 320, 0, 1)), left = clamp((this.end - g.now()) / 1000 / WRITE, 0, 1), done = !!this.sent, x = o.x + o.w / 2; c.save(); c.translate(x, o.wy); c.scale(.7 + .3 * u, .7 + .3 * u); text(c, this.q.w, 0, 0, this.lie ? 40 : 50, T.ink, { w: 800, max: o.w }); c.restore(); text(c, !g.plays ? 'Ils inventent' : done ? 'On attend les autres' : 'Invente une définition qui sonne vrai', x, o.wy + (this.lie ? 36 : 46), 18, T.sub, { w: 700, max: o.w });
    const l = g.ids.filter(i => !g.outs.includes(i)); l.forEach((id, i) => { const X = x + (i - (l.length - 1) / 2) * 34, on = this.in.has(id) || id === g.id && done; block(c, X - 12, o.py - 12, 24, SLOT[id], 1, on ? 1 : .3); if (on) { c.strokeStyle = onColor(id); c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(X - 5, o.py); c.lineTo(X - 1, o.py + 4); c.lineTo(X + 6, o.py - 4); c.stroke(); } }); if (!g.plays) return;
    const f = o.f, s = this.t; box(c, f.x, f.y, f.w, f.h, 13, T.panel); c.strokeStyle = done ? T.line : T.ink; c.lineWidth = 3; rrect(c, f.x + 1.5, f.y + 1.5, f.w - 3, f.h - 3, 12); c.stroke(); box(c, f.x + 14, f.y + f.h - 11, f.w - 28, 5, 2.5, T.cell); if (left > .02) box(c, f.x + 14, f.y + f.h - 11, (f.w - 28) * left, 5, 2.5, left < .2 ? COL[1] : T.ink); const cur = !done && now % 1000 < 550 ? '|' : ' '; this.phrase(c, (s || '') + (done ? '' : cur), f.x + f.w / 2, f.y + f.h / 2 - 5, f.w - 26, f.h - 20, 21); if (done) text(c, 'Touche pour corriger', f.x + f.w / 2, f.y - 12, 14, T.sub, { w: 600 });
    this.k.draw(c, { dim: done ? .25 : 1, full: flat(s).length > 2 && !done });
  }
}
dico.demo = [8, (c, t) => {
  text(c, 'Zinzinuler', 50, 12, 13, T.ink, { w: 800, max: 92 }); const L = [['Tourner autour d\'une lampe', 1], ['Chanter, pour une mésange', 0], ['Zézayer pour se moquer', 6]], rev = t > 5.2; L.forEach(([s, k], i) => { const u = ease.back(clamp((t - .3 - i * .55) / .35, 0, 1)), y = 24 + i * 24.5, ok = rev && !k; if (u <= 0) return; c.save(); c.translate(50, y + 10); c.scale(u, u); if (rev && k) c.globalAlpha = .6; box(c, -45, -10, 90, 21, 5, ok ? COL[2] : T.panel); if (rev && k) block(c, -42, -7, 9, k); text(c, s, rev && k ? 4 : 0, .8, 7, ok ? '#fff' : T.ink, { w: 700, max: rev && k ? 72 : 84 }); c.restore(); });
  [[3, 1, 2.8], [2, 0, 3.5], [5, 1, 4.1]].forEach(([k, to, a], j) => { const f = ease.io(clamp((t - a) / .45, 0, 1)), X = lerp(36 + j * 14, 84 + (j === 2 ? -11 : 0), f), Y = lerp(103, 24 + to * 24.5 + 21, f); block(c, X - 4.5, Y - 4.5, 9, k); });
}];
