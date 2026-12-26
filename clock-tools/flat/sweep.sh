#!/bin/bash
# exact check of the movement alone at one camshaft turn: sweep.sh v|h WAVE
cd "$(dirname "$0")"; d=$PWD/t/$1_$2; SUB=$d python3 asm.py $1 $2 > /dev/null; ./cad.sh $d --check 'no_collisions(sweep: [])' > $d.log 2>&1; echo "$1 $2 $(grep -E '^CHECK|^ERROR main' $d.log | cut -c1-300)"
