import sys; sys.path.insert(0,'pylib')
import numpy as np; from base import *; from shapely.geometry import Polygon; from shapely import affinity
def sec(u,t,w=SW,extra=0): return affinity.translate(affinity.rotate(Polygon([(-w/2,CB),(w/2,CB),(w/2,CF),(-w/2,CF)]),-t,origin=(0,0)),u,extra)
ph=np.arange(0,360,1.); n=lambda e_t,e_w,e_p: min(sec(0,math.degrees(tilt(rad(p)))+s*e_t,SW+e_w).distance(sec(P-e_p,math.degrees(tilt(rad(p+STEP)))-s*e_t,SW+e_w)) for p in ph for s in(1,-1))
print('neighbours, as designed: least gap %.2f mm'%n(0,0,0)); print('with 0.4 mm wide sheets, 0.3 mm pitch error and 3 degrees of twist each way: %.2f mm'%n(3,.4,.3))
A=np.linspace(-25,25,51); g=lambda e_w,e_p:min(sec(0,a,SW+e_w).distance(sec(P-e_p,b,SW+e_w)) for a in A for b in A)
print('any two tilts at all (even fully opposite): %.2f mm; with those size errors %.2f mm'%(g(0,0),g(.4,.3)))
back=min(Z0+min(y for x,y in sec(0,t).exterior.coords) for t in A); print('slat back corner dips to %.2f mm from the wall; front plate 54, screw heads 55.8, axle rod 59.5'%back)
from poser import Pose
for v in 'vh':
    p=Pose(v); W=[b for b in p.B if b['file']=='weight'][0]; pt=lambda b,w:(lambda M:b['S'][0]@M[:3,:3].T+M[:3,3])(p.at(b,w)); q=pt(W,0); m=9e9
    for b in p.B:
        if b['file']=='slat':
            for w in range(0,360,10): s=pt(b,w); 
            if s[:,0].max()>q[:,0].min() and s[:,0].min()<q[:,0].max(): m=min(m,s[:,2].min()-q[:,2].max())
    e=pt(W,{'v':1035,'h':754}[v]/(2*pi*16.4/36)*360); print(v,'wound: weight top sits %.0f mm below the mirrors above it; let down: %.0f mm above the floor; %.1f mm off the wall'%(m,e[:,2].min(),-q[:,1].max()), 'mirrors span x %.0f..%.0f, z %.0f..%.0f'%(min(pt(b,0)[:,0].min() for b in p.B if b['file']=='slat'),max(pt(b,0)[:,0].max() for b in p.B if b['file']=='slat'),min(pt(b,0)[:,2].min() for b in p.B if b['file']=='slat'),max(pt(b,0)[:,2].max() for b in p.B if b['file']=='slat')))
