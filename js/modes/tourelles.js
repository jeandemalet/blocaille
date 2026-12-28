// Tourelles : des canons sur un plateau, des bestioles tout autour. Deux canons pareils n'en font qu'un, bien plus fort. Ce qu'on tue en nombre part chez un autre.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade, onColor } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { doigt, glisse } from './aide.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const C = 5, N = 3, Q0 = 13.4, X0 = 16.5, Y0 = 39, TOP = 6, WAVE = 8, FINAL = 74, PACK = 12, hyp = Math.hypot, TAU = Math.PI * 2, FORCE = [1, 2.3, 5.2, 11.5, 25, 54];
/** Les canons : cadence, dégâts, et ce qu'ils ont de particulier, en un mot. Quatre sortes seulement par manche. */
const SORTES = [
  { fait: 'Rafale', col: 7, rate: 3.2, dmg: 1 },
  { fait: 'Explose', col: 1, rate: 1, dmg: 2, zone: 11 },
  { fait: 'Ricoche', col: 3, rate: 1.1, dmg: 1.7, saute: 3 },
  { fait: 'Cogne', col: 6, rate: .5, dmg: 7.6 },
  { fait: 'Ralentit', col: 5, rate: 1.3, dmg: 1.5, gel: 1.6 },
  { fait: 'Accélère', col: 4, rate: 0, dmg: 0, elan: .4 },
  { fait: 'Pièces', col: 2, rate: .42, dmg: 0, or: 2 },
];
/** Les bestioles : combien, solidité, allure, points, pièces, taille. */
const BETES = { foule: { n: 12, hp: .5, v: 1.4, pts: 1, or: 3, z: 5 }, troupe: { n: 8, hp: 1, v: 1, pts: 1, or: 4, z: 6.6 }, blindes: { n: 3, hp: 3.4, v: .78, pts: 3, or: 11, z: 8.6 }, chef: { n: 1, hp: 11, v: .62, pts: 10, or: 34, z: 12 } };
/** Les chemins, tous parcourus dans le même temps. */
const CHEMINS = [
  [[[-8, 82], [8, 82], [8, 17], [92, 17], [92, 86]]],
  [[[-6, 9], [92, 9], [92, 27], [8, 27], [8, 86]]],
  [[[-8, 82], [8, 82], [8, 14], [50, 14], [50, 29]], [[108, 82], [92, 82], [92, 14], [50, 14], [50, 29]]],
  [[[50, -6], [50, 20], [8, 20], [8, 86]], [[50, -6], [50, 20], [92, 20], [92, 86]]],
];
const plan = l => { const s = [0]; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + hyp(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return { l, s, L: s.at(-1) }; }, sur = (p, d) => { let i = 1; while (i < p.s.length - 1 && d > p.s[i]) i++; const k = clamp((d - p.s[i - 1]) / (p.s[i] - p.s[i - 1]), 0, 1); return [lerp(p.l[i - 1][0], p.l[i][0], k), lerp(p.l[i - 1][1], p.l[i][1], k)]; };
/** La solidité suit l'heure, pas le nombre de vagues : appeler la suivante plus tôt, c'est du travail en plus, pas des bestioles plus dures. */
const vie = t => 3.4 * 1.66 ** (t / 8), prix = n => 6 + Math.floor(n * .6), caseDe = i => [X0 + (i % C + .5) * Q0, Y0 + ((i / C | 0) + .5) * Q0], CANON = { x: 29, y: 107, w: 42, h: 32 }, APPEL = { x: 75, y: 107, w: 22, h: 32 }, dans = (r, x, y) => x > r.x - 1 && x < r.x + r.w + 1 && y > r.y - 1 && y < r.y + r.h + 1;

class Garde extends Play {
  constructor(seed) {
    super(seed, 8520); this.H = 146; const r = rng(mix(seed, 8521)), flip = r() < .5, arme = r.shuffle([0, 1, 2, 3]).slice(0, 2), aide = r.shuffle([4, 5, 6]).slice(0, 2); this.kinds = [...arme, ...aide]; this.ways = CHEMINS[r.int(CHEMINS.length)].map(l => plan(l.map(([x, y]) => [flip ? 100 - x : x, y])));
    this.list = Array.from({ length: 60 }, (_, w) => w % 4 === 3 ? 'chef' : r.pick(['foule', 'troupe', 'blindes', 'troupe', 'foule'])); this.g = Array(C * N).fill(null); this.gold = 34; this.bought = 0; this.no = 0; this.m = []; this.shots = []; this.wave = 0; this.nextAt = 2; this.kills = 0; this.drag = null; this.vu = {}; this.spawn = rng(mix(seed, 8522)); this.lost = 0; this.fin = false; this.boums = [];
    for (let i = 0; i < 2; i++) this.pose(this.kinds[i]);
  }
  /** Un canon au hasard, sur une case au hasard : la suite est la même pour tout le monde. */
  pose(k = null, at = null, lvl = 0) { const u = this.spawn(), v = this.spawn(), free = this.g.map((e, i) => e ? -1 : i).filter(i => i >= 0); if (at === null) { if (!free.length) return null; at = free[Math.floor(v * free.length)]; } const w = [.36, .31, .17, .16]; let a = 0, s = u; while (a < 3 && s > w[a]) s -= w[a++]; this.vu[k ?? this.kinds[a]] ??= this.t; return this.g[at] = { id: ++this.no, k: k ?? this.kinds[a], lvl, at, cd: .3, born: this.t, kick: -9, a: -Math.PI / 2 }; }
  acheter() { const p = prix(this.bought); if (this.gold < p || this.g.every(Boolean)) { this.dry = this.t; this.ev.push(['sfx', 'tick', { vol: .4, rate: .6 }]); return false; } this.gold -= p; this.bought++; const e = this.pose(), [x, y] = caseDe(e.at); this.ev.push(['sfx', 'place', { vol: .6 }, 'click'], ['burst', SORTES[e.k].col, x, y, 6, 180, 7]); return true; }
  /** Appeler la vague : le bouton n'arrive qu'après deux vagues et un premier canon posé. */
  get appel() { return !this.fin && (this.wave > 1 && this.bought > 0 || this.wave > 3); }
  /** Deux canons pareils, prêts à fusionner. */
  get paire() { for (let i = 0; i < this.g.length; i++) for (let j = i + 1; j < this.g.length; j++) { const a = this.g[i], b = this.g[j]; if (a && b && a.k === b.k && a.lvl === b.lvl && a.lvl < 5) return [i, j]; } return null; }
  appeler() { if (!this.appel || this.nextAt - this.t < .4 || this.fin) return false; const v = 2 + (this.wave >> 1); this.nextAt = this.t; this.add(v, APPEL.x + APPEL.w / 2, APPEL.y); this.called = this.t; this.ev.push(['sfx', 'go', { vol: .5 }, 'heavy']); return true; }
  vague(k, red) { const b = BETES[k], w = this.wave, pv = vie(this.t) * b.hp, n = red ? Math.min(4, b.n) : b.n; for (let i = 0; i < n; i++) this.m.push({ id: ++this.no, k, z: b.z, d: -i * (b.z + 2.2) - (red ? 0 : 1), way: this.ways[(i + (red ? 1 : 0)) % this.ways.length], hp: pv, max: pv, v: b.v, pts: (b.pts + (b.pts > 2 ? w >> 2 : w > 5 ? 1 : 0)) * (red ? 2 : 1), or: b.or, gel: 0, hit: -9, red, x: -20, y: -20 }); }
  recv() { this.vague('foule', true); this.ev.push(['say', 'Des intrus', 50, 34]); }
  caseA(x, y) { const i = Math.floor((x - X0) / Q0), j = Math.floor((y - Y0) / Q0); return i < 0 || j < 0 || i >= C || j >= N ? -1 : j * C + i; }
  down(x, y, id) { if (dans(CANON, x, y)) { this.acheter(); return; } if (this.appel && dans(APPEL, x, y)) { this.appeler(); return; } const i = this.caseA(x, y); if (i < 0 || !this.g[i] || this.drag) return; const [X, Y] = caseDe(i); this.drag = { id, e: this.g[i], x, y, dx: X - x, dy: Y - y }; this.ev.push(['sfx', 'pick', { vol: .5 }, 'tick']); }
  move(x, y, id) { const d = this.drag; if (d?.id === id) { d.x = x; d.y = y; } }
  up(x, y, id, cut) { const d = this.drag; if (!d || !cut && d.id !== id) return; this.drag = null; if (cut || !this.g.includes(d.e)) return; const i = this.caseA(x + d.dx * .6, y + d.dy * .6); if (i >= 0 && i !== d.e.at) this.glisse(d.e.at, i); }
  /** D'une case à l'autre : pareils, ils fusionnent ; sinon ils échangent leurs places. */
  glisse(a, b) {
    const e = this.g[a], f = this.g[b], [x, y] = caseDe(b); if (f && f.k === e.k && f.lvl === e.lvl && e.lvl < 5) { this.g[a] = null; const n = this.pose(null, b, e.lvl + 1); n.mix = this.t; this.combo = this.t - (this.mixed ?? -9) < 2.5 ? this.combo + 1 : 0; this.mixed = this.t; this.ev.push(['note', Math.min(16, 4 + n.lvl * 2 + this.combo), .8], ['burst', SORTES[n.k].col, x, y, 9 + n.lvl * 3, 240, 8], ['ring', SORTES[n.k].col, x, y, 34 + n.lvl * 8]); if (n.lvl > 2) this.ev.push(['shake', n.lvl * 2]); return true; }
    this.g[b] = e; e.at = b; this.g[a] = f; if (f) f.at = a; this.ev.push(['sfx', 'tap', { vol: .5 }]); return false;
  }
  hurtOne(m, v) { if (m.dead) return; m.hp -= v; m.hit = this.t; if (m.hp > 0) return; m.dead = true; this.gold += m.or; this.add(m.pts, m.x, m.y); this.kills++; this.ev.push(['burst', m.red ? 1 : 8, m.x, m.y, m.k === 'chef' ? 24 : 5, m.k === 'chef' ? 380 : 190, m.z * .9], ['sfx', m.k === 'chef' ? 'boom' : 'pop', { vol: m.k === 'chef' ? .7 : .3, rate: .9 + Math.random() * .4 }]); if (m.k === 'chef') this.ev.push(['shake', 12]); if (this.kills % PACK === 0) { this.ev.push(['send', 1]); this.sentAt = this.t; } }
  step(dt) {
    const t = this.t += dt; if (t > this.nextAt && !this.fin) { if (t > FINAL) { this.fin = true; this.vague('chef', false); const b = this.m.at(-1); b.pts = 20; b.hp *= 1.6; b.max = b.hp; b.z = 14; b.v = 13 / 12.5; b.last = true; this.ev.push(['say', 'Le dernier chef', 50, 34, 1], ['sfx', 'warn', { vol: .7 }, 'twice']); } else { this.vague(this.list[this.wave], false); this.nextAt = t + WAVE; if (this.list[this.wave] === 'chef') this.ev.push(['say', 'Un chef', 50, 34]); this.wave++; if (this.nextAt > FINAL - 3 && this.nextAt < FINAL) this.nextAt = FINAL; } }
    for (const m of this.m) { m.gel = Math.max(0, m.gel - dt); m.d += m.way.L / 13 * m.v * (m.gel > 0 ? .55 : 1) * dt; if (m.d > 0) { [m.x, m.y] = sur(m.way, m.d); m.in = true; } if (m.d >= m.way.L) { m.dead = true; this.lost++; this.gold += m.or; const v = m.last ? 15 : m.k === 'chef' ? 8 : m.k === 'blindes' ? 3 : 1; this.add(-v, m.x, m.y - 6); this.ouch = t; this.ev.push(['sfx', 'bad', { vol: .5 }, 'twice'], ['shake', 5 + v]); } }
    this.m = this.m.filter(m => !m.dead); const on = this.m.filter(m => m.in).sort((a, b) => b.d / b.way.L - a.d / a.way.L), big = on.length ? on.reduce((a, b) => b.hp > a.hp ? b : a) : null;
    for (const e of this.g) {
      if (!e || e === this.drag?.e) continue; const s = SORTES[e.k]; if (!s.rate) continue; let elan = 1; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = e.at % C + u, b = (e.at / C | 0) + v, o = a >= 0 && b >= 0 && a < C && b < N ? this.g[b * C + a] : null; if (o && SORTES[o.k].elan) elan += SORTES[o.k].elan * (o.lvl + 1); } e.elan = elan; if ((e.cd -= dt * elan) > 0) continue; const [x, y] = caseDe(e.at);
      if (s.or) { e.cd = 1 / s.rate; e.kick = t; const v = s.or * [1, 2.2, 4.4, 9, 18, 36][e.lvl]; this.gold += Math.round(v); this.pieces = [...(this.pieces ?? []).slice(-8), { x, y, t }]; continue; } const m = s === SORTES[3] ? big : on.find(o => !o.dead); if (!m || m.dead) { e.cd = .05; continue; } e.cd = 1 / s.rate; e.kick = t; e.a = Math.atan2(m.y - y, m.x - x); const v = s.dmg * FORCE[e.lvl]; this.shots.push({ x, y, X: m.x, Y: m.y, t, k: e.k, lvl: e.lvl }); this.hurtOne(m, v);
      if (s.zone) { this.boums.push({ x: m.x, y: m.y, t, r: s.zone }); for (const o of on) if (o !== m && !o.dead && hyp(o.x - m.x, o.y - m.y) < s.zone) this.hurtOne(o, v * .7); } if (s.saute) { let from = m, n = 0; for (const o of on) { if (o === m || o.dead || hyp(o.x - from.x, o.y - from.y) > 26) continue; this.shots.push({ x: from.x, y: from.y, X: o.x, Y: o.y, t, k: e.k, lvl: e.lvl }); this.hurtOne(o, v * .75); from = o; if (++n >= s.saute - 1) break; } } if (s.gel) m.gel = Math.max(m.gel, s.gel);
    }
    if (this.shots.length) this.shots = this.shots.filter(s => t - s.t < .16); if (this.boums.length) this.boums = this.boums.filter(s => t - s.t < .25);
  }
  /** Le robot : il achète, il fusionne quand ça sert, et il appelle la vague quand il s'ennuie. */
  auto() {
    const { t, rb, lv } = this; if (t < (this.wt ?? 1)) return; this.wt = t + lerp(1.5, .45, lv) * (.6 + rb() * .8); const full = this.g.filter(Boolean).length, poor = this.gold < prix(this.bought), pairs = []; for (let i = 0; i < this.g.length; i++) for (let j = i + 1; j < this.g.length; j++) { const a = this.g[i], b = this.g[j]; if (a && b && a.k === b.k && a.lvl === b.lvl && a.lvl < 5) pairs.push([i, j, a.lvl]); }
    if (pairs.length && (full > 9 || poor && full > 5) && rb() < .35 + lv * .65) { pairs.sort((a, b) => a[2] - b[2]); this.glisse(pairs[0][0], pairs[0][1]); return; } if (!poor && full < C * N) { this.acheter(); return; } if (this.m.length < 3 && this.nextAt - t > 2.5 && this.m.every(m => m.d < m.way.L * .5) && t < FINAL - 8 && rb() < lv * .8) this.appeler();
  }
  look() { return [...this.g.flatMap(e => e ? [...caseDe(e.at), 3.4 + e.lvl * .8, SORTES[e.k].col] : []), ...this.m.filter(m => m.in).flatMap(m => [m.x, m.y, m.z * .55, m.red ? 1 : 0])]; }
}

/* ---------- Dessin ---------- */
/** Le signe d'une sorte de canon, blanc ou noir selon le fond. */
const signe = (c, k, x, y, z, ink) => {
  c.fillStyle = c.strokeStyle = ink; c.lineCap = c.lineJoin = 'round'; c.lineWidth = z * .2; const tri = (...p) => { c.beginPath(); p.forEach(([u, v]) => c.lineTo(x + u * z, y + v * z)); c.closePath(); c.fill(); };
  if (k === 0) { for (const d of [-.5, 0, .5]) { c.beginPath(); c.moveTo(x + d * z, y - z * (d ? .25 : .55)); c.lineTo(x + d * z, y + z * .4); c.stroke(); } } else if (k === 1) { c.beginPath(); c.moveTo(x, y - z * .75); c.bezierCurveTo(x + z * .75, y - z * .05, x + z * .6, y + z * .62, x, y + z * .62); c.bezierCurveTo(x - z * .6, y + z * .62, x - z * .75, y - z * .05, x, y - z * .75); c.fill(); } else if (k === 2) tri([.18, -.75], [-.48, .12], [-.04, .12], [-.18, .72], [.48, -.18], [.04, -.18]); else if (k === 3) dot(c, x, y, z * .52, ink);
  else if (k === 4) { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + Math.PI / 2; c.beginPath(); c.moveTo(x - Math.cos(a) * z * .62, y - Math.sin(a) * z * .62); c.lineTo(x + Math.cos(a) * z * .62, y + Math.sin(a) * z * .62); c.stroke(); } } else if (k === 5) { c.beginPath(); c.moveTo(x - z * .4, y + z * .62); c.lineTo(x - z * .4, y - z * .6); c.stroke(); tri([-.4, -.68], [.6, -.3], [-.4, .1]); } else { c.lineWidth = z * .17; c.beginPath(); c.arc(x, y, z * .5, 0, 7); c.stroke(); box(c, x - z * .09, y - z * .26, z * .18, z * .52, z * .06, ink); }
};
const encre = k => k === 3 || k === 4 ? '#16181D' : '#FFFFFF';
/** Un canon : sa couleur, son signe, et un point par niveau. */
const canon = (c, e, x, y, z, k = 1) => { const { col } = SORTES[e.k], s = z * k, ink = encre(col), n = e.lvl + 1; box(c, x - s / 2, y - s / 2, s, s, s * .2, shade(COL[col], -.26)); box(c, x - s / 2, y - s / 2, s, s * .92, s * .2, COL[col]); signe(c, e.k, x, y - s * .13, s * .36, ink); const w = s * .125; for (let i = 0; i < n; i++) dot(c, x + (i - (n - 1) / 2) * w * 1.15, y + s * .31, w * .42, ink); };
class GardeView extends Stand {
  world(c, s) {
    const t = s.t, D = T.dark, road = D ? '#2E333D' : '#D3D8DF', me = COL[this.demo ? 2 : SLOT[this.g.id]];
    for (const w of s.ways) line(c, road, 11.5, ...w.l); s.ways.forEach((w, i) => { if (i && w.l.at(-1)[0] === s.ways[0].l.at(-1)[0]) return; const [x, y] = w.l.at(-1), no = clamp(1 - (t - (s.ouch ?? -9)) * 3, 0, 1); box(c, x - 7.5 + Math.sin(t * 60) * no, y - 1, 15, 6, 2, no ? COL[1] : me); for (let j = -1; j < 2; j++) box(c, x - 1.3 + j * 4.6, y + .6, 2.6, 2.8, .7, 'rgba(255,255,255,.75)'); });
    for (let i = 0; i < C * N; i++) { const [x, y] = caseDe(i); box(c, x - Q0 * .46, y - Q0 * .46, Q0 * .92, Q0 * .92, 2.4, T.cell); }
    const d = s.drag; if (d) for (const e of s.g) if (e && e !== d.e && e.k === d.e.k && e.lvl === d.e.lvl && e.lvl < 5) { const [x, y] = caseDe(e.at), z = Q0 * (1 + Math.sin(t * 12) * .03); box(c, x - z / 2, y - z / 2, z, z, 3, T.ink); }
    for (const e of s.g) { if (!e || e === d?.e) continue; const [x, y] = caseDe(e.at), b = ease.back(clamp((t - e.born) / .24, 0, 1)), kick = clamp(1 - (t - e.kick) * 9, 0, 1), up = (e.elan ?? 1) > 1; canon(c, e, x - Math.cos(e.a) * kick * .9, y - Math.sin(e.a) * kick * .9, Q0 * .9, b * (1 + kick * .04)); if (up) { c.fillStyle = COL[4]; c.beginPath(); c.moveTo(x + 3, y - 4.2); c.lineTo(x + 5, y - 6.6); c.lineTo(x + 7, y - 4.2); c.fill(); } }
    // Les bestioles : la barre se vide, le givre ralentit
    for (const m of [...s.m].reverse()) { if (!m.in) continue; const z = m.z, k = 1 + clamp(1 - (t - m.hit) * 9, 0, 1) * .14, bob = Math.sin(t * 9 * m.v + m.id) * .5, col = m.red ? COL[1] : m.last ? COL[6] : D ? '#7B8494' : '#4A515E'; c.save(); c.translate(m.x, m.y + bob); c.scale(k, 2 - k); box(c, -z / 2, -z / 2, z, z, z * .26, shade(col, -.3)); box(c, -z / 2, -z / 2, z, z * .9, z * .26, m.gel > 0 ? COL[5] : col); eyes(c, 0, -z * .1, z * .2, 0, .5); if (m.k !== 'foule' && m.hp < m.max) { const b = m.k === 'chef' ? z * .6 : -z * .8; box(c, -z * .5, b, z, 1.5, .75, D ? '#14161A' : '#FFFFFF'); box(c, -z * .5, b, Math.max(1.5, z * m.hp / m.max), 1.5, .75, COL[1]); } if (m.k === 'chef') { c.fillStyle = COL[3]; c.beginPath(); for (const [u, v] of [[-.34, -.5], [-.38, -.84], [-.16, -.66], [0, -.92], [.16, -.66], [.38, -.84], [.34, -.5]]) c.lineTo(u * z, v * z); c.fill(); } c.restore(); }
    for (const b of s.boums) { const k = (t - b.t) / .25; c.globalAlpha = .5 * (1 - k); dot(c, b.x, b.y, b.r * ease.out(k), COL[1]); c.globalAlpha = 1; }
    for (const o of s.shots) { const k = clamp((t - o.t) / .12, 0, 1), { col } = SORTES[o.k], x = lerp(o.x, o.X, k), y = lerp(o.y, o.Y, k), z = 1 + o.lvl * .28; if (o.k === 2) { const l = [[o.x, o.y]], dx = o.X - o.x, dy = o.Y - o.y, h = hyp(dx, dy) || 1; for (let i = 1; i < 4; i++) { const w = (i % 2 ? 1 : -1) * 2.4; l.push([o.x + dx * i / 4 - dy / h * w, o.y + dy * i / 4 + dx / h * w]); } l.push([o.X, o.Y]); c.globalAlpha = 1 - (t - o.t) / .17; line(c, COL[3], .9 + o.lvl * .25, ...l); c.globalAlpha = 1; } else dot(c, x, y, (o.k === 3 ? 2.1 : o.k === 0 ? 1 : 1.5) * z, COL[col]); }
    for (const p of s.pieces ?? []) { const k = (t - p.t) / .5; if (k < 1) { c.globalAlpha = 1 - k * k; dot(c, p.x, p.y - 4 - k * 7, 2.1, COL[3]); dot(c, p.x, p.y - 4 - k * 7, 1.1, shade(COL[3], -.2)); c.globalAlpha = 1; } }
    if (d) { const k = 1.12; canon(c, d.e, d.x + d.dx, d.y + d.dy - 3, Q0 * .9, k); }
    // En bas : les pièces, le bouton pour poser, le bouton pour appeler la vague
    const p = prix(s.bought), full = s.g.every(Boolean), can = s.gold >= p && !full, no = clamp(1 - (t - (s.dry ?? -9)) * 4, 0, 1), sh = Math.sin(no * 20) * no * 1.2, B = CANON, A = APPEL; dot(c, 9.5, 123, 4.2, shade(COL[3], -.22)); dot(c, 9.5, 122.4, 4.2, COL[3]); dot(c, 9.5, 122.4, 2.6, shade(COL[3], -.12));
    box(c, B.x + sh, B.y, B.w, B.h, 6, can ? shade(me, -.28) : D ? '#2A2E36' : '#C9CDD3'); box(c, B.x + sh, B.y, B.w, B.h - 2.4, 6, can ? me : D ? '#363B44' : '#DADDE2'); const u = clamp(s.gold / p, 0, 1); if (!can && !full) { c.save(); c.beginPath(); c.roundRect(B.x + sh, B.y, B.w, B.h - 2.4, 6); c.clip(); c.globalAlpha = .35; c.fillStyle = me; c.fillRect(B.x + sh, B.y, B.w * u, B.h); c.restore(); }
    const wait = clamp((s.nextAt - t) / WAVE, 0, 1); if (s.appel) { const k = ease.back(clamp((t - (s.la ??= t)) / .35, 0, 1)); c.save(); c.translate(A.x + A.w / 2, A.y + A.h / 2); c.scale(k, k); c.translate(-A.x - A.w / 2, -A.y - A.h / 2); box(c, A.x, A.y, A.w, A.h, 6, T.cell); c.save(); c.beginPath(); c.roundRect(A.x, A.y, A.w, A.h, 6); c.clip(); c.fillStyle = D ? '#4A515E' : '#B9BFC9'; c.fillRect(A.x, A.y + A.h * wait, A.w, A.h); c.restore();
      // Une bestiole qui presse le pas : la vague, plus tôt
      const X = A.x + A.w / 2 - 3 + Math.sin(t * 5) * .7, Y = A.y + 16, z = 8.4; box(c, X - z / 2, Y - z / 2, z, z, z * .26, '#2B303A'); box(c, X - z / 2, Y - z / 2, z, z * .9, z * .26, '#4A515E'); eyes(c, X, Y - z * .1, z * .2, .8, 0); for (const d of [0, 3.4]) line(c, T.ink, 1.3, [X + 6 + d, Y - 2.6], [X + 8.4 + d, Y], [X + 6 + d, Y + 2.6]); c.restore(); }
  }
  after(c, t) {
    const g = this.g, s = this.s, { u } = this, B = CANON, A = APPEL, D = T.dark, p = prix(s.bought), full = s.g.every(Boolean), can = s.gold >= p && !full, at = (x, y) => { const q = this.px(x, y); return [q.x, q.y]; }, me = g.id;
    const [gx, gy] = at(15.2, 122.6); text(c, String(s.gold), gx, gy, Math.min(20, 5.4 * u), T.ink, { w: 800, al: 'left', max: 13.4 * u }); const [bx, by] = at(B.x + B.w / 2, B.y + B.h / 2 - 1.2), ink = can ? onColor(me) : T.sub; if (full) text(c, 'Fusionne', bx, by, Math.min(20, 5.2 * u), T.sub, { w: 700 }); else { text(c, 'Canon', bx, by - 4.6 * u, Math.min(22, 5.6 * u), ink, { w: 800 }); text(c, String(p), bx + 1.6 * u, by + 5.4 * u, Math.min(19, 5 * u), ink, { w: 700 }); dot(c, bx - 6.2 * u, by + 5.2 * u, 2.3 * u, COL[3]); dot(c, bx - 6.2 * u, by + 5.2 * u, 1.3 * u, shade(COL[3], -.2)); }
    if (s.appel && s.t > (s.la ?? 1e9) + .15) { const [ax, ay] = at(A.x + A.w / 2, A.y + A.h / 2), v = 2 + (s.wave >> 1); text(c, 'Plus tôt', ax, ay - 10.2 * u, clamp(4.1 * u, 12, 16), T.ink, { w: 700, max: A.w * u - 6 }); text(c, '+' + v, ax, ay + 9.4 * u, Math.min(24, 6.2 * u), T.ink, { w: 800 }); }
    // Ce que fait chaque couleur, dès qu'elle est sur le plateau
    const w = 100 / 4 * .98; s.kinds.filter(k => s.vu[k] !== undefined).sort((a, b) => s.vu[a] - s.vu[b]).forEach((k, i) => { const [x, y] = at(1.4 + w * i + 2.9, 98.5), z = ease.back(clamp((s.t - s.vu[k]) / .3, 0, 1)); canon2(c, k, x, y, 5 * u * z); text(c, SORTES[k].fait, x + 3.3 * u, y + .3 * u, clamp(3.7 * u, 12, 15), T.sub, { w: 600, al: 'left', max: (w - 8) * u }); });
    // Le doigt montre : poser un canon, puis glisser un canon sur son pareil
    const q = at(50, 87), dit = m => text(c, m, q[0], q[1], clamp(4.8 * u, 13, 18), T.ink, { w: 700 }); if (!g.live()) return; if (!s.bought && t < 12 && t > .6) { dit('Pose des canons'); const f = at(B.x + B.w - 6, B.y + B.h - 7); doigt(c, f[0], f[1], t, 4.4 * u); }
    const p2 = s.mixed || s.bought < 2 || s.drag || t > 40 ? null : s.paire; if (p2) { this.pt ??= t; dit('Fusionne les pareils'); const [i, j] = p2, a = at(...caseDe(i)), b = at(...caseDe(j)), z = Q0 * u * .98; c.strokeStyle = T.ink; c.lineWidth = 3; for (const [x, y] of [a, b]) { c.beginPath(); c.roundRect(x - z / 2, y - z / 2, z, z, z * .22); c.stroke(); } glisse(c, a[0], a[1], b[0], b[1], t - this.pt, 4.4 * u); }
  }
}
const canon2 = (c, k, x, y, z) => { const { col } = SORTES[k]; box(c, x - z / 2, y - z / 2, z, z, z * .22, COL[col]); signe(c, k, x, y, z * .46, encre(col)); };

export const tourelles = stand({
  id: 'tourelles', name: 'Tourelles', secs: 90, trio: true, aim: true, cat: 'tete', rule: 'Pose des canons, fusionne les pareils, et arrête les bestioles avant la porte.',
  how: 'Chaque bestiole tuée donne des points et des pièces, et chaque canon coûte un peu plus cher que le précédent. Glisse un canon sur son pareil, même couleur et mêmes points : il n\'en reste qu\'un, plus de deux fois plus fort, mais sa couleur est tirée au sort. Le drapeau accélère les canons qui le touchent, la pièce fabrique des pièces. Douze bestioles tuées en envoient quatre chez un autre, et il gagne double s\'il les arrête. Après deux vagues, un bouton fait venir la suivante plus tôt, pour des points de plus. Un gros chef arrive à la fin.',
  art: Q(7, 7, 10, 'B', 2.2) + O(12, 10.6, 2, 'W') + O(10.4, 14.6, .9, 'W') + O(13.6, 14.6, .9, 'W') + L('M3 21V4H21V21', 'G', 2.4) + Q(.6, 15, 4.8, 'R', 1.2) + Q(18.6, 9, 4.8, 'R', 1.2) + Q(9.4, 1.6, 4.8, 'R', 1.2),
  demo: booth(Garde, GardeView, { seed: 5, from: 57, secs: 7, top: 0, zoom: 1, left: 0 }),
}, Garde, GardeView);
export { Garde };
