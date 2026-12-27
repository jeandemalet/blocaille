// Sons du jeu (Web Audio) : décodés une fois, joués sans délai.
const NAMES = ['tap', 'pick', 'place', 'bad', 'note', 'pop', 'swish', 'hit', 'warn', 'boom', 'tick', 'count', 'go', 'win', 'lose', 'steal', 'crash', 'splash', 'slice', 'drop', 'flag', 'dig', 'join', 'leave', 'pass', 'done', 'zap', 'piano4', 'piano5', 'cloche4', 'cloche5', 'mouton', 'chien'];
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
  s.buffer = bank[name]; s.playbackRate.value = Number.isFinite(rate) ? rate : 1; g.gain.value = Number.isFinite(vol) ? vol : 1;
  s.connect(g); g.connect(out); s.start(t);
}
/** Note de piano, en demi-tons depuis le do central : l'échantillon le plus proche des deux. */
export const piano = (n, vol = 1) => sfx(n < 7 ? 'piano4' : 'piano5', { vol, when: .0001, rate: 2 ** ((n < 7 ? n : n - 12) / 12) });
/** Une cloche à main, en demi-tons depuis le do central. */
export const cloche = (n, vol = 1, when = 0) => sfx(n < 6 ? 'cloche4' : 'cloche5', { vol, when: when + .0001, rate: 2 ** ((n < 6 ? n : n - 12) / 12) });
/** Un bruit de « Quel bruit ? » : chargé à la demande, rendu tel quel ou à l'envers. */
const noises = new Map();
export function bruit(name, back = false) {
  if (!ac) return null; const id = name + (back ? '<' : ''); if (noises.has(id)) return noises.get(id); noises.set(id, null); if (noises.size > 24) noises.delete(noises.keys().next().value);
  fetch(`sounds/bruits/${name}.mp3`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { if (back) { const d = b.getChannelData(0); d.reverse(); } const d = b.getChannelData(0), n = 64, peaks = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = Math.floor(i / n * d.length); j < (i + 1) / n * d.length; j += 7) m = Math.max(m, Math.abs(d[j])); return m; }), top = Math.max(.01, ...peaks); noises.set(id, { b, len: b.duration, peaks: peaks.map(v => v / top) }); }).catch(() => noises.delete(id)); return null;
}
let playing = [];
export const hush = () => { for (const s of playing) try { s.stop(); } catch { } playing = []; };
/** over : par-dessus le bruit en cours, au lieu de le couper. */
export function play(e, rate = 1, vol = 1, over = false) { if (!over) hush(); if (!on || !ac || !e || ac.state !== 'running') return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = e.b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(out); s.start(); playing.push(s); }
const SCALE = [0, 2, 4, 7, 9];
/** Note de marimba, k-ième degré de la gamme pentatonique. */
export const note = (v, o = {}, k = Math.round(v) || 0) => sfx('note', { ...o, rate: 2 ** ((SCALE[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5)) / 12) });
export const chord = (k, n, vol = .8) => { for (let i = 0; i < n; i++) note(k + i, { vol, when: i * .055 + .0001 }); };
export const audioState = () => ({ state: ac?.state, loaded: Object.keys(bank).length, all: NAMES.length });
/** Une voix qui glisse, façon trombone : set(demi-tons depuis le do central, force de 0 à 1), puis stop(). */
export function voice() {
  let o = null; return {
    set(n, v) {
      if (!on || !ac || ac.state !== 'running') v = 0; if (!o) { if (!v) return; const a = ac.createOscillator(), b = ac.createOscillator(), f = ac.createBiquadFilter(), m = ac.createGain(), g = ac.createGain(); a.type = 'sawtooth'; b.type = 'square'; b.detune.value = 7; m.gain.value = .3; f.type = 'lowpass'; f.Q.value = 2.2; g.gain.value = 0; a.connect(f); b.connect(m); m.connect(f); f.connect(g); g.connect(out); const hz = 261.63 * 2 ** (n / 12); a.frequency.value = b.frequency.value = hz; f.frequency.value = hz * 1.5; a.start(); b.start(); o = { a, b, f, g }; }
      const t = ac.currentTime, hz = 261.63 * 2 ** (n / 12); for (const e of [o.a, o.b]) e.frequency.setTargetAtTime(hz, t, .012); o.f.frequency.setTargetAtTime(v ? hz * 5.5 : hz * 1.5, t, v ? .05 : .03); o.g.gain.setTargetAtTime(v * .2, t, v ? .018 : .03);
    },
    stop() { if (!o) return; const e = o, t = ac.currentTime; o = null; e.g.gain.setTargetAtTime(0, t, .03); e.a.stop(t + .25); e.b.stop(t + .25); },
  };
}
/** Un coup de tambour : la peau descend d'une note, avec un petit claquement. */
export function drum(n = 0, vol = 1, when = 0) {
  if (!on || !ac || ac.state !== 'running') return; const t = ac.currentTime + when, hz = 110 * 2 ** (n / 12), a = ac.createOscillator(), g = ac.createGain(), b = ac.createOscillator(), h = ac.createGain();
  a.type = 'sine'; a.frequency.setValueAtTime(hz * 2.1, t); a.frequency.exponentialRampToValueAtTime(hz, t + .07); g.gain.setValueAtTime(vol * .72, t); g.gain.exponentialRampToValueAtTime(.001, t + .34); a.connect(g); g.connect(out); a.start(t); a.stop(t + .36);
  b.type = 'triangle'; b.frequency.setValueAtTime(hz * 7, t); b.frequency.exponentialRampToValueAtTime(hz * 3, t + .03); h.gain.setValueAtTime(vol * .3, t); h.gain.exponentialRampToValueAtTime(.001, t + .06); b.connect(h); h.connect(out); b.start(t); b.stop(t + .07);
}
