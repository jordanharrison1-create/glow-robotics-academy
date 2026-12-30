"""Packs the finished people for the web: one small binary of corners and one picture each."""
import numpy as np, json, sys, os
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]; os.makedirs(dst,exist_ok=True)
for n in sys.argv[3:]:
    d=np.load(f'{src}/{n}.npz'); p=d['p']; r=float(np.abs(p).max()); j=json.loads(str(d['joints'])); V=len(p)
    # order corners as the triangles meet them, so the file squeezes well and draws fast
    i=d['i'].astype(int); _,first=np.unique(i,return_index=True); order=i[np.sort(first)]; ren=np.empty(V,int); ren[order]=np.arange(V); i=ren[i]
    p,nn,u,jj,w=[d[k][order] for k in ('p','n','u','j','w')]; w=np.round(w*255).astype(int); w[:,0]+=255-w.sum(1); jj=np.where(w>0,jj,0)
    h=json.dumps(dict(v=V,t=len(i),r=r,at=j),separators=(',',':')).encode(); h+=b' '*(-len(h)%4)
    out=np.uint32(len(h)).tobytes()+h+np.int16(np.round(p/r*32767)).tobytes()+np.uint16(np.round(np.clip(u,0,1)*65535)).tobytes()
    out+=np.int8(np.round(np.clip(nn,-1,1)*127)).tobytes()+np.uint8(jj).tobytes()+np.uint8(w).tobytes()+(b'\0'*(-(V*3)%2))+np.uint16(i).tobytes()
    open(f'{dst}/{n}.bin','wb').write(out); Image.open(f'{src}/{n}.png').save(f'{dst}/{n}.webp',quality=80,method=6,alpha_quality=60,exact=True)
    import gzip; print(n,V,len(i)//3,len(out)//1024,'KB',len(gzip.compress(out,9))//1024,'KB zipped, picture',os.path.getsize(f'{dst}/{n}.webp')//1024,'KB')
