// QR code en mode octets, versions 1 à 6, correction M. Assez pour une adresse courte.
const EC = [0, 10, 16, 26, 18, 24, 16], BLOCKS = [0, 1, 1, 1, 2, 2, 4], RAW = [0, 26, 44, 70, 100, 134, 172];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11D : 0); }
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function rest(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const h = new Array(g.length + 1).fill(0); g.forEach((v, j) => { h[j] ^= v; h[j + 1] ^= mul(v, EXP[i]); }); g = h; }
  const r = [...data, ...new Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], f); } return r.slice(data.length);
}
/** Rend la grille du code : tableau de lignes de 0 et 1. */
export function qr(str) {
  const bytes = [...new TextEncoder().encode(str)]; let v = 1; while (v <= 6 && RAW[v] - EC[v] * BLOCKS[v] < bytes.length + 2) v++; if (v > 6) throw new Error('trop long');
  const cap = RAW[v] - EC[v] * BLOCKS[v], bits = [], push = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
  push(4, 4); push(bytes.length, 8); bytes.forEach(b => push(b, 8)); push(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < cap; i++) data.push(i % 2 ? 17 : 236);
  const nb = BLOCKS[v], short = Math.floor(cap / nb), extra = cap % nb, blocks = []; for (let i = 0, o = 0; i < nb; i++) { const n = short + (i >= nb - extra ? 1 : 0), d = data.slice(o, o + n); o += n; blocks.push({ d, e: rest(d, EC[v]) }); }
  const out = []; for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]); for (let i = 0; i < EC[v]; i++) for (const b of blocks) out.push(b.e[i]);
  const N = 17 + 4 * v, m = Array.from({ length: N }, () => new Int8Array(N).fill(-1)), fix = Array.from({ length: N }, () => new Uint8Array(N)), set = (r, c, x) => { if (r >= 0 && c >= 0 && r < N && c < N) { m[r][c] = x ? 1 : 0; fix[r][c] = 1; } };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [r, c] of [[3, 3], [3, N - 4], [N - 4, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(r + y, c + x, d !== 2 && d !== 4); }
  if (v > 1) { const p = N - 7; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(p + y, p + x, Math.max(Math.abs(x), Math.abs(y)) !== 1); }
  const format = (g, k) => { let d = k, r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const f = (d << 10 | r) ^ 0x5412, b = i => f >> i & 1; const put = (y, x, q) => { g[y][x] = q; fix[y][x] = 1; };
    for (let i = 0; i <= 5; i++) put(i, 8, b(i)); put(7, 8, b(6)); put(8, 8, b(7)); put(8, 7, b(8)); for (let i = 9; i < 15; i++) put(8, 14 - i, b(i)); for (let i = 0; i < 8; i++) put(8, N - 1 - i, b(i)); for (let i = 8; i < 15; i++) put(N - 15 + i, 8, b(i)); put(N - 8, 8, 1); };
  format(m, 0); let i = 0;
  for (let c = N - 1; c >= 1; c -= 2) { if (c === 6) c = 5; for (let k = 0; k < N; k++) for (let j = 0; j < 2; j++) { const x = c - j, y = (c + 1 & 2) === 0 ? N - 1 - k : k; if (!fix[y][x]) { m[y][x] = i < out.length * 8 ? out[i >> 3] >> 7 - (i & 7) & 1 : 0; i++; } } }
  const MASK = [(y, x) => (x + y) % 2, y => y % 2, (y, x) => x % 3, (y, x) => (x + y) % 3, (y, x) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (y, x) => x * y % 2 + x * y % 3, (y, x) => (x * y % 2 + x * y % 3) % 2, (y, x) => ((x + y) % 2 + x * y % 3) % 2];
  let best = null, low = 1e9;
  for (let k = 0; k < 8; k++) {
    const g = m.map(r => [...r]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fix[y][x] && MASK[k](y, x) === 0) g[y][x] ^= 1; format(g, k);
    let p = 0, dark = 0; for (let a = 0; a < N; a++) for (const line of [g[a], g.map(r => r[a])]) { let n = 1; for (let b = 1; b <= N; b++) if (b < N && line[b] === line[b - 1]) n++; else { if (n > 4) p += n - 2; n = 1; } const s = line.join(''); for (const f of ['10111010000', '00001011101']) for (let b = s.indexOf(f); b >= 0; b = s.indexOf(f, b + 1)) p += 40; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { dark += g[y][x]; if (y && x && g[y][x] === g[y - 1][x] && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x - 1]) p += 3; } p += Math.floor(Math.abs(dark * 20 / N / N - 10)) * 10;
    if (p < low) { low = p; best = g; }
  }
  return best;
}
