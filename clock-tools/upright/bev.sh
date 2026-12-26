#!/bin/bash
# bevel pair alone, one angle
cd "$(dirname "$0")"; d=$PWD/t/bev_$1; mkdir -p $d; cp v/project/bevel_*.part.txt v/project/manifest.txt $d/; python3 - $1 > $d/main.asm.txt <<'P'
import sys,re; w=float(sys.argv[1]); s=open('v/project/main.asm.txt').read()
tw=re.search(r'"bevel_gear.part", twist: (-?[\d.]+) deg',s)[1]; aB=float(re.search(r'joint turn_bevel_gear =.*? at: (-?[\d.]+) deg',s)[1])
print(f'''partdown 3
assembly "b" {{
  frame o = place(origin: [0,0,0], z: [0,0,1], x: [1,0,0])
  frame ax = place(origin: [0,0,26.2 mm], z: [1,0,0], x: [0,0,1])
  use g = part("bevel_gear.part", twist: {tw} deg)
  joint a = revolute(o, g.seat, same_way: true, at: {(aB+w)%360} deg)
  use s = part("bevel_spacer.part")
  joint b = revolute(ax, s.seat, same_way: true, at: {(160+180+w)%360} deg)
}}''')
P
./cad.sh $d --check 'no_collisions(sweep: [])' > $d.log 2>&1; echo "$1 $(grep -E 'OVERLAP|^CHECK|^ERROR' $d.log | cut -c1-110 | tr '\n' '|')"
