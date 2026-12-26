# colour-coded close-up of the machine: closeup.py OUT hide-regex cx cz span azimuth elevation
import sys,os,re; sys.path.insert(0,'pylib')
import numpy as np, mitsuba as mi, colorsys; from mesh import load
mi.set_variant('scalar_rgb'); T=mi.ScalarTransform4f
out,hide,cx,cz,span,az,el=sys.argv[1],re.compile(sys.argv[2]),*map(float,sys.argv[3:8]); B,_=load('v/built.json'); files=sorted({b['file'] for b in B}); sc={'type':'scene','integrator':{'type':'path','max_depth':4}}; tmp=[]
G={}
for b in B:
    if hide.fullmatch(b['file']) or hide.fullmatch(b['name']): continue
    P,N,F,_f=b['S']; P=P@b['M'][:3,:3].T+b['M'][:3,3]
    if abs(P[:,0].mean()-cx)>span*3 and np.ptp(P[:,0])<800: continue
    G.setdefault(b['file'],[]).append(P[F].reshape(-1,3))
pal=lambda n:colorsys.hsv_to_rgb((files.index(n)*.381966)%1,.55,.8)
for n,L in G.items():
    P=np.concatenate(L).astype('<f4'); fn=f't/c_{n}{os.getpid()}.ply'; tmp.append(fn); q=np.empty(len(P)//3,dtype=[('n','u1'),('i','<i4',3)]); q['n']=3; q['i']=np.arange(len(P)).reshape(-1,3)
    open(fn,'wb').write(('ply\nformat binary_little_endian 1.0\nelement vertex %d\nproperty float x\nproperty float y\nproperty float z\nelement face %d\nproperty list uchar int vertex_indices\nend_header\n'%(len(P),len(q))).encode()+P.tobytes()+q.tobytes())
    sc['m'+n]={'type':'ply','filename':fn,'face_normals':True,'bsdf':{'type':'twosided','bsdf':{'type':'diffuse','reflectance':{'type':'rgb','value':list(pal(n))}}}}
sc['e']={'type':'constant','radiance':.7}; sc['s']={'type':'directional','direction':[.4,.8,-.6],'irradiance':1.2}
a,e=np.radians(az),np.radians(el); d=np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)]); t=np.array([cx,-30,cz]); o=t+d*3000
sc['cam']={'type':'perspective','fov':2*np.degrees(np.arctan(span/2/3000)),'to_world':T().look_at(origin=list(o),target=list(t),up=[0,0,1]),'film':{'type':'hdrfilm','width':1300,'height':1000,'rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':24}}
mi.util.write_bitmap(out,mi.render(mi.load_dict(sc))); [os.remove(x) for x in tmp]; print({n:tuple(round(c,1) for c in pal(n)) for n in G})
