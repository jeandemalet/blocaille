import { native } from '../net/native.js';
let on = true, ios = null;
export const setHaptic = v => { on = v; };
const MS = { tick: 8, click: 16, heavy: 34, twice: [14, 60, 14], fall: [40, 60, 60, 60, 120] };
/** tick, click, heavy, twice, fall. */
export function buzz(k = 'tick') {
  if (!on) return;
  if (native) return native.cmd({ c: 'haptic', k });
  if (navigator.vibrate) { try { navigator.vibrate(MS[k] ?? 8); } catch { } return; }
  // iPhone : pas de vibreur pour les pages, mais l'interrupteur du système en donne une petite.
  if (k === 'tick') return;
  if (!ios) {
    ios = document.createElement('label'); ios.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none'; ios.ariaHidden = 'true';
    const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; ios.append(i); document.body.append(ios);
  }
  ios.click();
}
