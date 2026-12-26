# Puts every body of the built model at any camshaft turn, by the same formulas as the model's own.
import re,sys,json,numpy as np; from mesh import load
def rot(ax,o,t):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); R=np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K; M=np.eye(4); M[:3,:3]=R; M[:3,3]=np.array(o)-R@np.array(o); return M
class Pose:
    def __init__(s,v):
        s.B,d=load(f'{v}/built.json'); s.J={j['name']:j for j in d['joints']}; T=open(f'{v}/project/main.asm.txt').read()
        s.w0=float(re.search(r'param wave = ([\d.]+)',T)[1]); s.psi=[float(x) for x in re.findall(r'let k\d+ = tan\(25 deg\) \* cos\((?:-)?wave \+ ([\d.]+) deg',T)] if 0 else [ (i*20)%360 for i in range(26)]
        s.sg=-1 if v=='h' else 1; s.ratio={m[0]:float(m[1]) for m in re.findall(r'joint (\w+) = revolute\([^\n]*follows: cam, ratio: (-?[\d.]+)',T)}; s.fall=2*np.pi*18.85/36
        par=dict(re.findall(r'joint \w+_on = fixed\((\w+)\.\w+, (\w+)\.',T)); s.par={b:a for a,b in par.items()} if 0 else {b:a for a,b in re.findall(r'joint \w+ = fixed\((\w+)\.\w+, (\w+)\.',T)}
        for b in s.B:
            n=b['name']
            while n in s.par: n=s.par[n]
            b['root']=n
    def tilt(s,i,w):
        k=np.tan(np.radians(25))*np.cos(np.radians(s.sg*w+s.psi[i])); return np.arcsin(k*26.8/15/np.sqrt(1+k*k))-np.arctan(k)
    def move(s,b,w):
        r=b['root']; dw=np.radians(w-s.w0); J=lambda n,t:rot(s.J[n]['axis'][1],s.J[n]['axis'][0],t)
        m=re.fullmatch(r's(\d+)',r)
        if m: i=int(m[1])-1; return J(f'tilt{i+1}',s.tilt(i,w)-s.tilt(i,s.w0))
        if r=='cam_rod': return J('cam',s.sg*dw)
        if 'turn_'+r in s.ratio: return J('turn_'+r,s.sg*dw*s.ratio['turn_'+r])
        if r in('ratchet_pawl_1','ratchet_pawl_2','catch_pawl_1','catch_pawl_2'): return J('turn_drum',s.sg*dw/36)
        if r=='great_wheel': return J('turn_great',s.sg*dw/36)
        M=np.eye(4)
        if r=='weight': M[2,3]=-(w-s.w0)/360*s.fall
        return M
    def at(s,b,w): return s.move(b,w)@b['M']
if __name__=='__main__':                       # prove the poser against the kernel's own poses
    v=sys.argv[1]; p=Pose(v); from mesh import load as L; q,_=L(sys.argv[2]); w=float(sys.argv[3]); e=max((np.abs(p.at(b,w)-c['M']).max(),b['name']) for b,c in zip(p.B,q) if b['file']!='cord'); print(v,'worst place difference at',w,e)
