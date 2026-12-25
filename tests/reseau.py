"""Deux puis trois navigateurs séparés qui se trouvent et jouent par le vrai chemin (serveurs publics, puis direct).
   python tests/reseau.py"""
import sys, threading, functools, http.server, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://localhost:{srv.server_port}/'; errors = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def phone(name, init=''):
        c = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True); c.add_init_script(f"localStorage.setItem('blocaille.name','\"{name}\"');{init}")
        g = c.new_page(); g.on('pageerror', lambda e: errors.append(name + ' ' + str(e.stack)[:500])); g.goto(url); return g
    A = phone('Ada'); A.wait_for_timeout(500); A.get_by_text('Créer une partie').click(); A.wait_for_timeout(800); code = A.evaluate('app.client.code'); print('code', code)
    B = phone('Bob'); t = time.time()
    try: B.wait_for_selector('button.game', timeout=15000); print(f'partie vue toute seule en {time.time()-t:.1f} s'); t = time.time(); B.click('button.game')
    except Exception: print('PAS DE DECOUVERTE, par le code'); B.evaluate("c=>app.join(c)", code); t = time.time()
    B.wait_for_function("app.screen==='lobby'", timeout=20000); print(f'rejoint en {time.time()-t:.1f} s par', B.evaluate('app.client.link.kind'))
    # Troisième, direct impossible : doit passer par le relais
    C = phone('Eve', "const S=RTCPeerConnection.prototype.setRemoteDescription;RTCPeerConnection.prototype.setRemoteDescription=function(){return new Promise(()=>{})};"); t = time.time(); C.evaluate("c=>{app.join(c)}", code); C.wait_for_function("app.screen==='lobby'", timeout=25000); print(f'relais en {time.time()-t:.1f} s par', C.evaluate('app.client.link.kind'))
    B.wait_for_timeout(3000); print('aller-retour ms', B.evaluate('app.client.rtt'), 'relais', C.evaluate('app.client.rtt'))
    A.evaluate("app.sheetOff()"); A.screenshot(path=sys.argv[1] + '/r-salon.png') if len(sys.argv) > 1 else None
    A.evaluate("app.host.select('trainees');app.host.play()"); A.wait_for_timeout(1200)
    s = [g.evaluate("({t:app.game.t(),at:performance.timeOrigin+performance.now()})") for g in (A, B, C)]; z = [x['t'] - x['at'] / 1000 for x in s]; print('écart des horloges ms', [round((x - z[0]) * 1000, 1) for x in z])
    A.wait_for_function('app.game.t()>1.1'); [g.keyboard.press(k) for g, k in ((A, 'ArrowUp'), (B, 'ArrowDown'), (C, 'ArrowLeft'))]; A.wait_for_timeout(400)
    print('à', round(A.evaluate('app.game.t()'), 1), 's, cases vues', [g.evaluate("[...app.game.view.R1.p].map(([i,p])=>i+':'+p.l.length+(p.on?'':'x')).join(' ')") for g in (A, B, C)])
    # Coupure de B puis reprise
    B.evaluate("app.client.link.close(); app.client.cut()"); t = time.time(); B.wait_for_function("app.client.state==='on'&&app.client.link", timeout=30000); print(f'repris en {time.time()-t:.1f} s')
    A.evaluate("app.host.round?.close(0)"); A.wait_for_timeout(2500); print('écrans', [g.evaluate("app.screen") for g in (A, B, C)])
    A.evaluate("app.host.lobby(); app.host.setCup(3); app.host.play()"); A.wait_for_timeout(5500); print('coupe', [g.evaluate("app.game?.mode.id") for g in (A, B, C)])
    C.evaluate("app.quit()"); A.wait_for_timeout(1500); print('joueurs restants', A.evaluate("app.host.players.map(p=>p.name)"))
    A.evaluate("app.quit()"); B.wait_for_timeout(1500); print('après fermeture', B.evaluate("app.screen"))
    b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
