/* Six 3D helpers, drawn by one small shader each. No library.
   One hidden WebGL canvas draws every helper, then copies it to the 2D canvas that shows it. */
const MOODS = ['idle', 'listening', 'thinking', 'working', 'done', 'stuck', 'asleep'];

const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T, blink, eyeK, px; uniform vec2 look; uniform vec3 Z; // Z: zoom, height it looks at, shadow
uniform vec4 B;      // body: x, y, squash, sag
uniform vec4 Q;      // turn: pitch, yaw, roll, roll of the face alone
uniform vec4 F;      // face: x, y, scale, how visible
uniform vec4 M;      // eyes: happy, closed, worried, wide
uniform vec4 A[8];   // each helper's own pose
uniform vec3 C1, C2; // main and second color
out vec4 o;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.))-r;}
float eye(vec2 q,float side);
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
  float sad=max((length(q/vec2(.085,.115))-1.)*.085,dot(q,normalize(vec2(side*.55,1.)))-.035);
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
    float nl=dot(n,L),dif=clamp((nl+.3)/1.3,0.,1.),sky=.5+.5*n.y,fr=pow(1.-max(dot(n,-rd),0.),3.);
    vec3 alb=m.rgb;
    col=alb*(.2+.12*sky)*ao+alb*dif*mix(.42,1.,sh)*.98;
    col+=alb*vec3(1.1,.55,1.)*pow(1.-dif,2.)*.16*ao;        // light that soaks through
    col+=mix(alb,vec3(.8,.74,1.),.6*min(1.,dot(alb,vec3(6.))))*fr*(.15+.5*sky)*ao*.62;
    float sp=max(dot(n,H),0.);
    col+=vec3(.95,.92,1.)*(smoothstep(.972,.99,sp)*.3+pow(sp,18.)*.13)*m.a*mix(.3,1.,sh);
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

const SHAPES = {
morph: `
#define HUB 0,0,0
#define GLINT 1.
float cog(vec3 p){float r=length(p.xy),a=atan(p.y,p.x)+A[1].x;float R0=.74+.15*smoothstep(-.35,.35,cos(a*8.));
  vec2 d=vec2((r-R0)*.72,abs(p.z)-.3)+.11;return length(max(d,0.))+min(max(d.x,d.y),0.)-.11;}
vec2 map(vec3 p){
  vec3 f=p;f.xz*=rot(Q.y*.6);f.xy*=rot(Q.z);
  float s=0.,k=0.;
  if(A[0].x>.002){float wob=.03*sin(3.1*p.x+T*1.7)*sin(2.7*p.y-T*1.3)*sin(3.*p.z+T);
    float d=smin(ell(f-vec3(0,-.27,0),vec3(.84,.74,.7)),ell(p-vec3(0,-.86,0),vec3(1.1,.19,.84)),.42);
    vec3 e=vec3(abs(f.x),f.yz);
    d=smin(d,ell(e-vec3(.36,.33+A[2].x*.34,0),vec3(.17,.19+A[2].x*.12,.16)),.42);
    d=smin(d,length(f-vec3(-.86,-.42+A[2].y,.22))-.16,.26);d=smin(d,length(f-vec3(.86,-.42+A[2].z,.22))-.16,.26);
    s+=(d+wob)*A[0].x;k+=A[0].x;}
  if(A[0].y>.002){float d=1e3;for(int i=0;i<3;i++){float h=A[3][i];d=smin(d,box(p-vec3(float(i-1)*.7,-1.+h*.5,0),vec3(.29,h*.5,.28),.2),.1);}s+=d*A[0].y;k+=A[0].y;}
  if(A[0].z>.002){s+=cog(p-vec3(0,A[1].y,0))*A[0].z;k+=A[0].z;}
  if(A[0].w>.002){vec3 q=p;q.xz*=rot(A[1].z);float d=smin(cap(q,vec3(-.66,-.22,0),vec3(-.2,-.68,0),.24),cap(q,vec3(-.2,-.68,0),vec3(.72,.5,0),.24),.08);s+=d*A[0].w;k+=A[0].w;}
  if(A[1].w>.002){float d=smin(ell(p-vec3(0,-.86,0),vec3(1.32,.2,1.)),ell(p-vec3(-.1,-.66,.05),vec3(.66,.44,.6)),.4);d=smin(d,ell(p-vec3(1.25,-.93,.3),vec3(.2,.1,.18)),.12);s+=d*A[1].w;k+=A[1].w;}
  if(A[2].w>.002){float d=ell(p-vec3(0,-.62,0),vec3(1.04,.44,.78));s+=d*A[2].w;k+=A[2].w;}
  return vec2(s/max(k,.001),1);}
vec4 paint(vec3 p,float m){return vec4(mix(C1*.82,C1*1.08,smoothstep(-1.,.6,p.y)),1.);}` + FACE('.012,.006,.03'),

trio: `
#define HUB A[0].xyz
#define GLINT 1.
vec2 map(vec3 p){float d=length(p-A[0].xyz)-A[0].w,k=A[3].x;d=smin(d,length(p-A[1].xyz)-A[1].w,k);d=smin(d,length(p-A[2].xyz)-A[2].w,k);return vec2(d,1);}
vec4 paint(vec3 p,float m){float a=exp(-3.*max(0.,length(p-A[1].xyz)-A[1].w)),b=exp(-3.*max(0.,length(p-A[2].xyz)-A[2].w));
  return vec4(mix(mix(C1,C2,a*A[3].y),C1*vec3(.62,.5,.86),b*A[3].y),1.);}
` + FACE('.012,.006,.03'),

tumble: `
#define HUB 0,A[0].x,0
#define GLINT 1.
vec2 map(vec3 p){
  float lo=smoothstep(.1,-1.,p.y);p.xz*=1.-B.w*.3*lo;p.y+=B.w*.12*smoothstep(-.6,.5,p.y);
  p.xz*=rot(A[0].y*(p.y+1.));p.x+=A[0].z*(p.y+1.);
  vec3 q=turn(p-vec3(0,A[0].x,0));
  float d=box(q,vec3(.68),.27);
  return vec2(d*.86,1);}
vec4 paint(vec3 p,float m){vec3 q=turn(p-vec3(0,A[0].x,0));float e=smoothstep(.34,.66,max(min(abs(q.x),abs(q.y)),max(min(abs(q.y),abs(q.z)),min(abs(q.x),abs(q.z)))));
  return vec4(mix(C1,C2,e*.55),1.5);}` + FACE('.012,.006,.03'),

halo: `
#define HUB 0,A[0].x,0
#define GLINT 1.
vec3 rq(vec3 p){p-=vec3(0,A[0].x+A[1].z,0);p.xy*=rot(A[1].y);p.yz*=rot(-A[1].x);return p;}
vec2 map(vec3 p){
  vec2 h=vec2(length(p-vec3(0,A[0].x,0))-.68,1);
  vec3 q=rq(p);vec2 d=abs(vec2(length(q.xz)-A[2].x,q.y))-vec2(.17,.018);
  float g=length(max(d,0.))+min(max(d.x,d.y),0.)-.026;if(g<h.x)h=vec2(g,2);
  float a=A[1].w;float mo=length(q-vec3(cos(a)*A[2].x,0,sin(a)*A[2].x))-A[2].y;if(mo<h.x)h=vec2(mo,3);
  return h;}
vec4 paint(vec3 p,float m){
  if(m>2.5)return vec4(C2,1.);
  if(m>1.5){vec3 q=rq(p);float r=length(q.xz)-A[2].x;float gap=smoothstep(.014,.0,abs(r+.045)-.012);return vec4(mix(C2,C1*.35,gap),.6);}
  vec3 q=turn(p-vec3(0,A[0].x,0));q.xy*=rot(-.22);float y=q.y+.03*sin(q.x*5.+A[0].y);
  float band=smoothstep(.02,-.02,abs(y-.36)-.07)+smoothstep(.02,-.02,abs(y+.32)-.1)*.8+smoothstep(.02,-.02,abs(y+.55)-.03);
  return vec4(mix(C1,C1*vec3(.66,.58,.84),band*.75),1.);}` + FACE('.012,.006,.03'),

dusk: `
#define HUB 0,A[0].x,0
#define GLINT .02,.01,.05
vec3 dq(vec3 p){p-=vec3(0,A[0].x,0);p.xy*=rot(A[0].z);p.yz*=rot(-A[0].y);return p;}
vec2 map(vec3 p){
  vec3 c=p-vec3(0,A[0].x,0);vec2 h=vec2(length(c)-.62,1);
  vec3 q=dq(p);float r=length(q.xz),mid=(.8+A[0].w)*.5,hw=max(A[0].w-.8,.02)*.5;
  vec2 d=abs(vec2(r-mid,q.y))-vec2(hw,.012);float g=length(max(d,0.))+min(max(d.x,d.y),0.)-.024;if(g<h.x)h=vec2(g,2);
  vec3 l=c;l.y-=.03;vec2 e=abs(vec2(length(l.xy)-.79,l.z+.12))-vec2(A[1].y,.015);float a=length(max(e,0.))+min(max(e.x,e.y),0.)-.02;if(a<h.x)h=vec2(a,3);
  for(int i=2;i<8;i++){float m=length(p-A[i].xyz)-A[i].w;if(A[i].w>.004&&m<h.x)h=vec2(m,4);}
  h.x*=.9;return h;}
vec4 paint(vec3 p,float m){
  if(m<1.5)return vec4(vec3(.009,.006,.02),.35);
  if(m>3.5)return vec4(C2,1.);
  vec3 q=dq(p);float r=m>2.5?length((p-vec3(0,A[0].x,0)).xy)+.25:length(q.xz),a=m>2.5?0.:atan(q.z,q.x);
  float s=.5+.5*sin(a*3.+r*11.-A[1].x),s2=.5+.5*sin(a*5.-r*17.-A[1].x*1.6);
  float x=clamp((r-.8)/.6,0.,1.);
  vec3 c=mix(mix(vec3(.95,.9,1.),C2,smoothstep(0.,.3,x)),C1*.8,smoothstep(.2,1.,x));
  return vec4(c*(m>2.5?1.:.55+.33*s+.22*s2),.25);}` + FACE('C2*1.15'),

relay: `
#define HUB 0,A[0].x,0
#define GLINT .02,.01,.05
vec3 wing(vec3 p,float s,vec4 a){p-=vec3(0,A[0].x,0);p.x*=s;p.x-=.52;p.xy*=rot(a.x);p.xz*=rot(a.y);p.yz*=rot(a.z);return p;}
vec2 map(vec3 p){
  vec3 q=turn(p-vec3(0,A[0].x,0)),z=q+vec3(0,A[0].x,0);
  vec2 h=vec2(box(q,vec3(.6,.55,.5),.4),1);
  for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec3 g=wing(z,s,A[1+i]);
    float arm=cap(g,vec3(-.05,0,0),vec3(.3,0,0),.05);if(arm<h.x)h=vec2(arm,2);
    float pa=box(g-vec3(.66,0,0),vec3(.36,.33,.045),.045);if(pa<h.x)h=vec2(pa,3);}
  float st=cap(q,vec3(0,.5,0),vec3(A[3].x,.84,0),.032);if(st<h.x)h=vec2(st,2);
  float ti=length(q-vec3(A[3].x,.89,0))-.095;if(ti<h.x)h=vec2(ti,4);
  for(int i=0;i<2;i++){float r=A[4+i].x;if(A[4+i].y>.003){vec3 g=q-vec3(A[3].x,.89,0);float w=length(vec2(length(g.xz)-r,g.y))-A[4+i].y;if(w<h.x)h=vec2(w,4);}}
  return h;}
vec4 paint(vec3 p,float m){
  vec3 q=turn(p-vec3(0,A[0].x,0)),z=q+vec3(0,A[0].x,0);
  if(m>3.5)return vec4(mix(C1,vec3(.95,.9,1.),A[3].y),1.);
  if(m>2.5){float s=q.x<0.?-1.:1.;vec3 g=wing(z,s,s<0.?A[1]:A[2])-vec3(.66,0,0);
    vec2 c=abs(fract(g.xy/vec2(.225,.2)+.5)-.5)*vec2(.225,.2);float ln=smoothstep(.014,.006,min(c.x,c.y));float rim=smoothstep(.285,.3,max(abs(g.x)-.03,abs(g.y)));
    return vec4(mix(C1*vec3(.36,.26,.62),C2,max(ln*.5,rim)),.55);}
  if(m>1.5)return vec4(C1*.55,1.);
  return vec4(C2,1.);}
` + FACE('.72,.62,1.', `
  vec2 b=abs(q.xy*F.z*(.7+.3*eyeK)+F.xy)-vec2(.43,.32)+.2;float vis=length(max(b,0.))+min(max(b.x,b.y),0.)-.2;
  col=mix(col,vec3(.013,.009,.03)+col*.02,smoothstep(aa,-aa,vis));`),
};

const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.pow(l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)), 2.2); }; return [f(0), f(8), f(4)]; };
const S = Math.sin, K = Math.cos, mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Goes 0 to 1 and back over `len` seconds, starting `at` seconds after the mood began. */
const bump = (t, at, len) => { const x = (t - at) / len; return x <= 0 || x >= 1 ? 0 : smooth(Math.min(x, 1 - x) * 4); };

/* Each helper turns its mood weights into a pose. w: weights in MOODS order. s: time in this mood. p: how far the work has got. */
const POSE = {
  morph(w, t, s, p, m) {
    const [i, li, th, wo, dn, st, sl] = w, tick = dn * bump(s, .1, 1.9) * (m === 4 ? 1 : 0), body = i + li + dn * 1 - tick;
    const bar = k => .72 + (k === 1 ? .27 : .42) * S(p.think * 2.6 - k * 1.1) + .16 * S(p.think * 4.1 + k * 2);
    const wave = dn * .5 + .06 * S(t * 2);
    return { A: [[Math.max(body, 0), th, wo, tick], [p.work * 1.5, -.05, .5 * S(t * 1.4), st], [li, wave * (1 + S(t * 9) * dn * .4), wave, sl], [bar(0), bar(1) + .16, bar(2), 0]],
      F: [0, (i + li + dn) * -.1 + th * (-1 + bar(1) + .16 - .34) + wo * -.05 + st * -.5 + sl * -.46, 1.08 - th * .5 - st * .2 - sl * .08, 1 - smooth(tick * 1.6)],
      roll: li * .1 + .03 * S(t * 1.1) * i, squash: 1 + .025 * S(t * 2.2) * (i + li) + .05 * S(t * 1.2) * sl };
  },
  trio(w, t, s, p, m) {
    const [i, li, th, wo, dn, st, sl] = w, burst = m === 4 ? bump(s, .15, 1.3) : 0, out = [];
    for (let k = 0; k < 3; k++) {
      const g = k - 1, u = k === 0 ? 0 : g === 0 ? -1 : 1, a = p.work * 2.5 + k * 2.0944, q = [0, 0, 0, 0], add = (x, W) => x.forEach((v, n) => q[n] += v * W);
      const home = k ? [u * .34 + .05 * S(t + k), -.5 + .05 * S(t * 1.3 + k * 2), -.05, .46] : [0, -.27 + .02 * S(t * 2), 0, .71];
      add(home, i);
      add(k ? [u * .74, -.45 + .2 * Math.abs(S(t * 5.2 + k * 1.7)), 0, .4] : [0, -.36 + .1 * Math.abs(S(t * 4.3)), .05, .56], li);
      const slot = k === 0 ? 0 : u, n = slot + 1;
      add([slot * .92, -.6 + .62 * Math.pow(Math.max(0, S(p.think * 3.6 - n * .85)), 1.4), 0, .385], th);
      add([K(a) * .68, -.16 + S(a) * .6, .12 * S(a * 2), .41], wo);
      add(k ? [mix(home[0], u * 1.12, burst), mix(home[1], .42 + .1 * u, burst), 0, mix(.46, .24, burst)] : home, dn);
      add(k === 0 ? [-.36, -.46, 0, .55] : k === 1 ? [.62 + .03 * S(t * 1.4), -.8, .15, .21] : [1.12, -.87, .3, .14], st);
      add(k === 0 ? [0, .02 + .03 * S(t * 1.2), 0, .47] : [u * .47, -.55, 0, .46], sl);
      out.push(q);
    }
    const sep = th + st + wo * .9 + sl * .6 + dn * burst;
    return { A: [...out, [mix(.5, .13, clamp(sep)), clamp(.42 + sep), 0, 0]], F: [0, i * .06 + st * .1, 1 - .36 * th - .3 * wo - .12 * st - .18 * sl - .1 * li, 1], squash: 1 + .02 * S(t * 2.2) * i, roll: -st * .16 };
  },
  tumble(w, t, s, p, m) {
    const [i, li, th, wo, dn, st, sl] = w, step = p.work * 1.05, n = Math.floor(step), ease = smooth((step - n - .12) / .7);
    const flip = m === 4 ? smooth((s - .12) / .62) * Math.PI * 2 * dn : 0;
    let roll = wo > .5 ? (n + ease) * Math.PI / 2 * -1 : 0; if (wo <= .5) p.work = 0;
    const lean = li * .12 - st * .07 + sl * .0 + .02 * S(t * 1.3) * i, a = roll + th * (Math.PI / 4 + .07 * S(t * 2.3)) + lean;
    const y = -1 + .41 * (Math.abs(K(a)) + Math.abs(S(a))) + .27;
    const land = wo * bump(step - n, .8, .32);
    return { A: [[y + li * .02, .1 * S(t * 1.7) * (i + li) + .05 * wo * S(t * 8), li * -.05 + .05 * S(t * 2.6) * i, 0]], sag: st * 1.15 + sl * .85 + land * .5 + .06 * (1 + S(t * 2.1)), roll: a + flip,
      yaw: th * S(p.think * .9) * .7, faceRoll: -th * Math.PI / 4, F: [0, .02 - .14 * st - .2 * sl, 1, 1], hop: m === 4 ? bump(s, .05, .75) * .75 : 0, squash: 1 - .1 * sl + .03 * S(t * 1.2) * sl - .06 * land };
  },
  halo(w, t, s, p, m) {
    const [i, li, th, wo, dn, st, sl] = w, bob = .07 * S(t * 1.5) * (1 - st * .8 - sl * .6), up = m === 4 ? bump(s, .15, 1.5) : 0;
    return { A: [[.02 + bob - st * .08 - sl * .16, t * .4, 0, 0],
      [.36 * i + 1.2 * li + (.35 + .22 * S(p.think * 1.7)) * th + (p.work * 3.1 % 6.2832) * wo + mix(.3, .12, up) * dn + .34 * st + .1 * sl, .2 * i + .12 * S(t * 6) * li + .5 * K(p.think * 1.7) * th + (.45 + .3 * S(p.work)) * wo + .3 * (1 - up) * dn - .42 * st + .0 * sl, up * .92 * dn - st * .16 - sl * .06, t * .6 + p.think * 2.6 + p.work * 4],
      [1.12 - .16 * up * dn - .1 * sl + .08 * S(t * 6) * li, .12 + .04 * th, 0, 0]], F: [0, .17 - .13 * li - .05 * dn * up - .02 * sl, 1.02, 1], roll: -st * .2 + li * .1, squash: 1, faceY: 0 };
  },
  dusk(w, t, s, p, m) {
    const [i, li, th, wo, dn, st, sl] = w, bob = .06 * S(t * 1.3) * (1 - st * .8 - sl * .7), A = [];
    A.push([.02 + bob - st * .28 - sl * .15, .27 * i + .2 * li + (.3 + .16 * S(p.think * 1.9)) * th + .3 * wo + .27 * dn + .5 * st + .08 * sl, -.2 + .28 * S(p.think * 1.9 + 1.4) * th - .32 * st + .2 * sl + .12 * wo * S(t * 3), 1.32 * i + (1.4 + .07 * S(t * 6)) * li + 1.32 * th + (1.42 + .03 * S(t * 7)) * wo + (1.34 + .1 * (m === 4 ? bump(s, .1, .9) : 0)) * dn + 1.12 * st + .98 * sl]);
    A.push([t * .9 + p.think * 2 + p.work * 6, .062 - .03 * sl - .02 * st, 0, 0]);
    for (let k = 0; k < 6; k++) {
      const x = (p.work * .42 + k / 6) % 1, a = k * 2.4 + x * 7.5, r = 1.72 * (1 - x) + .5 * x, go = m === 4 ? clamp((s - .1) / 1.1) : 1, b = k * 1.047 + .5, q = .65 + go * 1.05, orb = p.think * 1.8 + k * 2.0944;
      const eat = [K(a) * r, S(a) * r * .42 + .02 + bob, S(a) * r * .8, .075 * smooth((1 - x) * 5) * smooth(x * 6)], fly = [K(b) * q, .02 + S(b) * q * .85, .25, .085 * S(go * Math.PI)], ring = [K(orb) * 1.36, .12 + S(orb) * .4, S(orb) * 1.2, k < 3 ? .085 : 0];
      A.push(eat.map((v, n) => wo > .02 || dn > .02 || th > .02 ? (v * wo + fly[n] * dn + ring[n] * th) / (wo + dn + th) * (n === 3 ? wo + dn + th : 1) : 0));
    }
    return { A, F: [0, .17, .98, 1], roll: -st * .16 + li * .1, squash: 1 };
  },
  relay(w, t, s, p, m) {
    const [i, li, th, wo, dn, st, sl] = w, bob = .08 * S(t * 1.6) * (1 - st * .8 - sl * .7), f = S(t * 1.6 - .6) * .1;
    const wing = r => [-(.02 + f) * i - (.62 + .05 * S(t * 7)) * li - S(p.think * 3 + r * Math.PI) * .34 * th - S(p.work * 9) * .3 * wo - (.75 + .28 * S(t * 11)) * dn + (r ? .12 : 1.12 + .04 * S(t * 3)) * st + .22 * sl, .25 * i + .2 * li + .2 * th + .15 * wo + .2 * dn + .2 * st + 1.15 * sl, .25 * i + .1 * li + .3 * th + (.3 + .5 * K(p.work * 9)) * wo + .1 * st, 0];
    const ping = k => { const x = (p.work * .8 + k * .5) % 1; return [.14 + x * .75, .03 * wo * (1 - x) * smooth(x * 8), 0, 0]; };
    return { A: [[-.08 + bob - st * .22 - sl * .3, 0, 0, 0], wing(0), wing(1), [.05 * S(t * 2) + .1 * S(t * 9) * wo + st * .2, th * (.5 + .5 * S(p.think * 7)) + wo * .8 + dn * .6, 0, 0], ping(0), ping(1)],
      F: [0, .0, .82, 1], roll: li * .12 - st * .24 + .05 * S(p.work * 4.5) * wo, spin: m === 4 ? smooth((s - .1) / .8) * Math.PI * 2 * dn : 0, hop: m === 4 ? bump(s, 0, 1) * .22 : 0, squash: 1 };
  },
};

/* Main color, second color, [hue, saturation, lightness]. */
const LOOKS = { morph: [[264, .72, .71], [270, .8, .86]], trio: [[252, .86, .7], [280, .8, .76]], tumble: [[257, .74, .6], [262, .95, .83]], halo: [[255, .78, .69], [262, .8, .83]], dusk: [[262, .85, .62], [257, .9, .84]], relay: [[256, .8, .62], [254, .62, .87]] };
/* Tiny sizes: how far to zoom in, and the height to look at. */
const CROP = { morph: [1.2, -.14], trio: [1.1, -.14], tumble: [1.42, -.3], halo: [1.1, 0], dusk: [1.02, 0], relay: [.98, 0] };
const SOFT = { morph: 1.3, trio: 1.15, tumble: 1.1, halo: .35, dusk: .25, relay: .4 };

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
    const u = {}; for (const n of ['R', 'T', 'blink', 'eyeK', 'px', 'look', 'Z', 'B', 'Q', 'F', 'M', 'A', 'C1', 'C2']) u[n] = gl.getUniformLocation(p, n);
    return progs[id] = { p, u };
  }
  /** Shows a helper on a canvas. size: how it is used, so eyes stay readable when it is tiny. */
  function show(canvas, id, mood = 'idle') {
    const b = { canvas, id, mood: MOODS.indexOf(mood), w: MOODS.map(m => +(m === mood)), since: 9, t: Math.random() * 20, think: 0, work: 0, look: [0, 0], blink: 0, next: 2 + Math.random() * 3, sq: 0, sv: 0, seen: true, ctx: canvas.getContext('2d'),
      set(m) { const k = MOODS.indexOf(m); if (k === b.mood && m !== 'done') return; b.mood = k; b.since = 0; b.sv += SOFT[b.id] * -2.6; b.dirty = true; },
      be(i) { b.id = i; b.sv += SOFT[i] * -3; b.dirty = true; }, poke() { b.sv -= SOFT[b.id] * 7 + 1; b.next = 0; b.dirty = true; }, remove() { live.delete(b); see.unobserve(canvas); } };
    canvas._b = b; live.add(b); see.observe(canvas); return b;
  }
  const see = new IntersectionObserver(es => es.forEach(e => { if (e.target._b) e.target._b.seen = e.isIntersecting; }));
  function step(b, dt) {
    const e = opt.energy, d = dt * e; b.t += d; b.since += dt; b.think += d * b.w[2]; b.work += d * b.w[3];
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 9); let sum = 0; b.w.forEach((v, i) => { b.w[i] = v + (+(i === b.mood) - v) * k; if (b.w[i] < .001) b.w[i] = 0; sum += b.w[i]; }); b.w = b.w.map(v => v / sum);
    for (let i = 0; i < 4; i++) { b.sv += (-150 * b.sq - 9 * b.sv) * dt / 4; b.sq += b.sv * dt / 4; }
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
    const { p, u } = prog(b.id), w = b.w, P = POSE[b.id](w, b.t, b.since, b, b.mood), g = b.id, tiny = css <= 30 ? 1.5 : css <= 48 ? 1.28 : css <= 80 ? 1.1 : 1;
    const a = new Float32Array(32); P.A.forEach((v, i) => a.set(v, i * 4));
    gl.viewport(0, 0, n, n); gl.scissor(0, 0, n, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p);
    const hop = (P.hop || 0) + (b.mood === 4 && !P.hop && g !== 'tumble' && g !== 'relay' ? Math.max(bump(b.since, .02, .5) * .3, bump(b.since, .5, .4) * .16) : 0);
    gl.uniform2f(u.R, n, n); gl.uniform1f(u.T, b.t); gl.uniform1f(u.px, 3.12 / n / (css <= 48 ? CROP[g][0] : .96)); gl.uniform1f(u.eyeK, opt.eyes * tiny); gl.uniform1f(u.blink, b.blink > .5 ? (1 - b.blink) * 2 : b.blink * 2); gl.uniform2fv(u.look, b.look);
    gl.uniform4f(u.B, 0, hop, clamp((P.squash || 1) + b.sq, .55, 1.45), P.sag || 0);
    gl.uniform4f(u.Q, b.look[1] * .22, b.look[0] * -.42 + (P.yaw || 0) + (P.spin || 0), P.roll || 0, P.faceRoll || 0);
    gl.uniform4fv(u.F, P.F); gl.uniform4f(u.M, w[4], w[6], w[5], w[1]); gl.uniform4fv(u.A, a);
    const small = css <= 48, z = small ? CROP[g] : [g === 'relay' || g === 'dusk' ? .93 : 1, -.08]; gl.uniform3f(u.Z, z[0], z[1], small ? 0 : 1);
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
