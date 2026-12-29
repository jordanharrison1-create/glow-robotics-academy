import cv2,numpy as np,glob,os,sys
from PIL import Image
out='/home/user/glow-robotics-academy/public/art/unit';os.makedirs(out,exist_ok=True)
names=[os.path.basename(f)[:-8] for f in glob.glob('/home/user/cut/*-rgb.png')]
if sys.argv[1:]: names=sys.argv[1:]
for n in names:
    rgb=np.array(Image.open(f'/home/user/cut/{n}-rgb.png').convert('RGB'));a=np.array(Image.open(f'/home/user/cut/{n}-m.png').convert('L'))
    if a.shape!=rgb.shape[:2]: a=cv2.resize(a,(rgb.shape[1],rgb.shape[0]),interpolation=cv2.INTER_CUBIC)
    a=np.clip((a.astype(float)-70)*255/150,0,255).astype(np.uint8)
    solid=(a>127).astype(np.uint8)
    # drop drawing lines and lettering: keep only what survives an opening, grown back
    k=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
    core=cv2.morphologyEx(solid,cv2.MORPH_OPEN,k(13))
    c,l,st,_=cv2.connectedComponentsWithStats(core);big=st[1:,4].max()
    keep=np.isin(l,[q for q in range(1,c) if st[q,4]>big*.004 and not(st[q,1]+st[q,3]>rgb.shape[0]-3 and st[q,3]<90)]).astype(np.uint8)
    keep=cv2.dilate(keep,k(17))
    a[keep==0]=0;solid&=keep
    paper=(rgb.min(axis=2)>236).astype(np.uint8)
    # pale armour the matte left thin becomes solid, true gaps (between legs) stay open
    shut=cv2.morphologyEx(cv2.copyMakeBorder(solid,80,80,80,80,cv2.BORDER_CONSTANT),cv2.MORPH_CLOSE,k(61))[80:-80,80:-80]
    c,l,st,_=cv2.connectedComponentsWithStats(((shut==1)&(solid==0)).astype(np.uint8),connectivity=4)
    ff=cv2.copyMakeBorder(1-solid,1,1,1,1,cv2.BORDER_CONSTANT,value=1);_,o=cv2.connectedComponents(ff,connectivity=4);inside=(o!=o[0,0])[1:-1,1:-1]
    for q in range(1,c):
        m=l==q
        if paper[m].mean()<(.05 if n=='drone' else .45) and st[q,4]>300: a[m]=255
    c,l,st,_=cv2.connectedComponentsWithStats((inside&(solid==0)).astype(np.uint8),connectivity=4)
    for q in range(1,c):
        m=l==q
        if paper[m].mean()<(.05 if n=='drone' else .6) or st[q,4]<2500: a[m]=255
    er2=cv2.erode(shut,k(21));a[(er2==1)&(paper==0)]=255
    if n=='courier' or n=='rover' or n=='mower': a[(er2==1)&(cv2.morphologyEx(paper,cv2.MORPH_OPEN,k(151))==0)]=255
    if n=='arm': a[int(a.shape[0]*.9605):]=0
    # take the paper colour out of soft edges
    al=a[...,None]/255.;bg=np.array([248,247,244.]);f=np.where(al>0.05,(rgb-(1-al)*bg)/np.maximum(al,0.05),rgb).clip(0,255)
    im=Image.fromarray(np.dstack([f.astype(np.uint8),a]))
    im=im.crop(im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox())
    for w,tag in ((1400,''),(560,'-s')):
        k=min(1,w/max(im.size));j=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
        j.save(f'{out}/{n}{tag}.webp',quality=86 if not tag else 82,method=6)
    print(n,im.size,os.path.getsize(f'{out}/{n}.webp')//1024,os.path.getsize(f'{out}/{n}-s.webp')//1024,a[im.height//2:].shape)
