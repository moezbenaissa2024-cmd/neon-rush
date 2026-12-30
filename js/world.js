// Rooms and streets that were lit beforehand: one mesh each, sharp patterns drawn by formula, neon glow, glass, light in the air.
import { THREE, V, U, RANGE, material, asset, bitmap, clamp } from './core.js';
import { sheet } from './signs.js';

// ---- small repeating noise picture: soft clouds, grain, cells, streaks
function noise() {
  const n = 256, d = new Uint8Array(n * n * 4), h = (x, y, s) => { const q = Math.sin(((x % s + s) % s) * 127.1 + ((y % s + s) % s) * 311.7 + s * 17.3) * 43758.5453; return q - Math.floor(q); }, vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h(i, j, s) * (1 - u) + h(i + 1, j, s) * u) * (1 - v) + (h(i, j + 1, s) * (1 - u) + h(i + 1, j + 1, s) * u) * v; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, u = x / n, v = y / n; let f = 0, a = .5; for (let k = 0, s = 4; k < 5; k++, s *= 2, a *= .5) f += a * vn(u * s, v * s, s); d[o] = f * 255; d[o + 1] = (.5 * h(x, y, 256) + .5 * vn(u * 64, v * 64, 64)) * 255;
    let m = 9; const s = 12; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = Math.floor(u * s) + i, cy = Math.floor(v * s) + j; m = Math.min(m, Math.hypot(cx + h(cx, cy, s) - u * s, cy + h(cy + 5, cx + 9, s) - v * s)); } d[o + 2] = clamp(m) * 255; d[o + 3] = (.6 * vn(u * 4, v * 64, 64) + .4 * vn(u * 8, v * 128, 128)) * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---- pictures of all models in one block, so a whole room is one draw
export const TEX = { uTex: { value: null }, uHi: { value: null }, uHiN: { value: null }, uTile: { value: new Array(24).fill(1) }, uNoise: { value: null }, layer: new Map() };
export const loadNoise = () => { TEX.uNoise.value ??= noise(); };
export async function loadTextures(renderer, onp = () => {}) {
  loadNoise(); const [{ head, u8 }, F, F2, F3, F4] = await Promise.all([asset('tex'), asset('food'), asset('diner'), asset('mallfill'), asset('kfcshop')]), S = head.size, L = [...head.layers.map(e => [...e, u8]), ...F.head.layers.map(e => [...e, F.u8]), ...F2.head.layers.map(e => [...e, F2.u8]), ...F3.head.layers.map(e => [...e, F3.u8]), ...F4.head.layers.map(e => [...e, F4.u8])], gl = renderer.getContext(), t = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(S) + 1, gl.SRGB8_ALPHA8, S, S, L.length); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  let k = 0; const at = Math.max(1, L.length); for (let i = 0; i < L.length; i += 8) { const g = await Promise.all(L.slice(i, i + 8).map(([, o, n, b]) => n ? bitmap(b, o, n) : null)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); g.forEach((b, j) => { if (b) { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i + j, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); } }); k += g.length; onp(k / at); }
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(6, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const p = renderer.properties.get(t); p.__webglTexture = tex; p.__webglInit = true; t.version = 0; TEX.uTex.value = t; renderer.resetState(); L.forEach(([n], i) => TEX.layer.set(n, i));
}

// a stack of pictures of one size
export async function stack(renderer, u8, list, S, { srgb = true, flip = false, aniso = 8 } = {}) {
  const gl = renderer.getContext(), t = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), tex = gl.createTexture(), A = gl.TEXTURE_2D_ARRAY; const im = await Promise.all(list.map(e => e ? createImageBitmap(new Blob([u8.subarray(e[0], e[0] + e[1])], { type: 'image/webp' }), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : null));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(A, tex); gl.texStorage3D(A, Math.log2(S) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, S, S, list.length); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  im.forEach((b, i) => { if (b) { gl.texSubImage3D(A, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); } }); gl.generateMipmap(A); const P = (a, b) => gl.texParameteri(A, a, b); P(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); P(gl.TEXTURE_MAG_FILTER, gl.LINEAR); P(gl.TEXTURE_WRAP_S, gl.REPEAT); P(gl.TEXTURE_WRAP_T, gl.REPEAT); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(A, an.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
  const p = renderer.properties.get(t); p.__webglTexture = tex; p.__webglInit = true; t.version = 0; renderer.resetState(); return t;
}
export async function loadHi(renderer) { const { head, u8 } = await asset('hi'); TEX.uHi.value = await stack(renderer, u8, head.col, 1024); TEX.uHiN.value = await stack(renderer, u8, head.nor, 512, { srgb: false }); head.tile.forEach((v, i) => TEX.uTile.value[i] = v); }

const VS = /* glsl */`
in vec4 aCol,aLit; in vec2 uv2; in float aKin; in float aGlo; uniform float uK; out vec3 vP,vN,vC; out vec4 vL; out vec2 vU,vM; flat out vec4 vI;
#ifdef ITEMS
in float aId; uniform sampler2D uVis;
#endif
void main(){ vec4 w=modelMatrix*vec4(position/uK,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; float la=floor(aLit.a*255.+.5); vI=vec4(floor(aKin+.5),la,aCol.a*16.,aGlo); vU=la<250.||(aKin>21.5&&aKin<22.5)?uv/8192.:uv/1024.; vM=uv2; vC=lin(aCol.rgb); vL=vec4(lin(aLit.rgb)*${RANGE.toFixed(1)},0.);
 gl_Position=projectionMatrix*viewMatrix*vec4(bendW(w.xyz),1.);
#ifdef ITEMS
 if(texelFetch(uVis,ivec2(int(aId)%64,int(aId)/64),0).r<.5) gl_Position=vec4(2.,2.,2.,1.);
#endif
}`;
const FS = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uTex,uHi,uHiN; uniform float uTile[24]; uniform sampler2D uLM,uSign,uNoise; uniform float uParty,uGainL; uniform vec3 uLook; vec3 sat_(vec3 c,float k){ return mix(vec3(dot(c,vec3(.3,.55,.15))),c,k); } in vec3 vP,vN,vC; in vec4 vL; in vec2 vU,vM; flat in vec4 vI;
vec3 bump(vec3 N,vec3 p,vec2 uv,vec2 n){ vec3 a=dFdx(p), b=dFdy(p); vec2 c=dFdx(uv), d=dFdy(uv); vec3 q=cross(b,N), r=cross(N,a), T=q*c.x+r*d.x, B=q*c.y+r*d.y; float m=inversesqrt(max(dot(T,T),dot(B,B))+1e-20); return normalize(N*max(.3,sqrt(max(0.,1.-dot(n,n))))-(T*n.x-B*n.y)*m*-1.); }
float ln(float d,float w,float f){ return 1.-smoothstep(w-f,w+f,d); }
vec3 hue(float h){ return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67))); }
void main(){
 float k=vI.x, la=vI.y, e=vI.z, gl=vI.w; vec3 al=vC, N=normalize(vN), E=normalize(cameraPosition-vP), em=vec3(0.), L=la>254.5?texture(uLM,vM).rgb*${RANGE.toFixed(1)}:la>253.5?vec3(0.):vL.rgb; L=sat_(L,uLook.y)*uGainL; vec2 u=vU, w=fwidth(vU); float px=max(w.x,w.y), nv=abs(dot(N,E)), ref=1.;
 float ro=-1., me=0.; vec3 Ng=N;
 if(k>27.5){ vec2 q=u; vec4 t; vec3 nr; float li=la; if(k>29.5){ li=k-30.; q=u/uTile[int(li)]; } t=texture(uHi,vec3(q,li)); if(t.a<.5) discard; nr=texture(uHiN,vec3(q,li)).rgb; al*=t.rgb; me=step(.5,nr.b); ro=clamp((nr.b-me*.502)/.49,.04,1.); N=bump(N,vP,q,(nr.xy*2.-1.)*vec2(1.,-1.)); vec3 Ld=normalize(Ng*.35+vec3(.12,.9,.2)); L*=clamp(1.+1.15*(dot(N,Ld)-dot(Ng,Ld)),.35,1.7); em=al*e; }
 else if(la<249.5){ al*=texture(uTex,vec3(u,la)).rgb; em=al*e; }
 else if(k<.5){ em=al*e; }
 else if(k<10.5){
  if(k<1.5){ vec2 q=u/.8,i=floor(q),f=abs(fract(q)-.5); float d=(.5-max(f.x,f.y))*.8, g=ln(d,.0028,px*.8)*min(1.,.0056/max(px,.0001)); vec4 n=texture(uNoise,u*.21+h21(i)*3.); float v=smoothstep(.035,.0,abs(n.r-.5))*.5+smoothstep(.02,.0,abs(texture(uNoise,u*.5+i*.37).r-.47))*.25; al*=(.93+.12*h21(i))*(1.-v*.16); al*=1.-g*.6; gl*=1.-g*.6; }
  else if(k<2.5){ vec2 q=u/vec2(.15,.075); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=abs(fract(q)-.5); float d=min((.5-f.x)*.15,(.5-f.y)*.075), g=ln(d,.0016,px*.8)*min(1.,.004/max(px,.0001)); al*=.94+.10*h21(i); al*=1.-g*.45; gl*=1.-g; ref=1.+.5*smoothstep(.012,.003,d)*(1.-g); }
  else if(k<3.5){ vec2 q=u/vec2(1.4,.13); q.x+=h11(floor(q.y))*.8; vec2 i=floor(q); float d=min(fract(q.y),1.-fract(q.y))*.13; float g=texture(uNoise,vec2(u.x*.35,u.y*1.7)+h21(i)*5.).a, g2=texture(uNoise,vec2(u.x*.9,u.y*7.)+h21(i)*3.).a; al*=(.72+.5*h21(i))*(.62+.5*g+.32*g2); al*=1.-.6*ln(d,.0018,px)*min(1.,.004/max(px,.0001)); }
  else if(k<4.5){ vec2 q=u/vec2(.23,.076); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=abs(fract(q)-.5); float d=min((.5-f.x)*.23,(.5-f.y)*.076), g=ln(d,.005,px*.8+.0015)*min(1.,.012/max(px,.0001)); al*=(.62+.62*h21(i))*(.7+.6*texture(uNoise,u*1.3).r); al=mix(al,vec3(.09,.07,.10),g); gl*=.4; }
  else if(k<5.5){ vec2 q=u/.5,i=floor(q); float c=mod(i.x+i.y,2.); vec2 f=abs(fract(q)-.5); float d=(.5-max(f.x,f.y))*.5; al=mix(vec3(.86,.83,.92),vec3(.016,.012,.026),c); al*=1.-.12*texture(uNoise,u*.4+c*.5).r; al*=1.-.5*ln(d,.0015,px)*min(1.,.003/max(px,.0001)); }
  else if(k<8.5){ vec2 q=u/.55; const vec2 s=vec2(1.,1.732); vec2 a=mod(q,s)-s*.5,b=mod(q-s*.5,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b; vec2 id=q-g; vec2 z=abs(g); float d=(.5-max(dot(z,vec2(.5,.866)),z.x))*.55; float g1=ln(d,.0035,px*.8)*min(1.,.007/max(px,.0001)); al*=.86+.25*h21(id); float pu=pow(.5+.5*sin(uTime*.9-length(id)*.7),6.); em=g1*mix(uNeonB,uNeonA,.5+.5*sin(id.x*.6+id.y*.4))*(.16+.9*pu); gl*=1.-g1*.6; }
  else { vec2 q=u/.045; vec3 c=al; for(int s=0;s<2;s++){ vec2 p=q*(s==0?1.:1.7)+float(s)*7.3,i=floor(p),f=fract(p)-.5; float r=h21(i+float(s)*31.); vec2 o=(vec2(h21(i+3.1),h21(i+7.7))-.5)*.5; float m=smoothstep(.24+.1*r,.16+.1*r,length((f-o)*vec2(1.,1.+r)))*step(.45,r)*min(1.,.03/max(px,.001)); c=mix(c,r<.62?vec3(1.,.28,.52):r<.76?vec3(1.,.75,.2):r<.9?vec3(.25,.75,.85):vec3(.95),m*.75); } al=c; } }
 else if(k<19.5){
  if(k<11.5){ float d=abs(fract(u.y/.1)-.5)*.1; float g=ln(d,.0045,px*.7)*min(1.,.009/max(px,.0001)); al*=(1.-.72*g)*(1.+.12*smoothstep(.012,.006,d)*(1.-g)); }
  else if(k<12.5){ vec2 f=abs(fract(u/.2)-.5)*.2; float d=max(f.x,f.y), l=max(ln(abs(d-.092),.0045,px),max(ln(abs(d-.062),.0035,px)*step(.02,min(f.x,f.y)),ln(abs(d-.032),.0035,px))); al=mix(vec3(.12,.004,.008),al,l); gl=mix(.5,.85,l); }
  else if(k<13.5){ vec2 q=u/vec2(1.5,.95); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=(.5-abs(fract(q)-.5))*vec2(1.5,.95); float d=min(f.x,f.y), g=ln(d,.004,px*.8)*min(1.,.009/max(px,.0001)); al*=.9+.16*h21(i); al*=1.-.75*g; al*=1.+.2*smoothstep(.016,.006,d)*(1.-g); al*=1.-.55*ln(length(f-.05),.007,px+.001); }
  else if(k<14.5){ float fo=.5+.5*sin(u.x*26.+sin(u.y*1.3)*.7); al*=.35+.9*fo; vec2 q=u/.16,i=floor(q),f=fract(q)-.5; float r=h21(i); vec2 o=vec2(h21(i+1.7),h21(i+9.1))-.5; float t=.5+.5*sin(uTime*(1.+3.*r)+r*40.); em=vec3(.9,.85,1.)*smoothstep(.07,.0,length(f-o*.7))*step(.62,r)*(.3+1.6*t); }
  else if(k<16.5){ vec2 q=fract(u/.6)-.5, f=abs(q); float m=max(f.x,f.y)*.6, r=length(q)*.6; float hgt=0.; vec2 dr=f.x>f.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y)); float a=smoothstep(.012,.0,abs(m-.285))-smoothstep(.012,.0,abs(m-.262))+.7*(smoothstep(.01,.0,abs(m-.235))-smoothstep(.01,.0,abs(m-.217))); float b=smoothstep(.012,.0,abs(r-.15))-smoothstep(.012,.0,abs(r-.128)); float pt=sin(atan(q.y,q.x)*8.)*smoothstep(.13,.09,r)*smoothstep(.02,.05,r); float lod=min(1.,.02/max(px,.0001)); al*=1.+lod*(.38*a*dot(dr,vec2(.8,.6))+.34*b*dot(normalize(q+1e-4),vec2(.8,.6))+.16*pt-.25*ln(.3-m,.003,px)); }
  else if(k<17.5){ vec2 f=(.5-abs(fract(u/.6)-.5))*.6; float d=min(f.x,f.y), g=ln(d,.012,px*.8); float s=texture(uNoise,u*3.1).g; al*=mix(.90+.16*s,1.05,g); al*=1.-.35*ln(abs(d-.0135),.0018,px)*min(1.,.004/max(px,.0001)); }
  else { vec2 f=abs(fract(u/.6)-.5)*.6; float d=.3-max(f.x,f.y); al*=.75+.5*texture(uNoise,u*.9).r; em=ln(d,.004,px)*uNeonB*.5*min(1.,.008/max(px,.0001)); } }
 else if(k<20.5){ float f=nv; em=al*e*(.30+.75*f)+vec3(1.)*e*.10*pow(f,2.); gl=0.; }
 else if(k<21.5){ em=al*e; gl=.15; }
 else if(k<22.5){ vec3 t=texture(uSign,u).rgb; em=t*e; al=vec3(.02); gl=.25; }
 else if(k<23.5){ vec2 f=abs(fract(u/.22)-.5)*.22, g=abs(fract(u/.66)-.5)*.66; float d=min(.11-max(f.x,f.y),9.), l=max(ln(d,.007,px),ln(.33-max(g.x,g.y),.016,px)); al=mix(vec3(0.),vec3(.10,.015,.012),l); em=vC*e*(1.-l); }
 else {
  //STREET
 }
 if(la>249.5||k>27.5){ al=sat_(al,uLook.x); if(!(k>21.5&&k<22.5)) em=sat_(em,uLook.z); }
 vec3 c=al*L*(1.-.75*me)+em;
 if(ro>=0.){ nv=max(.02,dot(N,E)); float fr=pow(1.-nv,5.); vec3 F0=mix(vec3(.04),al,me), F=F0+(max(vec3(1.-ro),F0)-F0)*fr, R=reflect(-E,N); float occ=clamp(dot(L,vec3(.4))+.08,0.,1.);
  if(Ng.y>.9&&k>29.5&&uMirK>.5&&gl>.4&&abs(vP.y-uMirY)<.3){ float r2=clamp(ro*(1.35-gl)+.02,.05,1.); vec3 Rm=reflect(-E,normalize(Ng+(N-Ng)*.10)); vec4 q=uMirM*vec4(vP+Rm*3.,1.); vec2 s=q.xy/q.w*.5+.5; vec3 m=textureLod(uMir,s,.4+r2*8.).rgb; c+=m*m*1.8*(.035+.8*fr); } else c+=around(R,ro)*F*occ*mix(.5,1.,gl); }
 else
 if(gl>.22){ float fr=pow(1.-nv,4.), r1=1.-gl; vec3 R=reflect(-E,N); float a=gl*(.05+.75*fr)*ref;
  if(N.y>.9&&uMirK>.5&&gl>.4&&abs(vP.y-uMirY)<.3){ vec2 j=(vec2(texture(uNoise,vP.xz*.23).r,texture(uNoise,vP.zx*.23+.4).r)-.5)*.05*r1; vec4 q=uMirM*vec4(vP+vec3(R.x+j.x,R.y,R.z+j.y)*4.,1.); vec2 s=q.xy/q.w*.5+.5; vec3 m=textureLod(uMir,s,.6+r1*7.).rgb; c=c*(1.-a*.6)+m*m*2.*a; }
  else c+=around(R,r1*.8+.12)*a*mix(vec3(1.),al*1.6,step(.6,gl)*.6); }
 o_=vec4(tone(fogged(c,length(vP-cameraPosition))),1.);
}`.replace('uniform sampler2D uLM', 'uniform sampler2D uMir,uLM');

export function bakedMaterial(lm, sign, o = {}) { return material(VS, FS.replace('//STREET', o.street || ''), { uniforms: { uTex: TEX.uTex, uHi: TEX.uHi, uHiN: TEX.uHiN, uTile: TEX.uTile, uNoise: TEX.uNoise, uLM: { value: lm }, uSign: { value: sign }, uK: { value: o.k || 1 }, uParty: { value: 0 }, uGainL: { value: o.gain || 1 }, uLook: { value: V(...(o.look || [1, 1, 1])) }, ...(o.uniforms || {}) }, defines: o.defines || {} }); }

// vertex bytes as they come from the bake
function bufs(g, u8, at, n, idx, big) {
  const buf = u8.buffer, P = new THREE.InterleavedBuffer(new Int16Array(buf, at, n * 4), 4), N = new THREE.InterleavedBuffer(new Int8Array(buf, at + n * 8, n * 4), 4), a = (T, o, c, k, z) => new THREE.BufferAttribute(new T(buf, at + n * o, c * n), k, z);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 3, 0)); g.setAttribute('aKin', new THREE.InterleavedBufferAttribute(P, 1, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(N, 3, 0, true)); g.setAttribute('aGlo', new THREE.InterleavedBufferAttribute(N, 1, 3, true));
  g.setAttribute('uv', a(Int16Array, 12, 2, 2)); g.setAttribute('uv2', a(Uint16Array, 16, 2, 2, true)); g.setAttribute('aCol', a(Uint8Array, 20, 4, 4, true)); g.setAttribute('aLit', a(Uint8Array, 24, 4, 4, true)); g.setIndex(new THREE.BufferAttribute(new (big ? Uint32Array : Uint16Array)(buf, at + n * 28, idx), 1));
}

// ---- soft light around neon tubes: ribbons that always face you
const GV = /* glsl */`in vec3 aA,aB; in vec4 aC; out vec2 vQ; out vec3 vC; out float vLn; out float vD;
void main(){ vec3 a=bendW((modelMatrix*vec4(aA,1.)).xyz), b=bendW((modelMatrix*vec4(aB,1.)).xyz), d=b-a; float l=length(d), s=aC.w; vec3 p=mix(a,b,position.x), t=l>.001?d/l:vec3(0.,1.,0.), e=normalize(cameraPosition-p), q=cross(t,e); float ql=length(q); q=ql>.02?q/ql:normalize(cross(vec3(0.,1.,.01),e)); if(l<=.05){ t=normalize(cross(e,q)); }
 p+=t*(position.x*2.-1.)*s+q*position.y*s; vQ=vec2(position.x*(l+2.*s)-s,position.y*s); vLn=l; vC=aC.rgb; vD=s; vec4 c=viewMatrix*vec4(p,1.); c.xyz+=normalize(-c.xyz)*min(.03,s*.25); gl_Position=projectionMatrix*c; }`;
const GF = /* glsl */`uniform float uGain; in vec2 vQ; in vec3 vC; in float vLn,vD; void main(){ float d=length(vec2(max(0.,max(-vQ.x,vQ.x-vLn)),vQ.y))/vD; float a=max(0.,1.-d); a=a*a*a*uGain; o_=vec4(pow(vC,vec3(.55))*a,1.); }`;
export function glowMesh(list, gain = .55) {
  const n = list.length, A = new Float32Array(n * 3), B = new Float32Array(n * 3), C = new Float32Array(n * 4); list.forEach((q, i) => { A.set(q.slice(0, 3), i * 3); B.set(q.slice(3, 6), i * 3); C.set(q.slice(6, 10), i * 4); });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, v, s] of [['aA', A, 3], ['aB', B, 3], ['aC', C, 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(v, s)); g.instanceCount = n;
  const m = new THREE.Mesh(g, material(GV, GF, { uniforms: { uGain: { value: gain } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 5; return m;
}

// ---- shop windows: almost nothing, only the street's light lying on the glass
const WV = /* glsl */`out vec3 vP,vN; out vec2 vU; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(bendW(w.xyz),1.); }`;
const WF = /* glsl */`in vec3 vP,vN; in vec2 vU; void main(){ vec3 E=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,E)<0.) N=-N; float f=.03+.5*pow(1.-max(0.,dot(N,E)),4.); vec3 r=around(reflect(-E,N),.05); float s=smoothstep(.0,.02,abs(fract((vU.x+vU.y*.6)*.42)-.5)-.44)*.012; o_=vec4(pow(r*f+s,vec3(1./2.2)),f*.6); }`;
export function glassMesh(list) {
  const p = [], n = [], u = [], x = []; for (const [a, b, z, w, h] of list) { const k = p.length / 3; p.push(a, b, z, a + w, b, z, a + w, b + h, z, a, b + h, z); for (let i = 0; i < 4; i++) n.push(0, 0, 1); u.push(a, b, a + w, b, a + w, b + h, a, b + h); x.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x);
  const m = new THREE.Mesh(g, material(WV, WF, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.renderOrder = 4; return m;
}

// how bright, and how strong the colours of surfaces, light and lamps are
export const LOOK = { sharp: [2.2, [.82, .6, .8]], dragon: [2.5, [.74, .62, .9]], sugar: [1.25, [.78, .3, .35]], toylab: [1.75, [.8, .3, .6]], motors: [1.25, [.8, .25, .3]], mart: [1.05, [.95, .9, 1]], bank: [1.5, [.9, .7, .9]], guns: [1.5, [.9, .7, .9]] };
// ---- a place: a room or a piece of street
const grey = (c, k) => { const l = c.r * .3 + c.g * .55 + c.b * .15; return c.setRGB(l + (c.r - l) * k, l + (c.g - l) * k, l + (c.b - l) * k); };
export class Place {
  constructor(name) { this.name = name; this.root = new THREE.Group(); this.root.name = name; this.ready = false; }
  async load(renderer, o = {}) {
    const { head, u8 } = await asset('w_' + this.name), h = this.head = head; [this.gain, this.look] = LOOK[this.name] || [1, [1, 1, 1]]; const n = h.v, at = h.geo; this.u8 = u8; const g = new THREE.BufferGeometry(), sg = h.signs.length || o.signs ? await sheet(this.name, h.signs) : null;
    if (sg) { const uv = new Int16Array(u8.buffer, at + n * 12, n * 2); for (const [v, id] of h.signs) { const r = sg.at[id]; if (!r) continue; const [a, b, c, d] = r; uv.set([a, d, c, d, c, b, a, b].map(q => Math.round(q * 8192)), v * 2); } }
    const lm = new THREE.Texture(await bitmap(u8, ...h.lm)); lm.flipY = false; lm.colorSpace = THREE.SRGBColorSpace; lm.anisotropy = 2; lm.needsUpdate = true; bufs(g, u8, at, n, h.t * 3, h.big); g.boundingSphere = new THREE.Sphere(V(h.size ? h.size[0] / 2 : 0, 2, h.size ? -h.size[1] / 2 : 0), h.size ? Math.hypot(h.size[0], h.size[1]) / 2 + 2 : 60);
    this.mat = bakedMaterial(lm, sg?.tex || null, { k: h.k, gain: this.gain, look: this.look, ...o }); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.layers.enable(1); this.root.add(this.mesh);
    if (h.glow.length) { const z = this.look[2]; for (const q of h.glow) { const l = q[6] * .3 + q[7] * .55 + q[8] * .15; for (let i = 6; i < 9; i++) q[i] = l + (q[i] - l) * z; } this.glow = glowMesh(h.glow, .55 * z); this.glow.layers.enable(1); this.root.add(this.glow); }
    if (h.glass.length) { this.glass = glassMesh(h.glass); this.root.add(this.glass); }
    const po = at + n * 28 + h.t * 3 * (h.big ? 4 : 2); this.pr = u8.subarray(po + (-po & 3) * 0 + ((4 - (h.t * 3 * (h.big ? 4 : 2)) % 4) % 4)); this.mend(); this.ready = true; renderer?.initTexture(lm); return this;
  }
  // measuring points that ended up inside a shelf or a wall are dark: they take the light of the free air next to them
  mend() { if (!this.head.grid) return; const [, , nx, , , ny, , , nz] = this.head.grid, d = this.pr, n = nx * ny * nz, b = new Float32Array(n), ok = new Uint8Array(n); for (let i = 0; i < n; i++) for (let k = 0; k < 18; k++) b[i] += d[i * 18 + k] ** 2; const med = [...b].sort((x, y) => x - y)[Math.floor(n * .7)]; for (let i = 0; i < n; i++) ok[i] = b[i] > med * .42 ? 1 : 0; const src = d.slice(0, n * 18); for (let i = 0; i < n; i++) { if (ok[i]) continue; const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / nx / ny), s = new Float32Array(18); let w = 0; for (let j = 0; j < n; j++) { if (!ok[j]) continue; const q = (j % nx - x) ** 2 + (Math.floor(j / nx / ny) - z) ** 2 + 4 * (Math.floor(j / nx) % ny - y) ** 2; if (q > 9) continue; const g = 1 / (q * q + .1); w += g; for (let k = 0; k < 18; k++) s[k] += g * src[j * 18 + k]; } if (w) for (let k = 0; k < 18; k++) d[i * 18 + k] = s[k] / w; } }
  // light in the air at a point (in the room's own space), from six sides
  light(p, out) {
    const [x0, x1, nx, y0, y1, ny, z0, z1, nz] = this.head.grid, f = (v, a, b, n) => clamp((v - a) / (b - a)) * (n - 1), X = f(p.x, x0, x1, nx), Y = f(p.y, y0, y1, ny), Z = f(p.z, z0, z1, nz), i = Math.min(nx - 2, X | 0), j = Math.min(ny - 2, Y | 0), k = Math.min(nz - 2, Z | 0), a = X - i, b = Y - j, c = Z - k, d = this.pr;
    for (let s = 0; s < 6; s++) { let r = 0, g = 0, l = 0; for (let q = 0; q < 8; q++) { const w = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c), o = (((k + (q >> 2)) * ny + j + (q >> 1 & 1)) * nx + i + (q & 1)) * 18 + s * 3; r += w * d[o] * d[o]; g += w * d[o + 1] * d[o + 1]; l += w * d[o + 2] * d[o + 2]; } const K = RANGE * this.gain / 65025; grey(out[s].setRGB(r * K, g * K, l * K), this.look[1]); }
  }
  slotLight(i, s, out) { const o = (this.head.probes + i) * 18 + s * 3, d = this.pr; const K = RANGE * this.gain; return grey(out.setRGB((d[o] / 255) ** 2 * K, (d[o + 1] / 255) ** 2 * K, (d[o + 2] / 255) ** 2 * K), this.look[1]); }
}
export { bufs, VS as BAKED_VS, FS as BAKED_FS };
