import subprocess,os,re,sys,shutil
HR=sys.argv[1]; P='t/bev'; os.makedirs(P,exist_ok=True)
def run(pa,bl,off,wv,tag):
    d=f't/bev{tag}'; os.makedirs(d,exist_ok=True)
    for n in('bevel_shaft','bevel_arbor'):
        s=open(f'v/project/{n}.part.txt').read(); s=s.replace('cone: 45 deg, backlash: 0.2 mm',f'cone: 45 deg, pressure_angle: {pa} deg, backlash: {bl*.7} mm').replace('cone: 45 deg, backlash: 0.3 mm',f'cone: 45 deg, pressure_angle: {pa} deg, backlash: {bl} mm'); s=re.sub(r'hub = circle\(r: [\d.]+ mm\)','hub = circle(r: %s mm)'%HR,s); open(f'{d}/{n}.part.txt','w').write(s)
    open(d+'/main.asm.txt','w').write(f'''partdown 3
assembly "b" {{
  frame a = place(origin: [0,0,0], z: [1,0,0], x: [0,0,1])
  frame b = place(origin: [0,0,0], z: [0,0,-1], x: [1,0,0])
  use s = part("bevel_shaft.part")
  use r = part("bevel_arbor.part")
  joint j = revolute(a, s.seat, same_way: true, at: {wv} deg)
  joint k = revolute(b, r.seat, same_way: true, at: {180/14-wv*1+off} deg)
}}
'''); shutil.copy('v/project/manifest.txt',d)
    o=subprocess.run(['./cad.sh',os.path.abspath(d),'--check','no_collisions(sweep: [])'],capture_output=True,text=True).stdout
    return [x[:120] for x in o.split('\n') if x.startswith(('CHECK','ERROR','OVERLAP'))][:2]
from concurrent.futures import ThreadPoolExecutor as T
J=[(20,bl,off,w) for bl,off in((.3,0),(.5,0)) for w in(5,12.857,-5)]
with T(2) as e:
    for j,r in zip(J,e.map(lambda q:run(*q[1],q[0]),enumerate(J))): print(j,r)
