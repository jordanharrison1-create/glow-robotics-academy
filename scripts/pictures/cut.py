import sys,time,numpy as np,torch,cv2,onnxruntime as ort
from PIL import Image
from spandrel import ModelLoader
torch.set_num_threads(4)
up=ModelLoader().load_from_file('anime.pth').eval()
iss=ort.InferenceSession('isnet.onnx')
U='/tmp/up/1000169%s.png'
C={'rover-side':('502',766,696,1162,936),'mower-side':('501',745,560,1135,740),'mower-top':('501',555,783,880,1000),'courier-side':('504',652,664,944,934),'dog-side':('505',704,612,1172,912),'rover':('502',385,20,1125,640),'mower':('501',380,20,1190,520),'cleaner':('503',385,80,1130,540),'courier':('504',435,12,1045,625),'dog':('505',430,20,1185,580),'drone':('506',382,28,1246,490),
'worker':('507',360,60,810,918),'worker-side':('507',860,60,1145,918),'humanoid':('550',345,66,640,866),'humanoid-side':('550',640,66,860,866),'arm':('553',385,80,950,852),'exo':('500',530,82,1124,505)}
def upscale(im):
    a=torch.from_numpy(np.asarray(im).astype('float32')/255).permute(2,0,1)[None]
    with torch.no_grad():
        H,W=a.shape[2:];out=torch.zeros(1,3,H*4,W*4);T=256;P=12
        for y in range(0,H,T):
            for x in range(0,W,T):
                y0,x0=max(0,y-P),max(0,x-P);t=up(a[:,:,y0:min(H,y+T+P),x0:min(W,x+T+P)])
                h,w=min(T,H-y),min(T,W-x)
                out[:,:,y*4:(y+h)*4,x*4:(x+w)*4]=t[:,:,(y-y0)*4:(y-y0+h)*4,(x-x0)*4:(x-x0+w)*4]
    return (out[0].permute(1,2,0).clamp(0,1).numpy()*255).astype('uint8')
def matte(im):
    s=max(im.size);sq=Image.new('RGB',(s,s),im.getpixel((2,2)));o=((s-im.width)//2,(s-im.height)//2);sq.paste(im,o)
    x=(np.asarray(sq.resize((1024,1024),3)).astype('float32')/255-.5).transpose(2,0,1)[None]
    m=iss.run(None,{iss.get_inputs()[0].name:x})[0][0,0];m=(m-m.min())/(m.max()-m.min())
    return Image.fromarray((m*255).astype('uint8')).resize((s,s),3).crop((o[0],o[1],o[0]+im.width,o[1]+im.height))
if __name__=='__main__':
  for n in sys.argv[1:] or C:
    f,*b=C[n];t=time.time();im=Image.open(U%f).convert('RGB').crop(b);m=matte(im);big=Image.fromarray(upscale(im))
    big.save(f'{n}-rgb.png');m.save(f'{n}-m.png');print(n,im.size,round(time.time()-t),'s',flush=True)
