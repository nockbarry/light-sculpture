# strength, creep, catch and cord sums. N, mm, MPa
import sys; sys.path.insert(0,'pylib')
import numpy as np; from math import *; from mesh import load
W=4.5; g=9.81; P=W*g; RD=18.85; CREEP=15.
B,_=load('v/built.json'); get=lambda n:next(b for b in B if b['name']==n)
print('steady loads: cord %.0f N, drum torque %.0f N.mm'%(P,P*RD))
def row(n,s,lim=CREEP,u='MPa'): print('  %-58s %6.1f %s  (limit %g, %.1f times)'%(n,s,u,lim,lim/s))
T=P*RD; F1=T/29.5
row('ratchet tooth face, one pawl carrying all, 2.5 x 3.7 mm',F1/(2.5*3.7)); row('pawl on its brass sleeve, 5 x 3.7',F1/(5*3.7)); row('ratchet bolt M3 bending, steel, limit is yield of 8.8',F1*2.15/1.34,640)
row('great wheel tooth root (Lewis, 84 teeth, 8.2 face)',T/42/(8.2*.42)); row('second pinion tooth root (14 teeth, 8.2 face)',T/42/(8.2*.27)); row('camshaft pinion tooth root (3.8 face)',T/6/42/(3.8*.27))
row('drum bolts through the lid and barrel, bearing on plastic',F1/2/(3*5)); a,b,L=26.,21.,47.3
row('post in the base, 5 x 5.2 mm of plastic',P*b/L*1.5/(5*5.2)); row('post in the front plate, 5 x 4.5',P*a/L/(5*4.5)); row('post M5 bending, steady, steel',P*a*b/L/6.9,640)
row('keyhole lip, both screws, 5 x 4.2 each, whole machine',(8.7*g)/2/(5*4.2)); row('keyhole lip if one screw carries all',(8.7*g)/(5*4.2)); row('knot washer on the drum wall, 7 mm washer',P/(pi/4*(49-9))); row('comb ring under one slat (0.75 N)',.75/(6*1.9))
row('magnet jaws pulling together, 27 N, arm root',27*13/(29*5.5**2/6))
print('wall screws 5 x 60: shear %.0f N in all; outward pull at the top %.0f N'%(8.7*g,8.7*g*35/200))
# cord: braided nylon 1.7 mm, 1000 N, about 20% stretch at break; knots keep 40..50%
EA=1000/.20
K1=2*50.; L0=.090                                      # shock cord loop, two strands, about 50 N each at double length; its length unloaded, m
XS=.064                                              # beyond its resting stretch, the nylon beside it goes tight
def pull(E,L,leader=True):                           # energy E in J to stop, weight still falling as it stretches
    kn=EA/(L/1000); x=np.linspace(0,.4,40001); 
    if leader: ks=K1/L0; k1=ks*kn/(ks+kn); F=P+k1*x; F=np.where(x>XS,P+k1*XS+(x-XS)*kn,F)
    else: F=np.where(x<P/kn,0,0)+kn*x
    W_=np.concatenate([[0],np.cumsum((F[1:]+F[:-1])/2-P)*(x[1]-x[0])]); return F[np.argmax(W_>=E)]
print('cord strength with knots %d..%d N; steady margin %.0f..%.0f times'%(400,500,400/P,500/P))
S=45.; run=.006
def snatch(h,L,l=True): return pull(P*h/1000,L+h,l)
def catch(v,L,l=True): return pull(.5*W*v*v+P*run,L,l)
for L in(220,700,1200): print('  cord %4d mm: slack 25 mm %3.0f N, 50 mm %3.0f N, 100 mm %3.0f N; late catch 0.35 m/s %3.0f N, 0.75 m/s %3.0f N | rubber missing: 50 mm %3.0f N, 0.75 m/s %3.0f N'%(L,snatch(25,L),snatch(50,L),snatch(100,L),catch(.35,L),catch(.75,L),snatch(50,L,False),catch(.75,L,False)))
for nm,pk in(('50 mm of slack or a late catch, leader working',max(snatch(50,220),catch(.75,220))),('the same with the rubber perished',max(snatch(50,220,False),catch(.75,220,False)))):
    f=pk*RD/29.5; print(nm+': %.0f N in the cord, %.1f times under the weakest knot'%(pk,400/pk))
    row('catch or ratchet tooth, one pawl only',f/(2.5*3.7),S); row('pawl M3 bolt, one pawl, 8.8 steel',f*2.15/1.34,640); row('post M5, steel',pk*a*b*(47.3+b)/(2*47.3**2)/6.9,640); row('second pinion tooth root',pk*RD/42/(8.2*.27),S)
# catch release
b_=get('catch_pawl_1'); V,F=b_['S'][0].astype(float),b_['S'][2]; A,Bq,C=V[F[:,0]],V[F[:,1]],V[F[:,2]]; v=np.einsum('ij,ij->i',A,np.cross(Bq,C))/6; vol=v.sum(); c=((A+Bq+C)/4*v[:,None]).sum(0)/vol
mp=vol*1.27e-6; mn=.8e-3; cm=(mp*c[:2]+mn*np.array([2.6,11.6]))/(mp+mn); m=mp+mn; t=radians(17); R=np.array([[cos(t),-sin(t)],[sin(t),cos(t)]]); q=R@cm
arm=15.5*q[1]                                         # torque of w^2 about the pivot, per m w^2: pivot radius x offset
grav=m*g*np.hypot(*q); print('catch pawl with its nut %.2f g; gravity tips it with up to %.3f N.mm as the drum turns'%(m*1e3,grav))
for hold in(.15,.2,.3): sp=lambda ex:sqrt(max(0,hold+ex)/(m*arm*1e-3))*RD/1000; print('  springs set to %.2f N.mm: lets go at %.2f to %.2f m/s of cord'%(hold,sp(-grav),sp(grav)))
E_,I=69000.,7000.; w=(.5+1.56/2+.16)*g/1000; print('rail sag between base and foot %.3f mm; slat 10 mm push at a tip: stiff, not computed'%(5*w*380**4/384/E_/I))
