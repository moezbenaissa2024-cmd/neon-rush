// What everything shares: assets, time, the light in the air, colours on screen, and the wet-floor mirror.
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const RANGE = 4; // the brightest light a baked texel can hold

// ---- assets: each file is a small script that hands over its bytes, so it loads the same way everywhere
const box = window.NEON ??= {}, wait = {};
export function asset(name) {
  return wait[name] ??= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = `assets/${name}.js`; s.onerror = () => no(new Error('could not load ' + name));
    s.onload = () => { const a = box[name], t = atob(a.bin), u8 = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u8[i] = t.charCodeAt(i); a.bin = ''; delete box[name]; s.remove(); ok({ head: a.head, u8, arr: ([o, n, T]) => new globalThis[T](u8.buffer, o, n) }); };
    document.head.append(s);
  });
}
export const bitmap = (u8, o, n, type = 'image/webp') => createImageBitmap(new Blob([u8.subarray(o, o + n)], { type }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
export async function texture(u8, o, n, { srgb = true, aniso = 8, repeat = false } = {}) {
  const t = new THREE.Texture(await bitmap(u8, o, n)); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

// ---- uniforms every shader reads
const black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
export const U = {
  uTime: { value: 0 }, uDist: { value: 0 }, uBend: { value: V() }, uFog: { value: new THREE.Color(.30, .075, .56) }, uFogK: { value: 0 }, uExp: { value: 1 },
  uNeonA: { value: new THREE.Color(1, .12, .62) }, uNeonB: { value: new THREE.Color(.14, .45, 1) }, uGlow: { value: new THREE.Color(1, .1, .7) }, uPlayer: { value: new THREE.Vector4(0, 0, 0, 0) },
  uMir: { value: black }, uMirM: { value: new THREE.Matrix4() }, uMirK: { value: 0 }, uMirY: { value: 0 }, uEnv: { value: null }, uDrive: { value: 0 }, uBeat: { value: 0 },
};
export const shared = (o = {}) => ({ ...U, ...o });

export const GLSL = /* glsl */`
precision highp float;
uniform float uTime,uDist,uFogK,uExp,uMirK,uMirY,uDrive,uBeat; uniform vec3 uBend,uFog,uNeonA,uNeonB,uGlow; uniform vec4 uPlayer; uniform mat4 uMirM; uniform samplerCube uEnv;
vec3 bendW(vec3 w){ float d=max(0.,-w.z); w.x+=uBend.x*d*d; w.y+=uBend.y*d*d; return w; }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
// from light to screen colours (there is no picture filter afterwards, so every surface does this by itself)
vec3 tone(vec3 x){ x*=uExp; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x=mix(x,x*x*(3.-2.*x),.22); float l=dot(x,vec3(.30,.59,.11)); x=max(mix(vec3(l),x,1.12),0.); return pow(x,vec3(1./2.2)); }
vec3 fogged(vec3 c,float d){ float f=1.-exp(-pow(d*.0036*uFogK,1.5)); return mix(c,uFog*.36,f); }
// a moving picture of the neon street, for reflections while driving
vec3 street(vec3 r){ float up=smoothstep(-.15,.25,r.y); vec3 c=mix(vec3(.012,.006,.03),uFog*.25,exp(-abs(r.y)*5.)); float k=r.z/(abs(r.x)+.16);
  float st=smoothstep(.55,1.,sin(k*5.+uDist*.42))*up*(1.-smoothstep(.45,.95,r.y)), st2=smoothstep(.8,1.,sin(k*11.-1.3+uDist*.42))*up*(1.-smoothstep(.2,.7,r.y));
  c+=st*mix(uNeonB,uNeonA,smoothstep(-.2,.2,r.x))*1.5+st2*mix(vec3(1.,.55,.15),uNeonB,smoothstep(-.2,.2,r.x))*.9;
  float lamp=smoothstep(.72,1.,sin(r.z/(r.y+.2)*7.+uDist*.21))*smoothstep(.62,.9,r.y); return c+lamp*vec3(1.1,.75,1.3); }
vec3 around(vec3 r,float ro){ return uDrive>.5?street(r):textureLod(uEnv,vec3(-r.x,r.yz),ro*6.5).rgb; }
// light measured in the air, from six directions
#ifdef DYN
uniform vec3 uAmb[6];
vec3 amb(vec3 n){ vec3 q=n*n; return q.x*(n.x<0.?uAmb[1]:uAmb[0])+q.y*(n.y<0.?uAmb[3]:uAmb[2])+q.z*(n.z<0.?uAmb[5]:uAmb[4]); }
vec3 lit(vec3 alb,vec3 N,vec3 E,float ro,float me){ float nv=max(dot(N,E),0.); vec3 F0=mix(vec3(.04),alb,me), F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.), R=reflect(-E,N);
  vec3 a=(uAmb[0]+uAmb[1]+uAmb[2]+uAmb[3]+uAmb[4]+uAmb[5])/6.; vec3 s=mix(around(R,ro),amb(R),.35+.4*ro); return alb*(1.-me)*amb(N)+s*F*(.35+.65*(1.-ro)); }
#endif
`;
export const dyn = () => ({ uAmb: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Color(.4, .35, .5)) } });
// our own material: plain GLSL with the shared helpers in front
export function material(vs, fs, o = {}) {
  const { uniforms = {}, dynamic = false, defines = {}, ...rest } = o;
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...(dynamic ? dyn() : {}), ...uniforms }, defines: { ...(dynamic ? { DYN: '' } : {}), ...defines }, vertexShader: GLSL + vs, fragmentShader: GLSL + 'out vec4 o_;\n' + fs, ...rest });
}

// ---- the mirror under the wet street and the polished floors: one small picture for both eyes
export class Mirror {
  constructor(size = 1024) {
    this.rt = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType, depthBuffer: true });
    this.cam = new THREE.PerspectiveCamera(104, 1, .15, 1500); this.cam.layers.set(1); this.cam.matrixAutoUpdate = false; this.f = V(); this.u = V(); this.r = V(); this.p = V(); this.on = true;
  }
  render(renderer, scene, head) { // head: matrix of the point between the eyes
    if (!this.on) { U.uMirK.value = 0; return; }
    const { f, u, r, p, cam } = this, e = head.elements, Y = U.uMirY.value; p.setFromMatrixPosition(head); f.set(-e[8], -e[9], -e[10]); u.set(e[4], e[5], e[6]);
    p.y = 2 * Y - p.y; f.y = -f.y; u.y = -u.y; r.crossVectors(f, u).normalize(); u.crossVectors(r, f).normalize(); cam.matrix.makeBasis(r, u, f.clone().negate()).setPosition(p); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert();
    U.uMirM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const xr = renderer.xr.enabled, t = renderer.getRenderTarget(), au = renderer.autoClear; renderer.xr.enabled = false; U.uMir.value = black; U.uMirK.value = 0; renderer.autoClear = true;
    renderer.setRenderTarget(this.rt); renderer.render(scene, cam); renderer.setRenderTarget(t); renderer.xr.enabled = xr; renderer.autoClear = au; U.uMir.value = this.rt.texture; U.uMirK.value = 1;
  }
}

// ---- mirrors on a wall: the room seen from behind the glass, drawn sharp and only for the glass
export class Glass {
  constructor(root, x, y, zs, w = 2560, h = 896, f = 1) { this.f = f; // f: which way it faces
    // plane x = const of root's space, facing +x
    this.y = y; this.z = [Math.min(...zs.flat()) - .12, Math.max(...zs.flat()) + .12]; this.x = x; this.root = root; this.m = new THREE.Matrix4(); this.rt = new THREE.WebGLRenderTarget(w, h, { samples: 2, depthBuffer: true, type: THREE.UnsignedByteType }); this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.cam.layers.set(0); this.cam.layers.enable(3); this.p = V();
    const p = [], ix = []; for (const [a, b] of zs) { const k = p.length / 3; p.push(x, y[0], b, x, y[0], a, x, y[1], a, x, y[1], b); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.k = { value: 0 }; this.mesh = new THREE.Mesh(g, material(`out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, `in vec3 vP; uniform sampler2D uG; uniform mat4 uGM; uniform float uGK; void main(){ vec3 E=normalize(cameraPosition-vP), R=reflect(-E,vec3(1.,0.,0.)); vec4 q=uGM*vec4(vP+R*1.6,1.); vec3 c=texture(uG,q.xy/q.w*.5+.5).rgb*.94; o_=vec4(uGK>.5?c:pow(around(R,.05)*.8,vec3(1./2.2)),1.); }`, { uniforms: { uG: { value: this.rt.texture }, uGM: { value: this.m }, uGK: this.k }, side: THREE.DoubleSide })); root.add(this.mesh);
  }
  render(r, scene, eye) {
    const o = this.root.position, X = o.x + this.x, f = this.f, d = (eye.x - X) * f; if (d < .02 || d > 11) { this.k.value = 0; return; } const { cam, p } = this; p.set(X - d * f, eye.y, eye.z); const z0 = o.z + this.z[0], z1 = o.z + this.z[1], y0 = o.y + this.y[0] - .02, y1 = o.y + this.y[1] + .02, n = d + .012, s = n / d;
    cam.matrixWorld.makeBasis(b1.set(0, 0, f), b2.set(0, 1, 0), b3.set(-f, 0, 0)).setPosition(p); cam.matrix.copy(cam.matrixWorld); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.projectionMatrix.makePerspective((f > 0 ? z0 - p.z : p.z - z1) * s, (f > 0 ? z1 - p.z : p.z - z0) * s, (y1 - p.y) * s, (y0 - p.y) * s, n, 400); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const xr = r.xr.enabled, t = r.getRenderTarget(), k0 = U.uMirK.value; r.xr.enabled = false; U.uMirK.value = 0; this.mesh.visible = false; cam.matrixWorldAutoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); r.setRenderTarget(t); r.xr.enabled = xr; U.uMirK.value = k0; this.mesh.visible = true; this.k.value = 1;
  }
}
const b1 = V(), b2 = V(), b3 = V();

// ---- seeded random
export function rng(seed) {
  let a = seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r(); r.pick = (l) => l[Math.floor(r() * l.length)]; return r;
}
