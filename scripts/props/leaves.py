"""Renders one spray of leaves on its twig, pale and see-through around the edges, for every tree and hedge. <python with bpy> scripts/props/leaves.py"""
import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from math import sin, cos, pi
start(); r=np.random.RandomState(8); S=bpy.context.scene
def leafmat(v):
    m=bpy.data.materials.new('l'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); o=n.new('ShaderNodeOutputMaterial'); b=n.new('ShaderNodeBsdfPrincipled'); t=n.new('ShaderNodeBsdfTranslucent'); a=n.new('ShaderNodeMixShader'); a.inputs[0].default_value=.35; u=n.new('ShaderNodeUVMap'); u.uv_map='u'; s=n.new('ShaderNodeSeparateXYZ'); l.new(u.outputs[0],s.inputs[0])
    w=n.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=3.2; w.bands_direction='DIAGONAL'; mp=n.new('ShaderNodeCombineXYZ'); ab=n.new('ShaderNodeMath'); ab.operation='ABSOLUTE'; l.new(s.outputs[1],ab.inputs[0]); l.new(s.outputs[0],mp.inputs[0]); q=n.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=-.8; l.new(ab.outputs[0],q.inputs[0]); l.new(q.outputs[0],mp.inputs[1]); l.new(mp.outputs[0],w.inputs[0])
    c=n.new('ShaderNodeMix'); c.data_type='RGBA'; c.inputs[6].default_value=(v*.88,v,v*.72,1); c.inputs[7].default_value=(v*1.12,v*1.12,v*.86,1); rp=n.new('ShaderNodeMapRange'); [setattr(rp.inputs[i],'default_value',x) for i,x in((1,.75),(2,1),(3,0),(4,.7))]; l.new(w.outputs[1],rp.inputs[0]); l.new(rp.outputs[0],c.inputs[0])
    l.new(c.outputs[2],b.inputs['Base Color']); l.new(c.outputs[2],t.inputs[0]); b.inputs['Roughness'].default_value=.38; l.new(b.outputs[0],a.inputs[1]); l.new(t.outputs[0],a.inputs[2]); l.new(a.outputs[0],o.inputs[0]); return m
M=[leafmat(v) for v in(.42,.5,.58,.66)]; tw=bpy.data.materials.new('tw'); tw.use_nodes=True; tw.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.2,.15,.1,1)
def leaf(p,a,L,tilt,roll):
    n=9; V=[];F=[];U=[]
    for i in range(n+1):
        t=i/n; w=L*.30*(sin(pi*t**.8)**.85)*(1-.25*t)+.001; w*=1+.05*(i%2); drop=-.16*L*t*t
        for s_ in(-1,-.5,0,.5,1): V.append((t*L,s_*w,drop+abs(s_)*w*.35)); U.append((t,s_*.5))
    for i in range(n):
        for j in range(4): k=i*5+j; F.append((k,k+5,k+6,k+1))
    me=mesh(V,F); u=me.uv_layers.new(name='u'); u.data.foreach_set('uv',[c for f in F for k in f for c in U[k]]); me.materials.append(M[r.randint(4)]); [setattr(q,'use_smooth',True) for q in me.polygons]
    o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); o.matrix_world=Matrix.Translation(p)@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(tilt,4,'Y')@Matrix.Rotation(roll,4,'X')
def twig(p,a,L,depth):
    pts=[Vector(p)]; 
    for i in range(8):
        a+=r.randn()*.13; pts.append(pts[-1]+Vector((cos(a),sin(a),r.randn()*.12))*L/8)
        if i>0:
            for s_ in(-1,1): leaf(pts[-1]+Vector((0,0,r.rand()*.06)),a+s_*(.75+r.rand()*.45),.15+r.rand()*.08,-.25-r.rand()*.5,r.randn()*.6)
        if depth and i in(1,3,5): twig(pts[-1],a+(1 if i%4==1 else -1)*(.75+r.rand()*.3),L*.55,0)
    leaf(pts[-1],a,.2,-.3,0); o=tube_(pts,.009 if depth else .005)
def tube_(pts,q): mats['t']=tw; o=tube('t',pts,q,6); return o
[twig((-.12*cos(a),-.12*sin(a),-.05*i),a,.62+.1*(i%3),1) for i,a in enumerate((.1,1.15,2.2,3.3,4.25,5.3))]
S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=512; S.cycles.samples=48; S.view_settings.view_transform='Standard'
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=1.85; co=bpy.data.objects.new('c',c); co.location=(0,0,5); bpy.context.collection.objects.link(co); S.camera=co
W=S.world; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); W.node_tree.nodes['Background'].inputs[1].default_value=.75
l=bpy.data.lights.new('s','SUN'); l.energy=2.6; l.angle=.1; lo=bpy.data.objects.new('s',l); lo.rotation_euler=(.6,-.5,0); bpy.context.collection.objects.link(lo)
S.render.filepath='/tmp/props/leaves.png'; bpy.ops.render.render(write_still=True)
a=np.asarray(Image.open('/tmp/props/leaves.png').convert('RGBA'),float); k=a[:,:,3]>128; m=a[k][:,:3].mean(0); a[:,:,:3]=np.clip(a[:,:,:3]/a[k][:,1].mean()*175,0,255); a[~k,:3]=np.median(a[k][:,:3],0); Image.fromarray(np.uint8(a),'RGBA').save(OUT_ if (OUT_:=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/art/world/leaves.webp')) else '',quality=82,method=6,exact=True); print('leaves',k.mean().round(2),os.path.getsize(OUT_)//1024,'KB')
