import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptSimplifier as MS} from 'meshoptimizer';import fs from 'fs';import * as THREE from 'three';import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
await MS.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const chunks=[];let off=0;const head={};
function put(arr){const b=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength);const pad=(4-off%4)%4;if(pad){chunks.push(Buffer.alloc(pad));off+=pad}const o=off;chunks.push(b);off+=b.length;return [o,arr.length,arr.constructor.name]}
const V=new THREE.Vector3(),N=new THREE.Vector3(),M=new THREE.Matrix4(),NM=new THREE.Matrix3();
function prims(d,cb){for(const n of d.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;M.fromArray(n.getWorldMatrix());NM.getNormalMatrix(M);
 for(const p of m.listPrimitives()){const P=p.getAttribute('POSITION'),Q=p.getAttribute('NORMAL'),U=p.getAttribute('TEXCOORD_0'),I=p.getIndices();const c=P.getCount();
  const pos=new Float32Array(c*3),nor=new Float32Array(c*3),uv=new Float32Array(c*2);
  for(let i=0;i<c;i++){V.fromArray(P.getElement(i,[])).applyMatrix4(M).toArray(pos,i*3);N.fromArray(Q.getElement(i,[])).applyMatrix3(NM).normalize().toArray(nor,i*3);if(U)uv.set(U.getElement(i,[]),i*2)}
  cb(n.getName()||n.getParentNode()?.getName(),p.getMaterial(),{pos,nor,uv,idx:I?Uint32Array.from(I.getArray()):Uint32Array.from({length:c},(_,i)=>i)},n)}}}
function simp(g,ratio,err=0.02){if(ratio>=1)return g;// weld by position for topology, keep attrs
 const map=new Map(),rem=new Uint32Array(g.pos.length/3);const wp=[],wn=[],wu=[];
 for(let i=0;i<rem.length;i++){const k=[0,1,2].map(j=>Math.round(g.pos[i*3+j]*5000)).join()+'|'+[0,1,2].map(j=>Math.round(g.nor[i*3+j]*4)).join();let r=map.get(k);if(r===undefined){r=wp.length/3;map.set(k,r);wp.push(...g.pos.subarray(i*3,i*3+3));wn.push(...g.nor.subarray(i*3,i*3+3));wu.push(g.uv[i*2],g.uv[i*2+1])}rem[i]=r}
 const pos=Float32Array.from(wp),idx=g.idx.map(i=>rem[i]);
 const [ix]=MS.simplify(idx,pos,3,Math.max(12,Math.floor(idx.length*ratio/3)*3),err,[]);return {pos,nor:Float32Array.from(wn),uv:Float32Array.from(wu),idx:ix}}
function join(list){let pos=[],nor=[],uv=[],idx=[],ex=[];let b=0;for(const g of list){const used=new Map();for(const i of g.idx){let r=used.get(i);if(r===undefined){r=b++;used.set(i,r);pos.push(g.pos[i*3],g.pos[i*3+1],g.pos[i*3+2]);nor.push(g.nor[i*3],g.nor[i*3+1],g.nor[i*3+2]);uv.push(g.uv[i*2],g.uv[i*2+1]);ex.push(g.ex)}idx.push(r)}}return{pos,nor,uv,idx,ex}}
const S=6000;const q16=a=>Int16Array.from(a,x=>Math.round(x*S)),q8=a=>Int8Array.from(a,x=>Math.round(Math.max(-1,Math.min(1,x))*127));
const ix=(i,n)=>n<65536?put(Uint16Array.from(i)):put(Uint32Array.from(i));
// ---------- player
{const d=await io.read('../dl/m/CarConcept.glb');const P={paint:[],dark:[],glass:[],misc:[],cock:[],steer:[],wheel:[]};const SC=[0,.65,.93];
 const col={'Headlight':[1,1,1,3],'Brakelight':[1,.05,.12,4],'Signallight':[1,.35,.05,5],'Rim2':[.75,.75,.8,1],'Rim1':[.05,.05,.06,1],'Brake':[.9,.05,.3,2],'Disc':[.35,.35,.38,1],'Tireside':[.02,.02,.022,0],'Tiretread':[.015,.015,.017,0],'Hardware':[.3,.3,.3,1],'Interior 3 Carmine':[.25,.02,.12,0],'Mirror':[.5,.5,.6,1],'Dashboard':[.2,.8,1,6]};
 const skip=/Wipers|Engine$|Pedal|HoodInterior|HoodUnder|DoorR0|DoorL0|SteeringH|SteeringW|SteeringE|SteeringB|SteeringC|License|SeatsFrame|InteriorCage|Floor|Axles|InteriorMid|HandleL?01|DoorRHandle01/;
 let wc=null;const box=new THREE.Box3();
 prims(d,(name,mt,g,node)=>{for(let i=0;i<g.pos.length;i+=3)box.expandByPoint(V.fromArray(g.pos,i))});
 console.log('concept box',box.min.toArray(),box.max.toArray());const wheels={};
 prims(d,(name,mt,g,node)=>{let par=node,w=null;while(par){const m=/^(Wheel(Front|Rear)[LR])/.exec(par.getName());if(m){w=m[1];break}par=par.getParentNode()}
  const mn=mt?.getName()||'';
  if(w){(wheels[w]??=[]).push({mn,name,g});return}
  if(/^InteriorSteering(Wheel|Emblem|Handle)/.test(name)){const c=/Wheel01|Handle/.test(name)?[.3,.06,.55,0]:/Emblem/.test(name)?[1,.2,.8,6]:[.05,.045,.07,0];for(let i=0;i<g.pos.length;i++)g.pos[i]-=SC[i%3];g.ex=c;P.steer.push(Object.assign(simp(g,.9,.002),{ex:c}));return}
  if(/^Interior(Dash|Steering|Mid|Pillar|DoorL|DoorR)|WindshieldGasket|DoorHandle/.test(name)){const c=/DashSides|Door[LR]0[345]/.test(name)?[.13,.05,.24,0]:/SteeringDash$/.test(name)?[.02,.02,.03,7]:/Door[LR]06/.test(name)?[.4,.4,.45,1]:[.045,.04,.065,0];P.cock.push(Object.assign(simp(g,.6,.003),{ex:c}));return}
  if(skip.test(name))return;
  const c=col[mn]||[.02,.02,.025,0];g.ex=c;
  if(/Paint 1/.test(mn))P.paint.push(simp(g,.35,.004));else if(/Paint 2/.test(mn))P.dark.push(simp(g,.3,.004));else if(mn=='Glass')P.glass.push(simp(g,.35,.004));else P.misc.push(Object.assign(simp(g,c[3]>2?1:.3,.01),{ex:c}))});
 const wb={};for(const k in wheels){const b=new THREE.Box3();for(const o of wheels[k])for(let i=0;i<o.g.pos.length;i+=3)b.expandByPoint(V.fromArray(o.g.pos,i));wb[k]=b.getCenter(new THREE.Vector3()).toArray().concat(b.getSize(new THREE.Vector3()).toArray())}
 console.log(wb);const key=Object.keys(wheels).find(k=>/FrontL/.test(k));
 for(const o of wheels[key]){const c=wb[key];for(let i=0;i<o.g.pos.length;i+=3)for(let j=0;j<3;j++)o.g.pos[i+j]-=c[j];P.wheel.push(Object.assign(simp(o.g,o.mn=='Rim1'?.22:o.mn=='Rim2'?.4:o.mn=='Brake'?.1:.6,.02),{ex:col[o.mn]||[.02,.02,.02,0]}))}
 head.player={wheels:wb,steer:SC,parts:{}};
 for(const k in P){for(const g of P[k])g.ex??=[1,1,1,0];const j=join(P[k]);const n=j.pos.length/3;console.log('player',k,j.idx.length/3,n);head.player.parts[k]={pos:put(q16(j.pos)),nor:put(q8(j.nor)),col:put(Uint8Array.from(j.ex.flatMap(e=>[e[0]*255,e[1]*255,e[2]*255,e[3]]))),idx:ix(j.idx,n)}}}
head.scale=S;const bin=Buffer.concat(chunks);console.log('bin',bin.length);
fs.writeFileSync('/home/user/neon-rush/assets/models.js','// Packed game models. Player car: "Car Concept" (c) Khronos / Eric Chadwick, CC BY 4.0.\nwindow.NEON_MODELS='+JSON.stringify({head,bin:bin.toString('base64')})+';\n');
