// La bombe à mots : trois lettres sur la bombe, un mot qui les contient, et elle passe au suivant. Celui qui la garde trop longtemps saute.
import { T, COL, SLOT, block, rrect, text, heart } from '../core/theme.js';
import { clamp, lerp, ease, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, dot } from '../core/mini.js';
import { o as O, l as L, q as Q } from '../core/art.js';
import { Clavier, typed } from '../core/clavier.js';
import * as lex from '../core/lexique.js';
import { sure, known } from './petitbac.js';

const EASY = 'RE LE TE IN ON AN DE RI ME RA AR OU AL ET CH RO CO LA QU TR CA PE MA TO SA PO BA BO GR PL OI AI SE ST PA FA VE NE'.split(' '), MID = 'QUE TER CHE MEN TRE BLE CON CHA PER TRI OUR RAN ARD TRA AIR VER ANC GUE LIS LAN ESS MER PAR MAN BOU PRE CAR RAT OUT PRO ROU GRA TON COU INT IEN CHI TUR SUR MAR EAU MON ANG TAG COL COR PLA FER RAC ONT ORT ALL BAR BER SAN ATT CHO SOU FOR TOU OUI PAT VEN CRI PIN TAR'.split(' '), HARD = 'ILL STE IST CTE QUI UIL IGN GNE UCH PHO SPE STR SCO OPH EMB AMP OMB NEU OEU YAG XPL QUA CLA FLE DRA TEL RUB VIL JOU ZON WAG KIL EXT NAG GLA PSY LOU VOL FUM ACC RHU YON'.split(' ');
const HEAD = 'RE DE PA CO MA BA CA SA PRE PRO CHA TRA CON PAR BOU CAR MAR POU SOU PE VI FA GA LA MO PI PLA GRA BO COU TOU VE ME DI SE'.split(' '), TAIL = 'ER TE RE GE ON EUR IER ENT OIR TTE IQUE EAU ARD ILLE NCE URE SE NE LE QUE IR ET IN AIS OT DE CHE AU TRE BLE OU'.split(' ');
/** La règle de chaque mèche : dedans, au début, à la fin, ou à la suite du mot d'avant. La première est toujours la plus simple. */
const plans = seed => sac(seed, ['a', 'z', 'c', ''], 4, 9), rule = (P, boom) => boom ? P[(boom - 1) % 4] : '', starts = m => m === 'a' || m === 'c';
const good = (m, syl, w) => starts(m) ? w.startsWith(syl) && w.length > syl.length : m === 'z' ? w.endsWith(syl) && w.length > syl.length : w.includes(syl), face = (m, syl) => starts(m) ? syl + '…' : m === 'z' ? '…' + syl : syl;
const find = (m, syl, r, max, used) => { if (!m) return sure(syl, r, used) ?? lex.containing(syl, r, max, used); const l = known().filter(w => good(m, syl, w) && !used.has(w) && lex.has(w)); return l.length ? l[Math.floor(r() * l.length)] : lex.edged(m === 'z' ? 'z' : 'a', syl, r, max, used); };
const ASK = { a: s => `Un mot qui commence par ${s}`, c: s => `Un mot qui commence par ${s}`, z: s => `Un mot qui finit par ${s}` }, NAMES = { a: 'Au début du mot', z: 'À la fin du mot', c: 'La dernière lettre lance le suivant', '': 'N\'importe où dans le mot' }, BACK = 8, HEAL = 10;
const REASON = { non: 'Pas dans le dictionnaire', dit: 'Déjà dit', sans: 'Il manque ' }, MAXI = 12;
/** Les vies : trois à peu de joueurs, deux au-delà. */
const LIVES = n => n > 3 ? 2 : 3;
export const bombemots = {
  id: 'bombemots', name: 'La bombe à mots', cat: 'culture', secs: 0, last: true, referee: true, rounds: true, ownHud: true, trio: true, wide: true, rule: 'Écris un mot qui contient les lettres de la bombe, et elle passe au suivant.',
  how: 'La bombe tourne, avec deux ou trois lettres dessus. Écris vite un mot où elles se suivent, dans cet ordre : elle saute chez le suivant avec d\'autres lettres. On ne sait jamais quand elle explose, seulement qu\'elle bat de plus en plus vite. Un mot ne sert qu\'une fois. Après chaque explosion la règle change : au début du mot, à la fin, ou à la suite du mot d\'avant. Un mot de huit lettres renvoie la bombe en arrière, un mot de dix rend une vie. Celui qui saute perd une vie, et le dernier debout gagne.',
  art: O(11, 14, 8, 'K') + L('M16.500 8L19 5.500', 'K', 2.6) + O(20.500, 4, 2.4, 'O') + Q(6.500, 10.800, 3.8, 'R', .8) + Q(11.500, 10.800, 3.8, 'Y', .8),
  server(s) {
    const n = s.ids.length, lives = Object.fromEntries(s.ids.map(i => [i, LIVES(n)])), order = s.rng.shuffle([...s.ids]), used = new Set(); let who = order[0], syl = '', turn = 0, end = 0, on = false, boom = 0, bag = [], going = false, pass = 0, m = '', tail = ''; const P = plans(s.seed);
    const deal = () => { if (m === 'c') return tail || s.rng.pick([...'ABCDEFGLMPRST']); const l = m === 'a' ? HEAD : m === 'z' ? TAIL : turn < n + 2 ? EASY : boom < 2 ? turn % 2 ? MID : EASY : boom < 5 ? MID : turn % 3 ? MID : HARD; let x; do x = s.rng.pick(l); while (bag.includes(x)); bag.push(x); if (bag.length > 12) bag.shift(); return x; }, after = (id, way = 1) => { const l = s.alive(); if (!l.length) return id; for (let i = 1; i <= n; i++) { const x = order[(order.indexOf(id) + (way > 0 ? i : n * 2 - i)) % n]; if (l.includes(x)) return x; } return id; };
    const give = id => { who = id; turn++; syl = deal(); s.all({ h: id, k: turn, s: syl, end, lives, m }); }, light = () => { if (!s.alive().length) return; if (!s.alive().includes(who)) who = after(who); on = true; pass = 0; m = rule(P, boom); tail = ''; const t = Math.max(s.now(), s.at); end = t + Math.max(6000, 11500 - boom * 700) * (.72 + s.rng() * .6); give(who); };
    return {
      init: () => { going = true; }, lost: id => { if (on && id === who && s.alive().length > 1) { end = Math.max(end, s.now() + 5000); give(after(id)); } },
      on(id, d) {
        if (!on || id !== who || d.k !== turn || typeof d.w !== 'string') return; const w = lex.plain(d.w).slice(0, MAXI); const no = !good(m, syl, w) ? 'sans' : used.has(w) ? 'dit' : !lex.has(w) ? 'non' : ''; if (no) return s.all({ no, p: id, k: turn, w });
        used.add(w); s.add(id, 1); tail = w.at(-1); const heal = w.length >= HEAL && lives[id] < LIVES(n) ? 1 : 0, back = w.length >= BACK && s.alive().length > 2 ? 1 : 0; lives[id] += heal; s.all({ ok: id, w, ...(heal ? { heal, lives } : {}), ...(back ? { back } : {}) }); end = Math.max(end, s.now() + Math.max(2300, 5600 - boom * 200 - pass++ * 420)); give(after(id, back ? -1 : 1));
      },
      tick() {
        if (going && lex.ready()) { going = false; light(); } if (!on || s.now() < end + 200) return; on = false; boom++; const x = who; lives[x]--; s.all({ x, lives, hint: find(m, syl, s.rng, 8, used), ...(s.alive().length > (lives[x] <= 0 ? 2 : 1) || n === 1 ? { nm: rule(P, boom) } : {}) }); who = after(x); if (lives[x] <= 0) s.out(x);
        if (s.alive().length > (n > 1 ? 1 : 0)) s.after(2, light);
      },
    };
  },
  client: g => new Ring(g),
  bot(b) {
    const used = new Set(); let k = 0, at = 1e15, w = '', i = 0, syl = '', m = ''; return {
      on(_, d) { if (d.ok !== undefined) used.add(d.w); if (d.x !== undefined) at = 1e15; if (d.h === undefined) return; at = 1e15; if (d.h !== b.id) return; k = d.k; syl = d.s; m = d.m; i = 0; const t = Math.max(b.now(), b.at); w = find(m, syl, b.rng, 6 + b.rng.int(3), used) || ''; const miss = b.rng() < lerp(.32, .05, b.level) * (syl.length > 2 ? 1.4 : .7); if (miss) w = w && lex.containing(syl[0], b.rng, 7); at = w ? t + lerp(2600, 900, b.level) * (.5 + b.rng()) * (syl.length > 2 ? 1.35 : 1) : 1e15; },
      tick() { if (b.now() < at) return; if (i < w.length) { b.cast({ y: w.slice(0, ++i) }); at = b.now() + lerp(260, 120, b.level) * (.6 + b.rng() * .8); return; } b.send({ k, w }); at = 1e15; if (!good(m, syl, w)) { const t = b.now(); w = find(m, syl, b.rng, 7, used) || ''; i = 0; if (w) at = t + lerp(2400, 900, b.level); } },
    };
  },
};
/** La bombe : des lettres dessus, une mèche qui crépite. */
export function bomb(c, x, y, r, word, now, hot = 0, k = 1) {
  c.save(); c.translate(x, y); c.scale(k, k); const dark = T.dark ? '#454D5A' : '#16181D'; c.strokeStyle = dark; c.lineCap = 'round'; c.lineWidth = r * .15; c.beginPath(); c.moveTo(r * .62, -r * .66); c.quadraticCurveTo(r * .95, -r * 1.35, r * 1.42, -r * 1.02); c.stroke(); c.save(); c.rotate(.74); c.fillStyle = dark; rrect(c, -r * .27, -r * 1.12, r * .54, r * .34, r * .08); c.fill(); c.restore();
  dot(c, 0, 0, r, hot > .5 ? COL[1] : dark); c.globalAlpha *= .16; dot(c, -r * .34, -r * .38, r * .3, '#fff'); c.globalAlpha /= .16; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + now / 90, q = r * (.2 + .16 * Math.abs(Math.sin(now / 47 + i * 2.1))); c.strokeStyle = i % 2 ? COL[3] : COL[7]; c.lineWidth = r * .09; c.beginPath(); c.moveTo(r * 1.42 + Math.cos(a) * r * .08, -r * 1.02 + Math.sin(a) * r * .08); c.lineTo(r * 1.42 + Math.cos(a) * q, -r * 1.02 + Math.sin(a) * q); c.stroke(); }
  if (word) text(c, word, 0, r * .05, r * [0, .9, .84, .66, .54, .46][word.length], '#fff', { w: 800 }); c.restore();
}
const TAU = Math.PI * 2;
class Ring {
  constructor(g) { this.g = g; this.h = null; this.lv = Object.fromEntries(g.ids.map(i => [i, LIVES(g.ids.length)])); this.max = LIVES(g.ids.length); this.k = new Clavier('Envoyer'); this.cur = ''; this.say = {}; this.used = new Set(); this.dead = null; this.tick_ = 0; this.no = null; }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  get mine() { return this.h === this.g.id && this.g.plays && !this.sent; }
  layout() { const g = this.g, A = g.area, land = this.land, K = this.k.place(A, land, .34), low = g.plays ? K : { x: A.x, y: A.y + A.h, w: A.w, h: 0 }; this.R = land ? { x: A.x, y: A.y, w: (g.plays ? K.x - A.x : A.w) - 8, h: A.h } : { x: A.x, y: A.y, w: A.w, h: (g.plays ? low.y - 66 : A.y + A.h) - A.y }; this.line = land ? { x: K.x, y: Math.max(A.y + 4, K.y - 66), w: K.w, h: 54 } : { x: K.x + 2, y: K.y - 62, w: K.w - 4, h: 54 }; }
  /** Les places autour de la bombe : la mienne en bas. */
  seat(id) { const g = this.g, { x, y, w, h } = this.R, n = g.ids.length, me = Math.max(0, g.ids.indexOf(g.id)), a = Math.PI / 2 + ((g.ids.indexOf(id) - me + n) % n) * TAU / n, s = this.size, rx = Math.min(w / 2 - s * .9 - 14, 215), ry = Math.min(h / 2 - s - 14, 190); return { x: x + w / 2 + Math.cos(a) * rx, y: y + h / 2 + Math.sin(a) * ry - 8 }; }
  get ray() { return Math.min(this.R.w, this.R.h) * .125 + 6; }
  get size() { return clamp(Math.min(this.R.w, this.R.h) * .15, 30, 52); }
  on(f, d) {
    const g = this.g, now = performance.now(); if (d.y !== undefined) { if (f === this.h) { this.say[f] = { w: String(d.y).slice(0, MAXI), t: now }; if (f !== g.id) g.sfx('tap', { vol: .16, rate: 1.3 }); } return; } if (f !== -1) return; if (d.lives) this.lv = d.lives;
    if (d.h !== undefined) { const from = this.h ?? this.last; Object.assign(this, { h: d.h, turn: d.k, syl: d.s, m: d.m ?? '', end: d.end, from: from ?? null, at: now, dead: null, cur: '', sent: false, no: null }); delete this.say[d.h]; this.last = d.h; if (d.h === g.id) { g.sfx('warn', { vol: .8 }); g.buzz('heavy'); } else g.sfx('swish', { vol: .35 }); }
    if (d.ok !== undefined) { this.used.add(d.w); const p = this.seat(d.ok); this.say[d.ok] = { w: d.w, t: now, ok: now }; g.fx.burst(p.x, p.y, SLOT[d.ok], 10, 240, 7); if (d.ok === g.id) { chord(3, 4, .7); g.buzz('click'); } else g.note(6, { vol: .4 }); if (d.heal) { g.fx.text(p.x, p.y - 34, '+1 vie', { size: 24, color: COL[1] }); g.sfx('win', { vol: .5 }); } else if (d.back) { g.fx.text(p.x, p.y - 34, 'Demi-tour', { size: 22 }); g.sfx('steal', { vol: .5 }); } }
    if (d.no) { if (d.p === g.id) { this.fail(d.no); this.sent = false; } else { this.say[d.p] = { w: d.w, t: now, bad: now }; g.sfx('bad', { vol: .3 }); } }
    if (d.x !== undefined) { const p = this.spot(now); this.dead = { id: d.x, t: now, x: p.x, y: p.y, hint: d.hint, syl: this.syl, nm: d.nm }; this.h = null; this.cur = ''; g.sfx('boom'); g.fx.shake(24); g.fx.burst(p.x, p.y, 1, 34, 460, 13); g.fx.burst(p.x, p.y, 3, 20, 360, 11); g.fx.ring(p.x, p.y, 170, 1); g.buzz(d.x === g.id ? 'fall' : 'click'); }
  }
  spot(now) { const { x, y, w, h } = this.R, C = { x: x + w / 2, y: y + h / 2 - 4 }, to = this.h ?? this.last; if (to == null) return C; const pull = id => { if (id == null) return C; const p = this.seat(id), D = Math.hypot(p.x - C.x, p.y - C.y), k = clamp((D - this.size * .75 - this.ray * 1.12) / D, 0, .3); return { x: lerp(C.x, p.x, k), y: lerp(C.y, p.y, k) }; }, a = pull(this.from), b = pull(to), k = ease.io(clamp((now - this.at) / 300, 0, 1)); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * 30 }; }
  fail(k) { const g = this.g; this.no = { t: performance.now(), s: k !== 'sans' ? REASON[k] : starts(this.m) ? `Il faut commencer par ${this.syl}` : this.m === 'z' ? `Il faut finir par ${this.syl}` : REASON[k] + this.syl }; g.sfx('bad', { vol: .5 }); g.buzz('twice'); this.wipe = true; }
  press(k) {
    const g = this.g; if (!k || !this.mine) return; this.k.mark(k); if (k === '>') { const w = this.cur; if (w.length < 2) return; if (!good(this.m, this.syl, w)) return this.fail('sans'); if (this.used.has(w)) return this.fail('dit'); if (lex.ready() && !lex.has(w)) return this.fail('non'); this.sent = true; g.send({ k: this.turn, w }); g.sfx('place', { vol: .6 }); g.buzz('click'); return; }
    if (k === '<') { this.cur = this.wipe ? '' : this.cur.slice(0, -1); g.sfx('tap', { vol: .4, rate: .8 }); } else { if (this.wipe) this.cur = ''; if (this.cur.length >= MAXI) return; this.cur += k; g.sfx('tap', { vol: .5 }); } this.wipe = false; g.buzz('tick'); g.cast({ y: this.cur });
  }
  down(p) { this.press(this.k.hit(p)); } key(e) { this.press(typed(e)); }
  /** Un mot, avec les lettres de la bombe en couleur. */
  word(c, w, x, y, size, ink, max) { c.font = `800 ${size}px Lexend, sans-serif`; let W = c.measureText(w).width; if (W > max) { size *= max / W; c.font = `800 ${size}px Lexend, sans-serif`; W = max; } const i = !this.syl ? -1 : starts(this.m) ? w.startsWith(this.syl) ? 0 : -1 : this.m === 'z' ? w.endsWith(this.syl) ? w.length - this.syl.length : -1 : w.indexOf(this.syl), X = x - W / 2; if (i < 0) { text(c, w, X, y, size, ink, { w: 800, al: 'left' }); return W; } let q = X; for (const [s, col] of [[w.slice(0, i), ink], [this.syl, COL[1]], [w.slice(i + this.syl.length), ink]]) if (s) { text(c, s, q, y, size, col, { w: 800, al: 'left' }); c.font = `800 ${size}px Lexend, sans-serif`; q += c.measureText(s).width; } return W; }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(), on = this.h !== null, left = on ? (this.end - g.now()) / 1000 : 9, heat = on ? clamp(1 - left / 9, 0, 1) : 0, s = this.size; if (!this.R) this.layout();
    if (on && g.live() && g.t() > 0) { this.beat = (this.beat ?? 0) + dt * lerp(1.4, 6.5, heat * heat); if (Math.floor(this.beat) !== this.tick_) { this.tick_ = Math.floor(this.beat); g.sfx('tick', { rate: 1 + heat * .5, vol: .35 + heat * .4 }); } }
    if (this.pilot && this.mine && g.live() && now > (this.pn ?? 0)) { this.pn = now + 170; if (this.pk !== this.turn) { this.pk = this.turn; this.want = find(this.m, this.syl, g.rng, 8, this.used) ?? ''; } if (this.want) this.press(this.cur.length < this.want.length ? this.want[this.cur.length] : '>'); }
    for (const id of g.ids) {
      const p = this.seat(id), out = g.outs.includes(id), lv = this.lv[id] ?? 0, turn = this.h === id, hurt = this.dead?.id === id ? clamp(1 - (now - this.dead.t) / 900, 0, 1) : 0, z = s * (turn ? 1.12 + Math.sin(now / 130) * .04 : 1), y = p.y - (turn ? Math.abs(Math.sin(now / 210)) * 5 : 0) + hurt * Math.sin(now / 18) * 4; c.globalAlpha = out ? .28 : 1; if (turn) box(c, p.x - z / 2 - 5, y - z / 2 - 5, z + 10, z + 10, z * .26, T.ink); block(c, p.x - z / 2, y - z / 2, z, hurt > .2 ? 9 : SLOT[id]);
      const over = p.y < this.R.y + this.R.h * .4, Y = over ? p.y - z / 2 - (turn ? 19 : 14) : p.y + z / 2 + (turn ? 19 : 15); text(c, id === g.id ? 'Toi' : g.name(id), p.x, Y, 13, T.ink, { w: 700, max: 96 }); if (!out) for (let i = 0; i < this.max; i++) { c.globalAlpha = i < lv ? 1 : .18; c.fillStyle = COL[1]; heart(c, p.x + (i - (this.max - 1) / 2) * 15, Y + (over ? -16 : 16), 6); } c.globalAlpha = 1;
    }
    if (on) { const p = this.spot(now), beat = 1 + Math.pow(Math.max(0, Math.cos((this.beat ?? 0) * TAU)), 6) * (.05 + heat * .1), blink = heat > .55 && (this.beat ?? 0) % 1 < .25 ? 1 : 0, r = this.ray; bomb(c, p.x + Math.sin(now / 21) * heat * 2.4, p.y, r, face(this.m, this.syl), now, blink, beat); }
    else if (this.dead) { const e = (now - this.dead.t) / 1000, { x, y, w, h } = this.R, k = ease.back(clamp((e - .35) / .3, 0, 1)); if (k > 0) { c.save(); c.translate(x + w / 2, y + h / 2 - 6); c.scale(k, k); text(c, this.dead.id === g.id ? 'Boum, c\'est toi' : `Boum, ${g.name(this.dead.id)}`, 0, this.dead.hint ? -14 : 0, 24, T.ink, { w: 800, max: w * .52 }); if (this.dead.hint) { const was = this.syl; this.syl = this.dead.syl; this.word(c, this.dead.hint, 0, 18, 20, T.sub, w * .5); this.syl = was; } if (this.dead.nm !== undefined && e > .9) { c.globalAlpha = clamp((e - .9) / .25, 0, 1); text(c, NAMES[this.dead.nm], 0, 50, 17, COL[this.dead.nm ? 1 : 8], { w: 700, max: w * .62 }); c.globalAlpha = 1; } c.restore(); } }
    for (const id of g.ids) { const e = this.say[id]; if (!e || !e.w || g.plays && this.h === id && !e.bad) continue; const live = this.h === id && !e.bad, age = now - (e.ok ?? e.bad ?? e.t), a = live && !e.ok ? 1 : clamp(2.2 - age / 700, 0, 1); if (a <= 0) continue; const p = this.seat(id), over = p.y < this.R.y + this.R.h * .4, y = over ? p.y + s / 2 + 20 : p.y - s / 2 - 22, pop = e.ok ? 1 + clamp(1 - age / 180, 0, 1) * .25 : 1; c.save(); c.globalAlpha = a; c.font = '800 17px Lexend, sans-serif'; const w = Math.min(132, c.measureText(e.w).width) + 20, x = clamp(p.x, this.R.x + w / 2 + 4, this.R.x + this.R.w - w / 2 - 4); c.translate(x, y); c.scale(pop, pop); box(c, -w / 2, -15, w, 30, 10, e.ok ? g.color(id) : e.bad ? COL[8] : T.panel); if (e.ok || e.bad) text(c, e.w, 0, 1, 17, e.ok && (SLOT[id] === 3 || SLOT[id] === 4) ? '#16181D' : '#fff', { w: 800, max: 132 }); else this.word(c, e.w, 0, 1, 17, T.ink, 132); c.restore(); }
    if (!g.plays) return; const me = this.h === g.id, l = this.line, bad = this.no && now - this.no.t < 1300 ? this.no : null, sh = bad ? Math.sin((now - bad.t) / 22) * 6 * clamp(1 - (now - bad.t) / 260, 0, 1) : 0, out = g.outs.includes(g.id), X = l.x + l.w / 2, Y = l.y + l.h / 2; if (!out) { box(c, l.x + sh, l.y, l.w, l.h, 14, me ? T.panel : T.cell); if (me) { c.strokeStyle = bad ? COL[1] : g.color(g.id); c.lineWidth = 3; rrect(c, l.x + 1.5 + sh, l.y + 1.5, l.w - 3, l.h - 3, 13); c.stroke(); } }
    if (out) text(c, 'Tu as sauté', X, Y, 20, T.sub, { w: 700 }); else if (!me) { const w = on && this.say[this.h]?.w; if (w) this.word(c, w, X, Y + 1, 23, T.sub, l.w - 40); else text(c, on ? `C'est à ${g.name(this.h)}` : '', X, Y, 18, T.sub, { w: 700, max: l.w - 20 }); } else if (!this.cur) text(c, (ASK[this.m] ?? (s => `À toi, avec ${s}`))(this.syl), X, Y, 21, T.ink, { w: 700, max: l.w - 20 }); else { c.globalAlpha = this.wipe ? .4 : 1; const w = this.word(c, this.cur, X + sh, Y + 1 - (bad ? 8 : 0), bad ? 20 : 27, T.ink, l.w - 40); c.globalAlpha = 1; if (bad) text(c, bad.s, X + sh, Y + 14, 14, COL[1], { w: 700 }); else if (now % 900 < 500) box(c, X + w / 2 + 4, Y - 14, 3, 28, 1.5, T.ink); }
    this.k.draw(c, { dim: this.mine ? 1 : .4, full: this.mine && good(this.m, this.syl, this.cur) && this.cur.length > 2 }); void t;
  }
}
bombemots.demo = [7.2, (c, t) => {
  const L4 = [[50, 88, 1, 'TOI'], [12, 50, 2], [50, 13, 3], [88, 50, 6]], W = [['CH', 'CHAT', 0], ['OU', 'ROUE', 1], ['TRA', 'TRAIN', 2]], i = Math.min(2, t / 2.4 | 0), u = t % 2.4, [syl, w, who] = W[i], a = L4[(who + 3) % 4], b = L4[who], k = ease.io(clamp(u / .3, 0, 1)), at = p => [lerp(50, p[0], .34), lerp(50, p[1], .34)], P = at(a), R = at(b), x = lerp(P[0], R[0], k), y = lerp(P[1], R[1], k) - Math.sin(k * Math.PI) * 7;
  for (const [j, p] of L4.entries()) { const z = j === who ? 17 : 14; if (j === who) box(c, p[0] - z / 2 - 1.6, p[1] - z / 2 - 1.6, z + 3.2, z + 3.2, 5, T.ink); block(c, p[0] - z / 2, p[1] - z / 2, z, p[2]); }
  bomb(c, x, y, 13, syl, t * 1000, 0, 1 + Math.pow(Math.max(0, Math.cos(t * 9)), 6) * .08); const n = clamp(Math.floor((u - .5) / .22), 0, w.length), s = w.slice(0, n), done = u > 1.75; if (n) { const Y = who === 0 ? 72 : who === 2 ? 29 : b[1] - 15, X = clamp(b[0], 19, 81), z = Math.max(15, n * 6.2 + 8); box(c, X - z / 2, Y - 5.5, z, 11, 3.6, done ? COL[b[2]] : T.panel); text(c, s, X, Y + .5, 7.6, done && b[2] !== 3 ? '#fff' : T.ink, { w: 800 }); }
}];
