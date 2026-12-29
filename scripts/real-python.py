import json,sys
class Stop(Exception):pass
class R:
    n=0
    def __getattr__(s,k):
        def f(*a):
            s.n+=1
            if s.n>300: raise Stop
            import random as r
            return {'distance':r.randint(1,90),'heading':r.randint(0,359),'timer':s.n,'height':r.randint(0,100),'height_ahead':r.randint(0,30),'touching':r.random()<.5,'at':r.random()<.5,'colour':r.choice(['red','green','blue','yellow','white','black'])}.get(k)
        return f
c=0;bad=0
for i,src,t in json.load(open(sys.argv[1])):
    for which,code in(('written',src),('shown',t)):
        if code is None: continue
        c+=1
        try: exec(compile(code,i,'exec'),{'robot':R(),'print':lambda *a:None})
        except Stop: pass
        except Exception as e:
            ours= t is None
            if not (ours and which=='written'): bad+=1;print(i,which,type(e).__name__,e,repr(code[:90]))
print(c,bad)
