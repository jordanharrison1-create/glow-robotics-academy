import sys,glob,os
from PIL import Image
for f in sys.argv[1:]:
    a=Image.open(f).convert('RGBA'); n=os.path.basename(f)[:-4]; bot=n.startswith('bot-')
    if bot:
        # trim, keeping a margin and its shadow
        al=a.split()[3].point(lambda v:255 if v>60 else 0); b=al.getbbox(); m=24
        a=a.crop((max(0,b[0]-m),max(0,b[1]-m),min(a.width,b[2]+m),min(a.height,b[3]+m))); a.thumbnail((560,560),Image.LANCZOS)
    else: a=a.resize((720,720),Image.LANCZOS)
    # shadows that reach the edge of the picture fade out instead of being cut off
    import numpy as np
    q=np.asarray(a).astype(float).copy(); h,w=q.shape[:2]; Y,X=np.mgrid[0:h,0:w]; d=np.minimum.reduce([X,Y,w-1-X,h-1-Y])/(min(w,h)*.11); r=np.clip(d,0,1); r=r*r*(3-2*r)
    soft=np.clip((235-q[...,3])/60,0,1); q[...,3]*=1-soft*(1-r); a=Image.fromarray(q.round().astype('uint8'),'RGBA')
    a.save(f'/home/user/glow-robotics-academy/public/art/{n}.webp',quality=84,method=6)
