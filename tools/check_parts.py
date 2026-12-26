#!/usr/bin/env python3
"""Independent check of parts/: STL shells closed, positive volume, fits a 220 mm bed."""
import glob, struct, collections, numpy as np, os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); bad = 0; tot = collections.Counter()
for f in sorted(glob.glob('parts/*/*.stl')):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[80:84])[0]; a = np.frombuffer(b[84:], dtype=np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')]), count=n); v = a['v'].astype(float)
    k = np.round(v*1000).astype(int); E = collections.Counter()
    for t in k.tolist():
        t = [tuple(p) for p in t]
        if len(set(t)) < 3: continue
        for i in range(3): E[(t[i], t[(i+1) % 3])] += 1
    op = sum(1 for (p, q), c in E.items() if E.get((q, p), 0) != c); vol = np.einsum('ij,ij->i', v[:, 0], np.cross(v[:, 1], v[:, 2])).sum()/6000; s = v.reshape(-1, 3).max(0)-v.reshape(-1, 3).min(0); q = int(f.rsplit('-x', 1)[1][:-4]); tot[f.split('/')[1]] += vol*q
    ok = op == 0 and vol > 0 and sorted(s)[-1] <= 220; bad += not ok; print('ok ' if ok else 'BAD', f, 'mm', s.round(1).tolist(), f'{vol:.1f} cm3', '' if ok else f'open={op}')
print({k: f'{v*1.24*.45/1000:.2f} kg PLA at ~45% fill' for k, v in tot.items()}, 'bad:', bad)
