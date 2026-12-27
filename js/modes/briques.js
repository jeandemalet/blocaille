import { T, COL, STONE, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, drawn } from '../core/util.js';
import { o as disc, l } from '../core/art.js';
import { box, k01, dot } from '../core/mini.js';
import { Theatre } from './theatre.js';

/* ---------- Casse-briques ----------
 * Le même mur dessiné pour tous. Neuf briques cassées poussent une rangée chez un autre, six à la dernière vie. Unité : la largeur du terrain = 9. */
const W = 9, H = 13, BW = 1, BH = .5, ROWS = 14, PY = 12.1, R = .15, LIVES = 3, PUSH = 9, GIFTS = ['large', 'triple', 'laser', 'ralenti', 'feu', 'vie'], ODDS = [3, 4, 3, 2, 2, 1], LAST = { large: 11, laser: 7, ralenti: 8, feu: 5 };
/** Briques rares : la caisse saute, le coffre lâche un bonus, l'éclair envoie un piège. */
const TNT = 11, GOLD = 12, BOLT = 13, RARE = [TNT, GOLD, BOLT, TNT], tint = v => v > 9 ? { [TNT]: 1, [GOLD]: 3, [BOLT]: 5 }[v] : v, MORE = { balle: ['Une balle de plus', 6], descente: ['Le mur descend', 1], envers: ['Raquette à l\'envers', 4, 6], folle: ['Balle folle', 7, 8] };
/** Les murs de départ : la moitié gauche et la colonne du milieu. a b c, trois couleurs ; # pierre, * caisse, $ coffre, ! éclair. */
const WALLS = ['.aa.. aaaab aaa$b .aaaa ..aa* ...a.', '..b.. .bbbb bb*bb bbbb! .b.b. b....', '....c ...cc ..c*c .cc$c ..c*c ...cc', 'a.a.a aaaaa #a$a# #aaaa #a.a*', 'aaaaa ..... bb*bb ..... cc!cc', 'a.a.a .b.b. a.*.$ .b.b. a.a.a', 'a.... ba... cb*.. .cba. ..cb$ ...cb', '##.## #aa*a #a$aa #aaaa ##.##', 'ab.a. ab.a* ab!a. ab.a$ ab.a.', '....* ...aa ..bbb .cc$c aaaaa', '.aaaa a.!aa aaaaa a.... .aaa*', 'aabbc aabbc ..... c*bba ccbb$', '#.... a#..! aa#.. aaa#* aaaa#', '.b.b. bbbbb .b*b. ..b.. aaaaa a$aaa'];
const GIFT = { large: 2, triple: 6, laser: 1, ralenti: 5, feu: 7, vie: 4, piege: 8 }, NAME = { piege: 'Petite raquette', large: 'Grande raquette', triple: 'Trois balles', laser: 'Laser', ralenti: 'Ralenti', feu: 'Boule de feu', vie: 'Une vie' };
export class Court {
  constructor(seed, id = 0) { this.r = rng(mix(seed, 720 + id)); this.rw = rng(mix(seed, 719)); this.th = new Theatre(seed, MORE, { first: 17, gap: 17, salt: 7797 }); this.trap = 0; this.g = Array.from({ length: ROWS }, () => new Array(W).fill(0)); this.t = 0; this.x = W / 2; this.aim = W / 2; this.b = []; this.gifts = []; this.shots = []; this.on = {}; this.n = 0; this.broke = 0; this.lives = LIVES; this.score = 0; this.dead = false; this.ev = []; this.shift = 0; this.wait = 0; this.next = 16; const ink = this.rw.shuffle([1, 2, 3, 4, 5, 6, 7]), KEY = { '.': 0, '#': STONE, '*': TNT, $: GOLD, '!': BOLT, a: ink[0], b: ink[1], c: ink[2] }; WALLS[drawn(seed, WALLS.length, 1, 718)[0]].split(' ').forEach((s, y) => { for (let x = 0; x < W; x++) this.g[y][x] = KEY[s[Math.min(x, W - 1 - x)]]; }); this.serve(); }
  /** Briques à casser pour pousser une rangée : moins quand il ne reste qu'une vie. */
  get need() { return this.lives < 2 ? 6 : PUSH; }
  row(stone) { const r = this.rw, go = !stone && r() < .45, at = r.int(W), kind = r.pick(RARE), l = this.line(stone); if (go) l[at] = kind; return l; }
  line(stone) { const r = stone ? this.r : this.rw, k = 1 + r.int(7), sym = Array.from({ length: 5 }, () => r()), l = []; for (let x = 0; x < W; x++) { const v = sym[Math.min(x, W - 1 - x)]; l.push(stone ? (r() < .12 ? 0 : STONE) : v < .1 ? 0 : v < .2 ? STONE : 1 + (k + (v < .55 ? 0 : 2)) % 7); } return l; }
  has(k) { return (this.on[k] ?? 0) > this.t; }
  get pw() { return this.has('petit') ? 1.15 : this.has('large') ? 2.9 : 1.9; }
  get v() { return Math.min(14, 6.8 + this.t * .075) * (this.has('ralenti') ? .6 : 1) * (this.th.has('folle') ? 1.35 : 1); }
  serve() { this.b = [{ x: this.x, y: PY - .3, dx: 0, dy: -1, held: this.t + .7 }]; }
  /** Une rangée de plus en haut : tout descend. */
  push(stone) { this.g.unshift(this.row(stone)); const last = this.g.pop(); this.shift = 1; if (last.some(v => v) || this.g[ROWS - 1].some(v => v)) this.crush(); }
  crush() { this.lose(); for (let y = ROWS - 5; y < ROWS; y++) this.g[y].fill(0); }
  lose() { this.lives--; this.on = {}; this.gifts = []; this.shots = []; this.ev.push({ k: 'perdu' }); if (this.lives <= 0) this.dead = true; else this.serve(); }
  hit(x, y, power = 1) {
    const v = this.g[y][x]; if (!v) return; if (v === STONE && power < 2) { this.g[y][x] = 1 + this.r.int(7); this.ev.push({ k: 'pierre', x, y }); return; }
    this.g[y][x] = 0; this.n++; this.score += v > 9 ? 25 : 10; this.ev.push({ k: 'casse', x, y, c: tint(v) }); if (v === TNT) { this.ev.push({ k: 'saute', x, y }); for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (this.g[y + b]?.[x + a]) this.hit(x + a, y + b, 2); } if (v === BOLT) this.ev.push({ k: 'eclair', x, y }); if (v === GOLD) this.gifts.push({ x: x + .5, y: y * BH + BH / 2, k: GIFTS[[0, 1, 1, 2, 4, 5][this.r.int(this.lives < LIVES ? 6 : 5)]] });
    if (++this.broke >= this.need) { this.broke = 0; this.ev.push({ k: 'envoi', x, y }); }
    if (this.r() < .13 && this.gifts.length < 2) { let k = this.r() * ODDS.reduce((a, b) => a + b), i = 0; while ((k -= ODDS[i]) > 0) i++; if (GIFTS[i] !== 'vie' || this.lives < LIVES) this.gifts.push({ x: x + .5, y: y * BH + BH / 2, k: GIFTS[i] }); }
  }
  take(k) { this.ev.push({ k: 'bonus', g: k }); if (k === 'piege') this.on.petit = this.t + 7; else if (k === 'vie') this.lives = Math.min(LIVES, this.lives + 1); else if (k === 'triple' || k === 'double') { const b = this.b.find(b => !b.held) ?? this.b[0]; if (b.held && k === 'double') return; b.held = 0; for (const a of k === 'double' ? [.5] : [-.45, .45]) { const c = Math.cos(a), s = Math.sin(a), dx = b.dx * c - b.dy * s, dy = b.dx * s + b.dy * c; this.b.push({ x: b.x, y: b.y, dx, dy: Math.abs(dy) < .3 ? -.5 : dy }); } } else this.on[k] = this.t + LAST[k]; }
  to(t) { while (this.t < t - 1e-6 && !this.dead) this.step(Math.min(1 / 120, t - this.t)); }
  step(dt) {
    this.t += dt; const e = this.th.tick(this.t); if (e === 'balle') this.take('double'); if (e === 'descente') { this.push(false); this.push(false); this.ev.push({ k: 'pousse' }); if (this.dead) return; } if (this.trap && this.gifts.length < 3) { this.trap--; this.gifts.push({ x: 1.5 + this.r() * (W - 3), y: 0, k: 'piege' }); }
    const m = this.pw / 2, aim = this.th.has('envers') && !this.robot ? W - this.aim : this.aim; this.x = lerp(this.x, clamp(aim, m, W - m), Math.min(1, dt * (this.th.has('envers') ? 14 : 38))); this.shift = Math.max(0, this.shift - dt * 5); if (this.t > this.next) { this.next = this.t + Math.max(5, 14 - this.t * .09); this.push(false); } while (this.wait > 0 && !this.shift) { this.wait--; this.push(true); this.ev.push({ k: 'pousse' }); } if (this.g.every(r => r.every(v => !v))) { this.score += 100; this.ev.push({ k: 'vide' }); for (let i = 0; i < 4; i++) this.push(false); }
    const v = this.v, fire = this.has('feu');
    for (const b of this.b) {
      if (b.held) { b.x = this.x; b.y = PY - .3; if (this.t > b.held) { b.held = 0; const a = (this.r() - .5) * .8; b.dx = Math.sin(a); b.dy = -Math.cos(a); this.ev.push({ k: 'tape' }); } continue; }
      const st = v * dt; b.x += b.dx * st; if (b.x < R || b.x > W - R) { b.x = clamp(b.x, R, W - R); b.dx *= -1; this.ev.push({ k: 'bord' }); } if (this.brick(b, fire) && !fire) { b.x -= b.dx * st; b.dx *= -1; }
      b.y += b.dy * st; if (b.y < R) { b.y = R; b.dy = Math.abs(b.dy); this.ev.push({ k: 'bord' }); } if (this.brick(b, fire) && !fire) { b.y -= b.dy * st; b.dy *= -1; }
      if (b.dy > 0 && b.y > PY - R && b.y < PY + .45 && Math.abs(b.x - this.x) < m + R) { const a = clamp((b.x - this.x) / m, -1, 1) * 1.02; b.dx = Math.sin(a); b.dy = -Math.cos(a); b.y = PY - R; this.ev.push({ k: 'tape', x: b.x }); }
    }
    if (this.b.some(b => b.y > H + .4)) { this.b = this.b.filter(b => b.y <= H + .4); if (!this.b.length) this.lose(); }
    for (const e of this.gifts) { e.y += dt * 3.6; if (e.y > PY - .2 && e.y < PY + .5 && Math.abs(e.x - this.x) < m + .35) { e.y = 99; this.take(e.k); } } this.gifts = this.gifts.filter(e => e.y < H + .5);
    if (this.has('laser')) { if (this.t > (this.shot ?? 0)) { this.shot = this.t + .26; for (const s of [-1, 1]) this.shots.push({ x: this.x + s * (m - .15), y: PY - .2 }); this.ev.push({ k: 'tir' }); } }
    for (const s of this.shots) { s.y -= dt * 17; const x = Math.floor(s.x), y = Math.floor((s.y + this.shift * BH) / BH); if (y >= 0 && y < ROWS && this.g[y][x]) { this.hit(x, y); s.y = -9; } } this.shots = this.shots.filter(s => s.y > -.3);
  }
  brick(b, fire) { for (const [i, j] of [[-R, 0], [R, 0], [0, -R], [0, R]]) { const x = Math.floor(b.x + i), y = Math.floor((b.y + j + this.shift * BH) / BH); if (x >= 0 && x < W && y >= 0 && y < ROWS && this.g[y][x]) { this.hit(x, y, fire ? 2 : 1); return true; } } return false; }
  str() { return this.lives + this.g.map(r => r.map(v => Math.min(9, v)).join('')).join(''); }
}
/** Où la balle la plus basse va retomber. */
const land = s => { let b = null, T = 9; for (const o of s.b) { if (o.held) return s.x; const t = o.dy > 0 ? (PY - o.y) / o.dy : (o.y + PY) / -o.dy; if (t < T * 1 || !b) { b = o; T = t; } } if (!b || b.dy < 0) return null; let x = b.x + b.dx * T; const w = W - 2 * R; x = ((x - R) % (2 * w) + 2 * w) % (2 * w); return (x > w ? 2 * w - x : x) + R; };

export const briques = {
  id: 'briques', name: 'Casse-briques', rule: 'Renvoie la balle. Neuf briques cassées poussent une rangée chez un autre.', secs: 120, last: true, mini: [1, 1], aim: true,
  how: 'Glisse le doigt pour bouger la raquette. Toutes les neuf briques, une rangée de pierres descend chez un adversaire ; à ta dernière vie, six suffisent. La caisse rouge fait tout sauter autour, le coffre lâche un bonus, l\'éclair envoie un piège gris à éviter. Trois balles perdues et tu sors.',
  art: ['M1.500 2H8V7H1.500Z|R', 'M9 2H15V7H9Z|Y', 'M16 2H22.500V7H16Z|B', 'M1.500 8H8V13H1.500Z|L', 'M16 8H22.500V13H16Z|O'].map(s => { const [d, c] = s.split('|'); return l(d, c, .8).replace('fill="none"', `fill="${{ R: '#C5402D', Y: '#E4AF33', B: '#2C54A6', L: '#4B9AB3', O: '#DE7B34' }[c]}"`); }).join('') + disc(12, 14.5, 2.4, 'K') + l('M7 21.500H17', 'K', 3),
  demo: [2.8, (c, t) => {
    box(c, 6, 3, 88, 94, 8, T.bg); const P = [[.0, 50, 80], [.55, 26, 34], [1.0, 9, 57], [1.45, 34, 80], [2.05, 66, 34], [2.8, 50, 80]]; let i = 1; while (t > P[i][0]) i++; const [a, x, y] = P[i - 1], [b, X, Y] = P[i], k = (t - a) / (b - a); for (let j = 0; j < 3; j++) for (let n = 0; n < 4; n++) { const gone = j === 2 && ((n === 0 && t > .55) || (n === 2 && t > 2.05)), at = n ? 2.05 : .55; const z = gone ? 1 - k01(t, at, at + .15) : 1; if (z > 0) box(c, 10 + n * 20.4 + (1 - z) * 9, 7 + j * 9.4 + (1 - z) * 4, 18.8 * z, 7.8 * z, 2, COL[[1, 3, 2, 5, 7, 4, 1, 6, 3, 2, 5, 1][j * 4 + n]]); }
    const px = t < 1.45 ? lerp(50, 34, ease.io(k01(t, .5, 1.35))) : lerp(34, 50, ease.io(k01(t, 1.6, 2.6))); box(c, px - 13, 86, 26, 5, 2.5, T.ink); dot(c, lerp(x, X, k), lerp(y, Y, k), 4, COL[1]); if (t > .7 && t < 1.9) { const g = 40 + (t - .7) * 45; box(c, 20, g, 13, 8, 4, COL[6]); }
  }],
  peek(c, m, x, y, s) { c.fillStyle = T.cell; rrect(c, x, y, s, s, 5); c.fill(); if (!m) return; const h = s * .82 / ROWS, w = s / W; for (let i = 0; i < W * ROWS; i++) { const v = +m[i + 1]; if (v) { c.fillStyle = COL[v]; c.fillRect(x + i % W * w + .3, y + (i / W | 0) * h + 1, w - .6, h - .5); } } for (let i = 0; i < +m[0]; i++) { c.fillStyle = COL[1]; c.beginPath(); c.arc(x + s / 2 + (i - 1) * s * .16, y + s * .92, s * .045, 0, 7); c.fill(); } },
  client: g => new Bricks(g),
  bot(b) {
    const s = new Court(b.seed, b.id + 9); s.robot = true; let turn = 0;  const foe = () => { const l = b.foes(); return l.length ? l[turn++ % l.length] : null; }; let off = 0, was = null, said = 0; s.x = s.aim = W / 2;
    return {
      on(f, d) { if (d.p) s.wait += d.p; if (d.c) s.trap += d.c; },
      tick(t) {
        if (!b.live()) return; const x = land(s); if (x === null) { was = null; const g = s.gifts.find(e => e.k !== 'piege'); if (g) s.aim += clamp(g.x - s.aim, -.16, .16); else s.aim += clamp(W / 2 - s.aim, -.05, .05); } else { if (was === null) { off = (b.rng() + b.rng() - 1) * 1.5 + (b.rng() < .012 + s.v * .0046 * (1.08 - b.level) ? 2.4 * Math.sign(b.rng() - .5) : 0); was = 1; } const go = .24 + b.level * .3; s.aim += clamp(x + off * .55 - s.aim, -go, go); }
        s.to(t); for (const e of s.ev) if (e.k === 'envoi' || e.k === 'eclair') { const to = foe(); if (to !== null) b.to(to, e.k === 'envoi' ? { p: 1 } : { c: 1 }); } s.ev.length = 0; if (t - said > .3) { said = t; b.score(s.score); b.snap(s.str()); } if (s.dead) { b.score(s.score); b.snap(s.str()); b.out(); }
      },
    };
  },
};

class Bricks {
  constructor(g) { this.g = g; this.s = new Court(g.seed, g.id + 9); this.trail = []; this.p = null; this.said = 0; g.lives = { n: LIVES, max: LIVES }; this.glow = 0; g.snap(this.s.str()); }
  layout() { const A = this.g.area, land = !!this.g.bar; this.u = Math.min((A.w - 16) / W, (A.h - 4) / H); this.x = (A.w - this.u * W) / 2; const free = Math.max(0, A.h - this.u * H); this.y = A.y + (land ? free / 2 : Math.min(Math.max(0, free - 16), Math.max(36, free / 3))); }
  /** Un robot joue à ma place, pour les photos de contrôle. */
  drive() { const s = this.s, x = land(s), g = s.gifts.find(e => e.k !== 'piege'), a = x ?? g?.x ?? W / 2; this.off = x === null ? (Math.random() - .5) * 1.1 : this.off ?? 0; const to = a + (x === null ? 0 : this.off); s.aim = s.th.has('envers') ? W - to : to; }
  at(p) { return (p.x - this.x) / this.u; }
  down(p) { this.p = { id: p.id, x: this.at(p), a: this.s.aim }; if (p.y > this.y + this.u * 9) this.s.aim = this.at(p), this.p.a = this.s.aim; }
  move(p) { if (this.p?.id !== p.id) return; const m = this.s.pw / 2; this.s.aim = clamp(this.p.a + (this.at(p) - this.p.x) * 1.15, m, W - m); if (this.s.aim === m || this.s.aim === W - m) { this.p.x = this.at(p); this.p.a = this.s.aim; } }
  up(p) { if (this.p?.id === p.id) this.p = null; } cancel() { this.p = null; }
  key(e) { const d = { ArrowLeft: -1.3, ArrowRight: 1.3 }[e.key]; if (d) this.s.aim = clamp(this.s.aim + d, 0, W); }
  on(f, d) { if (d.c && this.g.live()) { const p = this.g.foeAt(f); this.s.trap += d.c; this.g.fx.fly(p.x, p.y, this.x + this.u * W / 2, this.y, STONE, 1, 24); this.g.sfx('warn'); this.g.buzz('twice'); return; } if (!d.p || !this.g.live()) return; const p = this.g.foeAt(f); this.s.wait += d.p; this.g.fx.fly(p.x, p.y, this.x + this.u * W / 2, this.y, STONE, 5, 15); this.g.sfx('warn', { vol: .7 }); }
  events() {
    const g = this.g, s = this.s, u = this.u, P = e => [this.x + (e.x + .5) * u, this.y + (e.y + .5) * BH * u]; for (const e of s.ev) {
      if (e.k === 'casse') { const [x, y] = P(e); g.fx.burst(x, y, e.c, 5, 190, u * .22); this.run = performance.now() - (this.runT ?? 0) < 700 ? (this.run ?? 0) + 1 : 0; this.runT = performance.now(); g.note(Math.min(this.run, 12), { vol: .6 }); g.buzz('tick'); } else if (e.k === 'pierre') { g.sfx('hit', { vol: .4, rate: 1.4 }); const [x, y] = P(e); g.fx.burst(x, y, STONE, 3, 140, u * .16); } else if (e.k === 'tape') { g.sfx('place', { vol: .7, rate: 1.2 }); g.buzz('tick'); this.glow = 1; } else if (e.k === 'bord') g.sfx('tap', { vol: .3 }); else if (e.k === 'tir') g.sfx('swish', { vol: .16, rate: 2.2 });
      else if (e.k === 'saute') { const [x, y] = P(e); g.fx.ring(x, y, u * 2.2, 1); g.fx.shake(14); g.sfx('boom', { vol: .6 }); g.buzz('heavy'); }
      else if (e.k === 'envoi' || e.k === 'eclair') { const id = g.foe(), trap = e.k === 'eclair'; if (id !== null) { g.to(id, trap ? { c: 1 } : { p: 1 }); const [x, y] = P(e), p = g.foeAt(id); if (trap) { g.fx.text(x, y - 16, 'Piège envoyé', { size: 18, color: COL[5] }); g.sfx('zap', { vol: .5 }); } g.fx.fly(x, y, p.x, p.y, STONE, trap ? 1 : 5, trap ? 24 : 15); g.sfx('swish', { vol: .7 }); } } else if (e.k === 'pousse') { g.sfx('hit', { rate: .7 }); g.fx.shake(6); } else if (e.k === 'vide') { g.sfx('done'); g.gain(100, g.W / 2, this.y + u * 3, { size: 36 }); }
      else if (e.k === 'bonus') { g.sfx(e.g === 'piege' ? 'bad' : 'done'); g.buzz(e.g === 'piege' ? 'twice' : 'click'); g.fx.text(this.x + s.x * u, this.y + (PY - 1) * u, NAME[e.g], { size: 22, color: g.stage && COL[GIFT[e.g]] }); g.lives.n = s.lives; } else if (e.k === 'perdu') { g.lives.n = s.lives; g.sfx('boom', { vol: .7 }); g.buzz('heavy'); g.fx.shake(16); g.fx.burst(this.x + s.x * u, this.y + PY * u, 1, 16, 300, 11); this.trail = []; }
    } s.ev.length = 0;
  }
  draw(c, dt, t) {
    const g = this.g, s = this.s, u = this.u, X = this.x, Y = this.y, now = performance.now(); if (t > 0 && g.live()) { if (this.pilot) this.drive(); s.to(t); this.events(); if (now - this.said > 140) { this.said = now; g.score(s.score); g.snap(s.str()); } if (s.dead) { g.score(s.score); g.out(); } }
    c.fillStyle = T.panel; rrect(c, X - 4, Y - 4, W * u + 8, H * u + 8, 12); c.fill(); c.save(); c.beginPath(); c.rect(X - 4, Y - 4, W * u + 8, H * u + 8); c.clip(); const dy = -ease.io(s.shift) * BH * u;
    c.fillStyle = COL[1]; c.globalAlpha = .14 + (s.g[ROWS - 3].some(v => v) || s.g[ROWS - 4].some(v => v) ? .3 + Math.sin(now / 110) * .15 : 0); c.fillRect(X, Y + ROWS * BH * u, W * u, 2.5); c.globalAlpha = 1;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < W; x++) { const v = s.g[y][x]; if (!v) continue; const bx = X + x * u + 1.5, by = Y + y * BH * u + dy + 1.5, w = u - 3, h = BH * u - 3; if (v > 9) { brick(c, v, bx, by, w, h, now); continue; } c.fillStyle = shade(COL[v], -.24); rrect(c, bx, by, w, h, 4); c.fill(); c.fillStyle = COL[v]; rrect(c, bx, by, w, h - 3, 4); c.fill(); if (v === STONE) { c.strokeStyle = shade(COL[v], -.24); c.lineWidth = 2; c.beginPath(); c.moveTo(bx + w * .3, by + h * .2); c.lineTo(bx + w * .5, by + h * .55); c.lineTo(bx + w * .68, by + h * .35); c.stroke(); } }
    for (const e of s.gifts) { const x = X + e.x * u, y = Y + e.y * u, w = u * .92, h = u * .46; c.fillStyle = shade(COL[GIFT[e.k]], -.25); rrect(c, x - w / 2, y - h / 2 + 2, w, h, h / 2); c.fill(); c.fillStyle = COL[GIFT[e.k]]; rrect(c, x - w / 2, y - h / 2, w, h, h / 2); c.fill(); sign(c, e.k, x, y, h * .3); }
    c.fillStyle = COL[1]; for (const e of s.shots) { rrect(c, X + e.x * u - 2, Y + e.y * u, 4, u * .36, 2); c.fill(); }
    const m = s.pw / 2, px = X + s.x * u, py = Y + PY * u; this.glow = Math.max(0, this.glow - dt * 6); this.w = lerp(this.w ?? m, m, Math.min(1, dt * 14)); c.fillStyle = T.cell; rrect(c, px - this.w * u, py + 5, this.w * 2 * u, u * .32, u * .16); c.fill(); c.fillStyle = s.has('laser') ? COL[1] : T.ink; rrect(c, px - this.w * u, py + this.glow * 3, this.w * 2 * u, u * .32, u * .16); c.fill(); c.fillStyle = g.color(g.id); rrect(c, px - this.w * u * .4, py + this.glow * 3 + u * .1, this.w * .8 * u, u * .12, u * .06); c.fill();
    const fire = s.has('feu'); for (const b of s.b) { b.l ??= []; if (!b.held) b.l.push([b.x, b.y]); if (b.l.length > 9) b.l.shift(); b.l.forEach(([x, y], i) => { c.globalAlpha = i / b.l.length * .28; c.fillStyle = fire ? COL[7] : T.sub; c.beginPath(); c.arc(X + x * u, Y + y * u, R * u * (.4 + i / b.l.length * .6), 0, 7); c.fill(); }); c.globalAlpha = 1; c.fillStyle = fire ? COL[7] : T.ink; c.beginPath(); c.arc(X + b.x * u, Y + b.y * u, R * u * (fire ? 1.3 : 1.08), 0, 7); c.fill(); }
    c.restore(); // la jauge avant la prochaine rangée envoyée
    if (g.others.length) for (let i = 0; i < s.need; i++) { c.fillStyle = i < s.broke ? COL[STONE] : T.cell; rrect(c, X + (i + .5) * W / s.need * u - (W / s.need * u - 6) / 2, Y + H * u + 7, W / s.need * u - 6, 5, 2.5); c.fill(); }
    g.bar ? s.th.draw(c, g, t, Y + 6, Math.max(100, X / 2)) : s.th.draw(c, g, t, Math.max(g.area.y - 4, Y - 38), X + u * W / 2);
    if (t > 0 && t < 2.4) text(c, 'Glisse pour bouger', g.W / 2, Y + u * 9.4, 17, T.sub, { w: 600 });
  }
}
/** Une brique rare : caisse rayée, coffre à étoile, éclair. */
function brick(c, v, x, y, w, h, now) {
  const col = COL[tint(v)]; c.fillStyle = shade(col, -.3); rrect(c, x, y, w, h, 4); c.fill(); c.fillStyle = v === TNT ? col : T.ink; rrect(c, x, y, w, h - 3, 4); c.fill(); const X = x + w / 2, Y = y + (h - 3) / 2, r = h * .3; c.fillStyle = c.strokeStyle = v === TNT ? '#fff' : col; c.beginPath();
  if (v === TNT) { c.lineWidth = r * .55; c.lineCap = 'round'; for (const i of [-1, 0, 1]) { c.moveTo(X + i * r * 1.5 - r * .4, Y + r * .8); c.lineTo(X + i * r * 1.5 + r * .4, Y - r * .8); } c.stroke(); } else if (v === GOLD) { for (let i = 0; i < 10; i++) { const q = r * (i % 2 ? .6 : 1.35) * (1 + Math.sin(now / 260) * .06), a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } c.closePath(); c.fill(); } else { for (const [a, b] of [[.35, -1.4], [-.9, .25], [-.1, .25], [-.35, 1.4], [.9, -.3], [.1, -.3]]) c.lineTo(X + a * r, Y + b * r); c.closePath(); c.fill(); }
}
/** Pictogramme d'un bonus. */
function sign(c, k, x, y, r) {
  c.fillStyle = c.strokeStyle = k === 'vie' ? '#16181D' : '#fff'; c.lineWidth = r * .55; c.lineCap = 'round'; c.beginPath();
  if (k === 'piege') { c.moveTo(x - r * .8, y - r * .8); c.lineTo(x + r * .8, y + r * .8); c.moveTo(x + r * .8, y - r * .8); c.lineTo(x - r * .8, y + r * .8); c.stroke(); } else if (k === 'large') { c.moveTo(x - r * 1.3, y); c.lineTo(x + r * 1.3, y); c.moveTo(x - r * .7, y - r * .6); c.lineTo(x - r * 1.4, y); c.lineTo(x - r * .7, y + r * .6); c.moveTo(x + r * .7, y - r * .6); c.lineTo(x + r * 1.4, y); c.lineTo(x + r * .7, y + r * .6); c.stroke(); } else if (k === 'triple') { for (const d of [-1.1, 0, 1.1]) { c.moveTo(x + d * r, y); c.arc(x + d * r, y, r * .42, 0, 7); } c.fill(); }
  else if (k === 'laser') { c.moveTo(x, y - r); c.lineTo(x, y + r); c.moveTo(x - r, y - r * .3); c.lineTo(x - r, y + r); c.moveTo(x + r, y - r * .3); c.lineTo(x + r, y + r); c.stroke(); } else if (k === 'ralenti') { c.moveTo(x - r * .7, y - r); c.lineTo(x + r * .7, y - r); c.lineTo(x - r * .7, y + r); c.lineTo(x + r * .7, y + r); c.closePath(); c.fill(); } else if (k === 'feu') { c.moveTo(x, y - r * 1.2); c.quadraticCurveTo(x + r * 1.5, y + r * .4, x, y + r * 1.1); c.quadraticCurveTo(x - r * 1.5, y + r * .4, x, y - r * 1.2); c.fill(); } else { c.moveTo(x, y - r); c.lineTo(x, y + r); c.moveTo(x - r, y); c.lineTo(x + r, y); c.stroke(); }
}
