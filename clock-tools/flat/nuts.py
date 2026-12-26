# gap between the balance hardware of neighbouring slats over a whole wave, H version. Nuts taken as round at their widest, since they can sit at any turn.
import sys; sys.path.insert(0,'pylib')
import numpy as np, re; from poser import Pose; from shapely.geometry import MultiPoint
p=Pose('h'); G={}
for b in p.B:
    m=re.fullmatch(r'(nut|tail|clip|lever|ball)_(\d+)[ab]?',b['name'])
    if m: G.setdefault(int(m[2]),[]).append(b)
def pts(b):
    S=b['S'][0]
    if b['file']=='balance_nut':
        c=(S.max(0)+S.min(0))/2; z=(S[:,2].min(),S[:,2].max()); a=np.linspace(0,2*np.pi,48,endpoint=False); return np.vstack([np.c_[c[0]+7.506*np.cos(a),c[1]+7.506*np.sin(a),np.full(48,q)] for q in z])
    return S
C={b['name']:pts(b) for g in G.values() for b in g}
def hull(b,w): M=p.at(b,w); q=C[b['name']]@M[:3,:3].T+M[:3,3]; return MultiPoint(q[:,1:]).convex_hull, q[:,0].min(), q[:,0].max()
def run(off=(0,0)):
    R=[]
    for i in range(1,26):
        best=(9e9,)
        for w in range(0,360,3):
            A=[(b['name'],*hull(b,w+off[0])) for b in G[i] if b['file'] in('balance_nut','balance_block','grub')]; B=[(b['name'],*hull(b,w+off[1])) for b in G[i+1] if b['file'] in('balance_nut','balance_block','grub')]
            for a in A:
                for b in B:
                    if a[2]<b[3] and b[2]<a[3]: best=min(best,(a[1].distance(b[1]),a[0],b[0],w))
        R.append(best)
    return R
R=run(); 
for r in sorted(R)[:6]: print('%.2f mm %s %s at %d deg'%r)
print('phases slipped 20 deg:', '%.2f mm %s %s at %d deg'%min(run((-20,20))))
# any two tilts at all
i=17
from itertools import product
a=[b for b in G[17] if b['file'] in('balance_nut','grub')]; c=[b for b in G[18] if b['file'] in('balance_nut','grub')]
print('any two tilts: %.2f mm'%min(hull(x,u)[0].distance(hull(y,v)[0]) for u,v in product(range(0,360,10),repeat=2) for x in a for y in c))
