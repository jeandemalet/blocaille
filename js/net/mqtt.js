// Client MQTT 3.1.1 minimal (WebSocket, QoS 0), pour que deux téléphones se trouvent par Internet.
// Deux serveurs publics à la fois : si l'un tombe, l'autre suffit. Tout ce qui y passe est chiffré.
const URLS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(head, ...parts) {
  const n = parts.reduce((a, p) => a + p.length, 0), len = []; let x = n;
  do { let b = x % 128; x = x / 128 | 0; if (x) b |= 128; len.push(b); } while (x);
  const out = new Uint8Array(1 + len.length + n); out[0] = head; out.set(len, 1); let o = 1 + len.length;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

class Mqtt {
  constructor(url, got) { this.url = url; this.got = got; this.subs = new Set(); this.up = false; this.wait = 800; this.open(); }
  open() {
    if (this.dead) return;
    let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return; }
    w.binaryType = 'arraybuffer'; let buf = new Uint8Array(0);
    w.onopen = () => w.send(packet(0x10, str('MQTT'), [4, 2, 0, 40], str('bl' + Math.random().toString(36).slice(2, 14))));
    w.onmessage = e => {
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        if (buf.length < 2) return;
        let n = 0, k = 1, m = 1; for (; ; k++) { if (k >= buf.length) return; n += (buf[k] & 127) * m; m *= 128; if (!(buf[k] & 128)) break; }
        k++; if (buf.length < k + n) return;
        const h = buf[0], b = buf.subarray(k, k + n); buf = buf.slice(k + n);
        if (h >> 4 === 2) { if (b[1]) { w.close(); return; } this.up = true; this.wait = 800; for (const t of this.subs) this.#sub(t); this.onup?.(); }
        else if (h >> 4 === 3) { const l = b[0] << 8 | b[1]; this.got(dec.decode(b.subarray(2, 2 + l)), b.slice(2 + l + (h & 6 ? 2 : 0))); }
      }
    };
    w.onclose = () => { this.up = false; clearInterval(this.ka); if (!this.dead) setTimeout(() => this.open(), this.wait = Math.min(this.wait * 1.8, 20000)); };
    clearInterval(this.ka); this.ka = setInterval(() => this.up && w.send(packet(0xC0)), 25000);
  }
  #sub(t) { this.w.send(packet(0x82, [0, 1], str(t), [0])); }
  sub(t) { this.subs.add(t); if (this.up) this.#sub(t); }
  unsub(t) { this.subs.delete(t); if (this.up) this.w.send(packet(0xA2, [0, 2], str(t))); }
  pub(t, b) { if (this.up) this.w.send(packet(0x30, str(t), b)); }
  /** Après un long sommeil, la liaison peut être morte sans le savoir : on en ouvre une neuve. */
  kick() { if (this.dead) return; const w = this.w; if (w) { w.onclose = w.onmessage = w.onopen = null; try { w.close(); } catch { } } this.up = false; clearInterval(this.ka); this.wait = 800; this.open(); }
  close() { this.dead = true; clearInterval(this.ka); this.w?.close(); }
}

const keys = new Map();
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const keyOf = s => keys.get(s) ?? keys.set(s, sha('blocaille/k/' + s).then(b => crypto.subtle.importKey('raw', b, 'AES-GCM', false, ['encrypt', 'decrypt']))).get(s);
const topicOf = async s => 'blocaille1/' + [...(await sha('blocaille/t/' + s)).subarray(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');

/** Canaux chiffrés : chan(secret, nom) rend { send(objet), close() }. */
class Hub {
  constructor() { this.t = new Map(); this.seen = new Set(); this.users = 0; }
  get up() { return !!this.b?.some(x => x.up); }
  hold() { if (!this.users++) { clearTimeout(this.off); this.b ??= URLS.map(u => new Mqtt(u, (t, b) => this.t.get(t)?.(b))); } }
  release() { if (!--this.users) this.off = setTimeout(() => { this.b?.forEach(x => x.close()); this.b = null; }, 4000); }
  kick() { this.b?.forEach(x => x.kick()); }
  async ready(ms = 6000) { const end = performance.now() + ms; while (!this.up) { if (performance.now() > end) throw new Error('hors ligne'); await new Promise(r => setTimeout(r, 40)); } }
  async chan(secret, name, got) {
    this.hold();
    const key = await keyOf(secret), topic = await topicOf(secret + '/' + name); let line = Promise.resolve();
    if (got) {
      this.t.set(topic, b => { line = line.then(async () => {
        let m; try { m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12)))); } catch { return; }
        if (this.seen.has(m.z)) return; this.seen.add(m.z); if (this.seen.size > 900) this.seen.delete(this.seen.values().next().value);
        got(m);
      }); });
      this.b.forEach(x => x.sub(topic));
    }
    let sending = Promise.resolve(), done = false;
    return {
      send: o => { sending = sending.then(async () => {
        const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify({ ...o, z: Math.random().toString(36).slice(2, 10) }))));
        const b = new Uint8Array(12 + ct.length); b.set(iv); b.set(ct, 12); this.b?.forEach(x => x.pub(topic, b));
      }); return sending; },
      close: () => { if (done) return; done = true; if (got) { this.t.delete(topic); this.b?.forEach(x => x.unsub(topic)); } this.release(); },
    };
  }
}
export const hub = new Hub();
