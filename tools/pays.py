"""Les pièces du puzzle des pays : web/js/core/pays.js, à partir de Natural Earth (domaine public), au format TopoJSON « countries-50m.json ».
   python tools/pays.py chemin/countries-50m.json
Les frontières communes sont simplifiées une seule fois : deux voisins se touchent toujours exactement."""
import json, sys, math
from collections import Counter
D = json.load(open(sys.argv[1], encoding='utf8')); sx, sy = D['transform']['scale']; tx, ty = D['transform']['translate']
ARCS = []
for a in D['arcs']:
    x = y = 0; l = []
    for p in a: x += p[0]; y += p[1]; l.append((x * sx + tx, y * sy + ty))
    ARCS.append([(x + 360, y) if x < -168 and y > 60 else (x, y) for x, y in l])  # la Tchoukotka passe l'antiméridien
G = {g['properties']['name']: g for g in D['objects']['countries']['geometries']}
polys = lambda g: g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
def ring(ids):
    o = []
    for i in ids: l = ARCS[i] if i >= 0 else ARCS[~i][::-1]; o += l if not o else l[1:]
    return o
def area(r): return sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r))) / 2
def flat(r): k = math.cos(math.radians(sum(p[1] for p in r) / len(r))); return abs(area(r)) * k
def join(rings):
    """Réunit des anneaux voisins : l'arc commun disparaît, on recoud le reste."""
    c = Counter(i for r in rings for i in r); keep = [i for r in rings for i in r if ~i not in c]
    end = lambda i: (ARCS[i][0], ARCS[i][-1]) if i >= 0 else (ARCS[~i][-1], ARCS[~i][0]); out = []
    while keep:
        r = [keep.pop(0)]
        while end(r[-1])[1] != end(r[0])[0]:
            j = next((k for k in keep if end(k)[0] == end(r[-1])[1]), None)
            if j is None: raise SystemExit('anneau ouvert')
            keep.remove(j); r.append(j)
        out.append(r)
    return out
def sahara():
    """Le Maroc s'arrête au parallèle 27° 40' : au sud, le Sahara occidental reste une terre sans nom. On coupe la côte, et on trace la ligne."""
    Y = 27.6667; r = max(join([p[0] for n in ('Morocco', 'W. Sahara') for p in polys(G[n])]), key=lambda r: flat(ring(r))); o = []
    end = lambda i: (ARCS[i][0], ARCS[i][-1]) if i >= 0 else (ARCS[~i][-1], ARCS[~i][0]); coast = []
    for i in r:
        l = ARCS[i] if i >= 0 else ARCS[~i][::-1]; cut = [z for z in range(1, len(l)) if (l[z - 1][1] - Y) * (l[z][1] - Y) < 0 and l[z][0] < -11]
        if not cut: o.append(i); continue
        z = cut[0]; a, b = l[z - 1], l[z]; t = (Y - a[1]) / (b[1] - a[1]); p = (a[0] + (b[0] - a[0]) * t, Y); ARCS.append(l[:z] + [p]); ARCS.append([p] + l[z:]); o += [len(ARCS) - 2, len(ARCS) - 1]; coast.append(p)
    assert len(coast) == 1; p = coast[0]; tri = min((end(i)[0] for i in o), key=lambda q: abs(q[1] - Y) + abs(q[0] + 8.67)); print('triple point', tri, 'côte', p)
    ARCS.append([p, tri]); L = len(ARCS) - 1; z = next(k for k, i in enumerate(o) if end(i)[0] == p); o = o[z:] + o[:z]; k = next(k for k, i in enumerate(o) if end(i)[0] == tri); A, B = o[:k] + [~L], [L] + o[k:]
    north, south = (A, B) if sum(q[1] for q in ring(A)) / len(ring(A)) > sum(q[1] for q in ring(B)) / len(ring(B)) else (B, A); return {'Morocco': [north], 'W. Sahara': [south]}
def crimea(): return next(p[0] for p in polys(G['Russia']) if all(32 < x < 37 and 44 < y < 46.6 for x, y in ring(p[0])))
def outer(name):
    """Les contours extérieurs d'un pays, sans ses enclaves."""
    if name in SAHARA: return SAHARA[name]
    if name == 'Somalia': return join([p[0] for n in ('Somalia', 'Somaliland') for p in polys(G[n])])
    if name == 'Ukraine':
        try: return join([p[0] for p in polys(G['Ukraine'])] + [crimea()])
        except StopIteration: pass
    if name == 'French Guiana': return [p[0] for p in polys(G['France']) if -56 < ring(p[0])[0][0] < -50]
    l = [p[0] for p in polys(G[name])]
    return [r for r in l if ring(r)[0][0] > -10] if name == 'France' else l
def thin(l, tol, k):
    """Douglas et Peucker, en degrés, la longitude resserrée selon la latitude."""
    if len(l) < 3: return l
    a, b = l[0], l[-1]; best, at = -1, 0
    for i in range(1, len(l) - 1):
        px, py = (l[i][0] - a[0]) * k, l[i][1] - a[1]; bx, by = (b[0] - a[0]) * k, b[1] - a[1]; L = bx * bx + by * by
        t = max(0, min(1, (px * bx + py * by) / L)) if L else 0; d = math.hypot(px - t * bx, py - t * by)
        if d > best: best, at = d, i
    return [a, b] if best < tol else thin(l[:at + 1], tol, k)[:-1] + thin(l[at:], tol, k)
SAHARA = sahara()
MAPS = json.load(open(__file__.replace('pays.py', 'pays.json'), encoding='utf8'))
out = []
for key, M in MAPS.items():
    w, e, s, n = M['box']; tol, res, mini = M['tol'], M['res'], M['mini']; used = {}; rows = []
    names = [(fr, en, d) for d, l in enumerate(M['pays']) for fr, en in l.items()]; mute = [('', en, 0) for en in M['fond']]
    for fr, en, d in names + mute:
        R = [(flat(ring(r)), r) for r in outer(en)]; top = max(a for a, _ in R); keep = []
        for a, r in sorted(R, key=lambda e: -e[0]):
            pts = ring(r)
            if a < max(mini, top * M['part']) and a < top: continue
            if max(p[0] for p in pts) < w or min(p[0] for p in pts) > e or max(p[1] for p in pts) < s or min(p[1] for p in pts) > n: continue
            keep.append(r)
        for r in keep:
            for i in r: used.setdefault(i if i >= 0 else ~i, len(used))
        rows.append((fr, d, keep))
    arcs = [None] * len(used); npt = 0
    for i, j in used.items():
        l = ARCS[i]; k = math.cos(math.radians(sum(p[1] for p in l) / len(l))); closed = l[0] == l[-1]
        if closed: far = max(range(len(l)), key=lambda q: math.hypot(l[q][0] - l[0][0], l[q][1] - l[0][1])); t = thin(l[:far + 1], tol, k)[:-1] + thin(l[far:], tol, k)
        else: t = thin(l, tol, k)
        q = [(round(x / res), round(y / res)) for x, y in t]; q = [p for z, p in enumerate(q) if z == 0 or p != q[z - 1]]
        if len(q) == 1: q *= 2
        npt += len(q); o = [f'{q[0][0]} {q[0][1]}'] + [f'{b[0] - a[0]} {b[1] - a[1]}' for a, b in zip(q, q[1:])]; arcs[j] = ' '.join(o)
    code = lambda r: '.'.join(str(used[i]) if i >= 0 else '-' + str(used[~i]) + '_' for i in r)
    land = '|'.join(f"{fr};{d};{','.join(code(r) for r in keep)}" for fr, d, keep in rows)
    out.append(f"  {key}: read({json.dumps(M['box'])}, {res}, `{land}`,\n    `{'|'.join(arcs)}`),"); print(key, len(names), 'pays', len(arcs), 'arcs', npt, 'points')
# Les silhouettes à dessiner d'un seul trait : le plus grand morceau, posé dans un carré de 200, la longitude resserrée à sa latitude.
FORMES = json.load(open(__file__.replace('pays.py', 'formes.json'), encoding='utf8')); forms = []; big = lambda rs: max(rs, key=lambda r: flat(ring(r)))
for d, l in enumerate(FORMES['formes']):
    for fr, en in l.items():
        if en in FORMES['union']: r = big(join([p[0] for n in FORMES['union'][en] for p in ([(q,) for q in outer(n)])]))
        elif en == 'Corse': r = max((q[0] for q in polys(G['France']) if 8 < ring(q[0])[0][0] < 10 and ring(q[0])[0][1] < 43.2), key=lambda q: flat(ring(q)))
        elif en == 'Sicile': r = max((q[0] for q in polys(G['Italy']) if 12 < ring(q[0])[0][0] < 16 and ring(q[0])[0][1] < 38.4), key=lambda q: flat(ring(q)))
        elif en == 'Sardaigne': r = max((q[0] for q in polys(G['Italy']) if 8 < ring(q[0])[0][0] < 10 and ring(q[0])[0][1] < 41.4), key=lambda q: flat(ring(q)))
        else: r = big(outer(en))
        pts = ring(r)[:-1]; la = [y for _, y in pts]; k = math.cos(math.radians((max(la) + min(la)) / 2)); P = [(x * k, -y) for x, y in pts]; x0, x1, y0, y1 = min(p[0] for p in P), max(p[0] for p in P), min(p[1] for p in P), max(p[1] for p in P); S = max(x1 - x0, y1 - y0)
        P = [((x - (x0 + x1) / 2) / S * 200 + 100, (y - (y0 + y1) / 2) / S * 200 + 100) for x, y in P]; far = max(range(len(P)), key=lambda q: math.dist(P[q], P[0])); T = 2.2
        t = thin(P[:far + 1], T, 1)[:-1] + thin(P[far:] + P[:1], T, 1)[:-1]; forms.append(f"{fr};{d};{' '.join(f'{round(x)} {round(y)}' for x, y in t)}")
print(len(forms), 'silhouettes', sum(len(f) for f in forms), 'octets')
js = """// Les pays, comme les pièces d'un puzzle : des arcs communs aux voisins, puis pour chaque pays son nom, sa difficulté de 0 à 2 et ses contours.
// Tracés Natural Earth, domaine public, simplifiés par tools/pays.py. Un pays sans nom fait le fond de la carte.
const read = (box, res, pays, arcs) => {
  const A = arcs.split('|').map(s => { const v = s.split(' ').map(Number), l = []; let x = 0, y = 0; for (let i = 0; i < v.length; i += 2) { x += v[i]; y += v[i + 1]; l.push([+(x * res).toFixed(3), +(y * res).toFixed(3)]); } return l; });
  const ring = s => s.split('.').flatMap((e, i) => { const l = e.endsWith('_') ? [...A[+e.slice(1, -1)]].reverse() : A[+e]; return l.slice(+!!i); }), key = s => s.split('.').map(e => Math.abs(parseInt(e)));
  return { box, arcs: A, pays: pays.split('|').map(s => { const [n, d, r] = s.split(';'); return { n, d: +d, r: r.split(',').map(ring), a: r.split(',').flatMap(key) }; }) };
};
export const PAYS = {
""" + '\n'.join(out) + '\n};\n/** Des silhouettes à tracer d\'un trait, dans un carré de 200 : nom, difficulté, points. */\nexport const FORMES = `' + '|'.join(forms) + "`.split('|').map(s => { const [n, d, p] = s.split(';'), v = p.split(' ').map(Number); return { n, d: +d, p: Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]) }; });\n"
open(__file__.replace('tools\\pays.py', 'web/js/core/pays.js').replace('tools/pays.py', 'web/js/core/pays.js'), 'w', encoding='utf8', newline='\n').write(js); print(len(js), 'octets')
