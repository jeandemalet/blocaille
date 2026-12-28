import { SEUILS } from './core/medailles.js';
import { VERSION, SITE, REPO } from './version.js';
import { load as history5, digest, detail, versus } from './nouveautes.js';
import { Stage } from './core/stage.js';
import { colorOf, onColor, setTheme, setNight, COL } from './core/theme.js';
import { sfx, unlock, setSound } from './core/audio.js';
import { buzz, setHaptic } from './core/haptic.js';
import { qr } from './core/qr.js';
import { plural } from './core/util.js';
import { icon, UI } from './icons.js';
import { GAMES, MODES, THREE, FRESH, CATS, byId, full, say } from './modes/index.js';
import { APTS, radar, best } from './modes/examen.js';
import { how, demo } from './about.js';
import { Game } from './game.js';
import { Host } from './net/host.js';
import { Client } from './net/client.js';
import { pair, wsLink } from './net/links.js';
import { native } from './net/native.js';
import { WebHost, canWeb } from './net/web.js';
import { hub } from './net/mqtt.js';
import { Finder, reach } from './net/finder.js';
import { de } from './modes/aide.js';

const ui = document.getElementById('ui');
/** Petit fabricant d'éléments : h('div.classe', { onclick }, enfants…) */
function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (props === null) props = {}; else if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  for (const k in props) k === 'html' ? e.innerHTML = props[k] : k === 'style' ? e.style.cssText = props[k] : k in e ? e[k] = props[k] : e.setAttribute(k, props[k]);
  e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e;
}
/** Les notes des joueurs, gardées par le téléphone de l'hôte : une par joueur et par manche, la dernière donnée compte. */
const keepNote = e => { e.f = full(byId(e.m)); const l = store.get('notes', []).filter(x => x.r !== e.r); l.push(e); store.set('notes', l.slice(-4000)); };
const mean = v => v.toFixed(1).replace('.', ',');
const tally = () => { const by = new Map(); for (const e of store.get('notes', [])) { const m = byId(e.m); if (m) by.set(e.m, [...by.get(e.m) ?? [], e]); } return [...by].map(([id, l]) => ({ m: byId(id), l, avg: l.reduce((a, e) => a + e.s, 0) / l.length })).sort((a, b) => b.avg - a.avg || b.l.length - a.l.length); };
/** La note moyenne de chaque jeu, toutes variantes confondues, du mieux au moins bien noté. */
const marks5 = () => { const by = new Map(); for (const e of store.get('notes', [])) { const f = byId(e.m)?.fam; if (f) by.set(f, [...by.get(f) ?? [], e.s]); } return [...by].map(([f, l]) => ({ f, n: l.length, avg: l.reduce((a, v) => a + v, 0) / l.length })).sort((a, b) => b.avg - a.avg || b.n - a.n); };
/** Les jeux que la bande n'aime pas : le hasard et la coupe les évitent. */
const weak = () => marks5().filter(e => e.avg < 2.5).map(e => e.f.id);
const of = n => (/^[aàâäeéèêëiîïoôöuùûü]/i.test(n) ? 'd\'' : 'de ') + n;
const btn = (label, f, cls = '', ico) => h('button.btn' + cls, { onclick: () => { sfx('tap'); buzz('tick'); f(); } }, ico && h('span', { html: ico, style: 'width:24px;height:24px;flex:none' }), label);
const ico = (html, f, label, cls = '') => h('button.ico' + cls, { html, ariaLabel: label, onclick: () => { sfx('tap'); buzz('tick'); f(); } });

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('blocaille.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('blocaille.' + k, JSON.stringify(v)); } catch { } } };
const ua = navigator.userAgent, isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), isAndroid = /Android/.test(ua);
const installed = !!native || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// Le retour du téléphone ne doit pas fermer une partie. Sur iPhone installé, ce geste n'existe pas : on ne le crée pas.
const guard = !native && (!isIOS || !installed && history.length > 1);
const WHY = { version: 'Vos versions sont différentes. Mettez le jeu à jour tous les deux.', plein: 'La partie est complète.', fini: 'La partie est fermée.', sorti: 'Tu as été retiré de la partie.', 'coupé': 'Connexion perdue.', introuvable: 'Aucune partie avec ce code.', injoignable: 'Impossible de rejoindre cette partie.', 'hors ligne': 'Pas de connexion Internet.' };

/** Le score de ce jeu se compare-t-il d'une manche à l'autre ? */
const md0 = m => m.secs > 0 && !m.last;
/** Bronze, argent, or : le rang atteint par un score, et de quoi le montrer. */
const METAL = ['Bronze', 'Argent', 'Or'], rang = (id, v) => (SEUILS[id] ?? []).filter(s => v >= s).length, mine = id => rang(id, store.get('best.' + id, 0)), medal = (k, on = true) => h('u.medal.m' + k + (on ? '' : '.off'), { html: UI.medal, title: METAL[k - 1] }), worn = id => { const k = mine(id); return k ? medal(k) : null; };
const next = id => { const s = SEUILS[id], k = mine(id); return s && k < 3 ? `${METAL[k].toLowerCase()} à ${say(byId(id), s[k])}` : null; };

class App {
  constructor() {
    this.stage = new Stage(document.getElementById('cv')); this.kind = {}; this.name = store.get('name', ''); if (!this.name) store.set('vu', VERSION); /* installation neuve : rien à raconter */ this.pid = store.get('pid') ?? (() => { const p = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('pid', p); return p; })();
    this.sound = store.get('sound', true); this.vib = store.get('vib', true); setSound(this.sound); setHaptic(this.vib); this.theme = store.get('theme', 'auto'); setTheme(this.theme); this.finder = new Finder(); this.finder.on('change', () => this.drawNear()); this.lan = null;
    for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { this.drums(document.hidden); if (document.hidden) { this.slept = Date.now(); if (!this.client) this.finder.stop(); } else { if (this.client && Date.now() - this.slept > 5000) hub.kick(); unlock(); this.awake(); if (this.screen === 'home') this.finder.start(); } });
    document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
    if (native) { native.on('back', () => this.back()); native.on('open', m => { if (m.host && this.host) this.host.attach(m.link); }); native.on('update', m => { this.update = m; if (this.screen === 'home' && !this.veil && !ui.querySelector('.home')?.scrollTop) this.home(); }); native.on('net', () => { this.refreshInvite?.(); this.drawNear(); }); native.on('ready', () => this.drawNear()); native.on('insets', m => { const s = document.documentElement.style; s.setProperty('--t', m.t + 'px'); s.setProperty('--b', m.b + 'px'); s.setProperty('--l', (m.l ?? 0) + 'px'); s.setProperty('--r', (m.r ?? 0) + 'px'); this.stage.resize(); }); native.on('night', m => setNight(m.on)); native.on('away', m => { globalThis.away = m.on; setSound(!m.on && this.sound); setHaptic(!m.on && this.vib); if (!m.on) unlock(); }); /* l'hôte passé dans une autre application continue de tenir la partie, sans bruit ni image */ native.cmd({ c: 'theme', k: this.theme }); native.on('link', m => this.openCode(m.code)); }
    this.held = history.state === 1; if (guard) addEventListener('popstate', () => { this.held = false; if (this.screen === 'home' && !this.veil) return; this.back(); this.hold(); });
    this.boot();
  }
  async boot() {
    // Page servie par le téléphone Android de l'hôte : on rejoint tout de suite, sans Internet.
    if (!native && location.protocol === 'http:') { try { const r = await fetch('lan.json', { cache: 'no-store' }); if (r.ok) this.lan = await r.json(); } catch { } }
    this.home(); setTimeout(() => this.fresh(), 1500);
    const code = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{4}$/.test(code) && code !== this.lan?.code) { history.replaceState(null, '', location.pathname); this.openCode(code); } else if (this.lan) this.openLan();
    else if (!this.name) this.askName();
    else if (Date.now() - (store.get('hosted')?.t ?? 0) < 360000) this.create(false, null, store.get('hosted')); // le téléphone a fermé la page de l'hôte : la partie rouvre, les autres reviennent seuls
    else { const l = store.get('last'); store.set('last', null); if (l && Date.now() - l.t < 60000) this.join(l.code); } // fermé en pleine partie : on y retourne
  }
  /** Au premier retour à l'accueil après une mise à jour : ce qui a changé depuis la dernière version vue. */
  async fresh() {
    const was = store.get('vu'); if (was === VERSION || this.lan) return; let all; try { all = await history5(); } catch { return; }
    if (this.screen !== 'home' || this.client || this.veil || document.hidden || store.get('vu') === VERSION) return; // une partie en cours : ce sera au prochain accueil
    store.set('vu', VERSION); if (!was || versus(VERSION, was) > 0) this.news(all, was);
  }
  news(all, was) {
    const d = digest(all, was, VERSION); if (!d.all.length) return;
    const part = (s, l) => h('section', h('h3', s), h('ul', l.map(x => h('li', x)))), box = h('div.news', d.groups.map(g => part(...g)));
    const more = btn('Tout voir', () => { box.replaceChildren(...(was ? d.all : all).map(e => part(e.version, detail(e))).filter(e => e.querySelector('li'))); box.scrollTop = 0; more.remove(); });
    this.sheet(h('h2', 'Nouveautés'), h('p', was ? `${was} → ${VERSION}` : `Version ${VERSION}`), d.tous && h('p', 'Les autres téléphones doivent aussi se mettre à jour.'), box, h('div.row', more, btn('Fermer', () => this.sheetOff(), '.ink')));
  }
  openCode(code) {
    if (this.client) return; const go = () => this.named(() => this.join(code));
    if (native || !isAndroid || installed) return go();
    // Lien ouvert dans un navigateur Android : l'application si elle est là, sinon le jeu ici même.
    this.sheet(h('h2', 'Rejoindre la partie ' + code), btn('Jouer ici', () => { this.sheetOff(); go(); }, '.ink'), btn('Ouvrir dans l\'application', () => { location.href = `intent://join/${code}#Intent;scheme=blocaille;package=com.demalet.blocaille;end`; }));
  }
  openLan() { this.named(() => this.enter(() => wsLink(`ws://${location.host}/ws`))); }
  named(f) { this.name ? f() : this.askName(f); }

  // --- Écrans ---
  /** Une étape d'avance dans l'historique, que le retour consomme à la place de la page. */
  hold() { if (guard && !this.held && (this.screen !== 'home' || this.veil)) { this.held = true; history.pushState(1, ''); } }
  show(name, el) { this.screen = name; this.hold(); ui.querySelector('.screen')?.remove(); if (el) ui.prepend(el); document.getElementById('cv').style.visibility = el ? 'hidden' : 'visible'; }
  home() {
    this.sheetOff(); this.game?.close(); this.game = null; if (!document.hidden && !this.lan) this.finder.start();
    this.near = h('div.near'); this.drawNear(); const old = this.screen === 'home' ? ui.querySelector('.home')?.scrollTop : 0;
    const L = [...'BLOCAILLE'], col = [2, 1, 3, 5, 4, 6, 7, 2, 1], boot = document.querySelectorAll('.boot .logo b')[2], drop = boot?.getAnimations()[0], since = drop?.startTime, fall = !this.seen && (!boot || drop); this.seen = true;
    const up = this.update;
    this.show('home', h('main.screen.home', h('section.hero',
      h('div.logo', { role: 'img', ariaLabel: 'Blocaille' }, L.map((c, i) => h('b', { style: `background:${COL[col[i]]};color:${col[i] === 3 || col[i] === 4 ? '#16181D' : '#fff'};` + (fall ? `animation-delay:${(2 - (i / 3 | 0)) * 130 + i % 3 * 55}ms` : 'animation:none') }, c))),
      this.near,
      h('div.stack',
        up?.state === 'new' && btn(`Installer la version ${up.version}`, () => native.cmd({ c: 'update' }), '', UI.down), up?.state === 'load' && h('div.wait', { style: 'min-height:40px' }, `Téléchargement ${Math.round(up.part * 100)} %`), up?.state === 'fail' && btn(up.why + ', réessayer', () => native.cmd({ c: 'update' })),
        this.lan ? btn('Rejoindre la partie ' + of(this.lan.name), () => this.openLan(), '.ink') : btn('Créer une partie', () => this.named(() => this.create()), '.ink'),
        !this.lan && h('div.row', btn('Entrer un code', () => this.named(() => this.askCode())), btn('Seul', () => this.named(() => this.create(true)))),
        !installed && !this.lan && btn(isAndroid ? 'Installer l\'application' : 'Installer sur le téléphone', () => this.install(), '', UI.down)),
      h('div.foot', h('button.me', { onclick: () => this.askName() }, h('span'), h('b', this.name || 'Ton prénom')),
        ico(UI[this.theme], () => { this.theme = { auto: 'light', light: 'dark', dark: 'auto' }[this.theme]; store.set('theme', this.theme); setTheme(this.theme); native?.cmd({ c: 'theme', k: this.theme }); this.home(); this.toast({ auto: 'Couleurs du téléphone', light: 'Toujours clair', dark: 'Toujours sombre' }[this.theme]); }, { auto: 'Couleurs du téléphone', light: 'Toujours clair', dark: 'Toujours sombre' }[this.theme]),
        ico(UI.gift, async () => { try { this.news(await history5(), null); } catch { } }, 'Nouveautés'),
        ico(this.vib ? UI.vib : UI.novib, () => { this.vib = !this.vib; store.set('vib', this.vib); setHaptic(this.vib); buzz('heavy'); this.home(); }, 'Vibrations'),
        ico(this.sound ? UI.sound : UI.mute, () => { this.sound = !this.sound; store.set('sound', this.sound); setSound(this.sound); sfx('done'); this.home(); }, 'Sons')),
      h('button.more', { onclick: () => { sfx('tap'); ui.querySelector('.games').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }, `Les ${GAMES.length} jeux`, h('span', { html: UI.more }))), this.games()));
    if (this.greeted) setTimeout(() => this.fresh(), 700); this.greeted = true;
    if (since != null) for (const b of ui.querySelectorAll('.logo b')) for (const a of b.getAnimations()) a.startTime = since; // le logo de la page tombait déjà : il continue sa chute
    if (old) ui.querySelector('.home').scrollTop = old;
  }
  /** Tous les jeux, montrés et expliqués ; un toucher lance une manche d'essai contre des robots. */
  games() {
    const go = m => () => { sfx('tap'); buzz('tick'); this.named(() => this.create(true, m)); };
    const row = (m, i) => h('button.about', { id: 'j-' + (i ? m.id : m.fam.id), ariaLabel: 'Essayer ' + full(m), onclick: go(m) }, demo(m.id, 104, false, true), h('div', h('h3', m.label, worn(m.id)), h('p', how(m.id))), h('span.try', { html: UI.play }));
    const land = f => h('div.land', { id: 'j-' + f.id }, h('button.about', { ariaLabel: 'Essayer ' + f.name, onclick: go(f.at[0]) }, demo(f.id, 104, false, true), h('div', h('h3', f.name), h('p', how(f.id))), h('span.try', { html: UI.play })), f.at.length > 1 && h('div.kinds', f.at.map(m => h('button', { ariaLabel: 'Essayer ' + full(m), onclick: go(m) }, m.label, worn(m.id)))));
    const seek = f => { const e = ui.querySelector('#j-' + f.id); e.scrollIntoView({ block: 'center' }); e.classList.add('here'); setTimeout(() => e.classList.remove('here'), 1400); };
    const won = [0, 0, 0, 0]; for (const m of MODES) won[mine(m.id)]++;
    return h('section.games', btn('Chercher un jeu', () => this.look(seek), '.hunt', UI.find), won[1] + won[2] + won[3] > 0 && h('div.chest', { ariaLabel: 'Tes médailles' }, [3, 2, 1].map(k => h('span', medal(k, won[k] > 0), String(won[k])))), store.get('notes', []).length > 0 && btn('Les notes', () => { sfx('tap'); this.notes(); }, '.hunt', UI.star), CATS.flatMap(([id, name, say]) => [h('h2', name), h('p', say), h('div.list', GAMES.filter(f => f.cat === id).flatMap(f => f.at[0].arena ? land(f) : f.at.map(row)))]));
  }
  drawNear() {
    if (!this.near) return; const l = this.finder.list;
    this.near.replaceChildren(...(l.length ? l.map(g => h('button.game', { onclick: () => { sfx('tap'); buzz('click'); this.named(() => this.join(g.code)); } }, 'Partie ' + of(g.name), g.n && h('i', plural(g.n, 'joueur'))))
      : this.lan ? [] : [h('div', h('div.scan', h('u'), h('u'), h('u')), h('p', 'Les parties autour de toi s\'affichent ici.')),
        native && native.info.bt === false && btn('Chercher aussi en Bluetooth', () => native.cmd({ c: 'perm' }), '', UI.bt)].filter(Boolean)));
  }
  lobby() {
    if (this.screen !== 'lobby') this.sheetOff('keep'); this.game?.close(); this.game = null; const r = this.client.room; // au salon, une fenêtre ouverte le reste quand quelqu'un arrive
    if (!r) return; const H = this.host, me = this.client.id;
    // Qui propose quoi : une bulle sort de son badge, le jeu reste écrit dessous, et toucher le badge choisit ce jeu.
    const said = this.said ??= {}, now = performance.now(); for (const p of r.players) { const v = p.vote ?? null; if (v !== (said[p.id]?.m ?? null)) { said[p.id] = { m: v, t: now }; if (v && p.id !== me) { sfx('pop', { vol: .7 }); buzz('click'); } } }
    const show = m => { sfx('tap'); buzz('tick'); this.seek = true; if (H) return H.select((this.kind[m.fam.id] = m).id); const e = ui.querySelector(`.tile[data-g="${m.fam.id}"]`); if (e) { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.classList.add('here'); setTimeout(() => e.classList.remove('here'), 1400); } };
    const bubble = p => { const v = said[p.id], m = byId(v?.m); return m && now - v.t < 4000 && h('div.says', { style: `animation-delay:${Math.round(v.t - now)}ms`, onanimationend: e => e.currentTarget.remove() }, h('span', { html: icon(m.fam.id) }), m.fam.name); };
    const folk = r.players.map(p => h('button.chip' + (p.on ? '' : '.off') + (p.vote ? '.voted' : ''), { onclick: () => { const m = p.id !== me && byId(p.vote); if (m && (!H || cup || m !== sel)) show(m); else if (p.id === me) { sfx('tap'); this.askName(); } else if (H) this.player(p); } }, bubble(p), h('span', { style: `background:${colorOf(p.id)};color:${onColor(p.id)}` }, p.bot ? 'R' : p.wins ? String(p.wins) : (p.name[0] ?? '').toUpperCase()), h('div', h('b', p.name), h('small', !p.vote && !p.bot && p.id !== me && p.on ? { 'data-ping': p.id } : null, p.vote ? byId(p.vote)?.fam.name : p.bot ? ['Facile', 'Normal', 'Fort'][p.lv ?? 1] : p.id === me ? 'Toi' : !p.on ? 'Déconnecté' : p.rtt ? p.rtt + ' ms' : 'Hôte'))));
    if (H && r.players.length < 6) folk.push(h('button.chip.add', { onclick: () => { sfx('join', { vol: .6 }); buzz('tick'); H.addBot(); } }, h('span', { html: UI.plus, style: 'width:18px;height:18px;color:inherit' }), 'Robot'));
    const cup = r.cupN > 0, sel = byId(r.sel), pick = m => { this.kind[m.fam.id] = m; if (H) H.select(m.id); else { this.vote = m.id; this.client.send({ t: 'vote', m: m.id }); } }, marks = ok => h('em', r.players.filter(p => p.vote && ok(byId(p.vote))).map(p => h('u', { style: `background:${colorOf(p.id)}` })));
    const tile = f => h('button.tile' + (!cup && f === sel.fam ? '.on' : ''), { html: icon(f.id), 'data-g': f.id, onclick: () => { sfx('tap'); buzz('tick'); pick(f === sel.fam ? sel : this.kind[f.id] ?? f.at[0]); } }, h('div', f.name), marks(m => m.fam === f)), top = this.screen === 'lobby' ? ui.querySelector('.modes')?.scrollTop : this.top ?? 0;
    const fav = store.get('fav', []), fans = fav.map(id => GAMES.find(f => f.id === id)).filter(Boolean), shelves = r.cupIn ?? CATS.map(c => c[0]), last = store.get('played', []).map(id => GAMES.find(f => f.id === id)).filter(Boolean).slice(0, 4), shelf = (id, name, l) => l.length ? [h('h4', { id: 's-' + id }, name), ...l.map(tile)] : [], best = marks5().filter(e => e.avg >= 4 && !fav.includes(e.f.id)).slice(0, 8).map(e => e.f), trio = r.players.length === 3 ? THREE : [], tried = store.get('essais', []), neufs = FRESH.filter(f => !tried.includes(f.id) && !(f.at[0].min > r.players.length)).slice(0, 8);
    const tiles = [...!cup || shelves.includes('favoris') ? shelf('favoris', 'Préférés', fans) : [], ...cup ? [] : shelf('bons', 'Les mieux notés', best), ...cup ? [] : shelf('joues', 'Joués récemment', last), ...cup ? [] : shelf('neufs', 'Nouveaux', neufs), ...cup ? [] : shelf('trio', 'Faits pour trois', trio), ...CATS.flatMap(([id, name]) => !cup || shelves.includes(id) ? shelf(id, name, GAMES.filter(f => f.cat === id)) : [])];
    /** Le tirage de la coupe : chaque rayon s'y met ou s'en retire, il en reste toujours un. */
    const mix = id => { const now = H.cupIn ?? CATS.map(c => c[0]), l = now.includes(id) ? now.filter(i => i !== id) : [...now, id]; if (!l.length) { sfx('bad', { vol: .5 }); return; } sfx('tap'); buzz('tick'); store.set('cup', l); H.setCup(H.cupN, l, fav); };
    const cats = h('div.cats' + (cup ? '.mix' : ''), H && !cup && h('button', { onclick: () => { sfx('pick'); buzz('click'); const no = weak(), l = GAMES.filter(f => f !== sel.fam && !f.at[0].shy && !(f.at[0].min > r.players.length) && !no.includes(f.id)); pick(l[Math.random() * l.length | 0].at[0]); this.seek = true; } }, 'Au hasard'), !cup && h('button.seek', { html: UI.find, ariaLabel: 'Chercher un jeu', onclick: () => { sfx('tap'); this.look(f => { this.seek = true; pick(this.kind[f.id] ?? f.at[0]); }); } }), [...fans.length || cup && shelves.includes('favoris') ? [['favoris', 'Préférés']] : [], ...CATS].map(([id, name]) => h('button' + (cup && shelves.includes(id) ? '.on' : ''), { ariaPressed: cup ? String(shelves.includes(id)) : null, disabled: cup && !H, onclick: () => { if (cup) return mix(id); sfx('tap'); const m = ui.querySelector('.modes'); m.scrollTo({ top: m.querySelector('#s-' + id).offsetTop - 8, behavior: 'smooth' }); } }, name)));
    if (H) H.bof = weak(); const host = r.players.find(p => p.via === 'local'), solo = r.players.length < 2;
    const left = this.screen === 'lobby' ? ui.querySelector('.cats')?.scrollLeft : 0;
    this.show('lobby', h('main.screen.lobby',
      h('div.bar', ico(UI.back, () => this.leaveAsk(), 'Quitter'), r.solo ? h('h2', 'Contre les robots') : [h('span.code', r.code), h('span', { style: 'flex:1' }), h('button.btn', { style: 'min-height:46px;flex:none', onclick: () => { sfx('tap'); this.invite(); } }, h('span', { html: UI.qr, style: 'width:22px;height:22px' }), 'Inviter')]),
      h('div.folk', folk, this.debt()), cats, h('div.modes', { onscroll: e => { this.top = e.target.scrollTop; } }, tiles),
      !cup && sel.fam.at.length > 1 && h('div.kinds', sel.fam.at.map(m => h('button' + (m === sel ? '.on' : ''), { onclick: () => { sfx('tap'); buzz('tick'); pick(m); } }, m.label, marks(v => v === m)))),
      h('div.rule', cup ? `${r.cupN} jeux tirés au sort dans ${shelves.length > CATS.length - 1 && CATS.every(c => shelves.includes(c[0])) ? 'tous les rayons' : shelves.length > 1 ? 'ces rayons' : 'ce rayon'}, les points s'additionnent.` : [demo(sel.arena ? sel.fam.id : sel.id, 68), h('span', sel.rule + (sel.aim && r.players.length > 2 ? ' Touche la grille d\'un adversaire pour le viser.' : '') + (sel.min > r.players.length ? ' À trois ou plus.' : ''), store.get('best.' + sel.id) ? h('small', worn(sel.id), `Ton record : ${say(sel, store.get('best.' + sel.id))}` + (next(sel.id) ? ', ' + next(sel.id) : '')) : null), h('button.ico.heart' + (fav.includes(sel.fam.id) ? '.on' : '') + (this.beat ? '.beat' : ''), { html: UI.heart, ariaLabel: 'Préféré', ariaPressed: String(fav.includes(sel.fam.id)), onclick: () => { const on = fav.includes(sel.fam.id), l = on ? fav.filter(i => i !== sel.fam.id) : [sel.fam.id, ...fav]; store.set('fav', l); sfx(on ? 'tap' : 'pick'); buzz('click'); if (H) H.fav = l; const m = ui.querySelector('.modes'), y = m.scrollHeight - m.scrollTop; this.beat = !on; this.lobby(); this.beat = false; const n = ui.querySelector('.modes'); n.scrollTop = n.scrollHeight - y; } })]),
      H ? h('div.row', h('button.btn.cup' + (cup ? '.on' : ''), { onclick: () => { sfx('tap'); buzz('tick'); this.top = 0; const m = ui.querySelector('.modes'); if (m) m.scrollTop = 0; H.setCup({ 0: 3, 3: 5, 5: 8 }[r.cupN] ?? 0, store.get('cup', null)?.filter(i => i !== 'favoris' || fav.length) ?? null, fav); } }, h('span', { html: icon('coupe'), style: 'width:26px;height:26px' }), cup ? String(r.cupN) : 'Coupe'), btn(solo && !r.solo ? 'Jouer seul' : 'Jouer', () => { if (!cup && sel.min > r.players.length) { sfx('bad', { vol: .5 }); return this.toast(`Il faut être au moins ${['', '', 'deux', 'trois', 'quatre'][sel.min]} pour ce jeu.`); } H.play(); }, '.ink'))
        : h('div.wait', `${host?.name ?? 'L\'hôte'} choisit. Touche un jeu pour le proposer.`)));
    if (left) ui.querySelector('.cats').scrollLeft = left; if (top) ui.querySelector('.modes').scrollTop = top; const cur = ui.querySelector('.tile.on'), box = ui.querySelector('.modes'); if (cur && (this.seek || !top) && (cur.offsetTop < box.scrollTop || cur.offsetTop + cur.offsetHeight > box.scrollTop + box.clientHeight)) box.scrollTop = cur.offsetTop - box.clientHeight / 2; this.seek = false;
    const row = ui.querySelector('.lobby > .kinds'), k = row?.querySelector('.on'); if (k) row.scrollLeft = k.offsetLeft - (row.clientWidth - k.offsetWidth) / 2; // la façon choisie reste en vue, les autres glissent
  }
  /** Retrouver un jeu par son nom, sinon par ce qu'on y fait. Les réponses sont au-dessus du champ, le clavier ne les cache pas. */
  look(then) {
    const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), all = GAMES.map(f => ({ f, name: flat(f.name), text: flat([f.name, CATS.find(c => c[0] === f.cat)?.[1], ...f.at.map(m => m.label + ' ' + m.rule), how(f.id)].join(' ')) })), box = h('div.found');
    const some = GAMES.filter(f => !store.get('played', []).includes(f.id)).map(f => [Math.random(), f]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(e => e[1]), take = f => { sfx('pick'); buzz('click'); this.sheetOff(); then(f); };
    const list = () => { const w = flat(q.value).split(/[^a-z0-9]+/).filter(Boolean); return w.length ? all.map(o => ({ f: o.f, k: w.reduce((k, x) => k && (o.name.startsWith(x) ? k + 9 : o.name.includes(x) ? k + 4 : (' ' + o.text).includes(' ' + x) ? k + 1 : 0), 1) })).filter(o => o.k).sort((a, b) => b.k - a.k).slice(0, 8).map(o => o.f) : some; };
    const draw = () => { const l = list(); box.replaceChildren(...l.length ? l.map(f => h('button.tile', { html: icon(f.id), onclick: () => take(f) }, h('div', f.name))) : [h('p', 'Aucun jeu ne porte ce nom.')]); }, q = h('input.field', { placeholder: 'Chercher un jeu', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go', ariaLabel: 'Chercher un jeu', oninput: () => draw() });
    draw(); this.sheet(box, h('form', { noValidate: true, onsubmit: e => { e.preventDefault(); const l = list(); if (q.value.trim() && l.length) take(l[0]); } }, q)); setTimeout(() => q.focus(), 250);
  }
  player(p) {
    const H = this.host, x = H.players.find(q => q.id === p.id); if (!x) return;
    this.sheet(h('h2', p.name), p.bot && h('div.tabs', ['Facile', 'Normal', 'Fort'].map((s, i) => h('button' + ((x.lv ?? 1) === i ? '.on' : ''), { onclick: () => { x.lv = i; x.level = [.2, .55, .92][i]; H.sync(); this.player(p); } }, s))), btn('Retirer', () => { H.drop(p.id); this.sheetOff(); }, '.red'));
  }
  startGame(m) {
    this.sheetOff(); this.finder.stop(); this.game?.close(); this.show('game', null); this.game = new Game(this, m); this.awake(); ui.querySelector('.card')?.remove();
    const r = this.client.room, md = byId(m.mode), lead = m.at - this.client.now(); store.set('played', [md.fam.id, ...store.get('played', []).filter(i => i !== md.fam.id)].slice(0, 8)); if (FRESH.includes(md.fam)) store.set('essais', [...new Set([...store.get('essais', []), md.fam.id])]); if (lead < 600) return;
    const card = h('div.card', h('div', lead > 5000 ? h('span', demo(m.mode, 148, true)) : h('span', { html: icon(m.mode, md.fam.id) }), h('section', r?.cup && h('small' + (r.cup.gold ? '.gold' : ''), r.cup.tie ? 'Départage' : `${r.cup.exam ? 'Épreuve' : 'Jeu'} ${r.cup.i + 1} sur ${r.cup.n}` + (r.cup.gold ? ', points doublés' : '')), h('h2', md.name), md.label !== md.name && md.fam.at.length > 1 && h('h3', md.label), h('p', md.rule), r?.cup?.x2?.length > 0 && h('div.daring', r.cup.x2.map(i => h('em', { style: `background:${colorOf(i)};color:${onColor(i)}` }, (r.players.find(p => p.id === i)?.name ?? '?') + ' ×2')))))); ui.append(card); sfx('swish', { vol: .6 });
    setTimeout(() => { card.classList.add('bye'); setTimeout(() => card.remove(), 220); }, Math.max(0, lead - 3150));
  }
  /** Cinq étoiles pour un jeu fini : un toucher suffit, et on peut changer d'avis. */
  five(e, then) {
    const box = h('div.stars', { role: 'group', ariaLabel: 'Ta note' }), put = s => [...box.children].forEach((b, i) => { b.classList.toggle('on', i < s); b.style.setProperty('--w', i * 45 + 'ms'); b.ariaPressed = String(i + 1 === s); });
    for (let s = 1; s <= 5; s++) box.append(h('button', { html: UI.star, ariaLabel: plural(s, 'étoile'), onclick: () => { if (s !== e.s) { e.s = s; put(s); this.client?.send({ t: 'note', n: e.n, s }); } sfx('pick', { vol: .5 + s * .1 }); buzz('click'); then?.(); } }));
    if (e.s > 0) put(e.s); return box;
  }
  /** Le plus récent des jeux finis que je n'ai pas encore notés. */
  owed() { return this.due.find(e => !e.s); }
  /** Sous le classement : le jeu qui vient de finir, puis ceux que l'on n'a pas eu le temps de noter. */
  stars(e) {
    const box = h('div.note'), who = h('div.voters'); let wait;
    const draw = e => box.replaceChildren(h('p', 'Ta note pour ' + byId(e.m).name), this.five(e, () => { clearTimeout(wait); const o = this.owed(); if (o) wait = setTimeout(() => box.isConnected && draw(o), 1200); }), who); draw(e);
    // À plusieurs, un carré par joueur : plein quand il a noté
    this.voters = () => { const l = this.client?.room?.players.filter(p => p.on && !p.bot) ?? []; who.replaceChildren(...(l.length > 1 ? l.map(p => h('u' + (p.noted ? '.on' : ''), { style: `--c:${colorOf(p.id)}` })) : [])); }; this.voters(); return box;
  }
  /** Au salon : l'hôte a déjà enchaîné, la note reste à donner. */
  debt() {
    const e = this.owed(); if (!e) return null; const m = byId(e.m), box = h('div.owed'), next = () => { const n = this.debt(); n ? box.replaceWith(n) : box.remove(); }; let wait;
    box.append(h('span', { html: icon(m.id, m.fam.id) }), h('b', m.fam.name), this.five(e, () => { clearTimeout(wait); wait = setTimeout(next, 900); }), h('button.ico', { html: UI.x, ariaLabel: 'Ne pas noter', onclick: () => { sfx('tap'); e.s = -1; next(); } })); return box;
  }
  /** Toutes les notes gardées sur ce téléphone, du jeu préféré au moins aimé, et de quoi les envoyer. */
  notes() {
    const l = tally(), text = `Notes de Blocaille ${VERSION}, ${new Date().toLocaleDateString('fr-FR')}, ${plural(l.reduce((a, g) => a + g.l.length, 0), 'note')}\n` + l.map(g => `${mean(g.avg)} ${full(g.m)} [${g.m.id}] ${g.l.map(e => e.p + ' ' + e.s).join(', ')}`).join('\n');
    const by = g => { const o = new Map(); for (const e of g.l) o.set(e.p, [...o.get(e.p) ?? [], e.s]); return [...o].map(([p, s]) => p + ' ' + mean(s.reduce((a, b) => a + b) / s.length).replace(',0', '')).join(', '); };
    const send = async () => { sfx('tap'); if (native) return native.cmd({ c: 'share', text }); if (navigator.share) return navigator.share({ text }).catch(() => { }); try { await navigator.clipboard.writeText(text); this.toast('Notes copiées'); } catch { this.toast('Copie impossible sur ce navigateur'); } };
    this.sheet(h('h2', 'Les notes'), h('div.tally', l.map(g => h('div', h('span', { html: icon(g.m.id, g.m.fam.id) }), h('section', h('b', full(g.m)), h('small', by(g))), h('i', mean(g.avg)), h('em', { html: UI.star })))), btn('Envoyer les notes', send, '.ink', UI.share));
  }
  results(m) {
    if (this.screen === 'end' && this.last?.n === m.n) return; if (this.game && m.n !== undefined && this.game.start.n !== m.n) { this.game.close(); this.game = null; }
    const mode = m.m ?? this.game?.start.mode ?? this.client.room.sel;
    this.last = m; this.doubled = null; this.chosen = m.pick ? id => { m.pick.m = id; } : null; this.sheetOff(); const r = this.client.room, me = this.client.id, H = this.host, name = i => r.players.find(p => p.id === i)?.name ?? '?', cup = r.cup, fin = cup && m.last, exam = fin && m.apt;
    let l = m.rank; if (fin) { l = r.players.filter(p => p.on).map(p => ({ id: p.id, score: p.pts, place: 0 })).sort((a, b) => b.score - a.score); l.forEach((e, i) => { e.place = i && e.score === l[i - 1].score ? l[i - 1].place : i + 1; }); }
    const owe = m.rank.some(e => e.id === me) && { n: m.n, m: mode, s: 0 }; if (owe) this.due = [owe, ...this.due.filter(e => !e.s && e.m !== mode)].slice(0, 4);
    // Record personnel : seulement là où le score se compare d'une manche à l'autre
    const own = (exam ? l : m.rank).find(e => e.id === me), key = 'best.' + (exam ? r.sel : mode), was = store.get(key), better = own && (exam || !fin && this.game && md0(this.game.mode) && !cup?.exam) && own.score > (was ?? 0), had = mine(mode); if (better) store.set(key, own.score);
    const now = mine(mode), medals = own && !fin && !cup?.exam && SEUILS[mode] && (!cup || now > had) && h('div.medals', [1, 2, 3].map(k => { const e = medal(k, k <= now); if (k > had && k <= now) { e.classList.add('new'); e.style.animationDelay = 500 + (k - had) * 260 + 'ms'; } return e; }), next(mode) && h('small', next(mode))); for (let k = had + 1; medals && k <= now; k++) setTimeout(() => { sfx('done', { vol: .6, rate: .8 + k * .15 }); buzz('click'); }, 520 + (k - had) * 260);
    const shot = id => { const G = this.game; if (fin || !G?.mode.mini) return null; const m = id === me ? G.snapped : G.mini[id], s = 40, k = Math.min(3, devicePixelRatio || 1), cv = h('canvas.shot', { width: s * k, height: s * k }), c = cv.getContext('2d'); c.scale(k, k); try { G.grid(c, m, 0, 0, s, id); } catch { return null; } return cv; };
    const top = l.filter(e => e.place === 1), won = top.some(e => e.id === me), draw = top.length > 1 && l.length > 1; const md = byId(mode);
    const pts = n => n + (n > 1 ? ' pts' : ' pt'), line = (e, l, wait, img, ...more) => { const win = e.place === 1 && l.length > 1 && l[1].place > 1, on = `background:${colorOf(e.id)};color:${onColor(e.id)}`; return h('div' + (win ? '.win' : ''), { id: 'r' + e.id, style: `animation-delay:${wait}ms;` + (win ? on : '') }, h('span', { style: on }, String(e.place)), img, h('b', name(e.id)), ...more); };
    const title = l.length === 1 ? 'Terminé' : draw ? 'Égalité' : won ? (exam ? 'Tu finis en tête' : fin ? 'La coupe est pour toi' : 'Gagné') : `${name(top[0].id)} ` + (exam ? 'finit en tête' : 'gagne' + (fin ? ' la coupe' : ''));
    setTimeout(() => { sfx(won || l.length === 1 ? 'win' : 'lose'); buzz(won ? 'heavy' : 'click'); }, 250);
    const el = h('main.screen.end', h('div', fin && !exam && h('div', { html: icon('coupe'), style: 'width:110px;height:110px;margin:0 auto 14px' }), h('h1', title), (!fin || exam) && h('h3', exam ? ' ' : full(md)), medals),
      h('div.rank', l.map((e, i) => line(e, l, i * 90, shot(e.id), better && was && e.id === me && h('em', 'Record'), exam && e.score > 0 && h('small', APTS[best(exam[e.id])][3]), h('i', fin ? pts(e.score) : md.last ? '' : say(md, e.score)), cup && !fin && h('small' + (e.x2 ? '.x2' : ''), '+' + e.pts)))),
      cup && !fin && h('div.dots', Array.from({ length: cup.n }, (_, i) => h('u' + (i <= cup.i ? '.on' : '')))),
      exam && h('div.portrait'), owe && !exam && this.stars(owe),
      H ? h('div.stack', cup ? btn(fin ? 'Retour au salon' : cup.exam ? 'Épreuve suivante' : 'Jeu suivant', () => fin ? H.lobby() : H.next(), '.ink') : [btn('Rejouer', () => H.next(), '.ink'), h('div.row', btn('Autre jeu', () => H.lobby()), btn('Au hasard', () => H.surprise([...store.get('played', []), ...weak()])))]) : h('div.wait', cup && !fin ? 'La suite arrive' : 'À l\'hôte de choisir la suite'));
    if (exam) this.portrait(el, exam, name);
    this.show('end', el); if (won && !draw && l.length > 1) this.party(el, fin ? 64 : 26);
    // En coupe, le résultat du jeu laisse la place au total : chacun glisse à son rang
    if (cup && !fin) setTimeout(() => {
      if (this.screen !== 'end' || this.last !== m) return; const R = this.client.room.players, box = el.querySelector('.rank'), was = new Map([...box.children].map(e => [e.id, e.offsetTop])), left = cup.n - cup.i - 1;
      const t = m.rank.map(e => ({ id: e.id, got: e.pts, x2: e.x2, score: R.find(p => p.id === e.id)?.pts ?? 0 })).sort((a, b) => b.score - a.score); t.forEach((e, i) => { e.place = i && e.score === t[i - 1].score ? t[i - 1].place : i + 1; }); const lead = t.filter(e => e.place === 1);
      box.classList.add('still'); box.replaceChildren(...t.map(e => line(e, t, 0, null, h('i', pts(e.score)), h('small' + (e.x2 ? '.x2' : ''), '+' + e.got)))); el.querySelector('h1').textContent = lead.length > 1 ? 'Égalité' : name(lead[0].id) + ' en tête'; el.querySelector('h3').textContent = cup.tie ? 'Un jeu pour départager' : left > 1 ? `Encore ${left} ${cup.exam ? 'épreuves' : 'jeux'}` : cup.exam ? 'Encore une épreuve' : 'Encore un jeu'; sfx('swish', { vol: .5 }); if (m.pick) this.choice(el, m); if (m.x2) this.twice(el, m);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const e of box.children) e.animate([{ transform: `translateY(${(was.get(e.id) ?? e.offsetTop) - e.offsetTop}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3, 1.25, .4, 1)' });
    }, 2300);
  }

  /** En coupe : le dernier du classement choisit le jeu suivant parmi trois, les autres le voient choisir. */
  choice(el, m) {
    const p = m.pick, me = p.id === this.client.id, name = this.client.room.players.find(x => x.id === p.id)?.name ?? '?', say = h('p', me ? 'À toi de choisir la suite' : `${name} choisit la suite`); say.style.setProperty('--c', colorOf(p.id));
    const l = p.l.map((id, i) => { const g = byId(id); return h('button.tile', { html: icon(id, g.fam.id), disabled: !me, style: `animation-delay:${i * 80}ms`, onclick: () => { if (p.m) return; sfx('pick'); buzz('click'); this.client.send({ t: 'pick', n: m.n, m: id }); } }, h('div', g.fam.name)); }), box = h('div.choice' + (me ? '.mine' : ''), say, l);
    this.chosen = id => { p.m = id; l.forEach((e, i) => { e.disabled = true; e.classList.toggle('on', p.l[i] === id); }); box.classList.add('done'); if (!me) sfx('pop', { vol: .6 }); }; if (p.m) this.chosen(p.m); el.querySelector('.dots').before(box);
  }
  /** Une fois par coupe : doubler ses points au jeu suivant. Tout le monde voit qui a osé. */
  twice(el, m) {
    const me = this.client.id, b = h('button.twice', { onclick: () => { const on = !m.x2.on.includes(me); sfx(on ? 'done' : 'tap', { vol: .7 }); buzz(on ? 'heavy' : 'tick'); this.client.send({ t: 'twice', n: m.n, on }); } }, h('b', '×2'), h('span'));
    let seen = new Set(); const put = first => { const on = m.x2.on.includes(me), free = m.x2.free.includes(me); b.hidden = !on && !free; b.classList.toggle('on', on); b.ariaPressed = String(on); b.lastChild.textContent = on ? 'Prochain jeu doublé' : 'Doubler le prochain jeu';
      for (const e of el.querySelectorAll('.rank > div')) { const i = +e.id.slice(1), yes = m.x2.on.includes(i); e.querySelector('em.x2')?.remove(); if (yes) { const k = h('em.x2', '×2'); if (seen.has(i)) k.style.animation = 'none'; e.querySelector('b').after(k); if (!first && !seen.has(i) && i !== me) sfx('warn', { vol: .5 }); } } seen = new Set(m.x2.on); };
    this.doubled = () => { m.x2 = this.last.x2; put(); }; put(true); el.querySelector('.dots').before(b);
  }
  /** La fin du grand test : la figure de chacun, et toucher un nom montre la sienne. */
  portrait(el, exam, name) {
    const me = this.client.id, all = new Map([...el.querySelectorAll('.rank > div')].map(e => +e.id.slice(1)).filter(i => exam[i]).map(i => [i, exam[i]])), box = el.querySelector('.portrait');
    const put = i => { box.innerHTML = radar(all, i, colorOf); const l = all.get(i); el.querySelector('h3').textContent = Math.max(...l) ? (i === me ? 'Ton point fort : ' : `Point fort ${de(name(i))} : `) + APTS[best(l)][2] : 'Pas un point cette fois'; for (const e of el.querySelectorAll('.rank > div')) e.classList.toggle('seen', all.size > 1 && e.id === 'r' + i); };
    for (const i of all.keys()) { const e = el.querySelector('#r' + i); e.onclick = () => { sfx('tap'); buzz('tick'); put(i); }; } if (all.size) put(all.has(me) ? me : [...all.keys()][0]);
  }
  /** Pluie de formes pour le gagnant. */
  party(el, n) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const cols = ['--red', '--blue', '--yellow', '--teal', '--pink'];
    el.append(h('div.party', { ariaHidden: 'true' }, Array.from({ length: n }, (_, i) => h('u.f' + i % 3, { style: `left:${(i + Math.random()) / n * 100}%;width:${10 + Math.random() * 14}px;background:var(${cols[i % 5]});animation-delay:${(Math.random() * (n > 40 ? 1.6 : .5)).toFixed(2)}s;animation-duration:${(1.5 + Math.random() * 1.3).toFixed(2)}s;--x:${(Math.random() * 120 - 60) | 0}px;--a:${(Math.random() * 900 - 450) | 0}deg` }))));
  }

  // --- Fenêtres ---
  sheet(...kids) { this.sheetOff(); this.veil = h('div.veil', { onclick: e => { if (e.target === this.veil && !this.veil.fixed) this.sheetOff(); } }, h('div.sheet', kids)); ui.append(this.veil); this.hold(); }
  sheetOff(keep) { if (keep && this.veil?.keep) return; this.veil?.remove(); this.veil = null; this.refreshInvite = null; }
  toast(s) { ui.querySelector('.toast')?.remove(); const t = h('div.toast', { role: 'status' }, s); ui.append(t); setTimeout(() => t.remove(), 3200); }
  askName(then) {
    const see = () => { wipe.hidden = !f.value; }, f = h('input.field', { value: this.name, placeholder: 'Ton prénom', autocomplete: 'off', autocapitalize: 'words', spellcheck: false, enterKeyHint: 'done', ariaLabel: 'Prénom', oninput: () => see() }); // ni maxLength ni écoute des touches : certains claviers Android n'effacent plus
    const wipe = h('button.wipe', { type: 'button', html: UI.x, ariaLabel: 'Effacer', onpointerdown: e => e.preventDefault(), onclick: () => { sfx('tap'); f.value = ''; see(); f.focus(); } });
    const ok = () => { const v = f.value.trim().slice(0, 14).trim(); if (!v) return f.focus(); this.name = v; store.set('name', v); this.sheetOff(); if (this.screen === 'home') this.home(); if (this.client) { this.client.name = v; this.client.send({ t: 'name', name: v }); } then?.(); };
    const go = btn(this.name ? 'Valider' : 'Continuer', () => { }, '.ink'), no = this.name && btn('Annuler', () => this.sheetOff()); go.type = 'submit'; if (no) no.type = 'button'; see();
    this.sheet(h('h2', 'Comment tu t\'appelles ?'), h('form.stack', { noValidate: true, onsubmit: e => { e.preventDefault(); ok(); } }, h('div.naming', f, wipe), h('div.row', no, go))); setTimeout(() => { f.focus(); const n = f.value.length; f.setSelectionRange(n, n); }, 250);
  }
  askCode() {
    const f = h('input.field.code', { maxLength: 4, autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, inputMode: 'text', ariaLabel: 'Code', oninput: () => { f.value = f.value.toUpperCase().replace(/[^A-Z]/g, ''); if (f.value.length === 4) { const v = f.value; f.blur(); this.sheetOff(); this.join(v); } } });
    this.sheet(h('h2', 'Code de la partie'), f); setTimeout(() => f.focus(), 250);
  }
  invite() {
    const code = this.client.code, lan = () => (this.host && native?.info.lan) || []; let tab = lan().length && !navigator.onLine ? 1 : 0; const box = h('div.stack.invite', { style: 'gap:16px' });
    const draw = () => {
      const url = tab && lan().length ? lan()[0] : SITE + '#' + code, g = qr(url), n = g.length, cv = h('canvas', { width: n, height: n }), c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, n, n); c.fillStyle = '#16181D'; g.forEach((r, y) => r.forEach((v, x) => v && c.fillRect(x, y, 1, 1)));
      box.replaceChildren(...[lan().length && h('div.tabs', ['Avec Internet', 'Sans Internet'].map((s, i) => h('button' + (tab === i ? '.on' : ''), { onclick: () => { tab = i; sfx('tap'); draw(); } }, s))), h('div.qr', cv), tab ? h('p', { style: 'text-align:center' }, url.replace(/^http:\/\/|\/$/g, '')) : h('div.big', code),
        h('p', { style: 'text-align:center' }, tab ? 'Même Wi-Fi, ou partage de connexion de ce téléphone. À scanner avec l\'appareil photo.' : 'À scanner avec l\'appareil photo. Si le jeu est déjà ouvert à côté, la partie s\'y affiche toute seule.'),
        !tab && (navigator.share || native) && btn('Envoyer le lien', () => { const text = 'Rejoins ma partie de Blocaille : ' + SITE + '#' + code; native ? native.cmd({ c: 'share', text }) : navigator.share({ text }).catch(() => { }); }, '', UI.share), btn('Fermer', () => this.sheetOff())].filter(Boolean));
    };
    draw(); this.sheet(box); this.veil.keep = true; this.refreshInvite = draw;
  }
  install() {
    if (isAndroid) { this.sheet(h('h2', 'Installer sur Android'), h('p', 'Télécharge le fichier, ouvre-le, puis accepte l\'installation. L\'application ajoute le Bluetooth et le jeu sans Internet.'), btn('Télécharger', () => { location.href = REPO + '/releases/latest/download/Blocaille.apk'; }, '.ink', UI.down)); return; }
    this.sheet(h('h2', isIOS ? 'Installer sur l\'iPhone' : 'Installer sur un téléphone'), isIOS ? h('div.steps', h('div', { html: UI.share }, 'Dans Safari, touche Partager'), h('div', { html: UI.plus }, 'Puis « Sur l\'écran d\'accueil »'), h('div', { html: UI.phone }, 'Ouvre Blocaille depuis l\'écran d\'accueil')) : h('p', 'Ouvre ' + SITE.replace('https://', '') + ' sur ton téléphone.'), btn('Fermer', () => this.sheetOff()));
  }
  askQuit() { this.sheet(h('h2', this.host ? 'Arrêter la manche ?' : 'Quitter la partie ?'), this.host ? h('p', 'Tout le monde revient au salon.') : null, h('div.row', btn('Continuer', () => this.sheetOff()), btn(this.host ? 'Arrêter' : 'Quitter', () => { this.sheetOff(); this.host ? this.host.lobby() : this.quit(); }, '.red'))); }
  leaveAsk() { const alone = !this.client?.room || this.client.room.players.filter(p => !p.bot).length < 2; if (alone) return this.quit(); this.sheet(h('h2', this.host ? 'Fermer la partie ?' : 'Quitter la partie ?'), h('div.row', btn('Rester', () => this.sheetOff()), btn(this.host ? 'Fermer' : 'Quitter', () => this.quit(), '.red'))); }
  back() { if (this.veil && !this.veil.fixed) return this.sheetOff(); if (this.screen === 'game') return this.askQuit(); if (this.screen === 'lobby') return this.leaveAsk(); if (this.screen === 'end') return this.host ? this.host.lobby() : this.leaveAsk(); native?.cmd({ c: 'exit' }); }

  // --- Partie ---
  listen(c) {
    this.client = c; this.due = []; const on = (k, f) => c.on(k, v => { if (this.client === c) f(v); }); // un message en retard d'une partie quittée ne compte plus
    on('in', () => { ui.querySelector('.lost')?.remove(); });
    clearInterval(this.mark); if (!this.host) this.mark = setInterval(() => c === this.client && c.code && store.set('last', { code: c.code, t: Date.now() }), 4000);
    on('room', () => this.voters?.());
    on('room', r => { const n = r.players.filter(p => p.on).length; if (this.count !== undefined && n > this.count) { sfx('join', { vol: .8 }); buzz('click'); } else if (this.count !== undefined && n < this.count) sfx('leave', { vol: .5 }); this.count = n; if (r.phase !== 'lobby') { this.sig = null; return; } const sig = JSON.stringify([r.sel, r.cupN, r.cupIn, r.players.map(p => [p.id, p.name, p.on, p.wins, p.vote, p.lv])]); if (sig !== this.sig || this.screen !== 'lobby') { this.sig = sig; this.lobby(); } else for (const p of r.players) { const s = ui.querySelector(`[data-ping="${p.id}"]`); if (s && p.rtt) s.textContent = p.rtt + ' ms'; } });
    on('start', m => { if (this.game?.start.n === m.n) return; this.startGame(m); });
    on('end', m => { this.results(m); }); on('pick', m => { if (this.last?.n === m.n) this.chosen?.(m.m); }); on('twice', m => { if (this.last?.n === m.n) { this.last.x2 = m.x2; this.doubled?.(); } });
    on('cut', () => { ui.querySelector('.lost')?.remove(); const w = h('div.lost', 'Reconnexion'), name = c.room?.players.find(p => p.via === 'local')?.name; ui.append(w); this.finder.start(); setTimeout(() => { if (name) w.replaceChildren(h('p', 'On attend ' + name), h('small', 'La partie reprend dès son retour.'), btn('Quitter', () => this.quit(true))); }, 7000); }); on('back', () => { ui.querySelector('.lost')?.remove(); this.finder.stop(); });
    on('no', why => { this.quit(true); this.toast(WHY[why] ?? 'Partie terminée.'); });
  }
  /** Ouvre une partie. try_ : un jeu à essayer tout de suite, avec assez de robots. */
  create(solo = false, try_ = null, memo = null) {
    this.finder.stop(); unlock(); const H = this.host = new Host({ solo, memo }), [a, b] = pair(); this.count = undefined; H.on('note', keepNote); H.attach(a);
    const c = new Client({ pid: this.pid, name: this.name }); this.listen(c); c.use(b); if (solo) H.addBot(); if (try_) { if (try_.trio) H.addBot(); H.sel = try_.id; const off = c.on('room', () => { off(); setTimeout(() => this.host === H && H.play(), 60); }); }
    if (!solo) {
      const card = () => H.players.some(p => p.on) ? { name: this.name, n: H.players.filter(p => p.on).length } : null; let old = '';
      if (canWeb()) this.web = new WebHost(H.code, card, l => H.attach(l));
      if (native) { native.cmd({ c: 'host', code: H.code, name: this.name, n: 1 }); H.on('room', () => { if (this.host !== H) return; const n = H.players.filter(p => p.on).length, k = n + this.name; if (k !== old) { old = k; native.cmd({ c: 'host', code: H.code, name: this.name, n }); } }); }
      H.on('woke', gap => gap > 4000 && hub.kick()); clearInterval(this.memo); this.memo = setInterval(() => { if (this.host === H && H.players.some(p => !p.bot && p.via !== 'local')) store.set('hosted', { ...H.memo(), t: Date.now() }); }, 3000);
      if (!memo) { const off = c.on('room', () => { off(); setTimeout(() => this.client === c && this.screen === 'lobby' && this.invite(), 200); }); }
    }
    native?.cmd({ c: 'keep', on: true }); this.awake();
  }
  join(code) { const g = this.finder.g.get(code); return this.enter(() => reach(code, { ...(this.finder.g.get(code) ?? g)?.ways })); }
  async enter(open) {
    this.sheet(h('h2', 'Connexion'), h('div.scan', { style: 'margin:18px auto' }, h('u'), h('u'), h('u'))); const v = this.veil; v.fixed = true; unlock();
    try { const link = await open(); this.finder.stop(); this.count = undefined; const c = new Client({ pid: this.pid, name: this.name }); this.listen(c); c.use(link, open); native?.cmd({ c: 'keep', on: true }); this.awake(); setTimeout(() => { if (this.veil === v) this.sheetOff(); }, 1500); }
    catch (e) { this.sheetOff(); this.toast(WHY[e.message] ?? WHY.injoignable); if (this.screen === 'home') this.finder.start(); }
  }
  quit(silent) {
    clearInterval(this.mark); clearInterval(this.memo); store.set('last', null); store.set('hosted', null); this.drums(false); const c = this.client, H = this.host; this.client = null; this.host = null; if (c && !silent) c.leave(); this.web?.close(); this.web = null;
    if (H) { H.close(); native?.cmd({ c: 'unhost' }); } ui.querySelector('.lost')?.remove(); ui.querySelector('.card')?.remove(); native?.cmd({ c: 'keep', on: false }); this.wake?.release().catch(() => { }); this.wake = null; this.home();
  }
  /** Page cachée : le navigateur ralentit ses horloges à un battement par seconde, celle d'un fil à part non. L'hôte garde ainsi la cadence. */
  drums(on) {
    this.drum?.terminate(); this.drum = null; if (!on || !this.host || this.host.solo || !window.Worker) return;
    try { this.drum = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' }))); this.drum.onmessage = () => this.host?.tick(); } catch { }
  }
  async awake() { if (this.client && !native && navigator.wakeLock && !document.hidden) { try { this.wake = await navigator.wakeLock.request('screen'); } catch { } } }
}

const app = window.app = new App();
if (!native && 'serviceWorker' in navigator && location.protocol === 'https:') {
  // Une nouvelle version s'installe en arrière-plan ; elle prend la main dès que l'accueil est affiché.
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').then(r => { let seen = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - seen > 6e4) { seen = Date.now(); r.update().catch(() => { }); } }); }).catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && app.screen === 'home' && !app.veil) location.reload(); });
}
console.info('Blocaille', VERSION);
export { app };
