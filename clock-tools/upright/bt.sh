#!/bin/bash
cd "$(dirname "$0")"; python3 tabs3.py; timeout 175 ./cad.sh $PWD/v/project --try $PWD/v/$1.png --tab $1 "${@:2}" > v/$1.log 2>&1; grep -E '^(ERROR|WARNING)' v/$1.log | grep -v "safety check\|Still open\|design.mesh" | cut -c1-1600 | head -20
