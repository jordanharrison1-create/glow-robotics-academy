import cv2,numpy as np,subprocess
OUT='/home/user/glow-robotics-academy/public/film/'
A=np.load('/tmp/hf/A.npy');B=np.load('/tmp/hf/B.npy')
idx=[float(i) for i in range(18,99)]
s=1.0;i=98.0
while i<126: s=min(2.0,s+.12) if i<118 else max(1.0,s-.2);i+=s;idx.append(i)
i=int(round(i));idx[-1]=i
idx+=[float(x) for x in range(i+1,239)]
idx=[int(round(x)) for x in idx];n=len(idx);print(n,n/24)
bg=np.array([228,236,240],np.float32)*.972
live=cv2.imread('/tmp/hf/a/alive1.png').astype(np.float32)
# a soft white edge, so a flying part never ends in a straight cut
x=np.clip(np.minimum(np.arange(1080),1079-np.arange(1080))/60,0,1);y=np.clip(np.arange(1440)/64,0,1);sm=lambda v:v*v*(3-2*v)
edge=(sm(x)[None,:]*sm(y)[:,None])[...,None].astype(np.float32)
def fr(k):
    j=idx[k];t=np.clip((j-175)/(226-175),0,1);t=t*t*(3-2*t);M=A*(1-t)+B*t
    f=cv2.warpAffine(cv2.imread(f'/tmp/hf/N/{j:03d}.png'),M.astype(np.float32),(1080,1440),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=1).astype(np.float32)
    f=(f/bg*255).clip(0,255);f=f*edge+255*(1-edge)
    b=np.clip((k-(n-13))/12,0,1);b=b*b*(3-2*b)
    return f*(1-b)+live*b
ps=[]
for s,suf in (((1080,1440),''),((600,800),'-s')):
    ps.append((s,subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','%dx%d'%s,'-r','24','-i','-','-an','-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-preset','medium','-crf','26','-pix_fmt','yuv420p','-profile:v','high','-level','4.0','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-g','48','-movflags','+faststart',OUT+'build'+suf+'.mp4'],stdin=subprocess.PIPE)))
for k in range(n):
    f=fr(k)
    if k==0: cv2.imwrite('/tmp/hf/c/d.png',f)
    u=(f+.5).clip(0,255).astype(np.uint8)
    for s,p in ps: p.stdin.write((u if s[0]==1080 else cv2.resize(u,s,interpolation=cv2.INTER_AREA)).tobytes())
for _,p in ps: p.stdin.close();p.wait()
