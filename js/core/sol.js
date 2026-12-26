// Le sol des arènes : trous, plots qui renvoient, tapis qui élancent, glace, boue. Tout sort de la graine, et change d'une partie à l'autre.
import { T, COL } from './theme.js';
import { rng, mix, sac } from './util.js';
import { rgb } from './gl.js';
import { tint, TAU } from '../modes/arena.js';

/** Un mélange parmi combos, posé en couronnes régulières, loin des départs. mid : le centre qu'on laisse libre. */
export function ground(seed, R, seats, combos, { mid = 0, walls = [] } = {}) {
  const r = rng(mix(seed, 6200)), all = [], far = (x, z, X, Z) => Math.hypot(X - x, Z - z);
  const free = (e, home) => { const d = Math.hypot(e.x, e.z); return d + e.r < R - .7 && (d > mid + e.r || !mid) && (!home || seats.every(([X, Z]) => far(e.x, e.z, X, Z) > e.r + 1.7)) && all.every(o => far(e.x, e.z, o.x, o.z) > e.r + o.r + .7) && walls.every(o => far(e.x, e.z, o.x, o.z) > e.r + (o.r ?? Math.hypot(o.w, o.h) / 2) + (e.k === 'plot' ? 1.8 : .3)); };
  const ring = (k, n, q, at, more = {}, home = true) => { for (let i = 0; i < 40; i++) { const a0 = r() * TAU, D = r.pick(at) * R * r.range(.92, 1.08), l = Array.from({ length: n }, (_, j) => { const a = a0 + j / n * TAU; return { k, x: Math.cos(a) * D, z: Math.sin(a) * D, r: q, a: a + (more.way ?? 0), ...more }; }); if (l.every(e => free(e, home)) && (n < 2 || 2 * D * Math.sin(Math.PI / n) > q * 2 + 1)) { all.push(...l); return; } if (i % 10 === 9 && n > 2) n--; } };
  for (const k of sac(seed, combos, 1, 61)[0]) {
    if (k === 'centre') { const e = { k: 'trou', x: 0, z: 0, r: R * r.range(.13, .19), a: 0 }; if (free(e, true)) all.push(e); }
    else if (k === 'trous') ring('trou', 2 + r.int(4), R * r.range(.075, .1), [.32, .45, .8]);
    else if (k === 'plots') { if (!mid && r() < .5) { const e = { k: 'plot', x: 0, z: 0, r: .95, a: 0, kick: 12 }; if (free(e, true)) all.push(e); } ring('plot', 3 + r.int(4), .62, [.36, .5, .74], { kick: 11 }); }
    else if (k === 'elans') ring('elan', 3 + r.int(3), 1, [.3, .5, .76], { way: r.pick([Math.PI / 2, -Math.PI / 2, Math.PI, Math.PI * .75]) });
    else if (k === 'glace') ring('glace', 2 + r.int(3), R * r.range(.17, .23), [.45, .6], {}, false);
    else if (k === 'boue') ring('boue', 2 + r.int(3), R * r.range(.13, .18), [.4, .55, .66], {}, false);
  }
  return { pads: all.filter(e => e.k !== 'plot'), walls: all.filter(e => e.k === 'plot') };
}
export const ALL = [['centre'], ['plots'], ['elans'], ['trous'], [], ['glace', 'plots'], ['centre', 'elans'], ['trous', 'plots'], ['glace'], ['plots', 'elans'], ['trous', 'elans'], ['centre', 'glace']];
export const SNOW = [['centre'], ['plots'], ['trous'], ['elans'], [], ['centre', 'plots'], ['trous', 'elans'], ['plots', 'elans'], ['trous', 'plots'], ['centre', 'elans']];
export const FLAT = [['plots'], ['elans'], ['boue'], ['glace'], [], ['plots', 'elans'], ['glace', 'plots'], ['boue', 'elans'], ['plots', 'boue'], ['elans', 'glace']];

/** Entre des murs : rien de trop, deux choses au plus. */
export const SOFT = [[], ['elans'], ['plots'], ['boue'], ['glace'], ['elans', 'boue'], [], ['glace', 'elans']];

const WHITE = [1, 1, 1];
/** Le sol, dessiné avant le reste. */
export function floor(sc, W, seen = () => true) {
  const D = T.dark, now = performance.now() / 1000; for (const p of W.pads) {
    if (Math.hypot(p.x, p.z) > W.R + p.r * .5 || !seen(p.x, p.z, p.r + 1)) continue; const s = p.r * 2;
    if (p.k === 'trou') { sc.put('cyl', p.x, 0, p.z, s + .5, .05, s + .5, rgb(D ? '#4A515D' : '#A9B0BB'), { b: .02 }); sc.put('cyl', p.x, .01, p.z, s, .055, s, rgb(D ? '#050608' : '#22262D'), { b: 0 }); sc.put('cyl', p.x, .02, p.z, s * .8, .055, s * .8, rgb(D ? '#000000' : '#121418'), { b: 0 }); }
    else if (p.k === 'glace') { const c = rgb(D ? '#33586E' : '#DDF3FD'); sc.put('cyl', p.x, 0, p.z, s, .025, s, c, { b: 0 }); for (const [x, z, l] of [[-.3, -.2, .9], [.1, .1, 1.3], [.35, -.35, .5]]) sc.put('box', p.x + x * p.r, .012, p.z + z * p.r, l * p.r * .7, .025, .11, tint(c, D ? .25 : .7), { b: 0, yaw: .7 }); }
    else if (p.k === 'boue') { const c = rgb(D ? '#4A3A2C' : '#C0A283'); for (let i = 0; i < 4; i++) { const a = p.a + i * 1.7, q = i ? .72 : 1.7; sc.put('cyl', p.x + (i ? Math.cos(a) * p.r * .62 : 0), .001 * i, p.z + (i ? Math.sin(a) * p.r * .62 : 0), q * p.r, .025, q * p.r, c, { b: 0 }); } for (let i = 0; i < 3; i++) sc.put('cyl', p.x + Math.cos(p.a + i * 2.3) * p.r * .4, .012, p.z + Math.sin(p.a + i * 2.3) * p.r * .4, .4, .025, .4, tint(c, -.18), { b: 0 }); }
    else if (p.k === 'elan') { const c = rgb(COL[5]), hit = Math.max(0, 1 - (W.t - (p.hit ?? -9)) / .35), ca = Math.cos(p.a), sa = Math.sin(p.a); sc.put('cyl', p.x, 0, p.z, s, .05 + hit * .05, s, tint(c, D ? -.15 + hit * .4 : .25 + hit * .4), { b: .02 }); for (let i = 0; i < 2; i++) { const u = (now * 1.1 + i * .5) % 1, f = (u - .5) * p.r * 1.05, k = Math.sin(u * Math.PI); for (const e of [-1, 1]) sc.put('box', p.x + ca * f - sa * e * .2 * k, .045 + hit * .05, p.z + sa * f + ca * e * .2 * k, .62 * k, .03, .17 * k, WHITE, { b: 0, yaw: -p.a + e * .785 }); } }
  }
  for (const w of W.walls) { if (w.k !== 'plot' || w.off || !seen(w.x, w.z, w.r + 1)) continue; const u = W.t - (w.hit ?? -9), k = u < .4 ? 1 + Math.sin(u * 30) * .22 * (1 - u / .4) : 1, s = w.r * 2 * k, c = rgb(COL[1]); sc.put('cyl', w.x, 0, w.z, s * 1.18, .12, s * 1.18, tint(c, -.3), { b: .03 }); sc.put('cyl', w.x, .1, w.z, s, .42 / k, s, WHITE, { b: .05 }); sc.put('cyl', w.x, .45 / k, w.z, s * 1.1, .22, s * 1.1, c, { b: .08, pat: u < .15 ? 5 : 0 }); }
}
/** Trous et plots sur la petite carte. */
export function spots(c, W, x, y, q) { for (const p of W.pads) if (p.k === 'trou') { c.fillStyle = T.dark ? '#000' : '#5B6270'; c.beginPath(); c.arc(x + p.x * q, y + p.z * q, Math.max(1.5, p.r * q), 0, 7); c.fill(); } for (const w of W.walls) if (w.k === 'plot' && !w.off) { c.fillStyle = T.sub; c.beginPath(); c.arc(x + w.x * q, y + w.z * q, 1.6, 0, 7); c.fill(); } }
