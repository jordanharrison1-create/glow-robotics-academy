"""One miniature set for every place and lesson, with a clear background so it can sit on any colour."""
import sys, time, random, math; sys.path.insert(0, '/home/user/art3d')
from bot import *
import bpy
W = lambda: (mat('white', '#f4f6f8', .45, coat=.2), mat('conc', '#aeb6c4', .8, bump=.5), mat('navy', '#1c2b63', .45, coat=.3), mat('yel', '#ffbf2e', .4, coat=.4), mat('cor', '#ff6f5b', .4, coat=.4), mat('tea', '#27b9c0', .4, coat=.4), mat('card', '#c48a52', .75, bump=.3), mat('tape', '#e6c79a', .4))
def root(): return group('set', None)
def slab(r, m, w=2.3, d=2.3, h=.1, edge=None):
    if edge: box(r, edge, w+.05, h, d+.05, 0, -h/2-.02, 0, .045, 6)
    return box(r, m, w, h, d, 0, -h/2, 0, .04, 6)
def crate(r, x, y, z, s=.3, a=0, h=None):
    h = h or s*.8; c = mat('card', '#c48a52', .75, bump=.3); t = mat('tape', '#ead2a8', .35); g = group('crate', r); g.location = V(x, y, z); g.rotation_euler = (0, 0, a)
    box(g, c, s, h, s, 0, h/2, 0, .006, 3); box(g, t, s*.16, h+.004, s+.004, 0, h/2, 0, .002, 2); w = mat('white', '#f4f6f8', .45); box(g, w, s*.3, h*.26, .003, s*.26, h*.62, s/2+.001, 0); box(g, w, .003, h*.26, s*.3, -s/2-.001, h*.62, -s*.2, 0)
    return g
def rack(r, x, z, a, seed, m1, m2, n=3, w=.92):
    rnd = random.Random(seed); g = group('rack', r); g.location = V(x, 0, z); g.rotation_euler = (0, 0, a)
    for i in (-1, 1):
        for j in (-1, 1): box(g, m1, .035, .4*n+.02, .035, i*w/2, .2*n, j*.17, .004)
    for k in range(n):
        y = .06 + k*.4
        for j in (-1, 1): box(g, m2, w+.03, .045, .025, 0, y, j*.18, .005)
        box(g, mat('ply', '#e2d3ba', .7), w, .014, .36, 0, y+.03, 0, .002)
        X = -w/2 + .05
        while X < w/2 - .2:
            s = rnd.uniform(.17, .28)
            if X + s > w/2 - .02: break
            if rnd.random() < .7: crate(g, X + s/2, y+.038, rnd.uniform(-.03, .03), s, rnd.uniform(-.08, .08))
            else:
                q = rnd.choice([mat('tea', '#27b9c0', .4, coat=.4), mat('navy', '#1c2b63', .45, coat=.3)]); box(g, q, s, s*.62, .28, X+s/2, y+.038+s*.31, 0, .012); box(g, q, s+.012, .025, .295, X+s/2, y+.038+s*.62, 0, .006)
            X += s + .03
def lights(warm=1, key=60):
    world((.86, .93, 1), .6)
    light('AREA', (-2.6, 1.6, 3.4), key*2.0, 1.4, (1, .96, .9)); light('AREA', (2.8, 1.2, 1.8), key*.75, 1.6, (.75, .92, 1)); light('AREA', (.5, -3, 2.6), key*1.3, 1.2, (1, .86, .75))
def put(R, x, z, h=0, s=1): R.location = V(x, 0, z); R.rotation_euler = (0, 0, -math.radians(h)); R.scale = (s, s, s)
def cam(lens=57, at=(0, 0, .22), loc=(-2.9, 4.0, 2.75)): return camera(loc, at, lens)
def beam(R, length=.7):
    m = mat('beam', '#54f0f2', .5); b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Alpha'].default_value = .16; b.inputs['Emission Color'].default_value = (.1, .85, .9, 1); b.inputs['Emission Strength'].default_value = .5
    v = [V(-.06, .19, -.3), V(.06, .19, -.3), V(.3, .02, -.3-length), V(-.3, .02, -.3-length)]; o = mesh('beam', v, [(0, 1, 2, 3)]); finish(o, m, R, 0, 1, False); o.visible_shadow = False

def s_warehouse():
    w, c, n, y, co, t, _, _ = W(); r = root(); slab(r, mat('floor', '#c9d0dc', .35, coat=.3, bump=.1), edge=n)
    for x in (-.42, .42): box(r, y, .05, .004, 2.2, x, .001, 0, 0)
    rack(r, -.88, .35, math.pi/2, 3, n, co, 3, 1.3); rack(r, .3, .98, 0, 8, n, co, 3, 1.5)
    R, P = robot(); put(R, .06, .28, 8, 1.4); beam(R, .5); crate(r, -.02, 0, -.72, .46, .1); crate(r, .72, 0, -.5, .3, .4); crate(r, .74, 0, .1, .26, -.2); crate(r, .72, .24, -.5, .2, .1)
    cam()
def leaf(r, x, z, s, m, rnd):
    for k in range(9):
        a = k/9*math.tau*2.4; q = .35 + k/9*.65; o = mesh('leaf', [(0, 0, 0), (.5, .28, .28), (1, 0, .55), (.5, -.28, .28), (.55, 0, .12)], [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)]); o.location = V(x, .06, z); o.scale = (s*(1.25-q*.6), s*1.3, s*(.4+q)); o.rotation_euler = (0, 0, a + rnd.random()); finish(o, m, r, 0, 1); d = o.modifiers.new('s', 'SUBSURF'); d.levels = d.render_levels = 2
def s_farm():
    w, c, n, y, co, t, _, _ = W(); r = root(); rnd = random.Random(4); soil = mat('soil', '#6b4630', .95, bump=1); slab(r, mat('path', '#d9c39a', .9, bump=.6), edge=n); g1 = mat('g1', '#6fc04a', .5, coat=.15); g2 = mat('g2', '#a8d94e', .5, coat=.15); wood = mat('wood', '#b9824c', .7, bump=.5)
    for i, x in enumerate((-.86, 0, .86)):
        if i == 1: continue
        box(r, wood, .56, .09, 2.1, x, .03, 0, .01); box(r, soil, .5, .09, 2.04, x, .045, 0, .02)
        for k in range(6):
            for j in (-1, 1): leaf(r, x + j*.13, -.86 + k*.345, .15*rnd.uniform(.85, 1.15), [g1, g2][(i//2 + k) % 2], rnd)
    box(r, wood, .56, .09, .8, 0, .03, -.72, .01); box(r, soil, .5, .09, .74, 0, .045, -.72, .02)
    for k in range(3):
        for j in (-1, 1): 
            cyl(r, g1, .012, .3, j*.14, .24, -.95+k*.24); [leaf(r, j*.14, -.95+k*.24, .1, g1, rnd)]; bpy.ops.mesh.primitive_uv_sphere_add(radius=.05, location=V(j*.14, .4, -.95+k*.24), segments=32, ring_count=16); finish(bpy.context.object, co, r)
    for x, z in ((-1.08, 1.0), (1.08, 1.0)): box(r, wood, .05, .5, .05, x, .25, z, .008)
    for q in (.2, .4): box(r, wood, 2.2, .06, .025, 0, q, 1.0, .006)
    cyl(r, t, .09, .15, .3, .075, .8, 'y', .01, 48, .1); cable(r, t, [(.4, .1, .8), (.5, .2, .8), (.58, .24, .8)], .012)
    R, P = robot(); put(R, 0, .34, 0, 1.12); beam(R, .3); cam()
def s_hospital():
    w, c, n, y, co, t, _, _ = W(); r = root(); slab(r, mat('lino', '#dff3f2', .2, coat=.6), edge=t); st = mat('metal', '#b9c0ca', .24, 1)
    box(r, t, .1, .004, 2.2, -.1, .001, 0, 0)
    for x, z in ((.62, .45), (.62, -.62)):
        box(r, st, .62, .03, .9, x, .24, z, .01); box(r, w, .6, .12, .88, x, .32, z, .05, 8); box(r, [co, n][z < 0], .63, .09, .56, x, .355, z-.17, .035, 8); box(r, w, .46, .09, .2, x, .42, z+.3, .04, 8); box(r, w, .66, .36, .04, x, .36, z+.46, .02); box(r, w, .66, .22, .035, x, .28, z-.47, .02)
        for i in (-1, 1):
            for j in (-1, 1): cyl(r, st, .014, .22, x+i*.27, .12, z+j*.4); cyl(r, mat('rubber', '#0c0e12', .8), .03, .024, x+i*.27, .03, z+j*.4, 'x', .005, 32)
    cyl(r, st, .012, 1.0, .2, .5, .85); cyl(r, st, .12, .02, .2, .02, .85); box(r, st, .2, .012, .012, .2, 1.0, .85); box(r, mat('bag', '#bfeff5', .1, trans=.6), .11, .17, .04, .13, .88, .85, .02)
    box(r, w, 2.2, 1.15, .08, 0, .57, 1.1, .02); box(r, t, 2.2, .3, .09, 0, .16, 1.095, .01); box(r, t, .42, .42, .02, -.45, .78, 1.055, .03); box(r, w, .27, .08, .03, -.45, .78, 1.045, .006); box(r, w, .08, .27, .032, -.45, .78, 1.045, .006); box(r, mat('win', '#9be4ff', .1, coat=1, emit=.5), .62, .42, .02, .5, .8, 1.055, .02); box(r, w, .03, .42, .03, .5, .8, 1.05, .004)
    R, P = robot('#27b9c0'); put(R, -.32, -.2, 0, 1.5); box(R, w, .28, .012, .3, 0, .34, .06, .005); box(R, co, .11, .1, .1, -.06, .4, .02, .012); box(R, w, .112, .02, .102, -.06, .42, .02, .002); cyl(R, y, .035, .1, .07, .395, .1, 'y', .008); cyl(R, w, .038, .03, .07, .455, .1, 'y', .006)
    cam()
def container(r, x, y, z, m, a=0, L=.95):
    g = group('c', r); g.location = V(x, y, z); g.rotation_euler = (0, 0, a); box(g, m, .4, .4, L, 0, .2, 0, .008, 3)
    for k in range(int(L/.055)):
        for e in (-1, 1): box(g, m, .014, .33, .026, e*.202, .2, -L/2+.05+k*.055, .005, 2)
        box(g, m, .33, .012, .026, 0, .402, -L/2+.05+k*.055, .004, 2)
    for e in (-1, 1):
        for q in (.02, .38): box(g, m, .425, .035, .03, 0, q, e*L/2, .005, 2); box(g, m, .03, .035, L, .2*e, q, 0, .005, 2)
        for i in (-.1, -.03, .03, .1): cyl(g, mat('metal', '#b9c0ca', .24, 1), .006, .34, i, .2, -L/2-.018, 'y', 0, 12)
def s_port():
    w, c, n, y, co, t, _, _ = W(); r = root(); slab(r, mat('quay', '#a9b3c3', .75, bump=.5), edge=n); 
    for k in range(9): box(r, y, .1, .004, .05, -1.05, .001, -.95+k*.24, 0)
    container(r, .78, 0, .42, co); container(r, .32, 0, .42, t); container(r, .78, .41, .42, n); container(r, .32, .41, .45, y); container(r, .78, .82, .42, t); container(r, .8, 0, -.68, y, 0, .7)
    for x in (-.95,):
        for z in (.2, 1.0): box(r, y, .07, 1.5, .07, x, .75, z, .01)
        box(r, y, .07, .07, .9, x, 1.48, .6, .01); 
    box(r, y, 1.9, .09, .09, -.15, 1.5, .6, .012); box(r, n, .2, .12, .16, -.35, 1.42, .6, .015); cyl(r, mat('steel', '#5a6270', .35, 1), .006, .5, -.35, 1.15, .6); box(r, co, .14, .07, .1, -.35, .9, .6, .015)
    R, P = robot(); put(R, -.36, -.35, 20, 1.45); beam(R, .22); box(r, w, .5, .004, .5, -.32, .001, -.3, 0) if 0 else None
    cam()
def scatter(r, src, pts):
    for (x, z, a, s) in pts:
        o = src.copy(); o.location = V(x, 0, z); o.rotation_euler = (0, 0, a); o.scale = (s, s, s); bpy.context.scene.collection.objects.link(o); o.parent = r
def garden(v):
    w, c, n, y, co, t, _, _ = W(); r = root(); rnd = random.Random(2); gA = mat('gA', '#5fb548', .6); gB = mat('gB', '#86cf57', .6); slab(r, mat('sod', '#4d9a3b', .9, bump=.6), edge=n)
    def tuft(m, h):
        vs = []; fs = []
        for k in range(26):
            a = rnd.random()*math.tau; q = rnd.random()*.055; x, z = math.cos(a)*q, math.sin(a)*q; d = rnd.random()*math.tau; H = h*rnd.uniform(.6, 1.15); b = len(vs); ux, uz = math.cos(d)*.004, math.sin(d)*.004; lx, lz = rnd.uniform(-.02, .02), rnd.uniform(-.02, .02)
            vs += [(x-ux, z-uz, 0), (x+ux, z+uz, 0), (x+ux*.6+lx*.4, z+uz*.6+lz*.4, H*.6), (x-ux*.6+lx*.4, z-uz*.6+lz*.4, H*.6), (x+lx, z+lz, H)]; fs += [(b, b+1, b+2, b+3), (b+3, b+2, b+4)]
        o = mesh('tuft', vs, fs); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m); o.location = (0, 0, -5); return o
    long, short, short2 = tuft(gA, .1), tuft(gB, .035), tuft(gA, .033)
    A, B, C = [], [], []
    for i in range(48):
        for j in range(48):
            x = -1.1 + i*.0468 + rnd.uniform(-.02, .02); z = -1.1 + j*.0468 + rnd.uniform(-.02, .02)
            if v == 2 and x > .02 and z < .2: continue
            mown = {1: max(abs(x+.05), abs(z+.05)) < .82 and max(abs(x+.05), abs(z+.05)) > .42 and not (x < -.47 and z < .0), 2: x < -.42 or (x < .02 and z > -.05), 3: z > -.62 or x > .3}[v]
            if abs(x) < 1.12 and abs(z) < 1.12: (([B, C][int((x+2)/.22) % 2]) if mown else A).append((x, z, rnd.random()*6, rnd.uniform(.85, 1.15)))
    scatter(r, long, A); scatter(r, short, B); scatter(r, short2, C)
    if v == 2: box(r, w, 1.06, .05, 1.26, .6, .01, -.5, .02); water = mat('water', '#22c3df', .03, coat=1)
    if v == 2: box(r, water, .82, .05, 1.0, .6, .014, -.52, .01); cyl(r, y, .1, .05, .7, .05, -.62, 'y', .02); cyl(r, water, .055, .052, .7, .05, -.62, 'y', 0)
    for k in range(5): box(r, mat('hedge', '#2f7f46', .9, bump=1), .4, .42, .2, -.9+k*.45, .2, 1.0, .07, 6)
    R, P = robot('#ffbf2e'); put(R, *{1: (-.67, .0, 0, 1.35), 2: (-.42, .1, 0, 1.35), 3: (.0, -.45, -90, 1.35)}[v])
    if v == 3:
        cyl(r, mat('bark', '#7a4d2c', .9, bump=1), .07, .6, .75, .3, .62, 'y', .01, 32, .05)
        for X, Y, Z, q in ((.75, .85, .62, .3), (.55, .72, .5, .2), (.95, .75, .7, .22), (.72, 1.08, .6, .2)): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=q, location=V(X, Y, Z)); finish(bpy.context.object, [gA, gB][q > .21], r, 0, 1, False)
    if v == 1: [cone(r, a, b, .9) for a, b in ((.3, .3), (.3, -.35), (-.35, .3), (-.35, -.35))]
    cam()
def s_garden(): garden(2)
def s_mow1(): garden(1)
def s_mow3(): garden(3)
def s_sense():
    w, c, n, y, co, t, _, _ = W(); r = root(); slab(r, mat('mat5', '#3b2f8f', .5, coat=.3), edge=co); crate(r, .1, 0, -.78, .52, .12); crate(r, .12, .42, -.76, .3, -.25); R, P = robot(); put(R, .1, .45, 0, 1.6); g = mat('ring', '#54f0f2', .4, emit=3)
    for k in range(4):
        q = .16 + k*.1; pts = [(.1+math.sin(a)*q, .31, -.0-math.cos(a)*q) for a in [math.radians(-42+i*12) for i in range(8)]]; cable(r, g, pts, .011 - k*.0015)
    for k in range(8): box(r, w, .1 if k % 2 else .18, .004, .012, .82, .002, .5-k*.14, 0)
    box(r, w, .012, .004, 1.0, .91, .002, .01, 0); cam()
def s_stop():
    s_track(False); r = bpy.data.objects['set']; w, c, n, y, co, t, _, _ = W()
    for x, z, q in ((.75, -.35, co), (.1, .0, t), (-.55, -.3, y)): cyl(r, q, .02, .36, x, .3, z, 'y', .003, 32, .02); cyl(r, q, .004, .14, x, .07, z, 'y', 0, 32, .075); bpy.ops.mesh.primitive_uv_sphere_add(radius=.12, location=V(x, .5, z), segments=48, ring_count=24); finish(bpy.context.object, q, r); cyl(r, w, .1, .004, x, .008, z, 'y', 0)
def s_rescue():
    w, c, n, y, co, t, _, _ = W(); r = root(); rnd = random.Random(11); con = mat('rub1', '#8e96a6', .9, bump=1); con2 = mat('rub2', '#6d7688', .9, bump=1); brick = mat('brick', '#b9553f', .85, bump=.8); st = mat('steel', '#5a6270', .35, 1); slab(r, mat('dust', '#7f8798', .95, bump=1), edge=n)
    for k in range(90):
        a = rnd.random()*math.tau; q = rnd.uniform(.72, 1.05); x, z = math.cos(a)*q, math.sin(a)*q
        if z < -.35 and abs(x) < .45: continue
        s = rnd.uniform(.05, .17); box(r, rnd.choice([con, con2, con2, brick]), s*rnd.uniform(.8, 2), s*.8, s, x, s*.3 + rnd.random()*.1, z, .008, 2, (rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.random()*3))
    box(r, con, 1.3, .12, .5, .15, .62, .86, .015, 3, (.35, .28, .1)); box(r, con2, .16, .95, .16, -.85, .45, .7, .015, 3, (0, -.12, 0)); box(r, con2, .16, .75, .16, .9, .35, .5, .015, 3, (.1, .1, 0)); box(r, co, .1, .1, 1.4, .72, .55, .1, .01, 3, (.55, 0, .3))
    for k in range(5): cyl(r, st, .009, .5, -.5+k*.09, .72+k*.03, .84, 'y', 0, 10).rotation_euler = (.5+rnd.random()*.5, rnd.uniform(-.4, .4), 0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.12, location=V(.55, .06, -.62), segments=48, ring_count=24); o = bpy.context.object; o.scale = (1, 1.15, .85); finish(o, y, r); cyl(r, y, .165, .015, .55, .03, -.62, 'y', .006)
    R, P = robot(); put(R, -.05, .1, 15, 1.4); beam(R, .38)
    d = light('SPOT', V(-.05, .4, -.1), 60, at=V(.3, 0, -1.2)); d.data.spot_size = 1.1; d.data.color = (.8, 1, 1); cam()
def cone(r, x, z, s=1):
    o = mat('coneo', '#ff6a3d', .5, coat=.2); w = mat('white', '#f4f6f8', .45); box(r, o, .2*s, .02, .2*s, x, .012, z, .008); cyl(r, o, .075*s, .22*s, x, .02+.11*s, z, 'y', .006, 48, .02*s); cyl(r, w, .057*s, .05*s, x, .02+.12*s, z, 'y', 0, 48, .0445*s)
def s_track(flag=True):
    w, c, n, y, co, t, _, _ = W(); r = root(); slab(r, mat('mat', '#24387c', .6, bump=.3), edge=t); line = mat('grid', '#4a62b4', .6)
    for k in range(9): box(r, line, .006, .003, 2.2, -1+k*.25, .001, 0, 0); box(r, line, 2.2, .003, .006, 0, .001, -1+k*.25, 0)
    tp = mat('white', '#f4f6f8', .45)
    pts = [(-.55, .75), (-.55, -.35), (.1, -.35), (.1, .35), (.75, .35), (.75, -.7)]
    for (a, b), (d, e) in zip(pts, pts[1:]): box(r, tp, abs(d-a)+.07, .004, abs(e-b)+.07, (a+d)/2, .003, (b+e)/2, .0)
    for x, z in ((-.2, -.75), (.42, .7), (.42, 0), (-.9, -.1)): cone(r, x, z)
    box(r, y, .42, .006, .36, .75, .005, -.85, .004)
    if flag: cyl(r, w, .012, .62, .95, .31, -.95); box(r, co, .3, .19, .008, .8, .52, -.95, .004)
    R, P = robot(); put(R, -.55, .3, 0, 1.3); beam(R, .4); cam()
def s_blackout():
    w, c, n, y, co, t, _, _ = W(); r = root(); rnd = random.Random(5); slab(r, mat('dk', '#1a2142', .35, coat=.4), edge=co); body = mat('cab', '#10152c', .4, coat=.3)
    for i, x in enumerate((-.8, -.27, .27, .8)):
        box(r, body, .5, 1.25+.12*(i % 2), .4, x, .62, .85, .02)
        for k in range(7):
            box(r, mat('unit', '#27305c', .5), .42, .12, .02, x, .16+k*.155, .645, .006, 2)
            for j in range(5):
                hot = rnd.random(); q = mat('l1', '#54f0f2', .3, emit=7) if hot < .45 else mat('l2', '#ff4a3c', .3, emit=9) if hot < .75 else mat('l3', '#ffb52e', .3, emit=8); box(r, q, .02, .02, .01, x-.16+j*.045, .16+k*.155, .632, .003, 2)
    for k, q in enumerate((co, y, t)): cable(r, q, [(-.9+k*.1, .1, .6), (-.8+k*.2, .02, .2+k*.05), (-.2+k*.4, .02, .35), (.5+k*.15, .02, .1), (.9, .1, .6)], .018)
    box(r, y, .34, .3, .34, .72, .15, -.5, .03); cyl(r, co, .09, .05, .72, .33, -.5, 'y', .012); cyl(r, mat('l2', '#ff4a3c', .3, emit=9), .1, .012, .72, .305, -.5)
    R, P = robot(); put(R, -.2, -.2, 35, 1.5); beam(R, .16); cam()
    for o in list(bpy.context.scene.objects):
        pass
def explode(P, k):
    d = {'hub': (0, .3, 0), 'screen': (0, .52, 0), 'motors': (0, 0, .0), 'wl': (-.3, 0, 0), 'wr': (.3, 0, 0), 'caster': (0, -.0, .3), 'distance': (0, .06, -.3), 'colour': (0, -.02, -.2), 'bumper': (0, -.0, -.46), 'chassis': (0, 0, 0)}
    base = {'wl': V(-.232, .13, 0), 'wr': V(.232, .13, 0)}
    for n, v in d.items(): P[n].location = base.get(n, Vector((0, 0, 0))) + V(*v)*k
def s_parts():
    r = root(); R, P = robot(); put(R, 0, .05, 0, 1.55); R.location.z = .25; explode(P, 1); cam(60, (0, .05, .55), (-3.0, 3.6, 2.6))
def laptop(r, x, z, a, s=1):
    g = group('lap', r); g.location = V(x, 0, z); g.rotation_euler = (0, 0, a); g.scale = (s, s, s); al = mat('alu', '#c9d0da', .3, .9); dk = mat('key', '#1b2338', .5); box(g, al, .95, .035, .62, 0, .02, 0, .015)
    for i in range(12):
        for j in range(4): box(g, dk, .06, .008, .055, -.39+i*.071, .04, -.0+j*-.066+.2-.02, .004, 2)
    # the lid leans back, away from the viewer
    L = group('lid', g); L.location = V(0, .035, .31); L.rotation_euler = (math.radians(-14), 0, 0) 
    box(L, al, .95, .62, .025, 0, .31, 0, .015); box(L, mat('scr', '#0b1436', .15, coat=1), .89, .55, .004, 0, .315, -.0135, .004)
    cols = [mat('c1', '#ff8a78', .4, emit=2.4), mat('c2', '#6ff0f2', .4, emit=2.4), mat('c3', '#ffd267', .4, emit=2.4), mat('c4', '#e8eefc', .4, emit=1.8)]
    rnd = random.Random(1); rows = [(0, 3), (1, 2), (1, 3), (2, 2), (1, 2), (0, 2), (1, 3), (1, 1)]
    for k, (ind, cnt) in enumerate(rows):
        X = .38 - ind*.07
        for q in range(cnt): ln = rnd.uniform(.08, .2); box(L, cols[(k+q) % 4], ln, .026, .003, X-ln/2, .53-k*.058, -.017, .005, 2); X -= ln + .025
def s_python():
    w, c, n, y, co, t, _, _ = W(); r = root(); slab(r, mat('desk', '#ffe2b8', .5, coat=.2, bump=.1), edge=co); laptop(r, .12, .35, -.12, 1.75)
    R, P = robot(); put(R, -.42, -.6, -30, 1.25); cyl(r, t, .1, .2, .92, .1, -.55, 'y', .012); torus(r, t, .055, .014, 1.03, .1, -.55, 'z'); cyl(r, mat('cof', '#3b2216', .2), .088, .004, .92, .197, -.55); cam(55, (0, .05, .42))
def s_debug():
    w, c, n, y, co, t, _, _ = W(); r = root(); st = mat('metal', '#b9c0ca', .24, 1); slab(r, mat('bench', '#2a7f8a', .7, bump=.4), edge=n); R, P = robot(); put(R, .1, .12, 25, 1.6); P['wr'].location = V(.5, .078, -.18) ; P['wr'].rotation_euler = (0, math.pi/2, 0); P['screen'].location = V(.0, .1, .0)
    cyl(r, y, .045, .34, -.75, .045, .55, 'x', .012, 8); cyl(r, st, .012, .36, -.42, .045, .55, 'x', 0, 24); box(r, st, .5, .025, .07, -.72, .015, -.45, .01, 4, (0, 0, .5)); torus(r, st, .055, .018, -.95, .016, -.33); 
    for x, z in ((.7, -.85), (.85, -.7), (.62, -.7), (-.35, -.9)): cyl(r, st, .03, .025, x, .013, z, 'y', .004, 6); cyl(r, st, .012, .07, x, .04, z, 'y', .001, 24)
    # magnifying glass
    torus(r, co, .2, .024, -.62, .03, -.0); cyl(r, mat('gl', '#dff8ff', .02, trans=1), .19, .012, -.62, .03, 0, 'y', .004); o = cyl(r, co, .03, .36, -.62-.39*.707, .03, .39*.707, 'x', .008); o.rotation_euler = (0, math.pi/2, math.radians(45)) ; cam()
def s_project():
    w, c, n, y, co, t, _, _ = W(); r = root(); slab(r, mat('desk2', '#ffd9cf', .5, coat=.2), edge=n); bp = mat('blue', '#2f55c8', .7); ln = mat('wl', '#dfe9ff', .6); box(r, bp, 1.7, .008, 1.5, 0, .004, 0, .002)
    for k in range(13): box(r, mat('bl2', '#4a70de', .7), 1.62, .001, .004, 0, .009, -.7+k*.117, 0); box(r, mat('bl2', '#4a70de', .7), .004, .001, 1.42, -.78+k*.13, .009, 0, 0)
    box(r, ln, .5, .002, .012, -.35, .01, -.6, 0); box(r, ln, .5, .002, .012, -.35, .01, -.15, 0); box(r, ln, .012, .002, .45, -.6, .01, -.375, 0); box(r, ln, .012, .002, .45, -.1, .01, -.375, 0); torus(r, ln, .1, .005, -.35, .01, -.375)
    o = cyl(r, y, .032, .8, .66, .035, -.45, 'x', .002, 6); o.rotation_euler = (0, math.pi/2, .9); box(r, mat('rule', '#ffbf2e', .35, coat=.5), .12, .012, 1.3, -.95, .01, .1, .003); [box(r, n, .05 if k % 2 else .03, .001, .005, -.92, .017, -.5+k*.06, 0) for k in range(20)]
    R, P = robot(); put(R, .2, .2, 18, 1.55); cam()
def s_trophy():
    w, c, n, y, co, t, _, _ = W(); r = root(); gold = mat('gold', '#ffc440', .18, 1); slab(r, n, edge=y); cyl(r, co, .62, .2, .0, .1, .15, 'y', .02, 96); cyl(r, w, .56, .03, 0, .21, .15, 'y', .008, 96)
    R, P = robot(); R.location = V(0, .225, .12); R.rotation_euler = (0, 0, -.35); R.scale = (1.4,)*3; g = group('t', r); g.location = V(-.78, 0, -.55)
    cyl(g, n, .16, .1, 0, .05, 0, 'y', .01); cyl(g, gold, .1, .03, 0, .115, 0, 'y', .008); cyl(g, gold, .025, .16, 0, .2, 0); cyl(g, gold, .06, .24, 0, .39, 0, 'y', .012, 72, .17); [torus(g, gold, .08, .016, e*.17, .42, 0, 'z') for e in (-1, 1)]
    rnd = random.Random(3)
    for k in range(70): box(r, rnd.choice([co, t, y, w]), .04, .004, .025, rnd.uniform(-1.05, 1.05), rnd.choice([.005, rnd.uniform(.3, 1.4)]), rnd.uniform(-1.05, 1.05), 0, 1, (rnd.random()*3, rnd.random()*3, rnd.random()*3))
    cam()
def s_studio():
    """A site being built: four tiles of ground still coming together, pieces hanging in the air."""
    w, c, n, y, co, t, _, _ = W(); r = root(); sz = 1.08
    for (x, z, up, m, e) in ((-.58, .58, 0, mat('floor', '#c9d0dc', .35, coat=.3), n), (.58, .58, .0, mat('mat', '#24387c', .6, bump=.3), t), (-.58, -.58, .0, mat('sand', '#ffd9a0', .8, bump=.4), co), (.66, -.66, .34, mat('turf', '#46b04a', .85, bump=.6), y)):
        g = group('tile', r); g.location = V(x, up, z); g.rotation_euler = (.06 if up else 0, -.05 if up else 0, 0); slab(g, m, sz, sz, .1, e)
    for k in range(5): box(r, mat('grid', '#4a62b4', .6), .006, .003, 1.02, .18+k*.2, .001, .58, 0); box(r, mat('grid', '#4a62b4', .6), 1.02, .003, .006, .58, .001, .18+k*.2, 0)
    g = group('fl', r); g.location = V(.66, .36, -.66)
    for x, z in ((-.25, .2), (.25, -.2)): cyl(g, mat('leaf', '#1f8a3f', .8), .13, .26, x, .15, z, 'y', .05)
    crate(r, -.85, 0, .85, .32, .2); crate(r, -.35, .62, .75, .34, .5); crate(r, -.8, .27, .85, .2, -.3); cone(r, -.8, -.75, 1.2); cone(r, -.3, -.85, 1.2)
    box(r, y, .3, .008, .3, .8, .006, .3, .003); cyl(r, w, .012, .6, .92, .3, .42); box(r, co, .28, .18, .008, .78, .5, .42, .004)
    R, P = robot(); put(R, -.45, -.3, 25, 1.45); beam(R, .3); cam(at=(0, .05, .22))
def s_team():
    """Five of the robots, one for each colour: the picture for a class."""
    r = root(); m = mat('stage', '#eef3fb', .35, coat=.4); slab(r, m, edge=mat('navy', '#1c2b63', .45, coat=.3))
    for col, x, z, h, s in (('#27b9c0', -.62, .62, -10, 1.3), ('#ffbf2e', .3, .72, 4, 1.3), ('#7f93ff', .72, -.02, 24, 1.3), ('#b6d334', -.78, -.25, -4, 1.3), ('#f0705c', .02, -.62, 14, 1.6)):
        R, P = robot(col); put(R, x, z, h, s)
    cam()
SCENES = {k[2:]: v for k, v in globals().items() if k.startswith('s_')}
if __name__ == '__main__':
    a = sys.argv[1:]; size, samples, out = int(a[0]), int(a[1]), a[2]
    for name in a[3:]:
        t = time.time(); reset(); import bot; bot._m.clear(); SCENES[name](); 
        if name != 'parts': shadow_floor().location.z = -.125
        lights(key=24 if name in ('blackout', 'rescue') else 60); setup(size, size, samples); shoot(f'{out}/{name}.png'); print('DONE', name, round(time.time() - t), flush=True)
