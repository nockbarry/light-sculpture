# Rigid-body contact test: the cams alone push the slats' balls. No joint is told to follow another. MuJoCo, units m kg s; torques are given in uN.m (N.mm x 1000)
import sys; sys.path.insert(0,'pylib')
import mujoco, numpy as np; from base import *
VC=84.; HW=2.97/math.cos(rad(BETA)); TB=math.tan(rad(BETA)); CR=14.; CH=10.6; RBALL=2.9
def model(n,mu,tq,pivot,shaft,wave_s,avail,err=0.,seed=0):
    R=np.random.default_rng(seed); X=[]; A=[]; th=np.arange(0,360,7.5)*pi/180; body=[]; geoms=[]
    for i in range(n):
        ps=rad(20*i+R.normal(0,2*err)); u=us[i]; ex=np.array([0,math.sin(-ps)*1.,math.cos(ps)]); ex=np.array([0,-math.sin(ps),math.cos(ps)]); ey=np.cross([1,0,0],ex); du=R.normal(0,.15*err)
        for s,h in((1,'a'),(-1,'b')):
            U=np.array([1.,0,0]); cb,sb=math.cos(rad(BETA)),math.sin(rad(BETA)); n_=cb*U-sb*ex; xa=cb*ex+sb*U; o=((du-s*HW)*U-s*3*n_+np.array([u,0,0]))/1e3; fm=lambda v:' '.join('%.7f'%q for q in v)
            geoms.append(f'<geom type="box" size=".015 .015 .003" pos="{fm(o)}" xyaxes="{fm(xa)} {fm(ey)}" contype="1" conaffinity="2" friction="{mu} 0 0"/>')
        m=.04+.0014*i if i<17 else .06; I=m*150e-6
        body.append(f'<body name="s{i}" pos="{u/1e3} 0 {Z0/1e3}"><inertial pos="0 0 0" mass="{m}" diaginertia="{I} {I} {I}"/><joint name="t{i}" type="hinge" axis="0 -1 0" frictionloss="{pivot/1e6}"/><geom type="sphere" size="{RBALL/1e3}" pos="0 {VC/1e3} {-D_/1e3}" contype="2" conaffinity="1" friction="{mu} 0 0"/></body>')
    K=(avail-tq)/1e6/(2*pi/wave_s)
    xml=f'''<mujoco><compiler angle="radian" inertiafromgeom="false"/><option timestep="0.0002" gravity="0 -9.81 0" integrator="implicitfast" solver="PGS" iterations="200" tolerance="1e-12" cone="elliptic" impratio="10"/><size memory="64M"/>
<default><geom condim="3" solref="0.002 1" solimp="0.95 0.99 0.00002"/></default><worldbody><body name="shaft" pos="0 {VC/1e3} {ZC/1e3}"><inertial pos="0 0 0" mass=".6" diaginertia="6e-5 6e-5 6e-5"/><joint name="cam" type="hinge" axis="1 0 0" frictionloss="{shaft/1e6}" damping="{K}"/>{''.join(geoms)}</body>{''.join(body)}</worldbody></mujoco>'''
    return mujoco.MjModel.from_xml_string(xml)
def run(n,secs,mu=.18,pivot=120.,shaft=2700.,avail=19800.,wave_s=8.,err=0.,seed=0,say=True,start=0.):
    m=model(n,mu,4770.,pivot,shaft,wave_s,avail,err,seed); d=mujoco.MjData(m); q=lambda nm:m.jnt_qposadr[mujoco.mj_name2id(m,mujoco.mjtObj.mjOBJ_JOINT,nm)]
    c=q('cam'); d.qpos[c]=start; J=[q(f't{i}') for i in range(n)]; TH=lambda w:np.array([tilt(w+rad(20*i)) for i in range(n)]); d.qpos[J]=TH(start); d.qfrc_applied[m.jnt_dofadr[0] if 0 else c]=avail/1e6
    N=int(secs/.0002); E=[]; W=[]; hi=np.full(n,-9.); lo=np.full(n,9.)
    for k in range(N):
        mujoco.mj_step(m,d)
        if k%250==0: t=d.qpos[J]; E.append(np.degrees(np.abs(t-TH(d.qpos[c])))); W.append(math.degrees(d.qpos[c]-start)); hi=np.maximum(hi,t); lo=np.minimum(lo,t)
    E=np.array(E); W=np.array(W); 
    if say: print(f'{n} slats, friction {mu}, drive {avail/1e3:.1f} N.mm: camshaft turned {W[-1]:.0f} deg in {secs:.0f} s; every slat swung {np.degrees(lo.max()):.1f} to {np.degrees(hi.min()):.1f} deg or more; off the drawn motion by at most {E.max():.2f} deg, mean {E.mean():.2f}',flush=True)
    return W,E
def least(n,**k):                                    # smallest steady torque that still carries the shaft through a whole turn
    lo,hi=2000.,16000.
    for _ in range(7):
        mid=(lo+hi)/2; m=model(n,k.get('mu',.18),0,k.get('pivot',120.),k.get('shaft',2700.),8.,800.); d=mujoco.MjData(m); d.qpos[1:]=[tilt(rad(20*i)) for i in range(n)]; d.qfrc_applied[0]=mid/1e6
        for s in range(int(16/.0002)):
            mujoco.mj_step(m,d)
            if s%5000==4999:
                if d.qpos[0]>2*pi: break
                if abs(d.qvel[0])<1e-3: break
        if d.qpos[0]>.9*2*pi: hi=mid
        else: lo=mid
    return hi/1e3
if __name__=='__main__':
    a=sys.argv[1]
    if a=='3': run(3,14)
    if a=='26': run(26,10)
    if a=='26e': run(26,10,err=1.,seed=4)
    if a=='26w': run(26,10,mu=.28,pivot=360.,shaft=6100.,avail=17600.)
    if a=='least': print('least torque that carries all 26 slats round: %.2f N.mm, of which shaft and gears 2.70'%least(26))
