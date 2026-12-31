import cv2,numpy as np,sys,os
sys.path.insert(0,'/tmp/hf')
from sink import tm
src=open('/tmp/hf/enc.py').read()
i=src.index("idx=[float");j=src.index("bg=np.array")
src=src[:i]+"idx=list(range(12,238));n=len(idx);print(n,n/24)\n"+src[j:]
src=src.replace("[228,236,240]","BG").replace("/tmp/hf/A.npy","/tmp/hf/A4.npy").replace("/tmp/hf/B.npy","/tmp/hf/B4.npy").replace("cv2.imread(f'/tmp/hf/N/{j:03d}.png')","load(j)").replace("(j-175)/(226-175)","(j-120)/(190-120)")
BG=np.median(np.concatenate([cv2.imread(f'/tmp/hf/n/{k:03d}.png')[70:560:10,[8,350]].reshape(-1,3) for k in (1,60,110,215)]),0).tolist();print(BG)
P={k:tm(k,145,215,180,240)[:2] for k in range(196,215)}
def shift(k,to): # frame k drawn as if the body stood where it does in frame `to`
    a,b=P[k] if k in P else (0,0),P[to];im=cv2.imread(f'/tmp/hf/N/{k:03d}.png').astype(np.float32)
    return cv2.warpAffine(im,np.float32([[1,0,(b[1]-a[1])*3],[0,1,(b[0]-a[0])*3]]),(1080,1920),borderMode=1)
X=np.arange(1080);Y=np.arange(1920);lim=lambda v:np.clip(v,0,1)
mask=(lim((X-438)/18)*lim((645-X)/18))[None,:]*lim((555-Y)/40)[:,None];mask=mask[...,None].astype(np.float32)
# The head nods a little between the two clean frames, so follow the movement instead of fading
D=cv2.DISOpticalFlow_create(2);D.setFinestScale(1)
yy,xx=np.mgrid[0:560,0:300].astype(np.float32)
def morph(a,b,u):
    o=a.copy();p,q=a[:560,390:690],b[:560,390:690];g=lambda i:cv2.cvtColor(i.clip(0,255).astype(np.uint8),7)
    f=D.calc(g(p),g(q),None);r=D.calc(g(q),g(p),None)
    w=lambda i,fl,k:cv2.remap(i,xx-0+fl[...,0]*k,yy+fl[...,1]*k,cv2.INTER_CUBIC,borderMode=1)
    P=w(p,r,u);Q=w(q,f,1-u);o[:560,390:690]=P*(1-u)+Q*u
    return o
def load(j):
    f=cv2.imread(f'/tmp/hf/N/{j:03d}.png')
    if not 197<=j<=213: return f
    u=float(lim((j-196)/11));u=u*u*(3-2*u);h=morph(shift(196,j),shift(220,j),u)
    keep=float(lim((214-j)/3)) # hand back to the film once its own head has landed
    m=mask*keep;f=f.astype(np.float32)
    return (f*(1-m)+h*m).clip(0,255).astype(np.uint8)
if len(sys.argv)>1:
    cv2.imwrite('/tmp/hf/c/fix.png',np.vstack([np.hstack([cv2.resize(load(j)[150:640,300:780],None,fx=.5,fy=.5,interpolation=3) for j in r]) for r in (range(195,202),range(202,209),range(209,216))]))
else: exec(src)
