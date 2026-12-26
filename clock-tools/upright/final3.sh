#!/bin/bash
# eight exact whole-machine checks: wound, let down, six random
cd "$(dirname "$0")"; W=$(python3 -c "
import random; random.seed(11); print(0,int(105047.3284),*[round(random.uniform(400,104600),1) for _ in range(6)])")
echo $W; printf '%s\n' $W | xargs -P2 -n1 ./full.sh v
