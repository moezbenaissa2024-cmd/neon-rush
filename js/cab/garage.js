// Your car up close: body, seats, dashboard. Car Concept (c) Khronos / Eric Chadwick, CC BY 4.0.
import * as THREE from 'three';
import { bendify, U } from './common.js';
import { Cabin } from './cabin.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const SHOP = [
  { id: 'nova', name: 'Nova GT', body: 'nova', price: 0, paint: 0x5a12d8, trim: 0x0a0812, glow: 0xb42bff, speed: 1, grip: 1, boost: 1, note: 'Your first ride' },
  { id: 'kuro', name: 'Kuro 88', body: 8, price: 300, paint: 0x1a2a78, glow: 0x3f7bff, speed: 1.03, grip: 1.05, boost: 1, note: 'Midnight blue drift sedan' },
  { id: 'sideral', name: 'Sideral', body: 2, price: 600, paint: 0x7a2fc8, glow: 0xffc53a, speed: 1.05, grip: 1.1, boost: 1.05, note: 'Wide purple coupe, gold wheels' },
  { id: 'vibora', name: 'Vibora', body: 5, price: 1000, paint: 0xf2542c, glow: 0xff7a1a, speed: 1.09, grip: 1.08, boost: 1.1, note: 'Orange drift car' },
  { id: 'navalha', name: 'Navalha', body: 7, price: 1500, paint: 0xa24fd6, glow: 0xff3cf0, speed: 1.12, grip: 1.12, boost: 1.12, note: 'Violet sports car' },
  { id: 'temporal', name: 'Temporal', body: 1, price: 2200, paint: 0x4a4a86, glow: 0x25d8ff, speed: 1.14, grip: 1.25, boost: 1.12, note: 'Best grip in the city' },
  { id: 'ferrao', name: 'Ferrao', body: 6, price: 3000, paint: 0xf07a20, glow: 0xff3a1a, speed: 1.18, grip: 1.15, boost: 1.18, note: 'Low orange supercar' },
  { id: 'relampago', name: 'Relampago GT', body: 3, price: 3800, paint: 0xe9e6f2, glow: 0xff8a2a, speed: 1.2, grip: 1.2, boost: 1.2, note: 'Real racing car with a big wing' },
  { id: 'ice', name: 'Nova Ice', body: 'nova', price: 4500, paint: 0xe8f4ff, trim: 0x0b3a66, glow: 0x25d8ff, wing: 1, speed: 1.22, grip: 1.2, boost: 1.22, note: 'Pearl white, cyan glow' },
  { id: 'cyber', name: 'Cyber X', body: 0, price: 5800, paint: 0x0c0a12, glow: 0xff1e9c, speed: 1.25, grip: 1.22, boost: 1.27, note: 'Black with neon lines all over' },
  { id: 'phantom', name: 'Nova Phantom', body: 'nova', price: 7000, paint: 0x08070c, trim: 0xff1e8c, glow: 0xff1e8c, wing: 1, speed: 1.27, grip: 1.24, boost: 1.3, note: 'Black chrome, hot pink' },
  { id: 'raio', name: 'Raio Hyper', body: 4, price: 9500, paint: 0x55606e, glow: 0xff2440, speed: 1.31, grip: 1.28, boost: 1.35, note: 'Track hypercar' },
  { id: 'aurora', name: 'Nova Aurora', body: 'nova', price: 12000, paint: 0x1df0b0, trim: 0x2a0a5a, glow: 0x3dffb0, wing: 1, irid: 1, speed: 1.35, grip: 1.3, boost: 1.4, note: 'Colour-shifting paint, fastest car' },
];

export function loadModels() {
  const { head, bin } = window.NEON_MODELS;
  const s = atob(bin), u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  const T = { Int16Array, Int8Array, Uint8Array, Uint16Array, Uint32Array };
  const arr = ([o, n, t]) => new T[t](u8.buffer, o, n);
  const geo = (d) => {
    const g = new THREE.BufferGeometry(), p = arr(d.pos), f = new Float32Array(p.length);
    for (let i = 0; i < f.length; i++) f[i] = p[i] / head.scale;
    g.setAttribute('position', new THREE.BufferAttribute(f, 3));
    const n = arr(d.nor), nf = new Float32Array(n.length);
    for (let i = 0; i < nf.length; i++) nf[i] = n[i] / 127;
    g.setAttribute('normal', new THREE.BufferAttribute(nf, 3));
    if (d.uv) g.setAttribute('uv', new THREE.BufferAttribute(arr(d.uv), 2, true));
    // colour bytes + a whole-number "kind" in the fourth byte
    const c = arr(d.col), cn = c.length / 4, cf = new Float32Array(cn * 4);
    for (let i = 0; i < cn; i++) { cf[i * 4] = c[i * 4] / 255; cf[i * 4 + 1] = c[i * 4 + 1] / 255; cf[i * 4 + 2] = c[i * 4 + 2] / 255; cf[i * 4 + 3] = c[i * 4 + 3]; }
    g.setAttribute('aCol', new THREE.BufferAttribute(cf, 4));
    if (d.wc) { const w = arr(d.wc), wf = new Float32Array(w.length); for (let i = 0; i < wf.length; i++) wf[i] = w[i] / head.scale; g.setAttribute('aWheel', new THREE.BufferAttribute(wf, 2)); }
    g.setIndex(new THREE.BufferAttribute(arr(d.idx), 1));
    return g;
  };
  return { head, arr, geo };
}
const WHITE = new THREE.Color(1, .9, .78);
export class Garage { // builds the car you drive and swaps it when you change car in the shop
  constructor(scene, models) {
    this.models = models; this.group = new THREE.Group(); this.tilt = new THREE.Group(); this.group.add(this.tilt); scene.add(this.group); const P = models.head.player, g = (k) => models.geo(P.parts[k]);
    const neonRefl = 'vec3 rv_=reflect(normalize(vRW-cameraPosition),inverseTransformDirection(normal,viewMatrix)); float fr_=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=street(rv_)*(.16+fr_*.95)*RSTR;';
    const phys = (o, r) => bendify(new THREE.MeshPhysicalMaterial(o), neonRefl.replace('RSTR', r));
    this.paint = phys({ color: 0x5a12d8, metalness: .25, roughness: .34, clearcoat: 1, clearcoatRoughness: .04 }, '.8'); this.trim = phys({ color: 0x0a0812, metalness: .6, roughness: .28, clearcoat: 1, clearcoatRoughness: .05 }, '.8');
    this.paint.iridescenceIOR = 1.9; this.paint.iridescenceThicknessRange = [200, 620];
    this.glass = bendify(new THREE.MeshPhysicalMaterial({ color: 0x050408, metalness: 0, roughness: .05, transparent: true, opacity: .5, depthWrite: false }), neonRefl.replace('RSTR', '.9'));
    const kinds = (extra) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: .25 }); m.userData.u = { uBrake: { value: 0 }, uCab: { value: extra ? 1 : 0 }, uParty: { value: 0 } }; if (extra) m.side = THREE.DoubleSide; bendify(m); m.customProgramCacheKey = () => 'kinds'; const old = m.onBeforeCompile;
      m.onBeforeCompile = (s) => { old(s); Object.assign(s.uniforms, m.userData.u); s.vertexShader = 'attribute vec4 aCol; varying vec4 vK; varying vec3 vOb;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aCol; vOb=position;'); s.fragmentShader = 'varying vec4 vK; varying vec3 vOb; uniform float uBrake,uCab,uParty;\n' + s.fragmentShader.replace('#include <color_fragment>', 'if(uCab>1.5&&vOb.z>.52&&vOb.y<.95&&abs(vOb.x)<.80) discard; { vec3 kc=vK.rgb*vK.rgb*1.4+.004; if(uCab>.5&&vK.r>1.8*vK.g&&vK.r>.12){ float sq=min(abs(fract(vOb.x*11.)-.5),abs(fract(vOb.y*11.)-.5)); kc=vec3(.115,.066,.042)*(.72+.28*smoothstep(.0,.10,sq)); } diffuseColor.rgb*=kc; if(uCab<.5&&vK.r>4.*vK.g&&vK.r>.15&&vK.r<.5&&vK.b>2.*vK.g){ vec3 l_=abs(normalize(cross(dFdx(vOb),dFdy(vOb)))); vec2 s_=(l_.x>.7?vOb.zy:l_.y>.7?vOb.xz:vOb.xy)*vec2(13.,13.); vec2 e_=abs(fract(vec2(s_.x+s_.y,s_.x-s_.y))-.5); float g_=min(.5-e_.x,.5-e_.y),w_=fwidth(s_.x)+.012; diffuseColor.rgb=vec3(.30,.155,.085)*(.62+.38*smoothstep(0.,.16,g_))*(1.-.35*smoothstep(w_*1.6,w_*.6,g_)); } } float qu_=0.; if(uCab>.5&&vK.a<2.5){ diffuseColor.rgb=mix(diffuseColor.rgb*.16,vec3(dot(diffuseColor.rgb,vec3(.33)))*.12,.6); vec2 q_=vec2(vOb.z+vOb.y*.9,vOb.z-vOb.y*.9)*13.; vec2 g_=abs(fract(q_)-.5); float w_=fwidth(q_.x)+.02; qu_=smoothstep(.5-w_*1.5,.5,max(g_.x,g_.y))*step(.24,abs(vOb.x))*step(vOb.y,.70)*step(.45,vOb.y); }')
        .replace('#include <emissivemap_fragment>', `float kk=floor(vK.a+.5); if(kk>2.5&&kk<3.5) totalEmissiveRadiance+=vec3(3.4,3.3,4.2); else if(kk>3.5&&kk<4.5) totalEmissiveRadiance+=vec3(4.2,.05,.3)*(.6+uBrake*1.8); else if(kk>4.5&&kk<5.5) totalEmissiveRadiance+=vec3(1.6,.4,.05); else if(kk>5.5&&kk<6.5) totalEmissiveRadiance+=uGlow*2.;
          if(uCab<.5&&abs(vOb.x)>.76&&vOb.y>.84&&vOb.z>.3&&vOb.z<1.1&&vK.g>.3){ vec3 rv_=reflect(normalize(vRW-cameraPosition),inverseTransformDirection(normal,viewMatrix)); diffuseColor.rgb*=.03; totalEmissiveRadiance+=street(rv_)*.9; }
          if(uCab>.5){ vec3 nA_=mix(vec3(dot(uNeonA,vec3(.33))),uNeonA,.3)*.7,nB_=mix(vec3(dot(uNeonB,vec3(.33))),uNeonB,.3)*.7; float lm=pow(.5+.5*cos((uDist-vRW.z)*.2618+3.14),5.); vec3 nw=inverseTransformDirection(normal,viewMatrix); float ln1=smoothstep(.0065,.003,abs(vOb.y-.705-.05*smoothstep(.25,.9,abs(vOb.x)))), ln2=smoothstep(.0045,.002,abs(vOb.y-.44)); float on_=step(.24,abs(vOb.x))*step(.5,1.-step(.9,vOb.y)); totalEmissiveRadiance+=vec3(.9,.85,.8)*qu_*.02*on_; float weave=.75+.25*step(0.,sin(vOb.x*420.)*sin((vOb.y+vOb.z)*420.)); totalEmissiveRadiance+=.42*weave*(vec3(dot(vK.rgb*vK.rgb,vec3(.33)))*.10+.008)*(nA_*max(0.,-nw.x)*(.35+lm*1.2)+nB_*max(0.,nw.x)*(.35+lm*1.2)+vec3(.8,.78,.75)*max(0.,nw.y)*(.3+lm*1.3)+uGlow*.35*max(0.,-nw.y+.4)); if(uParty>.01){ vec3 bd=normalize(vOb-vec3(-.27,1.27,.98)); vec2 dg=vec2(atan(bd.x,bd.z)*2.6+uTime*.9,bd.y*7.+uTime*.25); vec2 dc=floor(dg); float dr=h21(dc); totalEmissiveRadiance+=uParty*smoothstep(.34,.2,length(fract(dg)-.5))*step(.35,dr)*(.5+.5*cos(6.283*(dr*3.+vec3(0.,.33,.67))))*1.5; } }`); }; return m; };
    this.misc = kinds(false); this.cab = kinds(true); this.nova = new THREE.Group(); this.nova.rotation.y = Math.PI; this.tilt.add(this.nova);
    const add = (geo, mat, par = this.nova) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; par.add(m); return m; };
    this.outside = [add(g('dark'), this.trim), add(g('misc'), this.misc)]; this.hood = add(g('paint'), this.paint); this.pane = add(g('glass'), this.glass); this.pane.renderOrder = 3; this.cockpit = add(toCreasedNormals(g('cock'), .9), this.cab);
    const wg = g('wheel'); this.wheels = Object.entries(P.wheels).map(([k, w]) => { const s = new THREE.Group(); s.position.set(w[0], w[1], w[2]); const r = new THREE.Group(); s.add(r); const m = add(wg, this.misc, r); if (/R$/.test(k)) m.rotation.y = Math.PI; this.nova.add(s); return { s, r, front: /Front/.test(k) }; });
    // glowing rings on the wheels
    this.ringMat = bendify(new THREE.MeshBasicMaterial({ color: 0xb42bff })); for (const w of this.wheels) { const t = new THREE.Mesh(new THREE.TorusGeometry(.262, .012, 6, 36), this.ringMat); t.rotation.y = Math.PI / 2; t.position.x = (w.s.position.x > 0 ? 1 : -1) * .302; t.frustumCulled = false; t.visible = false; w.s.add(t); }
    // rear wing for the top models
    this.wing = new THREE.Group(); const wm = (x, y, z, a, b, c, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); q.position.set(x, y, z); q.frustumCulled = false; this.wing.add(q); return q; };
    wm(0, 1.2, -1.72, 1.9, .035, .36, this.trim).rotation.x = .12; wm(0, 1.215, -1.9, 1.9, .02, .025, this.ringMat); for (const s of [-1, 1]) { wm(s * .95, 1.18, -1.72, .03, .2, .42, this.trim); wm(s * .5, 1.03, -1.66, .04, .34, .16, this.trim); } this.nova.add(this.wing);
    this.cabin = new Cabin(this.nova, P.steer, this.ringMat);
    // light bar across the tail
    this.tail = [add(new THREE.BoxGeometry(1.5, .022, .03), bendify(new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .12, .5) })))]; this.tail[0].position.set(0, .86, -1.93);
    // race cars
    this.raceBodies = {}; this.spin = 0;
  }
  setCar(car) {
    this.car = car; this.isNova = car.body === 'nova'; this.paint.color.set(car.paint); this.trim.color.set(car.trim ?? 0x0a0812); this.ringMat.color.set(car.glow).lerp(WHITE, .72).multiplyScalar(.42); this.paint.iridescence = car.irid ? 1 : 0; this.paint.metalness = car.irid || car.id === 'phantom' ? .85 : .22; this.paint.needsUpdate = true; U.uGlow.value.set(car.glow); this.wing.visible = !!car.wing;
  }
  // In first person you always sit in the detailed cockpit, with the bonnet in your car's colour.
  view(inside, shown = true) {
    this.inside = inside; const nova = this.isNova || inside; this.nova.visible = nova && shown; this.cockpit.visible = true; this.pane.visible = !inside; this.cab.userData.u.uCab.value = inside ? 2 : 1; this.cabin.root.visible = inside; for (const t of this.tail) t.visible = !inside; this.wing.visible = !inside && !!this.car.wing; for (const o of this.outside) o.visible = !inside || true;
  }
  update(dt, spin, steer, brake, wheel, info) { // steer: road wheels, wheel: steering wheel, both radians
    for (const w of this.wheels) { w.r.rotation.x = spin; if (w.front) w.s.rotation.y = steer; } this.misc.userData.u.uBrake.value = brake; if (this.inside && info) { info.col = this.car.glow; this.cabin.update(dt, wheel, 0, info); }
  }
}
