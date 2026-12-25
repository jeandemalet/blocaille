// Incognito, la course : quatorze marcheurs, dont les joueurs. Arriver le premier sans avoir l'air de se presser, et une seule balle chacun.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, ease, inRect } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, o as O, q as Q, l as L } from '../core/art.js';

const N = 14, WALK = .058, RUN = 2.3, MAXT = 38, BLUE = '#8E96A4', HATS = ['#3B414C', '#8C5B3E', '#D2BC8E', '#5E6E8C', '#7A4A5E'];
/** Un marcheur vu de trois quarts : manteau, chapeau, deux pieds. h : sa hauteur. */
const walker = (c, x, y, h, { go = 0, t = 0, coat = BLUE, hat = HATS[0], fall = 0 }) => {
  const w = h * .62, up = go ? Math.abs(Math.sin(t)) * h * .07 : 0; c.save(); c.translate(x, y); if (fall) c.rotate(-Math.min(1, fall * 4) * 1.45); c.fillStyle = T.dark ? '#B9BFC9' : '#4A515D'; for (const d of [-1, 1]) { const k = go ? Math.sin(t + (d > 0 ? Math.PI : 0)) : 0; rrect(c, d * w * .24 + k * w * .16 - w * .15, -h * .13 - Math.max(0, -k) * h * .05, w * .32, h * .13, h * .04); c.fill(); }
  c.translate(0, -up); c.fillStyle = coat; rrect(c, -w / 2, -h * .74, w, h * .66, h * .13); c.fill(); c.fillStyle = 'rgba(0,0,0,.14)'; rrect(c, -w / 2, -h * .3, w, h * .22, h * .1); c.fill(); for (const d of [.08, .32]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(w * d, -h * .5, h * .075, 0, 7); c.fill(); c.fillStyle = '#16181D'; c.beginPath(); c.arc(w * d + h * .025, -h * .5, h * .04, 0, 7); c.fill(); }
  const f = fall ? Math.min(1, fall * 2.4) : 0; c.translate(f * h * .3, -f * h * .55); c.rotate(f * 1.2); c.fillStyle = hat; rrect(c, -w * .68, -h * .77, w * 1.36, h * .09, h * .04); c.fill(); rrect(c, -w * .38, -h * .97, w * .76, h * .24, h * .06); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-w * .38, -h * .81, w * .76, h * .045); c.restore();
};
const sight = (c, x, y, r, col) => { c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + a * r * .62, y + b * r * .62); c.lineTo(x + a * r * 1.35, y + b * r * 1.35); } c.stroke(); };
const flag = (c, x, y, w, h, q) => { for (let i = 0; i * q < h; i++) for (let j = 0; j * q < w - .1; j++) { c.fillStyle = (i + j) % 2 ? T.ink : T.panel; c.fillRect(x + j * q, y + i * q, q, Math.min(q, h - i * q)); } };

export const innocents = {
  id: 'incognito-course', name: 'Incognito', label: 'La course', cat: 'arenes', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Passe la ligne le premier sans te faire remarquer. Une seule balle chacun.',
  how: 'Tu es un des quatorze marcheurs, un trait de ta couleur te montre lequel. Marche et arrête-toi comme les passants : cours, et tout le monde te verra. Touche un marcheur pour tirer, mais tu n\'as qu\'une balle par manche. Cinq points pour le premier arrivé, trois pour un joueur touché, un de moins pour un passant.',
  art: P('M8 2.500H16L17 8H7Z', 'K') + P('M3 8H21V10.500H3Z', 'K') + Q(6.500, 10.500, 11, 'G', 2) + O(9.800, 14.500, 1.5, 'K') + O(14.200, 14.500, 1.5, 'K') + L('M19.500 13V22.500', 'K', 1.6) + P('M19.500 13H23.500V17H19.500Z', 'R'),
  demo: [6, (c, t) => { flag(c, 88, 4, 8, 92, 4); const l = [[0, .5, .9], [.14, .62, .8], [.04, .42, .55], [.1, .55, 1], [.02, .5, .7]]; l.forEach(([a, v, p], i) => { const me = i === 2, k = Math.sin(t * p * 2 + i * 2) > -.35, stop = me && t > 3.9, x = 12 + (a + (me ? Math.min(t, 3.9) * .1 + Math.max(0, Math.min(t, 3.9) - 2.4) * .16 : t * v * .13)) * 74; if (me) { c.fillStyle = COL[1]; rrect(c, x - 8, 22 + i * 17, 16, 2.2, 1.1); c.fill(); } walker(c, x, 22 + i * 17, 17, { go: !stop && (k || me), t: t * (me && t > 2.4 ? 17 : 9), hat: HATS[i], coat: stop ? COL[1] : BLUE, fall: stop ? t - 3.9 : 0 }); if (me && t > 3.2 && t < 4.3) sight(c, x, 14 + i * 17, 8, COL[2]); }); }],
  server(s) {
    const of = s.ids.length > 3 ? 4 : 5; let r = -1, ph = '', at = 0, l = [], old = 0, say = 0, lane = {}, shot = new Set();
    const live = () => s.alive().filter(i => l[lane[i]] && !l[lane[i]].dead), over = (id = null) => { if (ph === 'fin') return; ph = 'fin'; if (id !== null) s.add(id, 5); s.all({ w: id, who: { ...lane } }); s.after(4, begin); };
    const begin = () => {
      if (++r >= of || s.alive().length < (s.ids.length > 1 ? 2 : 1)) return s.end(.2); const o = s.rng.shuffle(Array.from({ length: N }, (_, i) => i)); lane = {}; shot = new Set(); l = o.map(() => ({ x: s.rng.range(0, .05), g: 0, next: s.rng.range(0, 1.1), v: s.rng.range(.96, 1.04), id: null, dead: false })); s.alive().forEach((id, i) => { lane[id] = o[i]; l[o[i]].id = id; }); ph = 'course'; at = Math.max(s.now(), s.at) + 2600; old = 0; s.all({ r, of, at, p: l.map(e => Math.round(e.x * 1e4)), hats: l.map(() => s.rng.int(HATS.length)) }); for (const id of s.alive()) s.to(id, { me: lane[id] });
    };
    return {
      init: begin,
      lost(id) { const e = l[lane[id]]; if (e) { e.id = null; e.next = 0; } delete lane[id]; if (ph === 'course' && live().length < 2 && s.ids.length > 1) s.after(1, () => over(live()[0] ?? null)); },
      on(id, d) {
        const e = l[lane[id]]; if (ph !== 'course' || !e || e.dead || s.now() < at) return; if ([0, 1, 2].includes(d.g)) { e.g = d.g; return; } const i = d.f; if (!Number.isInteger(i) || shot.has(id) || !l[i] || l[i].dead || i === lane[id]) return; shot.add(id); const o = l[i]; o.dead = true; o.g = 0; const hit = o.id; s.add(id, hit !== null ? 3 : -1); s.all({ f: [id, i], h: hit }); if (live().length < 2 && s.ids.length > 1) { const last = live()[0]; s.after(1.4, () => over(last ?? null)); }
      },
      tick() {
        const now = s.now(), dt = old ? Math.min(.12, (now - old) / 1000) : 0; old = now; if (ph !== 'course' || now < at) return; const t = (now - at) / 1000;
        for (const e of l) { if (e.dead) continue; if (e.id === null && t > e.next) { e.g = e.g ? 0 : 1; e.next = t + (e.g ? s.rng.range(.7, 3) : s.rng.range(.35, 1.7)); } e.x += WALK * e.v * dt * [0, 1, RUN][e.g]; }
        const first = l.filter(e => e.x >= 1).sort((a, b) => b.x - a.x)[0]; if (say++ % 3 === 0 || first) s.all({ p: l.map(e => Math.round(e.x * 1e4)), m: l.map(e => e.g).join('') }); if (first) over(first.id); else if (t > MAXT) over();
      },
    };
  },
  client: g => new Line(g),
  bot(b) {
    let me = null, l = [], m = '', at = 0, g = 0, next = 0, aim = null, used = false, cool = 0, dead = new Set(), on = false; const say = v => { if (v !== g) { g = v; b.send({ g: v }); } };
    return {
      on(_, d) { if (d.r !== undefined) { at = d.at; me = null; g = 0; next = .2 + b.rng() * 1.2; aim = null; used = false; dead = new Set(); on = true; cool = 4 + b.rng() * 6; } if (d.me !== undefined) me = d.me; if (d.p) l = d.p.map(v => v / 1e4); if (d.m) m = d.m; if (d.f) { dead.add(d.f[1]); if (aim?.i === d.f[1]) aim = null; } if (d.w !== undefined) on = false; },
      tick() {
        const t = (b.now() - at) / 1000; if (!on || me === null || t < 0 || dead.has(me)) return; const x = l[me] ?? 0, top = Math.max(...l.filter((_, i) => !dead.has(i) && i !== me));
        if (t > next) { const rush = x > .8 && b.rng() < .35 + b.level * .3 || top > .86 && x > .55 && b.rng() < .6; const v = rush ? 2 : g ? 0 : 1; say(v); next = t + (v === 2 ? .5 + b.rng() * 1.2 : v ? 1 + b.rng() * 2.6 : .3 + b.rng() * (1.5 - b.level * .6)); }
        if (used || t < 2.5) return; if (!aim) { const run = [...m].findIndex((c, i) => c === '2' && i !== me && !dead.has(i)); if (run >= 0 && b.rng() < .02 + b.level * .05) aim = { i: run, t: t + .35 + (1 - b.level) * .9 }; else if (t > cool) { cool = t + 1; const i = l.findIndex((v, i) => i !== me && !dead.has(i) && v === top); if (top > .8 && i >= 0 && b.rng() < .3) aim = { i, t: t + .4 }; } } else if (t > aim.t) { used = true; b.send({ f: aim.i }); aim = null; }
      },
    };
  },
};
class Line {
  constructor(g) { this.g = g; this.r = -1; this.l = []; this.keys = new Map(); this.said = 0; this.ph = ''; this.used = false; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.r !== undefined) { this.r = d.r; this.at = d.at; this.born = now; this.ph = 'course'; this.me = null; this.used = false; this.win = undefined; this.who = null; this.sight = null; this.said = 0; this.l = d.p.map((v, i) => ({ x: v / 1e4, X: v / 1e4, g: 0, t: i * 1.7, hat: HATS[d.hats[i]] })); g.side = `${d.r + 1} sur ${d.of}`; if (d.r) g.sfx('swish', { vol: .5 }); } else if (d.p) d.p.forEach((v, i) => { const e = this.l[i]; if (e) { e.X = v / 1e4; e.g = +d.m[i]; } });
    if (d.me !== undefined) this.me = d.me;
    if (d.f) { const [f, i] = d.f, e = this.l[i], p = this.spot(i), mine = i === this.me; e.fall = now; e.id = d.h; this.trail = { f, i, t: now }; g.sfx('boom', { vol: f === g.id || mine ? .9 : .5 }); g.fx.burst(p.x, p.y - p.h * .5, d.h === null ? 8 : SLOT[d.h], 14, 260, 6); if (f === g.id) { this.used = true; if (d.h !== null) { g.gain(3, p.x, p.y - p.h, { size: 38 }); chord(3, 4, .8); g.buzz('heavy'); } else { g.gain(-1, p.x, p.y - p.h, { size: 30, color: COL[1] }); g.sfx('bad', { vol: .7 }); g.buzz('twice'); } } if (mine) { g.fx.shake(14); g.buzz('fall'); g.fx.text(g.area.x + g.area.w / 2, g.area.y + g.area.h * .4, g.name(f) + ' t\'a eu', { size: 28, color: g.color(f) }); } }
    if (d.w !== undefined) { this.ph = 'fin'; this.win = d.w; this.end = now; for (const id in d.who) { const e = this.l[d.who[id]]; if (e) e.id = +id; } const me = d.w === g.id; if (me) { chord(4, 5, 1); g.buzz('heavy'); g.gain(5, g.area.x + g.area.w / 2, g.area.y + g.area.h * .45, { size: 52 }); } else g.sfx(d.w === null ? 'pass' : 'lose', { vol: .5 }); }
  }
  /** Le terrain et les deux boutons : courir à gauche, marcher à droite. */
  get lay() { const A = this.g.area, land = A.w > A.h * 1.05; if (land) { const b = Math.min(112, A.w * .19); return { F: { x: A.x + b + 8, y: A.y + 6, w: A.w - 2 * b - 16, h: A.h - 16 }, run: { x: A.x, y: A.y + A.h - b - 14, w: b, h: b }, walk: { x: A.x + A.w - b, y: A.y + A.h - b - 14, w: b, h: b } }; } const h = Math.min(104, A.h * .17), w = (A.w - 12) / 3; return { F: { x: A.x, y: A.y + 4, w: A.w, h: A.h - h - 22 }, run: { x: A.x, y: A.y + A.h - h - 6, w, h }, walk: { x: A.x + w + 12, y: A.y + A.h - h - 6, w: w * 2, h } }; }
  spot(i, F = this.lay.F) { const z = (F.h - 10) / N, h = Math.min(z * 1.02, 46); return { x: F.x + h * .55 + (F.w - h * 1.1 - 20) * Math.min(1.03, this.l[i].x), y: F.y + 5 + (i + 1) * z - z * .1, h, z }; }
  near(p) { const F = this.lay.F; let best = null, q = 46; this.l.forEach((e, i) => { if (e.fall || i === this.me) return; const s = this.spot(i, F), d = Math.hypot((p.x - s.x) * .8, p.y - s.y + s.h * .45); if (d < q) { q = d; best = i; } }); return best; }
  get alive() { return this.ph === 'course' && this.me !== null && this.me !== undefined && !this.l[this.me]?.fall; }
  down(p) { if (!this.alive) return; const { run, walk } = this.lay; for (const [k, b] of [[2, run], [1, walk]]) if (inRect(p, b, 8)) { this.keys.set(p.id, k); this.push(); this.g.buzz('tick'); return; } if (this.used) { this.g.sfx('tick', { vol: .4 }); return; } if (this.g.now() < this.at) return; this.sight = { id: p.id, i: this.near(p) }; if (this.sight.i !== null) this.g.sfx('pick', { vol: .4 }); }
  move(p) { const s = this.sight; if (s?.id === p.id) { const i = this.near(p); if (i !== s.i) { s.i = i; if (i !== null) this.g.buzz('tick'); } return; } if (this.keys.has(p.id)) { const { run, walk } = this.lay, k = inRect(p, run, 14) ? 2 : inRect(p, walk, 14) ? 1 : this.keys.get(p.id); if (k !== this.keys.get(p.id)) { this.keys.set(p.id, k); this.push(); } } }
  up(p) { const s = this.sight; if (s && s.id === p.id) { this.sight = null; if (s.i !== null && this.alive && !this.used) { this.used = true; this.g.send({ f: s.i }); } } if (this.keys.delete(p.id)) this.push(); }
  cancel() { this.sight = null; this.keys.clear(); this.push(); }
  key(e) { const k = { ArrowRight: 1, ' ': 1, Shift: 2, ArrowUp: 2 }[e.key]; if (k) { this.keys.set('k', this.keys.get('k') === k ? 0 : k); this.push(); } }
  /** Le pas demandé, envoyé dès qu'il change. */
  push() { const v = this.alive ? Math.max(0, ...this.keys.values()) : 0; if (v !== this.said) { this.said = v; if (this.g.live()) this.g.send({ g: v }); } }
  draw(c, dt) {
    const g = this.g, now = performance.now(), { F, run, walk } = this.lay, z = (F.h - 10) / N, wait = this.at - g.now(); if (this.r < 0) return; if (this.pilot && this.alive && wait < 0 && now > (this.pt ?? 0)) { const k = this.said ? 0 : 1; this.pt = now + (k ? 800 + Math.random() * 1800 : 300 + Math.random() * 1000); this.keys.clear(); if (k) this.keys.set('p', this.l[this.me].x > .8 ? 2 : 1); this.push(); }
    if (wait < 0 && !this.off) { this.off = true; g.sfx('go', { vol: .7 }); this.said = 0; this.push(); } if (wait > 0) this.off = false;
    c.fillStyle = T.panel; rrect(c, F.x, F.y, F.w, F.h, 16); c.fill(); for (let i = 1; i < N; i += 2) { c.fillStyle = T.cell; c.globalAlpha = .55; rrect(c, F.x + 4, F.y + 5 + i * z, F.w - 8, z, 5); c.fill(); c.globalAlpha = 1; } const q = Math.min(9, z / 3); flag(c, F.x + F.w - q * 2 - 6, F.y + 8, q * 2, F.h - 16, q);
    this.l.forEach((e, i) => { if (!e.fall && this.ph === 'course' && wait < 0) e.x += WALK * [0, 1, RUN][e.g] * dt; e.x += (e.X - e.x) * Math.min(1, dt * 9); e.t += dt * [0, 10, 20][e.g]; const p = this.spot(i, F), me = i === this.me, show = e.id !== null && e.id !== undefined && (this.ph === 'fin' || e.fall), hot = me && now - this.born < 3400; if (me) { const k = hot ? 1.25 + Math.sin(now / 90) * .25 : 1, w = p.h * .8 * k; c.fillStyle = COL[SLOT[g.id]]; rrect(c, p.x - w / 2, p.y - 1, w, Math.max(4, z * .13), 3); c.fill(); if (hot) { c.beginPath(); const X = p.x + p.h * .85 + Math.sin(now / 110) * 4, Y = p.y - p.h * .45; c.moveTo(X, Y); c.lineTo(X + 13, Y - 8); c.lineTo(X + 13, Y + 8); c.fill(); } } const f = e.fall ? (now - e.fall) / 1000 : 0; if (f > 1.6 && this.ph === 'course') c.globalAlpha = Math.max(.3, 1 - (f - 1.6)); walker(c, p.x, p.y, p.h, { go: this.ph === 'course' && wait < 0 ? e.g : 0, t: e.t, hat: e.hat, coat: show ? COL[SLOT[e.id]] : BLUE, fall: f }); c.globalAlpha = 1; if (this.ph === 'fin' && show) { const n = e.id === g.id ? 'Toi' : g.name(e.id), left = e.x > .62; c.font = '700 13px Lexend, sans-serif'; const w = c.measureText(n).width + 16, X = left ? p.x - p.h * .55 - w : p.x + p.h * .55; c.fillStyle = COL[SLOT[e.id]]; rrect(c, X, p.y - p.h * .62, w, 20, 7); c.fill(); text(c, n, X + w / 2, p.y - p.h * .62 + 11, 13, onColor(e.id), { w: 700 }); } });
    const tr = this.trail; if (tr && now - tr.t < 500) { const p = this.spot(tr.i, F); sight(c, p.x, p.y - p.h * .45, p.h * (.5 + (now - tr.t) / 900), COL[SLOT[tr.f]]); } if (this.sight?.i !== null && this.sight) { const p = this.spot(this.sight.i, F); sight(c, p.x, p.y - p.h * .45, p.h * .55, COL[SLOT[g.id]]); }
    if (this.ph === 'fin') { const u = ease.back(clamp((now - this.end) / 300, 0, 1)), s = this.win === null ? 'Un passant gagne' : this.win === g.id ? 'Premier' : g.name(this.win) + ' gagne', x = F.x + F.w / 2, y = F.y + F.h / 2; c.font = '800 28px Lexend, sans-serif'; const w = Math.min(F.w - 20, c.measureText(s).width + 48 + (this.win === null ? 0 : 40)); c.save(); c.translate(x, y); c.scale(u, u); c.fillStyle = T.ink; rrect(c, -w / 2, -31, w, 62, 18); c.fill(); if (this.win !== null) block(c, -w / 2 + 18, -15, 30, SLOT[this.win]); text(c, s, this.win === null ? 0 : 20, 1, 28, T.bg, { w: 800, max: w - 40 }); c.restore(); }
    else if (wait > 0 && g.t() > -.5) text(c, 'Trouve-toi', F.x + F.w / 2, F.y + F.h / 2, 34, T.ink, { w: 800 });
    if (!g.plays) return; const on = this.alive && wait < 0; for (const [k, b, s] of [[2, run, 'Courir'], [1, walk, 'Marcher']]) { const down = on && this.said === k; c.globalAlpha = on ? 1 : .4; c.fillStyle = down ? COL[SLOT[g.id]] : k === 1 ? T.ink : T.panel; rrect(c, b.x, b.y + (down ? 2 : 0), b.w, b.h, 18); c.fill(); text(c, s, b.x + b.w / 2, b.y + b.h / 2 + (down ? 3 : 1), 19, down ? onColor(g.id) : k === 1 ? T.bg : T.ink, { w: 700 }); c.globalAlpha = 1; }
    // La balle : pleine, puis partie
    { const land = F.x > g.area.x + 1; c.globalAlpha = this.used ? .2 : 1; bullet(c, land ? run.x + run.w / 2 : F.x + F.w / 2, land ? run.y - 30 : F.y - 27, land ? 30 : 26); c.globalAlpha = 1; }
  }
}
const bullet = (c, x, y, h) => { c.fillStyle = COL[3]; rrect(c, x - h * .5, y - h * .19, h * .6, h * .38, h * .06); c.fill(); c.fillStyle = COL[7]; c.beginPath(); c.moveTo(x + h * .12, y - h * .19); c.quadraticCurveTo(x + h * .5, y - h * .16, x + h * .55, y); c.quadraticCurveTo(x + h * .5, y + h * .16, x + h * .12, y + h * .19); c.fill(); };
