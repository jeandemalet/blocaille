export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = {
  out: k => 1 - (1 - k) ** 3,
  io: k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2,
  back: k => Math.max(0, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2), // jamais négatif : un rayon négatif arrête le dessin
};

/** Hasard à graine : la même graine donne la même partie sur tous les téléphones. */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  f.sac = l => l[f.int(l.length)]; f.int = n => Math.floor(f() * n);
  f.pick = l => l[f.int(l.length)];
  f.range = (x, y) => x + f() * (y - x);
  f.shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = f.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return f;
}
export const mix = (s, k) => (Math.imul(s ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(k + 1, 0xC2B2AE35)) >>> 0;
export const newSeed = () => (Math.random() * 4294967296) >>> 0;
/** Le sac : l'hôte garde pour chaque jeu un mélange et le numéro de la partie, rangés tous les deux dans la graine.
 * D'une partie à l'autre on avance dans le même mélange : rien ne revient avant que tout soit passé. */
const packs = new Map(), order = (salt, k, p, L) => { const id = `${salt} ${k} ${p} ${L}`; if (!packs.has(id)) { if (packs.size > 60) packs.clear(); packs.set(id, rng(mix(mix(salt, 31 + k), p)).shuffle(Array.from({ length: L }, (_, i) => i))); } return packs.get(id); };
/** n places tirées parmi L, pour cette partie ; k sépare deux listes d'un même jeu. */
export const drawn = (seed, L, n, k = 0) => { const salt = seed >>> 8, out = []; n = Math.min(n, L); for (let at = (seed & 255) * n; out.length < n; at++) { const e = order(salt, k, Math.floor(at / L), L)[at % L]; if (!out.includes(e)) out.push(e); } return out; };
export const sac = (seed, l, n, k = 0) => drawn(seed, l.length, n, k).map(i => l[i]);
/** Une pioche de toute la liste : pop() donne d'abord les n places de cette partie, puis les autres dans le désordre. */
export const deck = (seed, L, n, k = 0) => { const a = drawn(seed, L, n, k), on = new Set(a); return [...rng(mix(seed, 555 + k)).shuffle(Array.from({ length: L }, (_, i) => i).filter(i => !on.has(i))), ...a.reverse()]; };
/** Le hasard de la k-ième question d'une manche. r.sac(liste) y prend un élément qui n'est pas sorti aux parties d'avant ; n questions au plus par partie. */
export const draw = (seed, salt, k) => { const r = rng(mix(seed, salt + k)); r.sac = (l, j = 0, n = 16) => { n = Math.min(n, l.length); return k < n ? l[drawn(seed, l.length, n, salt + j * 97)[k]] : l[r.int(l.length)]; }; return r; };
/** La graine de la prochaine partie de ce jeu. */
const bags = { at: null }; export function nextSeed(id) {
  if (!bags.at) { try { bags.at = JSON.parse(localStorage.getItem('blocaille.sacs')) ?? {}; } catch { bags.at = {}; } } const b = bags.at[id], [salt, turn] = b && b[1] < 255 ? [b[0], b[1] + 1] : [newSeed() >>> 8, 0];
  bags.at[id] = [salt, turn]; try { localStorage.setItem('blocaille.sacs', JSON.stringify(bags.at)); } catch { } return (salt * 256 + turn) >>> 0;
}

export class Emitter {
  #l = new Map();
  on(k, f) { (this.#l.get(k) ?? this.#l.set(k, new Set()).get(k)).add(f); return () => this.#l.get(k)?.delete(f); }
  emit(k, v) { for (const f of [...(this.#l.get(k) ?? [])]) f(v); }
}

export const inRect = (p, r, m = 0) => p.x >= r.x - m && p.x <= r.x + r.w + m && p.y >= r.y - m && p.y <= r.y + r.h + m;
export const plural = (n, a, b = a + 's') => `${n} ${Math.abs(n) > 1 ? b : a}`;
/** Ce que vaut la i-ième question de n : une dorée, tirée au sort et jamais dans les deux premières, vaut triple ; la dernière vaut double. */
export const prime = (seed, n, i) => i === 2 + rng(mix(seed, 7700)).int(n - 3) ? 3 : i === n - 1 ? 2 : 1;
export const primeSay = (seed, n, i) => ['', `${i + 1} sur ${n}`, 'Compte double', 'Compte triple'][prime(seed, n, i)];
