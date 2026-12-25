"""Planches de contrôle : tous les modes à une taille, un thème et un nombre de robots donnés.
   python tests/ecrans.py <dossier> <largeur> <hauteur> <light|dark> <robots>"""
import sys, threading, functools, http.server, math
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
out, W, H, theme, n = Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], int(sys.argv[5]); ROOT = Path(__file__).resolve().parent.parent / 'web'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start(); errors = []; shots = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, color_scheme=theme); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')")
    g = c.new_page(); g.on('pageerror', lambda e: errors.append(str(e.stack)[:400])); g.goto(f'http://localhost:{srv.server_port}/')
    def shot(): shots.append(Image.open(__import__('io').BytesIO(g.screenshot())).convert('RGB'))
    g.wait_for_timeout(600); shot(); g.evaluate('app.create(true)'); g.wait_for_timeout(500)
    for _ in range(n - 1): g.evaluate('app.host.addBot()')
    g.wait_for_timeout(400); shot(); ids = g.evaluate("import('./js/modes/index.js').then(m=>m.MODES.filter(x=>!x.series).map(x=>x.id))")
    for i in ids: g.evaluate("i=>{app.host.select(i);app.host.play()}", i); g.wait_for_timeout(11000); shot(); g.evaluate('app.host.round?.close(0)'); g.wait_for_timeout(300); i == ids[0] and (g.wait_for_timeout(2500), shot()); g.evaluate('app.host.lobby()'); g.wait_for_timeout(200)
    b.close()
k = 300 / W; w, h = 300, int(H * k); per = 7; s = Image.new('RGB', (per * (w + 8), math.ceil(len(shots) / per) * (h + 8)), '#8a8a8a')
for j, x in enumerate(shots): s.paste(x.resize((w, h)), (j % per * (w + 8), j // per * (h + 8)))
s.save(out / f'ecrans-{W}x{H}-{theme}-{n}.png'); print(len(shots), 'écrans, erreurs', errors); sys.exit(1 if errors else 0)
