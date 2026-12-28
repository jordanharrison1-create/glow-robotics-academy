"""Turns the Blender renders into the pictures the site uses: trims the empty edge, shrinks and saves as WebP.
   python3 scripts/pack-art.py <renders folder> <spin frames folder>"""
import sys, os
from PIL import Image, ImageChops
src, spin = sys.argv[1], sys.argv[2]
USE = {'m0': 'warehouse', 'm1': 'parts', 'm2': 'track', 'm3': 'mow1', 'm4': 'garden', 'm5': 'sense', 'm6': 'rescue', 'm7': 'debug', 'm8': 'python', 'm9': 'mow3', 'm10': 'project', 'm11': 'blackout',
       **{k: k for k in ('warehouse', 'farm', 'hospital', 'port', 'garden', 'rescue', 'track', 'stop', 'debug', 'trophy', 'python', 'studio', 'team')}}
os.makedirs('public/art', exist_ok=True); os.makedirs('public/spin', exist_ok=True)
def save(im, path, side, q=84):
    im.thumbnail((side, side), Image.LANCZOS); im.save(path, 'WEBP', quality=q, alpha_quality=80, method=6)
def soft(im):
    # The shadow under each set fades out before the edge of the picture
    # but solid objects keep their own edge.
    w, h = im.size; e = w // 5; a = im.getchannel('A'); px = a.load()
    for y in range(h):
        for x in range(w):
            v = px[x, y]; d = min(x, w - 1 - x, y, h - 1 - y)
            if 0 < v < 215 and d < e: k = d / e; px[x, y] = int(v * k * k * (3 - 2 * k))
    im.putalpha(a); return im
for name, f in USE.items():
    p = f'{src}/{f}.png'
    if not os.path.exists(p): print('missing', f); continue
    im = Image.open(p).convert('RGBA'); box = im.getchannel('A').point(lambda a: 255 if a > 6 else 0).getbbox(); save(soft(im.crop(box)), f'public/art/{name}.webp', 720)
frames = sorted(x for x in os.listdir(spin) if x.endswith('.png'))
for f in frames: save(Image.open(f'{spin}/{f}').convert('RGBA'), f'public/spin/{f[:-4]}.webp', 640, 78)
if frames: save(Image.open(f'{spin}/{frames[0]}').convert('RGBA'), 'public/art/hero.webp', 700, 86)
if frames: im = Image.open(f'{spin}/{frames[0]}').convert('RGBA'); save(im.crop(im.getchannel('A').point(lambda a: 255 if a > 60 else 0).getbbox()), 'public/art/robot.webp', 640, 86)
print('art', sum(os.path.getsize(f'public/art/{x}') for x in os.listdir('public/art')) // 1024, 'KB, spin', sum(os.path.getsize(f'public/spin/{x}') for x in os.listdir('public/spin')) // 1024, 'KB')
