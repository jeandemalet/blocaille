"""Planche des vignettes animées : chaque jeu, son pictogramme et cinq instants de sa boucle.
   python tests/demos.py <dossier> [light|dark] [mode…]"""
import sys, threading, functools, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(sys.argv[1]); theme = sys.argv[2] if len(sys.argv) > 2 else 'light'; only = sys.argv[3:]; ROOT = Path(__file__).resolve().parent.parent / 'web'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start(); errors = []
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1500, 'height': 400}, color_scheme=theme); g.on('pageerror', lambda e: errors.append(str(e.stack)[:400])); g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_function("globalThis.app?.screen==='home'")
    miss = g.evaluate("""async only=>{const {still,how}=await import('./js/about.js'),{icon}=await import('./js/icons.js'),{MODES}=await import('./js/modes/index.js'); const L=MODES.filter(m=>only.length?only.includes(m.id):!m.arena||m===m.fam.at[0]); app.show('x',null); document.body.innerHTML=''; document.body.style.cssText='position:static;overflow:visible;height:auto'; document.documentElement.style.cssText='overflow:visible;height:auto'; const n=only.length&&only.length<9?2:4,z=n===2?120:58; const d=document.createElement('div'); d.style.cssText='display:grid;grid-template-columns:repeat('+n+',1fr);gap:8px;padding:8px;background:var(--bg)'; document.body.append(d);
      for(const m of L){const r=document.createElement('div'); r.style.cssText='background:var(--panel);padding:6px;border-radius:8px;font-size:12px'; r.append(m.id); const l=document.createElement('div'); l.style.cssText='display:flex;gap:4px;align-items:center'; r.append(l); const i=document.createElement('div'); i.style.cssText='width:36px;height:36px;flex:none'; i.innerHTML=icon(m.id,m.fam.id); l.append(i); for(const k of [.08,.3,.5,.7,.92]) l.append(still(m.id,z,k)); d.append(r)} return L.filter(m=>!how(m.id)||!icon(m.id,m.fam.id).includes('fill')).map(m=>m.id)}""", only)
    g.wait_for_timeout(300); g.screenshot(path=out / f'demos-{theme}.png', full_page=True); b.close()
print('sans texte ou sans image', miss, 'erreurs', errors); sys.exit(1 if errors or miss else 0)
