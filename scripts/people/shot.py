import bpy,sys,numpy as np,math
O='/tmp/ppl/out/'; names=sys.argv[2:]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
for q,n in enumerate(names):
    d=np.load(O+n+'.npz'); me=bpy.data.meshes.new(n); P=d['p']; me.from_pydata([(a,-c,b) for a,b,c in P],[],d['i'].reshape(-1,3).tolist()); uv=me.uv_layers.new(); uv.data.foreach_set('uv',d['u'][d['i']].ravel().astype('f')); me.shade_smooth()
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(O+n+'.png'); nt.links.new(t.outputs[0],b.inputs['Base Color']); nt.links.new(t.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=.8; me.materials.append(m)
    for k,(rz,dx) in enumerate(((180,0),(90+45+180,.0))):
        o=bpy.data.objects.new(n+str(k),me); sc.collection.objects.link(o); o.location=(q*.85,k*0+0,-k*2.0); o.rotation_euler=(0,0,math.radians(rz if k==0 else 215))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.85,.9,1); w.node_tree.nodes['Background'].inputs[1].default_value=.8
l=bpy.data.lights.new('s','SUN'); l.energy=3; lo=bpy.data.objects.new('s',l); lo.rotation_euler=(.8,.2,.5); sc.collection.objects.link(lo)
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=max(len(names)*.85,4.1*1.0)*1.02; co=bpy.data.objects.new('c',c); co.location=((len(names)-1)*.425,-10,-.05); co.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(co); sc.camera=co
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.render.resolution_x=1800; sc.render.resolution_y=int(1800*4.1/max(len(names)*.85,4.1)); sc.render.filepath=sys.argv[1]; sc.view_settings.view_transform='Standard'
bpy.ops.render.render(write_still=True)
