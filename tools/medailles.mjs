// Les seuils des médailles, d'après des parties entre robots facile, normal et fort : la pire du plus faible, la médiane, la meilleure de toutes. Écrit web/js/core/medailles.js.
//   node tools/medailles.mjs            tous les jeux dont le score se compare
//   node tools/medailles.mjs dix surf   seulement ceux-là, les autres gardent leurs seuils
//   node tools/medailles.mjs --part 0/4 un quart des jeux, écrit dans medailles.0.json ; --join les réunit
import fs from 'node:fs';
globalThis.Image = class { }; globalThis.matchMedia = () => ({ matches: false, addEventListener() { } }); globalThis.document = { documentElement: { dataset: {} }, querySelectorAll: () => [] }; let now = 0; Object.defineProperty(performance, 'now', { value: () => now }); globalThis.setInterval = () => 0; const real = globalThis.setTimeout; globalThis.setTimeout = () => 0; globalThis.clearTimeout = () => { };
const root = new URL('../', import.meta.url), out = new URL('web/js/core/medailles.js', root), { Host } = await import('../web/js/net/host.js'), { MODES } = await import('../web/js/modes/index.js');
const arg = process.argv.slice(2), part = arg.includes('--part') && arg[arg.indexOf('--part') + 1].split('/').map(Number), join = arg.includes('--join'), only = arg.filter((a, i) => !a.startsWith('--') && arg[i - 1] !== '--part');
let old = {}; try { old = (await import(out.href)).SEUILS; } catch { }
const all = MODES.filter(m => m.secs > 0 && !m.last && !m.series), flush = () => new Promise(r => real(r, 0)), N = 5, LV = [.2, .55, .92];
const mid = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
/** Un nombre rond, et jamais deux seuils pareils. */
const neat = v => v < 20 ? Math.round(v) : v < 200 ? Math.round(v / 5) * 5 : v < 2000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;
async function gauge(m) {
  const got = [[], [], []];
  for (let k = 0; k < N; k++) {
    const h = new Host({ solo: true }), order = [[0, 1, 2], [1, 2, 0], [2, 0, 1]][k % 3]; for (const i of order) h.addBot(LV[i]); let end = null; h.finished = l => { end = l; h.round = null; };
    h.launch(m.id); await flush(); let guard = 0; while (!end && guard++ < 9000) { now += 33.4; h.tick(); await null; await null; await null; if (guard % 40 === 0) await flush(); } if (!end) return null; for (const e of end) got[order[e.id]].push(e.score);
  }
  const s = [Math.min(...got[0]) || mid(got[0]) / 2, mid(got.flat()), Math.max(...got.flat())]; if (s[2] < 1) return null; // le pire du plus faible, le milieu, le meilleur de tous
   const b = Math.max(1, neat(s[0])), a = Math.max(b + 1, neat(s[1])), g = Math.max(a + 1, neat(s[2])); return [b, a, g];
}
const write = t => fs.writeFileSync(out, `// Écrit par tools/medailles.mjs : bronze, argent et or de chaque jeu, d'après des parties de robots : la pire du plus faible, la médiane, la meilleure de toutes.\nexport const SEUILS = {\n${all.filter(m => t[m.id]).map(m => `  '${m.id}': [${t[m.id].join(', ')}],`).join('\n')}\n};\n`);
if (join) { const t = { ...old }; for (const f of fs.readdirSync(root).filter(f => /^medailles\.\d+\.json$/.test(f))) { Object.assign(t, JSON.parse(fs.readFileSync(new URL(f, root), 'utf8'))); fs.unlinkSync(new URL(f, root)); } write(t); console.log(Object.keys(t).length, 'jeux'); }
else {
  const t = part ? {} : { ...old }; let n = 0; for (const [i, m] of all.entries()) { if (part && i % part[1] !== part[0] || only.length && !only.includes(m.id)) continue; try { const s = await gauge(m); if (s) t[m.id] = s; else console.log('sans seuil', m.id); } catch (e) { console.log('ERREUR', m.id, e.message); } n++; }
  if (part) fs.writeFileSync(new URL(`medailles.${part[0]}.json`, root), JSON.stringify(t)); else write(t); console.log(n, 'jeux mesurés');
}
process.exit(0);
