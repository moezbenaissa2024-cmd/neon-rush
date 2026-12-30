// A real city at night. Walls are photographs, rooms behind the windows have depth, and the light on the ground is added up from every lamp and shop.
// The city repeats in all directions, so you can drive for ever; everything is drawn at the copy nearest to you.
import { erosion } from './erode.js';
import { THREE, V, U, material, asset, clamp, mix, rng } from './core.js';
import { TEX, glowMesh, stack } from './world.js';
import { sheet, PAINT } from './signs.js';
import { CITY } from './citysigns.js';
for (const k in CITY) PAINT[k] = CITY[k].draw;

export const AX = 124, SZ = 72, NC = 5, NR = 7, RIV = 160, CW = AX * NC, CD = SZ * NR + RIV; // avenues, streets, blocks, the river
export const AV = 8, ST = 6, WALK = 4.5, SHORE0 = SZ * NR + 14, SHORE1 = CD - 14, WATER = -6; // half widths of the roads, pavement, quays
export const BRIDGE = [2, 4], HOME = { c: 1, r: 6 }; // which avenues cross the river; the block with the shops
export const wrap = (v, n) => ((v % n) + n) % n, near = (v, p, n) => v + n * Math.round((p - v) / n);

// ---- pictures of walls and ground
export const CT = { uWall: { value: null }, uWallN: { value: null }, uField: { value: null }, uEro: { value: null }, uEroW: { value: null } };
export async function loadCity(renderer) {
  CT.uEro.value = erosion(512, false); CT.uEroW.value = erosion(512, true); const { head, u8 } = await asset('city'); CT.uWall.value = await stack(renderer, u8, head.col, 1024, { flip: true }); CT.uWallN.value = await stack(renderer, u8, head.nor, 512, { srgb: false, flip: true });
}

// ---- shared light: the field of light above the ground, the night sky, the far skyline
export const NIGHT = /* glsl */`
uniform sampler2D uField; uniform vec4 uHead[2]; uniform vec3 uHeadD[2];
const vec2 CS=vec2(${CW.toFixed(1)},${CD.toFixed(1)});
uniform float uLow;
vec3 field(vec2 p){ return texture(uField,p/CS).rgb; }
// light on something standing in the street: how much, and from which side it comes
vec3 streetL(vec3 p,vec3 n){ vec3 a=field(p.xz); if(uLow>.5) return a*(.55+.45*n.y*.5+.2)*exp(-max(0.,p.y-3.)*.07); vec3 x1=field(p.xz+vec2(1.6,0.)), x0=field(p.xz-vec2(1.6,0.)), z1=field(p.xz+vec2(0.,1.6)), z0=field(p.xz-vec2(0.,1.6)); vec3 g=vec3(1.,1.,1.); vec2 d=vec2(dot(x1-x0,g),dot(z1-z0,g)); float k=dot(a,g)+.02; vec3 dir=normalize(vec3(d/k*1.6,.75)).xzy; float h=exp(-max(0.,p.y-3.)*.07);
  vec3 c=a*(.42+.75*max(0.,dot(n,dir))+.2*n.y)*h; c+=vec3(.020,.027,.05)*(1.1+.7*n.y)+vec3(.050,.060,.085)*max(0.,dot(n,vec3(-.4804,.5284,-.7)));
  for(int i=0;i<2;i++){ vec3 v=p-uHead[i].xyz; float l=length(v); v/=l; float s=smoothstep(.80,.97,dot(v,uHeadD[i])); c+=uHead[i].w*s*vec3(1.,.96,.88)*max(0.,-dot(n,v))*110./(l*l+30.); } return c; }
vec3 headG(vec3 p){ vec3 c=vec3(0.); for(int i=0;i<2;i++){ vec3 v=p-uHead[i].xyz; float l=length(v); v/=l; float s=smoothstep(.86,.985,dot(v,uHeadD[i])); c+=uHead[i].w*s*vec3(1.,.96,.88)*(.10+max(0.,-v.y))*170./(l*l*.5+30.); } return c; }
// the air: blue is scattered by the air itself, haze and city light by the dust near the ground; one model for the sky, the distance and everything mirrored
const vec3 MOON=vec3(-.4804,.5284,-.7000), MOONC=vec3(.62,.72,.95), BR=vec3(5.8,13.5,33.1)*1e-6*7.; const float BM=.00092, HM=95.;
float phR(float m){ return .0597*(1.+m*m); } float phM(float m){ const float g=.76; return .1194*(1.-g*g)*(1.+m*m)/((2.+g*g)*pow(1.+g*g-2.*g*m,1.5)); }
vec3 skyN(vec3 r){ float y=max(r.y,0.), am=1./(y+.13*exp(-y*7.)+.025), mu=dot(r,MOON), az=atan(r.x,-r.z); vec3 T=exp(-BR*2100.*am-.010*am); vec3 c=(vec3(1.)-T)*(MOONC*(phR(mu)*1.35+phM(mu)*.075)+vec3(.012,.017,.034)); c+=vec3(.16,.085,.075)*exp(-y*9.)*(.7+.3*sin(az*2.+.8))+vec3(.045,.045,.085)*exp(-y*3.4); return c; }
vec3 haze(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v), dy=v.y/HM; vec3 r=v/max(d,.001); float dens=exp(-max(cameraPosition.y,0.)/HM)*(abs(dy)>.001?(1.-exp(-dy))/dy:1.); vec3 T=exp(-(BR+BM*dens)*d-pow(d*.00115,2.)); vec3 f=1.-T;
  vec3 g=vec3(0.); if(d>12.){ g=textureLod(uField,mix(cameraPosition.xz,p.xz,.35)/CS,4.5).rgb*exp(-max(0.,mix(cameraPosition.y,p.y,.35))*.05)+textureLod(uField,mix(cameraPosition.xz,p.xz,.8)/CS,4.5).rgb*exp(-max(0.,mix(cameraPosition.y,p.y,.8))*.05); } // lamps and signs light the dust in between
  return c*mix(vec3(1.),T,.85)+f*.80*(skyN(vec3(r.x,max(r.y,.02),r.z))*1.05+vec3(.006,.007,.012)+g*.10); }
// how a surface answers a lamp: GGX microfacets, Smith shadowing, Schlick edges
vec3 ggx(vec3 n,vec3 e,vec3 l,float ro,vec3 F0){ float a=max(ro*ro,.012), nl=max(dot(n,l),0.), nv=max(dot(n,e),.04); vec3 h=normalize(l+e); float nh=max(dot(n,h),0.), q=nh*nh*(a*a-1.)+1.; float D=a*a/(3.1416*q*q), k=a*.5, G=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); return min((F0+(1.-F0)*pow(1.-max(dot(h,e),0.),5.))*D*G*nl,vec3(24.)); }
vec3 pbrS(vec3 p,vec3 n,vec3 e,float ro,vec3 F0){ if(uLow>.5) return vec3(0.); vec3 a=field(p.xz), g=vec3(1.); vec2 d=vec2(dot(field(p.xz+vec2(2.2,0.))-field(p.xz-vec2(2.2,0.)),g),dot(field(p.xz+vec2(0.,2.2))-field(p.xz-vec2(0.,2.2)),g)); vec3 l=normalize(vec3(d/(dot(a,g)+.02)*1.4,.8)).xzy; float ra=max(ro,.22); vec3 c=ggx(n,e,l,ra,F0)*a*exp(-max(0.,p.y-3.)*.07)*1.5+ggx(n,e,MOON,ra,F0)*MOONC*.10;
  for(int i=0;i<2;i++) if(uHead[i].w>0.){ vec3 v=p-uHead[i].xyz; float s=length(v); v/=s; c+=ggx(n,e,-v,ra,F0)*uHead[i].w*smoothstep(.80,.97,dot(v,uHeadD[i]))*90./(s*s+30.); } return c; }
`;
const FAR = /* glsl */`vec3 farCity(vec3 r,vec3 c){ float az=atan(r.x,-r.z)/6.2831853+.5, e=r.y/length(r.xz); for(int k=2;k>=0;k--){ float n=k==0?150.:k==1?220.:300., x=az*n, i=floor(x), h=h21(vec2(i,float(k)*7.+3.)), h2=h21(vec2(i,float(k)*3.+11.)), hg=(.012+.10*pow(h,2.6)*(.55+.45*vn(vec2(az*9.+float(k)*4.,2.))))*(k==0?1.:k==1?1.25:1.5); float ed=.5-abs(fract(x)-.5); float in_=step(e,hg*(ed<.16*h2?.82:1.))*step(.02,ed);
   if(in_>.5){ vec2 q=vec2(fract(x)*(7.+5.*h2),e*(k==0?560.:k==1?740.:900.)); vec2 w=floor(q); float px=fwidth(q.y); float l=step(.52+.25*h2,h21(w+i*17.)); vec3 wc=mix(vec3(1.,.62,.28),vec3(.75,.88,1.),step(.68,h21(vec2(i,w.y*.0+5.)))); float m=step(.2,fract(q.x))*step(.3,fract(q.y)); m=mix(m,.55,smoothstep(.4,1.2,px)); vec3 b=vec3(.012,.017,.034)+wc*l*m*(.36+.3*h); float t=smoothstep(.86,1.,e/hg); if(h2>.72) b+=mix(vec3(.2,.5,1.),h>.5?vec3(1.,.15,.6):vec3(1.,.65,.25),step(.86,h2))*t*.8; c=mix(b,skyN(vec3(r.x,.03,r.z)),k==0?.10:k==1?.30:.5); } } return c; }`;
export const uLow = { value: 0 };
export const nightU = { ...CT, uLow, uHead: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uHeadD: { value: [V(0, 0, -1), V(0, 0, -1)] } };
export const nightMat = (vs, fs, o = {}) => material(NIGHT + vs, NIGHT + FAR + fs, { ...o, uniforms: { ...nightU, uNoise: TEX.uNoise, ...(o.uniforms || {}) } });

// ---- the towers
const BV = /* glsl */`in vec4 aA; in vec4 aB; in vec4 aC; out vec3 vP,vN; out vec2 vU; flat out vec4 vA; flat out vec4 vB; flat out vec4 vC;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vU=uv; vA=aA; vB=aB; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }`;
// aA: layer, seed, share of lit rooms, warmth   aB: colour of the wall, kind   aC: colour of the show lights, top height
const BF = /* glsl */`precision highp sampler2DArray; uniform sampler2DArray uWall,uWallN; uniform sampler2D uNoise,uShops,uEroW; uniform vec4 uDoor; in vec3 vP,vN; in vec2 vU; flat in vec4 vA; flat in vec4 vB; flat in vec4 vC;
vec3 room(vec2 id,float seed,float warm){ float a=h21(id*1.7+seed), b=h21(id*3.1+seed+7.); vec3 w=mix(vec3(1.,.56,.22),vec3(1.,.70,.40),a), c=mix(vec3(1.,.86,.66),vec3(.80,.92,1.),b); vec3 q=mix(c,w,step(b*.9+.05,warm)); if(a>.965) q=vec3(.35,.55,1.); return q*(.45+1.1*b*b+.25*a); }
void main(){ if(uDoor.w>0.&&vP.y<2.92){ vec2 q=vP.xz-uDoor.xy; if(uDoor.z>.5) q=q.yx; if(abs(q.x)<uDoor.w&&abs(q.y)<.4) discard; }
 vec3 N=normalize(vN), E=normalize(cameraPosition-vP), T=vec3(N.z,0.,-N.x); float la=vA.x, sd=vA.y, kind=vB.w, d=length(vP-cameraPosition); vec3 al,c; float ro=.8,gl=0.; vec2 uv=vU/12.; float px=max(fwidth(vU.x),fwidth(vU.y));
 if(kind>1.5&&kind<2.5){ o_=vec4(tone(haze(vC.rgb*3.,vP)),1.); return; } // a strip of light
 vec4 t=texture(uWall,vec3(uv,la)); vec3 nr=texture(uWallN,vec3(uv,la)).rgb; vec2 nn=nr.xy*2.-1.; ro=nr.z; al=t.rgb*vB.rgb; gl=la<8.5?t.a:0.;
 vec3 Ns=normalize(N*max(.25,sqrt(max(0.,1.-dot(nn,nn))))+T*nn.x+vec3(0.,1.,0.)*nn.y); if(kind>.5&&kind<1.5) Ns=N;
 { vec4 er=texture(uEroW,vU*vec2(.037,.013)+sd*.61), e2=texture(uEroW,vU*vec2(.083,.041)+sd*.23); float wh=smoothstep(.35,.68,texture(uNoise,vU*vec2(.031,.019)+sd*.7).r); float run=(smoothstep(.55,.88,er.a)*.7+smoothstep(.60,.92,e2.a)*.3)*(.15+.85*wh), near=smoothstep(.5,.06,px), k=(1.-gl)*(kind<.5?1.:.4); al*=mix(vec3(1.),vec3(.50,.50,.49),run*.70*k); al*=1.+(er.r-.5)*.12*k; ro=clamp(ro+(er.r-.5)*.22*k-run*.16*k,.16,1.); vec2 bn=((er.gb-.5)+(e2.gb-.5)*.6)*.45*near*k; Ns=normalize(Ns+T*bn.x+vec3(0.,1.,0.)*bn.y*.5); }
 float y=vP.y; vec4 nz=texture(uNoise,vU*.013+sd*.37); al*=.72+.45*nz.r; al*=mix(1.,.80+.2*texture(uNoise,vec2(vU.x*.21,vU.y*.012)+sd).a,.8);
 // light on the wall: the street below, the glow of the city, and the show lights at its foot and top
 vec3 f=field(vP.xz+N.xz*3.2), f2=textureLod(uField,(vP.xz+N.xz*7.)/CS,4.5).rgb; float up=max(0.,dot(Ns,normalize(N*.55+vec3(0.,-.75,0.))));
 vec3 L=f*exp(-max(0.,y-3.)*.085)*(.30+.75*max(0.,dot(Ns,normalize(N+vec3(0.,.25,0.)))))+f2*exp(-y*.017)*(.26+.95*up)+vec3(.022,.030,.056)*(1.+.8*Ns.y)+vec3(.030,.024,.026)*up;
 float top=vC.w, tp=top-y; if(top>1.){ vec3 sc=vC.rgb; float col=fract(sd*7.13); if(col<.5){ float b=.5+.5*cos(vU.x*6.2832/6.); L+=sc*(1.6*exp(-max(0.,tp)*.055)+.35)*(.35+.9*up)*(.45+.75*b*b); } else L+=sc*2.2*exp(-max(0.,tp)*.10)*(.3+up); }
 c=al*L;
 if(kind>.5&&kind<1.5){ c=al*(vec3(.028,.036,.06)+f2*.10); }
 float fr=pow(1.-max(0.,dot(N,E)),4.);
 if(gl>.01){
  // a room behind the glass
  float ground=step(7.5,la), wr=la<.5?3.:la<1.5?4.:la<2.5?4.:la<3.5?4.:la<4.5?3.:la<5.5?3.:la<6.5?3.:la<7.5?3.:4.; float fh=ground>.5?4.:3.; vec2 q=vec2(vU.x/wr,vU.y/fh), id=floor(q); vec2 p=fract(q)*vec2(wr,fh); if(la>5.5&&la<6.5){ fh=6.; id.y=floor(vU.y/6.); p.y=mod(vU.y,6.); }
  float hr=h21(id+sd*13.), hf=h21(vec2(id.y,sd*5.)), frac=min(.88,vA.z*(la<4.5?(hf>.62?1.6:hf<.18?.6:1.2):1.35)); float on=ground>.5?1.:step(hr,frac);
  vec3 rc=room(id,sd,vA.w), in_=rc*.045; float D=ground>.5?5.:4.2;
  if(on>.5){ vec3 rd=vec3(dot(-E,T),-E.y,max(.02,dot(E,N))); vec3 bx=vec3(rd.x>0.?(wr-p.x)/rd.x:-p.x/rd.x,rd.y>0.?(fh-.35-p.y)/rd.y:-p.y/rd.y,D/rd.z); bx.y=max(bx.y,.0); float tt=min(bx.x,min(bx.y,bx.z)); vec3 h=vec3(p,0.)+rd*tt; float k; vec3 wl=mix(vec3(.74,.70,.62),mix(vec3(.55,.42,.32),vec3(.62,.70,.74),h21(id+3.)),.55);
   if(tt==bx.y&&rd.y>0.){ vec2 g=abs(fract(h.xz/vec2(1.5,2.))-.5); float s=step(g.x,.13)*step(g.y,.36); in_=vec3(.5)+s*3.2; if(vA.w>.6) in_=vec3(.55)+3.5*smoothstep(.35,.1,length(h.xz-vec2(wr*.5,2.))); }
   else if(tt==bx.y){ in_=vec3(.20,.14,.10)*(1.-.5*step(.5,vn(h.xz*2.3+id*9.))); }
   else { float hh=h.y/fh; float u2=tt==bx.z?h.x:h.z+9.; float fu=step(hh,.18+.30*h21(vec2(floor(u2*1.1),id.x+id.y*7.+sd)))*step(.18,fract(u2*1.1)); in_=wl*(.35+.65*hh); vec2 pc=vec2(fract(u2*.62)-.5,hh-.55); float pic=step(abs(pc.x),.24)*step(abs(pc.y),.11); in_=mix(in_,mix(vec3(.30,.26,.22),vec3(h21(id+1.),h21(id+2.),h21(id+4.)),.22)*.8,pic*step(.5,h21(vec2(floor(u2*.62),id.y+3.)))); in_=mix(in_,vec3(.10,.07,.05),fu);
}
   in_*=(1.-.45*h.z/D)*rc*.72;
   if(ground>.5&&id.y>1.5){ float sid=floor(vU.x/12.), pick=floor(h11(sid*3.7+sd*1.9)*8.); float zz=6./max(rd.z,.42); vec2 g=vec2(mod(vU.x,12.)-6.,p.y-1.6)+rd.xy*zz; g=vec2(g.x/6.,g.y/6.); g.x=abs(fract((g.x+1.)*.25)*2.-1.)*2.-1.; g.x=-g.x; g.y=clamp(g.y,-.655,.655); vec2 t2=vec2(g.x*.5+.5,.5-g.y*.75); t2=clamp(t2,vec2(.004),vec2(.996)); vec2 gx=dFdx(vU)*.08, gy=dFdy(vU)*.08; vec2 cell=vec2(mod(pick,4.),floor(pick/4.)); in_=textureGrad(uShops,(t2+cell)/vec2(4.,2.),gx*.25,gy*.25).rgb; { vec3 bl_=textureLod(uShops,(clamp(t2,vec2(.06),vec2(.94))+cell)/vec2(4.,2.),5.5).rgb; float yy=(p.y-1.6+rd.y*zz)/6.; in_=mix(in_,bl_,smoothstep(.60,.74,abs(yy))); } in_=in_*in_*1.1+in_*.55; }
   // blinds and curtains
   float bl=h21(id+sd+21.), drop=bl>.55?(bl-.55)*1.6:0.; float cv=step(fh-.3-drop*(fh-.8),p.y); if(ground<.5&&bl>.9&&vA.w>.5) cv=max(cv,step(.32,abs(p.x/wr-.5))); if(ground<.5) in_=mix(in_,rc*(.34+.10*sin(p.x*21.)),cv);
   vec3 av=rc*.40; in_=mix(in_,av,smoothstep(.10,.5,px)); }
  in_=mix(in_,(ground>.5?1.6:vA.z)*mix(vec3(.80,.62,.42),vec3(.62,.70,.78),1.-vA.w)*.42,smoothstep(1.1,3.2,px));
  vec3 R=reflect(-E,normalize(N+T*(nz.g-.5)*.012+vec3(0.,1.,0.)*(h21(id+9.)-.5)*.012)); vec3 rf=R.y>-.02?farCity(R,skyN(R))*.8:f2*.25+.01; float a=.05+.75*fr; c=mix(c,vec3(.003,.004,.006)+in_*(1.-fr*.7)+rf*a*1.6,gl); }
 if(gl<.9) c+=(d<120.?pbrS(vP,Ns,E,ro,vec3(.04))*smoothstep(120.,70.,d):vec3(0.))*(1.-gl); c+=vec3(.02,.03,.05)*fr*(1.-ro)*(1.-gl);
 o_=vec4(tone(haze(c,vP)),1.);
}`;

// ---- the ground: asphalt, painted lines, pavements, puddles that mirror the lights
const GVS = /* glsl */`in float aK; out vec3 vP,vN; flat out float vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vK=aK; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const shopR = { value: [new THREE.Vector4(), new THREE.Vector4()] }; // the shops have floors of their own
const GFS = /* glsl */`precision highp sampler2DArray; uniform sampler2DArray uWall,uWallN; uniform sampler2D uNoise,uMir,uEro; uniform vec2 uOrg; in vec3 vP,vN; flat in float vK;
float bar(float x,float c,float w,float f){ return smoothstep(w+f,w-f,abs(x-c)); }
uniform vec4 uShopR[2]; void main(){ if(vK>.5) for(int i=0;i<2;i++){ vec4 q=uShopR[i]; if(vP.x>q.x&&vP.x<q.y&&vP.z<q.w&&vP.z>q.z) discard; } vec3 E=cameraPosition-vP; float d=length(E); E/=d; vec2 w=vP.xz-uOrg, a=fwidth(w); float px=max(a.x,a.y), f=px*.7+.004; vec3 al; vec3 nr; float wet, rough, paint=0.; vec3 N=vec3(0.,1.,0.);
 vec4 er=texture(uEro,w*.083), e2=texture(uEro,w*.31+.37); float cut=er.a*.65+e2.a*.35; vec4 n1=texture(uNoise,w*.021), n2=texture(uNoise,w*.0061+.3), n3=texture(uNoise,w*.37);
 float ax=${AX.toFixed(1)}, sz=${SZ.toFixed(1)}; float ix=floor(w.x/ax+.5), iz=floor(w.y/sz+.5), x=w.x-ix*ax, z=w.y-iz*sz; bool ina=abs(x)<${AV.toFixed(1)}, ins=abs(z)<${ST.toFixed(1)}&&w.y<${(SZ * NR + 8).toFixed(1)};
 if(vK<.5||vK>2.5){ // road
  vec3 A=texture(uWall,vec3(w*.31,9.)).rgb, B=texture(uWall,vec3(w*.27+.2,10.)).rgb; float mx=smoothstep(.42,.60,n2.r+.25*(n1.r-.5)); al=mix(A,B,mx)*.62; nr=mix(texture(uWallN,vec3(w*.31,9.)).rgb,texture(uWallN,vec3(w*.27+.2,10.)).rgb,mx); al*=.74+.5*n1.r;
  float cr=smoothstep(.022,.0,abs(texture(uNoise,w*.043+7.).r-.5))*smoothstep(.45,.7,n2.g+n2.r*.6); al*=1.-.5*cr*smoothstep(.2,.02,px); float ptch=step(.86,h21(floor(w/vec2(3.2,5.1))))*step(.5,mx); al*=1.-.3*ptch;
  // lines, worn by tyres
  float wear=.45+.55*smoothstep(.25,.62,n3.r*.5+n1.g*.35+n2.r*.35); if(ina&&!ins){ float ya=max(bar(abs(x),.16,.055,f),0.), wh=bar(abs(x),4.,.06,f)*step(fract(w.y/9.),.36), ed=bar(abs(x),7.7,.05,f); paint=max(ya,max(wh,ed)); vec3 pc=ya>.4?vec3(.62,.36,.05):vec3(.62); float az=${(SZ / 2).toFixed(1)}-abs(abs(z)); float zz=abs(z)-${ST.toFixed(1)}; bool riv=w.y>${(SZ * NR + 6).toFixed(1)};
     if(!riv||abs(z)<20.){ if(zz<4.4){ float cw=step(.9,zz)*step(zz,4.1); paint=cw*smoothstep(.26-f,.26+f,abs(fract(x/1.0)-.5)); pc=vec3(.66); } else if(zz<5.6){ paint=bar(zz,5.25,.2,f)*step(0.,x*sign(z)); pc=vec3(.66); } }
     al=mix(al,pc*(.7+.5*n3.g),paint*wear); }
  else if(ins&&!ina){ float ya=bar(abs(z),.14,.05,f), ed=bar(abs(z),5.75,.05,f)*.0; paint=max(ya,ed); vec3 pc=vec3(.62,.36,.05); float xx=abs(x)-${AV.toFixed(1)}; if(xx<4.4){ float cw=step(.9,xx)*step(xx,4.1); paint=cw*smoothstep(.26-f,.26+f,abs(fract(z/1.0)-.5)); pc=vec3(.66); } else if(xx<5.6){ paint=bar(xx,5.25,.2,f)*step(0.,-z*sign(x)); pc=vec3(.66); } al=mix(al,pc*(.7+.5*n3.g),paint*wear); }
  float gut=ina?smoothstep(6.6,7.9,abs(x)):ins?smoothstep(4.7,5.9,abs(z)):0.; if(vK>2.5) gut*=.3; float rut=ina?.5+.5*cos((abs(x)-1.05)*3.3):.5+.5*cos((abs(z)-2.)*3.); wet=smoothstep(.36,.66,n2.r*.62+n1.r*.40+gut*.20+rut*.035+(cut-.5)*.26); al*=mix(.95,.50,wet); rough=mix(.62,.07,wet*wet)+.05*paint; }
 else { // pavement
  vec2 u=w*.30; vec3 A=texture(uWall,vec3(u,13.)).rgb; nr=texture(uWallN,vec3(u,13.)).rgb; al=mix(vec3(dot(A,vec3(.33))),A,.35)*vec3(.98,.99,1.03)*.80*(.66+.55*n1.r); vec2 q=w/1.5, qf=(.5-abs(fract(q)-.5))*1.5; float jl=min(qf.x,qf.y); al*=.86+.22*h21(floor(q)); al*=1.-.55*smoothstep(.012+px,.0,jl)*min(1.,.03/max(px,.001)); float gum=smoothstep(.06,.03,length(fract(w*.8+h21(floor(w*.8)))-.5))*step(.6,h21(floor(w*.8)+4.)); al*=1.-.35*gum*smoothstep(.06,.01,px);
  if(vN.y<.5){ al=vec3(.34,.33,.32)*(.7+.5*n3.r); N=vN; } if(vK>1.5){ al=texture(uWall,vec3(w*.25,12.)).rgb*.7; nr=texture(uWallN,vec3(w*.25,12.)).rgb; }
  wet=smoothstep(.46,.74,n2.r*.62+n1.r*.42+(cut-.5)*.22); al*=mix(1.,.62,wet); rough=mix(.72,.16,wet); }
 if(vN.y>.5){ float w1=smoothstep(.52,.82,cut)*(1.-paint*.6); al*=1.-.30*w1; al*=.90+.22*er.r; rough=clamp(rough+(er.r-.5)*.14,.07,1.); } vec2 nn=((nr.xy*2.-1.)+((er.gb-.5)*.55+(e2.gb-.5)*.45)*smoothstep(.10,.01,px))*(1.-wet*.85)*smoothstep(.12,.0,px); vec3 Ns=normalize(vec3(nn.x,1.,-nn.y)); if(vN.y<.5) Ns=N;
 vec3 L=field(vP.xz); vec3 H=headG(vP); vec3 c=al*(L*1.05*(.80+.25*dot(Ns,vec3(.35,.8,.2)))+H+vec3(.020,.027,.05)+vec3(.050,.060,.085)*max(0.,dot(Ns,MOON))); if(d<70.) c+=pbrS(vP,Ns,E,rough,mix(vec3(.04),vec3(.022),wet))*smoothstep(70.,35.,d)*(vN.y>.5?.55:.8);
 // what the wet ground mirrors: a picture of the city, smeared towards you
 float fr=.022+.978*pow(1.-max(0.,dot(N,E)),5.); float k=fr*mix(.30,1.,wet)*(1.-.35*paint); vec3 R=reflect(-E,normalize(vec3(nn.x*.35,1.,-nn.y*.35)));
 if(uMirK>.5&&vN.y>.5){ vec4 q=uMirM*vec4(vP+vec3(R.x,R.y,R.z)*max(2.,d*.25),1.); vec2 s=q.xy/q.w*.5+.5; float rr=rough*rough*.9+.012; float jt=h21(gl_FragCoord.xy*.71+3.)-.5; vec3 m=vec3(0.); float tw=0.; for(int i=0;i<5;i++){ float o=(float(i)-2.+jt)*.5, g=exp(-o*o*1.2); m+=g*pow(textureLod(uMir,s+vec2(nn.x*.02,o*rr*.34),clamp(log2(rr*160.),0.,6.)).rgb,vec3(2.2)); tw+=g; } m/=tw; c+=m*1.55*k*(wet>.5?1.:mix(.75,1.,wet*2.)); c+=m*al*.12; }
 c+=L*pow(max(0.,1.-dot(N,E)),3.)*.05*wet;
 o_=vec4(tone(haze(c,vP)),1.); }`;
// the river: eight trochoidal waves that travel, lean and steepen; every wave length fits the city so the edges meet
const WAVE = /* glsl */`const vec2 WK[8]=vec2[8](vec2(26.,13.),vec2(41.,-9.),vec2(58.,37.),vec2(-93.,61.),vec2(141.,52.),vec2(-187.,-118.),vec2(263.,171.),vec2(349.,-226.)); const float WA[8]=float[8](.075,.060,.042,.027,.019,.013,.008,.0055);
vec3 wave(vec2 p,int n,float px,out vec3 off){ vec2 s=vec2(0.); float j=0.; off=vec3(0.); for(int i=0;i<n;i++){ vec2 k=WK[i]*6.2831853/CS.x; float l=length(k), a=WA[i]*1.25, f=dot(k,p)-sqrt(9.81*l)*uTime*.8, c=cos(f), q=smoothstep(1.6,.4,l*px); s+=k*a*c*q; j+=l*a*sin(f)*q; off+=vec3(-k.x/l*a*c*.7,a*sin(f),-k.y/l*a*c*.7); } return vec3(s,j); }
`;
const WVS = /* glsl */`out vec3 vP,vN; out float vH; flat out float vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vec3 o; vP=w.xyz; wave(w.xz,5,0.,o); vec3 q=w.xyz+o; vH=o.y; vN=vec3(0.,1.,0.); vK=0.; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const WFS = /* glsl */`uniform sampler2D uNoise,uMir,uEro; in vec3 vP,vN; in float vH; flat in float vK;
void main(){ vec3 E=cameraPosition-vP; float d=length(E); E/=d; vec2 w=vP.xz; float t=uTime*.035; vec2 a=texture(uNoise,w*.045+vec2(t,t*.6)).rg-.5, b=texture(uNoise,w.yx*.13-vec2(t*1.6,t)).rb-.5, e=texture(uNoise,w*.41+vec2(-t*3.,t*2.)).rg-.5; vec3 of, wv=wave(w,8,max(fwidth(w.x),fwidth(w.y)),of); vec2 n=wv.xy*-.85+a*.08+b*.08+e*.06*smoothstep(140.,10.,d); vec3 Nw=normalize(vec3(n.x,1.,n.y)); float fr=.03+.97*pow(1.-max(0.,dot(normalize(vec3(n.x,1.,n.y)),E)),5.); vec3 R=reflect(-E,normalize(vec3(n.x*.8,1.,n.y*.8)));  vec3 Lf=textureLod(uField,w/CS,3.5).rgb+vec3(.02,.03,.05); vec3 c=vec3(.004,.010,.016)+Lf*vec3(.010,.050,.052)*(.35+1.6*smoothstep(-.05,.22,of.y)*(.4+.6*pow(1.-max(0.,dot(Nw,E)),2.))); c+=MOONC*vec3(.012,.05,.055)*pow(max(0.,dot(-E,MOON)*.5+.5),3.)*smoothstep(0.,.2,of.y);
 float ov=smoothstep(${(SHORE0-1).toFixed(1)},${(SHORE0+3).toFixed(1)},cameraPosition.z)*smoothstep(${(SHORE1+1).toFixed(1)},${(SHORE1-3).toFixed(1)},cameraPosition.z); if(ov>.01){ vec3 r2=normalize(vec3(R.x,abs(R.y)+.01,R.z)); c+=farCity(r2,skyN(r2))*(fr*1.6+.05)*ov; }
 if(uMirK>.5&&ov<.99){ vec3 P=vP; P.y=0.; vec4 q=uMirM*vec4(P+R*max(2.,d*.3),1.); vec2 s=q.xy/q.w*.5+.5; vec3 m=vec3(0.); float tw=0., jt=(h21(gl_FragCoord.xy)-.5)*.35; for(int i=0;i<6;i++){ float o=(float(i)-2.5+jt)*.45, g=exp(-o*o); m+=g*pow(textureLod(uMir,s+vec2(n.x*.26,n.y*.34+o*.040),2.2).rgb,vec3(2.2)); tw+=g; } c+=m/tw*(fr*1.7+.05)*(1.-ov)*(.55+.9*smoothstep(-.16,.16,dot(n,normalize(E.xz)))); }
 c+=skyN(vec3(R.x,abs(R.y),R.z))*fr*.55; c+=ggx(Nw,E,MOON,.24,vec3(.02))*MOONC*.35+(d<90.?pbrS(vP,Nw,E,.26,vec3(.02))*.6:vec3(0.));
 { vec4 fo=texture(uEro,w*.11+vec2(uTime*.012,uTime*.007)+n*.2); float edge=min(vP.z-${SHORE0.toFixed(1)},${SHORE1.toFixed(1)}-vP.z); float fm=smoothstep(.20,.42,wv.z)*smoothstep(.42,.75,fo.a)*.55+smoothstep(2.4,.2,edge+.6*sin(w.x*.5+uTime*.9)+fo.r)*smoothstep(.36,.62,fo.a)*.7; fm*=smoothstep(160.,30.,d); c=mix(c,vec3(.55,.60,.62)*(Lf*1.1+vec3(.02)),clamp(fm,0.,.85)); }
 o_=vec4(tone(haze(c,vP)),1.); }`;
const SKV = `out vec3 vR; void main(){ vR=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;
const SKF = `in vec3 vR; uniform sampler2D uNoise; void main(){ vec3 r=normalize(vR); vec3 c=skyN(r); vec2 q=r.xz/(max(r.y,.0)+.22); float cl=texture(uNoise,q*.045+uTime*.0004).r*.65+texture(uNoise,q*.13+.3).r*.35; float k=smoothstep(.46,.74,cl)*smoothstep(.02,.25,r.y); c+=k*vec3(.052,.038,.048)*(1.3-r.y); vec2 s=vec2(atan(r.x,r.z)*90.,r.y*110.), si=floor(s); float st=step(.993,h21(si)); c+=st*smoothstep(.12,.02,length(fract(s)-.5))*vec3(.22,.24,.30)*smoothstep(.12,.5,r.y)*(1.-k)*h21(si+2.); { float m=dot(r,MOON), md=smoothstep(.99985,.99990,m); vec3 u=normalize(cross(MOON,vec3(0.,1.,0.))), v=cross(u,MOON); vec2 mp=vec2(dot(r,u),dot(r,v))*42.; float sea=texture(uNoise,mp*.22+.37).r; c+=md*(1.-.75*k)*vec3(1.5,1.45,1.32)*mix(.55,1.1,smoothstep(.35,.65,sea)); c+=k*MOONC*.16*phM(m); } if(r.y>-.02) c=farCity(vec3(r.x,max(r.y,0.),r.z),c); else c=vec3(.01,.012,.02); o_=vec4(tone(c),1.); }`;

// ---- flat signs and screens
const SGV = `in vec3 aS; out vec2 vU; out vec3 vP; flat out vec3 vS; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vS=aS; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SGF = `uniform sampler2D uSign; in vec2 vU; in vec3 vP; flat in vec3 vS; void main(){ vec3 t=texture(uSign,vU).rgb; vec3 c=t*vS.x; if(vS.y>.5){ float d=length(vP-cameraPosition); vec2 q=fract(vU*2048./vS.z*24.)-.5; c*=mix(1.,.55+.75*smoothstep(.5,.2,length(q)),smoothstep(40.,8.,d)); } o_=vec4(tone(haze(c,vP)),1.); }`;

// ---- cables: thin lines that never get thinner than a pixel, only fainter
const CBV = `in vec3 aA,aB; in vec4 aC; uniform float uPix; out vec3 vC; out float vK; out vec3 vP; void main(){ vec3 a=(modelMatrix*vec4(aA,1.)).xyz,b=(modelMatrix*vec4(aB,1.)).xyz,p=mix(a,b,position.x),e=cameraPosition-p; float d=length(e), r=max(aC.w,d*uPix); vK=aC.w/r; vec3 s=normalize(cross(b-a,e)); p+=s*position.y*r; vC=aC.rgb; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const CBF = `in vec3 vC,vP; in float vK; void main(){ o_=vec4(tone(haze(vC,vP)),min(1.,vK*1.3)); }`;

async function shops() { const { u8 } = await asset('shops'); const t = new THREE.Texture(await createImageBitmap(new Blob([u8], { type: 'image/webp' }), { colorSpaceConversion: 'none' })); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }

class Geo { constructor() { this.p = []; this.n = []; this.u = []; this.A = []; this.B = []; this.C = []; this.i = []; }
  quad(P, n, u, a, b, c) { const k = this.p.length / 3; for (const q of P) this.p.push(...q); for (let j = 0; j < 4; j++) { this.n.push(...n); this.u.push(u[j][0], u[j][1]); this.A.push(...a); this.B.push(...b); this.C.push(...c); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  box(x0, z0, x1, z1, y0, y1, s, o = {}) { // walls, measured in metres along each side
    const a = [s.la, s.seed, s.lit, s.warm], b = [...s.tint, 0], c = [...(s.show || [0, 0, 0]), s.show ? s.top || y1 : 0], w = x1 - x0, d = z1 - z0, v0 = o.v0 ?? y0, v1 = v0 + y1 - y0, k = s.shift || 0; const W = (P, n, l) => this.quad(P, n, [[k, v0], [k + l, v0], [k + l, v1], [k, v1]], a, b, c);
    if (!o.noS) W([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], w); if (!o.noN) W([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], w); if (!o.noE) W([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], d); if (!o.noW) W([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], d);
    if (!o.noT) this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]], [13, s.seed, 0, 0], [.55, .52, .5, 1], [0, 0, 0, 0]); if (o.bot) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [13, 0, 0, 0], [.4, .4, .4, 1], [0, 0, 0, 0]); }
  glow(x0, z0, x1, z1, y0, y1, col) { const s = { la: 13, seed: 0, lit: 0, warm: 0, tint: [1, 1, 1] }; const n0 = this.B.length; this.box(x0, z0, x1, z1, y0, y1, s, { bot: 1 }); for (let i = n0; i < this.B.length; i += 4) { this.B[i + 3] = 2; this.C[i] = col[0]; this.C[i + 1] = col[1]; this.C[i + 2] = col[2]; } }
  mesh(mat) { const g = new THREE.BufferGeometry(), a = (n, v, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); a('position', this.p, 3); a('normal', this.n, 3); a('uv', this.u, 2); a('aA', this.A, 4); a('aB', this.B, 4); a('aC', this.C, 4); g.setIndex(this.i); g.computeBoundingSphere(); return new THREE.Mesh(g, mat); } }

export class City {
  constructor(scene, renderer) { this.scene = scene; this.r = renderer; this.root = new THREE.Group(); scene.add(this.root); this.lamps = []; this.lights = []; this.glows = []; this.solid = []; this.towers = []; this.uDoor = { value: new THREE.Vector4() }; this.post = []; this.signs = []; this.cables = []; this.spots = { tree: [], lamp: [], light: [], park: [], furn: [] }; this.copies = []; this.org = new THREE.Vector2(); }
  light(x, z, r, c, k = 1) { this.lights.push([x, z, r, c[0] * k, c[1] * k, c[2] * k]); }
  build() {
    const G = this.G = new Geo(), R = rng(77); this.blocks(G, R); this.bridges(G); this.street(R); return this;
  }
  // ---- what stands on each block
  blocks(G, R) {
    const PAL = { warm: [1, .62, .28], cool: [.72, .86, 1] }, SHOW = [[.25, .5, 1.3], [1.3, .35, .9], [1.25, .75, .28], [.35, 1.1, 1.2], [.9, .35, 1.35], [1.3, 1.1, .8]];
    const DK = [[1, 1, 1], [.85, .8, .78], [.7, .72, .78], [1, .92, .8]], BR = [[1, 1, 1], [.78, .62, .55], [.62, .55, .52], [1, .92, .78], [.55, .6, .68]];
    const tower = (x0, z0, x1, z1, h, front, lowShop = 1) => { // one building on its own piece of land
      const seed = R() * 97, tall = h > 62, vt = h > 120; const la = tall ? R.pick([0, 0, 1, 1, 2, 3, 3, 3, 4]) : h > 34 ? R.pick([4, 2, 5, 7, 6, 0]) : R.pick([5, 5, 7, 6, 7]); const s = { la, seed, lit: tall ? R.range(.34, .72) : R.range(.36, .66), warm: la === 3 || la === 2 ? R.range(.1, .75) : R.range(.55, .97), tint: (la === 5 || la === 7 || la === 6 ? R.pick(BR) : R.pick(DK)).map(v => v * R.range(.85, 1.1)), shift: R.pick([0, 3, 6]) };
      const show = vt ? R() < .75 : tall && R() < .35; const col = show ? R.pick(SHOW) : null; const w = x1 - x0, d = z1 - z0; this.solid.push([x0, z0, x1, z1]); const T1 = { r: [], front, home: s.warm > .72 }; this.towers.push(T1);
      const gl = { la: 8, seed: seed + 3, lit: .95, warm: R.range(.3, .8), tint: [1, 1, 1], shift: R.pick([0, 4, 8]) }, row = 8, g0 = 4; G.box(x0, z0, x1, z1, .15, 4.15, gl, { v0: row, noT: 1 });
      if (row === 8) { for (const [a, b, n, l] of [[x0, z1, 0, w], [x1, z0, 2, w], [x1, z1, 1, d], [x0, z0, 3, d]]) for (let q = 2; q < l; q += 4) { const c = R.pick([[1, .72, .42], [1, .84, .62], [.8, .92, 1], [1, .6, .75]]); const t = 2.2; const [px, pz] = n === 0 ? [a + q, b + t] : n === 2 ? [a - q, b - t] : n === 1 ? [a + t, b - q] : [a - t, b + q]; this.light(px, pz, 6.5, c, .34); } }
      let y = 4.15, X0 = x0, X1 = x1, Z0 = z0, Z1 = z1, top = h; if (show) { s.show = col; s.top = top; }
      const st = la === 0 && h > 70 ? (vt ? 4 : 2) : vt && R() < .5 ? 2 : 1; for (let i = 0; i < st; i++) { const e = i === st - 1 ? h : 4.15 + 3 * Math.round((h - 4.15) * [.34, .62, .82][i + (st === 2 ? 1 : 0)] / 3); T1.r.push({ y: e, r: [X0, Z0, X1, Z1] }); const s2 = { ...s, top: e }; G.box(X0, Z0, X1, Z1, y, e, s2, { v0: y - 4.15 + 1.5 * 0 }); if (la === 5 || la === 7) { G.box(X0 - .35, Z0 - .35, X1 + .35, Z1 + .35, e - .2, e + .7, { la: 13, seed, lit: 0, warm: 0, tint: [.55, .5, .46] }, { bot: 1 }); } else G.box(X0 - .02, Z0 - .02, X1 + .02, Z1 + .02, e, e + .9, { la: 13, seed, lit: 0, warm: 0, tint: s.tint.map(v => v * .6) }); if (i < st - 1) { const cut = 3 * Math.max(1, Math.round((X1 - X0) * .11 / 3)), cz = 3 * Math.max(1, Math.round((Z1 - Z0) * .10 / 3)); if (X1 - X0 > 18) { X0 += cut; X1 -= cut; } if (Z1 - Z0 > 15) { Z0 += cz; Z1 -= cz; } } y = e; }
      const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, rw = X1 - X0, rd = Z1 - Z0, plain = { la: 13, seed, lit: 0, warm: 0, tint: [.5, .5, .52] };
      if (show && la !== 0) { const c = col.map(v => v * .8); const k = .14; if (R() < .6) for (const [a, b] of [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]) G.glow(a - k, b - k, a + k, b + k, y - h * R.pick([.3, .6, .9]), h + .9, c); G.glow(X0 - .1, Z0 - .1, X1 + .1, Z1 + .1, h + .7, h + 1.1, c); this.glows.push([cx, h, cz, cx, h + .1, cz, ...col.map(v => v * .16), Math.max(rw, rd) * .8]); }
      if (vt && (la === 0 || R() < .35)) { let a = rw * .32, b = rd * .32, q = h; for (let i = 0; i < 3; i++) { const e = q + [9, 7, 6][i]; G.box(cx - a, cz - b, cx + a, cz + b, q, e, { ...s, top: e, show: col || [1.2, 1.15, 1] }, {}); q = e; a *= .62; b *= .62; } G.box(cx - .5, cz - .5, cx + .5, cz + .5, q, q + 24, { ...plain, tint: [.9, .9, .95], show: [1.5, 1.4, 1.2], top: q + 24 }); G.glow(cx - .3, cz - .3, cx + .3, cz + .3, q + 24, q + 24.6, [4, .1, .05]); this.glows.push([cx, q + 24.4, cz, cx, q + 24.4, cz, 1, .06, .03, 5]); }
      else { const n = 2 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const a = R.range(2, 4.5), b = R.range(1.6, 4), px = R.range(X0 + a, X1 - a), pz = R.range(Z0 + b, Z1 - b); G.box(px - a / 2, pz - b / 2, px + a / 2, pz + b / 2, h, h + R.range(1.8, 4), plain); } if (h > 85) { G.glow(cx - .25, cz - .25, cx + .25, cz + .25, h + 4, h + 4.5, [4, .1, .05]); this.glows.push([cx, h + 4.2, cz, cx, h + 4.2, cz, 1, .06, .03, 4]); }
        if (h < 60 && R() < .55) { const px = R.range(X0 + 3, X1 - 3), pz = R.range(Z0 + 3, Z1 - 3); this.tank(G, px, pz, h); } }
      // big screens and signs
      const face = (n, off, y0, wd, ht, id, e, led) => { const o = .28; if (n === 0) this.signs.push([[x0 + off, y0, z1 + o], [1, 0], wd, ht, id, e, led]); if (n === 1) this.signs.push([[x1 + o, y0, z1 - off], [0, -1], wd, ht, id, e, led]); if (n === 2) this.signs.push([[x1 - off, y0, z0 - o], [-1, 0], wd, ht, id, e, led]); if (n === 3) this.signs.push([[x0 - o, y0, z0 + off], [0, 1], wd, ht, id, e, led]); };
      for (const n of front) { const l = n % 2 ? d : w; if (row === 8) for (let q = 0; q + 4 <= l + .1; q += 4) if (R() < .55) { const wd = 3.3; face(n, q + .35, 3.12, wd, .82, 'w' + (R() * 12 | 0), 1.25, 0); }
        if (R() < .42) { const id = 't' + (R() * 16 | 0), off = R.range(1, l - 1.5), y0 = R.range(5, 8.5), wd = 1.25, ht = 5.6; const [px, pz, ux, uz] = n === 0 ? [x0 + off, z1, 0, 1] : n === 2 ? [x1 - off, z0, 0, -1] : n === 1 ? [x1, z1 - off, 1, 0] : [x0, z0 + off, -1, 0]; const A = [px + ux * .35, y0, pz + uz * .35]; this.signs.push([A, [ux, uz], wd, ht, id, 1.7, 0, 2]); const c = [[.3, 1, .45], [1, .8, .2], [1, .2, .35], [1, .3, .85], [.3, .6, 1], [.2, .8, .9]][id.slice(1) % 6]; this.glows.push([px + ux * 1, y0 + .4, pz + uz * 1, px + ux * 1, y0 + ht - .4, pz + uz * 1, ...c.map(v => v * .32), 2.6]); this.light(px + ux * 1.6, pz + uz * 1.6, 8, c, .34); }
        if (l > 17 && R() < (tall ? .30 : .16)) { const wd = 10.5, ht = wd * 9 / 16, off = R.range(1.5, l - wd - 1.5), y0 = 8 + R.range(0, 5); face(n, off, y0, wd, ht, 'b' + (R() * 8 | 0), 1.5, 1); const c = R.pick([[1, .4, .7], [.4, .7, 1], [1, .6, .3]]); const [px, pz] = n === 0 ? [x0 + off + wd / 2, z1 + 4] : n === 2 ? [x1 - off - wd / 2, z0 - 4] : n === 1 ? [x1 + 4, z1 - off - wd / 2] : [x0 - 4, z0 + off + wd / 2]; this.light(px, pz, 13, c, .4); this.glows.push([px, y0 + ht / 2, pz, px, y0 + ht / 2, pz, ...c.map(v => v * .12), 8]); } }
      if (vt && R() < .3 && la !== 0) { const n = R.pick(front), l = n % 2 ? d : w, wd = Math.min(l - 3, 15); face(n, (l - wd) / 2, h - 4 - wd * 432 / 256, wd, wd * 432 / 256, 'p' + (R() * 8 | 0), 1.5, 1); }
    };
    this.tower = tower; const hot = [[1.4, 2.4, 1], [3.6, 4.6, 1], [2.6, .6, .8]];
    for (let c = 0; c < NC; c++) for (let r = 0; r < NR; r++) {
      const x0 = c * AX + AV + WALK, x1 = (c + 1) * AX - AV - WALK, z0 = r * SZ + ST + WALK, z1 = (r + 1) * SZ - ST - WALK; let k = 0; for (const [a, b, q] of hot) k = Math.max(k, q * Math.exp(-((c + .5 - a) ** 2 * .55 + (r + .5 - b) ** 2 * .26)));
      const H = () => { const u = R(); const h = mix(24 + u * 26, 55 + u * u * 190, clamp(k * 1.15 + (R() < .12 ? .5 : 0))); return 4.15 + 3 * Math.round(h / 3); };
      if (c === HOME.c && r === HOME.r) { this.home(G, R, x0, z0, x1, z1, H, tower); continue; }
      if (c === HOME.c + 1 && r === HOME.r) { this.bankBlock(G, R, x0, z0, x1, z1, tower); continue; }
      if (c === 3 && r === 3) { this.park = [x0, z0, x1, z1]; continue; }
      let x = x0; const mid = z0 + 24; while (x < x1 - 1) { let w = 3 * Math.round(R.range(6, 12)); if (x1 - x - w < 15) w = x1 - x; const e0 = x === x0, e1 = x + w >= x1 - .1; const gap = 0; const f = (a) => [...a, ...(e0 ? [3] : []), ...(e1 ? [1] : [])]; if (w > 23 && R() < .45) tower(x, z0, x + w - gap, z1, H(), f([0, 2])); else { tower(x, z0, x + w - gap, mid, H(), f([2])); tower(x, mid + (R() < .3 ? 3 : 0), x + w - gap, z1, H(), f([0])); } x += w; }
    }
  }
  home(G, R, x0, z0, x1, z1, H, tower) { // the street of shops you can walk into; the towers behind it
    this.shopX = x0 + 1.5; this.shopZ = z1; tower(x0, z0, x0 + 33, z0 + 33, 4.15 + 45, [2, 3]); tower(x0 + 33, z0, x0 + 66, z0 + 33, 4.15 + 96, [2]); tower(x0 + 66, z0, x1, z0 + 33, 4.15 + 60, [2, 1]);
    const s = (a, b, la, h, sd, tint, sh) => { G.box(a, z1 - 12.4, b, z1 - .02, 5.2, h, { la, seed: sd, lit: .6, warm: .85, tint, shift: 0, ...(sh ? { show: sh, top: h } : {}) }, { v0: 0, bot: 1 }); G.box(a - .1, z1 - 12.4, b + .1, z1 + .33, h - .15, h + .8, { la: 13, seed: sd, lit: 0, warm: 0, tint: [.5, .46, .42] }, { bot: 1 }); };
    s(x0, x0 + 24, 5, 17.2, 11, [1, 1, 1]); s(x0 + 24, x0 + 51, 7, 20.2, 23, [.8, .68, .6]); s(x0 + 51, x0 + 69, 6, 17.2, 31, [1, .95, .9]); s(x0 + 69, x1, 5, 20.2, 47, [.72, .75, .85]);
    this.solid.push([x0, z0 + 33, x1, z1 - 12.4]); G.box(x0, z1 - 12.4, x0 + 1.4, z1, .15, 5.2, { la: 13, seed: 3, lit: 0, warm: 0, tint: [.5, .45, .42] }); G.box(x0 + 97.6, z1 - 12.4, x1, z1, .15, 5.2, { la: 13, seed: 3, lit: 0, warm: 0, tint: [.5, .45, .42] }); this.solid.push([x0, z1 - 12.4, x0 + 1.4, z1], [x0 + 97.6, z1 - 12.4, x1, z1]);
  }
  bankBlock(G, R, x0, z0, x1, z1, tower) { // the bank stands alone under its gable; the gun shop next to it has a house on top
    const w = 24, g = 13, D = 17.3, zb = z0 + 28, bx = this.bankX = x0 + 4, gx = this.gunX = bx + w + 1; tower(x0, z0, x0 + 42, zb, 4.15 + 84, [2, 3]); tower(x0 + 42, z0, x1, zb, 4.15 + 51, [2, 1]); tower(gx + g + .6, zb + 4, x1, z1, 4.15 + 72, [0, 1]);
    const ST = { la: 13, seed: 3, lit: 0, warm: 0, tint: [.86, .80, .70] }, BR = { la: 13, seed: 3, lit: 0, warm: 0, tint: [.5, .45, .42] };
    G.box(bx - .1, z1 - D, bx + w + .1, z1 - .02, 5.80, 6.6, ST, { bot: 1 }); G.box(x0, z1 - D, bx, z1 - .4, .15, 6.6, ST); G.box(bx + w, z1 - D, gx, z1 - .1, .15, 6.6, ST); G.box(bx - .1, z1 - D - .3, bx + w + .1, z1 - D, .15, 6.6, ST); this.solid.push([x0, z1 - D, bx, z1 - .4], [bx + w, z1 - D, gx, z1 - .1], [x0, zb + .0, gx + g + .6, z1 - D]);
    G.box(gx, z1 - 10.3, gx + g + .6, z1 - .02, 4.6, 21.6, { la: 5, seed: 61, lit: .55, warm: .85, tint: [.95, .8, .72], shift: 0 }, { v0: 0, bot: 1 }); G.box(gx - .1, z1 - 10.4, gx + g + .7, z1 + .3, 21.5, 22.4, { la: 13, seed: 2, lit: 0, warm: 0, tint: [.5, .46, .42] }, { bot: 1 }); G.box(gx + g, z1 - 10.3, gx + g + .6, z1, .15, 4.6, BR); this.solid.push([gx + g, z1 - 10.3, gx + g + .6, z1], [gx, z1 - D, gx + g + .6, z1 - 10.3]);
    for (let x = bx + 2; x < bx + w; x += 4) this.light(x, z1 + 2.4, 7, [1, .82, .58], .6); for (let x = gx + 2; x < gx + g; x += 4) this.light(x, z1 + 2.2, 6, [1, .86, .66], .5);
  }
  tank(G, x, z, y) { const s = { la: 13, seed: 1, lit: 0, warm: 0, tint: [.5, .36, .26] }, n = 10, r = 1.7, h = 3.6, b = y + 3; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = (i + 1) / n * 6.2832, A = [x + Math.cos(a) * r, z + Math.sin(a) * r], C = [x + Math.cos(c) * r, z + Math.sin(c) * r], m = (a + c) / 2, N = [Math.cos(m), 0, Math.sin(m)], at = [13, 1, 0, 0], bt = [...s.tint, 0], ct = [0, 0, 0, 0]; G.quad([[C[0], b, C[1]], [A[0], b, A[1]], [A[0], b + h, A[1]], [C[0], b + h, C[1]]], N, [[c, 0], [a, 0], [a, h], [c, h]], at, bt, ct); G.quad([[C[0], b + h, C[1]], [A[0], b + h, A[1]], [x, b + h + 1.3, z], [x, b + h + 1.3, z]], [N[0] * .7, .7, N[2] * .7], [[0, 0], [1, 0], [1, 1], [0, 1]], at, bt, ct); } for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.box(x + a * 1.1 - .1, z + c * 1.1 - .1, x + a * 1.1 + .1, z + c * 1.1 + .1, y, b, s); }

  // ---- bridges with lit towers and fans of cables, as in the photograph
  bridges(G) {
    const z0 = SHORE0, z1 = SHORE1, L = z1 - z0, C = { la: 13, seed: 5, lit: 0, warm: 0, tint: [.8, .82, .9] };
    for (const c of BRIDGE) { const x = c * AX, hw = 12.2, red = [1.6, .10, .06], blue = [.34, .46, 1.5], H = 58;
      for (const s of [-1, 1]) { G.box(x + s * hw - .35, z0 - 4, x + s * hw + .35, z1 + 4, -2.6, .9, { ...C, tint: [.75, .3, .28], show: [2.6, .22, .14], top: .9 }, { bot: 1 }); G.glow(x + s * (hw + .4) - .06, z0 - 4, x + s * (hw + .4) + .06, z1 + 4, .55, .75, [2.4, .16, .1]); G.glow(x + s * (hw + .4) - .06, z0 - 4, x + s * (hw + .4) + .06, z1 + 4, -2.5, -2.3, [2.4, .16, .1]); for (let z = z0; z < z1; z += 8) this.glows.push([x + s * (hw + .4), -.9, z, x + s * (hw + .4), -.9, z + 8, .55, .035, .02, 3.2]); this.solid.push([x + s * hw - .4, z0 - 4, x + s * hw + .4, z1 + 4]); for (let z = z0; z < z1 - 1; z += 4) { const i = Math.round((z - z0) / 4) % 2; this.cables.push([x + s * (hw + .42), i ? .7 : -2.4, z, x + s * (hw + .42), i ? -2.4 : .7, z + 4, 1.5, .10, .07, .10]); } }
      for (const pz of [z0 + L * .24, z0 + L * .76]) { // two leaning legs that meet high above the road
        for (const s of [-1, 1]) { const n = 12; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = (t) => x + s * (hw + 1.8) * (t < .12 ? .82 + t * 1.5 : 1 * (1 - (t - .12) / .88 * .93)), y = (t) => WATER + (H - WATER) * t, w = (t) => 1.15 - .45 * t; this.leg(G, f(a), y(a), f(b), y(b), pz, w(a), w(b), blue); } for (let i = 0; i < 6; i++) this.glows.push([x + s * 13 * (1 - i / 6.5), 2 + i * 9, pz, x + s * 13 * (1 - (i + 1) / 6.5), 11 + i * 9, pz, .10, .15, .55, 6]); this.solid.push([x + s * 14 - 1.3, pz - 1.3, x + s * 14 + 1.3, pz + 1.3]); }
        G.box(x - 13.5, pz - .8, x + 13.5, pz + .8, -4.6, -2.8, C, { bot: 1 }); this.glows.push([x, H, pz, x, H, pz, .3, .42, 1, 9]);
        for (const s of [-1, 1]) for (const e of [-1, 1]) for (let i = 1; i <= 13; i++) this.cables.push([x + s * .7, H - 2 - (13 - i) * 1.9, pz + e * .6, x + s * hw, .9, pz + e * (4 + i * 2.35), 1.25, .55, .22, .055]); }
      for (let z = z0; z < z1; z += 9) { this.light(x, z, 15, [1, .42, .25], .30); } }
  }
  leg(G, x0, y0, x1, y1, z, w0, w1, col) { const a = [13, 5, 0, 0], b = [.9, .92, 1, 0], c = [...col, 60], d = 1.1, P = (x, y, w) => [[x - w, y, z + d], [x + w, y, z + d], [x + w, y, z - d], [x - w, y, z - d]], A = P(x0, y0, w0), B = P(x1, y1, w1), nn = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; G.quad([A[i], A[j], B[j], B[i]], nn[i], [[0, y0], [2, y0], [2, y1], [0, y1]], a, b, c); } }

  // ---- roads, pavements, water, and where the street furniture goes
  street(R) {
    const p = [], n = [], k = [], ix = [], q = (P, N, K) => { const b = p.length / 3; for (const v of P) { p.push(...v); n.push(...N); k.push(K); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }, flat = (x0, z0, x1, z1, y, K) => { const nx = Math.max(1, Math.round((x1 - x0) / 62)), nz = Math.max(1, Math.round((z1 - z0) / 62)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = mix(x0, x1, i / nx), b = mix(x0, x1, (i + 1) / nx), c = mix(z0, z1, j / nz), d = mix(z0, z1, (j + 1) / nz); q([[a, y, d], [b, y, d], [b, y, c], [a, y, c]], [0, 1, 0], K); } };
    const slab = (x0, z0, x1, z1, K, y0 = 0, y = .15) => { flat(x0, z0, x1, z1, y, K); q([[x0, y0, z1], [x1, y0, z1], [x1, y, z1], [x0, y, z1]], [0, 0, 1], K); q([[x1, y0, z0], [x0, y0, z0], [x0, y, z0], [x1, y, z0]], [0, 0, -1], K); q([[x1, y0, z1], [x1, y0, z0], [x1, y, z0], [x1, y, z1]], [1, 0, 0], K); q([[x0, y0, z0], [x0, y0, z1], [x0, y, z1], [x0, y, z0]], [-1, 0, 0], K); }; this.slabs = [];
    const S = (x0, z0, x1, z1, K, y0) => { slab(x0, z0, x1, z1, K, y0); this.slabs.push([x0, z0, x1, z1]); };
    flat(0, -ST, CW, SZ * NR + ST, 0, 0); for (let c = 0; c < NC; c++) for (let r = 0; r < NR; r++) S(c * AX + AV, r * SZ + ST, (c + 1) * AX - AV, (r + 1) * SZ - ST, 1);
    S(0, SZ * NR + ST, CW, SHORE0, 2, WATER - 1); S(0, SHORE1, CW, CD - ST, 2, WATER - 1); for (const c of BRIDGE) { flat(c * AX - AV, SZ * NR + ST, c * AX + AV, CD - ST, .16, 3); for (const s of [-1, 1]) slab(c * AX + (s < 0 ? -12 : AV), SHORE0, c * AX + (s < 0 ? -AV : 12), SHORE1, 1, .0, .26); }
    this.gd = { p, n, k, ix };
    // lamps: tall ones along the avenues, smaller ones on the streets, a row on the quays
    const WARM = [1, .62, .30], WHITE = [.86, .93, 1]; const lamp = (x, z, yaw, kind, c, r, e) => { this.spots.lamp.push([x, z, yaw, kind]); if (c === WARM) (this.warm ??= new Set()).add(Math.round(x) + ',' + Math.round(z)); this.post.push([x, z, .16]); const o = kind ? 1.9 : .35, lx = x + Math.sin(yaw) * o, lz = z + Math.cos(yaw) * o, y = kind ? 7.35 : 3.6; this.lamps.push([lx, y, lz, c]); this.light(lx, lz, r, c, e); this.glows.push([lx, y, lz, lx, y, lz, c[0] * .75, c[1] * .75, c[2] * .75, kind ? 1.5 : 1]); };
    for (let c = 0; c < NC; c++) for (let r = 0; r < NR; r++) for (let i = 0; i < 3; i++) { const z = r * SZ + ST + 8 + i * 22, w = (c + r) % 3 ? WHITE : WARM; lamp(c * AX - AV - .7, z, Math.PI / 2, 1, w, 15, .95); lamp(c * AX + AV + .7, z + 11 > (r + 1) * SZ - ST - 2 ? z + 4 : z + 11, -Math.PI / 2, 1, w, 15, .95); if (i === 0) for (let j = 0; j < 4; j++) { const x = c * AX + AV + 13 + j * 27; lamp(x, r * SZ + ST + .8, Math.PI, 0, WARM, 9.5, .8); lamp(x + 9, (r + 1) * SZ - ST - .8, 0, 0, WARM, 9.5, .8); } }
    for (let x = 6; x < CW; x += 15.5) { if (BRIDGE.some(c => Math.abs(near(x, c * AX, CW) - c * AX) < 15)) continue; lamp(x, SHORE0 - 1.4, Math.PI, 0, WARM, 9.5, .85); lamp(x + 6, SHORE1 + 1.4, 0, 0, WARM, 9.5, .85); }
    for (const c of BRIDGE) for (let z = SHORE0 + 6; z < SHORE1; z += 22) { lamp(c * AX - AV - .6, z, Math.PI / 2, 1, WHITE, 15, .9); lamp(c * AX + AV + .6, z + 11, -Math.PI / 2, 1, WHITE, 15, .9); }
    // railings along the water
    const seg = []; let a = 0; for (const c of BRIDGE) { seg.push([a, c * AX - 12.4]); a = c * AX + 12.4; } seg.push([a, CW]); this.rail = seg; for (const [x0, x1] of seg) for (const z of [SHORE0 - .35, SHORE1 + .35]) { this.solid.push([x0, z - .12, x1, z + .12]); this.G.box(x0, z - .04, x1, z + .04, 1.18, 1.26, { la: 13, seed: 2, lit: 0, warm: 0, tint: [.12, .12, .13] }, { bot: 1 }); this.G.box(x0, z - .02, x1, z + .02, .66, .70, { la: 13, seed: 2, lit: 0, warm: 0, tint: [.12, .12, .13] }, { bot: 1 }); for (let x = x0 + .5; x < x1; x += 2) this.G.box(x - .04, z - .04, x + .04, z + .04, .15, 1.2, { la: 13, seed: 2, lit: 0, warm: 0, tint: [.12, .12, .13] }, { noT: 1 }); this.G.glow(x0, z + (z < SHORE1 ? .3 : -.3) - .04, x1, z + (z < SHORE1 ? .3 : -.3) + .04, -.12, -.02, [1.5, .75, .3]); }
    // trees, traffic lights, parked cars, small things
    const T = this.spots; for (let c = 0; c < NC; c++) for (let r = 0; r < NR; r++) { const bx = c * AX, bz = r * SZ, home = c === HOME.c && r === HOME.r; for (let i = 0; i < 3; i++) for (const s of [0, 1]) { const z = bz + ST + 17 + i * 16 + s * 3; T.tree.push([s ? bx + AX - AV - 1.3 : bx + AV + 1.3, z, R()]); } for (let i = 0; i < 6; i++) for (const s of [0, 1]) { const x = bx + AV + 9 + i * 17 + s * 4 + 6; if (R() < .55 && !(home && s)) T.tree.push([x, s ? bz + SZ - ST - 1.3 : bz + ST + 1.3, R()]); }
      for (const [sx, sz, yaw] of [[1, 1, Math.PI], [-1, -1, 0], [1, -1, -Math.PI / 2], [-1, 1, Math.PI / 2]]) { const x = bx + sx * (AV + .9), z = bz + sz * (ST + .9); T.light.push([x, z, yaw, Math.abs(yaw) > 1.5 && Math.abs(yaw) < 1.7 ? 1 : 0]); this.post.push([x, z, .14]); }
      for (let i = 0; i < 5; i++) { const s = i % 2, x = bx + AV + 14 + R() * 80; if (R() < .7) T.park.push([x, s ? bz + SZ - ST + 1.05 : bz + ST - 1.05, s ? Math.PI / 2 : -Math.PI / 2, R(), R()]); }
      for (const [k2, m] of [['hydrant', 1], ['bin', 3], ['bench', 2], ['bag', 2], ['box', 1]]) for (let i = 0; i < m; i++) { const s = R() < .5, x = bx + AV + 8 + R() * 88; if (home && s) continue; T.furn.push([k2, x, s ? bz + SZ - ST - (k2 === 'bag' ? .7 : .95) : bz + ST + (k2 === 'bag' ? .7 : .95), s ? 0 : Math.PI, R()]); } }
    for (let x = 14; x < CW; x += 15.5) if (!BRIDGE.some(c => Math.abs(near(x, c * AX, CW) - c * AX) < 16)) { T.tree.push([x, SZ * NR + ST + 2.2, R()]); T.furn.push(['bench', x + 4, SHORE0 - 2.4, Math.PI, R()]); T.tree.push([x + 5, SHORE1 + 5.4, R()]); }
    if (this.park) { const [x0, z0, x1, z1] = this.park; for (let i = 0; i < 46; i++) T.tree.push([R.range(x0 + 2, x1 - 2), R.range(z0 + 2, z1 - 2), R(), 1]); }
    for (const t of T.tree) this.post.push([t[0], t[1], .22]);
  }

  // ---- all the light that falls on the ground, added up once
  bakeField() {
    const W = 1024, rt = this.field = new THREE.WebGLRenderTarget(W, W, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; const L = this.lights, a = [], c = [];
    for (const [x, z, r, R, G, B] of L) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const X = x + i * CW, Z = z + j * CD, m = r * 2.6; if (X + m < 0 || X - m > CW || Z + m < 0 || Z - m > CD) continue; a.push(X, Z, r); c.push(R, G, B); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(a), 3)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(c), 3)); g.instanceCount = a.length / 3;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `in vec3 aA,aB; out vec2 q; out vec3 c; void main(){ q=position.xy*2.6; c=aB; vec2 p=(aA.xy+q*aA.z)/vec2(${CW}.,${CD}.)*2.-1.; gl_Position=vec4(p,0.,1.); }`, fragmentShader: `in vec2 q; in vec3 c; out vec4 o; void main(){ float r=dot(q,q); float e=max(0.,1.-r/6.76); o=vec4(c*e*e/pow(1.+r*1.9,1.6)*1.35,1.); }` })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); const r = this.r, o = r.getRenderTarget(), xr = r.xr.enabled, au = r.autoClear, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.xr.enabled = false; r.setClearColor(0, 1); r.autoClear = true; r.setRenderTarget(rt); r.render(s, new THREE.Camera()); r.setRenderTarget(o); r.setClearColor(cc, ca); r.autoClear = au; r.xr.enabled = xr; CT.uField.value = rt.texture;
  }
  async finish() {
    this.bakeField(); const bm = nightMat(BV, BF, { uniforms: { uShops: { value: await shops() }, uDoor: this.uDoor } }), gm = nightMat(GVS, GFS, { uniforms: { uOrg: { value: new THREE.Vector2() }, uShopR: shopR } }), wm = nightMat(WAVE + WVS, WAVE + WFS), mk = (geo, mat, mir, ord = 0) => { const m = new THREE.Mesh(geo, mat); if (mir) m.layers.enable(1); m.renderOrder = ord; return m; };
    const B = this.G.mesh(bm).geometry, D = this.gd, gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(D.n, 3)); gg.setAttribute('aK', new THREE.Float32BufferAttribute(D.k, 1)); gg.setIndex(D.ix); gg.computeBoundingSphere();
    const wg = new THREE.PlaneGeometry(CW, SHORE1 - SHORE0, 248, 53); wg.rotateX(-Math.PI / 2); wg.translate(CW / 2, WATER, (SHORE0 + SHORE1) / 2); wg.computeBoundingSphere();
    // signs
    const ids = new Map(); for (const s of this.signs) { const e = ids.get(s[4]); if (!e || e[1] * e[2] < s[2] * s[3]) ids.set(s[4], [s[4], s[2], s[3]]); } const sh = await sheet('city', [...ids.values()].map(([id, w, h]) => [0, id, ...({ t: [1.1, 5], w: [3, .75], b: [5.4, 3.04], p: [2.9, 4.9] }[id[0]] || [w, h])]), 4096), sp = [], su = [], ss = [], si = [];
    for (const [A, d, w, h, id, e, led, two] of this.signs) { const r = sh.at[id]; if (!r) continue; const [a, b, c, f] = r; for (const back of two ? [0, 1] : [0]) { const k = sp.length / 3, P0 = [A[0], A[2]], P1 = [A[0] + d[0] * w, A[2] + d[1] * w], [L, Q] = back ? [P1, P0] : [P0, P1]; sp.push(L[0], A[1], L[1], Q[0], A[1], Q[1], Q[0], A[1] + h, Q[1], L[0], A[1] + h, L[1]); su.push(a, f, c, f, c, b, a, b); for (let i = 0; i < 4; i++) ss.push(e, led || 0, (c - a) * 4096); si.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 3)); sg.setIndex(si); sg.computeBoundingSphere(); const sm = nightMat(SGV, SGF, { uniforms: { uSign: { value: sh.tex } } });
    // cables and halos
    const cg = new THREE.InstancedBufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3]); const cv = new Float32Array(this.cables.flat()), ib = new THREE.InstancedInterleavedBuffer(cv, 10); cg.setAttribute('aA', new THREE.InterleavedBufferAttribute(ib, 3, 0)); cg.setAttribute('aB', new THREE.InterleavedBufferAttribute(ib, 3, 3)); cg.setAttribute('aC', new THREE.InterleavedBufferAttribute(ib, 4, 6)); cg.instanceCount = this.cables.length; cg.boundingSphere = B.boundingSphere; const cm = nightMat(CBV, CBF, { uniforms: { uPix: { value: .0009 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const gl = glowMesh(this.glows, .8); gl.geometry.boundingSphere = B.boundingSphere;
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.add(mk(B, bm, 1), mk(gg, gm, 0), mk(wg, wm, 0), mk(sg, sm, 1), mk(cg, cm, 1, 3)); const h = mk(gl.geometry, gl.material, 1, 5); g.add(h); this.root.add(g); this.copies.push(g); } this.groundMat = gm; this.mats = { bm, gm, wm, sm };
    const sk = this.sky = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), nightMat(SKV, SKF, { side: THREE.BackSide, depthWrite: false })); sk.frustumCulled = false; sk.renderOrder = -10; sk.layers.enable(1); this.root.add(sk); this.stats = { tris: B.index.count / 3, lights: this.lights.length, glows: this.glows.length, signs: this.signs.length };
  }
  // the four copies round the point where you are
  place(x, z) { const cx = Math.floor(x / CW - .5), cz = Math.floor(z / CD - .5); let i = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) this.copies[i++].position.set((cx + a) * CW, 0, (cz + b) * CD); this.near = [Math.round((x - CW / 2) / CW) * CW, Math.round((z - CD / 2) / CD) * CD]; }

  // ---- solid things: pushes a circle out of walls, returns how hard it was stopped
  collide(p, r, out) { const x = wrap(p.x, CW), z = wrap(p.z, CD); let dx = 0, dz = 0; const cell = this.cell(x, z); for (const [a, b, c, d] of cell.box) { const X = x + dx, Z = z + dz; if (X < a - r || X > c + r || Z < b - r || Z > d + r) continue; const nx = clamp(X, a, c), nz = clamp(Z, b, d); let ex = X - nx, ez = Z - nz, l = Math.hypot(ex, ez); if (l > r) continue; if (l > 1e-4) { dx += ex / l * (r - l); dz += ez / l * (r - l); } else { const m = [X - a, c - X, Z - b, d - Z], k = m.indexOf(Math.min(...m)); if (k === 0) dx -= m[0] + r; else if (k === 1) dx += m[1] + r; else if (k === 2) dz -= m[2] + r; else dz += m[3] + r; } }
    for (const [a, b, q] of cell.post) { const ex = x + dx - a, ez = z + dz - b, l = Math.hypot(ex, ez), m = r + q; if (l < m && l > 1e-4) { dx += ex / l * (m - l); dz += ez / l * (m - l); } } out.x = dx; out.z = dz; return dx || dz; }
  cell(x, z) { if (!this.grid) { const S = this.gs = 16, n = this.gn = Math.ceil(CW / S), m = this.gm = Math.ceil(CD / S); this.grid = Array.from({ length: n * m }, () => ({ box: [], post: [] })); const add = (k, v, a, b, c, d) => { for (let i = Math.floor(a / S); i <= Math.floor(c / S); i++) for (let j = Math.floor(b / S); j <= Math.floor(d / S); j++) this.grid[wrap(j, m) * n + wrap(i, n)][k].push(v); }; for (const s of this.solid) add('box', s, s[0] - 3, s[1] - 3, s[2] + 3, s[3] + 3); for (const s of this.post) add('post', s, s[0] - 3, s[1] - 3, s[0] + 3, s[1] + 3); } return this.grid[Math.min(this.gm - 1, Math.floor(z / this.gs)) * this.gn + Math.min(this.gn - 1, Math.floor(x / this.gs))]; }
  water(px, pz) { const x = wrap(px, CW), z = wrap(pz, CD); return z > SHORE0 + .3 && z < SHORE1 - .3 && !BRIDGE.some(c => Math.abs(near(x, c * AX, CW) - c * AX) < 13); }
  lampY(x, z) { return this.height(x, z) < .01 ? .15 : this.height(x, z); }
  lampWarm(x, z) { return this.warm.has(Math.round(x) + ',' + Math.round(z)); }
  height(px, pz) { const x = wrap(px, CW), z = wrap(pz, CD); if (z > SZ * NR + ST && z < CD - ST) { for (const c of BRIDGE) { const d = Math.abs(near(x, c * AX, CW) - c * AX); if (d < AV) return .16; if (d < 12 && z > SHORE0 && z < SHORE1) return .26; } return .15; } const lx = Math.abs(near(x, 0, AX)), a = wrap(x + AX / 2, AX) - AX / 2, b = wrap(z + SZ / 2, SZ) - SZ / 2; return Math.abs(a) < AV || Math.abs(b) < ST ? 0 : .15; }
}
