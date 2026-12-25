/* Six 3D helpers, drawn by one small shader each. No library. Round 2: a slime, and five with arms and legs.
   One hidden WebGL canvas draws every helper, then copies it to the 2D canvas that shows it. */
const MOODS = ['idle', 'listening', 'thinking', 'working', 'done', 'stuck', 'asleep'];

const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T, blink, eyeK, px; uniform vec2 look; uniform vec3 Z; // Z: zoom, height it looks at, shadow
uniform vec4 B;      // body: x, y, squash, sag
uniform vec4 Q;      // turn: pitch, yaw, roll, roll of the face alone
uniform vec4 F;      // face: x, y, scale, how visible
uniform vec4 M;      // eyes: happy, closed, worried, wide
uniform vec4 A[16];   // each helper's own pose
uniform vec4 O;      // mouth: smile, open, width, tongue
uniform vec3 C1, C2; // main and second color
out vec4 o;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.))-r;}
float eye(vec2 q,float side);
vec2 map(vec3 p);
float arc(vec2 q,float r,float w);
vec3 turn(vec3 p){p.xz*=rot(Q.y);p.yz*=rot(Q.x);p.xy*=rot(Q.z);return p;}
`;
const TAIL = `
float sc(){return min(B.z,1./sqrt(B.z))*.86;}
vec3 local(vec3 p){p.x-=B.x;p.y=(p.y+1.)/B.z-1.;p.xz*=sqrt(B.z);p.y-=B.y;return p;}
vec2 world(vec3 p){vec2 h=map(local(p));h.x*=sc();return h;}
float arc(vec2 q,float r,float w){return q.y>0.?abs(length(q)-r)-w:length(vec2(abs(q.x)-r,q.y))-w;}
float eye(vec2 q,float side){
  vec2 r=vec2(.094,.152)*(1.+.22*M.w); r.y=max(r.y*(1.-blink),.018);
  float open=(length(q/r)-1.)*min(r.x,r.y);
  float d=open;
  d=mix(d,arc(q+vec2(0,.035),.1,.036),M.x);
  d=mix(d,arc(-q+vec2(0,.02),.095,.028),M.y);
  float sad=max((length(q/vec2(.085,.115))-1.)*.085,dot(q,normalize(vec2(.6,1.)))-.05);
  return mix(d,sad,M.z);}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-R)/R.y;
  vec3 ro=vec3(0,.9,7.),ta=vec3(0,Z.y,0),w=normalize(ta-ro),u=normalize(cross(w,vec3(0,1,0))),v=cross(u,w);
  vec3 rd=normalize((uv.x*u+uv.y*v)*1.56/Z.x+w*7.);
  float t=0.,near=1e3,mat=0.; bool hit=false;
  float b=dot(ro,rd),c=dot(ro,ro)-4.6,disc=b*b-c;
  if(disc>0.){t=-b-sqrt(disc);float end=-b+sqrt(disc);
    for(int i=0;i<84;i++){vec2 h=world(ro+rd*t);near=min(near,h.x/t);if(h.x<.0012){hit=true;mat=h.y;break;}t+=h.x*.88;if(t>end)break;}}
  float edge=px*1.1/7.;
  vec3 col=vec3(0);float al=0.;
  float tf=(-1.02-ro.y)/rd.y;vec3 f=ro+rd*tf;            // soft shadow on the floor
  if(!hit){float s=0.;if(length(f.xz)<2.4){for(int i=0;i<4;i++){float h=.06+float(i*i)*.13;s+=max(0.,h+.06-world(f+vec3(.10*h,h,0)).x)/(h+.06)*.27;}}
    al=min(s*.8,.42)*smoothstep(2.3,1.,length(f.xz))*smoothstep(1.,.62,max(abs(uv.x),-uv.y))*Z.z;}
  if(hit||near<edge){
    vec3 p=ro+rd*t;vec2 e=vec2(.0025,-.0025);
    vec3 n=normalize(e.xyy*world(p+e.xyy).x+e.yyx*world(p+e.yyx).x+e.yxy*world(p+e.yxy).x+e.xxx*world(p+e.xxx).x);
    if(!hit)mat=world(p).y;
    vec3 L=normalize(vec3(-.5,.85,.6)),H=normalize(L-rd);
    float ao=0.;for(int i=1;i<4;i++){float h=float(i)*.12;ao+=(h-world(p+n*h).x)/h;}ao=clamp(1.-ao*.24,0.,1.);
    float sh=1.,s=.07;for(int i=0;i<12;i++){float h=world(p+L*s).x;sh=min(sh,9.*h/s);s+=clamp(h,.05,.2);if(sh<.01)break;}sh=clamp(sh,0.,1.);
    vec3 lp=local(p);vec4 m=paint(lp,mat);                 // color, and how glossy
#ifdef JELLY
    vec3 rr=refract(rd,n,.72);float th=0.;for(int i=1;i<11;i++)th+=.17*smoothstep(.02,-.05,world(p+rr*(float(i)*.17)).x);
    vec3 deep=C1*vec3(.42,.3,.78);m.rgb=mix(mix(C2,vec3(1.),.12),mix(C1,deep,smoothstep(.7,1.7,th)*.8),1.-exp(-th*1.25));
    m.rgb+=C2*.55*smoothstep(-.1,-1.,lp.y)*smoothstep(.1,.8,th);
    float core=length(vec2(lp.x+.02,lp.y+.52)-rd.xy*.2);m.rgb=mix(m.rgb,C1*vec3(.5,.36,.82),smoothstep(.46,.1,core)*.5*(1.-A[1].x));
    for(int i=6;i<8;i++){vec3 c=A[i].xyz-lp;vec3 rl=normalize(local(p+rr)-lp);float bd=length(c-rl*dot(c,rl));m.rgb=mix(m.rgb,C2*1.1,smoothstep(A[i].w,A[i].w*.8,bd)*(.25+.5*smoothstep(A[i].w*.55,A[i].w,bd)));}
#endif
    float nl=dot(n,L),dif=clamp((nl+.3)/1.3,0.,1.),sky=.5+.5*n.y,fr=pow(1.-max(dot(n,-rd),0.),3.);
    vec3 alb=m.rgb;
    col=alb*(.2+.12*sky)*ao+alb*dif*mix(.42,1.,sh)*.98;
    col+=alb*vec3(1.1,.55,1.)*pow(1.-dif,2.)*.16*ao;        // light that soaks through
    col+=mix(alb,vec3(.8,.74,1.),.6*min(1.,dot(alb,vec3(6.))))*fr*(.15+.5*sky)*ao*.62;
    float sp=max(dot(n,H),0.);
    col+=vec3(.95,.92,1.)*(smoothstep(.972,.99,sp)*.26+pow(sp,18.)*.1)*m.a*mix(.3,1.,sh);
    col=face(lp,mat,n,col);
    col=col/(1.+max(max(col.r,col.g),col.b)*.13);
    col=pow(max(col,0.),vec3(1./2.2));
    float cov=hit?1.:clamp(1.-near/edge,0.,1.);
    col=mix(vec3(0),col,cov);al=mix(al,1.,cov);
  }
  o=vec4(col,al);
}`;
/* Eyes painted on the front of the part numbered 1. */
const FACE = (ink, extra = '') => `
vec3 face(vec3 p,float mat,vec3 n,vec3 col){
  if(mat>1.5||F.w<.01)return col;
  vec3 q=turn(p-vec3(HUB));if(q.z<0.)return col;
  q.xy-=F.xy;q.xy*=rot(Q.w);q.xy/=F.z*(.7+.3*eyeK);
  vec2 g=q.xy-look*vec2(.13,.09);float aa=px*.9/F.z,side=sign(g.x);
  ${extra}
  vec2 k=vec2(abs(g.x)-.215,g.y)/eyeK;float d=eye(k,side)*eyeK;
  col=mix(col,vec3(${ink}),smoothstep(aa,-aa,d)*F.w);
  float open=(1.-M.x)*(1.-M.y)*(1.-blink)*(1.-M.z);
  vec2 s=vec2(g.x-side*.215,g.y)/eyeK-vec2(-.026,.05);
  return mix(col,vec3(GLINT),smoothstep(aa,-aa,(length(s)-.031)*eyeK)*open*F.w);
}`;

/* ---- Characters with arms and legs share one skeleton. A[0] body, 1-3 left arm, 4-6 right arm, 7-9 left leg, 10-12 right leg, 13-15 props. ---- */
const RIG = `
float limb(vec3 p,int i,float r){return smin(cap(p,A[i].xyz,A[i+1].xyz,r),cap(p,A[i+1].xyz,A[i+2].xyz,r),r*1.7);}
float shoe(vec3 p,int i,vec3 r){p-=A[i].xyz;p.yz*=rot(A[i].w);return ell(p-vec3(0,r.y*.8,r.z*.28),r);}
void put(inout vec2 h,float d,float m){if(d<h.x)h=vec2(d,m);}
`;
const SHAPES = {
slime: `
#define JELLY
#define HUB 0,-.38,0
#define GLINT 1.
#define SP .2
vec2 map(vec3 p){
  vec3 q=p;float up=q.y+1.;q.x+=A[0].x*up*up;q.xz*=rot(A[0].y*up);
  q+=.022*A[0].z*sin(q.yzx*5.+T*vec3(9.,8.,10.));
  float cube=smin(box(q-vec3(0,-.42,0),vec3(.7,.58,.64),.42),length(q-vec3(0,-.17,0))-.53,.3);
  float skirt=ell(q-vec3(0,-.93,0),vec3(.9,.16,.84));
  float d=smin(cube,skirt,.3);
  if(A[1].x>.002){float m=smin(ell(p-vec3(0,-.9,0),vec3(1.3,.17,1.)),ell(p-vec3(0,-.74,0),vec3(.74,.36,.62)),.35);d=mix(d,m,A[1].x);}
  for(int i=2;i<6;i++)if(A[i].w>.01)d=smin(d,length(p-A[i].xyz)-A[i].w,.16);
  return vec2(d*.8,1);}
vec4 paint(vec3 p,float m){return vec4(C1,2.);}`,
nut: RIG + `
#define HUB A[0].xyz
#define GLINT 1.
#define SP .2
float bod(vec3 p){vec3 q=turn(p-A[0].xyz);q.xy*=rot(A[0].w);vec2 a=abs(q.xy);a.x=abs(a.x);float h=max(a.x*.866+a.y*.5,a.y)-.5;
  vec2 d=vec2(h,abs(q.z)-.27)+.1;return length(max(d,0.))+min(max(d.x,d.y),0.)-.1;}
vec2 map(vec3 p){vec2 h=vec2(bod(p),1);put(h,min(limb(p,1,.062),limb(p,4,.062)),2.);put(h,min(limb(p,7,.07),limb(p,10,.07)),2.);
  put(h,min(length(p-A[3].xyz),length(p-A[6].xyz))-.125,3.);put(h,min(shoe(p,9,vec3(.17,.12,.23)),shoe(p,12,vec3(.17,.12,.23))),4.);return h;}
vec4 paint(vec3 p,float m){if(m>2.5)return vec4(C2,1.);if(m>1.5)return vec4(C1*.55,.8);
  vec3 q=turn(p-A[0].xyz);float r=length(q.xy);return vec4(mix(C1,C1*.62,smoothstep(.02,.0,abs(r-.455)-.012)*step(.1,q.z)),1.2);}`,
stub: RIG + `
#define HUB A[0].xyz
#define GLINT 1.
#define SP .22
vec2 map(vec3 p){vec3 q=turn(p-A[0].xyz);float b=box(q,vec3(.68,.46,.4),.1);
  vec3 e=vec3(abs(q.x)-.46,q.y-.5,q.z);b=smin(b,box(e,vec3(.13,.17,.13),.05),.04);vec2 h=vec2(b,1);
  put(h,min(cap(p,A[1].xyz,A[3].xyz,.09),cap(p,A[4].xyz,A[6].xyz,.09)),1.);
  put(h,min(box(p-A[3].xyz,vec3(.14),.05),box(p-A[6].xyz,vec3(.14),.05)),1.);
  put(h,min(cap(p,A[7].xyz,A[9].xyz+vec3(0,.12,0),.12),cap(p,A[10].xyz,A[12].xyz+vec3(0,.12,0),.12)),1.);
  put(h,min(box(p-A[9].xyz-vec3(0,.11,.05),vec3(.17,.11,.21),.05),box(p-A[12].xyz-vec3(0,.11,.05),vec3(.17,.11,.21),.05)),4.);
  if(A[13].w>.02){vec3 l=(p-A[13].xyz)/A[13].w;float k=box(l-vec3(0,0,.0),vec3(.42,.03,.24),.03);vec3 s=l-vec3(0,.02,.25);s.yz*=rot(-.28);k=min(k,box(s-vec3(0,.25,0),vec3(.42,.26,.025),.025));put(h,k*A[13].w,5.);}
  return h;}
vec4 paint(vec3 p,float m){if(m>4.5){vec3 l=(p-A[13].xyz)/max(A[13].w,.01);float dot_=smoothstep(.075,.06,length(l.xy-vec2(0,.27)))*step(.2,l.z);return vec4(mix(vec3(.11,.09,.17),C2,dot_),1.);}
  return vec4(m>3.5?C1*vec3(.5,.42,.72):C1,.8);}`,
bean: RIG + `
#define HUB A[0].xyz
#define GLINT 1.
#define SP .17
float bod(vec3 p){vec3 q=turn(p-A[0].xyz);q.x+=.16*q.y*q.y-.05;return smin(length(q-vec3(0,.34,0))-.43,length(q-vec3(0,-.28,0))-.4,.5);}
vec2 map(vec3 p){float b=bod(p);b=smin(b,min(limb(p,1,.07),limb(p,4,.07)),.1);b=smin(b,min(limb(p,7,.08),limb(p,10,.08)),.12);vec2 h=vec2(b,1);
  put(h,min(length(p-A[3].xyz),length(p-A[6].xyz))-.115,1.);put(h,min(shoe(p,9,vec3(.16,.11,.24)),shoe(p,12,vec3(.16,.11,.24))),4.);return h;}
vec4 paint(vec3 p,float m){if(m>3.5)return vec4(vec3(.9,.86,1.)*.9,1.);vec3 q=turn(p-A[0].xyz);
  float belly=smoothstep(.36,.3,length((q.xy-vec2(.02,-.3))*vec2(1.,.95)))*smoothstep(0.,.15,q.z);return vec4(mix(C1,C2,belly*.75),1.);}`,
suit: RIG + `
#define HUB A[0].xyz
#define GLINT .02,.01,.05
#define SP .19
vec2 map(vec3 p){vec3 q=turn(p-A[0].xyz);float hd=ell(q-vec3(0,.1,0),vec3(.62,.54,.55));float t=box(q-vec3(0,-.55,-.02),vec3(.31,.27,.24),.17);vec2 h=vec2(smin(hd,t,.08),1);
  put(h,box(q-vec3(0,-.5,-.32),vec3(.27,.27,.13),.08),2.);
  float l=min(min(limb(p,1,.115),limb(p,4,.115)),min(limb(p,7,.125),limb(p,10,.125)));h.x=smin(h.x,l,.05);
  put(h,min(length(p-A[3].xyz),length(p-A[6].xyz))-.15,2.);put(h,min(shoe(p,9,vec3(.18,.14,.23)),shoe(p,12,vec3(.18,.14,.23))),2.);
  put(h,cap(q,vec3(.5,.42,0),vec3(.56,.72,0),.025),2.);put(h,length(q-vec3(.57,.76,0))-.07,3.);return h;}
vec4 paint(vec3 p,float m){vec3 q=turn(p-A[0].xyz);if(m>2.5)return vec4(mix(C1,vec3(1.,.9,1.),A[13].x),1.);if(m>1.5)return vec4(C1,1.);
  float chest=smoothstep(.01,-.01,max(abs(q.x)-.13,abs(q.y+.55)-.08))*step(0.,q.z);return vec4(mix(C2,C1*.7,chest),1.);}`,
blip: RIG + `
#define HUB A[0].xyz
#define GLINT 1.
#define SP .2
vec2 map(vec3 p){vec3 q=turn(p-A[0].xyz);float b=ell(q+vec3(0,.04,0),vec3(.56,.62,.52));
  vec3 e=vec3(abs(q.x),q.yz);float s=A[13].w;b=smin(b,cap(e,vec3(.2,.5,0),vec3(.32+s*.06,.8-abs(s)*.1,0),.045),.08);
  b=smin(b,min(limb(p,1,.065),limb(p,4,.065)),.09);b=smin(b,min(limb(p,7,.085),limb(p,10,.085)),.1);vec2 h=vec2(b,1);
  put(h,length(e-vec3(.32+s*.06,.83-abs(s)*.1,0))-.095,2.);
  put(h,min(length(p-A[3].xyz),length(p-A[6].xyz))-.12,1.);put(h,min(shoe(p,9,vec3(.2,.1,.24)),shoe(p,12,vec3(.2,.1,.24))),1.);
  for(int i=13;i<16;i++)if(A[14].w>.02)put(h,length(p-A[i].xyz)-.115*A[14].w,3.);return h;}
vec4 paint(vec3 p,float m){if(m>2.5)return vec4(vec3(.93,.88,1.),1.);if(m>1.5)return vec4(C2,1.);vec3 q=turn(p-A[0].xyz);
  float s=0.;s+=smoothstep(.1,.085,length(q.xy-vec2(-.36,.3)));s+=smoothstep(.07,.055,length(q.xy-vec2(-.25,.44)));s+=smoothstep(.08,.065,length(q.xy-vec2(.38,-.28)));return vec4(mix(C1,C2,min(s,1.)*.7),1.);}`,
};
const INK = '.012,.006,.03', VISOR = `
  vec2 b=abs(q.xy*F.z*(.7+.3*eyeK)+F.xy-vec2(0,.12))-vec2(.45,.33)+.26;float vis=length(max(b,0.))+min(max(b.x,b.y),0.)-.26;if(mat<1.5)col=mix(col,vec3(.013,.009,.03)+col*.03,smoothstep(aa,-aa,vis));`;
/* One big eye, with real lids. */
const CYCLOPS = `
  {vec2 e=q.xy/eyeK;float shut=smoothstep(.45,.55,max(M.x,M.y)),w=length(e)-.27,lid=mix(mix(.3,-.3,blink),.07,M.z*(1.-blink));
   float open=max(w,e.y-lid-.12*(1.-e.x*e.x*9.));vec3 skin=col*.8;col=mix(col,skin,smoothstep(aa,-aa,w-.035)*(1.-shut));
   vec3 ball=vec3(.93,.9,1.)*(.6+.4*smoothstep(-.3,.2,e.y));vec2 i=e-look*vec2(.13,.11);float ri=.135+.02*M.w;
   ball=mix(ball,C1*.55,smoothstep(aa,-aa,length(i)-ri));ball=mix(ball,vec3(.012,.006,.03),smoothstep(aa,-aa,length(i)-ri*.62));ball=mix(ball,vec3(1),smoothstep(aa,-aa,length(i-vec2(-.045,.05))-.034));
   col=mix(col,ball,smoothstep(aa,-aa,open)*(1.-shut));
   float up=arc(e+vec2(0,.06),.19,.036),dn=arc(-e+vec2(0,.02),.19,.034);col=mix(col,vec3(.012,.006,.03),smoothstep(aa,-aa,M.x>M.y?up:dn)*shut);
   float my=q.y+.4,mx=q.x;col=mouth(col,vec2(mx,my),aa);return col;}`;
for (const [k, ink, extra] of [['slime', INK], ['nut', INK], ['stub', INK], ['bean', INK], ['suit', '.72,.62,1.', VISOR], ['blip', INK, CYCLOPS]])
  SHAPES[k] += `
vec3 mouth(vec3 col,vec2 q,float aa){
  float w=.075*(1.+O.z);float x=clamp(q.x,-w,w);float line=length(vec2(q.x-x,q.y-O.x*(x*x*9.-.03)))-.019;
  float d=line;if(O.y>.01){vec2 e=q+vec2(0,.02);float o=max(length(e/vec2(1.,1.15))-.1*O.y,(e.y-.035*O.x)*step(0.,O.x));d=mix(line,min(line,o),1.);}
  col=mix(col,vec3(${ink}),smoothstep(aa,-aa,d)*F.w);
  if(O.y>.3)col=mix(col,vec3(.75,.16,.3),smoothstep(aa,-aa,max(d+.012,length(q+vec2(0,.115))-.062))*O.w);
  return col;}` + FACE(ink, extra || '')
    .replaceAll('.215', 'SP').replace('return mix(col,vec3(GLINT)', `col=mouth(col,q.xy-look*vec2(.13,.09)-vec2(0,-.2),aa);
  ${k === 'suit' ? '' : 'col=mix(col,col*vec3(1.25,.72,.95),smoothstep(.085,.03,length(vec2(abs(q.x)-SP-.15,q.y+.13)*vec2(.8,1.2)))*.75);'}
  return mix(col,vec3(GLINT)`);

const S = Math.sin, K = Math.cos, mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, fract = x => x - Math.floor(x);
const bump = (t, at, len) => { const x = (t - at) / len; return x <= 0 || x >= 1 ? 0 : smooth(Math.min(x, 1 - x) * 4); };
/** One jump, x from 0 to 1: crouch, stretch, float, splat, settle. Gives height 0..1 and how tall the body is. */
function jump(x) {
  if (x < .24) return [0, 1 - .34 * smooth(x / .2)];
  if (x < .64) { const a = (x - .24) / .4; return [4 * a * (1 - a), 1 + .3 * Math.pow(Math.abs(1 - 2 * a), 1.5) - .06]; }
  const a = (x - .64) / .36; return [0, 1 - .44 * Math.exp(-a * 5) * K(a * 15) * (1 - a * a)];
}
const spin2 = (x, y, a) => [x * K(a) - y * S(a), x * S(a) + y * K(a)];
/** From the body's own directions to the room, undoing turn() in the shader. */
function out(v, q) { let [x, y, z] = v;[x, y] = spin2(x, y, -q[2]);[y, z] = spin2(y, z, -q[0]);[x, z] = spin2(x, z, -q[1]); return [x, y, z]; }
/** Elbow or knee between two points, bending toward `dir`. Pulls the end in if the limb can't reach. */
function bend(a, c, len, dir) {
  const d = c.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1e-4; if (l > len * .995) c = a.map((v, i) => v + d[i] / l * len * .995);
  const m = Math.sqrt(Math.max(0, len * len - Math.min(l, len * .995) ** 2)) / 2; return [a.map((v, i) => (v + c[i]) / 2 + dir[i] * m), c];
}
/* Size of each skeleton: shoulder x,y  hip x,y  standing height  arm length  leg length. */
const BONES = {
  nut: { s: [.47, -.06], h: [.2, -.42], y: -.06, arm: .62, leg: .58, face: [0, .05, 1.0] },
  stub: { s: [.66, -.04], h: [.36, -.4], y: -.24, arm: .42, leg: .5, face: [0, .02, 1.1] },
  bean: { s: [.36, .02], h: [.17, -.6], y: .22, arm: .86, leg: .66, face: [-.02, .36, .95] },
  suit: { s: [.3, -.42], h: [.16, -.76], y: .22, arm: .56, leg: .46, face: [0, .12, .98] },
  blip: { s: [.48, -.22], h: [.2, -.56], y: .02, arm: .58, leg: .5, face: [0, .1, 1] },
};
/* What each one does. Hands are measured from the body, feet from the floor. f: [x, height, depth, tilt]. */
const REST = b => ({ b: [0, b.y, 0], q: [0, 0, 0], l: [-b.s[0] - .17, b.s[1] - b.arm * .78, .1], r: [b.s[0] + .17, b.s[1] - b.arm * .78, .1], L: [-b.h[0] - .04, 0, .02, 0], R: [b.h[0] + .04, 0, .02, 0], spin: 0, prop: 0 });
const with_ = (b, o) => Object.assign(REST(b), o);
const SIT = (b, o = {}) => with_(b, { b: [0, -1 - b.h[1] + .13, 0], L: [-b.h[0] - .16, .04, .5, -1.1], R: [b.h[0] + .16, .04, .5, -1.1], ...o });
const COMMON = {
  idle(b, t, s) { const w = bump(t % 7.5, 1.2, 1.7), sh = .025 * S(t * 1.1), br = .014 * S(t * 2.3); const o = with_(b, { b: [sh, b.y + br, 0], q: [0, 0, sh * -1.2] }); o.r = [mix(o.r[0], b.s[0] + .3 + .13 * S(t * 13), w), mix(o.r[1], b.s[1] + b.arm * .62, w), .16]; o.l[1] += .02 * S(t * 2.3); return o; },
  listening(b, t) { return with_(b, { b: [.07, b.y + .01 * S(t * 3), .06], q: [0, .12, .16 + .02 * S(t * 2.5)], r: [b.s[0] + .16, b.s[1] + b.arm * .5, .22], l: [-b.s[0] - .14, b.s[1] - b.arm * .42, .16] }); },
  thinking(b, t, s, p) { const tap = Math.max(0, S(p.think * 7)); return with_(b, { b: [-.03, b.y + .012 * S(t * 2), 0], q: [0, .15 * S(p.think * .8), -.07 + .03 * S(p.think * 1.3)], r: [.13, b.face[1] - .33 + .015 * S(p.think * 6), .56], l: [-.02, b.s[1] - .26, .5], R: [b.h[0] + .1, .02, .06, -.4 * tap] }); },
  done(b, t, s) { const n = s / .62, x = fract(n), up = n < 3 ? [.52, .34, .16][Math.floor(n)] * 4 * x * (1 - x) : 0, w = .1 * S(t * 12); return with_(b, { b: [0, b.y + up - (n < 3 ? .1 * Math.pow(Math.abs(1 - 2 * x), 6) : 0), 0], q: [0, 0, .06 * S(t * 6)], l: [-b.s[0] - .22 + w, b.s[1] + b.arm * .72, .12], r: [b.s[0] + .22 + w, b.s[1] + b.arm * .72, .12], L: [-b.h[0] - .1 - up * .3, up * .9, .02, -up], R: [b.h[0] + .1 + up * .3, up * .9, .02, -up] }); },
  stuck(b, t) { return SIT(b, { q: [.12, 0, .05 * S(t * .9)], l: [-b.s[0] - .2, b.h[1] - .02, .2], r: [b.s[0] + .2, b.h[1] - .02, .2] }); },
  asleep(b, t) { return SIT(b, { b: [0, -1 - b.h[1] + .12 + .012 * S(t * 1.3), 0], q: [.16 + .05 * S(t * 1.3), 0, .15], l: [-.16, b.h[1] + .12, .45], r: [.16, b.h[1] + .12, .45] }); },
};
const ACT = {
  /* The body clicks round like a nut on a ratchet, while it holds on. */
  nut: { working(b, t, s, p) { const x = p.work * 2.2, n = Math.floor(x), e = smooth((x - n) * 1.7), k = bump(x - n, 0, .6); return with_(b, { spin: (n + e) * Math.PI / 3, b: [0, b.y - .05 * k, 0], q: [0, 0, -.1 * k], l: [-b.s[0] - .22, b.s[1] + .24 - .5 * e, .3], r: [b.s[0] + .22, b.s[1] - .26 + .5 * e, .3], L: [-b.h[0] - .16, 0, .02, 0], R: [b.h[0] + .16, 0, .02, 0] }); },
    stuck(b, t) { return with_(b, { b: [0, -1 + .36, 0], q: [1.05, 0, .12 * S(t * 1.1)], spin: .1 * S(t * 1.1), l: [-b.s[0] - .4, .12 + .06 * S(t * 5), .1], r: [b.s[0] + .4, .12 + .06 * K(t * 5), .1], L: [-.34, .62 + .1 * S(t * 5), .62, -1.2], R: [.34, .62 + .1 * K(t * 5), .62, -1.2] }); } },
  /* Types on a tiny laptop. */
  stub: { working(b, t, s, p) { const a = S(p.work * 26) > 0 ? 1 : 0; return SIT(b, { b: [0, -1 + .52 + .012 * S(p.work * 13), -.12], q: [.1, 0, .02 * S(p.work * 3)], l: [-.26, -.2 + .1 * a, .56], r: [.26, -.2 + .1 * (1 - a), .56], prop: 1 }); },
    asleep(b, t) { return with_(b, { b: [0, -1 + .46 + .015 * S(t * 1.3), 0], q: [.04, 0, 0], l: [-b.s[0] - .12, -.34, .16], r: [b.s[0] + .12, -.34, .16], L: [-.36, 0, .16, 0], R: [.36, 0, .16, 0] }); },
    thinking(b, t, s, p) { const o = COMMON.thinking(b, t, s, p); o.r = [b.s[0] + .1, .42 + .07 * S(p.think * 7), .16]; o.l = [-b.s[0] - .16, -.2, .16]; return o; } },
  /* Runs on the spot, flat out. */
  bean: { working(b, t, s, p) { const a = p.work * 13, st = k => [Math.max(0, S(a + k)) * .42, K(a + k) * .5, S(a + k)]; const [y1, z1, u1] = st(0), [y2, z2, u2] = st(Math.PI); return with_(b, { b: [0, b.y - .03 + .07 * Math.abs(K(a)), 0], q: [.16, .5, .05 * S(a)], l: [-b.s[0] - .12, -.16 + .24 * S(a), .3 + .25 * S(a)], r: [b.s[0] + .12, -.16 - .24 * S(a), .3 - .25 * S(a)], L: [-b.h[0], y1, z1, u1 * .7], R: [b.h[0], y2, z2, u2 * .7] }); },
    done(b, t, s) { const a = S(t * 6.5), u = Math.abs(K(t * 6.5)); return with_(b, { b: [.1 * a, b.y - .07 + .08 * u, 0], q: [0, 0, .2 * a], l: [-.62 - .1 * a, a > 0 ? .75 : -.1, .16].map((v, i) => i === 1 ? .3 + .52 * a : v), r: [.62 - .1 * a, .3 - .52 * a, .16], L: [-.26, Math.max(0, a) * .16, .02, 0], R: [.26, Math.max(0, -a) * .16, .02, 0] }); },
    asleep(b, t) { return with_(b, { b: [-.1, -1 + .43 + .012 * S(t * 1.3), 0], q: [0, 0, -Math.PI / 2 + .08], l: [-.02, .46, .42], r: [.32, -.3, .3], L: [.86, .03, .06, 0], R: [.98, .22, -.02, 0] }); } },
  /* Never quite touches the ground. */
  suit: { working(b, t, s, p) { const a = p.work * 3.4; return with_(b, { b: [.05 * S(a * .5), b.y + .22 + .07 * S(a), 0], q: [.12 * S(a * .5), .35 * S(a * .5), .16 * S(a * .5)], l: [-.62 - .16 * S(a), -.32 + .34 * K(a), .2], r: [.62 + .16 * S(a), -.32 + .34 * K(a), .2], L: [-.24, .34 + .12 * S(a * 2), .06 + .16 * S(a * 2), .4], R: [.24, .34 - .12 * S(a * 2), .06 - .16 * S(a * 2), .4], prop: .5 + .5 * S(p.work * 8) }); },
    asleep(b, t) { const y = .06 * S(t * .9); return with_(b, { b: [-.12, -.12 + y, 0], q: [.1, 0, -1.2 + .05 * S(t * .7)], l: [-.42, -.7, .3], r: [.5, -.5, .3], L: [.52, .56 + y, .1, .3], R: [.6, .9 + y, .1, .3] }); },
    idle(b, t, s) { const o = COMMON.idle(b, t, s); o.prop = S(t * 3) > .9 ? 1 : 0; return o; } },
  /* Juggles. */
  blip: { working(b, t, s, p) { const a = p.work * 6; return with_(b, { b: [.03 * S(a), b.y + .02 * S(a * 2), 0], q: [0, 0, .04 * S(a)], l: [-b.s[0] - .16, -.1 + .12 * S(a), .32], r: [b.s[0] + .16, -.1 - .12 * S(a), .32], prop: 1 }); },
    stuck(b, t) { return SIT(b, { q: [.1, 0, -.1], l: [-.18, -.08, .56], r: [.44, b.h[1] + .02, .36] }); } },
};
const MOUTH = { idle: [.9, 0, 0], listening: [.3, .45, -.6], thinking: [-.1, 0, -.35], working: [.7, 0, -.1], done: [1, 1, .1], stuck: [-1.4, 0, -.1], asleep: [.1, .32, -.6] };
function rig(id, w, t, s, p) {
  const b = BONES[id], P = REST(b), keys = ['b', 'q', 'l', 'r', 'L', 'R']; keys.forEach(k => P[k] = P[k].map(() => 0)); P.spin = P.prop = 0; let o = [0, 0, 0];
  MOODS.forEach((m, i) => { if (!w[i]) return; const v = (ACT[id][m] || COMMON[m])(b, t, s, p); keys.forEach(k => v[k].forEach((x, n) => P[k][n] += x * w[i])); P.spin += v.spin * w[i]; P.prop += v.prop * w[i]; MOUTH[m].forEach((x, n) => o[n] += x * w[i]); });
  if (p.mood !== 3) { p.work = 0; }
  const q = [P.q[0] - p.look[1] * -.12, P.q[1] + p.look[0] * -.32, P.q[2]], at = v => out(v, q).map((x, n) => x + P.b[n]), A = [[...P.b, P.spin]];
  for (const [side, h] of [[-1, P.l], [1, P.r]]) { const a = at([side * b.s[0], b.s[1], 0]), up = h[1] > b.s[1] ? .5 : -.4, [e, c] = bend(a, at(h), b.arm, [side * .8, up, -.25]); A.push([...a, 0], [...e, 0], [...c, 0]); }
  for (const [side, f] of [[-1, P.L], [1, P.R]]) { const a = at([side * b.h[0], b.h[1], 0]), [e, c] = bend(a, [f[0], f[1] - .92, f[2]], b.leg, [side * .35, .1, .85]); A.push([...a, 0], [...e, 0], [c[0], c[1] - .08, c[2], f[3]]); }
  if (id === 'stub') A.push([P.b[0], P.b[1] - .32, .62, P.prop]);
  if (id === 'suit') A.push([P.prop, 0, 0, 0]);
  if (id === 'blip') for (let k = 0; k < 3; k++) { const x = fract(p.work * .95 + k / 3), left = Math.floor(p.work * .95 + k / 3) % 2 ? 1 : -1, n = w[4] > w[3] ? 0 : 1; A.push([mix(-.62, .62, x) * left * n, P.b[1] - .02 + 4 * x * (1 - x) * 1.12 * n + (1 - n) * .3, .36 + .16 * left, k === 0 ? .5 * S(t * 3) * (w[0] + w[1]) + S(t * 14) * w[4] - w[5] : k === 1 ? P.prop : 0]); }
  return { A, q, F: [...b.face, 1], O: [...o, w[4]], lift: P.b[1] };
}
const POSE = { nut: 1, stub: 1, bean: 1, suit: 1, blip: 1,
  slime(w, t, s, p, m) {
    const [i, li, th, wo, dn, st, sl] = w, A = [], hopI = t % 4.2 < 1 ? jump(t % 4.2) : [0, 1 + .03 * S(t * 2.4)];
    if (m !== 3) p.work = 0; const x = p.work * 1.25, n = Math.floor(x), jw = jump(x - n), side = n % 2 ? 1 : -1, air = smooth((x - n - .24) / .4);
    const d = s / .95, jd = d < 1 ? jump(d) : d < 1.75 ? jump((d - 1) / .75).map((v, k) => k ? mix(1, v, .55) : v * .45) : [0, 1 + .05 * S(t * 5)];
    const y = hopI[0] * .34 * i + jw[0] * .72 * wo + jd[0] * .95 * dn * (m === 4 ? 1 : 0), tall = hopI[1] * i + (1.2 + .04 * S(t * 5)) * li + (1 + .13 * S(p.think * 3.4)) * th + jw[1] * wo + jd[1] * dn + 1 * st + (.86 + .05 * S(t * 1.2)) * sl;
    const X = wo * mix(-side, side, air) * .3, tilt = wo * (jw[0] > 0 ? -side * .16 * K((x - n - .24) / .4 * Math.PI) : 0) + th * .2 * S(p.think * 1.7) + li * -.12 + .03 * S(t * 1.9) * i;
    A.push([tilt * .6 + p.jx * .5, (d < 1 ? smooth((d - .24) / .4) : 0) * 0 + .1 * S(t * 2) * th, .35 + wo + dn * .8 + Math.min(1.5, Math.abs(p.sq) * 5), 0], [st, 0, 0, 0]);
    const splat = wo * bump(x - n, .62, .36) + (m === 4 ? dn * bump(s, .58, .5) : 0), g = clamp((x - n - .64) / .3), nose = sl * (.5 + .5 * S(t * 1.2));
    for (let k = 0; k < 4; k++) { const u = k < 2 ? -1 : 1, v = k % 2; A.push(k === 2 && sl > .3 ? [.24, -.62, .72, .02 + .13 * nose] : [u * (.86 + v * .22 + .22 * g), -.84 + (v ? .34 : .2) * 4 * g * (1 - g), v * .3, .13 * splat * (v ? .75 : 1)]); }
    const o = [0, 0, 0]; MOODS.forEach((mm, k) => MOUTH[mm].forEach((v, e) => o[e] += v * w[k])); if (wo > .5) o[1] = jw[0] * .8;
    A.push([-.4 + .04 * S(t), -.8 + .75 * fract(t * .11), .1, .075 * Math.min(1, 6 * (1 - fract(t * .11)))], [.42 + .03 * K(t), -.85 + .7 * fract(t * .08 + .5), .1, .055 * Math.min(1, 6 * (1 - fract(t * .08 + .5)))]);
    return { A, q: [p.look[1] * .1, p.look[0] * -.3, -tilt * .3], F: [0, .16 + p.look[1] * .02 - .34 * st - .1 * sl, 1.12 - .1 * st, 1], O: [...o, w[4]], X, hop: y, squash: tall, fat: 1 };
  } };
/* Main color, second color, [hue, saturation, lightness]. */
const LOOKS = { slime: [[262, .9, .7], [285, .9, .82]], nut: [[250, .72, .74], [262, .9, .86]], stub: [[258, .75, .68], [265, .9, .85]], bean: [[266, .72, .7], [268, .9, .87]], suit: [[258, .7, .6], [256, .55, .9]], blip: [[250, .78, .68], [278, .8, .8]] };
/* Tiny sizes: how far to zoom in, and the height to look at. */
const CROP = { slime: [1.3, -.3], nut: [1.12, -.16], stub: [1.2, -.26], bean: [1.02, -.02], suit: [1.08, -.02], blip: [1.06, 0] };
const SOFT = { slime: 1.7, nut: .4, stub: .6, bean: .9, suit: .4, blip: .8 };

const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.pow(l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)), 2.2); }; return [f(0), f(8), f(4)]; };

const Buddies = (() => {
  let gl, cv, ok = true; const progs = {}, live = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const opt = { hue: 0, energy: 1, eyes: 1, follow: true }; let mouse = null, last = 0, slow = 0, scale = 1;
  const MAX = 1000;
  function start() {
    cv = document.createElement('canvas'); cv.width = cv.height = MAX;
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
    if (!gl) { ok = false; return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.SCISSOR_TEST);
    addEventListener('pointermove', e => { mouse = [e.clientX, e.clientY]; }, { passive: true });
    document.addEventListener('pointerleave', () => { mouse = null; });
  }
  function prog(id) {
    if (progs[id]) return progs[id];
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram(), f = make(gl.FRAGMENT_SHADER, HEAD + SHAPES[id] + TAIL);
    gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(id + ': ' + (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p)));
    const u = {}; for (const n of ['R', 'T', 'blink', 'eyeK', 'px', 'look', 'Z', 'B', 'Q', 'F', 'M', 'O', 'A', 'C1', 'C2']) u[n] = gl.getUniformLocation(p, n);
    return progs[id] = { p, u };
  }
  /** Shows a helper on a canvas. size: how it is used, so eyes stay readable when it is tiny. */
  function show(canvas, id, mood = 'idle') {
    const b = { canvas, id, mood: MOODS.indexOf(mood), w: MOODS.map(m => +(m === mood)), since: 9, t: Math.random() * 20, think: 0, work: 0, look: [0, 0], blink: 0, next: 2 + Math.random() * 3, sq: 0, sv: 0, jx: 0, jv: 0, seen: true, ctx: canvas.getContext('2d'),
      set(m) { const k = MOODS.indexOf(m); if (k === b.mood && m !== 'done') return; b.mood = k; b.since = 0; b.sv += SOFT[b.id] * -2.6; b.dirty = true; },
      be(i) { b.id = i; b.sv += SOFT[i] * -3; b.dirty = true; }, poke() { b.sv -= SOFT[b.id] * 6 + 1; b.jv += (Math.random() < .5 ? -1 : 1) * 5; b.next = 0; b.dirty = true; }, remove() { live.delete(b); see.unobserve(canvas); } };
    canvas._b = b; live.add(b); see.observe(canvas); return b;
  }
  const see = new IntersectionObserver(es => es.forEach(e => { if (e.target._b) e.target._b.seen = e.isIntersecting; }));
  function step(b, dt) {
    const e = opt.energy, d = dt * e; b.t += d; b.since += dt; b.think += d * b.w[2]; b.work += d * b.w[3];
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 9); let sum = 0; b.w.forEach((v, i) => { b.w[i] = v + (+(i === b.mood) - v) * k; if (b.w[i] < .001) b.w[i] = 0; sum += b.w[i]; }); b.w = b.w.map(v => v / sum);
    for (let i = 0; i < 4; i++) { b.sv += (-150 * b.sq - 9 * b.sv) * dt / 4; b.sq += b.sv * dt / 4; b.jv += (-130 * b.jx - 6 * b.jv) * dt / 4; b.jx += b.jv * dt / 4; }
    b.next -= dt; if (b.next < 0) { b.blink = 1; b.next = Math.random() < .2 ? .22 : 2 + Math.random() * 4; } b.blink = Math.max(0, b.blink - dt * 7);
    let to = [.35 * S(b.t * .5) * (S(b.t * .23) > .2 ? 1 : 0), .1 * S(b.t * .37)];
    if (opt.follow && mouse) { const r = b.canvas.getBoundingClientRect(), dx = mouse[0] - r.left - r.width / 2, dy = mouse[1] - r.top - r.height / 2, l = Math.hypot(dx, dy) || 1, n = Math.min(1, l / (r.width * .6 + 60)); to = [dx / l * n, -dy / l * n]; }
    if (b.mood === 2) to = [.55 * S(b.think * 1.3), .75]; if (b.mood === 5) to = [to[0] * .3, -.3]; if (b.mood === 6) to = [0, -.1];
    const q = 1 - Math.exp(-dt * 7); b.look[0] += (to[0] - b.look[0]) * q; b.look[1] += (to[1] - b.look[1]) * q;
  }
  function draw(b) {
    const dpr = Math.min(devicePixelRatio || 1, 2), css = b.canvas.clientWidth; if (!css) return;
    const out = Math.round(css * dpr), over = css <= 48 ? 3 : css <= 130 ? 1.5 : 1, n = Math.min(MAX, Math.round(out * over * (css > 200 ? scale : 1)));
    if (b.canvas.width !== out) b.canvas.width = b.canvas.height = out;
    const { p, u } = prog(b.id), w = b.w, P = b.id === 'slime' ? POSE.slime(w, b.t, b.since, b, b.mood) : rig(b.id, w, b.t, b.since, b), g = b.id, tiny = css <= 30 ? 1.5 : css <= 48 ? 1.28 : css <= 80 ? 1.1 : 1;
    const a = new Float32Array(64); P.A.forEach((v, i) => a.set(v, i * 4));
    gl.viewport(0, 0, n, n); gl.scissor(0, 0, n, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p);
    gl.uniform2f(u.R, n, n); gl.uniform1f(u.T, b.t); gl.uniform1f(u.px, 3.12 / n / (css <= 48 ? CROP[g][0] : .98)); gl.uniform1f(u.eyeK, opt.eyes * tiny); gl.uniform1f(u.blink, b.blink > .5 ? (1 - b.blink) * 2 : b.blink * 2); gl.uniform2fv(u.look, b.look);
    gl.uniform4f(u.B, P.X || 0, P.hop || 0, clamp((P.squash || 1) + b.sq, .5, 1.5), 0); gl.uniform4fv(u.O, P.O);
    gl.uniform4f(u.Q, P.q[0], P.q[1], P.q[2], 0);
    gl.uniform4fv(u.F, P.F); gl.uniform4f(u.M, w[4], w[6], w[5], w[1]); gl.uniform4fv(u.A, a);
    const small = css <= 48, z = small ? CROP[g] : [g === 'slime' ? 1.02 : .98, -.06]; gl.uniform3f(u.Z, z[0], z[1], small ? 0 : 1);
    const [c1, c2] = LOOKS[g]; gl.uniform3fv(u.C1, hsl(c1[0] + opt.hue, c1[1], c1[2])); gl.uniform3fv(u.C2, hsl(c2[0] + opt.hue, c2[1], c2[2]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const c = b.ctx; c.clearRect(0, 0, out, out); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, MAX - n, n, n, 0, 0, out, out);
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (!document.hidden) { slow = slow * .95 + dt * .05; if (slow > .026 && scale > .65) { scale -= .1; slow = .016; }
      for (const b of live) if (b.seen && b.canvas.isConnected) { if (calm.matches && !b.dirty) { continue; } if (calm.matches) { b.since = 9; b.blink = 0; b.sq = b.sv = 0; step(b, 1e-3); b.dirty = false; } else step(b, dt); draw(b); } }
    requestAnimationFrame(frame);
  }
  start();
  return { show, opt, get ok() { return ok; }, run() { if (ok) requestAnimationFrame(frame); }, step, draw, live, prog, wake() { live.forEach(b => b.dirty = true); } };
})();
