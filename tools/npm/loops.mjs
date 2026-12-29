import fs from 'fs';const D=JSON.parse(fs.readFileSync('../build/edges.json'));
for(const n of ['InteriorDashSides:Interior 3 Carmine','InteriorDashMid:Interior 1']){const m=D[n],adj=new Map();for(const [a,b] of m.bd){(adj.get(a)??adj.set(a,[]).get(a)).push(b);(adj.get(b)??adj.set(b,[]).get(b)).push(a)}
 const seen=new Set();for(const s of adj.keys()){if(seen.has(s))continue;// start at an end if any
  const comp=[];const st=[s];const cs=new Set([s]);while(st.length){const q=st.pop();for(const w of adj.get(q))if(!cs.has(w)){cs.add(w);st.push(w)}}
  let start=[...cs].find(v=>adj.get(v).length===1)??s;let cur=start,prev=-1;const path=[start];seen.add(start);for(;;){const nx=adj.get(cur).find(w=>w!==prev&&!seen.has(w));if(nx===undefined)break;path.push(nx);seen.add(nx);prev=cur;cur=nx}for(const v of cs)seen.add(v);
  console.log(n,'loop',path.length,'of',cs.size,'closed',adj.get(cur).includes(start));console.log(path.map(i=>m.pos[i].map(x=>x.toFixed(3)).join(',')).join(' | '))}}
