#version 300 es
// Les six personnages du jeu : des volumes décrits par leur distance, éclairés comme des jouets.
precision highp float;
uniform vec2 res; uniform int who, pose; uniform vec4 cam; uniform vec3 eye0; uniform float rimPx; out vec4 frag;
#define PI 3.14159265
const vec3 INK = vec3(.012, .007, .045);
mat2 R(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float sph(vec3 p, float r) { return length(p) - r; }
float ell(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-4); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cap(vec3 p, vec3 a, vec3 b, float r1, float r2) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - mix(r1, r2, h); }
float tor(vec3 p, float R0, float r) { return length(vec2(length(p.xz) - R0, p.y)) - r; }
float cyl(vec3 p, float r, float h, float k) { vec2 d = vec2(length(p.xz) - r + k, abs(p.y) - h + k); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - k; }

vec3 body() { return who == 0 ? vec3(.02, .22, 1.) : who == 1 ? vec3(1., .035, .075) : who == 2 ? vec3(1., .56, .01) : who == 3 ? vec3(.3, .055, 1.) : who == 4 ? vec3(.0, .62, .5) : vec3(1., .19, .5); }
bool win() { return pose == 1; } bool sad() { return pose == 2; }
// Repères des mains, gauche et droite de l'image
vec3 handL() { return win() ? vec3(-.98, .62, .16) : sad() ? vec3(-.8, -.52, .12) : who == 1 ? vec3(-.9, -.1, .42) : vec3(-.93, -.34, .2); }
vec3 handR() { return win() ? vec3(.98, .7, .1) : sad() ? vec3(.8, -.52, .12) : who == 0 ? vec3(.98, .3, .26) : who == 1 ? vec3(.86, .02, .5) : who == 3 ? vec3(1., .28, .2) : vec3(.93, -.34, .2); }

float hull(vec3 p) { vec3 q = p; q.xz *= 1. - .07 * (1. - smoothstep(-.7, .1, q.y)) * -1.; return box(q, vec3(.64, .6, .52), .23); }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
// Matières : 1 corps, 2 blanc de gant, 3 œil, 4 accessoire A, 5 accessoire B, 6 semelle, 7 chaussure, 8 paupière, 9 foncé, 10 verre
vec2 map(vec3 p) {
  float b = hull(p); vec3 s = vec3(abs(p.x), p.yz);
  // bouche creusée
  vec3 m = p - vec3(who == 0 ? .05 : 0., -.24, .5); float mo = 1e3;
  if (pose < 2 && who != 1 || win()) { float w = win() ? .27 : who == 2 || who == 0 ? .21 : .15, h = win() ? .27 : who == 2 ? .13 : .15; float e = ell(m - vec3(0., .05, 0.), vec3(w, h, .16)); mo = smax(e, m.y - .045, .05); b = smax(b, -mo, .035); }
  vec2 r = vec2(b, 1.);
  // jambes, pieds
  float leg = cap(s, vec3(.27, -.5, 0.), vec3(.28, -.76, .0), .13, .125); r = U(r, vec2(leg, 1.));
  vec3 f = s - vec3(.29, -.86, .1); f.xz *= R(.18); r = U(r, vec2(smax(ell(f, vec3(.2, .17, .28)), -f.y - .06, .03), 7.)); r = U(r, vec2(max(ell(f * vec3(1., 1., 1.) , vec3(.225, .2, .305)), abs(f.y + .095) - .05) , 6.));
  // bras, mains
  vec3 hl = handL(), hr = handR(); vec3 eL = mix(vec3(-.58, -.08, .02), hl, .5) + (win() ? vec3(-.09, -.08, 0.) : vec3(-.07, 0., -.04)), eR = mix(vec3(.58, -.08, .02), hr, .5) + (hr.y > .1 ? vec3(.1, -.1, 0.) : vec3(.07, 0., -.04));
  float a = smin(cap(p, vec3(-.55, -.08, .02), eL, .12, .1), cap(p, eL, hl, .1, .09), .05); a = min(a, smin(cap(p, vec3(.55, -.08, .02), eR, .12, .1), cap(p, eR, hr, .1, .09), .05)); r.x = r.y == 1. ? smin(r.x, a, .1) : r.x; r = U(r, vec2(a, 1.));
  for (int i = 0; i < 2; i++) { vec3 h = p - (i == 0 ? hl : hr); float sg = i == 0 ? 1. : -1.; vec3 dir = normalize((i == 0 ? hl - eL : hr - eR));
    float g = ell(h - dir * .06, vec3(.165, .165, .15)); vec3 up = normalize(vec3(sg * .75, .55, .35)); g = smin(g, cap(h, dir * .04, dir * .05 + up * .19, .07, .062), .05);
    bool open = win() || (i == 1 && (who == 0 || who == 3)); if (open) { vec3 sd = normalize(cross(dir, vec3(0., 0., 1.))); for (int j = -1; j < 2; j++) g = smin(g, cap(h, dir * .08, dir * .25 + sd * float(j) * .11, .068, .058), .035); }
    g = min(g, max(length(cross(h + dir * .1, dir)) - .125, abs(dot(h + dir * .1, dir)) - .045) - .02); r = U(r, vec2(g, 2.)); }
  // yeux
  if (who == 3) { vec3 e = p - vec3(0., .17, .47); r = U(r, vec2(ell(e, vec3(.29, .3, .17)), 3.)); float lid = smax(ell(e, vec3(.325, .335, .2)), -(e.y - (sad() ? .02 : .17) + e.z * .1), .02); r = U(r, vec2(lid, 8.)); }
  else { vec3 e = s - vec3(.235, .13, .49); vec3 er = vec3(.185, win() ? .235 : .215, .13); r = U(r, vec2(ell(e, er), 3.));
    vec3 c = p - vec3(sign(p.x) * .235, .13, .49); float cut = who == 1 ? .06 + abs(c.x) * 0. - c.x * sign(p.x) * -.42 : sad() ? -.0 - c.x * sign(p.x) * .4 : who == 2 ? .02 : .4; if (win() && who != 1) cut = .4; float lid = smax(ell(e, er + vec3(.035, .035, .035)), -(c.y - cut), .02); if (cut < .39) r = U(r, vec2(lid, 8.)); }
  // sourcils
  { vec3 q = s - vec3(.235, win() ? .47 : .43, .5); if (who == 1) { q = s - vec3(.24, .33, .56); q.xy *= R(-.42); } else if (sad()) q.xy *= R(.4); else q.xy *= R(who == 0 ? .06 : .12); q.y += q.x * q.x * 1.2; if (who != 3 && who != 5) r = U(r, vec2(box(q, vec3(.14, .04, .045), .04), 9.)); }
  // coiffes
  if (who == 0) { // casquette de côté et casque audio
    vec3 h = p - vec3(0., .5, -.02); h.xy *= R(-.08); float c0 = max(box(h - vec3(0., .02, 0.), vec3(.665, .33, .55), .27), -(h.y - .02)); r = U(r, vec2(c0, 4.)); vec3 v = h - vec3(.26, .05, .5); v.xz *= R(-.5); v.yz *= R(-.22); r = U(r, vec2(smax(ell(v, vec3(.42, .07, .42)), -v.z - .12, .04), 5.)); r = U(r, vec2(ell(h - vec3(0., .345, 0.), vec3(.07, .045, .07)), 5.)); r = U(r, vec2(abs(h.y - .055) - .035 < 0. && c0 < .03 ? c0 - .012 : 1e3, 5.));
    vec3 k = vec3(abs(p.x) - .7, p.y - .02, p.z + .02); r = U(r, vec2(cyl(k.yxz, .22, .09, .05), 9.)); r = U(r, vec2(cyl((k - vec3(.07, 0., 0.)).yxz, .15, .06, .04), 10.)); vec3 t = p - vec3(0., .1, -.02); r = U(r, vec2(max(abs(length(t.xy * vec2(1., .92)) - .76) - .035, abs(t.z) - .075) - .015 + (t.y < 0. ? 1e2 : 0.), 9.));
  } else if (who == 1) { // bandeau noué et mèche
    vec3 h = p - vec3(0., .4, 0.); float bd = max(box(p, vec3(.675, .7, .555), .24), abs(h.y + h.x * .05) - .1) - .012; r = U(r, vec2(bd, 4.)); r = U(r, vec2(ell(p - vec3(.72, .36, -.12), vec3(.1, .12, .1)), 4.)); r = U(r, vec2(cap(p, vec3(.74, .36, -.12), vec3(1.12, .52, -.2), .05, .11) + .02, 4.)); r = U(r, vec2(cap(p, vec3(.74, .34, -.12), vec3(1.08, .16, -.22), .05, .1) + .02, 4.));
    float fl = 1e3; fl = smin(cap(p, vec3(-.12, .52, 0.), vec3(-.32, .9, -.08), .2, .05), cap(p, vec3(.1, .52, 0.), vec3(.02, 1.06, -.06), .22, .04), .08); fl = smin(fl, cap(p, vec3(.26, .5, 0.), vec3(.38, .86, -.08), .18, .04), .08); r = U(r, vec2(fl, 5.));
  } else if (who == 2) { // couronne, lunettes relevées
    vec3 h = p - vec3(.0, .72, -.02); h.xy *= R(-.1); float an = atan(h.z, h.x), ra = length(h.xz); float top = .14 + .15 * abs(cos(an * 2.5 + .4)); float cr = max(abs(ra - .36 - h.y * .16) - .035, max(h.y - top, -h.y - .17)) - .022; r = U(r, vec2(cr * .75, 4.)); float q = 1e3; for (int i = 0; i < 5; i++) { float g = (float(i) * PI - .4 + PI * 0.) / 2.5; q = min(q, sph(h - vec3(cos(g) * .42, .32, sin(g) * .42), .062)); } r = U(r, vec2(q, 5.)); r = U(r, vec2(ell(h - vec3(.0, -.03, .4), vec3(.075, .085, .05)), 10.));
  } else if (who == 3) { // cornes et touffe
    vec3 h = s - vec3(.42, .5, 0.); float k = cap(h, vec3(0.), vec3(.17, .2, 0.), .15, .11); k = smin(k, cap(h, vec3(.17, .2, 0.), vec3(.13, .47, .04), .11, .025), .07); r = U(r, vec2(k, 4.)); r = U(r, vec2(tor(h - vec3(.02, .06, 0.), .13, .035), 5.)); r = U(r, vec2(ell(s - vec3(.0, .62, .02), vec3(.13, .2, .13)), 8.));
  } else if (who == 4) { // casque d'aviateur à hélice
    vec3 h = p - vec3(0., .42, -.02); float c0 = max(box(h, vec3(.67, .36, .56), .28), -(h.y)); r = U(r, vec2(c0, 4.)); r = U(r, vec2(max(box(h - vec3(0., .02, 0.), vec3(.69, .3, .58), .26), abs(h.y - .035) - .045), 5.)); r = U(r, vec2(cap(p, vec3(0., .75, 0.), vec3(0., .98, 0.), .04, .04), 9.)); vec3 q = p - vec3(0., 1., 0.); q.xz *= R(.5); q.yz *= R(sign(q.x) * .5); r = U(r, vec2(ell(vec3(abs(q.x) - .25, q.yz), vec3(.25, .035, .1)), 7.)); r = U(r, vec2(sph(p - vec3(0., 1.01, 0.), .075), 5.));
  } else { // oreilles de lapin
    vec3 h = p - vec3(sign(p.x) * .25, .5, -.04); float sg = sign(p.x); h.xy *= R(sg * .16); float bend = sg > 0. ? 1. : 0.; vec3 g = h; if (bend > .5 && g.y > .42) { g.y -= .42; g.xy *= R(1.05); g.yz *= R(-.3); g.y += .42; } float er = ell(g - vec3(0., .38, 0.), vec3(.165, .5, .11)); r = U(r, vec2(er * .8, 1.)); r = U(r, vec2(ell(g - vec3(0., .38, .07), vec3(.095, .38, .06)) * .8, 4.));
  }
  return r;
}
vec3 nor(vec3 p) { vec2 e = vec2(.0016, -.0016); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }
float shadow(vec3 o, vec3 d) { float r = 1., t = .03; for (int i = 0; i < 40; i++) { float h = map(o + d * t).x; r = min(r, 9. * h / t); t += clamp(h, .02, .14); if (r < .01 || t > 2.6) break; } return smoothstep(0., 1., clamp(r, 0., 1.)); }
float occ(vec3 p, vec3 n) { float o = 0., s = 1.; for (int i = 1; i < 7; i++) { float h = .055 * float(i); o += (h - map(p + n * h).x) * s; s *= .78; } return clamp(1. - 1.15 * o, 0., 1.); }

vec3 iris() { return who == 0 ? vec3(.0, .32, .75) : who == 1 ? vec3(.35, .05, .02) : who == 2 ? vec3(.42, .13, .0) : who == 3 ? vec3(.95, .55, .0) : who == 4 ? vec3(.0, .3, .55) : vec3(.55, .04, .38); }
// Couleur, brillance
vec4 skin(vec3 p, float id) {
  vec3 B = body();
  if (id == 1.) { vec3 c = B; c = mix(c, min(B * 1.35 + .05, 1.), smoothstep(.2, .7, p.y) * .4); c = mix(c, B * B * .8 + B * .12, smoothstep(-.1, -.8, p.y) * .45);
    vec3 m = p - vec3(who == 0 ? .05 : 0., -.24, .5); bool open = (pose < 2 && who != 1) || win();
    if (open && p.z > .2) { float w = win() ? .27 : who == 2 || who == 0 ? .21 : .15, h = win() ? .27 : who == 2 ? .13 : .15; float e = length((m.xy - vec2(0., .05)) / vec2(w, h)); if (e < 1.03 && m.y < .06 && p.z < .515) { c = vec3(.13, .004, .035); if (m.y > (win() ? -.012 : .0) ) c = vec3(.98, .97, .93); float tg = length((m.xy - vec2(.0, -h * .8 + .03)) / vec2(w * .72, h * .62)); if (tg < 1.) c = vec3(1., .16, .2); } }
    if (!open && p.z > .4) { float x = abs(m.x), y = m.y - (sad() ? -.05 : .0) + (sad() ? x * x * 2.2 : -(m.x * .16 + m.x * m.x * 1.1)); if (x < (sad() ? .15 : .17) && abs(y) < .022 * sqrt(max(0., 1. - x * x / .033))) c = INK * 2.; if (who == 1 && !sad()) { vec2 t = m.xy - vec2(.105, -.022); if (abs(t.x) + max(t.y, -t.y * .7) * .8 < .034 && t.y < .03) c = vec3(1.); } }
    if (who == 5 || who == 2) { vec2 k = vec2(abs(p.x) - .43, p.y + .1); if (p.z > .3) c = mix(c, vec3(1., .08, .16), .5 * smoothstep(.13, .03, length(k * vec2(1., 1.35)))); }
    return vec4(c, .5); }
  if (id == 2.) return vec4(.93, .95, 1., .35);
  if (id == 3.) { bool one = who == 3; vec3 e = p - (one ? vec3(0., .17, .47) : vec3(sign(p.x) * .235, .13, .49)); vec2 lk = win() ? vec2(0., .01) : sad() ? vec2(0., -.06) : who == 1 ? vec2(-.02, -.025) : vec2(.035, -.0); vec2 q = e.xy - lk - (one ? vec2(0.) : vec2(-sign(p.x) * .03, 0.)); float R0 = one ? .185 : .125, d = length(q * vec2(1., .93)); vec3 c = vec3(1.); c *= mix(vec3(.72, .78, .98), vec3(1.), smoothstep(.22, .02, e.y)); if (d < R0) { c = iris() * mix(1.7, .5, smoothstep(-R0, R0, q.y)); c = mix(c, INK, smoothstep(R0 * .8, R0 * .93, d)); if (d < R0 * .6) c = INK * .6; }
    vec2 g = q - vec2(-.36, .42) * R0; if (length(g) < R0 * .34) c = vec3(1.9); g = q - vec2(.36, -.42) * R0; if (length(g) < R0 * .17) c = vec3(1.5); return vec4(c, .9); }
  if (id == 8.) return vec4(B * .62 + B * B * .1, .35);
  if (id == 9.) return vec4(who == 0 && abs(p.x) > .55 || who == 0 && p.y > .55 ? vec3(.035, .03, .1) : INK * 2.5 + body() * .06, .45);
  if (id == 6.) return vec4(.95, .95, 1., .3);
  if (id == 7.) return vec4(who == 0 ? vec3(1., .2, .02) : who == 1 ? vec3(.05, .05, .16) : who == 2 ? vec3(.55, .06, .85) : who == 3 ? vec3(.0, .72, .6) : who == 4 ? vec3(1., .5, .0) : vec3(.35, .1, .95), .5);
  if (id == 4.) return who == 0 ? vec4(1., .2, .02, .35) : who == 1 ? vec4(.06, .06, .2, .3) : who == 2 ? vec4(1., .42, .0, 1.) : who == 3 ? vec4(mix(vec3(1., .72, .35), vec3(1., .95, .8), smoothstep(.55, .95, p.y)), .5) : who == 4 ? vec4(1., .06, .12, .55) : vec4(1., .62, .76, .3);
  if (id == 5.) return who == 0 ? vec4(1., .75, .05, .4) : who == 1 ? vec4(mix(vec3(1., .28, .0), vec3(1., .8, .06), smoothstep(.55, .98, p.y)), .5) : who == 2 ? vec4(1., .08, .3, 1.) : who == 3 ? vec4(1., .55, .0, 1.) : vec4(1., .78, .05, .5);
  return who == 0 ? vec4(1., .75, .05, .6) : vec4(.0, .7, 1., 1.);
}
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * res) / res.y; float yaw = cam.x, pit = cam.y, zoom = cam.z; vec3 ta = eye0;
  vec3 ro = vec3(0., 0., 7.), rd = normalize(vec3(uv * zoom, -1.9 * 1.)); ro.yz *= R(-pit); rd.yz *= R(-pit); ro.xz *= R(yaw); rd.xz *= R(yaw); ro += ta;
  float t = 4.4, md = 1e3, mt = t; vec2 h; bool hit = false; for (int i = 0; i < 170; i++) { h = map(ro + rd * t); float px = h.x / t; if (px < md) { md = px; mt = t; } if (h.x < .0008 * t * .35) { hit = true; break; } t += h.x * .72; if (t > 10.) break; }
  float unit = zoom / (1.9 * res.y), w = rimPx * unit; // un pixel, puis l'épaisseur du trait
  vec4 o = vec4(0.);
  if (hit) {
    vec3 p = ro + rd * t, n = nor(p), v = -rd; vec4 k = skin(p, h.y); vec3 L = normalize(vec3(-.55, .95, .85)); L.xz *= R(yaw * .55); float sh = shadow(p + n * .012, L), ao = occ(p, n), nl = dot(n, L), dif = smoothstep(-.12, .75, nl) * mix(.35, 1., sh);
    vec3 c = k.rgb, deep = c * c * .55 + c * .18; deep = mix(deep, deep * vec3(.75, .7, 1.35), .5); vec3 lit = mix(deep, c * 1.12, dif) ; lit += c * vec3(.32, .5, .95) * .32 * smoothstep(-.2, 1., n.y) * ao; lit += c * vec3(1., .55, .4) * .12 * smoothstep(.1, -1., n.y);
    lit *= mix(vec3(.5, .42, .72), vec3(1.), ao); vec3 H = normalize(L + v); float s = pow(max(dot(n, H), 0.), mix(18., 95., k.a)) * k.a * sh; lit += vec3(1., .97, .9) * s * (h.y == 3. ? .5 : .75);
    float fr = pow(1. - max(dot(n, v), 0.), 3.); vec3 rl = normalize(vec3(.9, .35, -.75)); rl.xz *= R(yaw * .55); lit += (c * .7 + .3) * fr * smoothstep(.0, .7, dot(n, rl)) * 1.25 * ao; lit += c * fr * .22; 
    lit = lit / (1. + max(0., max(lit.r, max(lit.g, lit.b)) - 1.) * .55); o = vec4(pow(clamp(lit, 0., 1.), vec3(1. / 2.2)), 1.);
  } else { float a = 1. - smoothstep(w - unit, w + unit, md); o = vec4(pow(INK, vec3(1. / 2.2)), a); }
  frag = o;
}
