import sys; sys.path.insert(0,'pylib')
import numpy as np, itertools; from math import *; from shapely.geometry import Point,box; from shapely import affinity, minimum_bounding_radius as mbr; from shapely.ops import unary_union
R=np.random.default_rng(int(sys.argv[1])); VC=84.; CC=49.2; CGA=48.2; CG=45.2; n=3000000
A=np.array((20.,VC-sqrt(CC**2-400))); P=lambda o,a,r:o+r*np.stack([np.cos(np.radians(a)),np.sin(np.radians(a))],-1); d=lambda p,q:np.linalg.norm(p-q,axis=-1)
U=R.uniform
def holder(h,a):
    g=unary_union([box(27,-14.5,47,14.5),Point(27,0).buffer(14.2),box(37.5,-23,48.5,23)]); return affinity.translate(affinity.rotate(g,a,origin=(0,0)),*h)
D=P(A,U(180,270,n),CC); G1=P(A,U(-70,30,n),CGA); G2=P(A,U(-170,-40,n),CGA); H1=P(G1,U(-180,180,n),CG); H2=P(G2,U(-180,180,n),CG)
C={'Gtop':np.maximum(G1[:,1],G2[:,1])<28.5,'GD':np.minimum(d(G1,D),d(G2,D))>65.5,'GG':d(G1,G2)>45.5,'HD':np.minimum(d(H1,D),d(H2,D))>84,'HA':np.minimum(d(H1,A),d(H2,A))>48.5,'Hv':(np.minimum(H1[:,1],H2[:,1])>-57.5)&(np.maximum(H1[:,1],H2[:,1])<57),'HH':d(H1,H2)>81.5,'HG':np.minimum(d(H1,G2),d(H2,G1))>46.5,'Dv':(D[:,1]>-28)&(D[:,1]<25.5)}
ok=np.ones(n,bool)
for k,c in C.items(): ok&=c; print(k,c.mean().round(3),ok.sum())
I=np.where(ok)[0]; rad=[]
al=np.stack([D,H1,H2],1)[I]; c0=al.mean(1); s=np.max(np.linalg.norm(al-c0[:,None],axis=-1)+np.array([37,41,41]),1); I=I[np.argsort(s)][:400]; best=(9e9,)
for i in I:
    a,dd,g1,g2,h1,h2=A,D[i],G1[i],G2[i],H1[i],H2[i]
    pts=unary_union([Point(dd).buffer(37),Point(h1).buffer(42),Point(h2).buffer(42)])
    if mbr(pts)>best[0]-.5: continue
    low=unary_union([Point(a).buffer(44),Point(dd).buffer(44),Point(g1).buffer(8),Point(g2).buffer(8),Point(0,VC).buffer(9)])
    def free(H,o): return [(t,h) for t in range(0,360,6) for h in[holder(H,t)] if not(h.intersects(low) or h.intersects(Point(o).buffer(41)) or h.bounds[1]<-98 or h.bounds[3]>98)]
    L1,L2=free(h1,h2),free(h2,h1); c1=[z for z in itertools.combinations(L1,2) if not z[0][1].intersects(z[1][1])]; c2=[z for z in itertools.combinations(L2,2) if not z[0][1].intersects(z[1][1])]; got=(9e9,)
    c1=sorted(c1,key=lambda z:mbr(unary_union([pts,z[0][1],z[1][1]])))[:6]; c2=sorted(c2,key=lambda z:mbr(unary_union([pts,z[0][1],z[1][1]])))[:6]
    for x in c1:
        for y in c2:
            if any(p[1].intersects(q[1]) for p in x for q in y): continue
            r=mbr(unary_union([pts]+[h[1] for h in x+y])); got=min(got,(r,[h[0] for h in x],[h[0] for h in y]))
    if got[0]<best[0]: best=got; print('%.1f'%got[0],'D',dd.round(2),'G',g1.round(2),g2.round(2),'H',h1.round(2),h2.round(2),got[1:],flush=True)
