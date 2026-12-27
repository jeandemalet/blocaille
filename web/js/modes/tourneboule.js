// Tourneboule : une boîte de blocs qu'on fait tourner. Tout retombe, et quatre pareils qui se touchent s'en vont.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, dot, text, rrect } from '../core/stand.js';
import { shade, block, SLOT } from '../core/theme.js';
import { ease, mix, rng, drawn } from '../core/util.js';
import { q as Q, l as L } from '../core/art.js';
import { rune } from './blocks.js';
import { Theatre } from './theatre.js';
import { Rush } from './coups.js';

const N = 7, S = 11.6, BX = 50 - N * S / 2, BY = 43, MID = BY + N * S / 2, STONE = 8, BOMB = 9, PRISM = 10, SPIN = .2, BOOM = .24, LATE = 15, SECS = 90, LOAD = .8, HUES = [1, 2, 3, 4, 5, 6];
const SHOW = { tour: ['Toutes les boîtes se retournent', 7], trois: ['Trois pareils suffisent', 1, 7], averse: ['Averse de blocs', 2], balai: ['Les pierres partent', 5] };
const at = (x, y) => y * N + x, side = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Un quart de tour : 1 vers la droite, -1 vers la gauche. */
const turned = (a, d) => { const o = Array(N * N).fill(0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[d > 0 ? at(N - 1 - y, x) : at(y, N - 1 - x)] = a[at(x, y)]; return o; };
/** Tout retombe. d : de combien de cases chacun est tombé. */
const settled = a => { const o = Array(N * N).fill(0), d = Array(N * N).fill(0); let max = 0; for (let x = 0; x < N; x++) { let to = N - 1; for (let y = N - 1; y >= 0; y--) { const v = a[at(x, y)]; if (!v) continue; o[at(x, to)] = v; d[at(x, to)] = to - y; max = Math.max(max, to - y); to--; } } return { a: o, d, max }; };
const groups = (a, min) => { const seen = new Set(), out = []; for (let i = 0; i < N * N; i++) { const c = a[i]; if (!c || c >= STONE || seen.has(i)) continue; const l = [i]; seen.add(i); for (let k = 0; k < l.length; k++) for (const [dx, dy] of side) { const x = l[k] % N + dx, y = (l[k] / N | 0) + dy, j = at(x, y); if (x < 0 || y < 0 || x >= N || y >= N || a[j] !== c || seen.has(j)) continue; seen.add(j); l.push(j); } if (l.length >= min) out.push(l); } return out; };
const near = (a, l) => [...new Set(l.flatMap(i => side.map(([dx, dy]) => [i % N + dx, (i / N | 0) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(e => at(...e))))].filter(j => a[j] === STONE);
const top = (a, x) => { let y = 0; while (y < N && !a[at(x, y)]) y++; return y; };
/** Ce que donnerait un coup, cascades comprises. */
const trial = (a, min) => { let v = 0, chain = 0, n = 0; for (; ;) { a = settled(a).a; const g = groups(a, min); if (!g.length) break; chain++; for (const l of g) { v += l.length * l.length / 4 * chain; n += l.length; for (const j of near(a, l)) a[j] = 0; } for (const l of g) for (const j of l) a[j] = 0; } let pairs = 0; for (let i = 0; i < N * N; i++) { if (!a[i] || a[i] >= STONE) continue; if (i % N < N - 1 && a[i] === a[i + 1]) pairs++; if (i + N < N * N && a[i] === a[i + N]) pairs++; } return { v, chain, pairs, a, n: a.filter(Boolean).length }; };

class Boule extends Play {
  constructor(seed) {
    super(seed, 7660); this.H = 150; this.seed = seed; this.th = new Theatre(seed, SHOW, { first: 15, gap: 15, n: 5, until: SECS - 9, salt: 7796 }); this.hues = this.r.shuffle([...HUES]); this.a = this.start(rng(mix(seed, 7661)), drawn(seed, 6, 1, 7662)[0]); this.face = 0; this.end = 0; this.then = null; this.d = null; this.chain = 0; this.todo = []; this.due = 0; this.rain = 7; this.seenX = 3; this.next = 1; this.cuts = 0; this.hand = this.deal(); this.after = this.deal(); this.came = 0; this.boom = null; const ok = this.hues.find(c => this.hope(this.a, c) > 0); if (ok) this.hand = ok; // le premier bloc a toujours où aller
  }
  /** Le fond de la boîte au départ : des bandes, un damier, une pyramide, deux tours, un nid ou du vrac. */
  start(r, k) { const h = this.hues; let a = Array(N * N).fill(0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = [y > 3 ? h[((x >> 1) + y) % 5] : 0, y > 3 ? h[((x + 1 >> 1) + (y >> 1) * 2) % 4] : 0, Math.abs(x - 3) < y - 2 ? h[(x + (y >> 1)) % 3] : 0, (x < 2 || x > 4) && y > 1 ? h[((y >> 1) + (x < 2 ? 0 : 2)) % 4] : 0, y > 4 || (x === 0 || x === 6) && y > 2 ? h[((x >> 1) + (y >> 1)) % 4] : 0, y > 3 && r() < .85 ? r.pick(h) : 0][k]; a[at(x, y)] = v; } a = settled(a).a; const full = [...a.keys()].filter(i => a[i]); for (const i of full) if (r() < .4) a[i] = r.pick(h); for (let i = 0; i < 60; i++) { const g = groups(a, 4); if (g.length) { for (const l of g) a[l[1]] = r.pick(h); continue; } if (Math.max(...h.map(c => this.hope(a, c)), ...this.spun(a)) <= 14) break; for (let k = 0; k < 3; k++) a[r.pick(full)] = r.pick(h); } return a; }
  /** Ce que donneraient un, deux ou trois quarts de tour d'entrée, dans les deux sens. */
  spun(a) { return [1, -1].flatMap(d => { let o = a; return [1, 2, 3].map(() => { const e = trial(turned(o, d), 4); o = e.a; return e.v; }); }); }
  /** Le mieux qu'un bloc de cette couleur puisse faire, où qu'on le lâche. */
  hope(o, c) { let v = 0; for (let x = 0; x < N; x++) { const y = top(o, x) - 1; if (y < 0) continue; const a = [...o]; a[at(x, y)] = c; v = Math.max(v, trial(a, 4).v); } return v; }
  deal() { const u = this.r(); this.cuts++; return this.cuts > 6 && u < .035 ? PRISM : this.cuts > 6 && u < .085 ? BOMB : this.r.pick(this.t < 30 ? this.hues.slice(0, 5) : this.hues); }
  get min() { return this.th.has('trois') ? 3 : 4; }
  get late() { return this.t > SECS - LATE ? 2 : 1; }
  get idle() { return !this.then && !this.out; }
  /** Le bloc suivant met un instant à venir se placer : taper vite ne sert à rien. */
  get ready() { return this.t > this.came + LOAD; }
  recv(k) { this.due = Math.min(6, this.due + k); }
  phase(d, f) { this.end = this.t + d; this.long = d; this.then = f; }
  /** Un geste arrive pendant que ça tombe : il attend son tour. */
  ask(e) { if (this.out) return; if (this.idle && !this.todo.length && (e[0] === 'turn' || this.ready)) this.act(e); else if (this.todo.length < 2) this.todo.push(e); }
  act([k, v]) { this.chain = 0; if (k === 'turn') { this.why = 'turn'; this.spin(v); this.ev.push(['sfx', 'swish', { vol: .45, rate: 1.1 }, 'click']); return; } this.why = 'drop'; if (top(this.a, v) === 0) { this.no = [v, this.t]; this.ev.push(['sfx', 'bad', { vol: .4 }, 'tick']); return; } const c = this.hand; this.hand = this.after; this.after = this.deal(); this.came = this.t; this.fall([[v, c]]); }
  spin(d) { this.a = turned(this.a, d); this.face += d; this.dir = d; this.turnAt = this.t; this.d = null; this.phase(SPIN, () => this.settle()); }
  /** Des blocs entrent par le haut : [colonne, couleur]. */
  fall(l) { const d = Array(N * N).fill(0); let max = 0, put = []; for (const [x, c] of l) { const y = top(this.a, x) - 1; if (y < 0) continue; const i = at(x, y); this.a[i] = c; d[i] = y + 2; max = Math.max(max, y + 2); put.push(i); } this.d = { d, t: this.t }; this.phase(this.lag(max), () => { this.ev.push(['sfx', 'drop', { vol: .35, rate: 1.2 }, 'tick']); const b = put.find(i => this.a[i] === BOMB || this.a[i] === PRISM); if (b !== undefined) this.blow(b); else this.check(); }); return put.length; }
  lag(m) { return m ? .07 + .075 * Math.sqrt(m) : .01; }
  settle() { const s = settled(this.a); this.a = s.a; this.d = { d: s.d, t: this.t }; this.phase(this.lag(s.max), () => { if (s.max > 1) this.ev.push(['sfx', 'drop', { vol: .4, rate: .9 }]); this.check(); }); }
  /** La bombe emporte ce qui l'entoure, le prisme toute la couleur sur laquelle il se pose. */
  blow(i) { const x = i % N, y = i / N | 0, p = this.a[i] === PRISM, l = [i]; let c = 0; if (p) { c = [[0, 1], [-1, 0], [1, 0]].map(([a, b]) => x + a >= 0 && x + a < N && y + b < N ? this.a[at(x + a, y + b)] : 0).find(v => v && v < STONE) ?? 0; if (c) this.a.forEach((v, j) => v === c && l.push(j)); } else for (let Y = y - 1; Y < y + 2; Y++) for (let X = x - 1; X < x + 2; X++) if (X >= 0 && Y >= 0 && X < N && Y < N && this.a[at(X, Y)] && at(X, Y) !== i) l.push(at(X, Y)); this.chain++; this.burst(l, p ? c || 3 : 1, Math.sqrt((l.length - 1) * 4)); this.ev.push(['sfx', p ? 'zap' : 'boom', { vol: .7 }, 'heavy'], ['shake', p ? 5 : 11]); }
  burst(l, c, v) { this.boom = { l: l.map(i => [i, this.a[i]]), t: this.t }; const [x, y] = this.mid(l), n = Math.round(v * v / 4) * this.chain * (this.why === 'turn' ? 2 : 1) * this.late; this.add(n, x, y); this.ev.push(['ring', c, x, y, 40 + l.length * 5]); for (const i of l) { if (this.a[i] !== PRISM && this.a[i] !== BOMB) this.ev.push(['burst', this.a[i], BX + (i % N + .5) * S, BY + ((i / N | 0) + .5) * S, 4, 200, 8]); this.a[i] = 0; } this.d = null; this.phase(BOOM, () => { this.boom = null; this.settle(); }); }
  mid(l) { return [BX + (l.reduce((s, i) => s + i % N, 0) / l.length + .5) * S, BY + (l.reduce((s, i) => s + (i / N | 0), 0) / l.length + .5) * S]; }
  check() {
    const g = groups(this.a, this.min); if (!g.length) { this.then = null; if (this.chain > 1 || this.big > 7) this.ev.push(['send', Math.min(5, this.chain + (this.big > 7 ? 1 : 0))]); this.big = 0; this.chain = 0; if (this.a.filter(Boolean).length > N * N - 3) this.spill(); return; }
    this.chain++; const l = g.flat(), st = near(this.a, l); this.big = (this.big ?? 0) + l.length; this.ev.push(['note', 2 + this.chain * 2 + Math.min(4, l.length - 4), .8]); const [x, y] = this.mid(l); if (this.chain > 1) this.ev.push(['say', `Cascade de ${this.chain}`, x, y - 13, 1], ['shake', 3 + this.chain * 2]); this.burst([...l, ...st], this.a[l[0]], l.length + st.length);
  }
  /** Trop plein : la moitié du haut part, et on souffle un instant. */
  spill() { const l = []; for (let x = 0; x < N; x++) for (let y = 0; y < 4; y++) if (this.a[at(x, y)]) { l.push([at(x, y), this.a[at(x, y)]]); this.a[at(x, y)] = 0; } this.boom = { l, t: this.t, fall: true }; this.todo = []; this.then = null; this.d = null; this.add(-8, 50, MID); this.ev.push(['say', 'Trop plein', 50, 36, 1]); this.hurt(1.8); }
  drama(e) { if (e === 'tour') this.flip = 2; if (e === 'averse') this.wet = 6; if (e === 'balai') { const l = []; this.a.forEach((v, i) => { if (v === STONE) { l.push([i, v]); this.a[i] = 0; } }); if (l.length) this.boom = { l, t: this.t, fall: true }; this.ev.push(['sfx', 'splash', {}, 'heavy']); if (this.idle) this.settle(); } }
  step(dt) {
    this.t += dt; const e = this.th.tick(this.t); if (e) this.drama(e); if (this.out) return; if (this.boom?.fall && this.t > this.boom.t + .6) this.boom = null; if (this.then) { if (this.t < this.end) return; const f = this.then; this.then = null; f(); return; }
    if (this.flip) { this.flip--; this.why = 'rain'; this.spin(1); this.ev.push(['sfx', 'swish', { rate: .8 }, 'heavy']); return; } const cols = n => this.r2().shuffle([...Array(N).keys()]).filter(x => top(this.a, x) > 0).slice(0, n); if (this.due) { const k = this.due; this.due = 0; this.why = 'rain'; const l = cols(k); if (l.length) { this.fall(l.map(x => [x, STONE])); this.flip = 1; this.tap = this.t; } else this.spill(); return; }
    if (this.wet || this.t > this.rain) { const n = this.wet ? Math.min(this.wet, 3) : this.t < 40 ? 1 : 2; if (this.wet) this.wet = Math.max(0, this.wet - 3); else this.rain = this.t + lerp(5.4, 3, clamp(this.t / 70, 0, 1)); this.why = 'rain'; const l = cols(n); if (l.length) this.fall(l.map(x => [x, this.r2().pick(this.t < 30 ? this.hues.slice(0, 5) : this.hues)])); else this.spill(); return; }
    if (this.todo.length && (this.todo[0][0] === 'turn' || this.ready)) this.act(this.todo.shift());
  }
  r2() { return this.rr ??= rng(mix(this.seed, 7663)); }
  /* ---------- Les gestes ---------- */
  col(x) { return clamp(Math.floor((x - BX) / S), 0, N - 1); }
  down(x, y) { if (y > 129) { if (x < 32) { this.ask(['turn', -1]); this.push = [-1, this.t]; return; } if (x > 68) { this.ask(['turn', 1]); this.push = [1, this.t]; return; } } this.f = { x, y }; this.seenX = this.col(x); this.held = true; }
  move(x, y) { const f = this.f; if (!f) return; const dx = x - f.x, dy = y - f.y; if (Math.abs(dx) > 13 && Math.abs(dx) > Math.abs(dy)) { this.ask(['turn', Math.sign(dx)]); this.push = [Math.sign(dx), this.t]; this.f = null; this.held = false; } }
  up(x, y, id, off) { const f = this.f; this.f = null; this.held = false; if (!f || off) return; this.ask(['drop', this.col(f.x)]); }
  auto() {
    if (this.t < this.next || !this.idle) return; this.next = this.t + lerp(2, .32, this.lv) * (.7 + this.rb() * .6); let best = null, v0 = -1e9; const see = (e, a, k) => { const o = trial(a, this.min), v = (o.v * k - this.lv * 5 * (o.v ? 1 : 0) * (o.n < 30 && this.t > 12 ? 1 : 0)) * 3 + o.pairs * .7 - Math.max(0, o.n - 28) * 1.5 - (e[0] === 'turn' && !o.v ? 5 : 0) + (this.lv > .45 && e[0] === 'drop' ? Math.max(...[1, -1].map(d => trial(turned(o.a, d), this.min).v)) * 6 * this.lv : 0) + this.rb() * lerp(42, 1.5, this.lv); if (v > v0) { v0 = v; best = e; } };
    for (const d of [1, -1]) see(['turn', d], turned(this.a, d), 2); if (this.ready) for (let x = 0; x < N; x++) { const y = top(this.a, x) - 1; if (y < 0) continue; const a = [...this.a]; a[at(x, y)] = this.hand === BOMB || this.hand === PRISM ? 0 : this.hand; see(['drop', x], a, 1); } if (best) { if (best[0] === 'drop') this.seenX = best[1]; this.act(best); }
  }
  look() { return [((this.face % 4) + 4) % 4, ...this.a]; }
}

class BouleView extends Stand {
  on(f, d) { super.on(f, d); if (d?.a) { const p = this.px(50, 34); this.g.fx.text(p.x, p.y, `${this.g.name(f)} fait tourner ta boîte`, { size: 19, dur: 1.4, color: this.g.color(f) }); } }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) this.s.ask(['turn', d]); else if (e.key === ' ' || e.key === 'ArrowDown') this.s.ask(['drop', this.s.seenX]); else if (e.key >= '1' && e.key <= '7') { this.s.seenX = e.key - 1; this.s.ask(['drop', e.key - 1]); } }
  /** Un bloc ; la bombe et le prisme sur leur case noire. */
  one(c, v, x, y, k = 1, a = 1) {
    if (k <= 0) return; if (v !== BOMB && v !== PRISM) return this.bl(c, x + .35, y + .35, S - .7, v, k, a); const u = this.u; if (v === BOMB) { c.save(); c.scale(1 / u, 1 / u); rune(c, 'feu', x * u, y * u, S * u, k, a); c.restore(); return; }
    this.bl(c, x + .35, y + .35, S - .7, BOMB, k, a); c.save(); c.globalAlpha *= a; [1, 3, 2, 5].forEach((h, i) => { const b = this.s.t * 2 + i * Math.PI / 2; dot(c, x + S / 2 + Math.cos(b) * S * .19 * k, y + S / 2 + Math.sin(b) * S * .19 * k, S * .13 * k, COL[h]); }); c.restore();
  }
  turner(c, x, d, s) { const on = s.push && s.push[0] === d && s.t - s.push[1] < .18, y = 139 + (on ? .8 : 0), col = T.ink; box(c, x - 13, y - 7.5, 26, 15, 5, on ? T.sub : T.cell); c.save(); c.translate(x, y); c.scale(d, 1); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.arc(0, .6, 4.1, Math.PI * .95, Math.PI * 1.86); c.stroke(); c.beginPath(); c.moveTo(6.2, -2.4); c.lineTo(4.4, 1.6); c.lineTo(1.5, -1.6); c.closePath(); c.fill(); c.restore(); }
  world(c, s, t) {
    t = s.t; const w = clamp((t - (s.turnAt ?? -9)) / SPIN, 0, 1), ang = w < 1 ? -(1 - ease.io(w)) * s.dir * Math.PI / 2 : 0, z = 1 / (Math.abs(Math.cos(ang)) + Math.abs(Math.sin(ang))), hue = COL[SLOT[this.g.id] ?? 1], W = N * S, col = s.held ? s.seenX : -1;
    if (col >= 0 && top(s.a, col) > 0) { c.fillStyle = T.cell; c.globalAlpha = .7; rrect(c, BX + col * S, 20, S, 20, 2); c.fill(); c.globalAlpha = 1; }
    c.save(); c.translate(50, MID); c.rotate(ang); c.scale(lerp(1, z, .85), lerp(1, z, .85)); c.save(); c.rotate(s.face * Math.PI / 2); box(c, -W / 2 - 3.4, -W / 2 - 3.4, W + 6.8, W + 6.8, 6, hue); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) dot(c, x * (W / 2 + .4), y * (W / 2 + .4), 1, shade(hue, -.35)); box(c, -8, -W / 2 - 5.6, 16, 4.4, 2, shade(hue, -.3)); c.restore(); box(c, -W / 2 - .6, -W / 2 - .6, W + 1.2, W + 1.2, 3, T.panel); c.translate(-50, -MID);
    for (let i = 0; i < N * N; i++) box(c, BX + i % N * S + .55, BY + (i / N | 0) * S + .55, S - 1.1, S - 1.1, 2, T.cell); if (col >= 0) { const y = top(s.a, col) - 1; c.globalAlpha = .35; if (y >= 0) this.one(c, s.hand, BX + col * S, BY + y * S, 1, .35); c.globalAlpha = 1; }
    const d = s.d; c.save(); c.beginPath(); c.rect(BX - 1, d ? 0 : BY - 1, W + 2, d ? BY + W + 1 : W + 2); c.clip(); s.a.forEach((v, i) => { if (!v) return; const x = BX + i % N * S, Y = BY + (i / N | 0) * S; let y = Y; if (d?.d[i]) { const h = d.d[i] * S, tt = t - d.t, g = 2 * h / (.075 * Math.sqrt(d.d[i]) + .05) ** 2, f = g * tt * tt / 2; y = f >= h ? Y - Math.max(0, Math.sin(clamp((Math.sqrt(2 * h / g) - tt) / -.09, 0, 1) * Math.PI)) * Math.min(1.4, h * .04) : Y - h + f; } this.one(c, v, x, y); }); c.restore();
    if (s.boom) { const u = clamp((t - s.boom.t) / (s.boom.fall ? .6 : BOOM), 0, 1); for (const [i, v] of s.boom.l) { const x = BX + i % N * S, y = BY + (i / N | 0) * S; if (s.boom.fall) { this.one(c, v, x + (i % 3 - 1) * u * 14, y - u * 16 + u * u * 90, 1, 1 - u); } else this.one(c, v, x, y, (1 + Math.sin(u * 5) * .2) * (1 - u * u), 1); } } c.restore();
    // le bloc en main, au-dessus de la colonne
    if (!s.out) { const k = clamp((t - s.came - LOAD + .25) / .25, 0, 1), x = s.held ? BX + s.seenX * S : 50 - S / 2; this.hx = lerp(this.hx ?? x, x, .3); this.one(c, s.hand, this.hx, 23 - (1 - ease.out(k)) * 8, ease.back(k)); } const no = s.no && t - s.no[1] < .3; if (no) { c.globalAlpha = 1 - (t - s.no[1]) / .3; c.fillStyle = COL[1]; rrect(c, BX + s.no[0] * S, BY, S, W, 2); c.fill(); c.globalAlpha = 1; }
    this.turner(c, 17, -1, s); this.turner(c, 83, 1, s); text(c, 'Après', 42, 139.6, 5, T.sub, { w: 700 }); c.save(); c.translate(52, 139 - 4); c.scale(.72, .72); this.one(c, s.after, 0, 0); c.restore();
  }
  after(c, t) { const { g, s } = this; this.rush ??= new Rush(g, g.secs, LATE); this.rush.look(t); const p = this.px(50, 0); this.rush.draw(c, this.px(90, 0).x, p.y + this.u * 27, 24); if (!s.th.draw(c, g, t, p.y + 6, p.x) && g.live() && t > .2 && t < 7) text(c, 'Touche pour lâcher, glisse pour tourner', p.x, p.y + 22, 16, T.ink, { w: 700, max: this.F.w - 20 }); }
}
export const tourneboule = stand({
  id: 'tourneboule', name: 'Tourneboule', secs: SECS, cat: 'blocs', trio: true, aim: true, rule: 'Lâche un bloc, ou tourne toute la boîte. Quatre pareils qui se touchent s\'en vont.',
  how: 'Touche une colonne pour y lâcher ton bloc. Glisse vers la droite ou la gauche pour tourner la boîte d\'un quart de tour : tout retombe. Ce qui part en tournant compte double, et chaque cascade multiplie. Une cascade fait aussi tourner la boîte d\'un autre et lui envoie des pierres, qui partent quand on fait disparaître leurs voisins. Le prisme emporte toute la couleur sur laquelle il se pose. Les quinze dernières secondes comptent double.',
  art: `<g transform="rotate(14 12 12)">` + `<rect x="4" y="4" width="16" height="16" rx="3" fill="#868C96"/>` + Q(6, 12.200, 5.600, 'R') + Q(12.400, 12.200, 5.600, 'Y') + Q(12.400, 6, 5.600, 'B') + `</g>` + L('M2 7A11 11 0 0 1 7.500 1.600M2 7L1.200 3.600M2 7L5.300 6.200', 'K', 1.700),
  peek(c, m, x, y, s) { const q = s / 7.8, X = x + (s - q * N) / 2, Y = y + (s - q * N) / 2; box(c, x, y, s, s, s * .08, T.sub); box(c, X, Y, q * N, q * N, 1.5, T.cell); if (m) for (let i = 0; i < N * N; i++) { const v = m[i + 2]; if (v) box(c, X + i % N * q + .3, Y + (i / N | 0) * q + .3, q - .6, q - .6, q * .15, v >= BOMB ? T.ink : COL[v]); } },
  demo: booth(Boule, BouleView, { seed: 11, from: 3, secs: 9, top: 20, zoom: .9, left: -5.500 }),
}, Boule, BouleView);
export { Boule };
