import fs from 'fs';import * as THREE from 'three';const D=JSON.parse(fs.readFileSync('../build/edges.json'));
const eye=new THREE.Vector3(0,.9847,.36);const rc=(px,py)=>new THREE.Vector3(-(px-802)/741.4,-(py-448)/741.4,1).normalize();
const names=['InteriorDashSides:Interior 3 Carmine','InteriorDashMid:Interior 1','InteriorDoorL01:Interior 1','InteriorDoorL02:Interior 1','InteriorDoorL03:Interior 3 Carmine','InteriorMid:Panel Sides','InteriorSteeringBase','InteriorCage','BodyWindshieldGasket'];
const v=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3();
for(const py of [520,545,570,600,640,680,720,760,800,850,895]){const r=[];for(const px of [20,100,180,260,340,420,500,560,620,680,740,800]){const ray=new THREE.Ray(eye,rc(px,py));let best=9,bn='-',P=null;for(const n of names){const m=D[n];for(const t of m.tris){A.fromArray(m.pos[t[0]]);B.fromArray(m.pos[t[1]]);C.fromArray(m.pos[t[2]]);if(ray.intersectTriangle(A,B,C,false,v)){const d=v.distanceTo(eye);if(d<best){best=d;bn=n;P=v.clone()}}}}
  r.push(P?`${bn.replace(/Interior|:.*|Body/g,'').slice(0,5)}(${P.x.toFixed(2)},${P.y.toFixed(2)},${P.z.toFixed(2)})`:'-')}console.log(py,r.join(' '))}
