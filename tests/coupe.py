"""Une coupe de trois jeux : le classement final doit compter les points du dernier.
   python tests/coupe.py"""
import sys, threading, functools, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; errors = []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 760}, service_workers='block'); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')"); g = c.new_page()
    g.on('pageerror', lambda e: errors.append(str(e.stack)[:400])); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_selector('.home'); g.evaluate("app.create(true)"); g.wait_for_timeout(400); g.evaluate("app.host.addBot();app.host.setCup(3);app.host.play()")
    for k in range(3):
        g.wait_for_function("app.game&&app.game.t()>.3", timeout=20000); g.evaluate("(()=>{const r=app.host.round;r.ids.forEach((i,n)=>r.score[i]=10-n);r.close(0)})()"); g.wait_for_function("app.screen==='end'", timeout=9000); g.wait_for_timeout(300)
        if k < 2: g.evaluate("app.host.next()")
    due = g.evaluate("app.host.players.map(p=>p.pts+' pts').sort().reverse()"); seen = g.evaluate("[...document.querySelectorAll('.end .rank i')].map(e=>e.textContent)")
    print('points', due, 'affichés', seen); b.close()
    if due != seen: errors.append('le classement final ne dit pas les points')
print('ERREURS', errors); sys.exit(1 if errors else 0)
