"""L'hôte s'absente : page gelée une minute, puis page fermée et rouverte. Les invités doivent revenir seuls, avec leurs victoires.
   python tests/absence.py [secondes] [dossier des captures]"""
import sys, threading, functools, http.server, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; NAP = int(sys.argv[1]) if len(sys.argv) > 1 else 60; OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else None; errors = []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_port}/'
def ok(what, v): print('bon ' if v else 'RATÉ', what, flush=True); v or errors.append(what)
with sync_playwright() as p:
    a, b = p.chromium.launch(), p.chromium.launch()
    def phone(br, name):
        c = br.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, service_workers='block'); c.add_init_script(f"location.protocol==='about:'||localStorage.getItem('blocaille.name')||localStorage.setItem('blocaille.name','\"{name}\"')"); g = c.new_page(); g.on('pageerror', lambda e: errors.append(name + ' ' + str(e.stack)[:500])); g.goto(url); g.wait_for_selector('.home'); return g
    ON = "app.client?.state==='on'&&app.client.id>=0"
    A = phone(a, 'Ada'); A.evaluate('app.create()'); A.wait_for_timeout(1500); code = A.evaluate('app.host.code'); B = phone(b, 'Bob'); B.evaluate('c=>{app.join(c)}', code); B.wait_for_function(ON, timeout=25000); B.wait_for_timeout(500)
    A.evaluate("app.host.players.find(p=>p.name==='Bob').wins=3;app.host.sync()")
    for where in ('au salon', 'en pleine manche'):
        if where != 'au salon': A.evaluate("app.sheetOff();app.host.select('trou');app.host.play()"); B.wait_for_function('app.game&&app.game.t()>1', timeout=20000)
        me = B.evaluate('app.client.id'); A.evaluate('n=>{setTimeout(()=>{const e=performance.now()+n*1000;while(performance.now()<e);},50)}', NAP); t = time.time(); B.wait_for_timeout(16000)
        if OUT: B.screenshot(path=str(OUT / 'absence.png'))
        ok(f'{where} : Bob attend au lieu de sortir', B.evaluate("app.client?.state==='cut'&&!!document.querySelector('.lost')")); B.wait_for_timeout(max(0, NAP - 16) * 1000); t = time.time()
        try: B.wait_for_function(ON, timeout=40000); ok(f'{where} : revenu {time.time() - t:.1f} s après l\'hôte, absent {NAP} s', True)
        except Exception: ok(f'{where} : jamais revenu', False)
        B.wait_for_timeout(1500); ok('même place, mêmes victoires', B.evaluate('app.client.id') == me and A.evaluate("app.host.players.filter(p=>p.name==='Bob'&&p.on&&p.wins>=3).length") == 1)
        A.evaluate('app.host.lobby()'); B.wait_for_function("app.screen==='lobby'", timeout=9000)
    A.wait_for_timeout(3500); A.goto('about:blank'); B.wait_for_timeout(9000); A.goto(url); A.wait_for_function("app.host&&app.screen==='lobby'", timeout=9000); ok('page rouverte : la partie revient sous le même code', A.evaluate('app.host.code') == code); t = time.time()
    try: B.wait_for_function(ON + "&&app.screen==='lobby'", timeout=40000); ok(f'Bob est revenu en {time.time() - t:.1f} s', True)
    except Exception: ok('Bob n\'est pas revenu', False)
    B.wait_for_timeout(800); ok('ses victoires aussi', A.evaluate("app.host.players.find(p=>p.name==='Bob')?.wins") >= 3)
    A.evaluate("app.sheetOff();app.host.select('trou');app.host.play()")
    try: B.wait_for_function('app.game&&app.game.t()>1', timeout=15000); ok('une nouvelle manche démarre chez les deux', True)
    except Exception: ok('la nouvelle manche ne démarre pas chez Bob', False)
    A.evaluate('app.quit()'); B.wait_for_function("app.screen==='home'", timeout=9000); A.reload(); A.wait_for_timeout(1200); ok('partie fermée exprès : elle ne rouvre pas', A.evaluate('!app.host')); a.close(); b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
