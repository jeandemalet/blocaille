// Le bon signe : un nombre, un trou, un nombre. Le signe qu'on y met fait ressort et envoie le bonhomme sur le nuage qui porte le résultat.
import { Play, Stand, stand, booth, clamp, lerp, rng, mix, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade, rrect } from '../core/theme.js';
import { ease } from '../core/util.js';
import { eyes } from '../core/mini.js';
import { inkOn } from '../core/kit.js';
import { C, q as Q } from '../core/art.js';

const SECS = 70, LATE = SECS - 15, OPS = ['+', '\u2212', '\u00d7', '\u00f7'], TINT = [2, 1, 3, 5], BY = 84, LEAP = .5, HOP = .34, FALL = 1.15, KEYS = [0, 1, 2, 3].map(i => 3.6 + i * 23.7), KW = 21.6, KY = 113, KH = 30;
const does = (a, o, n) => o === 0 ? a + n : o === 1 ? a > n ? a - n : null : o === 2 ? a * n : a % n ? null : a / n;
/** Le palier numéro k, le même pour tous : l'opération à trou et ses nuages. Tous les huit paliers, les signes emportent leur nombre avec eux. */
const step = (seed, k) => {
  const r = rng(mix(seed, 5100 + k)), zone = k / 8 | 0, solo = zone % 2 === 1, z = rng(mix(seed, 5900 + zone)), set = solo ? [z.pick([3, 5, 6, 7, 8, 9]), z.pick([2, 3, 4, 5, 6]), z.pick([2, 2, 3]), z.pick([2, 2, 3])] : null, hard = Math.min(1, k / 26);
  for (let t = 0; t < 60; t++) {
    const n = set ? 0 : 1 + r.int(k < 4 ? 5 : 9); let a = 1 + r.int(k < 4 ? 9 : 9 + Math.round(hard * 15)); if (r() < .5) a = Math.min(48, (set ? set[3] : n) * (1 + r.int(9))); const all = [0, 1, 2, 3].map(o => does(a, o, set ? set[o] : n)), good = [...new Set(all.filter(v => v !== null && v < 100))]; if (good.length < 3 || !set && n < 2 && t < 50) continue;
    r.shuffle(good); const m = k < 2 ? 2 : 3, l = good.slice(0, m).map(v => ({ v })), lie = k > 6 && r() < .4; if (lie) { let w = 0; for (let i = 0; i < 12 && (!w || all.includes(w) || l.some(e => e.v === w)); i++) w = Math.max(1, r.pick(good) + r.pick([1, -1, 2, -2, 10])); if (!all.includes(w) && !l.some(e => e.v === w)) l[2] = { v: w, lie: true }; }
    // Le plus dur rapporte plus, et ne tient pas longtemps
    const pay = r.shuffle(r() < .3 ? [1, 2, 6] : r() < .4 ? [1, 3, 3] : [1, 2, 4]); l.forEach((e, i) => { e.p = m === 2 ? [1, 3][i] : pay[i]; e.life = lerp(8.5, 4.6, hard) * (e.p > 5 ? .5 : e.p > 2 ? .68 : 1); e.x = m === 2 ? [28, 72][i] : [18, 50, 82][i]; e.y = [40, 32, 40][i] + r() * 7 - 3; }); const gift = k > 3 && r() < .3 ? r.pick(l.filter(e => !e.lie)) : null; if (gift) gift.hit = true;
    return { k, a, n, set, l };
  }
  return { k, a: 6, n: 3, set: null, l: [{ v: 9, p: 1, life: 8, x: 28, y: 40 }, { v: 18, p: 3, life: 6, x: 72, y: 40 }] };
};
class Signs extends Play {
  constructor(seed) { super(seed, 5000); this.seed = seed; this.H = 150; this.ord = [0, 1, 2, 3]; this.k = -1; this.go(); }
  go() { this.k++; this.last = this.jump?.e ?? null; this.s = step(this.seed, this.k); this.born = this.t; this.o = null; this.jump = null; this.todo = null; }
  /** Ce que donne un signe ici. */
  gives(o) { const { a, n, set } = this.s; return does(a, o, set ? set[o] : n); }
  left(e) { return e.gone ? 0 : clamp(1 - (this.t - this.born - HOP) / e.life, 0, 1); }
  recv() { const l = [...this.ord]; do this.rb.shuffle(l); while (l.every((v, i) => v === this.ord[i])); this.ord = l; this.mixT = this.t; this.back = this.t + 7; if (this.todo) this.wt += .8; this.ev.push(['say', 'Les signes bougent', 50, 104]); }
  press(o) {
    if (this.jump || this.t - this.born < HOP * .6 && this.k) return; const v = this.gives(o), e = this.s.l.find(e => e.v === v && this.left(e) > 0); this.o = o; this.jump = { t: this.t, e, v, o }; this.ev.push(['sfx', 'swish', { vol: .5, rate: e ? 1.2 : .8 }, 'click']);
    if (!e) this.combo = 0;
  }
  down(x, y) { if (y < KY - 3) return; const i = KEYS.findIndex(k => x > k - 1 && x < k + KW + 1); if (i >= 0) { this.hit = [i, this.t]; this.press(this.ord[i]); } }
  step(dt) {
    const t = this.t += dt, j = this.jump; if (t > LATE && !this.rush) { this.rush = t; this.ev.push(['say', 'Tout compte double', 50, 62, 1], ['sfx', 'go', { vol: .5 }, 'heavy']); } if (this.back && t > this.back) { this.back = 0; this.ord = [0, 1, 2, 3]; this.mixT = t; }
    if (j) {
      if (j.e && t - j.t > LEAP) { const e = j.e; this.combo++; const more = this.combo % 5 === 0 ? 3 : 0, v = (e.p + more) * (t > LATE ? 2 : 1); this.add(v, e.x, e.y - 16); this.ev.push(['note', Math.min(14, this.combo + 1), .8], ['burst', e.p > 5 ? 3 : 0, e.x, e.y, e.p > 2 ? 12 : 5, 200, 7]); if (more) this.ev.push(['say', 'Cinq d\'affilée', 50, 62]); if (e.p > 5) this.ev.push(['sfx', 'done', { vol: .4 }, 'heavy']); if (e.hit) this.ev.push(['send', 1]); this.go(); }
      else if (!j.e && t - j.t > FALL * .62 && !j.wet) { j.wet = true; this.ev.push(['sfx', 'splash', { vol: .6 }, 'twice'], ['burst', 5, 50, 104, 14, 240, 7], ['shake', 5]); } else if (!j.e && t - j.t > FALL + .25) { const late = j.late; this.jump = null; this.o = null; this.todo = null; if (late) this.go(); }
      return;
    }
    for (const e of this.s.l) if (!e.gone && this.left(e) <= 0) { e.gone = t; this.ev.push(['sfx', 'tap', { vol: .3, rate: .6 }]); } if (this.s.l.every(e => e.gone || e.lie)) { this.combo = 0; this.jump = { t, e: null, v: null, o: null, late: true }; this.ev.push(['say', 'Trop tard', 50, 60, 1], ['sfx', 'bad', { vol: .6 }]); this.s.l.forEach(e => { e.gone ??= t; }); }
  }
  /** Le robot regarde ce que donnent les quatre signes, et vise d'autant mieux ce qui rapporte qu'il est fort. */
  auto() {
    const { t, rb, lv } = this; if (this.jump) { this.todo = null; return; } if (!this.todo) { const l = [0, 1, 2, 3].map(o => ({ o, e: this.s.l.find(e => e.v === this.gives(o)) })).filter(e => e.e); this.todo = true; this.wt = t + lerp(3.1, .95, lv) * (.7 + rb() * .7) + (this.t < this.back ? .5 : 0); this.pickO = rb() < .13 * (1.35 - lv) ? rb.int(4) : null; this.l_ = l; return; }
    if (t < this.wt) return; const l = this.l_.filter(e => this.left(e.e) > .02).sort((p, q) => q.e.p - p.e.p), c = this.pickO ?? (rb() < .35 + lv * .6 ? l[0] : l.at(-1))?.o; if (c === undefined) return; this.hit = [this.ord.indexOf(c), t]; this.press(c); this.pickO = null; this.wt = t + 1;
  }
  look() { return [...this.s.l.filter(e => this.left(e) > 0).flatMap(e => [e.x, e.y, 9, e.p > 5 ? 3 : 0]), ...(this.jump?.e ? [this.jump.e.x, this.jump.e.y - 14] : [50, this.jump ? BY + 16 : BY - 16]), 9, 7]; }
}
const pip = (c, x, y, p) => { const s = 4.4, w = p > 3 ? 14 : 5 + p * s; box(c, x - w / 2, y - 3.6, w, 7.2, 3.6, p > 5 ? COL[3] : T.dark ? '#3A3F49' : '#C6CBD3'); if (p > 3) text(c, '+' + p, x, y + .3, 5.6, p > 5 ? '#16181D' : T.ink, { w: 800 }); else for (let i = 0; i < p; i++) dot(c, x + (i - (p - 1) / 2) * s, y, 1.6, COL[3]); };
class SignsView extends Stand {
  key(e) { const i = '+-*/'.indexOf(e.key); if (i >= 0) this.s.press(i); }
  /** Un nuage de pierre : sa plaque, son nombre, et ses ailes qui fondent avec le temps. */
  slab(c, e, y, left, gone) { const hot = e.p > 5, w = 17 + 13 * left, col = hot ? COL[3] : T.dark ? '#4A515E' : '#9AA2AF', ink = hot ? '#16181D' : '#fff'; box(c, e.x - w / 2, y + 1.6, w, 7, 3.5, shade(hot ? COL[3] : T.dark ? '#4A515E' : '#9AA2AF', -.25)); box(c, e.x - w / 2, y, w, 7, 3.5, col); box(c, e.x - 8.5, y - 3.6, 17, 14.2, 4, col); text(c, String(e.v), e.x, y + 3.9, String(e.v).length > 2 ? 8 : 10.4, ink, { w: 800 }); if (gone) return; pip(c, e.x, y - 11, e.p); if (e.hit) { c.save(); c.translate(e.x + 12, y - 11); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(1.4, -4.6); c.lineTo(-3, .8); c.lineTo(-.4, .8); c.lineTo(-1.4, 4.6); c.lineTo(3, -.8); c.lineTo(.4, -.8); c.closePath(); c.fill(); c.restore(); } }
  world(c, s) {
    const t = s.t, D = T.dark, j = s.jump, u = clamp((t - s.born) / HOP, 0, 1), z = ease.out(u), dy = (1 - z) * -46, S = s.s, me = SLOT[this.g.id], wt = 101; c.fillStyle = D ? '#1D2026' : '#EEF0F3'; c.fillRect(0, 0, 100, 150);
    // Le fond : des piliers qui défilent quand on monte
    const deep = (s.k + z - 1) * 17; for (let i = 0; i < 7; i++) { const y = ((i * 31 + deep) % 130) - 15, x = i * 37 % 100; box(c, x - 7, y, 15 + i % 3 * 5, 5, 2.5, D ? '#23272E' : '#E2E5EA'); }
    // Les nuages, et celui qu'on vient de quitter qui descend
    for (const e of S.l) { const left = s.left(e), k = ease.back(clamp((t - s.born - .1 - e.x * .001) / .3, 0, 1)); if (e.gone) { const v = (t - e.gone) * 1.5; if (v < 1) { c.globalAlpha = 1 - v; this.slab(c, e, e.y + v * v * 60, 0, true); c.globalAlpha = 1; } continue; } const shake = left < .3 && !j ? Math.sin(t * 46 + e.x) * .7 * (1 - left / .3) : 0; c.save(); c.translate(e.x + shake, e.y + dy); c.scale(k, k); c.translate(-e.x, -e.y); this.slab(c, e, e.y, left); c.restore(); }
    if (s.last && u < 1) this.slab(c, s.last, lerp(s.last.y, BY + 26, z), 1, true);
    // L'opération : un nombre, le trou à ressort, un nombre
    const o = s.o, set = S.set, tile = (x, v, k = 1) => { box(c, x - 8.5 * k, BY - 8.5 * k + 1.4, 17 * k, 17 * k, 4 * k, shade(D ? '#3A404B' : '#C9CED6', -.2)); box(c, x - 8.5 * k, BY - 8.5 * k, 17 * k, 17 * k, 4 * k, D ? '#3A404B' : '#D3D7DD'); text(c, String(v), x, BY + .6, 11 * k, T.ink, { w: 800 }); }, k = ease.back(clamp((t - s.born - .12) / .28, 0, 1)), ax = set ? 37 : 26, hx = set ? 61 : 50; box(c, set ? 24 : 13, BY + 8, set ? 52 : 74, 4.4, 2.2, D ? '#4A515E' : '#9AA2AF'); tile(ax, S.a, k); if (!set) tile(74, S.n, k);
    const push = j && j.o !== null ? Math.sin(clamp((t - j.t) / .22, 0, 1) * Math.PI) * 5 : 0, ow = set ? 21 : 17; c.save(); c.translate(hx, BY - push); if (o !== null && o !== undefined) { box(c, -ow / 2, -8.5, ow, 17, 4, COL[TINT[o]]); text(c, OPS[o] + (set ? set[o] : ''), 0, .6, set ? 9.6 : 13, inkOn(TINT[o]), { w: 800 }); } else { c.strokeStyle = T.sub; c.lineWidth = 1; c.setLineDash([2.6, 2.2]); rrect(c, -ow / 2 + .5, -8, ow - 1, 16, 4); c.stroke(); c.setLineDash([]); } c.restore();
    if (j?.v != null) { const v = clamp((t - j.t) / .16, 0, 1); text(c, '= ' + j.v, 50, BY + 15.8, 6.2 * ease.back(v), j.e ? T.ink : COL[1], { w: 800 }); }
    // Le bonhomme : il attend sur le trou, saute, atterrit ou tombe à l'eau
    let x = hx, y = BY - 15.5, sq = 0, look = [0, -1], a = 0; if (j) { const v = t - j.t; if (j.e) { const q = clamp(v / LEAP, 0, 1), e = j.e; x = lerp(hx, e.x, q); y = lerp(BY - 15.5, e.y - 10.4, q) - Math.sin(q * Math.PI) * 24; look = [Math.sign(e.x - 50) * .8, -.5]; a = (e.x - 50) * .012 * Math.sin(q * Math.PI); } else { const q = v / FALL; y = BY - 15.5 - (j.late ? 0 : Math.sin(Math.min(1, q * 1.9) * Math.PI / 2) * 24) + Math.max(0, q - .28) ** 2 * 190; a = q * 5; look = [0, 1]; if (v > FALL) { y = lerp(wt + 14, BY - 15.5, ease.out(clamp((v - FALL) / .25, 0, 1))); a = 0; } } } else if (u < 1 && s.k) { x = lerp(s.last?.x ?? hx, hx, z); y = lerp((s.last?.y ?? BY) - 10.4, BY - 15.5, z); sq = Math.sin(u * Math.PI) * .22; } else sq = Math.sin(t * 4) * .03;
    c.save(); c.translate(x, y + 7); c.rotate(a); c.scale(1 + sq, 1 - sq); box(c, -7, -13, 14, 14, 3.6, shade(COL[me], -.25)); box(c, -7, -14, 14, 14, 3.6, COL[me]); eyes(c, 0, -8, 2.7, look[0], look[1], j && !j.e && t - j.t > FALL * .5); c.restore();
    // L'eau, puis les quatre signes
    c.fillStyle = D ? '#25566A' : '#7DBBCF'; c.beginPath(); c.moveTo(0, wt + 3); for (let i = 0; i <= 20; i++) c.lineTo(i * 5, wt + 3 + Math.sin(i * 1.1 + t * 2.6) * 1.1); c.lineTo(100, 150); c.lineTo(0, 150); c.fill();
    const m = ease.io(clamp((t - (s.mixT ?? -9)) / .3, 0, 1)); s.ord.forEach((o, i) => { const X = lerp(lerp(KEYS[i], 39, .5), KEYS[i], m), dn = s.hit?.[0] === i ? Math.max(0, 1 - (t - s.hit[1]) / .16) * 2.2 : 0, w = s.back > t ? Math.sin(t * 9 + i * 2) * .8 : 0; box(c, X, KY + 2.6, KW, KH, 5, shade(COL[TINT[o]], -.25)); box(c, X, KY + dn + w, KW, KH - 1, 5, COL[TINT[o]]); text(c, set ? OPS[o] + set[o] : OPS[o], X + KW / 2, KY + dn + w + KH / 2 + .4, set ? 12 : 17, inkOn(TINT[o]), { w: 800 }); });
    if (t > LATE) text(c, 'x2', 91, 9, 9, COL[1], { w: 800 }); if (s.combo > 1) for (let i = 0; i < 5; i++) dot(c, 8 + i * 6, 8, 2, i < s.combo % 5 || s.combo % 5 === 0 ? COL[3] : D ? '#2F343D' : '#D3D7DD');
  }
  after(c, t) { const g = this.g; if (g.live() && t > .4 && t < 8 && !this.s.score) { const p = this.px(50, 15); text(c, 'Le signe t\'envoie sur le résultat', p.x, p.y, 17, T.ink, { w: 700, max: g.W - 30 }); } }
}
const big = (x, y, s, c, z) => `<text x="${x}" y="${y}" font-family="Lexend" font-weight="800" font-size="${z}" text-anchor="middle" fill="${C[c] ?? c}">${s}</text>`;
export const signe = stand({
  id: 'signe', name: 'Le bon signe', cat: 'calcul', secs: SECS, trio: true, aim: true, rule: 'Choisis le signe : il t\'envoie sur le nuage qui porte le résultat.',
  how: 'Un nombre, un trou, un nombre. Le signe que tu touches fait ressort et te lance sur le nuage du résultat. Plus un nuage rapporte, plus il s\'effrite vite, et certains portent un nombre que rien ne donne. Un signe qui ne mène nulle part, et c\'est l\'eau. Tous les huit étages, les signes viennent avec leur nombre : fois deux, moins quatre. Cinq sauts d\'affilée valent trois points de plus. Un nuage avec un éclair mélange les signes d\'un autre, et la fin compte double.',
  art: big(4.6, 21.5, '6', 'K', 11) + Q(8.6, 13, 7, 'Y', 2) + big(19.6, 21.5, '3', 'K', 11) + Q(8.4, 1.5, 7.2, 'B', 2),
  demo: booth(Signs, SignsView, { seed: 11, from: 2, secs: 9, top: 12, zoom: .74, left: -17 }),
}, Signs, SignsView);
export { Signs, step };
