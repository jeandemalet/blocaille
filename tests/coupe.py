"""Une coupe de trois jeux : le classement final doit compter les points du dernier. Puis une coupe à égalité : un jeu de plus entre les premiers.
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
    g.on('pageerror', lambda e: errors.append(str(e.stack)[:400])); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_selector('.home'); g.evaluate("app.create(true)"); g.wait_for_timeout(400); g.evaluate("app.host.addBot();app.host.setCup(3);app.host.play()"); gold = g.evaluate("app.host.cup.gold")
    for k in range(3):
        g.wait_for_function("app.game&&app.game.t()>.3", timeout=20000); g.evaluate("(()=>{const r=app.host.round;r.ids.forEach((i,n)=>r.score[i]=10-n);r.close(0)})()"); g.wait_for_function("app.screen==='end'", timeout=9000); g.wait_for_timeout(300)
        if k < 2: g.evaluate("app.host.next()")
    due = g.evaluate("app.host.players.map(p=>p.pts+(p.pts>1?' pts':' pt')).sort((a,b)=>parseInt(a)-parseInt(b)).reverse()"); seen = g.evaluate("[...document.querySelectorAll('.end .rank i')].map(e=>e.textContent)")
    print('points', due, 'affichés', seen, 'compte double', gold)
    if gold not in (1, 2) or due[0] != '12 pts': errors.append('un jeu doit compter double, et jamais le premier')
    if due != seen: errors.append('le classement final ne dit pas les points')
    end = lambda f: (g.wait_for_function("app.game&&app.game.t()>.3", timeout=20000), g.evaluate("f=>{const r=app.host.round;r.stop();app.host.finished(r.ids.map((id,n)=>{const place=1+f.filter(x=>x>f[n]).length;return{id,score:f[n],place,pts:f.filter(x=>x<f[n]).length+(place===1&&f.length>2?1:0)}}).sort((a,b)=>a.place-b.place))}", f), g.wait_for_function("app.screen==='end'", timeout=9000), g.wait_for_timeout(2700))
    g.evaluate("app.host.lobby()"); g.wait_for_timeout(300); g.evaluate("app.host.setCup(3);app.host.play();app.host.cup.gold=-1"); told = lambda: g.evaluate("document.querySelector('.end').innerText.replace(/\\n+/g,' ')")
    for f in ([9, 5, 1], [5, 9, 1], [4, 4, 1]): end(f); print(told()); g.evaluate("app.host.phase==='end'&&app.host.next()")
    who = g.evaluate("app.host.round?.ids"); print('départage entre', who); end([3, 8]); print(told()); b.close()
    if who != [0, 1]: errors.append('pas de départage')
print('ERREURS', errors); sys.exit(1 if errors else 0)
