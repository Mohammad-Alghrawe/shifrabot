#!/bin/sh
# Compare ShifraBot's output with gcc for every test program here (gcc evaluates printf arguments
# right to left, so t6_misc differs on one line — C leaves that order unspecified).
cd "$(dirname "$0")"
for f in *.c; do
  b=${f%.c}
  gcc -w -include shim.h -o /tmp/$b $f && /tmp/$b > /tmp/$b.gcc
  node ../../tools/run-c.js $f | grep -v '^WARN' > /tmp/$b.shifra
  if diff -q /tmp/$b.gcc /tmp/$b.shifra >/dev/null; then echo "PASS $b"; else echo "DIFF $b"; diff /tmp/$b.gcc /tmp/$b.shifra; fi
done
