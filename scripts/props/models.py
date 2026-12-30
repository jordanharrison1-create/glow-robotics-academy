"""Everything that is modelled by hand for the 3D places. <python with bpy> scripts/props/models.py [name...]"""
import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from math import pi, sin, cos
rs=np.random.RandomState(3)
def wave(L,n,deep):
    """The folds of a pressed steel panel, along its length."""
    s=[]; p=L/n
    for i in range(n): a=-L/2+i*p; s+=[(a,0),(a+p*.28,0),(a+p*.5,deep),(a+p*.78,deep)]
    return s+[(L/2,0)]
def container():
    L,W,H=6.06,2.44,2.59
    mat('p','#cfd2d2',.52,.15,1,wear=.02,dirt=.3,low=.5,mottle=.1); mat('rod','#b7babb',.4,.7,.4,wear=.01,dirt=.3); mat('seal','#17181a',.8); mat('hole','#0d0e10',.9); mat('floor','#4a4038',.9)
    mark=text([('RCAU 204 518  3',58),('22G1',58)],(640,170)); mat('mark','#cfd2d2',.55,.1,1,image=mark,dirt=.2)
    spec=text([('MAX. GROSS   30 480 KG',30),('                    67 200 LB',30),('TARE             2 230 KG',30),('NET             28 250 KG',30),('CU. CAP.        33.2 CU.M',30)],(520,230)); mat('spec','#cfd2d2',.55,.1,1,image=spec,dirt=.2)
    haz=Image.new('RGBA',(400,64),(240,190,30,255)); d=ImageDraw.Draw(haz); [d.polygon([(x,64),(x+32,64),(x+64,0),(x+32,0)],fill=(20,20,22,255)) for x in range(-64,400,64)]; mat('haz','#ffffff',.6,image=haz)
    for sx in(-1,1):
        for sy in(-1,1):
            box('p',.16,.13,H-.2,sx*(L/2-.08),sy*(W/2-.065),.1,bevel=.012)
            for z in(0,H-.12): box('p',.19,.17,.12,sx*(L/2-.095),sy*(W/2-.085),z,bevel=.01); [box('hole',*q,.055,sx*(L/2-.095)+a,sy*(W/2-.085)+b,z+.032) for q,a,b in(((.004,.09),sx*.0955,0),((.1,.004),0,sy*.0855))]
    for sy in(-1,1): box('p',L-.3,.1,.16,0,sy*(W/2-.05),0,bevel=.012); box('p',L-.3,.07,.07,0,sy*(W/2-.04),H-.09,bevel=.01)
    for z in(0,H-.12): box('p',.12,W-.3,.13,-L/2+.06,0,z,bevel=.012)
    box('p',.12,W-.3,.13,L/2-.06,0,0,bevel=.012); box('p',.12,W-.3,.12,L/2-.06,0,H-.12,bevel=.012)
    for sy in(-1,1): w=wave(L-.32,20,.036); sheet('p',[[(x,sy*(W/2-.052+d*1),z) for x,d in w] for z in(.15,H-.08)],flip=sy>0)
    w=wave(W-.26,8,.045); sheet('p',[[(-L/2+.055-d,y,z) for y,d in w] for z in(.12,H-.11)],flip=True)
    w=wave(L-.24,19,-.02); sheet('p',[[(x,y,H-.03+d) for x,d in w] for y in(-W/2+.05,W/2-.05)])
    # doors
    X=L/2-.035
    for sy in(-1,1):
        y=sy*(W/4-.06); w=W/2-.17; box('p',.05,w,H-.27,X-.02,y,.135,bevel=.008); box('seal',.03,w+.035,H-.235,X-.03,y,.118)
        for k in range(4): box('p',.018,w-.1,.36,X+.008,y,.24+k*.56,bevel=.007)
        for q in(-.24,.24):
            yy=y+q; rod('rod',.017,(X+.05,yy,.06),(X+.05,yy,H-.06),10)
            for z in(.17,.75,1.4,2.05,H-.2): box('rod',.045,.09,.05,X+.028,yy,z,bevel=.006)
            for z in(.03,H-.11): box('rod',.06,.07,.07,X+.03,yy,z,bevel=.01)
            box('rod',.02,.3,.035,X+.065,yy+(.13 if sy*q<0 else -.13)*sy,1.05 if sy*q>0 else 1.13,bevel=.006)
        for z in(.3,.95,1.6,2.2): box('p',.05,.1,.13,X,sy*(W/2-.13),z,bevel=.01)
    decal('mark',.86,.23,X+.02,.72*1,H-.42,'x') if 0 else None
    decal('mark',.62,.165,X+.0195,.55,1.95,'x'); decal('spec',.5,.22,X+.0195,.55,1.4,'x')
    for sy,f in((-1,'-y'),(1,'y')): decal('mark',1.15,.305,(2.1)*(1 if sy<0 else -1),sy*(W/2+.002),H-.42,f)
    decal('mark',1.15,.305,-1.9,.6,H-.002,'z'); box('floor',L-.3,W-.2,.02,0,0,.06)
    for sy in(-1,1): decal('haz',.5,.08,X+.034,sy*.55,H-.06,'x')
    finish('container',1024,78,far=.5)
def crate():
    """A corrugated cardboard carton, taped and labelled."""
    mat('c','#b28e64',.92,0,1,tex=None,wear=.012,dirt=.16,mottle=.05,lines=[('x',0,.99,2,.004,'z')]); mat('tape','#c9ad7d',.35,0,.5,dirt=.08)
    lab=Image.new('RGBA',(300,200),(246,246,242,255)); d=ImageDraw.Draw(lab); x=16
    while x<284: w=rs.randint(2,7); d.rectangle([x,96,x+w,166],fill=(18,18,20)); x+=w+rs.randint(2,7)
    F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',26); d.text((16,12),'BAY 07  B-214',font=F,fill=(18,18,20)); d.line([16,50,284,50],fill=(18,18,20),width=3); d.text((16,58),'ROBOTICS LAB',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22),fill=(18,18,20)); d.text((90,170),'0 480 214 07',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20),fill=(18,18,20)); mat('lab','#ffffff',.45,image=lab,dirt=.05)
    up=Image.new('RGBA',(300,140),(0,0,0,0)); d=ImageDraw.Draw(up)
    for x in(60,150): d.polygon([(x,16),(x+34,60),(x+14,60),(x+14,104),(x-14,104),(x-14,60),(x-34,60)],fill=(60,38,22,230))
    d.rectangle([20,114,190,122],fill=(60,38,22,230)); d.polygon([(226,18),(284,18),(274,64),(236,64)],fill=(60,38,22,230)); d.rectangle([251,64,259,104],fill=(60,38,22,230)); d.rectangle([232,104,278,112],fill=(60,38,22,230)); mat('up','#b28e64',.92,0,1,image=up,dirt=.12,mottle=.05)
    # slightly bulged sides
    g=bpy.data.meshes.new('g'); bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=5,use_grid_fill=True)
    for v in bm.verts:
        c=v.co.copy()
        for i in range(3):
            if abs(c[i])>.499: a,b=c[(i+1)%3],c[(i+2)%3]; v.co[i]+=np.sign(c[i])*(.25-a*a)*(.25-b*b)*(.16 if i<2 else -.12)
        v.co.z+=.5
    bm.to_mesh(g); bm.free(); obj(g,'c',bevel=.012,seg=2)
    top=lambda x,y:1-(.25-min(.25,x*x))*(.25-min(.25,y*y))*.12+.0025
    ys=np.linspace(-.5,.5,9); sheet('tape',[[(x,y,top(x,y)) for x in(-.045,0,.045)] for y in ys])
    for s in(-1,1): sheet('tape',[[(x,s*(.5+(.25-(z-.5)**2 if z>.5 else .25)*.04+.0045),z) for x in(-.045,0,.045)] for z in(.74,.87,1.001)],flip=s>0)
    decal('lab',.36,.24,.2,-.5145,.62,'-y'); decal('lab',.36,.24,-.17,.18,1.002,'z'); decal('up',.34,.16,-.24,-.513,.2,'-y'); decal('up',.34,.16,-.24,.5145,.3,'y'); decal('up',.34,.16,.22,0,0,'z') if 0 else None; decal('up',.34,.16,.514,-.2,.28,'x'); decal('lab',.36,.24,-.5145,.1,.6,'-x')
    finish('crate',512,80,far=.3)
def pallet():
    mat('w','#a98a62',.88,tex='timber.grey-oak',wide=.9,much=1.3,wear=.006,dirt=.4,mottle=.16); 
    for i in range(7): box('w',1.2,.12 if i%2==0 else .1,.022,0,-.44+i*.1467,.122,bevel=.003,rot=(0,0,rs.randn()*.004))
    for y in(-.43,0,.43):
        for x in(-.52,0,.52): box('w',.14,.1,.078,x,y,.022,bevel=.003)
        box('w',1.2,.1,.022,0,y,0,bevel=.003)
    for x in(-.52,0,.52): box('w',.12,.98,.022,x,0,.1,bevel=.003)
    finish('pallet',512,78,far=.3)
def soft(m,w,d,h,x,y,z,r=.05,puff=.03,crease=0,rot=(0,0,0),cuts=(10,14,3)):
    """A cushion, mattress or folded cloth."""
    bm=bmesh.new(); nx,ny,nz=cuts; V={}
    def at(i,j,k):
        if (i,j,k) in V: return V[i,j,k]
        a,b,c=i/nx*2-1,j/ny*2-1,k/nz*2-1; q=(1-a**4)*(1-b**4); e=np.array([a*w/2,b*d/2,c*h/2]); c_=np.array([np.clip(e[0],-w/2+r,w/2-r),np.clip(e[1],-d/2+r,d/2-r),np.clip(e[2],-h/2+min(r,h/2*.98),h/2-min(r,h/2*.98))]); t=e-c_; n=np.linalg.norm(t); e=c_+(t/n*min(r,n) if n>1e-9 else 0)
        e[2]+=c*puff*q+(crease*(np.sin(a*9+b*4)*np.sin(b*13-a*3)+.6*np.sin(a*21+b*17))*(c>-.9)); V[i,j,k]=bm.verts.new(e); return V[i,j,k]
    for i in range(nx):
        for j in range(ny): bm.faces.new([at(i,j,nz),at(i+1,j,nz),at(i+1,j+1,nz),at(i,j+1,nz)]); bm.faces.new([at(i,j+1,0),at(i+1,j+1,0),at(i+1,j,0),at(i,j,0)])
    for k in range(nz):
        for i in range(nx): bm.faces.new([at(i,0,k),at(i+1,0,k),at(i+1,0,k+1),at(i,0,k+1)]); bm.faces.new([at(i+1,ny,k),at(i,ny,k),at(i,ny,k+1),at(i+1,ny,k+1)])
        for j in range(ny): bm.faces.new([at(nx,j,k),at(nx,j+1,k),at(nx,j+1,k+1),at(nx,j,k+1)]); bm.faces.new([at(0,j+1,k),at(0,j,k),at(0,j,k+1),at(0,j+1,k+1)])
    me=bpy.data.meshes.new('s'); R=Matrix.Translation((x,y,z+h/2))@Matrix.Rotation(rot[2],4,'Z')@Matrix.Rotation(rot[0],4,'X'); bm.transform(R); bm.to_mesh(me); bm.free(); o=obj(me,m); [setattr(p,'use_smooth',True) for p in me.polygons]; return o
def bed():
    """A ward bed: head at the back (+Y), foot to the front."""
    mat('white','#e9ebec',.4,wear=.006,dirt=.12); mat('board','#c9d3d8',.35,dirt=.06,mottle=.03); mat('trim','#5f7f92',.4,dirt=.05); mat('steel','#c3c8cc',.25,.8,dirt=.12); mat('sheet','#f2f4f5',.95,tex='fabric.linen',wide=.5,much=.35,dirt=.04,mottle=.03); mat('blanket','#7fa0b4',1,0,1,tex='fabric.boucle',wide=.35,much=.8,dirt=.06); mat('grey','#6d747b',.5,dirt=.15); mat('rub','#1b1d20',.8); mat('red','#c4402f',.4)
    L,W=2.1,.94; z=.46
    for sy in(-1,1):
        s=sy*(L/2-.03); h=.98 if sy>0 else .84
        box('board',W-.04,.035,h-.34,0,s,.34,bevel=.03,seg=3); box('trim',W-.12,.04,.05,0,s,h-.13,bevel=.012)
        for x in(-1,1): rod('steel',.018,(x*(W/2-.03),s,.2),(x*(W/2-.03),s,h),10)
        rod('steel',.018,(-W/2+.03,s,h),(W/2-.03,s,h),10)
        for x in(-1,1): rod('grey',.02,(x*.36,s*.86,.12),(x*.36,s*.86,.22),8); box('grey',.05,.09,.06,x*.36,s*.86,.1,bevel=.01); [rod('rub',.062,(x*.36+a,s*.86,.062),(x*.36+a+.022,s*.86,.062),18) for a in(-.034,.012)]; rod('steel',.02,(x*.36-.04,s*.86,.062),(x*.36+.04,s*.86,.062),10); box('red',.03,.05,.015,x*.36,s*.86-sy*.07,.13)
    for x in(-1,1): box('white',.05,L-.12,.07,x*(W/2-.09),0,.4,bevel=.008); box('grey',.05,L*.88,.05,x*.3,0,.2,bevel=.008)
    for y in(-.5,.5): box('grey',.62,.06,.05,0,y,.2,bevel=.008); rod('steel',.02,(-.28,y,.22),(-.28,y+.34,.42),8); rod('steel',.02,(.28,y,.22),(.28,y+.34,.42),8)
    rod('steel',.032,(0,-.3,.26),(0,.35,.38),12); box('white',.2,.3,.09,0,0,.24,bevel=.012)
    box('white',W-.14,L-.12,.03,0,0,z-.02,bevel=.006); soft('sheet',W-.1,L-.12,.15,0,0,z+.01,.045,.012,.0015,cuts=(10,18,3))
    soft('blanket',W+.02,L*.58,.15,0,-L*.19,z+.03,.05,.016,.0035,cuts=(14,20,3)); soft('sheet',W+.03,.24,.05,0,L*.13,z+.155,.024,.006,.003,cuts=(12,5,2))
    soft('sheet',.6,.38,.12,0,L*.345,z+.14,.055,.045,.003,rot=(.16,0,0),cuts=(10,8,3))
    for x in(-1,1):
        X=x*(W/2+.03)
        for y0,y1 in((-.42,.22),(.32,.86)):
            for zz in(.62,.72,.82): rod('steel',.011,(X,y0,zz),(X,y1,zz),8)
            for y in(y0,y1): rod('steel',.014,(X,y,.42),(X,y,.83),8)
            box('board',.02,.2,.06,X,(y0+y1)/2,.74,bevel=.008)
    box('white',.26,.012,.18,0,-L/2-.03,.52,bevel=.004); chart=text([('WARD 3   BED 07',34),('------------------',24),('OBS  08:00  12:00',26),('TEMP 36.8   36.9',26),('PULSE  72     70',26)],(400,260),(248,248,245,255),'#22303a'); mat('chart','#ffffff',.7,image=chart,dirt=.03); decal('chart',.23,.15,0,-L/2-.0375,.61,'-y')
    finish('bed',1024,80,far=.5)
def vehicle(name,S,glass,front,rear,wheels,doors,WR=.33,quarter=1.3,van=False):
    """A road car from cross-sections. S: x, half width, bottom, waist, half width of the roof, roof."""
    from scipy.interpolate import PchipInterpolator
    S=np.array(S); X=np.unique(np.concatenate([np.linspace(S[0,0],S[-1,0],44),S[:,0],*[np.array(g) for g in glass]])); T=[PchipInterpolator(S[:,0],S[:,i])(X) for i in range(1,6)]
    lines=[('x',d,.3,1.0 if not van else 1.9,.006,'z') for d in doors]+[('z',.335,doors[0],doors[-1],.006,'x')]
    mat('body','#e4e6e7',.2,.12,1,dirt=.1,low=.45,mottle=.02,lines=lines); mat('glass','#0c1114',.05,.2,dirt=.02,mottle=.02); mat('trim','#15171a',.45,dirt=.1,low=.3); mat('arch','#0a0b0c',.9); mat('tyre','#17181a',.82,dirt=.3,mottle=.15); mat('alloy','#b9bdc1',.25,.8,dirt=.2); mat('disc','#6b6f73',.4,.8); mat('chrome','#d5d8da',.12,.9)
    mat('lens','#e9eff2',.06,.1,dirt=.03); mat('led','#ffffff',.2); mat('tail','#a51713',.1,dirt=.03); mat('tail2','#5a0d0b',.1); plate=text([('261-D-204',118)],(520,120),(246,246,244,255),'#111318',align='mid'); d=ImageDraw.Draw(plate); d.rectangle([0,0,44,120],fill=(24,62,150)); d.text((6,78),'IRL',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',17),fill=(255,255,255)); mat('plate','#ffffff',.4,image=plate,dirt=.08)
    rows=[]
    for x,w,zb,zw,wr,zr in zip(X,*T):
        half=[(0,zb),(w*.86,zb),(w*.965,zb+.09),(w*.995,zb+.24),(w,(zb+.3+zw)/2),(w*.985,zw-.09),(w*.945,zw),(wr,zr-.055),(wr*.9,zr-.008),(wr*.45,zr+.012),(0,zr+.018)]; rows.append([(x,y,z) for y,z in half]+[(x,-y,z) for y,z in half[-2:0:-1]])
    n=len(rows[0]); v=[p for r in rows for p in r]; f=[];g=[]
    mid=lambda a,b,r: a-1e-6<=r and b
    for i in range(len(rows)-1):
        xm=(X[i]+X[i+1])/2
        for j in range(n):
            k=(j+1)%n; f.append((i*n+j,(i+1)*n+j,(i+1)*n+k,i*n+k)); e=min(j,n-1-j)
            side=glass[0][0]<xm<glass[0][1]; m=0
            if e==6 and side: m=2 if any(abs(xm-d)<.05 for d in doors[1:-1]) else 1
            if e==6 and side and xm>quarter: m=0
            for a,b in glass[1:]:
                if a<xm<b and e in(8,9): m=1
            if e in(0,): m=2
            if e==1 or (e==2 and not van): m=2
            g.append(m)
    f+=[tuple(range(n)),tuple(range((len(rows)-1)*n,len(rows)*n))[::-1]]; g+=[0,0]
    me=mesh(v,f); [me.materials.append(mats[m]) for m in('body','glass','trim','arch')]; me.polygons.foreach_set('material_index',g); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('body',me); bpy.context.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in me.polygons]; o['auto']=1; o['multi']=1
    for wx in wheels:
        for s_ in(-1,1):
            c=rod('arch',WR+.055,(wx,s_*.56,WR),(wx,s_*1.3,WR),32); parts.remove(c); c.hide_render=True; b=o.modifiers.new('c','BOOLEAN'); b.object=c; b.operation='DIFFERENCE'; b.solver='EXACT'; b.material_mode='TRANSFER'
    parts.append(o); W=S[:,1].max()
    for wx in wheels:
        for s_ in(-1,1):
            y=s_*(W-.12); prof=[(.0,.2),(.02,.205),(.035,WR-.05),(.06,WR-.012),(.1,WR),(.2,WR),(.235,WR-.03),(.24,.1)]; q=[[(wx+cos(t)*r,y+s_*(.11-d_),WR+sin(t)*r) for t in np.linspace(0,2*pi,33)] for d_,r in prof]; sheet('tyre',q,flip=s_>0,smooth=True)
            rod('disc',.15,(wx,y+s_*.03,WR),(wx,y+s_*.045,WR),20); rod('arch',.215,(wx,y+s_*.02,WR),(wx,y+s_*.028,WR),24); q=[[(wx+cos(t)*r,y+s_*(.105-d_),WR+sin(t)*r) for t in np.linspace(0,2*pi,33)] for d_,r in((.0,.208),(-.006,.222),(.02,.196),(.07,.19))]; sheet('alloy',q,flip=s_<0,smooth=True)
            for k in range(5):
                a=k*2*pi/5+.3
                for da in(-.13,.13): p0=(wx+cos(a+da*1.7)*.05,y+s_*.1,WR+sin(a+da*1.7)*.05); p1=(wx+cos(a+da)*.2,y+s_*.09,WR+sin(a+da)*.2); rod('alloy',.017,p0,p1,6)
            rod('alloy',.045,(wx,y+s_*.07,WR),(wx,y+s_*.115,WR),14)
    return front,rear,W
def car():
    """A compact electric hatchback of no particular make."""
    S=[(-2.06,.56,.30,.58,.40,.60),(-2.03,.68,.24,.66,.52,.69),(-1.93,.77,.2,.735,.6,.77),(-1.6,.86,.18,.82,.66,.865),(-1.2,.89,.18,.87,.69,.93),(-.82,.895,.18,.905,.69,.985),(-.5,.9,.18,.925,.665,1.17),(-.1,.9,.18,.94,.63,1.39),(.3,.9,.18,.95,.625,1.46),(.9,.9,.18,.965,.62,1.455),(1.4,.89,.18,.985,.605,1.40),(1.62,.875,.2,1.0,.59,1.33),(1.85,.85,.24,1.0,.59,1.12),(1.98,.80,.27,.93,.56,.985),(2.04,.70,.32,.84,.48,.87)]
    vehicle('car',S,[(-.62,1.5),(-.78,-.12),(1.55,1.9)],None,None,(-1.27,1.27),(-.55,.42,1.2),quarter=1.28)
    for s_ in(-1,1):
        soft('lens',.17,.3,.1,-1.915,s_*.6,.595,.03,.0,rot=(0,0,s_*.42),cuts=(4,6,2)); box('led',.012,.26,.018,-1.998,s_*.585,.685,rot=(0,0,s_*.42)); soft('tail',.1,.34,.1,1.97,s_*.6,.8,.025,0,rot=(0,0,-s_*.3),cuts=(4,6,2)); box('trim',.05,.26,.12,-1.985,s_*.52,.3,bevel=.02,rot=(0,0,s_*.3))
        soft('body',.13,.2,.12,-.5,s_*1.0,.93,.045,0,cuts=(4,6,3)); box('trim',.07,.12,.04,-.5,s_*.89,.95); decal('glass',.17,.1,-.434,s_*1.0,.99,'x')
        for x in(.22,1.02): box('body',.15,.025,.026,x,s_*.905,.845,bevel=.008)
        box('trim',1.9,.03,.05,.0,s_*.885,.19,bevel=.01)
    box('tail2',.03,1.0,.03,2.03,0,.86,bevel=.008); box('trim',.05,.92,.13,-2.03,0,.27,bevel=.02); box('trim',.03,.62,.05,-2.055,0,.52,bevel=.01); box('trim',.08,1.0,.12,2.0,0,.24,bevel=.02)
    decal('plate',.52,.115,-2.0665,0,.41,'-x'); decal('plate',.52,.115,2.058,0,.62,'x'); [tube('trim',[(-.78,y,1.0),(-.68,y+.28,1.045),(-.66,y+.5,1.055)],.008,5) for y in(-.45,.08)]; box('trim',.22,.05,.05,1.15,0,1.468,bevel=.015,taper=.5)
    finish('car',1024,80,far=.6)
def van():
    """An electric delivery van, plain."""
    S=[(-2.62,.70,.34,.80,.52,.84),(-2.58,.82,.27,.90,.62,.95),(-2.42,.92,.23,1.0,.70,1.08),(-2.1,.98,.2,1.1,.75,1.25),(-1.7,1.0,.2,1.15,.78,1.62),(-1.3,1.0,.2,1.17,.83,1.95),(-1.0,1.0,.2,1.18,.86,2.03),(-.3,1.0,.2,1.18,.88,2.07),(1.5,1.0,.2,1.18,.88,2.07),(2.45,.99,.22,1.18,.87,2.05),(2.58,.95,.28,1.16,.84,1.98)]
    vehicle('van',S,[(-1.9,-.75),(-2.2,-1.22)],None,None,(-1.72,1.55),(-1.62,-.62,.75),WR=.36,quarter=-.7,van=True)
    for s_ in(-1,1):
        soft('lens',.2,.3,.16,-2.46,s_*.72,.76,.04,.0,rot=(0,0,s_*.45),cuts=(4,6,2)); box('tail',.03,.09,.42,2.585,s_*.86,.95,bevel=.012); soft('trim',.12,.18,.28,-1.62,s_*1.12,1.18,.05,0,cuts=(4,4,4)); box('trim',.07,.1,.04,-1.62,s_*.98,1.2); box('trim',2.6,.03,.1,0,s_*1.0,.42,bevel=.012); [box('trim',.16,.025,.035,x,s_*1.0,1.02,bevel=.008) for x in(-.75,.62)]; box('trim',3.0,.02,.03,1.0,s_*.985,1.36)
    box('trim',.06,1.3,.2,-2.6,0,.33,bevel=.03); box('trim',.04,.8,.08,-2.625,0,.68,bevel=.015); box('trim',.1,1.8,.18,2.6,0,.3,bevel=.03); box('trim',.012,.012,1.4,2.588,0,.5); decal('plate',.52,.115,-2.634,0,.48,'-x'); decal('plate',.52,.115,2.592,-.35,.95,'x'); decal('glass',.6,.42,2.592,-.42,1.5,'x'); decal('glass',.6,.42,2.592,.42,1.5,'x'); [tube('trim',[(-2.12,y,1.22),(-1.95,y+.36,1.36),(-1.92,y+.62,1.37)],.009,5) for y in(-.6,.05)]
    finish('van',1024,80,far=.6)
# ---------- buildings ----------
def room(w,h,warm=False,curtain=True,blind=False,seed=1):
    """What is behind a pane of glass: a dim room, curtains drawn back, sky in the glass."""
    r=np.random.RandomState(seed); A=np.zeros((h,w,3)); y=np.linspace(0,1,h)[:,None]; x=np.linspace(0,1,w)[None]
    base=np.array([.20,.17,.13])*1.5 if warm else np.array([.075,.09,.105]); A[:]=base; A+= (np.exp(-((x-.62)**2/.05+(y-.35)**2/.06))[:,:,None])*(np.array([.75,.52,.28]) if warm else np.array([.05,.05,.05]))
    if blind:
        k=((y*22)%1<.75)&(y<.55); A=np.where(k[:,:,None],np.array([.62,.61,.58])*(.75+.25*((y*22)%1))[:,:,None],A)
    if curtain:
        for s_ in(0,1):
            e=(x if s_==0 else 1-x); fold=.62+.2*np.sin(e*120)+.1*np.sin(e*47+1); k=e<.17+.03*np.sin(y*3); A=np.where(k[:,:,None],np.array([.80,.76,.68])*(fold*(.95-.35*y))[:,:,None],A)
    sky_=np.clip(1-(y*1.1+x*.5),0,1)[:,:,None]*np.array([.30,.36,.42])*.8; A=A+sky_*.55; A*=1+r.randn(h,w,1)*.02
    return Image.fromarray(np.uint8(np.clip(A,0,1)*255)).filter(ImageFilter.GaussianBlur(1.2))
def wall(m,W,H,holes,y,deep=.14,face=-1,x0=0,z0=0,reveal=None):
    """A wall with openings (x,z,w,h: middle and bottom) and their sides."""
    xs=sorted({-W/2,W/2,*[a-w/2 for a,_,w,_ in holes],*[a+w/2 for a,_,w,_ in holes]}); zs=sorted({0,H,*[z for _,z,_,_ in holes],*[z+h for _,z,_,h in holes]}); v=[];f=[]
    def q(*p): n=len(v); v.extend(p); f.append((n,n+1,n+2,n+3))
    for i in range(len(xs)-1):
        for j in range(len(zs)-1):
            cx,cz=(xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2
            if any(abs(cx-a)<w/2 and z<cz<z+h for a,z,w,h in holes): continue
            q((x0+xs[i],y,z0+zs[j]),(x0+xs[i+1],y,z0+zs[j]),(x0+xs[i+1],y,z0+zs[j+1]),(x0+xs[i],y,z0+zs[j+1]))
    obj(mesh(v,f),m); v=[];f=[]
    for a,z,w,h in holes:
        l,r,b,t=x0+a-w/2,x0+a+w/2,z0+z,z0+z+h; Y=y+deep
        q((l,y,b),(l,y,t),(l,Y,t),(l,Y,b)); q((r,y,t),(r,y,b),(r,Y,b),(r,Y,t)); q((l,y,t),(r,y,t),(r,Y,t),(l,Y,t)); q((l,Y,b),(r,Y,b),(r,y,b),(l,y,b))
    if f: obj(mesh(v,f),reveal or m)
def window(x,z,w,h,y,frame='frame',glass='g0',sash=False,bars=(0,0),sill='sill',deep=.1):
    Y=y+deep; t=.05
    decal(glass,w-.02,h-.02,x,Y,z+h/2)
    for s_ in(-1,1): box(frame,t,.06,h,x+s_*(w/2-t/2),Y-.03,z,bevel=.006)
    for q in(0,h-t): box(frame,w,.06,t,x,Y-.03,z+q,bevel=.006)
    if sash: box(frame,w-.04,.075,.05,x,Y-.035,z+h/2-.02,bevel=.006)
    for i in range(bars[0]): box(frame,.026,.035,h-.04,x-w/2+(i+1)*w/(bars[0]+1),Y-.018,z+.02)
    for i in range(bars[1]): box(frame,w-.04,.035,.026,x,Y-.018,z+(i+1)*h/(bars[1]+1))
    if sill: box(sill,w+.16,.2,.07,x,y-.02,z-.07,bevel=.008)
def door(x,w,h,y,m='door',deep=.12,z=0):
    Y=y+deep; box(m,w,.05,h,x,Y,z,bevel=.004)
    for i in(-1,1):
        for zz,hh in((.18,.62),(.98,.5),(1.56,h-1.68)): box(m,w/2-.15,.025,hh,x+i*(w/4-.015),Y-.03,z+zz,bevel=.012)
    box('brass',.24,.02,.06,x,Y-.045,z+.88,bevel=.005); rod('brass',.03,(x+w/2-.09,Y-.03,z+1.05),(x+w/2-.09,Y-.09,z+1.05),12); rod('brass',.045,(x,Y-.03,z+1.5),(x,Y-.055,z+1.5),14)
def shared(brick=True):
    mat('frame','#f1f0ea',.45,dirt=.1,wear=.004); mat('sill','#c9c5ba',.9,tex='wall.concrete',wide=1.2,much=.7,dirt=.35); mat('brass','#b98f45',.25,.85,dirt=.1); mat('iron','#1b1d20',.5,.3); mat('lead','#565c62',.7,.2,dirt=.3); mat('slate','#4b5259',.75,dirt=.35,mottle=.2)
    for i,(wa,cu,bl) in enumerate(((0,1,0),(1,1,0),(0,0,1))): mat(f'g{i}','#1a2024',.05,.1,image=room(160,200,wa,cu,bl,i+1),dirt=.03)
def slates(W,D,z,rise,over=.14,front=True):
    """A pitched roof of real slates, ridge along X. The front half is laid course by course."""
    L=math.hypot(D/2+over,rise*(D/2+over)/(D/2)); a=math.atan2(rise,D/2); n=int(L/.24)
    for s_ in(-1,1):
        if s_>0: sheet('slate',[[(x,s_*(D/2+over),z-rise*over/(D/2)) for x in(-W/2,W/2)],[(x,0,z+rise) for x in(-W/2,W/2)]],flip=True); continue
        for i in range(n):
            t0,t1=i*L/n,(i+1.25)*L/n; k=int(W/.36); off=.5*(i%2)
            for j in range(-1,k+1):
                x0,x1=np.clip([-W/2+(j+off)*W/k+.004,-W/2+(j+1+off)*W/k-.004],-W/2,W/2)
                if x1-x0<.03: continue
                lift=.018+rs.rand()*.006; P=lambda x,t,l:(x,-(D/2+over)+t*cos(a)-l*sin(a),z-rise*over/(D/2)+t*sin(a)+l*cos(a)); obj(mesh([P(x0,t0,lift),P(x1,t0,lift),P(x1,t1,0.002),P(x0,t1,0.002),P(x0,t0,0),P(x1,t0,0)],[(0,1,2,3),(4,5,1,0)]),'slate')
    rod('lead',.06,(-W/2,0,z+rise+.02),(W/2,0,z+rise+.02),10)
def chimney(x,D,z,h,m,pots=3):
    box(m,.95,.55,h,x,0,z); box('sill',1.08,.68,.09,x,0,z+h,bevel=.01); box(m,.99,.59,.12,x,0,z+h-.3)
    for i in range(pots): a=x+(i-(pots-1)/2)*.28; rod('pot',.105,(a,0,z+h+.09),(a,0,z+h+.5),14,.085); rod('pot',.115,(a,0,z+h+.45),(a,0,z+h+.52),14)
def terrace(name,W,H,D,face,doorc,sash=True):
    """One house of a town terrace: door with a fanlight, tall sash windows, slates and a chimney."""
    shared(); mat('door',doorc,.22,dirt=.06,wear=.004); mat('pot','#a5583c',.9,dirt=.4); mat('step','#a9a59c',.9,tex='wall.concrete',wide=1.2,much=.6,dirt=.4)
    if face=='brick': mat('w','#8d5443',.95,0,1,tex='wall.brick-red',wide=1.15,much=1.0,dirt=.28,low=.8,mottle=.12); mat('w2','#7d4a3b',.95,0,1,tex='wall.brick-red',wide=1.15,dirt=.35)
    else: mat('w','#e9e3d6',.95,0,1,tex='wall.plaster-white',wide=2.4,much=1.6,dirt=.3,low=1.0,mottle=.08); mat('w2','#7d4a3b',.95,tex='wall.brick-red',wide=1.15,dirt=.35)
    dx=-W*.27; dw,dh=1.06,2.12; w1,h1=1.16,1.9; rows=[(.75,1.75),(3.45,1.85),(6.0,1.45)]; hs=[(dx,.16,dw,dh+.62)]; wx=W*.2
    hs.append((wx,rows[0][0]+.05,w1+.35,rows[0][1]))
    for z,h in rows[1:]: hs+=[(-W*.25,z,w1,h),(W*.25,z,w1,h)]
    wall('w',W,H,hs,-D/2); y=-D/2
    for i,(a,z,w,h) in enumerate(hs[1:]): window(a,z,w,h,y,glass=f'g{(i*2+(face!="brick"))%3}',sash=True,bars=(1 if i else 2,0)); box('w2' if face=='brick' else 'sill',w+.24,.05,.2,a,y-.012,z+h+.0,bevel=.006)
    door(dx,dw-.1,dh,y,z=.16); box('frame',dw,.09,.07,dx,y+.08,.16+dh); decal('g1',dw-.1,.5,dx,y+.12,.16+dh+.33); [tube('frame',[(dx,y+.105,.16+dh+.08),(dx+cos(t)*.5,y+.105,.16+dh+.08+sin(t)*.5)],.012,5) for t in np.linspace(.35,pi-.35,5)]
    for s_ in(-1,1): box('frame',.13,.1,dh+.62,dx+s_*(dw/2+.06),y-.03,.16,bevel=.015); box('frame',.17,.13,.14,dx+s_*(dw/2+.06),y-.04,dh+.72,bevel=.015)
    box('frame',dw+.42,.2,.13,dx,y-.06,dh+.86,bevel=.02); box('step',dw+.5,.62,.16,dx,y-.24,0,bevel=.015)
    box('sill',W,.09,.16,0,y-.03,H-.5,bevel=.01); box('sill',W,.07,.1,0,y-.02,3.0,bevel=.01); rod('iron',.05,(-W/2+.12,y-.09,.1),(-W/2+.12,y-.09,H-.1),10); [rod('iron',.062,(-W/2+.12,y-.09,z),(-W/2+.12,y-.09,z+.08),10) for z in(1.6,3.6,5.6)]; prism('iron',[(y-.16,H-.12),(y-.02,H-.12),(y-.02,H),(y-.16,H)],-W/2,W/2,'x')
    for s_ in(-1,1): obj(mesh([(s_*W/2,-D/2,0),(s_*W/2,D/2,0),(s_*W/2,D/2,H),(s_*W/2,0,H+D*.33),(s_*W/2,-D/2,H)],[(0,1,2,3,4) if s_>0 else (4,3,2,1,0)]),'w2')
    obj(mesh([(-W/2,D/2,0),(W/2,D/2,0),(W/2,D/2,H),(-W/2,D/2,H)],[(1,0,3,2)]),'w2'); slates(W,D,H,D*.33); chimney(W*.36,D,H+D*.33-.35,1.35,'w2')
    rod('iron',.02,(wx-1.3,y-.05,2.75),(wx-1.3,y-.35,2.85),6); finish(name,1024,80,far=.8)
def terrace1(): terrace('terrace1',5.6,7.9,5.6,'brick','#8f1f1c')
def terrace2(): terrace('terrace2',5.6,7.9,5.6,'render','#1d3a52')
def house():
    """A new flat-roofed house: render, larch boards and a lot of glass. The roof is where a drone lands."""
    W,D,H=8.8,6.8,7.4; shared(); mat('w','#ebe7dd',.93,0,1,tex='wall.plaster-white',wide=2.6,much=1.0,dirt=.07,low=.6,mottle=.05); mat('board','#a67b52',.8,tex='timber.grey-oak',wide=1.4,much=1.2,dirt=.25,mottle=.15); mat('dark','#2a2e33',.4,.3,dirt=.1,wear=.004); mat('door','#2f4a52',.35,dirt=.05); mat('roof','#8d9094',.95,tex='floor.concrete',wide=1.5,much=1.6,dirt=.4); mat('step','#b3b0a8',.9,dirt=.3); mat('solar','#0e1a2c',.12,.3,dirt=.05,lines=[('x',x,-9,9,.012,'y') for x in np.arange(-3.6,.2,.31)])
    y=-D/2; A=[(-2.2,.12,3.4,2.45),(1.05,.12,1.12,2.3),(-3.0,3.95,1.5,1.9),(-1.1,3.95,1.5,1.9),(2.9,3.6,2.2,2.6)]; wall('w',W,H,A+[(3.0,1.0,1.7,1.35)],y,deep=.2)
    window(-2.2,.12,3.4,2.45,y,'dark','g1',bars=(2,0),sill=None,deep=.18); door(1.05,1.02,2.2,y,z=.12,deep=.18); window(3.0,1.0,1.7,1.35,y,'dark','g2',bars=(1,0),sill='dark',deep=.18)
    for i,(a,z,w,h) in enumerate(A[2:]): window(a,z,w,h,y,'dark',f'g{(i+1)%3}',bars=(1,0),sill='dark' if i<2 else None,deep=.18)
    for i in range(20): z=3.3+i*.19; [box('board',b-a,.05,.175,(a+b)/2,y-.02,z,bevel=.004) for a,b in((-4.4,-3.76),(-2.24,-1.86),(-.34,1.7)) if not 0] if 3.9<z+.09<5.9 else box('board',6.1,.05,.175,-1.35,y-.02,z,bevel=.004)
    for i in(-1,1): box('dark',.05,.09,2.6,2.9+i*1.13,y-.03,3.6)
    for k in range(3): rod('dark',.018,(1.8,y-.12,3.75+k*.35),(4.0,y-.12,3.75+k*.35),6)
    box('dark',1.9,1.0,.1,1.05,y-.5,2.62,bevel=.01); box('step',1.9,1.1,.12,1.05,y-.5,0,bevel=.01); box('step',3.8,.9,.1,-2.2,y-.4,0,bevel=.01); box('frame',.12,.05,.2,1.85,y-.03,1.9,bevel=.01)
    for s_ in(-1,1):
        hs=[(1.2*s_,3.9,1.2,1.7),(-1.4*s_,3.9,1.2,1.7),(0,1.0,2.0,1.4)]; n0=len(parts); wall('w',D,H,hs,-W/2,deep=.2); [window(a,z,w,h,-W/2,'dark',f'g{i%3}',bars=(1,0),sill='dark',deep=.18) for i,(a,z,w,h) in enumerate(hs)]
        for o in parts[n0:]: o.data.transform(Matrix.Rotation(s_*pi/2,4,'Z'))
    obj(mesh([(-W/2,D/2,0),(W/2,D/2,0),(W/2,D/2,H),(-W/2,D/2,H)],[(1,0,3,2)]),'w'); obj(mesh([(-W/2,-D/2,H-.12),(W/2,-D/2,H-.12),(W/2,D/2,H-.12),(-W/2,D/2,H-.12)],[(0,1,2,3)]),'roof')
    for a,b,w,d in((0,y+.12,W+.1,.3),(0,-y-.12,W+.1,.3),(-W/2+.12,0,.3,D),(W/2-.12,0,.3,D)): box('dark',w,d,.1,a,b,H-.02,bevel=.01)
    for j in(-1,0,1): box('solar',3.4,1.1,.05,-1.9,j*1.45,H+.02,rot=(.12,0,0)); [box('frame',.05,1.0,.12,-1.9+q,j*1.45,H-.12) for q in(-1.4,1.4)]
    box('dark',1.3,1.3,.22,2.4,1.2,H-.12,bevel=.02); decal('g0',1.1,1.1,2.4,1.2,H+.105,'z'); rod('iron',.06,(3.4,-1.2,H-.1),(3.4,-1.2,H+.35),10)
    finish('house',1024,80,far=.9)
# ---------- furniture and kit ----------
def sofa():
    mat('f','#a3a5a6',1,0,1,tex='fabric.linen',wide=.3,much=.6,dirt=.05,mottle=.05); mat('f2','#b3b5b6',1,0,1,tex='fabric.linen',wide=.3,much=.6,dirt=.05); mat('leg','#6b4a2f',.5,tex='wall.walnut',wide=.5,dirt=.1); mat('c1','#b5873a',1,tex='fabric.linen',wide=.3,much=.6,dirt=.04); mat('c2','#33556b',1,tex='fabric.boucle',wide=.3,much=.6,dirt=.04)
    W,D=2.3,.92
    soft('f',W-.08,D-.1,.2,0,0,.14,.04,.005,.001,cuts=(12,6,2)); soft('f',W-.1,.2,.62,0,D/2-.13,.14,.07,.01,.001,rot=(-.06,0,0),cuts=(14,3,6))
    for s_ in(-1,1): soft('f',.2,D-.02,.46,s_*(W/2-.1),0,.14,.075,.02,.001,cuts=(4,8,5)); 
    for i in(-1,1):
        w=(W-.42)/2; soft('f2',w-.01,D-.3,.17,i*w/2,-.09,.33,.055,.035,.002,cuts=(9,8,3)); soft('f2',w-.02,.2,.42,i*w/2,D/2-.3,.46,.075,.03,.003,rot=(-.2,0,0),cuts=(9,4,6))
    soft('c1',.42,.15,.4,-.72,.02,.5,.07,.0,.004,rot=(-.35,0,.3),cuts=(7,4,7)); soft('c2',.4,.14,.38,.74,.03,.5,.07,.0,.004,rot=(-.35,0,-.35),cuts=(7,4,7))
    for x in(-1,1):
        for y in(-1,1): rod('leg',.026,(x*(W/2-.12),y*(D/2-.12),.15),(x*(W/2-.09),y*(D/2-.09),0),10,.016)
    finish('sofa',1024,78,far=.4)
def table():
    mat('oak','#b98f62',.45,tex='floor.oak',wide=1.1,much=.9,wear=.004,dirt=.1); mat('oak2','#a87f55',.5,tex='wall.oak',wide=.8,much=.9,dirt=.12); mat('cup','#e8e6e0',.25,dirt=.03); mat('tea','#4a2c17',.2); mat('book','#2f5568',.6,dirt=.05); mat('book2','#c0822c',.6,dirt=.05); mat('paper','#eee8d8',.9); mat('pot','#f0eee8',.35); mat('leaf','#4f6b38',.6,mottle=.25)
    W,D,H=1.4,.85,.74; box('oak',W,D,.036,0,0,H-.036,bevel=.008,seg=2)
    for x in(-1,1): box('oak2',.03,D-.2,.08,x*(W/2-.1),0,H-.116,bevel=.004); [rod('oak2',.03,(x*(W/2-.1),y*(D/2-.1),H-.04),(x*(W/2-.07),y*(D/2-.07),0),14,.019) for y in(-1,1)]
    for y in(-1,1): box('oak2',W-.2,.03,.08,0,y*(D/2-.1),H-.116,bevel=.004)
    q=[[(.36+cos(t)*r,-.15+sin(t)*r,H+z) for t in np.linspace(0,2*pi,21)] for z,r in((0,.03),(.004,.036),(.085,.043),(.085,.038),(.07,.037))]; sheet('cup',q,smooth=True); rod('tea',.037,(.36,-.15,H+.066),(.36,-.15,H+.072),20); tube('cup',[(.4,-.15,H+.07),(.435,-.15,H+.064),(.44,-.15,H+.035),(.4,-.15,H+.02)],.006,6)
    for i,(m,a) in enumerate((('book',.2),('book2',.05))): box(m,.24,.17,.03,-.4,.1,H+i*.031,bevel=.003,rot=(0,0,a)); box('paper',.232,.172,.022,-.396,.099,H+i*.031+.004,rot=(0,0,a))
    q=[[(cos(t)*r,.12+sin(t)*r,H+z) for t in np.linspace(0,2*pi,21)] for z,r in((0,.05),(.05,.075),(.1,.07),(.12,.06),(.12,.05),(.09,.05))]; sheet('pot',q,smooth=True)
    for i in range(26):
        a=i*2.4; r=.03+.11*((i*7)%10)/10; h=.1+.12*((i*3)%7)/7; c=Vector((cos(a)*r,.12+sin(a)*r,H+.1+h)); u=Vector((cos(a),sin(a),.35)).normalized(); w=u.cross(Vector((0,0,1))).normalized()*.022; obj(mesh([c-u*.045,c+w+Vector((0,0,.01)),c+u*.05,c-w+Vector((0,0,.01))],[(0,1,2,3)]),'leaf',smooth=2)
    finish('table',512,80,far=.35)
def tall(m,W,D,H,x,y,z,n,knob='steel',rows=1,gap=.006,bar=True):
    """A run of cupboard fronts."""
    for i in range(n):
        for j in range(rows): w=W/n; h=H/rows; box(m,w-gap,.022,h-gap,x-W/2+(i+.5)*w,y,z+j*h+gap/2,bevel=.003); bar and box(knob,min(.2,w*.5),.02,.012,x-W/2+(i+.5)*w,y-.03,z+(j+1)*h-.07,bevel=.003)
def kitchen():
    W,D,H=3.6,.62,.92; mat('front','#33424a',.5,dirt=.04,mottle=.03); mat('body','#e9e7e1',.6,dirt=.1); mat('top','#c9c4ba',.25,tex='floor.terrazzo',wide=1.0,much=.9,dirt=.04); mat('steel','#c2c6c9',.25,.85,dirt=.1); mat('black','#0c0d0f',.08,dirt=.02); mat('dark','#1a1c1f',.7); mat('wood','#b98f62',.5,tex='wall.oak',wide=.6); mat('green','#5a7a3c',.7,mottle=.3); mat('jar','#d8d2c2',.3); mat('ring','#3a3d41',.3)
    box('body',W-.02,D-.03,H-.16,0,.01,.12); box('dark',W-.06,D-.1,.12,0,.03,0); box('top',W,D,.035,0,0,H-.035,bevel=.004,seg=2); y=-D/2-.002
    tall('front',.6,0,.74,-1.5,y,.13,1,rows=3); tall('front',1.2,0,.74,-.6,y,.13,2); box('black',.59,.024,.6,.3,y,.135,bevel=.003); box('steel',.59,.024,.13,.3,y,.74,bevel=.003); box('steel',.48,.022,.02,.3,y-.035,.665,bevel=.005); [rod('ring',.018,(.12+i*.09,y-.01,.805),(.12+i*.09,y-.035,.805),12) for i in range(5)]; tall('front',1.2,0,.74,1.2,y,.13,2,rows=2)
    box('black',.58,.5,.008,.3,0,H,bevel=.002); [rod('ring',r,(.3+a,b,H+.0075),(.3+a,b,H+.0088),24) for a,b,r in((-.15,-.12,.085),(.15,-.12,.07),(-.15,.12,.07),(.15,.12,.095))]
    # sink: a dark well with a steel rim
    box('steel',.56,.42,.006,-.6,0,H-.001,bevel=.002); box('dark',.48,.34,.004,-.6,0,H+.004); box('steel',.42,.28,.003,-.6,0,H+.0075,bevel=.001); rod('ring',.03,(-.6,0,H+.0105),(-.6,0,H+.012),14); tube('steel',[(-.6,.22,H),(-.6,.22,H+.26),(-.6,.19,H+.32),(-.6,.1,H+.33),(-.6,.04,H+.27)],.013,10)
    box('wood',.36,.02,.26,1.0,D/2-.05,H,bevel=.006,rot=(-.12,0,0)); [rod('jar',.05,(1.4+i*.13,.16,H),(1.4+i*.13,.16,H+.16-i*.02),16) for i in range(3)]; [rod('wood',.052,(1.4+i*.13,.16,H+.16-i*.02),(1.4+i*.13,.16,H+.18-i*.02),16) for i in range(3)]
    rod('jar',.06,(-1.45,.12,H),(-1.45,.12,H+.11),16,.075)
    for i in range(22): a=i*2.4; r=.02+.08*((i*7)%10)/10; c=Vector((-1.45+cos(a)*r,.12+sin(a)*r,H+.14+.1*((i*3)%7)/7)); u=Vector((cos(a),sin(a),.5)).normalized(); w=u.cross(Vector((0,0,1))).normalized()*.02; obj(mesh([c-u*.03,c+w,c+u*.04,c-w],[(0,1,2,3)]),'green')
    finish('kitchen',1024,80,far=.4)
def cabinet2():
    """A ward's supply cupboard."""
    W,D,H=1.6,.55,.95; mat('front','#e6ebee',.4,dirt=.05,mottle=.02); mat('body','#cfd6da',.5,dirt=.08); mat('top','#f1f2f1',.3,dirt=.05); mat('steel','#bfc4c8',.25,.85); mat('blue','#3f7690',.45); mat('red','#b7392c',.45); mat('white','#f4f5f4',.6,dirt=.04); mat('clear','#9fc4d2',.1); mat('dark','#23272b',.7)
    lab=text([('GLOVES',44),('SIZE M',30)],(240,110),(63,118,144,255),'#ffffff'); mat('lab','#ffffff',.6,image=lab,dirt=.02); aid=Image.new('RGBA',(128,128),(183,57,44,255)); d=ImageDraw.Draw(aid); d.rectangle([52,22,76,106],fill=(255,255,255)); d.rectangle([22,52,106,76],fill=(255,255,255)); mat('aid','#ffffff',.5,image=aid,dirt=.02)
    box('body',W-.02,D-.02,H-.14,0,0,.1); box('dark',W-.08,D-.1,.1,0,.02,0); box('top',W,D,.035,0,0,H-.035,bevel=.012,seg=2); y=-D/2; tall('front',W-.04,0,.2,0,y,.7,4); tall('front',W-.04,0,.57,0,y,.12,4); [box('blue',.12,.004,.05,-W/2+.22+i*.39,y-.013,.6,bevel=.001) for i in range(4)]
    box('white',.24,.13,.1,-.5,.05,H,bevel=.004); decal('lab',.22,.09,-.5,-.0165,H+.05); box('white',.24,.13,.1,-.5,.06,H+.1,bevel=.004,rot=(0,0,.05)); decal('lab',.22,.09,-.5,-.0105,H+.15); box('red',.32,.18,.2,.45,.06,H,bevel=.02,seg=2); decal('aid',.12,.12,.45,-.0315,H+.1); box('dark',.12,.03,.025,.45,.06,H+.2,bevel=.006)
    rod('clear',.04,(0,.02,H),(0,.02,H+.13),16); rod('white',.018,(0,.02,H+.13),(0,.02,H+.19),10); box('white',.03,.07,.014,0,0,H+.185,bevel=.003); [box('steel',.3,.2,.02,.05,.1,H,bevel=.006) if 0 else None]
    finish('cabinet2',768,80,far=.4)
def bale():
    """A round bale in its net."""
    from scipy.ndimage import gaussian_filter
    N=768; im=np.zeros((N,N)); r=np.random.RandomState(5)
    for _ in range(16000):
        x,y=r.rand(2)*N; a=r.randn()*.35+(1.57 if r.rand()<.12 else 0); L=14+r.rand()*50; t=np.arange(L); X=(x+cos(a)*t).astype(int)%N; Y=(y+sin(a)*t).astype(int)%N; im[Y,X]=.35+.65*r.rand()
    im=gaussian_filter(im,.6,mode='wrap'); c=np.array([.93,.80,.52]); A=(.38+.75*im)[:,:,None]*c*(1+r.randn(N,N,1)*.03); side=A.copy()
    for k in range(0,N,16): side[k:k+1]=side[k:k+1]*.5+.42
    side[:,::24]=side[:,::24]*.6+.3; P=lambda a:Image.fromarray(np.uint8(np.clip(a,0,1)*255)).convert('RGBA')
    yy,xx=np.mgrid[0:N,0:N]/N*2-1; rr=np.hypot(xx,yy); th=np.arctan2(yy,xx); sp=(rr*17+th/6.283); E=im[(rr*N*.9).astype(int)%N,((th/6.283+.5)*N*3).astype(int)%N]; end=(.34+.72*E)[:,:,None]*c*(.72+.28*(np.sin(sp*6.283)*.5+.5))[:,:,None]*(1-.25*(rr[:,:,None]<.1))
    mat('side','#ffffff',.95,image=P(side),dirt=.12,mottle=.12); mat('end','#ffffff',.95,image=P(end),dirt=.1,mottle=.12); n=48; R=.62; bump=[1+.012*sin(i*2.1)+.01*sin(i*5.3) for i in range(n)]
    pr=[(0,.93),(.03,.985),(.09,1.0),(.6,1.012),(1.11,1.0),(1.17,.985),(1.2,.93)]; v=[(cos(i*2*pi/n)*R*q*bump[i%n],sin(i*2*pi/n)*R*q*bump[i%n],z) for z,q in pr for i in range(n+1)]; f=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(len(pr)-1) for i in range(n)]; me=mesh(v,f); u=me.uv_layers.new(name='own'); ix=[k for q in f for k in q]; u.data.foreach_set('uv',[w for k in range(0,len(ix),4) for q,t in zip(ix[k:k+4],(0,1,1,0)) for w in((q%(n+1))/n*3,pr[q//(n+1)][0]/1.2*1.0)]); obj(me,'side',smooth=2)['auto']=1
    for z,s_ in((0,-1),(1.2,1)):
        rg=[0,.33,.66,.93]; v=[(cos(i*2*pi/n)*R*q*(bump[i%n] if q>.5 else 1),sin(i*2*pi/n)*R*q*(bump[i%n] if q>.5 else 1),z+s_*(.02*(1-q)-.012*(q==.33))) for q in rg for i in range(n)]; f=[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(3) for i in range(n)]; f=[q if s_>0 else q[::-1] for q in f]; me=mesh(v,f); u=me.uv_layers.new(name='own'); u.data.foreach_set('uv',[w for q in f for k in q for w in(v[k][0]/R/2*.98+.5,v[k][1]/R/2*.98+.5)]); obj(me,'end',smooth=2)
    finish('bale',768,80,far=.5)
def tank():
    """A stainless process vessel with its fittings."""
    R,H=.85,2.7; mat('steel','#cfd4d8',.28,.75,1,dirt=.16,low=.4,mottle=.06,lines=[('z',z,-9,9,.004,'x') for z in(.95,1.75)]); mat('dull','#8e959b',.45,.6,dirt=.3); mat('blue','#2f5c7c',.45,.1,dirt=.2,wear=.008); mat('red','#b5342a',.45,dirt=.1); mat('white','#f1f1ec',.4,dirt=.04); mat('yellow','#e6ae1f',.5,dirt=.2,wear=.006); mat('conc','#a8a7a2',.95,tex='floor.concrete',wide=1.2,dirt=.4)
    dial=Image.new('RGBA',(128,128),(245,245,240,255)); d=ImageDraw.Draw(dial); [d.line([(64+cos(a)*46,64+sin(a)*46),(64+cos(a)*56,64+sin(a)*56)],fill=(20,20,20),width=4) for a in np.linspace(2.3,7.1,11)]; d.line([(64,64),(94,34)],fill=(180,40,30),width=6); mat('dial','#ffffff',.2,image=dial,dirt=.02); sg=text([('TANK 3',56),('PROCESS WATER',30)],(320,150),(47,92,124,255),'#ffffff',align='mid'); mat('sign','#ffffff',.4,image=sg,dirt=.05)
    pr=[(.3,.12),(.28,.35),(.32,.62),(.42,.79),(.55,R),(H-.38,R),(H-.24,.8),(H-.12,.62),(H-.04,.35),(H-.01,.12)]; q=[[(cos(t)*r,sin(t)*r,z) for t in np.linspace(0,2*pi,49)] for z,r in pr]; sheet('steel',q,smooth=True); box('conc',1.9,1.9,.08,0,0,0,bevel=.015)
    for i in range(4): a=pi/4+i*pi/2; rod('dull',.055,(cos(a)*.74,sin(a)*.74,.08),(cos(a)*.74,sin(a)*.74,.7),12); rod('dull',.1,(cos(a)*.74,sin(a)*.74,.08),(cos(a)*.74,sin(a)*.74,.1),14)
    for z in(.62,1.4,2.2): rod('dull',R+.012,(0,0,z),(0,0,z+.045),48)
    rod('dull',.26,(0,0,H-.04),(0,0,H+.03),28); rod('steel',.22,(0,0,H+.03),(0,0,H+.07),28); [rod('dull',.02,(cos(a)*.23,sin(a)*.23,H+.02),(cos(a)*.23,sin(a)*.23,H+.1),8) for a in np.linspace(0,2*pi,9)[:-1]]
    tube('blue',[(.5,.1,H-.1),(.5,.1,H+.18),(.5,.32,H+.26),(.5,.82,H+.26),(.5,.95,H+.12),(.5,.98,.3)],.055,12); tube('blue',[(0,0,.32),(0,0,.2),(0,-.2,.16),(0,-.98,.16)],.06,12); [rod('dull',.1,(0,y,.16),(0,y-.035,.16),18) for y in(-.5,-.93)]; rod('red',.02,(0,-.72,.2),(0,-.72,.36),8); q=[(cos(t)*.1,-.72+sin(t)*.1,.36) for t in np.linspace(0,2*pi,17)]; tube('red',q,.013,6); tube('red',[(-.1,-.72,.36),(.1,-.72,.36)],.01,6)
    for x in(-.17,.17): tube('yellow',[(-.45+x*.78,-R*.86-.16+x*.45,.1),(-.45+x*.78,-R*.86-.16+x*.45,H+.3)],.018,8)
    for z in np.arange(.3,H+.1,.27): tube('yellow',[(-.45-.17*.78,-R*.86-.16-.17*.45,z),(-.45+.17*.78,-R*.86-.16+.17*.45,z)],.012,6)
    rod('dull',.09,(.28,-R*.96-.02,1.5),(.28,-R*.96-.08,1.5),20); decal('dial',.15,.15,.28,-R*.96-.0815,1.5); decal('sign',.5,.235,.3,-R-.012,1.95); box('white',.52,.012,.25,.3,-R-.002,1.825,bevel=.004); rod('dull',.012,(.28,-R*.9,1.4),(.28,-R*.96-.05,1.42),6)
    finish('tank',1024,80,far=.5)
def barn():
    """A steel-framed farm shed with its doors half open."""
    W,D,H=9.0,6.0,3.4; mat('tin','#6d2f2a',.6,.2,1,dirt=.3,low=1.0,mottle=.12); mat('roof','#8d9499',.5,.5,dirt=.4,mottle=.15); mat('block','#9b9a94',.95,tex='wall.concrete',wide=1.6,dirt=.4,low=.6); mat('dark','#0f0f0f',.9); mat('door','#5d6a61',.6,.2,dirt=.3,low=.7,mottle=.12); mat('white','#e6e4dc',.6,dirt=.25); mat('steel','#7d8286',.4,.5,dirt=.3); mat('hay','#cfae6a',.95,mottle=.3)
    def panel(m,W_,H_,f,n=None): w=wave(W_,n or int(W_/.3),.035); return sheet(m,[[f(x,d,z) for x,d in w] for z in(0,H_)])
    for s_ in(-1,1): box('block',.2,D,1.1,s_*(W/2-.1),0,0,bevel=.01); panel('tin',D,H-1.1,lambda x,d,z,s_=s_:(s_*(W/2-.02+d),x*s_,1.1+z))
    for a,b in((-W/2,-1.7),(1.7,W/2)): box('block',b-a,.2,1.1,(a+b)/2,-D/2+.1,0,bevel=.01); w=wave(b-a,int((b-a)/.3),.035); sheet('tin',[[((a+b)/2+x,-D/2+.02-d,z) for x,d in w] for z in(1.1,H)])
    w=wave(W,30,.035); g=lambda x:H+(1-abs(x)/(W/2))*1.5; sheet('tin',[[(x,-D/2+.02-d,H-.02) for x,d in w],[(x,-D/2+.02-d,g(x)) for x,d in w]]); obj(mesh([(-W/2,D/2,0),(W/2,D/2,0),(W/2,D/2,H),(0,D/2,H+1.5),(-W/2,D/2,H)],[(4,3,2,1,0)]),'tin')
    for s_ in(-1,1): w=wave(D+.6,20,.03); q=[[(s_*x,y,z+d+.03) for y,d in w] for x,z in((W/2+.25,H-.09),(0,H+1.5))]; sheet('roof',q,flip=s_>0)
    box('roof',.4,D+.62,.05,0,0,H+1.53,bevel=.01); box('dark',3.4,.1,H-.3,0,-D/2+.9,0); box('dark',3.4,1,.04,0,-D/2+.5,H-.35); box('white',3.6,.14,.16,0,-D/2-.02,H-.32,bevel=.01); box('steel',7.2,.1,.09,.6,-D/2-.1,H-.1,bevel=.01)
    for a in(-1.05,2.75): w=wave(1.72,6,.03); sheet('door',[[(a+x,-D/2-.12-d,z) for x,d in w] for z in(.05,H-.12)]); [box('white',1.72,.03,.1,a,-D/2-.165,z,bevel=.005) for z in(.1,1.55,H-.3)]; [box('white',.1,.03,H-.2,a+q,-D/2-.165,.06,bevel=.005) for q in(-.81,.81)]
    for i in range(3): rod('hay',.55,(.2+i*.62-.3,-D/2+.75,.55+(i==1)*.95),(.2+i*.62-.3,-D/2+.85,.55+(i==1)*.95),22)
    for x in(-3.1,3.1): box('white',.9,.05,.6,x,-D/2-.03,1.9,bevel=.01); box('dark',.78,.06,.48,x,-D/2-.035,1.96)
    rod('steel',.05,(W/2-.12,-D/2-.1,0),(W/2-.12,-D/2-.1,H-.1),10); finish('barn',1024,78,far=1)
def tub():
    """A stacking plastic tote with its lid."""
    mat('p','#c9ccce',.42,0,1,wear=.008,dirt=.16,mottle=.05); mat('dark','#15171a',.7); mat('lab','#ffffff',.5,image=text([('KIT 12',60),('SENSORS',34)],(300,130),(245,245,240,255),'#15171a'),dirt=.05)
    W,D,H=1,.7,.6; box('p',W*.9,D*.88,H-.08,0,0,0,bevel=.02,seg=2,taper=1.06)
    for z in(.08,.3): box('p',W*.95,D*.94,.035,0,0,z,bevel=.008)
    for s_ in(-1,1):
        for x in(-.36,-.18,0,.18,.36): box('p',.03,.03,H-.12,x,s_*D*.455,.02,bevel=.006)
        for y in(-.2,0,.2): box('p',.03,.03,H-.12,s_*W*.467,y,.02,bevel=.006)
        box('dark',.02,.2,.05,s_*W*.49,0,H-.17,bevel=.006); box('p',.03,.26,.03,s_*W*.49,0,H-.115,bevel=.008)
    box('p',W,D,.05,0,0,H-.1,bevel=.012,seg=2); box('p',W*.98,D*.97,.045,0,0,H-.05,bevel=.018,seg=2); [box('p',W*.8,.025,.014,0,y,H-.008,bevel=.005) for y in(-.22,-.11,0,.11,.22)]; decal('lab',.3,.13,0,-D*.485,.24); box('p',.34,.02,.17,0,-D*.468,.155,bevel=.004)
    finish('tub',512,80,far=.25)
def rubble():
    """Broken masonry: lumps of concrete and brickwork with bent steel sticking out."""
    mat('c','#8b8781',.95,tex='floor.concrete',wide=.8,much=1.7,dirt=.4,mottle=.2); mat('b','#8a5747',.95,tex='wall.brick-red',wide=.8,much=1.2,dirt=.4,mottle=.15); mat('d','#5d5a56',.98,tex='floor.concrete',wide=.5,much=1.8,dirt=.5,mottle=.3); mat('s','#5b3d2a',.7,.4,dirt=.3); mat('w','#7d6448',.9,tex='timber.grey-oak',wide=.6,dirt=.5)
    r=np.random.RandomState(21)
    def lump(m,p,size,sq,n=22):
        bm=bmesh.new(); pts=[]
        for _ in range(n):
            q=np.array([r.uniform(-1,1) for _ in range(3)]); k=np.abs(q).argmax(); q[k]=np.sign(q[k])*(1-.12*r.rand()); pts.append(q*np.array(size)*.5)
        [bm.verts.new(q) for q in pts]; bmesh.ops.convex_hull(bm,input=bm.verts); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bm.transform(Matrix.Translation(p)@Matrix.Rotation(r.rand()*6,4,'Z')@Matrix.Rotation(r.randn()*sq,4,'X')@Matrix.Rotation(r.randn()*sq,4,'Y')); me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o=obj(me,m); o['auto']=1
    for i in range(40):
        a=i*2.4; q=math.sqrt((i+.5)/46); R=.92*q; z=(1-q)*.62+r.rand()*.05; k=.12+.34*r.rand()*(1-.35*q); lump(('c','b','c','d')[i%4],(cos(a)*R,sin(a)*R,z*.8+k*.2),(k*1.3,k,k*(.45+.4*r.rand())),.35)
    for i in range(70): a=r.rand()*6.28; R=.98*math.sqrt(r.rand()); k=.03+.06*r.rand(); lump(('c','b','d')[i%3],(cos(a)*R,sin(a)*R,max(.02,(1-R)*.62*.8+.02)),(k*1.3,k,k*.7),.5,9)
    for i in range(7): a=r.rand()*6.28; R=.6*r.rand(); p=Vector((cos(a)*R,sin(a)*R,.4)); d=Vector((r.randn()*.4,r.randn()*.4,.5)); tube('s',[p,p+d*.35,p+d*.6+Vector((.05*r.randn(),.05*r.randn(),0)),p+d*.75+Vector((.14*r.randn(),.14*r.randn(),-.04))],.009,5)
    box('w',1.1,.09,.05,.1,-.2,.42,bevel=.004,rot=(.1,.42,.6)); box('w',.8,.07,.05,-.3,.3,.3,bevel=.004,rot=(0,-.35,-1.1)); finish('rubble',1024,78,far=.4)
def lump():
    """One broken block, for scattering."""
    mat('c','#a19d97',.95,0,1,tex='floor.concrete',wide=.7,much=1.8,dirt=.4,mottle=.2); r=np.random.RandomState(9); bm=bmesh.new()
    for _ in range(34): q=np.array([r.uniform(-1,1) for _ in range(3)]); k=np.abs(q).argmax(); q[k]=np.sign(q[k])*(1-.16*r.rand()); bm.verts.new(q*np.array([.5,.36,.27]))
    bmesh.ops.convex_hull(bm,input=bm.verts); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bmesh.ops.bevel(bm,geom=bm.edges,offset=.02,segments=2,affect='EDGES'); me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); obj(me,'c')['auto']=1; finish('lump',256,80,far=.3)
def porch():
    """The front door of a house, on a scale with the people who use it."""
    W,D,H=1.63,1.1,2.25; shared(); mat('w','#935846',.95,0,1,tex='wall.brick-red',wide=.95,much=1.0,dirt=.2,low=.5,mottle=.1); mat('door','#1f4a4f',.22,dirt=.05,wear=.004); mat('step','#a9a59c',.9,tex='floor.concrete',wide=1.0,much=1.2,dirt=.35); mat('glow','#ffe2a8',.4); mat('mat','#3b3128',1,mottle=.3)
    no=text([('No.',30)],(96,96),(28,32,36,255),'#e8d9a8',align='mid'); mat('no','#ffffff',.3,image=no); y=-D/2
    wall('w',W,H,[(-.22,.12,1.0,1.95),(.56,.78,.3,1.15)],y,deep=.14); box('frame',1.0,.07,.06,-.22,y+.09,2.01); [box('frame',.05,.07,1.9,-.22+q,y+.09,.12) for q in(-.475,.475)]; door(-.22,.9,1.88,y,z=.12,deep=.12); window(.56,.78,.3,1.15,y,glass='g1',bars=(0,2),deep=.1)
    decal('g1',.5,.3,-.22,y+.085,1.72); [box('frame',.54,.02,.025,-.22,y+.08,z) for z in(1.56,1.86)]; [box('frame',.025,.02,.33,-.22+q,y+.08,1.55) for q in(-.26,.26)]
    for s_ in(-1,1): n0=len(parts); wall('w',D,H,[(0,.8,.5,1.0)],-W/2,deep=.12); window(0,.8,.5,1.0,-W/2,glass='g2',bars=(1,1),deep=.1); [o.data.transform(Matrix.Rotation(s_*pi/2,4,'Z')) for o in parts[n0:]]
    n0=len(parts); wall('w',W,H,[(-.3,.7,.5,1.0)],-D/2,deep=.12); window(-.3,.7,.5,1.0,-D/2,glass='g2',bars=(1,1),deep=.1); [o.data.transform(Matrix.Rotation(pi,4,'Z')) for o in parts[n0:]]
    # gable to the front
    R=.62; prism('w',[(-W/2,H),(W/2,H),(0,H+R)],y,y+.1,'y'); prism('w',[(-W/2,H),(W/2,H),(0,H+R)],D/2-.1,D/2,'y'); a=math.atan2(R,W/2); n=7
    for s_ in(-1,1):
        for i in range(n):
            t0,t1=i/n,(i+1.25)/n; X=lambda t:s_*(W/2+.13)*(1-t); Z=lambda t:H-.1+(R+.1)*t; off=.5*(i%2)
            for j in range(-1,5):
                y0,y1=np.clip([y-.14+(j+off)*.28,y-.14+(j+1+off)*.28-.008],y-.14,D/2)
                if y1-y0<.03: continue
                q=[(X(t0),y0,Z(t0)+.05),(X(t0),y1,Z(t0)+.05),(X(t1),y1,Z(t1)+.02),(X(t1),y0,Z(t1)+.02)]; obj(mesh(q+[(p_[0],p_[1],p_[2]-.03) for p_ in q[:2]],[(0,1,2,3) if s_>0 else (3,2,1,0),(4,5,1,0) if s_>0 else (0,1,5,4)]),'slate')
        u=[(s_*(W/2+.13),y-.13,H-.085),(s_*(W/2+.13),D/2+.09,H-.085),(0,D/2+.09,H+R+.015),(0,y-.13,H+R+.015)]; obj(mesh(u+u,[(0,1,2,3),(7,6,5,4)]),'slate')
        q=[(s_*(W/2+.13),H-.13),(0,H+R-.03),(0,H+R+.06),(s_*(W/2+.13),H-.03)]; prism('frame',q,y-.15,y-.11,'y'); prism('frame',q,D/2+.07,D/2+.11,'y')
    rod('lead',.03,(0,y-.14,H+R+.05),(0,D/2+.1,H+R+.05),8); box('step',1.35,.34,.12,-.22,y-.14,0,bevel=.012); box('mat',.7,.2,.014,-.22,y-.14,.12,bevel=.004)
    box('iron',.09,.09,.02,.3,y-.09,1.98); box('glow',.07,.07,.13,.3,y-.09,1.84,bevel=.01); box('iron',.1,.1,.03,.3,y-.09,1.81,bevel=.006); rod('iron',.012,(.3,y,2.02),(.3,y-.09,2.02),6); decal('no',.11,.11,.3,y-.004,1.6); rod('pot',.12,(.56,y-.16,0),(.56,y-.16,.24),14,.15) if 0 else None
    finish('porch',1024,80,far=.6)
def view(w,h):
    """A garden, out of focus."""
    r=np.random.RandomState(4); y=np.linspace(0,1,h)[:,None,None]; A=np.array([.74,.84,.93])*(1-y*.35)+np.array([.2,.17,.12])*y*.6; A=np.repeat(A,w,1); im=Image.fromarray(np.uint8(np.clip(A,0,1)*255)); d=ImageDraw.Draw(im)
    for k in range(5): c=(int(150-k*14),int(172-k*12),int(150-k*22)); hh=h*(.45+k*.035); pts=[(0,h)]+[(x,hh+math.sin(x*.01*(k+1)+k*2)*h*.03+r.randn()*2) for x in range(0,w+8,8)]+[(w,h)]; d.polygon(pts,fill=c)
    for _ in range(420): x=r.choice([.12,.2,.82,.9,.7])*w+r.randn()*w*.07; yy=h*(.3+.22*r.rand()+.1*r.randn()); q=r.uniform(4,13)*w/400; g=r.uniform(.55,1.15); d.ellipse([x-q,yy-q,x+q,yy+q],fill=(int(92*g),int(124*g),int(66*g)))
    d.rectangle([0,h*.62,w,h*.72],fill=(136,108,82)); [d.line([(x,h*.62),(x,h*.72)],fill=(110,86,64),width=2) for x in range(0,w,14)]; d.rectangle([0,h*.72,w,h],fill=(118,142,84)); [d.line([(x,h*.73+r.rand()*h*.27)]*2+[(x+4,h)],fill=(100,128,70)) for x in range(0,w,3)]
    im=im.filter(ImageFilter.GaussianBlur(w/170)); a=np.asarray(im,float); a=a*.82+48; return Image.fromarray(np.uint8(np.clip(a,0,255)))
def windowset():
    """A sitting-room window with its curtains, rail and sill."""
    mat('frame','#f3f2ed',.4,dirt=.05,wear=.004); mat('view','#ffffff',.08,image=view(700,440),dirt=0,mottle=0); mat('curt','#cfc6b6',1,0,1,tex='fabric.linen',wide=.3,much=.6,dirt=.05,mottle=.05); mat('rail','#3c3f43',.35,.6); mat('pot','#e9e4da',.4); mat('leaf','#5d7b42',.6,mottle=.25)
    W,H=2.2,1.3; decal('view',W,H,0,-.01,.9+H/2); 
    for x in(-W/2,0,W/2): box('frame',.07,.1,H+.07,x,-.04,.865,bevel=.008)
    for z in(.865,.865+H): box('frame',W+.07,.1,.07,0,-.04,z,bevel=.008)
    for x in(-W/4,W/4): box('frame',W/2-.05,.05,.04,x,-.03,.9+H*.68,bevel=.006)
    box('frame',W+.3,.24,.045,0,-.11,.83,bevel=.01); rod('rail',.018,(-W/2-.62,-.2,2.42),(W/2+.62,-.2,2.42),10); [soft('rail',.07,.07,.07,s_*(W/2+.63),-.2,2.385,.034,0,cuts=(4,4,4)) for s_ in(-1,1)]
    for s_ in(-1,1):
        n=60; zs=np.linspace(.04,2.4,10); g=[]
        for z in zs:
            k=1-.12*sin((z-.1)*1.4); g.append([(s_*(W/2-.12+(x-.0)*.62*k+.02),-.2-.055*sin(x*6.283*6+.5*sin(z*1.3))*(1-.25*(z/2.4)),z) for x in np.linspace(0,1,n)])
        sheet('curt',g,smooth=True); sheet('curt',g,flip=True,smooth=True)
    q=[[(.55+cos(t)*r_,-.13+sin(t)*r_,.875+z) for t in np.linspace(0,6.2832,17)] for z,r_ in((0,.05),(.12,.075),(.12,.06),(.1,.055))]; sheet('pot',q,smooth=True)
    for i in range(30): a=i*2.4; r_=.02+.1*((i*7)%10)/10; c=Vector((.55+cos(a)*r_,-.13+sin(a)*r_*.8,.99+.16*((i*3)%7)/7)); u=Vector((cos(a),sin(a),.5)).normalized(); w=u.cross(Vector((0,0,1))).normalized()*.022; obj(mesh([c-u*.04,c+w,c+u*.05,c-w],[(0,1,2,3)]),'leaf')
    finish('windowset',1024,82,far=.3)
def container0():
    """The same container a long way off: the folds are only in the picture."""
    L,W,H=6.06,2.44,2.59; ln=[('x',x,-9,9,.022,'z') for x in np.arange(-2.8,2.9,.28)]; mat('p','#cfd2d2',.55,.1,1,dirt=.3,low=.5,mottle=.1,lines=ln); mat('d','#bfc3c4',.55,.1,1,dirt=.3,lines=[('y',y,-9,9,.03,'z') for y in(-.85,-.4,0,.4,.85)]); mat('e','#dfe2e2',.5,.1,1,dirt=.2)
    box('p',L-.1,W-.06,H-.1,0,0,.05); [box('d',.03,W-.1,H-.12,s_*(L/2-.04),0,.06) for s_ in(-1,1)]
    for sy in(-1,1): [box('e',L,.05,.12,0,sy*(W/2-.02),z) for z in(0,H-.12)]; [box('e',.12,.05,H,sx*(L/2-.06),sy*(W/2-.02),0) for sx in(-1,1)]
    finish('container0',256,78,far=.4)
# ---------- things a robot can carry (built one unit across; the paint takes the colour the mission gives it) ----------
def lathe(m,prof,n=36,x=0,y=0):
    return sheet(m,[[(x+cos(t)*r,y+sin(t)*r,z) for t in np.linspace(0,6.28318,n+1)] for r,z in prof],smooth=True)
def mug():
    mat('g','#e6e6e6',.16,0,1,dirt=.04,mottle=.03); mat('in','#f4f1ea',.2,dirt=.05); mat('tea','#5a3519',.08,mottle=.06); mat('foot','#d9d2c4',.8)
    lathe('g',[(.0,.012),(.3,.012),(.335,.0),(.355,.03),(.375,.12),(.38,.3),(.385,.9),(.39,.975),(.38,.995)]); lathe('in',[(.38,.995),(.362,.985),(.352,.95),(.348,.8)]); lathe('tea',[(.35,.86),(.2,.858),(.001,.858)])
    tube('g',[(.36,0,.8),(.45,0,.83),(.56,0,.78),(.61,0,.62),(.6,0,.44),(.52,0,.28),(.43,0,.22),(.36,0,.24)],.052,12); finish('mug',512,84,far=.3)
def part():
    """A cast gearbox with a shaft, bolts and ribs."""
    mat('c','#cfd1d2',.42,.15,1,wear=.012,dirt=.3,mottle=.12); mat('st','#b9bdc1',.25,.9,dirt=.15,wear=.004); mat('bk','#24282d',.6,dirt=.2); lab=text([('GB-04',60),('RATIO 24:1',30),('MADE FOR ROBOTICS LAB',17)],(256,150),(236,236,232,255),'#17191c'); mat('lab','#ffffff',.4,image=lab,dirt=.12)
    box('c',.92,.92,.34,z=.02,bevel=.045,seg=3); box('c',.92,.92,.44,z=.42,bevel=.045,seg=3); box('bk',.95,.95,.05,z=.365,bevel=.01); box('c',1.0,1.0,.05,z=.335,bevel=.012); box('c',1.0,1.0,.05,z=.405,bevel=.012)
    for i in range(4):
        a,b=(1 if i%2 else -1),(1 if i<2 else -1); rod('st',.05,(a*.44,b*.44,.455),(a*.44,b*.44,.51),6,smooth=False); rod('st',.045,(a*.33,b*.33,.86),(a*.33,b*.33,.905),6,smooth=False); rod('bk',.07,(a*.38,b*.38,0),(a*.38,b*.38,.03),12)
    for k in range(4):
        R=Matrix.Rotation(k*pi/2,4,'Z')
        for x in(-.24,-.12,0,.12,.24):
            if k==0: continue
            o=box('c',.035,.05,.32,x,-.465,.48,bevel=.01); o.data.transform(R@Matrix.Translation(o.location)); o.location=(0,0,0)
    decal('lab',.5,.29,0,-.462,.65); rod('c',.3,(0,0,.84),(0,0,.9),32); rod('bk',.2,(0,0,.9),(0,0,.915),28); rod('st',.1,(0,0,.9),(0,0,.98),20); rod('st',.028,(0,-.46,.2),(0,-.5,.2),6,smooth=False)
    finish('part',1024,80,far=.3)
def medkit():
    """A first-aid case with a clasp and a handle."""
    mat('c','#d9d9d9',.4,0,1,wear=.008,dirt=.16,mottle=.05); mat('w','#f3f4f3',.35,dirt=.1); mat('bk','#2a2e33',.5,dirt=.12); mat('st','#c3c7cb',.25,.9,dirt=.1); im=Image.new('RGBA',(200,200),(246,247,246,255)); d=ImageDraw.Draw(im); d.rectangle([80,30,120,170],fill=(26,122,76)); d.rectangle([30,80,170,120],fill=(26,122,76)); mat('x','#ffffff',.4,image=im,dirt=.06)
    box('c',.98,.76,.42,z=.02,bevel=.05,seg=3); box('c',.98,.76,.4,z=.46,bevel=.05,seg=3); box('w',.985,.765,.03,z=.438,bevel=.006); box('c',1.0,.79,.03,z=.405,bevel=.01); box('c',1.0,.79,.03,z=.47,bevel=.01)
    for x in(-.3,.3): box('bk',.13,.035,.16,x,-.395,.37,bevel=.012); box('st',.07,.02,.05,x,-.415,.43,bevel=.006)
    box('w',.4,.012,.3,0,-.383,.52,bevel=.004); decal('x',.27,.27,0,-.391,.67)
    tube('bk',[(-.2,0,.85),(-.2,0,.93),(-.15,0,.96),(.15,0,.96),(.2,0,.93),(.2,0,.85)],.028,10); [box('bk',.09,.09,.03,x,0,.85,bevel=.01) for x in(-.2,.2)]
    for x in(-.4,.4): [rod('bk',.04,(x,y,0),(x,y,.03),10) for y in(-.28,.28)]
    finish('medkit',1024,80,far=.3)
def parcel():
    """A small taped parcel with a coloured band round it."""
    mat('c','#b28e64',.92,wear=.012,dirt=.16,mottle=.06,lines=[('x',0,.78,2,.004,'z')]); mat('b','#e2e2e2',.35,0,1,dirt=.06,wear=.003); lab=text([('TO:',22),('DOOR 2',50),('ROBOT DELIVERY',22)],(240,160),(246,246,242,255),'#17191c'); mat('lab','#ffffff',.45,image=lab,dirt=.05)
    box('c',.985,.985,.79,bevel=.018,seg=2); box('b',.2,1.0,.8,.18,0,0,bevel=.012); decal('lab',.42,.28,-.22,-.4945,.48); decal('lab',.42,.28,-.22,.1,.7935,'z'); finish('parcel',512,82,far=.4)
def toycar():
    mat('c','#d8d8d8',.22,.1,1,dirt=.06,wear=.004); mat('gl','#1c2630',.08); mat('t','#1b1c1e',.85,dirt=.2); mat('st','#c9cdd1',.25,.85); mat('li','#fff4d8',.2); mat('rl','#b3261e',.25)
    prism('c',[(-.5,.12),(.5,.12),(.5,.32),(.47,.38),(.2,.41),(-.44,.42),(-.5,.36)],-.33,.33,'x',bevel=.035,seg=3); prism('gl',[(-.38,.4),(.16,.4),(.02,.63),(-.28,.64)],-.27,.27,'x',bevel=.03,seg=2); prism('c',[(-.3,.62),(.03,.61),(0,.655),(-.27,.665)],-.255,.255,'x',bevel=.015,seg=2)
    for x in(-1,1):
        for y in(-.3,.3): rod('t',.155,(x*.25,y,.155),(x*.36,y,.155),24); rod('st',.095,(x*.36,y,.155),(x*.368,y,.155),20); [rod('bk' if False else 't',.02,(x*.366,y+cos(a)*.055,.155+sin(a)*.055),(x*.371,y+cos(a)*.055,.155+sin(a)*.055),8) for a in np.linspace(0,6.283,5,False)]
        box('li',.12,.02,.06,x*.22,.5,.27,bevel=.01); box('rl',.12,.02,.05,x*.22,-.5,.28,bevel=.01)
    for y in(-.505,.505): box('st',.6,.03,.05,0,y,.14,bevel=.012)
    for y in(-.12,-.02): box('c',.56,.03,.24,0,y,.4,bevel=.006) if y==-.12 else None
    for o in parts: o.data.transform(Matrix.Rotation(pi,4,'Z')@Matrix.Translation(o.location)) if o.location.length else o.data.transform(Matrix.Rotation(pi,4,'Z')); o.location=(0,0,0)
    finish('toycar',512,84,far=.3)
# ---------- loose things on the driven courses ----------
def cone():
    mat('o','#dd4f1c',.5,mottle=.07,dirt=.3,low=.18,wear=.004); mat('w','#e9e9e4',.3,dirt=.22,mottle=.05); mat('b','#26282b',.85,dirt=.3,wear=.004); r=lambda t:.108*(1-t)+.02*t; H=.46
    box('b',.29,.29,.03,bevel=.012,seg=2); lathe('o',[(.128,.03),(.12,.042),(r(0),.05)],32); z=lambda t:.05+t*H
    for a,b,m in((0,.3,'o'),(.3,.52,'w'),(.52,.68,'o'),(.68,.84,'w'),(.84,1,'o')): e=.0015 if m=='w' else 0; lathe(m,[(r(a)+e,z(a)),(r(b)+e,z(b))],32)
    lathe('o',[(r(1),z(1)),(r(1)-.005,z(1)+.004),(r(1)-.008,z(1)-.0),(.009,z(1)-.05)],32); finish('cone',512,82,far=.3)
def drum():
    lab=text([('HYDRAULIC OIL',44),('ISO 46   200 L',34),('KEEP UPRIGHT',30)],(420,220),(240,238,230,255),'#1b1e22',align='mid'); mat('p','#d8d8d8',.38,.25,1,wear=.01,dirt=.4,low=.25,mottle=.12); mat('l','#ffffff',.4,image=lab,dirt=.2); mat('st','#9aa0a6',.35,.8,dirt=.3)
    R=.29; pr=[(R,0),(R+.012,.01),(R+.012,.03),(R,.042)]
    for c in(.3,.58): pr+=[(R,c-.022),(R+.014,c-.008),(R+.014,c+.008),(R,c+.022)]
    pr+=[(R,.842),(R+.012,.854),(R+.012,.874),(R,.884),(R-.012,.88),(R-.014,.862),(.0,.862)]; lathe('p',pr,40)
    for x,y,r in((.15,.1,.04),(-.17,-.08,.022)): rod('st',r,(x,y,.862),(x,y,.878),16)
    g=[[(cos(t)*(R+.0025)*1,sin(t)*(R+.0025),z) for t in np.linspace(-pi/2-.55,-pi/2+.55,11)] for z in(.335,.545)]; me=mesh([q for r_ in g for q in r_],[(j,j+1,12+j,11+j) for j in range(10)]); u=me.uv_layers.new(name='own'); u.data.foreach_set('uv',[v for j in range(10) for v in(j/10,0,(j+1)/10,0,(j+1)/10,1,j/10,1)]); o=obj(me,'l',smooth=True); finish('drum',1024,80,far=.4)
def football():
    g=(1+5**.5)/2; from itertools import product
    five=[v for a,b in product((-1,1),(-g,g)) for v in((0,a,b),(a,b,0),(b,0,a))]; mat('w','#efeee9',.35,dirt=.22,mottle=.05); mat('k','#1f2226',.35,dirt=.2)
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1); 
    # cut every corner of a twenty-sided solid: five-sided dark panels, six-sided pale ones
    V=[v.co.normalized() for v in bm.verts]; E=[(e.verts[0].index,e.verts[1].index) for e in bm.edges]; F=[[v.index for v in f.verts] for f in bm.faces]; P={}
    for a,b in E: P[a,b]=V[a].lerp(V[b],1/3); P[b,a]=V[b].lerp(V[a],1/3)
    faces=[([P[a,b],P[b,a],P[b,c],P[c,b],P[c,a],P[a,c]],'w') for a,b,c in F]
    for i,v in enumerate(V):
        nb=[j for a,j in E if a==i]+[a for a,j in E if j==i]; u=v.orthogonal().normalized(); w=v.cross(u); nb.sort(key=lambda j:math.atan2(V[j].dot(w),V[j].dot(u))); faces.append(([P[i,j] for j in nb],'k'))
    for pts,m in faces:
        c=sum(pts,Vector())/len(pts); n=len(pts); L=4; v=[c]; f=[]
        for k in range(1,L+1):
            for j in range(n):
                for q in range(k): v.append(c+((pts[j].lerp(pts[(j+1)%n],q/k))-c)*(k/L))
        st=lambda k:1+n*k*(k-1)//2
        for k in range(1,L+1):
            for j in range(n):
                for q in range(k):
                    a=st(k)+j*k+q; b=st(k)+(j*k+q+1)%(n*k); i0=0 if k==1 else st(k-1)+(j*(k-1)+q)%(n*(k-1)); f.append((a,b,i0))
                    if q and k>1: i1=st(k-1)+(j*(k-1)+q-1)%(n*(k-1)); f.append((a,i0,i1))
        out=[]
        for q,p_ in enumerate(v): edge=q>=st(L); out.append(p_.normalized()*(.109 if not edge else .1065)+Vector((0,0,.11)))
        obj(mesh(out,f),m,smooth=True)
    finish('football',512,82,far=.05,ao=.8)
def pot():
    mat('t','#a35a36',.9,tex='floor.concrete',wide=.3,much=.7,dirt=.25,low=.05,mottle=.12); mat('s','#33271d',1,mottle=.4); mat('l','#5f7f42',.6,mottle=.25,dirt=.05); mat('l2','#7d9a55',.6,mottle=.25,dirt=.05); mat('f','#d9c8e8',.7,mottle=.1); mat('y','#e2b93c',.8)
    lathe('t',[(.0,.0),(.056,0),(.06,.004),(.078,.115),(.088,.115),(.09,.12),(.09,.15),(.086,.154),(.078,.152),(.076,.13)],30); lathe('s',[(.078,.135),(.04,.143),(.001,.146)],16)
    for i in range(46):
        a=i*2.4; r_=.012+.05*((i*7)%11)/11; h=.03+.09*((i*5)%9)/9; c=Vector((cos(a)*r_,sin(a)*r_,.14)); d=Vector((cos(a)*.55,sin(a)*.55,1)).normalized(); w=d.cross(Vector((cos(a),sin(a),0))).normalized()*.013; t=c+d*h; o=t+Vector((cos(a),sin(a),-.25))*.03; m='l' if i%3 else 'l2'; me=mesh([c-w*.3,c+w*.3,t-w,t+w,o],[(0,1,3,2),(2,3,4)]); obj(me,m); obj(mesh([c-w*.3,c+w*.3,t-w,t+w,o],[(2,3,1,0),(4,3,2)]),m)
    for i in range(7):
        a=i*2.4+.5; c=Vector((cos(a)*.05*(i%3+1)/3,sin(a)*.05*(i%3+1)/3,.235+.018*(i%3))); rod('l',.0018,(c.x*.6,c.y*.6,.14),c,5); obj(mesh([c+Vector((cos(k)*.017,sin(k)*.017,.004)) for k in np.linspace(0,6.283,8,False)]+[c],[(j,(j+1)%8,8) for j in range(8)]),'f'); soft('y',.008,.008,.006,c.x,c.y,c.z-.001,.003,0,cuts=(2,2,2))
    finish('pot',512,82,far=.12)
def can():
    lab=Image.new('RGBA',(600,220),(184,46,38,255)); d=ImageDraw.Draw(lab); d.rectangle([0,150,600,170],fill=(244,242,236)); d.rectangle([0,178,600,184],fill=(244,242,236)); B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    for x in(20,320): d.text((x,34),'FIZZ',font=ImageFont.truetype(B,84),fill=(250,248,242)); d.text((x+4,122),'ORANGE  330 ml',font=ImageFont.truetype(B,18),fill=(250,248,242))
    mat('l','#ffffff',.25,.35,image=lab,dirt=.12); mat('a','#c9cdd0',.25,.9,dirt=.1); R=.033; n=28
    g=[[(cos(t)*R,sin(t)*R,z) for t in np.linspace(0,2*pi,n+1)] for z in(.012,.1)]; me=mesh([q for r_ in g for q in r_],[(j,j+1,n+2+j,n+1+j) for j in range(n)]); u=me.uv_layers.new(name='own'); u.data.foreach_set('uv',[v for j in range(n) for v in(j/n,0,(j+1)/n,0,(j+1)/n,1,j/n,1)]); obj(me,'l',smooth=True)
    lathe('a',[(.0,.006),(.022,.004),(.025,0),(.027,.002),(R,.012)],28); lathe('a',[(R,.1),(.0275,.111),(.0275,.114),(.0262,.115),(.025,.112),(.0,.112)],28); box('a',.012,.02,.0012,0,.002,.1125); finish('can',512,82,far=.04)
def toyblock():
    """A beech building block with painted faces and a routed ring."""
    mat('w','#d8b07c',.6,tex='wall.walnut',wide=.4,much=.5,dirt=.1,wear=.006); mat('p','#e4e4e4',.35,0,1,dirt=.1,mottle=.05,wear=.006)
    box('w',1,1,1,bevel=.07,seg=3)
    for k in range(6):
        R={0:(0,0,0),1:(pi/2,0,0),2:(pi,0,0),3:(-pi/2,0,0),4:(0,pi/2,0),5:(0,-pi/2,0)}[k]; M=Matrix.Translation((0,0,.5))@Matrix.Rotation(R[1],4,'Y')@Matrix.Rotation(R[0],4,'X')
        o=lathe('p',[(.36,.5),(.36,.507),(.35,.512),(.27,.512),(.26,.505),(.26,.5)],36); o.data.transform(M); o=lathe('p',[(.14,.5),(.14,.507),(.13,.512),(.001,.512)],24); o.data.transform(M)
    finish('toyblock',512,82,far=.3)
if __name__=='__main__':
    F={k:v for k,v in globals().items() if callable(v) and getattr(v,'__module__','')=='__main__' and v.__code__.co_argcount==0}
    for n in sys.argv[1:] or F: start(); F[n]()
