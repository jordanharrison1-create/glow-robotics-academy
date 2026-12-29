import cv2,numpy as np,sys
from PIL import Image
O='/home/user/glow-robotics-academy/public/art/unit/'
for n in ['rover','mower','cleaner','courier','dog','drone','worker','humanoid','arm','exo']:
    im=Image.open(O+n+'.webp').convert('RGBA');A=np.array(im).astype(np.float32);a=A[...,3]/255
    c=A[...,:3]*a[...,None]+248*(1-a[...,None])
    e=np.zeros(a.shape,np.float32)
    lab=cv2.cvtColor((c/255).astype(np.float32),cv2.COLOR_RGB2LAB);lab[...,0]*=1.0;lab[...,1:]*=.7
    L=cv2.bilateralFilter(lab,7,14,4)
    for ch in range(3):
        for s in (1.1,):
            g=cv2.GaussianBlur(L[...,ch],(0,0),s);gx=cv2.Sobel(g,cv2.CV_32F,1,0);gy=cv2.Sobel(g,cv2.CV_32F,0,1)
            e=np.maximum(e,np.hypot(gx,gy))
    # thin the edges so each reads as one pen stroke
    g=cv2.GaussianBlur(L[...,0],(0,0),1.1);u8=np.clip(L*np.array([2.55,1,1])+np.array([0,128,128]),0,255).astype(np.uint8)
    can=np.zeros(a.shape,np.uint8)
    for ch in range(3): can|=cv2.Canny(cv2.GaussianBlur(u8[...,ch],(0,0),1.0),28,70,L2gradient=True)
    # drop specks
    k,l,st,_=cv2.connectedComponentsWithStats(can,connectivity=8);can[np.isin(l,np.where(st[:,4]<26)[0])]=0
    out=cv2.morphologyEx((a>.5).astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((3,3)))
    line=np.maximum(cv2.GaussianBlur(can.astype(np.float32)/255,(0,0),.75)*1.7,cv2.GaussianBlur(out.astype(np.float32),(0,0),.7)*1.2).clip(0,1)
    body=(a*255)
    r=np.zeros(A.shape,np.uint8);r[...,:3]=[34,38,45];r[...,3]=(line*255).astype(np.uint8)
    i=Image.fromarray(r);i.save(O+n+'-line.webp',quality=70,method=6,alpha_quality=70)
    import os;print(n,i.size,os.path.getsize(O+n+'-line.webp')//1024)
