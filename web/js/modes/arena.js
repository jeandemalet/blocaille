import { T, COL, SLOT, rrect, text } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { clamp, lerp } from '../core/util.js';
import { aide } from './aide.js';

// Ce que partagent les trois arènes : le pouce, les autres joueurs lissés, la caméra, la petite carte, les façons de jouer.
export const TAU = Math.PI * 2;
export const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const seat = (n, i, r) => { const a = Math.PI / 2 + i * TAU / n; return [Math.cos(a) * r, Math.sin(a) * r, a + Math.PI]; };
export const PAL = COL.map(h => h ? rgb(h) : [1, 1, 1]);

/** Trois façons de jouer chaque arène. */
const KINDS = [
  { key: '', label: 'Classique', secs: 90 },
  { key: 'dernier', label: 'Dernier debout', secs: 120, last: true, one: true },
  { key: 'turbo', label: 'Turbo', secs: 60, fast: 1.45 },
];
export function kinds(base, rules) {
  const l = KINDS.map((k, i) => ({ ...base, trio: true, id: base.id + (k.key && '-' + k.key), label: k.label, secs: k.secs, last: !!k.last, rule: rules[i] })); for (const [i, m] of l.entries()) { const k = { fast: 1, one: false, ...KINDS[i] }; m.server = s => base.server(s, k); m.client = g => base.client(g, k); m.bot = b => base.bot(b, k); } return l;
}
/** Rayon de l'arène au temps t : au dernier debout, elle rétrécit. */
export const radius = (k, R, t) => k.one ? lerp(R, clamp(R * .3, 6, 8), clamp((t - 12) / 80, 0, 1)) : R;

const ICON = {
  bolt(c, X, Y, s) { c.beginPath(); for (const [x, y] of [[.25, -1], [-.7, .15], [-.05, .15], [-.25, 1], [.7, -.15], [.05, -.15]]) c.lineTo(X + x * s, Y + y * s); c.fill(); },
  bomb(c, x, y, s) { c.beginPath(); c.arc(x - s * .1, y + s * .2, s * .78, 0, 7); c.fill(); c.lineWidth = s * .28; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * .4, y - s * .35); c.quadraticCurveTo(x + s * .6, y - s * .95, x + s, y - s * .8); c.stroke(); },
  shot(c, x, y, s) { c.lineWidth = s * .22; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, s * .68, 0, 7); c.stroke(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(x + a * s * .5, y + b * s * .5); c.lineTo(x + a * s * 1.08, y + b * s * 1.08); c.stroke(); } },
  jump(c, x, y, s) { c.lineWidth = s * .32; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s * .75, y - s * .1); c.lineTo(x, y - s * .85); c.lineTo(x + s * .75, y - s * .1); c.moveTo(x, y - s * .75); c.lineTo(x, y + s * .9); c.stroke(); },
  knife(c, x, y, s) { c.save(); c.translate(x, y); c.rotate(-Math.PI / 4); c.beginPath(); c.moveTo(-s * .16, -s * .3); c.lineTo(s * 1.02, -s * .3); c.quadraticCurveTo(s * .8, s * .3, s * .3, s * .3); c.lineTo(-s * .16, s * .3); c.closePath(); c.fill(); c.beginPath(); c.roundRect(-s * 1.02, -s * .2, s * .72, s * .4, s * .16); c.fill(); c.restore(); },
  loop(c, x, y, s) { c.lineWidth = s * .3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.arc(x, y, s * .72, 2.2, 7.6); c.stroke(); const X = x + Math.cos(7.6) * s * .72, Y = y + Math.sin(7.6) * s * .72; c.beginPath(); c.moveTo(X + s * .5, Y - s * .12); c.lineTo(X - s * .02, Y + s * .04); c.lineTo(X + s * .06, Y - s * .52); c.stroke(); },
  shear(c, x, y, s) { c.lineWidth = s * .24; c.lineCap = 'round'; for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * s * .48, y + s * .62, s * .3, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x + d * s * .32, y + s * .34); c.lineTo(x - d * s * .42, y - s * .95); c.stroke(); } },
  fang(c, x, y, s) { c.beginPath(); c.moveTo(x - s, y - s * .62); c.quadraticCurveTo(x, y - s * .2, x + s, y - s * .62); c.lineTo(x + s * .78, y + s * .85); c.lineTo(x + s * .32, y + s * .02); c.quadraticCurveTo(x, y + s * .14, x - s * .32, y + s * .02); c.lineTo(x - s * .78, y + s * .85); c.closePath(); c.fill(); },
  throw(c, x, y, s) { c.beginPath(); c.arc(x + s * .36, y - s * .1, s * .62, 0, 7); c.fill(); c.lineWidth = s * .24; c.lineCap = 'round'; for (const [a, b, d] of [[-.55, -1.05, -.5], [-.5, -1.2, 0], [-.55, -1.05, .5]]) { c.beginPath(); c.moveTo(x + a * s, y + (d - .1) * s); c.lineTo(x + b * s, y + (d - .1) * s); c.stroke(); } },
  grab(c, x, y, s) { c.beginPath(); c.arc(x, y - s * .42, s * .46, 0, 7); c.fill(); c.lineWidth = s * .3; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - s * .2, s * .98, .25, Math.PI - .25); c.stroke(); },
  claw(c, x, y, s) { c.lineWidth = s * .28; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y - s * 1.05); c.lineTo(x, y - s * .5); for (const d of [-1, 1]) { c.moveTo(x, y - s * .45); c.lineTo(x + d * s * .85, y + s * .1); c.lineTo(x + d * s * .4, y + s * .95); } c.stroke(); },
  hook(c, x, y, s) { c.lineWidth = s * .26; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s * .85, y + s * .85); c.lineTo(x + s * .5, y - s * .5); c.stroke(); c.beginPath(); c.moveTo(x + s, y - s); c.lineTo(x + s * .78, y + s * .12); c.lineTo(x - s * .12, y - s * .78); c.closePath(); c.fill(); },
  vial(c, x, y, s) { c.beginPath(); c.roundRect(x - s * .42, y - s * 1.02, s * .84, s * .26, s * .1); c.fill(); c.beginPath(); c.moveTo(x - s * .24, y - s * .66); c.lineTo(x + s * .24, y - s * .66); c.lineTo(x + s * .24, y - s * .2); c.lineTo(x + s * .82, y + s * .7); c.quadraticCurveTo(x + s * .9, y + s, x + s * .55, y + s); c.lineTo(x - s * .55, y + s); c.quadraticCurveTo(x - s * .9, y + s, x - s * .82, y + s * .7); c.lineTo(x - s * .24, y - s * .2); c.closePath(); c.fill(); },
  hat(c, x, y, s) { c.beginPath(); c.roundRect(x - s * 1.05, y + s * .3, s * 2.1, s * .32, s * .16); c.fill(); c.beginPath(); c.roundRect(x - s * .62, y - s * .75, s * 1.24, s * .9, [s * .3, s * .3, 0, 0]); c.fill(); },
  cut(c, x, y, s) { c.beginPath(); c.arc(x - s * .48, y + s * .3, s * .56, 0, 7); c.fill(); c.beginPath(); c.arc(x + s * .55, y - s * .42, s * .56, 0, 7); c.fill(); },
};
/** Pouce : la direction va du point touché vers le doigt. Un deuxième doigt, ou le bouton, accélère. */
export class Thumb {
  constructor(g, boost) { this.g = g; this.boost = boost; this.a = null; this.fast = false; }
  button() { const A = this.g.area; return { x: this.g.sl + 58, y: A.y + A.h - 58, r: 38 }; }
  /** Le bouton est à gauche : la main droite conduit, la gauche accélère. */
  down(p) { const b = this.button(); if (this.boost && (this.o || Math.hypot(p.x - b.x, p.y - b.y) < b.r + 16)) { this.fast = true; this.f = p.id; return; } if (!this.o) this.o = { id: p.id, x: p.x, y: p.y, X: p.x, Y: p.y }; }
  move(p) { const o = this.o; if (!o || o.id !== p.id) return; o.X = p.x; o.Y = p.y; const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy); if (d > 9) this.a = Math.atan2(dy, dx); if (d > 52) { o.x = p.x - dx / d * 52; o.y = p.y - dy / d * 52; } }
  up(p) { if (p.id === this.f) { this.fast = false; this.f = null; } if (this.o?.id === p.id) this.o = null; }
  get on() { return !!this.o || !!this.keyed; }
  off() { this.o = null; this.fast = false; this.f = null; }
  key(e) { const a = { ArrowRight: 0, ArrowDown: Math.PI / 2, ArrowLeft: Math.PI, ArrowUp: -Math.PI / 2 }[e.key]; if (a !== undefined) { this.a = a; this.keyed = true; } if (e.key === 'Escape') this.keyed = false; if (e.key === ' ' && this.boost) this.fast = !this.fast; }
  /** L'aide du début, sur une étiquette : elle se lit aussi sur une ville ou dans la nuit. */
  help(c, s) { const x = this.g.W / 2, A = this.g.area, y = A.y + Math.min(A.h * .8, A.h - 146); aide(c, s, x, y); }
  draw(c, ready = true) {
    if (this.o) { const o = this.o; c.globalAlpha = .16; c.fillStyle = T.ink; c.beginPath(); c.arc(o.x, o.y, 52, 0, 7); c.fill(); c.globalAlpha = .4; c.beginPath(); c.arc(o.X, o.Y, 22, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (this.a === null && !this.o && this.g.t() > .8 && this.g.live()) this.help(c, this.hint ?? 'Glisse ton pouce pour bouger');
    if (!this.boost || this.g?.plays === false) return; const b = this.button(), s = 15; c.globalAlpha = ready ? .95 : .4; c.fillStyle = this.fast ? COL[3] : T.panel; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); c.fillStyle = c.strokeStyle = this.fast ? '#16181D' : T.ink; ICON[this.icon ?? 'bolt'](c, b.x, b.y, s); c.globalAlpha = 1;
  }
}

export const LATE = 115, SEND = 70;
/** Un autre joueur : ses positions datées, relues avec un léger retard pour rester fluides. */
export class Ghost {
  constructor() { this.l = []; this.late = this.goal = LATE; this.worst = 0; this.clock = Ghost.clock; }
  /** Relu maintenant, avec juste le retard que demande la liaison : court quand elle est régulière, plus long quand les messages arrivent par paquets. */
  read(now) { this.late = lerp(this.late, this.goal, .04); return this.at(now - this.late); }
  add(t, x, z, a) { const lag = this.clock ? this.clock() - t : 0; this.worst = Math.max(lag, this.worst - .6); this.goal = clamp(this.worst + SEND + 14, 80, 330); const n = this.l.at(-1); if (n && t <= n[0]) return; this.l.push([t, x, z, a]); if (this.l.length > 24) this.l.shift(); }
  jump(t, x, z, a) { this.l = [[t, x, z, a]]; }
  at(t) { const l = this.l; if (!l.length) return null; if (t <= l[0][0]) return l[0]; for (let i = 1; i < l.length; i++) if (t < l[i][0]) { const p = l[i - 1], q = l[i], k = (t - p[0]) / (q[0] - p[0]); return [t, lerp(p[1], q[1], k), lerp(p[2], q[2], k), p[3] + turn(p[3], q[3]) * k]; } const q = l.at(-1), p = l.at(-2); if (!p) return q; const k = Math.min(.18, (t - q[0]) / 1000), d = (q[0] - p[0]) / 1000 || 1; return [t, q[1] + (q[1] - p[1]) / d * k, q[2] + (q[2] - p[2]) / d * k, q[3]]; }
}
/** Finesse de l'image 3D, trouvée une fois pour ce téléphone et gardée d'un jeu à l'autre. */
export const fine = { q: Math.min(2, globalThis.devicePixelRatio || 1), lag: .0167, feel(dt) { if (dt > 0) this.lag = lerp(this.lag, Math.min(dt, .034), .025); if (this.lag > .0188 && this.q > 1.01) { this.q = Math.max(1, this.q - .25); this.lag = .0167; } } };

/** Vue commune : scène, caméra qui suit, noms, petite carte. */
export class Arena {
  constructor(g, k, R, boost) { this.g = g; Ghost.clock = () => g.now(); this.k = k; this.R0 = this.R = R; this.sc = new Scene(); this.th = new Thumb(g, boost); this.cam = null; this.span = 11; this.tag = []; this.said = 0; this.bits = []; }
  /** Finesse : celle du téléphone, ou celle qu'impose une vignette. */
  get q() { return this.sharp ?? fine.q; } set q(v) { this.sharp = v; }
  down(p) { this.th.down(p); } move(p) { this.th.move(p); } up(p) { this.th.up(p); } key(e) { this.th.key(e); } cancel() { this.th.off(); }
  close() { this.sc.close(); }
  col(id) { return PAL[SLOT[id] ?? 8]; }
  tell(f) { const n = performance.now(); if (n - this.said < SEND) return; this.said = n; f(); }
  /** Prépare l'image : la caméra glisse vers (x, z), à une largeur de vue donnée. */
  shoot(x, z, span, dt, pitch = 1.02) {
    if (this.tight) span = this.tight; if (!this.demo) fine.feel(dt); // image allégée si le téléphone peine
    const { W, H } = this.g, k = this.cam ? Math.min(1, dt * 7) : 1; this.cam ??= { x, z }; this.cam.x = lerp(this.cam.x, x, k); this.cam.z = lerp(this.cam.z, z, k); this.span = lerp(this.span, span, Math.min(1, dt * 2.5)); const d = Math.max(this.span / (W / H), this.span) / .753; this.sc.view(this.cam.x, 0, this.cam.z - d * .02, d, pitch, W, H); this.near = d * 1.05; this.sc.clear(); this.tag = [];
    const G = this.sc.ground; G.R = this.R; G.a = rgb(T.dark ? '#262A31' : '#F7F8F9'); G.b = rgb(T.dark ? '#333944' : '#CFD4DB'); this.sc.put('rim', 0, -2.4, 0, this.R * 2, 2.4, this.R * 2, rgb(T.dark ? '#1A1D22' : '#B4BAC4'), { b: 0 });
  }
  /** Ce point du sol est-il à l'écran, à une marge près ? */
  seen(x, z, m = 0) { const v = this.sc.vp, w = v[3] * x + v[11] * z + v[15], e = m + 1.4; return w > -e && Math.abs(v[0] * x + v[8] * z + v[12]) < w + e * v[0] && Math.abs(v[1] * x + v[9] * z + v[13]) < w + e * 2.7; }
  name(id, x, y, z) { this.tag.push([id, x, y, z]); }
  /** Éclats en volume, qui retombent sur le sol. */
  boom(x, y, z, col, n = 14, v = 6, s = .34) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, k = v * (.3 + Math.random() * .8); this.bits.push({ x, y, z, u: Math.cos(a) * k, w: Math.sin(a) * k, v: 3 + Math.random() * v, s: s * (.5 + Math.random() * .8), c: Math.random() < .3 ? tint(col, .3) : col, r: Math.random() * TAU, o: (Math.random() - .5) * 12, l: 0, m: .7 + Math.random() * .6 }); } if (this.bits.length > 340) this.bits.splice(0, this.bits.length - 340); }
  shards(dt) {
    this.bits = this.bits.filter(b => (b.l += dt) < b.m);
    for (const b of this.bits) { b.v -= 22 * dt; b.x += b.u * dt; b.z += b.w * dt; b.y += b.v * dt; if (b.y < 0 && Math.hypot(b.x, b.z) < this.R) { b.y = 0; b.v *= -.42; b.u *= .7; b.w *= .7; } b.r += b.o * dt; const z = b.s * Math.min(1, (b.m - b.l) * 4); this.sc.put('box', b.x, b.y, b.z, z, z, z, b.c, { b: z * .16, q: tilt(Math.cos(b.r), Math.sin(b.r), b.r * 1.7) }); }
  }
  finish(c) {
    const g = this.g, A = g.area; if (this.demo) return this.sc.render(c, this.q); if (!this.sc.render(c, this.q)) { text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, A.y + A.h / 2, 18, T.ink, { max: g.W - 40 }); }
    this.veil?.(c); const best = g.ids.reduce((a, i) => (g.scores[i] ?? 0) > (g.scores[a] ?? 0) ? i : a, g.ids[0]); for (const [id, x, y, z] of this.tag) { const p = this.sc.spot(x, y, z), top = id === best && g.scores[id] > 0 && g.ids.length > 1; if (p.y < A.y || p.y > g.H || this.unlit?.(x, z)) continue; const s = id !== g.id ? g.name(id) : g.t() < 4 ? 'Toi' : ''; if (!s && !top) continue; c.font = '700 14px Lexend, sans-serif'; const w = c.measureText(s).width + (s ? 16 : 11) + (top ? 20 : 0); c.globalAlpha = .92; c.fillStyle = COL[SLOT[id]]; rrect(c, p.x - w / 2, p.y - 12, w, 23, 7); c.fill(); c.globalAlpha = 1; const ink = SLOT[id] === 3 || SLOT[id] === 4 ? '#16181D' : '#fff'; if (top) { const X = p.x - w / 2 + 8, Y = p.y - 6; c.fillStyle = ink; c.beginPath(); for (const [a, b] of [[0, 1], [4, 5], [7.5, 0], [11, 5], [15, 1], [13.500, 11], [1.500, 11]]) c.lineTo(X + a, Y + b); c.fill(); } text(c, s, p.x + (top ? 10 : 0), p.y + .5, 14, ink, { w: 700 }); }
    const y = A.y - (g.land ? 8 : 12), e = g.land ? 18 : 34, f = c.createLinearGradient(0, y, 0, y + e); f.addColorStop(0, T.bg); f.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, g.W + 40, y + 20.5); c.fillStyle = f; c.fillRect(-20, y, g.W + 40, e);
  }
  /** Petite carte en bas à droite. */
  map(c, dots, under) {
    const A = this.g.area, r = 40, x = this.g.W - this.g.sr - 14 - r, y = A.y + A.h - r - 6, k = r / this.R0; c.globalAlpha = .9; c.fillStyle = T.panel; c.beginPath(); c.arc(x, y, r + 4, 0, 7); c.fill(); c.globalAlpha = 1; under?.(x, y, r); c.strokeStyle = T.line; c.lineWidth = 2; c.beginPath(); c.arc(x, y, this.R * k, 0, 7); c.stroke();
    for (const [id, X, Z, s = 4] of dots) { c.fillStyle = T.bg; c.beginPath(); c.arc(x + X * k, y + Z * k, s + 1.6, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(x + X * k, y + Z * k, s, 0, 7); c.fill(); }
  }
  /** Bandeau d'attente après une chute. */
  back(c, by, at) { const g = this.g, n = Math.ceil((at - g.now()) / 1000); if (!g.live() || n < 1 || n > 9) return; const s = by != null && by !== g.id ? `${g.name(by)} t'a eu` : 'Raté', y = g.area.y + g.area.h * .3; c.font = '800 24px Lexend, sans-serif'; const w = Math.max(190, c.measureText(s).width + 48); c.fillStyle = T.ink; rrect(c, (g.W - w) / 2, y, w, 84, 16); c.fill(); text(c, s, g.W / 2, y + 30, 23, T.bg, { w: 800, max: g.W - 60 }); text(c, `Retour dans ${n}`, g.W / 2, y + 60, 15, T.bg, { w: 600 }); }
}
export { rgb, tint, tilt };
