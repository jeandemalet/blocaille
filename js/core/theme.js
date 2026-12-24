// Couleurs vives, cernes d'encre et reliefs brillants. Chaque couleur de bloc a sa forme : on les distingue aussi sans la couleur.
const LIGHT = { top: '#2496FF', bg: '#43B4FF', low: '#6DD0FF', panel: '#F4F6FF', cell: '#DBE2FF', ink: '#15102E', sub: '#3B4185', line: '#B7C2F5', dark: false };
const DARK = { top: '#171040', bg: '#231B5C', low: '#33288A', panel: '#3A3089', cell: '#4B40A3', ink: '#FFFFFF', sub: '#CBC5FA', line: '#6358C4', dark: true };
export const INK = '#15102E';
export const T = { ...LIGHT };
const sprites = new Map(); let sky = null;
const mq = matchMedia('(prefers-color-scheme: dark)'); let want = 'auto', night = null;
const apply = () => {
  const dark = want === 'auto' ? night ?? mq.matches : want === 'dark'; Object.assign(T, dark ? DARK : LIGHT); sprites.clear(); sky = null;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'; for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = T.top;
};
/** 'auto' suit le téléphone, 'light' et 'dark' l'emportent sur lui. */
export function setTheme(v) { want = v; apply(); }
/** L'application Android dit elle-même si le téléphone est en mode sombre. */
export function setNight(on) { night = on; apply(); }
mq.addEventListener('change', apply);

export const COL = [null, '#FF3D4F', '#2E7BFF', '#FFC91F', '#FF86CB', '#16D2BE', '#9B51FF', '#FF8B1F', '#8E97BF', '#2A2350', '#52DC38', '#EEF1FF'];
export const STONE = 8, BOMB = 9, GOOD = 10, BLANK = 11;
/** Place dans la partie (0 à 5) vers couleur. */
export const SLOT = [2, 1, 3, 6, 5, 4];
export const colorOf = id => COL[SLOT[id] ?? 8];

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k);
  const f = v => Math.round(v + (t - v) * a);
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}
export function rrect(c, x, y, w, h, r) { c.beginPath(); if (w > 0 && h > 0) c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
/** Plateau de jeu : ombre portée, cerne d'encre, fond. */
export function board(c, x, y, w, h, r = 12, col = T.panel) {
  if (w <= 0 || h <= 0) return; c.fillStyle = 'rgba(14,8,46,.26)'; rrect(c, x - 3, y, w + 6, h + 9, r + 3); c.fill(); c.fillStyle = INK; rrect(c, x - 3, y - 3, w + 6, h + 6, r + 3); c.fill(); c.fillStyle = col; rrect(c, x, y, w, h, r); c.fill();
}
/** Le ciel à rayons derrière tous les jeux, peint une fois par taille d'écran. */
export function back(c, W, H) {
  if (!sky || sky.W !== W || sky.H !== H) {
    const v = document.createElement('canvas'), k = 1.5; v.width = Math.ceil(W * k); v.height = Math.ceil(H * k); const g = v.getContext('2d'); g.scale(k, k); const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, T.top); l.addColorStop(1, T.low); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.fillStyle = T.dark ? 'rgba(150,130,255,.07)' : 'rgba(255,255,255,.085)'; const x = W / 2, y = H * 1.08, R = Math.hypot(W, H) * 1.3; for (let i = 0; i < 36; i++) { const a = (i * 10 - 86) * Math.PI / 180, b = a + 5 * Math.PI / 180; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R); g.fill(); }
    sky = { v, W, H };
  }
  c.drawImage(sky.v, 0, 0, W, H);
}
apply();

function motif(c, s, col) {
  c.fillStyle = c.strokeStyle = col === 8 ? 'rgba(21,16,46,.28)' : shade(COL[col], -.2); c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  switch (col) {
    case 1: c.moveTo(s * .5, s * .3); c.lineTo(s * .7, s * .64); c.lineTo(s * .3, s * .64); c.closePath(); c.fill(); break;
    case 2: c.arc(s / 2, s * .49, s * .17, 0, 7); c.fill(); break;
    case 3: for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = s * (i % 2 ? .105 : .23); c.lineTo(s / 2 + Math.cos(a) * r, s * .5 + Math.sin(a) * r); } c.closePath(); c.fill(); break;
    case 4: heart(c, s / 2, s * .5, s * .2); break;
    case 5: c.lineWidth = s * .1; c.moveTo(s * .3, s * .4); c.lineTo(s * .7, s * .4); c.moveTo(s * .3, s * .59); c.lineTo(s * .7, s * .59); c.stroke(); break;
    case 6: c.lineWidth = s * .1; c.arc(s / 2, s * .49, s * .15, 0, 7); c.stroke(); break;
    case 7: c.moveTo(s / 2, s * .27); c.lineTo(s * .71, s * .49); c.lineTo(s / 2, s * .71); c.lineTo(s * .29, s * .49); c.closePath(); c.fill(); break;
    case 8: c.lineWidth = s * .1; c.moveTo(s * .35, s * .35); c.lineTo(s * .65, s * .64); c.moveTo(s * .65, s * .35); c.lineTo(s * .35, s * .64); c.stroke(); break;
  }
}
/** Un bloc brillant : cerne, corps, tranche en bas, reflet en haut. */
function gem(c, px, col, plain) {
  const h = COL[col], fine = px < 34, e = fine ? Math.max(1, px * .055) : px * .06, R = px * .2, w = px - 2 * e; c.fillStyle = INK; rrect(c, px * .008, px * .008, px * .984, px * .984, R); c.fill();
  c.save(); rrect(c, e, e, w, w, R * .74); c.clip(); c.fillStyle = shade(h, col === BOMB ? -.35 : -.3); c.fillRect(0, 0, px, px);
  const g = c.createLinearGradient(0, e, 0, px * .84); g.addColorStop(0, shade(h, .2)); g.addColorStop(.55, h); g.addColorStop(1, h); c.fillStyle = fine ? g : shade(h, .55); rrect(c, e, e, w, w * .87, R * .74); c.fill();
  if (!fine) { c.fillStyle = g; rrect(c, e, e + px * .035, w, w * .87 - px * .035, R * .74); c.fill(); if (!plain) motif(c, px, col); c.fillStyle = 'rgba(255,255,255,.82)'; c.translate(px * .25, px * .19); c.rotate(-.16); rrect(c, -px * .1, -px * .035, px * .2, px * .07, px * .035); c.fill(); }
  else { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(e + px * .12, e + px * .06, px * .24, Math.max(1, px * .08)); }
  c.restore();
}
const keep = (k, v) => { if (sprites.size > 500) sprites.clear(); sprites.set(k, v); return v; };
const sheet = px => { const v = document.createElement('canvas'); v.width = v.height = px; return v; };
function sprite(s, col, plain) {
  const px = Math.max(2, Math.round(s * 2.5)), k = px * 32 + col * 2 + (plain ? 1 : 0), old = sprites.get(k); if (old) return old;
  const v = sheet(px); gem(v.getContext('2d'), px, col, plain); return keep(k, v);
}
/** Le même bloc, sans motif, en image pour les menus. */
export const blockURL = (col, s = 96) => sprite(s, col, true).toDataURL();
/** Carré plein d'une couleur, coin haut gauche en x, y. k : échelle autour du centre. */
export function block(c, x, y, s, col, k = 1, a = 1) {
  if (k <= 0 || a <= 0) return;
  const old = c.globalAlpha; if (a < 1) c.globalAlpha = old * a;
  const d = s * (1 - k) / 2;
  c.drawImage(sprite(s, col), x + d, y + d, s * k, s * k);
  if (a < 1) c.globalAlpha = old;
}

/** Le même bloc sans sa forme, pour y écrire un chiffre. */
export function tile(c, x, y, s, col, k = 1, a = 1) {
  if (k <= 0 || a <= 0) return; const old = c.globalAlpha, d = s * (1 - k) / 2; if (a < 1) c.globalAlpha = old * a; c.drawImage(sprite(s, col, true), x + d, y + d, s * k, s * k); if (a < 1) c.globalAlpha = old;
}

/** Bloc et chiffre d'une seule image, gardée : une grille entière ne coûte que des copies. */
export function numTile(c, x, y, s, col, label, k = 1, ink = '#fff', size = .58) {
  if (k <= 0) return; const px = Math.max(8, Math.round(s * 2.5)), key = `n${px}|${col}|${label}|${ink}|${size}`; let v = sprites.get(key);
  if (!v) { const b = sprite(s, col, true), g = (v = sheet(px)).getContext('2d'); g.drawImage(b, 0, 0, px, px); text(g, String(label), px / 2, px * .465, px * size, ink, { w: 700, max: px * .82 }); keep(key, v); }
  const d = s * (1 - k) / 2; c.drawImage(v, x + d, y + d, s * k, s * k);
}
document.fonts?.ready.then(() => sprites.clear());

// --- Les six personnages, un par place ---
export const cast = (id, pose = '') => `img/${id}${pose}.webp`;
const heads = Array.from({ length: 6 }, (_, i) => { const m = new Image(); m.src = cast(i, 'v'); return m; });
/** Portrait d'un joueur dans son cadre, coin haut gauche en x, y. */
export function face(c, id, x, y, s, a = 1) {
  const m = heads[id]; if (!m?.complete || !m.naturalWidth) return block(c, x, y, s, SLOT[id] ?? 8, 1, a); const px = Math.max(8, Math.round(s * 2.5)), k = 'f' + px + '-' + id; let v = sprites.get(k);
  if (!v) { v = sheet(px); const g = v.getContext('2d'), e = Math.max(2, px * .06), R = px * .26; g.fillStyle = INK; rrect(g, 0, 0, px, px, R); g.fill(); rrect(g, e, e, px - 2 * e, px - 2 * e, R * .76); g.clip(); g.fillStyle = shade(colorOf(id), .62); g.fillRect(0, 0, px, px); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, px, px); keep(k, v); }
  const old = c.globalAlpha; if (a < 1) c.globalAlpha = old * a; c.drawImage(v, x, y, s, s); if (a < 1) c.globalAlpha = old;
}

/** Chiffres et titres, puis textes courants. */
export const FAT = 'Lilita, system-ui, sans-serif', FONT = 'Nunito, system-ui, sans-serif';
export const fontOf = (w, size) => w >= 700 ? `400 ${size}px ${FAT}` : `800 ${size}px ${FONT}`;
const WHITE = new Set(['#fff', '#FFF', '#ffffff', '#FFFFFF']);
/** Texte centré en hauteur sur y. Gras et blanc, il est cerné d'encre ; line force ou retire ce cerne. */
export function text(c, str, x, y, size, color = T.ink, { w = 600, al = 'center', max, line } = {}) {
  if (size < 1) return; // une taille quasi nulle serait ignorée, et la police précédente reprise
  c.font = fontOf(w, size); c.textAlign = al; c.textBaseline = 'middle';
  if (line ?? (w >= 700 && size >= 9 && WHITE.has(color))) { c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = INK; const d = y + size * .035; max ? c.strokeText(str, x, d, max) : c.strokeText(str, x, d); }
  c.fillStyle = color; max ? c.fillText(str, x, y, max) : c.fillText(str, x, y);
}
export function heart(c, x, y, r) { c.beginPath(); c.moveTo(x, y + r * .9); c.bezierCurveTo(x - r * 1.7, y - r * .2, x - r * .8, y - r * 1.3, x, y - r * .4); c.bezierCurveTo(x + r * .8, y - r * 1.3, x + r * 1.7, y - r * .2, x, y + r * .9); c.fill(); }
