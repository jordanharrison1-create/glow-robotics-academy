# Small copies of the scene pictures, for lists and thumbnails. Run it again after new artwork: python3 scripts/small-art.py
from PIL import Image
import glob, os, re
os.makedirs('public/art/s', exist_ok=True)
for old in glob.glob('public/art/s/*'): os.remove(old)
for f in sorted(glob.glob('public/art/*.webp')):
    name = os.path.basename(f)
    if not re.match(r'(m\d+|bot-\w+|warehouse|port|hospital|farm|garden|rescue|track|wind|plant|factory|home|street)\.webp$', name): continue
    i = Image.open(f).convert('RGBA')
    k = 360 / max(i.size)
    i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS).save('public/art/s/' + name, quality=80, alpha_quality=85, method=6)
