import sys,os; sys.path.insert(0,'pylib')
import numpy as np, mitsuba as mi; from mesh import load
mi.set_variant('scalar_rgb'); T=mi.ScalarTransform4f
ver,view,out,w,h,spp=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6])
HIDE=os.environ.get('HIDE','').split(); B,_=load(f'{ver}/built.json'); G={}
def add(m,P,N,F): G.setdefault(m,[[],[],[],0]); g=G[m]; g[0].append(P); g[1].append(N); g[2].append(F+g[3]); g[3]+=len(P)
for b in B:
    P,N,F,fc=b['S']; M=b['M']; P=(P@M[:3,:3].T+M[:3,3])/1000; N=N@M[:3,:3].T
    if b['file'] in HIDE: continue
    if b['file']=='mirror':
        for f in fc:
            n=f.get('normal',[0,0,0]); t=F[f['first']:f['first']+f['count']]; add('mirror' if n[2]>.9 else 'edge',P,N,t)
    elif b['file']!='tape': add({'weight':'brass','cord':'cord','leader':'cord','ball_stud':'steel','shackle':'steel','slat_tip':'gold','slat_stub':'gold','disc':'steel'}.get(b['file'],'black') if not HIDE or b['file'] not in HIDE else 'skip',P,N,F)
G.pop('skip',None); [G.pop(k,None) for k in os.environ.get('DROP','').split()]
BS={'mirror':{'type':'roughconductor','material':'Ag','alpha':.012,'distribution':'ggx'},'gold':{'type':'twosided','bsdf':{'type':'roughplastic','diffuse_reflectance':{'type':'rgb','value':[.62,.36,.09]},'alpha':.25}},
 'edge':{'type':'twosided','bsdf':{'type':'roughconductor','material':'Al','alpha':.25}},'brass':{'type':'roughconductor','eta':{'type':'rgb','value':[.444,.527,1.094]},'k':{'type':'rgb','value':[3.695,2.765,1.829]},'alpha':.05},
 'cord':{'type':'twosided','bsdf':{'type':'diffuse','reflectance':{'type':'rgb','value':.03}}},'steel':{'type':'twosided','bsdf':{'type':'roughconductor','material':'Cr','alpha':.3}},'black':{'type':'twosided','bsdf':{'type':'roughplastic','diffuse_reflectance':{'type':'rgb','value':[.012,.012,.014]},'alpha':.4}}}
sc={'type':'scene','integrator':{'type':'path','max_depth':9}}
for m,(P,N,F,_) in G.items():
    P=np.concatenate(P); N=np.concatenate(N); F=np.concatenate(F); fn=f'{ver}/r_{m}{os.getpid()}.ply'
    v=np.hstack([P,N]).astype('<f4'); q=np.empty(len(F),dtype=[('n','u1'),('i','<i4',3)]); q['n']=3; q['i']=F
    open(fn,'wb').write(('ply\nformat binary_little_endian 1.0\nelement vertex %d\n'%len(v)+''.join(f'property float {c}\n' for c in('x','y','z','nx','ny','nz'))+'element face %d\nproperty list uchar int vertex_indices\nend_header\n'%len(F)).encode()+v.tobytes()+q.tobytes())
    sc['m_'+m]={'type':'ply','filename':fn,'face_normals':m in('mirror','gold','edge','black'),'bsdf':BS[m]}
rgb=lambda *v:{'type':'rgb','value':list(v)}
def quad(n,o,u,v,b=None,e=None):       # centre, half vectors
    o,u,v=map(np.array,(o,u,v)); nn=np.cross(u,v); nn=nn/np.linalg.norm(nn); M=np.eye(4); M[:3,0]=u; M[:3,1]=v; M[:3,2]=nn; M[:3,3]=o
    s={'type':'rectangle','to_world':T(M)}; s['bsdf']={'type':'twosided','bsdf':{'type':'diffuse','reflectance':b}} if b else {'type':'diffuse','reflectance':rgb(0,0,0)}
    if e: s['emitter']={'type':'area','radiance':e}
    sc[n]=s
WALL=rgb(.66,.655,.645); RX,RY,RZ=4.2,6.5,3.6
quad('wall',(0,0,RZ/2),(RX,0,0),(0,0,RZ/2),WALL); quad('back',(0,-RY,RZ/2),(RX,0,0),(0,0,RZ/2),rgb(.10,.125,.17)); quad('floor',(0,-RY/2,0),(RX,0,0),(0,RY/2,0),rgb(.26,.185,.125)); quad('ceil',(0,-RY/2,RZ),(RX,0,0),(0,RY/2,0),rgb(.55,.55,.55))
quad('left',(-RX,-RY/2,RZ/2),(0,RY/2,0),(0,0,RZ/2),rgb(.34,.38,.45)); quad('right',(RX,-RY/2,RZ/2),(0,RY/2,0),(0,0,RZ/2),rgb(.45,.34,.25))
sc['skirt']={'type':'cube','to_world':T().translate([0,-.006,.05]).scale([RX,.006,.05]),'bsdf':{'type':'diffuse','reflectance':rgb(.7,.7,.69)}}
quad('window',(-RX+.01,-3.0,1.9),(0,1.0,0),(0,0,1.25),None,rgb(5.2,6.4,8.2))       # cool daylight, left
quad('sky',(.4,-2.2,RZ-.01),(1.7,0,0),(0,-.5,0),None,rgb(6.5,6.6,6.6))             # skylight
quad('lamp',(RX-.01,-3.4,1.9),(0,.0,.75),(0,.35,0),None,rgb(9,5.4,2.6))               # warm, right
cz={'v':1.27,'h':1.16}[ver]
fv={'v':20.5,'h':24.5}[ver]
V={'front':((0,-5.6,1.45),(0 if ver=='v' else .0,0,cz),fv),'quarter':((3.0,-4.25,1.5),(.03,0,cz),fv+.5),'works':((-.15,-1.9,1.75),(-.12,0,1.55),34),'side':((3,-2,1.6),(0,0,cz),27),'close':((1.0,-1.35,1.75),(.05,0,1.62),34)}[view]
sc['cam']={'type':'perspective','fov':V[2],'fov_axis':'larger','to_world':T().look_at(origin=list(V[0]),target=list(V[1]),up=[0,0,1]),'film':{'type':'hdrfilm','width':w,'height':h,'rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':spp}}
im=np.array(mi.render(mi.load_dict(sc)))[...,:3]
for m in G: os.remove(f'{ver}/r_{m}{os.getpid()}.ply')
np.save(out+'.npy',im)
import subprocess; subprocess.run([sys.executable,'tone.py',out]+sys.argv[7:8])
