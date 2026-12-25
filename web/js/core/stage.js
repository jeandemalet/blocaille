import { T } from './theme.js';
import { clamp } from './util.js';

/** Toile plein écran : taille, densité, marges de l'encoche, doigts, boucle d'images. */
export class Stage {
  constructor(cv) {
    this.cv = cv; this.c = cv.getContext('2d', { alpha: false }); this.scene = null; this.idle = null;
    this.probe = document.createElement('div'); this.probe.style.cssText = 'position:fixed;visibility:hidden;padding:var(--t) var(--r) var(--b) var(--l)'; document.body.append(this.probe);
    addEventListener('resize', () => this.resize()); visualViewport?.addEventListener('resize', () => this.resize());
    this.resize();
    const at = e => ({ x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() });
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } this.scene?.down?.(at(e)); });
    cv.addEventListener('pointermove', e => { e.preventDefault(); this.scene?.move?.(at(e)); });
    const up = e => this.scene?.up?.(at(e));
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => this.scene?.cancel ? this.scene.cancel(at(e)) : up(e));
    for (const t of ['touchstart', 'touchmove']) cv.addEventListener(t, e => e.preventDefault(), { passive: false });
    addEventListener('keydown', e => this.scene?.key?.(e));
    let old = performance.now();
    const loop = ts => {
      requestAnimationFrame(loop);
      const now = performance.now(), dt = clamp((ts - old) / 1000, 0, .05); old = ts; // l'heure de l'écran : des pas réguliers, donc aucun à-coup
      const s = this.scene ?? this.idle; if (!s || globalThis.away) return; // away : l'hôte est dans une autre application
      const c = this.c; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.globalAlpha = 1;
      c.fillStyle = T.bg; c.fillRect(0, 0, this.W, this.H);
      s.frame(c, dt, now);
    };
    requestAnimationFrame(loop);
  }
  resize() {
    const W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 2.6);
    const p = getComputedStyle(this.probe), n = v => parseFloat(v) || 0;
    this.safe = { t: n(p.paddingTop), r: n(p.paddingRight), b: n(p.paddingBottom), l: n(p.paddingLeft) };
    const key = [W, H, k, ...Object.values(this.safe)].join(); if (key === this.key) return; this.key = key;
    this.W = W; this.H = H; this.k = k;
    this.cv.width = Math.round(W * k); this.cv.height = Math.round(H * k);
    this.scene?.layout?.(); this.idle?.layout?.();
  }
}

/** Glissements vers une direction : 0 haut, 1 droite, 2 bas, 3 gauche. Le doigt peut rester posé et enchaîner. */
export class Swipe {
  constructor(cb, th = 15) { this.cb = cb; this.th = th; this.p = null; }
  down(p) { this.p = p; this.d = -1; }
  move(p) {
    if (!this.p || p.id !== this.p.id) return;
    const dx = p.x - this.p.x, dy = p.y - this.p.y, ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) < this.th) return;
    const d = ax > ay ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    this.p = p; if (d !== this.d) { this.d = d; this.cb(d); }
  }
  up() { this.p = null; }
  key(e) { const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[e.key]; if (d !== undefined) this.cb(d); }
}
