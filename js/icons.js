// Pictogrammes des modes : formes pleines, mêmes couleurs que les blocs. K suit la couleur du texte.
const C = { R: '#C5402D', B: '#2C54A6', Y: '#E4AF33', P: '#E39590', L: '#4B9AB3', V: '#6A5196', O: '#DE7B34', G: '#868C96', K: 'currentColor' };
const q = (x, y, s, c, r = 1) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="${C[c]}"/>`;
const o = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C[c]}"/>`;
const p = (d, c) => `<path d="${d}" fill="${C[c]}"/>`;
const l = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${C[c]}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const hx = (x, y, c, r = 5.4) => p([0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 6 + i * Math.PI / 3; return (i ? 'L' : 'M') + (x + Math.cos(a) * r).toFixed(2) + ' ' + (y + Math.sin(a) * r).toFixed(2); }).join('') + 'Z', c);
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
  serpents: l('M4 20.500H12.500A4.200 4.200 0 0 0 12.500 12H9.500A4.200 4.200 0 0 1 9.500 4H16', 'R', 5) + o(17.500, 4.500, 3.900, 'R') + o(18.600, 3.200, 1.300, 'K') + q(18, 15.500, 4.600, 'Y'),
  territoire: p('M2 9.500 9 5l8 2 5 6v4.500l-7 4.500-9-2-4-5.500Z', 'K') + p('M2 8.500 9 4l8 2 5 6-7 5-9-2Z', 'L') + q(12, 1.500, 6.500, 'O', 1.4),
  trou: `<ellipse cx="12" cy="15.500" rx="10.500" ry="7" fill="${C.V}"/><ellipse cx="12" cy="16" rx="8.300" ry="5.200" fill="#16181D"/><g transform="rotate(16 12 8)">${q(7.500, 3, 9, 'O', 1.4)}</g>`,
  tour: `<rect x="3" y="18" width="18" height="4.4" fill="${C.B}"/><rect x="4.5" y="13" width="15" height="4.4" fill="${C.L}"/><rect x="7" y="8" width="11" height="4.4" fill="${C.Y}"/><rect x="12" y="2" width="9" height="4.4" fill="${C.R}"/>`,
  cascade: o(6, 6, 4.6, 'R') + p('M18 1.800 22.800 10H13.200Z', 'Y') + q(1.600, 13.500, 8.8, 'B', 2.2) + p('M18 12.400 23.200 17.900 18 23.400 12.800 17.900Z', 'L'),
  piano: `<rect x="1.500" y="2" width="21" height="20" rx="2.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.500 2.500V21.500M15.500 2.500V21.500" stroke="currentColor" stroke-width="1.200"/><rect x="2.800" y="12.500" width="5" height="8" rx="1" fill="${C.R}"/><rect x="9.500" y="3.500" width="5" height="8" rx="1" fill="currentColor"/><rect x="16.300" y="8" width="5" height="8" rx="1" fill="currentColor"/>`,
  dix: `<rect x="1.8" y="4" width="20.4" height="16" rx="3" fill="${C.B}"/><text x="12" y="16.3" text-anchor="middle" font-family="Lexend" font-weight="800" font-size="11.5" fill="#fff">10</text>`,
  reflexe: p('M13.5 1 4 14h6.5L9 23 20 9.5h-7Z', 'Y'),
  memoire: q(2, 2, 6, 'V') + q(9, 2, 6, 'G') + q(16, 2, 6, 'G') + q(2, 9, 6, 'G') + q(9, 9, 6, 'V') + q(16, 9, 6, 'V') + q(2, 16, 6, 'G') + q(9, 16, 6, 'G') + q(16, 16, 6, 'V'),
  demineur: l('M7 3V21', 'K', 2.8) + p('M8.4 3 20 8 8.4 13Z', 'R') + l('M3 21.4H12', 'K', 2.4),
  patate: p('M12 1.5C13 6 19 8 19 14.5A7 7 0 0 1 5 14.5C5 11 7.5 9.5 8 6.5c1.6.8 2.4 2 2.7 3.4C12 7.6 12.4 4.6 12 1.5Z', 'O') + p('M12 12c.6 2 3.2 2.8 3.2 5.2a3.2 3.2 0 0 1-6.4 0C8.800 15.200 11 14.500 12 12Z', 'Y'),
  passe: q(1.5, 4, 6, 'P') + q(1.5, 10, 6, 'P', 0) + q(7.5, 10, 6, 'P') + l('M4 20.5H20M16.5 16.5 20.8 20.5 16.500 24', 'K', 2.6) + q(16, 4, 6, 'L'),
  fusion: q(1.5, 2, 8.5, 'L', 1.6) + q(14, 2, 8.5, 'L', 1.6) + q(6, 11, 12, 'R', 2),
  remparts: l('M4.500 21H19.500', 'B', 3.6) + l('M2.600 16.500 9.800 4', 'R', 3.6) + l('M21.400 16.500 14.200 4', 'Y', 3.6) + q(9.4, 11.4, 5.2, 'K'),
  ruche: hx(7, 7.2, 'Y') + hx(17, 7.2, 'B') + hx(12, 15.9, 'R'),
  ronde: l('M7.200 5.600A8 8 0 0 1 16.800 5.600M20 11.800A8 8 0 0 1 15 19.400M9 19.400A8 8 0 0 1 4 11.800', 'K', 2) + o(12, 4, 3.4, 'B') + o(19.4, 16.6, 3.4, 'R') + o(4.6, 16.6, 3.4, 'Y'),
  corde: l('M12 12V21', 'B', 2.8) + l('M12 12 3.500 5.500', 'R', 2.8) + l('M12 12 20.500 5.500', 'Y', 2.8) + q(7.8, 7.800, 8.4, 'K', 1.6),
  bluff: `<rect x="1.500" y="5" width="11" height="15" rx="2" fill="${C.V}"/><rect x="11.500" y="3" width="11" height="15" rx="2" fill="${C.O}" stroke="var(--panel)" stroke-width="1.200"/><text x="17" y="14.200" text-anchor="middle" font-family="Lexend" font-weight="800" font-size="10" fill="#fff">?</text>`,
  pif: q(2, 3, 5.5, 'R') + q(9.5, 1.500, 4.5, 'B') + q(16.5, 4, 6, 'Y') + q(4.5, 10.5, 6, 'B') + q(13, 9, 4, 'R') + q(17.5, 12.5, 4.5, 'R') + q(1.5, 18.5, 4.200, 'Y') + q(8.5, 18, 5, 'R') + q(15.5, 18.500, 4.500, 'B'),
  coupe: p('M6 2.500H18V9A6 6 0 0 1 6 9Z', 'Y') + l('M6 4.500H2.800C2.800 8.500 4.500 9.800 6.800 10M18 4.500H21.200C21.200 8.500 19.500 9.800 17.200 10', 'Y', 2) + l('M12 14V19', 'Y', 3) + `<rect x="6.500" y="18.500" width="11" height="3.600" rx="1" fill="currentColor"/>`,
};
ART.blocs = ART.course; ART.partage = ART.melee;
/** Pictogramme d'un jeu, ou de sa famille s'il n'a pas le sien. */
export const icon = (id, fam) => svg(ART[id] ?? ART[fam] ?? '');

const line = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const UI = {
  auto: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/></svg>`, light: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.400" fill="currentColor"/><path d="M12 2.500V4.500M12 19.500V21.500M2.500 12H4.500M19.500 12H21.500M5.300 5.300 6.700 6.700M17.300 17.300 18.700 18.700M18.700 5.300 17.300 6.700M6.700 17.300 5.300 18.700" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>`, dark: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.200A8.300 8.300 0 0 1 9.800 4 8.300 8.300 0 1 0 20 14.200Z" fill="currentColor" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/></svg>`,
  back: line('M15 5 8 12l7 7'), x: line('M6 6 18 18M18 6 6 18'), plus: line('M12 5V19M5 12H19'), share: line('M12 15V3.500M8 7l4-4 4 4M6 11H5v9.500H19V11H18'),
  sound: line('M4 9.500V14.500H8L13 19V5L8 9.500ZM17 9a4.500 4.500 0 0 1 0 6'), mute: line('M4 9.500V14.500H8L13 19V5L8 9.500ZM17 9.500l4.500 5M21.500 9.500l-4.500 5'),
  vib: line('M8 4H16V20H8ZM4 9V15M20 9V15'), novib: line('M8 4H16V20H8ZM3 3 21 21'), qr: line('M4 4H9V9H4ZM15 4H20V9H15ZM4 15H9V20H4ZM15 15V15.100M20 15V15.100M15 20V20.100M20 20V20.100M17.500 17.500V17.600'),
  phone: line('M7 3H17V21H7ZM11 18H13'), bt: line('M7 7.500 17 16.500 12 21V3L17 7.500 7 16.500'), down: line('M12 4V15M7.500 11 12 15.500 16.500 11M5 20H19'), more: line('M6 9.500 12 15.500 18 9.500'), play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500V18.500L18.500 12Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
};
