"""Rend les personnages en images : python tools/heros/rendre.py [dossier] [aperçu]
   Écrit web/img/<qui><pose>.webp ; pose : '' debout, 'g' gagne, 'p' perd, 'v' visage seul."""
import base64, io, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
ICI = Path(__file__).resolve().parent; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ICI.parent.parent / 'web/img'; OUT.mkdir(parents=True, exist_ok=True); draft = len(sys.argv) > 2
JS = """([src,jobs])=>{const cv=document.createElement('canvas');const g=cv.getContext('webgl2',{preserveDrawingBuffer:true,premultipliedAlpha:false,antialias:false});const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));return o};
const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,`#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(v,0,1);}`));g.attachShader(p,sh(g.FRAGMENT_SHADER,src));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));g.useProgram(p);const u=n=>g.getUniformLocation(p,n);
return jobs.map(j=>{cv.width=j.w;cv.height=j.h;g.viewport(0,0,j.w,j.h);g.uniform2f(u('res'),j.w,j.h);g.uniform1i(u('who'),j.who);g.uniform1i(u('pose'),j.pose);g.uniform4f(u('cam'),j.yaw,j.pitch,j.zoom,0);g.uniform3f(u('eye0'),...j.at);g.uniform1f(u('rimPx'),j.rim);g.enable(g.SCISSOR_TEST);for(let y=0;y<j.h;y+=128)for(let x=0;x<j.w;x+=128){g.scissor(x,y,128,128);g.drawArrays(g.TRIANGLES,0,3);g.finish()}return cv.toDataURL('image/png')})}"""
S = 2 if draft else 4; jobs = []; names = []
for who in range(6):
    side = -1 if who in (1, 3, 5) else 1
    for pose, tag in enumerate(['', 'g', 'p']):
        names.append((f'{who}{tag}', (320, 352))); jobs.append(dict(w=320 * S, h=352 * S, who=who, pose=pose, yaw=side * .36, pitch=.12, zoom=.86, at=[0, .06, 0], rim=5 * S))
    names.append((f'{who}v', (144, 144))); jobs.append(dict(w=144 * S, h=144 * S, who=who, pose=0, yaw=side * .3, pitch=.05, zoom=.49, at=[0, .13, 0], rim=3.4 * S))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(); g.on('pageerror', lambda e: print(e)); src = (ICI / 'scene.glsl').read_text(encoding='utf8'); tot = 0
    for (n, size), j in zip(names, jobs):
        im = Image.open(io.BytesIO(base64.b64decode(g.evaluate(JS, [src, [j]])[0].split(',')[1]))).convert('RGBA')
        q = Image.new('RGBa', im.size); q = im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA'); f = OUT / f'{n}.webp'; q.save(f, quality=86, alpha_quality=92, method=6); tot += f.stat().st_size
    b.close()
print(len(names), 'images', tot // 1024, 'ko')
