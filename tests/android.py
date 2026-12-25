"""Deux émulateurs Android et un navigateur : l'hôte Android sert le jeu en Wi-Fi local, puis les deux Android se rejoignent en Bluetooth, réseau coupé.
   python tests/android.py emulator-5590 emulator-5592 [dossier captures]"""
import json, os, subprocess, sys, time, urllib.request
from websockets.sync.client import connect
from playwright.sync_api import sync_playwright
ADB = os.path.join(os.environ['LOCALAPPDATA'], 'Android', 'Sdk', 'platform-tools', 'adb.exe'); PKG = 'com.demalet.blocaille'
def adb(d, *a): return subprocess.run([ADB, '-s', d, *a], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout.strip()
one, two = sys.argv[1:3]; cap = sys.argv[3] if len(sys.argv) > 3 else None; apk = os.environ.get('APK', 'android/app/build/outputs/apk/debug/app-debug.apk'); errors = []
PERMS = ['BLUETOOTH_ADVERTISE', 'BLUETOOTH_CONNECT', 'BLUETOOTH_SCAN', 'NEARBY_WIFI_DEVICES']
class Page:
    """La page dans la WebView, par le protocole de débogage (Playwright ne sait pas s'y brancher)."""
    def __init__(s, port, name): s.port, s.name, s.n = port, name, 0; s.open()
    def open(s): s.w = connect([x for x in json.load(urllib.request.urlopen(f'http://127.0.0.1:{s.port}/json')) if x['type'] == 'page'][0]['webSocketDebuggerUrl'], max_size=None); s.call('Runtime.enable')
    def call(s, m, **k):
        s.n += 1; s.w.send(json.dumps({'id': s.n, 'method': m, 'params': k}))
        while True:
            r = json.loads(s.w.recv(timeout=60))
            if r.get('method') == 'Runtime.exceptionThrown': errors.append(s.name + ' ' + json.dumps(r['params']['exceptionDetails'])[:500])
            if r.get('id') == s.n: return r.get('result', r)
    def evaluate(s, js):
        r = s.call('Runtime.evaluate', expression=js, returnByValue=True, userGesture=True)
        if 'exceptionDetails' in r: raise RuntimeError(js + ' : ' + r['exceptionDetails'].get('exception', {}).get('description', '?')[:300])
        return r.get('result', {}).get('value')
    def until(s, js, sec):
        end = time.time() + sec
        while time.time() < end:
            if s.evaluate(js): return
            time.sleep(.1)
        raise TimeoutError(js)
def shot(d, n):
    if cap: open(f'{cap}/{n}.png', 'wb').write(subprocess.run([ADB, '-s', d, 'exec-out', 'screencap', '-p'], capture_output=True).stdout)
def start(p, d, port, name):
    adb(d, 'install', '-r', '-t', apk); [adb(d, 'shell', 'pm', 'grant', PKG, 'android.permission.' + x) for x in PERMS]
    adb(d, 'shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed'); adb(d, 'shell', 'cmd', 'bluetooth_manager', 'enable'); adb(d, 'logcat', '-c'); adb(d, 'shell', 'am', 'force-stop', PKG); adb(d, 'shell', 'am', 'start', '-n', PKG + '/.MainActivity')
    for _ in range(40):
        pid = adb(d, 'shell', 'pidof', PKG)
        if pid and 'webview_devtools_remote_' + pid in adb(d, 'shell', 'cat', '/proc/net/unix'): break
        time.sleep(.5)
    adb(d, 'forward', f'tcp:{port}', 'localabstract:webview_devtools_remote_' + pid); time.sleep(1.5)
    g = Page(port, name); g.evaluate(f"localStorage.setItem('blocaille.name','{json.dumps(name)}');location.reload()"); time.sleep(3); g.until('!!window.app', 15); time.sleep(1); return g
with sync_playwright() as p:
    A = start(p, one, 9331, 'Ada'); B = start(p, two, 9332, 'Bob'); shot(one, 'a-accueil')
    A.evaluate('app.create()'); time.sleep(3); code = A.evaluate('app.client.code'); shot(one, 'a-salon'); print('code', code)
    print('Wi-Fi local', adb(one, 'shell', 'ip -4 -o addr | grep -v " lo "').split('\n'))
    # Un navigateur (le rôle de l'iPhone) prend le jeu servi par le téléphone hôte
    adb(one, 'forward', 'tcp:18765', 'tcp:8765'); b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True); c.add_init_script("localStorage.setItem('blocaille.name','\"Safari\"')")
    C = c.new_page(); C.on('pageerror', lambda e: errors.append('Safari ' + str(e.stack)[:400])); t = time.time(); C.goto('http://127.0.0.1:18765/'); C.wait_for_function("window.app&&app.screen==='lobby'", timeout=20000); time.sleep(3)
    print(f'navigateur entré en {time.time()-t-3:.1f} s par', C.evaluate('app.client.link.kind'), 'aller-retour', C.evaluate('app.client.rtt'))
    A.evaluate("app.sheetOff();app.host.select('course');app.host.play()"); time.sleep(6.5); shot(one, 'a-course'); print('écrans', A.evaluate('app.screen'), C.evaluate('app.screen')); A.evaluate("app.host.round?.close(0)"); time.sleep(1); A.evaluate('app.quit()'); time.sleep(1); b.close()
    # Plus aucun réseau : Bluetooth seul (le pare-feu bloque la carte Wi-Fi, que Google rallume sinon de lui-même)
    for d in (one, two): adb(d, 'root'); adb(d, 'wait-for-device'); [adb(d, 'shell', 'iptables', '-I', c, o, 'wlan0', '-j', 'REJECT') for c, o in (('INPUT', '-i'), ('OUTPUT', '-o'))]
    for g in (A, B): g.call('Page.enable'); g.call('Page.addScriptToEvaluateOnNewDocument', source='delete window.WebSocket;delete window.RTCPeerConnection'); g.evaluate('location.reload()')
    time.sleep(4); [g.until('!!window.app', 15) for g in (A, B)]; time.sleep(2); A.evaluate('app.create()'); time.sleep(2); t = time.time(); print('sans réseau, code', A.evaluate('app.client?.code'))
    try: B.until("!!document.querySelector('button.game')", 60); print('parties vues', B.evaluate("[...app.finder.g.values()].map(g=>g.code+' '+Object.keys(g.ways)).join(', ')")); print(f'vue en {time.time()-t:.1f} s'); shot(two, 'b-vue'); t = time.time(); B.evaluate("document.querySelector('button.game').click()"); B.until("app.screen==='lobby'", 40); print(f'rejointe en {time.time()-t:.1f} s par', B.evaluate('app.client.link.kind'), B.evaluate('app.client.code')); time.sleep(5); print('aller-retour, dix dernières mesures', B.evaluate("app.client.best.slice(-10).map(x=>Math.round(x.rtt)).join(' ')")); time.sleep(12); print('douze secondes plus tard', B.evaluate("app.client.best.slice(-10).map(x=>Math.round(x.rtt)).join(' ')"))
    except Exception as e: print('BLUETOOTH NON', str(e)[:200]); print(adb(two, 'logcat', '-d', '-s', 'Blocaille:*', 'NearbyConnections:W')[-2500:]); print('---- hôte'); print(adb(one, 'logcat', '-d', '-s', 'Blocaille:*', 'NearbyConnections:W')[-2500:])
    else:
        A.evaluate("app.sheetOff();app.host.select('trainees');app.host.play()"); time.sleep(6.6); shot(two, 'b-trainees'); print('manche', A.evaluate("[...app.game.view.R1.p].map(([i,p])=>i+':'+p.l.length).join(' ')"), '|', B.evaluate("[...app.game.view.R1.p].map(([i,p])=>i+':'+p.l.length).join(' ')"))
        # Coupure du Bluetooth en pleine manche, puis reprise
        B.evaluate("app.client.on('back',()=>window.repris=performance.now());window.coupe=performance.now();app.client.link.close();app.client.cut()"); time.sleep(1); shot(two, 'b-coupe')
        try: B.until('!!window.repris', 46); print('repris en', round(B.evaluate('repris-coupe') / 1000, 1), 's par', B.evaluate('app.client.link.kind'))
        except TimeoutError: print('PAS DE REPRISE', B.evaluate('app.client?.state')); print(adb(two, 'logcat', '-d', '-s', 'Blocaille:*')[-1500:])
        A.evaluate('app.quit()'); time.sleep(3); print('après fermeture', B.evaluate('app.screen')); time.sleep(4); print('fantômes', B.evaluate('app.finder.g.size')); print('support', adb(two, 'shell', "logcat -d -s NearbyConnections | grep -o 'replaced endpoint.*' | tail -2") or 'Bluetooth de bout en bout')
    for d in (one, two): [adb(d, 'shell', 'iptables', '-D', c, o, 'wlan0', '-j', 'REJECT') for c, o in (('INPUT', '-i'), ('OUTPUT', '-o'))]
    for d in (one, two): print(d, 'plantages', adb(d, 'logcat', '-d', '-b', 'crash')[-800:] or 'aucun')
print('ERREURS', errors)
