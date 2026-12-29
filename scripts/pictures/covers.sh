R=$1; shift; mkdir -p /tmp/lk/cov; N=0
while read n t; do [ -z "$n" ] && continue; ( timeout 280 node scripts/pictures/c.cjs "r=$R&t=$t" /tmp/lk/cov/$n- 1 ) & N=$((N+1)); [ $((N%4)) = 0 ] && wait; done < scripts/pictures/covers.txt; wait
