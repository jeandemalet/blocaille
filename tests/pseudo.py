"""Le pseudo se tape, se change sur l'accueil et dans le salon, au doigt comme au clavier.
   python tests/pseudo.py"""
import threading, functools, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(Path(__file__).resolve().parent.parent / 'web'))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch()
    for touch in (True, False):
        c = b.new_context(viewport={'width': 390, 'height': 760}, has_touch=True, is_mobile=touch); g = c.new_page(); g.set_default_timeout(20000); g.on('pageerror', lambda e: print('ERREUR', str(e.stack)[:300])); g.goto(f'http://localhost:{srv.server_port}/'); g.locator('.sheet input').wait_for(); g.wait_for_timeout(600)
        g.keyboard.type('Jean de Malet'); g.get_by_text('Continuer').tap(); g.wait_for_timeout(300); print('première fois', g.evaluate('app.name'))
        g.locator('.me').tap(); g.wait_for_timeout(500); g.keyboard.type('Zoé'); g.keyboard.press('Enter'); g.wait_for_timeout(300); print('accueil', g.evaluate('app.name'), '|', g.locator('.me').inner_text())
        g.locator('.me').tap(); g.wait_for_timeout(500); g.keyboard.press('End'); g.keyboard.press('Backspace'); g.keyboard.type('a'); g.get_by_role('button', name='Valider', exact=True).tap(); g.wait_for_timeout(300); print('retouche', g.evaluate('app.name'))
        g.get_by_text('Créer une partie', exact=True).tap(); g.wait_for_timeout(900); g.evaluate('app.sheetOff()'); g.locator('.chip').first.tap(); g.wait_for_timeout(500); g.keyboard.type('Léo'); g.get_by_role('button', name='Valider', exact=True).tap(); g.wait_for_timeout(400); print('salon', g.locator('.chip').first.inner_text().replace('\n', ' '), g.evaluate('app.host.players[0].name'), g.evaluate("localStorage['blocaille.name']")); c.close()
    b.close()
