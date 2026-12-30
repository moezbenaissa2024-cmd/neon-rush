// Everything you can take: packs on the shelves (one mesh per store), sharper copies close to you, and the full-detail one in your hand.
import { THREE, V, U, RANGE, material, asset, texture, clamp } from './core.js';
import { BAKED_VS, BAKED_FS, TEX, bakedMaterial } from './world.js';
import { GOODS } from './goods.js';

const Q = (x = 0, y = 0, z = 0, w = 1) => new THREE.Quaternion(x, y, z, w);
// simple solid used for gripping and for resting on things
const ROUND = new Set('round kfcCup hardCup kfcBucket sauce bat tube soup tuna chef coffeecan tasters nitric fuel orgwhey nesquik tonicA tonicB bowls muffin bagel donutP donutS donutC can slim water cola noodles cup softcup popcorn boba spray bottle lolli bun ramen rice cone sundae cupcakeC cupcakeV yoyo partyhat tophat'.split(' ')), BALL = new Set('lemon peach pear plum strawberry apple orange avocado kiwi lime lychee pomegranate gummy duck cotton teddy chibi globe'.split(' '));
let DATA = null; const GEO = new Map();
export async function loadItems() { DATA = {}; for (const n of ['items', 'arms', 'food', 'diner', 'mallfill', 'kfcshop']) { const { head, u8 } = await asset(n); for (const k in head.items) DATA[k] = Object.assign(head.items[k], { kind: k, u8 }); } }
export const isItem = (kind) => kind.split('.')[0] in DATA;
export const sizeOf = (kind) => DATA[kind.split('.')[0]]?.size || [.1, .1, .1];
export const shapeOf = (kind) => { const k = kind.split('.')[0]; return ROUND.has(k) ? 1 : BALL.has(k) ? 2 : 0; };
export function rawGeo(kind, lod) { const d = DATA[kind.split('.')[0]], e = d[lod], b = d.u8.buffer; return { v: e.v, t: e.t, K: e.K, pos: new Int16Array(b, e.p, e.v * 4), nor: new Int8Array(b, e.n, e.v * 4), uv: new Uint16Array(b, e.u, e.v * 2), idx: new Uint16Array(b, e.i, e.t * 3) }; }
export function itemGeo(kind, lod = 'near') {
  const k = kind.split('.')[0] + lod; if (GEO.has(k)) return GEO.get(k); const r = rawGeo(kind, lod), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(r.pos, 4), 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(r.nor, 4), 3, 0, true)); g.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2, true)); if (DATA[kind.split('.')[0]].fill) g.setAttribute('aW', new THREE.InterleavedBufferAttribute(g.attributes.position.data, 1, 3)); g.setIndex(new THREE.BufferAttribute(r.idx, 1)); g.K = r.K; GEO.set(k, g); return g;
}

// ---- close by: many copies of one kind in one draw, each with its own light
const NV = /* glsl */`uniform float uK; in vec4 iA,iB,iC,iL0,iL1,iL2,iL3,iL4,iL5; out vec3 vP,vN,vL; out vec2 vU; flat out vec2 vI;
void main(){ vec4 q=vec4(position/uK,1.); vec4 w=modelMatrix*vec4(dot(iA,q),dot(iB,q),dot(iC,q),1.); vP=w.xyz; vec3 n=normalize(mat3(modelMatrix)*vec3(dot(iA.xyz,normal),dot(iB.xyz,normal),dot(iC.xyz,normal))), s=n*n; vN=n; vU=uv;
 vL=(s.x*(n.x<0.?iL1.rgb*iL1.rgb:iL0.rgb*iL0.rgb)+s.y*(n.y<0.?iL3.rgb*iL3.rgb:iL2.rgb*iL2.rgb)+s.z*(n.z<0.?iL5.rgb*iL5.rgb:iL4.rgb*iL4.rgb))*${RANGE.toFixed(1)}; vI=vec2(floor(iL0.a*255.+.5),iL1.a); gl_Position=projectionMatrix*viewMatrix*vec4(bendW(w.xyz),1.); }`;
const NF = /* glsl */`precision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uGl; in vec3 vP,vN,vL; in vec2 vU; flat in vec2 vI;
void main(){ vec3 N=normalize(vN),E=normalize(cameraPosition-vP),al=texture(uTex,vec3(vU,vI.x),-.8).rgb; al=clamp(al+(al-texture(uTex,vec3(vU,vI.x),1.6).rgb)*.55,0.,1.); float nv=max(0.,dot(N,E)),fr=pow(1.-nv,4.); vec3 c=al*vL+around(reflect(-E,N),1.-uGl)*uGl*(.05+.6*fr)*min(vec3(1.),vL*1.5+.2);
 c+=vI.y*(uGlow*(.10+1.5*pow(1.-nv,2.2))+al*.25); o_=vec4(tone(c),1.); }`;
const GLOSS = { pistol: .5, revolver: .6, akm: .45, m4: .4, rifle: .4, shotgun: .45, katana: .6, saber: .6, machete: .5, knife: .5, dagger: .7, gold: .85, round: .8, crowbar: .45, cap: .4, can: .75, slim: .75, chips: .6, choco: .5, water: .6, cola: .6, tube: .4, soup: .6, tuna: .6, spam: .6, chef: .6, coffeecan: .6, butterf: .6, tonicA: .6, tonicB: .6, shampooA: .5, mustard: .5, nitric: .5, juice: .35, milk: .3, apple: .55, lolli: .6, gummy: .6, crown: .8, viking: .5, samurai: .5, moto: .75, shades: .7, duck: .55, cube: .45, dryer: .6, scissors: .7, razor: .8, spray: .6, donutP: .5, donutS: .45, donutC: .5, boba: .5, sundae: .5 };
class Batch {
  constructor(kind, scene) {
    this.kind = kind; this.cap = 0; this.n = 0; const src = itemGeo(kind, 'mid'), g = this.g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, src.attributes[a]); this.grow(24);
    this.mesh = new THREE.Mesh(g, material(NV, NF, { uniforms: { uTex: TEX.uTex, uK: { value: src.K }, uGl: { value: GLOSS[kind] ?? .22 } } })); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  grow(c) { const m = new Float32Array(c * 12), l = new Uint8Array(c * 24); if (this.m) { m.set(this.m); l.set(this.l); } this.m = m; this.l = l; this.cap = c; const a = this.im = new THREE.InstancedInterleavedBuffer(m, 12), b = this.il = new THREE.InstancedInterleavedBuffer(l, 24); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC'].forEach((k, i) => this.g.setAttribute(k, new THREE.InterleavedBufferAttribute(a, 4, i * 4))); for (let i = 0; i < 6; i++) this.g.setAttribute('iL' + i, new THREE.InterleavedBufferAttribute(b, 4, i * 4, true)); }
  put(it) { if (this.n === this.cap) this.grow(this.cap * 2); const e = it.mat.compose(it.p, it.q, it.s).elements, m = this.m, l = this.l, o = this.n * 12, k = this.n * 24; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[o + r * 4 + c] = e[c * 4 + r]; for (let s = 0; s < 6; s++) { const c = it.lt[s]; l[k + s * 4] = Math.sqrt(clamp(c.r / RANGE)) * 255; l[k + s * 4 + 1] = Math.sqrt(clamp(c.g / RANGE)) * 255; l[k + s * 4 + 2] = Math.sqrt(clamp(c.b / RANGE)) * 255; } l[k + 3] = it.layer; l[k + 7] = it.hot * 255; this.n++; }
  flush() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.im.needsUpdate = this.il.needsUpdate = true; }
}

// ---- in your hand: 1024-pixel picture, fine surface, bites, an open bag
const HV = /* glsl */`uniform float uK,uOpen; uniform vec3 uSize; out vec3 vP,vN,vO; out vec2 vU;
#ifdef BAG
in vec4 aBag;
#endif
#ifdef FILL
in float aW; uniform float uLeft;
#endif
void main(){ vec3 p=position/uK, n=normal;
#ifdef BAG
 float o=uOpen*aBag.w; p+=aBag.xyz*o; n=normalize(n+vec3(0.,-.5*o*sign(n.z)*0.,0.));
#endif
#ifdef FILL
 if(aW>.5) p.y=max(uSize.y*.03,p.y-(1.-uLeft)*uSize.y*.9); if(aW>.5&&uLeft<.02) p*=0.;
#endif
 vO=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(bendW(w.xyz),1.); }`;
const HF = /* glsl */`uniform sampler2D uMap,uNR; uniform vec4 uBite[6]; uniform vec3 uIn,uSize; uniform float uHot,uFade,uOpen; uniform vec2 uGore; in vec3 vP,vN,vO; in vec2 vU; uniform mat4 modelMatrix;
void main(){ bool in_=false; vec3 bn=vec3(0.); float edge=1.; for(int i=0;i<6;i++){ if(uBite[i].w<=0.) continue; vec3 d=vO-uBite[i].xyz; float an=atan(d.y,d.x)*7.+atan(d.z,d.x)*5.; float r=uBite[i].w*(1.+.07*sin(an)), l=length(d); if(l<r) discard; edge=min(edge,(l-r)*260.); }
 vec3 al=texture(uMap,vU,-.8).rgb; al=clamp(al+(al-texture(uMap,vU,1.6).rgb)*.45,0.,1.); vec3 E=normalize(cameraPosition-vP),N=normalize(vN); float ro=.8,me=0.;
 if(!gl_FrontFacing){
#ifdef BAG
  al=vec3(.62,.60,.70); N=-N; ro=.32; me=.75;
#else
  // looking through a bite at the far side of the shell: paint it as the inside of the food
  float b=9.; vec3 q=vec3(0.,1.,0.); for(int i=0;i<6;i++){ if(uBite[i].w<=0.) continue; vec3 d=vO-uBite[i].xyz; float s=length(d)-uBite[i].w; if(s<b){ b=s; q=-normalize(d); } } N=normalize(mat3(modelMatrix)*q); float g=vn(vO.xy*900.)*.5+vn(vO.zy*700.)*.5; al=uIn*(.72+.5*g); ro=.9;
#endif
 } else { vec3 t=texture(uNR,vU).rgb; me=step(.5,t.b); ro=clamp((t.b-me*.502)/.49,.08,1.); vec2 h=(t.rg*2.-1.); vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 du1=dFdx(vU),du2=dFdy(vU); vec3 p2=cross(dp2,N),p1=cross(N,dp1),T=p2*du1.x+p1*du2.x,B=p2*du1.y+p1*du2.y; float im=inversesqrt(max(dot(T,T),dot(B,B))+1e-20); N=normalize(T*im*h.x-B*im*h.y+N*sqrt(max(.05,1.-dot(h,h)))); al*=mix(.55,1.,smoothstep(0.,1.,edge)); }
 if(uGore.x>0.){ float n=vn(vO.xy*vec2(70.,24.))*.5+vn(vO.zy*vec2(150.,60.)+3.)*.3+vn(vO.xy*vec2(260.,120.))*.2, t=smoothstep(uGore.y,uGore.y+.05,vO.y); float k=smoothstep(.62-uGore.x*.42,.66-uGore.x*.42,n*t); al=mix(al,vec3(.17,.004,.004)*(.7+.6*n),k); me*=1.-k; ro=mix(ro,.18,k); }
 vec3 c=lit(al,N,E,ro,me*.8); float nv=max(0.,dot(N,E)); c+=uHot*uGlow*(.05+1.2*pow(1.-nv,2.5)); o_=vec4(tone(c),1.); }`;
const INSIDE = { roastK: 'f3e3c4', letK: 'dcecb0', tomK: 'd8402c', potK: 'f0dc9c', oniK: 'f6f1dc', rollK: 'f6e8c8', twister: 'f6ead0', chickSand: 'f4e2bc', hotdog: 'f0d8a8', churro: 'f2d49a', pizzaS: 'f4e0b0', pizza: 'f4e0b0', waffle: 'f6e0a8', zinger: 'f3dcae', starburger: 'c98a4a', drum: 'fbeed6', apple: 'fff0c0', orange: 'ffa638', banana: 'fff2c4', pineapple: 'ffdf60', sandwich: 'f4dcae', sub: 'f6e2b8', croissant: 'ffe9b8', donutP: 'f7d9a0', donutS: 'f7d9a0', donutC: '7a4a2a', cupcakeC: '5a3018', cupcakeV: 'ffe6b0', cone: 'ffb8c8', sundae: 'fff0e0', cakeS: 'ffe2c0', cheese: 'fff0b8', cakeC: '5a2c16', cotton: 'ffd0ea', cookie: 'd9a35a', burger: 'c98a4a', bun: 'fff6e4', nigiri: 'ffffff', maki: 'ffffff', lobster: 'fff0e4', choco: '4a2412', lolli: 'ff9ad0', gummy: 'ff5a78' };
const PARTS = ['slide', 'mag', 'trig']; export const partBox = (kind, p) => DATA[kind]?.[p]?.box; export const dataOf = (kind) => DATA[kind];
const texCache = new Map(); // sharp pictures, kept for the last few things you held
const load = (k, u8, o, n, opt) => { let t = texCache.get(k); if (!t) { t = texture(u8, o, n, opt); texCache.set(k, t); if (texCache.size > 40) { const [f] = texCache.keys(); texCache.get(f).then(x => { if (!x.used) { x.dispose(); texCache.delete(f); } }); } } return t; };
export async function heroMesh(kind, open = false) {
  const k = kind.split('.')[0], e = DATA[k], [map, nr] = await Promise.all([load('c' + kind, e.u8, ...e.tex[kind] || e.tex[k] || Object.values(e.tex)[0], { aniso: 12 }), load('n' + k, e.u8, ...e.nr, { srgb: false, aniso: 6 })]); map.used = (map.used || 0) + 1; nr.used = (nr.used || 0) + 1;
  const bag = open && k === 'chips', g = bag ? openBag() : itemGeo(k), m = new THREE.Mesh(g, material(HV, HF, { dynamic: true, side: THREE.DoubleSide, defines: bag ? { BAG: '' } : e.fill ? { FILL: '' } : {}, uniforms: { uK: { value: g.K }, uMap: { value: map }, uNR: { value: nr }, uBite: { value: [...Array(6)].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uIn: { value: new THREE.Color('#' + (INSIDE[k] || 'fff0d8')) }, uSize: { value: V(...e.size) }, uHot: { value: 0 }, uFade: { value: 1 }, uOpen: { value: 0 }, uLeft: { value: 1 }, uGore: { value: new THREE.Vector2() } } })); m.frustumCulled = false; m.kind = kind; for (const p of PARTS) if (e[p]) { const o = m[p] = new THREE.Mesh(itemGeo(k, p), m.material); o.frustumCulled = false; m.add(o); } m.free = () => { map.used--; nr.used--; m.material.dispose(); m.removeFromParent(); }; return m;
}
// the chip bag with its top torn off: the two sides can bow apart
let BAG = null; function openBag() {
  if (BAG) return BAG; const r = rawGeo('chips', 'near'), [w, h, d] = DATA.chips.size, K = r.K, cut = (x) => h * .865 + Math.abs(((x / .011) % 1 + 1) % 1 - .5) * .007, P = [], N = [], T = [], I = [], F = [];
  const v = (i) => [r.pos[i * 4] / K, r.pos[i * 4 + 1] / K, r.pos[i * 4 + 2] / K, r.nor[i * 4] / 127, r.nor[i * 4 + 1] / 127, r.nor[i * 4 + 2] / 127, r.uv[i * 2] / 65535, r.uv[i * 2 + 1] / 65535], add = (q, fr) => { P.push(q[0], q[1], q[2]); N.push(q[3], q[4], q[5]); T.push(q[6], q[7]); F.push(fr); return P.length / 3 - 1; }, mid = (a, b) => { const fa = a[1] - cut(a[0]), fb = b[1] - cut(b[0]), t = fa / (fa - fb); return a.map((x, i) => x + (b[i] - x) * t); };
  for (let i = 0; i < r.t; i++) { const q = [0, 1, 2].map(k => v(r.idx[i * 3 + k])), z = (q[0][5] + q[1][5] + q[2][5]) >= 0 ? 1 : -1, o = []; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], ia = a[1] <= cut(a[0]), ib = b[1] <= cut(b[0]); if (ia) o.push(a); if (ia !== ib) o.push(mid(a, b)); } for (let k = 1; k + 1 < o.length; k++) I.push(add(o[0], z), add(o[k], z), add(o[k + 1], z)); }
  const n = P.length / 3, B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], u = clamp(1 - (x / (w * .5)) ** 2), t = clamp((y - h * .42) / (h * .45)), k = t * t; B.set([-x * .22 * k, -.012 * k * u, F[i] * (.036 * Math.sqrt(u) * k) - P[i * 3 + 2] * .35 * k, 1], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aBag', new THREE.BufferAttribute(B, 4)); g.setIndex(I); g.K = 1; return BAG = g;
}

// ---- one thing
export class Item {
  constructor(id, kind, store) { this.id = id; this.kind = kind; this.k = kind.split('.')[0]; this.store = store; this.p = V(); this.q = Q(); this.s = V(1, 1, 1); this.mat = new THREE.Matrix4(); this.lt = [0, 1, 2, 3, 4, 5].map(() => new THREE.Color(.5, .45, .6)); this.layer = TEX.layer.get(kind) ?? TEX.layer.get(this.k) ?? 0; this.hot = 0; this.state = 'shelf'; this.home = { p: V(), q: Q() }; this.v = V(); this.w = V(); this.size = sizeOf(kind); this.shape = shapeOf(kind); this.good = GOODS[this.k] || {}; if (this.good.kg) this.mass = this.good.kg; this.reset(); }
  reset() { this.ammo = this.good.cap ?? 0; this.slot = null; this.paid = false; this.open = 0; this.left = 1; this.bites = 0; this.pk = 0; this.holder = null; this.tag = ''; }
  center(o = V()) { return o.set(0, this.size[1] / 2, 0).applyQuaternion(this.q).add(this.p); }
  get loose() { return this.state !== 'shelf' && this.state !== 'gone'; }
}

// ---- all things of a store on their shelves, as one mesh seen from further away
class Shelf {
  constructor(place, items) {
    this.items = items; let v = 0, t = 0; for (const it of items) { const r = rawGeo(it.kind, 'far'); v += r.v; t += r.t; } const S = place.head.size, K = 32000 / Math.max(...S), pos = new Int16Array(v * 4), nor = new Int8Array(v * 4), uv = new Int16Array(v * 2), uv2 = new Uint16Array(v * 2), col = new Uint8Array(v * 4), lit = new Uint8Array(v * 4), id = new Uint16Array(v), idx = new Uint32Array(t * 3), c = [0, 1, 2, 3, 4, 5].map(() => new THREE.Color()); let a = 0, b = 0;
    items.forEach((it, i) => { const r = rawGeo(it.kind, 'far'), h = it.local, cy = Math.cos(h.yaw), sy = Math.sin(h.yaw); for (let s = 0; s < 6; s++) place.slotLight(i, s, c[s]); for (let j = 0; j < r.v; j++) { const x = r.pos[j * 4] / r.K, y = r.pos[j * 4 + 1] / r.K, z = r.pos[j * 4 + 2] / r.K, nx = r.nor[j * 4] / 127, ny = r.nor[j * 4 + 1] / 127, nz = r.nor[j * 4 + 2] / 127, ax = nx * cy + nz * sy, az = -nx * sy + nz * cy, o = (a + j) * 4; pos[o] = (h.x + x * cy + z * sy) * K; pos[o + 1] = (h.y + y) * K; pos[o + 2] = (h.z - x * sy + z * cy) * K; nor[o] = ax * 127; nor[o + 1] = ny * 127; nor[o + 2] = az * 127; nor[o + 3] = (GLOSS[it.k] ?? .15) * 60; uv[(a + j) * 2] = r.uv[j * 2] / 65535 * 8192; uv[(a + j) * 2 + 1] = r.uv[j * 2 + 1] / 65535 * 8192; col[o] = col[o + 1] = col[o + 2] = 255;
      const X = c[ax < 0 ? 1 : 0], Y = c[ny < 0 ? 3 : 2], Z = c[az < 0 ? 5 : 4], wx = ax * ax, wy = ny * ny, wz = az * az; ['r', 'g', 'b'].forEach((q, n) => { lit[o + n] = Math.pow(clamp((X[q] * wx + Y[q] * wy + Z[q] * wz) / RANGE), 1 / 2.2) * 255; }); lit[o + 3] = it.layer; id[a + j] = i; } for (let j = 0; j < r.t * 3; j++) idx[b + j] = r.idx[j] + a; a += r.v; b += r.t * 3; });
    const g = new THREE.BufferGeometry(), P = new THREE.InterleavedBuffer(pos, 4), N = new THREE.InterleavedBuffer(nor, 4), at = (k, q, n, z) => g.setAttribute(k, new THREE.BufferAttribute(q, n, z)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 3, 0)); g.setAttribute('aKin', new THREE.InterleavedBufferAttribute(P, 1, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(N, 3, 0, true)); g.setAttribute('aGlo', new THREE.InterleavedBufferAttribute(N, 1, 3, true)); at('uv', uv, 2); at('uv2', uv2, 2, true); at('aCol', col, 4, true); at('aLit', lit, 4, true); at('aId', id, 1); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(V(S[0] / 2, 1.2, -S[1] / 2), Math.hypot(S[0], S[1]) / 2);
    this.vis = new Uint8Array(64 * Math.max(1, Math.ceil(items.length / 64))).fill(255); this.tex = new THREE.DataTexture(this.vis, 64, this.vis.length / 64, THREE.RedFormat); this.tex.needsUpdate = true; const m = bakedMaterial(null, null, { k: K, defines: { ITEMS: '' }, uniforms: { uVis: { value: this.tex } } }); this.mesh = new THREE.Mesh(g, m); this.mesh.layers.enable(1); place.root.add(this.mesh); this.dirty = false;
  }
  show(i, on) { const v = on ? 255 : 0; if (this.vis[i] !== v) { this.vis[i] = v; this.dirty = true; } }
  flush() { if (this.dirty) { this.dirty = false; this.tex.needsUpdate = true; } }
}

export class Items {
  constructor(root) { this.root = root; this.batches = new Map(); this.stores = new Map(); this.by = new Map(); this.loose = new Set(); this.close = new Set(); this.at = V(1e9); this.t = 0; this.heroes = new Map(); this.R = 1.6; }
  addStore(place) {
    const L = place.head.slots.map((s, i) => { const it = new Item(place.name + ':' + i, s[0], place); it.i = i; it.local = { x: s[1], y: s[2], z: s[3], yaw: s[4] }; it.tag = it.tag0 = s[5]; for (let k = 0; k < 6; k++) place.slotLight(i, k, it.lt[k]); it.lt0 = it.lt.map(c => c.clone()); this.by.set(it.id, it); return it; });
    const S = { place, items: L, shelf: L.length ? new Shelf(place, L) : null }; this.stores.set(place.name, S); this.placeHomes(S); return S;
  }
  // where the shelves are in the street
  placeHomes(S) { const m = S.place.root.matrix, r = S.place.root; r.updateMatrix(); const rq = r.quaternion, y = V(0, 1, 0); for (const it of S.items) { it.home.p.set(it.local.x, it.local.y, it.local.z).applyMatrix4(m); it.home.q.setFromAxisAngle(y, it.local.yaw).premultiply(rq); if (it.state === 'shelf') { it.p.copy(it.home.p); it.q.copy(it.home.q); } this.turnLight(it, rq); } }
  turnLight(it, rq) { const a = Math.round(2 * Math.atan2(rq.y, rq.w) / (Math.PI / 2)) & 3, m = [[0, 1, 2, 3, 4, 5], [4, 5, 2, 3, 1, 0], [1, 0, 2, 3, 5, 4], [5, 4, 2, 3, 0, 1]][a]; for (let s = 0; s < 6; s++) it.lt[s].copy(it.lt0[m[s]]); }
  batch(k) { let b = this.batches.get(k); if (!b) this.batches.set(k, b = new Batch(k, this.root)); return b; }
  update(dt, eye, active) { // eye: where you are (street space); active: names of the stores that are drawn
    this.t -= dt; const moved = eye.distanceToSquared(this.at) > .05; if (moved || this.t < 0 || this.dirty) { this.t = .4; this.dirty = false; this.at.copy(eye); const old = this.close; this.close = new Set(); const R2 = this.R * this.R; for (const [n, S] of this.stores) { if (!active.has(n) || !S.shelf) continue; for (const it of S.items) { const s = it.state === 'shelf', near = s && it.p.distanceToSquared(eye) < R2; if (near) this.close.add(it); S.shelf.show(it.i, s && !near); } S.shelf.flush(); } }
    for (const b of this.batches.values()) b.n = 0; for (const it of this.close) if (it.state === 'shelf') this.batch(it.k).put(it); for (const it of this.loose) if (it.state !== 'gone' && !it.hero?.visible) this.batch(it.k).put(it); for (const b of this.batches.values()) b.flush();
  }
  take(it) { if (it.state === 'shelf') { this.loose.add(it); this.dirty = true; } }
  back(it) { this.dropHero(it); it.reset(); it.tag = it.tag0; it.state = 'shelf'; it.s.set(1, 1, 1); it.p.copy(it.home.p); it.q.copy(it.home.q); this.turnLight(it, it.store.root.quaternion); this.loose.delete(it); this.dirty = true; }
  gone(it) { this.dropHero(it); it.state = 'gone'; this.loose.delete(it); this.dirty = true; }
  async hero(it, open = false) { const key = open ? 'o' : 'c'; if (it.heroKey === key) return it.hero; it.heroKey = key; const m = await heroMesh(it.kind, open); if (it.heroKey !== key || !it.loose) { m.free(); return null; } it.hero?.free(); it.hero = m; m.visible = true; this.root.add(m); return m; }
  dropHero(it) { it.heroKey = null; it.hero?.free(); it.hero = null; }
}
