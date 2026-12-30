"""Thins the Poly Haven furniture (CC0, through fitout-assets 1.2.0, opened by unpack.mjs) and gives each one picture.
   python3 -I scripts/props/fit.py /tmp/props/raw"""
import sys, os, json, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from thin import thin
from pack import write
RAW=sys.argv[1]
# name: source, triangles, picture size, turn (quarter turns about y so that the front looks to +Z), brightness, greys (0 keeps the colour), tinted by the game
WANT={
 'sofa3':('sofa.three-seat',3000,768,2),'sofa2':('sofa.two-seat',2000,768,2),'chair':('chair.dining',1700,512,2),'school':('chair.shell-stacking',1500,512,2),'armchair':('chair.arm-modern',2200,768,2),
 'coffee':('table.coffee-rect',1100,512,1),'bench':('bench.painted',630,512,0),'plant':('plant.floor-02',4200,768,0),'palm':('plant.floor-tall',4600,768,0),'sprig':('plant.table',1700,512,0),
 'planter':('planter.box-low',2600,512,0),'planter2':('planter.box-long',2600,512,0),'shelf':('shelf.display-oak',1700,512,0),'rackshelf':('shelf.steel-frame',1700,512,0),'books':('decor.books',2600,512,0),'pillows':('decor.pillows',1200,512,0),
 'vase':('decor.vase-ceramic',700,256,0),'cabinet':('cabinet.wood-modern',2600,768,0),'pendant':('light.pendant-industrial',1500,512,0),'patio':('outdoor.table-set',4200,768,0),'side':('table.side-tall',900,512,0),'frame1':('art.frame-landscape',500,512,2),'frame2':('art.frame-portrait',500,512,2)}
def painting(size,which):
    """Our own picture for the frames: layered hills at dusk, or plain shapes."""
    from PIL import ImageDraw
    w,h=size; im=Image.new('RGB',size,(226,214,196)); d=ImageDraw.Draw(im); r=np.random.RandomState(which+2)
    if which==0:
        for y in range(h): t=y/h; d.line([(0,y),(w,y)],fill=(int(236-t*40),int(196+t*10),int(164+t*30)))
        d.ellipse([w*.6,h*.3,w*.72,h*.3+w*.12],fill=(246,228,190))
        for k in range(6): d.polygon([(0,h)]+[(x,h*(.46+k*.075)+np.sin(x/w*(4+k*2)+k*1.7)*h*.035+r.randn()*1.5) for x in range(0,w+6,6)]+[(w,h)],fill=(int(128-k*17),int(142-k*17),int(146-k*14)))
    else:
        d.rectangle([w*.1,h*.12,w*.62,h*.6],fill=(54,84,98)); d.ellipse([w*.36,h*.3,w*.92,h*.3+w*.56],fill=(200,128,62)); d.rectangle([w*.1,h*.66,w*.92,h*.72],fill=(44,48,54)); d.arc([w*.2,h*.5,w*.8,h*.5+w*.6],180,360,fill=(44,48,54),width=max(3,w//60))
    a=np.asarray(im,float); return Image.fromarray(np.uint8(np.clip(a*(1+r.randn(h,w,1)*.025),0,255))).convert('RGBA')
for name,(src,keep,size,turn) in WANT.items():
    if len(sys.argv)>2 and name not in sys.argv[2:]: continue
    d=f'{RAW}/{src}'; parts=json.load(open(d+'/mesh.json'))
    for p in parts: p['mat']={**dict(alpha=None,col=None,orm=None),**p['mat']}
    parts=[p for p in parts if not(p['mat']['alpha']=='BLEND' or 'glass' in p['mat']['name'])]
    pics=[]
    for p in parts:
        k=(p['mat']['col'],p['mat']['orm'],p['mat']['alpha'])
        if k not in pics: pics.append(k)
    n=1 if len(pics)==1 else 2; ts=size if n==1 else size//2; assert len(pics)<=n*n
    rows=1 if len(pics)<=n else 2; sheet=Image.new('RGBA',(ts*n,ts*rows)); orm=[]
    for q,(c,o,a) in enumerate(pics):
        im=Image.open(f'{d}/{c}.webp').convert('RGBA') if c is not None else Image.new('RGBA',(64,64),(226,216,192,255)); R=(Image.open(f'{d}/{o}.webp') if o is not None else Image.new('RGB',(64,64),(255,215,0))).convert('RGB').resize(im.size); r=np.asarray(R,float)/255
        if c is not None and any('artwork' in p['mat']['name'] and p['mat']['col']==c for p in parts): im=painting(im.size,int(name=='frame2'))
        x=np.asarray(im,float).copy(); x[:,:,:3]*=(.35+.65*r[:,:,:1]); 
        if a!='MASK': x[:,:,3]=255
        sheet.paste(Image.fromarray(np.uint8(np.clip(x,0,255)),'RGBA').resize((ts,ts),Image.LANCZOS),((q%n)*ts,(q//n)*ts)); orm.append(r)
    out=[[] for _ in range(5)]; tot=sum(len(p['i'])//3 for p in parts)
    for p in parts:
        m=np.array(p['m']).reshape(4,4).T; P=np.array(p['p']).reshape(-1,3)@m[:3,:3].T+m[:3,3]; N=np.array(p['n']).reshape(-1,3)@np.linalg.inv(m[:3,:3]); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); U=np.array(p['u']).reshape(-1,2)%1.0001; I=np.array(p['i']).reshape(-1,3)
        # corners in the same place are one corner; what differs is the place in the picture and the way it faces
        un,w=np.unique(P.round(4),axis=0,return_inverse=True); w=w.ravel(); F=w[I]; good=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F,I2=F[good],I[good]
        kw,ww=np.unique(np.c_[w,(U*2048).round(),(N*2).round()],axis=0,return_inverse=True); ww=ww.ravel(); rep=np.empty(len(kw),int); rep[ww]=np.arange(len(P)); W=ww[I2]; want=max(60,int(len(I)*keep/tot))
        if want<len(F):
            if p['mat']['alpha']=='MASK':   # leaves: fewer of them, each a little bigger
                import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
                e=np.r_[F[:,:2],F[:,1:]]; nc,lab=connected_components(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(un),)*2),False); print('  leaves',nc,len(F))
            F,W=thin(un,F,W,want)
        c=rep[W.ravel()]; q=pics.index((p['mat']['col'],p['mat']['orm'],p['mat']['alpha'])); u=U[c]; r=orm[q]; H,Wd=r.shape[:2]; s=r[np.clip((u[:,1]*H).astype(int),0,H-1),np.clip((u[:,0]*Wd).astype(int),0,Wd-1)]
        uv=(np.clip(u,.002,.998)+[q%n,q//n])/[n,rows]; out[0].append(P[c] if want>=len(I) else un[F.ravel()]); out[1].append(N[c]); out[2].append(np.c_[uv[:,0],1-uv[:,1]]); out[3].append(np.full(len(c),np.median(s[:,1])*(p['mat'].get('rough') or 1))); out[4].append(np.full(len(c),np.median(s[:,2])*(1 if p['mat'].get('metal') is None else p['mat']['metal'])))
    P,N,U,G,M=[np.concatenate(o) for o in out]
    for _ in range(turn): P=P[:,[2,1,0]]*[1,1,-1]; N=N[:,[2,1,0]]*[1,1,-1]
    P[:,1]-=P[:,1].min(); mid=(P.min(0)+P.max(0))/2; P[:,[0,2]]-=mid[[0,2]]
    al=any(a=='MASK' for _,_,a in pics); write(name,P,N,U,None,G,np.zeros(len(P)),M,sheet if al else sheet.convert('RGB'),alpha=al)
