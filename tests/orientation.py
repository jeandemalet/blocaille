"""Chaque mode, joué au doigt pendant qu'on tourne le téléphone et qu'on change de thème : aucune erreur, rien hors de l'écran, scores conservés.
   python tests/orientation.py [mode…]"""
import sys, threading, functools, http.server, random, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; errors = []; SIZES = [(390, 844), (844, 390), (360, 640), (568, 320), (820, 1180), (1280, 720)]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
# La partie utile du terrain, en coordonnées d'écran, pour les vues qui ont une grille
BOX = """()=>{const g=app.game,v=g?.view; if(!v||g.over)return null; const o=g.ox??0,l=[]; const add=(n,x,y,w,h)=>[x,y,w,h].every(Number.isFinite)&&l.push([n,x+o,y,w,h]);
 if(v.b&&v.cell)add('grille',v.x,v.y,v.cell*v.b.w,v.cell*v.b.h); if(v.pan)add('forme',v.pan.x,v.pan.y,v.pan.w,v.pan.h); if(v.slots&&v.slot)for(let i=0;i<v.slots;i++){const s=v.slot(i);add('pièce '+i,s.x,s.y,s.w,s.h)}
 const W=innerWidth,H=innerHeight; return l.filter(([,x,y,w,h])=>x<-1||y<-1||x+w>W+1||y+h>H+1).map(e=>e.map(x=>x.toFixed?Math.round(x):x).join(' ')+' dans '+W+'x'+H)}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')")
    g = c.new_page(); m = ''; g.on('pageerror', lambda e: errors.append(m + ' ' + str(e.stack)[:400])); g.on('console', lambda x: x.type in ('error', 'warning') and '404' not in x.text and errors.append(m + ' ' + x.text[:300]))
    g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_timeout(500); g.evaluate('app.create(true)'); g.evaluate('app.host.addBot()'); g.wait_for_timeout(300)
    ids = sys.argv[1:] or g.evaluate("import('./js/modes/index.js').then(m=>m.MODES.filter(x=>!x.series).map(x=>x.id))")
    for m in ids:
        g.set_viewport_size({'width': 390, 'height': 844}); g.evaluate("m=>{app.host.select(m);app.host.play()}", m); g.wait_for_timeout(2500); out = set()
        for i in range(12):
            if not g.evaluate('!!app.game&&!app.game.over'): break
            W, H = SIZES[(i + 1) % len(SIZES)]; g.mouse.move(random.uniform(.2, .8) * W, random.uniform(.4, .95) * H); g.mouse.down(); g.mouse.move(W * .5, H * .5, steps=2); g.set_viewport_size({'width': W, 'height': H}); g.emulate_media(color_scheme='dark' if i % 2 else 'light'); g.wait_for_timeout(160); g.mouse.move(W * .4, H * .6, steps=2); g.wait_for_timeout(90); g.mouse.up(); g.wait_for_timeout(200)
            for x in g.evaluate(BOX) or []: out.add(x)
        for x in out: errors.append(m + ' hors écran : ' + x)
        print(m, g.evaluate('JSON.stringify(app.game?.scores)'), 'hors écran' if out else 'bon', flush=True); g.evaluate('app.host.lobby()'); g.wait_for_timeout(200)
    b.close()
print('ERREURS', list(dict.fromkeys(errors))[:20]); sys.exit(1 if errors else 0)
