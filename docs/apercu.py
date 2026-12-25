"""Refait l'image du README : python docs/apercu.py"""
import sys, threading, functools, http.server, io, math
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parent.parent
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128; srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT / 'web'))); threading.Thread(target=srv.serve_forever, daemon=True).start(); shots = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); c = b.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=2, has_touch=True); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')")
    g = c.new_page(); g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_timeout(500); g.evaluate('app.create(true)'); g.wait_for_timeout(300); g.evaluate('app.host.addBot(); app.host.addBot()'); g.wait_for_timeout(500)
    shot = lambda: shots.append(Image.open(io.BytesIO(g.screenshot())).convert('RGB')); shot()
    # Un robot invisible joue à la place d'Ada : le pouce suit sa route.
    for i, goal in (('serpents', 34), ('territoire', 9), ('trou', 150)):
        g.evaluate("""async i=>{const {byId}=await import('./js/modes/index.js'),{rng}=await import('./js/core/util.js'),H=app.host,all=H.all,seen=[]; H.select(i); H.all=(o,b)=>{o.t==='g'&&seen.push(o);all.call(H,o,b)}; H.play(); const r=H.round,s=r.s,id=app.client.id; H.all=all; window.route=null;
          r.bots.set('guide',byId(i).bot({id,level:.92,seed:r.seed,rng:rng(7),secs:r.secs,ids:r.ids,now:s.now,at:r.at,t:s.t,foes:()=>s.alive().filter(x=>x!==id),live:()=>!r.over,send:d=>{if(d.p)window.route=d.p},to(){},cast(){},score(){},out(){},snap(){}})); for(const o of seen)r.bots.get('guide').on(o.f,o.d)}""", i)
        g.wait_for_timeout(3400); g.mouse.move(195, 600); g.mouse.down()
        for k in range(1200):  # une seule manche
            v = g.evaluate("(()=>{const G=app.game;if(!G||G.over)return null;const m=G.view.S[app.client.id],r=window.route??[0,0,0];return [Math.atan2(r[2]-m.z,r[1]-m.x),G.scores[app.client.id]??0,G.t(),m.on]})()")
            if not v: break
            g.mouse.move(195 + 44 * math.cos(v[0]), 600 + 44 * math.sin(v[0])); g.wait_for_timeout(45)
            if v[3] and v[2] > 18 and v[1] >= goal: break
        print(i, v); shot(); g.mouse.up(); g.evaluate('app.host.lobby()'); g.wait_for_timeout(300)
    b.close()
w, h, m = 468, 960, 36; s = Image.new('RGB', (4 * w + 5 * m, h + 2 * m), '#16181D')
for i, x in enumerate(shots):
    k = Image.new('L', (w, h), 0); ImageDraw.Draw(k).rounded_rectangle((0, 0, w - 1, h - 1), 40, fill=255); s.paste(x.resize((w, h), Image.LANCZOS), (m + i * (w + m), m), k)
s.save(ROOT / 'docs/apercu.png', optimize=True)
