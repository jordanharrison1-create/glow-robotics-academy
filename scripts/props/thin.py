"""Thins a mesh by sliding one corner onto a neighbour. Corners never move to new places, seams in the picture and open edges are kept."""
import numpy as np, heapq
def thin(P,F,W,keep,cost=None,lim=.15):
    """P corners, F triangles (corner ids), W triangles (picture-corner ids, one id per corner and place in the picture). Returns mask-kept F,W"""
    F=[list(map(int,f)) for f in F]; W=[list(map(int,f)) for f in W]; n=len(P); at=[set() for _ in range(n)]; cost=np.ones(n) if cost is None else cost
    pl=[tuple(p) for p in P.tolist()]
    def nrm(a,b,c):
        ux,uy,uz=b[0]-a[0],b[1]-a[1],b[2]-a[2]; vx,vy,vz=c[0]-a[0],c[1]-a[1],c[2]-a[2]; return (uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)
    Q=np.zeros((n,4,4)); edges={}
    for i,f in enumerate(F):
        for a in f: at[a].add(i)
        N=np.array(nrm(*[pl[a] for a in f])); L=np.linalg.norm(N)
        if L<1e-12: continue
        q=np.append(N/L,-(N/L)@P[f[0]]); Kq=np.outer(q,q)*L
        for a in f: Q[a]+=Kq
        for k in range(3): edges.setdefault((min(f[k],f[k-1]),max(f[k],f[k-1])),[]).append((i,N/L))
    for (a,b),l in edges.items():   # open edges get a wall so they hold their line
        if len(l)==1:
            d=P[b]-P[a]; m=np.cross(d,l[0][1]); L=np.linalg.norm(m)
            if L>1e-9: m/=L; q=np.append(m,-m@P[a]); K=np.outer(q,q)*(d@d)*4; Q[a]+=K; Q[b]+=K
    ver=[0]*n; alive=[True]*len(F); left=len(F); H1=np.c_[P,np.ones(n)]
    def nb(a): return {x for i in at[a] for x in F[i] if x!=a}
    def push(a,h):
        for b in nb(a):
            v=H1[b]; d=P[a]-P[b]; e=float(v@(Q[a]+Q[b])@v)*cost[a]+1e-5*float(d@d)*cost[a]; heapq.heappush(h,(e,a,b,ver[a],ver[b]))
    h=[]
    for a in range(n): push(a,h)
    while left>keep and h:
        e,a,b,va,vb=heapq.heappop(h)
        if ver[a]!=va or ver[b]!=vb or not at[a] or not at[b]: continue
        sh=at[a]&at[b]
        if not sh or len(sh)>2: continue
        na,nb_=nb(a),nb(b)
        # an open edge may only slide along itself
        cnt={}
        for i in at[a]:
            for x in F[i]:
                if x!=a: cnt[x]=cnt.get(x,0)+1
        if any(c==1 for c in cnt.values()) and cnt[b]!=1: continue
        if len(na&nb_)!=len(sh): continue
        go={}; ok=True
        for i in sh:
            wa=W[i][F[i].index(a)]; wb=W[i][F[i].index(b)]
            if go.setdefault(wa,wb)!=wb: ok=False
        for i in at[a]:
            if W[i][F[i].index(a)] not in go: ok=False;break
        if not ok: continue
        for i in at[a]-sh:
            f=F[i]; o=nrm(*[pl[x] for x in f]); w=nrm(*[pl[b if x==a else x] for x in f]); lo=(o[0]**2+o[1]**2+o[2]**2)**.5; lw=(w[0]**2+w[1]**2+w[2]**2)**.5
            if lw<1e-9 or (o[0]*w[0]+o[1]*w[1]+o[2]*w[2])<.35*lo*lw: ok=False;break
        if not ok: continue
        for i in sh:
            alive[i]=False; left-=1
            for x in F[i]: at[x].discard(i)
        for i in list(at[a]):
            k=F[i].index(a); F[i][k]=b; W[i][k]=go[W[i][k]]; at[b].add(i)
        at[a]=set(); Q[b]+=Q[a]; ver[b]+=1; ver[a]+=1; push(b,h)
        for x in nb(b):
            v=H1[b]; d=P[x]-P[b]; heapq.heappush(h,(float(v@(Q[x]+Q[b])@v)*cost[x]+1e-5*float(d@d)*cost[x],x,b,ver[x],ver[b]))
    return np.array([f for f,k in zip(F,alive) if k]),np.array([f for f,k in zip(W,alive) if k])
