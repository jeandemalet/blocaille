"""Joue chaque mode seul contre des robots dans un vrai navigateur, au doigt simulé, et photographie l'écran.
   python tests/solo.py <dossier des captures> [mode...]"""
import sys, random, threading, functools, http.server, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://localhost:{srv.server_port}/'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=1, has_touch=True, color_scheme='light')
    ctx.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e.stack)[:600])); pg.on('console', lambda m: m.type == 'error' and 'lan.json' not in m.text and '404' not in m.text and errors.append(m.text))
    pg.goto(url); pg.wait_for_timeout(1200); pg.screenshot(path=out / '00-accueil.png')
    pg.get_by_text('Seul', exact=True).click(); pg.wait_for_timeout(400); pg.evaluate("app.host.addBot(); app.host.addBot(.9)"); pg.wait_for_timeout(300); pg.screenshot(path=out / '01-salon.png')
    modes = sys.argv[2:] or pg.evaluate("import('./js/modes/index.js').then(m=>m.MODES.filter(x=>!x.series).map(x=>x.id))")
    for i, m in enumerate(modes):
        pg.evaluate("m=>{app.host.select(m);app.host.play()}", m); pg.wait_for_timeout(900)
        if i == 0: pg.screenshot(path=out / '02-carte.png')
        pg.wait_for_timeout(4300); rnd = random.Random(4); end = time.time() + 11
        while time.time() < end and pg.evaluate("!!app.game && !app.game.over"):
            drag = pg.evaluate("""m=>{const v=app.game.view,g=app.game; if(!g.live())return null;
              if(v.slots){for(let i=0;i<v.slots;i++){const pc=v.tray()[i]; if(pc) return [v.tx+(i+.5)*v.sw, v.ty+v.th/2, v.x+Math.random()*v.cell*v.b.w, v.y+Math.random()*v.cell*v.b.h+90]}}
              if(m==='silhouette'&&v.ps){const i=v.ps.findIndex(e=>!e.to); if(i>=0){const h=v.home(i),[y,x]=v.ps[i].sol,s=v.ps[i].s; return [h.x+v.z, h.y+v.z*.5, 0,0,i]}}
              return null}""", m)
            if drag and len(drag) == 4:
                pg.mouse.move(drag[0], drag[1]); pg.mouse.down(); pg.mouse.move(drag[2], drag[3], steps=5); pg.mouse.up()
            elif m == 'silhouette': # solution
                pg.evaluate("""async()=>{const v=app.game.view; if(!v.ps||v.ok||v.shut||app.game.now()<v.at)return; const i=v.ps.findIndex(e=>!e.to); if(i<0)return; const e=v.ps[i],S=(await import('./js/core/pieces.js')).SHAPES[e.s]; let q=v.home(i); const p={id:1,x:q.x+(S.cells[0][1]+.5)*v.z,y:q.y+(S.cells[0][0]+.5)*v.z}; v.down(p); if(!v.drag)return; const t={id:1,x:v.x+(e.sol[1]+S.w/2)*v.q,y:v.y+(e.sol[0]+S.h)*v.q+40}; v.move(t); v.up(t)}""")
            else:
                x, y = rnd.uniform(30, 360), rnd.uniform(230, 770)
                pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + rnd.uniform(-70, 70), y + rnd.uniform(-70, 70), steps=3); pg.mouse.up()
            pg.wait_for_timeout(rnd.choice([60, 160, 300]))
        pg.screenshot(path=out / f'{i+3:02d}-{m}.png')
        info = pg.evaluate("({s:app.game?.scores,o:app.game?.outs,snd:0,fps:0})"); print(m, info)
        pg.evaluate("app.host.round?.close(0)"); pg.wait_for_function("app.screen==='end'", timeout=6000); pg.wait_for_timeout(700)
        if i in (0, len(modes) - 1): pg.screenshot(path=out / f'{i+3:02d}-{m}-fin.png')
        pg.evaluate("app.host.lobby()"); pg.wait_for_timeout(150)
    b.close()
print('ERREURS', len(errors)); [print(e) for e in dict.fromkeys(errors)]
sys.exit(1 if errors else 0)
