import { T, COL, SLOT, INK, STONE, block, tile, face, rrect, text, shade, heart, board } from '../core/theme.js';
import { rng, mix, clamp, ease, inRect } from '../core/util.js';

/* ---------- Réflexe ----------
 * Tout s'allume au même instant sur l'horloge commune, et chacun mesure son propre temps :
 * le réseau n'avantage personne. L'hôte attend un court instant et garde le plus rapide. */
const RW = 4, RH = 5, EVENTS = 18, INKS = [1, 2, 3, 5], FORMS = 4;
export const reflexe = {
  id: 'reflexe', name: 'Réflexe', rule: 'Touche la forme montrée en haut avant les autres. Parfois elle n\'y est pas.', secs: 0, referee: true, rounds: true,
  server(s) {
    let k = -1, cur = null, claims = {}, bad = new Set(), open = false;
    const next = () => {
      if (++k >= EVENTS) return s.end(.6);
      const r = s.rng; if (k % 3 === 0) cur = { f: r.int(FORMS), c: r.pick(INKS) }; claims = {}; bad = new Set();
      const n = 2 + Math.min(6, k / 3 | 0) + r.int(2), cells = r.shuffle([...Array(RW * RH).keys()]).slice(0, n), none = k > 2 && r() < .2;
      const l = cells.map((i, j) => { if (!j && !none) return [i, cur.f, cur.c]; let f, c; do { f = r() < .5 ? cur.f : r.int(FORMS); c = r() < .5 ? cur.c : r.pick(INKS); } while (f === cur.f && c === cur.c); return [i, f, c]; });
      const at = Math.max(s.now(), s.at) + (k % 3 === 0 ? 1500 : 650) + r() * 1500, me = k; open = true; s.all({ e: k, at, f: cur.f, c: cur.c, l });
      s.after((at - s.now()) / 1000 + (none ? 1.5 : 2.6), () => me === k && open && close(null));
    };
    const close = w => { open = false; if (w !== null) s.add(w, 2); s.all({ w, k, ms: w !== null ? Math.round(claims[w]) : 0 }); s.after(.75, next); };
    return {
      init: next,
      on(id, d) {
        if (d.k !== k || !open || bad.has(id)) return;
        if (d.bad) { bad.add(id); s.add(id, -1); s.all({ no: id, k }); if (bad.size >= s.alive().length) close(null); return; }
        const first = !Object.keys(claims).length, me = k; claims[id] = clamp(+d.ms || 9999, 60, 9999);
        if (first) s.after(.19, () => me === k && open && close(+Object.entries(claims).sort((a, b) => a[1] - b[1])[0][0]));
      },
    };
  },
  client: g => new Reflex(g),
  bot(b) {
    let k = -1, at = 1e15, hit = false, ms = 0;
    return {
      on(_, d) {
        if (d.e !== undefined) { k = d.e; hit = d.l.some(x => x[1] === d.f && x[2] === d.c); ms = 900 - b.level * 420 + b.rng() * 420 + d.l.length * 14; at = hit || b.rng() < .16 ? d.at + ms : 1e15; }
        if (d.w !== undefined) at = 1e15;
      },
      tick() { if (b.now() >= at) { at = 1e15; b.send(hit ? { k, ms } : { k, bad: 1 }); } },
    };
  },
};
function form(c, f, x, y, r, col) {
  if (r <= 0) return; c.lineJoin = 'round'; c.lineWidth = r * .3; c.strokeStyle = INK; c.fillStyle = col; c.beginPath();
  if (f === 0) c.arc(x, y, r, 0, 7); else if (f === 1) c.rect(x - r * .88, y - r * .88, r * 1.76, r * 1.76);
  else if (f === 2) { c.moveTo(x, y - r); c.lineTo(x + r, y + r * .8); c.lineTo(x - r, y + r * .8); } else { c.moveTo(x - r, y + r * .5); c.arc(x, y + r * .5, r, Math.PI, 0); }
  c.closePath(); c.stroke(); c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(14,8,46,.2)'; c.fillRect(x - r, y + r * .5, 2 * r, r); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(x - r * .28, y - r * .5, r * .3, r * .13, -.5, 0, 7); c.fill(); c.restore();
}
class Reflex {
  constructor(g) { this.g = g; this.t0 = 0; this.layout(); }
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar; this.nx = lie ? RH : RW; this.ny = lie ? RW : RH;
    if (lie) { this.q = Math.min((A.w - 140) / RH, (A.h - 14) / RW, 120); const w = this.q * RH; this.x = (A.w - w - 116) / 2 + 116; this.y = A.y + (A.h - this.q * RW) / 2; this.aim = { x: this.x - 68, y: A.y + A.h / 2, s: 96 }; return; }
    this.q = Math.min((A.w - 28) / RW, (A.h - 100) / RH, 100); this.x = (A.w - this.q * RW) / 2; this.y = A.y + 92 + (A.h - 92 - this.q * RH) / 2; this.aim = { x: A.w / 2, y: A.y + 40, s: 80 };
  }
  on(_, d) {
    const g = this.g;
    if (d.e !== undefined) { const fresh = !this.e || this.e.f !== d.f || this.e.c !== d.c; this.e = d; this.seen = 0; this.done = false; this.win = null; if (fresh) { this.t0 = performance.now(); if (d.e) g.sfx('swish', { vol: .6 }); } g.side = `${d.e + 1} sur ${EVENTS}`; }
    if (d.no !== undefined && d.no !== g.id) g.sfx('tap', { rate: .7 });
    if (d.w !== undefined && this.e) {
      this.win = { id: d.w, ms: d.ms, t: performance.now() }; this.done = true; if (d.w === null) return;
      if (d.w === g.id) { g.sfx('done', { vol: .9 }); g.buzz('heavy'); } else g.sfx('hit', { vol: .6 });
      const h = this.e.l.find(x => x[1] === this.e.f && x[2] === this.e.c); if (h) { const p = this.mid(h[0]); g.fx.burst(p.x, p.y, SLOT[d.w], 18, 260, 11); g.fx.text(p.x, p.y - 20, `${d.ms} ms`, { size: 24, color: g.color(d.w) }); }
    }
  }
  mid(i) { const a = (i % RW + .5) * this.q, b = ((i / RW | 0) + .5) * this.q; return { x: this.x + (this.lie ? b : a), y: this.y + (this.lie ? a : b) }; }
  down(p) {
    const g = this.g, e = this.e; if (!e || this.done || !this.seen) return; const x = Math.floor((p.x - this.x) / this.q), y = Math.floor((p.y - this.y) / this.q); if (x < 0 || y < 0 || x >= this.nx || y >= this.ny) return;
    const h = e.l.find(l => l[0] === (this.lie ? x * RW + y : y * RW + x)); if (!h) return; this.done = true;
    if (h[1] === e.f && h[2] === e.c) { g.send({ k: e.e, ms: g.now() - e.at }); g.sfx('tap'); g.buzz('click'); }
    else { g.send({ k: e.e, bad: 1 }); g.sfx('bad'); g.buzz('twice'); g.fx.shake(9); g.gain(-1, p.x, p.y, { color: COL[1], size: 34 }); }
  }
  draw(c) {
    const g = this.g, e = this.e, now = performance.now(), q = this.q; board(c, this.x - 6, this.y - 6, q * this.nx + 12, q * this.ny + 12, 14);
    for (let i = 0; i < RW * RH; i++) { const p = this.mid(i); c.fillStyle = T.cell; rrect(c, p.x - q / 2 + 3, p.y - q / 2 + 3, q - 6, q - 6, q * .14); c.fill(); }
    if (!e) return; const m = this.aim; board(c, m.x - m.s / 2, m.y - m.s / 2, m.s, m.s, 14); form(c, e.f, m.x, m.y, m.s * .31 * ease.back(clamp((now - this.t0) / 300, 0, 1)), COL[e.c]);
    const t = g.now() - e.at;
    if (t >= 0 && g.t() >= 0) { this.seen ||= now; const z = ease.back(clamp(t / 110, 0, 1)); for (const [i, f, col] of e.l) { const p = this.mid(i); c.globalAlpha = this.win && !(f === e.f && col === e.c) ? .25 : 1; form(c, f, p.x, p.y, q * .3 * z, COL[col]); c.globalAlpha = 1; } }
    if (this.win?.id === null && now - this.win.t < 700) text(c, e.l.some(x => x[1] === e.f && x[2] === e.c) ? 'Personne' : 'Elle n\'y était pas', this.x + q * this.nx / 2, this.y + q * this.ny / 2, 26, T.ink, { w: 800 });
  }
}

/* ---------- Démineur ---------- */
const MW = 10, MH = 14, MINES = 26;
const around = i => { const x = i % MW, y = i / MW | 0, l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + b >= 0 && x + b < MW && y + a >= 0 && y + a < MH) l.push((y + a) * MW + x + b); return l; };
export const demineur = {
  id: 'demineur', name: 'Démineur', rule: 'Un champ pour tous. Appui long : drapeau, +3. Mine : \u22125.', secs: 110, referee: true,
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
    let done = 0; board(c, X - 4, Y - 4, q * this.nx + 8, q * this.ny + 8, 10);
    for (let i = 0; i < this.n.length; i++) {
      const { x: cx, y: cy } = this.mid(i), x = cx - q / 2, y = cy - q / 2, v = this.n[i], k = clamp((now - this.t[i]) / 170, 0, 1), w = this.who[i]; if (v < -1) done++;
      if (v === -1 || !k) { tile(c, x, y, q, h?.i === i ? 6 : 2); continue; }
      if (v >= 0) { if (w >= 0) { c.globalAlpha = .2; c.fillStyle = COL[SLOT[w]]; c.fillRect(x + .5, y + .5, q - 1, q - 1); c.globalAlpha = 1; } if (v) text(c, String(v), cx, cy + 1, q * .56 * ease.back(k), T.dark ? shade(DIGIT[v], .35) : DIGIT[v], { w: 700 }); continue; }
      const s = q * ease.back(k); tile(c, x, y, q, v === -2 ? 2 : 1);
      if (v === -2) { c.fillStyle = SLOT[w] === 2 ? '#fff' : COL[SLOT[w]]; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineWidth = s * .1; c.beginPath(); c.moveTo(cx - s * .16, cy - s * .34); c.lineTo(cx + s * .32, cy - s * .12); c.lineTo(cx - s * .16, cy + s * .1); c.closePath(); c.stroke(); c.fill(); c.fillStyle = INK; c.fillRect(cx - s * .24, cy - s * .39, s * .11, s * .72); }
      else { c.fillStyle = '#15102E'; c.beginPath(); c.arc(cx, cy, s * .24, 0, 7); c.fill(); }
    }
    g.side = `${MINES - done} mines`;
    ['Creuser', 'Drapeau'].forEach((s, k) => { const b = this.b[k], on = this.flag === !!k; board(c, b.x, b.y, b.w, b.h, 14, on ? COL[3] : '#6A4BF6'); text(c, s, b.x + b.w / 2, b.y + b.h / 2, 20, '#fff', { w: 700 }); });
    if (now < this.stop) { c.globalAlpha = .55; c.fillStyle = T.bg; c.fillRect(X - 4, Y - 4, q * this.nx + 8, q * this.ny + 8); c.globalAlpha = 1; text(c, 'Sonné', X + q * this.nx / 2, Y + q * this.ny / 2, 36, COL[1], { w: 800 }); }
  }
}

/* ---------- Patate chaude ---------- */
const PATCH = 9, ASK = ['Dans l\'ordre', 'Toutes les cases', 'Le plus grand, puis le suivant'];
/** Épreuve à finir pour passer la bombe : dans l'ordre (0), toutes celles d'une couleur (1), les deux plus grands (2). */
function task(seed, n) {
  const r = rng(mix(seed, 3000 + n)), kind = r.int(3), l = r.shuffle([...Array(PATCH).keys()]);
  if (kind === 0) return { kind, seq: l.slice(0, 5), lab: new Map(l.slice(0, 5).map((c, i) => [c, i + 1])) };
  if (kind === 1) return { kind, col: r.pick(INKS), seq: l.slice(0, 4), lab: new Map() };
  const v = r.shuffle([...Array(60).keys()]).slice(0, PATCH).map(x => x + 12), top = [...v.keys()].sort((a, b) => v[b] - v[a]).slice(0, 2);
  return { kind, seq: top, lab: new Map(v.map((x, i) => [i, x])) };
}
export const patate = {
  id: 'patate', name: 'Patate chaude', rule: 'Finis l\'épreuve pour passer la bombe avant qu\'elle saute.', secs: 0, last: true, referee: true, rounds: true, ownHud: true,
  server(s) {
    const lives = Object.fromEntries(s.ids.map(i => [i, s.ids.length > 2 ? 2 : 3])); let n = 0, who = s.rng.pick(s.ids), boom = 0, on = false, t0 = 0, burst = 0;
    const next = from => { const l = s.alive().filter(i => i !== from); return l.length ? s.rng.pick(l) : from; };
    const give = id => { who = id; n++; s.all({ h: id, n, t0, lives }); };
    const light = () => { if (!s.alive().length) return; if (!s.alive().includes(who)) who = next(who); on = true; t0 = Math.max(s.now(), s.at); boom = t0 + (7000 + s.rng() * 9000) * Math.max(.4, 1 - burst++ * .1); // la mèche raccourcit à chaque bombe
      give(who); };
    return {
      init: light, lost: id => { if (on && id === who && s.alive().length > 1) give(next(id)); },
      on(id, d) { if (!on || id !== who || d.n !== n) return; if (d.ok) { s.add(id, 1); give(next(id)); } else if (d.p !== undefined) s.all({ p: d.p, n }); },
      tick() {
        if (!on || s.now() < boom) return; on = false; const x = who; lives[x]--; s.all({ x, lives }); who = next(x); if (lives[x] <= 0) s.out(x);
        if (s.alive().length > (s.ids.length > 1 ? 1 : 0)) s.after(1.7, light);
      },
    };
  },
  client: g => new Potato(g),
  bot(b) {
    let n = 0, at = 1e15, p = 0;
    return {
      on(_, d) { if (d.h !== undefined) { at = 1e15; if (d.h === b.id) { n = d.n; p = 0; at = Math.max(b.now(), b.at) + 500; } } if (d.x !== undefined) at = 1e15; },
      tick() { if (b.now() < at) return; if (++p >= 5) { at = 1e15; b.send({ n, ok: 1 }); } else { b.send({ n, p: p / 5 }); at = b.now() + 750 - b.level * 420 + b.rng() * 330; } },
    };
  },
};
class Potato {
  constructor(g) { this.g = g; this.h = null; this.p = 0; this.lv = {}; this.next = 0; }
  box() { const A = this.g.area; if (this.g.bar) { const s = Math.min(A.w * .46, A.h - 48, 440); return { s, q: s / 3, x: A.w - s - Math.max(16, (A.w - s * 2.1) / 4), y: A.y + 40 + (A.h - 48 - s) / 2 }; } const s = Math.min(A.w - 40, A.h - 150, 400); return { s, q: s / 3, x: (A.w - s) / 2, y: A.y + A.h - s - 6 }; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.lives) this.lv = d.lives;
    if (d.h !== undefined) {
      const from = this.h; Object.assign(this, { h: d.h, n: d.n, t0: d.t0, p: 0, pt: now, from, dead: null });
      if (d.h === g.id) { this.k = task(g.seed, d.n); this.i = 0; this.done = new Map(); g.sfx('warn'); g.buzz('heavy'); } else { this.k = null; g.sfx(from === g.id ? 'pass' : 'tap'); }
    }
    if (d.p !== undefined && d.n === this.n) this.p = d.p;
    if (d.x !== undefined) { const m = this.at(d.x); this.dead = d.x; this.k = null; this.h = null; g.sfx('boom'); g.fx.shake(26); g.fx.burst(m.x, m.y, 1, 34, 460, 13); g.fx.burst(m.x, m.y, 3, 20, 360, 11); g.fx.ring(m.x, m.y, 180, 1); g.buzz(d.x === g.id ? 'fall' : 'click'); }
  }
  /** Joueurs en rangée, chacun à sa place. */
  at(id) { const g = this.g, i = g.ids.indexOf(id), wide = g.bar, w = Math.min(wide ? 110 : 999, ((wide ? this.box().x : g.W) - 24) / g.ids.length); return { x: (wide ? (this.box().x - w * g.ids.length) / 2 : 12) + (i + .5) * w, y: wide ? g.area.y + g.area.h * .46 : g.area.y + 26, w }; }
  down(p) {
    const g = this.g, k = this.k; if (!k || this.i >= k.seq.length) return; const b = this.box(), x = Math.floor((p.x - b.x) / b.q), y = Math.floor((p.y - b.y) / b.q); if (x < 0 || y < 0 || x > 2 || y > 2) return;
    const c = y * 3 + x; if (this.done.has(c) || !(k.kind === 1 || k.lab.has(c))) return;
    if (!(k.kind === 1 ? k.seq.includes(c) : k.seq[this.i] === c)) { g.sfx('bad'); g.buzz('twice'); g.fx.shake(8); this.i = 0; this.done.clear(); g.send({ n: this.n, p: 0 }); return; }
    this.done.set(c, performance.now()); this.i++; g.note(this.i + 1); g.buzz('click'); g.send(this.i >= k.seq.length ? { n: this.n, ok: 1 } : { n: this.n, p: this.i / k.seq.length });
  }
  draw(c) {
    const g = this.g, now = performance.now(), on = this.h !== null, el = on ? Math.max(0, (g.now() - this.t0) / 1000) : 0;
    if (on && g.t() > 0 && now > this.next) { this.next = now + Math.max(130, 620 - el * 30); g.sfx('tick', { rate: 1 + el * .03, vol: .8 }); }
    for (const id of g.ids) {
      const p = this.at(id), s = Math.min(46, p.w - 10), lv = this.lv[id] ?? 0; c.globalAlpha = g.outs.includes(id) ? .25 : 1; face(c, id, p.x - s / 2, p.y - s / 2, s); text(c, id === g.id ? 'Toi' : g.name(id), p.x, p.y + s / 2 + 13, 13, T.ink, { max: p.w - 4 });
      for (let i = 0; i < lv; i++) { c.fillStyle = COL[1]; heart(c, p.x + (i - (lv - 1) / 2) * 16, p.y + s / 2 + 31, 6.5); } c.globalAlpha = 1;
    }
    if (on) {
      const a = this.at(this.from ?? this.h), z = this.at(this.h), f = ease.io(clamp((now - this.pt) / 260, 0, 1)), r = 17 + el * .35, x = a.x + (z.x - a.x) * f + Math.sin(now / Math.max(24, 90 - el * 4)) * (1 + el * .22), y = z.y - 36 - Math.sin(f * 3.14) * 40;
      c.fillStyle = el > 6 && el * 3 % 1 < .5 ? COL[1] : T.ink; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = T.ink; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x + r * .6, y - r * .7); c.quadraticCurveTo(x + r, y - r * 1.5, x + r * 1.5, y - r * 1.3); c.stroke(); c.fillStyle = COL[3]; c.beginPath(); c.arc(x + r * 1.5, y - r * 1.3, 4 + Math.random() * 3, 0, 7); c.fill();
    }
    const b = this.box(), k = this.h === g.id && this.k;
    if (!k) {
      const m = this.dead != null ? (this.dead === g.id ? 'Boum, c\'est pour toi' : `Boum, ${g.name(this.dead)}`) : on ? `${g.name(this.h)} a la bombe` : '', y = b.y + b.s * .62, mid = b.x + b.s / 2; if (on) { const e = Math.min(el, 18), r = 52 + e * 1.4, x = mid + Math.sin(now / Math.max(24, 90 - e * 4)) * (1 + e * .5), yy = y - r - 62; c.fillStyle = e > 6 && e * 3 % 1 < .5 ? COL[1] : T.ink; c.beginPath(); c.arc(x, yy, r, 0, 7); c.fill(); c.strokeStyle = T.ink; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + r * .62, yy - r * .72); c.quadraticCurveTo(x + r, yy - r * 1.4, x + r * 1.4, yy - r * 1.2); c.stroke(); c.fillStyle = COL[3]; c.beginPath(); c.arc(x + r * 1.4, yy - r * 1.2, 9 + Math.random() * 6, 0, 7); c.fill(); face(c, this.h, x - 28, yy - 28, 56); }
      text(c, m, mid, y, 28, '#fff', { w: 700, max: g.bar ? b.s + 24 : g.W - 30 });
      if (on) { board(c, mid - 100, y + 28, 200, 12, 6, T.cell); if (this.p) { c.fillStyle = g.color(this.h); rrect(c, mid - 100, y + 28, 200 * this.p, 12, 6); c.fill(); } } return;
    }
    const mid = b.x + b.s / 2; text(c, ASK[k.kind], mid - (k.kind === 1 ? 16 : 0), b.y - 24, 24, '#fff', { w: 700 }); if (k.kind === 1) { const w = c.measureText(ASK[1]).width; block(c, mid + w / 2 - 6, b.y - 35, 25, k.col); }
    for (let i = 0; i < PATCH; i++) {
      const x = b.x + i % 3 * b.q, y = b.y + (i / 3 | 0) * b.q, d = this.done.get(i), z = d ? 1 - ease.out(clamp((now - d) / 160, 0, 1)) : ease.back(clamp((now - this.pt - i * 16) / 200, 0, 1)); c.fillStyle = T.cell; rrect(c, x + 3, y + 3, b.q - 6, b.q - 6, b.q * .14); c.fill(); if (z <= .01) continue;
      if (k.kind === 1) block(c, x, y, b.q, k.seq.includes(i) ? k.col : INKS.filter(v => v !== k.col)[(i * 7 + this.n) % 3], z);
      else if (k.lab.has(i)) { tile(c, x + 2, y + 2, b.q - 4, 2, z); text(c, String(k.lab.get(i)), x + b.q / 2, y + b.q * .47, b.q * .54 * z, '#fff', { w: 800 }); }
    }
  }
}
