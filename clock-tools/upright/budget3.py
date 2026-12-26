import sys,json,re,numpy as np; from poser import Pose; from base import *
R0=18.85; RATIO=36.; GOV=7/6*6.5; TRAV=960.
FILL={'slat_core':.62,'slat_tip':.8,'slat_stub':.9,'splice':.9}      # printed parts are part hollow
p=Pose('v'); W=next(b['grams'] for b in p.B if b['file']=='weight')/1000
mass=np.array([sum(b['grams']*FILL.get(b['file'],1) for b in p.B if b['root']==f's{i+1}')/1000 for i in range(26)])
print('weight %.2f kg; moving slat %.0f..%.0f g, all 26 %.2f kg; everything on the wall %.1f kg + weight'%(W,mass.min()*1e3,mass.max()*1e3,mass.sum(),sum(b['grams']*(.55 if b['file'] in('base','front_plate','comb_6','comb_2','cam_half','foot','magnet_holder','governor','great_wheel','second_wheel') else FILL.get(b['file'],1)) for b in p.B if b['file'] not in('weight','shackle','cord'))/1000))
# eddy brake, published low-speed formula (Wouterse/Simeu)
def pair(sig,gap,Br=1.30,Dm=25e-3,tm=5e-3,td=3e-3,Rm=27e-3,Rd=40e-3):
    Rr=Dm/2; r=np.linspace(0,Rr,40); z0=gap/2
    z=np.array([z0,z0+tm]); # field at mid-gap averaged over the pole, by charged discs
    th=np.linspace(0,2*pi,73)[:-1]; rs=(np.arange(40)+.5)/40*Rr; dA=(rs*Rr/40)[:,None]*(2*pi/72)*np.ones(72); x,y=rs[:,None]*np.cos(th),rs[:,None]*np.sin(th)
    B=[]; 
    for q in r:
        b=0
        for s,zz in((1,z[0]),(-1,z[1])): d2=(x-q)**2+y**2+zz**2; b+=s*Br/4/pi*(zz/d2**1.5*dA).sum()
        B.append(2*b)
    Bm=np.sqrt(np.trapz(np.array(B)**2*r,r)/np.trapz(r,r)); g=.5*(1-1/(4*(1+Rm/Rd)**2*((Rd-Rm)/Dm)**2)); return pi/4*Dm**2*td*Bm**2*g*sig*Rm**2,Bm
for n,s in(('1050',3.4e7),('6061-T6',2.5e7),('5052',2.0e7)): print('brake pair on %s: %.2e N.m.s/rad, field %.2f T (gap 5 mm)'%(n,*pair(s,5e-3)))
C0=pair(2.5e7,5e-3)[0]; th=rad(AMP); path=2*pi*TR/math.cos(rad(BETA))*.95; turns=TRAV/(2*pi*R0)*RATIO; out={}
for nm,tb,mu,plumb,tc,tf,eta,sp in(('good',.03,.12,.01,.06,.03,.92,8),('expected',.06,.18,.02,.12,.06,.87,12),('worst',.18,.28,.05,.3,.12,.78,18),('greased',.5,.28,.05,.8,.4,.78,18)):
    s=0
    for m in mass: un=m*G*7*plumb; F=(2*tb+un*.64)/D_+.004; s+=4*th*2*tb+mu*F*path
    slats=s/2/pi/.95; train=2*2*tf*GOV+2*2*tf*7/6+2*tf+2*tf/6; need=slats+4*tc+train*1.1; av=(W*G*R0-sp)*eta/RATIO; S=av-need
    T=lambda k,pairs:2*pi*k*pairs*GOV**2/(S/1e3); H=lambda k,n:turns*T(k,n)/3600 if S>0 else 9e9
    out[nm]=(need,av,av/need,T(C0,4),H(C0,4)); print('  %-9s need %.2f (slats %.2f) of %.1f N.mm: %.1f times; wave %.0f s, %.1f h; 5052 disc %.1f h; two of four pairs %.0f s, %.1f h'%(nm,need,slats,av,av/need,T(C0,4),H(C0,4),H(C0*.8,4),T(C0,2),H(C0,2)))
print('turns a winding %.0f, %.2f mm a wave, drum turns %.2f; one full brake gone and its train free: speed doubles; weight falls %.2f mm/s'%(turns,2*pi*R0/36,TRAV/2/pi/R0,TRAV/out['expected'][4]/3600))
json.dump(out,open('budget.json','w'))
