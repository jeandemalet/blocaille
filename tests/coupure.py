"""Un lien qui se tait en pleine manche, puis casse : après la reprise, les deux écrans doivent dire la même chose.
   python tests/coupure.py [mode…]"""
import sys, threading, functools, http.server, random, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; errors = []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://localhost:{srv.server_port}/'
# Ce qui doit être identique chez tous : le terrain commun, les scores, les éliminés.
SEEN = """()=>{const g=app.game,v=g.view,o={s:g.scores,o:[...g.outs].sort()},L=v.L?.a??v.land?.a; if(L)o.terrain=[...L].join(''); if(v.food)o.repas=[...v.food.keys()].sort((a,b)=>a-b).join(' '); if(Array.isArray(v.L))o.ville=v.L.filter(e=>e.t).map(e=>e.i).join(' ');
 if(v.b?.a&&g.mode.id==='melee')o.grille=[...v.b.a].join(''); if(v.own)o.cases=JSON.stringify([...v.own]); if(v.cells&&!v.b)o.cases=JSON.stringify(v.cells); if(v.open?.[Symbol.iterator])o.ouvertes=JSON.stringify([...v.open]); return o}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    def phone(name):
        c = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True); c.add_init_script(f"localStorage.setItem('blocaille.name','\"{name}\"')"); g = c.new_page(); g.on('pageerror', lambda e: errors.append(name + ' ' + str(e.stack)[:500])); g.goto(url); return g
    A = phone('Ada'); A.wait_for_function("typeof app!=='undefined'",timeout=30000); A.evaluate('app.create()'); A.wait_for_timeout(900); B = phone('Bob'); B.wait_for_function("typeof app!=='undefined'",timeout=30000); B.evaluate('c=>{app.join(c)}', A.evaluate('app.client.code')); B.wait_for_function("app.screen==='lobby'", timeout=25000); A.evaluate('app.sheetOff();app.host.addBot()')
    for m in sys.argv[1:] or ['melee', 'pioche', 'territoire', 'serpents', 'trou', 'demineur', 'dix-cible', 'remparts', 'cascade']:
        A.evaluate("m=>{app.host.select(m);app.host.play()}", m); B.wait_for_function("app.game&&app.game.t()>1.5", timeout=20000)
        def play(g, n):
            for _ in range(n): x, y = random.uniform(50, 340), random.uniform(620, 760); g.mouse.move(x, y); g.mouse.down(); g.mouse.move(random.uniform(50, 340), random.uniform(260, 560), steps=4); g.mouse.up(); g.wait_for_timeout(60)
        play(B, 3); B.evaluate("(()=>{const l=app.client.link; l.send=()=>{}; l.onmsg=()=>{}})()"); play(B, 9); B.wait_for_timeout(1200); B.evaluate("window.t0=performance.now();app.client.cut()"); B.wait_for_function("app.client.state==='on'&&app.client.id>=0", timeout=40000); d = B.evaluate('(performance.now()-t0)/1000'); B.wait_for_timeout(1500)
        if A.evaluate("app.screen==='end'"): # manche finie pendant la coupure : le classement doit être là
            ok = B.evaluate("app.screen==='end'"); print(m, f'repris en {d:.1f} s', 'fin de manche vue' if ok else 'resté dans la manche finie', flush=True)
            if not ok: errors.append(f'{m} resté dans la manche finie')
            A.evaluate('app.host.lobby()'); A.wait_for_timeout(500); continue
        A.evaluate("app.host.round?.close(0)"); A.wait_for_timeout(250); a, c = A.evaluate(SEEN), B.evaluate(SEEN); bad = [k for k in a if json.dumps(a[k], sort_keys=True) != json.dumps(c.get(k), sort_keys=True)]
        print(m, f'repris en {d:.1f} s', 'écart sur ' + ', '.join(bad) if bad else 'identique : ' + ', '.join(a), a['s'], flush=True)
        for k in bad: errors.append(f'{m} {k} : {str(a[k])[:160]} contre {str(c.get(k))[:160]}')
        A.wait_for_timeout(1500); A.evaluate('app.host.lobby()'); A.wait_for_timeout(500)
    b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
