"""Tout le parcours comme une personne : doigts et clavier seulement, jamais de raccourci dans le code.
   python tests/humain.py [dossier captures]"""
import sys, threading, functools, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parent.parent / 'web'; cap = sys.argv[1] if len(sys.argv) > 1 else None; errors = []; done = []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_port}/'
def ok(what, cond=True):
    done.append(what); print(('ok   ' if cond else 'NON  ') + what, flush=True)
    if not cond: errors.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    def phone(who, w=390, h=760):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); g = c.new_page(); g.set_default_timeout(25000); g.on('pageerror', lambda e: errors.append(who + ' ' + str(e.stack)[:400])); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and errors.append(who + ' ' + m.text[:200] + ' ' + str(m.location.get('url')))); g.goto(url); g.wait_for_selector('.field'); g.wait_for_timeout(450); g.keyboard.type(who); g.get_by_text('Continuer').tap(); g.wait_for_timeout(300); return g
    shot = lambda g, n: cap and g.screenshot(path=f'{cap}/h-{n}.png')
    A = phone('Ada'); ok('prénom tapé', A.locator('.me').inner_text().strip() == 'Ada')
    # Accueil : thème, vibrations, son
    for want in ('light', 'dark', 'auto'): A.locator('.foot .ico').nth(0).tap(); A.wait_for_timeout(150); ok('thème ' + want, A.evaluate("JSON.parse(localStorage['blocaille.theme'])") == want)
    for i, k in (('Vibrations', 'vib'), ('Sons', 'sound')):
        for v in (False, True): A.locator('.foot').get_by_label(i, exact=True).tap(); A.wait_for_timeout(120); ok(f'{k} {v}', A.evaluate(f"JSON.parse(localStorage['blocaille.{k}'])") == v)
    # Les jeux expliqués, puis l'essai d'un jeu depuis l'accueil
    A.locator('.more').tap(); A.wait_for_timeout(1200); ok('défile jusqu\'aux jeux', A.evaluate("document.querySelector('.home').scrollTop") > 300); shot(A, 'jeux')
    A.locator('#j-memoire').scroll_into_view_if_needed(); A.locator('#j-memoire').tap(); A.wait_for_function("app.screen==='game'"); ok('essai lancé depuis l\'accueil', A.evaluate("app.game.mode.id") == 'memoire'); A.wait_for_timeout(5200)
    A.touchscreen.tap(28, 28); A.get_by_text('Arrêter la manche').wait_for(); A.get_by_text('Continuer', exact=True).tap(); ok('continuer', A.locator('.sheet').count() == 0)
    A.touchscreen.tap(28, 28); A.get_by_role('button', name='Arrêter').tap(); A.wait_for_function("app.screen==='lobby'"); ok('retour au salon'); shot(A, 'salon-robots'); A.get_by_label('Quitter').tap(); A.wait_for_function("app.screen==='home'"); ok('retour à l\'accueil')
    # Une vraie partie : code, invité, vote, robots, coupe
    A.get_by_text('Créer une partie').tap(); A.wait_for_selector('.invite'); code = A.locator('.invite .big').inner_text().strip(); ok('code affiché ' + code, len(code) == 4); shot(A, 'invite'); A.get_by_text('Fermer', exact=True).tap()
    B = phone('Bob'); B.get_by_text('Entrer un code').tap(); B.wait_for_timeout(450); B.keyboard.type(code.lower()); B.wait_for_function("app.screen==='lobby'", timeout=25000); ok('rejoint en tapant le code'); A.wait_for_timeout(700); ok('Bob visible chez Ada', A.locator('.chip', has_text='Bob').count() == 1); shot(B, 'salon-invite')
    B.get_by_role('button', name='Bluff', exact=True).tap(); A.wait_for_timeout(500); ok('proposition visible', A.get_by_role('button', name='Bluff', exact=True).locator('em u').count() == 1)
    B.locator('.chip', has_text='Bob').tap(); B.wait_for_timeout(450); B.keyboard.type('Bobby'); B.get_by_role('button', name='Valider', exact=True).tap(); A.wait_for_timeout(500); ok('pseudo de l\'invité changé partout', A.locator('.chip', has_text='Bobby').count() == 1)
    A.locator('.chip.add').tap(); A.wait_for_timeout(300); A.locator('.chip', has_text='Normal').tap(); A.get_by_text('Fort', exact=True).tap(); A.wait_for_timeout(300); A.locator('.veil').tap(position={'x': 190, 'y': 40}); A.wait_for_timeout(300); ok('robot fort', A.locator('.chip', has_text='Fort').count() == 1)
    A.locator('.tile', has_text='Dix pile').tap(); A.wait_for_timeout(200); A.locator('.kinds button', has_text='Balance').tap(); A.wait_for_timeout(300); ok('variante choisie, vue par l\'invité', 'lourd' in B.locator('.rule').inner_text())
    A.get_by_role('button', name='Jouer', exact=True).tap(); [g.wait_for_function("app.screen==='game'") for g in (A, B)]; A.wait_for_timeout(5200)
    for _ in range(14): [g.touchscreen.tap(x, 430) for g, x in ((A, 100), (B, 290))]; A.wait_for_timeout(260)
    ok('des points marqués', sum(A.evaluate('Object.values(app.game.scores)')) > 0); shot(A, 'balance'); A.wait_for_function("app.screen==='end'", timeout=60000); B.wait_for_function("app.screen==='end'"); A.wait_for_timeout(700); shot(A, 'fin'); shot(B, 'fin-invite'); ok('résultats', A.locator('.rank > div').count() == 3)
    A.get_by_text('Rejouer').tap(); B.wait_for_function("app.screen==='game'"); ok('revanche'); A.wait_for_timeout(1200); A.touchscreen.tap(28, 28); A.get_by_role('button', name='Arrêter').tap(); B.wait_for_function("app.screen==='lobby'"); ok('l\'invité revient au salon')
    A.locator('.cup').tap(); A.wait_for_timeout(300); ok('coupe de trois', '3 jeux' in B.locator('.rule').inner_text()); A.get_by_role('button', name='Jouer', exact=True).tap(); A.wait_for_function("app.screen==='game'"); A.wait_for_timeout(1500); ok('carte de la coupe ou jeu', A.evaluate("app.client.room.cup?.n") == 3)
    B.touchscreen.tap(28, 28); B.get_by_role('button', name='Quitter').tap(); B.wait_for_function("app.screen==='home'"); A.wait_for_timeout(500); ok('Bobby est parti', A.evaluate("app.client.room.players.length") == 2)
    A.touchscreen.tap(28, 28); A.get_by_role('button', name='Arrêter').tap(); A.wait_for_function("app.screen==='lobby'"); A.locator('.chip', has_text='Fort').tap(); A.get_by_text('Retirer').tap(); A.wait_for_timeout(300); ok('robot retiré', A.locator('.chip:not(.add)').count() == 1)
    A.get_by_label('Quitter').tap(); A.wait_for_function("app.screen==='home'"); ok('fin')
    b.close()
print(len(done), 'étapes, ERREURS', errors); sys.exit(1 if errors else 0)
