// Pictogrammes des modes : formes pleines, mêmes couleurs que les blocs. K suit la couleur du texte.
const C = { R: '#C5402D', B: '#2C54A6', Y: '#E4AF33', P: '#E39590', L: '#4B9AB3', V: '#6A5196', O: '#DE7B34', G: '#868C96', K: 'currentColor' };
const q = (x, y, s, c, r = 1) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="${C[c]}"/>`;
const o = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C[c]}"/>`;
const p = (d, c) => `<path d="${d}" fill="${C[c]}"/>`;
const l = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${C[c]}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const svg = (s, n = 24) => `<svg viewBox="0 0 ${n} ${n}" aria-hidden="true">${s}</svg>`;

const ART = {
  course: q(2, 16, 6, 'B') + q(9, 16, 6, 'B') + q(16, 16, 6, 'B') + q(2, 9, 6, 'Y') + q(9, 9, 6, 'Y') + q(2, 2, 6, 'R'),
  attaque: p('M12 1 21 10H3Z', 'R') + q(4, 13, 7, 'G') + q(13, 13, 7, 'G'),
  melee: q(2, 2, 9.4, 'B') + q(12.6, 2, 9.4, 'R') + q(2, 12.6, 9.4, 'Y') + q(12.6, 12.6, 9.4, 'V'),
  pioche: q(1.5, 14, 6, 'L') + q(9, 14, 6, 'G') + q(16.5, 14, 6, 'L') + q(9, 4, 6, 'O') + l('M4 22.5H20', 'K', 2),
  bombes: o(10.5, 14, 8, 'K') + l('M15.5 8.5 19 5', 'K', 2.6) + o(20, 4, 2.6, 'Y'),
  noir: `<rect x="2" y="2" width="20" height="20" rx="3" fill="#16181D"/>` + p('M15.5 15.8A6.6 6.6 0 1 1 11 5.4a5.4 5.4 0 0 0 4.5 10.4Z', 'Y'),
  silhouette: q(3, 3, 6, 'G') + q(3, 9, 6, 'G', 0) + q(3, 15, 6, 'R') + q(9, 15, 6, 'R', 0) + q(15, 15, 6, 'R') + q(9, 9, 6, 'G', 0),
  trainees: l('M4 21V11H11V4', 'B', 3.4) + l('M20 3V13H13.5V20', 'R', 3.4),
  peinture: q(2, 14, 8, 'L') + q(10, 14, 8, 'L', 0) + q(2, 6, 8, 'L') + o(17, 9, 5.4, 'O'),
  tour: `<rect x="3" y="18" width="18" height="4.4" fill="${C.B}"/><rect x="4.5" y="13" width="15" height="4.4" fill="${C.L}"/><rect x="7" y="8" width="11" height="4.4" fill="${C.Y}"/><rect x="12" y="2" width="9" height="4.4" fill="${C.R}"/>`,
  eclats: q(2, 8.5, 7, 'P') + q(8.5, 8.5, 7, 'P', 0) + q(8.5, 15, 7, 'P') + l('M18 7 21 4M12 5V1.6M19 12.5H22.4M6 5 4 2.6', 'R', 2.4),
  dix: `<rect x="1.8" y="4" width="20.4" height="16" rx="3" fill="${C.B}"/><text x="12" y="16.3" text-anchor="middle" font-family="Lexend" font-weight="800" font-size="11.5" fill="#fff">10</text>`,
  reflexe: p('M13.5 1 4 14h6.5L9 23 20 9.5h-7Z', 'Y'),
  memoire: q(2, 2, 6, 'V') + q(9, 2, 6, 'G') + q(16, 2, 6, 'G') + q(2, 9, 6, 'G') + q(9, 9, 6, 'V') + q(16, 9, 6, 'V') + q(2, 16, 6, 'G') + q(9, 16, 6, 'G') + q(16, 16, 6, 'V'),
  demineur: l('M7 3V21', 'K', 2.8) + p('M8.4 3 20 8 8.4 13Z', 'R') + l('M3 21.4H12', 'K', 2.4),
  patate: p('M12 1.5C13 6 19 8 19 14.5A7 7 0 0 1 5 14.5C5 11 7.5 9.5 8 6.5c1.6.8 2.4 2 2.7 3.4C12 7.6 12.4 4.6 12 1.5Z', 'O') + p('M12 12c.6 2 3.2 2.8 3.2 5.2a3.2 3.2 0 0 1-6.4 0C8.800 15.200 11 14.500 12 12Z', 'Y'),
  coupe: p('M6 2.500H18V9A6 6 0 0 1 6 9Z', 'Y') + l('M6 4.500H2.800C2.800 8.500 4.500 9.800 6.800 10M18 4.500H21.200C21.200 8.500 19.500 9.800 17.200 10', 'Y', 2) + l('M12 14V19', 'Y', 3) + `<rect x="6.500" y="18.500" width="11" height="3.600" rx="1" fill="currentColor"/>`,
};
export const icon = id => svg(ART[id] ?? '');

const line = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const UI = {
  back: line('M15 5 8 12l7 7'), x: line('M6 6 18 18M18 6 6 18'), plus: line('M12 5V19M5 12H19'), share: line('M12 15V3.500M8 7l4-4 4 4M6 11H5v9.500H19V11H18'),
  sound: line('M4 9.500V14.500H8L13 19V5L8 9.500ZM17 9a4.500 4.500 0 0 1 0 6'), mute: line('M4 9.500V14.500H8L13 19V5L8 9.500ZM17 9.500l4.500 5M21.500 9.500l-4.500 5'),
  vib: line('M8 4H16V20H8ZM4 9V15M20 9V15'), novib: line('M8 4H16V20H8ZM3 3 21 21'), qr: line('M4 4H9V9H4ZM15 4H20V9H15ZM4 15H9V20H4ZM15 15V15.100M20 15V15.100M15 20V20.100M20 20V20.100M17.500 17.500V17.600'),
  phone: line('M7 3H17V21H7ZM11 18H13'), bt: line('M7 7.500 17 16.500 12 21V3L17 7.500 7 16.500'), down: line('M12 4V15M7.500 11 12 15.500 16.500 11M5 20H19'),
};
