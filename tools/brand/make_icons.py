"""Write every icon size from the two renders of tools/brand/icon.svg (full, and art only on transparent).
usage: python3 make_icons.py FULL_1024.png ART_1024.png   (renders come from tools/brand/render.js)"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[2]
full = Image.open(sys.argv[1]).convert('RGBA'); art = Image.open(sys.argv[2]).convert('RGBA')
BG = (12, 14, 19, 255)

def fit(img, size): return img.resize((size, size), Image.LANCZOS)
def onto(bg_img, art_img, size, scale):
    """art scaled by `scale` and centred on a background of `size`"""
    base = bg_img.resize((size, size), Image.LANCZOS) if bg_img is not None else Image.new('RGBA', (size, size), (0, 0, 0, 0))
    a = art_img.resize((round(size * scale),) * 2, Image.LANCZOS); o = (size - a.size[0]) // 2
    base.alpha_composite(a, (o, o)); return base

# web
fit(full, 512).save(ROOT / 'icon-512.png'); fit(full, 192).save(ROOT / 'icon-192.png'); fit(full, 180).convert('RGB').save(ROOT / 'icon-180.png')
onto(Image.new('RGBA', (1024, 1024), BG), art, 512, 0.78).save(ROOT / 'icon-maskable-512.png')   # inside the maskable safe circle
# Google Play store icon: 512x512, full bleed (Play rounds the corners itself)
out = ROOT / 'tools' / 'brand' / 'out'; out.mkdir(parents=True, exist_ok=True)
fit(full, 512).save(out / 'play-icon-512.png')
# Android launcher icons
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for d, k in dens.items():
    dirp = ROOT / 'native' / 'res' / f'mipmap-{d}'; dirp.mkdir(parents=True, exist_ok=True)
    s = round(48 * k); legacy = fit(full, s); legacy.save(dirp / 'ic_launcher.png')
    m = Image.new('L', (s, s), 0); ImageDraw.Draw(m).ellipse((0, 0, s - 1, s - 1), fill=255)
    rnd = Image.new('RGBA', (s, s), (0, 0, 0, 0)); rnd.paste(fit(full, s), (0, 0), m); rnd.save(dirp / 'ic_launcher_round.png')
    fs = round(108 * k); onto(None, art, fs, 0.70).save(dirp / 'ic_launcher_foreground.png')   # adaptive icon: art inside the 66% safe zone
# splash (Capacitor drawable): dark field, the art in the middle
onto(Image.new('RGBA', (1280, 1280), BG), art, 1280, 0.42).convert('RGB').save(ROOT / 'native' / 'res' / 'drawable' / 'splash.png')
# iPhone (Capacitor iOS): one 1024 app icon with no transparency (App Store rule; iOS rounds the corners),
# and the launch screen, the art in the middle of the dark field (Capacitor's 2732 square, cropped to fit)
ios = ROOT / 'native' / 'ios'; ios.mkdir(parents=True, exist_ok=True)
flat = Image.new('RGBA', (1024, 1024), BG); flat.alpha_composite(fit(full, 1024)); flat.convert('RGB').save(ios / 'AppIcon-1024.png')
onto(Image.new('RGBA', (2732, 2732), BG), art, 2732, 0.20).convert('RGB').save(ios / 'splash-2732.png')
print('icons written')
