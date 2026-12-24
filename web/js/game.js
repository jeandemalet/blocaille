import { T, COL, SLOT, colorOf, block, text, rrect, heart } from './core/theme.js';
import { Fx } from './core/fx.js';
import { sfx, note } from './core/audio.js';
import { buzz } from './core/haptic.js';
import { rng, mix, ease, clamp, inRect } from './core/util.js';
import { byId } from './modes/index.js';

/** Une manche à l'écran : bandeau, compte à rebours, terrain du mode, fin. */
export class Game {
  constructor(app, start) {
    this.app = app; this.start = start; this.cl = app.client; this.mode = byId(start.mode); this.fx = new Fx(); this.stage = app.stage; this.secs = start.secs;
    this.id = this.cl.id; this.ids = start.who; this.plays = this.ids.includes(this.id); this.others = this.ids.filter(i => i !== this.id); this.seed = start.seed; this.rng = rng(mix(start.seed, 500 + this.id));
    this.scores = Object.fromEntries(this.ids.map(i => [i, 0])); this.shown = { ...this.scores }; this.outs = []; this.mini = {}; this.mine = 0; this.lives = null; this.bump = 0; this.over = false; this.count = 9; this.turn = 0;
    this.names = Object.fromEntries((this.cl.room?.players ?? []).map(p => [p.id, p.name]));
    this.off = [this.cl.on('g', m => this.view.on?.(m.f, m.d)), this.cl.on('mini', m => { this.mini[m.f] = m.m; }), this.cl.on('sc', m => this.gotScores(m)), this.cl.on('over', m => this.end(m.wait))];
    this.layout(); this.view = this.mode.client(this); this.view.layout?.();
    app.stage.scene = this;
  }
  close() { this.off.forEach(f => f()); if (this.stage.scene === this) this.stage.scene = null; }
  // --- Pour les modes ---
  now() { return this.cl.now(); }
  t() { return (this.cl.now() - this.start.at) / 1000; }
  live() { return this.plays && !this.over && !this.outs.includes(this.id) && this.t() >= 0 && (!this.secs || this.t() < this.secs); }
  foes() { return this.others.filter(i => !this.outs.includes(i)); }
  /** Prochaine cible : chacun son tour. */
  foe() { const l = this.foes(); return l.length ? l[this.turn++ % l.length] : null; }
  #g(o) { if (this.plays) this.cl.send({ t: 'g', n: this.start.n, ...o }); }
  send(d) { this.#g({ d }); }
  to(id, d) { this.#g({ d, to: id }); }
  cast(d) { this.#g({ d, all: 1 }); }
  score(v) { if (v === this.mine) return; if (v > this.mine) this.bump = 1; this.mine = v; this.scores[this.id] = v; if (!this.st) this.st = setTimeout(() => { this.st = 0; this.#g({ s: this.mine }); }, 80); }
  gain(v, x, y, o) { if (v) this.fx.text(x, y, (v > 0 ? '+' : '\u2212') + Math.abs(v), { size: clamp(20 + Math.abs(v) / 6, 20, 46), ...o }); }
  snap(m) { this.snapped = m; if (!this.mt) this.mt = setTimeout(() => { this.mt = 0; this.#g({ m: this.snapped }); }, 130); }
  out() { if (this.outs.includes(this.id)) return; this.outs.push(this.id); this.#g({ s: this.mine, out: 1 }); buzz('fall'); sfx('lose', { vol: .7 }); this.fx.shake(16); }
  /** Où se trouve un adversaire dans le bandeau. */
  foeAt(id) { const n = this.others.length, r = this.W - 14 - (this.secs ? 62 : 0), w = n ? (r - 52) / n : 0; return { x: 52 + this.others.indexOf(id) * w + (n > 2 ? w / 2 : 22), y: this.top + 20 }; }
  sfx(n, o) { sfx(n, o); } note(k, o) { note(k, o); } buzz(k) { buzz(k); }
  color(id) { return colorOf(id); }
  name(id) { return this.names[id] ?? 'Joueur'; }
  // --- Serveur ---
  gotScores(m) {
    for (const i of this.ids) if (m.s[i] !== undefined && (i !== this.id || this.mode.referee)) { if (i === this.id && m.s[i] > this.mine) this.bump = 1; this.scores[i] = m.s[i]; if (i === this.id) this.mine = m.s[i]; }
    for (const i of m.o) if (!this.outs.includes(i)) { this.outs.push(i); if (i !== this.id) { this.app.quiet || sfx('hit', { rate: .8 }); this.view.lost?.(i); } else { buzz('fall'); sfx('lose', { vol: .7 }); this.fx.shake(16); } }
  }
  end(wait) { if (this.over) return; this.over = performance.now() + wait * 1000; this.view.cancel?.(); clearTimeout(this.st); this.#g({ s: this.mode.referee ? undefined : this.mine, fin: 1 }); if (!wait) { sfx('go', { rate: .75 }); buzz('heavy'); } }
  // --- Affichage ---
  layout() {
    const { W, H, safe } = this.stage; this.W = W; this.H = H;
    const n = this.others.length, mini = !!this.mode.mini; this.hudH = mini && n ? (n > 2 ? 68 : 50) : 40;
    const top = safe.t + 10; this.top = top; const y = top + this.hudH + 52;
    this.area = { x: 0, y, w: W, h: H - y - Math.max(safe.b, 12) }; this.view?.layout?.();
    this.quit = { x: 8, y: top - 2, w: 40, h: 40 };
  }
  down(p) { if (inRect(p, this.quit, 4)) { this.app.askQuit(); return; } if (this.live()) this.view.down?.(p); }
  move(p) { if (this.live()) this.view.move?.(p); }
  up(p) { if (this.live()) this.view.up?.(p); else this.view.cancel?.(); }
  cancel() { this.view.cancel?.(); }
  key(e) { if (this.live()) this.view.key?.(e); }
  frame(c, dt, now) {
    const t = this.t(), { W, H, area: A } = this; this.dt = dt;
    c.save(); this.fx.before(c, dt);
    if (this.outs.includes(this.id) && this.mode.mini) this.watch(c); else this.view.draw(c, dt, t);
    c.restore();
    this.hud(c, dt, t); this.fx.draw(c, dt, W);
    if (t < 0) {
      const k = Math.ceil(-t); if (k <= 3) {
        if (k !== this.count) { this.count = k; sfx('count', { rate: 1 }); buzz('click'); }
        const f = 1 - (-t - (k - 1)), z = ease.back(Math.min(1, f * 4)); c.globalAlpha = f > .75 ? (1 - f) * 4 : 1;
        const s = 118 * z, x = W / 2, y = A.y + A.h * .42; block(c, x - s / 2, y - s / 2, s, [0, 1, 3, 2][k]); text(c, String(k), x, y + 4 * z, 66 * z, k === 2 ? '#16181D' : '#fff', { w: 800 }); c.globalAlpha = 1;
      }
    } else if (this.count !== 0) { this.count = 0; sfx('go'); buzz('heavy'); this.view.begin?.(); }
    if (this.secs && t > this.secs - 10.02 && t < this.secs && !this.over) { const k = Math.ceil(this.secs - t); if (k !== this.beep) { this.beep = k; sfx('tick', { rate: k < 4 ? 1.5 : 1.1, vol: k < 4 ? 1 : .6 }); if (k < 4) buzz('click'); } }
    if (this.outs.includes(this.id) && !this.mode.rounds) this.banner(c, 'Éliminé', A.y + 16);
    else if (this.over && this.plays) this.banner(c, 'Terminé', A.y + A.h * .4);
    else if (!this.plays) this.banner(c, 'Tu joues à la prochaine', A.y + 16);
  }
  banner(c, s, y) { c.font = '800 24px Lexend, sans-serif'; const w = c.measureText(s).width + 44; c.fillStyle = T.ink; rrect(c, (this.W - w) / 2, y, w, 48, 12); c.fill(); text(c, s, this.W / 2, y + 25, 24, T.bg, { w: 800 }); }
  /** Petite grille d'un joueur. */
  grid(c, m, x, y, s) {
    const [w, h] = this.mode.mini, q = s / Math.max(w, h), ox = x + (s - q * w) / 2, oy = y + (s - q * h) / 2;
    c.fillStyle = T.cell; rrect(c, ox - 1.5, oy - 1.5, q * w + 3, q * h + 3, 4); c.fill(); if (!m) return;
    for (let i = 0; i < m.length; i++) { const v = +m[i]; if (v) { c.fillStyle = v === 9 ? T.ink : COL[v]; c.fillRect(ox + i % w * q + .4, oy + (i / w | 0) * q + .4, q - .8, q - .8); } }
  }
  watch(c) {
    const l = this.others, A = this.area, cols = l.length > 1 ? 2 : 1, rows = Math.ceil(l.length / cols), s = Math.min((A.w - 24 - 16 * (cols - 1)) / cols, (A.h - 90) / rows - 34);
    l.forEach((id, i) => { const x = A.x + (A.w - cols * s - (cols - 1) * 16) / 2 + i % cols * (s + 16), y = A.y + 84 + (i / cols | 0) * (s + 34); c.globalAlpha = this.outs.includes(id) ? .35 : 1; this.grid(c, this.mini[id], x, y, s); text(c, this.name(id), x + s / 2, y + s + 15, 14, T.ink); c.globalAlpha = 1; });
  }
  hud(c, dt, t) {
    const { W, top, others, hudH } = this, q = this.quit;
    c.strokeStyle = T.sub; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); const qx = q.x + 20, qy = top + 18; c.moveTo(qx - 6, qy - 6); c.lineTo(qx + 6, qy + 6); c.moveTo(qx + 6, qy - 6); c.lineTo(qx - 6, qy + 6); c.stroke();
    let right = W - 14;
    if (this.secs) { const left = clamp(Math.ceil(this.secs - Math.max(0, t)), 0, 999), hot = left <= 10; text(c, `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`, right, top + 19, 22, hot ? COL[1] : T.ink, { w: 700, al: 'right' }); right -= 62; }
    const x0 = 52, n = others.length, w = n ? (right - x0) / n : 0, mini = !!this.mode.mini;
    if (!this.mode.ownHud) others.forEach((id, i) => {
      const x = x0 + i * w, dead = this.outs.includes(id), on = this.cl.room?.players.find(p => p.id === id)?.on ?? false; c.globalAlpha = dead || !on ? .4 : 1;
      this.shown[id] += (this.scores[id] - this.shown[id]) * Math.min(1, dt * 12); const sc = Math.round(this.shown[id]);
      if (n > 2) {
        const s = mini ? 42 : 20, cx = x + w / 2; if (mini) this.grid(c, this.mini[id], cx - 21, top - 2, 42); else block(c, cx - 10, top - 2, 20, SLOT[id]);
        c.fillStyle = colorOf(id); if (mini) { rrect(c, cx - 21, top + 44, 42, 5, 2.5); c.fill(); } text(c, String(sc), cx, top + s + (mini ? 16 : 9), 14, T.ink, { w: 700, max: w - 4 });
      } else {
        const s = mini ? 46 : 30; if (mini) { this.grid(c, this.mini[id], x, top - 2, s); c.fillStyle = colorOf(id); rrect(c, x - 6, top - 2, 4, s, 2); c.fill(); } else block(c, x, top + 3, s, SLOT[id]);
        text(c, this.name(id), x + s + 8, top + (mini ? 13 : 9), 12, T.sub, { w: 500, al: 'left', max: w - s - 14 }); text(c, String(sc), x + s + 8, top + (mini ? 33 : 28), 19, T.ink, { w: 700, al: 'left', max: w - s - 14 });
      }
      c.globalAlpha = 1;
    });
    const y = top + hudH + 4;
    if (this.secs) { c.fillStyle = T.cell; rrect(c, 14, y, W - 28, 5, 2.5); c.fill(); const k = clamp(1 - Math.max(0, t) / this.secs, 0, 1); if (k > .005) { c.fillStyle = this.secs - t < 10 ? COL[1] : T.ink; rrect(c, 14, y, (W - 28) * k, 5, 2.5); c.fill(); } }
    if (this.plays && !this.mode.ownHud) {
      this.shown[this.id] += (this.mine - this.shown[this.id]) * Math.min(1, dt * 14); this.bump = Math.max(0, this.bump - dt * 4);
      const yy = y + 28, s = 24; block(c, 14, yy - s / 2, s, SLOT[this.id]);
      if (this.lives !== null) for (let i = 0; i < this.lives.max; i++) { c.globalAlpha = i < this.lives.n ? 1 : .22; c.fillStyle = COL[1]; heart(c, 58 + i * 27, yy, 11); c.globalAlpha = 1; }
      if (this.lives === null) text(c, String(Math.round(this.shown[this.id])), 46, yy + 1, 28 + this.bump * 6, T.ink, { w: 800, al: 'left' });
      if (this.side) text(c, this.side, W - 14, yy + 1, 15, T.sub, { w: 600, al: 'right' });
    }
  }
}
