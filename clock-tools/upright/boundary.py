# Front view proof: every part but the weight and its cord stays inside the outline of the mirrors, over the whole motion.
import sys; sys.path.insert(0,'pylib')
import numpy as np; from poser import Pose; from shapely.geometry import MultiPoint,Polygon; from shapely.ops import unary_union
v=sys.argv[1]; p=Pose(v); step=float(sys.argv[2]) if len(sys.argv)>2 else 5; END=104000.
pr=lambda b,w:(lambda M:(b['S'][0]@M[:3,:3].T+M[:3,3]))(p.at(b,w))
import re
grp=lambda i:[b for b in p.B if re.fullmatch(rf'(s{i}|tip_{i}[tb]|mirror_{i})',b['name'])]
S=[grp(i+1) for i in range(26)]; O=[b for b in p.B if b['file'] not in('tape','slat_core','slat_tip','slat_stub','mirror','weight','cord','shackle','leader')]
_pr=pr
def pr(b,w): return np.vstack([_pr(q,w) for q in b]) if isinstance(b,list) else _pr(b,w)
R=np.random.default_rng(1); W=[k*360*int(R.integers(0,END//360))*0+k*step+360*int(R.integers(0,END//360-1)) for k in range(int(360/step))]
best=[]; depth=0; area=[]; gaps=[]; static={}; rest=None
for w in W:
    H=[MultiPoint(pr(b,w)[:,[0,2]]).convex_hull for b in S]; T=[pr(b,w) for b in S]; depth=max(depth,max(-t[:,1].min() for t in T))
    ax=2 if v=='h' else 0
    mid=[np.median([q[ax] for q in T[i]]) for i in range(26)]; br=[]
    for i in range(25):                      # close the slit between neighbours: hull of the two edges that face each other
        a,b=T[i],T[i+1]; ea=a[a[:,ax]>(a[:,ax].max()+a[:,ax].min())/2][:,[0,2]]; eb=b[b[:,ax]<(b[:,ax].max()+b[:,ax].min())/2][:,[0,2]]
        br.append(MultiPoint(np.vstack([ea[ea[:,0 if ax==0 else 1]>ea[:,0 if ax==0 else 1].max()-4],eb[eb[:,0 if ax==0 else 1]<eb[:,0 if ax==0 else 1].min()+4]])).convex_hull); gaps.append(b[:,ax].min()-a[:,ax].max())
    U=unary_union(H+br); assert U.geom_type=='Polygon' and not U.interiors
    m=(9e9,'')
    for b in O:
        fixed=np.allclose(p.move(b,W[1]),np.eye(4)) and np.allclose(p.move(b,W[2]),np.eye(4)); h=static.get(b['name'])
        if h is None:
            h=MultiPoint(pr(b,w)[:,[0,2]]).convex_hull
            if fixed: static[b['name']]=h
        d=U.boundary.distance(h) if U.contains(h) else -h.difference(U).hausdorff_distance(U.boundary)-1e-6
        if d<m[0]: m=(d,b['name'])
    best.append((*m,w%360))
print(v,len(W),'positions,',len(O),'bodies each. Smallest margin inside the outline %.2f mm (%s, camshaft at %.0f deg of its turn)'%min(best),'; largest %.2f'%max(best)[0]); print('  slit between neighbours seen from the front %.2f to %.2f mm; frontmost point %.1f mm from the wall'%(min(gaps),max(gaps),depth))
from collections import Counter; print('  closest parts:',Counter(b[1] for b in best).most_common(4))
