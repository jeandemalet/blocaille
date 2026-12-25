"""Les jeux vus par quelqu'un qui arrive en pleine manche : il regarde, rien ne casse. Écrit des planches <préfixe>0.png, 1.png…
   python tests/regarde.py <préfixe> [mode…]"""
import sys,threading,functools,http.server,io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parent.parent/'web'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
http.server.ThreadingHTTPServer.request_queue_size=128
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=str(ROOT))); threading.Thread(target=srv.serve_forever,daemon=True).start(); L=[]; errs=set()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); P=[]
    for k in range(3):
        c=b.new_context(viewport={'width':360,'height':640},service_workers='block',color_scheme='light'); c.add_init_script("localStorage.setItem('blocaille.name','\"Ada\"')"); g=c.new_page(); g.cur=''; g.on('pageerror',lambda e,g=g:errs.add((g.cur,e.stack[:260]))); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_selector('.home'); g.evaluate("app.create(true)"); g.wait_for_timeout(300); g.evaluate("app.host.addBot()"); P.append(g)
    ids=P[0].evaluate("import('/js/modes/index.js').then(m=>m.GAMES.filter(f=>!f.at[0].series).map(f=>f.at[0].id))")
    if len(sys.argv)>2: ids=sys.argv[2:]
    for i in range(0,len(ids),3):
        G=list(zip(P,ids[i:i+3]))
        for g,m in G: g.cur=m; g.evaluate("m=>{app.host.launch(m,app.host.players.filter(p=>p.bot).map(p=>p.id))}",m)
        for g,m in G:
            try: g.wait_for_function("app.game&&(app.game.t()>9||app.screen==='end')",timeout=40000); im=Image.open(io.BytesIO(g.screenshot())).convert('RGB')
            except Exception as e: im=Image.new('RGB',(360,640),'pink'); print('RATE',m)
            ImageDraw.Draw(im).text((120,4),m,fill='red'); L.append(im)
        for g,m in G: g.evaluate("app.host.lobby()")
    b.close()
for n in range(0,len(L),32):
    l=L[n:n+32]; r=Image.new('RGB',(8*250,4*446),'#888')
    for k,i in enumerate(l): r.paste(i.resize((246,437)),(k%8*250,k//8*446))
    r.save(sys.argv[1]+f'{n//32}.png')
for e in sorted(errs): print('ERR',*e)
print(len(ids),'jeux')
sys.exit(1 if errs else 0)
