// Totem : les cartes se retournent une à une. Dès que la tienne porte le même signe qu'une autre, attrape le totem le premier.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';

const KINDS = 15, FAM = 3, SECS = 75, INKS = [1, 2, 3, 5, 6, 7];
/** Les signes, par familles de trois qui se ressemblent. r : rayon. */
const sign = (c, k, r, col) => {
  c.fillStyle = c.strokeStyle = col; c.lineWidth = r * .24; c.lineCap = 'round'; c.lineJoin = 'round'; const poly = (n, R, a = -Math.PI / 2) => { c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(Math.cos(a + i * 2 * Math.PI / n) * R, Math.sin(a + i * 2 * Math.PI / n) * R); c.closePath(); }, ring = () => { c.beginPath(); c.arc(0, 0, r * .84, 0, 7); c.stroke(); }, f = k / FAM | 0, m = k % FAM;
  if (f === 0) { ring(); if (m === 0) { c.beginPath(); c.arc(0, 0, r * .36, 0, 7); } else if (m === 1) { c.beginPath(); c.rect(-r * .33, -r * .33, r * .66, r * .66); } else poly(3, r * .46); c.fill(); }
  else if (f === 1) { const n = [2, 2, 3][m], a = m === 1 ? Math.PI / 4 : 0; c.lineWidth = r * .32; for (let i = 0; i < n; i++) { const e = a + i * Math.PI / n; c.beginPath(); c.moveTo(Math.cos(e) * r * .8, Math.sin(e) * r * .8); c.lineTo(-Math.cos(e) * r * .8, -Math.sin(e) * r * .8); c.stroke(); } }
  else if (f === 2) { if (m === 1) poly(4, r * .98); else { c.beginPath(); c.rect(-r * .74, -r * .74, r * 1.48, r * 1.48); } c.stroke(); c.beginPath(); if (m === 2) c.rect(-r * .3, -r * .3, r * .6, r * .6); else c.arc(0, 0, r * .33, 0, 7); c.fill(); }
  else if (f === 3) { const n = 4 + m; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; c.beginPath(); c.arc(Math.cos(a) * r * .56, Math.sin(a) * r * .56, r * (.37 - m * .035), 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, r * .3, 0, 7); c.fill(); }
  else { for (let i = 0; i < 3; i++) { const w = m === 1 ? i !== 1 : m === 2 ? i !== 0 : i !== 2, y = (i - 1) * r * .62; c.lineWidth = r * .3; c.beginPath(); c.moveTo(-r * (w ? .78 : .22), y); c.lineTo(r * (w ? .78 : .22), y); c.stroke(); } }
};
/** Quatre flèches vers le milieu : cette carte-là est pour tout le monde. */
const all4 = (c, r, col) => { c.fillStyle = col; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(0, -r * .18); c.lineTo(-r * .34, -r * .58); c.lineTo(-r * .14, -r * .58); c.lineTo(-r * .14, -r * .98); c.lineTo(r * .14, -r * .98); c.lineTo(r * .14, -r * .58); c.lineTo(r * .34, -r * .58); c.closePath(); c.fill(); c.restore(); } };
const twins = (top, ids) => ids.filter(i => top[i] && top[i].f >= 0 && ids.some(j => j !== i && top[j]?.f === top[i].f));

export const totem = {
  id: 'totem', name: 'Totem', cat: 'adresse', secs: SECS, referee: true, trio: true, rule: 'Ta carte a le même signe qu\'une autre ? Attrape le totem.',
  how: 'Les cartes se retournent chacune à son tour. Seul le signe compte, la couleur est là pour tromper. Le premier à toucher marque deux points, l\'autre en perd un. Quatre flèches : tout le monde attrape. Toucher pour rien coûte un point.',
  art: Q(1, 6, 8, 'B', 1.2) + Q(15, 6, 8, 'R', 1.2) + L('M12 3V20', 'O', 4.4) + L('M8.500 21.500H15.500', 'K', 2.4) + L('M3.500 10H6.500M5 8.500V11.500M17.500 10H20.500M19 8.500V11.500', 'W', 1.6),
  demo: [5, (c, t) => { const l = [[4, 1, .3], [3, 2, 1.1], [3, 5, 1.9]], P = [[8, 12], [66, 12], [37, 64]]; pole(c, 50, t > 3 ? lerp(46, 58, ease.out(clamp((t - 3) / .4, 0, 1))) : 46, 11, t > 3 ? (t - 3) * 3 : 0); l.forEach(([f, k, at], i) => { const u = clamp((t - at) / .25, 0, 1), [x, y] = P[i], hot = i && t > 2; c.save(); c.translate(x + 13, y + 14); c.scale(Math.max(.04, Math.abs(1 - 2 * u)), 1); rrect(c, -13, -15, 26, 30, 4); c.fillStyle = u > .5 ? T.cell : T.ink; c.fill(); if (hot) { c.lineWidth = 2; c.strokeStyle = T.ink; c.stroke(); } if (u > .5) sign(c, f, 8.5, COL[k]); c.restore(); }); }],
  server(s) {
    const top = {}, lock = {}; let next = .9, who = s.rng.int(s.ids.length), no = 0, dry = 0, grab = null, late = null, cur = 0;
    const flip = t => {
      const l = s.alive(); if (l.length < 2) return; do who = (who + 1) % s.ids.length; while (!l.includes(s.ids[who])); const id = s.ids[who], O = l.filter(i => i !== id && top[i] && top[i].f >= 0), free = Array.from({ length: KINDS }, (_, i) => i).filter(f => !O.some(i => top[i].f === f)), q = s.rng(); let f, c = s.rng.pick(INKS); for (const i of l) if (top[i]?.f === -1) delete top[i];
      if (dry > 1 && q < .07) f = -1; else if (O.length && q < (dry > 4 ? .75 : .1 + .08 * dry)) f = top[s.rng.pick(O)].f; else if (O.length && q < .8) { const o = top[s.rng.pick(O)], near = free.filter(e => (e / FAM | 0) === (o.f / FAM | 0)); f = near.length ? s.rng.pick(near) : s.rng.pick(free); if (s.rng() < .6) c = o.c; } else f = s.rng.pick(free);
      top[id] = { f, c }; s.all({ c: [id, f, c], n: ++no }); cur = t; const hot = f === -1 || twins(top, l).length; dry = hot ? 0 : dry + 1; next = t + (hot ? 3 : lerp(1.55, .85, clamp(t / SECS, 0, 1)));
    };
    return {
      on(id, d) {
        const t = s.t(), l = s.alive(); if (!d.g || !l.includes(id) || lock[id] > t) return; if (late && late.until > t && late.ids.includes(id)) return; const every = l.some(i => top[i]?.f === -1), ok = every || twins(top, l).includes(id);
        if (!ok) { lock[id] = t + 1.1; if (s.score[id] > 0) s.add(id, -1); s.all({ x: id }); return; } if (!grab) grab = { l: [], at: t + .09, every }; if (!grab.l.some(e => e[1] === id)) grab.l.push([clamp(d.g, cur, t), id]);
      },
      lost(id) { delete top[id]; s.all({ off: id }); },
      tick(t) {
        if (grab && t >= grab.at) { const l = s.alive(), w = grab.l.sort((a, b) => a[0] - b[0])[0][1], out = grab.every ? [] : l.filter(i => i !== w && top[i] && top[i].f === top[w]?.f); s.add(w, 2); for (const i of out) if (s.score[i] > 0) s.add(i, -1); late = { until: t + .8, ids: grab.every ? l : [w, ...out] }; if (grab.every) { for (const i of l) if (top[i]?.f === -1) delete top[i]; } else for (const i of [w, ...out]) delete top[i]; s.all({ w, l: out, e: grab.every ? 1 : 0 }); grab = null; next = t + 1.25; }
        else if (t > next && !grab) flip(t);
      },
    };
  },
  client: g => new Table(g),
  bot(b) {
    const top = {}; let at = 1e9; return { on(_, d) { if (d.c) { const [id, f] = d.c; for (const i in top) if (top[i].f === -1) delete top[i]; top[id] = { f }; const ok = f === -1 || twins(top, b.ids).includes(b.id), fool = !ok && b.ids.some(i => i !== b.id && top[i] && top[b.id] && (id === i || id === b.id) && (top[i].f / FAM | 0) === (top[b.id].f / FAM | 0)); if (ok || fool && b.rng() < .1 * (1.1 - b.level)) at = b.t() + lerp(1.5, .62, b.level) * (.75 + b.rng() * .6); else at = 1e9; } if (d.w !== undefined) { at = 1e9; if (d.e) { for (const i in top) if (top[i].f === -1) delete top[i]; } else for (const i of [d.w, ...d.l]) delete top[i]; } if (d.off !== undefined) delete top[d.off]; }, tick(t) { if (t > at) { at = 1e9; b.send({ g: t }); } } };
  },
};
/** Le totem : un poteau de bois sculpté. a : son inclinaison. */
const pole = (c, x, y, r, a = 0) => { c.save(); c.translate(x, y + r * 1.5); c.rotate(a); c.translate(0, -r * 1.5); const w = r * 1.05; c.fillStyle = '#7A4A2B'; rrect(c, -w * .78, r * 1.25, w * 1.56, r * .42, r * .16); c.fill(); [['#DE7B34', -1.5, .95], ['#E4AF33', -.6, 1], ['#C5402D', .35, .95]].forEach(([k, Y, e]) => { c.fillStyle = k; rrect(c, -w * .5 * e, r * Y, w * e, r * .9, r * .2); c.fill(); }); c.fillStyle = '#16181D'; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * r * .22, -r * 1.12, r * .11, 0, 7); c.fill(); } c.fillRect(-r * .22, -r * .82, r * .44, r * .09); for (const d of [-1, 1]) { c.beginPath(); c.arc(d * r * .22, r * .72, r * .1, 0, 7); c.fill(); } c.restore(); };
class Table {
  constructor(g) { this.g = g; this.top = {}; this.go = null; this.lock = 0; }
  seats() {
    const g = this.g, A = g.area, ids = g.ids.filter(i => !g.outs.includes(i)), n = ids.length, me = Math.max(0, ids.indexOf(g.id)), land = A.w > A.h * 1.15, q = Math.min(A.w * (n > 4 ? .27 : .31), A.h * (land ? .28 : n > 4 ? .21 : .24), 138), out = {}; const rx = Math.min(A.w / 2 - q * .56, q * (land ? n > 4 ? 1.9 : 2.1 : 1.35)), ry = Math.min(A.h / 2 - q * (land ? .66 : .78), q * 1.85);
    ids.forEach((_, j) => { const id = ids[(me + j) % n], a = Math.PI / 2 + j / n * 2 * Math.PI; out[id] = { x: A.x + A.w / 2 + Math.cos(a) * rx, y: A.y + A.h / 2 - q * .06 + (land && n > 4 ? Math.sign(Math.sin(a)) : Math.sin(a)) * ry, q }; }); return out;
  }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.c) { const [id, f, c] = d.c; for (const i in this.top) if (this.top[i].f === -1) delete this.top[i]; this.top[id] = { f, c, t: now }; g.sfx('drop', { vol: id === g.id ? .7 : .35, rate: 1.2 }); if (id === g.id) g.buzz('tick'); }
    if (d.off !== undefined) delete this.top[d.off]; const S = this.seats(); if (d.x !== undefined) { const s = S[d.x]; if (s) g.gain(-1, s.x, s.y - 10, { size: d.x === g.id ? 38 : 24, color: COL[1] }); if (d.x === g.id) { this.lock = now + 1100; g.sfx('bad'); g.buzz('fall'); g.fx.shake(10); } }
    if (d.w !== undefined) {
      const gone = d.e ? Object.keys(this.top).filter(i => this.top[i].f === -1) : [d.w, ...d.l]; for (const i of gone) { const o = this.top[i]; if (o) { (this.away ??= []).push({ ...o, id: +i, t: now }); delete this.top[i]; } } this.go = { id: d.w, t: now }; const s = S[d.w], me = d.w === g.id; if (s) { g.gain(2, s.x, s.y - s.q * .3, { size: me ? 46 : 28, color: g.color(d.w) }); g.fx.burst(s.x, s.y, SLOT[d.w], me ? 18 : 8, 320, 9); }
      for (const i of d.l) if (S[i]) g.gain(-1, S[i].x, S[i].y, { size: i === g.id ? 34 : 20, color: COL[1] }); if (me) { chord(4, 5, .9); g.buzz('heavy'); } else if (d.l.includes(g.id)) { g.sfx('steal'); g.buzz('fall'); g.fx.shake(9); } else g.sfx('pass', { vol: .5 });
    }
  }
  down() { const g = this.g, now = performance.now(); if (!g.live() || now < this.lock || now - (this.hit ?? -999) < 250) return; this.hit = now; g.send({ g: +g.t().toFixed(3) }); g.sfx('tap', { vol: .7, rate: .8 }); g.buzz('click'); }
  key(e) { if (e.key === ' ' || e.key === 'Enter') this.down(); }
  card(c, x, y, q, o, now) {
    const u = clamp((now - o.t) / 190, 0, 1), k = Math.abs(1 - 2 * u), up = u > .5, w = q * .86, h = q * 1.04; c.save(); c.translate(x, y); c.scale(Math.max(.03, k), 1 + Math.sin(u * Math.PI) * .08); c.fillStyle = T.dark ? '#0B0D10' : '#C3C8D0'; rrect(c, -w / 2, -h / 2 + q * .05, w, h, q * .12); c.fill(); c.fillStyle = up ? '#FFFFFF' : T.dark ? '#E9EBEF' : '#16181D'; rrect(c, -w / 2, -h / 2, w, h, q * .12); c.fill(); if (up) o.f < 0 ? all4(c, q * .38, '#16181D') : sign(c, o.f, q * .31, COL[o.c]); c.restore();
  }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), S = this.seats(), cx = A.x + A.w / 2, cy = A.y + A.h / 2; if (this.pilot && g.live()) { const ids = g.ids.filter(i => !g.outs.includes(i)), ok = Object.values(this.top).some(o => o.f === -1) || twins(this.top, ids).includes(g.id); if (ok) { this.see ??= now; if (now - this.see > 760) { this.see = null; this.down(); } } else this.see = null; }
    for (const id of g.ids) {
      const s = S[id]; if (!s) continue; const { x, y, q } = s, o = this.top[id], me = id === g.id, w = q * .86, h = q * 1.04; c.strokeStyle = COL[SLOT[id]]; c.lineWidth = me ? 5 : 3.5; rrect(c, x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, q * .16); c.fillStyle = T.cell; c.fill(); c.stroke(); if (o) this.card(c, x, y, q, o, now); if (!me) { c.font = '700 13px Lexend, sans-serif'; const s = g.name(id), z = Math.min(w + 8, c.measureText(s).width + 18), Y = y + h / 2 + 8; c.fillStyle = COL[SLOT[id]]; rrect(c, x - z / 2, Y - 10, z, 21, 8); c.fill(); text(c, s, x, Y + 1, 13, onColor(id), { w: 700, max: z - 10 }); }
    }
    this.away = (this.away ?? []).filter(o => now - o.t < 420); for (const o of this.away) { const s = S[o.id], e = S[this.go?.id]; if (!s || !e) continue; const u = ease.io((now - o.t) / 420); c.globalAlpha = 1 - u * .7; this.card(c, lerp(s.x, e.x, u), lerp(s.y, e.y, u), s.q * (1 - u * .5), { ...o, t: 0 }, now); c.globalAlpha = 1; }
    // Le totem, qui bondit chez celui qui l'attrape, puis revient
    const r = Math.min(A.w * .1, A.h * .07, 44); let x = cx, y = cy, a = 0; if (this.go) { const e = (now - this.go.t) / 1000, s = S[this.go.id], u = e < .28 ? ease.out(e / .28) : e < .75 ? 1 : 1 - ease.io(clamp((e - .75) / .35, 0, 1)); if (s && u > 0) { x = lerp(cx, s.x, u * .72); y = lerp(cy, s.y, u * .72) - Math.sin(Math.min(1, e / .28) * Math.PI) * 26; a = Math.sin(Math.min(1, e / .28) * Math.PI * 2) * .5; } if (e > 1.2) this.go = null; } const p = clamp(1 - (now - (this.hit ?? -999)) / 160, 0, 1); if (now < this.lock) a += Math.sin(now / 28) * .06;
    c.fillStyle = T.dark ? 'rgba(0,0,0,.35)' : 'rgba(22,24,29,.12)'; c.beginPath(); c.ellipse(cx, cy + r * 1.6, r * 1.15, r * .32, 0, 0, 7); c.fill(); pole(c, x, y, r * (1 - p * .08), a);
    if (t < 7 && g.plays && !this.hit) text(c, 'Même signe que toi : touche', cx, A.y + A.h - 10, 16, T.sub, { w: 600, max: A.w - 20 });
  }
}
