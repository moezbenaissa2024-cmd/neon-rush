# gs.sh name views cols width [WxH] [dpr]
cd /tmp/claude-0/s/843709763535/scratchpad/lab; O=../build/out; rm -f $O/$1-*.png; timeout 112 node g.cjs $O/$1 ${5:-960x600} "$2" ${6:-1} 2>&1 | cut -c1-700; ls $O/$1-*.png >/dev/null 2>&1 || exit 0; cd ../npm; node grid.mjs $O/$1.jpg $3 $4 $O/$1-*.png
