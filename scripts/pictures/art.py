from PIL import Image
import os
U='/home/user/glow-robotics-academy/public/art/unit/';O='/home/user/glow-robotics-academy/public/art/'
g=lambda n:Image.open(U+n+'.webp').convert('RGBA')
def fit(im,w,h,k=1):
    im=im.copy();s=min(w/im.width,h/im.height)*k;return im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
def save(im,n,big=900):
    im=im.crop(im.getbbox());b=fit(im,big,big) if max(im.size)>big else im;b.save(f'{O}{n}.webp',quality=84,method=6);fit(im,300,300).save(f'{O}s/{n}.webp',quality=82,method=6)
# half drawing, half machine
c,l=g('rover'),g('rover-line');w,h=c.size;m=Image.new('L',(w,h),0)
from PIL import ImageDraw
d=ImageDraw.Draw(m);d.polygon([(w*.56,0),(w,0),(w,h),(w*.40,h)],fill=255);half=l.copy();half.paste(c,(0,0),Image.composite(c.getchannel('A'),Image.new('L',(w,h),0),m))
dd=ImageDraw.Draw(half);dd.line([(w*.56,0),(w*.40,h)],fill=(252,191,26,255),width=5)
for n,i in {'m0':g('rover'),'m1':half,'m2':g('drone'),'m3':g('mower'),'m4':g('mower-top'),'m5':g('courier'),'m6':g('dog'),'m7':g('rover-side'),'m8':g('arm'),'m9':g('mower-side'),'m10':g('humanoid').crop((0,0,489,700)),'m11':g('worker').crop((0,0,716,860)),'stop':g('courier-side'),'debug':g('dog-side')}.items(): save(i,n)
# everyone, standing on one floor line
T=Image.new('RGBA',(2400,1100));F=1060
for n,x,hh,y in [('arm',60,980,0),('worker',1230,1000,0),('humanoid',1010,800,0),('courier',610,640,0),('drone',560,300,-740),('dog',1560,560,10),('mower',1960,300,20),('rover',330,430,40),('cleaner',1300,200,40)]:
    i=g(n);i=i.resize((round(i.width*hh/i.height),hh),Image.LANCZOS);T.alpha_composite(i,(x,min(F+y-hh,1100-hh)))
save(T,'team',1600)
