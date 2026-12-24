import { Emitter } from '../core/util.js';

// Pont avec l'application Android (Wi-Fi local, Bluetooth, vibreur, mises à jour). Absent dans un navigateur.
class Bridge extends Emitter {
  constructor(port) {
    super(); this.port = port; this.info = {}; this.links = new Map(); this.wait = new Set();
    port.onmessage = e => {
      const s = e.data;
      if (s[0] === 'M') { const i = s.indexOf('|'); this.links.get(+s.slice(1, i))?.onmsg?.(s.slice(i + 1)); return; }
      const m = JSON.parse(s);
      if (m.e === 'ready' || m.e === 'net') Object.assign(this.info, m);
      if (m.e === 'close') { const l = this.links.get(m.id); this.links.delete(m.id); l?.onclose?.(); return; }
      if (m.e === 'open') { const l = new NativeLink(this, m.id, m.via); this.links.set(m.id, l); m.link = l; if (!m.host && !this.wait.has(m.ref)) return l.close(); /* arrivé après l'abandon */ }
      this.emit(m.e, m);
    };
    this.cmd({ c: 'hello' });
  }
  cmd(o) { this.port.postMessage(JSON.stringify(o)); }
  /** Rejoint une partie trouvée autour (ref donné par l'événement found). */
  join(ref) {
    return new Promise((ok, no) => {
      this.wait.add(ref); const a = this.on('open', m => { if (m.ref === ref) { end(); ok(m.link); } }), b = this.on('fail', m => { if (m.ref === ref) { end(); no(new Error(m.why || 'injoignable')); } });
      const t = setTimeout(() => { end(); no(new Error('injoignable')); }, ref.startsWith('bt') ? 25000 : 8000), end = () => { this.wait.delete(ref); a(); b(); clearTimeout(t); };
      this.cmd({ c: 'join', ref });
    });
  }
}
class NativeLink {
  constructor(b, id, via) { this.b = b; this.id = id; this.kind = via; }
  send(s) { this.b.port.postMessage('M' + this.id + '|' + s); }
  close() { if (this.b.links.delete(this.id)) this.b.cmd({ c: 'drop', id: this.id }); }
}
export const native = window.Native ? new Bridge(window.Native) : null;
