"""Publie une version de Blocaille depuis l'ordinateur (pas de GitHub Actions).

    py tools/release.py --notes "Ce qui change"        version suivante (1.0.3 -> 1.0.4)
    py tools/release.py --version 1.2.0 --notes "..."  numéro choisi

1. version écrite dans le jeu, l'application et le cache hors ligne, syntaxe vérifiée ;
2. APK release (R8, signé avec la clé hors dépôt ~/.signing/blocaille) ;
3. commit, étiquette vX.Y.Z, push ; le dossier web/ part sur la branche gh-pages (GitHub Pages : iPhone et navigateurs) ;
4. publication GitHub avec Blocaille.apk et latest.json, que l'application lit pour se mettre à jour ;
5. tout est relu en ligne.

Le jeton GitHub vient de Git (gestionnaire d'identifiants), il n'est jamais affiché.
"""
import argparse, hashlib, json, os, re, subprocess, time, urllib.error, urllib.request, uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROPS, WEB = ROOT / 'android/gradle.properties', ROOT / 'web'
APK = ROOT / 'android/app/build/outputs/apk/release/app-release.apk'
REPO, SITE = 'jeandemalet/blocaille', 'https://jeandemalet.github.io/blocaille/'
ENV = dict(os.environ, JAVA_HOME=str(Path.home() / '.jdks/jdk-17.0.21+9'))
APKSIGNER = Path(os.environ['LOCALAPPDATA']) / 'Android/Sdk/build-tools/34.0.0/apksigner.bat'
API = 'https://api.github.com'


def run(*cmd, cwd=ROOT, **kw):
    print('>', ' '.join(str(c) for c in cmd), flush=True)
    return subprocess.run([str(c) for c in cmd], cwd=cwd, check=True, **kw)


def rewrite(path, *pairs):
    t = path.read_text(encoding='utf-8')
    for pattern, new in pairs:
        t, n = re.subn(pattern, lambda _: new, t, flags=re.M)
        if n != 1:
            raise SystemExit(f'ARRET : {pattern} introuvable dans {path.name}')
    path.write_text(t, encoding='utf-8', newline='\n')


def read_version():
    t = PROPS.read_text(encoding='utf-8')
    return re.search(r'^blocaille\.versionName=(.+)$', t, re.M).group(1).strip(), int(re.search(r'^blocaille\.versionCode=(\d+)$', t, re.M).group(1))


def write_version(name, code):
    rewrite(PROPS, (r'^blocaille\.versionName=.*$', f'blocaille.versionName={name}'), (r'^blocaille\.versionCode=.*$', f'blocaille.versionCode={code}'))
    rewrite(WEB / 'js/version.js', (r"^export const VERSION = .*$", f"export const VERSION = '{name}';"))
    files = ['./'] + sorted(f.relative_to(WEB).as_posix() for f in WEB.rglob('*') if f.is_file() and f.name not in ('sw.js', '.nojekyll', 'OFL.txt', 'LICENCE.txt', 'index.html'))
    rewrite(WEB / 'index.html', (r'^<link rel="modulepreload".*$', ''.join(f'<link rel="modulepreload" href="{f}">' for f in files if f.endswith('.js') and f != 'js/app.js')))  # tout le code part en une fois
    rewrite(WEB / 'sw.js', (r'^const VERSION = .*$', f"const VERSION = '{name}', FILES = {json.dumps(files)};"))


def news(name):
    """L'entrée de cette version dans web/data/nouveautes.json : obligatoire, c'est ce que l'application montre après la mise à jour."""
    path = WEB / 'data/nouveautes.json'
    e = json.loads(path.read_text(encoding='utf-8'))[0]
    if e['version'] != name or not (e['lignes'] or e.get('jeux')):
        raise SystemExit(f'ARRET : ajoute la version {name} en tête de {path.relative_to(ROOT)}')
    rewrite(path, (r'(?<="version": "' + re.escape(name) + r'", "date": ")[0-9-]+', time.strftime('%Y-%m-%d')))
    return ' '.join(([f"{e['jeux']} nouveaux jeux, dont {', '.join(e['dont'])}."] if e.get('jeux') else []) + [l['texte'] + '.' for l in e['lignes']])


def build():
    for f in WEB.rglob('*.js'):
        subprocess.run(['node', '--check', str(f)], check=True)
    run(ROOT / 'android/gradlew.bat', ':app:assembleRelease', '--console=plain', '-q', cwd=ROOT / 'android', env=ENV)
    out = subprocess.run([str(APKSIGNER), 'verify', '--print-certs', str(APK)], capture_output=True, text=True, env=ENV)
    if out.returncode or 'CN=Blocaille' not in out.stdout:
        raise SystemExit('ARRET : signature inattendue\n' + out.stdout + out.stderr)


def token():
    out = subprocess.run(['git', 'credential', 'fill'], input='protocol=https\nhost=github.com\n\n', capture_output=True, text=True, cwd=ROOT)
    m = re.search(r'^password=(.+)$', out.stdout, re.M)
    if not m:
        raise SystemExit('ARRET : aucun accès GitHub enregistré dans Git')
    return m.group(1).strip()


def api(method, url, body=None, data=None, kind='application/json'):
    req = urllib.request.Request(url if url.startswith('http') else API + url, method=method, data=data if data is not None else json.dumps(body).encode() if body else None)
    req.add_unredirected_header('Authorization', 'Bearer ' + token())
    req.add_header('Accept', 'application/vnd.github+json')
    req.add_header('Content-Type', kind)
    with urllib.request.urlopen(req, timeout=600) as r:
        raw = r.read()
    return json.loads(raw) if raw else {}


def ensure_repo():
    try:
        repo = api('GET', f'/repos/{REPO}')
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
        repo = api('POST', '/user/repos', {'name': REPO.split('/')[1], 'private': False, 'homepage': SITE, 'description': 'Cent vingt-cinq petits jeux de blocs à plusieurs, côte à côte, sur Android et iPhone.', 'has_wiki': False, 'has_projects': False})
        print('Dépôt créé :', REPO)
    if repo['private']:
        raise SystemExit('ARRET : le dépôt devrait être public')
    if subprocess.run(['git', 'remote', 'get-url', 'origin'], cwd=ROOT, capture_output=True).returncode:
        run('git', 'remote', 'add', 'origin', f'https://github.com/{REPO}.git')


def pages():
    sha = subprocess.run(['git', 'subtree', 'split', '--prefix', 'web'], cwd=ROOT, check=True, capture_output=True, text=True).stdout.strip()
    run('git', 'push', 'origin', f'{sha}:refs/heads/gh-pages')
    try:
        api('GET', f'/repos/{REPO}/pages')
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
        api('POST', f'/repos/{REPO}/pages', {'source': {'branch': 'gh-pages', 'path': '/'}})
        print('GitHub Pages activé')


def publish(name, code, notes):
    data = APK.read_bytes()
    manifest = dict(version=name, versionCode=code, file='Blocaille.apk', sha256=hashlib.sha256(data).hexdigest(), size=len(data), notes=notes or None)
    # Brouillon tant que les deux fichiers ne sont pas en place : l'application ne voit jamais une version incomplète.
    rel = api('POST', f'/repos/{REPO}/releases', {'tag_name': 'v' + name, 'name': f'Blocaille {name}', 'body': notes or name, 'draft': True})
    up = rel['upload_url'].split('{')[0] + '?name='
    api('POST', up + 'Blocaille.apk', data=data, kind='application/vnd.android.package-archive')
    api('POST', up + 'latest.json', data=json.dumps(manifest, ensure_ascii=False).encode())
    api('PATCH', rel['url'], {'draft': False, 'make_latest': 'true'})
    return manifest


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Blocaille', 'Cache-Control': 'no-cache'}), timeout=300) as r:
        return r.read()


def check(name, manifest):
    """Relecture publique, par les mêmes adresses que les joueurs."""
    base = f'https://github.com/{REPO}/releases/latest/download/'
    for i in range(60):  # GitHub peut servir l'ancienne redirection plusieurs minutes
        try:
            if json.loads(get(base + 'latest.json')) == manifest and hashlib.sha256(get(base + 'Blocaille.apk')).hexdigest() == manifest['sha256']:
                break
        except urllib.error.HTTPError:
            pass
        time.sleep(5)
    else:
        raise SystemExit('ERREUR : l\'APK en ligne ne correspond pas')
    print('APK :', base + 'Blocaille.apk')
    for i in range(60):
        try:
            if all(get(SITE + f + '?' + uuid.uuid4().hex) == (WEB / f).read_bytes() for f in ('js/version.js', 'sw.js', 'js/app.js')):
                break
        except urllib.error.HTTPError:
            pass
        time.sleep(10)
    else:
        raise SystemExit('ERREUR : le site en ligne n\'est pas à jour')
    print('Site :', SITE)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--notes', default='')
    p.add_argument('--version')
    a = p.parse_args()
    old, code = read_version()
    parts = old.split('.')
    name = a.version or '.'.join(parts[:-1] + [str(int(parts[-1]) + 1)])
    auto = news(name)
    a.notes = a.notes or auto
    write_version(name, code + 1)
    try:
        build()
    except BaseException:
        write_version(old, code)
        raise
    ensure_repo()
    run('git', 'add', '-A')
    run('git', 'commit', '-q', '-m', f'Blocaille {name}' + (f'\n\n{a.notes}' if a.notes else '') + '\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>')
    run('git', 'tag', 'v' + name)
    run('git', 'push', '-u', 'origin', 'main')
    run('git', 'push', 'origin', 'v' + name)
    pages()
    check(name, publish(name, code + 1, a.notes))
    print(f'Blocaille {name} ({code + 1}) publiée.')


if __name__ == '__main__':
    main()
