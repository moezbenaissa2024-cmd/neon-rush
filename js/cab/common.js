// The car's own shared bits: what its shiny parts mirror, and the light that falls into the cabin.
import * as THREE from 'three';
export const U = { uTime: { value: 0 }, uDist: { value: 0 }, uFog: { value: new THREE.Color(.10, .11, .16) }, uNeonA: { value: new THREE.Color(.62, .46, .30) }, uNeonB: { value: new THREE.Color(.34, .44, .62) }, uGlow: { value: new THREE.Color(.5, .42, .34) }, uPlayer: { value: new THREE.Vector4(0, 0, 1, 0) }, uYaw: { value: 0 } };
export const GLSL = /* glsl */`
#ifndef FW_
#define FW_(x) vec3(.02)
#endif
uniform float uTime, uDist, uYaw; uniform vec3 uFog, uNeonA, uNeonB, uGlow; uniform vec4 uPlayer;
vec3 bendW(vec3 w){ return w; }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 fogged(vec3 c,float d,float k){ return c; }
vec3 toneC(vec3 x){ x=max(x,0.); x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x=mix(x,x*x*(3.-2.*x),.22); return pow(x,vec3(1./2.2)); }
// the night city as a shiny surface sees it: blue sky, lit windows left and right, lamps that glide over
vec3 street(vec3 r){ vec3 c=mix(vec3(.030,.050,.11),vec3(.006,.011,.034),smoothstep(0.,.6,r.y)); if(r.y<0.) return vec3(.02,.021,.026)*(1.+r.y); float az=atan(r.x,-r.z), e=r.y/max(.15,length(r.xz)); vec2 q=vec2(az*22.,e*26.), w=floor(q); float hg=.35+.75*h11(floor(az*3.5)+.5); float fw=clamp(length(FW_(r))*9.,0.,1.); float l=step(.52,h21(w))*step(e,hg)*step(.18,fract(q.x))*step(.3,fract(q.y)); l=mix(l,step(e,hg)*.27,fw); c=mix(c,vec3(.012,.014,.02),step(e,hg)*.7)+l*mix(vec3(1.,.66,.34),vec3(.72,.86,1.),step(.7,h21(w+3.)))*.42;
  float lamp=smoothstep(.80,1.,sin(r.z/(r.y+.2)*7.+uDist*.285))*smoothstep(.55,.85,r.y); return c+lamp*vec3(1.,.86,.66)*.9; }`;
export const shared = (o = {}) => ({ ...U, ...o });
export function bendify(mat, frag) {
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, shared()); s.vertexShader = GLSL + '\nvarying vec3 vRW;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 wp_=modelMatrix*vec4(transformed,1.); vRW=wp_.xyz; vec4 mvPosition=viewMatrix*wp_; gl_Position=projectionMatrix*mvPosition;'); s.fragmentShader = '#define FW_ fwidth\n' + GLSL + '\nvarying vec3 vRW;\n' + s.fragmentShader; s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb=toneC(gl_FragColor.rgb);').replace('#include <tonemapping_fragment>', ''); if (frag) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + frag); };
  mat.customProgramCacheKey = () => 'cab' + (frag || ''); return mat;
}
