import { Emitter } from '../core/util.js';
import { PROTO } from '../version.js';

/** Un joueur relié à la partie : horloge commune, messages, reprise après coupure. */
export class Client extends Emitter {
  constructor({ pid, name }) { super(); this.pid = pid; this.name = name; this.room = null; this.id = -1; this.off = 0; this.rtt = 0; this.best = []; this.state = 'off'; this.round = 0; this.k = 0; this.q = 0; this.log = []; }
  now() { return performance.now() + this.off; }
  /** again : rouvre un lien quand celui-ci casse. */
  use(link, again) {
    this.link = link; this.again = again ?? this.again; this.best = []; this.pings = 0; this.heard = performance.now(); this.state = 'on';
    link.onmsg = s => { this.heard = performance.now(); this.recv(JSON.parse(s)); };
    link.onclose = () => this.cut();
    this.send({ t: 'hi', p: PROTO, pid: this.pid, name: this.name, n: this.round, k: this.k, q: this.q });
    clearInterval(this.pt); let n = 0; const ping = () => { this.send({ t: 'pi', a: performance.now() }); if (++n === 8) { clearInterval(this.pt); this.pt = setInterval(ping, 1000); } if (n % 4 === 0) this.send({ t: 'rtt', v: this.rtt }); if (link.kind !== 'local' && performance.now() - this.heard > 5000) this.cut(); };
    ping(); this.pt = setInterval(ping, 130);
  }
  /** Les messages de jeu sont numérotés et gardés : après une coupure, l'hôte dit le dernier reçu et la suite repart. */
  send(o) {
    if (o.t !== 'g' || this.link?.kind === 'local') return this.link?.send(JSON.stringify(o));
    o.q = ++this.q; const s = JSON.stringify(o); this.log.push([o.q, s]); if (this.log.length > 900) this.log.splice(0, 300); this.link?.send(s);
  }
  recv(m) {
    if (m.t === 'po') {
      const t = performance.now(), rtt = t - m.a; this.best.push({ rtt, off: m.b - (m.a + t) / 2 }); if (this.best.length > 14) this.best.shift();
      const b = this.best.reduce((a, x) => x.rtt < a.rtt ? x : a); const d = b.off - this.off; this.off = this.pings > 10 && Math.abs(d) < 60 ? this.off + Math.max(-1.5, Math.min(1.5, d)) : b.off; this.pings = (this.pings ?? 0) + 1; this.rtt = Math.round([...this.best].sort((a, b) => a.rtt - b.rtt)[this.best.length >> 1].rtt); return;
    }
    if (m.t === 'ok') { this.id = m.id; this.code = m.code; this.emit('in'); for (const [q, s] of this.log) if (q > (m.q ?? this.q)) this.link.send(s); return; }
    if (m.t === 'no') { this.close(); this.emit('no', m.why); return; }
    if (m.t === 'room') this.room = m;
    if (m.t === 'start' && m.n !== this.round) { this.round = m.n; this.k = 0; this.log = []; }
    if (m.k !== undefined) { if (m.k <= this.k) return; this.k = m.k; }
    this.emit(m.t, m);
  }
  async cut() {
    if (this.state !== 'on') return; this.state = 'cut'; clearInterval(this.pt); const l = this.link; if (l) { l.onclose = l.onmsg = null; try { l.close(); } catch { } } this.link = null;
    if (!this.again) { this.state = 'off'; return this.emit('no', 'coupé'); }
    this.emit('cut');
    let left = 300; // secondes d'essais, page éveillée : un hôte sorti quelques minutes retrouve tout le monde
    while (this.state === 'cut' && left > 0) {
      const t = performance.now(); try { const link = await this.again(); if (this.state !== 'cut') { link.close(); return; } this.use(link); this.emit('back'); return; }
      catch { await new Promise(r => setTimeout(r, 1200)); } left -= Math.min(20, (performance.now() - t) / 1000);
    }
    if (this.state === 'cut') { this.state = 'off'; this.emit('no', 'coupé'); }
  }
  leave() { this.send({ t: 'bye' }); const l = this.link; if (l) l.onclose = null; this.close(false); setTimeout(() => l?.close(), 250); }
  close(shut = true) { this.state = 'off'; clearInterval(this.pt); if (this.link) { this.link.onclose = this.link.onmsg = null; if (shut) this.link.close(); } this.link = null; }
}
