"""Turns the shots from badges.cjs into the web files: python3 scripts/pictures/badges.py <shots> public/art/badge
Finished ones are cropped to a shared square. Drawings become a white line on nothing, used as a mask so CSS can colour them."""
import glob, os, sys
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
def edge(f, cut):
    a = np.asarray(Image.open(f).convert('RGBA')).astype(float)
    a[..., :3] *= a[..., 3:] / 255
    d = np.zeros(a.shape[:2])
    d[:, 1:] = np.abs(a[:, 1:] - a[:, :-1]).max(2)
    d[1:] = np.maximum(d[1:], np.abs(a[1:] - a[:-1]).max(2))
    return np.clip((d - cut) / 40, 0, 1)
BOX = (10, 20, 630, 640)
for f in sorted(glob.glob(f'{src}/*.png')):
    n = os.path.basename(f)[:-4]
    if n.endswith('id'): continue
    if n.endswith('way'):
        n = n[:-3]
        e = np.maximum(edge(f, 38), edge(f'{src}/{n}id.png', 14))
        im = Image.fromarray((e * 255).astype('uint8')).crop(BOX).resize((300, 300), Image.LANCZOS).point(lambda v: min(255, int(v * 1.5)))
        im = Image.merge('RGBA', [Image.new('L', im.size, 255)] * 3 + [im])
        n = n.replace('rank--', 'rank-').replace('-0', '') + '-line'
    else: im = Image.open(f).convert('RGBA').crop(BOX).resize((300, 300), Image.LANCZOS)
    im.save(f'{out}/{n}.webp', quality=84, method=6, alpha_quality=88)
