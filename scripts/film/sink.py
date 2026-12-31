import cv2,numpy as np
g=lambda i:cv2.GaussianBlur(cv2.imread(f'/tmp/hf/n/{i:03d}.png',0),(0,0),1).astype(np.float32)
T=g(222)
def tm(i,x0,x1,y0,y1):
    t=T[y0:y1,x0:x1];s=g(i)[y0-14:y1+14,x0-10:x1+10];r=cv2.matchTemplate(s,t,cv2.TM_CCOEFF_NORMED);_,v,_,l=cv2.minMaxLoc(r)
    def sub(a,k):
        if 0<k<len(a)-1: d=a[k-1]-2*a[k]+a[k+1]; return k+.5*(a[k-1]-a[k+1])/d if d else k
        return k
    return round(float(sub(r[:,l[0]],l[1])-14),2),round(float(sub(r[l[1]],l[0])-10),2),round(v,2)
if __name__=='__main__':
    for i in list(range(186,223,2)): print(i,'chest',tm(i,145,215,180,240),'knees',tm(i,110,250,390,440),'feet',tm(i,90,270,510,560))
