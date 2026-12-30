(/tmp/bv/bin/python build.py jacket vest suit > b1.log 2>&1 & /tmp/bv/bin/python build.py works rider tee shirt> b2.log 2>&1; wait); grep -h "Error\|verts" b1.log b2.log | cut -c1-60
