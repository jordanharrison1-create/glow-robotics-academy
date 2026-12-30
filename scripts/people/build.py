"""Builds one low-triangle person with a single picture, posed standing straight with arms down, for src/three/people.ts"""
import sys; sys.path.insert(0,'/tmp/ppl')
from person import *
from thin import thin
import bpy, bmesh, colorsys
from PIL import Image, ImageDraw, ImageFilter
X=P+'textures/'; OUT='/tmp/ppl/out/'; import os; os.makedirs(OUT,exist_ok=True)
FOLK={
 'jacket':dict(race='caucasian',sex='male',skin='young_caucasian_male2',fit='male_casualsuit01',shoes='shoes02',hair='short02',hc=(.30,.20,.13),look={}),
 'tee':dict(race='african',sex='female',skin='young_african_female',fit='female_casualsuit01',tex='outfit_female_casualsuit01_racer.jpg',shoes='shoes01',hair='ponytail01',hc=(.10,.08,.07),shoe=(.5,.5,.49),look={'top':(.42,.55,.40)}),
 'vest':dict(race='african',sex='male',skin='young_african_male',fit='male_casualsuit05',shoes='shoes01',hair='short04',hc=(.07,.06,.055),look={}),
 'suit':dict(race='asian',sex='female',skin='young_asian_female',fit='toigo_female_double-breasted_suit',shoes='shoes04',hair='long01',hc=(.09,.07,.06),look={}),
 'works':dict(race='caucasian',sex='male',age='old',skin='middleage_caucasian_male',fit='male_worksuit01',shoes='shoes01',hair='short04',hc=(.35,.31,.27),look={},weight='maxweight',k=.35),
 'shirt':dict(race='caucasian',sex='male',skin='young_caucasian_male',fit='male_casualsuit03',shoes='shoes04',hair='short01',hc=(.42,.29,.17),look={}),
 'rider':dict(race='caucasian',sex='male',skin='young_caucasian_male2',fit='male_casualsuit06',shoes='shoes04',hair='short02',hc=(.33,.2,.1),look={'top':(.92,.72,.10)}),
}
J=['body','head','armL','foreL','armR','foreR','thighL','shinL','footL','thighR','shinR','footR']
def group(n):
    s='L' if n.endswith('.L') else 'R'
    if n.startswith(('head','jaw','neck02','neck03','eye','special','levator','oculi','orbic','oris','riso','tempo','tongue')): return 'head'
    if n.startswith('upperarm') : return 'arm'+s
    if n.startswith(('lowerarm','wrist','finger','metacarpal')): return 'fore'+s
    if n.startswith('upperleg'): return 'thigh'+s
    if n.startswith('lowerleg'): return 'shin'+s
    if n.startswith(('foot','toe')): return 'foot'+s
    return 'body'
MAP=np.zeros((NB,len(J)))
for i,b in enumerate(BONES): MAP[i,J.index(group(b['name']))]=1
def paint_out(im,boxes):
    for x0,y0,x1,y1 in boxes:
        W0,H0=im.size; b=[int(x0*W0),int(y0*H0),int(x1*W0),int(y1*H0)]
        a=np.asarray(im,float).copy(); reg=a[b[1]:b[3],b[0]:b[2]]; edge=np.concatenate([reg[0],reg[-1],reg[:,0],reg[:,-1]]); c=np.median(edge,0)
        n=np.random.RandomState(1).randn(*reg.shape[:2],1)*3; a[b[1]:b[3],b[0]:b[2]]=c+n; im=Image.fromarray(np.uint8(np.clip(a,0,255)))
    return im
def tint(im,c,m=None):
    a=np.asarray(im.convert('RGB'),float)/255; l=(a@[.3,.59,.11])[:,:,None]; r=l/np.median(l[l>.05])*np.array(c); r=np.clip(r,0,1)
    return r if m is None else a*(1-m)+r*m
def make(name):
    f=FOLK[name]; age=f.get('age','young'); S=f['sex']; w=f.get('weight','averageweight'); k=f.get('k',1)
    mix={f"macrodetails/{f['race']}-{S}-{age}":1,f"macrodetails/universal-{S}-{age}-averagemuscle-averageweight":1-(k if w!='averageweight' else 0)}
    if w!='averageweight': mix[f"macrodetails/universal-{S}-{age}-averagemuscle-{w}"]=k
    v=shape(mix)
    # pose
    R={}
    for s,e in (('L',1),('R',-1)):
        down=np.array([.17*e,-1,.0])
        R['clavicle.'+s]=lambda A,h,t,e=e: axis(np.array([0,0,1.]),-.10*e)
        def up(A,h,t,s=s,down=down): 
            el=(A@np.append(joint(v,'lowerarm01.%s____head'%s),1))[:3]; return rot_to(el-h,down)
        def part(A,h,t,s=s,down=down):
            sh_=(A@np.append(joint(v,'upperarm01.%s____head'%s),1))[:3]; el=(A@np.append(joint(v,'lowerarm01.%s____head'%s),1))[:3]; d=(el-sh_)/np.linalg.norm(el-sh_); m_=d*.68+down/np.linalg.norm(down)*.32; return rot_to(d,m_)
        R['shoulder01.'+s]=part
        R['upperarm01.'+s]=up
        def lo(A,h,t,s=s,e=e):
            wr=(A@np.append(joint(v,'wrist.%s____head'%s),1))[:3]; return rot_to(wr-h,np.array([.07*e,-1,.12]))
        R['lowerarm01.'+s]=lo
        R['wrist.'+s]=lambda A,h,t,s=s,e=e: rot_to((A@np.append(joint(v,'finger3-1.%s____head'%s),1))[:3]-h,np.array([-.02*e,-1,.12]))
        def leg(A,h,t,s=s,e=e):
            kn=(A@np.append(joint(v,'lowerleg01.%s____head'%s),1))[:3]; return rot_to(kn-h,np.array([.03*e,-1,.0]))
        R['upperleg01.'+s]=leg
        R['lowerleg01.'+s]=lambda A,h,t,s=s,e=e: rot_to((A@np.append(joint(v,'foot.%s____head'%s),1))[:3]-h,np.array([.0*e,-1,-.02]))
        def foot(A,h,t,s=s,e=e):
            d=(A@np.append(joint(v,'toe2-1.%s____head'%s),1))[:3]-h; g=joint(v,'toe2-1.%s____head'%s)-joint(v,'foot.%s____head'%s); return rot_to(d,np.array([.1*e*np.hypot(g[0],g[2]),g[1],np.hypot(g[0],g[2])]))
        R['foot.'+s]=foot
        for q in range(2,6):
            for j,a in ((1,.32+.05*q),(2,.5),(3,.35)):
                def cu(A,h,t,s=s,e=e,a=a,q=q):
                    across=(A@np.append(joint(v,'finger5-1.%s____head'%s),1))[:3]-(A@np.append(joint(v,'finger2-1.%s____head'%s),1))[:3]; return axis(across,a*e)
                R[f'finger{q}-{j}.{s}']=cu
    M,H,Tl=pose(v,R)
    # does the finger bend towards the palm? the palm looks at the thigh, so tips should come nearer the body
    parts=[]
    fit=proxy(f"proxies/outfit_{f['fit']}.pack",v); sh=proxy(f"proxies/shoes_{f['shoes']}.pack",v); ha=proxy(f"proxies/hair_{f['hair']}.pack",v)
    dele=np.unique(np.concatenate([fit['dele'],sh['dele'],ha['dele']])); bo=body(v,dele); cu=bo['uv'][bo['fu']].reshape(-1,4,2).mean(1); in_=((cu[:,0]>.72)&(cu[:,1]<.16))|((cu[:,0]<.17)&(cu[:,1]>.52)&(cu[:,1]<.7)); kq=np.repeat(~in_,4); bo.update(fv=bo['fv'][kq],fu=bo['fu'][kq],sizes=bo['sizes'][~in_]); ey=proxy('proxies/eyes_low-poly.pack',v); br=proxy('proxies/eyebrows_eyebrow00%d.pack'%(1 if S=='male' else 5),v)
    # pictures: tiles in a 1024 sheet
    A=1024; sheet=np.zeros((A,A,4)); sheet[:,:,3]=1
    def tile(im,x,y,w,h,alpha=None):
        a=np.asarray(Image.fromarray(np.uint8(np.clip(im,0,1)*255)).resize((w,h),Image.LANCZOS),float)/255; sheet[y:y+h,x:x+w,:3]=a[:,:,:3]
        if alpha is not None: sheet[y:y+h,x:x+w,3]=np.asarray(Image.fromarray(np.uint8(alpha*255)).resize((w,h),Image.LANCZOS),float)/255
    def place(p,x,y,w,h,src=(0,0,1,1)):
        u=(p['uv']-[src[0],src[1]])/[src[2]-src[0],src[3]-src[1]]; u=np.clip(u,.002,.998); return np.stack([(x+u[:,0]*w)/A,1-(y+(1-u[:,1])*h)/A],1)
    t=Image.open(X+f.get('tex',f"outfit_{f['fit']}.jpg")).convert('RGB')
    if name=='rider': t=paint_out(t,[(.22,.07,.32,.16),(.42,.1,.7,.22)])
    a=np.asarray(t,float)/255
    if 'top' in f['look']:
        m=np.zeros(a.shape[:2]+(1,)); m[:int(.43*a.shape[0])]=1; m[int(.55*a.shape[0]):int(.9*a.shape[0]),int(.72*a.shape[1]):]=1; sat=(a.max(2)-a.min(2))[:,:,None]; m*=np.clip(1-(sat-.25)*4,0,1) if name!='rider' else 1; a=tint(t,f['look']['top'],m)
    if name=='rider':
        z=np.asarray(Image.fromarray(np.uint8(a*255)).filter(ImageFilter.MedianFilter(41)),float)/255; a=np.where(((np.abs(a-z).max(2)>.12)&(np.arange(a.shape[0])[:,None]<.43*a.shape[0]))[:,:,None],z,a)
    if name=='works':
        b_=np.clip((a[:,:,2]-a[:,:,0]-.08)*6,0,1)[:,:,None]; l_=(a@[.3,.59,.11])[:,:,None]; a=a*(1-b_)+l_*np.array([.42,.55,.86])*b_; lite=np.clip((a.min(2)-.6)*5,0,1)[:,:,None]; a=a*(1-lite*.35)
    # soft shade baked where cloth meets: from the relief picture
    np_=X+f"outfit_{f['fit']}_normal.jpg"
    if os.path.exists(np_):
        n=np.asarray(Image.open(np_).convert('RGB').resize(t.size),float)/255; sl=(n[:,:,1]-.5)*.9+(n[:,:,0]-.5)*.35; a=np.clip(a*(1+sl[:,:,None]),0,1)
    tile(a,0,0,640,640); fit['uv2']=place(fit,0,0,640,640)
    s=np.asarray(Image.open(X+CATS[f['shoes']]).convert('RGB'),float)/255
    if 'shoe' in f: s=tint(Image.open(X+CATS[f['shoes']]),f['shoe'])
    tile(s,640,0,384,320); sh['uv2']=place(sh,640,0,384,320)
    # skin, only where it shows: everything under clothes is left as plain colour
    sk=Image.open(X+f"skin_{f['skin']}.jpg").convert('RGB'); mask=Image.new('L',sk.size); d=ImageDraw.Draw(mask); q=bo['uv'][bo['fu'].reshape(-1,4)]
    for poly in q: d.polygon([(u*sk.size[0],(1-w_)*sk.size[1]) for u,w_ in poly],fill=255)
    mask=mask.filter(ImageFilter.MaxFilter(15)); mk=np.asarray(mask,float)[:,:,None]/255; sa=np.asarray(sk,float)/255; mean=np.median(sa[(mk[:,:,0]>0)],0); sa=sa*mk+mean*(1-mk)
    HB=(.6,.30,1.0,1.0); W0=sk.size[0]
    tile(sa[int((1-HB[3])*W0):int((1-HB[1])*W0),int(HB[0]*W0):int(HB[2]*W0)],640,320,384,672); tile(sa,0,640,352,352)
    hu=place(bo,640,320,384,672,HB); lu=place(bo,0,640,352,352); inh=((bo['uv']>=[HB[0],HB[1]])&(bo['uv']<=[HB[2],HB[3]])).all(1); fh=np.repeat(inh[bo['fu'].reshape(-1,4)].all(1),4); bo['luv']=np.where(fh[:,None],hu[bo['fu']],lu[bo['fu']])
    hm=[h for h in CAT['hair'] if h['id']==f['hair']][0]['material']; hi=Image.open(X+hm['diffuse']).convert('RGBA'); ha_=np.asarray(hi,float)/255; g=ha_[:,:,:3]@[.3,.59,.11]; vis=ha_[:,:,3]>.3; g=g/np.median(g[vis]); g=np.clip(.35+g*.65,0,2.2)[:,:,None]*np.array(f['hc']); al=ha_[:,:,3]
    tile(g,352,640,288,352,al); ha['uv2']=place(ha,352,640,288,352)
    e=np.asarray(Image.open(X+('eyes_brown.png' if f['race']!='caucasian' else 'eyes_bluegreen.png')).convert('RGB'),float)/255; tile(e,0,992,32,32); ey['uv2']=place(ey,0,992,32,32)
    bi=np.asarray(Image.open(X+'eyebrows_eyebrow00%d.png'%(1 if S=='male' else 5)).convert('RGBA'),float)/255; tile(np.ones_like(bi[:,:,:3])*np.array(f['hc'])*.7,64,992,128,32,bi[:,:,3]); br['uv2']=place(br,64,992,128,32)
    # to blender: join, thin, triangulate
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs=[]
    def add(p,nm,keep):
        fc=[]; st_=0
        for z in p['sizes']: fc.append(p['fv'][st_:st_+z]); st_+=z
        E_=np.concatenate([np.stack([p['fv'],np.concatenate([np.roll(x,-1) for x in fc])],1)]); n_=len(p['p'])
        import scipy.sparse as sp
        L=sp.coo_matrix((np.ones(len(E_)*2),(np.r_[E_[:,0],E_[:,1]],np.r_[E_[:,1],E_[:,0]])),shape=(n_,n_)).tocsr(); L.data[:]=1; dg_=np.maximum(np.asarray(L.sum(1)).ravel(),1); avg=lambda x:(L@x)/dg_[:,None]
        ww=p['w'].copy()
        if nm in('fit','body'):
            for _ in range(5 if nm=='fit' else 2): ww=ww*.4+avg(ww)*.6
            ww/=np.maximum(ww.sum(1,keepdims=True),1e-9); p['w']=ww
        pos=apply(M,p['p'],ww)
        nn=np.zeros_like(pos)
        for x in fc: np.add.at(nn,x,np.cross(pos[x[1]]-pos[x[0]],pos[x[2]]-pos[x[0]]))
        nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
        if nm=='fit':
            sj=(M[IDX['upperarm01.L']]@np.append(H[IDX['upperarm01.L']],1))[:3]; near=np.exp(-((np.abs(pos[:,0])-sj[0]-.1)/.7)**4-((pos[:,1]-sj[1]-.2)/.8)**4)[:,None]
            for _ in range(5): pos=pos*(1-near*.5)+avg(pos)*near*.5
            low=np.clip((joint(v,'foot.L____head')[1]+1.4-pos[:,1])/1.2,0,1)[:,None]; pos=pos+nn*(.035+.09*low)
        if nm=='fit':
            pass
        if nm=='body':
            nk=joint(v,'neck01____head')[1]; k_=np.clip((nk+.55-pos[:,1])/.5,0,1)*(np.abs(pos[:,0])<2)*(pos[:,1]>0); pos=pos-nn*(.13*k_)[:,None]
            from scipy.spatial import cKDTree
            hp=apply(M,ha['p'],ha['w']); dd,_=cKDTree(hp).query(pos); eye=apply(M,ey['p'],ey['w']).mean(0); zc=joint(v,'head____head')[2]
            on=np.clip((.4-dd)/.2,0,1)*np.clip((pos[:,1]-eye[1]-.15+np.clip(zc+.3-pos[:,2],0,1)*1.2)/.2,0,1); pos=pos-nn*(.10*on)[:,None]
        if nm=='shoes': 
            top=joint(v,'foot.L____head')[1]+.55; ok=[(pos[x][:,1]<top).any() for x in fc]; mk_=np.repeat(ok,p['sizes']); p=dict(p,fv=p['fv'][mk_],fu=p['fu'][mk_],sizes=p['sizes'][np.array(ok)])
        luv=p['luv'] if 'luv' in p else p['uv2'][p['fu']]; st=np.cumsum(np.concatenate([[0],p['sizes']])); fs=[p['fv'][st[i]:st[i+1]] for i in range(len(p['sizes']))]
        used=np.unique(p['fv']); ren=-np.ones(len(pos),int); ren[used]=np.arange(len(used)); me=bpy.data.meshes.new(nm)
        fs2=[];lu=[]
        for i,x in enumerate(fs):
            u=luv[st[i]:st[i+1]]
            if len(x)==4 and x[3]==x[0]: x=x[:3];u=u[:3]
            fs2.append([int(a) for a in ren[x]]); lu.append(u)
        q=pos[used]; T_=[];TU=[]
        for x,u in zip(fs2,lu):
            for z in range(1,len(x)-1): T_.append((x[0],x[z],x[z+1])); TU.append((u[0],u[z],u[z+1]))
        T_=np.array(T_); TU=np.array(TU).reshape(-1,2); tris=len(T_); un,wi=np.unique(np.c_[T_.ravel(),(TU*4096).round()],axis=0,return_inverse=True); uv_=np.zeros((len(un),2)); uv_[wi.ravel()]=TU; W3=wi.reshape(-1,3)
        cost=None
        if nm=='body':
            ey_=apply(M,ey['p'],ey['w']).mean(0); cost=1+14*np.exp(-((q-ey_-[0,-.4,0])**2).sum(1)/1.6)
        if keep<tris: T_,W3=thin(q,T_,W3,keep,cost)
        me.from_pydata([(a[0],-a[2],a[1]) for a in q],[],T_.tolist()); uvl=me.uv_layers.new(name='uv'); uvl.data.foreach_set('uv',uv_[W3.ravel()].ravel().astype('f'))
        o=bpy.data.objects.new(nm,me); bpy.context.collection.objects.link(o)
        g=p['w'][used]@MAP
        for j,n in enumerate(J):
            vg=o.vertex_groups.new(name=n)
            for a in np.nonzero(g[:,j]>.01)[0]: vg.add([int(a)],float(g[a,j]),'REPLACE')
        me.shade_smooth()
        objs.append(o); print(nm,tris,'->',len(T_))
    add(bo,'body',2300); add(fit,'fit',2900); add(sh,'shoes',420); add(ha,'hair',900 if S=='female' else 700); add(ey,'eyes',60); add(br,'brows',40)
    dg=bpy.context.evaluated_depsgraph_get(); P_,N_,U_,W_=[],[],[],[]
    for o in objs:
        e=o.evaluated_get(dg); me=e.to_mesh(); uvl=me.uv_layers.active.data; cn=me.corner_normals
        for l in me.loops:
            vv=me.vertices[l.vertex_index]; P_.append((vv.co.x,vv.co.z,-vv.co.y)); n=cn[l.index].vector; N_.append((n.x,n.z,-n.y)); U_.append(tuple(uvl[l.index].uv)); g=np.zeros(len(J)); 
            for q in vv.groups:
                if q.group<len(J): g[q.group]=q.weight
            W_.append(g)
    P_,N_,U_,W_=map(np.array,(P_,N_,U_,W_))
    jw=lambda n:(M[IDX[n]]@np.append(H[IDX[n]],1))[:3]
    j={'hip':(jw('upperleg01.L')+jw('upperleg01.R'))/2,'neck':jw('neck02')}
    for s in 'LR': j.update({'arm'+s:jw('upperarm01.'+s),'fore'+s:jw('lowerarm01.'+s),'wrist'+s:jw('wrist.'+s),'thigh'+s:jw('upperleg01.'+s),'shin'+s:jw('lowerleg01.'+s),'foot'+s:jw('foot.'+s)})
    lo=P_[:,1].min(); k=1.85/(P_[:,1].max()-lo)
    fixp=lambda p:(p-np.array([0,lo,j['hip'][2]*0]))*k*np.array([-1,1,-1])
    P_=fixp(P_); N_=N_*[-1,1,-1]; j={n:fixp(p).round(4).tolist() for n,p in j.items()}
    # top four joints
    W_/=W_.sum(1,keepdims=True); o4=np.argsort(-W_,1)[:,:4]; w4=np.take_along_axis(W_,o4,1); w4/=w4.sum(1,keepdims=True)
    key=np.concatenate([P_.round(4),N_.round(2),U_.round(4)],1); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
    np.savez(OUT+name+'.npz',p=P_[first],n=N_[first],u=U_[first],j=o4[first],w=w4[first],i=inv.ravel(),joints=json.dumps(j))
    Image.fromarray(np.uint8(np.clip(sheet,0,1)*255),'RGBA').save(OUT+name+'.png')
    print(name,'verts',len(first),'tris',len(inv.ravel())//3,j)
CATS={o['id']:o['material']['diffuse'] for o in CAT['shoes']}
for n in (sys.argv[1:] or FOLK): make(n)
