// All GLSL. One shared "scene" chunk (BVH + room + lights) is used by three passes:
//   PHOTON : light -> mirrors -> room, records where each photon lands
//   CACHE  : low-res irradiance on the room surfaces (diffuse interreflection)
//   VIEW   : camera path tracing
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
export const QUAD_VS = HEAD + `
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

const SCENE = `
#define PI 3.14159265
#define EPS 4e-4
uniform sampler2D uNodes,uTris,uCaustic,uCache;
uniform int uNNodes,uNLights;
uniform uint uSeed;
uniform vec3 uRoomMin,uRoomMax;
uniform vec4 uMat[16];       // rgb, kind: 0 matte, 1 mirror, 2 dichroic, 3 satin metal (reflects, but casts no light)
uniform float uRough[16];
uniform vec3 uRoomCol[3];    // wall, floor, ceiling
uniform float uGloss, uCausticScale;
uniform vec3 uLp[4],uLu[4],uLv[4],uLn[4],uLa[4],uLb[4],uLc[4]; // pos, half axes, normal, top/mid/bottom radiance
uniform vec4 uLk[4];         // profile: 0 diffuse / 1 cone(cosIn,cosOut) / 2 framed gate(half w, half h, soft; soft<0 = round)

uint seed; uniform float uLD; int dimN=0; // uLD>0: per-pixel offsets stay fixed and frames follow an even sequence, so history averages quickly
uint pcg(){ seed=seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return (w>>22u)^w; }
float rnd(){ float x=float(pcg()>>8u)/16777216.; if(uLD>0.){ dimN++; x=fract(x+uLD*((dimN&1)==1?.7548776662:.5698402910)); } return x; }
void initSeed(ivec2 p){ uvec3 v=uvec3(uint(p.x),uint(p.y),uSeed)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; seed=v.x^v.z; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
ivec2 tx(int i){ return ivec2(i&2047,i>>11); }
void basis(vec3 n,out vec3 a,out vec3 b){ a=normalize(abs(n.x)>.7?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))); b=cross(n,a); }
vec3 cosDir(vec3 n){ vec3 a,b; basis(n,a,b); float r=sqrt(rnd()),f=6.2831853*rnd(); return normalize(a*r*cos(f)+b*r*sin(f)+n*sqrt(max(0.,1.-r*r))); }

struct Hit{ float t; vec3 n; vec3 ng; int mat; int surf; int light; vec2 uv; };

// threaded (stackless) BVH
int bvh(vec3 o,vec3 d,float tmax,bool any,out float tHit,out vec2 bc){
  vec3 inv=1./(d+vec3(equal(d,vec3(0)))*1e-9);
  int best=-1,i=0; tHit=tmax; bc=vec2(0);
  for(int guard=0;guard<4000;guard++){
    if(i>=uNNodes) break;
    vec4 a=texelFetch(uNodes,tx(2*i),0), b=texelFetch(uNodes,tx(2*i+1),0);
    vec3 t0=(a.xyz-o)*inv,t1=(b.xyz-o)*inv; vec3 mn=min(t0,t1),mx=max(t0,t1);
    float n=max(max(mn.x,mn.y),max(mn.z,0.)),f=min(min(mx.x,mx.y),min(mx.z,tHit));
    if(n>f*1.000001){ i=int(a.w); continue; }
    if(b.w<0.){ i++; continue; }
    int code=int(b.w),first=code>>3,cnt=code&7;
    for(int k=0;k<cnt;k++){
      int ti=(first+k)*6;
      vec3 p0=texelFetch(uTris,tx(ti),0).xyz;
      vec3 e1=texelFetch(uTris,tx(ti+1),0).xyz-p0,e2=texelFetch(uTris,tx(ti+2),0).xyz-p0;
      vec3 h=cross(d,e2); float det=dot(e1,h); if(abs(det)<1e-12) continue;
      float g=1./det; vec3 s=o-p0; float u=dot(s,h)*g; vec3 q=cross(s,e1); float v=dot(d,q)*g,t=dot(e2,q)*g;
      if(u>=0.&&v>=0.&&u+v<=1.&&t>1e-5&&t<tHit){ tHit=t; best=first+k; bc=vec2(u,v); }
    }
    if(any&&best>=0) break;
    i=int(a.w);
  }
  return best;
}
Hit scene(vec3 o,vec3 d){
  Hit h; h.light=-1; h.surf=-1; h.mat=0; h.uv=vec2(0);
  vec3 dd=d+vec3(equal(d,vec3(0)))*1e-9;
  vec3 tb=max((uRoomMin-o)/dd,(uRoomMax-o)/dd);
  float t=min(tb.x,min(tb.y,tb.z));
  vec3 q=(o+d*t-uRoomMin)/(uRoomMax-uRoomMin);
  if(t==tb.x){ h.surf=d.x<0.?0:1; h.n=vec3(-sign(d.x),0.,0.); h.uv=q.zy; }
  else if(t==tb.y){ h.surf=d.y<0.?2:3; h.n=vec3(0.,-sign(d.y),0.); h.uv=q.xz; }
  else { h.surf=d.z<0.?4:5; h.n=vec3(0.,0.,-sign(d.z)); h.uv=q.xy; }
  h.ng=h.n;
  for(int i=0;i<uNLights;i++){
    float c=dot(d,uLn[i]); if(c>=0.) continue;
    float s=dot(uLp[i]-o,uLn[i])/c; if(s<1e-4||s>=t) continue;
    vec3 r=o+d*s-uLp[i]; vec2 w=vec2(dot(r,uLu[i])/dot(uLu[i],uLu[i]),dot(r,uLv[i])/dot(uLv[i],uLv[i]));
    if(uLk[i].x<.5?max(abs(w.x),abs(w.y))<1.:dot(w,w)<1.){ t=s; h.light=i; h.surf=-1; h.uv=w; }
  }
  float tt; vec2 bc; int k=bvh(o,d,t,false,tt,bc);
  if(k>=0){
    t=tt; h.light=-1; h.surf=-1; int ti=k*6;
    vec4 a=texelFetch(uTris,tx(ti),0); vec3 p1=texelFetch(uTris,tx(ti+1),0).xyz,p2=texelFetch(uTris,tx(ti+2),0).xyz;
    vec3 n0=texelFetch(uTris,tx(ti+3),0).xyz,n1=texelFetch(uTris,tx(ti+4),0).xyz,n2=texelFetch(uTris,tx(ti+5),0).xyz;
    h.ng=normalize(cross(p1-a.xyz,p2-a.xyz)); h.n=normalize(n0*(1.-bc.x-bc.y)+n1*bc.x+n2*bc.y);
    int m=int(a.w); bool back=dot(h.ng,d)>0.;
    h.mat=back?m>>4:m&15; if(back){ h.ng=-h.ng; h.n=-h.n; }
  }
  h.t=t; return h;
}
vec3 emitL(int i,vec3 d,vec2 w){ // d: direction leaving the light
  vec4 k=uLk[i]; float g=1.;
  if(k.x>1.5){ if(d.z>-1e-3) return vec3(0); // framing projector: shutters cut the beam to the artwork outline
    vec2 q=uLp[i].xy+d.xy*((.1-uLp[i].z)/d.z)-vec2(0.,1.7); float s=abs(k.w);
    if(k.w<0.) g=1.-smoothstep(1.,1.+s/k.y,length(q/k.yz)); else { q=abs(q); g=(1.-smoothstep(k.y,k.y+s,q.x))*(1.-smoothstep(k.z,k.z+s,q.y)); } }
  else if(k.x>.5) g=smoothstep(k.z,k.y,dot(d,uLn[i]));
  vec3 c=w.y>0.?mix(uLb[i],uLa[i],w.y):mix(uLb[i],uLc[i],-w.y);
  return c*g;
}
vec3 sampleL(int i,out vec2 w){
  if(uLk[i].x<.5) w=vec2(rnd(),rnd())*2.-1.; else { float r=sqrt(rnd()),f=6.2831853*rnd(); w=r*vec2(cos(f),sin(f)); }
  return uLp[i]+uLu[i]*w.x+uLv[i]*w.y;
}
float areaL(int i){ return length(uLu[i])*length(uLv[i])*(uLk[i].x<.5?4.:PI); }

// mirror response: Schlick metal, or an angle dependent thin-film
vec3 mirrorTint(int m,float c){
  vec3 f=uMat[m].rgb;
  if(uMat[m].w>1.5&&uMat[m].w<2.5){ float ph=6.2831853*(1.15*sqrt(1.-(1.-c*c)/2.1)); f=mix(vec3(.12),vec3(.97),.5+.5*cos(ph*vec3(1.55,1.95,2.45)+vec3(.3,1.2,2.6))); }
  return f+(1.-f)*pow(1.-c,5.);
}
vec3 mirrorDir(vec3 d,Hit h){
  vec3 n=h.n; float r=uRough[h.mat];
  if(r>0.){ vec3 a,b; basis(n,a,b); float q=r*sqrt(-log(max(1e-5,1.-rnd()))),f=6.2831853*rnd(); n=normalize(n+a*q*cos(f)+b*q*sin(f)); }
  vec3 o=reflect(d,n); return dot(o,h.ng)<1e-3?reflect(d,h.ng):o;
}
// atlas: 6 room surfaces in 3x2 tiles
vec3 atlas(sampler2D s,int surf,vec2 uv){
  vec2 sz=vec2(textureSize(s,0))/vec2(3,2); uv=clamp(uv,.5/sz,1.-.5/sz);
  return textureLod(s,(vec2(surf%3,surf/3)+uv)/vec2(3,2),0.).rgb;
}
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  #define HH(q) fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453)
  return mix(mix(HH(i),HH(i+vec2(1,0)),f.x),mix(HH(i+vec2(0,1)),HH(i+vec2(1,1)),f.x),f.y); }
`;

const TRACE = `
vec3 nee(vec3 p,vec3 n){
  vec3 sel=vec3(0),sx=p; float tot=0.,sw=1.;
  for(int i=0;i<uNLights;i++){
    vec2 w; vec3 x=sampleL(i,w),v=x-p; float d2=dot(v,v); v/=sqrt(d2);
    float cp=dot(n,v),cl=-dot(uLn[i],v); if(cp<=0.||cl<=0.) continue;
    vec3 e=emitL(i,-v,w)*cp*cl*areaL(i)/max(d2,1e-3); float l=lum(e); if(l<=0.) continue;
    tot+=l; if(rnd()*tot<=l){ sel=e; sx=x; sw=l; }
  }
  if(tot<=0.) return vec3(0);
  vec3 v=sx-p; float L=length(v),tt; vec2 bc;
  return bvh(p+n*EPS,v/L,L-2e-3,true,tt,bc)>=0?vec3(0):sel*tot/sw;
}
vec3 trace(vec3 o,vec3 d,int dd,bool gather){
  vec3 L=vec3(0),T=vec3(1);
  for(int b=0;b<14;b++){
    Hit h=scene(o,d);
    if(h.light>=0){ if(dd==0) L+=T*emitL(h.light,-d,h.uv); break; } // after a diffuse bounce, lights are covered by nee + photons
    vec3 p=o+d*h.t;
    if(h.surf<0&&uMat[h.mat].w>.5){ T*=mirrorTint(h.mat,clamp(-dot(d,h.n),0.,1.)); d=mirrorDir(d,h); o=p+h.ng*EPS; continue; }
    vec3 alb=h.surf<0?uMat[h.mat].rgb:h.surf==2?uRoomCol[1]:h.surf==3?uRoomCol[2]:uRoomCol[0];
    if(h.surf==2){ vec2 q=p.xz;
      float m=vn(q*1.3)*.5+vn(q*4.1)*.3+vn(q*17.)*.2; alb*=.78+.44*m;
      if(dd==0){ float F=uGloss*(.04+.96*pow(1.-clamp(-dot(d,h.n),0.,1.),5.));
        if(rnd()<F){ vec3 a=cosDir(h.n); float r=.05+.07*m; vec3 mm=normalize(h.n+vec3(a.x,0.,a.z)*r); d=reflect(d,mm); d.y=abs(d.y)+1e-3; d=normalize(d); o=p+h.ng*EPS; continue; } } }
    vec3 E=nee(p,h.n);
    if(h.surf>=0) E+=atlas(uCaustic,h.surf,h.uv)*uCausticScale;
    if(h.surf>=0&&(dd>0||!gather)){ E+=atlas(uCache,h.surf,h.uv); L+=T*alb/PI*E; break; }
    L+=T*alb/PI*E;
    if(dd>0) break;
    dd=1; T*=alb; o=p+h.ng*EPS; d=cosDir(h.n);
  }
  return L;
}`;

export const VIEW_FS = HEAD + SCENE + TRACE + `
uniform vec3 uEye,uR,uU,uF; uniform vec2 uRes; uniform bool uGather; uniform float uLens,uFocus;
out vec4 o;
void main(){
  initSeed(ivec2(gl_FragCoord.xy));
  vec2 j=vec2(rnd()+rnd(),rnd()+rnd())-.5; // tent filter
  vec2 q=((gl_FragCoord.xy-.5+j)/uRes*2.-1.);
  vec3 f=uF+uR*q.x+uU*q.y,e=uEye;
  if(uLens>0.){ float r=uLens*sqrt(rnd()),a=6.2831853*rnd(); vec3 l=normalize(uR)*r*cos(a)+normalize(uU)*r*sin(a); e+=l; f=f*uFocus-l; }
  vec3 c=trace(e,normalize(f),0,uGather);
  float m=max(c.r,max(c.g,c.b)); if(!(m<1e6)) c=vec3(0); else if(m>40.) c*=40./m;
  o=vec4(c,1.);
}`;

export const CACHE_FS = HEAD + SCENE + TRACE + `
uniform float uAlpha; out vec4 o;
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); initSeed(ip+ivec2(7000));
  ivec2 sz=textureSize(uCache,0)/ivec2(3,2); ivec2 tl=ip/sz; int s=tl.x+3*tl.y;
  vec2 uv=(vec2(ip-tl*sz)+vec2(rnd(),rnd()))/vec2(sz); vec3 S=uRoomMax-uRoomMin,p,n;
  if(s<2){ p=vec3(float(s),uv.y,uv.x); n=vec3(1.-2.*float(s),0.,0.); } else if(s<4){ p=vec3(uv.x,float(s-2),uv.y); n=vec3(0.,5.-2.*float(s),0.); } else { p=vec3(uv,float(s-4)); n=vec3(0.,0.,9.-2.*float(s)); }
  p=uRoomMin+p*S+n*EPS;
  vec3 E=vec3(0); for(int i=0;i<3;i++){ vec3 c=trace(p,cosDir(n),1,false); E+=min(c,vec3(20.)); }
  E*=PI/3.; if(!(lum(E)<1e6)) E=vec3(0);
  o=vec4(mix(texelFetch(uCache,ip,0).rgb,E,uAlpha),1.);
}`;

// Photon: choose a point on a light and a point on a mirror triangle, connect, then follow the reflections.
export const PHOTON_FS = HEAD + SCENE + `
uniform int uNMir,uPW; layout(location=0) out vec4 oPos; layout(location=1) out vec4 oPow;
void main(){
  initSeed(ivec2(gl_FragCoord.xy)+ivec2(3000)); oPos=vec4(-1); oPow=vec4(0);
  if(uNMir==0||uNLights==0) return;
  uint id=uint(gl_FragCoord.x)+uint(gl_FragCoord.y)*uint(uPW), fs=uSeed*2654435769u;
  #define SQ(A,B) (float((id*A+fs*B)>>8u)/16777216.)
  int li=min(int(SQ(3859688246u,747796405u)*float(uNLights)),uNLights-1),k=min(int(SQ(3468523333u,2891336453u)*float(uNMir)),uNMir-1);
  int ti=int(texelFetch(uTris,tx(k*6+1),0).w)*6;
  vec4 a=texelFetch(uTris,tx(ti),0); vec3 e1=texelFetch(uTris,tx(ti+1),0).xyz-a.xyz,e2=texelFetch(uTris,tx(ti+2),0).xyz-a.xyz;
  float u=SQ(3117003368u,277803737u),v=SQ(2801107665u,1664525u); if(u+v>1.){u=1.-u;v=1.-v;}
  vec3 y=a.xyz+e1*u+e2*v,cr=cross(e1,e2); float ar=length(cr)*.5; vec3 ng=cr/max(ar*2.,1e-12);
  vec2 w; vec3 x=sampleL(li,w),d=y-x; float D=length(d); d/=D;
  float cm=-dot(ng,d),cl=dot(uLn[li],d); if(cm<=0.||cl<=0.) return;
  vec3 P=emitL(li,d,w)*cm*cl*areaL(li)*ar*float(uNMir)*float(uNLights)/(D*D);
  if(lum(P)<=0.) return;
  vec3 o=x+d*1e-4;
  for(int b=0;b<7;b++){
    Hit h=scene(o,d);
    if(b==0&&(h.surf>=0||h.light>=0||abs(h.t-D)>2e-3)) return;   // something was in the way
    if(h.light>=0) return;
    if(h.surf>=0){ oPos=vec4((vec2(h.surf%3,h.surf/3)+h.uv)/vec2(3,2),float(h.surf),1.); oPow=vec4(P,1.); return; }
    if(uMat[h.mat].w<.5||uMat[h.mat].w>2.5) return;
    P*=mirrorTint(h.mat,clamp(-dot(d,h.n),0.,1.)); vec3 p=o+d*h.t; d=mirrorDir(d,h); o=p+h.ng*EPS;
  }
}`;
// ---------- live path: used while something moves ----------
// Each pixel follows the mirrors to the first matte surface. Noisy light arriving there (E) is kept apart from the sharp part
// (tint, thrown light, lamps), so only E gets filtered. The filter compares positions on that matte surface, even through mirrors.
const CAM = `uniform vec3 uEye,uR,uU,uF; uniform vec2 uRes,uJit;
vec3 ray(vec2 px){ vec2 q=(px+uJit)/uRes*2.-1.; return normalize(uF+uR*q.x+uU*q.y); }
`;
export const LIVE_FS = HEAD + SCENE + TRACE + CAM + `
layout(location=0) out vec4 oE; layout(location=1) out vec4 oA; layout(location=2) out vec4 oP; layout(location=3) out vec4 oL;
void main(){
  initSeed(ivec2(gl_FragCoord.xy)); vec3 o=uEye,d=ray(gl_FragCoord.xy),T=vec3(1),L=vec3(0),E=vec3(0),A=vec3(0),P=vec3(0),W=vec3(0),to=vec3(0),td=vec3(0,0,1); float D=0.,id=20.; int tdd=0;
  for(int b=0;b<12;b++){
    Hit h=scene(o,d); D+=h.t; vec3 p=o+d*h.t; P=p;
    if(h.light>=0){ L+=T*emitL(h.light,-d,h.uv); id=10.+float(h.light); break; }
    if(h.surf<0&&uMat[h.mat].w>.5){ T*=mirrorTint(h.mat,clamp(-dot(d,h.n),0.,1.)); d=mirrorDir(d,h); o=p+h.ng*EPS;
      if(uRough[h.mat]>0.){ A=T; id=30.+float(h.mat); W=vec3(1); to=o; td=d; break; } continue; }
    vec3 alb=h.surf<0?uMat[h.mat].rgb:h.surf==2?uRoomCol[1]:h.surf==3?uRoomCol[2]:uRoomCol[0]; float F=0.;
    to=p+h.ng*EPS;
    if(h.surf==2){ vec2 q=p.xz; float m=vn(q*1.3)*.5+vn(q*4.1)*.3+vn(q*17.)*.2; alb*=.78+.44*m;
      F=uGloss*(.04+.96*pow(1.-clamp(-dot(d,h.n),0.,1.),5.)); vec3 a=cosDir(h.n); td=reflect(d,normalize(h.n+vec3(a.x,0.,a.z)*(.05+.07*m))); td.y=abs(td.y)+1e-3; td=normalize(td); W=F*PI/max(alb,vec3(.02)); }
    A=T*alb/PI; E=(nee(p,h.n)+nee(p,h.n))*.5*(1.-F); id=h.surf>=0?float(h.surf):7.;
    if(h.surf>=0) L+=A*(1.-F)*(atlas(uCaustic,h.surf,h.uv)*uCausticScale+atlas(uCache,h.surf,h.uv)); else { td=cosDir(h.n); W=vec3(PI); tdd=1; }
    break;
  }
  if(W.x>0.) E+=W*trace(to,td,tdd,false);
  float m=max(E.r,max(E.g,E.b)); if(!(m<1e6)) E=vec3(0); else if(m>60.) E*=60./m;
  if(!(lum(L)<1e6)) L=vec3(0);
  oE=vec4(E,1.); oA=vec4(A,D); oP=vec4(P,id); oL=vec4(min(L,vec3(60.)),1.);
}`;
const REPRO = CAM + `
uniform vec3 uPEye,uPR,uPU,uPF; uniform vec2 uPRes;
vec2 back(vec3 v){ v-=uPEye; float z=dot(v,uPF); if(z<1e-3) return vec2(-99); return (vec2(dot(v,uPR)/dot(uPR,uPR),dot(v,uPU)/dot(uPU,uPU))/z*.5+.5)*uPRes; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
`;
export const TEMP_FS = HEAD + REPRO + `
uniform sampler2D uE,uP,uA,uHE,uHP,uHM; uniform float uMin; layout(location=0) out vec4 oE; layout(location=1) out vec4 oM;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec3 E=texelFetch(uE,q,0).rgb; vec4 P=texelFetch(uP,q,0); float D=texelFetch(uA,q,0).w,l=lum(E);
  vec2 s=back(uEye+ray(gl_FragCoord.xy)*D)-.5,f=fract(s); ivec2 b=ivec2(floor(s)); vec4 H=vec4(0); vec2 M=vec2(0); float w=0.,far=0.,lim=max(.12,D*.03);
  for(int i=0;i<4;i++){ ivec2 k=ivec2(i&1,i>>1),r=b+k; if(r.x<0||r.y<0||r.x>=int(uPRes.x)||r.y>=int(uPRes.y)) continue; vec4 Q=texelFetch(uHP,r,0); float e=distance(Q.xyz,P.xyz);
    if(Q.w!=P.w||e>lim) continue; float g=(k.x==1?f.x:1.-f.x)*(k.y==1?f.y:1.-f.y)+1e-3; H+=g*texelFetch(uHE,r,0); M+=g*texelFetch(uHM,r,0).xy; far+=g*e; w+=g; }
  float n=1.; if(w>.02){ H/=w; M/=w; far/=w; n=min(H.w+1.,40.); float a=clamp(max(1./n,uMin)+far*.6,0.,1.); E=mix(H.rgb,E,a); M=mix(M,vec2(l,l*l),a); } else M=vec2(l,l*l);
  float v=max(0.,M.y-M.x*M.x);
  if(n<5.){ float a=0.,c=0.,m=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ ivec2 r=clamp(q+ivec2(x,y),ivec2(0),ivec2(uRes)-1); if(texelFetch(uP,r,0).w!=P.w) continue; float z=lum(texelFetch(uE,r,0).rgb); a+=z; c+=z*z; m+=1.; } a/=m; v=max(v,(c/m-a*a)*(5./n)); }
  oE=vec4(E,n); oM=vec4(M,v,1.); }`;
export const ATROUS_FS = HEAD + `
uniform sampler2D uE,uP,uA,uM; uniform vec2 uRes; uniform int uStep; uniform float uPix; out vec4 o;
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 E=texelFetch(uE,q,0),P=texelFetch(uP,q,0); if(uStep==1) E.w=texelFetch(uM,q,0).z;
  float l=lum(E.rgb),sg=max(texelFetch(uA,q,0).w*uPix*float(uStep)*5.,.008),vs=0.,vw=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 r=clamp(q+ivec2(x,y),ivec2(0),ivec2(uRes)-1); float g=float((2-abs(x))*(2-abs(y))); vs+=g*(uStep==1?texelFetch(uM,r,0).z:texelFetch(uE,r,0).w); vw+=g; }
  float sl=3.5*sqrt(vs/vw)+.01*l+1e-4; vec3 c=E.rgb; float w=1.,v=E.w;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ if((x==0&&y==0)||abs(x)+abs(y)>3) continue; ivec2 r=q+ivec2(x,y)*uStep; if(r.x<0||r.y<0||r.x>=int(uRes.x)||r.y>=int(uRes.y)) continue;
    vec4 Q=texelFetch(uP,r,0); if(Q.w!=P.w) continue; vec4 F=texelFetch(uE,r,0); vec3 dp=Q.xyz-P.xyz; if(uStep==1) F.w=texelFetch(uM,r,0).z;
    float k=exp(-float(x*x+y*y)*.35-dot(dp,dp)/(sg*sg)-abs(lum(F.rgb)-l)/sl); c+=k*F.rgb; v+=k*k*F.w; w+=k; }
  o=vec4(c/w,v/(w*w)); }`;
export const COMP_FS = HEAD + `uniform sampler2D uE,uA,uL; out vec4 o; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(uL,q,0).rgb+texelFetch(uA,q,0).rgb*texelFetch(uE,q,0).rgb,1.); }`;
export const TAA_FS = HEAD + REPRO + `
uniform sampler2D uC,uA,uH; uniform vec2 uHSize; uniform float uKeep; out vec4 o;
vec3 sq(vec3 c){ return c/(1.+lum(c)); } vec3 un(vec3 c){ return c/max(1e-3,1.-lum(c)); } // compressed range, so a bright pixel cannot dominate an edge
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec3 c=sq(texelFetch(uC,q,0).rgb),m=vec3(0),v=vec3(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 z=sq(texelFetch(uC,clamp(q+ivec2(x,y),ivec2(0),ivec2(uRes)-1),0).rgb); m+=z; v+=z*z; } m/=9.; v=sqrt(max(vec3(0),v/9.-m*m));
  vec2 s=back(uEye+ray(gl_FragCoord.xy)*texelFetch(uA,q,0).w)-uJit;
  if(uKeep>0.&&all(greaterThan(s,vec2(0)))&&all(lessThan(s,uPRes))){ vec3 h=sq(textureLod(uH,clamp(s,vec2(.5),uPRes-.5)/uHSize,0.).rgb); c=mix(c,clamp(h,m-1.1*v,m+1.1*v),uKeep); }
  o=vec4(un(c),1.); }`;
export const XFADE_FS = HEAD + `uniform sampler2D uA,uB; uniform vec2 uOut,uUV; uniform float uScale,uK; out vec4 o; void main(){ vec2 q=gl_FragCoord.xy/uOut; o=vec4(mix(textureLod(uA,q*uUV,0.).rgb,textureLod(uB,q,0.).rgb*uScale,uK),1.); }`;

export const SPLAT_VS = HEAD + `
uniform sampler2D uPos,uPow; uniform float uSize; uniform vec3 uRoom; uniform vec2 uTile; uniform float uInvN;
flat out vec3 vP; flat out vec2 vT;
void main(){
  int w=textureSize(uPos,0).x; ivec2 q=ivec2(gl_VertexID%w,gl_VertexID/w);
  vec4 a=texelFetch(uPos,q,0); gl_PointSize=uSize;
  if(a.w<.5){ gl_Position=vec4(9,9,9,1); vP=vec3(0); vT=vec2(0); return; }
  int s=int(a.z); vec2 dim=s<2?uRoom.zy:s<4?uRoom.xz:uRoom.xy; vec2 px=dim/uTile;
  float R=uSize*.5,ar=uSize<1.5?uSize*uSize:PIx*R*R*.5;
  vP=texelFetch(uPow,q,0).rgb*uInvN/(px.x*px.y*ar); vT=vec2(float(s%3),float(s/3));
  gl_Position=vec4(a.xy*2.-1.,0.,1.);
}`.replace('PIx', '3.14159265');
export const SPLAT_FS = HEAD + `
flat in vec3 vP; flat in vec2 vT; uniform float uSize; uniform vec2 uTile; out vec4 o;
void main(){ if(floor(gl_FragCoord.xy/uTile)!=vT) discard;
  vec2 c=gl_PointCoord*2.-1.; float w=uSize<1.5?1.:max(0.,1.-dot(c,c)); o=vec4(vP*w,w); }`;
export const MIX_FS = HEAD + `
uniform sampler2D uSharp,uSoft; uniform float uKs,uKf,uN; out vec4 o;
void main(){ vec2 ts=vec2(textureSize(uSharp,0))/vec2(3,2),tf=vec2(textureSize(uSoft,0))/vec2(3,2),t=floor(gl_FragCoord.xy/ts),uv=gl_FragCoord.xy/ts-t;
  vec4 a=texelFetch(uSharp,ivec2(gl_FragCoord.xy),0)*uKs,b=vec4(0); float w=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 q=clamp(uv+vec2(x,y)/tf,.5/tf,1.-.5/tf); float g=float((2-abs(x))*(2-abs(y))); b+=g*textureLod(uSoft,(t+q)/vec2(3,2),0.); w+=g; }
  b*=uKf/w; o=vec4(mix(b.rgb,a.rgb,smoothstep(uN,uN*5.,b.w)),1.); }`; // b.w: photons per soft texel, itself smooth, so the choice does not bias the light
export const BLUR_FS = HEAD + `
uniform sampler2D uT; uniform int uStep; out vec4 o; // smooths the bounced-light grid within each wall
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),sz=textureSize(uT,0)/ivec2(3,2),t=p/sz*sz; vec3 c=vec3(0); float w=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ ivec2 q=p-t+ivec2(x,y)*uStep; if(q.x<0||q.y<0||q.x>=sz.x||q.y>=sz.y) continue; float g=exp(-float(x*x+y*y)*.3); c+=g*texelFetch(uT,t+q,0).rgb; w+=g; }
  o=vec4(c/w,1.); }`;
export const FADE_FS = HEAD + `out vec4 o; void main(){ o=vec4(0); }`;

export const DOWN_FS = HEAD + `
uniform sampler2D uT; uniform vec2 uUV; uniform float uScale; uniform vec2 uOut; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uOut*uUV,p=uUV/uOut*.5,m=uUV-p; vec3 c=vec3(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=float((2-abs(x))*(2-abs(y)))/16.; c+=w*textureLod(uT,min(uv+vec2(x,y)*p,m),0.).rgb; }
  o=vec4(c*uScale,1.); }`;
export const TONE_FS = HEAD + `
uniform sampler2D uT,uB0,uB1,uB2,uB3; uniform vec2 uOut,uUV; uniform float uScale,uExp,uBloom; out vec4 o;
vec3 agx(vec3 v){
  const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  v=A*v; v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
  v=pow(max(v,0.),vec3(1.22)); float l=dot(v,vec3(.2126,.7152,.0722)); v=l+(v-l)*1.25;
  return clamp(B*v,0.,1.);
}
void main(){ vec2 uv=gl_FragCoord.xy/uOut; vec3 c=textureLod(uT,uv*uUV,0.).rgb*uScale;
  vec3 b=(textureLod(uB0,uv,0.).rgb+textureLod(uB1,uv,0.).rgb+textureLod(uB2,uv,0.).rgb+textureLod(uB3,uv,0.).rgb)*.25;
  c=mix(c,b,uBloom)*uExp; c=agx(c);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); o=vec4(c+(n-.5)/255.,1.); }`;
