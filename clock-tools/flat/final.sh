#!/bin/bash
cd "$(dirname "$0")"; python3 - <<'P' > jobs.txt
import random; random.seed(4)
for k in range(8):
    for v,n in(('v',361),('h',263)): print(v, round(360*([0,n-1]+[random.randrange(1,n-1) for _ in range(6)])[k]+2.5*k+.6*(k>0),2))
P
xargs -P2 -L1 ./full.sh < jobs.txt > final.txt
