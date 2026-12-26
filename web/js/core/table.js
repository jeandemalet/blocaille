// Un stand en trois dimensions, vu d'un point fixe : la table entière tient toujours dans la zone de jeu.
import { Stand, T, text, box } from './stand.js';
import { Scene, tint } from './gl.js';
import { fine } from '../modes/arena.js';

const TAU = Math.PI * 2;
/** Une vue à compléter : corners() rend les quatre coins à cadrer, decor(c, s, t, dt) pose la scène, over(c, s, t, dt) dessine par-dessus. */
export class Table extends Stand {
  init() { this.sc = new Scene(); this.sc.ground.mode = 3; this.bits = []; this.cam = null; }
  close() { this.sc.close(); }
  layout() { this.cam = null; const A = this.g.area; this.u = Math.min((A.w - 14) / 100, A.h / this.H); this.F = { x: A.x, y: A.y, w: A.w, h: A.h }; }
  get wideView() { const A = this.g.area; return A.w > A.h * 1.1; }
  frame() {
    const { g, sc } = this, { W } = g, A = g.area, hh = g.H, land = this.wideView, fov = this.fov ?? .5, pitch = this.pitch?.(land) ?? (land ? .86 : 1.02), key = [W, hh, A.x, A.y, A.w, A.h].join(); if (this.cam?.key !== key) {
      const P = this.corners(land), mid = i => (Math.min(...P.map(e => e[i])) + Math.max(...P.map(e => e[i]))) / 2, pad = this.demo ? 2 : 8; let X = mid(0), Z = mid(2), d = 24;
      for (let i = 0; i < 18; i++) { sc.view(X, 0, Z, d, pitch, W, hh, fov); const p = P.map(e => sc.spot(...e)), x0 = Math.min(...p.map(e => e.x)), x1 = Math.max(...p.map(e => e.x)), y0 = Math.min(...p.map(e => e.y)), y1 = Math.max(...p.map(e => e.y)), q = sc.spot(X + 1, 0, Z).x - sc.spot(X, 0, Z).x; X -= (A.x + A.w / 2 - (x0 + x1) / 2) / q; Z -= (A.y + A.h / 2 - (y0 + y1) / 2) / (q * Math.sin(pitch)); d *= Math.max((x1 - x0) / (A.w - pad * 2), (y1 - y0) / (A.h - pad * 1.5)); }
      this.cam = { key, X, Z, d, pitch, fov };
    } const k = this.cam; sc.view(k.X, 0, k.Z, k.d, k.pitch, W, hh, k.fov); sc.far = k.d * 4;
  }
  /** Un point du monde, sur la toile. */
  see(x, y, z) { return this.sc.vp ? this.sc.spot(x, y, z) : { x: this.g.W / 2, y: this.g.H / 2 }; }
  soon(k, ms) { const n = performance.now(); if (n - (this[k + 'At'] ?? 0) < ms) return false; this[k + 'At'] = n; return true; }
  spray(x, y, z, col, n, v = 4, size = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, k = v * (.3 + Math.random() * .8); this.bits.push({ x, y, z, u: Math.cos(a) * k, w: Math.sin(a) * k, v: 2 + Math.random() * v, t: 0, m: .45 + Math.random() * .4, s: (.12 + Math.random() * .16) * size, c: Math.random() < .35 ? tint(col, .4) : col }); } if (this.bits.length > 220) this.bits.splice(0, this.bits.length - 220); }
  crumbs(dt, floor = 0) { const { sc } = this; this.bits = this.bits.filter(b => { b.t += dt; if (b.t > b.m) return false; b.v -= 20 * dt; b.x += b.u * dt; b.y += b.v * dt; b.z += b.w * dt; if (b.y < floor) { b.y = floor; b.v *= -.4; } const z = b.s * Math.min(1, (b.m - b.t) * 5); sc.put('box', b.x, b.y, b.z, z, z, z, b.c, { b: z * .15, yaw: b.t * 9 }); return true; }); }
  draw(c, dt, t) {
    const { g, s } = this; if (g.live()) while (s.t < t) { if (this.pilot && !s.out) s.auto(1 / 120); s.step(1 / 120); } for (const e of s.ev.splice(0)) this.feel(e); g.score(Math.floor(s.score)); const n = performance.now(); if (n - (this.said ?? 0) > 230) { this.said = n; g.snap([this.H, ...s.look().map(v => Math.round(v))]); } if (!this.demo) fine.feel(dt); this.world(c, s, t, dt);
  }
  world(c, s, t, dt) {
    const { g, sc } = this, A = g.area; this.frame(); sc.clear(); this.decor(c, s, t, dt); if (!sc.render(c, this.q ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, g.H / 2, 18, T.ink, { max: g.W - 40 }); this.over?.(c, s, t, dt); if (this.demo) return;
    const y = A.y - (g.land ? 8 : 12), f = c.createLinearGradient(0, y, 0, y + 26); f.addColorStop(0, T.bg); f.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, g.W + 40, y + 20.5); c.fillStyle = f; c.fillRect(-20, y, g.W + 40, 26); if (s.out) { const k = Math.ceil(s.stun - s.t), x = A.x + A.w / 2, q = A.y + A.h / 2; box(c, x - 34, q - 34, 68, 68, 18, T.ink); text(c, String(k), x, q + 1, 34, T.bg, { w: 800 }); } this.top?.(c, s, t, dt);
  }
  /** Un doigt qui montre le geste, tant qu'on n'a pas joué. */
  hand(c, x, y) { c.globalAlpha = .85; c.fillStyle = T.panel; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); c.strokeStyle = T.ink; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; }
}
/** Vignette : un robot joue, la scène est cadrée dans la case. */
export const filmed = (Sim, View, { seed = 12, from = 8, secs = 7 } = {}) => { let v = null, was = 1e9; const none = () => { }; return [secs, (c, t) => { if (t < was) { v?.close(); const s = new Sim(seed); s.lv = .95; s.robot = true; v = new View({ id: 1, ids: [1], W: 100, H: 100, area: { x: 0, y: 0, w: 100, h: 100 }, live: () => false, t: () => s.t, fx: {}, sfx: none, buzz: none, note: none, gain: none }, s); v.demo = true; } was = t; const s = v.s; while (s.t < from + t) { if (!s.out) s.auto(1 / 60); s.step(1 / 60); } s.ev.length = 0; v.q = c.getTransform().a; v.world(c, s, s.t, .016); }]; };
