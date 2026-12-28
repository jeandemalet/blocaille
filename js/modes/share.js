import { T, COL, SLOT, block, rrect, text, shade, heart } from '../core/theme.js';
import { rng, mix, clamp, ease, inRect } from '../core/util.js';
import { eyes } from '../core/mini.js';

/* ---------- Réflexe ----------
 * Tout s'allume au même instant sur l'horloge commune, et chacun mesure son propre temps :
 * le réseau n'avantage personne. L'hôte attend un court instant, puis classe. Six séries de trois, chacune avec sa règle. */
const RW = 4, RH = 5, EVENTS = 18, INKS = [1, 2, 3, 5], FORMS = 4, LATE = .55;
const SERIES = { forme: 'La forme montrée', intruse: 'L\'intruse', paire: 'Les deux pareilles', taille: ['La plus petite', 'La plus grande'], nombre: ['Le plus petit', 'Le plus grand'], attends: 'Attends-la', manque: 'Celle qui bouge' };
/** Une manche. l : [case, forme, couleur, taille, nombre, apparaît, disparaît] ; ok : les bonnes cases ; go : quand la bonne se montre. */
function round(r, m, k, cur, sens) {
  const n = 2 + Math.min(6, k / 3 | 0) + r.int(2), cells = r.shuffle([...Array(RW * RH).keys()]), all = r.shuffle(Array.from({ length: 16 }, (_, i) => [i >> 2, INKS[i & 3]])), other = () => { let f, c; do { f = r() < .5 ? cur.f : r.int(FORMS); c = r() < .5 ? cur.c : r.pick(INKS); } while (f === cur.f && c === cur.c); return [f, c]; }, one = (i, [f, c], z = 1, v = 0, a = 0, b = 0) => [cells[i], f, c, z, v, a, b];
  if (m === 'intruse') { const N = 7 + Math.min(8, k / 2 | 0), [A, B] = [all[0], all.find((a, i) => i && (a[0] === all[0][0]) !== (a[1] === all[0][1]))]; return { l: Array.from({ length: N }, (_, i) => one(i, i ? A : B)), ok: [cells[0]], go: 0 }; }
  if (m === 'paire') { const N = 5 + Math.min(4, k / 4 | 0); return { l: [one(0, all[0]), ...Array.from({ length: N }, (_, i) => one(i + 1, all[i]))], ok: [cells[0], cells[1]], go: 0 }; }
  if (m === 'taille') { const N = 4 + Math.min(4, k / 5 | 0), z = Array.from({ length: N }, (_, i) => sens ? 1.2 - (i ? .2 + i * .09 : 0) : .5 + (i ? .17 + i * .08 : 0)); return { l: z.map((z, i) => one(i, all[i], z)), ok: [cells[0]], go: 0 }; }
  if (m === 'nombre') { const N = 4 + Math.min(4, k / 5 | 0), v = r.shuffle(Array.from({ length: 89 }, (_, i) => i + 10)).slice(0, N), b = sens ? Math.max(...v) : Math.min(...v); return { l: v.map((v, i) => one(i, [1, all[i][1]], 1, v)), ok: [cells[v.indexOf(b)]], go: 0 }; }
  if (m === 'attends') { const N = 2 + r.int(6), u = 560 - Math.min(160, k * 9), l = []; for (let i = 0; i < N; i++) l.push(one(i % 5, other(), 1, 0, i * u, i * u + u * 1.25)); l.push(one(5, [cur.f, cur.c], 1, 0, N * u, 0)); return { l, ok: [cells[5]], go: N * u }; }
  if (m === 'manque') { const N = 6 + Math.min(6, k / 3 | 0); return { l: Array.from({ length: N }, (_, i) => one(i, all[i], 1, i ? 0 : -1)), ok: [cells[0]], go: 0 }; }
  const none = k > 2 && r() < .25; return { l: cells.slice(0, n).map((_, j) => one(j, !j && !none ? [cur.f, cur.c] : other())), ok: none ? [] : [cells[0]], go: 0 };
}
export const reflexe = {
  id: 'reflexe', name: 'Réflexe', rule: 'Une règle par série. Touche la bonne case avant les autres.', secs: 0, referee: true, rounds: true,
  how: 'Six séries de trois manches, chacune avec sa règle : la forme montrée, l\'intruse, les deux pareilles, la plus grande, le plus petit nombre, celle qu\'il faut attendre. Le plus rapide prend trois points, ceux qui le suivent de près un seul. Dans la série de la forme montrée, elle n\'est pas toujours là. Une erreur coûte un point et la manche. La dernière série compte double.',
  server(s) {
    const plan = [...s.rng.shuffle(['intruse', 'paire', 'taille', 'nombre', 'attends', 'manque']).slice(0, 5)]; plan.splice(s.rng.int(6), 0, 'forme'); let k = -1, cur = null, claims = {}, bad = new Set(), open = false, sens = 0;
    const next = () => {
      if (++k >= EVENTS) return s.end(.6);
      const r = s.rng, fresh = k % 3 === 0, m = plan[k / 3 | 0]; if (fresh) { cur = { f: r.int(FORMS), c: r.pick(INKS) }; sens = r.int(2); } claims = {}; bad = new Set();
      const q = round(r, m, k, cur, sens), at = Math.max(s.now(), s.at) + (fresh ? 1900 : 600) + r() * 1500, me = k; open = true; s.all({ e: k, at, m, sens, f: cur.f, c: cur.c, l: q.l, ok: q.ok, go: q.go });
      s.after((at - s.now() + q.go) / 1000 + (q.ok.length ? m === 'nombre' || m === 'paire' ? 4.5 : 3 : 1.5), () => me === k && open && close());
    };
    const close = () => { open = false; const l = Object.entries(claims).sort((a, b) => a[1] - b[1]), x = k >= EVENTS - 3 ? 2 : 1, w = l.map(([i, ms], j) => [+i, Math.round(ms), (j ? 1 : 3) * x]); for (const [i, , v] of w) s.add(i, v); s.all({ w, k }); s.after(w.length ? 1.05 : .85, next); };
    return {
      init: next,
      on(id, d) {
        if (d.k !== k || !open || bad.has(id) || claims[id]) return;
        if (d.bad) { bad.add(id); s.add(id, -1); s.all({ no: id, k }); } else { const first = !Object.keys(claims).length, me = k; claims[id] = clamp(+d.ms || 9999, 60, 9999); if (first) s.after(LATE, () => me === k && open && close()); }
        if (s.alive().every(i => bad.has(i) || claims[i])) close();
      },
    };
  },
  client: g => new Reflex(g),
  bot(b) {
    let k = -1, at = 1e15, hit = false, ms = 0;
    return {
      on(_, d) {
        if (d.e !== undefined) { k = d.e; const slow = { nombre: 620, paire: 560, taille: 180, intruse: 60, manque: 160, attends: -120 }[d.m] ?? 0; hit = d.ok.length > 0 && b.rng() > .07 * (1.15 - b.level); ms = 900 - b.level * 420 + b.rng() * 420 + d.l.length * 14 + slow * (1.3 - b.level * .6); at = hit || d.ok.length || b.rng() < .16 ? d.at + (hit ? d.go : d.go * .8) + ms : 1e15; }
        if (d.w !== undefined) at = 1e15;
      },
      tick() { if (b.now() >= at) { at = 1e15; b.send(hit ? { k, ms } : { k, bad: 1 }); } },
    };
  },
};
function form(c, f, x, y, r, col) {
  c.fillStyle = col; c.beginPath();
  if (f === 0) c.arc(x, y, r, 0, 7); else if (f === 1) c.rect(x - r * .88, y - r * .88, r * 1.76, r * 1.76);
  else if (f === 2) { c.moveTo(x, y - r); c.lineTo(x + r, y + r * .8); c.lineTo(x - r, y + r * .8); } else { c.moveTo(x - r, y + r * .5); c.arc(x, y + r * .5, r, Math.PI, 0); }
  c.closePath(); c.fill();
}
class Reflex {
  constructor(g) { this.g = g; this.t0 = 0; this.layout(); }
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar; this.nx = lie ? RH : RW; this.ny = lie ? RW : RH;
    if (lie) { this.q = Math.min((A.w - 176) / RH, (A.h - 14) / RW, 120); const w = this.q * RH; this.x = (A.w - w - 152) / 2 + 152; this.y = A.y + (A.h - this.q * RW) / 2; this.aim = { x: this.x - 86, y: A.y + A.h / 2 - 16, s: 96 }; return; }
    this.q = Math.min((A.w - 28) / RW, (A.h - 100) / RH, 100); this.x = (A.w - this.q * RW) / 2; this.y = A.y + 92 + (A.h - 92 - this.q * RH) / 2; this.aim = { x: this.x + 34, y: A.y + 42, s: 80 };
  }
  on(_, d) {
    const g = this.g;
    if (d.e !== undefined) { const fresh = !this.e || d.e % 3 === 0; this.e = d; this.seen = 0; this.done = false; this.win = null; if (fresh) { this.t0 = performance.now(); if (d.e) g.sfx('swish', { vol: .6 }); if (d.e === EVENTS - 3) { g.fx.text(g.W / 2, this.y + this.q * this.ny / 2, 'Compte double', { size: 34, color: COL[1] }); g.sfx('go', { vol: .5 }); } } g.side = `${d.e + 1} sur ${EVENTS}`; }
    if (d.no !== undefined && d.no !== g.id) g.sfx('tap', { rate: .7 });
    if (d.w !== undefined && this.e) {
      this.win = { w: d.w, t: performance.now() }; this.done = true; if (!d.w.length) return; const mine = d.w.find(x => x[0] === g.id), [w, ms] = d.w[0];
      if (w === g.id) { g.sfx('done', { vol: .9 }); g.buzz('heavy'); } else g.sfx(mine ? 'pop' : 'hit', { vol: .6 }); const p = this.mid(this.e.ok[0]); g.fx.burst(p.x, p.y, SLOT[w], 18, 260, 11); g.fx.text(p.x, p.y - 20, `${ms} ms`, { size: 24, color: g.color(w) }); if (mine) g.gain(mine[2], p.x, p.y + 26, { size: mine[2] > 2 ? 34 : 26 });
    }
  }
  mid(i) { const a = (i % RW + .5) * this.q, b = ((i / RW | 0) + .5) * this.q; return { x: this.x + (this.lie ? b : a), y: this.y + (this.lie ? a : b) }; }
  /** Une forme se voit entre son apparition et sa disparition. */
  shown(l, t) { return t >= l[5] && (!l[6] || t < l[6]); }
  down(p) {
    const g = this.g, e = this.e; if (!e || this.done || !this.seen) return; const x = Math.floor((p.x - this.x) / this.q), y = Math.floor((p.y - this.y) / this.q); if (x < 0 || y < 0 || x >= this.nx || y >= this.ny) return;
    const i = this.lie ? x * RW + y : y * RW + x, t = g.now() - e.at; if (!e.l.some(l => l[0] === i && this.shown(l, t))) return; this.done = true; this.mine = i;
    if (e.ok.includes(i)) { g.send({ k: e.e, ms: t - e.go }); g.sfx('tap'); g.buzz('click'); }
    else { g.send({ k: e.e, bad: 1 }); g.sfx('bad'); g.buzz('twice'); g.fx.shake(9); g.gain(-1, p.x, p.y, { color: COL[1], size: 34 }); }
  }
  /** Ce qu'il faut chercher : une image, et trois mots. */
  goal(c, e, now) {
    const m = this.aim, u = ease.back(clamp((now - this.t0) / 300, 0, 1)), s = m.s * .31 * u, F = (f, x, y, r, col) => form(c, f, m.x + x * s, m.y + y * s, r * s, COL[col]); c.fillStyle = T.panel; rrect(c, m.x - m.s / 2, m.y - m.s / 2, m.s, m.s, 14); c.fill();
    if (e.m === 'forme' || e.m === 'attends') F(e.f, 0, 0, 1, e.c); else if (e.m === 'intruse') { for (const [x, y] of [[-.6, -.6], [.6, -.6], [-.6, .6]]) F(0, x, y, .45, 5); F(1, .6, .6, .5, 1); } else if (e.m === 'paire') { F(2, -.62, 0, .55, 3); F(2, .62, 0, .55, 3); }
    else if (e.m === 'taille') { F(0, -.5, .1, .8, e.sens ? 1 : 0); F(0, .8, .5, .34, e.sens ? 0 : 1); if (e.sens) form(c, 0, m.x + .8 * s, m.y + .5 * s, .34 * s, T.line); else form(c, 0, m.x - .5 * s, m.y + .1 * s, .8 * s, T.line); } else if (e.m === 'nombre') { text(c, e.sens ? '9' : '1', m.x, m.y + 2, m.s * .6 * u, T.ink, { w: 800 }); } else F(1, Math.sin(now / 45) * .16, 0, .8, 2);
    const w = [].concat(SERIES[e.m])[e.m === 'taille' || e.m === 'nombre' ? e.sens : 0]; if (this.lie) text(c, w, m.x, m.y + m.s / 2 + 22, 18, T.ink, { w: 700, max: 150 }); else text(c, w, m.x + m.s / 2 + 14, m.y + 1, 25, T.ink, { w: 800, al: 'left', max: this.x + this.q * RW - m.x - m.s / 2 - 14 });
  }
  draw(c) {
    const g = this.g, e = this.e, now = performance.now(), q = this.q; c.fillStyle = T.panel; rrect(c, this.x - 6, this.y - 6, q * this.nx + 12, q * this.ny + 12, 14); c.fill();
    for (let i = 0; i < RW * RH; i++) { const p = this.mid(i); c.fillStyle = T.cell; rrect(c, p.x - q / 2 + 3, p.y - q / 2 + 3, q - 6, q - 6, q * .14); c.fill(); }
    if (!e) return; this.goal(c, e, now); const t = g.now() - e.at;
    if (t >= 0 && g.t() >= 0) { this.seen ||= now; for (const l of e.l) { const [i, f, col, z, v, a] = l, end = !!this.win, good = e.ok.includes(i); if (!(end && good) && !this.shown(l, t)) continue; const p = this.mid(i), k = ease.back(clamp((t - a) / 110, 0, 1)), wob = v < 0 ? Math.sin(t / 70) * q * .035 : 0; c.globalAlpha = end && !good ? .25 : 1; if (v > 0) { const w = (q - 6) * k; c.fillStyle = COL[col]; rrect(c, p.x - w / 2, p.y - w / 2, w, w, q * .14); c.fill(); text(c, String(v), p.x, p.y + 2, q * .44 * k, col === 3 ? '#16181D' : '#fff', { w: 800 }); } else form(c, f, p.x + wob, p.y, q * .3 * z * k, COL[col]); c.globalAlpha = 1; } }
    if (this.win && !this.win.w.length && now - this.win.t < 800) text(c, e.ok.length ? 'Personne' : 'Elle n\'y était pas', this.x + q * this.nx / 2, this.y + q * this.ny / 2, 26, T.ink, { w: 800 });
  }
}

/* ---------- Démineur ---------- */
const MW = 10, MH = 14, MINES = 26;
const around = i => { const x = i % MW, y = i / MW | 0, l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + b >= 0 && x + b < MW && y + a >= 0 && y + a < MH) l.push((y + a) * MW + x + b); return l; };
export const demineur = {
  id: 'demineur', name: 'Démineur', rule: 'Un champ pour tous : touche les cases sans mine. Appui long sur une mine : un drapeau, +3. Mine touchée : \u22125.', secs: 110, referee: true,
  server(s) {
    const mid = (MH >> 1) * MW + (MW >> 1), safe = new Set([mid, ...around(mid)]), mine = new Set();
    while (mine.size < MINES) { const i = s.rng.int(MW * MH); if (!safe.has(i)) mine.add(i); }
    const num = i => around(i).filter(j => mine.has(j)).length, st = new Int8Array(MW * MH); let left = MW * MH - MINES, flags = 0;
    const open = i => { const l = [], q = [i]; while (q.length) { const x = q.shift(); if (st[x] || mine.has(x)) continue; st[x] = 1; left--; const n = num(x); l.push([x, n]); if (!n) q.push(...around(x)); } return l; };
    return {
      init: () => s.all({ o: open(mid), w: -1 }),
      on(id, d) {
        const i = d.i; if (!Number.isInteger(i) || i < 0 || i >= MW * MH || st[i]) return;
        if (d.f && mine.has(i)) { st[i] = 2; flags++; s.add(id, 3); s.all({ fl: i, w: id }); }
        else if (d.f) { s.add(id, -3); s.all({ bad: i, w: id }); s.all({ o: open(i), w: -1 }); }
        else if (mine.has(i)) { st[i] = 3; flags++; s.add(id, -5); s.all({ m: i, w: id }); }
        else { const l = open(i); s.add(id, Math.min(l.length, 8)); s.all({ o: l, w: id }); }
        if (left <= 0 || flags >= MINES) s.end(1);
      },
    };
  },
  client: g => new Mines(g),
  bot(b) {
    const n = new Int8Array(MW * MH).fill(-1); let next = 2; // -2 : mine connue
    return {
      on(_, d) { if (d.o) for (const [i, v] of d.o) n[i] = v; if (d.fl !== undefined) n[d.fl] = -2; if (d.m !== undefined) { n[d.m] = -2; if (d.w === b.id) next = b.t() + 3; } },
      tick(t) {
        if (t < next) return; next = t + 3.6 - b.level * 2.2 + b.rng() * 1.6;
        for (const i of b.rng.shuffle([...n.keys()].filter(i => n[i] > 0))) { const a = around(i), u = a.filter(j => n[j] === -1), m = a.filter(j => n[j] === -2).length; if (!u.length) continue; if (n[i] === m) return b.send({ i: u[0] }); if (n[i] - m === u.length) return b.send({ i: u[0], f: 1 }); }
        const u = [...n.keys()].filter(i => n[i] === -1); if (u.length && b.rng() < .3) b.send({ i: b.rng.pick(u) });
      },
    };
  },
};
const DIGIT = ['', '#2C54A6', '#C5402D', '#6A5196', '#DE7B34', '#4B9AB3', '#C5402D', '#6A5196', '#C5402D'];
class Mines {
  constructor(g) { this.g = g; this.n = new Int8Array(MW * MH).fill(-1); this.who = new Int8Array(MW * MH).fill(-1); this.t = new Float64Array(MW * MH); this.stop = 0; this.flag = false; this.layout(); }
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar; this.nx = lie ? MH : MW; this.ny = lie ? MW : MH;
    if (lie) { this.q = Math.min((A.w - 144) / MH, (A.h - 10) / MW, 64); const w = this.q * MH; this.x = (A.w - w - 128) / 2; this.y = A.y + (A.h - this.q * MW) / 2; const x = this.x + w + 16, y = A.y + A.h / 2; this.b = [{ x, y: y - 68, w: 112, h: 62 }, { x, y: y + 6, w: 112, h: 62 }]; return; }
    this.q = Math.min((A.w - 18) / MW, (A.h - 78) / MH, 60); this.x = (A.w - this.q * MW) / 2; this.y = A.y + 4 + (A.h - 70 - this.q * MH) * .3;
    const y = this.y + this.q * MH + 14; this.b = [{ x: this.g.W / 2 - 126, y, w: 120, h: 50 }, { x: this.g.W / 2 + 6, y, w: 120, h: 50 }];
  }
  cell(p) { const x = Math.floor((p.x - this.x) / this.q), y = Math.floor((p.y - this.y) / this.q); return x < 0 || y < 0 || x >= this.nx || y >= this.ny ? -1 : this.lie ? x * MW + y : y * MW + x; }
  mid(i) { const a = (i % MW + .5) * this.q, b = ((i / MW | 0) + .5) * this.q; return { x: this.x + (this.lie ? b : a), y: this.y + (this.lie ? a : b) }; }
  down(p) {
    for (const k of [0, 1]) if (inRect(p, this.b[k], 6)) { this.flag = !!k; this.g.sfx('tap'); this.g.buzz('tick'); return; }
    if (performance.now() < this.stop) return; const i = this.cell(p); if (i >= 0 && this.n[i] === -1) this.hold = { i, id: p.id, t: performance.now(), x: p.x, y: p.y };
  }
  move(p) { const h = this.hold; if (h && h.id === p.id && Math.hypot(p.x - h.x, p.y - h.y) > this.q * .8) this.hold = null; }
  up(p) { const h = this.hold; if (!h || h.id !== p.id) return; this.hold = null; this.act(h.i, this.flag); }
  cancel() { this.hold = null; }
  act(i, f) { if (this.n[i] === -1) this.g.send(f ? { i, f: 1 } : { i }); }
  on(_, d) {
    const g = this.g, now = performance.now(), mine = d.w === g.id, mark = (i, v) => { this.n[i] = v; this.who[i] = d.w; this.t[i] = now; return this.mid(i); };
    if (d.o) { d.o.forEach(([i, v], k) => { this.n[i] = v; this.who[i] = d.w; this.t[i] = now + Math.min(k * 9, 260); }); if (d.w >= 0 && d.o.length) { g.sfx('dig', { vol: mine ? 1 : .35 }); if (mine) { const p = this.mid(d.o[0][0]); g.buzz('click'); g.gain(Math.min(d.o.length, 8), p.x, p.y, { size: 22 }); } } }
    if (d.fl !== undefined) { const p = mark(d.fl, -2); g.sfx('flag', { vol: mine ? 1 : .35 }); g.gain(3, p.x, p.y, { color: g.color(d.w), size: mine ? 30 : 20 }); if (mine) g.buzz('heavy'); }
    if (d.bad !== undefined && mine) { const p = this.mid(d.bad); g.sfx('bad'); g.buzz('twice'); g.gain(-3, p.x, p.y, { color: COL[1], size: 34 }); }
    if (d.m !== undefined) { const p = mark(d.m, -3); g.fx.burst(p.x, p.y, 1, 24, 330, 10); g.fx.ring(p.x, p.y, this.q * 3, 1); g.sfx('boom', { vol: mine ? 1 : .45 }); if (mine) { g.buzz('fall'); g.fx.shake(20); g.gain(-5, p.x, p.y, { color: COL[1], size: 40 }); this.stop = now + 1800; this.hold = null; } }
  }
  draw(c) {
    const g = this.g, { q, x: X, y: Y } = this, now = performance.now(), h = this.hold; if (h && now - h.t > 280) { this.hold = null; if (g.live()) this.act(h.i, !this.flag); }
    let done = 0; c.fillStyle = T.panel; rrect(c, X - 4, Y - 4, q * this.nx + 8, q * this.ny + 8, 10); c.fill();
    for (let i = 0; i < this.n.length; i++) {
      const { x: cx, y: cy } = this.mid(i), x = cx - q / 2, y = cy - q / 2, v = this.n[i], k = clamp((now - this.t[i]) / 170, 0, 1), w = this.who[i]; if (v < -1) done++;
      if (v === -1 || !k) { c.fillStyle = h?.i === i ? T.sub : T.dark ? '#4A505C' : '#B4BAC4'; rrect(c, x + 1.2, y + 1.2, q - 2.4, q - 2.4, q * .14); c.fill(); continue; }
      if (v >= 0) { if (w >= 0) { c.globalAlpha = .2; c.fillStyle = COL[SLOT[w]]; c.fillRect(x + .5, y + .5, q - 1, q - 1); c.globalAlpha = 1; } if (v) text(c, String(v), cx, cy + 1, q * .56 * ease.back(k), T.dark ? shade(DIGIT[v], .35) : DIGIT[v], { w: 700 }); continue; }
      const s = q * ease.back(k); block(c, x, y, q, v === -2 ? 8 : 1);
      if (v === -2) { c.fillStyle = COL[SLOT[w]]; c.beginPath(); c.moveTo(cx - s * .14, cy - s * .34); c.lineTo(cx + s * .32, cy - s * .13); c.lineTo(cx - s * .14, cy + s * .08); c.fill(); c.fillStyle = '#16181D'; c.fillRect(cx - s * .2, cy - s * .36, s * .08, s * .72); }
      else { c.fillStyle = '#16181D'; c.beginPath(); c.arc(cx, cy, s * .24, 0, 7); c.fill(); }
    }
    g.side = `${MINES - done} mines`;
    ['Creuser', 'Drapeau'].forEach((s, k) => { const b = this.b[k], on = this.flag === !!k; c.fillStyle = on ? T.ink : T.panel; rrect(c, b.x, b.y, b.w, b.h, 12); c.fill(); text(c, s, b.x + b.w / 2, b.y + b.h / 2 + 1, 16, on ? T.bg : T.sub, { w: 700 }); });
    if (now < this.stop) { c.globalAlpha = .55; c.fillStyle = T.bg; c.fillRect(X - 4, Y - 4, q * this.nx + 8, q * this.ny + 8); c.globalAlpha = 1; text(c, 'Sonné', X + q * this.nx / 2, Y + q * this.ny / 2, 36, COL[1], { w: 800 }); }
  }
}

/* ---------- Patate chaude ----------
 * Celui qui tient la bombe finit une épreuve, puis choisit à qui il la passe. Sept épreuves, trois bombes. */
const PATCH = 9, ASK = ['Dans l\'ordre', 'Toutes les cases', 'Le plus grand, puis le suivant', 'À rebours', 'Réveille les deux endormis', '', 'Tape, tape, tape'], MASH = 14, CHOOSE = 1400;
/** L'épreuve : dans l'ordre (0), une couleur (1), les deux plus grands (2), à rebours (3), les endormis (4), deux calculs (5), taper vite (6). court : la moitié seulement. */
function task(seed, n, court) {
  const r = rng(mix(seed, 3000 + n)), kind = rng(mix(seed, 3900 + (n / 7 | 0))).shuffle([0, 1, 2, 3, 4, 5, 6])[n % 7], l = r.shuffle([...Array(PATCH).keys()]), cut = court ? 2 : 0;
  if (kind === 0 || kind === 3) { const m = 5 - cut, L = l.slice(0, m); return { kind, seq: kind ? [...L].reverse() : L, lab: new Map(L.map((c, i) => [c, i + 1])) }; }
  if (kind === 1) return { kind, col: r.pick(INKS), seq: l.slice(0, 4 - cut), lab: new Map() };
  if (kind === 4) return { kind, seq: l.slice(0, court ? 1 : 2), lab: new Map(l.map(c => [c, ''])) };
  if (kind === 5) { const P = Array.from({ length: court ? 1 : 2 }, () => { const plus = r() < .55, a = r.range(4, 13) | 0, b = r.range(3, 10) | 0; return plus ? [`${a} + ${b}`, a + b] : [`${a + b} \u2212 ${b}`, a]; }); if (P[1] && P[1][1] === P[0][1]) P[1] = [`${P[0][1]} + 1`, P[0][1] + 1]; const good = P.map(p => p[1]), rest = r.shuffle(Array.from({ length: 21 }, (_, i) => i + 2).filter(v => !good.includes(v))), v = [...good, ...rest].slice(0, PATCH); return { kind, ask: P.map(p => p[0]), seq: good.map((_, i) => l[i]), lab: new Map(l.map((c, i) => [c, v[i]])) }; }
  if (kind === 6) return { kind, seq: Array(court ? MASH / 2 : MASH).fill(-1), lab: new Map() };
  const v = r.shuffle([...Array(60).keys()]).slice(0, PATCH).map(x => x + 12), top = [...v.keys()].sort((a, b) => v[b] - v[a]).slice(0, court ? 1 : 2); return { kind, seq: top, lab: new Map(v.map((x, i) => [i, x])) };
}
/** La bombe, sa mèche, et ce qu'elle est : 0 normale, 1 pressée, 2 muette. */
const bombe = (c, x, y, r, hot, sort, k = 1) => { c.fillStyle = hot || sort === 1 && !hot ? sort === 1 && hot ? T.ink : COL[1] : sort === 2 ? COL[8] : T.ink; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = T.ink; c.lineWidth = r * .17; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + r * .62, y - r * .72); c.quadraticCurveTo(x + r, y - r * 1.4, x + r * 1.4, y - r * 1.2); c.stroke(); if (sort === 2) return; c.fillStyle = COL[3]; c.beginPath(); c.arc(x + r * 1.4, y - r * 1.2, r * .16 + Math.random() * r * .12 * k, 0, 7); c.fill(); };
export const patate = {
  id: 'patate', name: 'Patate chaude', rule: 'Finis l\'épreuve, puis passe la bombe à qui tu veux avant qu\'elle saute.', secs: 0, last: true, referee: true, rounds: true, ownHud: true,
  how: 'Chacun a deux cœurs, trois à deux joueurs. Quand la bombe est chez toi, finis l\'épreuve, puis touche celui qui la reçoit ; si tu hésites, elle part au hasard. À trois joueurs ou plus, on ne la rend pas à celui qui vient de la donner. La bombe rouge est pressée, mais ses épreuves sont plus courtes. La bombe grise ne fait aucun bruit : impossible de savoir où elle en est. Le dernier debout gagne.',
  server(s) {
    const lives = Object.fromEntries(s.ids.map(i => [i, s.ids.length > 2 ? 2 : 3])); let n = 0, who = s.rng.pick(s.ids), boom = 0, on = false, t0 = 0, burst = 0, from = -1, sort = 0, bag = [];
    /** À qui la bombe peut aller : pas à celui qui vient de la donner, sauf à deux. */
    const reach = (id, back) => { const l = s.alive().filter(i => i !== id), m = l.filter(i => i !== back); return m.length ? m : l; };
    const next = (id, back) => { const l = reach(id, back); return l.length ? s.rng.pick(l) : id; };
    const give = (id, by = -1) => { from = by; who = id; n++; s.all({ h: id, n, t0, lives, by, b: sort, to: reach(id, by) }); };
    const light = () => { if (!s.alive().length) return; if (!s.alive().includes(who)) who = next(who); on = true; t0 = Math.max(s.now(), s.at); if (!bag.length) bag = s.rng.shuffle([0, 1, 2]); sort = burst ? bag.pop() : 0; boom = t0 + (sort === 1 ? 5000 + s.rng() * 4500 : (7000 + s.rng() * 9000) * Math.max(.4, 1 - burst * .1)); burst++; // la mèche raccourcit à chaque bombe
      give(who); };
    return {
      init: light, lost: id => { if (on && id === who && s.alive().length > 1) give(next(id)); },
      on(id, d) { if (!on || id !== who || d.n !== n) return; if (d.ok) { s.add(id, 1); const l = reach(id, from); give(l.includes(d.to) ? d.to : next(id, from), id); } else if (d.p !== undefined) s.all({ p: d.p, n }); },
      tick() {
        if (!on || s.now() < boom) return; on = false; const x = who; lives[x]--; s.all({ x, lives }); who = next(x); if (lives[x] <= 0) s.out(x);
        if (s.alive().length > (s.ids.length > 1 ? 1 : 0)) s.after(1.7, light);
      },
    };
  },
  client: g => new Potato(g),
  bot(b) {
    let n = 0, at = 1e15, p = 0, m = 5, l = [], lv = {}, foe = -1;
    return {
      on(_, d) {
        if (d.lives) lv = d.lives; if (d.h !== undefined) { at = 1e15; if (d.h === b.id) { n = d.n; p = 0; l = d.to ?? []; if (d.by >= 0) foe = d.by; const k = task(b.seed, n, d.b === 1); m = k.kind === 6 ? k.seq.length * .28 : k.kind === 5 || k.kind === 2 ? k.seq.length * 1.9 : k.kind === 4 ? k.seq.length * 1.3 : k.seq.length; at = Math.max(b.now(), b.at) + 500; } } if (d.x !== undefined) at = 1e15; },
      tick() {
        if (b.now() < at) return; if (++p >= m) { at = 1e15; const r = b.rng(), best = Math.max(...l.map(i => lv[i] ?? 0)), to = !l.length ? undefined : r < .35 && l.includes(foe) ? foe : r < .35 + b.level * .45 ? b.rng.pick(l.filter(i => (lv[i] ?? 0) === best)) : b.rng.pick(l); b.send({ n, ok: 1, to }); } else { b.send({ n, p: Math.round(p / m * 100) / 100 }); at = b.now() + 750 - b.level * 420 + b.rng() * 330; }
      },
    };
  },
};
class Potato {
  constructor(g) { this.g = g; this.h = null; this.p = 0; this.lv = {}; this.next = 0; this.b = 0; }
  box() { const A = this.g.area; if (this.g.bar) { const s = Math.min(A.w * .46, A.h - 48, 440); return { s, q: s / 3, x: A.w - s - Math.max(16, (A.w - s * 2.1) / 4), y: A.y + 40 + (A.h - 48 - s) / 2 }; } const s = Math.min(A.w - 40, A.h - 150, 400); return { s, q: s / 3, x: (A.w - s) / 2, y: A.y + A.h - s - 6 }; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.lives) this.lv = d.lives;
    if (d.h !== undefined) {
      const from = this.h; Object.assign(this, { h: d.h, n: d.n, t0: d.t0, p: 0, pt: now, from, dead: null, b: d.b, to: d.to, pick: 0 });
      if (d.h === g.id) { this.k = task(g.seed, d.n, d.b === 1); this.i = 0; this.done = new Map(); g.sfx('warn'); g.buzz('heavy'); } else { this.k = null; g.sfx(from === g.id ? 'pass' : 'tap'); }
    }
    if (d.p !== undefined && d.n === this.n) this.p = d.p;
    if (d.x !== undefined) { const m = this.at(d.x); this.dead = d.x; this.k = null; this.h = null; g.sfx('boom'); g.fx.shake(26); g.fx.burst(m.x, m.y, 1, 34, 460, 13); g.fx.burst(m.x, m.y, 3, 20, 360, 11); g.fx.ring(m.x, m.y, 180, 1); g.buzz(d.x === g.id ? 'fall' : 'click'); }
  }
  /** Joueurs en rangée, chacun à sa place. */
  at(id) { const g = this.g, i = g.ids.indexOf(id), wide = g.bar, w = Math.min(wide ? 110 : 999, ((wide ? this.box().x : g.W) - 24) / g.ids.length); return { x: (wide ? (this.box().x - w * g.ids.length) / 2 : 12) + (i + .5) * w, y: wide ? g.area.y + g.area.h * .46 : g.area.y + 26, w }; }
  /** Les cibles, une fois l'épreuve finie : une grande touche par joueur. */
  marks() { const b = this.box(), n = this.to.length, cols = n > 2 ? 2 : 1, rows = Math.ceil(n / cols), h = Math.min(b.s / rows, 130); return this.to.map((id, i) => ({ id, x: b.x + i % cols * b.s / cols + 4, y: b.y + (b.s - h * rows) / 2 + (i / cols | 0) * h + 4, w: b.s / cols - 8, h: h - 8 })); }
  /** La bombe part, chez celui qu'on a choisi ou n'importe où. */
  pass(to) { this.k = null; this.g.send({ n: this.n, ok: 1, to }); this.g.buzz('heavy'); }
  down(p) {
    const g = this.g, k = this.k; if (!k) return; if (this.pick) { const m = this.marks().find(m => inRect(p, m, 4)) ?? this.to.map(id => ({ id, ...this.at(id) })).find(a => Math.abs(p.x - a.x) < a.w / 2 && Math.abs(p.y - a.y) < 40); if (m) this.pass(m.id); return; }
    if (this.i >= k.seq.length) return; const b = this.box(), x = Math.floor((p.x - b.x) / b.q), y = Math.floor((p.y - b.y) / b.q); if (x < 0 || y < 0 || x > 2 || y > 2) return; const c = y * 3 + x;
    if (k.kind === 6) { this.hit = performance.now(); if (this.i % 3 === 0) g.fx.burst(p.x, p.y, 7, 5, 200, 6); } else { if (this.done.has(c) || !(k.kind === 1 || k.lab.has(c))) return; if (!(k.kind === 1 || k.kind === 4 ? k.seq.includes(c) : k.seq[this.i] === c)) { g.sfx('bad'); g.buzz('twice'); g.fx.shake(8); this.i = 0; this.done.clear(); this.pt = performance.now() - 120; g.send({ n: this.n, p: 0 }); return; } this.done.set(c, performance.now()); }
    this.i++; g.note(k.kind === 6 ? 1 + (this.i >> 1) : this.i + 1); g.buzz('click'); if (this.i < k.seq.length) { g.send({ n: this.n, p: Math.round(this.i / k.seq.length * 100) / 100 }); return; } if (this.to.length < 2) return this.pass(this.to[0]); this.pick = performance.now(); g.send({ n: this.n, p: 1 }); g.sfx('done', { vol: .6 });
  }
  draw(c) {
    const g = this.g, now = performance.now(), on = this.h !== null, el = on ? Math.max(0, (g.now() - this.t0) / 1000) : 0, mute = this.b === 2, nerve = mute ? 0 : el; if (this.pick && this.k && now - this.pick > CHOOSE) this.pass();
    if (on && !mute && g.t() > 0 && now > this.next) { this.next = now + Math.max(130, (this.b === 1 ? 420 : 620) - el * 30); g.sfx('tick', { rate: 1 + el * .03, vol: .8 }); }
    for (const id of g.ids) {
      const p = this.at(id), s = Math.min(46, p.w - 10), lv = this.lv[id] ?? 0; c.globalAlpha = g.outs.includes(id) ? .25 : 1; block(c, p.x - s / 2, p.y - s / 2, s, SLOT[id]); text(c, id === g.id ? 'Toi' : g.name(id), p.x, p.y + s / 2 + 13, 13, T.ink, { max: p.w - 4 });
      for (let i = 0; i < lv; i++) { c.fillStyle = COL[1]; heart(c, p.x + (i - (lv - 1) / 2) * 16, p.y + s / 2 + 31, 6.5); } c.globalAlpha = 1;
    }
    const hot = !mute && el > (this.b === 1 ? 4 : 6) && el * 3 % 1 < .5; if (on) { const a = this.at(this.from ?? this.h), z = this.at(this.h), f = ease.io(clamp((now - this.pt) / 260, 0, 1)); bombe(c, a.x + (z.x - a.x) * f + Math.sin(now / Math.max(24, 90 - nerve * 4)) * (mute ? 0 : 1 + nerve * .22), z.y - 36 - Math.sin(f * 3.14) * 40, 17 + nerve * .35, hot, this.b); }
    const b = this.box(), k = this.h === g.id && this.k, mid = b.x + b.s / 2;
    if (!k) {
      const m = this.dead != null ? (this.dead === g.id ? 'Boum, c\'est pour toi' : `Boum, ${g.name(this.dead)}`) : on ? `${g.name(this.h)} a la bombe` : '', y = b.y + b.s * .62; if (on) { const e = Math.min(nerve, 18), r = 52 + e * 1.4, x = mid + Math.sin(now / Math.max(24, 90 - e * 4)) * (mute ? 0 : 1 + e * .5), yy = y - r - 62; bombe(c, x, yy, r, hot, this.b); block(c, x - 22, yy - 22, 44, SLOT[this.h]); }
      text(c, m, mid, y, 24, T.ink, { w: 700, max: g.bar ? b.s + 24 : g.W - 30 }); if (on) { c.fillStyle = T.cell; rrect(c, mid - 100, y + 28, 200, 12, 6); c.fill(); if (this.p) { c.fillStyle = g.color(this.h); rrect(c, mid - 100, y + 28, Math.max(12, 200 * this.p), 12, 6); c.fill(); } if (this.b) text(c, this.b === 1 ? 'Bombe pressée' : 'Bombe muette', mid, y + 64, 17, T.sub, { w: 600 }); } return;
    }
    if (this.pick) {
      text(c, 'À qui ?', mid, b.y - 22, 22, T.ink, { w: 800 }); const u = 1 - clamp((now - this.pick) / CHOOSE, 0, 1), z = ease.back(clamp((now - this.pick) / 180, 0, 1));
      for (const m of this.marks()) { const s = Math.min(m.h * .5, 54), w = m.w * z, h = m.h * z; c.fillStyle = T.panel; rrect(c, m.x + (m.w - w) / 2, m.y + (m.h - h) / 2, w, h, 16); c.fill(); if (z < .7) continue; const tall = m.h > 96, X = tall ? m.x + m.w / 2 : m.x + 14 + s / 2, Y = tall ? m.y + m.h * .36 : m.y + m.h / 2; block(c, X - s / 2, Y - s / 2, s, SLOT[m.id]); if (tall) text(c, g.name(m.id), X, m.y + m.h * .78, 18, T.ink, { w: 700, max: m.w - 12 }); else text(c, g.name(m.id), X + s / 2 + 10, Y + 1, 18, T.ink, { w: 700, al: 'left', max: m.w - s - 34 }); const L = this.lv[m.id] ?? 0; for (let i = 0; i < L; i++) { c.fillStyle = COL[1]; heart(c, m.x + m.w - 16 - i * 16, m.y + 17, 6.5); } }
      c.fillStyle = T.line; rrect(c, mid - 80, b.y - 7, 160, 5, 2.5); c.fill(); c.fillStyle = COL[1]; rrect(c, mid - 80 * u, b.y - 7, 160 * u, 5, 2.5); c.fill(); return;
    }
    const ask = k.kind === 5 ? k.ask[Math.min(this.i, k.ask.length - 1)] : k.kind === 4 && k.seq.length < 2 ? 'Réveille l\'endormi' : k.kind === 2 && k.seq.length < 2 ? 'Le plus grand' : ASK[k.kind]; text(c, ask, mid - (k.kind === 1 ? 16 : 0), b.y - 22, k.kind === 5 ? 30 : 19, T.ink, { w: k.kind === 5 ? 800 : 700 }); if (k.kind === 1) { c.font = '700 19px Lexend, sans-serif'; const w = c.measureText(ASK[1]).width; block(c, mid + w / 2 - 6, b.y - 35, 25, k.col); }
    if (k.kind === 6) { const z = 1 - .07 * (1 - clamp((now - (this.hit ?? -999)) / 110, 0, 1)), s = (b.s - 8) * z, u = this.i / k.seq.length; c.fillStyle = T.cell; rrect(c, mid - s / 2, b.y + (b.s - s) / 2, s, s, b.q * .2); c.fill(); c.save(); c.beginPath(); c.roundRect(mid - s / 2, b.y + (b.s - s) / 2, s, s, b.q * .2); c.clip(); c.fillStyle = COL[7]; c.fillRect(mid - s / 2, b.y + (b.s + s) / 2 - s * u, s, s * u); c.restore(); text(c, String(k.seq.length - this.i), mid, b.y + b.s / 2 + 4, b.s * .4 * (2 - z), T.ink, { w: 800 }); return; }
    for (let i = 0; i < PATCH; i++) {
      const x = b.x + i % 3 * b.q, y = b.y + (i / 3 | 0) * b.q, d = this.done.get(i), u = d ? clamp((now - d) / 160, 0, 1) : 0, z = d && k.kind !== 4 ? 1 - ease.out(u) : ease.back(clamp((now - this.pt - i * 16) / 200, 0, 1)); c.fillStyle = T.cell; rrect(c, x + 3, y + 3, b.q - 6, b.q - 6, b.q * .14); c.fill(); if (z <= .01) continue;
      if (k.kind === 1) block(c, x, y, b.q, k.seq.includes(i) ? k.col : INKS.filter(v => v !== k.col)[(i * 7 + this.n) % 3], z);
      else if (k.kind === 4) { const nap = k.seq.includes(i) && !d, q = b.q * (d ? 1 + .12 * Math.sin(u * 3.14) : 1); block(c, x + (b.q - q) / 2, y + (b.q - q) / 2, q, INKS[(i * 5 + this.n) % 4], z); eyes(c, x + b.q / 2, y + b.q * .5, b.q * .13, nap ? 0 : Math.sin(now / 700 + i), nap ? 0 : -.2, nap || now % 3100 < 90 && i % 2 === (now / 3100 | 0) % 2); }
      else if (k.lab.has(i)) { const w = (b.q - 6) * z; c.fillStyle = COL[k.kind === 5 ? 6 : k.kind === 3 ? 7 : 2]; rrect(c, x + (b.q - w) / 2, y + (b.q - w) / 2, w, w, b.q * .14); c.fill(); text(c, String(k.lab.get(i)), x + b.q / 2, y + b.q / 2 + 2, b.q * .42 * z, k.kind === 3 ? '#16181D' : '#fff', { w: 800 }); }
    }
  }
}
