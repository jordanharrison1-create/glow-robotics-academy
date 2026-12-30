"""Makes the two sheets of photographed surfaces the 3D places wear (src/three/surface.ts).

Every photograph is CC0: Poly Haven (through the npm package fitout-assets 1.2.0) and Poly Haven / ambientCG (through
aframe-enviropacks 0.10.0). The grass and the cardboard are drawn here. Credits are in public/art/world/CREDITS.txt.

  python3 -I scripts/surfaces.py <folder of fitout webp maps> <aframe-enviropacks asset folder>

Colour is stored as a ratio to the photograph's own average, so 128 means "leave the paint as it is": a wall keeps the
colour the game gives it and takes everything else from the photograph.
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates

FIT, ENV = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/art/world')
S, COLS, ROWS = 512, 4, 5
rs = np.random.RandomState(4)

def load(p, crop=None, turn=False, size=S):
    im = Image.open(p).convert('RGB')
    if crop: w, h = im.size; im = im.crop([int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)])
    if turn: im = im.transpose(Image.ROTATE_90)
    return np.asarray(im.resize((size, size), Image.LANCZOS), float)

def ratio(c, keep=1.0, flat=0.0, gain=1.0):
    """Divide by the average. keep: how much of its own hue stays. flat: evens out big light and dark patches."""
    if flat:
        big = np.stack([gaussian_filter(c[:, :, i], 60, mode='wrap') for i in range(3)], 2)
        c = c / (big * flat + c.mean((0, 1)) * (1 - flat)) * c.mean((0, 1))
    m = c.mean((0, 1)); r = c / m
    g = (c @ [.3, .59, .11])[:, :, None] / (m @ [.3, .59, .11])
    r = g * (1 - keep) + r * keep
    return np.clip(((r - 1) * gain + 1) * 128, 0, 255)

def normal_from(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 * k
    n = np.stack([-gx, gy, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n[:, :, :2] * 127.5 + 127.5

def turn_n(n):  # the picture turned a quarter to the left: its directions turn too
    n = n - 127.5
    return np.stack([-n[:, :, 1], n[:, :, 0], n[:, :, 2]], 2) + 127.5

def fit(n, turn=False, crop=None, **k):
    o = load(f'{FIT}/{n}__orm.webp', crop, turn)
    nn = load(f'{FIT}/{n}__nor.webp', crop, turn)
    if turn: nn = turn_n(nn)
    return ratio(load(f'{FIT}/{n}__col.webp', crop, turn), **k), nn[:, :, :2], o[:, :, 1]
def env(d, col, nor, rough, ao=None, turn=False, crop=None, **k):
    c = load(f'{ENV}/{d}/{col}', crop, turn)
    if ao: c = c * (0.45 + 0.55 * load(f'{ENV}/{d}/{ao}', crop, turn)[:, :, :1] / 255)
    nn = load(f'{ENV}/{d}/{nor}', crop, turn)
    if turn: nn = turn_n(nn)
    return ratio(c, **k), nn[:, :, :2], load(f'{ENV}/{d}/{rough}', crop, turn)[:, :, 0]
def ph(n, ao='ao', **k): return env(f'{n}_2k_jpg', f'{n}_diff_2k.jpg', f'{n}_nor_2k.jpg', f'{n}_rough_2k.jpg', f'{n}_{ao}_2k.jpg', **k)
def seamless(t, w=48):
    """Fades each edge into the opposite one, for a cut-out that no longer repeats."""
    out = []
    for a in t:
        a = a.astype(float)
        for ax in (0, 1):
            a = np.moveaxis(a, ax, 0); b = np.roll(a, S // 2, 0); x = np.minimum(np.arange(S), S - 1 - np.arange(S)); k = np.clip(x / w, 0, 1)
            k = (k * k * (3 - 2 * k)).reshape([-1] + [1] * (a.ndim - 1)); a = np.moveaxis(a * k + b * (1 - k), 0, ax)
        out.append(a)
    return tuple(out)

def grass():
    """Turf from straight above: 30,000 blades laid one over another, those on top the brightest."""
    Z = 2; N = S * Z; c = np.zeros((N, N, 3)); h = np.zeros((N, N))
    c[:] = [52, 50, 34]
    n = 30000; X, Y = rs.rand(2, n) * N; A = rs.rand(n) * 6.283; L = (18 + rs.rand(n) * 34) * Z / 2; B = (rs.rand(n) - .5) * 1.6
    for i in range(n):
        top = i / n; t = np.linspace(0, 1, int(L[i] * 1.5)); a = A[i] + B[i] * t; dx, dy = np.cumsum(np.cos(a)) * L[i] / len(t), np.cumsum(np.sin(a)) * L[i] / len(t)
        w = (1.5 * (1 - t) + .5) * Z / 1.4; v = (.34 + .72 * top) * (.62 + .5 * t) * (.8 + rs.rand() * .4)
        hue = np.array([112, 138, 62]) if rs.rand() > .14 else np.array([168, 156, 96])
        hue = hue * (1 + (rs.rand(3) - .5) * .16)
        for o in np.arange(-w.max(), w.max() + .5, .7):
            k = abs(o) <= w; px = (X[i] + dx - np.sin(a) * o)[k].astype(int) % N; py = (Y[i] + dy + np.cos(a) * o)[k].astype(int) % N
            side = 1 + .16 * np.sign(o); c[py, px] = hue * (v[k] * side)[:, None]; h[py, px] = (top * .8 + t[k] * .3)
    c = np.asarray(Image.fromarray(np.uint8(np.clip(c, 0, 255))).resize((S, S), Image.LANCZOS), float)
    h = np.asarray(Image.fromarray(h.astype('f')).resize((S, S), Image.BOX), float)
    return ratio(c, keep=.75, flat=.7), normal_from(gaussian_filter(h, .7, mode='wrap'), 4), 200 + h * 30

def noise(sx, sy, p=1): return (lambda a: (a - a.mean()) / a.std())(gaussian_filter(rs.rand(S, S), (sy, sx), mode='wrap')) * p
def card():
    """Corrugated board: the flutes just showing through the paper, fibres, and a few dents."""
    x = np.arange(S); fl = np.sin(x / S * 6.283 * 64)[None, :] * np.ones((S, 1)); fib = noise(9, .8) * .6 + noise(.7, 5) * .4; big = noise(50, 50)
    v = 128 * (1 + fl * .02 + fib * .012 + big * .035 + rs.randn(S, S) * .015); fleck = rs.rand(S, S) > .9985
    v = np.where(gaussian_filter(fleck.astype(float), (.4, 1.6), mode='wrap') > .12, v * .86, v)
    return np.stack([v, v, v * .99], 2), normal_from(fl * .5 + fib * .25 + noise(24, 24) * 2.5, .5), np.full((S, S), 215.) + fib * 6
def painted():
    """Sprayed steel after some years outside: orange peel, fine scratches, chips with a dark edge, and streaks below them."""
    peel = noise(1.6, 1.6); v = 128 * (1 + peel * .008 + noise(40, 40) * .03); h = peel * .12; r = 95 + noise(30, 30) * 16 + peel * 3
    im = Image.new('L', (S * 3, S * 3), 0)
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for _ in range(80):
        x, y = rs.rand(2) * S + S; a = rs.randn() * .5 + (1.57 if rs.rand() > .6 else 0); l = 10 + rs.rand() * 80; s = int(60 + rs.rand() * 120)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): d.line([x + ox, y + oy, x + ox + np.cos(a) * l, y + oy + np.sin(a) * l], fill=s, width=1)
    sc = np.asarray(im.crop([S, S, 2 * S, 2 * S]).filter(ImageFilter.GaussianBlur(.5)), float) / 255
    v = v * (1 + sc * .3); r += sc * 70
    chip = (noise(5, 5) + noise(2, 2) * .5 + noise(60, 60) * .8) > 4.3; ed = gaussian_filter(chip.astype(float), 1.1, mode='wrap')
    run = np.zeros((S, S)); src = chip.astype(float)
    for _ in range(70): src = np.roll(src, 1, 0) * .955; run = np.maximum(run, src)
    run = gaussian_filter(run, (3, 1), mode='wrap')
    col = np.stack([v, v, v], 2); rust = np.array([74, 50, 36.])
    col = col * (1 - run[:, :, None] * .35) + np.array([112, 84, 60.]) * run[:, :, None] * .35
    col = np.where(chip[:, :, None], rust * (1 + peel[:, :, None] * .12), col)
    return col, normal_from(h * .6 - ed * 1.6, 1), np.where(chip, 225, r)
def asphalt():
    """Rolled stone chips in tar."""
    from scipy.spatial import cKDTree
    n = 5200; p = rs.rand(n, 2) * S; q = np.concatenate([p + [a, b] for a in (-S, 0, S) for b in (-S, 0, S)]); g = np.stack(np.meshgrid(np.arange(S), np.arange(S)), 2).reshape(-1, 2)
    dd, ii = cKDTree(q).query(g, k=2); e = (dd[:, 1] - dd[:, 0]).reshape(S, S); i = (ii[:, 0] % n).reshape(S, S); tone = .72 + rs.rand(n) ** 2 * .75; hi = rs.rand(n)
    st = np.clip(e / 1.7, 0, 1); v = 128 * (st * tone[i] + (1 - st) * .5) / .82 * (1 + noise(60, 60) * .05); tint = 1 + (rs.rand(n, 3) - .5) * .1
    return np.clip(v[:, :, None] * tint[i], 0, 255), normal_from(st * (.5 + hi[i]), 1.1), 235 - st * 45

LAYERS = [
    ('plaster', lambda: fit('wall.plaster-white', keep=.6, gain=1.5)),
    ('concrete', lambda: fit('floor.concrete', keep=.12, flat=.4, gain=.75)),
    ('brick', lambda: fit('wall.brick-red', keep=.55)),
    ('oldbrick', lambda: fit('wall.brick-white', keep=.8)),
    ('grain', lambda: fit('wall.oak', keep=.7, gain=1.5)),
    ('boards', lambda: ph('brown_planks_04', turn=True, keep=.6)),
    ('cloth', lambda: fit('floor.carpet-wool', keep=.4, gain=1.1)),
    ('brushed', lambda: env('Metal009_2K-JPG', 'Metal009_2K_Color.jpg', 'Metal009_2K_Normal.jpg', 'Metal009_2K_Roughness.jpg', gain=1.5)),
    ('painted', painted),
    ('earth', lambda: ph('forrest_ground_03', ao='AO', keep=.6)),
    ('rough', lambda: ph('aerial_grass_rock', keep=.25, flat=.5)),
    ('bark', lambda: ph('bark_brown_02', keep=.6, crop=(.5, 0, 1, .5))),
    ('rock', lambda: ph('rock_05', keep=.5)),
    ('cast', lambda: fit('wall.concrete', keep=.5, gain=1.2)),
    ('oak', lambda: fit('floor.oak', turn=True, keep=.8, gain=1.2)),
    ('paving', lambda: fit('wall.stone', keep=.45, gain=1.1)),
    ('grass', grass),
    ('card', card),
    ('asphalt', asphalt),
    ('linen', lambda: fit('fabric.linen', keep=.2, gain=1.6)),
]
CUT = {'bark'}
os.makedirs(OUT, exist_ok=True)
C = np.full((ROWS * S, COLS * S, 3), 128.); N = C.copy()
for i, (name, f) in enumerate(LAYERS):
    c, n, r = f()
    if name in CUT: c, n, r = seamless((c, n, r))
    y, x = i // COLS * S, i % COLS * S
    C[y:y + S, x:x + S] = c; N[y:y + S, x:x + S, :2] = n; N[y:y + S, x:x + S, 2] = r
    print(i, name, c.mean().round(1), c.std().round(1), r.mean().round(1))
im = lambda a: Image.fromarray(np.uint8(np.clip(a, 0, 255)))
im(C).save(f'{OUT}/surface.webp', quality=74, method=6)
im(C).resize((COLS * 256, ROWS * 256), Image.LANCZOS).save(f'{OUT}/surface-s.webp', quality=72, method=6)
im(N).save(f'{OUT}/relief.webp', quality=66, method=6)
for f in os.listdir(OUT): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
