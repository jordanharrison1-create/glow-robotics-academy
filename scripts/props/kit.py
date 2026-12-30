"""Blender helpers for the things in the 3D places: build parts, bake one picture, write the prop. Run with a Python that has bpy.
Built with Z up and the front looking along -Y, in metres of the real thing."""
import sys, os, math, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix
from pack import write
from PIL import Image, ImageDraw, ImageFont, ImageFilter
TX=os.environ.get('TX','/tmp/tx'); FONT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../node_modules')
parts=[]; mats={}
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True); parts.clear(); mats.clear()
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=1; w=bpy.data.worlds.new('w'); s.world=w
def rgb(h): h=h.lstrip('#'); return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in(0,2,4)]
def mat(name,colour,rough=.6,metal=0,tint=0,tex=None,wide=1.0,much=1.0,wear=0,dirt=.25,image=None,lines=None,low=0,mottle=.08):
    """tex: a photograph from TX used as light and dark over the paint. wear: pale edges. dirt: soft marks, `low` more of them near the ground. image: a picture laid on by the part's own uv. lines: [(axis, at, from, to on the other axis z, half width)] dark gaps."""
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear()
    out=n.new('ShaderNodeOutputMaterial'); bs=n.new('ShaderNodeBsdfDiffuse'); l.new(bs.outputs[0],out.inputs[0]); co=n.new('ShaderNodeTexCoord')
    def node(t,**k):
        q=n.new(t)
        for a,b in k.items(): setattr(q,a,b)
        return q
    def mix(a,b,f,mode='MIX'):
        q=node('ShaderNodeMix',data_type='RGBA',blend_type=mode); (l.new(f,q.inputs[0]) if hasattr(f,'links') else setattr(q.inputs[0],'default_value',f))
        for s,x in((6,a),(7,b)): (l.new(x,q.inputs[s]) if hasattr(x,'links') else setattr(q.inputs[s],'default_value',(*x,1)))
        return q.outputs[2]
    def math_(op,a,b=0,c=None):
        q=node('ShaderNodeMath',operation=op,use_clamp=False)
        for s,x in enumerate((a,b) if c is None else (a,b,c)): (l.new(x,q.inputs[s]) if hasattr(x,'links') else setattr(q.inputs[s],'default_value',x))
        return q.outputs[0]
    def noise(sc,det=4,ro=.6,stretch=(1,1,1)):
        mp=node('ShaderNodeMapping'); mp.inputs[3].default_value=[sc*s for s in stretch]; l.new(co.outputs['Object'],mp.inputs[0]); q=node('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=1; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=ro; l.new(mp.outputs[0],q.inputs['Vector']); return q.outputs[0]
    def ramp(v,a,b,lo=0,hi=1):
        q=node('ShaderNodeMapRange',clamp=True,interpolation_type='SMOOTHSTEP'); l.new(v,q.inputs[0])
        for i,x in((1,a),(2,b),(3,lo),(4,hi)): q.inputs[i].default_value=x
        return q.outputs[0]
    c=rgb(colour); tm=tint
    if image is not None:
        im=bpy.data.images.new(name,*image.size,alpha=True); a=np.asarray(image.convert('RGBA').transpose(Image.FLIP_TOP_BOTTOM),'f')/255; im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
        t=node('ShaderNodeTexImage',image=im); uv=node('ShaderNodeUVMap',uv_map='own'); l.new(uv.outputs[0],t.inputs[0]); c=mix(c,t.outputs[0],t.outputs[1]); tm=math_('MULTIPLY',math_('SUBTRACT',1,t.outputs[1]),tint)
    if tex:
        im=Image.open(f'{TX}/{tex}__col.webp').convert('RGB').resize((1024,1024)); a=np.asarray(im,'f')/255; a=a**2.2; a=a/a.mean((0,1)); a=np.clip((1+(a-1)*much)*.4,0,1); q=bpy.data.images.new(name+'t',1024,1024,float_buffer=True); q.colorspace_settings.name='Non-Color'; q.pixels.foreach_set(np.c_[a.reshape(-1,3),np.ones(1024*1024)].astype('f').ravel()); q.update()
        t=node('ShaderNodeTexImage',image=q,projection='BOX',projection_blend=.1); mp=node('ShaderNodeMapping'); mp.inputs[3].default_value=[1/wide]*3; l.new(co.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],t.inputs[0])
        g=node('ShaderNodeVectorMath',operation='SCALE'); g.inputs[3].default_value=2.5; l.new(t.outputs[0],g.inputs[0]); c=mix(c,g.outputs[0],1,'MULTIPLY')
    v=ramp(noise(2.2),.3,.7,1-mottle,1+mottle); cc=node('ShaderNodeCombineColor'); [l.new(v,cc.inputs[i]) for i in range(3)]; c=mix(c,cc.outputs[0],1,'MULTIPLY')
    if dirt:
        d=ramp(math_('MULTIPLY',noise(1.3,8,.7),noise(5,6,.7,(1,1,.25))),.2,.42,0,dirt)
        if low: s=node('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'],s.inputs[0]); d=math_('ADD',d,math_('MULTIPLY',ramp(s.outputs[2],0,low,.55,0),noise(3,5,.7)))
        c=mix(c,rgb('#3a332b'),d)
    if wear:
        be=node('ShaderNodeBevel',samples=6); be.inputs[0].default_value=wear; ge=node('ShaderNodeNewGeometry'); dt=node('ShaderNodeVectorMath',operation='DOT_PRODUCT'); l.new(be.outputs[0],dt.inputs[0]); l.new(ge.outputs['Normal'],dt.inputs[1])
        e=math_('MULTIPLY',ramp(dt.outputs['Value'],.985,.8,0,1),ramp(noise(6,6,.7),.4,.62,0,.8)); c=mix(c,rgb('#d9d6cf') if metal<.5 else rgb('#e8eaec'),math_('MULTIPLY',e,.55))
    if lines:
        s=node('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'],s.inputs[0]); tot=None
        for ax,at,lo,hi,w,ox in lines:
            u=s.outputs['xyz'.index(ax)]; o=s.outputs['xyz'.index(ox)]; k=math_('MULTIPLY',math_('LESS_THAN',math_('ABSOLUTE',math_('SUBTRACT',u,at)),w),math_('MULTIPLY',math_('GREATER_THAN',o,lo),math_('LESS_THAN',o,hi))); tot=k if tot is None else math_('MAXIMUM',tot,k)
        c=mix(c,rgb('#0c0d0f'),math_('MULTIPLY',tot,.85))
    if hasattr(c,'links'): l.new(c,bs.inputs[0])
    else: bs.inputs[0].default_value=(*c,1)
    em=node('ShaderNodeEmission',name='em'); (l.new(tm,em.inputs[0]) if hasattr(tm,'links') else setattr(em.inputs[0],'default_value',(tm,tm,tm,1)))
    m['g']=rough; m['m']=metal; m['t']=tint; mats[name]=m; return m
def obj(me,m,smooth=False,bevel=0,seg=1,uv=None):
    o=bpy.data.objects.new('p',me) if isinstance(me,bpy.types.Mesh) else me
    if o.name not in bpy.context.collection.objects: bpy.context.collection.objects.link(o)
    o.data.materials.clear(); o.data.materials.append(mats[m])
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=.6
    for p in o.data.polygons: p.use_smooth=bool(smooth or bevel)
    if smooth is True or bevel: o['auto']=1
    parts.append(o); return o
def mesh(v,f): me=bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(x) for x in f]); me.update(); return me
def box(m,w,d,h,x=0,y=0,z=0,bevel=0,seg=1,rot=(0,0,0),taper=1):
    """z is the bottom"""
    v=[(sx*w/2*(taper if sz else 1),sy*d/2*(taper if sz else 1),(sz-.5)*h) for sz in(0,1) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]; R=Matrix.Rotation(rot[2],3,'Z')@Matrix.Rotation(rot[1],3,'Y')@Matrix.Rotation(rot[0],3,'X')
    v=[R@Vector(p)+Vector((x,y,z+h/2)) for p in v]; return obj(mesh(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]),m,bevel=bevel,seg=seg)
def rod(m,r,a,b,seg=12,r2=None,caps=True,smooth=2):
    a,b=Vector(a),Vector(b); d=b-a; q=d.to_track_quat('Z','Y'); r2=r if r2 is None else r2
    v=[a+q@Vector((math.cos(t)*r,math.sin(t)*r,0)) for t in np.linspace(0,6.28318,seg,False)]+[b+q@Vector((math.cos(t)*r2,math.sin(t)*r2,0)) for t in np.linspace(0,6.28318,seg,False)]
    f=[(i,(i+1)%seg,seg+(i+1)%seg,seg+i) for i in range(seg)]
    if caps: f+=[tuple(range(seg))[::-1],tuple(range(seg,2*seg))]
    o=obj(mesh(v,f),m,smooth=smooth); o['auto']=1; return o
def tube(m,pts,r,seg=8):
    pts=[Vector(p) for p in pts]; v=[];f=[]; up=Vector((.13,.21,.97))
    for i,p in enumerate(pts):
        t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); a=t.cross(up).normalized(); b=t.cross(a)
        v+=[p+(a*math.cos(k)+b*math.sin(k))*r for k in np.linspace(0,6.28318,seg,False)]
        if i: f+=[((i-1)*seg+j,(i-1)*seg+(j+1)%seg,i*seg+(j+1)%seg,i*seg+j) for j in range(seg)]
    f+=[tuple(range(seg))[::-1],tuple(range(len(v)-seg,len(v)))]; o=obj(mesh(v,f),m,smooth=2); o['auto']=1; return o
def sheet(m,grid,flip=False,smooth=False):
    """grid: rows of points"""
    R,C=len(grid),len(grid[0]); f=[(i*C+j,i*C+j+1,(i+1)*C+j+1,(i+1)*C+j) for i in range(R-1) for j in range(C-1)]; f=[x[::-1] for x in f] if flip else f
    o=obj(mesh([p for r in grid for p in r],f),m,smooth=smooth); 
    if smooth: o['auto']=1
    return o
def prism(m,pts,a,b,axis='x',bevel=0,seg=1):
    """An outline (two numbers a point, anticlockwise) given depth from a to b along an axis."""
    P={'x':lambda p,t:(t,p[0],p[1]),'y':lambda p,t:(p[0],t,p[1]),'z':lambda p,t:(p[0],p[1],t)}[axis]; n=len(pts); v=[P(p,a) for p in pts]+[P(p,b) for p in pts]
    o=obj(mesh(v,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]),m,bevel=bevel,seg=seg); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def decal(m,w,h,x,y,z,face='-y'):
    """A flat picture with its own uv, standing just off a surface and looking the way `face` says."""
    ax={'-y':((1,0,0),(0,0,1)),'y':((-1,0,0),(0,0,1)),'x':((0,1,0),(0,0,1)),'-x':((0,-1,0),(0,0,1)),'z':((1,0,0),(0,1,0))}[face]; a,b=Vector(ax[0]),Vector(ax[1]); c=Vector((x,y,z))
    me=mesh([c+a*(s*w/2)+b*(t*h/2) for s,t in((-1,-1),(1,-1),(1,1),(-1,1))],[(0,1,2,3)]); u=me.uv_layers.new(name='own'); u.data.foreach_set('uv',[0,0,1,0,1,1,0,1]); o=obj(me,m); o['decal']=1; return o
def text(lines,size=(512,256),bg=None,fg='#f2f2ee',fs=60,align='left',font='bold'):
    f='/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'; f=f if os.path.exists(f) else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    im=Image.new('RGBA',size,bg or (0,0,0,0)); d=ImageDraw.Draw(im); y=size[1]*.06
    for t in lines:
        s=fs
        if isinstance(t,tuple): t,s=t
        F=ImageFont.truetype(f,s); w=d.textlength(t,font=F); d.text((size[0]*.05 if align=='left' else (size[0]-w)/2,y),t,font=F,fill=fg); y+=s*1.12
    return im
def finish(name,size=1024,quality=80,margin=.004,ao=1.0,sky=.0,density=None,out=None,far=1.0,preview=True):
    """Join, unwrap, bake colour and soft shade into one picture, write."""
    C=bpy.context; dg=C.evaluated_depsgraph_get(); objs=[]
    for o in list(parts):
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); (me.materials.clear(),me.materials.append(o.data.materials[0])) if not o.get('multi') else None
        if not me.uv_layers.get('own'): me.uv_layers.new(name='own')
        q=bpy.data.objects.new('q',me); q.matrix_world=o.matrix_world; C.collection.objects.link(q)
        if o.get('auto'): me.set_sharp_from_angle(angle=math.radians(38)); [setattr(p,'use_smooth',True) for p in me.polygons]
        objs.append(q)
    for o in parts: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; C.view_layer.objects.active=objs[0]; bpy.ops.object.join(); o=C.view_layer.objects.active; me=o.data
    me.uv_layers.new(name='uv'); me.uv_layers.active=me.uv_layers['uv']; me.uv_layers['uv'].active_render=True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY'); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=margin,area_weight=0,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=margin,rotate=True,shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    s=C.scene; pics=[]
    for kind in('col','ao','tint'):
        im=bpy.data.images.new(kind,size,size,float_buffer=True); im.colorspace_settings.name='Non-Color'
        for m in set(me.materials):
            n=m.node_tree.nodes; t=n.get('bake') or n.new('ShaderNodeTexImage'); t.name='bake'; t.image=im; n.active=t
            for z in n: z.select=False
            t.select=True
        s.render.bake.margin=6
        if kind=='col': s.cycles.samples=8; s.render.bake.use_pass_direct=False; s.render.bake.use_pass_indirect=False; s.render.bake.use_pass_color=True; bpy.ops.object.bake(type='DIFFUSE')
        elif kind=='tint':
            for m in set(me.materials): t=m.node_tree; t.links.new(t.nodes['em'].outputs[0],[q for q in t.nodes if q.type=='OUTPUT_MATERIAL'][0].inputs[0])
            s.cycles.samples=4; bpy.ops.object.bake(type='EMIT')
        else: s.world.light_settings.distance=far; s.cycles.samples=48; bpy.ops.object.bake(type='AO')
        a=np.empty(size*size*4,'f'); im.pixels.foreach_get(a); pics.append(a.reshape(size,size,4)[::-1])
    col,shade=pics[0][:,:,:3],pics[1][:,:,:1]; col=np.clip(col*(1-ao*.78*(1-shade)),0,1); srgb=np.where(col<.0031308,col*12.92,1.055*np.maximum(col,1e-9)**(1/2.4)-.055); img=Image.fromarray(np.uint8(np.clip(np.concatenate([srgb,np.clip(pics[2][:,:,:1],0,1)],2),0,1)*255+.5),'RGBA'); img=img if any(m['t'] for m in me.materials) else img.convert('RGB')
    L=len(me.loops); P=np.empty(L*3,'f'); vi=np.empty(L,'i'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',co); N=np.empty(L*3,'f'); me.corner_normals.foreach_get('vector',N); U=np.empty(L*2,'f'); me.uv_layers['uv'].data.foreach_get('uv',U)
    P=co.reshape(-1,3)[vi]; N=N.reshape(-1,3); mi=np.empty(len(me.polygons),'i'); me.polygons.foreach_get('material_index',mi); mi=np.repeat(mi,3); q=np.array([[m['g'],float(any(x['t'] for x in me.materials)),m['m']] for m in me.materials])[mi]; assert L==3*len(me.polygons)
    f=lambda a:np.c_[a[:,0],a[:,2],-a[:,1]]; P,N=f(P),f(N); P[:,1]-=P[:,1].min(); b=(P.min(0)+P.max(0))/2; P[:,[0,2]]-=b[[0,2]]
    k={} if out is None else dict(out=out); write(name,P,N,U.reshape(-1,2),None,q[:,0],q[:,1],q[:,2],img,quality=quality,**k)
