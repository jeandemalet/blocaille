"""Compose l'icône : le personnage bleu, de près, sur un ciel à rayons.  python tools/heros/icone.py [aperçu.png]"""
import base64, io, math, sys
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
ICI = Path(__file__).resolve().parent; RACINE = ICI.parent.parent
JS = (ICI / 'rendre.py').read_text(encoding='utf8').split('JS = """')[1].split('"""')[0].replace('\\n', '\n')
N = 1536
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(); g.on('pageerror', lambda e: print(e))
    j = dict(w=N, h=N, who=0, pose=1, yaw=.32, pitch=.04, zoom=.9, at=[0, .13, 0], rim=N * .013)
    hero = Image.open(io.BytesIO(base64.b64decode(g.evaluate(JS, [(ICI / 'scene.glsl').read_text(encoding='utf8'), [j]])[0].split(',')[1]))).convert('RGBA'); b.close()
def ciel(n):
    im = Image.new('RGB', (n, n)); d = ImageDraw.Draw(im); a, z = (255, 206, 38), (255, 138, 24)
    for y in range(n): k = y / n; d.line([(0, y), (n, y)], fill=tuple(round(u + (v - u) * k) for u, v in zip(a, z)))
    r = Image.new('L', (n, n)); e = ImageDraw.Draw(r); R = n * 1.6
    for i in range(12): t = math.radians(i * 30 + 6); u = t + math.radians(15); e.polygon([(n / 2, n * .56), (n / 2 + math.cos(t) * R, n * .56 + math.sin(t) * R), (n / 2 + math.cos(u) * R, n * .56 + math.sin(u) * R)], fill=58)
    im.paste((255, 255, 255), mask=r); return im
def pose(n, k, fond=True, bas=0.0):
    """k : largeur du personnage rapportée à l'image."""
    im = ciel(n).convert('RGBA') if fond else Image.new('RGBA', (n, n)); m = round(n * k); h = hero.convert('RGBa').resize((m, m), Image.LANCZOS).convert('RGBA'); im.alpha_composite(h, (max(0, (n - m) // 2), max(0, round((n - m) / 2 + n * bas))), (max(0, (m - n) // 2), max(0, round((m - n) / 2 - n * bas)))); return im
def rond(im, r):
    n = im.width; m = Image.new('L', (n * 4, n * 4)); ImageDraw.Draw(m).rounded_rectangle([0, 0, n * 4 - 1, n * 4 - 1], r * n * 4, fill=255); o = im.copy(); o.putalpha(m.resize((n, n), Image.LANCZOS)); return o
big = pose(1024, 1.74, bas=.065); w = RACINE / 'web/icons'
for n in (192, 512): rond(big, .23).resize((n, n), Image.LANCZOS).save(w / f'icon-{n}.png', optimize=True)
big.convert('RGB').resize((180, 180), Image.LANCZOS).save(w / 'apple-180.png', optimize=True); pose(1024, 1.42, bas=.05).convert('RGB').resize((512, 512), Image.LANCZOS).save(w / 'mask-512.png', optimize=True)
res = RACINE / 'android/app/src/main/res/drawable-nodpi'; pose(864, 1.14, False, .04).resize((432, 432), Image.LANCZOS).save(res / 'ic_fg.png', optimize=True); ciel(864).resize((432, 432), Image.LANCZOS).save(res / 'ic_ray.png', optimize=True)
if len(sys.argv) > 1:
    s = Image.new('RGB', (1100, 540), '#777'); s.paste(Image.open(w / 'icon-512.png'), (10, 10), Image.open(w / 'icon-512.png')); s.paste(Image.open(w / 'mask-512.png').resize((250, 250)), (540, 10)); a = Image.open(res / 'ic_ray.png').convert('RGBA'); a.alpha_composite(Image.open(res / 'ic_fg.png')); c = Image.new('L', (432, 432)); ImageDraw.Draw(c).ellipse([72, 72, 360, 360], fill=255); s.paste(a, (640, 200), c); i = Image.open(w / 'icon-192.png').resize((64, 64), Image.LANCZOS); s.paste(i, (820, 20), i); s.save(sys.argv[1])
