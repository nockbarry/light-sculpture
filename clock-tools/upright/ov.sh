#!/bin/bash
# exact check of the whole machine: ov.sh WAVE
cd "$(dirname "$0")"; ./full.sh v $1 | cut -c1-200; grep OVERLAP t/full_v_$1.log | grep -v WARN | sed -E 's/_([0-9]+)[abtlu]?\b/_#/g' | sed -E 's/ at \[.*//' | sort | uniq -c | head -40
