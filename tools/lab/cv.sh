# cv.sh name views-json cols width [WxH]
cd /tmp/claude-0/s/843709763535/scratchpad/lab; O=../build/out; rm -f $O/$1-*.png; timeout 110 node v2.cjs $O/$1 ${5:-1280x720} city "$2" ; cd ../npm; node grid.mjs $O/$1.jpg $3 $4 $O/$1-*.png
