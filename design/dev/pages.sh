#!/bin/bash
# pages.sh <w> <h> <dpr> <query> <px> <list1> [list2] [list3] [list4]   runs up to four browsers at once
w=$1; h=$2; d=$3; q=$4; px=$5; shift 5; i=0; for l in "$@"; do i=$((i+1)); node pshot.js $w $h "$l" $d "$q" $px > out/pp$i.log 2>&1 & done; wait; for k in $(seq 1 $i); do grep -v "^ready\|^done" out/pp$k.log | sort | uniq -c | head -20; done; exit 0
