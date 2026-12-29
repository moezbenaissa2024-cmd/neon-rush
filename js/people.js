// People: real recorded movements, walkers who go round their own block and never step into the road, guests in the shops, and the bodies of the players.
import { THREE, V, U, material, clamp, rng, RANGE, asset } from './core.js';
import { stack } from './world.js';
import { nightMat, near, wrap, AX, SZ, NC, NR, CW, CD, AV, ST, SHORE0 } from './city.js';
import { turnTo } from './street.js';
import { Blood } from './blood.js';

export const VS = `uniform sampler2D tBone; uniform vec3 uJaw,uEye;
#ifdef GORE
uniform float uShut;
#endif
 in vec4 aK,aSI,aSW,iP,iA,iC,iE,iW0,iW1,iW2,iW3; out vec3 vB; flat out vec4 vW0,vW1,vW2,vW3; out vec2 vU; out vec3 vN,vP; flat out vec2 vK; flat out vec4 vE; out float vH;
mat4 bone(float f,float b){ int x=int(b+.5)*3,y=int(f+.5); vec4 r0=texelFetch(tBone,ivec2(x,y),0),r1=texelFetch(tBone,ivec2(x+1,y),0),r2=texelFetch(tBone,ivec2(x+2,y),0); return mat4(r0.x,r1.x,r2.x,0.,r0.y,r1.y,r2.y,0.,r0.z,r1.z,r2.z,0.,r0.w,r1.w,r2.w,1.); }
mat4 pose(float f){ mat4 m=bone(f,aSI.x)*aSW.x; if(aSW.y>0.) m+=bone(f,aSI.y)*aSW.y; if(aSW.z>0.) m+=bone(f,aSI.z)*aSW.z; if(aSW.w>0.) m+=bone(f,aSI.w)*aSW.w; return m; }
vec3 nod(vec3 p,vec3 c,float a){ p-=c; float s=sin(a),k=cos(a); return vec3(p.x,p.y*k-p.z*s,p.y*s+p.z*k)+c; }
void main(){ vU=uv*4.095875; vK=aK.xy; vE=iE; mat4 M=pose(iA.x)*(1.-iA.z)+pose(iA.y)*iA.z; vec3 p0=position; vH=p0.y; vB=p0; vW0=iW0; vW1=iW1; vW2=iW2; vW3=iW3;
 // the mouth moves when they talk, and everybody blinks
 if(aK.z>2.) p0=mix(p0,nod(p0,uJaw,iC.w*.20),aK.z/255.); 
#ifdef GORE
 if(aK.w>2.) p0=mix(p0,nod(p0,vec3(p0.x,uEye.yz),.07+.55*uShut),aK.w/255.);
#else
 if(aK.w>2.){ float t=uTime*.27+iC.z*7.; t=fract(t+.13*sin(t*3.)); p0=mix(p0,nod(p0,vec3(p0.x,uEye.yz),.07+.55*smoothstep(0.,.016,t)*smoothstep(.045,.022,t)),aK.w/255.); }
#endif
 vec3 q=(M*vec4(p0,1.)).xyz; if(aK.x>2.5&&aK.x<5.&&iC.x<.5) q=vec3(0.,1.,0.); q*=iA.w; if(iC.y>.5) q.z-=.21; vec3 nn=mat3(M)*normal; if(iC.y<0.){ float tc=cos(iC.y),ts=sin(-iC.y); q=vec3(q.x,q.y*tc+q.z*ts+.11*ts,q.z*tc-q.y*ts); nn=vec3(nn.x,nn.y*tc+nn.z*ts,nn.z*tc-nn.y*ts); } float c=cos(iP.w),s=sin(iP.w); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vN=R*nn; vec3 w=R*q+iP.xyz; vP=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
#ifdef NOHEAD
 float b0=aSW.y>aSW.x?aSI.y:aSI.x; if(position.y>uCut||(b0>7.5&&b0<9.5)||(b0>11.5&&b0<13.5)) gl_Position=vec4(0.,0.,3.,1.);
#endif
}`;
export const FS = `precision highp sampler2DArray; uniform sampler2DArray tCol,tNor; in vec2 vU; in vec3 vN,vP; flat in vec2 vK; flat in vec4 vE; in float vH; in vec3 vB; flat in vec4 vW0,vW1,vW2,vW3;
// blood that soaks into the cloth and runs down
vec2 wet(vec4 w,vec3 n){ if(w.w<.002) return vec2(0.); vec3 d=vB-w.xyz; float hole=smoothstep(.013,.007,length(d.xy)+.6*abs(d.z)*0.); d.y*=d.y<0.?.42+.5*n.y:1.1; float r=length(d)*(1.+.9*(n.x-.5)+.35*(n.z-.5)); return vec2(smoothstep(w.w*1.02,w.w*.90,r),hole*step(length(d),w.w)); }
vec3 room(vec3 n){ return vE.rgb*(.74+.46*n.y+.10*n.x); }
#ifdef GORE
uniform vec4 uGash; uniform float uOpen,uZ;
#endif
void main(){ if(vK.x>2.5&&vK.x<5.){ o_=vec4(tone(vec3(.8,1.,1.5)),1.); return; } vec4 t=texture(tCol,vec3(vU,vK.y)); vec3 N=normalize(vN),E=normalize(cameraPosition-vP),al=t.rgb; bool hair=vK.x>1.5&&vK.x<5.; float ro=.6,al_=1.;
 if(hair){ vec2 d=fwidth(vU)*1024.; float mip=max(0.,log2(max(d.x,d.y))); al_=clamp((t.a*(1.+mip*.22)-.42)/max(fwidth(t.a),.02)+.5,0.,1.); if(al_<.06) discard; if(dot(N,E)<0.) N=-N; }
 else { vec3 h=texture(tNor,vec3(vU,vK.y)).rgb; ro=clamp(h.b,.25,1.); vec2 g=h.rg*2.-1.; vec3 a=dFdx(vP),b=dFdy(vP); vec2 u=dFdx(vU),v=dFdy(vU); vec3 p2=cross(b,N),p1=cross(N,a),T=p2*u.x+p1*v.x,B=p2*u.y+p1*v.y; float m=inversesqrt(max(dot(T,T),dot(B,B))+1e-20); N=normalize(T*m*g.x-B*m*g.y+N*sqrt(max(.05,1.-dot(g,g)))); 
#ifndef GORE
 if(dot(N,E)<.02) N=normalize(N+E*(.02-dot(N,E)));
#endif
 }
 float bl=0.; if(vW0.w+vW1.w+vW2.w+vW3.w>.002){ vec2 s1=vB.xy*vec2(1.,.55); vec3 n1=vec3(vn(s1*34.)*.55+vn(s1*90.)*.45,vn(vec2(vB.x*70.,3.)),vn(vB.zy*60.)); vec2 g=max(max(wet(vW0,n1),wet(vW1,n1)),max(wet(vW2,n1),wet(vW3,n1))); bl=g.x; al=mix(al,al*vec3(.30,.015,.015)+vec3(.105,.0025,.003),bl*.94); al*=1.-.9*g.y; ro=mix(ro,.20,bl*.8); }
 vec3 gN=normalize(vN);
#ifdef GORE
 float ge=9.; if(uOpen>0.&&!hair&&vK.x<5.&&vB.z>uZ){ vec2 g=(vB.xy-uGash.xy)/uGash.zw; float an=atan(g.y,g.x); ge=length(g)*(1.+.13*(vn(vec2(an*3.,5.))-.5)+.10*(vn(vB.xy*70.)-.5))-uOpen; if(ge<0.) discard; }
 float gn=vn(vB.xy*vec2(120.,60.))*.55+vn(vB.xy*260.)*.45; bool in2=!gl_FrontFacing&&!hair&&vK.x<5.; if(in2){ N=-N; gN=-gN; if(abs(vB.x)<.17&&vB.y>.8&&vB.y<1.46){ al=mix(vec3(.20,.012,.012),vec3(.36,.05,.04),gn); ro=.24; bl=1.; } }
 if(vK.x>5.){ float r=vU.x; vec2 w=vB.xz+vB.y; float fib=vn(vec2(atan(w.y,w.x)*9.+r*3.,r*14.))*.5+vn(vB.xz*150.)*.5; al=r<.13?vec3(.42,.12,.09):r<.24?vec3(.74,.62,.47)*(.8+.3*fib):r<.80?mix(vec3(.26,.015,.015),vec3(.46,.055,.045),fib):r<.92?mix(vec3(.70,.46,.20),vec3(.52,.13,.07),fib):vec3(.30,.03,.025); al=mix(al,vec3(.17,.004,.005),smoothstep(.42,.66,vn(vB.xz*46.+vB.y*31.)*.6+fib*.4)*.8); N=gN=normalize(vN+vec3(fib-.5,0.,gn-.5)*.5); if(dot(N,E)<0.){ N=-N; gN=-gN; } ro=.2; bl=1.; }
 else if(ge<.42&&!in2){ float e=ge+.10*(gn-.5); vec3 f=e<.13?mix(vec3(.30,.014,.014),vec3(.44,.05,.04),gn):e<.20?mix(vec3(.66,.40,.17),vec3(.45,.10,.06),gn):vec3(.15,.004,.005); float k=1.-smoothstep(.20,.42,e); al=mix(al,f,k); ro=mix(ro,.2,k); bl=max(bl,k); }
#endif
 bool in_=vE.w>.5; vec3 G=gN; if(hair) G=N; vec3 L=in_?room(N):streetL(vP,N); L=L/(1.+.20*L); float nv=max(0.,dot(N,E));
 // skin: light spreads under it, so shadows turn warm and soft
 float skin=smoothstep(.05,.16,al.r-al.b)*step(.12,al.r)*(vK.x>.5&&!hair?1.:.55*step(al.b,al.g*1.02))*(1.-bl); vec3 Ls=in_?room(G):streetL(vP,G); Ls=Ls/(1.+.20*Ls); L=mix(L,mix(Ls,L,vec3(.45,.75,.85)),skin); float occ=hair?.80:smoothstep(-.9,.25,N.y+.35);
 vec3 c=al*L*1.10*mix(.72,1.,occ); vec3 R=reflect(-E,N); float gl=1.-ro, f=.04+.45*pow(1.-nv,5.)*(.35+gl*.65); vec3 S=in_?vE.rgb*(.25+1.5*smoothstep(.35+.25*gl,.95,R.y)):Ls*(.5+1.1*max(0.,R.y));
 if(hair){ vec3 H=normalize(E+vec3(0.,1.,0.)); float th=dot(normalize(cross(N,vec3(N.z,.01,-N.x))),H); c+=al*S*.55*pow(max(0.,1.-th*th),18.); } else c+=S*f*(.4+gl*1.3)*(1.+skin*.5);
 c+=al*skin*vec3(.09,.025,.012)*(1.-nv)*dot(L,vec3(.4)); o_=vec4(tone(in_?c:haze(c,vP)),al_); }`;
const R = Math.random, CIV = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15];
export class People {
  constructor(scene) { this.scene = scene; this.list = []; this.fixed = []; this.near = 22; }
  async load(renderer) {
    const { head, u8, arr } = await asset('people'); this.head = head; this.clips = head.clips; const [tCol, tNor] = await Promise.all([stack(renderer, u8, head.col, 1024, { aniso: 6 }), stack(renderer, u8, head.nor, 512, { srgb: false, aniso: 3 })]); this.tex = { tCol: { value: tCol }, tNor: { value: tNor } }; const flt = (a, k) => Float32Array.from(a, x => x / k);
    this.who = head.who.map(m => {
      const W = m.bones * 3, raw = arr(m.mat), px = this.px = new Float32Array(W * head.frames * 4); for (let i = 0; i < raw.length; i++) px[i] = raw[i] / head.mat; const tBone = new THREE.DataTexture(px, W, head.frames, THREE.RGBAFormat, THREE.FloatType); tBone.needsUpdate = true; const face = { uJaw: { value: V(...m.face[0]) }, uEye: { value: V(...m.face[1]) } }, mat = nightMat(VS, FS, { uniforms: { tBone: { value: tBone }, ...this.tex, ...face } }); mat.alphaToCoverage = true;
      const at = { position: new THREE.BufferAttribute(flt(arr(m.pos), head.scale), 3), normal: new THREE.BufferAttribute(arr(m.nor), 3, true), uv: new THREE.BufferAttribute(arr(m.uv), 2, true), aK: new THREE.BufferAttribute(arr(m.kind), 4), aSI: new THREE.BufferAttribute(arr(m.si), 4), aSW: new THREE.BufferAttribute(arr(m.sw), 4, true) }, ix = new THREE.BufferAttribute(arr(m.idx), 1), fx = new THREE.BufferAttribute(arr(m.far), 1);
      const lod = (idx, cap) => { const g = new THREE.InstancedBufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(idx); const a = new Float32Array(cap * 32), b = new THREE.InstancedInterleavedBuffer(a, 32); b.setUsage(THREE.DynamicDrawUsage); ['iP', 'iA', 'iC', 'iE', 'iW0', 'iW1', 'iW2', 'iW3'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; this.scene.add(mesh); return { g, a, b, mesh, n: 0, cap }; };
      return { m, at, ix, px, W, face, near: lod(ix, 9), far: lod(fx, 20), speed: m.speed, dur: m.dur, hip: m.hip, girl: m.g === 'female', J: m.joints };
    }); return this;
  }
  // ---- pavements: a ring round every block
  ring(p) { // position on the ring from the distance walked
    const w = AX - 2 * AV - 2 * p.off, h = SZ - 2 * ST - 2 * p.off, P = 2 * (w + h), s = wrap(p.s, P), x0 = p.bx + AV + p.off, z0 = p.bz + ST + p.off; if (s < w) return [x0 + s, z0, 0]; if (s < w + h) return [x0 + w, z0 + s - w, 1]; if (s < 2 * w + h) return [x0 + w - (s - w - h), z0 + h, 2]; return [x0, z0 + h - (s - 2 * w - h), 3];
  }
  spawnRing(eye, far) { const bx = Math.floor(eye.x / AX + (R() * 3 - 1)) * AX, bz0 = Math.floor(eye.z / SZ + (R() * 3.6 - 1.8)) * SZ, t = Math.floor(bz0 / CD), r = Math.round((bz0 - t * CD) / SZ); const bz = t * CD + r * SZ; if (r < 0 || r >= NR) return; const dir = R() < .5 ? 1 : -1, p = { bx, bz, off: dir > 0 ? 2.45 : 3.35, dir, s: R() * 360, who: CIV[(R() * CIV.length) | 0], clip: 'walk', phase: R(), rate: .9 + R() * .2, scale: .96 + R() * .07, yaw: 0, from: 0, blend: 1, stop: 0, think: 6 + R() * 20, mode: 'ring' }; const [x, z] = this.ring(p), d = Math.hypot(x - eye.x, z - eye.z); if (d > 105 || (!far && d < 45) || d < 3) return; if (R() < .22) { p.stay = 1; p.off = 3.9; p.home = p.clip = ['phone_text', 'phone_talk', 'idle_look_around'][(R() * 3) | 0]; } p.x = x; p.z = z; this.list.push(p); if (!p.stay && R() < .3) { const q = { ...p, who: CIV[(CIV.indexOf(p.who) + 1 + (R() * 12 | 0)) % CIV.length], off: p.off + .72, phase: p.phase + .45, mate: p }; this.list.push(q); } }
  set(p, clip, phase = R()) { if (p.clip === clip) return; const c = this.clips[p.clip]; p.from = c.base + Math.floor(wrap(p.phase, 1) * c.n) % c.n; p.clip = clip; p.phase = phase; p.blend = 0; }
  frame(p, dt) { const c = this.clips[p.clip], f = wrap(p.phase, 1) * c.n, a = Math.floor(f) % c.n; let A = c.base + a, B = c.base + (a + 1) % c.n, k = f - Math.floor(f); if (p.blend < 1) { p.blend = Math.min(1, p.blend + dt * 3.4); B = k < .5 ? A : B; A = p.from; k = p.blend * p.blend * (3 - 2 * p.blend); } return [A, B, k]; }
  put(p, x, y, z, eye, dt, light, bike = 0) { const w = this.who[p.who], d = Math.hypot(x - eye.x, z - eye.z), L0 = d < this.near ? w.near : w.far, L = L0.n < L0.cap ? L0 : L0 === w.near ? w.far : w.near; if (L.n >= L.cap) return; const [A, B, k] = this.frame(p, dt), o = L.n++ * 32, a = L.a; Blood.fill(p.wounds, a, o + 16); a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = p.yaw; a[o + 4] = A; a[o + 5] = B; a[o + 6] = k; a[o + 7] = p.scale || 1; a[o + 8] = p.clip[0] === 'p' ? 1 : 0; a[o + 9] = p.tilt > 0 ? -p.tilt : bike; a[o + 10] = p.seed ??= R(); a[o + 11] = p.clip === 'talk' || p.clip === 'phone_talk' ? Math.max(0, Math.sin(U.uTime.value * 13 + p.seed * 9) * .5 + Math.sin(U.uTime.value * 7.3 + p.seed * 5) * .6) : 0; if (light) { a[o + 12] = light.r; a[o + 13] = light.g; a[o + 14] = light.b; a[o + 15] = 1; } else a[o + 12] = a[o + 13] = a[o + 14] = a[o + 15] = 0; }
  // knocked down: they lie there for a while, then get up again
  fall(p, dt) { const D = p.down; D.t += dt; if (D.t < D.T) { p.tilt = Math.min(1.5, (p.tilt || 0) + dt * (1 + (p.tilt || 0) * 5)); return true; } p.tilt = Math.max(0, p.tilt - dt * 1.3); if (p.tilt > 0) return true; p.down = null; return false; }
  panic(p, from) { if (p.down || !p.bx && p.bx !== 0) return; if (p.mate) { p.off = p.mate.off; p.s = p.mate.s; p.mate = null; } if (p.stay) { p.stay = 0; p.off = 2.45; } p.run = 7 + R() * 4; p.fear = 0; const [x1, z1] = this.ring({ ...p, s: p.s + 3 }), [x2, z2] = this.ring({ ...p, s: p.s - 3 }); p.dir = Math.hypot(x1 - from.x, z1 - from.z) > Math.hypot(x2 - from.x, z2 - from.z) ? 1 : -1; }
  // stores: list of {place, people}; guests stand, sit, eat and talk
  addPlace(place, map) { const C = ['cashier', 'talk']; const L = (place.head.npc || []).map((n, i) => { const sit = !!n.seat, e = map(n, i); const p = { ...e, n, place, yaw: n.yaw, yaw0: n.yaw, lx: n.p[0], ly: n.p[1], lz: n.p[2], phase: R(), rate: 1, scale: 1, from: 0, blend: 1, sit, role: n.role, name: n.who, light: new THREE.Color() }; p.clip = p.home = sit ? 'sit_table_idle' : e.clip || 'idle_breathe'; const A = [0, 1, 2, 3, 4, 5].map(() => new THREE.Color()); place.light(V(p.lx, sit ? 1 : 1.4, p.lz), A); for (const c of A) p.light.r += c.r / 6, p.light.g += c.g / 6, p.light.b += c.b / 6; p.light.multiplyScalar(1.5); return p; }); this.fixed.push(...L); return L; }
  update(dt, eye, inside, threat, bodies) { // threat: your car, if it moves; bodies: [x,z] of players
    for (const w of this.who) w.near.n = w.far.n = 0; const list = this.list; if (list.length < 78) for (let i = 0; i < (this.full ? 2 : 260) && list.length < 78; i++) this.spawnRing(eye, !this.full); this.full = true;
    for (let i = list.length - 1; i >= 0; i--) { const p = list[i], w = this.who[p.who]; const d = Math.hypot(p.x - eye.x, p.z - eye.z); if (d > 125 || (p.mate && !list.includes(p.mate))) { list.splice(i, 1); continue; }
      if (p.down) { if (!this.fall(p, dt)) { p.run = 6; p.stay = 0; if (p.off > 3.5) p.off = 2.45; } else { p.v = 0; this.set(p, 'idle_breathe'); this.put(p, p.x, .15, p.z, eye, dt); continue; } }
      if (p.stay) { const [x, z, e] = this.ring(p); p.x = x; p.z = z; const out = [0, -Math.PI / 2, Math.PI, Math.PI / 2][e] + Math.PI; let want = p.home, face = out; if (d < 5) { face = Math.atan2(eye.x - x, eye.z - z); if (d < 3.4) want = p.waved > 0 ? 'idle_look_around' : 'wave'; p.waved = want === 'wave' ? (p.wt = (p.wt || 0) + dt) > 3 ? 1 : 0 : p.waved; } else { p.waved = 0; p.wt = 0; } this.set(p, want); p.yaw = turnTo(p.yaw, face, dt * 3); p.phase += dt / (w.dur[p.clip] || 5); this.put(p, x, .15, z, eye, dt); continue; }
      let v = w.speed * p.scale * p.rate * (p.run > 0 ? 2.5 : 1), stop = false; if (p.run > 0) { p.run -= dt; p.stop = 0; p.think = 9; } if (p.mate) { const m = p.mate; v = m.v || 0; const [x, z, e] = this.ring({ ...m, off: p.off, s: m.s }); p.dir = m.dir; p.v = v; p.x += (x - p.x) * Math.min(1, dt * 6); p.z += (z - p.z) * Math.min(1, dt * 6); p.yaw = turnTo(p.yaw, m.face, dt * 5); }
      else { const [x, z, e] = this.ring(p), h = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][e] + (p.dir < 0 ? Math.PI : 0), fx = Math.sin(h), fz = Math.cos(h); p.face = h; p.think -= dt; if (p.think < 0) { p.think = 12 + R() * 25; p.stop = R() < .4 ? 1.5 + R() * 3 : 0; }
        for (const b of bodies) { const dx = b.x - x, dz = b.z - z, f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (f > -.1 && f < 1.3 && s < .6) stop = true; } for (const o of list) if (o !== p && o.mate !== p && !o.stay) { const dx = o.x - x, dz = o.z - z; if (Math.abs(dx) > 1.6 || Math.abs(dz) > 1.6) continue; const f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (f > 0 && f < 1.1 && s < .4 && o.dir === p.dir) v = Math.min(v, Math.max(0, (o.v || 0) + (f - .8) * 1.5)); }
        if (threat && threat.v > 4) { const dx = threat.x - x, dz = threat.z - z, q = Math.hypot(dx, dz); if (q < 9) { p.fear = 1.6; if (q < 3.4) { const k2 = Math.min(3.4 - q, dt * 9) / Math.max(q, .1); p.x -= dx * k2; p.z -= dz * k2; p.hop = .6; } p.yaw = turnTo(p.yaw, Math.atan2(dx, dz), dt * 8); if (!p.cry) { p.cry = 5; this.onScream?.(p); } } } p.cry = Math.max(0, (p.cry || 0) - dt); p.fear = Math.max(0, (p.fear || 0) - dt); if (p.stop > 0) p.stop -= dt; if ((stop && !(p.run > 0)) || p.stop > 0 || p.fear > 0) v = 0; p.v = v; p.s += v * p.dir * dt; p.hop = Math.max(0, (p.hop || 0) - dt); const k = p.hop > 0 ? 0 : Math.min(1, dt * 3); p.x += (x - p.x) * k; p.z += (z - p.z) * k; if (!p.fear) p.yaw = turnTo(p.yaw, h, dt * 5); }
      this.set(p, p.v < .1 ? p.fear > 0 ? 'wave' : 'idle_look_around' : 'walk'); p.phase += p.clip === 'walk' ? dt / w.dur.walk * p.v / (w.speed * p.scale) : dt / (w.dur[p.clip] || 5); this.put(p, p.x, .15, p.z, eye, dt);
    }
    for (const p of this.fixed) { if (p.gone) { if ((p.gone -= dt) > 0 || inside.has(p.place.name) && Math.hypot(p.x - eye.x, p.z - eye.z) < 16) { if (p.gone < .1) p.gone = .1; continue; } p.gone = 0; p.down = null; p.wounds = null; p.hp = undefined; p.tilt = 0; p.yaw = p.yaw0; } if (!inside.has(p.place.name)) continue; const w = this.who[p.who], m = p.place.root.position; if (p.down) { if (!this.fall(p, dt)) p.yaw = p.yaw0; } else if (p.hide) { p.x = m.x + p.lx; p.z = m.z + p.lz; continue; } if (!p.busy && !p.down) { p.phase += dt / (w.dur[p.clip] || 6); if (p.next === undefined) p.next = R() * 8; p.next -= dt; if (p.next < 0) { p.next = 6 + R() * 10; if (p.sit && !p.table) this.set(p, p.clip === 'drink' ? 'sit_table_idle' : 'sit_table_idle'); else if (p.pal) { const a = p.clip === 'talk'; this.set(p, a ? 'listen' : 'talk'); } } if (!p.sit && p.role) { const dx = eye.x - m.x - p.lx, dz = eye.z - m.z - p.lz, q = Math.hypot(dx, dz); p.yaw = turnTo(p.yaw, q < 4.5 ? Math.atan2(dx, dz) : p.yaw0, dt * 3); if (p.say > 0) { p.say -= dt; this.set(p, 'talk'); } else this.set(p, p.home); } } p.x = m.x + p.lx; p.z = m.z + p.lz; const y = m.y + p.ly + (p.sit ? .47 - w.J.Pelvis[2] * 0 - .47 : 0); this.put(p, p.x, y, p.z, eye, dt, p.light); }
  }
  end() { for (const w of this.who) for (const L of [w.near, w.far]) { L.g.instanceCount = L.n; L.mesh.visible = L.n > 0; if (L.n) { L.b.clearUpdateRanges(); L.b.addUpdateRange(0, L.n * 32); L.b.needsUpdate = true; } } }
}

// ---- a player's body: the same person, but head, arms and hands follow the headset and the controllers
const M4 = () => new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V(), b = V(), c = V(), d = V(), e = V();
export class Body {
  constructor(people, who, { self = false } = {}) {
    this.P = people; this.self = self; this.tex = null; this.group = new THREE.Group(); people.scene.add(this.group); this.walk = 0; this.phase = 0; this.v = 0; this.yaw = 0; this.y = 0; this.setWho(who); this.hands = [{ p: V(), q: new THREE.Quaternion() }, { p: V(), q: new THREE.Quaternion() }];
  }
  setWho(i) { this.w = i; const w = this.who = this.P.who[i]; this.mesh?.removeFromParent(); this.mesh2?.removeFromParent(); this.data = new Float32Array(w.W * 4); this.tex?.dispose(); this.tex = new THREE.DataTexture(this.data, w.W, 1, THREE.RGBAFormat, THREE.FloatType); const g = new THREE.InstancedBufferGeometry(); for (const k in w.at) g.setAttribute(k, w.at[k]); g.setIndex(w.ix); this.inst = new Float32Array(32); const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.inst, 32); ['iP', 'iA', 'iC', 'iE', 'iW0', 'iW1', 'iW2', 'iW3'].forEach((k, n) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, n * 4))); g.instanceCount = 1; const cut = w.J.Neck[2] - .015; this.mesh = new THREE.Mesh(g, nightMat(this.self ? VS.replace('uniform sampler2D tBone;', 'uniform sampler2D tBone; uniform float uCut;') : VS, FS, { uniforms: { tBone: { value: this.tex }, ...this.P.tex, ...w.face, uCut: { value: cut } }, defines: this.self ? { NOHEAD: '' } : {} })); this.mesh.frustumCulled = false; this.group.add(this.mesh); if (this.self) { const m2 = this.mesh2 = new THREE.Mesh(g, this.mesh.material.clone()); m2.material.uniforms.uCut = { value: 99 }; m2.material.uniforms.tBone = this.mesh.material.uniforms.tBone; for (const k in this.mesh.material.uniforms) if (k !== 'uCut') m2.material.uniforms[k] = this.mesh.material.uniforms[k]; m2.frustumCulled = false; m2.layers.set(3); this.group.add(m2); } this.M = {}; for (const k in w.J) this.M[k] = M4(); this.eyeUp = w.J.Head[2] + .085; }
  joint(n, o = V()) { const j = this.who.J[n]; return o.set(j[1], j[2], j[3]); }
  // head: world place and turn of the eyes; hands: world place and turn of the wrists (null = arm hangs); y: floor
  update(dt, head, hq, hands, y, light, { sit = false, crouch = 0 } = {}) {
    const w = this.who, J = w.J, P = this.P, f = a.set(0, 0, -1).applyQuaternion(hq); const up = b.set(0, 1, 0).applyQuaternion(hq); let hy = Math.atan2(f.x + (f.y < 0 ? up.x : -up.x) * Math.abs(f.y), f.z + (f.y < 0 ? up.z : -up.z) * Math.abs(f.y)); this.yaw = turnTo(this.yaw, hy, dt * 7 * (.3 + Math.abs(Math.sin((hy - this.yaw) / 2)) * 3));
    const s = clamp((sit ? 1.0 : (head.y - y)) / this.eyeUp, sit ? 1 : .55, 1.12), k = sit ? 1 : Math.max(.90, Math.min(1.08, s)), drop = sit ? 0 : Math.max(0, .90 - s) * this.eyeUp; // bend the knees when you crouch
    const v = this.last ? Math.hypot(head.x - this.last.x, head.z - this.last.z) / Math.max(dt, .001) : 0; (this.last ??= V()).copy(head); this.v += ((v > 9 ? 0 : v) - this.v) * Math.min(1, dt * 6); this.walk += ((this.v > .25 && !sit ? 1 : 0) - this.walk) * Math.min(1, dt * 8); this.phase += dt * Math.max(.4, this.v) / (w.speed * w.dur.walk) * (this.walk > .1 ? 1 : 0);
    const C = P.clips, W4 = w.W * 4, cy = (clip, ph) => { const c = C[clip], f = wrap(ph, 1) * c.n, i = Math.floor(f) % c.n; return [(c.base + i) * W4, (c.base + (i + 1) % c.n) * W4, f - Math.floor(f)]; }, A = cy(sit ? 'sit_chair_idle' : 'idle_breathe', U.uTime.value * (sit ? .03 : .35)), B = cy('walk', this.phase), D = this.data, px = w.px; const wk = sit ? 0 : this.walk; for (let i = 0; i < W4; i++) { const u = px[A[0] + i] * (1 - A[2]) + px[A[1] + i] * A[2]; D[i] = u + ((px[B[0] + i] * (1 - B[2]) + px[B[1] + i] * B[2]) - u) * wk; }
    for (const n in J) { const o = J[n][0] * 12, m = this.M[n].elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[c * 4 + r] = D[o + r * 4 + c]; m[3] = m[7] = m[11] = 0; m[15] = 1; }
    // feet stay below the head
    const cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), O = this.pos ??= V(); const hw = this.joint('Head', c).applyMatrix4(this.M.Head); O.set(head.x - sn * .10 - (hw.x * cs + hw.z * sn) * k, 0, head.z - cs * .10 - (-hw.x * sn + hw.z * cs) * k); O.y = sit ? head.y - (hw.y + .085) * k : y; const inv = (p, o) => { o.copy(p).sub(O); const x = o.x * cs - o.z * sn, z = o.x * sn + o.z * cs; return o.set(x / k, o.y / k, z / k); }, yq = q1.setFromAxisAngle(d.set(0, 1, 0), -this.yaw).clone();
    if (drop > 0 || !sit) { const dy = sit ? 0 : (head.y - y) / k - (hw.y + .085); const m = Math.max(-.75, Math.min(.05, dy)); if (Math.abs(m) > .004) { for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LClavicle', 'LUpperArm', 'LForearm', 'LHand', 'RClavicle', 'RUpperArm', 'RForearm', 'RHand']) this.M[n].elements[13] += m; for (const S of ['L', 'R']) this.limb(S + 'Thigh', S + 'Calf', S + 'Foot', null, d.set(0, 0, 1), m); } }
    // the head looks where you look
    { const h = this.M.Head, pv = this.joint('Head', c), at = c.clone().applyMatrix4(h), R0 = yq.clone().multiply(hq).multiply(q2.setFromAxisAngle(d.set(0, 1, 0), Math.PI)); h.makeRotationFromQuaternion(R0); const o = pv.applyMatrix4(h); h.setPosition(at.sub(o)); }
    hands.forEach((q, i) => { if (!q) return; const S = i ? 'R' : 'L', t = inv(q.p, V()), hq2 = q.q ? yq.clone().multiply(q.q) : null; this.limb(S + 'UpperArm', S + 'Forearm', S + 'Hand', t, d.set(i ? -.55 : .55, -1, -.45).normalize(), 0, hq2); });
    for (const n in J) { const o = J[n][0] * 12, m = this.M[n].elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D[o + r * 4 + c] = m[c * 4 + r]; } this.tex.needsUpdate = true;
    const I = this.inst; Blood.fill(this.wounds, I, 16); I[0] = O.x; I[1] = O.y; I[2] = O.z; I[3] = this.yaw; I[4] = I[5] = I[6] = 0; I[7] = k; I[8] = 0; I[10] = this.seed ??= R(); I[11] = this.mouth || 0; I[9] = this.tilt > 0 ? -this.tilt : 0; if (light) { I[12] = light.r; I[13] = light.g; I[14] = light.b; I[15] = 1; } else I[12] = I[13] = I[14] = I[15] = 0; this.ib.needsUpdate = true;
  }
  shoulder(i, o) { const k = this.inst[7], c = Math.cos(this.yaw), s = Math.sin(this.yaw), S = i ? 'RUpperArm' : 'LUpperArm'; this.joint(S, o).applyMatrix4(this.M[S]).multiplyScalar(k); return o.set(o.x * c + o.z * s + this.pos.x, o.y + this.pos.y, -o.x * s + o.z * c + this.pos.z); }
  elbow(i, o) { const k = this.inst[7], c = Math.cos(this.yaw), s = Math.sin(this.yaw), S = i ? 'RForearm' : 'LForearm'; this.joint(S, o).applyMatrix4(this.M[S]).multiplyScalar(k); return o.set(o.x * c + o.z * s + this.pos.x, o.y + this.pos.y, -o.x * s + o.z * c + this.pos.z); }
  // two bones that reach a point: upper, lower, end; pole: which way the joint points
  limb(A, B, C, target, pole, drop, endQ) {
    const pA = this.joint(A, V()), pB = this.joint(B, V()), pC = this.joint(C, V()), wA = pA.clone().applyMatrix4(this.M[A]), wC = target ? target.clone() : pC.clone().applyMatrix4(this.M[C]); if (!target) { wA.y += drop; } const l1 = pA.distanceTo(pB), l2 = pB.distanceTo(pC), dir = wC.clone().sub(wA); let L = dir.length() || .001; dir.divideScalar(L); if (L > (l1 + l2) * .995) { if (target) { wA.addScaledVector(dir, Math.min(.09, L - (l1 + l2) * .995)); } L = (l1 + l2) * .995; wC.copy(wA).addScaledVector(dir, L); } const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pl = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), wB = wA.clone().addScaledVector(dir, x).addScaledVector(pl, h);
    const set = (n, p0, p1, w0, w1) => { const r = new THREE.Quaternion().setFromUnitVectors(p1.clone().sub(p0).normalize(), w1.clone().sub(w0).normalize()), m = this.M[n].makeRotationFromQuaternion(r); m.setPosition(w0.clone().sub(p0.clone().applyMatrix4(m))); }; set(A, pA, pB, wA, wB); set(B, pB, pC, wB, wC); const m = this.M[C]; if (endQ) m.makeRotationFromQuaternion(endQ); m.setPosition(0, 0, 0); if (!endQ && target) m.extractRotation(this.M[B]); m.setPosition(wC.clone().sub(pC.clone().applyMatrix4(m)));
    if (C.endsWith('Foot') && this.M[C[0] + 'Toe0']) this.M[C[0] + 'Toe0'].copy(m);
  }
  dispose() { this.group.removeFromParent(); this.tex.dispose(); }
}
