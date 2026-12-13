# Home hero: the 11/24 store set's raw entry capture in the same phone treatment as the old hero
# (824x1547 transparent WebP, phone body at 86..738 x 86..1461, thin blue ring, soft navy shadow).
import sys
from PIL import Image, ImageDraw, ImageFilter
src, out_webp, out_jpg = sys.argv[1:4]
W, H = 824, 1547
BX0, BY0, BX1, BY1 = 86, 86, 738, 1461          # phone body, as in the old hero
BEZ = 20; SR = 60                                # bezel and screen corner radius
cap = Image.open(src).convert('RGB')             # 1440x3120
bgc = cap.getpixel((720, 60))
# status bar: drop the 100 raw rows and rebuild a 130-row band with time and icons moved in from the corners
sb = cap.crop((0, 0, 1440, 100))
band = Image.new('RGB', (1440, 130), bgc)
band.paste(sb.crop((0, 0, 400, 100)), (110, 22))
band.paste(sb.crop((1040, 0, 1440, 100)), (1040 - 110, 22))
raw = Image.new('RGB', (1440, 130 + 3020), bgc)
raw.paste(band, (0, 0)); raw.paste(cap.crop((0, 100, 1440, 3120)), (0, 130))
sw = BX1 - BX0 - 2 * BEZ
sh = BY1 - BY0 - 2 * BEZ
scr = raw.resize((sw, round(sw * raw.size[1] / raw.size[0])), Image.LANCZOS)
if scr.size[1] > sh: scr = scr.crop((0, 0, sw, sh))
canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
shadow = Image.new('L', (W, H), 0)
ImageDraw.Draw(shadow).rounded_rectangle([BX0, BY0 + 14, BX1, BY1 + 14], radius=SR + BEZ, fill=200)
shadow = shadow.filter(ImageFilter.GaussianBlur(38))
canvas.paste(Image.new('RGBA', (W, H), (3, 9, 20, 255)), (0, 0), shadow)
body = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(body)
d.rounded_rectangle([BX0, BY0, BX1, BY1], radius=SR + BEZ, fill=(5, 13, 22, 255), outline=(54, 70, 110, 255), width=3)
canvas = Image.alpha_composite(canvas, body)
m = Image.new('L', scr.size, 0)
ImageDraw.Draw(m).rounded_rectangle([0, 0, scr.size[0] - 1, scr.size[1] - 1], radius=SR, fill=255)
oy = BY0 + BEZ + (sh - scr.size[1]) // 2
canvas.paste(scr, (BX0 + BEZ, oy), m)
canvas.save(out_webp, 'WEBP', quality=86, method=6)
flat = Image.new('RGB', (W, H), (6, 13, 31)); flat.paste(canvas, (0, 0), canvas)
flat.save(out_jpg, 'JPEG', quality=86, optimize=True, progressive=True)
print(scr.size, oy)
