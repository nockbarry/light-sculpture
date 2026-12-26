#!/bin/bash
# exact check of the whole machine at one camshaft turn: full.sh v|h WAVE
cd "$(dirname "$0")"; d=$PWD/t/full_$1_$2; mkdir -p $d; cp $1/project/*.part.txt $1/project/manifest.txt $1/project/printer.txt $d/; sed -E "s/^(  param wave = )[-0-9.]+ deg/\1$2 deg/" $1/project/main.asm.txt > $d/main.asm.txt; ./cad.sh $d --check 'no_collisions(sweep: [])' > $d.log 2>&1; echo "$1 $2 $(grep -E '^CHECK|^ERROR main' $d.log | cut -c1-400)"
