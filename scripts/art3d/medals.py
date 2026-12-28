"""Enamel medals, one per badge. Run: python medals.py OUTDIR [id ...]   (needs bpy)"""
import bpy, math, sys, os
C = lambda h: tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4)) + (1,)
TEAL, CORAL, AMBER, BLUE, LIME, NAVY = '22b3b8', 'f4705c', 'f7ad1c', '5b74f0', 'a5cf2b', '1a2a6c'
def arc(x, y, r, a, b, n=28): return [(x + r * math.cos(math.radians(a + (b - a) * i / n)), y + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
def ring(x, y, r): return ('o', arc(x, y, r, 0, 360)[:-1])
def disc(x, y, r): return ('f', arc(x, y, r, 0, 360)[:-1])
def star(x, y, r): return ('f', [(x + (r if i % 2 == 0 else r * .46) * math.sin(math.pi * i / 5), y + (r if i % 2 == 0 else r * .46) * math.cos(math.pi * i / 5)) for i in range(10)])
def box(x0, y0, x1, y1): return ('f', [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
S = lambda *p: ('s', list(p))
# f = solid shape, s = open line, o = closed line. The drawing area is about -0.6 to 0.6.
M = {
 'first-run': (TEAL, [('f', [(-.12, .42), (.52, 0), (-.12, -.42)]), S((-.56, .22), (-.32, .22)), S((-.62, 0), (-.32, 0)), S((-.56, -.22), (-.32, -.22))]),
 'engineer': (CORAL, [('o', [(.52 * math.cos(math.radians(60 * i)), .52 * math.sin(math.radians(60 * i))) for i in range(6)]), ring(0, 0, .22)]),
 'on-the-mark': (AMBER, [ring(0, 0, .5), ring(0, 0, .27), disc(0, 0, .09)]),
 'loop': (BLUE, [S(*arc(0, 0, .42, 65, 355)), ('f', [(.2, -.1), (.66, -.1), (.43, .22)])]),
 'planner': (TEAL, [S((-.4, -.42), (-.4, -.1), *arc(-.2, -.1, .2, 180, 90, 8), (.2, .1), *arc(.2, .3, .2, -90, 0, 8), (.4, .4)), disc(-.4, -.44, .13), ring(.4, .42, .13)]),
 'sensor': (CORAL, [('o', arc(-.3, -.32, .17, 90, 270, 14) + arc(.3, -.32, .17, -90, 90, 14)), disc(-.27, -.32, .06), disc(.27, -.32, .06), S(*arc(0, -.36, .52, 58, 122)), S(*arc(0, -.36, .82, 58, 122))]),
 'decider': (BLUE, [S((0, -.52), (0, -.12)), S((-.4, .3), (0, -.12), (.4, .3)), ('f', [(-.58, .2), (-.52, .5), (-.24, .44)]), ('f', [(.58, .2), (.52, .5), (.24, .44)])]),
 'detective': (LIME, [ring(-.1, .12, .34), S((.15, -.13), (.5, -.48))]),
 'python': (NAVY, [S((-.46, .34), (-.1, 0), (-.46, -.34)), S((.06, -.34), (.5, -.34))]),
 'autonomy': (LIME, [S((-.48, -.4), (-.48, .2), *arc(-.32, .2, .16, 180, 0, 10), (-.16, -.2), *arc(0, -.2, .16, 180, 360, 10), (.16, .2), *arc(.32, .2, .16, 180, 0, 10), (.48, -.2)), ('f', [(.27, -.16), (.69, -.16), (.48, -.46)])]),
 'designer': (AMBER, [disc(0, .27, .2), ('f', [(-.42, -.46), (.42, -.46)] + arc(0, -.44, .42, 0, 180))]),
 'showcase': (CORAL, [box(-.5, -.46, -.24, -.12), box(-.12, -.46, .12, .04), box(.24, -.46, .5, -.26), star(0, .38, .22)]),
 'comeback': (BLUE, [S((-.3, -.46), (-.3, .1), *arc(0, .1, .3, 180, 0, 14), (.3, -.1)), ('f', [(.06, -.08), (.54, -.08), (.3, -.44)])]),
 'perfect': (AMBER, [star(0, .16, .42), star(-.42, -.34, .2), star(.42, -.34, .2)]),
 'stretch': (LIME, [S((-.36, .06), (0, .42), (.36, .06)), S((-.36, -.3), (0, .06), (.36, -.3))]),
 'streak5': (TEAL, [box(-.55 + i * .23, -.42, -.55 + i * .23 + .1, -.26 + i * .17) for i in range(5)]),
 'closer': (NAVY, [ring(0, 0, .48), S((-.22, 0), (-.05, -.18), (.24, .16))]),
 'fluent': (CORAL, [S((-.18, .48), *arc(-.2, .32, .16, 90, 180, 6), (-.36, .14), (-.52, 0), (-.36, -.14), *arc(-.2, -.32, .16, 180, 270, 6), (-.18, -.48)), S((.18, .48), *arc(.2, .32, .16, 90, 0, 6), (.36, .14), (.52, 0), (.36, -.14), *arc(.2, -.32, .16, 0, -90, 6), (.18, -.48)), disc(0, 0, .09)]),
 'blackout': (NAVY, [('f', [(.12, .6), (-.38, -.08), (-.04, -.08), (-.12, -.6), (.38, .1), (.04, .1)])]),
}
WIRE = .072
def mat(name, col, rough, metal=0, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = C(col); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal; b['Coat Weight'].default_value = coat; b['Coat Roughness'].default_value = .06
    return m
def curve(pts, z, ext, bev, m, fill, closed=True, wire=0):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D' if fill else '3D'
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = closed
    for p, (x, y) in zip(s.points, pts): p.co = (x, y, 0, 1)
    if fill: c.fill_mode = 'BOTH'; c.extrude = ext; c.bevel_depth = bev; c.bevel_resolution = 4
    else: c.bevel_depth = wire; c.bevel_resolution = 8; c.use_fill_caps = True
    o = bpy.data.objects.new('c', c); o.location.z = z; o.data.materials.append(m); bpy.context.collection.objects.link(o); return o
def hexa(r, soft=.2):
    out = []
    for i in range(6):
        a = math.radians(30 + 60 * i); x, y = (r - soft / math.cos(math.radians(30))) * math.cos(a), (r - soft / math.cos(math.radians(30))) * math.sin(a)
        out += arc(x, y, soft, 60 * i, 60 * i + 60, 8)
    return out
def light(loc, e, size, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); o.location = loc
    from mathutils import Vector
    o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
def render(k, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tone, parts = M[k]; sc = bpy.context.scene
    dark = tone == NAVY
    rim = mat('rim', 'e9edf6' if dark else NAVY, .16 if dark else .3, 1 if dark else .55, .6); en = mat('en', tone, .32, 0, 1); top = mat('top', 'e6ebf5', .22, .0, .8)
    root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root)
    obs = [curve(hexa(1.0), 0, .1, .05, rim, True), curve(hexa(.86, .16), .1, .06, .012, en, True), ]
    obs.append(curve(hexa(.9, .17), .15, 0, 0, rim, False, True, .045))
    for kind, pts in parts:
        pts = [(x * .84, y * .84) for x, y in pts]
        if kind == 'f': obs.append(curve(pts, .19, .035, .035, top, True))
        else: obs.append(curve(pts, .19, 0, 0, top, False, kind == 'o', WIRE))
        if kind == 's':
            turn = lambda a, b, c: abs((math.atan2(c[1] - b[1], c[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi) % (2 * math.pi) - math.pi)
            for x, y in [q for i, q in enumerate(pts) if i in (0, len(pts) - 1) or turn(pts[i - 1], q, pts[i + 1]) > .5]:   # round ends and corners
                bpy.ops.mesh.primitive_uv_sphere_add(radius=WIRE, location=(x, y, .19), segments=20, ring_count=10); b = bpy.context.object; b.data.materials.append(top); bpy.ops.object.shade_smooth(); obs.append(b)
    for o in obs: o.parent = root
    root.rotation_euler = (math.radians(-13), math.radians(17), math.radians(-3))
    light((-2.6, 3, 5), 215, 2.2); light((4, -1, 3), 90, 3, (.75, .88, 1)); light((0, -4, 2), 50, 3, (1, .86, .75))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .87, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 2.5; co = bpy.data.objects.new('cam', cam); co.location = (0, 0, 6); bpy.context.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = 320; sc.render.filepath = os.path.join(out, k + '.png'); bpy.ops.render.render(write_still=True)
out, *want = sys.argv[1:]
for k in want or M: render(k, out)
