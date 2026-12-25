"""Trois téléphones et des gestes au hasard partout : boutons, rotations, retours, coupures, rechargements, jeux tirés au sort. Ne doit jamais rien casser.
   python tests/singe.py [graine] [minutes]"""
import sys,threading,functools,http.server,random,time,collections
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent/'web'
http.server.ThreadingHTTPServer.request_queue_size=128
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=str(ROOT))); threading.Thread(target=srv.serve_forever,daemon=True).start(); url=f'http://127.0.0.1:{srv.server_port}/'
seed=int(sys.argv[1]) if len(sys.argv)>1 else 1; r=random.Random(seed); end=time.time()+60*(float(sys.argv[2]) if len(sys.argv)>2 else 5); log=collections.deque(maxlen=14); errs={}; n=collections.Counter()
def err(who,e):
    k=e[:220]
    if k not in errs: errs[k]=list(log); print('ERR',who,e[:700],'\n   ',' | '.join(log),flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    def phone(name):
        c=b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,service_workers='block'); c.add_init_script(f"if(location.protocol!=='about:'&&!localStorage.getItem('blocaille.name'))localStorage.setItem('blocaille.name','\"{name}\"')"); g=c.new_page(); g.set_default_timeout(20000); g.nom=name
        g.on('pageerror',lambda e:err(name,str(e.stack))); g.on('console',lambda m:m.type=='error' and 'ERR_' not in m.text and '404' not in m.text and err(name,'console '+m.text)); g.on('dialog',lambda d:d.dismiss()); g.goto(url); g.wait_for_selector('.home'); return g
    def ouvre(g): g.goto(url); g.wait_for_function("typeof app==='object'&&!!app.screen")
    P=[phone(x) for x in ('Ada','Bob','Eve')]; A=P[0]
    def ensure():
        """L'hôte a une partie, les autres y sont."""
        for g in P:
            if g.evaluate("location.href.startsWith('http')&&typeof app==='object'") is not True: ouvre(g)
        if not A.evaluate("!!app.host"): A.evaluate("app.quit?.()"); A.wait_for_timeout(300); A.evaluate("app.create()"); A.wait_for_timeout(900)
        A.evaluate("app.sheetOff?.()"); code=A.evaluate("app.client?.code")
        for g in P[1:]:
            if g.evaluate("app.client?.state")!='on' or g.evaluate("app.client?.code")!=code:
                try: g.evaluate("c=>{app.quit?.();setTimeout(()=>app.join(c),200)}",code); g.wait_for_function("app.client?.state==='on'",timeout=25000); n['rejoint']+=1
                except Exception as e: print('PAS REJOINT',g.nom,code,'invité',g.evaluate("[app.screen,app.client?.state,app.veil?.innerText,document.querySelector('.toast')?.innerText].join('/')"),'hôte',A.evaluate("[app.screen,app.client?.state,app.host?.code,!!app.web,app.web?.g.size,app.web?.dead,[...(app.web?.g.values()??[])].map(g=>(g.link?'d':'')+(g.relay?'r':'')+(g.pc?.connectionState??'')).join(','),app.host?.players.map(p=>p.name+p.on).join(',')].join('/')"),'\n   ',' | '.join(log),flush=True); n['raté']+=1
    ids=A.evaluate("import('./js/modes/index.js').then(m=>m.MODES.filter(x=>!x.series).map(x=>x.id))"); ensure(); k=0
    while time.time()<end:
        k+=1; g=r.choice(P); a=r.random(); t=time.time()
        try:
            vw=g.viewport_size
            if a<.62:
                x,y=r.uniform(5,vw['width']-5),r.uniform(5,vw['height']-5); g.mouse.move(x,y); g.mouse.down()
                for _ in range(r.randint(0,3)): g.mouse.move(r.uniform(0,vw['width']),r.uniform(0,vw['height']),steps=2)
                g.mouse.up(); log.append(f'{g.nom} geste {x:.0f},{y:.0f}')
            elif a<.80:
                s=g.evaluate("()=>{const l=[...document.querySelectorAll('button,[role=button],.tile,.chip')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&b.top<innerHeight&&b.bottom>0});if(!l.length)return null;const e=l[Math.random()*l.length|0];const s=(e.className+' '+e.textContent).slice(0,40);e.click();return s}"); log.append(f'{g.nom} bouton {s}')
            elif a<.86:
                w,h=r.choice([(390,780),(780,390),(360,600),(820,1100),(1100,820),(320,568)]); g.set_viewport_size({'width':w,'height':h}); log.append(f'{g.nom} taille {w}x{h}')
            elif a<.89: log.append(f'{g.nom} retour'); g.evaluate("history.back()")
            elif a<.92: log.append(f'{g.nom} cache'); g.evaluate("()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'));setTimeout(()=>{delete document.hidden;delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'))},"+str(r.randint(200,4000))+")}")
            elif a<.935 and g is not A: log.append(f'{g.nom} coupe'); g.evaluate("app.client?.link&&(app.client.link.close(),app.client.cut())")
            elif a<.945 and g is not A: log.append(f'{g.nom} recharge'); ouvre(g)
            elif a<.985: m=r.choice(ids); log.append(f'joue {m}'); n['manche']+=1; A.evaluate("m=>{const h=app.host;if(!h)return;h.lobby();h.select(m);while(h.players.length<3)h.addBot();h.play()}",m)
            elif a<.995: log.append('fin'); A.evaluate("app.host?.round?.close(0)")
            else: log.append('coupe de 3'); A.evaluate("app.host&&(app.host.lobby(),app.host.setCup(3),app.host.play())")
            if r.random()<.35: g.wait_for_timeout(r.choice([30,120,400]))
            if k%60==0: ensure()
        except Exception as e:
            x=str(e)[:300]
            if 'Execution context' in x or 'navigat' in x: continue
            print('SOUCI',g.nom,x,'\n   ',' | '.join(log),flush=True); n['souci']+=1
            if n['souci']>25: break
            try: ouvre(g)
            except Exception: pass
    print('gestes',k,dict(n),'erreurs',len(errs),[g.evaluate("app.screen") for g in P],flush=True); b.close()
print('ERREURS',list(errs)); sys.exit(1 if errs or n['raté'] else 0)
