import { BlockView, blockBot, RareSim, Board, SHAPES, linesOf } from './blocks.js';
import { T, COL, SLOT, block, text, rrect, BOMB, onColor } from '../core/theme.js';
import { chord } from '../core/audio.js';
import { bestMove, piece } from '../core/pieces.js';
import { rng, mix, clamp, ease, deck, drawn } from '../core/util.js';
import { Theatre } from './theatre.js';

const lerp = (a, b, k) => a + (b - a) * k;
const every = (v, f) => { const d = v.draw; v.draw = function (c, dt, t) { f(t, dt); d.call(v, c); }; return v; };
const middle = v => ({ x: v.x + v.cell * v.b.w / 2, y: v.y + v.cell * v.b.h / 2 });

/* ---------- Course ----------
 * Chacun sa grille, le même départ et les mêmes pièces pour tous. Un défi commun court toujours : le premier qui le réussit le prend. */
const row1 = e => e.rows.length, col1 = e => e.cols.length, far = l => l.some(v => v === 0 || v === 7), mid2 = l => l.some(v => v === 3 || v === 4);
/** Les défis : ce qu'il faut faire, et les cases allumées de son petit dessin de quatre sur quatre. */
const DARES = [
  ['Deux lignes d\'un coup', e => e.n > 1, '....####....####'], ['Une colonne', e => col1(e) > 0, '.#...#...#...#..'], ['Une ligne couchée', e => row1(e) > 0, '....####........'], ['Une ligne et une colonne', e => row1(e) && col1(e), '.#..####.#...#..'],
  ['Une ligne au bord', e => far(e.rows) || far(e.cols), '####............'], ['Une ligne au milieu', e => mid2(e.rows) || mid2(e.cols), '....####........'], ['Trois lignes à la suite', e => e.combo > 2, '#...##..###.####'], ['Un bloc rare', e => e.rare.length > 0, '.....#..........', 1],
  ['Deux colonnes d\'un coup', e => col1(e) > 1, '#.#.#.#.#.#.#.#.'], ['Quatre lignes à la suite', e => e.combo > 3, '#...##..###.####'],
];
const PRIME = [40, 50, 60, 70, 80, 90], RUSH = 15;
/** Les défis d'une manche, tirés au sac : deux faciles, puis de plus en plus durs. */
const dares = seed => { const l = deck(seed, DARES.length, 6, 7730).reverse(), hard = i => [0, 3, 6, 8, 9].includes(i) ? 1 : 0; return [...l.slice(0, 6).sort((a, b) => hard(a) - hard(b)), ...l.slice(6)]; };
export const course = {
  id: 'course', name: 'Course', rule: 'Pose tes pièces, finis des lignes. Un défi court pour tous : le premier le prend.', secs: 90, mini: [8, 8], aim: true, trio: true,
  how: 'Même départ et mêmes pièces pour tous, mais jamais les mêmes d\'une partie à l\'autre. Le défi du haut va au premier qui le réussit, et la prime monte. Les blocs noirs agissent quand leur ligne part : l\'étoile double les points, la bombe souffle autour, l\'éclair envoie quatre pierres à un autre. Les quinze dernières secondes comptent double.',
  server(s) {
    const l = dares(s.seed); let n = -1, open = false, next = 1.5, till = 0;
    return { on(id, d) { if (d.w !== n || !open) return; open = false; next = s.t() + 1.6; s.all({ won: id, n }); }, tick(t) { if (open && t > till) { open = false; next = t + .4; s.all({ won: -1, n }); } if (!open && t > next && t < s.secs - 5) { n++; open = true; till = t + 24; s.all({ n, k: l[n % l.length], v: PRIME[Math.min(n, 5)] }); } } };
  },
  client(g) {
    const sim = new RareSim(g.seed); let dare = null, taken = null, rush = false;
    const pts = () => { g.score(sim.score); g.snap(sim.b.str()); };
    const v = new BlockView(g, {
      sim, top: 40, placed(r) {
        const p = v.mid(r.put); g.gain(r.gain, p.x, p.y); pts(); for (const e of r.rare) spark(g, v, e, 4); if (dare && !dare.sent && DARES[dare.k][1](r)) { dare.sent = true; g.send({ w: dare.n }); }
      },
      stuck() { g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset(), 1.8); pts(); },
      over(c, now) {
        const h = 32, w = Math.min(v.cell * 8 + 12, 420), x = v.x + v.cell * 4 - w / 2, y = v.y - 6 - h - 7; if (taken) { const u = clamp((now - taken.t) / 160, 0, 1), id = taken.id; c.fillStyle = COL[SLOT[id]]; rrect(c, x + w * (1 - u) / 2, y, w * u, h, 10); c.fill(); if (u === 1) text(c, `${id === g.id ? 'À toi' : g.name(id)}  +${taken.v}`, x + w / 2, y + h / 2 + 1, 16, onColor(id), { w: 800, max: w - 20 }); if (now - taken.t > 1500) taken = null; return; }
        if (!dare) { if (sim.fam && g.t() < 2) { c.fillStyle = T.ink; rrect(c, x, y, w, h, 10); c.fill(); text(c, sim.fam[0], x + w / 2, y + h / 2 + 1, 16, T.bg, { w: 700 }); } return; } const k = ease.out(clamp((now - dare.t) / 260, 0, 1)), D = DARES[dare.k]; c.save(); c.globalAlpha = k; c.translate((1 - k) * 26, 0); c.fillStyle = T.panel; rrect(c, x, y, w, h, 10); c.fill(); const q = 5.5; for (let i = 0; i < 16; i++) { c.fillStyle = D[2][i] === '#' ? D[3] ? T.ink : COL[SLOT[g.id]] : T.cell; rrect(c, x + 6 + i % 4 * q, y + 5 + (i >> 2) * q, q - .8, q - .8, 1.2); c.fill(); } text(c, D[0], x + 36, y + h / 2 + 1, 15, T.ink, { w: 700, al: 'left', max: w - 100 }); text(c, '+' + dare.v * (rush ? 2 : 1), x + w - 10, y + h / 2 + 1, 17, T.ink, { w: 800, al: 'right' }); c.restore();
      },
    });
    v.on = (f, d) => {
      if (d.a) return pelt(g, v, sim, d.a, f); if (d.k !== undefined) { dare = { ...d, t: performance.now() }; g.sfx('join', { vol: .35 }); return; }
      if (d.won === undefined || dare?.n !== d.n) return; if (d.won < 0) { dare = null; return; } const val = dare.v * (rush ? 2 : 1); taken = { id: d.won, v: val, t: performance.now() }; dare = null; if (d.won === g.id) { sim.score += val; pts(); chord(5, 4, .8); g.buzz('heavy'); g.fx.ring(v.x + v.cell * 4, v.y - 24, 90, SLOT[g.id]); } else g.sfx('steal', { vol: .5 });
    };
    return every(v, t => { if (!rush && t > g.secs - RUSH && g.live()) { rush = true; sim.k = 2; g.side = 'Points doublés'; g.fx.text(middle(v).x, middle(v).y, 'Tout compte double', { size: 30, dur: 1.6 }); g.sfx('warn', { vol: .6 }); g.buzz('twice'); } });
  },
  bot(b) {
    const sim = new RareSim(b.seed); let dare = null, k = b.id; return blockBot(b, {
      sim, played(r) { for (const e of r.rare) if (e.k === 'choc') { const l = b.foes(); if (l.length) b.to(l[k++ % l.length], { a: 4 }); } if (dare && DARES[dare.k][1](r)) b.send({ w: dare.n }); }, tick(t) { if (t > b.secs - RUSH) sim.k = 2; }, bonus: f => { const e = f.n ? sim.guess(f) : null; return e ? (dare && DARES[dare.k][1](e) ? 60 : 0) * b.level + e.rare.length * 25 * b.level : 0; },
      on(f, d) { if (d.a) { sim.stones(d.a, b.rng); b.snap(sim.b.str()); } if (d.k !== undefined) dare = d; if (d.won !== undefined && dare?.n === d.n) { if (d.won === b.id) { sim.score += dare.v * sim.k; b.score(sim.score); } dare = null; } },
    });
  },
};
/** Un bloc rare vient de partir : son effet, et l'éclair qui vise un autre. */
export const spark = (g, v, { k, i }, n) => {
  const p = v.at(i), x = p.x + v.cell / 2, y = p.y + v.cell / 2; if (k === 'or') { g.fx.text(x, y - 20, 'x2', { size: 34, color: COL[3] }); g.fx.burst(x, y, 3, 14, 280, 9); g.sfx('zap', { vol: .5, rate: 1.4 }); } if (k === 'feu') { g.fx.ring(x, y, v.cell * 2, 1); g.fx.burst(x, y, 1, 16, 340, 10); g.fx.shake(14); g.sfx('boom', { vol: .6 }); g.buzz('fall'); }
  if (k === 'choc') { const to = g.foe(); g.sfx('zap', { vol: .7 }); if (to != null) { g.to(to, { a: n }); const e = g.foeAt(to); g.fx.fly(x, y, e.x, e.y, 8, n); } }
};
/** Des pierres arrivent dans ma grille. */
export const pelt = (g, v, sim, n, f) => { const l = sim.stones(n, g.rng); if (!l.length) return; v.land(l); const p = g.foeAt(f), m = v.mid(l); g.fx.fly(p.x, p.y, m.x, m.y, 8, n); g.sfx('hit'); g.fx.shake(4 + l.length); g.buzz('heavy'); g.snap(sim.b.str()); if (v.drag) { v.drag.to = null; v.aim(); } if (performance.now() > v.frozen) v.check(); };

/* ---------- Dans le noir ----------
 * Un dessin à retenir, puis la nuit. Chaque ligne pose chez un autre une pierre qu'il ne voit qu'un instant. */
export const noir = {
  id: 'noir', name: 'Dans le noir', rule: 'Les blocs posés disparaissent. Souviens-toi où ils sont.', secs: 80, mini: [8, 8], aim: true,
  how: 'Retiens le dessin de départ pendant le décompte : il s\'efface, mais il reste là. Poser sur un bloc caché coûte cinq points et montre la grille un instant. Chaque ligne envoie une pierre à un autre, qui ne la voit qu\'en la recevant. L\'œil montre tout pendant trois secondes, l\'éclair envoie quatre pierres.',
  client(g) {
    const sim = new RareSim(g.seed, { kinds: ['oeil', 'choc', 'oeil', 'or'], often: .55, max: 20 }); let lost = 0; const show = ms => v.seen.fill(performance.now() + ms), pts = () => { g.score(Math.max(0, sim.score - lost)); g.snap(sim.b.str()); };
    const v = new BlockView(g, {
      sim, dark: true, placed(r) {
        const p = v.mid(r.put); pts(); g.gain(r.gain, p.x, p.y); if (r.n) show(200); for (const e of r.rare) { if (e.k === 'oeil') { show(3000); g.sfx('zap', { vol: .5, rate: .8 }); const m = middle(v); g.fx.ring(m.x, m.y, v.cell * 5, 3); } else spark(g, v, e, 4); }
        if (r.n) { const to = g.foe(); if (to != null) { g.to(to, { a: Math.min(3, r.n) }); const e = g.foeAt(to); g.fx.fly(p.x, p.y, e.x, e.y, 8, r.n); } }
      },
      stuck() { g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); pts(); },
    });
    show(Math.max(0, -g.t()) * 1000 + 1200); v.on = (f, d) => { if (d.a) pelt(g, v, sim, d.a, f); };
    v.missed = () => { lost += 5; show(500); g.sfx('bad'); g.buzz('twice'); g.fx.shake(8); const m = middle(v); g.gain(-5, m.x, m.y, { color: COL[1], size: 34 }); pts(); };
    return v;
  },
  bot(b) { const sim = new RareSim(b.seed, { kinds: ['oeil', 'choc', 'oeil', 'or'], often: .55, max: 20 }); let k = b.id; return blockBot(b, { sim, pace: 1.35, played(r) { const l = b.foes(), n = Math.min(3, r.n) + r.rare.filter(e => e.k === 'choc').length * 4; if (n && l.length) b.to(l[k++ % l.length], { a: n }); }, on(f, d) { if (d.a) { sim.stones(d.a, b.rng); b.snap(sim.b.str()); } } }); },
};

/* ---------- Attaque ----------
 * Mes lignes chargent mon canon. Tirer tout de suite, ou attendre un plus gros coup : une salve reçue le vide. */
/** Il n'en reste que deux d'une partie à trois ou plus : on accélère, les éliminés attendent moins. */
const duel = net => net.ids.length > 2 && net.foes().length < 2;
const FORCE = [0, 2, 6, 11, 17, 24, 30, 36, 42], FULL = 10, TIGHT = 40, force = n => n + Math.floor(n / 3);
const STORM = { grele: ['Grêle', 6], balai: ['Coup de balai', 5], poudre: ['Canons doublés', 1, 11] };
/** Règles communes au joueur et au robot : ce qui se charge, ce qui part, ce qui arrive. */
function attack(net, sim, ui = {}) {
  const q = [], th = new Theatre(sim.seed, STORM, { first: 22, gap: 19 }), r0 = rng(mix(sim.seed, 7791)); let next = 45; sim.hail = drawn(sim.seed, 4, 1, 7713)[0];
  const stop = n => { while (n && q.length) { const k = Math.min(n, q[0].n); q[0].n -= k; n -= k; if (!q[0].n) q.shift(); } return n; };
  const a = {
    q, th, n: 0, get hot() { return sim.b.filled >= TIGHT || th.has('poudre'); },
    fire() { if (!a.n) return; const k = stop(force(a.n)); a.n = 0; const to = k ? ui.foe() : null; if (to != null) net.to(to, { a: k }); ui.sent?.(to, k); },
    hit(res) {
      if (!res.n) return; const n = stop((FORCE[res.n] + Math.max(0, res.combo - 1)) * (res.rare.some(e => e.k === 'or') ? 2 : 1) * (a.hot ? 2 : 1)); a.n = Math.min(FULL, a.n + n); if (n) ui.load?.(n, res); if (a.n >= FULL) a.fire();
    },
    on(f, d) { if (d.a) { q.push({ n: d.a, at: net.t() + 2.6, f }); ui.warn?.(d.a, f); } },
    tick(t) {
      const e = th.tick(t); if (e === 'grele') q.push({ n: 4, at: t }); if (e === 'balai') { const v = r0.int(6), w = sim.b.w, l = sim.b.wipe(Array.from({ length: w * 2 }, (_, i) => (v + (i / w | 0)) * w + i % w)); for (const o of l) sim.x.delete(o.i); ui.sweep?.(l); } else r0();
      if (t > next) { const hard = t > 90 || duel(net); next = t + (hard ? 4.5 : 7); q.push({ n: hard ? 5 : 3, at: t + 1.2 }); }
      let n = 0; while (q.length && q[0].at <= t) n += q.shift().n; if (!n) return; const l = sim.stones(n, net.rng), lost = a.n; a.n = 0; ui.land?.(l, lost);
    },
  };
  return a;
}
/** Le canon, son fût qui se remplit et le nombre de pierres qui partiraient. */
const canon = (c, b, a, col, now, live) => {
  const k = a.n / FULL, on = a.n > 0, z = on && a.q.length && live ? 1 + Math.sin(now / 90) * .03 : 1; c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(z, z); c.translate(-b.w / 2, -b.h / 2); c.fillStyle = T.panel; rrect(c, 0, 0, b.w, b.h, 12); c.fill(); if (on) { c.save(); rrect(c, 0, 0, b.w, b.h, 12); c.clip(); c.fillStyle = COL[col]; c.fillRect(0, 0, b.w * (.26 + .74 * k), b.h); c.restore(); }
  const ink = on ? onColor(SLOT.indexOf(col)) : T.sub, y = b.h / 2; c.fillStyle = ink; c.save(); c.translate(23, y); c.rotate(-.42); c.beginPath(); c.moveTo(-11, -5.5); c.lineTo(9, -7.5); c.lineTo(9, -9); c.lineTo(14, -9); c.lineTo(14, 6); c.lineTo(9, 6); c.lineTo(9, 4.5); c.lineTo(-11, 5.5); c.arc(-11, 0, 5.5, Math.PI / 2, Math.PI * 1.5); c.fill(); c.restore(); c.beginPath(); c.arc(20, y + 9, 7.5, 0, 7); c.fill(); c.fillStyle = on ? COL[col] : T.panel; c.beginPath(); c.arc(20, y + 9, 3, 0, 7); c.fill(); const w = k > .55 ? ink : on ? T.ink : T.sub; text(c, String(force(a.n)), b.w - 14, y + 1, 21, w, { w: 800, al: 'right' }); if (on) block(c, b.w - 58, y - 6.5, 13, 8); c.restore();
};
export const attaque = {
  id: 'attaque', name: 'Attaque', rule: 'Tes lignes chargent ton canon. Touche-le pour tirer des pierres.', secs: 150, mini: [8, 8], last: true, aim: true, trio: true,
  how: 'Chaque ligne charge ton canon. Touche-le pour envoyer ses pierres : elles arrêtent d\'abord celles qui arrivent, le reste file chez un autre. Plein, il frappe plus fort et part tout seul, mais une salve reçue le vide. Étoile, bombe et éclair agissent quand leur ligne part. Grille presque pleine, ton canon charge deux fois plus vite. Grille bouchée, tu sors.',
  client(g) {
    const sim = new RareSim(g.seed), mid = () => ({ x: v.gun.x + v.gun.w / 2, y: v.gun.y + v.gun.h / 2 });
    const fresh = () => { g.snap(sim.b.str()); if (v.drag) { v.drag.to = null; v.aim(); } };
    const a = attack(g, sim, {
      foe: () => g.foe(), warn() { g.sfx('warn', { vol: .7 }); g.buzz('twice'); }, load(n, r) { const p = v.mid(r.put), e = mid(); g.fx.fly(p.x, p.y, e.x, e.y, 8, Math.min(8, n)); },
      sent(to, n) { const p = mid(); g.sfx('boom', { vol: .4, rate: 1.5 }); g.buzz('heavy'); g.fx.ring(p.x, p.y, 60, SLOT[g.id]); if (to == null) return; const e = g.foeAt(to); g.fx.fly(p.x, p.y, e.x, e.y, 8, n); g.sfx('pass', { vol: .7 }); },
      land(l, lost) { v.land(l); g.sfx('hit'); g.fx.shake(4 + l.length); g.buzz('heavy'); if (lost > 2) { const p = mid(); g.fx.burst(p.x, p.y, 8, 12, 260, 9); g.fx.text(p.x + 30, p.y + 40, 'Canon vidé', { size: 18, color: COL[1] }); } fresh(); v.check(); },
      sweep(l) { v.dust(l); fresh(); },
    });
    const v = new BlockView(g, {
      sim, top: 54, placed(r) { g.score(sim.score); for (const e of r.rare) spark(g, v, e, 5); a.hit(r); g.snap(sim.b.str()); }, stuck() { g.out(); },
      over(c, now) { // le canon à gauche, l'annonce et les pierres en route à droite
        const t = g.t(), b = v.gun, X = b.x + b.w + 10, n = a.q.reduce((s, e) => s + e.n, 0), s = 12, live = g.live(); canon(c, b, a, SLOT[g.id], now, live); const busy = a.th.draw(c, g, t, b.y - 1, (X + v.x + v.cell * 8) / 2);
        if (!busy && sim.fam && t < 2.5) text(c, sim.fam[0], X, b.y + 16, 14, T.sub, { w: 600, al: 'left', max: v.x + v.cell * 8 - X }); if (live && sim.b.filled >= TIGHT && !busy) text(c, 'Canon doublé', X, b.y + 14, 15, COL[1], { w: 800, al: 'left' });
        if (!n) return; const soon = a.q[0].at - t < 1 && t * 8 % 1 < .5, max = Math.floor((v.x + v.cell * 8 - X - 26) / (s + 1)); for (let i = 0; i < Math.min(n, max); i++) block(c, X + i * (s + 1), b.y + b.h - s - 1, s, soon ? 1 : 8); if (n > max) text(c, '+' + (n - max), X + max * (s + 1) + 4, b.y + b.h - 6, 12, T.sub, { al: 'left' });
      },
    });
    Object.defineProperty(v, 'gun', { get: () => ({ x: v.x - 6, y: v.y - 60, w: 128, h: 46 }) });
    const down = v.down; v.down = p => { const b = v.gun; if (p.x > b.x - 8 && p.x < b.x + b.w + 8 && p.y > b.y - 10 && p.y < b.y + b.h + 6) { if (a.n) a.fire(); else { g.sfx('tap', { rate: .7 }); g.buzz('tick'); } return; } down.call(v, p); };
    v.key = e => { if (e.key === ' ' || e.key === 'Enter') a.fire(); }; const drive = v.drive; v.drive = n => { if (a.n > 5 || a.n && a.q.length) a.fire(); drive.call(v, n); };
    v.on = (f, d) => a.on(f, d); return every(v, t => g.live() && a.tick(t));
  },
  bot(b) {
    const sim = new RareSim(b.seed); let k = b.id; const foe = () => { const l = b.foes(); return l.length ? l[k++ % l.length] : null; }, a = attack(b, sim, { foe, land: () => b.snap(sim.b.str()), sweep: () => b.snap(sim.b.str()) }); let think = 3;
    return blockBot(b, {
      sim, pace: 1.1, played(r) { for (const e of r.rare) if (e.k === 'choc') { const to = foe(); if (to != null) b.to(to, { a: 5 }); } a.hit(r); }, stuck: () => b.out(), on: a.on, bonus: f => f.cells.some(i => sim.x.has(i)) ? 22 * b.level : 0,
      tick(t) { a.tick(t); if (t < think) return; think = t + .9 + b.rng(); if (a.n && (a.q.length ? b.rng() < .25 + b.level * .6 : a.n >= 3 + b.level * 5 || b.rng() < .12)) a.fire(); },
    });
  },
};

/* ---------- Bombes ----------
 * La mèche passe avec la bombe : finir la ligne au dernier moment, c'est la rendre presque brûlée. */
const FUSE = { pluie: ['Pluie de bombes', 1], court: ['Mèches rapides', 7, 9] }, RUNES = ['gel', 'choc', 'gel', 'vie', 'choc'];
function bombs(net, sim, ui = {}) {
  const m = new Map(), th = new Theatre(sim.seed, FUSE, { first: 24, gap: 21, salt: 7792 }); let next = 4, lives = 3, was = 0; const lose = () => { lives--; ui.lives?.(lives); if (!lives) net.out(); };
  const add = (sec, from) => { const [i] = sim.stones(1, net.rng, BOMB); if (i === undefined) return; m.set(i, { end: net.t() + sec, all: Math.max(sec, 12) }); ui.add?.(i, from); };
  const a = {
    m, th, lose, ice: 0, clear: () => m.clear(), hit(res) {
      for (const e of res.gone) { const o = m.get(e.i); if (!o) continue; m.delete(e.i); const left = Math.max(0, o.end - net.t()), hot = left < 4; sim.score += hot ? 50 : 25; const to = ui.foe(); if (to != null) net.to(to, { b: +clamp(left + 4, 6, 13).toFixed(1) }); ui.sent?.(to, e.i, hot); }
      for (const e of res.rare) { if (e.k === 'gel') a.ice = net.t() + 7; if (e.k === 'choc') { const to = ui.foe(); if (to != null) net.to(to, { b: 6 }); } if (e.k === 'vie') { if (lives < 3) ui.lives?.(++lives); else sim.score += 60; } ui.rare?.(e); }
    },
    on(f, d) { if (d.b) add(d.b, f); },
    tick(t) {
      const dt = Math.min(.5, t - was); was = t; if (t < a.ice) for (const o of m.values()) o.end += dt; else if (th.has('court')) for (const o of m.values()) o.end -= dt * .8;
      if (th.tick(t) === 'pluie') for (let i = 0; i < 3; i++) add(10 + i * 3);
      if (t > next) { next = t + Math.max(4, 10 - t / 18) * (duel(net) ? .65 : 1); add(14); }
      for (const [i, b] of m) if (t >= b.end) {
        m.delete(i); const w = sim.b.w, r = i / w | 0, c = i % w, l = []; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (y >= 0 && x >= 0 && y < w && x < w) { l.push(y * w + x); m.delete(y * w + x); sim.x.delete(y * w + x); }
        ui.boom?.(i, sim.b.wipe(l)); lose(); if (!lives) return;
      }
    },
  };
  return a;
}
export const bombes = {
  id: 'bombes', name: 'Bombes', rule: 'Une ligne sur la bombe avant zéro : elle part chez un autre, avec sa mèche.', secs: 150, mini: [8, 8], last: true, aim: true,
  how: 'Des bombes tombent sur ta grille. Finis une ligne dessus avant zéro et elle part chez un autre avec le temps qui lui reste : plus tu attends, plus elle est courte pour lui. Le flocon arrête tes mèches, l\'éclair envoie une bombe, le cœur rend une vie. Trois vies.',
  client(g) {
    const sim = new RareSim(g.seed, { kinds: RUNES, often: .55, max: 26 }); g.lives = { n: 3, max: 3 }; let beep = 9;
    const a = bombs(g, sim, {
      foe: () => g.foe(), lives: n => { g.lives.n = n; },
      add(i, f) { v.land([i]); g.sfx('drop'); if (f !== undefined) { const p = g.foeAt(f), o = v.at(i); g.fx.fly(p.x, p.y, o.x + v.cell / 2, o.y + v.cell / 2, BOMB, 1, 26); g.sfx('warn', { vol: .6 }); g.buzz('twice'); } g.snap(sim.b.str()); if (v.drag) { v.drag.to = null; v.aim(); } v.check(); },
      sent(to, i, hot) { const p = v.at(i); g.sfx('pass'); if (hot) { g.fx.text(p.x + v.cell / 2, p.y - 6, 'De justesse', { size: 24, color: COL[1] }); g.buzz('twice'); } if (to != null) { const e = g.foeAt(to); g.fx.fly(p.x, p.y, e.x, e.y, BOMB, 1, 26); } },
      rare({ k, i }) { const p = v.at(i), q = v.cell / 2; g.sfx(k === 'vie' ? 'win' : 'zap', { vol: .5 }); g.fx.ring(p.x + q, p.y + q, v.cell * 3, k === 'vie' ? 1 : 5); g.fx.text(p.x + q, p.y - 4, k === 'vie' ? 'Une vie' : k === 'gel' ? 'Mèches gelées' : 'Bombe envoyée', { size: 22, color: COL[k === 'vie' ? 1 : 5] }); },
      boom(i, l) { const p = v.at(i), q = v.cell / 2; for (const e of l) { const o = v.at(e.i); g.fx.burst(o.x + q, o.y + q, e.col, 5, 330, 11); } g.fx.ring(p.x + q, p.y + q, v.cell * 3, 1); g.fx.shake(24); g.sfx('boom', { vol: 1 }); g.buzz('fall'); g.snap(sim.b.str()); },
    });
    const v = new BlockView(g, {
      sim, top: 38, placed(r) { a.hit(r); g.score(sim.score); g.snap(sim.b.str()); },
      stuck() { a.lose(); if (g.live()) { g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); a.clear(); v.wreck(sim.reset()); g.snap(sim.b.str()); } },
      over(c) {
        const t = g.t(), ice = t < a.ice; let min = 99; for (const [i, b] of a.m) {
          const p = v.at(i), q = v.cell, left = Math.max(0, b.end - t), hot = left < 4 && !ice; if (!ice) min = Math.min(min, left); if (ice) block(c, p.x, p.y, q, 2); else if (hot && t * 5 % 1 < .5) block(c, p.x, p.y, q, 1);
          c.strokeStyle = hot || ice ? '#fff' : T.bg; c.lineWidth = q * .07; c.beginPath(); c.arc(p.x + q / 2, p.y + q / 2, q * .37, -Math.PI / 2, -Math.PI / 2 + 6.283 * left / b.all); c.stroke(); text(c, String(Math.ceil(left)), p.x + q / 2, p.y + q / 2 + 1, q * .4, hot || ice ? '#fff' : T.bg, { w: 700 });
        }
        if (!a.th.draw(c, g, t, v.y - 44, v.x + v.cell * 4) && t < 2.5 && sim.fam) text(c, sim.fam[0], v.x + v.cell * 4, v.y - 27, 15, T.sub, { w: 600 });
        const k = Math.ceil(min); if (k !== beep) { beep = k; if (k <= 4 && g.live()) g.sfx('tick', { rate: 1.6 - k * .12 }); }
      },
    });
    v.on = (f, d) => a.on(f, d); return every(v, t => g.live() && a.tick(t));
  },
  bot(b) {
    const sim = new RareSim(b.seed, { kinds: RUNES, often: .55, max: 26 }); let k = b.id; const a = bombs(b, sim, { foe: () => { const l = b.foes(); return l.length ? l[k++ % l.length] : null; } });
    return blockBot(b, { sim, played: r => a.hit(r), stuck: s => { a.lose(); a.clear(); sim.reset(); s.hold(3); }, tick: t => a.tick(t), on: a.on, bonus: f => (f.cells.some(i => a.m.has(i)) ? 60 : 0) + (f.cells.some(i => sim.x.has(i)) ? 20 * b.level : 0) });
  },
};

/* ---------- Mêlée : une seule grille pour tous ----------
 * Une bande dorée se déplace : une ligne finie là compte triple, tout le monde y court. */
const big = n => n < 3 ? 9 : n === 3 ? 10 : 11, PRIZE = [0, 10, 25, 45, 70, 100, 130], GEMS = ['or', 'feu', 'choc'], LATE = 15;
/** La grille commune, tenue pareil par l'arbitre, les joueurs et les robots. */
class Common {
  constructor(seed, n) { const w = big(n), src = new RareSim(seed, { max: 30 }), o = w - 8 >> 1, at = i => ((i >> 3) + o) * w + i % 8 + o; this.b = new Board(w); this.x = new Map(); this.zone = null; src.b.a.forEach((v, i) => { if (v) this.b.a[at(i)] = 8; }); for (const [i, k] of src.x) this.x.set(at(i), k); }
  play([i, r, c, k, at], col) {
    const s = SHAPES[i], w = this.b.w, f = linesOf(this.b, this.b.preview(s, r, c).cells), z = this.zone; if (k) this.x.set((r + s.cells[at][0]) * w + c + s.cells[at][1], k); const res = Object.assign(this.b.play(s, r, c, col), f, { rare: [] }); res.gold = !!z && res[z[0] ? 'cols' : 'rows'].includes(z[1]); let more = 0, twice = 1;
    for (let j = 0; j < res.gone.length; j++) { const g = res.gone[j].i, e = this.x.get(g); if (!e) continue; this.x.delete(g); res.rare.push({ k: e, i: g }); if (e === 'or') twice *= 2; if (e === 'feu') { const l = [], X = g % w, Y = g / w | 0; for (let y = Y - 1; y <= Y + 1; y++) for (let x = X - 1; x <= X + 1; x++) if (x >= 0 && y >= 0 && x < w && y < w) l.push(y * w + x); const o = this.b.wipe(l); more += 10 + o.length * 3; res.gone.push(...o); } }
    res.gain = s.n + (PRIZE[Math.min(res.n, 6)] * (res.gold ? 3 : 1) + more) * twice; return res;
  }
  /** Une bande déjà bien entamée, pour que ça se joue vite. */
  lane(r) { const { w, a } = this.b, l = []; for (let k = 0; k < 2; k++) for (let i = 0; i < w; i++) { let n = 0; for (let j = 0; j < w; j++) if (a[k ? j * w + i : i * w + j]) n++; l.push([k, i, n + r() * 2.5]); } return l.sort((p, q) => q[2] - p[2])[r.int(4)].slice(0, 2); }
}
const gem = (r, p, k = GEMS[r.int(3)]) => ({ ...p, x: { k, at: r.int(SHAPES[p.s].n) } }), some = (r, ok) => { const p = piece(r, ok); return r() < .13 ? gem(r, p) : p; }, last3 = p => p.x ? [p.x.k, p.x.at] : [];
export const melee = {
  id: 'melee', name: 'Mêlée', rule: 'Une seule grille pour tous. Finis une ligne avant les autres, triple dans la bande dorée.', secs: 80, referee: true,
  how: 'Tout le monde pose sur la même grille en même temps, et tu vois la pièce que chacun approche. Celui qui finit une ligne prend tous ses points, triplés dans la bande dorée, qui change de place. Étoile : points doublés. Bombe : tout saute autour. Éclair : tu voles des points au premier. Le dernier reçoit des cadeaux, et les quinze dernières secondes comptent double.',
  server(s) {
    const m = new Common(s.seed, s.ids.length); let next = 7, end = 0, gift = 18;
    return {
      on(id, d) {
        if (!Array.isArray(d.p)) return; const [i, r, c, k, at] = d.p, sh = SHAPES[i]; if (!sh || !Number.isInteger(r) || !Number.isInteger(c) || k && (!GEMS.includes(k) || !sh.cells[at])) return; if (!m.b.fits(sh, r, c)) return s.to(id, { no: 1 });
        const res = m.play(d.p, SLOT[id]), gain = res.gain * (s.t() > s.secs - LATE ? 2 : 1); let st; if (res.rare.some(e => e.k === 'choc')) { const top = s.ids.filter(o => o !== id).sort((p, q) => s.score[q] - s.score[p])[0], v = Math.min(25, s.score[top] ?? 0); if (v > 0) { s.add(top, -v); s.add(id, v); st = [top, v]; } }
        s.add(id, gain); s.all({ p: d.p, w: id, g: gain, st }); if (res.gold) { m.zone = null; s.all({ z: null }); next = s.t() + 2.5; }
      },
      tick(t) {
        if (m.zone && t > end) { m.zone = null; s.all({ z: null }); next = t + 2; } if (!m.zone && t > next && t < s.secs - 4) { m.zone = m.lane(s.rng); end = t + 13; s.all({ z: m.zone }); }
        if (t > gift && t < s.secs - 6) { gift = t + 14; const l = [...s.ids].sort((p, q) => s.score[p] - s.score[q]); if (s.score[l[l.length - 1]] - s.score[l[0]] > 12) s.to(l[0], { gift: 1 }); }
      },
    };
  },
  client(g) {
    const sim = new Common(g.seed, g.ids.length), { b } = sim, r = rng(mix(g.seed, g.id)), tray = [some(r), piece(r, s => s.n <= 3), some(r)], eyes = new Map(); let swap = 0, said = 0, last = '', zoneT = 0, rush = false;
    /** Ma pièce en main, montrée aux autres : où elle flotte, en cases, et où elle tomberait. */
    const show = () => {
      const now = performance.now(), d = g.live() ? v.drag : null; if (!d) { if (last) { last = ''; g.cast({ v: 0 }); } return; } if (now - said < 55) return;
      const h = v.held(), m = [d.pc.s, +((h.x - v.x) / v.cell).toFixed(2), +((h.y - v.y) / v.cell).toFixed(2), ...(d.to ? [d.to.r, d.to.c] : [])], s = m.join(); if (s === last && now - said < 600) return; said = now; last = s; g.cast({ v: m });
    };
    const v = new BlockView(g, { sim, tray: () => tray, tint: SLOT[g.id], ask: (i, y, x) => g.send({ p: [tray[i].s, y, x, ...last3(tray[i])] }), over(c) {
      const now = performance.now(), q = v.cell; if (sim.zone) { // la bande dorée
        const [k, i] = sim.zone, u = ease.back(clamp((now - zoneT) / 300, 0, 1)), L = q * b.w * u, o = (q * b.w - L) / 2, x = v.x + (k ? i * q : o), y = v.y + (k ? o : i * q), w = k ? q : L, h = k ? L : q; c.globalAlpha = .2; c.fillStyle = COL[3]; rrect(c, x, y, w, h, q * .2); c.fill(); c.globalAlpha = 1; c.strokeStyle = COL[3]; c.lineWidth = 3.5; rrect(c, x, y, w, h, q * .2); c.stroke();
        const X = k ? x + q / 2 : v.x + q * b.w - 12, Y = k ? v.y + 2 : y + q / 2; c.fillStyle = COL[3]; rrect(c, X - 15, Y - 11, 30, 22, 7); c.fill(); text(c, 'x3', X, Y + 1, 14, '#16181D', { w: 800 });
      }
      for (const [id, e] of eyes) {
        if (now - e.t > 1600 || g.outs.includes(id)) { eyes.delete(id); continue; } const s = SHAPES[e.s], X = v.x + e.x * q, Y = v.y + e.y * q, col = SLOT[id];
        if (e.r !== undefined && b.fits(s, e.r, e.c)) for (const [a, k] of s.cells) { const x = v.x + (e.c + k) * q, y = v.y + (e.r + a) * q; c.globalAlpha = .3; c.fillStyle = COL[col]; rrect(c, x + 1.4, y + 1.4, q - 2.8, q - 2.8, q * .13); c.fill(); c.globalAlpha = 1; c.strokeStyle = COL[col]; c.lineWidth = 2; rrect(c, x + 2.4, y + 2.4, q - 4.8, q - 4.8, q * .11); c.stroke(); }
        for (const [a, k] of s.cells) block(c, X + k * q, Y + a * q, q, col, .9, .72); c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = T.panel; c.strokeText(g.name(id), X + s.w * q / 2, Y - 9); text(c, g.name(id), X + s.w * q / 2, Y - 9, 13, COL[col], { w: 700 });
      }
    } });
    v.on = (f, d) => {
      if (d.v !== undefined) { if (!d.v) { eyes.delete(f); return; } const [s, X, Y, r, c] = d.v; if (!SHAPES[s]) return; const e = eyes.get(f), n = { s, X, Y, r, c, t: performance.now() }; eyes.set(f, e?.s === s ? Object.assign(e, n) : { ...n, x: X, y: Y }); return; }
      if (d.z !== undefined) { sim.zone = d.z; zoneT = performance.now(); if (d.z) { g.sfx('join', { vol: .4 }); g.buzz('tick'); } return; }
      if (d.gift) { const i = tray.findIndex((p, j) => !p.x && v.drag?.i !== j && v.wait?.i !== j); if (i < 0) return; tray[i] = { ...gem(r, piece(r, s => s.n <= 3 && b.any(s))), born: performance.now() }; const o = v.slot(i); g.fx.text(o.x + o.w / 2, o.y + 14, 'Cadeau', { size: 20, color: COL[3] }); g.sfx('win', { vol: .4 }); g.buzz('twice'); return; }
      if (d.no) { const w = v.wait; v.wait = null; g.sfx('bad'); g.buzz('twice'); if (w) g.fx.text(v.x + (w.c + 1) * v.cell, v.y + w.r * v.cell, 'Trop tard', { size: 22, color: COL[1] }); return; }
      if (!d.p) return; const mine = d.w === g.id; eyes.delete(d.w); const res = sim.play(d.p, SLOT[d.w]), p = v.mid(res.put); v.show(res, { mine });
      for (const { k, i } of res.rare) { const o = v.at(i), x = o.x + v.cell / 2, y = o.y + v.cell / 2; g.fx.ring(x, y, v.cell * 2.2, k === 'or' ? 3 : k === 'feu' ? 1 : 5); if (k === 'feu') { g.fx.shake(12); g.sfx('boom', { vol: .5 }); } else g.sfx('zap', { vol: .45 }); }
      if (res.gold) { g.fx.text(p.x, p.y - 32, 'Triple', { size: mine ? 30 : 22, color: COL[3] }); if (mine) { chord(5, 4, .7); g.buzz('heavy'); } }
      if (d.st) { const [id, n] = d.st, e = id === g.id ? { x: g.W / 2, y: v.y - 10 } : g.foeAt(id), o = mine ? p : g.foeAt(d.w); g.fx.fly(e.x, e.y, o.x, o.y, SLOT[id], 6, 16); if (id === g.id) { g.fx.text(g.W / 2, v.y + 40, `${g.name(d.w)} te vole ${n}`, { size: 22, color: COL[1], dur: 1.5 }); g.sfx('steal'); g.buzz('twice'); } }
      if (mine) { if (v.wait) tray[v.wait.i] = { ...some(r), born: performance.now() }; v.wait = null; }
      if (mine || res.n) g.gain(d.g, p.x, p.y, mine ? {} : { color: g.color(d.w), size: 24 }); if (v.drag) { v.drag.to = null; v.aim(); }
    };
    return every(v, (t, dt) => {
      show(); for (const e of eyes.values()) { const k = Math.min(1, dt * 22); e.x += (e.X - e.x) * k; e.y += (e.Y - e.y) * k; } if (!rush && t > g.secs - LATE && g.live()) { rush = true; g.side = 'Points doublés'; g.fx.text(middle(v).x, middle(v).y, 'Tout compte double', { size: 30, dur: 1.6 }); g.sfx('warn', { vol: .6 }); g.buzz('twice'); }
      if (v.wait || v.drag || tray.some(p => b.any(SHAPES[p.s]))) { swap = 0; return; } swap ||= t; if (t < swap + .7) return;
      for (let i = 0; i < 3; i++) tray[i] = { ...piece(r, s => b.any(s)), born: performance.now() }; swap = 0; g.sfx('swish', { vol: .5 });
    });
  },
  bot(b) {
    const sim = new Common(b.seed, b.ids.length), bd = sim.b, r = b.rng, tray = [some(r), some(r), some(r)]; let next = 1.5, m = null, from = 0, said = 0;
    const worth = f => { const z = sim.zone, l = f.n ? linesOf(bd, f.cells) : null; return l ? (z && l[z[0] ? 'cols' : 'rows'].includes(z[1]) ? 45 : 0) * b.level + (f.cells.some(i => sim.x.has(i)) ? 18 : 0) * b.level : 0; };
    return {
      on(_, d) { if (d.p) sim.play(d.p, SLOT[d.w]); if (d.z !== undefined) sim.zone = d.z; if (d.gift && !m) tray[0] = gem(r, piece(r, s => s.n <= 3)); },
      /** Le robot aussi promène sa pièce avant de la poser : on peut la lui souffler. */
      tick(t) {
        if (!b.live()) return; const carry = 1.25 - b.level * .5;
        if (!m) { if (t < next - carry) return; m = bestMove(bd, tray, r, 1 - b.level, worth); if (!m) { for (let i = 0; i < 3; i++) tray[i] = piece(r, s => bd.any(s)); next = t + carry + .8; return; } from = t; next = Math.max(next, t + carry); }
        const p = tray[m.slot], s = SHAPES[p.s]; if (!bd.fits(s, m.r, m.c)) { m = null; b.cast({ v: 0 }); next = t + carry + .5; return; }
        if (t < next) { if (t - said > .06) { said = t; const k = Math.min(1, (t - from) / (next - from) * 1.15), e = 1 - (1 - k) ** 2; b.cast({ v: [p.s, +lerp(bd.w * (m.slot + .5) / 3 - s.w / 2, m.c, e).toFixed(2), +lerp(bd.h + 1, m.r, e).toFixed(2), ...(k > .75 ? [m.r, m.c] : [])] }); } return; }
        b.send({ p: [p.s, m.r, m.c, ...last3(p)] }); tray[m.slot] = some(r); m = null; next = t + 3.3 - b.level * 1.6 + r() * 1.2;
      },
    };
  },
};

/* ---------- Pioche : les mêmes pièces pour tout le monde, quatre à deux, cinq dès trois joueurs ----------
 * De temps en temps un gros lot se montre sous clé quatre secondes : chacun fait de la place, puis c'est la course. */
const heapOf = ids => ids.length < 3 ? 4 : 5, LOT = 40, shut = (p, now) => p?.open > now;
export const pioche = {
  id: 'pioche', name: 'Pioche', rule: 'Les mêmes pièces pour tout le monde. Premier qui pose, premier servi.', secs: 85, mini: [8, 8], trio: true, aim: true,
  how: 'Chacun sa grille, mais les pièces sont au milieu et se vident sous tes yeux. Le gros lot se montre quatre secondes sous clé : fais-lui de la place, il vaut quarante points au premier qui le pose. Étoile, bombe et éclair agissent quand leur ligne part. Les quinze dernières secondes comptent double.',
  server(s) {
    const mk = small => { const p = { k: k++, ...piece(s.rng, small ? x => x.n <= 4 : undefined), t: s.now() }; return s.rng() < .2 ? gem(s.rng, p) : p; }; let k = 0, lot = 9; const m = Array.from({ length: heapOf(s.ids) }, (_, i) => mk(i % 2 > 0)), say = () => s.all({ m });
    return {
      init: say, on(id, d) { const i = m.findIndex(p => p && p.k === d.k); if (i < 0 || shut(m[i], s.now() + 120)) return s.to(id, { no: d.k }); const small = SHAPES[m[i].s].n <= 4; m[i] = null; s.to(id, { ok: d.k }); say(); s.after(.3, () => { m[i] = mk(i % 2 || !small); say(); }); },
      tick(t) {
        const now = s.now(); if (t > lot && t < s.secs - 8) { lot = t + 15; const i = s.rng.int(m.length); if (m[i]) { m[i] = { ...gem(s.rng, { k: k++, ...piece(s.rng, x => x.n >= 5) }, 'or'), v: LOT, t: now, open: now + 4000 }; say(); } }
        m.forEach((p, i) => { if (p && now - p.t > 14000) { m[i] = mk(true); say(); } });
      },
    };
  },
  client(g) {
    const sim = new RareSim(g.seed); let m = Array(heapOf(g.ids)).fill(null), stop = 0, rush = false, rang = 0; const eyes = {};
    const v = new BlockView(g, { sim, slots: m.length, tray: () => m, ask: (i, r, c) => g.send({ k: m[i]?.k ?? -1 }) }), down = v.down;
    v.down = p => { const i = v.slotAt(p); if (i >= 0 && shut(m[i], g.now())) { g.sfx('tap', { rate: .7 }); g.buzz('tick'); return; } down.call(v, p); }; v.okay = p => !shut(p, g.now()) && sim.b.any(SHAPES[p.s]);
    v.picked = i => g.cast({ h: i });
    v.mark = (c, i, x, y) => {
      let n = 0; for (const id in eyes) if (eyes[id] === i) block(c, x - 8 + n++ * 18, y - 16, 16, SLOT[id]); const p = m[i]; if (!p?.v) return; const e = v.slot(i), left = (p.open - g.now()) / 1000, X = e.x + e.w / 2, Y = e.y + e.h / 2; c.fillStyle = COL[3]; rrect(c, X - 25, e.y - 2, 50, 22, 8); c.fill(); text(c, '+' + p.v * sim.k, X, e.y + 10, 14, '#16181D', { w: 800 });
      if (left > 0) { c.fillStyle = T.ink; c.beginPath(); c.arc(X, Y, 19, 0, 7); c.fill(); c.strokeStyle = COL[3]; c.lineWidth = 4; c.beginPath(); c.arc(X, Y, 15, -Math.PI / 2, -Math.PI / 2 + 6.283 * left / 4); c.stroke(); text(c, String(Math.ceil(left)), X, Y + 1, 15, T.bg, { w: 800 }); } else if (rang !== p.k) { rang = p.k; g.sfx('go', { vol: .4 }); g.buzz('click'); g.fx.ring(X, Y, 60, 3); }
    };
    const stolen = () => { g.fx.text(v.hub.x, v.side ? v.hub.y : v.ty - 10, 'Raflé', { size: 30, color: COL[1] }); g.sfx('steal'); g.buzz('twice'); };
    v.on = (f, d) => {
      if (d.a) return pelt(g, v, sim, d.a, f); if (d.h !== undefined) { eyes[f] = d.h; return; }
      if (d.m) { const now = performance.now(); d.m.forEach((p, i) => { if (p) { p.born = m[i]?.k === p.k ? m[i].born : now; if (p.v && m[i]?.k !== p.k && p.open > g.now()) g.sfx('flag', { vol: .5 }); } }); const h = v.drag; if (h && d.m[h.i]?.k !== h.pc.k) { v.cancel(); stolen(); } m = d.m; return; }
      if (d.no !== undefined) { v.wait = null; stolen(); return; }
      if (d.ok !== undefined && v.wait) {
        const w = v.wait; v.wait = null; const res = sim.lay(w.pc, w.r, w.c), p = v.mid(res.put), lot = (w.pc.v ?? 0) * sim.k; v.show(res); for (const e of res.rare) spark(g, v, e, 4); if (lot) { sim.score += lot; g.cast({ lot }); chord(5, 4, .8); g.fx.burst(p.x, p.y, 3, 16, 300, 9); g.fx.text(p.x, p.y - 34, 'Gros lot', { size: 28, color: COL[3] }); }
        g.score(sim.score); g.gain(res.gain + lot, p.x, p.y); g.snap(sim.b.str());
      }
      if (d.lot) { const e = g.foeAt(f); g.fx.text(e.x, e.y + 34, '+' + d.lot, { size: 20, color: COL[3] }); }
    };
    return every(v, t => {
      if (!rush && t > g.secs - LATE && g.live()) { rush = true; sim.k = 2; g.side = 'Points doublés'; g.fx.text(middle(v).x, middle(v).y, 'Tout compte double', { size: 30, dur: 1.6 }); g.sfx('warn', { vol: .6 }); g.buzz('twice'); }
      if (!g.live() || v.wait || m.some(p => !p || sim.b.any(SHAPES[p.s]))) { stop = 0; return; } stop ||= t; if (t < stop + 2.5) return; stop = 0;
      g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); g.snap(sim.b.str());
    });
  },
  bot(b) {
    const sim = new RareSim(b.seed); let m = [], next = 2, want = null, bad = 0, k = b.id;
    return {
      on(_, d) {
        if (d.a) { sim.stones(d.a, b.rng); b.snap(sim.b.str()); } if (d.m) m = d.m; if (d.no !== undefined) want = null;
        if (d.ok !== undefined && want) { const res = sim.lay(want.p, want.r, want.c), l = b.foes(); if (want.p.v) { sim.score += want.p.v * sim.k; b.cast({ lot: want.p.v * sim.k }); } if (l.length) for (const e of res.rare) if (e.k === 'choc') b.to(l[k++ % l.length], { a: 4 }); want = null; b.score(sim.score); b.snap(sim.b.str()); }
      },
      tick(t) {
        if (t > b.secs - LATE) sim.k = 2; const lot = m.find(p => p?.v && !shut(p, b.now())), hot = lot && sim.b.any(SHAPES[lot.s]) && b.rng() < .004 + b.level * .02; if (t < next && !hot || !b.live() || want) return; next = t + 3.4 - b.level * 1.7 + b.rng(); const l = m.map(p => shut(p, b.now()) || hot && p !== lot ? null : p), x = bestMove(sim.b, l, b.rng, 1 - b.level); if (!x) { if (++bad > 1) { sim.reset(); bad = 0; b.snap(sim.b.str()); } return; } bad = 0; want = { p: m[x.slot], r: x.r, c: x.c }; b.send({ k: want.p.k });
      },
    };
  },
};
