"""Trente coupures de suite dans la même partie : l'hôte doit toujours reconnaître l'invité.
   python tests/reprises.py [nombre]"""
import sys, threading, functools, http.server, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; N = int(sys.argv[1]) if len(sys.argv) > 1 else 30; errors = []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_port}/'
with sync_playwright() as p:
    b = p.chromium.launch()
    def phone(name):
        c = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, service_workers='block'); c.add_init_script(f"localStorage.setItem('blocaille.name','\"{name}\"')"); g = c.new_page(); g.on('pageerror', lambda e: errors.append(name + ' ' + str(e.stack)[:500])); g.goto(url); return g
    A = phone('Ada'); A.wait_for_timeout(500); A.evaluate('app.create()'); A.wait_for_timeout(1500); B = phone('Bob'); B.wait_for_timeout(500); B.evaluate('c=>{app.join(c)}', A.evaluate('app.client.code')); B.wait_for_function("app.client?.state==='on'&&app.client.id>=0", timeout=25000); T = []
    for i in range(N):
        t = time.time(); B.evaluate('(app.client.id=-1,app.client.cut())')
        try: B.wait_for_function("app.client?.state==='on'&&app.client.id>=0", timeout=25000); T.append(time.time() - t)
        except Exception: errors.append(f'reprise {i + 1} manquée'); break
        B.wait_for_timeout(100)
    print(len(T), 'reprises, la plus longue', round(max(T or [0]), 1), 's, invités gardés par l\'hôte', A.evaluate('app.web.g.size'), 'joueurs', A.evaluate('app.host.players.length')); b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
