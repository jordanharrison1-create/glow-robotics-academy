"""One picture for each part in Build the Robot. Run: python parts.py OUTDIR   (needs bpy)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from bot import reset, robot, light, camera, world, setup, shoot, V
SHOW = {'hub': ('hub', 'screen'), 'motors': ('motors',), 'wheels': ('wl', 'wr'), 'caster': ('caster',), 'distance': ('distance',), 'colour': ('colour',), 'bumper': ('bumper',)}
out = sys.argv[1]
for k, keep in SHOW.items():
    reset(); R, P = robot()
    for n, g in P.items():
        if n not in keep:
            for o in list(g.children_recursive): bpy.data.objects.remove(o)
    if k == 'wheels': P['wl'].location = V(-.11, .13, -.05); P['wr'].location = V(.11, .13, .08)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in R.children_recursive if o.type != 'EMPTY' for c in o.bound_box]
    mid = Vector([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)]); size = max((p - mid).length for p in pts)
    d = Vector((-1.5, 2.1, 1.5) if k != 'caster' else (-1.6, -1.8, .9)).normalized()
    c = camera(mid + d * 4, mid); c.data.type = 'ORTHO'; c.data.ortho_scale = size * 2.0
    for loc, e, s, col in (((-2, 1.2, 3), 95, 1.6, (1, 1, 1)), ((2.4, 2, 1.4), 45, 2, (.8, .9, 1)), ((0, -3, 2), 45, 1.5, (1, .9, .8))): light('AREA', loc, e, s, col, tuple(mid))
    world((.85, .92, 1), .7); setup(300, 300, 64); shoot(os.path.join(out, k + '.png'))
