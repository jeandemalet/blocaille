// Couleurs mates et motifs simples : chaque couleur a sa forme, on les distingue aussi sans la couleur.
const LIGHT = { bg: '#E6E8EB', panel: '#F7F8F9', cell: '#DADDE2', ink: '#16181D', sub: '#656B76', line: '#C9CDD3', dark: false };
const DARK = { bg: '#131519', panel: '#1D2025', cell: '#2A2E36', ink: '#F0F1F3', sub: '#969DA9', line: '#363B44', dark: true };
export const T = { ...LIGHT };
const mq = matchMedia('(prefers-color-scheme: dark)'); let want = 'auto', night = null;
const apply = () => {
  const dark = want === 'auto' ? night ?? mq.matches : want === 'dark'; Object.assign(T, dark ? DARK : LIGHT); sprites.clear();
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'; for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = T.bg;
};
/** 'auto' suit le téléphone, 'light' et 'dark' l'emportent sur lui. */
export function setTheme(v) { want = v; apply(); }
/** L'application Android dit elle-même si le téléphone est en mode sombre. */
export function setNight(on) { night = on; apply(); }

export const COL = [null, '#C5402D', '#2C54A6', '#E4AF33', '#E39590', '#4B9AB3', '#6A5196', '#DE7B34', '#868C96', '#16181D'];
export const STONE = 8, BOMB = 9;
/** Place dans la partie (0 à 5) vers couleur. */
export const SLOT = [2, 1, 3, 6, 5, 4];
export const colorOf = id => COL[SLOT[id] ?? 8];
export const onColor = id => (SLOT[id] === 3 || SLOT[id] === 4) ? '#16181D' : '#FFFFFF';

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k);
  const f = v => Math.round(v + (t - v) * a);
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}

// Les iPhone d'avant iOS 16 ne savent pas arrondir un rectangle : on le leur apprend.
for (const C of [globalThis.CanvasRenderingContext2D, globalThis.Path2D]) if (C && !C.prototype.roundRect) C.prototype.roundRect = function (x, y, w, h, r = 0) {
  const [a, b, c, d] = Array.isArray(r) ? [r[0], r[1] ?? r[0], r[2] ?? r[0], r[3] ?? r[1] ?? r[0]] : [r, r, r, r]; this.moveTo(x + a, y); this.arcTo(x + w, y, x + w, y + h, b); this.arcTo(x + w, y + h, x, y + h, c); this.arcTo(x, y + h, x, y, d); this.arcTo(x, y, x + w, y, a); this.closePath();
};
export function rrect(c, x, y, w, h, r) { c.beginPath(); if (w > 0 && h > 0) c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }

const sprites = new Map();
mq.addEventListener('change', apply);
apply();

function motif(c, s, col) {
  const h = COL[col], d = shade(h, col === 6 || col === 2 ? .13 : -.13);
  c.fillStyle = d; c.strokeStyle = d;
  c.beginPath();
  switch (col) {
    case 1: c.moveTo(0, s); c.arc(0, s, s * .64, -Math.PI / 2, 0); c.fill(); break;
    case 2: c.arc(s / 2, s / 2, s * .27, 0, 7); c.fill(); break;
    case 3: c.moveTo(s, 0); c.lineTo(s, s); c.lineTo(0, s); c.fill(); break;
    case 4: c.arc(s / 2, s / 2, s * .3, 0, Math.PI); c.fill(); break;
    case 5: c.fillRect(0, s * .26, s, s * .18); c.fillRect(0, s * .58, s, s * .18); break;
    case 6: c.lineWidth = s * .13; c.arc(s / 2, s / 2, s * .23, 0, 7); c.stroke(); break;
    case 7: c.moveTo(s / 2, s * .2); c.lineTo(s * .8, s / 2); c.lineTo(s / 2, s * .8); c.lineTo(s * .2, s / 2); c.fill(); break;
    case 8: c.lineWidth = s * .11; c.moveTo(s * .3, s * .3); c.lineTo(s * .7, s * .7); c.moveTo(s * .7, s * .3); c.lineTo(s * .3, s * .7); c.stroke(); break;
  }
}

function sprite(s, col, plain) {
  const px = Math.max(2, Math.round(s * 2.5)), k = px * 32 + col * 2 + (plain ? 1 : 0);
  let v = sprites.get(k);
  if (!v) {
    v = document.createElement('canvas'); v.width = v.height = px;
    const c = v.getContext('2d'), g = px * .035;
    rrect(c, g, g, px - 2 * g, px - 2 * g, px * .17); c.clip();
    c.fillStyle = col === BOMB ? T.ink : COL[col]; c.fillRect(0, 0, px, px);
    if (!plain && px > 26) motif(c, px, col);
    if (sprites.size > 400) sprites.clear();
    sprites.set(k, v);
  }
  return v;
}

/** Carré plein d'une couleur, coin haut gauche en x, y. k : échelle autour du centre. */
export function block(c, x, y, s, col, k = 1, a = 1) {
  if (k <= 0 || a <= 0) return;
  const old = c.globalAlpha; if (a < 1) c.globalAlpha = old * a;
  const d = s * (1 - k) / 2;
  c.drawImage(sprite(s, col), x + d, y + d, s * k, s * k);
  if (a < 1) c.globalAlpha = old;
}

export const FONT = 'Lexend, system-ui, sans-serif';
export function text(c, str, x, y, size, color = T.ink, { w = 600, al = 'center', max } = {}) {
  if (size < 1) return; // une taille quasi nulle serait ignorée, et la police précédente reprise
  c.font = `${w} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = al; c.textBaseline = 'middle';
  max ? c.fillText(str, x, y, max) : c.fillText(str, x, y);
}
/** Le même texte à une taille qui change sans arrêt : dessiné une fois en grand, puis étiré. Réservé aux chiffres et aux mots très courts. */
const signs = new Map();
export function sign(c, str, x, y, size, color = T.ink, w = 800) {
  if (size < 1) return; const k = str + color + w; let e = signs.get(k); if (!e) { if (signs.size > 260) signs.clear(); const v = document.createElement('canvas'), q = v.getContext('2d'), Z = 72; q.font = `${w} ${Z}px ${FONT}`; v.width = Math.ceil(q.measureText(str).width) + 12; v.height = Z * 1.5; text(q, str, v.width / 2, v.height / 2, Z, color, { w }); e = { v, w: v.width / Z, h: v.height / Z }; signs.set(k, e); }
  c.drawImage(e.v, x - e.w * size / 2, y - e.h * size / 2, e.w * size, e.h * size);
}
export function heart(c, x, y, r) { c.beginPath(); c.moveTo(x, y + r * .9); c.bezierCurveTo(x - r * 1.7, y - r * .2, x - r * .8, y - r * 1.3, x, y - r * .4); c.bezierCurveTo(x + r * .8, y - r * 1.3, x + r * 1.7, y - r * .2, x, y + r * .9); c.fill(); }
