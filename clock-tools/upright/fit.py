# every printed part on the round bed, lying on its print_bed face: smallest circle round it, and height
import sys; sys.path.insert(0,'pylib')
import re,glob,numpy as np; from mesh import load; from shapely.geometry import MultiPoint; from shapely import minimum_bounding_radius as mbr
B,d=load('v/built.json'); best={}
for b in B:
    t=open(f'v/project/{b["file"]}.part.txt').read()
    if 'made by print' not in t: continue
    m=re.search(r'frame print_bed = place\((.*)\)',t)[1]; P=b['S'][0]
    if 'origin' in m: v=[[float(x or 0) for x in re.findall(r'-?[\d.]+',g)] for g in re.findall(r'\[([^\]]*)\]',m)]; z=np.array(v[1]); z=z/np.linalg.norm(z)
    else:
        n=m.split(',')[0].strip(); z=np.array([0,0,1.]) if n.endswith('top') else np.array([0,0,-1.])
    x=np.cross(z,[0,1,0]) if abs(z[1])<.9 else np.array([1.,0,0]); x/=np.linalg.norm(x); y=np.cross(z,x); q=np.c_[P@x,P@y]; h=np.ptp(P@z); r=2*mbr(MultiPoint(q))
    c=best.setdefault(b['file'],[0,0,0]); c[2]+=1
    if r>c[0]: c[0]=r
    c[1]=max(c[1],h)
for k,(r,h,n) in sorted(best.items(),key=lambda x:-x[1][0]): print(f'{k:14s} x{n:<3d} circle {r:5.0f} mm  tall {h:5.1f} mm',end='\n' if 1 else '')
print('all fit 260 mm round, 330 mm tall:',all(r<255 and h<330 for r,h,n in best.values()))
