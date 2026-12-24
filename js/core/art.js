// Formes des pictogrammes (carré de 24). K suit la couleur du texte.
export const C = { R: '#FF4557', B: '#3D8BFF', Y: '#FFD22E', P: '#FFA3DA', L: '#3FE6D4', V: '#B06BFF', O: '#FF9A2B', G: '#C3CAEC', K: '#FFFFFF' };
export const q = (x, y, s, c, r = 1) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="${C[c]}"/>`;
export const o = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C[c]}"/>`;
export const p = (d, c) => `<path d="${d}" fill="${C[c]}"/>`;
export const l = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${C[c]}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const hx = (x, y, c, r = 5.4) => p([0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 6 + i * Math.PI / 3; return (i ? 'L' : 'M') + (x + Math.cos(a) * r).toFixed(2) + ' ' + (y + Math.sin(a) * r).toFixed(2); }).join('') + 'Z', c);
