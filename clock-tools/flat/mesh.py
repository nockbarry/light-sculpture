import json,base64,numpy as np
def load(fn):
    d=json.load(open(fn)); S={}
    def dec(s,t): return np.frombuffer(base64.b64decode(s),t)
    for k,s in d['shapes'].items():
        P=dec(s['positions'],'<f4').reshape(-1,3); n=len(dec(s['indices'],'<u4'))
        S[k]=(P,dec(s['normals'],'<f4').reshape(-1,3),dec(s['indices'],'<u4').reshape(-1,3),s['faces'])
    B=[]
    for b in d['bodies']: B.append(dict(name=b['id'].split('#')[1],file=b['file'][:-5],M=np.array(b['matrix'],float).reshape(4,4).T,S=S[b['shape']],color=b['color'],grams=b['grams']))
    return B,d
