"""The academy robot, modelled in detail for path-traced pictures. Same shape and sizes as src/three/robot.ts."""
import bpy, math
from mathutils import Vector, Matrix

def V(x, y, z): return Vector((x, -z, y))  # three.js (y up, -z ahead) to Blender (z up, +y ahead)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
_m = {}
def mat(name, col, rough=.4, metal=0, coat=0, emit=0, bump=0, trans=0, sheen=0):
    if name in _m:
        try: _m[name].name; return _m[name]
        except ReferenceError: pass
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; l = m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    h = col.lstrip('#'); rgb = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb]
    b.inputs['Base Color'].default_value = (*lin, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    if trans: b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = 1.45
    if emit: b.inputs['Emission Color'].default_value = (*lin, 1); b.inputs['Emission Strength'].default_value = emit
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 900; t.inputs['Detail'].default_value = 2
        c = n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'], t.inputs['Vector'])
        u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .001
        l.new(t.outputs['Fac'], u.inputs['Height']); l.new(u.outputs['Normal'], b.inputs['Normal'])
    _m[name] = m
    return m
def finish(o, m, parent, bevel=0, seg=5, smooth=True):
    if o.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40); b.harden_normals = False
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
        w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True
    o.parent = parent
    return o
def mesh(name, verts, faces):
    d = bpy.data.meshes.new(name); d.from_pydata(verts, [], faces); d.update(); return bpy.data.objects.new(name, d)
def box(p, m, w, h, d, x, y, z, bevel=.006, seg=5, rot=None):
    a = [(-w/2, w/2), (-d/2, d/2), (-h/2, h/2)]
    v = [(X, Y, Z) for X in a[0] for Y in a[1] for Z in a[2]]
    f = [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o = mesh('box', v, f); o.location = V(x, y, z)
    if rot: o.rotation_euler = rot
    return finish(o, m, p, bevel, seg)
def cyl(p, m, r, h, x, y, z, axis='y', bevel=.003, n=64, r2=None):
    r2 = r if r2 is None else r2
    v = []; f = []
    for i in range(n):
        a = i / n * math.tau
        v += [(r*math.cos(a), r*math.sin(a), -h/2), (r2*math.cos(a), r2*math.sin(a), h/2)]
    for i in range(n):
        j = (i+1) % n; f.append((2*i, 2*j, 2*j+1, 2*i+1))
    f.append(tuple(2*i for i in reversed(range(n)))); f.append(tuple(2*i+1 for i in range(n)))
    o = mesh('cyl', v, f); o.location = V(x, y, z)
    if axis == 'x': o.rotation_euler = (0, math.pi/2, 0)
    if axis == 'z': o.rotation_euler = (math.pi/2, 0, 0)  # local +z faces Blender -y... front faces handled by callers
    return finish(o, m, p, bevel, 3)
def torus(p, m, R, r, x, y, z, axis='y'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=72, minor_segments=16, location=V(x, y, z))
    o = bpy.context.object
    if axis == 'x': o.rotation_euler = (0, math.pi/2, 0)
    if axis == 'z': o.rotation_euler = (math.pi/2, 0, 0)
    return finish(o, m, p)
def cable(p, m, pts, r=.0065):
    c = bpy.data.curves.new('cable', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 5; c.resolution_u = 16
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for b, q in zip(s.bezier_points, pts): b.co = V(*q); b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('cable', c); bpy.context.scene.collection.objects.link(o); c.materials.append(m); o.parent = p
    return o
def text(p, m, s, size, x, y, z, rot=(0, 0, 0), ext=.0008):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.extrude = ext; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    try: c.font = bpy.data.fonts.load(__file__.rsplit('/', 1)[0] + '/font.ttf', check_existing=True)
    except Exception: pass
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); o.location = V(x, y, z); o.rotation_euler = rot; c.materials.append(m); o.parent = p
    return o
def group(name, parent):
    o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o); o.parent = parent; return o

def robot(colour='#f0705c', light='#54f0f2'):
    _m.clear()
    R = group('robot', None)
    P = {k: group(k, R) for k in ('chassis', 'hub', 'screen', 'motors', 'wl', 'wr', 'caster', 'distance', 'colour', 'bumper')}
    shell = mat('shell', '#f1f3f5', .3, coat=.35, bump=.05); dark = mat('dark', '#161b26', .42, coat=.15, bump=.25); accent = mat('accent', colour, .32, coat=.5, bump=.04)
    rub = mat('rubber', '#0c0e12', .82, bump=.35); metal = mat('metal', '#b9c0ca', .24, 1); steel = mat('steel', '#5a6270', .35, 1)
    glass = mat('glass', '#05070c', .04, coat=1); glow = mat('glow', light, .3, emit=9); led = mat('led', '#ffb52e', .3, emit=10); red = mat('red', '#ff3a2c', .3, emit=5)
    teal = mat('teal', '#39b8ba', .4, coat=.3); yellow = mat('yellow', '#f3b541', .4, coat=.3)
    # chassis: a plate with side rails and holes
    c = P['chassis']
    box(c, dark, .33, .05, .49, 0, .115, 0, .02); box(c, dark, .27, .045, .44, 0, .15, 0, .015)
    for e in (-1, 1):
        box(c, steel, .012, .022, .36, e*.163, .145, .01, .004)
        for k in range(6): cyl(c, metal, .0052, .006, e*.17, .145, -.14 + k*.056, 'x', .001, 20)
    # hub: two shells with a seam and a colour band between them
    h = P['hub']
    box(h, shell, .3, .058, .4, 0, .238, .02, .024, 8); box(h, accent, .304, .026, .404, 0, .199, .02, .011, 6); box(h, shell, .298, .03, .398, 0, .176, .02, .012)
    box(h, dark, .286, .006, .386, 0, .2125, .02, .002)
    box(h, dark, .218, .012, .24, 0, .268, .035, .005)
    for i in (-1, 1):
        for j in (-1, 1):
            cyl(h, steel, .0088, .006, i*.127, .2675, .02 + j*.172, 'y', .001, 24); cyl(h, dark, .0045, .0064, i*.127, .2678, .02 + j*.172, 'y', 0, 6)
        for k in range(6): box(h, dark, .008, .024, .009, i*.148, .238, .075 + k*.018, .002)
        # wheel arches
        prof = [(-.135, .236), (-.095, .284), (.095, .284), (.135, .236)]
        for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
            L = math.hypot(z1-z0, y1-y0); box(h, shell, .074, .014, L+.012, i*.194, (y0+y1)/2, (z0+z1)/2, .006, 5, (-math.atan2(y1-y0, z1-z0), 0, 0))
        box(h, accent, .03, .005, .12, i*.2, .292, 0, .002)
        box(h, red, .055, .014, .006, i*.095, .238, .2205, .003)
    for k in range(3): cyl(h, [teal, accent, yellow][k], .011, .01, -.05 + k*.05, .270, -.125, 'y', .003, 32)
    text(h, dark, 'GLOW', .034, .0, .2672, .19, (0, 0, math.pi), .0002)
    # antenna
    cyl(h, steel, .013, .014, .118, .272, .13, 'y', .003, 32); cyl(h, dark, .0055, .13, .118, .335, .13, 'y', .001, 20); cyl(h, led, .0115, .022, .118, .408, .13, 'y', .005, 32)
    # screen
    s = P['screen']
    box(s, dark, .186, .014, .186, 0, .279, .04, .008); box(s, glass, .17, .004, .17, 0, .2865, .04, .0018)
    a = mesh('arrow', [(0, .046, 0), (.036, -.036, 0), (0, -.018, 0), (-.036, -.036, 0)], [(0, 3, 2, 1)]); a.location = V(0, .2889, .04); finish(a, glow, s, 0, 1, False)
    for (w, d, x, z) in ((.15, .003, 0, -.075), (.15, .003, 0, .075), (.003, .15, -.075, 0), (.003, .15, .075, 0)): box(s, glow, w, .0006, d, x, .2888, .04+z, 0)
    # motors
    m = P['motors']
    for e in (-1, 1):
        box(m, steel, .055, .08, .14, e*.15, .13, .015, .012); cyl(m, metal, .034, .03, e*.183, .13, 0, 'x', .004); box(m, accent, .02, .05, .05, e*.166, .13, .075, .006)
        cable(m, [accent, teal][e > 0], [(e*.13, .15, .09), (e*.155, .17, .16), (e*.14, .215, .235), (e*.08, .2, .243), (e*.05, .19, .215)])
    # wheels
    for e, w in ((-1, P['wl']), (1, P['wr'])):
        w.location = V(e*.232, .13, 0)
        cyl(w, rub, .121, .078, 0, 0, 0, 'x', .014, 96)
        for k in range(22):
            for side in (-1, 1):
                t = (k + (.5 if side > 0 else 0)) / 22 * math.tau
                o = box(w, rub, .034, .02, .021, side*.021, math.sin(t)*.121, math.cos(t)*.121, .004, 3); o.rotation_euler = (t - math.pi/2, 0, side*.28)
        torus(w, rub, .1, .012, e*.036, 0, 0, 'x')
        cyl(w, accent, .083, .07, e*.006, 0, 0, 'x', .005, 72)
        cyl(w, dark, .073, .072, e*.0065, 0, 0, 'x', .002, 72)
        for k in range(5):
            t = k/5*math.tau; o = box(w, shell, .016, .066, .024, e*.038, math.sin(t+math.pi/2)*.036, math.cos(t+math.pi/2)*.036, .005, 4); o.rotation_euler = (t, 0, 0)
            cyl(w, metal, .005, .008, e*.047, math.sin(t+math.pi/2)*.058, math.cos(t+math.pi/2)*.058, 'x', .001, 20)
        cyl(w, accent, .023, .024, e*.042, 0, 0, 'x', .005, 40); cyl(w, metal, .011, .03, e*.044, 0, 0, 'x', .002, 6)
    q = P['caster']
    box(q, steel, .06, .02, .06, 0, .09, .2, .005); box(q, steel, .008, .06, .04, -.024, .06, .2, .003); box(q, steel, .008, .06, .04, .024, .06, .2, .003); cyl(q, rub, .036, .03, 0, .036, .2, 'x', .006, 48); cyl(q, metal, .009, .062, 0, .036, .2, 'x', .002, 24)
    # distance sensor: a dark glass visor, with the two round transducers behind a steel ring
    d = P['distance']
    box(d, dark, .272, .078, .05, 0, .19, -.228, .018, 6); box(d, accent, .276, .012, .04, 0, .232, -.226, .005)
    for e in (-1, 1):
        cyl(d, steel, .035, .02, e*.078, .19, -.258, 'z', .004); cyl(d, glass, .029, .021, e*.078, .19, -.2585, 'z', .003); torus(d, glow, .0215, .0024, e*.078, .19, -.2695, 'z'); cyl(d, metal, .009, .023, e*.078, .19, -.259, 'z', .003, 32)
    box(d, glass, .05, .03, .006, 0, .19, -.2535, .003); cyl(d, led, .004, .008, 0, .19, -.256, 'z', .001, 20)
    k = P['colour']
    box(k, shell, .072, .05, .062, 0, .068, -.215, .01); cyl(k, dark, .026, .012, 0, .04, -.215); cyl(k, glow, .018, .004, 0, .0335, -.215, 'y', 0)
    cable(k, yellow, [(.03, .085, -.2), (.06, .1, -.17), (.05, .12, -.13)], .005)
    b = P['bumper']
    box(b, accent, .33, .034, .02, 0, .112, -.29, .009, 6); box(b, rub, .3, .012, .006, 0, .112, -.3015, .003)
    for e in (-1, 1): cyl(b, metal, .007, .06, e*.1, .112, -.258, 'z', .001, 24); cyl(b, steel, .012, .02, e*.1, .112, -.24, 'z', .002, 24)
    return R, P

def light(kind, loc, energy, size=1, col=(1, 1, 1), at=(0, 0, .15)):
    d = bpy.data.lights.new('l', kind); d.energy = energy; d.color = col
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new('l', d); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def camera(loc, at, lens=70, fstop=0):
    d = bpy.data.cameras.new('c'); d.lens = lens; o = bpy.data.objects.new('c', d); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if fstop: d.dof.use_dof = True; d.dof.focus_distance = (Vector(at) - Vector(loc)).length; d.dof.aperture_fstop = fstop
    return o
def world(col=(1, 1, 1), s=.6):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = s
def setup(w, h, samples=64, alpha=True, look='AgX - Medium High Contrast'):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.device = 'CPU'
    s.cycles.max_bounces = 8; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02; s.cycles.sample_clamp_indirect = 6
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.render.film_transparent = alpha
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    s.view_settings.view_transform = 'Khronos PBR Neutral' ; s.render.use_persistent_data = True
def shadow_floor():
    bpy.ops.mesh.primitive_plane_add(size=20); o = bpy.context.object; o.is_shadow_catcher = True; return o
def shoot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
