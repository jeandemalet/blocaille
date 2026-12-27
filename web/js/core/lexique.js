// Les mots acceptés : un automate chargé une fois, qui sait dire si un mot existe et où peut continuer un début de mot.
let D = null, root = 0, wait = null;
/** Charge la liste. Dans les tests, elle vient du disque. */
export const load = () => wait ??= (async () => { let b; if (globalThis.process?.versions?.node) { const { readFile } = await import('node:fs/promises'); b = await readFile(new URL('../../data/lexique.bin', import.meta.url)); } else { const r = await fetch('data/lexique.bin'); if (!r.ok) throw Error('lexique'); b = new Uint8Array(await r.arrayBuffer()); } D = b; root = at(0); return true; })().catch(() => { wait = null; return false; });
const at = i => D[i * 3] | D[i * 3 + 1] << 8 | D[i * 3 + 2] << 16;
export const ready = () => !!D;
export const start = () => root;
/** Depuis un nœud, la lettre c (0 à 25) : 0 si rien, sinon l'arc ; >> 7 donne le nœud suivant et & 2 dit si un mot finit là. */
export function arc(node, c) { if (!node) return 0; for (let i = node; ; i++) { const v = at(i), k = v >> 2 & 31; if (k === c) return v; if (v & 1 || k > c) return 0; } }
export const next = v => v >> 7, ends = v => (v & 2) > 0;
/** Tous les départs possibles d'un nœud, dans l'ordre des lettres. */
export function arcs(node) { const l = []; if (node) for (let i = node; ; i++) { const v = at(i); l.push(v); if (v & 1) break; } return l; }
export const letter = v => String.fromCharCode(65 + (v >> 2 & 31));
export const plain = s => s.toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').normalize('NFD').replace(/[^A-Z]/g, '');
export function has(w) { let n = root, v = 0; if (!D || w.length < 2) return false; for (let i = 0; i < w.length; i++) { v = arc(n, w.charCodeAt(i) - 65); if (!v) return false; n = v >> 7; } return ends(v); }
/** Les plus longs mots faisables avec ces lettres. */
export function best(letters, max = 3) { const n = Array(26).fill(0); for (const c of letters) n[c.charCodeAt(0) - 65]++; let l = [], top = 0; const go = (node, w) => { for (const v of arcs(node)) { const c = v >> 2 & 31; if (!n[c]) continue; n[c]--; const u = w + letter(v); if (ends(v) && u.length >= top) { if (u.length > top) { top = u.length; l = []; } l.push(u); } if (v >> 7) go(v >> 7, u); n[c]++; } }; go(root, ''); return l.slice(0, max); }
/** Tous les mots faisables avec ces lettres, du plus court au plus long. */
export function every(letters, min = 3) { const n = Array(26).fill(0), out = []; for (const c of letters) n[c.charCodeAt(0) - 65]++; const go = (node, w) => { for (const v of arcs(node)) { const c = v >> 2 & 31; if (!n[c]) continue; n[c]--; const u = w + letter(v); if (ends(v) && u.length >= min) out.push(u); if (v >> 7) go(v >> 7, u); n[c]++; } }; if (D) go(root, ''); return out.sort((a, b) => a.length - b.length); }
/** Un mot au hasard qui contient ce morceau, sans dépasser max lettres. */
export function containing(bit, rand, max = 9, used = null) { if (!D) return null; let seen = 0, out = null; const go = (node, w) => { const l = arcs(node); for (let i = l.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } for (const v of l) { if (out || seen > 60000) return; seen++; const u = w + letter(v), in_ = u.includes(bit); if (ends(v) && in_ && !used?.has(u)) { out = u; return; } if (v >> 7 && u.length < max) go(v >> 7, u); } }; for (let k = 0; k < 6 && !out; k++) { seen = k * 9000; go(root, ''); } return out; }
load();
/** Un mot au hasard qui commence par bit (m = 'a') ou qui finit par lui (m = 'z'). */
export function edged(m, bit, rand, max = 8, used = null) { if (!D) return null; let node = root, seen = 0, out = null; if (m === 'a') for (const c of bit) { const v = arc(node, c.charCodeAt(0) - 65); if (!v) return null; node = next(v); } const go = (n, w) => { const l = arcs(n); for (let i = l.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } for (const v of l) { if (out || seen++ > 60000) return; const u = w + letter(v); if (ends(v) && u.length > bit.length && u.length > 3 && (m === 'a' || u.endsWith(bit)) && !used?.has(u)) { out = u; return; } if (u.length < max) go(next(v), u); } }; go(node, m === 'a' ? bit : ''); return out; }
