import json,sys; sys.argv=['x']; from base import *
for v in 'vh':
    H=v=='h'; HC=1650. if H else 1600.; sg=-1 if H else 1; m=lambda x:round(x/1000,5); tr=754. if H else 1035.
    W=(lambda u,w,z:[m(-w),m(z),m(u+HC)]) if H else (lambda u,w,z:[m(u),m(z),m(w+HC)]); S=[]
    for i,u in enumerate(us):
        (l1,h1),(l2,h2)=edge(u-SW/2),edge(u+SW/2); c=((l1+l2)/2+(h1+h2)/2)/2
        S.append(dict(index=i+1,centre=W(u,c,Z0+CF),pivot=W(u,0,Z0),length=m((h1+h2)/2-(l1+l2)/2),width=m(SW),thickness=.003,corners=[W(u-SW/2,l1,Z0+CF),W(u+SW/2,l2,Z0+CF),W(u+SW/2,h2,Z0+CF),W(u-SW/2,h1,Z0+CF)],axis=[1,0,0] if H else [0,0,1],phaseDeg=(i*20)%360))
    ux=-360. if H else -160.; D=(-23.67,16.4); wx,wt=((-D[1]+16.4),HC-536.) if H else (ux+D[0]-16.4,HC+D[1]-(16.4+205))
    json.dump(dict(version='horizontal slats' if H else 'vertical slats',units='metres; x right, y out of the wall (wall at y=0), z up from the floor',
      tilt=dict(amplitudeDeg=round(AMP,2),exact='k=tan(25deg)*cos(s*w+phase); tilt=asin(k*26.8/15/sqrt(1+k*k))-atan(k); close to amplitude*cos(s*w+phase)',s=sg,w='360deg * time / period',positive='the mirror\'s face leans toward '+('-z: the mirror looks a little down' if H else '-x: the mirror looks a little left'),about='pivot, 7.8 mm behind the mirror face'),
      periodSeconds=217 if H else 182,slats=S,frontReach=.0754,back=dict(shape='matte black tray hidden behind the slats',halfAcross=.108,halfAlong=.508,fromWall=[.006,.058]),
      weight=dict(material='polished brass',kg=5.07,length=.32,diameter=.058,profile_radius_by_distance_from_top=[[0,.0045],[.005,.0045],[.018,.009],[.052,.020],[.102,.027],[.165,.029],[.228,.0286],[.276,.024],[.307,.0135],[.320,0]],cordDiameter=.0008,x=m(wx),y=.0398,topWoundZ=m(wt),travel=m(tr),topLowestZ=m(wt-tr),cordStartsBehindSlatsAtZ=m(HC+(ux+D[0] if H else D[1])),fallPerWave=.00286,hoursPerWinding=15.9 if H else 18.3)),open(f'{v}-slats.json','w'),indent=1)
