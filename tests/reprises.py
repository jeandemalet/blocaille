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
    # La manche finit pendant une coupure, puis quelqu'un arrive devant le classement, en partie simple et en coupe
    for cup in (0, 3):
        A.evaluate("k=>{app.sheetOff();app.host.select('soleil');if(k)app.host.setCup(k);app.host.play()}", cup); B.wait_for_function("app.game&&app.game.t()>.5", timeout=20000)
        B.evaluate("(()=>{const again=app.client.again; app.client.again=async()=>{await new Promise(r=>setTimeout(r,3500));app.client.again=again;return again()}; app.client.cut()})()"); A.evaluate("app.host.round.close(0)"); A.wait_for_function("app.screen==='end'", timeout=9000); A.evaluate("clearTimeout(app.host.auto)") # sinon la coupe passe à la suite pendant l'arrivée
        try: B.wait_for_function("app.screen==='end'", timeout=12000)
        except Exception: errors.append('resté dans la manche finie')
        n = B.evaluate("document.querySelectorAll('.screen').length"); B.evaluate("app.client.cut()"); B.wait_for_function("app.client?.state==='on'&&app.client.id>=0", timeout=25000); B.wait_for_timeout(300)
        if n != 1 or B.evaluate("app.screen") != 'end': errors.append('écran de fin perdu')
        C = phone('Eve'); C.wait_for_timeout(500); C.evaluate('c=>{app.join(c)}', A.evaluate('app.client.code'))
        try: C.wait_for_function("app.screen==='end'", timeout=15000); print('arrivée devant le classement :', C.evaluate("document.querySelector('.end').innerText.replace(/\\n/g,' ')"))
        except Exception: errors.append("arrivée devant le classement : rien à l'écran")
        A.evaluate("app.host.lobby()"); C.wait_for_function("app.screen==='lobby'", timeout=9000); C.evaluate("app.quit()"); A.wait_for_timeout(900)
    print(len(T), 'reprises, la plus longue', round(max(T or [0]), 1), 's, invités gardés par l\'hôte', A.evaluate('app.web.g.size'), 'joueurs', A.evaluate('app.host.players.length')); b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
