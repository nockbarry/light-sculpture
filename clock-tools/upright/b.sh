#!/bin/bash
# build one version: b.sh v|h [view]
cd "$(dirname "$0")"; python3 asm.py $1 $3 && ./cad.sh $PWD/$1/project --picture $PWD/$1/look.png --view ${2:-front,iso} > $1/b.log 2>&1; grep -E 'ERROR|OVERLAP' $1/b.log | cut -c1-260 | head -40
