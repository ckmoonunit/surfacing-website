#!/usr/bin/env python3
"""Screenshot strips for the condition pages (12/22): each page shows its condition's App Store screenshots under the
store badges. This turns the store PNGs into small WebPs and writes scripts/condition-shots.json, which
scripts/build-conditions.mjs reads (it never touches the PNG folder itself).

  python3 scripts/build-condition-shots.py            convert what is new, then rerun scripts/build-lang.mjs
  python3 scripts/build-condition-shots.py --status   which languages have complete sets, converting nothing

Source: the custom product page set, SHOTS_SRC (default ~/Pictures/surfacing-store-screenshots/custom-pages-2026-12-19):
  English:   <id>/apple-6.9/0N-<key>.png (1320x2868), captions scripts/captions/<id>.json or scripts/captions.json
  A language: <id>/i18n/<lang>/apple-6.9/0N-<key>.png, captions scripts/captions/i18n/<lang>/<id>.json
A language gets a strip for a condition only when its set is complete (the same shots as English) and captioned;
otherwise that page shows no strip, never English pictures under translated text. Rerun as languages finish.
The last shot of every set (NN-free.png) is the same "free" card for every condition, so the strip leaves it out.
Out: assets/shots/<lang>/<slug>/0N.webp (390 wide) only. Needs Pillow with WebP.
"""
import glob
import json
import os
import re
import shutil
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.expanduser(os.environ.get('SHOTS_SRC', '~/Pictures/surfacing-store-screenshots/custom-pages-2026-12-19'))
OUT = os.path.join(ROOT, 'assets', 'shots')
MANIFEST = os.path.join(ROOT, 'scripts', 'condition-shots.json')
WIDTHS = (390, 780)
FULL_W = 900  # the tap-to-read copy
MAX_1X = 60_000  # bytes: a 390-wide shot over this gets a lower quality
# No strip on these pages for now (operator's brief, 12/22). Their PNGs exist; take an id out to show them.
SKIP = {'bpd', 'schizophrenia'}
FULL_STOP = {'ja': '。', 'zh-Hans': '。', 'zh-Hant': '。'}
DASHES = re.compile('[' + chr(0x2013) + chr(0x2014) + ']')  # barred house-wide


def conditions():
    out = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'scripts', 'conditions', '*.json'))):
        c = json.load(open(f, encoding='utf-8'))
        out.append((c['id'], c['slug']))
    return out


def captions(cid, lang):
    """The caption set for one condition, {key: shot}, or None."""
    base = os.path.join(SRC, 'scripts')
    files = [os.path.join(base, 'captions', f'{cid}.json'), os.path.join(base, 'captions.json')] if lang == 'en' else \
        [os.path.join(base, 'captions', 'i18n', lang, f'{cid}.json'), os.path.join(base, 'captions', 'i18n', lang, 'captions.json')]
    for f in files:
        if not os.path.exists(f):
            continue
        d = json.load(open(f, encoding='utf-8'))
        d = d.get(cid, d) if 'shots' not in d else d
        if 'shots' in d:
            return {s['key']: s for s in d['shots']}
    return None


def alt_of(shot, lang):
    stop = FULL_STOP.get(lang, '.')
    head = ' '.join(x.strip() for x in shot['head'] if x.strip())
    sub = (shot.get('sub') or '').strip()
    end = lambda s: s if not s or re.search(r'[.!?。！？؟]$', s) else s + stop
    text = end(head) + (' ' + end(sub) if sub else '')
    if DASHES.search(text):
        raise SystemExit(f'a dash in a caption ({lang}): {text}')
    return text.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')


def pngs(cid, lang):
    # Real iPhone simulator captures only (12/22): <id>/ios/apple-6.9. The older <id>/apple-6.9 sets were Android
    # captures in Apple frames and must never reach the site.
    d = os.path.join(SRC, cid, 'ios', 'apple-6.9') if lang == 'en' else os.path.join(SRC, cid, 'i18n', lang, 'ios', 'apple-6.9')
    return [f for f in sorted(glob.glob(os.path.join(d, '[0-9][0-9]-*.png'))) if not f.endswith('-free.png')]


def key_of(f):
    return re.match(r'\d\d-(.+)\.png$', os.path.basename(f)).group(1)


def langs():
    found = set()
    for d in glob.glob(os.path.join(SRC, '*', 'i18n', '*', 'ios')):
        d = os.path.dirname(d)
        found.add(os.path.basename(d))
    known = json.load(open(os.path.join(ROOT, 'i18n', 'languages.json'), encoding='utf-8'))
    return ['en'] + sorted(l for l in found if l in known and l != 'en')


def plan():
    """{lang: {slug: (cid, [(png, alt)])}} for every complete, captioned set; notes for the rest."""
    out, notes = {}, []
    for lang in langs():
        for cid, slug in conditions():
            if cid in SKIP:
                continue
            en = [key_of(f) for f in pngs(cid, 'en')]
            files = pngs(cid, lang)
            if not files:
                continue
            if [key_of(f) for f in files] != en:
                notes.append(f'{lang} {slug}: {len(files)} of {len(en)} shots, no strip yet')
                continue
            cap = captions(cid, lang)
            if not cap or any(key_of(f) not in cap for f in files):
                notes.append(f'{lang} {slug}: no captions for every shot, no strip yet')
                continue
            out.setdefault(lang, {})[slug] = (cid, [(f, alt_of(cap[key_of(f)], lang)) for f in files])
    return out, notes


def webp(src, dst, width):
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return os.path.getsize(dst)
    im = Image.open(src).convert('RGB')
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    for q in (80, 74, 68, 62, 56, 50):
        im.save(dst, 'WEBP', quality=q, method=6)
        if width != WIDTHS[0] or os.path.getsize(dst) <= MAX_1X:
            break
    return os.path.getsize(dst)


def main():
    todo, notes = plan()
    if '--status' in sys.argv:
        for lang, pages in todo.items():
            print(f'{lang}: {len(pages)} condition pages have a complete set')
        print('\n'.join(notes))
        return
    manifest, sizes = {}, []
    for lang, pages in todo.items():
        for slug, (cid, shots) in pages.items():
            d = os.path.join(OUT, lang, slug)
            os.makedirs(d, exist_ok=True)
            items = []
            for i, (png, alt) in enumerate(shots, 1):
                # One size only (12/22): the strip shows about 160px wide, and a 2x copy per language would push the
                # site toward GitHub Pages' 1 GB cap once every language has its own shots
                one = os.path.join(d, f'{i:02d}.webp')
                sizes.append(webp(png, one, WIDTHS[0]))
                w, h = Image.open(one).size
                # a sharper copy that only loads when someone taps a shot to read it full screen (12/22)
                webp(png, os.path.join(d, f'{i:02d}-full.webp'), FULL_W)
                items.append({'src': f'/assets/shots/{lang}/{slug}/{i:02d}.webp', 'full': f'/assets/shots/{lang}/{slug}/{i:02d}-full.webp', 'w': w, 'h': h, 'alt': alt})
            manifest.setdefault(lang, {})[slug] = items
    # a set that is no longer complete (or skipped) loses its files, so a page never points at a stale strip
    for d in glob.glob(os.path.join(OUT, '*', '*')):
        lang, slug = d.split(os.sep)[-2:]
        if os.path.isdir(d) and slug not in manifest.get(lang, {}):
            shutil.rmtree(d)
    with open(MANIFEST, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('\n'.join(notes))
    for lang, pages in manifest.items():
        print(f'{lang}: {len(pages)} condition pages with a strip')
    if sizes:
        print(f'390w WebP: {len(sizes)} files, largest {max(sizes) // 1024} KB, average {sum(sizes) // len(sizes) // 1024} KB')
    print('next: SURFACING_APP=<app repo> node scripts/build-lang.mjs (writes the condition pages in every language)')


if __name__ == '__main__':
    main()
