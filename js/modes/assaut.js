import { T, COL, SLOT, rrect, text, sign } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q as Q, p as P } from '../core/art.js';
import { PAL, fine } from './arena.js';
import { aide } from './aide.js';

/* ---------- Assaut ----------
 * Un canon à bonshommes, des portes qui les multiplient, et le mur d'un autre au bout.
 * Chacun a son terrain : ce qui arrive en haut du mien descend sur celui de ma cible. Rien ne dépend donc du retard de la liaison. */
const HW = 4.4, LONG = 23, LIFE = 50, RATE = .105, RUN = 7.2, WALK = 2.7, GW = 2.05, ROWS = [8, 14.2], FULL = 60, GIANT = 14, SECS = 110, CX = 10, CZ = 26, SHARE = .5;
const cell = (x, z) => clamp(Math.floor(z), 0, CZ - 1) * CX + clamp(Math.floor((x + 5) / 1), 0, CX - 1);

class Field {
  constructor(seed, r = Math.random) { Object.assign(this, { r, t: 0, x: 0, to: 0, fire: false, cool: 0, hp: LIFE, l: [], e: [], ev: [], full: 0, wave: 3.4, wi: 0, out: 0, kick: 0, cells: Array.from({ length: CX * CZ }, () => []) }); this.G = Field.plan(seed); this.gr = rng(mix(seed, 9100)); this.send = 0; }
  /** Les portes : deux rangées de deux, qui glissent et changent de nombre toutes les quinze secondes. */
  static plan(seed) { const r = rng(mix(seed, 9000)), l = []; for (let k = 0; k < 9; k++) { const row = []; ROWS.forEach((z, j) => { const w = r.range(.5, .8) + k * .045, p = r() * 6.3, v = r.shuffle(j ? [2, r.pick([3, 3, 4])] : [2, r.pick([2, 3])]); for (const e of [0, 1]) row.push({ z, w, p, e, v: v[e], id: 1 << (j * 2 + e) }); }); l.push(row); } return l; }
  gates(t = this.t) { return this.G[Math.min(this.G.length - 1, Math.floor(t / 15))]; }
  /** Milieu d'une porte à l'instant t : les deux d'une rangée glissent ensemble. */
  at(g, t = this.t) { return (g.e ? 1.95 : -1.95) + Math.sin(t * g.w + g.p) * (HW - 1.95 - GW / 2 + .75) * 1; }
  unit(x, z, seen = 0, hp = 1) { if (this.l.length < 230) this.l.push({ x: clamp(x, -HW + .25, HW - .25), z, seen, hp, big: hp > 1, p: this.r() * 6 }); }
  /** Des ennemis en haut du terrain ; par qui : undefined pour les vagues du jeu. */
  foes(n, by, x = 0, w = HW - .6) { let big = 0; while (n >= 34 || this.e.length + n > 150 && n >= 10) { n -= 10; big++; } for (let i = 0; i < big; i++) this.e.push({ x: clamp(x + (this.r() - .5) * 2 * w, -HW + .9, HW - .9), z: LONG + this.r() * 2, hp: 10, top: 10, big: true, by, p: this.r() * 6 }); for (let i = 0; i < n; i++) this.e.push({ x: clamp(x + (this.r() - .5) * 2 * w, -HW + .3, HW - .3), z: LONG + this.r() * (1 + n * .09), hp: 1, by, p: this.r() * 6 }); }
  shoot(big) { this.kick = 1; this.unit(this.x + (big ? 0 : (this.r() - .5) * .34), 1.5, 0, big ? GIANT : 1); this.ev.push([big ? 'geant' : 'tir']); }
  /** Lâcher le canon plein libère un géant. */
  loose() { if (this.full >= FULL) { this.full = 0; this.shoot(true); } }
  step(dt) {
    const t = this.t += dt, C = this.cells; this.x += clamp(this.to - this.x, -15 * dt, 15 * dt); this.kick = Math.max(0, this.kick - dt * 9); this.cool -= dt; if (this.fire && this.cool <= 0) { this.cool = RATE; this.shoot(); this.full = Math.min(FULL, this.full + 1); }
    if (t > this.wave) { const k = this.wi++, n = Math.round(5 + t * .16 + Math.max(0, t - 55) ** 1.6 * .05), side = this.gr.range(-2.4, 2.4); this.wave = t + Math.max(2.6, 4.8 - t * .02); this.foes(n, undefined, k % 3 === 2 ? 0 : side, k % 3 === 2 ? HW - .5 : 1.5); if (k % 5 === 4) this.e.push({ x: -side, z: LONG + 1, hp: 8 + k * .6, top: 8 + k * .6, big: true, p: 0 }); }
    for (const c of C) c.length = 0; const G = this.gates(), add = [];
    for (const p of this.l) { const old = p.z; p.z += (p.big ? RUN * .62 : RUN) * dt; for (const g of G) if (old < g.z && p.z >= g.z && !(p.seen & g.id) && Math.abs(p.x - this.at(g)) < GW / 2) { p.seen |= g.id; for (let i = 1; i < (p.big ? 2 : g.v); i++) add.push([p.x + (this.r() - .5) * .9, p.z - this.r() * .5, p.seen, p.big ? 0 : 1]); if (p.big) for (let i = 0; i < 3 * g.v; i++) add.push([p.x + (this.r() - .5) * 1.8, p.z + (this.r() - .5), p.seen, 1]); this.ev.push(['porte', g]); } C[cell(p.x, p.z)].push(p); }
    for (const [x, z, s, h] of add) if (h) this.unit(x, z, s);
    for (const p of this.l) { if (p.big) continue; for (const q of C[cell(p.x, p.z)]) if (q !== p) { const d = p.x - q.x; if (Math.abs(d) < .36 && Math.abs(p.z - q.z) < .36) { p.x = clamp(p.x + (d || this.r() - .5 > 0 ? Math.sign(d || 1) : -1) * dt * 1.7, -HW + .25, HW - .25); break; } } }
    for (const o of this.e) {
      const slow = o.big ? .72 : 1; o.z -= WALK * slow * dt * (1 + t * .0045); const R = o.big ? 1.05 : .5; for (let a = -1; a < 2 && o.hp > 0; a++) for (let b = -1; b < 2 && o.hp > 0; b++) { const X = o.x + a, Z = o.z + b; if (Z < 0 || Z >= CZ || X < -5 || X >= 5) continue; for (const p of C[cell(X, Z)]) if (p.hp > 0 && Math.abs(p.x - o.x) < R + (p.big ? .5 : 0) && Math.abs(p.z - o.z) < R + (p.big ? .5 : 0)) { const h = Math.min(p.hp, o.hp); p.hp -= h; o.hp -= h; this.ev.push(['choc', p.x, (p.z + o.z) / 2, o.by]); if (o.hp <= 0) break; } }
      if (o.hp > 0 && o.z < 1) { const v = o.big ? Math.ceil(o.hp / 2) : 1; this.hp = Math.max(0, this.hp - v); o.hp = 0; this.ev.push(['mur', o.x, v, o.by]); }
    }
    this.l = this.l.filter(p => { if (p.hp <= 0) return false; if (p.z < LONG) return true; this.out += (p.big ? 8 : 1); this.ev.push(['haut', p.x]); return false; }); this.e = this.e.filter(o => o.hp > 0);
    if (t > this.send && this.out >= 1) { this.send = t + .5; const n = Math.floor(this.out * SHARE); if (n) { this.out -= n / SHARE; this.ev.push(['envoi', n]); } }
  }
  to_(t, dt = 1 / 60) { while (this.t < t - 1e-6 && this.hp > 0) this.step(Math.min(t - this.t, dt)); }
}
/** À qui va ma troupe : chacun a une cible et n'est la cible que d'un seul, et tout tourne toutes les douze secondes. */
const target = (me, foes, t) => { if (!foes.length) return null; const l = [me, ...foes].sort((a, b) => a - b), n = l.length; return l[(l.indexOf(me) + 1 + Math.floor(t / 12) % (n - 1)) % n]; };
/** Le tir d'un robot : une menace proche d'abord, sinon la meilleure suite de portes. */
function think(f, level, r) {
  const near = f.e.filter(o => o.z < 5 + level * 2.5).sort((a, b) => a.z - b.z)[0]; if (near && r() < .5 + level * .5) return near.x; const G = f.gates(), T1 = f.t + (ROWS[0] - 1.5) / RUN, T2 = f.t + (ROWS[1] - 1.5) / RUN; let best = f.to, top = 0;
  for (let x = -HW + .5; x < HW - .4; x += .45) { let v = 1; for (const g of G) if (Math.abs(x - f.at(g, g.z === ROWS[0] ? T1 : T2)) < GW / 2 - .1) v *= g.v; v *= 1 + r() * (1 - level) * 1.6; v -= Math.abs(x - f.x) * .05; if (v > top) { top = v; best = x; } } return best;
}

const film = () => { let f = null, v = null, was = 1e9, r; return [9, (c, t) => { if (t < was) { v?.close(); r = rng(5); f = new Field(3, r); const none = () => { }; v = new Assaut({ id: 1, ids: [0, 1], others: [0], outs: [], scores: {}, seed: 3, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, foes: () => [0], foe: () => 0, name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, to: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) }, f); v.rob = r; f.fire = true; f.to_(6, 1 / 30); f.foes(16, 0); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 6); }]; };
export const assaut = {
  id: 'assaut', name: 'Assaut', secs: SECS, last: true, trio: true, cat: 'arenes', rule: 'Reste appuyé pour tirer. Vise les portes, elles multiplient tes troupes. Le dernier mur debout gagne.',
  how: 'Glisse le canon et reste appuyé : il tire tout seul. Chaque porte multiplie les bonshommes qui passent dedans. Ceux qui arrivent en haut descendent chez ton adversaire. Quand la jauge est pleine, lâche l\'écran : un géant sort du canon.',
  art: Q(8.500, 1.500, 7, 'L', 1.2) + P('M9 11H15L16.500 22.500H7.500Z', 'R') + '<path d="M10.400 3.500L13.600 6.700M13.600 3.500L10.400 6.700" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' + Q(1.500, 5, 4, 'Y', 1) + Q(18.500, 5, 4, 'Y', 1), demo: film(),
  server: () => ({}),
  client: g => new Assaut(g),
  bot(b) {
    const f = new Field(b.seed, b.rng); let next = 0, said = 0; b.score(LIFE); return {
      on(_, d) { if (d?.n) f.foes(d.n, d.w); },
      tick(t) {
        if (t <= 0 || !b.live()) return; if (t > next) { next = t + .12 + (1 - b.level) * .4; f.to = clamp(think(f, b.level, b.rng) + (b.rng() - .5) * (1 - b.level) * 1.6, -HW + .4, HW - .4); f.fire = b.rng() < .75 + b.level * .25; if (f.full >= FULL) f.loose(); } f.to_(t, 1 / 30);
        for (const e of f.ev) if (e[0] === 'envoi') { const foe = target(b.id, b.foes(), t); if (foe !== null) b.to(foe, { n: e[1], w: b.id }); } f.ev.length = 0; if (t - said > .25) { said = t; b.score(f.hp); } if (f.hp <= 0) { b.score(0); b.out(); }
      },
    };
  },
};

const WILD = () => rgb(T.dark ? '#7F8794' : '#3B404B'), STEEL = rgb('#59606D');
class Assaut {
  constructor(g, f) { this.g = g; this.f = f ?? new Field(g.seed); this.sc = new Scene(); this.sc.ground.mode = 3; this.bits = []; this.said = 0; this.hurt = -9; this.foe = null; this.tone = 0; const t = g.t(); if (t > 1 && g.plays && !g.demo) { this.f.t = t; this.f.wi = Math.floor(t / 4); this.f.wave = t + 2; this.f.hp = g.scores?.[g.id] || LIFE; } }
  close() { this.sc.close(); }
  down(p) { if (this.p) return; this.p = { id: p.id, x: p.x, to: this.f.to }; this.f.fire = true; } up(p) { if (p && p.id !== this.p?.id) return; this.p = null; this.f.fire = false; if (this.g.live()) this.f.loose(); } cancel() { this.p = null; this.f.fire = false; }
  move(p) { const q = this.p; if (!q || q.id !== p.id) return; const v = q.to + (p.x - q.x) * 2 * HW / Math.min(this.g.W * .78, 430), k = clamp(v, -HW + .4, HW - .4); this.f.to = k; if (k !== v) { q.to = k; q.x = p.x; } }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) this.f.to = clamp(this.f.to + d * .9, -HW + .4, HW - .4); if (e.key === ' ') { this.f.fire = !this.f.fire; if (!this.f.fire) this.f.loose(); } }
  on(_, d) { if (d?.n && this.g.plays && !this.dead) { this.f.foes(d.n, d.w); const n = performance.now(); if (d.n > 7 && n - (this.alarm ?? 0) > 2500) { this.alarm = n; this.g.sfx('warn', { vol: .5 }); this.g.buzz('twice'); } } }
  aim(t) { const f = target(this.g.id, this.g.foes(), t); if (f !== null) this.foe = f; return f; }
  pop(x, z, col, k = 1) { if (this.bits.length < 80) for (let i = 0; i < k; i++) this.bits.push({ x, y: .4, z, vx: (Math.random() - .5) * 6, vy: 3 + Math.random() * 4, vz: (Math.random() - .5) * 5, col, t: 0 }); }
  events(t) {
    const g = this.g, f = this.f, now = performance.now(), mine = PAL[SLOT[g.id]]; let hits = 0; for (const [k, a, b, c] of f.ev) {
      if (k === 'tir') { if (now - (this.shot ?? 0) > 95) { this.shot = now; g.sfx('tap', { vol: .28, rate: 1.1 + Math.random() * .25 }); } } else if (k === 'geant') { g.sfx('boom', { vol: .8, rate: .8 }); g.buzz('heavy'); g.fx.shake(8); }
      else if (k === 'porte') { if (now - (this.rang ?? 0) > 70) { this.tone = now - (this.rang ?? 0) < 260 ? (this.tone + 1) % 8 : 0; this.rang = now; g.note(this.tone + 2, { vol: .22 }); } a.hit = now; }
      else if (k === 'choc') { if (hits++ < 5) { this.pop(a, b, mine); this.pop(a, b, c === undefined ? WILD() : PAL[SLOT[c]]); } if (now - (this.bang ?? 0) > 80) { this.bang = now; g.sfx('hit', { vol: .22, rate: 1.1 + Math.random() * .5 }); } }
      else if (k === 'mur') { this.hurt = now; this.pop(a, 1, mine, 4); g.sfx('crash', { vol: .5, rate: 1.2 }); g.buzz('heavy'); g.fx.shake(7 + b * 2); }
      else if (k === 'haut') { this.pop(a, LONG - .4, this.foe === null ? WILD() : PAL[SLOT[this.foe]]); this.knock = now; } else if (k === 'envoi') { const i = this.aim(t); if (i !== null) g.to(i, { n: a, w: g.id }); }
    } f.ev.length = 0;
  }
  man(x, z, col, k, big) { const s = big ? 2.5 : 1, u = Math.abs(Math.sin(k * (big ? 7 : 13))) * .14 * s; this.sc.put('box', x, u, z, .42 * s, .56 * s, .4 * s, col, { b: .12 * s }); this.sc.put('ball', x, u + .5 * s, z, .37 * s, .37 * s, .37 * s, tint(col, .5), { b: 0 }); }
  wall(z, col, hit) { const sc = this.sc, y = hit * -.15; sc.put('box', 0, y, z, HW * 2 + .6, 1.35, .8, col, { b: .1 }); for (let i = 0; i < 9; i++) sc.put('box', -HW + (i + .5) * HW * 2 / 9, 1.3 + y, z, .62, .42, .84, tint(col, .12), { b: .08 }); for (const e of [-1, 1]) { sc.put('cyl', e * (HW + .35), y, z, 1.5, 2.5, 1.5, tint(col, -.14), { b: .08 }); sc.put('cone', e * (HW + .35), 2.45 + y, z, 1.75, 1.2, 1.75, tint(col, .2), { b: 0 }); } }
  draw(c, dt, t) {
    const g = this.g, f = this.f, sc = this.sc, { W, H } = g, now = performance.now(), dark = T.dark, mine = PAL[SLOT[g.id]]; if (!g.demo) fine.feel(dt);
    if (g.demo) { if ((this.n = (this.n ?? 0) + 1) % 6 === 0) f.to = think(f, .9, this.rob); if (this.n % 45 === 20) f.foes(9, 0, 0, 3); f.to_(t); this.events(t); } else if (t > 0 && g.live() && !this.dead) { f.to_(t); this.aim(t); this.events(t); if (now - this.said > 200) { this.said = now; g.score(f.hp); } if (f.hp <= 0) { this.dead = true; for (const p of [...f.l, ...f.e]) this.pop(p.x, p.z, p.seen === undefined ? PAL[SLOT[p.by ?? g.id]] : mine); f.l = []; f.e = []; g.score(0); g.sfx('lose'); g.fx.shake(24); g.out(); } }
    const tall = W / H < 1, fov = .9, foe = g.demo ? 0 : this.foe ?? g.foes()[0] ?? g.others[0], far = foe === undefined ? WILD() : PAL[SLOT[foe]]; sc.view(0, 0, tall ? -10.9 : -9.6, tall ? clamp(13.2 / (W / H), 26, 33) : 26, tall ? .92 : .74, W, H, fov); sc.span = 17; sc.at = [0, 0, -11]; sc.clear();
    const a = rgb(dark ? '#343A45' : '#F6F7F9'), b = rgb(dark ? '#2D323C' : '#E9ECF0'), rim = rgb(dark ? '#4A515E' : '#C3C9D2'); for (let i = -1; i < 13; i++) sc.put('box', 0, -.52, -(i * 2 + 1), HW * 2, .5, 2.02, i & 1 ? a : b, { b: 0 }); for (const e of [-1, 1]) sc.put('box', e * (HW + .16), -.5, -11, .32, .9, 26, rim, { b: .04 });
    this.wall(-LONG - .5, far, clamp(1 - (now - (this.knock ?? 0)) / 160, 0, 1)); this.wall(.6, this.dead ? tint(mine, dark ? -.5 : .5) : mine, clamp(1 - (now - this.hurt) / 200, 0, 1)); const signs = [];
    if (!this.dead) for (const o of f.gates()) { const x = f.at(o, Math.max(0, t)), hot = clamp(1 - (now - (o.hit ?? 0)) / 160, 0, 1), col = PAL[o.v > 3 ? 7 : o.v > 2 ? 6 : 5]; sc.put('box', x, .1 + hot * .12, -o.z, GW - .24, 1.55, .12, tint(col, hot * .3), { b: .03, a: .62 }); for (const e of [-1, 1]) sc.put('box', x + e * GW / 2, 0, -o.z, .2, 1.85, .3, rgb(dark ? '#D5D9E0' : '#FFFFFF'), { b: .05 }); sc.put('box', x, 1.66 + hot * .12, -o.z, GW, .2, .28, tint(col, -.12), { b: .05 }); signs.push(['×' + o.v, x, o.z, hot]); }
    for (const p of f.l) this.man(p.x, -p.z, mine, f.t + p.p, p.big); for (const o of f.e) { if (o.z > LONG) continue; this.man(o.x, -o.z, o.by === undefined ? WILD() : PAL[SLOT[o.by]], f.t * .6 + o.p, o.big); }
    if (!this.dead) { const x = f.x, k = f.kick * .28, up = f.full / FULL; sc.put('box', x, .9, .55, 1.5, .5, 1.5, STEEL, { b: .1 }); sc.put('cyl', x, 1.35, .5, 1.25, .5, 1.25, tint(mine, -.2), { b: .08 }); sc.put('box', x, 1.5, -.35 + k, .72 + f.kick * .1, .66, 1.9, mine, { b: .2 }); sc.put('box', x, 1.46, -1.22 + k, .92, .76, .34, tint(mine, -.25), { b: .12 }); for (const e of [-.86, .86]) sc.put('cyl', x + e, .75, .55, .34, .74, .34, tint(STEEL, .15), { b: .05 }); if (up >= 1) { const q = 1 + Math.sin(now / 90) * .08; sc.put('ball', x, 2, .5, .75 * q, .75 * q, .75 * q, PAL[3], { b: 0, pat: 5 }); } }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0 || b.t > .8) return false; sc.put('box', b.x, b.y, -b.z, .22, .22, .22, b.col, { b: .03, yaw: b.t * 9 }); return true; });
    if (!sc.render(c, this.q ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); const unit = .5 / Math.tan(fov / 2); for (const [s, x, z, h] of signs) { const p = sc.spot(x, .92, -z); sign(c, s, p.x, p.y, p.k * unit * (1.15 + h * .2), '#FFFFFF'); } if (g.demo) return;
    if (foe !== undefined) { const p = sc.spot(0, .8, -LONG - .1), w = 120, k = clamp((g.scores?.[foe] ?? LIFE) / LIFE, 0, 1), y = Math.max(p.y, g.area.y + 16), h = COL[SLOT[foe]]; c.fillStyle = T.bg; rrect(c, W / 2 - w / 2 - 4, y - 14, w + 8, 28, 9); c.fill(); c.fillStyle = T.cell; rrect(c, W / 2 - w / 2, y - 10, w, 20, 6); c.fill(); if (k > 0) { c.fillStyle = h; rrect(c, W / 2 - w / 2, y - 10, Math.max(12, w * k), 20, 6); c.fill(); } text(c, g.name(foe), W / 2, y + 1, 13, k > .6 && h !== COL[3] && h !== COL[4] ? '#FFFFFF' : T.ink, { w: 800, max: w - 10 }); }
    if (!this.dead) { const p = sc.spot(f.x, .5, 1.05), k = f.full / FULL, w = 64, y = p.y + 4; c.fillStyle = T.bg; rrect(c, p.x - w / 2 - 3, y - 8, w + 6, 16, 8); c.fill(); c.fillStyle = T.cell; rrect(c, p.x - w / 2, y - 5, w, 10, 5); c.fill(); if (k > 0) { c.fillStyle = COL[3]; rrect(c, p.x - w / 2, y - 5, Math.max(10, w * k), 10, 5); c.fill(); } if (k >= 1 && this.p) { const q = sc.spot(f.x, 1.5, -2.6); c.font = '800 18px Lexend, sans-serif'; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = T.bg; c.strokeText('Lâche', q.x, q.y); text(c, 'Lâche', q.x, q.y, 18, T.ink, { w: 800 }); }; }
    if (t > .2 && !this.p && !f.fire && g.plays && !this.dead && f.t < 6) aide(c, 'Reste appuyé et glisse', W / 2, g.area.y + g.area.h * .62);
  }
}
