// L'atelier des toupies : trois combats, et avant chacun on monte une pièce de plus sur sa toupie. Le dernier du classement en prend deux.
import { rng, mix, ease } from '../core/util.js';
import { World, judge, reel, TAU, T, COL, SLOT, clamp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { block, rrect, text } from '../core/theme.js';
import { box, dot, line } from '../core/mini.js';
import { group } from '../core/ring.js';
import { tilt } from '../core/gl.js';
import { Tops, tops, toupie, swell } from './cogne.js';

const LONG = 28, SHOP = 6, ROUNDS = 3, SECS = LONG * ROUNDS, ONE = { fast: 1, one: false }, STEEL = rgb('#9AA2AF'), DARK = rgb('#2B2F37'), GOLD = rgb('#E4AF33'), RED = rgb('#C5402D'), BLUE = rgb('#4B9AB3');
/** Les pièces : [nom, ce que ça change, couleur, dessin dans un rond de rayon r]. */
const PARTS = {
  lest: ['Lest', 'Plus dure à pousser', 8, (c, r, k) => { c.fillStyle = k; c.beginPath(); c.moveTo(-r * .8, r * .7); c.lineTo(-r * .55, -r * .25); c.lineTo(r * .55, -r * .25); c.lineTo(r * .8, r * .7); c.closePath(); c.fill(); c.strokeStyle = k; c.lineWidth = r * .22; c.beginPath(); c.arc(0, -r * .5, r * .28, 0, TAU); c.stroke(); }],
  huile: ['Huile', 'File plus vite', 3, (c, r, k) => { c.fillStyle = k; c.beginPath(); c.moveTo(0, -r * .9); c.bezierCurveTo(r * .2, -r * .3, r * .7, 0, r * .7, r * .32); c.arc(0, r * .28, r * .7, 0, Math.PI); c.bezierCurveTo(-r * .7, 0, -r * .2, -r * .3, 0, -r * .9); c.fill(); }],
  ressort: ['Ressort', 'Un élan plus long', 7, (c, r, k) => { c.strokeStyle = k; c.lineWidth = r * .22; c.lineCap = c.lineJoin = 'round'; c.beginPath(); [[-.5, .8], [.5, .55], [-.5, .25], [.5, -.05], [-.5, -.35], [.5, -.65], [-.1, -.9]].forEach(([x, y]) => c.lineTo(x * r, y * r)); c.stroke(); }],
  pile: ['Pile', 'L\'éclair revient plus tôt', 5, (c, r, k) => { c.fillStyle = k; rrect(c, -r * .45, -r * .65, r * .9, r * 1.5, r * .16); c.fill(); rrect(c, -r * .2, -r * .92, r * .4, r * .3, r * .08); c.fill(); }],
  pointes: ['Pointes', 'L\'élan cogne plus fort', 1, (c, r, k) => { c.fillStyle = k; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, q = i % 2 ? r * .52 : r * .95; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); }],
  aimant: ['Aimant', 'Ramasse de plus loin', 4, (c, r, k) => { c.strokeStyle = k; c.lineWidth = r * .42; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-r * .5, -r * .8); c.lineTo(-r * .5, r * .1); c.arc(0, r * .1, r * .5, Math.PI, 0, true); c.lineTo(r * .5, -r * .8); c.stroke(); }],
  ancre: ['Ancre', 'Freine près du bord', 2, (c, r, k) => { c.strokeStyle = k; c.lineWidth = r * .2; c.lineCap = 'round'; c.beginPath(); c.arc(0, -r * .7, r * .2, 0, TAU); c.moveTo(0, -r * .5); c.lineTo(0, r * .8); c.moveTo(-r * .4, -r * .2); c.lineTo(r * .4, -r * .2); c.moveTo(r * .75, r * .15); c.arc(0, r * .05, r * .75, .15, Math.PI - .15); c.stroke(); }],
};
const NAMES = Object.keys(PARTS), stage = t => ({ k: Math.min(ROUNDS - 1, Math.floor(Math.max(0, t) / LONG)), shop: t >= 0 && t < SECS && t % LONG < SHOP, left: SHOP - Math.max(0, t) % LONG });
/** Trois pièces au choix, jamais une qu'on a déjà. */
const offer = (seed, id, k, kit) => rng(mix(seed, 9760 + id * 7 + k)).shuffle(NAMES.filter(p => !kit.includes(p))).slice(0, 3);
const fit = b => { const has = p => b.kit?.includes(p); b.lest = has('lest') ? 1.55 : 1; b.tour = has('lest') ? 1.08 : 1; b.sv = (has('huile') ? 1.22 : 1) * (has('lest') ? .93 : 1); b.sd = has('ressort') ? 1.4 : 1; b.sc = has('pile') ? .5 : 1; b.pick = has('aimant') ? 2 : .3; swell(b); };

/** Le plateau, où chaque toupie a ses propres réglages. */
class Forge extends World {
  pace(b) { return this.v * (b.sv ?? 1); }
  drive(b, dt) { super.drive(b, dt); if (!b.kit?.includes('ancre') || b.hot > 0) return; const d = Math.hypot(b.x, b.z); if (d < this.R - 3) return; const x = b.x / d, z = b.z / d, v = b.vx * x + b.vz * z; if (v > 0) { const q = v * (1 - Math.exp(-7 * dt)); b.vx -= x * q; b.vz -= z * q; } }
  press(b) { const { dash, cool } = this; this.dash = dash * (b.sd ?? 1); this.cool = cool * (b.sc ?? 1); super.press(b); this.dash = dash; this.cool = cool; }
  pair(a, b) { const n = this.ev.length; super.pair(a, b); if (this.ev.length === n) return; for (const [p, q] of [[a, b], [b, a]]) if (p.hot > 0 && p.kit?.includes('pointes')) { const x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z) || 1; q.vx += x / d * 6.5 / q.m; q.vz += z / d * 6.5 / q.m; } }
}
const make = (n, seed) => tops(n, ONE, seed, Forge);

export const atelier = {
  id: 'toupies-atelier', label: 'L\'atelier', name: 'L\'atelier des toupies', arena: true, referee: true, cat: 'arenes', trio: true, secs: SECS,
  rule: 'Trois combats. Avant chacun, monte une pièce de plus sur ta toupie.',
  how: 'Tu choisis une pièce parmi trois : lest, huile, ressort, pile, pointes, aimant ou ancre. Elles s\'ajoutent, et chacun en voit d\'autres que toi. Le dernier du classement en prend deux. Sortir quelqu\'un rapporte cinq points, une bille un point, et le troisième combat compte double.',
  art: toupie.art, demo: reel(() => atelier, { span: 8.6, seed: 9, from: SHOP + .3 }),
  server(s) {
    const W = make(s.ids.length, s.seed), P = new Map(), kit = Object.fromEntries(s.ids.map(i => [i, []])); let id = 0, next = 0, k = -1, open = false, due = {}; const want = 5 + s.ids.length * 3, x = () => k === ROUNDS - 1 ? 2 : 1;
    const J = judge(s, ONE, W, {
      fresh: b => ({ n: Math.floor((b.n ?? 0) * .4), kit: kit[b.id] }), born: b => { fit(b); return { n: b.n }; }, more: b => [b.n], dead(i, by) { if (by !== null && by !== undefined) { s.add(by, 5 * x()); const f = W.b.get(by); f.n = Math.min(18, f.n + 2); fit(f); } }, init() { drop(want); },
      tick(t) { for (const b of W.l) for (const [i, [X, Z]] of P) if (Math.hypot(b.x - X, b.z - Z) < b.r + b.pick) { P.delete(i); b.n = Math.min(18, b.n + 1); fit(b); s.add(b.id, x()); s.all({ e: i, w: b.id, n: b.n }); } if (t > next && P.size < want) { next = t + .45; drop(1); } },
    }), drop = n => { const l = []; for (let i = 0; i < n; i++) { let e, m = 0; do { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1.1); e = [+(Math.cos(a) * d).toFixed(2), +(Math.sin(a) * d).toFixed(2)]; } while (!W.open(...e) && m++ < 20); P.set(++id, e); l.push([id, ...e]); } s.all({ p: l }); };
    const take = (i, p) => { if (!(due[i] > 0) || !offer(s.seed, i, k, due.had[i]).includes(p) || kit[i].includes(p)) return; due[i]--; kit[i].push(p); const b = W.b.get(i); if (b) { b.kit = kit[i]; fit(b); } s.all({ kit: i, l: [...kit[i]] }); };
    return {
      ...J, on(i, d) { if (d.pick !== undefined) { if (open && d.k === k) take(i, d.pick); } else J.on(i, d); },
      tick(t) {
        const e = stage(t); if (e.k !== k) { k = e.k; open = true; const l = s.alive(), low = Math.min(...l.map(i => s.score[i] ?? 0)), top = Math.max(...l.map(i => s.score[i] ?? 0)); due = { had: Object.fromEntries(s.ids.map(i => [i, [...kit[i]]])) }; for (const i of l) due[i] = k && low < top && (s.score[i] ?? 0) === low ? 2 : 1; s.all({ shop: k, two: l.filter(i => due[i] > 1) }); }
        if (e.shop) return; if (open) { for (const i of s.alive()) while (due[i] > 0) { const l = offer(s.seed, i, k, due.had[i]).filter(p => !kit[i].includes(p)); if (!l.length) break; take(i, l[0]); } open = false; for (const i of s.alive()) J.birth(i, true); s.all({ go: k }); } J.tick(t);
      },
    };
  },
  client: g => new Bench(g),
  bot(b) {
    const I = toupie.bot(b, ONE), kit = []; let k = -1, todo = 0, at = 0; return {
      on(f, d) { if (d.shop !== undefined) { k = d.shop; todo = d.two.includes(b.id) ? 2 : 1; at = b.t() + 1.2 + b.rng() * 2.4; this.had = [...kit]; } else if (d.kit === b.id) kit.splice(0, 9, ...d.l); I.on(f, d); },
      tick(t) { if (stage(t).shop) { if (todo && t > at) { const l = offer(b.seed, b.id, k, this.had).filter(p => !kit.includes(p)); if (l.length) b.send({ k, pick: b.rng.pick(l) }); todo--; at = t + .9; } return; } I.tick(t); },
    };
  },
};

class Bench extends Tops {
  constructor(g) { super(g, ONE, make(g.ids.length, g.seed)); this.kits = {}; this.st = -1; }
  born(b, d) { b.n = d.n ?? 0; b.kit = this.kits[b.id] ?? []; fit(b); } more(b, [n]) { b.n = n; fit(b); }
  hear(d, now) {
    super.hear(d, now); const g = this.g; if (d.e) { const b = this.W.b.get(d.w); if (b) fit(b); }
    if (d.shop !== undefined) { this.st = d.shop; this.todo = d.two.includes(g.id) ? 2 : 1; this.two = d.two; this.had = [...this.kits[g.id] ?? []]; this.since = now; this.th.off?.(); g.side = d.shop === ROUNDS - 1 ? 'Compte double' : `Combat ${d.shop + 1} sur ${ROUNDS}`; g.sfx('flag', { vol: .6 }); }
    if (d.kit !== undefined) { const old = this.kits[d.kit] ?? []; this.kits[d.kit] = d.l; const b = this.W.b.get(d.kit); if (b) { b.kit = d.l; fit(b); } if (d.kit === g.id) { this.todo = Math.max(0, this.todo - (d.l.length - old.length)); g.sfx('place', { vol: .8 }); g.buzz('click'); } else g.sfx('tap', { vol: .3 }); this.last = d.kit; }
    if (d.go !== undefined) { g.sfx('go', { vol: .8 }); g.buzz('heavy'); }
  }
  get shop() { return !this.demo && this.st >= 0 && stage(this.g.t()).shop; }
  run(dt, t) { if (!this.demo && stage(t).shop) return; super.run(dt, t); }
  cards() { const A = this.g.area, l = offer(this.g.seed, this.g.id, this.st, this.had), n = l.length, gap = 10, w = Math.min(130, (A.w - 28 - gap * (n - 1)) / n), h = Math.min(176, A.h * .5), x = A.x + (A.w - w * n - gap * (n - 1)) / 2, y = A.y + A.h * .46 - h / 2; return l.map((p, i) => ({ p, x: x + i * (w + gap), y, w, h })); }
  down(p) { if (!this.shop) return super.down(p); const e = this.cards().find(e => p.x > e.x && p.x < e.x + e.w && p.y > e.y && p.y < e.y + e.h); if (!e || !this.todo || !this.g.plays || (this.kits[this.g.id] ?? []).includes(e.p)) return; this.want = e.p; this.g.send({ k: this.st, pick: e.p }); }
  /** La toupie et ses pièces. */
  top(b, y = 0, u = 0) {
    super.top(b, y, u); const { sc, W } = this, kit = b.kit; if (!kit?.length) return; const v = Math.hypot(b.vx, b.vz), q = tilt(b.vz + .01, -b.vx, clamp(v * .028, 0, .4) + u * 1.6, W.t * (16 + (b.hot > 0 ? 14 : 0)) + b.id), put = group(sc, b.x, y, b.z, q, b.r), o = { a: this.dim(b), b: .05 }, ring = (n, r, h, s, col, mesh = 'ball') => { for (let i = 0; i < n; i++) { const a = i / n * TAU + .3; put(mesh, Math.cos(a) * r, h, Math.sin(a) * r, s, s, s, col, o); } };
    if (kit.includes('lest')) put('cyl', 0, .5, 0, 2.24, .16, 2.24, DARK, o); if (kit.includes('pointes')) ring(8, 1.06, .64, .3, STEEL, 'cone'); if (kit.includes('huile')) put('cyl', 0, .3, 0, 1.3, .1, 1.3, GOLD, o); if (kit.includes('ressort')) for (let i = 0; i < 3; i++) put('cyl', 0, 1.06 + i * .15, 0, .56 - i * .1, .08, .56 - i * .1, rgb('#DE7B34'), o); if (kit.includes('pile')) ring(2, .34, 1.06, .3, BLUE, 'box'); if (kit.includes('aimant')) ring(4, .62, 1.04, .22, RED, 'box'); if (kit.includes('ancre')) put('cyl', 0, .06, 0, .74, .12, .74, BLUE, o);
  }
  draw(c, dt, t) {
    super.draw(c, dt, t); if (this.demo) return; const g = this.g, A = g.area; if (this.pilot && this.shop && this.todo && performance.now() - this.since > 1500 && !this.asked) { this.asked = true; const e = this.cards()[1]; if (e) this.down({ x: e.x + 9, y: e.y + 9, id: 1 }); } if (!this.shop) { this.asked = false; return; }
    const e = stage(t), now = performance.now(), mine = this.kits[g.id] ?? [], u = ease.out(clamp((now - this.since) / 250, 0, 1)), icon = (p, x, y, r, k) => { c.save(); c.translate(x, y); PARTS[p][3](c, r, k); c.restore(); }; c.globalAlpha = .97 * u; c.fillStyle = T.bg; c.fillRect(-g.ox, 0, g.FW, g.H); c.globalAlpha = 1;
    const L = this.cards(); if (!L.length) return; const y0 = L[0].y; text(c, this.todo > 1 ? 'Choisis deux pièces' : this.todo ? 'Choisis une pièce' : 'Prêt', A.x + A.w / 2, y0 - 44, 25, T.ink, { w: 800 }); box(c, A.x + A.w / 2 - 80, y0 - 22, 160, 7, 3.5, T.cell); box(c, A.x + A.w / 2 - 80, y0 - 22, Math.max(7, 160 * clamp(e.left / SHOP, 0, 1)), 7, 3.5, e.left < 2 ? COL[1] : T.ink);
    L.forEach((q, i) => { const z = ease.back(clamp((now - this.since - 90 * i) / 260, 0, 1)), on = mine.includes(q.p), off = !this.todo && !on; if (z < .03) return; const [n, s, k] = PARTS[q.p], R = Math.min(q.w * .27, q.h * .2); c.save(); c.translate(q.x + q.w / 2, q.y + q.h / 2); c.scale(z * (on ? 1.04 : 1), z * (on ? 1.04 : 1)); c.globalAlpha = off ? .4 : 1; box(c, -q.w / 2, -q.h / 2, q.w, q.h, 16, on ? COL[SLOT[g.id]] : T.panel); dot(c, 0, -q.h * .2, R * 1.35, on ? 'rgba(255,255,255,.92)' : T.cell); c.save(); c.translate(0, -q.h * .2); PARTS[q.p][3](c, R * .86, COL[k]); c.restore(); const ink = on ? (SLOT[g.id] === 3 || SLOT[g.id] === 4 ? '#16181D' : '#fff') : T.ink; text(c, n, 0, q.h * .17, 19, ink, { w: 800, max: q.w - 12 }); const w = s.split(' '); let a = '', l = []; c.font = '600 13px Lexend, sans-serif'; for (const m of w) { const v = a ? a + ' ' + m : m; if (a && c.measureText(v).width > q.w - 16) { l.push(a); a = m; } else a = v; } l.push(a); l.forEach((m, j) => text(c, m, 0, q.h * .3 + j * 16, 13, on ? ink : T.sub, { w: 600 })); c.restore(); });
    const l = [g.id, ...g.others.filter(i => !g.outs.includes(i))], n = l.length, w = Math.min(110, (A.w - 20) / Math.min(3, n)), y1 = y0 + L[0].h + 34; l.forEach((id, i) => { const row = Math.floor(i / 3), m = Math.min(3, n - row * 3), x = A.x + A.w / 2 + (i % 3 - (m - 1) / 2) * w, y = y1 + row * 40, K = this.kits[id] ?? [], W = 24 + K.length * 22; block(c, x - W / 2, y - 11, 22, SLOT[id]); K.forEach((p, j) => icon(p, x - W / 2 + 36 + j * 22, y, 8.5, COL[PARTS[p][2]])); });
  }
}
