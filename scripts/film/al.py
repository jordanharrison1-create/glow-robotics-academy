import cv2,numpy as np
def e(src,dst):
    a=cv2.cvtColor(cv2.imread(src),7);b=cv2.cvtColor(cv2.imread(dst),7)
    a=255-a; b=255-b
    s=cv2.GaussianBlur(cv2.resize(a,None,fx=.5,fy=.5,interpolation=3),(0,0),3).astype(np.float32);d=cv2.GaussianBlur(cv2.resize(b,None,fx=.5,fy=.5,interpolation=3),(0,0),3).astype(np.float32)
    M=np.array([[1,0,0],[0,1,115]],np.float32) # dst->src
    c,M=cv2.findTransformECC(d,s,M,cv2.MOTION_AFFINE,(3,300,1e-7),None,5)
    M=M.copy();M[:,2]*=2;return c,M
if __name__=='__main__':
    c,A=e('/tmp/hf/N/001.png','/tmp/hf/o/001.png');print(c,A)
    c,B=e('/tmp/hf/N/221.png','/tmp/hf/a/alive1.png');print(c,B)
    np.save('/tmp/hf/A4.npy',A);np.save('/tmp/hf/B4.npy',B)
    f=lambda p,M:cv2.warpAffine(cv2.imread(p),M,(1080,1440),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=1)
    x=f('/tmp/hf/N/001.png',A);y=f('/tmp/hf/N/221.png',B);o=cv2.imread('/tmp/hf/o/001.png');v=cv2.imread('/tmp/hf/a/alive1.png')
    cv2.imwrite('/tmp/hf/c/al.png',cv2.resize(np.hstack([o,x,cv2.addWeighted(o,.5,x,.5,0),v,y,cv2.addWeighted(v,.5,y,.5,0)]),None,fx=.3,fy=.3,interpolation=3))
