// Petit moteur 3D des arènes (WebGL 2) : formes instanciées aux arêtes arrondies, une lumière, des ombres douces.
// L'image est rendue à part puis posée sur la toile du jeu, sous le bandeau et les effets.
import { T } from './theme.js';

const FLOATS = 16, MAXI = 6000;
export const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const tint = (c, k) => { const t = k < 0 ? 0 : 1, a = Math.abs(k); return [c[0] + (t - c[0]) * a, c[1] + (t - c[1]) * a, c[2] + (t - c[2]) * a]; };

// --- Matrices 4 x 4, en colonnes ---
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const ortho = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const look = (e, t, up = [0, 1, 0]) => { const z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };

// --- Formes : chaque sommet a un coin (mis à l'échelle) et une direction (l'arrondi, qui garde son rayon) ---
function boxMesh() {
  const v = [], ix = [], S = [-1, -1, 1, 1], D = [-1, 0, 0, 1];
  for (let f = 0; f < 6; f++) { const n = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], k = f >> 1, s = f & 1 ? -1 : 1; n[k] = s; a[(k + 1) % 3] = s; b[(k + 2) % 3] = 1; const at = v.length / 6; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const c = n.map((x, q) => x + a[q] * S[i] + b[q] * S[j]), d = norm(n.map((x, q) => x + a[q] * D[i] + b[q] * D[j])); v.push(...c, ...d); } for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const p = at + i * 4 + j; ix.push(p, p + 4, p + 1, p + 1, p + 4, p + 5); } }
  return { v, ix };
}
/** Révolution d'un profil [rayon, hauteur, normale r, normale y]. */
function lathe(P, n, flip) { const v = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const [r, y, nr, ny] of P) v.push(c * r, y, s * r, c * nr, ny, s * nr); } const m = P.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const p = i * m + j, q = p + m; flip ? ix.push(p, q, p + 1, p + 1, q, q + 1) : ix.push(p, p + 1, q, q, p + 1, q + 1); } return { v, ix }; }
const h2 = Math.SQRT1_2;
const MESH = {
  box: boxMesh(),
  cyl: lathe([[0, 1, 0, 1], [1, 1, 0, 1], [1, 1, h2, h2], [1, 1, 1, 0], [1, -1, 1, 0], [1, -1, h2, -h2], [1, -1, 0, -1], [0, -1, 0, -1]], 28),
  ball: lathe(Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 - i * Math.PI / 10, r = Math.cos(a), y = Math.sin(a); return [r, y, r, y]; }), 18),
  bead: lathe(Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 2 - i * Math.PI / 5, r = Math.cos(a), y = Math.sin(a); return [r, y, r, y]; }), 9), // petite boule sans ombre, pour en mettre des centaines
  cone: lathe([[0, 1, .89, .45], [1, -1, .89, .45], [1, -1, 0, -1], [0, -1, 0, -1]], 22),
  tube: lathe([[1, 1, -1, 0], [1, -1, -1, 0], [1, -1, 0, 1], [0, -1, 0, 1]], 44, false),
  rim: lathe([[1, 1, 1, 0], [1, -1, 1, 0]], 96),
  cup: lathe([[.9, .96, -1, 0], [.9, 1, 0, 1], [.97, 1, 0, 1], [1, .97, .7, .7], [1, .9, 1, 0], [.95, .86, .9, -.4], [.95, .86, .99, .1], [.74, -1, .99, .1], [0, -1, 0, -1]], 26), // gobelet évasé, avec son bord
  well: lathe([[.9, .97, -1, .1], [.7, -.88, -1, .1], [.7, -.88, 0, 1], [0, -.88, 0, 1]], 26), // et son intérieur
};
{ const v = [], ix = [], c = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; for (let i = 0; i < 4; i++) { const [a, b] = c[i], [x, y] = c[(i + 1) % 4], n = norm([(a + x) / 2, 1, (b + y) / 2]), at = v.length / 6; v.push(0, 1, 0, ...n, a, -1, b, ...n, x, -1, y, ...n); ix.push(at, at + 1, at + 2, at, at + 2, at + 1); } MESH.roof = { v, ix }; }
/** Prisme à six pans, coins vers z, arêtes arrondies. */
{ const v = [], ix = [], K = i => [Math.cos(Math.PI / 6 + i * Math.PI / 3), Math.sin(Math.PI / 6 + i * Math.PI / 3)], N = i => [Math.cos((i + 1) * Math.PI / 3), 0, Math.sin((i + 1) * Math.PI / 3)], add = (c, y, d) => { v.push(c[0], y, c[1], ...d); return v.length / 6 - 1; }, quad = (a, b, c, d) => ix.push(a, b, c, c, b, d), U = [0, 1, 0]; const mid = v.length / 6; v.push(0, 1, 0, ...U); const top = []; for (let i = 0; i < 6; i++) top.push(add(K(i), 1, U)); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, n = N(i), a = add(K(i), 1, n), b = add(K(j), 1, n), c = add(K(i), -1, n), d = add(K(j), -1, n), m = N(j), e = add(K(j), 1, m), f = add(K(j), -1, m); ix.push(mid, top[j], top[i]); quad(top[i], top[j], a, b); quad(a, b, c, d); quad(b, e, d, f); ix.push(top[j], e, b); } MESH.hex = { v, ix }; }
MESH.halo = { v: [-1, 0, -1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0], ix: [0, 1, 2, 2, 1, 3] };

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D;
`;
const VERT = HEAD + `
layout(location=0) in vec3 aC; layout(location=1) in vec3 aD; layout(location=2) in vec4 iP; layout(location=3) in vec4 iS; layout(location=4) in vec4 iQ; layout(location=5) in vec4 iK;
uniform mat4 uVP, uL; uniform vec3 uBend; out vec3 vN, vW, vO; out vec4 vK, vL; flat out vec4 vS;
vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){ vec3 h=iS.xyz*.5; float b=min(iP.w, min(h.x, min(h.y, h.z))); vec3 p=aC*(h-b)+aD*b; p.y+=h.y; vO=p; vN=rot(iQ,aD); vec3 w=rot(iQ,p)+iP.xyz; vW=w; vK=iK; vS=iS; vL=uL*vec4(w+vN*.05,1.); float d=max(0.,uBend.z-w.z); w.y-=d*d*uBend.x; w.x+=d*d*uBend.y; gl_Position=uVP*vec4(w,1.); }`;
const LIGHT = `
uniform vec3 uSun, uFog; uniform vec4 uCam; uniform sampler2DShadow uSh; uniform float uDark, uTx, uDeep;
float shade(vec4 l){ vec3 p=l.xyz*.5+.5; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.||p.z>1.) return 1.; p.z-=.0016; float s=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-.75:.75,(i&1)==0?-.75:.75)*uTx; s+=texture(uSh,vec3(p.xy+o,p.z)); } return s*.25; }
vec3 lit(vec3 c, vec3 n, float s){ float d=max(dot(n,uSun),0.); vec3 amb=mix(vec3(.46,.48,.56),vec3(.61,.62,.65),n.y*.5+.5); return c*(amb+vec3(.44,.42,.385)*d*s)*mix(1.,.94,uDark); }
vec3 fog(vec3 c, vec3 w){ float d=length(w.xz-uCam.xz); return mix(c,uFog,smoothstep(uCam.w*.72,uCam.w,d)); }`;
const FRAG = HEAD + LIGHT + `
in vec3 vN, vW, vO; in vec4 vK, vL; flat in vec4 vS; out vec4 o;
void main(){ if(int(vS.w+.5)==6){ float d=length(vO.xz)/(vS.x*.5); if(d>=1.) discard; float f=1.-d; o=vec4(fog(vK.rgb,vW),vK.a*f*f*(1.+f)); return; }
  if(vK.a<.9&&(int(gl_FragCoord.x)+int(gl_FragCoord.y))%2==0) discard; vec3 n=normalize(vN), c=vK.rgb; int k=int(vS.w+.5);
  if(k==1){ vec3 a=abs(n); if(a.y<.5){ float u=(a.x>a.z?vO.z:vO.x), w=(a.x>a.z?vS.z:vS.x); float nx=max(1.,floor(w/.62)), ny=max(1.,floor((vS.y-.3)/.72)); vec2 g=vec2(fract((u/w+.5)*nx), fract((vO.y-.15)/(vS.y-.3)*ny)); float e=smoothstep(.2,.26,g.x)*smoothstep(.8,.74,g.x)*smoothstep(.22,.28,g.y)*smoothstep(.8,.74,g.y); c=mix(c,c*.52+vec3(.02,.03,.06),e); } }
  else if(k==2){ float s=step(.5,fract(vO.y/max(.3,vS.y*.25))); c=mix(c,vec3(.95),s*.85); }
  else if(k==3){ o=vec4(mix(c*.55,vec3(.02,.02,.03),smoothstep(0.,1.,1.-vO.y/vS.y)),1.); return; }
  else if(k==4){ o=vec4(fog(c,vW),1.); return; }
  else if(k==5){ float f=max(dot(n,vec3(0.,.85,.53)),0.); o=vec4(fog(mix(c*mix(.86,1.12,uDark),vec3(1.),pow(f,5.)*mix(.34,.75,uDark)),vW),1.); return; }
  if(vW.y>-.01) c*=mix(.80,1.,smoothstep(0.,.55,vW.y)); else c*=clamp(1.+vW.y*.22*uDeep,.12,1.);
  o=vec4(fog(lit(c,n,shade(vL)),vW),1.); }`;
const GVERT = HEAD + `
uniform mat4 uVP, uL; uniform vec4 uCam; uniform float uTop; out vec3 vW; out vec4 vL; void main(){ vec2 q=vec2((gl_VertexID&1)*2-1, (gl_VertexID>>1)*2-1)*uCam.w*1.1; vW=vec3(uCam.x+q.x,uTop,uCam.z+q.y); vL=uL*vec4(vW.x,vW.y+.03,vW.z,1.); gl_Position=uVP*vec4(vW,1.); }`;
// Le sol : grille, ville percée de trous, ou territoires en relief, suivis en remontant le regard dans l'épaisseur.
const GFRAG = HEAD + LIGHT + `
in vec3 vW; in vec4 vL; out vec4 o; uniform mat4 uL; uniform vec3 uEye, uA, uB, uPal[8]; uniform float uR, uTop, uCell, uT; uniform int uMode, uHoles; uniform vec4 uH[8]; uniform vec3 uHC[8]; uniform sampler2D uOwn; uniform float uN;
uniform float uPx;
// Case à cet endroit : couleur, hauteur, avance sur la suivante (nulle au bord), couleur suivante. L'avance interpolée donne un bord lisse, plus fin que la carte.
vec4 who(vec2 p){ vec2 g=p/uCell+uN*.5-.5; ivec2 i=ivec2(floor(g)); vec2 f=g-vec2(i); vec4 a=texelFetch(uOwn,i,0),b=texelFetch(uOwn,i+ivec2(1,0),0),c=texelFetch(uOwn,i+ivec2(0,1),0),d=texelFetch(uOwn,i+ivec2(1,1),0); vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y), L=vec4(a.r,b.r,c.r,d.r), M=vec4(a.b,b.b,c.b,d.b)*w;
  if(L.x==L.y&&L.y==L.z&&L.z==L.w) return vec4(a.r*255.,dot(vec4(a.g,b.g,c.g,d.g),w),dot(M,vec4(1.)),a.a*255.);
  float A=dot(M,mix(vec4(-1.),vec4(1.),equal(L,L.xxxx))),B=dot(M,mix(vec4(-1.),vec4(1.),equal(L,L.yyyy))),C=dot(M,mix(vec4(-1.),vec4(1.),equal(L,L.zzzz))),D=dot(M,mix(vec4(-1.),vec4(1.),equal(L,L.wwww))),m=max(max(A,B),max(C,D)); vec4 t=m==A?a:m==B?b:m==C?c:d; return vec4(t.r*255.,t.g,max(m,0.),t.a*255.); }
vec3 base(vec2 p){ vec2 g=abs(fract(p*.5)-.5); float l=smoothstep(.478,.488,max(g.x,g.y)); return mix(uA,uB,l*.8); }
void main(){ vec3 w=vW, c; vec3 n=vec3(0.,1.,0.);
  if(uMode==2){ vec3 v=normalize(w-uEye); float s=1.; bool hit=false; vec3 p=w; float st=uTop/7./-v.y; for(int i=0;i<8;i++){ if(length(p.xz)<uR){ vec4 q=who(p.xz); if(q.x>.5&&p.y<=q.y*uTop+.001){
        if(i>0){ vec3 lo=p-v*st, hi=p; for(int j=0;j<5;j++){ vec3 md=(lo+hi)*.5; vec4 t=who(md.xz); if(t.x>.5&&md.y<=t.y*uTop+.001){ hi=md; q=t; } else lo=md; } p=hi; }
        int k=int(q.x+.5), z=int(q.w+.5); c=uPal[k]; vec3 wall=c*mix(.56,.72,clamp(p.y/uTop,0.,1.))*.86;
        if(p.y<q.y*uTop-uTop*.03){ c=wall; s=.9; n=vec3(0.,.55,.3); } else { c=mix(c,vec3(1.),(1.-q.y)*.45); float e=clamp(q.z/(length(uEye-p)*uPx*1.55),0.,1.); if(e<1.){ vec3 o2=z>0?uPal[z]:who(p.xz+vec2(0.,.12)).x==q.x?base(p.xz):wall; c=mix(mix(c,o2,.5),c,e); } }
        hit=true; break; } } p+=v*st; if(p.y<0.) break; }
    if(!hit){ float m=(w.y)/-v.y; p=w+v*m; if(length(p.xz)>uR) discard; c=base(p.xz); for(int i=1;i<4;i++){ vec3 u=p+uSun*(uTop*float(i)/3.)/uSun.y; vec4 q=who(u.xz); if(q.x>.5&&q.y*uTop>=u.y) s=0.; } } w=p; vec4 l=uL*vec4(p+vec3(0.,.03,0.),1.); float e=smoothstep(uR-.35,uR-.3,length(p.xz)); if(!hit) c=mix(c,uB*.86,e); o=vec4(fog(lit(c,n,min(s,shade(l))),p),1.); return; }
  float r=length(w.xz); if(r>uR) discard;
  if(uMode==1){ vec2 q=mod(w.xz+4.,8.)-4.; vec2 a=abs(q); float road=1.-smoothstep(1.02,1.06,min(a.x,a.y)), curb=1.-smoothstep(1.3,1.34,min(a.x,a.y)); c=mix(uA,mix(uA,vec3(1.),.35),curb); vec3 rd=uB; float dash=(a.x<.05&&fract(w.z*.7)<.5&&a.y>1.5)||(a.y<.05&&fract(w.x*.7)<.5&&a.x>1.5)?1.:0.; float zeb=(a.y>1.15&&a.y<1.75&&a.x<1.&&fract(q.x*2.2)<.5)||(a.x>1.15&&a.x<1.75&&a.y<1.&&fract(q.y*2.2)<.5)?1.:0.; c=mix(c,mix(rd,vec3(.93),max(dash,zeb)*.7),road); float out_=smoothstep(uR-1.2,uR-1.15,r); c=mix(c,uA,out_); }
  else c=base(w.xz);
  c=mix(c,uB*.86,smoothstep(uR-.35,uR-.3,r)*float(uMode!=1));
  for(int i=0;i<uHoles;i++){ float d=length(w.xz-uH[i].xy)-uH[i].z; if(d<0.) discard; c=mix(c,uHC[i],1.-smoothstep(uH[i].w,uH[i].w+.03,d)); c*=mix(.86,1.,smoothstep(0.,uH[i].z*.35,d)); }
  o=vec4(fog(lit(c,n,shade(vL)),w),1.); }`;
// La carte des cases, agrandie et arrondie : chaque point prend la couleur qui pèse le plus autour de lui.
const FULL = HEAD + 'void main(){ gl_Position=vec4(vec2((gl_VertexID&1)*4-1, (gl_VertexID>>1)*4-1),0.,1.); }';
const SOFT = HEAD + `
uniform sampler2D uOwn; uniform float uK; out vec4 o;
void main(){ vec2 g=gl_FragCoord.xy/uK-.5; ivec2 b=ivec2(floor(g)); float w[8], h[8]; for(int i=0;i<8;i++){ w[i]=0.; h[i]=0.; }
  for(int y=-3;y<5;y++) for(int x=-3;x<5;x++){ ivec2 q=b+ivec2(x,y); vec2 d=vec2(q)-g; float k=exp(-dot(d,d)*.3); q=clamp(q,ivec2(0),textureSize(uOwn,0)-1); vec2 t=texelFetch(uOwn,q,0).rg; int c=int(t.r*255.+.5)&7; w[c]+=k; h[c]+=k*t.g; }
  int m=0; for(int i=1;i<8;i++) if(w[i]>w[m]) m=i; int s=m==0?1:0; for(int i=0;i<8;i++) if(i!=m&&w[i]>w[s]) s=i; o=vec4(float(m)/255.,m==0?0.:h[m]/w[m],(w[m]-w[s])/(w[m]+w[s]),float(s)/255.); }`;
const FINE = 4;
const NIL = HEAD + 'void main(){}';

let gl = null, cv = null, P = null, geo = {}, buf = null, dead = false, sh = null; const SHN = 2048;
function prog(v, f) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return { p, u };
}
function boot() {
  cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) { dead = true; return; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); P = null; }); cv.addEventListener('webglcontextrestored', () => setup()); setup();
}
function setup() {
  geo = {}; P = { o: prog(VERT, FRAG), g: prog(GVERT, GFRAG), s: prog(VERT, NIL), f: prog(FULL, SOFT) }; buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, MAXI * FLOATS * 4, gl.DYNAMIC_DRAW);
  for (const k in MESH) {
    const a = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(MESH[k].v), gl.STATIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(MESH[k].ix), gl.STATIC_DRAW); for (let i = 2; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } geo[k] = { a, n: MESH[k].ix.length };
  }
  gl.bindVertexArray(null); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHN, SHN); for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); sh = { t, f }; for (const s of all) s.own = s.fine = null;
}
const all = new Set();

/** Une scène : on vide, on ajoute des formes, on rend. */
export class Scene {
  constructor() { if (!cv && !dead) { try { boot(); } catch (e) { console.warn('3D', e.message); dead = true; } } this.l = {}; for (const k in MESH) this.l[k] = { n: 0, d: new Float32Array(FLOATS * 64) }; this.ground = { mode: 0, R: 20, top: 0, holes: [] }; this.sun = norm([-.42, 1, .3]); all.add(this); }
  get ok() { return !dead; }
  close() { all.delete(this); if (this.own && gl) { gl.deleteTexture(this.own); gl.deleteTexture(this.fine); gl.deleteFramebuffer(this.fb); } this.own = null; }
  clear() { for (const k in this.l) this.l[k].n = 0; }
  /** Forme posée sur sa base. q : quaternion ; pat : 1 fenêtres, 2 rayures, 3 paroi de trou, 4 à plat, 5 lumineux, 6 halo. a < 1 : en trame. */
  put(mesh, x, y, z, sx, sy, sz, c, { b = .06, pat = 0, q = null, yaw = 0, a = 1 } = {}) {
    const m = this.l[mesh]; let d = m.d; if ((m.n + 1) * FLOATS > d.length) { d = new Float32Array(m.d.length * 2); d.set(m.d); m.d = d; } const i = m.n++ * FLOATS;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = b; d[i + 4] = sx; d[i + 5] = sy; d[i + 6] = sz; d[i + 7] = pat; if (q) { d[i + 8] = q[0]; d[i + 9] = q[1]; d[i + 10] = q[2]; d[i + 11] = q[3]; } else { d[i + 8] = 0; d[i + 9] = Math.sin(yaw / 2); d[i + 10] = 0; d[i + 11] = Math.cos(yaw / 2); } d[i + 12] = c[0]; d[i + 13] = c[1]; d[i + 14] = c[2]; d[i + 15] = a;
  }
  /** Caméra inclinée au-dessus d'un point, et tournée de side vers la gauche. */
  view(x, y, z, dist, pitch, W, H, fov = .72, side = 0) {
    this.W = W; this.H = H; const r = Math.cos(pitch) * dist; this.eye = [x - Math.sin(side) * r, y + Math.sin(pitch) * dist, z + Math.cos(side) * r]; this.at = [x, y, z]; this.vp = mul(persp(fov, W / H, 1, 260), look(this.eye, this.at)); this.far = dist * 1.9; this.span = dist * .86;
  }
  /** Point du monde vers la toile. */
  spot(x, y, z) { if (this.bend) { const d = Math.max(0, this.bend[2] - z); y -= d * d * this.bend[0]; x += d * d * this.bend[1]; } const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.W, y: (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.H, k: this.H / w }; }
  /** Propriétaires des cases : deux octets par case, couleur et hauteur. */
  land(n, data) {
    if (dead || !P || gl.isContextLost()) return; const M = n * FINE, make = (m, kind) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, m, m); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; }; gl.activeTexture(gl.TEXTURE1);
    if (!this.own) { this.own = make(n, gl.RG8); this.fine = make(M, gl.RGBA8); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fine, 0); }
    gl.bindTexture(gl.TEXTURE_2D, this.own); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RG, gl.UNSIGNED_BYTE, data); this.n = M;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, M, M); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.useProgram(P.f.p); gl.uniform1i(P.f.u.uOwn, 1); gl.uniform1f(P.f.u.uK, FINE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  render(c, dpr = 2) {
    if (dead || !P || gl.isContextLost()) return false; const { W, H } = this, w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    // Toutes les formes dans un seul tampon
    let n = 0; const at = {}; gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const k in this.l) { const m = this.l[k], q = Math.min(m.n, MAXI - n); at[k] = [n, q]; if (q > 0) gl.bufferSubData(gl.ARRAY_BUFFER, n * FLOATS * 4, m.d, 0, q * FLOATS); n += q; }
    const draw = skip => { for (const k in at) { const [o, q] = at[k]; if (!q || skip?.includes(k)) continue; gl.bindVertexArray(geo[k].a); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, FLOATS * 4, (o * FLOATS + i * 4) * 4); gl.drawElementsInstanced(gl.TRIANGLES, geo[k].n, gl.UNSIGNED_SHORT, 0, q); } gl.bindVertexArray(null); };
    // Ombres : le cadre avance au pas du texel, elles ne tremblent pas
    const s = this.sun, S = this.span, tx = 2 * S / SHN, eye = [s[0] * 60, s[1] * 60, s[2] * 60], V = look(eye, [0, 0, 0]), a = this.at, lx = V[0] * a[0] + V[4] * a[1] + V[8] * a[2], ly = V[1] * a[0] + V[5] * a[1] + V[9] * a[2]; V[12] -= Math.round(lx / tx) * tx; V[13] -= Math.round(ly / tx) * tx; const L = mul(ortho(S, 1, 160), V);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.s.p); gl.uniformMatrix4fv(P.s.u.uVP, false, L); gl.disable(gl.CULL_FACE); draw(['tube', 'well', 'rim', 'halo', 'bead']);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); const bg = rgb(T.bg); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const common = p => { const u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniformMatrix4fv(u.uL, false, L); gl.uniform3fv(u.uSun, s); gl.uniform3fv(u.uFog, bg); gl.uniform4f(u.uCam, a[0], a[1], a[2], this.far); gl.uniform1f(u.uDark, T.dark ? 1 : 0); gl.uniform1f(u.uTx, 1 / SHN); gl.uniform1f(u.uDeep, this.deep ?? 1); if (u.uBend) gl.uniform3fv(u.uBend, this.bend ?? [0, 0, 0]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sh.t); gl.uniform1i(u.uSh, 0); return u; };
    const G = this.ground, ground = () => {
      const u = common(P.g); gl.uniform3fv(u.uEye, this.eye); gl.uniform1f(u.uR, G.R); gl.uniform1f(u.uTop, G.top); gl.uniform1i(u.uMode, G.mode); gl.uniform3fv(u.uA, G.a); gl.uniform3fv(u.uB, G.b); gl.uniform1i(u.uHoles, G.holes.length); gl.uniform1i(u.uOwn, 1);
      if (G.holes.length) { gl.uniform4fv(u.uH, G.holes.flatMap(o => [o.x, o.z, o.r, o.w])); gl.uniform3fv(u.uHC, G.holes.flatMap(o => o.c)); } if (G.mode === 2 && this.own) { gl.uniform3fv(u.uPal, G.pal.flat()); gl.uniform1f(u.uCell, G.cell / FINE); gl.uniform1f(u.uN, this.n); gl.uniform1f(u.uPx, 2 * Math.tan(.36) / h); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.fine); } gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (G.mode === 2) { common(P.o); gl.depthMask(false); const [o, q] = at.rim; if (q) { gl.bindVertexArray(geo.rim.a); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, FLOATS * 4, (o * FLOATS + i * 4) * 4); gl.drawElementsInstanced(gl.TRIANGLES, geo.rim.n, gl.UNSIGNED_SHORT, 0, q); gl.bindVertexArray(null); } if (this.own) ground(); gl.depthMask(true); common(P.o); draw(['rim', 'halo']); }
    else { if (G.mode < 3) ground(); common(P.o); draw(['halo']); }
    if (at.halo[1] > 0) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, T.dark ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); common(P.o); draw(Object.keys(MESH).filter(k => k !== 'halo')); gl.depthMask(true); gl.disable(gl.BLEND); }
    c.drawImage(cv, 0, 0, W, H); return true;
  }
}
/** Rotation d'un angle autour d'un axe, puis d'un cap. */
export function tilt(ax, az, ang, yaw = 0) { const l = Math.hypot(ax, az) || 1, s = Math.sin(ang / 2), x = ax / l * s, z = az / l * s, w = Math.cos(ang / 2), Y = Math.sin(yaw / 2), W = Math.cos(yaw / 2); return [x * W - z * Y, w * Y, z * W + x * Y, w * W]; }
