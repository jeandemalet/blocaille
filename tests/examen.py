"""Le petit test, puis le grand : cinq aptitudes tirées, chaque épreuve sur 100, et le portrait à la fin.
   python tests/examen.py [dossier des images]"""
import sys, threading, functools, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; errors = []; out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')"); g = c.new_page()
    shot = lambda n: out and g.screenshot(path=str(out / f'ex_{n}.png'))
    g.on('pageerror', lambda e: errors.append(str(e.stack)[:400])); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_selector('.home'); g.evaluate("app.create(true)"); g.wait_for_timeout(400); g.evaluate("app.host.addBot();app.host.addBot()")
    for sel, n in (('petittest', 5), ('grandtest', 10)):
        g.evaluate("s=>{app.seek=true;app.host.select(s)}", sel); g.wait_for_timeout(500); shot(sel + '_salon'); g.evaluate("app.host.play()"); l = g.evaluate("app.host.cup.modes"); a = g.evaluate("import('./js/modes/index.js').then(m=>app.host.cup.modes.map(i=>m.byId(i).apt))"); print(sel, l)
        if len(l) != n or len(set(l)) != n or any(a.count(x) != n // 5 for x in set(a)) or len(set(a)) != 5: errors.append('tirage')
        for k in range(n):
            g.wait_for_function("k=>app.host.cup.i===k&&app.game&&app.game.start.mode===app.host.cup.modes[k]", arg=k, timeout=20000)
            if k == 0: g.wait_for_timeout(900); shot(sel + '_carte')
            g.wait_for_function("app.game.t()>.2", timeout=20000); s = g.evaluate("app.game.secs"); errors += [] if s in (45, 60) else [f'durée {s}']
            g.evaluate("k=>import('./js/modes/index.js').then(m=>{const r=app.host.round,M=m.byId(r.mode.id),par=typeof M.par==='function'?M.par(r.seed,r.secs):M.par;r.ids.forEach((i,n)=>{const v=Math.round(par*[.9,1.1,.75,.6][n]*(((k*7+n*3)%5)/8+.45));r.score[i]=v;if(i===app.client.id)app.game.score(v)});r.bots.clear();r.close(0)})", k); g.wait_for_function("app.screen==='end'", timeout=9000)
            if k == 1: g.wait_for_timeout(700); shot(sel + '_entre'); g.wait_for_timeout(2600); shot(sel + '_total')
            if k < n - 1: g.evaluate("app.host.next()")
        g.wait_for_timeout(1500); shot(sel + '_fin'); due = g.evaluate("app.host.players.map(p=>p.pts).sort((a,b)=>b-a)"); seen = g.evaluate("[...document.querySelectorAll('.end .rank i')].map(e=>parseInt(e.textContent))"); print('points', due, 'affichés', seen, g.evaluate("document.querySelector('.end h3').textContent"), g.evaluate("app.host.end.apt"))
        if due != seen: errors.append('points')
        if max(due) > 100 * n or not g.evaluate("document.querySelectorAll('.portrait polygon').length>=6"): errors.append('portrait')
        g.click('#r1'); g.wait_for_timeout(900); shot(sel + '_autre'); print(g.evaluate("document.querySelector('.end h3').textContent"))
        g.set_viewport_size({'width': 844, 'height': 390}); g.wait_for_timeout(900); shot(sel + '_couche'); g.set_viewport_size({'width': 390, 'height': 844}); g.evaluate("app.host.next()"); g.wait_for_function("app.screen==='lobby'", timeout=5000)
    b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
