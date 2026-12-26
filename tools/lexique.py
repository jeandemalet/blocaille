"""Fabrique web/data/lexique.bin, la liste des mots acceptés par les jeux de lettres.

    python tools/lexique.py <dossier contenant fr_FR.dic et fr_FR.aff>

Source : dictionnaire orthographique « Moderne » 3.8 de Dicollecte (Olivier R.), licences MPL 1.1, GPL 2 et LGPL 2.1.
Toutes les formes fléchies de 2 à 12 lettres, sans accents, dans un automate minimal : trois octets par arc
(cible << 7 | lettre << 2 | fin de mot << 1 | dernier arc du nœud), la racine dans les trois premiers octets.
"""
import collections, pathlib, re, sys, unicodedata

LONG = 12
UNITS = '''ab ac ad ag am ba be ca cd ch cr co cf cc sm fr fm ga gd ge hf hg ho ir kr li lr lv mc md mn mo mt nb nd np pa pb pd pm po pr pu ra rb rh rn sb sc sg sn st tb tc ti tl tm xe yb zn zr bi br dy er fe ar at us id vs is ny kn gr ua oc of kt ft lb oz pc px pt ph dt hp hs ks lm lx ms ns ps cs ds ts ha hm dm km cm mm nm kg dg cg mg kl hl dl cl ml zg yd yg ym yl zl zm no ko ex
acd agr alm alx atm avr bau ber ccd cgr clm clx dag dal das dcd dgr dlm dlx dpi dyn etc fcd flm flx hcd hlm hlx hpz jan kat kcd klm klx kpc lat lev mcd mlm mlx mth ncd nlm nlx nov oct pcd plm plx ppb ppm pts reg rel sen sep soc tec tep tex ycd ylm ylx zcd zlm zlx dec bea zoe usa eth gus
janv conf info litt sept regs dacd aber math'''.split()
BAD = re.compile(r'^(a|c|d|da|f|h|k|m|n|p|y|z|g|t|e)?(cal|mol|kat|var|bit)$')
KEEP = {'cal', 'mol', 'var', 'bit', 'amol', 'info', 'infos', 'math', 'maths', 'sept', 'ex', 'no', 'ha', 'or', 'of', 'dag'} - {'no', 'of', 'dag', 'amol'}
flat = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.replace('œ', 'oe').replace('æ', 'ae')) if not unicodedata.combining(c))
WORD = re.compile(r'[a-zàâäçéèêëîïôöùûüÿœæ]+')


def forms(folder):
    """Déplie les règles d'affixes Hunspell."""
    rules = collections.defaultdict(list)
    for line in open(folder / 'fr_FR.aff', encoding='utf8'):
        p = line.split()
        if len(p) < 4 or p[0] not in ('SFX', 'PFX') or (p[2] in 'YN' and p[3].isdigit() and len(p) == 4): continue
        add, _, more = p[3].partition('/'); add = '' if add == '0' else add; cond = p[4] if len(p) > 4 else '.'
        rules[p[1]].append((p[0], '' if p[2] == '0' else p[2], add, more, re.compile(cond + '$' if p[0] == 'SFX' else '^' + cond)))
    flags = lambda s: [s[i:i + 2] for i in range(0, len(s), 2)]

    def tails(w, F, deep=0):
        for f in F:
            for kind, cut, add, more, rx in rules.get(f, ()):
                if kind != 'SFX' or "'" in add or not w.endswith(cut) or not rx.search(w): continue
                n = (w[:-len(cut)] if cut else w) + add; yield n, flags(more)
                if more and deep < 2: yield from tails(n, flags(more), deep + 1)

    def heads(w, F):
        for f in F:
            for kind, cut, add, more, rx in rules.get(f, ()):
                if kind == 'PFX' and WORD.fullmatch(add or 'a') and w.startswith(cut) and rx.search(w): yield add + w[len(cut):]

    out = set()
    for i, line in enumerate(open(folder / 'fr_FR.dic', encoding='utf8')):
        w, _, F = (line.split() or [''])[0].partition('/'); F = flags(F)
        if not i or '{}' in F or not WORD.fullmatch(w): continue
        for x, G in ([] if '()' in F else [(w, [])]) + list(tails(w, F)):
            if '()' not in G: out.update(y for y in [x, *heads(x, F)] if WORD.fullmatch(y))
    return out


def graph(words):
    """Automate minimal d'une liste triée : un nœud est (fin de mot, {lettre: nœud})."""
    root = [False, {}]; reg = {}; path = [root]; done = ''
    def close(d):
        while len(path) > d + 1:
            n = path.pop(); path[-1][1][done[len(path) - 1]] = reg.setdefault((n[0], tuple((c, id(k)) for c, k in sorted(n[1].items()))), n)
    for w in words:
        i = 0
        while i < min(len(w), len(done)) and w[i] == done[i]: i += 1
        close(i); done = w
        for c in w[i:]: path.append([False, {}])
        path[-1][0] = True
    close(0); return root


def pack(root):
    order, seen, todo = [], {}, [root]
    while todo:
        n = todo.pop()
        if id(n) in seen or not n[1]: continue
        seen[id(n)] = 1; order.append(n); todo.extend(n[1].values())
    at = 1
    for n in order: seen[id(n)] = at; at += len(n[1])
    out = bytearray(seen[id(root)].to_bytes(3, 'little'))
    for n in order:
        E = sorted(n[1].items())
        for j, (c, k) in enumerate(E): out += ((seen.get(id(k), 0) if k[1] else 0) << 7 | (ord(c) - 97) << 2 | k[0] << 1 | (j == len(E) - 1)).to_bytes(3, 'little')
    return bytes(out)


if __name__ == '__main__':
    ban = set(UNITS) - KEEP
    W = sorted({w for w in map(flat, forms(pathlib.Path(sys.argv[1]))) if 2 <= len(w) <= LONG and re.search('[aeiouy]', w) and w not in ban and (w in KEEP or not BAD.match(w))})
    out = pathlib.Path(__file__).resolve().parent.parent / 'web/data/lexique.bin'; out.parent.mkdir(exist_ok=True); b = pack(graph(W)); out.write_bytes(b); print(len(W), 'mots,', len(b), 'octets')
    if len(sys.argv) > 2: pathlib.Path(sys.argv[2]).write_text('\n'.join(W), encoding='utf8')
