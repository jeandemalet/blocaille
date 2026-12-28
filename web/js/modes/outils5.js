// Petits outils des derniers jeux : un texte cerclé qu'on lit sur un décor chargé, et le pilote qui joue à ma place pendant les essais.
import { T, text } from '../core/theme.js';
import { rng, mix } from '../core/util.js';

/** Un texte cerné de la couleur du fond : lisible sur n'importe quel décor. */
export function say(c, s, x, y, z = 18, col = T.ink, o = {}) {
  c.font = `800 ${z}px Lexend, sans-serif`; c.textAlign = o.al ?? 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = o.bg ?? T.bg; c.lineWidth = z * .42;
  o.max ? c.strokeText(s, x, y, o.max) : c.strokeText(s, x, y); text(c, s, x, y, z, col, { w: 800, ...o });
}
/** Le geste à faire, écrit tant qu'il n'a pas été fait. */
export function geste(c, g, s, t, u = .8) { if (!g.live() || t < .3) return; const z = Math.min(20, (g.W - 30) / s.length * 1.75); say(c, s, g.W / 2, g.area.y + g.area.h * u + Math.sin(t * 4) * 2, z); }
/** Pour les essais : le robot du jeu tient le pouce. v.echo() redit au robot ce que l'hôte a envoyé avant lui. */
export function pilote(v, mode) {
  const g = v.g; if (!v.rob) {
    v.rob = mode.bot({ id: g.id, ids: g.ids, level: .8, seed: g.seed, rng: rng(mix(g.seed, 3)), secs: g.secs, at: 0, t: () => g.t(), now: () => g.now(), live: () => g.live(), foes: () => g.foes(), score() { }, snap() { }, cast() { }, to() { }, out() { }, send: d => { if (d.i && v.th) { v.th.keyed = d.i[0] !== null; v.th.a = d.i[0]; v.th.fast = !!d.i[1]; } else v.obey ? v.obey(d) : g.send(d); } });
    const on = v.on.bind(v); v.on = (f, d) => { on(f, d); v.rob.on(f, d); }; if (v.W) for (const b of v.W.b.values()) v.rob.on(0, { b: [b.id, b.x, b.z, b.dir] }); for (const d of v.echo?.() ?? []) v.rob.on(0, d);
  } v.rob.tick(g.t());
}
/** Le bouton de gauche avec son propre dessin, posé par-dessus celui du pouce. */
export function bouton(c, v, art, k = 1) { const { th, g } = v; if (g.plays === false) return; const b = th.button(), on = th.fast; c.globalAlpha = 1; c.fillStyle = on ? '#E4AF33' : T.panel; c.beginPath(); c.arc(b.x, b.y, b.r + .5, 0, 7); c.fill(); c.globalAlpha = k > 0 ? 1 : .3; c.fillStyle = c.strokeStyle = on ? '#16181D' : T.ink; c.lineCap = c.lineJoin = 'round'; c.save(); c.translate(b.x, b.y); art(c); c.restore(); c.globalAlpha = 1; }
