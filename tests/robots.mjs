// Manches jouées par des robots seuls, en temps simulé : durée, équilibre et erreurs de chaque jeu, de deux à six.
//   node tests/robots.mjs [manches] [mode...]
globalThis.Image = class { }; globalThis.matchMedia = () => ({ matches: false, addEventListener() { } }); globalThis.document = { documentElement: { dataset: {} }, querySelectorAll: () => [] }; let now = 0; Object.defineProperty(performance, 'now', { value: () => now }); globalThis.setInterval = () => 0; const real = globalThis.setTimeout; globalThis.setTimeout = () => 0; globalThis.clearTimeout = () => { };
const { Host } = await import('../web/js/net/host.js'), { MODES } = await import('../web/js/modes/index.js');
const [N = '4', ...only] = process.argv.slice(2), flush = () => new Promise(r => real(r, 0)); let bad = 0;
for (const m of MODES) {
  if (m.series || only.length && !only.includes(m.id)) continue; const row = [];
  for (const n of [2, 3, 4, 6]) {
    let len = 0, wins = Array(n).fill(0), pts = Array(n).fill(0), kb = 0;
    for (let k = 0; k < +N; k++) {
      const h = new Host({ solo: true }); for (let i = 0; i < n; i++) h.addBot([.55, .55, .55, .55, .55, .55][i]); let end = null; h.finished = l => { end = l; h.round = null; }; const say = h.all.bind(h); h.all = (o, b) => { kb += JSON.stringify(o).length; say(o, b); };
      try { h.launch(m.id); await flush(); const at = h.round.at; let guard = 0; while (!end && guard++ < 9000) { now += 33.4; h.tick(); await null; await null; await null; if (guard % 40 === 0) await flush(); } if (!end) { bad++; row.push(`${n}: SANS FIN`); break; } len += (now - at) / 1000; for (const e of end) { if (e.place === 1) wins[e.id]++; pts[e.id] += e.score; } } catch (e) { bad++; row.push(`${n}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); break; }
    }
    row.push(`${n}j ${(len / N).toFixed(0)} s [${wins}] ${pts.map(p => (p / N).toFixed(0))} ${(kb / 1024 / Math.max(1, len)).toFixed(1)} ko/s`);
  }
  console.log(m.id.padEnd(11), row.join(' | '));
}
console.log('problèmes', bad); process.exit(bad ? 1 : 0);
