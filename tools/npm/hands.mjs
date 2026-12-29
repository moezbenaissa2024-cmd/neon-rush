import fs from 'fs';import {packer} from './packm.mjs';import {execFileSync} from 'child_process';const B='../build/',o=JSON.parse(fs.readFileSync(B+'hand-f.json'));
const P=packer(),f=a=>Float32Array.from(a);const m=P.mesh({pos:f(o.pos),nor:f(o.nor),uv:f(o.uv),idx:Uint32Array.from(o.idx)},[0,0,1,1]);const tap=Int16Array.from(o.tap,(x,i)=>Math.round((x-o.pos[i])*m.k));m.tap=P.put(tap);
execFileSync('python3',['-I','-c',`
from PIL import Image
Image.open('../dl/hands/v/vr_glove_color_red.jpg').convert('RGB').save('${B}ptex/glove.webp',quality=90,method=6)
Image.open('../dl/hands/v/vr_glove_normal.png').convert('RGB').save('${B}ptex/gloven.webp',quality=90,method=6)`]);
const sl=JSON.parse(fs.readFileSync(B+'sleeve-4-0.5-0.5-0.12.json')),sk=100000;const sleeve={nu:sl.nu,nv:sl.nv,sl:sl.sl,k:sk,pos:P.put(Int16Array.from(sl.pos,x=>Math.round(x*sk))),v:sl.v};
const lic=fs.readFileSync('../dl/hands/v/LICENSE','utf8').trim();const uri=n=>'data:image/webp;base64,'+fs.readFileSync(B+'ptex/'+n+'.webp').toString('base64');
fs.writeFileSync('/home/user/neon-rush/assets/hands.js','/* Racing gloves: glove model from the SteamVR Unity Plugin, posed on the steering wheel for this game.\n\n'+lic+'\n*/\nwindow.NEON_HANDS='+JSON.stringify({mesh:m,sleeve,wrist:o.wrist,dir:o.dir,N:o.N,L:o.L,skin:uri('glove'),norm:uri('gloven'),bin:P.bin().toString('base64')})+';\n');
console.log('tris',o.idx.length/3,'verts',o.pos.length/3,'uv',Math.min(...o.uv),Math.max(...o.uv),'wrist',o.wrist,'dir',o.dir,'size',fs.statSync('/home/user/neon-rush/assets/hands.js').size);
