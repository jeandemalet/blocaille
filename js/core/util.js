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
  f.int = n => Math.floor(f() * n);
  f.pick = l => l[f.int(l.length)];
  f.range = (x, y) => x + f() * (y - x);
  f.shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = f.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return f;
}
export const mix = (s, k) => (Math.imul(s ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(k + 1, 0xC2B2AE35)) >>> 0;
export const newSeed = () => (Math.random() * 4294967296) >>> 0;

export class Emitter {
  #l = new Map();
  on(k, f) { (this.#l.get(k) ?? this.#l.set(k, new Set()).get(k)).add(f); return () => this.#l.get(k)?.delete(f); }
  emit(k, v) { for (const f of [...(this.#l.get(k) ?? [])]) f(v); }
}

export const inRect = (p, r, m = 0) => p.x >= r.x - m && p.x <= r.x + r.w + m && p.y >= r.y - m && p.y <= r.y + r.h + m;
export const plural = (n, a, b = a + 's') => `${n} ${Math.abs(n) > 1 ? b : a}`;
