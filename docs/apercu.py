"""Refait l'image du README : python docs/apercu.py"""
import sys, threading, functools, http.server, io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parent.parent
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT / 'web'))); threading.Thread(target=srv.serve_forever, daemon=True).start(); shots = []
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=2, has_touch=True); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')")
    g = c.new_page(); g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_timeout(500); g.evaluate('app.create(true)'); g.wait_for_timeout(300); g.evaluate('app.host.addBot()'); g.wait_for_timeout(500)
    shot = lambda: shots.append(Image.open(io.BytesIO(g.screenshot())).convert('RGB')); shot()
    for i, ms in (('melee', 21000), ('peinture', 19000), ('patate', 8500)): g.evaluate("i=>{app.host.select(i);app.host.play()}", i); g.wait_for_timeout(ms); shot(); g.evaluate('app.host.lobby()'); g.wait_for_timeout(300)
    b.close()
w, h, m = 468, 960, 36; s = Image.new('RGB', (4 * w + 5 * m, h + 2 * m), '#16181D')
for i, x in enumerate(shots):
    k = Image.new('L', (w, h), 0); ImageDraw.Draw(k).rounded_rectangle((0, 0, w - 1, h - 1), 40, fill=255); s.paste(x.resize((w, h), Image.LANCZOS), (m + i * (w + m), m), k)
s.save(ROOT / 'docs/apercu.png', optimize=True)
