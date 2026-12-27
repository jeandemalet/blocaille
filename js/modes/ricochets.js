// Ricochets : le galet vole d'un bond à l'autre. On touche pile quand il frôle l'eau, de plus en plus vite.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, l as L } from '../core/art.js';

const H = 122, WY = 86, G = 270, LEFT = 27, EARLY = .17, WET = .12, PILE = .05, DOUBLE = 50, ZONES = ['anneaux', 'canards', 'nenuphars', 'rochers', 'houle', 'courant'], PAD = 0, ROCK = 1, DUCK = 2, HOOP = 3;
class Ricochets extends Play {
  constructor(seed) {
    super(seed, 7841); this.H = H; const { r } = this; this.E = []; this.Z = []; let bag = [];
    // La rivière : des tronçons mêlés, les mêmes pour tous
    for (let x = 130, n = 0; x < 9000; n++) { if (!bag.length) bag = r.shuffle([...ZONES]); const k = bag.pop(), len = r.range(150, 210), hard = Math.min(1, n / 10), put = (kind, m, w, h = 0) => { for (let i = 0; i < m; i++) this.E.push({ k: kind, x: x + (i + r.range(.25, .75)) * len / m, w, h: h && r.range(...h) }); }; if (k === 'anneaux') put(HOOP, 2, 0, [13, 24]); if (k === 'canards') put(DUCK, 3, 5); if (k === 'nenuphars') { put(PAD, 3, 9); put(HOOP, 1, 0, [20, 27]); } if (k === 'rochers') { put(ROCK, 2, 6 + hard * 2); put(DUCK, 1, 5); } if (k === 'houle' || k === 'courant') { this.Z.push({ k, a: x, b: x + len }); put(k === 'houle' ? DUCK : HOOP, 1, 5, k === 'houle' ? 0 : [10, 18]); } x += len + r.range(10, 40); }
    this.E.sort((a, b) => a.x - b.x); for (let i = 1; i < this.E.length; i++) { const a = this.E[i - 1], b = this.E[i]; if (b.x - a.x < 20) b.x = a.x + 20; } this.e0 = 0; this.x = 0; this.n = 0; this.wave = -9; this.lock = 0; this.tap = -9; this.rings = []; this.best = 0; this.throw(.35);
  }
  zone(k, x) { return this.Z.find(z => z.k === k && x > z.a && x < z.b); }
  /** La hauteur de l'eau : plate, ou en vagues dans la houle, ou quand un autre en envoie. */
  sea(x, t = this.t) { const z = this.zone('houle', x), far = z ? clamp(Math.min(x - z.a, z.b - x) / 18, 0, 1) * 5 : 0, w = t < this.wave ? clamp(Math.min(this.wave - t, t - this.wave + 7) * 2, 0, 1) * 5 : 0; return WY + (far + w) * Math.sin(x * .085 + t * 2.4); }
  /** Une pierre neuve part de la barque. */
  throw(wait) { this.s = 'wait'; this.at = this.t + wait; this.n = 0; this.y = WY - 16; this.vx = 0; this.vy = 0; this.plan(); }
  get speed() { return (60 + 3.4 * Math.min(14, this.n)) * (this.zone('courant', this.x) ? 1.35 : 1); }
  /** Un bond : sa durée raccourcit avec la série. k l'allonge ou l'écourte. */
  hop(k = 1) { const T1 = lerp(.82, .46, Math.min(1, this.n / 14)) * k; this.s = 'air'; this.vy = -G * T1 / 2; this.from = this.t; this.hung = false; this.plan(); }
  /** Là où le galet va retomber : pour le rond sur l'eau, et pour les robots. */
  plan() { if (this.s !== 'air') { this.next = null; return; } let { x, y, vy, t } = this; const v = this.speed; for (let i = 0; i < 200; i++) { t += .01; x += v * .01; vy += G * .01; y += vy * .01; if (vy > 0 && y >= this.sea(x, t) - 1.5) break; } this.next = [x, t, this.t]; }
  recv() { if (this.t > this.wave) this.ev.push(['say', 'Des vagues !', 50, 50, 1]); this.wave = this.t + 7; this.plan(); }
  down() { const { t } = this; if (this.out || this.s === 'wait') return; if (this.s === 'wet') return this.kick(this.hitT - t); if (t < this.lock) { this.lock = t + .22; return; } if (this.next && this.next[1] - t > EARLY) { this.lock = t + .22; this.ev.push(['sfx', 'tick', { vol: .3, rate: .7 }]); return; } this.tap = t; }
  /** Un rebond. d : l'avance du doigt sur l'eau ; négatif, en retard. */
  kick(d) {
    const { t } = this, pile = Math.abs(d) < PILE; this.n++; this.best = Math.max(this.best, this.n); const y = this.sea(this.x) - 1.5; this.y = y; this.rings.push([this.x, y + 2, t, pile]); this.gain((pile ? 2 : 1) + (this.n >= 20 ? 2 : this.n >= 10 ? 1 : 0)); this.ev.push(['note', Math.min(16, this.n), .8], ['sfx', pile ? 'pop' : 'tap', { vol: .5, rate: .9 + this.n * .03 }, pile ? 'click' : 'tick'], ['burst', 5, LEFT, y, pile ? 12 : 6, pile ? 260 : 170, 6]); this.tap = -9;
    if (this.n % 10 === 0) { this.gain(5, 14); this.ev.push(['say', `${this.n} rebonds`, 50, 50, 3], ['send', 1]); } this.hop(pile ? 1 : d > 0 ? .8 : 1.28);
  }
  gain(v, up = 8) { this.add(v * (this.t > DOUBLE ? 2 : 1), LEFT + 6, this.y - up); }
  step(dt) {
    const t = this.t += dt; this.rings = this.rings.filter(r => t - r[2] < .8); if (t > DOUBLE && !this.fin) { this.fin = true; this.ev.push(['say', 'Tout compte double', 50, 50, 1], ['sfx', 'go', { vol: .5 }]); } while (this.E[this.e0]?.x < this.x - 60) this.e0++;
    if (this.s === 'wait') { this.y = this.sea(this.x) - 16; if (t > this.at && t > 0) { this.ev.push(['sfx', 'swish', { vol: .5 }]); this.hop(1.05); } return; }
    if (this.s === 'sink') { this.x += 14 * dt; this.y += 26 * dt; if (t - this.hitT > .75) this.throw(.3); return; }
    if (this.s === 'wet') { this.x += this.speed * .45 * dt; this.y = this.sea(this.x) + 1 + (t - this.hitT) * 14; if (t - this.hitT > WET) { this.s = 'sink'; this.ev.push(['sfx', 'splash', { vol: .6 }, 'fall'], ['burst', 5, LEFT, WY, 16, 260, 8]); if (this.n > 5) this.ev.push(['say', `${this.n} rebonds`, 50, 40]); this.n = 0; } return; }
    const v = this.speed, x0 = this.x; this.x += v * dt; this.vy += G * dt; this.y += this.vy * dt; const y = this.y, sea = this.sea(this.x);
    for (let i = this.e0; i < this.E.length && this.E[i].x < this.x + 20; i++) {
      const e = this.E[i]; if (e.k === HOOP) { if (!e.got && x0 < e.x && this.x >= e.x && Math.abs(y - (WY - e.h)) < 7) { e.got = t; this.gain(3, 12); this.ev.push(['note', 12, .7], ['note', 14, .5], ['burst', 3, LEFT, y, 10, 240, 7]); } continue; } const d = Math.abs(this.x - e.x);
      if (e.k === DUCK) { if (!e.got && d < 6 && y > sea - 9) { e.got = t; this.gain(2, 12); this.ev.push(['sfx', 'place', { vol: .6, rate: 1.6 }, 'click'], ['burst', 3, LEFT, y, 8, 220, 7]); } continue; }
      if (e.k === ROCK && d < e.w && y > sea - 8 && this.vy > 0 | x0 < e.x - e.w + 1 && !e.toc) { e.toc = t; this.y = Math.min(y, sea - 9); this.n = this.n >> 1; this.ev.push(['sfx', 'hit', { vol: .7 }, 'twice'], ['shake', 5], ['say', 'Toc', LEFT + 4, y - 14]); this.hop(1.25); return; }
      if (e.k === PAD && d < e.w && y >= sea - 2.4 && this.vy > 0) { e.got = t; this.n++; this.y = sea - 2.5; this.gain(1); this.ev.push(['note', Math.min(16, this.n), .8], ['sfx', 'drop', { vol: .6, rate: 1.3 }, 'click']); this.tap = -9; this.hop(1.3); return; }
    }
    if (this.vy > 0 && y >= sea - 1.5) { this.hitT = t; if (t - this.tap <= EARLY + .02) this.kick(t - this.tap); else { this.s = 'wet'; } }
  }
  auto() { const { t, rb, lv, next } = this; if (this.s === 'wet') { if (!this.done && t - this.hitT >= -this.err) { this.done = true; this.down(); } return; } if (!next) return; if (this.mark !== next[2]) { this.mark = next[2]; const miss = rb() < .035 + (1 - lv) * .09; this.err = miss ? (rb() < .5 ? .3 : -.3) : (rb() + rb() - 1) * lerp(.15, .075, lv); this.done = false; } if (!this.done && this.err >= 0 && next[1] - t <= this.err) { this.done = true; this.down(); } }
  look() { const l = [LEFT, this.y, 5, 0]; for (let i = this.e0; i < this.E.length && this.E[i].x < this.x + 90; i++) { const e = this.E[i]; if (e.got && e.k !== PAD) continue; l.push(e.x - this.x + LEFT, e.k === HOOP ? WY - e.h : WY, e.k === HOOP ? 5 : 4, [4, 8, 3, 1][e.k]); } for (let x = 4; x < 100; x += 13) l.push(x, WY + 9, 7, 5); l.push(this.x - LEFT, -999, 0, 8); return l; }
}
class RicochetsView extends Stand {
  world(c, s, t) {
    const D = T.dark, cam = s.x - LEFT, X = x => x - cam, me = SLOT[this.g.id], deep = D ? '#1F4A5A' : '#7DB9CC', top = D ? '#2F6A7F' : '#A9D6E3'; for (const [v, y, k, w] of [[.1, 58, .55, 46], [.24, 70, .9, 34]]) { c.fillStyle = T.cell; c.globalAlpha = k; for (let i = -1; i < 7; i++) { const x = ((i * w - cam * v) % (w * 6) + w * 6) % (w * 6) - w; c.beginPath(); c.ellipse(x, WY + 6, w * .62, WY + 6 - y + (i * 5 + 12) % 9, 0, Math.PI, 0); c.fill(); } c.fillRect(-2, WY + 5.9, 104, 14); } c.globalAlpha = 1;
    // Les anneaux passent derrière le galet, puis devant
    const E = []; for (let i = s.e0; i < s.E.length && X(s.E[i].x) < 112; i++) if (X(s.E[i].x) > -14) E.push(s.E[i]); const ring = (e, side) => { const x = X(e.x), y = WY - e.h, k = e.got ? 1 + ease.out(clamp((s.t - e.got) / .3, 0, 1)) * .6 : 1; if (e.got && s.t - e.got > .3) return; c.globalAlpha = e.got ? 1 - (s.t - e.got) / .3 : 1; c.strokeStyle = side ? COL[3] : shade(COL[3], -.3); c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 3.6 * k, 8.4 * k, 0, side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); c.globalAlpha = 1; };
    for (const e of E) if (e.k === HOOP) ring(e, 0); for (const e of E) if (e.k === ROCK) { const x = X(e.x), y = s.sea(e.x), h = 10; c.fillStyle = D ? '#4C535F' : '#8B929E'; c.beginPath(); c.moveTo(x - e.w - 2, y + 9); c.lineTo(x - e.w, y - h * .5); c.lineTo(x - e.w * .35, y - h); c.lineTo(x + e.w * .5, y - h * .85); c.lineTo(x + e.w, y - h * .3); c.lineTo(x + e.w + 2, y + 9); c.fill(); c.fillStyle = D ? '#666E7B' : '#A7AEBA'; c.beginPath(); c.moveTo(x - e.w, y - h * .5); c.lineTo(x - e.w * .35, y - h); c.lineTo(x + e.w * .5, y - h * .85); c.lineTo(x + e.w * .1, y - h * .45); c.fill(); }
    // Les autres, en plus pâle
    for (const id of this.demo ? [] : this.g.others) { const m = this.g.mini?.[id]; if (!m || m.length < 9 || this.g.outs?.includes(id)) continue; const x = m[1] + m[m.length - 4], p = (this.far ??= {})[id] ??= [x, m[2]]; if (Math.abs(p[0] - x) > 90) p[0] = x; p[0] = lerp(p[0], x, .2); p[1] = lerp(p[1], m[2], .3); const q = X(p[0]); if (q > -6 && q < 106 && p[1] < H) this.bl(c, q - 3, p[1] - 3.500, 6, SLOT[id], 1, .4); }
    this.peb(c, s, me, 0);
    const wave = d => { c.beginPath(); c.moveTo(-2, H + 2); for (let x = -2; x <= 102; x += 4) c.lineTo(x, s.sea(x + cam) + d); c.lineTo(102, H + 2); c.fill(); }; c.fillStyle = top; wave(0); c.fillStyle = deep; wave(4.5); const w = D ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.4)'; for (let i = 0; i < 9; i++) { const x = ((i * 23 - cam) % 207 + 207) % 207 - 30, y = WY + 11 + i * 7 % 24; c.fillStyle = w; c.fillRect(x, y, 9 + i % 3 * 4, 1); }
    for (const z of s.Z) if (z.k === 'courant' && X(z.b) > 0 && X(z.a) < 100) for (let x = z.a + s.t * 60 % 16; x < z.b; x += 16) { const q = X(x); if (q > -5 && q < 105) line(c, '#fff', 1.5, [q - 2, WY + 8], [q + 2, WY + 11], [q - 2, WY + 14]); }
    for (const e of E) { const x = X(e.x), y = s.sea(e.x); if (e.k === PAD) { const k = e.got ? Math.max(0, 1 - (s.t - e.got) / .3) : 0, b = Math.sin(k * 6) * 2 * k; c.fillStyle = '#6E9022'; c.beginPath(); c.ellipse(x, y + 1.6 + b, e.w, 2.5, 0, 0, 7); c.fill(); c.fillStyle = '#8DB52B'; c.beginPath(); c.ellipse(x, y + .7 + b, e.w, 2.3, 0, .25, 6.03); c.lineTo(x, y + .7 + b); c.fill(); dot(c, x - e.w * .4, y - .6 + b, 1.8, COL[4]); } if (e.k === DUCK && !(e.got && s.t - e.got > .5)) { const q = e.got ? s.t - e.got : 0, b = Math.sin(s.t * 3 + e.x) * .6 - q * 60 + q * q * 90; c.save(); c.globalAlpha = 1 - q * 2; c.translate(x + q * 20, y + b); c.rotate(q * 9); box(c, -5, -4, 10, 5.5, 2.4, COL[3]); box(c, 1, -9.4, 6, 6, 2.6, COL[3]); box(c, 6.4, -6.8, 3, 1.9, .8, COL[7]); dot(c, 4.6, -7.2, .8, '#16181D'); line(c, shade(COL[3], -.2), 1, [-3.2, -2], [1, -1.6]); c.restore(); } }
    for (const e of E) if (e.k === HOOP) ring(e, 1); for (const [x, y, at, pile] of s.rings) { const k = (s.t - at) / .8; c.globalAlpha = 1 - k; c.strokeStyle = pile ? '#fff' : top; c.lineWidth = 1.1; c.beginPath(); c.ellipse(X(x), y + .6, 3 + k * 15, 1 + k * 3.6, 0, 0, 7); c.stroke(); } c.globalAlpha = 1;
    // Le rond se referme là où le galet va toucher l'eau
    if (s.next && s.s === 'air') { const [x, at] = s.next, u = clamp((at - s.t) / .5, 0, 1), y = s.sea(x, at), q = X(x), near = at - s.t < PILE; c.strokeStyle = near ? COL[1] : T.ink; c.lineWidth = 1.2; c.globalAlpha = .35 + .65 * (1 - u); c.beginPath(); c.ellipse(q, y, 4 + u * 13, 1.5 + u * 4.8, 0, 0, 7); c.stroke(); c.globalAlpha = .9; c.beginPath(); c.ellipse(q, y, 4, 1.5, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    this.peb(c, s, me, 1);
    if (s.n > 2 && !this.demo) text(c, String(s.n), 50, 23, 15 + Math.max(0, 1 - (s.t - (s.from ?? 0)) * 5) * 3, T.ink, { w: 800 }); if (s.t > DOUBLE && !this.demo) { box(c, 83, 4, 14, 9, 3, COL[1]); text(c, '×2', 90, 8.8, 5.6, '#fff', { w: 800 }); }
  }
  /** Le galet : dessous (0) s'il coule, dessus (1) sinon. En attente, il est au bout d'un bras de barque. */
  peb(c, s, me, over) {
    const low = s.s === 'sink' || s.s === 'wet'; if (over === (low ? 1 : 0) && s.s !== 'wait') return; if (s.s === 'wait') { if (!over) return; const y = s.sea(s.x); c.fillStyle = '#8A5A34'; c.beginPath(); c.moveTo(LEFT - 17, y - 5); c.lineTo(LEFT + 9, y - 5); c.lineTo(LEFT + 5, y + 3); c.lineTo(LEFT - 13, y + 3); c.fill(); box(c, LEFT - 18, y - 6.4, 28, 2.4, 1, '#B98A5E'); }
    const a = s.s === 'air' ? clamp(s.vy / 300, -.4, .4) : low ? .5 : 0; c.save(); c.translate(LEFT, s.y - (s.s === 'wait' ? 1 : 0)); c.rotate(a); if (low) c.globalAlpha = s.s === 'sink' ? Math.max(0, 1 - (s.t - s.hitT) / .75) : 1; c.scale(1.18, .78); this.bl(c, -5, -5, 10, me); eyes(c, 1.2, -.6, 1.9, 1, s.s === 'air' ? clamp(s.vy / 60, -1, 1) : 0, s.s === 'sink'); c.restore();
  }
  after(c, t) { if (t > 7 || this.s.best > 3 || !this.g.live()) return; text(c, 'Touche quand le galet frôle l\'eau', this.g.W / 2, this.F.y + 26, 17, T.ink, { w: 700, max: this.F.w - 16 }); }
}
export const ricochets = stand({
  id: 'ricochets', name: 'Ricochets', trio: true, aim: true, rule: 'Touche pile quand le galet frôle l\'eau. Il rebondit, de plus en plus vite.',
  how: 'Un point par rebond, deux si tu touches pile, et un de plus à partir du dixième de suite, deux à partir du vingtième. Un peu trop tôt, le bond est court ; un peu trop tard, il est long et haut. Un anneau vaut trois points, un canard deux. Sur un nénuphar, le galet rebondit tout seul. Un rocher casse la moitié de ta série. Dix rebonds de suite donnent cinq points et envoient des vagues chez un autre. Les dix dernières secondes, tout compte double.',
  art: L('M2 18.500C4 17 6 17 8 18.500S12 20 14 18.500S18 17 20 18.500S22.500 19.500 23 19', 'L', 2.4) + L('M3 15Q7 5 10.500 14.500', 'G', 1.4) + L('M10.500 14.500Q13 8.500 15.500 13', 'G', 1.4) + Q(14.5, 6.5, 6.5, 'R', 2.4), demo: booth(Ricochets, RicochetsView, { seed: 3, from: 3, top: 18, zoom: .98 }),
}, Ricochets, RicochetsView);
