import { hub } from './mqtt.js';
import { PROTO } from '../version.js';

// Par Internet, les téléphones ne font que se présenter ; la partie passe ensuite en direct (WebRTC), donc par le Wi-Fi s'il est commun.
// Si le direct est impossible, les messages passent, chiffrés, par le même serveur.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gathered = (pc, ms) => Promise.race([sleep(ms), new Promise(r => { if (pc.iceGatheringState === 'complete') r(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); })]);
export const canWeb = () => !!(globalThis.crypto?.subtle && globalThis.RTCPeerConnection);

function rtcLink(pc, ch) {
  const l = { kind: 'direct', send: s => ch.readyState === 'open' && ch.send(s), close() { l.dead = true; l.onclose = null; ch.close(); setTimeout(() => pc.close(), 200); } };
  let over = false; const end = () => { if (over) return; over = l.dead = true; try { pc.close(); } catch { } l.onclose?.(); };
  ch.onmessage = e => l.onmsg?.(e.data); ch.onclose = end;
  pc.addEventListener('connectionstatechange', () => ['failed', 'closed'].includes(pc.connectionState) && end());
  return l;
}
/** Messages numérotés : les deux serveurs peuvent livrer dans le désordre. */
function relayLink(post, bye) {
  let out = 0, next = 0; const wait = new Map(); let hole = null;
  const l = {
    kind: 'relais', send: s => post({ k: 'm', n: out++, d: s }), close() { l.dead = true; l.onclose = null; bye(); },
    got(m) { if (m.n < next) return; wait.set(m.n, m.d); l.flush(); if (wait.size && !hole) hole = setTimeout(() => { hole = null; if (wait.size) { next = Math.min(...wait.keys()); l.flush(); } }, 700); },
    flush() { while (wait.has(next)) { const d = wait.get(next); wait.delete(next++); l.onmsg?.(d); } if (!wait.size) { clearTimeout(hole); hole = null; } },
  };
  return l;
}

/** Côté hôte : répond aux invités qui ont le code et s'annonce aux téléphones de la même connexion. */
export class WebHost {
  constructor(code, card, attach) { this.code = code; this.card = card; this.attach = attach; this.g = new Map(); this.open(); }
  async open() {
    this.main = await hub.chan(this.code, 'h', m => this.got(m)); if (this.dead) return this.main.close();
    this.nets = [];
    for (const ip of await myNets()) { const ch = await hub.chan('net/' + ip, 'all', m => m.k === 'who' && this.say()); if (this.dead) { ch.close(); return; } this.nets.push(ch); }
    await hub.ready(15000).catch(() => { }); this.say(); this.t = setInterval(() => this.say(), 4000);
  }
  say() { const c = this.card(); if (c && !this.dead) this.nets?.forEach(n => n.send({ k: 'here', p: PROTO, code: this.code, ...c })); }
  /** Oublie ceux qui sont partis : chaque reprise se présente sous un nouveau nom. */
  tidy() { const now = performance.now(); for (const [k, g] of this.g) { const l = g.link ?? g.relay; if (l ? l.dead : now - g.t > 30000) { this.g.delete(k); g.back?.close(); if (!l) g.pc?.close(); } } }
  async got(m) {
    if (!m.f || typeof m.f !== 'string') return;
    let g = this.g.get(m.f);
    if (!g) {
      if (m.k !== 'offer' && m.k !== 'relay') return; this.tidy(); if (this.g.size > 24) return;
      g = { back: null, t: performance.now() }; this.g.set(m.f, g); g.ready = hub.chan(this.code, m.f).then(c => g.back = c);
    }
    await g.ready;
    if (m.k === 'offer') {
      if (g.sdp) return g.back.send({ k: 'answer', s: g.sdp }); if (g.pc) return;
      const pc = g.pc = new RTCPeerConnection(ICE);
      pc.ondatachannel = e => { const ch = e.channel, go = () => { if (g.link) return; this.attach(g.link = rtcLink(pc, ch)); }; ch.readyState === 'open' ? go() : ch.onopen = go; };
      try { await pc.setRemoteDescription({ type: 'offer', sdp: m.s }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc, 900); } catch { return; }
      g.sdp = pc.localDescription.sdp; g.back.send({ k: 'answer', s: g.sdp });
    } else if (m.k === 'relay') {
      g.back.send({ k: 'relay-ok' });
      if (!g.relay) { g.relay = relayLink(o => g.back.send(o), () => g.back.send({ k: 'bye' })); this.attach(g.relay); }
    } else if (m.k === 'm') g.relay?.got(m);
    else if (m.k === 'bye') { if (g.relay) { g.relay.dead = true; g.relay.onclose?.(); } this.g.delete(m.f); g.back.close(); }
  }
  close() { this.dead = true; clearInterval(this.t); this.nets?.forEach(n => { n.send({ k: 'gone', code: this.code }); setTimeout(() => n.close(), 300); }); this.main?.close(); for (const g of this.g.values()) g.back?.close(); }
}

/** Côté invité : rejoint la partie qui porte ce code. */
export async function webJoin(code) {
  const me = Math.random().toString(36).slice(2, 12); let answer, relayed, link, found = false;
  const gotAnswer = new Promise(r => answer = r), gotRelay = new Promise(r => relayed = r);
  const mine = await hub.chan(code, me, m => {
    if (m.k === 'answer') { found = true; answer(m.s); } else if (m.k === 'relay-ok') { found = true; relayed(); }
    else if (m.k === 'm') link?.got?.(m); else if (m.k === 'bye') { link?.onclose?.(); }
  });
  const host = await hub.chan(code, 'h'), say = o => host.send({ ...o, f: me }), shut = () => { mine.close(); host.close(); };
  try {
    await hub.ready();
    const pc = new RTCPeerConnection(ICE), ch = pc.createDataChannel('g', { ordered: true });
    const open = new Promise(r => ch.onopen = () => r(true));
    const l = rtcLink(pc, ch);
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc, 900);
    const again = async () => { for (let i = 0; i < 5 && !found; i++) { say({ k: 'offer', s: pc.localDescription.sdp }); await sleep(1500); } };
    again(); gotAnswer.then(s => pc.setRemoteDescription({ type: 'answer', sdp: s })).catch(() => { });
    const dead = new Promise(r => pc.addEventListener('connectionstatechange', () => pc.connectionState === 'failed' && r(false)));
    // Le direct s'ouvre en une seconde ou pas du tout : au-delà de quatre, une fois l'hôte trouvé, on passe par le relais.
    if (await Promise.race([open, dead, sleep(4000).then(() => found ? false : Promise.race([open, sleep(3500).then(() => false)]))])) { shut(); return l; }
    if (!found) { pc.close(); throw new Error('introuvable'); }
    l.onclose = null; ch.onclose = null; pc.close();
    link = relayLink(o => say(o), () => { say({ k: 'bye' }).then(() => setTimeout(shut, 300)); });
    for (let i = 0; i < 4; i++) { say({ k: 'relay' }); if (await Promise.race([gotRelay.then(() => true), sleep(1500).then(() => false)])) return link; }
    throw new Error('injoignable');
  } catch (e) { shut(); throw e; }
}

let nets = null;
/** Adresses publiques de la connexion : deux téléphones du même Wi-Fi ont la même. Elles ne servent qu'à se reconnaître, sous forme d'empreinte. */
export function myNets() {
  if (nets && performance.now() - nets.t < 60000) return nets.v;
  const v = (async () => {
    const pc = new RTCPeerConnection(ICE), ips = new Set(); pc.createDataChannel('x');
    pc.onicecandidate = e => {
      const p = e.candidate?.candidate?.split(' '); if (!p || p.length < 8) return; const ip = p[4], type = p[7];
      if (/^\d+\.\d+\.\d+\.\d+$/.test(ip) && type === 'srflx') ips.add(ip);
      else if (ip.includes(':') && /^[23]/.test(ip)) { const [a, b = ''] = ip.split('::'), x = a.split(':'), y = b ? b.split(':') : []; const full = ip.includes('::') ? [...x, ...Array(8 - x.length - y.length).fill('0'), ...y] : x; ips.add(full.slice(0, 4).map(s => s.replace(/^0+(?=.)/, '')).join(':')); }
    };
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc, 2500); pc.close(); return [...ips];
  })();
  nets = { t: performance.now(), v }; v.then(l => { if (!l.length) nets = null; }); return v;
}

/** Écoute les parties ouvertes sur la même connexion. */
export class WebFinder {
  constructor(found, gone) { this.found = found; this.gone = gone; this.ch = []; this.open(); }
  async open() {
    for (const ip of await myNets()) {
      const c = await hub.chan('net/' + ip, 'all', m => { if (m.k === 'here' && typeof m.code === 'string') this.found(m); else if (m.k === 'gone') this.gone(m.code); });
      if (this.dead) { c.close(); return; } this.ch.push(c);
    }
    await hub.ready(15000).catch(() => { }); const ask = () => this.ch.forEach(c => c.send({ k: 'who' })); if (!this.dead) { ask(); this.t = setTimeout(ask, 1500); }
  }
  close() { this.dead = true; clearTimeout(this.t); this.ch.forEach(c => c.close()); }
}
