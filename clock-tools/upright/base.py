# Aurora tilt family. Module axes: u along the row of slats, v across it (camshaft at +v), z out of the wall. mm, N, kg.
import math, numpy as np
pi=math.pi; rad=math.radians; G=9.81
N=26; P=39.2; SW=35.; ST=1.; L=N*P; SCL=L/2.1       # slats, pitch, width, sheet, overall
us=[(i-(N-1)/2)*P for i in range(N)]
def edge(u):                                          # Aurora's outline, as in src/machines.js, without the long rays
    x=u/(L/2); T=math.sqrt(max(0,1-min(1,abs(x))**2.4)); b=lambda c,w:math.exp(-((x-c)/w)**2)
    return (-.255-T*(.07+.425*(b(.32,.38)+.45*.34*b(-.55,.2))))*SCL,(.255+T*(.08+.32*(b(-.42,.36)+.45*.28*b(.42,.2))))*SCL
STEP=20.                                              # degrees of cam between neighbours
Z0=62.; D_=15.; TR=11.8; BETA=25.; ZC=Z0-D_-TR; CB=4.8; CF=CB+3.2   # pivot depth, lever, ball radius on cam, cam lean, camshaft depth, axis to sheet back/front
def tilt(phi):                                        # ball centre stays on the leaning plane
    k=math.tan(rad(BETA))*math.cos(phi); t=0.
    for _ in range(40): t=math.asin(max(-1,min(1,k*(D_+TR-D_*math.cos(t))/D_)))
    return t
AMP=math.degrees(tilt(0))
if __name__=='__main__':
    print('tilt +-%.2f deg, camshaft z %.1f, front reach %.1f'%(AMP,ZC,Z0+CF*math.cos(rad(AMP))+SW/2*math.sin(rad(AMP))))
    for u in us: a=edge(u); print('%6.0f %6.0f %6.0f  %4.0f'%(u,*a,a[1]-a[0]),end=' |')
    print(); Ls=np.array([edge(u)[1]-edge(u)[0] for u in us])/1e3; ms=Ls*SW/1e3*3.8; print('slat kg %.3f..%.3f total %.2f'%(ms.min(),ms.max(),ms.sum()))
    # torque need at the camshaft, N.mm
    th=rad(AMP); path=2*pi*TR/math.cos(rad(BETA))*.95
    def need(tb,mu,imb,tc,tf,vert,g3=6.):
        s=0; pk=0
        for m in ms:
            Tm=2*tb+0.; F=(2*tb+ (imb*.64 if vert else 0))/D_+.004        # mean ball force
            s+=4*th*2*tb+mu*F*path
        col=s/2/pi; shaft=4*tc; train=2*(2*tf*g3+2*tf)+2*tf
        return col,shaft,train
    for name,W,trav,vert in(('H',4.5,740,True),('V',4.5,1060,False)):
      for rd in(15,):
        for R in(36.,):
          turns=trav/(2*pi*rd)*R
          for nm,tb,mu,imb,tc,tf,eta in(('good',.03,.12,.15,.06,.03,.92),('expected',.06,.18,.3,.12,.06,.87),('worst',.18,.28,.8,.3,.12,.78),('greased',.5,.28,.8,.8,.4,.78)):
            c,s,t=need(tb,mu,imb,tc,tf,vert); n=c/.93+s+t; av=(W*G*rd-12)*eta/R
            print(name,nm,'slats %.2f shaft %.2f brake train %.2f need %.2f  avail %.2f  reserve %.2f turns %.0f'%(c,s,t,n,av,av/n,turns),' at 2 min %.1f h, 3 min %.1f'%(turns/30,turns/20))
