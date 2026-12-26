// GLSL for the museum. Walls and floors carry prerendered light (uLight); lamps, sun, reflections and thrown light are traced live.
import { NP, NR, NL, NG, SUNLIT } from './museum-config.js';
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
export const QUAD_VS = HEAD + `void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const BASIS = `void basis(vec3 n,out vec3 a,out vec3 b){ a=normalize(abs(n.x)>.7?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))); b=cross(n,a); }
`;
const SCENE = `
#define PI 3.14159265
#define EPS 6e-4
uniform sampler2D uNodes,uTris,uMats,uLight,uSharp,uSoft;
uniform ivec4 uBase[${NP}];  // node texel start, node count, triangle texel start, material row
uniform vec4 uLo[${NP}]; uniform vec3 uHi[${NP}]; uniform int uNP; // boxes; uLo.w = room
uniform vec4 uLamP[${NL}],uLamN[${NL}],uLamI[${NL}]; uniform ivec2 uRoomLamps[${NR}]; uniform ivec2 uTop; uniform int uActG[${NG}],uNAG; // position+cos inner, axis+cos outer
uniform vec3 uGp[${NG}],uGu[${NG}],uGv[${NG}],uGn[${NG}],uGa[${NG}],uGb[${NG}],uGc[${NG}]; uniform ivec2 uGk[${NG}]; uniform int uNG; // glowing panels and roof openings: kind, room
uniform vec3 uSunD,uSunE,uAmb[${NP*6}]; uniform uint uSeed; uniform float uLD; uniform vec2 uCw[${NR}]; // 1/weight of each room's light maps
bool sunlit(int r){ return ${SUNLIT.map(r => 'r=='+r).join('||')}; }
uint seed; int dimN=0;
uint pcg(){ seed=seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return (w>>22u)^w; }
float rnd(){ float x=float(pcg()>>8u)/16777216.; if(uLD>0.){ dimN++; x=fract(x+uLD*((dimN&1)==1?.7548776662:.5698402910)); } return x; }
void initSeed(ivec2 p){ uvec3 v=uvec3(uint(p.x),uint(p.y),uSeed)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; seed=v.x^v.z; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
ivec2 tx(int i){ return ivec2(i&2047,i>>11); }
`+BASIS+`vec3 cosDir(vec3 n){ vec3 a,b; basis(n,a,b); float r=sqrt(rnd()),f=6.2831853*rnd(); return normalize(a*r*cos(f)+b*r*sin(f)+n*sqrt(max(0.,1.-r*r))); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f);
  #define HH(q) fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453)
  return mix(mix(HH(i),HH(i+vec2(1.,0.)),f.x),mix(HH(i+vec2(0.,1.)),HH(i+vec2(1.,1.)),f.x),f.y); }
vec3 sky(vec3 d,bool disc){
  if(d.y<.02) return vec3(.5,.55,.6); vec2 q=d.xz/(d.y+.25); float c=smoothstep(.46,.85,vn(q*1.7+3.)*.55+vn(q*4.3)*.28+vn(q*10.)*.17),s=max(0.,dot(d,uSunD));
  vec3 b=mix(vec3(2.6,3.5,4.6),vec3(.95,1.85,3.9),pow(max(d.y,0.),.6)); b=mix(b,vec3(4.6,4.6,4.5),c*.8)+vec3(3.,2.4,1.5)*pow(s,60.); if(disc&&s>.99996) b+=vec3(60.); return b; }
struct Hit{ float t; vec3 n; vec3 ng; int obj; int mat; int tri; vec2 bc; int glow; vec2 w; }; // obj -1: sky, 0: building, >0: piece
int world(vec3 o,vec3 d,bool any,inout float tHit,out int obj,out vec2 bc){ // one walk through everything: a small tree over the pieces, whose leaves lead into each piece's own tree
  vec3 inv=1./(d+vec3(equal(d,vec3(0.)))*1e-9); int best=-1,i=0,start=uTop.x,end=uTop.y,ret=0,k=-1,tri=0; obj=-1; bc=vec2(0.);
  for(int guard=0;guard<4000;guard++){
    if(i>=end){ if(k<0) break; k=-1; i=ret; start=uTop.x; end=uTop.y; if(i>=end) break; }
    int e=start+2*i; vec4 a=texelFetch(uNodes,tx(e),0),b=texelFetch(uNodes,tx(e+1),0);
    vec3 t0=(a.xyz-o)*inv,t1=(b.xyz-o)*inv,mn=min(t0,t1),mx=max(t0,t1); float n=max(max(mn.x,mn.y),max(mn.z,0.)),f=min(min(mx.x,mx.y),min(mx.z,tHit));
    if(n>f*1.000001){ i=int(a.w); continue; } if(b.w<0.){ i++; continue; }
    int code=int(b.w); if(k<0){ ret=i+1; k=code; ivec4 B=uBase[k]; start=B.x; end=B.y; tri=B.z; i=0; continue; }
    int first=code>>3,cnt=code&7;
    for(int j=0;j<cnt;j++){ int ti=tri+(first+j)*6; vec3 p0=texelFetch(uTris,tx(ti),0).xyz,e1=texelFetch(uTris,tx(ti+1),0).xyz-p0,e2=texelFetch(uTris,tx(ti+2),0).xyz-p0;
      vec3 h=cross(d,e2); float det=dot(e1,h); if(abs(det)<1e-12) continue; float g=1./det; vec3 s=o-p0; float u=dot(s,h)*g; vec3 q=cross(s,e1); float v=dot(d,q)*g,t=dot(e2,q)*g;
      if(u>=0.&&v>=0.&&u+v<=1.&&t>1e-5&&t<tHit){ tHit=t; best=first+j; obj=k; bc=vec2(u,v); } }
    if(any&&best>=0) break; i=int(a.w); }
  return best; }
bool blocked(vec3 o,vec3 d,float t){ int ob; vec2 bc; return world(o,d,true,t,ob,bc)>=0; }
void surface(inout Hit h,vec3 d){ // normals and material of the triangle that was hit
  int ti=uBase[h.obj].z+h.tri*6; vec4 a=texelFetch(uTris,tx(ti),0); vec3 e1=texelFetch(uTris,tx(ti+1),0).xyz-a.xyz,e2=texelFetch(uTris,tx(ti+2),0).xyz-a.xyz; h.ng=normalize(cross(e1,e2)); int m=int(a.w); bool back=dot(h.ng,d)>0.;
  if(h.obj==0){ h.n=h.ng; h.mat=m; } else { h.n=normalize(texelFetch(uTris,tx(ti+3),0).xyz*(1.-h.bc.x-h.bc.y)+texelFetch(uTris,tx(ti+4),0).xyz*h.bc.x+texelFetch(uTris,tx(ti+5),0).xyz*h.bc.y); h.mat=back?m>>4:m&15; }
  if(back){ h.ng=-h.ng; h.n=-h.n; } }
Hit scene(vec3 o,vec3 d){
  Hit h; h.t=1e9; h.n=h.ng=-d; h.glow=-1; h.w=vec2(0.); h.mat=0; h.tri=world(o,d,false,h.t,h.obj,h.bc);
  for(int j=0;j<uNAG;j++){ int i=uActG[j]; float c=dot(d,uGn[i]); if(c>=0.) continue; float s=dot(uGp[i]-o,uGn[i])/c; if(s<1e-4||s>=h.t) continue; vec3 r=o+d*s-uGp[i]; vec2 w=vec2(dot(r,uGu[i])/dot(uGu[i],uGu[i]),dot(r,uGv[i])/dot(uGv[i],uGv[i])); if(max(abs(w.x),abs(w.y))<1.){ h.t=s; h.glow=i; h.w=w; h.obj=0; } }
  if(h.glow<0&&h.obj>=0) surface(h,d);
  return h; }
vec3 chart(Hit h){ int ti=uBase[0].z+h.tri*6+3; vec3 a=texelFetch(uTris,tx(ti),0).xyz,b=texelFetch(uTris,tx(ti+1),0).xyz,c=texelFetch(uTris,tx(ti+2),0).xyz; return vec3(a.xy*(1.-h.bc.x-h.bc.y)+b.xy*h.bc.x+c.xy*h.bc.y,a.z); } // atlas uv, room
vec4 mt(Hit h){ return texelFetch(uMats,ivec2(h.mat,uBase[h.obj].w),0); }
vec3 glowL(int i,vec2 w){ return w.y>0.?mix(uGb[i],uGa[i],w.y):mix(uGb[i],uGc[i],-w.y); }
vec3 mirrorTint(vec4 m,float c){ vec3 f=m.rgb; if(m.w>1.5){ float ph=6.2831853*(1.15*sqrt(1.-(1.-c*c)/2.1)); f=mix(vec3(.12),vec3(.97),.5+.5*cos(ph*vec3(1.55,1.95,2.45)+vec3(.3,1.2,2.6))); } return f+(1.-f)*pow(1.-c,5.); }
vec3 bounce(vec3 d,Hit h){ vec3 o=reflect(d,h.n); return dot(o,h.ng)<1e-3?reflect(d,h.ng):o; }
vec3 albedo(Hit h,vec3 p,vec4 m,vec4 x,out float rough){ vec3 a=m.rgb; rough=.04; int f=int(x.x+.5);
  if(f==1){ vec2 q=p.xz/1.6,c=abs(fract(q)-.5); vec2 id=floor(q); float s=fract(sin(dot(id,vec2(41.3,289.1)))*4375.85); a*=.90+.13*s+.10*(vn(p.xz*2.3+id*7.)*.6+vn(p.xz*vec2(9.,31.))*.4-.5); a*=1.-.45*smoothstep(.4966,.4985,max(c.x,c.y)); rough=.03+.05*vn(p.xz*3.); }
  else if(f==2){ float v=vn(p.xz*1.3)*.5+vn(p.xz*4.1)*.3+vn(p.xz*17.)*.2; a*=.72+.56*v; rough=.012+.035*v; }
  else if(f==3){ float r=floor(p.x/.16); vec2 q=vec2(p.x/.16,(p.z+fract(sin(r*91.7)*437.5)*2.1)/2.1); float s=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5); a*=.78+.36*s+.18*(vn(vec2(p.x*60.,p.z*3.+s*40.))-.5); vec2 c=abs(fract(q)-.5); a*=1.-.5*smoothstep(.485,.497,c.x); rough=.07+.05*s; }
  return a; }
vec3 lampE(vec3 p,vec3 n,int i,out vec3 v,out float L){ v=uLamP[i].xyz-p; float d2=dot(v,v); L=sqrt(d2); v/=L; float c=dot(n,v); if(c<=0.) return vec3(0.); float g=smoothstep(uLamN[i].w,uLamP[i].w,-dot(uLamN[i].xyz,v)); return g<=0.?vec3(0.):uLamI[i].rgb*(g*c/d2); }
#ifdef MAPS
uniform highp sampler2DArrayShadow uShade,uSunMap; uniform vec4 uSunBox[3]; uniform int uStar; // shadows, drawn by the lamps' own views
float lit(vec3 p,vec3 n,int i,float L){ // share of a lamp that reaches p: four soft-edged looks at its shadow map
  vec3 N=uLamN[i].xyz,v=p+n*(.004+.0012*L)-uLamP[i].xyz,A,B; float k,near=.4,layer=float(i); if(uLamP[i].w<-1.){ vec3 a=abs(v); int f=a.x>a.y&&a.x>a.z?0:a.y>a.z?1:2; bool neg=(f==0?v.x:f==1?v.y:v.z)<0.; N=vec3(f==0,f==1,f==2)*(neg?-1.:1.); layer=float(uStar+f*2+(neg?1:0)); k=1.02; near=.27; } else k=sqrt(max(0.,1.-uLamN[i].w*uLamN[i].w))/uLamN[i].w*1.02;
  basis(N,A,B); float z=dot(v,N); vec2 u=vec2(dot(v,A),dot(v,B))/(z*k)*.5+.5; float d=26.*(z-near)/((26.-near)*z),a=6.2831853*rnd(),r=(1.1+rnd())/float(textureSize(uShade,0).x),s=0.; vec2 q=vec2(cos(a),sin(a))*r;
  for(int j=0;j<4;j++){ s+=texture(uShade,vec4(u+q,layer,d)); q=vec2(-q.y,q.x); } return s*.25; }
float sunny(vec3 p,vec3 n,int room){ int k=${SUNLIT.map((r, i) => `room==${r}?${i}:`).join('')}0; p+=n*.006; vec4 b=uSunBox[k]; vec2 u=(p.xz-uSunD.xz/uSunD.y*p.y-b.xy)/b.zw; if(min(u.x,u.y)<=0.||max(u.x,u.y)>=1.) return 0.;
  float a=6.2831853*rnd(),s=0.; vec2 q=vec2(cos(a),sin(a))*(.7+.8*rnd()); for(int j=0;j<4;j++){ s+=texture(uSunMap,vec4(u+q*.006/b.zw,float(k),(11.-p.y)/12.-.0006)); q=vec2(-q.y,q.x); } return s*.25; }
vec3 direct(vec3 p,vec3 n,int room,bool sun){
  vec3 E=vec3(0.); int a=uRoomLamps[room].x,c=uRoomLamps[room].y; for(int k=0;k<c;k++){ vec3 v; float L; vec3 e=lampE(p,n,a+k,v,L); if(e.x>1e-4) E+=e*lit(p,n,a+k,L); }
  if(sun){ float q=dot(n,uSunD); if(q>0.) E+=uSunE*q*sunny(p,n,room); } return E; }
#else
vec3 direct(vec3 p,vec3 n,int room,bool sun){ // lamps of this room, then the sun, each with one shadow ray
  vec3 E=vec3(0.); int a=uRoomLamps[room].x,c=uRoomLamps[room].y;
  for(int k=0;k<=c;k++){ vec3 v,e; float L; if(k<c){ e=lampE(p,n,a+k,v,L); if(e.x<=1e-4) continue; float R=uLamI[a+k].w; vec3 t=uLamP[a+k].xyz+(vec3(rnd(),rnd(),rnd())-.5)*(.02+R*.06)-p; L=length(t)-.03-R*1.2; v=normalize(t); }
    else { if(!sun) break; float q=dot(n,uSunD); if(q<=0.) break; e=uSunE*q; v=normalize(uSunD+(vec3(rnd(),rnd(),rnd())-.5)*.004); L=60.; }
    if(!blocked(p,v,L)) E+=e; }
  return E; }
#endif
`;
const THROWN = `
vec3 thrown(vec2 uv,int room){ vec2 k=uCw[room]; vec4 a=textureLod(uSharp,uv,0.)*k.x,b=vec4(0.); vec2 px=1.5/vec2(textureSize(uSoft,0)),h=px*.62; b=(textureLod(uSoft,uv+h,0.)+textureLod(uSoft,uv-h,0.)+textureLod(uSoft,uv+vec2(h.x,-h.y),0.)+textureLod(uSoft,uv+vec2(-h.x,h.y),0.))*k.y*.25;
  float n=b.w; vec2 r=px*2.6; for(int i=0;i<4;i++){ vec2 q=i<2?vec2(i==0?r.x:-r.x,0.):vec2(0.,i==2?r.y:-r.y); n=max(n,textureLod(uSoft,uv+q,0.).w*k.y); } // near a crisp spot use the crisp map all round it, or the soft one leaves a halo
  return mix(b.rgb,a.rgb,smoothstep(.05,.3,n)); }
vec3 ambient(int obj,vec3 n){ vec3 q=n*n; int k=obj*6; return q.x*uAmb[k+(n.x<0.?1:0)]+q.y*uAmb[k+2+(n.y<0.?1:0)]+q.z*uAmb[k+4+(n.z<0.?1:0)]; }`;
// What each pixel looks at, drawn the ordinary way: object and triangle number. Far cheaper than a ray per pixel.
export const ID_VS = HEAD + `
uniform sampler2D uTris; uniform ivec4 uB; uniform int uKind; uniform vec3 uEye,uR,uU,uF,uGp[${NG}],uGu[${NG}],uGv[${NG}]; uniform int uActG[${NG}]; uniform vec2 uRes,uJit; flat out uint id;
void main(){ int t=gl_VertexID/3,k=gl_VertexID%3; vec3 p; if(uKind==1){ t=uActG[gl_VertexID/6]; k=gl_VertexID%6; vec2 w=k==0?vec2(-1.):k==1||k==3?vec2(1.,-1.):k==2||k==5?vec2(-1.,1.):vec2(1.); p=uGp[t]+uGu[t]*w.x+uGv[t]*w.y; id=0xFF000000u|uint(t); }
  else { int i=uB.z+t*6+k; p=texelFetch(uTris,ivec2(i&2047,i>>11),0).xyz; id=uint(uB.w+1)<<24|uint(t); }
  vec3 v=p-uEye; float z=dot(v,uF); gl_Position=vec4(vec2(dot(v,uR)/dot(uR,uR),dot(v,uU)/dot(uU,uU))-2.*uJit/uRes*z,z*1.0004-.04,z); }`;
export const ID_FS = HEAD + `flat in uint id; layout(location=0) out uint o; void main(){ o=id; }`;
// One lamp's view of its room, depth only. uFace<0: a spotlight; 0-5: one side of the star; 9: the sun, straight down its own rays
export const SHADE_VS = HEAD + BASIS + `
uniform sampler2D uTris; uniform ivec4 uB; uniform vec3 uP,uN,uSunD; uniform vec4 uBox; uniform float uK,uNear; uniform bool uSun;
void main(){ int i=uB.z+gl_VertexID/3*6+gl_VertexID%3; vec3 p=texelFetch(uTris,ivec2(i&2047,i>>11),0).xyz; if(uSun){ gl_Position=vec4((p.xz-uSunD.xz/uSunD.y*p.y-uBox.xy)/uBox.zw*2.-1.,(11.-p.y)/6.-1.,1.); return; }
  vec3 A,B,v=p-uP; basis(uN,A,B); float z=dot(v,uN); gl_Position=vec4(vec2(dot(v,A),dot(v,B))/uK,((26.+uNear)*z-52.*uNear)/(26.-uNear),z); }`;
export const SHADE_FS = HEAD + `void main(){}`;
// Live picture in two passes. No random light, so nothing to clean up afterwards.
const EYE = HEAD + '#define MAPS\n' + SCENE + THROWN + `
uniform vec3 uEye,uR,uU,uF; uniform vec2 uRes,uJit; uniform int uMax; uniform highp usampler2D uId; layout(location=0) out vec4 o; layout(location=1) out vec4 oD;
Hit seen(ivec2 px,vec3 o,vec3 d){ Hit h; h.t=1e9; h.n=h.ng=-d; h.glow=-1; h.w=vec2(0.); h.mat=0; h.obj=-1; h.tri=-1; h.bc=vec2(0.); uint id=texelFetch(uId,px,0).x; if(id==0u) return h;
  if(id>=0xFF000000u){ int i=int(id&255u); h.glow=i; h.obj=0; h.t=dot(uGp[i]-o,uGn[i])/dot(d,uGn[i]); vec3 r=o+d*h.t-uGp[i]; h.w=vec2(dot(r,uGu[i])/dot(uGu[i],uGu[i]),dot(r,uGv[i])/dot(uGv[i],uGv[i])); return h; }
  h.obj=int(id>>24)-1; h.tri=int(id&0xFFFFFFu); int ti=uBase[h.obj].z+h.tri*6; vec3 p0=texelFetch(uTris,tx(ti),0).xyz,e1=texelFetch(uTris,tx(ti+1),0).xyz-p0,e2=texelFetch(uTris,tx(ti+2),0).xyz-p0,k=cross(d,e2),s=o-p0,q=cross(s,e1); float g=1./dot(e1,k); h.bc=vec2(dot(s,k),dot(d,q))*g; h.t=dot(e2,q)*g; surface(h,d); return h; }
vec3 aim(ivec2 px){ vec2 q=(vec2(px)+.5+uJit)/uRes*2.-1.; return normalize(uF+uR*q.x+uU*q.y); }
vec3 matte(Hit h,vec3 p,vec4 m,out float shine,out float ro){ // light on a plain surface; shine: how polished it is
  vec3 E,a=m.rgb; vec4 x=vec4(0.); vec3 s=p+h.ng*EPS; int room=int(uLo[h.obj].w); ro=0.; if(h.obj==0){ vec3 u=chart(h); room=int(u.z+.5); vec4 l=textureLod(uLight,u.xy,0.); x=texelFetch(uMats,ivec2(h.mat+32,0),0); a=albedo(h,p,m,x,ro); E=l.rgb+thrown(u.xy,room); } else E=ambient(h.obj,h.n);
  E+=direct(s,h.n,room,sunlit(room)); shine=x.y; return a/PI*E; }
vec3 polish(vec3 d,Hit h,vec3 p,float ro){ vec3 r=cosDir(h.n); vec2 g=vec2(vn(p.xz*2.7)-.5,vn(p.zx*2.7+9.)-.5)*.012; d=reflect(d,normalize(h.n+vec3(g.x+r.x*ro*.12,0.,g.y+r.z*ro*.12))); d.y=abs(d.y)+1e-3; return normalize(d); }
float gloss(float shine,vec3 d,Hit h){ return shine*(.04+.96*pow(1.-clamp(-dot(d,h.n),0.,1.),5.)); }`;
// 1: every pixel's own surface with its light and shadows. Alpha: what reflection is still missing (1 mirror, 2 polished floor)
export const VIEW_FS = EYE + `
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); initSeed(px); vec3 d=aim(px),L=vec3(0.); Hit h=seen(px,uEye,d); float D=min(h.t,60.),kind=0.;
  if(h.obj<0) L=sky(d,true); else if(h.glow>=0) L=glowL(h.glow,h.w); else { vec4 m=mt(h); if(m.w>3.5) L=m.rgb; else if(m.w>.5) kind=1.; else { float shine,ro; L=matte(h,uEye+d*h.t,m,shine,ro); if(gloss(shine,d,h)>=.012) kind=2.; } }
  if(!(lum(L)<1e6)) L=vec3(0.); o=vec4(min(L,vec3(50.)),kind); oD=vec4(D); }`;
// 2: what mirrors and floors reflect, traced on a coarser grid (uFine) that shifts every frame
export const REFLECT_FS = EYE + `uniform vec2 uFine,uShift;
void main(){ ivec2 px=clamp(ivec2((gl_FragCoord.xy+uShift)/uFine*uRes),ivec2(0),ivec2(uRes)-1); o=oD=vec4(0.); initSeed(px); vec3 e=uEye,d=aim(px),L=vec3(0.),T=vec3(1.); float D=0.,kind=0.; bool first=true;
  for(int b=0;b<uMax;b++){ Hit h; if(b==0) h=seen(px,e,d); else h=scene(e,d); if(b==0&&(h.obj<0||h.glow>=0)) return; if(first) D+=min(h.t,60.);
    if(h.obj<0){ L+=T*sky(d,true); break; } if(h.glow>=0){ L+=T*glowL(h.glow,h.w); break; }
    vec3 p=e+d*h.t; vec4 m=mt(h); if(m.w>3.5){ if(b==0) return; L+=T*m.rgb; break; }
    if(m.w>.5){ if(b==0) kind=1.; T*=mirrorTint(m,clamp(-dot(d,h.n),0.,1.)); d=bounce(d,h); e=p+h.ng*EPS; if(max(T.r,max(T.g,T.b))<.02) break; if(b==uMax-1) L+=T*ambient(h.obj,d)*.06; continue; } // out of bounces: the light from that side, on average
    float shine,ro; if(b==0){ if(h.obj>0) return; shine=texelFetch(uMats,ivec2(h.mat+32,0),0).y; if(gloss(shine,d,h)<.012) return; kind=2.; albedo(h,p,m,texelFetch(uMats,ivec2(h.mat+32,0),0),ro); } else L+=T*matte(h,p,m,shine,ro);
    if(shine<=0.) break; first=false; T*=gloss(shine,d,h); if(max(T.r,max(T.g,T.b))<.012) break; d=polish(d,h,p,ro); e=p+h.ng*EPS; }
  if(!(lum(L)<1e6)) L=vec3(0.); o=vec4(min(L,vec3(50.)),kind); oD=vec4(D); }`;
// Light prerender: every light map texel gathers light bouncing round the building. Lamps and sun are left out of the first step: those stay live.
export const BAKE_FS = HEAD + SCENE + THROWN + `
uniform sampler2D uPos,uNor; layout(location=0) out vec4 o;
void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); initSeed(ip); vec4 P=texelFetch(uPos,ip,0); if(P.w<.5){ o=vec4(0.); return; } vec4 N=texelFetch(uNor,ip,0); vec3 p=P.xyz+N.xyz*EPS*2.,n=N.xyz,L=vec3(0.),T=vec3(1.); int room=int(P.w-.5); bool spec=false;
  for(int b=0;b<6;b++){ vec3 E=vec3(0.); // T counts as irradiance/PI
    int cnt=0,pick=-1; for(int i=0;i<uNG;i++) if(uGk[i].y==room){ cnt++; if(rnd()*float(cnt)<1.) pick=i; }
    if(pick>=0){ vec2 w=vec2(rnd(),rnd())*2.-1.; vec3 v=uGp[pick]+uGu[pick]*w.x+uGv[pick]*w.y-p; float d2=dot(v,v),l=sqrt(d2); v/=l; float c=dot(n,v),k=-dot(uGn[pick],v); if(c>0.&&k>0.&&!blocked(p,v,l-2e-3)) E+=(uGk[pick].x==1?sky(v,false):glowL(pick,w))*(c*k*4.*length(uGu[pick])*length(uGv[pick])*float(cnt)/max(d2,.02)); }
    if(b>0) E+=direct(p,n,room,sunlit(room));
    L+=T*min(E,vec3(60.))/PI; vec3 d=cosDir(n); bool go=false; spec=false;
    for(int s=0;s<6;s++){ Hit h=scene(p,d); if(h.obj<0){ if(spec) L+=T*sky(d,false); break; } if(h.glow>=0){ if(spec) L+=T*glowL(h.glow,h.w); break; } vec4 m=mt(h); vec3 q=p+d*h.t; if(m.w>3.5) break;
      if(m.w>.5){ T*=mirrorTint(m,clamp(-dot(d,h.n),0.,1.)); d=bounce(d,h); p=q+h.ng*EPS; spec=true; continue; }
      float ro; vec3 a=m.rgb; if(h.obj==0){ vec3 u=chart(h); room=int(u.z+.5); a=albedo(h,q,m,texelFetch(uMats,ivec2(h.mat+32,0),0),ro); L+=T*a/PI*min(thrown(u.xy,room),vec3(20.)); } else room=int(uLo[h.obj].w); T*=a; p=q+h.ng*EPS; n=h.n; go=true; break; }
    if(!go) break; if(b>1){ float k=clamp(lum(T)*1.6,.05,1.); if(rnd()>k) break; T/=k; } }
  L*=PI; if(!(lum(L)<1e5)) L=vec3(0.); o=vec4(min(L,vec3(80.)),1.); }`;
// Thrown light: aim from a lamp or the sun at a mirror triangle, follow it to the first wall and note where it lands
export const PHOTON_FS = HEAD + '#define MAPS\n' + SCENE + `
uniform ivec4 uPair[24]; uniform int uNPair,uPW,uActive; layout(location=0) out vec4 oPos; layout(location=1) out vec4 oPow; // piece, lamp (-1 sun), mirror count
void main(){ initSeed(ivec2(gl_FragCoord.xy)+ivec2(3000)); oPos=vec4(-1.); oPow=vec4(0.); if(uNPair==0) return;
  uint id=uint(gl_FragCoord.x)+uint(gl_FragCoord.y)*uint(uPW),fs=uSeed*2654435769u;
  #define SQ(A,B) (float((id*A+fs*B)>>8u)/16777216.)
  ivec4 pr=uPair[min(int(id%uint(uNPair)),uNPair-1)]; id/=uint(uNPair); int B=uBase[pr.x].z,k=min(int(SQ(3468523333u,2891336453u)*float(pr.z)),pr.z-1),ti=B+int(texelFetch(uTris,tx(B+k*6+1),0).w)*6;
  vec4 a=texelFetch(uTris,tx(ti),0); vec3 e1=texelFetch(uTris,tx(ti+1),0).xyz-a.xyz,e2=texelFetch(uTris,tx(ti+2),0).xyz-a.xyz; float u=SQ(3117003368u,277803737u),v=SQ(2801107665u,1664525u); if(u+v>1.){u=1.-u;v=1.-v;}
  vec3 y=a.xyz+e1*u+e2*v,cr=cross(e1,e2),d,P,ng; float ar=length(cr)*.5,D; ng=cr/max(ar*2.,1e-12);
  if(pr.y<0){ d=-normalize(uSunD+(vec3(rnd(),rnd(),rnd())-.5)*.009); D=60.; P=uSunE; } else { vec3 x=uLamP[pr.y].xyz+(vec3(rnd(),rnd(),rnd())-.5)*.045; d=y-x; D=length(d); d/=D; P=uLamI[pr.y].rgb*smoothstep(uLamN[pr.y].w,uLamP[pr.y].w,dot(uLamN[pr.y].xyz,d))/(D*D); }
  int m=int(a.w); float cm=-dot(ng,d); m=cm>0.?m&15:m>>4; cm=abs(cm); P*=cm*ar*float(pr.z)*float(uNPair); if(lum(P)<=0.) return; vec4 mm=texelFetch(uMats,ivec2(m,uBase[pr.x].w),0); if(mm.w<.5||mm.w>3.5) return;
  P*=pr.y<0?sunny(y,-d*2.,uActive):lit(y,-d*2.,pr.y,D); if(P.g<=0.) return; vec3 e=y-d*2e-3;
  for(int b=0;b<6;b++){ Hit h=scene(e,d); if(h.obj<0||h.glow>=0) return;
    if(h.obj==0){ vec3 q=chart(h); if(int(q.z+.5)!=uActive) return; int t=uBase[0].z+h.tri*6; vec3 p0=texelFetch(uTris,tx(t),0).xyz,p1=texelFetch(uTris,tx(t+1),0).xyz,p2=texelFetch(uTris,tx(t+2),0).xyz; vec2 a0=texelFetch(uTris,tx(t+3),0).xy,a1=texelFetch(uTris,tx(t+4),0).xy-a0,a2=texelFetch(uTris,tx(t+5),0).xy-a0;
      oPos=vec4(q.xy,abs(a1.x*a2.y-a1.y*a2.x)/length(cross(p1-p0,p2-p0)),1.); oPow=vec4(P,1.); return; }
    vec4 q=mt(h); if(q.w<.5||q.w>3.5) return; P*=mirrorTint(q,clamp(-dot(d,h.n),0.,1.)); e+=d*h.t; d=bounce(d,h); e+=h.ng*EPS; } }`;
export const SPLAT_VS = HEAD + `
uniform sampler2D uPos,uPow; uniform int uPW; uniform float uSize,uInvN; uniform vec2 uDim; flat out vec3 vP;
void main(){ ivec2 q=ivec2(gl_VertexID%uPW,gl_VertexID/uPW); vec4 a=texelFetch(uPos,q,0); gl_PointSize=uSize; vP=vec3(0.); if(a.w<.5){ gl_Position=vec4(9.,9.,9.,1.); return; }
  float R=uSize*.5; vP=texelFetch(uPow,q,0).rgb*uInvN*a.z*uDim.x*uDim.y/(3.14159265*R*R*.5); gl_Position=vec4(a.xy*2.-1.,0.,1.); }`;
export const SPLAT_FS = HEAD + `flat in vec3 vP; out vec4 o; void main(){ vec2 c=gl_PointCoord*2.-1.; float w=max(0.,1.-dot(c,c)); o=vec4(vP*w,w); }`;
export const FADE_FS = HEAD + `out vec4 o; void main(){ o=vec4(0.); }`;
// Builds a full-size picture from small, slightly shifted frames, following the visitor's movement
export const TAA_FS = HEAD + `
uniform vec3 uEye,uR,uU,uF,uPEye,uPR,uPU,uPF; uniform vec2 uRes,uJit,uOut,uFine,uShift; uniform sampler2D uC,uD,uB,uBD,uH; uniform float uKeep; out vec4 o;
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); } vec3 sq(vec3 c){ return c/(1.+lum(c)); } vec3 un(vec3 c){ return c/max(1e-3,1.-lum(c)); }
vec3 past(vec2 uv){ vec2 p=uv*uOut,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/uOut,b=(c+w2/w)/uOut,d=(c+2.)/uOut;
  vec4 s=vec4(textureLod(uH,b,0.).rgb,1.)*w.x*w.y+vec4(textureLod(uH,vec2(b.x,a.y),0.).rgb,1.)*w.x*w0.y+vec4(textureLod(uH,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w.y+vec4(textureLod(uH,vec2(d.x,b.y),0.).rgb,1.)*w3.x*w.y+vec4(textureLod(uH,vec2(b.x,d.y),0.).rgb,1.)*w.x*w3.y; return max(s.rgb/s.a,vec3(0.)); }
void main(){ vec2 g=gl_FragCoord.xy/uOut,p=g*uRes; ivec2 top=ivec2(uRes)-1,q=clamp(ivec2(floor(p-uJit)),ivec2(0),top); vec2 off=p-(vec2(q)+.5+uJit),px=off*uOut/uRes; vec4 own=texelFetch(uC,q,0); vec3 base=own.rgb,c=vec3(0.),m=vec3(0.),v=vec3(0.),lo=vec3(9.),hi=vec3(0.); float cw=0.,n=0.,D=texelFetch(uD,q,0).x,kind=own.a; bool shiny=kind>.5;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 r=clamp(q+ivec2(x,y),ivec2(0),top); vec4 k=texelFetch(uC,r,0); if(k.a>.5){ shiny=true; continue; } vec3 z=sq(k.rgb); m+=z; v+=z*z; n++; lo=min(lo,z); hi=max(hi,z); if(kind<.5){ vec2 e=off-vec2(float(x),float(y)); float w=exp(-dot(e,e)*2.6); c+=z*w; cw+=w; } }
  if(shiny){ vec2 f=g*uFine; ivec2 t=ivec2(uFine)-1,b=clamp(ivec2(floor(f-uShift)),ivec2(0),t); vec2 of=f-(vec2(b)+.5+uShift); float dw=0.; ivec2 near=ivec2(-1); if(kind>.5) px=of*uOut/uFine; // reflections nearby, from the coarser grid
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 r=clamp(b+ivec2(x,y),ivec2(0),t); vec4 k=texelFetch(uB,r,0); if(k.a<.5) continue; bool same=k.a==kind; vec3 z=sq((same?base:texelFetch(uC,clamp(ivec2((vec2(r)+.5+uShift)/uFine*uRes),ivec2(0),top),0).rgb)+k.rgb); m+=z; v+=z*z; n++; lo=min(lo,z); hi=max(hi,z);
      if(same){ vec2 e=of-vec2(float(x),float(y)); float w=exp(-dot(e,e)*2.6); c+=z*w; cw+=w; if(w>dw){ dw=w; near=r; } } } if(near.x>=0) D=texelFetch(uBD,near,0).x; }
  bool miss=cw<1e-4; if(miss) c=sq(base); else c/=cw; n=max(n,1.); m/=n; v=sqrt(max(vec3(0.),v/n-m*m));
  vec2 k=g*2.-1.; vec3 w=uEye+normalize(uF+uR*k.x+uU*k.y)*D-uPEye; float z=dot(w,uPF); vec2 s=z>1e-3?vec2(dot(w,uPR)/dot(uPR,uPR),dot(w,uPU)/dot(uPU,uPU))/z*.5+.5:vec2(-9.);
  if(uKeep>0.&&all(greaterThan(s,vec2(0.)))&&all(lessThan(s,vec2(1.)))){ vec3 h=sq(past(s)); if(miss) c=h; else c=mix(clamp(h,max(lo,m-1.4*v),min(hi,m+1.4*v)),c,(1.-uKeep)*mix(.1,1.6,exp(-dot(px,px)*.8))); }
  o=vec4(un(c),1.); }`;
export { DOWN_FS } from './shaders.js'; import { TONE_FS as TONE } from './shaders.js';
export const TONE_FS = TONE.replace('vec3 agx(','vec3 sq(vec3 c){ return c/(1.+dot(c,vec3(.33))); }\nvec3 agx(').replace('vec3 c=textureLod(uT,uv*uUV,0.).rgb*uScale;', `vec2 px=1./uOut; vec3 c=sq(textureLod(uT,uv,0.).rgb),nn=sq(textureLod(uT,uv+vec2(0.,px.y),0.).rgb),s=sq(textureLod(uT,uv-vec2(0.,px.y),0.).rgb),e=sq(textureLod(uT,uv+vec2(px.x,0.),0.).rgb),w=sq(textureLod(uT,uv-vec2(px.x,0.),0.).rgb);
  c=clamp(c+(c-(nn+s+e+w)*.25)*.35,min(c,min(min(nn,s),min(e,w))),max(c,max(max(nn,s),max(e,w)))); c=c/max(1e-3,1.-dot(c,vec3(.33)));`);
