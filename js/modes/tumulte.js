// Ce que partagent les arènes à moments : le programme tiré au sort, les bonus au sol, la prime sur le meneur, les points doubles de la fin, et les revenants du dernier debout.
import { T, COL, rrect, text } from '../core/theme.js';
import { clamp, rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { rgb, tint } from '../core/gl.js';
import { World, judge, WAIT, LIVES } from '../core/ring.js';
import { gift, bubble, blast, wave, soon, tone } from './surprises.js';

export const ZIP = 5, BUB = 14, NAMES = { eclair: 'Vitesse', bulle: 'Bulle', onde: 'Onde', aimant: 'Aimant', gomme: 'Gomme', fantome: 'Fantôme', gel: 'Gel', etoile: 'Étoile' }, r2 = v => Math.round(v * 100) / 100;
/** Le début des points doubles ; jamais quand on joue ses vies. */
export const full = (k, secs) => k.one || !secs ? 1e9 : secs - (k.fast > 1 ? 10 : 15);
/** Deux moments par partie, pris parmi ceux du jeu : [clé, début, fin]. Rien ne revient avant que tout soit passé. */
export const programme = (seed, ev, secs = 90) => { const r = rng(mix(seed, 9640)), n = Object.keys(ev).length < 2 ? 1 : 2, at = secs < 70 ? [12, 32] : [17, 46]; return sac(seed, Object.keys(ev), n, 73).map((e, i) => { const a = Math.round((at[i] + r.range(-1.5, 2.5)) * 10) / 10; return [e, a, a + (ev[e][2] ?? 10)]; }); };
/** Le meneur, s'il est vraiment devant. */
export const chief = (ids, sc, min = 6) => { let a = null, b = -1; for (const i of ids) { const v = sc[i] ?? 0; if (a === null || v > (sc[a] ?? 0)) { b = a === null ? b : sc[a] ?? 0; a = i; } else b = Math.max(b, v); } return ids.length > 1 && (sc[a] ?? 0) >= min && sc[a] > b ? a : null; };
/** Un monde où l'on peut courir plus vite un moment. */
export class Fast extends World { pace(b) { return this.v * (b.zip > this.t ? 1.4 : 1); } }

/** Côté hôte. o : ev { clé: [texte, couleur, secondes] }, gifts, start(clé, api), stop(clé), take(b, sorte), first, gap. Rend l'arbitre, h enrichi. */
export function fair(s, k, W, o = {}) {
  const plan = programme(s.seed, o.ev ?? {}, s.secs), dbl = full(k, s.secs), G = new Map(), r = rng(mix(s.seed, 9641)), bag = []; let no = 0, next = o.first ?? 6, over = false; const gone = [], st = {};
  const on = i => !gone.includes(i), living = () => s.alive().filter(on);
  const F = {
    plan, G, two: () => s.t() > dbl ? 2 : 1, king: () => k.one ? null : chief(s.ids, s.score, o.min),
    /** Des points : doublés à la fin, et doublés encore s'ils sont pris au meneur. */
    pay(id, p, from = null) { if (k.one || !p) return 0; const q = p * F.two() * (from !== null && from !== id && from === F.king() ? 2 : 1); s.add(id, q); return q; },
    last() { const l = W.l.filter(b => b.id < 90); return l.length > 1 && !k.one ? l.reduce((a, b) => (s.score[b.id] ?? 0) < (s.score[a.id] ?? 0) ? b : a) : null; },
    behind(id) { const v = s.ids.map(i => s.score[i] ?? 0); return !k.one && s.t() > 12 && s.ids.length > 1 && (s.score[id] ?? 0) === Math.min(...v) && Math.max(...v) > (s.score[id] ?? 0) + 5; },
    /** Un bonus : plutôt du côté du dernier. */
    put(kind, at) { let [x, z] = at ?? W.spot(s.rng, 1.3); const e = at ? null : F.last(); if (e) for (let i = 0; i < 14; i++) { const p = W.spot(s.rng, 1.3), d = Math.hypot(p[0] - e.x, p[1] - e.z); if (d > 3 && d < 9) { [x, z] = p; break; } } G.set(++no, { x, z, k: kind }); s.all({ gf: [no, kind, r2(x), r2(z)] }); return no; },
    /** La bulle prend le coup à sa place. */
    save(b) { if (!(b.bub > W.t)) return false; b.bub = 0; b.safe = W.t + .9; s.all({ pb: b.id }); return true; },
    judge(h) {
      const S = Object.create(s, { out: { value: id => { if (over || !s.alive().includes(id)) return; if (!k.one) return s.out(id); if (on(id)) gone.push(id); s.set(id, 0); if (living().length < 2) return F.close(); const at = Math.round(s.now() + WAIT * 1000); s.all({ rv: [id, 1, at] }); s.after(WAIT, () => { if (over || !s.alive().includes(id)) return; const b = W.b.get(id); if (b) b.rev = true; J.birth(id); }); } } });
      const J = judge(S, k, W, {
        ...h, fresh: b => ({ zip: 0, bub: 0, ...h.fresh?.(b) }),
        dead(id, by, b) {
          if (k.one && b.left >= 0) s.set(id, Math.max(0, b.left)); const e = by !== null && by !== undefined ? W.b.get(by) : null;
          if (k.one && e?.rev && e.id !== id && !b.rev && b.left >= 0) { e.rev = false; e.left = 1; const i = gone.indexOf(e.id); if (i >= 0) gone.splice(i, 1); s.set(e.id, 1); s.all({ rv: [e.id, 0] }); } h.dead?.(id, by, b);
        },
        init() { if (k.one) for (const i of s.ids) s.set(i, W.lives ?? LIVES); h.init?.(); },
        tick(t, dt) {
          for (const [i, e] of plan.entries()) { if (t > e[1] && !st[i]) { st[i] = 1; W.now = e[0]; W.till = e[2]; s.all({ en: [i, 1] }); o.start?.(e[0]); } if (st[i] === 1 && t > e[2]) { st[i] = 2; if (W.now === e[0]) W.now = null; s.all({ en: [i, 0] }); o.stop?.(e[0]); } }
          if (o.gifts?.length && t > next && !over) { next = t + (o.gap ?? 8) / k.fast; if (G.size < 2 + (s.ids.length > 3)) { if (!bag.length) bag.push(...r.shuffle([...o.gifts])); F.put(bag.pop()); } }
          for (const b of W.l) { if (b.id > 89) continue; for (const [i, e] of G) if (Math.hypot(b.x - e.x, b.z - e.z) < b.r + .8) { G.delete(i); if (e.k === 'eclair') b.zip = W.t + ZIP; else if (e.k === 'bulle') b.bub = W.t + BUB; else if (e.k === 'onde') blast(W, b, o.reach ?? 6.5, o.push ?? 16); o.take?.(b, e.k); s.all({ gx: [i, b.id, e.k] }); break; } } h.tick?.(t, dt);
        },
      }); J.bell = () => F.close(); const lost = J.lost; J.lost = id => { lost(id); if (k.one && !over) { const i = gone.indexOf(id); if (i >= 0) gone.splice(i, 1); if (living().length < 2) F.close(); } }; F.J = J; return J;
    },
    /** Le dernier debout : les revenants sortent dans l'ordre où ils ont perdu leur dernière vie. */
    close() { if (over || !k.one) return; over = true; for (const id of gone) s.out(id); },
  }; return F;
}

/** Côté robot : ce qu'il sait des bonus et du moment en cours. */
export const ear = (W, ev, b) => { const plan = programme(b.seed, ev, b.secs), G = new Map(); return { G, plan, hear(d) { if (d.gf) G.set(d.gf[0], { k: d.gf[1], x: d.gf[2], z: d.gf[3] }); if (d.gx) { G.delete(d.gx[0]); const o = W.b.get(d.gx[1]); if (o) { if (d.gx[2] === 'eclair') o.zip = b.t() + ZIP; if (d.gx[2] === 'bulle') o.bub = b.t() + BUB; } } if (d.pb !== undefined) { const o = W.b.get(d.pb); if (o) o.bub = 0; } if (d.en) W.now = d.en[1] ? plan[d.en[0]][0] : null; if (d.rv) { const o = W.b.get(d.rv[0]); if (o) o.rev = !!d.rv[1]; } }, near(me, max = 7) { let q = max, o = null; for (const e of G.values()) { const d = Math.hypot(e.x - me.x, e.z - me.z); if (d < q) { q = d; o = e; } } return o; } }; };

/** Côté téléphone. ev : le même tableau que l'hôte. */
export class Show {
  constructor(v, ev, k) { this.v = v; this.ev = ev; this.k = k; this.plan = programme(v.g.seed, ev, v.g.secs || 90); this.dbl = full(k, v.g.secs); this.G = new Map(); this.waves = []; }
  born(b) { b.zip = b.bub = 0; }
  hear(d, now) {
    const { v } = this, { g, W } = v;
    if (d.gf) { const [i, k, x, z] = d.gf; this.G.set(i, { k, x, z, t: now }); if (v.sc.vp && v.seen(x, z)) g.sfx('pop', { vol: .25, rate: 1.4 }); }
    if (d.gx) { const [i, id, k] = d.gx, e = this.G.get(i), b = W.b.get(id); this.G.delete(i); if (e) v.boom(e.x, .6, e.z, tone(k), 9, 5, .22); if (b) { if (k === 'eclair') b.zip = W.t + ZIP; if (k === 'bulle') b.bub = W.t + BUB; if (k === 'onde') { for (const o of blast(W, b, this.reach ?? 6.5, this.push ?? 16)) if (o.id === g.id) { g.fx.shake(9); g.buzz('heavy'); } this.waves.push({ x: b.x, z: b.z, t: now, c: tone(k) }); g.sfx('boom', { vol: id === g.id ? .7 : .3, rate: 1.3 }); } if (id === g.id) { g.sfx('join', { vol: .8, rate: 1.2 }); g.buzz('click'); this.pop(NAMES[k], k === 'onde' || k === 'eclair' || k === 'etoile' ? T.ink : COL[{ bulle: 2, aimant: 1, gomme: 4, fantome: 6, gel: 5 }[k]]); } } }
    if (d.pb !== undefined) { const b = W.b.get(d.pb); if (b) { b.bub = 0; b.safe = W.t + .9; v.boom(b.x, 1, b.z, tone('bulle'), 12, 6, .24); g.sfx('pop', { vol: d.pb === g.id ? 1 : .3, rate: .7 }); if (d.pb === g.id) { g.buzz('heavy'); this.pop('Bulle percée', COL[2]); } } }
    if (d.en) { const [i, on] = d.en, e = this.plan[i]; W.now = on ? e[0] : null; W.till = e[2]; if (on) { g.sfx('boom', { vol: .5, rate: .7 }); g.buzz('click'); } v.moment?.(e[0], !!on, now); }
    if (d.rv) { const [id, on, at] = d.rv, b = W.b.get(id); if (b) { b.rev = !!on; if (id === g.id) { if (on) { v.wait = at; this.pop('Tu reviens en revenant', T.ink, 22); } else { if (g.lives) g.lives.n = 1; chord(3, 5, .8); this.pop('Une vie reprise', COL[1], 28); } } } }
  }
  pop(s, color, size = 24) { const { g } = this.v; g.fx.text(g.W / 2, g.area.y + g.area.h * .27, s, { size, color, dur: 1 }); }
  /** Les bonus et les ondes, au sol. */
  floor(sc) { const now = performance.now(); for (const e of this.G.values()) if (this.v.seen(e.x, e.z, 2)) gift(sc, e.k, e.x, e.z, e.t); this.waves = this.waves.filter(e => wave(sc, e.x, e.z, e.t, this.reach ?? 6.5, e.c)); }
  /** Ce que porte un joueur : la bulle, l'éclair. */
  worn(sc, b, d = 2.4) { const t = this.v.W.t; if (b.bub > t && (b.bub - t > 2 || t % .3 < .18)) bubble(sc, b, tone('bulle'), d); if (b.zip > t) for (let i = 0; i < 3; i++) { const u = (t * 3 + i / 3) % 1, a = Math.atan2(b.vz, b.vx); sc.put('box', b.x - Math.cos(a) * (.8 + u * 1.5) + Math.sin(a) * (i - 1) * .4, .25 + i * .2, b.z - Math.sin(a) * (.8 + u * 1.5) - Math.cos(a) * (i - 1) * .4, .7 * (1 - u), .1, .1, tone('eclair'), { yaw: -a, b: .03, pat: 5 }); } }
  /** Les annonces, en haut. */
  top(c, t) {
    const { v, ev, plan } = this, { g } = v; if (v.demo) return; const y = g.area.y + 10, dbl = this.dbl; let busy = false; for (const [k, a, z] of plan) { soon(c, g, ev[k][0], a - t, y, ev[k][1]); if (t > a && t < z && g.live()) { chip(c, g, ev[k][0], clamp((z - t) / (z - a), 0, 1), y, ev[k][1]); busy = true; } else if (a - t < 3.6 && a > t) busy = true; }
    if (!busy) { soon(c, g, 'Points doubles', dbl - t, y); if (t > dbl && g.live()) chip(c, g, 'Points doubles', clamp((g.secs - t) / (g.secs - dbl), 0, 1), y, 3); } if (!this.said && t > dbl && g.live()) { this.said = true; g.sfx('warn'); g.buzz('click'); this.pop('Points doubles', COL[3], 32); }
  }
  dots(c, x, y, r) { const q = r / this.v.R0; for (const e of this.G.values()) { c.fillStyle = COL[{ eclair: 3, bulle: 2, onde: 7, aimant: 1, gomme: 4, fantome: 6, gel: 5, etoile: 3 }[e.k]]; rrect(c, x + e.x * q - 3, y + e.z * q - 3, 6, 6, 1.5); c.fill(); } }
}
/** Le moment en cours : son nom, et ce qu'il en reste. */
export function chip(c, g, label, u, y, col) { const ink = col === 3 || col === 4 ? '#16181D' : '#fff'; c.font = '700 14px Lexend, sans-serif'; const w = Math.min(g.W - 90, c.measureText(label).width + 28), x = g.W / 2 - w / 2; c.fillStyle = COL[col]; rrect(c, x, y, w, 30, 9); c.fill(); text(c, label, g.W / 2, y + 13, 14, ink, { w: 700, max: w - 16 }); c.fillStyle = ink; c.globalAlpha = .22; rrect(c, x + 10, y + 23, w - 20, 3, 1.5); c.fill(); c.globalAlpha = .9; rrect(c, x + 10, y + 23, Math.max(3, (w - 20) * u), 3, 1.5); c.fill(); c.globalAlpha = 1; }
/** Un revenant : pâle, sans vie. */
export const pale = (b, col) => b.rev ? tint([(col[0] + 1.6) / 3, (col[1] + 1.6) / 3, (col[2] + 1.6) / 3], T.dark ? -.1 : .05) : col;
export { soon, gift, bubble, tone, blast, rgb };
