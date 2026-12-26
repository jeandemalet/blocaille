"""Les étoiles : chacun note le jeu fini, l'hôte garde tout, la coupe attend un peu les notes, l'accueil les montre et les envoie.
   python tests/notes.py [dossier captures]"""
import sys, threading, functools, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent / 'web'; errors = []; cap = sys.argv[1] if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(ok, why): print('bon ' if ok else 'RATÉ', why); ok or errors.append(why)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', has_touch=True, accept_downloads=False); c.add_init_script("localStorage.getItem('blocaille.name')||localStorage.setItem('blocaille.name','\"Ada\"');window.sent=[];navigator.share=async o=>{sent.push(o.text)}"); g = c.new_page()
    g.on('pageerror', lambda e: errors.append(str(e.stack)[:400])); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_selector('.home'); shot = lambda n: cap and g.screenshot(path=f'{cap}/{n}.png')
    check(g.get_by_text('Les notes', exact=True).count() == 0, 'pas de bouton tant que rien n\'est noté')
    # Un second joueur relié par un fil direct, et un robot
    g.evaluate("app.create(true)"); g.wait_for_timeout(300); g.evaluate("""(async()=>{const {pair}=await import('/js/net/links.js'),{Client}=await import('/js/net/client.js');const [a,b]=pair();app.host.attach(a);window.bob=new Client({pid:'bob',name:'Bob'});bob.use(b)})()"""); g.wait_for_timeout(500)
    stop = lambda: (g.wait_for_function("app.game&&app.game.t()>.3", timeout=20000), g.evaluate("(()=>{const r=app.host.round;r.stop();app.host.finished(r.ids.map((id,n)=>({id,score:9-n,place:n+1,pts:2-n})))})()"), g.wait_for_selector('.stars'), g.wait_for_timeout(500))
    notes = lambda: g.evaluate("JSON.parse(localStorage.getItem('blocaille.notes')??'[]')")
    g.evaluate("app.host.select('toupies');app.host.play()"); stop(); shot('note-0'); g.locator('.stars button').nth(2).tap(); g.locator('.stars button').nth(4).tap(); g.wait_for_timeout(700); n = notes()
    check(len(n) == 1 and n[0]['s'] == 5 and n[0]['m'] == 'toupies' and n[0]['p'] == 'Ada', 'on change d\'avis, la dernière note compte'); check(g.locator('.voters u.on').count() == 1 and g.locator('.voters u').count() == 2, 'on voit qui a noté'); shot('note-1')
    g.evaluate("bob.send({t:'note',n:app.last.n,s:2});bob.send({t:'note',n:app.last.n,s:9});bob.send({t:'note',n:app.last.n+3,s:1})"); g.wait_for_timeout(300); check([x['s'] for x in notes()] == [5, 2] and g.locator('.voters u.on').count() == 2, 'la note de l\'autre arrive chez l\'hôte, les fausses non')
    # La coupe : personne ne note, elle attend quinze secondes ; tous ont noté, elle enchaîne à sept
    g.evaluate("app.host.lobby();app.host.setCup(3);app.host.play()"); stop(); t = g.evaluate("performance.now()"); g.locator('.stars button').nth(0).tap(); g.wait_for_timeout(8500); check(g.evaluate("app.screen") == 'end', 'la coupe attend la note de Bob')
    g.evaluate("bob.send({t:'note',n:app.last.n,s:4})"); g.wait_for_timeout(1500); check(g.evaluate("app.screen") == 'end', 'elle attend aussi que le dernier choisisse la suite')
    m = g.evaluate("(()=>{const o=app.host.end.pick,c=o.id===app.client.id?app.client:bob,m=o.l.find(i=>i!==app.host.cup.modes[1]);(c===bob?app.client:bob).send({t:'pick',n:app.last.n,m:o.l[0]});c.send({t:'pick',n:app.last.n,m:'surf-faux'});c.send({t:'pick',n:app.last.n,m});return m})()"); g.wait_for_function("app.screen==='game'", timeout=4000); check(g.evaluate("app.game.mode.id") == m, 'puis elle enchaîne sur le jeu choisi, et par lui seul'); stop(); t = g.evaluate("performance.now()"); g.wait_for_function("app.screen==='game'", timeout=20000); t = (g.evaluate("performance.now()") - t) / 1000; check(12 < t < 17, f'sans note, elle repart au bout de {t:.0f} s')
    # L'hôte enchaîne trop vite : la note se donne plus tard, au salon
    g.evaluate("app.host.lobby();app.host.setCup(0);app.host.select('toupies');app.host.play()"); stop(); n0 = g.evaluate("app.last.n"); g.evaluate("app.host.lobby()"); g.wait_for_selector('.owed'); shot('note-3'); k = len(notes()); g.evaluate(f"bob.send({{t:'note',n:{n0},s:1}})"); g.wait_for_timeout(200); check(len(notes()) == k + 1, 'note en retard acceptée'); g.locator('.owed .stars button').nth(3).tap(); g.wait_for_timeout(1300); check(notes()[-1]['s'] == 4 and 'Toupies' not in g.locator('.folk').inner_text() and g.locator('.owed').count() == 1, 'au salon, la bande note puis passe au jeu d\'avant')
    # Le même téléphone en invité : l'hôte relance sans attendre, la note arrive chez lui après la manche suivante
    g.evaluate("""(async()=>{app.quit();const {Host}=await import('/js/net/host.js'),{pair}=await import('/js/net/links.js');const H=window.H=new Host();window.got=[];H.on('note',e=>got.push(e));H.addBot();H.sel='toupies';const [a,b]=pair();H.attach(a);await app.enter(async()=>b)})()"""); g.wait_for_selector('.lobby'); g.evaluate("app.sheetOff()")
    for m in ('toupies', 'petards'): g.evaluate(f"H.sel='{m}';H.round=null;H.launch('{m}')"); g.wait_for_function(f"app.game?.start.mode==='{m}'&&app.game.t()>.2", timeout=20000); g.evaluate("(()=>{const r=H.round;r.stop();H.finished(r.ids.map((id,n)=>({id,score:9-n,place:n+1,pts:2-n})))})()"); g.wait_for_selector('.stars')
    g.locator('.stars button').nth(4).tap(); g.wait_for_timeout(1500); shot('note-4'); check('Toupies' in g.locator('.note p').inner_text(), 'après ce jeu, le précédent'); g.locator('.stars button').nth(1).tap(); g.wait_for_timeout(400); r = g.evaluate("got.map(e=>[e.m,e.s,e.p])"); check(r == [['petards', 5, 'Ada'], ['toupies', 2, 'Ada']], f'les notes de l\'invité sont chez l\'hôte {r}'); g.evaluate("H.lobby()"); g.wait_for_selector('.lobby'); check(g.locator('.owed').count() == 0, 'plus rien à noter')
    # L'accueil montre et envoie
    g.evaluate("app.quit()"); g.wait_for_timeout(500); g.get_by_text('Les notes', exact=True).click(); g.wait_for_timeout(500); shot('note-2'); rows = g.locator('.tally div').count(); g.get_by_text('Envoyer les notes').click(); g.wait_for_timeout(200); s = g.evaluate("sent[0]"); print(s); check(rows == 2 and '3,0 Toupies' in s and '[toupies] Ada 5, Bob 2, Bob 1, Ada 4' in s, 'le texte envoyé dit tout'); b.close()
print('ERREURS', errors); sys.exit(1 if errors else 0)
