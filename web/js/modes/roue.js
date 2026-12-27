// La roue : une phrase cachée pour tous. La roue dit ce que vaut une lettre, chacun en choisit une en secret, et qui croit savoir complète la phrase quand il veut.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { rng, sac, clamp, lerp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { box, line, dot } from '../core/mini.js';
import { PHRASES } from '../core/phrases.js';

const ROUNDS = 3, SPIN = 2300, PICK = 8, LONG = 18, TAU = Math.PI * 2, ROWS = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'], VOWEL = 'AEIOUY', INK = '#16181D';
/** Ce que porte chaque part : un nombre par lettre trouvée, un vol, ou un piège. */
const WHEEL = [2, 3, 1, 'vol', 2, 5, 1, 'piège', 3, 2], TONE = [2, 3, 5, 1, 6, 7, 2, 8, 5, 4], n = WHEEL.length;
const flat = s => s.replace(/œ/g, 'oe').replace(/Œ/g, 'OE').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), isL = l => l >= 'A' && l <= 'Z' && l.length === 1, only = p => [...p].filter(isL);
const deal = seed => sac(seed, PHRASES, ROUNDS).map(th => ({ th: th.name, p: flat(sac(seed, th.l, 1, 60 + PHRASES.indexOf(th))[0]) }));
const label = v => v === 'vol' ? 'Vol' : v === 'piège' ? '\u22123' : String(v);

export const roue = {
  id: 'roue', name: 'La roue', cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'La roue dit ce que vaut une lettre. Choisis-en une en secret, et complète la phrase dès que tu la devines.',
  how: 'Tout le monde cherche la même phrase. Après chaque tour de roue, choisis une lettre : elle rapporte autant de fois le nombre qu\'elle est dans la phrase. Une voyelle, ou une lettre choisie à plusieurs, ne rapporte qu\'un point par case. Le vol prend deux points au premier, et au piège une lettre absente en coûte trois. Tu devines la phrase ? Touche « Je sais » et tape les lettres qui manquent : plus il en reste, plus tu gagnes, mais une seule erreur t\'arrête. La dernière phrase compte double.',
  art: O(12, 12, 10, 'Y') + `<path d="M12 12L12 2A10 10 0 0 1 21.500 9ZM12 12L20 18A10 10 0 0 1 10 21.800ZM12 12L3 16.500A10 10 0 0 1 4 6Z" fill="${COL[1]}"/>` + O(12, 12, 3.4, 'W'),
  demo: [6.2, (c, t) => {
    const P = ['BON', 'APPETIT'], q = 12.6, at = { O: .3, I: .6, P: 3, T: 4.2 }; P.forEach((w, j) => [...w].forEach((l, i) => { const x = 50 - w.length * q / 2 + i * q, y = 6 + j * (q + 2.5), a = at[l] ?? 9, k = clamp((t - a - i * .08) / .25, 0, 1); c.save(); c.translate(x + q / 2, y + q / 2); c.scale(Math.max(.06, Math.abs(Math.cos(k * Math.PI))), 1); box(c, -q / 2 + .6, -q / 2 + .6, q - 1.2, q - 1.2, 2.4, k > .5 ? l === 'P' && t < 4.2 ? COL[2] : l === 'T' ? COL[1] : T.panel : T.cell); if (k > .5) text(c, l, 0, .5, 8.4, (l === 'P' && t < 4.2) || l === 'T' ? '#fff' : T.ink, { w: 800 }); c.restore(); }));
    const u = ease.out(clamp((t - .5) / 2, 0, 1)); wheel(c, 50, 67, 27, (1 - u) * -9 - 5.5 / n * TAU, t > 2.5 ? 5 : null);
  }],
  server(s) {
    const R = deal(s.seed), r = rng((s.seed ^ 0x70e1) >>> 0), busy = new Set(), out = new Set(); let k = -1, seen = new Set(), step = '', pick = {}, w = 0, at = 0, end = 0, full = 0, turn = 0, tok = 0; const live = () => s.alive(), word = () => only(R[k].p), left = () => word().filter(l => !seen.has(l)).length, mul = () => k === ROUNDS - 1 ? 2 : 1;
    const later = (sec, f) => { const t = tok; s.after(sec, () => { if (t === tok) f(); }); }, gain = (id, v) => { if (v) s.add(id, v < 0 ? -Math.min(-v, Math.max(0, s.score[id] ?? 0)) : v); };
    const next = () => { tok++; if (++k >= ROUNDS || !live().length) { step = ''; return s.end(.2); } seen = new Set(); busy.clear(); out.clear(); turn = 0; step = 'wait'; s.all({ p: k }); later(Math.max(0, (s.at - s.now()) / 1000) + 1.5, spin); };
    const spin = () => { step = 'pick'; pick = {}; full = 0; const was = w; do w = r.int(n); while (w === was || !turn && typeof WHEEL[w] !== 'number'); turn++; at = s.now(); end = at + SPIN + PICK * 1000; s.all({ w, at, end }); };
    const close = () => {
      step = 'show'; const all = word(), V = WHEEL[w], by = {}, g = {}, h = {}, fresh = []; for (const id of live()) if (pick[id] && !busy.has(id)) (by[pick[id]] ??= []).push(id);
      for (const l in by) { const c = all.filter(e => e === l).length, one = by[l].length === 1; if (c && !seen.has(l)) fresh.push(l); for (const id of by[l]) { let v = c ? one && !VOWEL.includes(l) && typeof V === 'number' ? c * V : c : V === 'piège' ? -3 : 0; if (c && one && V === 'vol') { const o = live().filter(i => i !== id).sort((a, b) => (s.score[b] ?? 0) - (s.score[a] ?? 0))[0], st = Math.min(2 * mul(), Math.max(0, s.score[o] ?? 0)); if (st) { h[o] = (h[o] ?? 0) + st; v += st / mul(); } } g[id] = [l, v * mul()]; } }
      let gift; if (!fresh.length) { const l = [...new Set(all)].filter(e => !seen.has(e)); if (l.length) fresh.push(gift = r.pick(l)); } for (const l of fresh) seen.add(l); out.clear(); const cells = all.filter(l => fresh.includes(l)).length, wait = .5 + cells * .13;
      s.all({ g, o: fresh, ...(gift ? { c: gift } : {}), ...(Object.keys(h).length ? { h } : {}) }); s.after(wait + .3, () => { for (const id in g) gain(+id, g[id][1]); for (const id in h) gain(+id, -h[id]); }); later(wait + 1.7, () => left() ? spin() : over(-1));
    };
    const over = (id, v = 0) => { tok++; step = 'over'; s.all({ ok: id, v }); if (v) s.after(1, () => s.add(id, v)); later(id < 0 ? 2.6 : 4.4, next); };
    return {
      init: next, lost(id) { delete pick[id]; busy.delete(id); },
      on(id, d) {
        if (d.k !== k || step !== 'pick' && step !== 'show') return;
        if (d.l !== undefined) { if (step !== 'pick' || busy.has(id) || !isL(String(d.l)) || seen.has(d.l) || s.now() > end + 300) return; const was = pick[id]; pick[id] = d.l; full = 0; if (!was) s.all({ d: id }); }
        else if (d.s === 1) { if (out.has(id) || busy.has(id)) return; busy.add(id); delete pick[id]; s.all({ b: id }); }
        else if (d.s === 0) { if (busy.delete(id)) { out.add(id); s.all({ f: id }); } }
        else if (typeof d.ok === 'string' && busy.has(id) && d.ok === word().join('')) over(id, clamp(left(), 3, 12) * mul());
      },
      tick() { if (step !== 'pick') return; const t = s.now(), l = live().filter(i => !busy.has(i)); if (!full && t > at + SPIN && l.every(i => pick[i]) && (l.length || t > at + SPIN + 2500)) full = t; if (t > end + 300 || full && t > full + 450) close(); },
    };
  },
  client: g => new Roue(g),
  bot(b) {
    const R = deal(b.seed), FREQ = 'ESARTINULODCPMVGFBHQJXYZKW'; let k = -1, seen = new Set(), jobs = [], sure = 1, going = false; const plan = (t, f) => { jobs.push([t, f]); jobs.sort((x, y) => x[0] - y[0]); }, word = () => only(R[k].p);
    return {
      on(_, d) {
        const t = Math.max(b.now(), b.at); if (d.p !== undefined) { k = d.p; seen = new Set(); jobs = []; going = false; sure = lerp(.92, .52, b.level) + (b.rng() - .5) * .24; }
        if (d.w !== undefined && !going) plan(d.at + SPIN + 500 + b.rng() * 4200, () => { if (going) return; const l = [...FREQ].filter(e => !seen.has(e)), good = l.filter(e => word().includes(e)), hot = typeof WHEEL[d.w] === 'number' ? good.filter(e => !VOWEL.includes(e)) : good, from = b.rng() < lerp(.45, .85, b.level) && good.length ? hot.length ? hot : good : l; b.send({ k, l: from[Math.min(from.length - 1, Math.floor(b.rng() ** 1.5 * Math.min(8, from.length)))] }); });
        if (d.f === b.id) going = false;
        if (d.o) { for (const l of d.o) seen.add(l); const W = word(), miss = W.filter(l => !seen.has(l)).length; if (!going && miss && 1 - miss / W.length > sure) plan(t + 1500 + b.rng() * 3500, () => { going = true; b.send({ k, s: 1 }); const no = b.rng() > lerp(.75, .97, b.level); plan(b.now() + 700 + miss * lerp(620, 330, b.level), () => { if (no) { going = false; sure += .12; b.send({ k, s: 0 }); } else b.send({ k, ok: W.join('') }); }); }); }
        if (d.ok !== undefined) { jobs = []; going = false; }
      },
      tick() { while (jobs[0] && b.now() > jobs[0][0]) jobs.shift()[1](); },
    };
  },
};
/** La roue, sa flèche en haut et, une fois arrêtée, ce qu'elle dit en son centre. */
function wheel(c, x, y, R, a, v) {
  const u = TAU / n; c.save(); c.translate(x, y); c.save(); c.rotate(a - Math.PI / 2); for (let i = 0; i < n; i++) { c.fillStyle = COL[TONE[i]]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, i * u, (i + 1) * u + .01); c.closePath(); c.fill(); c.save(); c.rotate((i + .5) * u); c.translate(R * .76, 0); c.rotate(Math.PI / 2); text(c, label(WHEEL[i]), 0, 0, R * (typeof WHEEL[i] === 'number' ? .25 : .19), [3, 4].includes(TONE[i]) ? INK : '#fff', { w: 800 }); c.restore(); } c.restore();
  dot(c, 0, 0, R * .47, T.bg); dot(c, 0, 0, R * .4, T.panel); if (v !== null) { const e = WHEEL[v]; text(c, typeof e === 'number' ? '×' + e : e === 'vol' ? 'Vol' : 'Piège', 0, R * .02, R * (e === 'piège' ? .21 : .3), T.ink, { w: 800, max: R * .74 }); }
  c.fillStyle = T.ink; c.strokeStyle = T.bg; c.lineWidth = R * .05; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -R * .8); c.lineTo(-R * .11, -R * 1.1); c.lineTo(R * .11, -R * 1.1); c.closePath(); c.stroke(); c.fill(); c.restore();
}
/** Répartit les mots en lignes de w cases au plus ; on coupe aussi après un trait d'union. */
const bits = p => p.split(/(?<=[ -])/), wrap = (p, w) => { const o = []; let a = ''; for (const m of bits(p)) { if (a && (a + m).trimEnd().length > w) { o.push(a.trimEnd()); a = m; } else a += m; } o.push(a); return o; };

class Roue {
  constructor(g) { this.g = g; this.R = deal(g.seed); this.k = -1; this.seen = new Map(); this.done = new Set(); this.busy = new Set(); this.shut = new Set(); this.hits = new Map(); this.angle = 0; }
  get side() { const A = this.g.area; return A.w > A.h * 1.1; }
  plan() {
    const A = this.g.area, W = this.side, kw = W ? Math.min(A.w * .47, 460) : Math.min(A.w - 10, 480), kh = W ? Math.min(A.h - 30, 210) : clamp(A.h * .3, 150, 204), kx = W ? A.x + A.w - kw - 6 : A.x + (A.w - kw) / 2, ky = W ? A.y + (A.h - kh) / 2 : A.y + A.h - kh - 4, h = kh / 3, z = kw / 10, keys = [];
    ROWS.forEach((l, j) => [...l].forEach((k, i) => keys.push({ k, x: kx + i * z + 2, y: ky + j * h + 2.5, w: z - 4, h: h - 5 }))); const know = { k: '>', x: kx + 6 * z + 6, y: ky + 2 * h + 2.5, w: z * 4 - 8, h: h - 5 };
    const x = A.x + 10, w = W ? A.w - kw - 30 : A.w - 20, y = A.y + 4, H = (W ? A.y + A.h - 6 : ky - 10) - y, bh = clamp(H * (W ? .42 : .38), 96, 190); return { keys, know, board: { x, y: y + 24, w, h: H - bh - 48 }, name: { x: x + w / 2, y: y + 12 }, bar: { x: x + w / 2 - Math.min(w, 300) / 2, y: y + H - bh - 14, w: Math.min(w, 300) }, band: { x, y: y + H - bh, w, h: bh } };
  }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now();
    if (d.p !== undefined) { this.k = d.p; const p = this.R[d.p].p; this.seq = only(p); this.typed = new Set(); this.seen.clear(); this.done.clear(); this.busy.clear(); this.shut.clear(); Object.assign(this, { born: now, w: null, mine: null, fill: null, got: null, res: null, end: 0, rung: 0 }); g.side = d.p === ROUNDS - 1 ? 'Compte double' : `${d.p + 1} sur ${ROUNDS}`; g.sfx('flag', { vol: .5 }); }
    if (d.w !== undefined) { this.from = this.angle % TAU; const to = -(d.w + .5) * TAU / n, turns = 4 * TAU; this.to = to - turns + (Math.floor((this.from - to) / TAU)) * TAU; Object.assign(this, { w: d.w, spun: d.at, end: d.end, mine: null, got: null, tock: null }); this.done.clear(); g.sfx('swish', { vol: .5 }); }
    if (d.d !== undefined) { this.done.add(d.d); if (d.d !== g.id) g.sfx('tap', { vol: .3 }); }
    if (d.b !== undefined) { this.busy.add(d.b); if (d.b !== g.id) { g.sfx('warn', { vol: .4 }); g.buzz('tick'); } }
    if (d.f !== undefined) { this.busy.delete(d.f); this.shut.add(d.f); if (d.f !== g.id) g.sfx('drop', { vol: .4 }); }
    if (d.o) { this.shut.clear(); this.got = { ...d, at: now }; this.end = 0; let i = 0; for (const l of d.o) { this.seen.set(l, now + 250 + i * 130); i += this.seq.filter(e => e === l).length; } const me = d.g[g.id]; if (d.h?.[g.id]) { g.fx.text(g.W / 2, g.area.y + 90, 'Volé !', { size: 34, color: COL[1] }); g.buzz('twice'); } else if (me && me[1] < 0) { g.sfx('bad'); g.buzz('twice'); } this.check(); }
    if (d.ok !== undefined) { this.res = { by: d.ok, v: d.v, at: now }; this.fill = null; this.end = 0; this.busy.clear(); if (d.ok === g.id) { chord(2, 8, .9); g.buzz('heavy'); } else g.sfx(d.ok < 0 ? 'pass' : 'done', { vol: .6 }); }
  }
  /** La première lettre qui manque encore. */
  get gap() { return this.seq.findIndex((l, i) => !this.seen.has(l) && !this.typed.has(i)); }
  get free() { const g = this.g; return g.plays && !g.outs.includes(g.id) && g.t() >= 0 && this.k >= 0 && this.w !== null && !this.res; }
  check() { if (this.fill && this.gap < 0 && !this.fill.sent) { this.fill.sent = true; this.g.send({ k: this.k, ok: this.seq.join('') }); } }
  fail() { const g = this.g; this.fill = null; this.typed.clear(); this.shut.add(g.id); g.send({ k: this.k, s: 0 }); g.sfx('bad'); g.buzz('twice'); g.fx.shake(9); }
  press(k) {
    const g = this.g; if (!this.free) return; this.hits.set(k, performance.now());
    if (k === '>') { if (this.fill) return this.fail(); if (this.shut.has(g.id) || this.gap < 0) return g.sfx('bad', { vol: .4 }); this.fill = { at: performance.now() }; this.mine = null; this.typed.clear(); g.send({ k: this.k, s: 1 }); g.sfx('flag'); g.buzz('heavy'); return; }
    if (this.fill) { const i = this.gap; if (i < 0) return; if (this.seq[i] !== k) return this.fail(); this.typed.add(i); g.sfx('pick', { rate: 1 + this.typed.size * .03 }); g.buzz('click'); return this.check(); }
    if (!this.end || this.got) return; if (this.seen.has(k)) return g.sfx('bad', { vol: .3 }); if (this.mine === k) return; this.mine = k; g.send({ k: this.k, l: k }); g.sfx('place', { vol: .6 }); g.buzz('click');
  }
  down(p) { const { keys, know } = this.plan(), b = inRect(p, know, 3) ? know : keys.find(b => inRect(p, b, 2)); if (b) this.press(b.k); }
  key(e) { const k = e.key === 'Enter' ? '>' : flat(e.key); if (k === '>' || isL(k)) this.press(k); }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(); if (this.k < 0) return; const Z = this.plan(), left = this.end ? (this.end - g.now()) / 1000 : 0;
    if (this.pilot && this.free) { const q = 1 - this.seq.filter(l => !this.seen.has(l)).length / this.seq.length; if (this.fill) { if (now - (this.auto ?? 0) > 450 && this.gap >= 0) { this.auto = now; this.press(this.seq[this.gap]); } } else if (q > .72 && !this.shut.has(g.id)) this.press('>'); else if (this.end && !this.mine && left < PICK - 2) { const l = [...'RSTLNMDPCEAIOUVGFBH'].find(e => !this.seen.has(e) && (this.k || this.seq.includes(e))); if (l) this.press(l); } }
    if (this.fill && !this.fill.sent && now - this.fill.at > LONG * 1000) this.fail();
    text(c, this.R[this.k].th, Z.name.x, Z.name.y, 17, T.sub, { w: 700 }); this.board(c, Z.board, now); if (this.end && !this.fill) { const { x, y, w } = Z.bar, k = clamp(left / (PICK + SPIN / 1000), 0, 1), sec = Math.ceil(left); box(c, x, y, w, 7, 3.5, T.cell); if (k > .02) box(c, x, y, Math.max(7, w * k), 7, 3.5, left < 3 ? COL[1] : T.ink); if (sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 4 && g.live() && !this.mine) g.sfx('tick', { vol: .5 }); } }
    else if (this.fill) { const { x, y, w } = Z.bar, k = clamp(1 - (now - this.fill.at) / LONG / 1000, 0, 1); box(c, x, y, w, 7, 3.5, T.cell); box(c, x, y, Math.max(7, w * k), 7, 3.5, g.color(g.id)); }
    this.band(c, Z.band, now); if (g.plays) this.pad(c, Z, now);
  }
  board(c, b, now) {
    const g = this.g, p = this.R[this.k].p; if (this.fit?.p !== p || this.fit.w !== b.w || this.fit.h !== b.h) { let m = null; for (let w = Math.max(...bits(p).map(e => e.trimEnd().length)); w < 19; w++) { const l = wrap(p, w), q = Math.min(b.w / Math.max(...l.map(e => e.length)), b.h / l.length / 1.16, 46); if (!m || q > m.q + .01) m = { q, l }; } this.fit = { p, w: b.w, h: b.h, ...m }; }
    const { q, l } = this.fit, H = q * 1.16, y0 = b.y + (b.h - H * l.length) / 2, gap = this.fill ? this.gap : -1, r = this.res, col = r && r.by >= 0 ? r.by : null, who = this.got ? Object.fromEntries(Object.entries(this.got.g).filter(([, e]) => this.got.o.includes(e[0])).map(([id, e]) => [e[0], +id])) : {}; let i = 0, flips = 0; const nth = {};
    l.forEach((s, j) => { const x0 = b.x + (b.w - s.length * q) / 2, y = y0 + j * H + H / 2; [...s].forEach((ch, m) => {
      const x = x0 + (m + .5) * q; if (ch === ' ') return; if (!isL(ch)) { text(c, ch, x, y, q * .7, T.ink, { w: 800 }); return; } const id = i++, o = nth[ch] = (nth[ch] ?? -1) + 1, at = this.seen.get(ch), typed = this.typed.has(id), born = ease.out(clamp((now - this.born - id * 14) / 220, 0, 1)); let k = at === undefined ? 0 : clamp((now - at - o * 130) / 260, 0, 1); if (r && at === undefined) k = clamp((now - r.at - id * 22) / 220, 0, 1); if (k > .5) flips++;
      const face = k > .5 || typed, hot = at !== undefined && now - at - o * 130 < 1500 && who[ch] !== undefined, win = r && col !== null && now - r.at > 250 + id * 22, own = win ? col : typed ? g.id : hot ? who[ch] : null, bg = !face ? id === gap ? T.panel : T.line : own !== null ? g.color(own) : T.panel, ink = own !== null ? onColor(own) : T.ink, hop = win ? Math.sin(clamp((now - r.at - 250 - id * 22) / 300, 0, 1) * Math.PI) * q * .16 : 0;
      c.save(); c.translate(x, y - hop); c.scale(Math.max(.05, Math.abs(Math.cos((typed ? 0 : k) * Math.PI))) * born, born); box(c, -q / 2 + 1.3, -H / 2 + 1.3, q - 2.6, H - 2.6, q * .17, bg); if (id === gap) { c.strokeStyle = g.color(g.id); c.lineWidth = 2.6 + Math.sin(now / 110) * .7; rrect(c, -q / 2 + 2.4, -H / 2 + 2.4, q - 4.8, H - 4.8, q * .15); c.stroke(); } if (face) text(c, ch, 0, q * .04, q * .66, ink, { w: 800 }); c.restore();
    }); }); if (flips > this.rung && !r) g.note(Math.min(14, 2 + flips - this.rung + (this.rung >> 1) % 5), { vol: .5 }); this.rung = flips;
  }
  /** La roue à gauche, les joueurs à droite : qui a choisi, qui complète, et ce que chacun vient de gagner. */
  band(c, b, now) {
    const g = this.g, R = Math.min(b.h * .44, b.w * .24), wx = b.x + R + 8, wy = b.y + b.h / 2 + R * .06, u = this.w === null ? 0 : clamp((g.now() - this.spun) / SPIN, 0, 1), a = this.w === null ? this.angle : lerp(this.from, this.to, 1 - (1 - u) ** 3.2); this.angle = a; const tk = Math.floor(a / TAU * n); if (u > 0 && u < 1 && tk !== this.tock) { this.tock = tk; g.sfx('tick', { vol: .28, rate: 1.2 }); } if (u >= 1 && this.said !== this.spun) { this.said = this.spun; const v = WHEEL[this.w]; g.sfx(typeof v === 'number' ? 'place' : 'warn', { vol: .6 }); g.buzz('click'); }
    wheel(c, wx, wy, R, a, u >= 1 ? this.w : null); const x0 = wx + R + 16, w = b.x + b.w - x0, ids = g.ids.filter(i => !g.outs.includes(i)), r = this.res;
    if (r) { const k = ease.back(clamp((now - r.at - 300) / 300, 0, 1)); c.save(); c.translate(x0 + w / 2, wy); c.scale(k, k); if (r.by >= 0) { block(c, -17, -42, 34, SLOT[r.by]); text(c, r.by === g.id ? 'Trouvé !' : g.name(r.by), 0, 14, 20, T.ink, { w: 800, max: w }); text(c, '+' + r.v, 0, 40, 24, T.ink, { w: 800 }); } else text(c, 'Tout est ouvert', 0, 0, 18, T.sub, { w: 700, max: w }); c.restore(); return; }
    const two = ids.length > 3 && (w > 215 || ids.length * 24 > b.h), C = two ? 2 : 1, N = Math.ceil(ids.length / C), h = Math.min(40, b.h / N), cw = w / C, y0 = wy - h * N / 2; ids.forEach((id, i) => {
      const x = x0 + (i / N | 0) * cw, y = y0 + (i % N + .5) * h, S = Math.min(24, h * .64), e = this.got?.g[id], ok = this.done.has(id), solve = this.busy.has(id), shut = this.shut.has(id); block(c, x, y - S / 2, S, SLOT[id], 1, shut ? .35 : 1); const X = x + S + 8;
      if (solve) { const f = now / 260; for (let j = 0; j < 3; j++) dot(c, X + 6 + j * 11, y - Math.max(0, Math.sin(f - j * .7)) * 5, 3.6, g.color(id)); } else if (e) { const [l, v] = e, z = Math.min(26, h * .7), k = ease.back(clamp((now - this.got.at - 60 * i) / 220, 0, 1)); c.save(); c.translate(X + z / 2, y); c.scale(k, k); box(c, -z / 2, -z / 2, z, z, z * .22, v > 0 ? T.panel : T.cell); text(c, l, 0, 1, z * .64, v > 0 ? T.ink : T.sub, { w: 800 }); c.restore(); if (v && now - this.got.at > 500) text(c, (v > 0 ? '+' : '\u2212') + Math.abs(v), X + z + 8, y + 1, Math.min(19, h * .5), v > 0 ? T.ink : COL[1], { w: 800, al: 'left' }); }
      else if (ok) line(c, T.ink, 3, [X + 1, y], [X + 7, y + 6], [X + 18, y - 6]); else if (shut) line(c, T.sub, 3, [X + 2, y], [X + 14, y]);
    });
  }
  pad(c, { keys, know }, now) {
    const g = this.g, live = this.free, fill = !!this.fill; for (const b of keys) { const used = this.seen.has(b.k), hit = now - (this.hits.get(b.k) ?? -1e6) < 110, on = this.mine === b.k && !fill, good = used && this.seq.includes(b.k); c.globalAlpha = used && !fill ? .28 : 1; const off = hit ? 2 : 0; box(c, b.x, b.y + off, b.w, b.h, 9, on ? g.color(g.id) : used && !fill ? T.cell : T.panel); text(c, b.k, b.x + b.w / 2, b.y + b.h / 2 + 1 + off, Math.min(22, b.w * .62), on ? onColor(g.id) : good && !fill ? T.ink : T.ink, { w: 700 }); c.globalAlpha = 1; }
    const no = this.shut.has(g.id), hit = now - (this.hits.get('>') ?? -1e6) < 110; c.globalAlpha = live && !no ? 1 : .4; box(c, know.x, know.y + (hit ? 2 : 0), know.w, know.h, 11, fill ? COL[1] : T.ink); text(c, fill ? 'Laisser' : no ? 'Raté' : 'Je sais', know.x + know.w / 2, know.y + know.h / 2 + 1 + (hit ? 2 : 0), Math.min(19, know.w * .17), fill ? '#fff' : T.bg, { w: 800 }); c.globalAlpha = 1;
  }
}
