// Sons du jeu (Web Audio) : décodés une fois, joués sans délai.
const NAMES = ['tap', 'pick', 'place', 'bad', 'note', 'pop', 'swish', 'hit', 'warn', 'boom', 'tick', 'count', 'go', 'win', 'lose', 'steal', 'crash', 'splash', 'slice', 'drop', 'flag', 'dig', 'join', 'leave', 'pass', 'done', 'zap', 'piano4', 'piano5', 'cloche4', 'cloche5'];
const bank = {}, last = {};
let ac = null, out = null, on = true;

export function setSound(v) { on = v; }
export function unlock() {
  if (!ac) {
    try { navigator.audioSession && (navigator.audioSession.type = 'ambient'); } catch { }
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = .002;
    out = ac.createGain(); out.gain.value = .9; out.connect(lim); lim.connect(ac.destination);
    for (const n of NAMES) fetch(`sounds/${n}.wav`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => bank[n] = b).catch(() => { });
  }
  if (ac.state !== 'running') ac.resume().catch(() => { });
}
export function sfx(name, { rate = 1, vol = 1, when = 0 } = {}) {
  if (!on || !ac || !bank[name] || ac.state !== 'running') return;
  const t = ac.currentTime + when;
  if (!when && last[name] && t - last[name] < .025) return;
  if (!when) last[name] = t;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = bank[name]; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g); g.connect(out); s.start(t);
}
/** Note de piano, en demi-tons depuis le do central : l'échantillon le plus proche des deux. */
export const piano = (n, vol = 1) => sfx(n < 7 ? 'piano4' : 'piano5', { vol, when: .0001, rate: 2 ** ((n < 7 ? n : n - 12) / 12) });
/** Une cloche à main, en demi-tons depuis le do central. */
export const cloche = (n, vol = 1, when = 0) => sfx(n < 6 ? 'cloche4' : 'cloche5', { vol, when: when + .0001, rate: 2 ** ((n < 6 ? n : n - 12) / 12) });
const SCALE = [0, 2, 4, 7, 9];
/** Note de marimba, k-ième degré de la gamme pentatonique. */
export const note = (k, o = {}) => sfx('note', { ...o, rate: 2 ** ((SCALE[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5)) / 12) });
export const chord = (k, n, vol = .8) => { for (let i = 0; i < n; i++) note(k + i, { vol, when: i * .055 + .0001 }); };
export const audioState = () => ({ state: ac?.state, loaded: Object.keys(bank).length, all: NAMES.length });
