#!/usr/bin/env python3
"""Store facts and listing screenshots for the best/ pages' side-by-side table (scripts/build-best.mjs).

  python3 scripts/fetch-best-store.py            facts only: writes scripts/best-data/table.json
  python3 scripts/fetch-best-store.py --shots    also downloads listing screenshots to best/img/apps/

Every value here is read from a public store page, never typed in by hand:
  App Store (Apple's iTunes Lookup API, https://itunes.apple.com/lookup?id=<id>&country=us): listed or not, price,
    average rating and rating count, the iPhone screenshot URLs (mzstatic.com only).
  App Store page (https://apps.apple.com/us/app/id<id>): the privacy label headings (Data Used to Track You, Data
    Linked to You, Data Not Linked to You, Data Not Collected), read from the page's <h3> headings.
  Google Play page: listed or not, and its "Contains ads" label (Play shows it when the developer declares ads).
An app missing from the US lookup is retried in the store named in competitors.json's platforms line (Australia for
gamblingless), and table.json says which store it came from.
Store and app ids come from each app's source URLs in scripts/compare-data/competitors.json.
Screenshots: the first two iPhone listing shots, saved as WebP at 360 and 720 px wide (best/img/apps/<key>-1.webp,
<key>-1@2x.webp, ...). Raw downloads go to $SHOTS_RAW (default: a temp folder), never the repo.
"""
import json, re, sys, os, io, time, tempfile, datetime, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / 'scripts/compare-data/competitors.json').read_text())
OUT = ROOT / 'scripts/best-data/table.json'
IMG = ROOT / 'best/img/apps'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
SURFACING = {'key': 'surfacing', 'apple': '6764362634', 'play': 'com.surfacing.app'}
PRIVACY = ['Data Used to Track You', 'Data Linked to You', 'Data Not Linked to You', 'Data Not Collected']
SHOTS = '--shots' in sys.argv
RAW = Path(os.environ.get('SHOTS_RAW') or tempfile.mkdtemp(prefix='best-shots-'))


def get(url, binary=False):
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en-US'})
            with urllib.request.urlopen(req, timeout=40) as r:
                b = r.read()
                return 200, (b if binary else b.decode('utf8', 'replace'))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return 404, None
            time.sleep(2 * (i + 1))
        except Exception:
            time.sleep(2 * (i + 1))
    return 0, None


def ids(app):
    s = json.dumps(app)
    a = re.search(r'apps\.apple\.com/[^"]*?id(\d+)', s)
    p = re.search(r'play\.google\.com/store/apps/(?:details|datasafety)\?id=([\w.]+)', s)
    return a and a.group(1), p and p.group(1)


apps = [dict(SURFACING)] + [{'key': a['key'], 'apple': ids(a)[0], 'play': ids(a)[1], 'platforms': a.get('platforms', {}).get('v', '')}
                            for a in DATA['apps'] if a.get('available')]
today = datetime.date.today().isoformat()
want = [a['apple'] for a in apps if a['apple']]
lookup = {}
for i in range(0, len(want), 100):
    code, body = get(f'https://itunes.apple.com/lookup?id={",".join(want[i:i + 100])}&country=us&entity=software')
    if code != 200:
        sys.exit('iTunes lookup failed')
    for r in json.loads(body)['results']:
        lookup[str(r['trackId'])] = (r, 'us')
for a in apps:
    if a['apple'] and a['apple'] not in lookup and 'Australia' in a.get('platforms', ''):
        code, body = get(f'https://itunes.apple.com/lookup?id={a["apple"]}&country=au&entity=software')
        rs = json.loads(body)['results'] if code == 200 else []
        if rs:
            lookup[a['apple']] = (rs[0], 'au')

out = {'_about': 'Store facts for the side-by-side table on best/*.html, written by scripts/fetch-best-store.py from the '
                 'iTunes Lookup API, each app\'s App Store page (privacy label headings) and its Google Play page (listed, '
                 '"Contains ads"). Never edit by hand; rerun the script.', 'checked': today, 'apps': {}}
for a in apps:
    k = a['key']
    row = {'appStoreId': a['apple'], 'playId': a['play']}
    hit = lookup.get(a['apple'] or '')
    if hit:
        r, cc = hit
        row['appStore'] = {'country': cc, 'url': f'https://apps.apple.com/{cc}/app/id{a["apple"]}',
                           'lookup': f'https://itunes.apple.com/lookup?id={a["apple"]}&country={cc}',
                           'price': r.get('price'), 'formattedPrice': r.get('formattedPrice'),
                           'rating': round(r['averageUserRating'], 2) if r.get('userRatingCount') else None,
                           'ratingCount': r.get('userRatingCount', 0),
                           'screenshotUrls': [u for u in r.get('screenshotUrls', []) if re.match(r'^https://[\w.-]+\.mzstatic\.com/', u)][:2]}
        code, html = get(row['appStore']['url'])
        heads = sorted(set(re.findall(r'<h3 class="[^"]*">(Data [A-Za-z ]+)</h3>', html or '')) & set(PRIVACY), key=PRIVACY.index)
        row['appStore']['privacy'] = heads or None
    else:
        row['appStore'] = None
    if a['play']:
        url = f'https://play.google.com/store/apps/details?id={a["play"]}&hl=en_US&gl=US'
        code, html = get(url)
        row['play'] = {'url': url, 'listed': code == 200, 'containsAds': ('>Contains ads<' in html) if code == 200 else None}
        if code not in (200, 404):
            row['play'] = {'url': url, 'listed': None, 'containsAds': None}
    else:
        row['play'] = None
    row['checked'] = today
    out['apps'][k] = row
    print(k, 'apple' if row['appStore'] else '-', (row['appStore'] or {}).get('privacy'), 'play' if row['play'] and row['play']['listed'] else '-', flush=True)

if SHOTS:
    from PIL import Image
    IMG.mkdir(parents=True, exist_ok=True)
    RAW.mkdir(parents=True, exist_ok=True)
    for k, row in out['apps'].items():
        if k == 'surfacing' or not row['appStore']:
            continue
        files = []
        for n, u in enumerate(row['appStore']['screenshotUrls'], 1):
            big = re.sub(r'/[^/]+$', '/720x0w.png', u)
            code, b = get(big, binary=True)
            if code != 200:
                continue
            (RAW / f'{k}-{n}.png').write_bytes(b)
            im = Image.open(io.BytesIO(b)).convert('RGB')
            sizes = {}
            for w, suffix, q in ((360, '', 78), (720, '@2x', 70)):
                h = round(im.height * w / im.width)
                small = im.resize((w, h), Image.LANCZOS)
                f = IMG / f'{k}-{n}{suffix}.webp'
                small.save(f, 'WEBP', quality=q, method=6)
                while f.stat().st_size > 60_000 and q > 40:
                    q -= 8
                    small.save(f, 'WEBP', quality=q, method=6)
                sizes[w] = (f.name, h, f.stat().st_size)
            files.append({'src': f'img/apps/{sizes[360][0]}', 'full': f'img/apps/{sizes[720][0]}', 'w': 360, 'h': sizes[360][1], 'from': u})
        row['shots'] = files
        print('shots', k, len(files), flush=True)
elif OUT.exists():
    old = json.loads(OUT.read_text())['apps']
    for k, row in out['apps'].items():
        if old.get(k, {}).get('shots'):
            row['shots'] = old[k]['shots']

OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
print(f'{OUT.relative_to(ROOT)}: {len(out["apps"])} apps, checked {today}')
