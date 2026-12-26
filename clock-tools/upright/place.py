import sys; sys.path.insert(0,'pylib')
import numpy as np, json, itertools; from math import *; from shapely.geometry import Point,box,LineString; from shapely import affinity, minimum_bounding_radius as mbr; from shapely.ops import unary_union
src=open('gen3.py').read(); ns={}; exec("from base import *\nP=39.2\n"+'\n'.join(l for l in src.split('\n') if l.startswith('VC=') or l.startswith('A=(')),ns); A,B,D,GG,HH,MAG=[ns[k] for k in('A','B','D','GG','HH','MAG')]; uc=D[0]-18.85
def holder(h,a): g=unary_union([box(27,-14.5,48,14.5),Point(27,0).buffer(14.2),box(38,-23,48,23)]); return affinity.translate(affinity.rotate(g,a,origin=(0,0)),*h)
hs=[holder(h,a) for h,m in zip(HH,MAG) for a in m]
occ=unary_union([Point(A).buffer(43.5),Point(D).buffer(43.5),*[Point(g).buffer(40.5) for g in GG],*[Point(h).buffer(41) for h in HH],*hs,box(-200,69,300,130),LineString([(uc,20),(uc,-100)]).buffer(4),box(uc-13,-99,uc+13,-89)])
free=[(x,y) for x in range(-90,160,3) for y in range(-94,62,3) if Point(x,y).distance(occ)>8.2]
core=unary_union([Point(D).buffer(37),*[Point(h).buffer(10) for h in(*GG,*HH,A)]]); fr=[p for p in free if Point(p).distance(core)<34]; print(len(free),len(fr)); 
g=np.full((56,90),'.'); 
for p in free: g[int((p[1]+97)/3),int((p[0]+93)/3)]='#'
print('\n'.join(''.join(r) for r in g[::-2]))
base=unary_union([Point(D).buffer(37),*[Point(h).buffer(42) for h in HH],*hs,box(uc-14,-98.5,uc+14,-89)])
def near(cond,wt=1.0):
    c=[p for p in free if cond(*p)]
    return min(c,key=lambda p: mbr(unary_union([base,Point(p).buffer(7.5)]))+.12*Point(p).distance(core))
S={'left top':near(lambda x,y:x<-50 and y>40),'left low':near(lambda x,y:x<-50 and -60<y<-20),'mid low':near(lambda x,y:-40<x<20 and y<-70),'right low':near(lambda x,y:x>50 and y<-60),'right':near(lambda x,y:x>120 and -30<y<30),'right top':near(lambda x,y:x>80 and y>35)}
for k,v in S.items(): print(k,v)
cols=list(S.values()); from shapely import minimum_bounding_circle as mbc; c=mbc(unary_union([base]+[Point(p).buffer(7.5) for p in cols])); print('circle r',sqrt(c.area/pi),c.centroid)
json.dump([list(map(float,p)) for p in cols],open('cols.json','w'))
