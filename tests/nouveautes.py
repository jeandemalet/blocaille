"""Le pop-up des nouveautés : versions sautées, installation neuve, version d'avant inconnue, second lancement, partie en cours, hors connexion.
   python tests/nouveautes.py [dossier des images]"""
import functools, http.server, json, re, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
WEB = Path(__file__).resolve().parent.parent / 'web'; OUT = sys.argv[1] if len(sys.argv) > 1 else None
V = re.search(r"VERSION = '(.+?)'", (WEB / 'js/version.js').read_text(encoding='utf-8'))[1]; ALL = [e['version'] for e in json.loads((WEB / 'data/nouveautes.json').read_text(encoding='utf-8'))]; I = ALL.index(V)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(WEB))); threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = f'http://localhost:{srv.server_port}/'; bad = []
def ok(name, v): print('bon ' if v else 'FAUX', name); v or bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch()
    def ouvre(vu, name='Zoé', dark=False, size=(390, 760)):
        c = b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True, color_scheme='dark' if dark else 'light'); g = c.new_page(); g.set_default_timeout(30000); g.on('pageerror', lambda e: bad.append(str(e)))
        g.route('**/pose', lambda r: r.fulfill(body='<p>', content_type='text/html')); g.goto(URL + 'pose'); g.unroute('**/pose')
        g.evaluate('([n, v]) => { if (n) localStorage["blocaille.name"] = JSON.stringify(n); if (v) localStorage["blocaille.vu"] = JSON.stringify(v); }', [name, vu]); g.goto(URL); g.wait_for_function('globalThis.app?.screen === "home"'); g.wait_for_timeout(3000); return c, g
    vue = lambda g: g.locator('.news').count() == 1
    def pic(g, n): OUT and g.screenshot(path=f'{OUT}/{n}.png')
    c, g = ouvre(ALL[I + 1]); ok('une version', vue(g) and f'{ALL[I + 1]} → {V}' in g.locator('.sheet').inner_text()); pic(g, 'une')
    g.get_by_role('button', name='Fermer', exact=True).tap(); g.reload(); g.wait_for_timeout(3500); ok('second lancement : rien', not vue(g))
    g.locator('[aria-label="Nouveautés"], [title="Nouveautés"]').first.tap(); g.wait_for_timeout(500); ok('rouvert depuis l\'accueil', vue(g)); c.close()
    c, g = ouvre('1.4.0', dark=True); n = g.locator('.news li').count(); ok(f'versions sautées : {n} lignes', vue(g) and 3 < n <= 8); pic(g, 'sautees'); ok('ligne annulée absente', 'personnages' not in g.locator('.news').inner_text() and 'style d’avant' not in g.locator('.news').inner_text())
    g.get_by_role('button', name='Tout voir').tap(); g.wait_for_timeout(300); ok('tout voir', g.locator('.news h3').count() > 20); pic(g, 'tout'); c.close()
    c, g = ouvre('1.30.0', size=(760, 360)); ok('en largeur', vue(g) and g.get_by_role('button', name='Fermer', exact=True).bounding_box()['y'] < 330); pic(g, 'large'); c.close()
    c, g = ouvre(None); ok('version d\'avant inconnue', vue(g) and 'Version ' + V in g.locator('.sheet').inner_text()); c.close()
    c, g = ouvre(None, name=None); ok('installation neuve : rien', not vue(g) and g.evaluate('JSON.parse(localStorage["blocaille.vu"])') == V); c.close()
    c, g = ouvre(ALL[I + 1]); g.evaluate('localStorage["blocaille.vu"] = JSON.stringify("1.30.0")'); g.evaluate('app.sheetOff()'); g.evaluate('app.create(true)'); g.wait_for_timeout(2500); ok('au salon : rien', not vue(g)); g.evaluate('app.quit()'); g.wait_for_timeout(2500); ok('de retour à l\'accueil', vue(g)); c.close()
    c, g = ouvre(V); g.evaluate('navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => 1)'); g.wait_for_timeout(1500); g.reload(); g.wait_for_timeout(1500); g.evaluate('localStorage["blocaille.vu"] = JSON.stringify("1.30.0")'); c.set_offline(True); g.reload(); g.wait_for_timeout(9000); ok('hors connexion', vue(g)); c.close(); b.close()
print('ERREURS', bad)
