// one file per place: shape, light picture, light in the air
import fs from 'fs';import {file,packer} from './packi.mjs';const W='../build/world/';
for(const n of process.argv.slice(3)){const h=JSON.parse(fs.readFileSync(W+n+'.json')),b=fs.readFileSync(W+n+'.bin'),w=fs.readFileSync(W+n+'.webp'),p=packer();h.geo=p.put(b);h.lm=[p.put(w),w.length];file('w_'+n,h,p.c)}
