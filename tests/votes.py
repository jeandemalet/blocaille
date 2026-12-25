"""Un invité propose un jeu : la bulle sort de son badge, et toucher le badge choisit ce jeu.
   python tests/votes.py [dossier des captures]"""
import sys, threading, functools, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else None; errors = []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
def ok(what, v): print('bon ' if v else 'RATÉ', what); v or errors.append(what)
with sync_playwright() as p:
    for W, H, dark in ((390, 844, 0), (320, 568, 1), (568, 320, 0)):
        b = p.chromium.launch(); c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, service_workers='block', color_scheme='dark' if dark else 'light'); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')"); g = c.new_page(); g.on('pageerror', lambda e: errors.append(str(e.stack)[:400])); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_selector('.home')
        g.evaluate('app.create()'); g.wait_for_selector('.lobby'); g.wait_for_timeout(500)
        try: g.evaluate("""async()=>{app.sheetOff();const {pair}=await import('/js/net/links.js'),{PROTO}=await import('/js/version.js'); window.T=['Bob','Eve','Zoé'].map(n=>{const [a,z]=pair();z.kind='test';app.host.attach(z);a.onmsg=()=>{};a.send(JSON.stringify({t:'hi',p:PROTO,pid:n,name:n}));setInterval(()=>a.send(JSON.stringify({t:'pi',a:0})),1000);return a})}""")
        except Exception: pass  # Playwright prend parfois l'étape d'historique du salon pour un changement de page
        g.wait_for_timeout(500)
        g.evaluate("T[0].send(JSON.stringify({t:'vote',m:'toupies'}));T[1].send(JSON.stringify({t:'vote',m:'serpents-turbo'}))"); g.wait_for_timeout(700)
        ok(f'{W}x{H} deux bulles', g.locator('.says').count() == 2); box = g.evaluate("[...document.querySelectorAll('.says')].map(e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right]})"); ok('elles tiennent à l\'écran', all(a >= 0 and y >= 0 and z <= W for a, y, z in box))
        if OUT: g.screenshot(path=str(OUT / f'vote-{W}.png'))
        g.locator('.chip', has_text='Eve').click(); g.wait_for_timeout(500); ok('toucher Eve choisit son jeu', g.evaluate("app.host.sel") == 'serpents-turbo')
        ok('le jeu choisi est à l\'écran', g.evaluate("(()=>{const t=document.querySelector('.tile.on').getBoundingClientRect(),m=document.querySelector('.modes').getBoundingClientRect();return t.top>=m.top-2&&t.bottom<=m.bottom+2})()"))
        if OUT: g.screenshot(path=str(OUT / f'vote-{W}b.png'))
        g.locator('.chip', has_text='Eve').click(); g.wait_for_timeout(400); ok('la toucher encore ouvre sa fiche', g.locator('text=Retirer').count() == 1); g.evaluate('app.sheetOff()'); g.wait_for_timeout(3400); ok('la bulle s\'en va, le jeu reste écrit', g.locator('.says').count() == 0 and 'Toupies' in g.locator('.chip', has_text='Bob').inner_text()); b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
