#!/usr/bin/env python3
"""Share images (og:image, 1200x630) for the best/ pages: best/img/og/<slug>.jpg, one per page.

  python3 scripts/build-best-og.py      run after scripts/build-best.mjs; reads each page's <h1>

Draws the page's own H1 on the site's navy with the app icon, so a shared link says which page it is. Needs Pillow
and the Noto fonts (fonts-noto-core on Debian and Mint). Self-hosted output only: nothing is fetched.
"""
import html, re, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'best/img/og'
FONTS = Path('/usr/share/fonts/truetype/noto')
W, H = 1200, 630
NAVY, TEAL, INK, MUTE = (5, 13, 30), (45, 212, 191), (255, 255, 255), (184, 201, 230)


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def wrap(draw, text, f, width):
    lines, line = [], ''
    for w in text.split():
        trial = f'{line} {w}'.strip()
        if draw.textlength(trial, font=f) <= width or not line:
            line = trial
        else:
            lines.append(line)
            line = w
    return lines + [line]


def base():
    im = Image.new('RGB', (W, H), NAVY)
    glow = Image.new('RGB', (W, H), NAVY)
    g = ImageDraw.Draw(glow)
    g.ellipse((-200, -260, 700, 520), fill=(10, 60, 70))
    g.ellipse((700, 260, 1500, 900), fill=(14, 34, 80))
    return Image.blend(im, glow.filter(ImageFilter.GaussianBlur(140)), 0.9)


def icon(size):
    src = Image.open(ROOT / 'assets/surfacing-mental-health-symptom-tracker-icon-512.png').convert('RGBA').resize((size, size), Image.LANCZOS)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=255)
    src.putalpha(Image.composite(src.getchannel('A'), mask, mask))
    return src


def card(title, eyebrow):
    im = base()
    d = ImageDraw.Draw(im)
    ic = icon(120)
    im.paste(ic, (80, 80), ic)
    d.text((222, 104), 'Surfacing', font=font('NotoSans-Bold.ttf', 40), fill=INK)
    d.text((224, 156), eyebrow, font=font('NotoSans-Bold.ttf', 22), fill=TEAL)
    size = 76
    while True:
        f = font('NotoSerif-Bold.ttf', size)
        lines = wrap(d, title, f, W - 160)
        if len(lines) <= 3 or size <= 48:
            break
        size -= 4
    y = 250
    for ln in lines:
        d.text((80, y), ln, font=f, fill=INK)
        y += int(size * 1.15)
    d.text((80, H - 92), 'Price, account, privacy label and clinician report, side by side. With sources.', font=font('NotoSans-Regular.ttf', 26), fill=MUTE)
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pages = sorted((ROOT / 'best').glob('*.html'))
    if not pages:
        sys.exit('no best/*.html: run scripts/build-best.mjs first')
    for p in pages:
        h = p.read_text()
        h1 = html.unescape(re.sub(r'<[^>]+>', '', re.search(r'<h1>(.*?)</h1>', h, re.S).group(1))).strip()
        eb = html.unescape(re.sub(r'<[^>]+>', '', re.search(r'<p class="bp-eyebrow">(.*?)</p>', h, re.S).group(1))).strip().upper()
        card(h1, eb).save(OUT / f'{p.stem}.jpg', quality=86, optimize=True, progressive=True)
    print(f'best/img/og: {len(pages)} share images')


if __name__ == '__main__':
    main()
