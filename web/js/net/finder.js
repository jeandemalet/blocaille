import { Emitter } from '../core/util.js';
import { native } from './native.js';
import { WebFinder, canWeb, webJoin } from './web.js';

/** Parties ouvertes autour, par tous les chemins à la fois ; un même code n'apparaît qu'une fois. */
export class Finder extends Emitter {
  constructor() { super(); this.g = new Map(); }
  start() {
    if (this.run) return; this.run = true; this.g.clear();
    if (native) {
      this.off = [native.on('found', m => this.add(m, m.via, m.ref)), native.on('lost', m => { for (const [k, g] of this.g) for (const w in g.ways) if (g.ways[w].ref === m.ref) { delete g.ways[w]; if (!Object.keys(g.ways).length) this.g.delete(k); } this.emit('change'); })];
      native.cmd({ c: 'scan', on: true });
    }
    if (canWeb()) this.web = new WebFinder(m => this.add(m, 'web', m.code), code => { const g = this.g.get(code); if (g) { delete g.ways.web; if (!Object.keys(g.ways).length) this.g.delete(code); this.emit('change'); } });
    this.t = setInterval(() => { const now = performance.now(); let ch = false; for (const [k, g] of this.g) { for (const w of ['web', 'lan']) if (g.ways[w] && now - g.ways[w].t > (w === 'web' ? 13000 : 5000)) { delete g.ways[w]; ch = true; } if (!Object.keys(g.ways).length) this.g.delete(k); } if (ch) this.emit('change'); }, 1000);
  }
  stop() { if (!this.run) return; this.run = false; clearInterval(this.t); this.off?.forEach(f => f()); this.off = null; native?.cmd({ c: 'scan', on: false }); this.web?.close(); this.web = null; }
  add(m, via, ref) {
    const code = String(m.code).slice(0, 6); let g = this.g.get(code); if (!g) this.g.set(code, g = { code, ways: {} });
    // Le Bluetooth garde un moment en mémoire une partie fermée : la nouvelle du même hôte la remplace.
    if (via === 'bt') for (const [k, o] of this.g) if (o !== g && o.ways.bt && o.name === m.name) { delete o.ways.bt; if (!Object.keys(o.ways).length) this.g.delete(k); }
    const old = JSON.stringify([g.name, g.n, Object.keys(g.ways)]);
    g.name = String(m.name ?? '').slice(0, 14); if (m.n) g.n = +m.n; g.ways[via] = { ref, t: performance.now() };
    if (JSON.stringify([g.name, g.n, Object.keys(g.ways)]) !== old) this.emit('change');
  }
  get list() { return [...this.g.values()].filter(g => Object.keys(g.ways).length); }
}

/** Ouvre un lien vers la partie de ce code, du chemin le plus rapide au plus long. */
export async function reach(code, ways = {}) {
  let err;
  for (const w of ['lan', 'bt']) if (ways[w] && native) try { return await native.join(ways[w].ref); } catch (e) { err = e; }
  if (canWeb()) return webJoin(code);
  throw err ?? new Error('injoignable');
}
