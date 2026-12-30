"""Cuts the views of a robot out of its spec sheet and lays them side by side as the picture its 3D model wears.
The paper and the outline round each view go, and the robot's own colours are carried outwards in their place, so
nothing white can show at an edge.
  python3 skin.py <sheet.png> <out.webp> <scale> <x0,y0,x1,y1[,keep boxes...]> ...     (boxes in sheet pixels)
  A view that starts with 'e' takes only paper that reaches the edge of the box, for robots that are nearly white.
  'p:x0,y0,x1,y1,x' after a view paints a box of it over, with the usual colour at x: for a hand in front of a leg.
  'c:x0,y0,x1,y1,r,g,b' paints it one colour."""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sheet, out, scale, *views = sys.argv[1:]
im = Image.open(sheet).convert('RGB'); s = float(scale); done = []
for v in views:
    if v[0] == 'p':
        a, b, c, d, e = [float(q) for q in v[2:].split(',')]; q = done[-1]; r = q[int((b - y0) * s):int((d - y0) * s), int((e - x0) * s):int((e - x0) * s) + 5].mean(1, keepdims=True); r[:] = np.median(r, axis=0)
        q[int((b - y0) * s):int((d - y0) * s), int((a - x0) * s):int((c - x0) * s)] = r; continue
    if v[0] == 'c':
        a, b, c, d, *rgb = [float(q) for q in v[2:].split(',')]; done[-1][int((b - y0) * s):int((d - y0) * s), int((a - x0) * s):int((c - x0) * s)] = rgb; continue
    only = v[0] == 'e'; v = v.lstrip('e')
    n = [float(q) for q in v.split(',')]; x0, y0, x1, y1 = n[:4]; keep = [n[i:i + 4] for i in range(4, len(n), 4)]
    a = im.crop((int(x0), int(y0), int(x1), int(y1))).resize((round((x1 - x0) * s), round((y1 - y0) * s)), Image.LANCZOS)
    p = np.asarray(a).astype(float); lo, hi = p.min(2), p.max(2)
    paper = (lo > (236 if only else 218)) & (hi - lo < (12 if only else 26))
    for kx0, ky0, kx1, ky1 in keep: paper[int((ky0 - y0) * s):int((ky1 - y0) * s), int((kx0 - x0) * s):int((kx1 - x0) * s)] = False
    lab, m = nd.label(paper)
    size = nd.sum(paper, lab, range(1, m + 1)); big = np.isin(lab, 1 + np.flatnonzero(size > 60 * s * s))
    if only: big = np.isin(lab, [i for i in np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])) if i] + list(1 + np.flatnonzero(size > 3000 * s * s)))
    edge = nd.binary_dilation(big, iterations=max(2, round(3.4 * s)))
    i = nd.distance_transform_edt(edge, return_distances=False, return_indices=True)
    q = p[i[0], i[1]]
    soft = nd.gaussian_filter(q, (2.2 * s, 2.2 * s, 0)); q = np.where(edge[..., None], soft, q)
    # Far from the robot nothing is ever looked up, so it is plain and takes no room
    far = nd.distance_transform_edt(big) / s; k = np.clip((far - 12) / 6, 0, 1)[..., None]
    done.append(q * (1 - k) + 44 * k)
h = max(q.shape[0] for q in done); w = sum(q.shape[1] for q in done)
sheet = np.zeros((h, w, 3)); x = 0
for q in done: sheet[:q.shape[0], x:x + q.shape[1]] = q; print('view', x, 0, q.shape[1], q.shape[0]); x += q.shape[1]
print('sheet', w, h)
o = Image.fromarray(sheet.clip(0, 255).astype('uint8')); o.save(out, quality=86, method=6)
