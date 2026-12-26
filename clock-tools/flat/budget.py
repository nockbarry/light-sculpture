import sys,json,numpy as np; from poser import Pose; from base import *
R0=16.4; RATIO=36.; GOV=78/14; TR_={'h':754.,'v':1035.}
def cm(P,F): a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; v=np.einsum('ij,ij->i',a,np.cross(b,c))/6; return v.sum(),((a+b+c)/4*v[:,None]).sum(0)/v.sum()
FILL={'clip':.75,'lever_clip':.75}
out={}
for v in 'vh':
    p=Pose(v); W=next(b['grams'] for b in p.B if b['file']=='weight')/1000; imb=[]; mass=[]
    for i in range(26):
        z=0;m=0;Mp=next(b['M'] for b in p.B if b['name']==f's{i+1}'); inv=np.linalg.inv(Mp)
        for b in p.B:
            if b['root']!=f's{i+1}': continue
            V,c=cm(b['S'][0].astype(float),b['S'][2]); c=(inv@b['M']@np.append(c,1))[:3]; g=b['grams']*FILL.get(b['file'],1)/1000; z+=g*c[2]; m+=g
        imb.append(z); mass.append(m)
    imb=np.array(imb); mass=np.array(mass)
    if v=='v': json.dump([round(x,4) for x in imb],open('need.json','w'))
    print(v,'weight %.2f kg; each moving slat %.0f..%.0f g; out of balance %.3f..%.3f kg.mm; all bodies %.1f kg'%(W,mass.min()*1e3,mass.max()*1e3,imb.min(),imb.max(),sum(b['grams'] for b in p.B)/1000))
    th=rad(AMP); path=2*pi*TR/math.cos(rad(BETA))*.95; turns=TR_[v]/(2*pi*R0)*RATIO; K=4*.0035*GOV**2
    for nm,tb,mu,err,tc,tf,eta,sp in(('good',.03,.12,.03,.06,.03,.92,8),('expected',.06,.18,.10,.12,.06,.87,12),('worst',.18,.28,.10,.3,.12,.78,18),('greased',.5,.28,.25,.8,.4,.78,18)):
        s=0; swing=0
        for m,b0 in zip(mass,imb):
            un=(err if v=='h' else err*.06)*G   # N.mm left after trimming (H) or from a wall out of plumb by 0.06 rad (V)
            F=(2*tb+un*.64)/D_+.004; s+=4*th*2*tb+mu*F*path
        slats=s/2/pi/.95; need=slats+6*tc+2*(2*tf*GOV+2*tf)*1.15+4*tf/6+2*tf
        av=(W*G*R0-sp)*eta/RATIO; S=av-need; T=2*pi*K/(S/1e3) if S>0 else float('inf')
        out[v,nm]=(need,av,av/need,T,turns*T/3600); print('  %-9s need %.2f (slats %.2f) of %.1f N.mm at the camshaft: %.1f times; one wave %.0f s; %.1f h a winding'%(nm,need,slats,av,av/need,T,turns*T/3600))
    print('  turns a winding %.0f, fall per wave %.2f mm, drum turns %.1f'%(turns,2*pi*R0/36,TR_[v]/2/pi/R0))
