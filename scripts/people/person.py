import sys; sys.path.insert(0,'/tmp/ppl')
from mh import *
BM,BA=pack('base.pack'); TM,TA=pack('targets.pack'); CAT=json.load(open(P+'catalog.json'))
BASE=BA['positions'].reshape(-1,3).astype(float)
def target(n):
    o,c,s=TM['targets'][n]; i=np.cumsum(TA['idx'][o:o+c].astype(np.int64)); g=lambda a:np.cumsum((TA[a+'lo'][o:o+c].astype(np.uint16)|(TA[a+'hi'][o:o+c].astype(np.uint16)<<8)).astype(np.uint16),dtype=np.uint16).view(np.int16)*s
    return i,np.stack([g('x'),g('y'),g('z')],1)
def shape(mix):
    v=BASE.copy()
    for n,k in mix.items():
        i,d=target(n); np.add.at(v,i,d*k)
    return v
BONES=BM['bones']; NB=len(BONES); IDX={b['name']:i for i,b in enumerate(BONES)}
W=np.zeros((len(BASE),NB)); 
for i in range(len(BASE)):
    a,b=BA['wOff'][i],BA['wOff'][i+1]; np.add.at(W[i],BA['wBone'][a:b],BA['wVal'][a:b])
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
def joint(v,n): return v[BM['joints'][n]].mean(0)
def proxy(f,v):
    m,a=pack(f); r=a['refs'].reshape(-1,3); w=a['weights'].reshape(-1,3); o=a['offsets'].reshape(-1,3)
    s=np.array([abs(v[q[0]][i]-v[q[1]][i])/q[2] for i,q in enumerate(m['scale'])]) if m.get('scale') else np.ones(3)
    p=(v[r]*w[:,:,None]).sum(1)+o*s; ww=(W[r]*w[:,:,None]).sum(1); ww=np.maximum(ww,0); ww/=np.maximum(ww.sum(1,keepdims=True),1e-9)
    return dict(p=p,w=ww,sizes=a['faceSizes'].astype(int),fv=a['faceVerts'].astype(int),fu=a['faceUVs'].astype(int),uv=a['uvs'].reshape(-1,2),mat=m.get('material'),dele=a['deleteVerts'].astype(int))
def body(v,dele):
    keep=np.ones(len(v),bool); keep[13380:]=False; keep[dele]=False
    fv=BA['faceVerts'].reshape(-1,4).astype(int); fu=BA['faceUVs'].reshape(-1,4).astype(int); k=keep[fv].all(1)
    return dict(p=v,w=W,sizes=np.full(k.sum(),4),fv=fv[k].ravel(),fu=fu[k].ravel(),uv=BA['uvs'].reshape(-1,2))
def rot_to(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); d=a@b; s=np.linalg.norm(c)
    if s<1e-9: return np.eye(3)
    K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+K+K@K*((1-d)/s**2)
def axis(ax,t):
    ax=ax/np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def pose(v,rots):
    """rots: bone -> function(current world 4x4, head, tail) giving an extra world rotation about its head."""
    H=np.array([joint(v,b['head']) for b in BONES]); Tl=np.array([joint(v,b['tail']) for b in BONES]); M=[None]*NB
    kids=lambda i:BONES[i]['parent']
    order=[];done=set()
    while len(order)<NB:
        for i,b in enumerate(BONES):
            if i not in done and (not b['parent'] or IDX[b['parent']] in done): order.append(i);done.add(i)
    for i in order:
        p=BONES[i]['parent']; A=M[IDX[p]] if p else np.eye(4)
        n=BONES[i]['name']
        if n in rots:
            h=(A@np.append(H[i],1))[:3]; t=(A@np.append(Tl[i],1))[:3]; R=rots[n](A,h,t); X=np.eye(4); X[:3,:3]=R; X[:3,3]=h-R@h; A=X@A
        M[i]=A
    return np.array(M),H,Tl
def apply(M,p,w): 
    q=np.concatenate([p,np.ones((len(p),1))],1); T=np.einsum('vb,bij->vij',w,M); return np.einsum('vij,vj->vi',T,q)[:,:3]
