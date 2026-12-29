import numpy as np,cv2,torch,potrace,sys
from PIL import Image
from cut import upscale
im=Image.open('/tmp/up/1000169555.png').convert('RGB')
S=im.width/2000
b=[int(v*S) for v in (755,140,1925,512)]
big=upscale(im.crop(b));big=cv2.GaussianBlur(big,(0,0),2.2);Image.fromarray(big).save('/tmp/lk/word.png')
f=big.astype(int);lum=f.mean(2);sat=f.max(2)-f.min(2)
ink=(lum<128)&(sat<70);yel=(sat>110)&(lum>110)
def svg(m,x0=0,y0=0,x1=None,y1=None):
    m=m.copy();q=np.zeros_like(m);q[y0:y1,x0:x1]=m[y0:y1,x0:x1]
    p=potrace.Bitmap(~q).trace(turdsize=400,alphamax=0.75,opttolerance=1.2);d=''
    R=lambda p:f'{p.x/4:.1f} {p.y/4:.1f}'
    for c in p:
        d+='M'+R(c.start_point)
        for s in c.segments: d+=('L'+R(s.c)+'L'+R(s.end_point)) if s.is_corner else ('C'+R(s.c1)+' '+R(s.c2)+' '+R(s.end_point))
        d+='Z'
    return d
H,W=ink.shape;print(W/4,H/4)
rows=np.where(ink.any(1))[0]
gaps=[r for r in range(1,H) if not ink[r].any() and ink[r-1].any()];print([g/4 for g in gaps])
c=gaps[1]+8
import json
json.dump({'w':W/4,'h':H/4,'main':svg(ink,0,0,None,c),'sub':svg(ink,0,c,None,None),'bars':svg(yel)},open('/tmp/lk/word.json','w'))
