"""Path-traced pictures of the robot family and their places, from the .glb files family.mjs saves.
python family.py size samples glbdir outdir name..."""
import sys, os, time, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bot import *
import bot, bpy
from scenes import slab, lights, root
GROUND = {'m2': ('#7fc95a', .85, '#1c2b63'), 'm5': ('#c5d0df', .8, '#ffbf2e'), 'm6': ('#dfe6f0', .5, '#ff6f5b'), 'm8': ('#eef2f8', .32, '#1c2b63'), 'm10': ('#f1d3a6', .45, '#27b9c0'), 'wind': ('#7fc95a', .85, '#1c2b63'), 'plant': ('#dfe6f0', .5, '#ff6f5b'), 'factory': ('#eef2f8', .32, '#1c2b63'), 'home': ('#f1d3a6', .45, '#27b9c0'), 'street': ('#c5d0df', .8, '#ffbf2e')}
SCALE = {'m2': 2.4, 'm5': 2.5, 'm6': 2.3, 'm8': 2.5, 'm10': 2.4, 'wind': 3.9, 'plant': 3.6, 'factory': 3.7, 'home': 3.9, 'street': 3.7}
def load(path, width):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.type != 'MESH': continue
        d = o.data; bpy.context.view_layer.objects.active = o
        for p in d.polygons: p.use_smooth = False
        if d.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
        w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0002
        v = o.modifiers.new('b', 'BEVEL'); v.width = .006 if min(o.dimensions) > .03 else .002; v.segments = 3; v.limit_method = 'ANGLE'; v.angle_limit = math.radians(50)
        d.shade_smooth() if hasattr(d, 'shade_smooth') else None
        for p in d.polygons: p.use_smooth = True
        n = o.modifiers.new('n', 'WEIGHTED_NORMAL'); n.keep_sharp = True
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        b = next((x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        if b and b.inputs['Roughness'].default_value < .6: b.inputs['Coat Weight'].default_value = .3; b.inputs['Coat Roughness'].default_value = .1
    return [o for o in new if o.parent is None]
def bounds():
    lo, hi = Vector((9e9,)*3), Vector((-9e9,)*3); dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            for c in o.bound_box:
                q = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, q)); hi = Vector(map(max, hi, q))
    return lo, hi
a = sys.argv[1:]; size, samples, src, out = int(a[0]), int(a[1]), a[2], a[3]
for name in a[4:]:
    t = time.time(); reset(); bot._m.clear()
    tops = load(f'{src}/{name}.glb', 1); bpy.context.view_layer.update()
    place = name in GROUND
    g = group('all', None)
    for o in tops: o.parent = g
    if place:
        k = 2.3 / SCALE[name]; g.scale = (k, k, k); r = root(); col, ro, ed = GROUND[name]
        slab(r, mat('ground', col, ro, coat=.3 if ro < .6 else 0, bump=.15 if ro < .6 else .5), edge=mat('edge', ed, .4, coat=.4))
        shadow_floor().location.z = -.125; lights(); camera((-2.9, 4.0, 2.75), (0, 0, .3), {'wind': 46, 'factory': 47, 'm8': 35, 'm10': 46, 'm5': 50, 'm2': 52, 'm6': 52}.get(name, 57))
        if name in ('wind', 'factory', 'm8', 'm10', 'm5'): bpy.context.scene.camera.data.shift_y = .16 if name == 'm8' else .1
    else:
        lo, hi = bounds(); s = 1.5 / max(hi - lo); g.scale = (s, s, s); c = (lo + hi) / 2 * s; g.location = (-c.x, -c.y, -lo.z * s)
        h = (hi.z - lo.z) * s; shadow_floor(); lights()
        camera((-2.6, 4.2, 1.5 + h * .5), (0, 0, h * .5), 66 if h < 1.1 else 80)
    setup(size, size, samples); bpy.context.scene.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True); print('DONE', name, round(time.time() - t), flush=True)
