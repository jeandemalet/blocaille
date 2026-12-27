import { T, COL, SLOT, colorOf, block, text, rrect, heart } from './core/theme.js';
import { Fx } from './core/fx.js';
import { sfx, note } from './core/audio.js';
import { buzz } from './core/haptic.js';
import { rng, mix, ease, clamp, inRect } from './core/util.js';
import { byId, say } from './modes/index.js';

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
  /** Prochaine cible : celle choisie au doigt dans le bandeau, sinon chacun son tour. */
  foe() { const l = this.foes(); if (l.includes(this.lock)) return this.lock; return l.length ? l[this.turn++ % l.length] : null; }
  #g(o) { if (this.plays) this.cl.send({ t: 'g', n: this.start.n, ...o }); }
  send(d) { this.#g({ d }); }
  to(id, d) { this.#g({ d, to: id }); }
  cast(d) { this.#g({ d, all: 1 }); }
  score(v) { if (v === this.mine) return; if (v > this.mine) this.bump = 1; this.mine = v; this.scores[this.id] = v; if (!this.st) this.st = setTimeout(() => { this.st = 0; this.#g({ s: this.mine }); }, 80); }
  gain(v, x, y, o) { if (v) this.fx.text(x, y, (v > 0 ? '+' : '\u2212') + Math.abs(v), { size: clamp(20 + Math.abs(v) / 6, 20, 46), ...o }); }
  /** L'image de ma partie pour les autres ; la même deux fois de suite ne part qu'une fois toutes les deux secondes. */
  snap(m) { this.snapped = m; if (!this.mt) this.mt = setTimeout(() => { this.mt = 0; const k = JSON.stringify(this.snapped), n = performance.now(); if (k === this.snapK && n - this.snapT < 2000) return; this.snapK = k; this.snapT = n; this.#g({ m: this.snapped }); }, 130); }
  out() { if (this.outs.includes(this.id)) return; this.outs.push(this.id); this.#g({ s: this.mine, out: 1 }); buzz('fall'); sfx('lose', { vol: .7 }); this.fx.shake(16); }
  /** Où se trouve un adversaire dans le bandeau. */
  foeAt(id) { const e = this.seat(this.others.indexOf(id)), s = this.mode.mini ? this.ms : 30; return { x: e.x + (!this.bar && this.others.length > 2 ? e.w / 2 : s / 2) - this.ox, y: e.y + s / 2 }; }
  /** Place d'un adversaire dans le bandeau : côte à côte en haut, ou l'un sous l'autre dans la colonne. */
  seat(i) { if (this.bar) return { x: this.bar.x + 8, y: this.ry + i * this.pitch, w: this.bar.w - 8 }; const w = (this.x1 - this.x0) / Math.max(1, this.others.length); return { x: this.x0 + i * w, y: this.top, w }; }
  sfx(n, o) { sfx(n, o); } note(k, o) { note(k, o); } buzz(k) { buzz(k); }
  color(id) { return colorOf(id); }
  name(id) { return this.names[id] ?? 'Joueur'; }
  // --- Serveur ---
  gotScores(m) {
    for (const i of this.ids) if (m.s[i] !== undefined && (i !== this.id || this.mode.referee)) { if (i === this.id && m.s[i] > this.mine) this.bump = 1; this.scores[i] = m.s[i]; if (i === this.id) this.mine = m.s[i]; }
    // un score marqué pendant une coupure : l'hôte ne l'a pas eu, il repart
    if (!this.mode.referee && this.plays) { this.heard = m.s[this.id]; if (this.heard !== undefined && this.heard !== this.mine && !this.rt) this.rt = setTimeout(() => { this.rt = 0; if (this.heard !== this.mine && !this.over && !this.outs.includes(this.id)) this.#g({ s: this.mine }); }, 700); }
    for (const i of m.o) if (!this.outs.includes(i)) { this.outs.push(i); if (i !== this.id) { this.app.quiet || sfx('hit', { rate: .8 }); this.view.lost?.(i); } else { buzz('fall'); sfx('lose', { vol: .7 }); this.fx.shake(16); } }
  }
  end(wait) { if (this.over) return; this.over = performance.now() + wait * 1000; this.view.cancel?.(); clearTimeout(this.st); clearTimeout(this.rt); this.#g({ s: this.mode.referee ? undefined : this.mine, fin: 1 }); if (!wait) { sfx('go', { rate: .75 }); buzz('heavy'); } }
  // --- Affichage ---
  layout() {
    const { W, H, safe } = this.stage, n = this.others.length, mini = !!this.mode.mini, land = W > H * 1.12, low = Math.max(safe.b, land ? 8 : 12), clock = this.secs ? 62 : 0, top = safe.t + (land ? 8 : 10);
    Object.assign(this, { FW: W, W, H, top, land, sl: safe.l, sr: safe.r, ox: 0, bar: null, x0: safe.l + 52, x1: W - safe.r - 14 - clock, quit: { x: safe.l + 8, y: top - 2, w: 40, h: 40 } });
    if (land && !this.mode.arena) {
      const w = this.mode.ownHud ? 42 : clamp(W * .24, 172, 264); this.bar = { x: safe.l + 14, w }; this.ox = this.bar.x + w + 10; this.W = W - this.ox - safe.r; this.area = { x: 0, y: top, w: this.W, h: H - top - low };
      this.ry = top + 116; this.pitch = Math.min((H - low - this.ry) / Math.max(1, n), mini ? 116 : 46); this.ms = Math.round(clamp(this.pitch - 12, 24, Math.min(w * .46, 100))); this.hudH = 0;
    } else {
      this.ms = Math.round(clamp(n > 2 ? (this.x1 - this.x0) / n - 8 : 72, 42, H < 700 ? 46 : 72)); this.hudH = land ? 32 : mini && n ? this.ms + (n > 2 ? 26 : 6) : 40; if (land) this.x0 += 150;
      const y = top + this.hudH + (land ? 14 : 52); this.area = { x: 0, y, w: W, h: H - y - low };
    }
    this.view?.layout?.();
  }
  /** Le jeu dessine et lit les doigts depuis son propre bord gauche. */
  own(p) { return this.ox ? { ...p, x: p.x - this.ox } : p; }
  down(p) { if (inRect(p, this.quit, 4)) { this.app.askQuit(); return; } if (this.aims && (this.bar ? p.x < this.ox - 4 && p.y > this.ry - 8 : p.y < this.top + this.hudH + 6 && p.x > this.x0 - 6)) return this.target(p); if (this.live() || this.early) this.view.down?.(this.own(p)); }
  /** Dans une arène, le pouce se pose dès le compte à rebours. */
  get early() { return !!this.mode.arena && this.plays && !this.over && this.t() < 0; }
  /** Viser : les jeux où l'on envoie quelque chose, dès trois joueurs. */
  get aims() { return !!this.mode.aim && this.others.length > 1; }
  target(p) { const n = this.others.length, id = this.others[this.bar ? Math.floor((p.y - this.ry + 6) / this.pitch) : Math.floor((p.x - this.x0) / ((this.x1 - this.x0) / n))]; if (id === undefined || this.outs.includes(id)) return; this.lock = this.lock === id ? null : id; sfx('tap', { rate: this.lock === null ? .8 : 1.2 }); buzz('click'); }
  move(p) { if (this.live() || this.early) this.view.move?.(this.own(p)); }
  up(p) { if (this.live() || this.early) this.view.up?.(this.own(p)); else this.view.cancel?.(); }
  cancel() { this.view.cancel?.(); }
  key(e) { if (this.live() || this.early) this.view.key?.(e); }
  frame(c, dt, now) {
    const t = this.t(), { W, area: A, ox } = this; this.dt = dt;
    c.save(); c.translate(ox, 0); this.fx.before(c, dt);
    if ((this.outs.includes(this.id) || !this.plays) && this.mode.mini) this.watch(c); else this.view.draw(c, dt, t);
    c.restore();
    this.hud(c, dt, t); c.save(); c.translate(ox, 0); this.fx.draw(c, dt, W);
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
    else if (!this.plays) this.banner(c, this.cl.room?.cup?.tie ? 'Départage' : 'Tu joues à la prochaine', this.mode.mini ? A.y + 24 : A.y + A.h - 48, 17);
    c.restore();
  }
  banner(c, s, y, z = 24) { c.font = `800 ${z}px Lexend, sans-serif`; const w = c.measureText(s).width + z * 1.84; c.fillStyle = T.ink; rrect(c, (this.W - w) / 2, y, w, z * 2, z / 2); c.fill(); text(c, s, this.W / 2, y + z * 1.04, z, T.bg, { w: 800 }); }
  /** Petite grille d'un joueur. */
  grid(c, m, x, y, s, id) {
    if (this.mode.peek) return this.mode.peek(c, m, x, y, s, this, id); let [w, h] = this.mode.mini; if (!w) w = h = Math.sqrt(m?.length || 9); const q = s / Math.max(w, h), ox = x + (s - q * w) / 2, oy = y + (s - q * h) / 2;
    c.fillStyle = T.cell; rrect(c, ox - 1.5, oy - 1.5, q * w + 3, q * h + 3, 4); c.fill(); if (!m) return;
    for (let i = 0; i < m.length; i++) { const v = +m[i]; if (v) { c.fillStyle = v === 9 ? T.ink : COL[v]; c.fillRect(ox + i % w * q + .4, oy + (i / w | 0) * q + .4, q - .8, q - .8); } else if (this.mode.cells) { c.fillStyle = T.panel; c.fillRect(ox + i % w * q + .8, oy + (i / w | 0) * q + .8, q - 1.6, q - 1.6); } }
  }
  watch(c) {
    const l = this.others, A = this.area; let cols = 1, s = 0; for (let k = 1; k <= l.length; k++) { const z = Math.min((A.w - 24 - 16 * (k - 1)) / k, (A.h - 90) / Math.ceil(l.length / k) - 34); if (z > s) { s = z; cols = k; } }
    l.forEach((id, i) => { const x = A.x + (A.w - cols * s - (cols - 1) * 16) / 2 + i % cols * (s + 16), y = A.y + 84 + (i / cols | 0) * (s + 34); c.globalAlpha = this.outs.includes(id) ? .35 : 1; this.grid(c, this.mini[id], x, y, s, id); text(c, this.name(id), x + s / 2, y + s + 15, 14, T.ink); c.globalAlpha = 1; });
  }
  hud(c, dt, t) {
    const { FW, top, others, hudH, bar } = this, q = this.quit, end = bar ? bar.x + bar.w : FW - this.sr - 14, one = this.land && !bar;
    c.strokeStyle = T.sub; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); const qx = q.x + 20, qy = top + 18; c.moveTo(qx - 6, qy - 6); c.lineTo(qx + 6, qy + 6); c.moveTo(qx + 6, qy - 6); c.lineTo(qx - 6, qy + 6); c.stroke();
    if (this.secs) { const left = clamp(Math.ceil(this.secs - Math.max(0, t)), 0, 999), hot = left <= 10; text(c, `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`, end, top + 19, 22, hot ? COL[1] : T.ink, { w: 700, al: 'right' }); }
    const n = others.length, mini = !!this.mode.mini, thin = n > 2 && !bar;
    if (!this.mode.ownHud) others.forEach((id, i) => {
      const { x, y: Y, w } = this.seat(i), dead = this.outs.includes(id), on = this.cl.room?.players.find(p => p.id === id)?.on ?? false; c.globalAlpha = dead || !on ? .4 : 1;
      this.shown[id] += (this.scores[id] - this.shown[id]) * Math.min(1, dt * 12); const sc = Math.round(this.shown[id]) + (this.mode.unit ? ' ' + this.mode.unit : '');
      if (thin) {
        const m = this.ms, s = mini ? m : 20, cx = x + w / 2; if (mini) this.grid(c, this.mini[id], cx - m / 2, Y - 2, m, id); else block(c, cx - 10, Y - 2, 20, SLOT[id]);
        c.fillStyle = colorOf(id); if (mini) { rrect(c, cx - m / 2, Y + m + 2, m, 5, 2.5); c.fill(); } text(c, String(sc), cx, Y + s + (mini ? 16 : 9), 14, T.ink, { w: 700, max: w - 4 });
      } else {
        if (one) { const z = 24, e = Math.min(w - 8, 210); block(c, x, top + 5, z, SLOT[id]); c.font = '800 20px Lexend, sans-serif'; const k = c.measureText(sc).width; text(c, String(sc), x + z + 8, top + 18, 20, T.ink, { w: 800, al: 'left' }); text(c, this.name(id), x + z + 16 + k, top + 18, 13, T.sub, { w: 500, al: 'left', max: Math.max(20, e - z - 16 - k) }); c.globalAlpha = 1; return; }
        const s = mini ? this.ms : bar ? Math.min(30, this.pitch - 8) : 30, my = (s - 46) / 2 + (mini || bar ? 0 : 8), close = s < 38; if (mini) { this.grid(c, this.mini[id], x, Y - 2, s, id); c.fillStyle = colorOf(id); rrect(c, x - 6, Y - 2, 4, s, 2); c.fill(); } else block(c, x, Y + (bar ? -2 : 3), s, SLOT[id]);
        if (close && bar) { text(c, this.name(id), x + s + 8, Y - 2 + s / 2, 13, T.sub, { w: 500, al: 'left', max: w - s - 62 }); text(c, String(sc), x + w, Y - 2 + s / 2, 16, T.ink, { w: 700, al: 'right', max: 50 }); }
        else { text(c, this.name(id), x + s + 8, Y + my + 13, 12, T.sub, { w: 500, al: 'left', max: w - s - 14 }); text(c, String(sc), x + s + 8, Y + my + 33, 19, T.ink, { w: 700, al: 'left', max: w - s - 14 }); }
      }
      if (this.lock === id && !dead) { const s = this.ms, gx = thin ? x + w / 2 - s / 2 : x; c.strokeStyle = COL[1]; c.lineWidth = 3; rrect(c, gx - 3, Y - 5, s + 6, s + 6, 6); c.stroke(); c.lineCap = 'butt'; c.beginPath(); for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { c.moveTo(gx + s / 2 + a * s * .5, Y - 2 + s / 2 + b * s * .5); c.lineTo(gx + s / 2 + a * s * .24, Y - 2 + s / 2 + b * s * .24); } c.stroke(); }
      c.globalAlpha = 1;
    });
    const y = bar ? top + 42 : top + hudH + 4, l = bar ? bar.x : this.sl + 14, L = end - l;
    if (this.secs) { c.fillStyle = T.cell; rrect(c, l, y, L, 5, 2.5); c.fill(); const k = clamp(1 - Math.max(0, t) / this.secs, 0, 1); if (k > .005) { c.fillStyle = this.secs - t < 10 ? COL[1] : T.ink; rrect(c, l, y, L * k, 5, 2.5); c.fill(); } }
    if (this.plays && !this.mode.ownHud) {
      this.shown[this.id] += (this.mine - this.shown[this.id]) * Math.min(1, dt * 14); this.bump = Math.max(0, this.bump - dt * 4);
      const yy = one ? top + 17 : y + 28, s = 24, X = one ? this.sl + 58 : l; block(c, X, yy - s / 2, s, SLOT[this.id]);
      if (this.lives !== null) for (let i = 0; i < this.lives.max; i++) { c.globalAlpha = i < this.lives.n ? 1 : .22; c.fillStyle = COL[1]; heart(c, X + 44 + i * 27, yy, 11); c.globalAlpha = 1; }
      if (this.lives === null) text(c, say(this.mode, this.shown[this.id]), X + 32, yy + 1, 28 + this.bump * 6, T.ink, { w: 800, al: 'left', max: one ? 104 : undefined });
      const hint = this.aims && t < 7 && this.lock == null ? this.mode.mini ? 'Touche une grille pour viser' : 'Touche un joueur pour viser' : this.side; if (hint && !one) bar ? text(c, hint, l, yy + 27, 14, T.sub, { w: 600, al: 'left', max: bar.w }) : text(c, hint, end, yy + 1, 15, T.sub, { w: 600, al: 'right' });
    }
  }
}
