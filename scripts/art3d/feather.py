# Softens the edge of each robot's shadow, so it fades out instead of stopping in a straight line at the edge of the picture.
# python3 scripts/art3d/feather.py public/art/bot-*.webp   (run once on fresh artwork)
import sys
import numpy as np
from PIL import Image

for f in sys.argv[1:]:
    a = np.array(Image.open(f).convert('RGBA')).astype(float)
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    d = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y])
    ramp = np.clip((d - 4) / 76, 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)
    solid = np.clip((a[..., 3] - 170) / 60, 0, 1)
    a[..., 3] *= solid + (1 - solid) * ramp
    Image.fromarray(a.round().astype('uint8'), 'RGBA').save(f, quality=86, method=6)
