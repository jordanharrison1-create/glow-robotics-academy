"""Writes one prop for src/three/props.ts: <name>.bin (corners) and <name>.webp (picture)."""
import numpy as np, json, os, gzip
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/art/world/props')
def write(name,p,n,u,i,gloss,tint,metal,img,quality=80,alpha=False,out=OUT):
    """p,n,u,gloss,tint,metal: one per triangle corner (3 x triangles). Sits on y=0, middle at the origin, front to +Z."""
    os.makedirs(out,exist_ok=True); g=np.stack([gloss,tint,metal],1)
    key=np.c_[p.round(4),(n*30).round(),(u*4096).round(),(g*255).round()]; _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); i=inv if i is None else inv[i]
    _,seen=np.unique(i,return_index=True); order=i[np.sort(seen)]; ren=np.empty(len(first),int); ren[order]=np.arange(len(order)); i=ren[i]; f=first[order]; p,n,u,g=p[f],n[f],u[f],g[f]; V=len(p); assert V<65536
    r=float(np.abs(p).max()); lo,hi=p.min(0).round(4).tolist(),p.max(0).round(4).tolist()
    h=json.dumps(dict(v=V,t=len(i),r=r,lo=lo,hi=hi,a=int(alpha)),separators=(',',':')).encode(); h+=b' '*(-len(h)%4)
    b=np.uint32(len(h)).tobytes()+h+np.int16(np.round(p/r*32767)).tobytes()+np.uint16(np.round(np.clip(u,0,1)*65535)).tobytes()+np.int8(np.round(np.clip(n,-1,1)*127)).tobytes()+np.uint8(np.round(np.clip(g,0,1)*255)).tobytes()+np.uint16(i).tobytes()
    open(f'{out}/{name}.bin','wb').write(b); img.save(f'{out}/{name}.webp',quality=quality,method=6,alpha_quality=70,exact=True)
    print(f'{name:12} {V:5} corners {len(i)//3:5} triangles {len(gzip.compress(b,9))//1024:4} KB + picture {os.path.getsize(f"{out}/{name}.webp")//1024:4} KB  size {np.round(np.array(hi)-lo,2).tolist()}')
