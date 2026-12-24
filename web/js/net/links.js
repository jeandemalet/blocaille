// Un lien : send(texte), close(), et deux rappels onmsg(texte), onclose().

/** Deux bouts reliés dans la même page : l'hôte joue par le même chemin que les invités. */
export function pair() {
  const mk = () => ({ kind: 'local', send(s) { const o = this.o; queueMicrotask(() => o.onmsg?.(s)); }, close() { this.o.onclose?.(); } });
  const a = mk(), b = mk(); a.o = b; b.o = a; return [a, b];
}

export function wsLink(url) {
  return new Promise((ok, no) => {
    const w = new WebSocket(url), l = { kind: 'lan', send: s => w.readyState === 1 && w.send(s), close() { l.onclose = null; w.close(); } };
    const t = setTimeout(() => { w.close(); no(new Error('injoignable')); }, 6000);
    w.onopen = () => { clearTimeout(t); ok(l); };
    w.onmessage = e => l.onmsg?.(e.data);
    w.onclose = () => { clearTimeout(t); no(new Error('injoignable')); l.onclose?.(); };
  });
}
