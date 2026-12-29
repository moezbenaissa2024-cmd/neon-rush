// Inside the car: racing wheel, gloved hands that really hold it, quilted leather and carbon panels with light lines,
// the instruments (dash.js) and a disco ball. Drawn in its own layer after the city, so nothing outside can poke in.
import * as THREE from 'three';
import { GLSL, bendify, shared } from './common.js';
function unpack(pack) {
  const s = atob(pack.bin), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); pack.bin = ''; const T = { Int16Array, Int8Array, Uint8Array, Uint16Array, Uint32Array }, arr = ([o, n, t]) => new T[t](u8.buffer, o, n), img = new Image(), tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8; img.onload = () => { tex.needsUpdate = true; }; img.src = pack.skin; pack.skin = '';
  const geo = (m, G = THREE.BufferGeometry) => { const g = new G(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(arr(m.pos), x => x / m.k), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(arr(m.nor), x => x / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(arr(m.uv), 2, true)); g.setIndex(new THREE.BufferAttribute(arr(m.idx), 1)); return g; }; return { tex, geo, arr };
}
import { Dash } from './dash.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TILT = .354;
const LIT = 'float lm_=pow(.5+.5*cos((uDist-vRW.z)*.2618+3.14),5.); vec3 nw_=inverseTransformDirection(normal,viewMatrix); totalEmissiveRadiance+=diffuseColor.rgb*(uNeonA*max(0.,-nw_.x)*(.3+lm_)+uNeonB*max(0.,nw_.x)*(.3+lm_)+vec3(.8,.6,1.)*max(0.,nw_.y)*(.25+lm_))*.55;';

// a soft light from the windscreen so stitching and folds stay readable at night
const KEY = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,1.12)*(.08+.8*pow(max(0.,dot(nw_,normalize(vec3(.25,.75,-.6)))),1.5));';

// Leather, carbon and trim are drawn by formula, so they stay sharp however close you look. sp_: place on the surface in metres
const SURF = /* glsl */`varying vec2 vSp; varying vec3 vOb,vLw; varying float vKd; uniform float uGloss,uParty,uKind;
float seam_(vec2 p,out float al){ vec2 q=mat2(.7071,.7071,-.7071,.7071)*p/.040, f=abs(fract(q)-.5); al=(f.x>f.y?q.y:q.x)*.040; return (.5-max(f.x,f.y))*.040; }
float high_(vec2 p,float k,float px){ if(k<1.5){ float a,d=seam_(p,a); return .0030*(1.-exp(-d/.0050))+(vn(p*420.)-.5)*.00016*smoothstep(.0022,.0008,px); }
  if(k<2.5){ vec2 q=p/.0046, i=floor(q), f=fract(q)-.5; return .00020*(mod(i.x+i.y,4.)<1.5?cos(f.x*2.9):cos(f.y*2.9))*smoothstep(.0042,.0014,px); } return 0.; }
vec3 bump_(vec3 pos,vec3 N,vec2 h){ vec3 a=dFdx(pos), b=dFdy(pos), r=cross(b,N), s=cross(N,a); float d=dot(a,r); return normalize(abs(d)*N-sign(d)*(h.x*r+h.y*s)); }`;
const SURF_N = /* glsl */`vec3 smooth_=normal; float kd_=floor(vKd+.5), px_=max(length(dFdx(vSp)),length(dFdy(vSp))); { float h_=high_(vSp,kd_,px_); normal=bump_(-vViewPosition,normal,vec2(high_(vSp+dFdx(vSp),kd_,px_)-h_,high_(vSp+dFdy(vSp),kd_,px_)-h_)); }`;
const SURF_E = /* glsl */`vec3 glo_=uGlow/max(.3,max(uGlow.r,max(uGlow.g,uGlow.b))), nw_=inverseTransformDirection(normal,viewMatrix), ns_=inverseTransformDirection(smooth_,viewMatrix); float lm_=pow(.5+.5*cos((uDist-vRW.z)*.2618+3.14),5.);
  if(kd_<1.5){ float al_,d_=seam_(vSp,al_), w_=px_*.75, st_=(1.-smoothstep(.0007-w_*.5,.0007+w_,d_))*smoothstep(.0,.12,abs(fract(al_/.0062)-.5)-.10); st_*=min(1.,.0016/px_); diffuseColor.rgb*=.55+.45*smoothstep(0.,.004,d_); diffuseColor.rgb=mix(dot(diffuseColor.rgb,vec3(1.3))*vec3(1.,.60,.38)+vec3(.012,.007,.004),vec3(.42,.34,.27),st_*.85); }
  else if(kd_<2.5){ vec2 i_=floor(vSp/.0046); diffuseColor.rgb*=mix(.8,mod(i_.x+i_.y,4.)<1.5?1.25:.55,smoothstep(.0042,.0014,px_)); }
  float ll_=length(vLw); vec3 li_=vec3(0.); if(ll_>.0001) li_+=vec3(1.,.9,.78)*.35*ll_*(.18+.82*max(0.,dot(nw_,vLw/ll_)));
  li_+=.62*(uNeonA*max(0.,-nw_.x)*(.25+lm_)+uNeonB*max(0.,nw_.x)*(.25+lm_)+vec3(.8,.6,1.)*max(0.,nw_.y)*(.22+lm_))+vec3(1.,.93,1.12)*(.05+.55*pow(max(0.,dot(nw_,normalize(vec3(.25,.75,-.6)))),1.5));
  totalEmissiveRadiance+=diffuseColor.rgb*li_*1.5; vec3 vw_=normalize(vRW-cameraPosition); float fr_=pow(1.-max(0.,-dot(ns_,vw_)),4.); totalEmissiveRadiance+=street(reflect(vw_,ns_))*(.035+fr_*.55)*uGloss;
  if(uParty>.01){ vec3 bd=normalize(vOb-vec3(0.,1.31,1.1)); vec2 dg=vec2(atan(bd.x,bd.z)*2.6+uTime*.9,bd.y*7.+uTime*.25), dc=floor(dg); float dr=h21(dc); totalEmissiveRadiance+=uParty*smoothstep(.34,.2,length(fract(dg)-.5))*step(.35,dr)*(.5+.5*cos(6.283*(dr*3.+vec3(0.,.33,.67))))*.55; }`;

export class Cabin {
  // nova: the car's own space (z forward, driver looks along +z, so the driver's right is -x)
  constructor(nova, steerAt, glowMat) {
    this.root = new THREE.Group(); nova.add(this.root); this.glow = glowMat; const { tex, geo, arr } = unpack(window.NEON_CABIN), it = window.NEON_CABIN.items, mesh = (g, m, p = this.root) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; p.add(q); return q; };
    const std = (o, lit = LIT) => bendify(new THREE.MeshStandardMaterial(o), lit), neon = (c) => bendify(new THREE.MeshBasicMaterial({ color: c })); this.std = std; this.uParty = { value: 0 };
    this.chrome = std({ color: 0x9a9ca3, roughness: .22, metalness: 1 }); const black = std({ color: 0x14101d, roughness: .5, metalness: .3 }), dark = std({ color: 0x07050c, roughness: .9, side: THREE.DoubleSide }, '');

    // a closed shell under and beside the seat: no gap shows the road through the car
    const tub = new THREE.Group(); this.root.add(tub); const wall = (a, b, c, x, y, z) => { const m = mesh(new THREE.BoxGeometry(a, b, c), dark, tub); m.position.set(x, y, z); }; wall(2.3, .04, 4, 0, .08, 0); wall(2.3, .74, .04, 0, .43, 1.86); wall(2.3, 1, .04, 0, .5, -1.6); for (const s of [-1, 1]) wall(.04, .62, 4, s * 1.09, .36, 0);

    // ---- the wheel and everything that turns with it
    this.steer = new THREE.Group(); this.steer.position.fromArray(steerAt); this.root.add(this.steer); this.axis = V(0, -Math.sin(TILT), Math.cos(TILT)); const w = this.wheel = new THREE.Group(); w.rotation.x = TILT; this.steer.add(w);
    const gw = geo(it.wheel.near).translate(0, -it.wheel.size[1] / 2, -.0535).rotateY(Math.PI); mesh(gw, std({ map: tex, roughness: .5, metalness: .15 }), w); let hub = 0; { const p = gw.attributes.position; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getY(i)) < .02) hub = Math.min(hub, p.getZ(i)); }
    const badge = mesh(new THREE.CircleGeometry(.0245, 28), bendify(new THREE.MeshBasicMaterial({ map: this.badge() })), w); badge.rotation.y = Math.PI; badge.position.z = hub - .003; const ring = mesh(new THREE.TorusGeometry(.0262, .0022, 8, 40), glowMat, w); ring.position.z = hub - .003;
    const col = mesh(new THREE.CylinderGeometry(.042, .055, .26, 20), black); col.quaternion.setFromUnitVectors(V(0, 1, 0), this.axis); col.position.fromArray(steerAt).addScaledVector(this.axis, .235);

    // ---- the car's own dashboard and doors, with a light line along the edge
    const C = window.NEON_CABIN.cock, f = (a, k, o = 0) => Float32Array.from(arr(a), x => x * k + o), cg = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', f(C.pos, 1 / C.k), 3], ['normal', f(C.nor, 1 / 127), 3], ['uv', f(C.uv, C.ku / 65535, C.u0), 2], ['aLit', f(C.lit, C.kl), 3], ['aKind', f(C.kind, 1), 1]]) cg.setAttribute(n, new THREE.BufferAttribute(a, s)); cg.setIndex(new THREE.BufferAttribute(arr(C.idx), 1)); this.panels = mesh(cg, this.panel(1, .5, true));
    for (const s of [1, -1]) { const p = new THREE.CatmullRomCurve3(window.NEON_CABIN.pipe.map(([x, y, z]) => V(x * s, y + .0025, z - .003))); mesh(new THREE.TubeGeometry(p, 160, .0020, 8), this.chrome); }

    { const E = [[0, .819, 1.516], [.107, .820, 1.503], [.201, .821, 1.490], [.291, .825, 1.467], [.376, .829, 1.439], [.456, .833, 1.412], [.526, .838, 1.373], [.588, .844, 1.333], [.646, .849, 1.296], [.694, .850, 1.254], [.734, .857, 1.212], [.768, .861, 1.170]], q = [...E.slice(1).reverse().map(([x, y, z]) => [-x, y, z]), ...E].map(([x, y, z]) => V(x, y + .003, z - .007)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 200, .0018, 8), this.chrome); } // and one along the foot of the windscreen

    // ---- instruments, boombox, button, bottle, cat and dancer
    const d = this.dash = new Dash({ root: this.root, std, tex, geo, it, glow: glowMat, LIT, KEY, panel: (k, g) => this.panel(k, g) }); this.button = d.button; this.cat = d.catBody; this.box = d.boxIn; this.joe = d.joeHop;

    // ---- disco ball, waiting above the windscreen
    const ball = this.ball = new THREE.Group(); ball.position.set(0, 1.95, 1.1); this.root.add(ball); const db = geo(it.disco.near).translate(0, -.066, 0); this.ballIn = mesh(db, bendify(new THREE.MeshStandardMaterial({ map: tex, roughness: .16, metalness: .9, flatShading: true }), 'vec3 bn_=inverseTransformDirection(normal,viewMatrix); float gli=pow(max(0.,sin(bn_.x*31.+uTime*3.)*sin(bn_.y*29.)),6.); totalEmissiveRadiance+=gli*(.5+.5*cos(6.283*(bn_.x+bn_.y+vec3(0.,.33,.67))+uTime*2.))*4.+street(bn_)*.6;'), ball); mesh(new THREE.CylinderGeometry(.0014, .0014, .7, 6).translate(0, .42, 0), neon(0xcfc3ff), ball);
    this.sp = { tilt: 0, tiltV: 0, jump: 0, jumpV: 0, spin: 0, flop: 0 }; this.lastVx = 0; this.party = 0;
  }
  badge() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#0a0318'; x.fillRect(0, 0, 128, 128); x.shadowColor = '#ff3fb4'; x.shadowBlur = 14; x.fillStyle = '#ffd7f2'; x.beginPath(); for (const [a, b] of [[74, 16], [34, 70], [60, 70], [50, 112], [94, 54], [67, 54]]) x.lineTo(a, b); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  // leather (1), carbon (2), plastic (3) or metal (4); baked: the panels of the car, which bring their own kind and light
  panel(kind, gloss, baked) {
    const m = new THREE.MeshStandardMaterial({ color: [0, 0x2a1c3d, 0x2b2738, 0x120e1a, 0x8d86a6][kind], roughness: [0, .52, .30, .7, .3][kind], metalness: [0, .04, .35, .1, .9][kind], envMapIntensity: .7 }), u = { uGloss: { value: gloss }, uKind: { value: kind }, uParty: this.uParty }; if (baked) { m.color.set(0xffffff); m.defines = { ...m.defines, BAKED: '' }; }
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, shared(), u); s.vertexShader = GLSL + 'varying vec3 vRW,vOb,vLw; varying vec2 vSp; varying float vKd; uniform float uKind;\n#ifdef BAKED\nattribute vec3 aLit; attribute float aKind;\n#endif\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vOb=position; vSp=uv*3.04; vKd=uKind; vLw=vec3(0.);
        #ifdef BAKED
        vKd=aKind; vLw=mat3(modelMatrix)*aLit;
        #endif`).replace('#include <project_vertex>', 'vec4 wp_=modelMatrix*vec4(transformed,1.); vRW=wp_.xyz; vec4 mvPosition=viewMatrix*vec4(bendW(wp_.xyz),1.); gl_Position=projectionMatrix*mvPosition;');
      s.fragmentShader = GLSL + 'varying vec3 vRW;\n' + SURF + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#ifdef BAKED
        { float k=floor(vKd+.5); diffuseColor.rgb=k<1.5?vec3(.022,.012,.045):k<2.5?vec3(.024,.020,.038):k<3.5?vec3(.006,.0045,.010):vec3(.26,.24,.38); }
        #endif`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;\n#ifdef BAKED\n{ float k=floor(vKd+.5); roughnessFactor=k<1.5?.5:k<2.5?.3:k<3.5?.75:.3; }\n#endif').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness;\n#ifdef BAKED\n{ float k=floor(vKd+.5); metalnessFactor=k<1.5?.04:k<2.5?.35:k<3.5?.05:.9; }\n#endif').replace('#include <normal_fragment_maps>', SURF_N).replace('#include <emissivemap_fragment>', SURF_E); };
    m.customProgramCacheKey = () => 'panel' + (baked ? 'b' : ''); return m;
  }

  // Real racing gloves, already closed around this very wheel, and suit sleeves that come out of the glove cuffs.
  update(dt, s, v, i) {
    const q = this.sp, { beat, vx, crash } = i, Mth = THREE.MathUtils; this.party += (i.party - this.party) * Math.min(1, dt * 5); const P = this.party; this.steer.quaternion.setFromAxisAngle(this.axis, s); this.root.updateMatrixWorld(true); const inv = this._m ??= new THREE.Matrix4(); inv.copy(this.root.matrixWorld).invert(); const Y = this._y ??= V(0, 1, 0);
    const acc = Mth.clamp((vx - this.lastVx) / Math.max(dt, .004), -30, 30); this.lastVx = vx; const n = Math.max(1, Math.ceil(dt / .016)), t = dt / n;
    for (let k = 0; k < n; k++) { q.tiltV += (-90 * q.tilt - 5 * q.tiltV - acc * .55) * t; q.tilt = Mth.clamp(q.tilt + q.tiltV * t, -.42, .42); q.jumpV -= 3.2 * t; q.jump += q.jumpV * t; if (q.jump < 0) { q.jump = 0; q.jumpV = Math.max(0, -q.jumpV * .3 - .05); } }
    if (P > .5 && q.jump === 0 && beat % 1 < .12) q.jumpV = .34; q.spin += (0 - q.spin) * Math.min(1, dt * 2.6); q.flop += ((crash ? 1 : 0) - q.flop) * Math.min(1, dt * 7); this.uParty.value = P; this.dash.update(dt, i, q, P);
    this.ball.position.y = 1.95 + (1.31 - 1.95) * (1 - Math.pow(1 - P, 3)); this.ball.visible = P > .02; this.ballIn.rotation.y += dt * 1.8;
  }
  hop(k = 1) { this.sp.jumpV = Math.max(this.sp.jumpV, .5 * k); }
  twirl() { this.sp.spin += Math.PI * 2; this.hop(1.2); }
}
