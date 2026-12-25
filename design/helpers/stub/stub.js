/* Stub, the K Suite helper. One small shader, no library.
   Stub.show(canvas, 'idle') starts one. b.set('typing') changes what it does. Stub.opt holds its shape and color. */
const Stub = (() => {
const FRAG = `#version 300 es
precision highp float;
uniform vec2 R,look; uniform float T,blink,px,energy;
uniform vec3 Z;       // zoom, height it looks at, shadow
uniform vec4 Q;       // body: pitch, yaw, roll, squash
uniform vec4 D;       // body: half width, half height, corner, ear size
uniform vec4 E;       // ears: left tilt, right tilt, left height, right height
uniform vec4 M,M2;    // eyes: happy, closed, sad, wide | squint, tired, right eye bigger, mouth tongue
uniform vec4 O;       // mouth: smile, open, width, cheeks
uniform vec4 W;       // eyebrows: show, lift, tilt | chest light
uniform vec4 G;       // eye size, eye gap, prop kind, prop value
uniform vec3 C1,C2,C3,LED;
uniform vec4 A[24];   // 0 body, 1-3 left arm, 4-6 right arm, 7-9 left leg, 10-12 right leg, 13 prop, 14 prop turn, 16-23 bits
out vec4 o;
const vec3 INK=vec3(.012,.006,.03);
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.))-r;}
float cyl(vec3 p,float r,float h,float k){vec2 d=vec2(length(p.xy)-r,abs(p.z)-h)+k;return length(max(d,0.))+min(max(d.x,d.y),0.)-k;}
vec3 turn(vec3 p){p.xz*=rot(Q.y);p.yz*=rot(Q.x);p.xy*=rot(Q.z);return p;}
vec3 bodyq(vec3 p){vec3 q=turn(p-A[0].xyz);float s=Q.w;q.y=(q.y+D.y)/s-D.y;q.xz*=sqrt(s);return q;}
vec3 propq(vec3 p){vec3 q=turn(p-A[13].xyz);q.xy*=rot(A[14].z);q.yz*=rot(A[14].x);q.xz*=rot(A[14].y);return q/max(A[13].w,.01);}
void put(inout vec2 h,float d,float m){if(d<h.x)h=vec2(d,m);}
vec3 earq(vec3 q,float s){vec3 e=vec3(q.x*s-D.x*.64,q.y-D.y+.05,q.z);float a=s<0.?E.x:E.y;e.xy*=rot(-a);e.y/=(s<0.?E.z:E.w);return e;}
float prop(vec3 l){float k=G.z,d=9.;
  if(k<1.5){d=box(l,vec3(.42,.028,.24),.028);vec3 s=l-vec3(0,.02,.25);s.yz*=rot(-.3);d=min(d,box(s-vec3(0,.27,0),vec3(.42,.27,.024),.024));}
  else if(k<2.5)d=box(l,vec3(.36,.32,.32),.06);
  else if(k<3.5){vec2 t=vec2(length(l.xy)-.27,l.z);d=length(t)-.045;d=min(d,cap(l,vec3(.2,-.2,0),vec3(.44,-.44,0),.055));}
  else if(k<4.5){d=cyl(l,.36,.1,.05);d=min(d,box(l-vec3(sin(G.w)*.2,cos(G.w)*.2,.11),vec3(.035),.02));vec3 b=l;b.xy*=rot(-G.w);d=min(d,box(b-vec3(0,.18,.1),vec3(.035,.12,.03),.02));}
  else if(k<5.5){d=box(l,vec3(.23,.31,.13),.07);d=min(d,box(l-vec3(0,.34,0),vec3(.09,.05,.07),.025));}
  else if(k<6.5){float g=G.w;d=box(l-vec3(-.24-g,0,0),vec3(.17,.14,.13),.06);d=min(d,min(cap(l,vec3(-.1-g,.055,0),vec3(.03-g,.055,0),.026),cap(l,vec3(-.1-g,-.055,0),vec3(.03-g,-.055,0),.026)));
    d=min(d,box(l-vec3(.24+g,0,0),vec3(.2,.16,.15),.06));d=min(d,smin(cap(l,vec3(-.4-g,0,0),vec3(-.62-g,-.16,-.1),.04),cap(l,vec3(-.62-g,-.16,-.1),vec3(-.7-g,-.6,-.2),.04),.1));d=min(d,smin(cap(l,vec3(.42+g,0,0),vec3(.64+g,-.16,-.1),.04),cap(l,vec3(.64+g,-.16,-.1),vec3(.72+g,-.6,-.2),.04),.1));}
  else if(k<7.5){d=smin(length(l)-.22,length(l-vec3(.24,-.05,0))-.16,.12);d=smin(d,length(l-vec3(-.25,-.05,.02))-.17,.12);d=smin(d,box(l-vec3(0,-.13,0),vec3(.36,.07,.13),.07),.06);}
  else{for(int i=0;i<3;i++){float f=fract(G.w+float(i)/3.),s=.05+.13*f*(1.-smoothstep(.8,1.,f));vec3 z=(l-vec3(.5*f+.05*sin(f*9.),f*.85,0));z.xy*=rot(.2*sin(f*7.));z/=s;
    float a=min(min(cap(z,vec3(-.8,.9,0),vec3(.8,.9,0),.26),cap(z,vec3(.8,.9,0),vec3(-.8,-.9,0),.26)),cap(z,vec3(-.8,-.9,0),vec3(.8,-.9,0),.26));d=min(d,a*s);}}
  return d;}
vec2 map(vec3 p){
  vec3 q=bodyq(p);float d=box(q,vec3(D.xy,.42),D.z);
  for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec3 e=earq(q,s);d=smin(d,box(e-vec3(0,D.w*.5,0),vec3(.145,D.w*.5+.06,.12),min(D.z,.07)),.05);}
  d=smin(d,box(q-vec3(0,-D.y+.16,-.46),vec3(.1),.05),.04);
  vec2 h=vec2(d*.92,1);
  put(h,min(smin(cap(p,A[1].xyz,A[2].xyz,.085),cap(p,A[2].xyz,A[3].xyz,.085),.09),smin(cap(p,A[4].xyz,A[5].xyz,.085),cap(p,A[5].xyz,A[6].xyz,.085),.09)),1.5);
  put(h,min(box(turn(p-A[3].xyz),vec3(.15,.145,.14),min(D.z,.07)),box(turn(p-A[6].xyz),vec3(.15,.145,.14),min(D.z,.07))),2.);
  put(h,min(smin(cap(p,A[7].xyz,A[8].xyz,.11),cap(p,A[8].xyz,A[9].xyz+vec3(0,.14,0),.11),.1),smin(cap(p,A[10].xyz,A[11].xyz,.11),cap(p,A[11].xyz,A[12].xyz+vec3(0,.14,0),.11),.1)),1.5);
  for(int i=9;i<13;i+=3){vec3 f=p-A[i].xyz-vec3(0,.11,0);f.xz*=rot(Q.y);f.yz*=rot(A[i].w);put(h,box(f-vec3(0,0,.06),vec3(.18,.11,.23),min(D.z,.07)),3.);}
  if(A[13].w>.02){vec3 l=propq(p);float b=length(l)-1.5;put(h,(b>.3?b:prop(l))*A[13].w*.95,4.);}
  if(A[15].x>.5)for(int i=16;i<24;i++)if(A[i].w>.006){vec3 c=p-A[i].xyz;float b=length(c)-.2;if(b<h.x){float a=float(i)*2.+T*3.*A[15].y;c.xy*=rot(a);c.xz*=rot(a*.7);put(h,A[15].x>1.5?length(c*vec3(1.3,.75,1.3))*.75-A[i].w:box(c,vec3(A[i].w),A[i].w*.35),5.+float(i-16)*.1);}}
  return h;}
vec4 paint(vec3 p,float m){
  if(m>4.95){float i=floor((m-5.)*10.+.5);if(A[15].x>1.5)return vec4(C2*vec3(.55,.75,1.1),1.);float k=mod(i,4.);return vec4(k<.5?C2:k<1.5?vec3(.95,.55,.8):k<2.5?vec3(.95,.92,1.):C1*1.15,.8);}
  if(m>3.5){vec3 l=propq(p);float k=G.z;
    if(k<1.5)return vec4(mix(vec3(.12,.1,.18),C2,smoothstep(.075,.06,max(abs(l.x),abs(l.y-.29)))*step(.2,l.z)),1.);
    if(k<2.5){vec2 a=abs(l.z)>.31?l.xy:abs(l.x)>.35?l.zy:l.xz;float tape=smoothstep(.075,.065,abs(a.x));float ar=min(max(abs(a.x)-.045,abs(a.y+.05)-.14),max(abs(a.x)+a.y-.19,-a.y+.03));return vec4(mix(mix(vec3(.86,.8,1.)*.8,C2*.75,tape*0.),C1*.45,smoothstep(.012,-.012,ar)),.5);}
    if(k<3.5)return vec4(mix(C1*.35,vec3(.95,.92,1.)*.85,step(length(l.xy),.34)),1.3);
    if(k<4.5){vec3 b=l;b.xy*=rot(-G.w);float r=smoothstep(.012,0.,abs(length(l.xy)-.29)-.012);return vec4(mix(mix(vec3(.9,.86,1.)*.85,C1*.5,r),C1*.4,step(.115,l.z)),.8);}
    if(k<5.5){float in_=max(abs(l.x)-.155,abs(l.y)-.235),lv=-.235+.47*G.w;vec3 c=mix(vec3(.05,.04,.08),LED,step(l.y,lv));return vec4(l.y>.3?vec3(.5):mix(vec3(.9,.86,1.)*.85,c,smoothstep(.01,-.01,in_)*step(0.,l.z)),1.);}
    if(k<6.5)return vec4(abs(l.x)<.1+abs(G.w)&&abs(l.y)<.09&&l.x<.04?vec3(.75):l.x<0.?C2*.95:C1*.42,.9);
    if(k<7.5)return vec4(vec3(.62,.58,.74),.2);
    return vec4(C2,.5);}
  if(m>1.7)return vec4(C3,.8);
  vec3 q=bodyq(p);vec3 c=mix(C1*.86,C1*1.06,smoothstep(-D.y,D.y,q.y));
  if(m<1.2){for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec3 e=earq(q,s);float in_=max(abs(e.x)-.075,abs(e.y-D.w*.5-.02)-D.w*.5+.015);c=mix(c,vec3(.95,.5,.78)*.8,smoothstep(.015,-.015,in_)*step(.05,e.z)*step(D.y+.02,q.y));}
    if(W.w>.01){vec2 b=abs(q.xy-vec2(D.x-.17,-D.y+.16))-.035;float l=length(max(b,0.))-.025;c=mix(c,C1*.4,smoothstep(.02,.008,l)*step(0.,q.z)*W.w);c=mix(c,LED,smoothstep(.008,-.004,l)*step(0.,q.z)*W.w);}}
  return vec4(c,.75);}
float arc(vec2 q,float r,float w){return q.y>0.?abs(length(q)-r)-w:length(vec2(abs(q.x)-r,q.y))-w;}
float seg(vec2 p,vec2 a,vec2 b,float w){vec2 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.))-w;}
vec3 face(vec3 p,float mat,vec3 col){
  if(mat>1.2)return col;vec3 q=bodyq(p);if(q.z<.2||q.y>D.y)return col;q.y-=D.y*.12;float aa=px*.9;
  vec2 g=q.xy-look*vec2(.13,.09);float s=sign(g.x),ek=G.x*(1.+(s>0.?M2.z:0.));
  vec2 k=vec2(abs(g.x)-G.y,g.y)/ek;
  vec2 r=vec2(.094,.152)*(1.+.2*M.w);r.y=max(r.y*(1.-blink),.018);float open=(length(k/r)-1.)*min(r.x,r.y);
  open=max(open,k.y-mix(.2,-.015,M2.y));float d=open;
  d=mix(d,arc(k+vec2(0,.035),.1,.036),M.x);d=mix(d,arc(-k+vec2(0,.02),.095,.028),M.y);
  d=mix(d,max((length(k/vec2(.09,.13))-1.)*.09,dot(k,normalize(vec2(.6,1.)))-.05),M.z);
  d=mix(d,seg(vec2(k.x,abs(k.y)),vec2(-.07,0),vec2(.08,.085),.03),M2.x);
  col=mix(col,col*vec3(1.25,.68,.95),smoothstep(.09,.03,length(vec2(abs(q.x)-G.y-.17,q.y+.14)*vec2(.8,1.2)))*O.w);
  col=mix(col,INK,smoothstep(aa,-aa,d*ek));
  float gl=(1.-M.x)*(1.-M.y)*(1.-blink)*(1.-M.z)*(1.-M2.x)*(1.-smoothstep(.3,.5,M2.y));
  col=mix(col,vec3(1),smoothstep(aa,-aa,(length(vec2(g.x-s*G.y,g.y)/ek-vec2(-.028,.055))-.032)*ek)*gl);
  col=mix(col,vec3(1),smoothstep(aa,-aa,(length(vec2(g.x-s*G.y,g.y)/ek-vec2(.03,-.06))-.016)*ek)*gl*.8);
  if(W.x>.01){vec2 b=vec2(abs(g.x)-G.y,g.y-.24*G.x-W.y);b*=rot(-W.z);col=mix(col,INK,smoothstep(aa,-aa,seg(b,vec2(-.06,0),vec2(.06,0),.022))*W.x);}
  vec2 m=g-vec2(0,-.2);float w=.08*(1.+O.z),x=clamp(m.x,-w,w),ln=length(vec2(m.x-x,m.y-O.x*(x*x*9.-.03)))-.02;
  if(O.y>.01){vec2 e=m+vec2(0,.02);ln=min(ln,max(length(e/vec2(1.,1.15))-.105*O.y,(e.y-.035*O.x)*step(0.,O.x)));}
  col=mix(col,INK,smoothstep(aa,-aa,ln));
  if(O.y>.3)col=mix(col,vec3(.75,.16,.3),smoothstep(aa,-aa,max(ln+.012,length(m+vec2(0,.135))-.065)));
  if(M2.w>.02){vec2 t=(m-vec2(.045,-.045))/M2.w;col=mix(col,vec3(.8,.22,.38),smoothstep(aa,-aa,seg(t,vec2(0,.02),vec2(0,-.03),.036)*M2.w));}
  return col;}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-R)/R.y;
  vec3 ro=vec3(0,.9,7.),ta=vec3(0,Z.y,0),w=normalize(ta-ro),u=normalize(cross(w,vec3(0,1,0))),v=cross(u,w),rd=normalize((uv.x*u+uv.y*v)*1.4/Z.x+w*7.);
  float t=0.,near=1e3,mat=0.;bool hit=false;float b=dot(ro,rd),c=dot(ro,ro)-5.,disc=b*b-c;
  if(disc>0.){t=-b-sqrt(disc);float end=-b+sqrt(disc);for(int i=0;i<84;i++){vec2 h=map(ro+rd*t);near=min(near,h.x/t);if(h.x<.0012){hit=true;mat=h.y;break;}t+=h.x*.9;if(t>end)break;}}
  float edge=px*1.1/7.;vec3 col=vec3(0);float al=0.,tf=(-1.02-ro.y)/rd.y;vec3 f=ro+rd*tf;
  if(!hit&&Z.z>0.){float s=0.;if(length(f.xz)<2.2){for(int i=0;i<4;i++){float h=.06+float(i*i)*.13;s+=max(0.,h+.06-map(f+vec3(.1*h,h,0)).x)/(h+.06)*.27;}}
    al=min(s*.8,.42)*smoothstep(2.1,1.,length(f.xz))*smoothstep(1.,.62,max(abs(uv.x),-uv.y))*Z.z;}
  if(hit||near<edge){vec3 p=ro+rd*t;vec2 e=vec2(.0025,-.0025);
    vec3 n=normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);if(!hit)mat=map(p).y;
    vec3 L=normalize(vec3(-.5,.85,.6)),H=normalize(L-rd);
    float ao=0.;for(int i=1;i<4;i++){float h=float(i)*.12;ao+=(h-map(p+n*h).x)/h;}ao=clamp(1.-ao*.24,0.,1.);
    float sh=1.,s=.07;for(int i=0;i<12;i++){float h=map(p+L*s).x;sh=min(sh,9.*h/s);s+=clamp(h,.05,.2);if(sh<.01)break;}sh=clamp(sh,0.,1.);
    vec4 m=paint(p,mat);vec3 alb=m.rgb;float dif=clamp((dot(n,L)+.3)/1.3,0.,1.),sky=.5+.5*n.y,fr=pow(1.-max(dot(n,-rd),0.),3.),sp=max(dot(n,H),0.);
    col=alb*(.2+.12*sky)*ao+alb*dif*mix(.42,1.,sh)*.98+alb*vec3(1.1,.55,1.)*pow(1.-dif,2.)*.16*ao;
    col+=mix(alb,vec3(.8,.74,1.),.6*min(1.,dot(alb,vec3(6.))))*fr*(.15+.5*sky)*ao*.6;
    col+=vec3(.95,.92,1.)*(smoothstep(.972,.99,sp)*.2+pow(sp,18.)*.1)*m.a*mix(.3,1.,sh);
    col=face(p,mat,col);col=col/(1.+max(max(col.r,col.g),col.b)*.13);col=pow(max(col,0.),vec3(1./2.2));
    float cov=hit?1.:clamp(1.-near/edge,0.,1.);col*=cov;al=mix(al,1.,cov);}
  o=vec4(col,al);}`;

const S = Math.sin, K = Math.cos, PI = Math.PI, mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), fract = x => x - Math.floor(x);
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, bump = (t, at, len) => { const x = (t - at) / len; return x <= 0 || x >= 1 ? 0 : smooth(Math.min(x, 1 - x) * 4); };
const BASE = { width: .62, height: .5, corners: .16, ears: .24, arms: .62, eyes: 1, gap: .21, hue: 0, energy: 1, light: true, cheeks: true, follow: true };
const opt = { ...BASE };
const LOOKS = { Stub: {}, Soft: { corners: .34, ears: .2, width: .6, height: .52, arms: .56, eyes: 1.08 }, Bunny: { ears: .5, width: .54, height: .5, corners: .2, eyes: 1.05 }, Tall: { width: .46, height: .64, ears: .2, arms: .74, gap: .18 }, Wide: { width: .78, height: .42, ears: .18, gap: .25, corners: .14 } };

/* ---- What it can do. t: clock. s: seconds since it started. p: clock that only runs during this action.
   Hands (l, r) are measured from the body, feet (L, R) from the floor: [side, height, forward, tilt]. ---- */
const N = 8, none = () => Array.from({ length: N }, () => [0, 0, 0, 0]);
function rest() {
  const W = opt.width, H = opt.height, a = opt.arms;
  return { b: [0, -.7 + H, 0], q: [0, 0, 0], sq: [1], l: [-W - .19, -.04 - a * .76, .12], r: [W + .19, -.04 - a * .76, .12], L: [-W * .55, 0, 0, 0], R: [W * .55, 0, 0, 0], e: [-.06, .06, 1, 1], m: [0, 0, 0, 0], m2: [0, 0, 0, 0], o: [.9, 0, 0], w: [0, 0, 0], see: [0, 0, 0], prop: [0, 0, 0, 0], pt: [0, 0, 0], pv: [0] };
}
const pose = o => Object.assign(rest(), o);
const sit = (o = {}) => pose({ b: [0, -1 + opt.height + .05, -.1], L: [-opt.width * .6, .05, .5, -.95], R: [opt.width * .6, .05, .5, -.95], ...o });
const step = (a, len, up) => [[Math.max(0, S(a)) * up, K(a) * len, S(a) * .5], [Math.max(0, S(a + PI)) * up, K(a + PI) * len, S(a + PI) * .5]];
const W = () => opt.width, H = () => opt.height;
const ACT = {
  idle: { name: 'Idle', when: 'Nothing is happening', pose(t, s) {
    const c = t % 11, wave = bump(c, 1.2, 1.7), twitch = bump(c, 4.6, .3) + bump(c, 5.05, .3), bored = bump(c, 7, 2.2), sway = .028 * S(t * 1.1), o = pose({ b: [sway, -.7 + H() + .012 * S(t * 2.3), 0], q: [0, bored * .3, sway * -1.3 + .05 * wave], sq: [1 + .012 * S(t * 2.3)] });
    o.r = [mix(o.r[0], W() + .3 + .12 * S(t * 14), wave), mix(o.r[1], .42, wave), .16]; o.e = [-.06 - twitch * .35, .06 + wave * .12, 1, 1]; o.R[3] = -.5 * bored * Math.max(0, S(t * 7)); o.m = [wave * .9, 0, 0, 0]; o.o = [mix(.9, .3, bored), wave * .8, 0]; return o; } },
  listening: { name: 'Listening', when: 'You are typing a question', pose(t) { return pose({ b: [.08, -.7 + H() + .01 * S(t * 3), .08], q: [.05, .1, .14 + .02 * S(t * 2.5)], r: [W() + .13, .3, .3], l: [-W() - .13, -.22, .2], e: [.05, .1 + .06 * S(t * 7), 1.25, 1.35], m: [0, 0, 0, 1], o: [.3, .35, -.5], w: [1, .06, -.1] }); } },
  thinking: { name: 'Thinking', when: 'The agent has your question', pose(t, s, p) { const c = S(p * 9); return pose({ b: [-.03, -.7 + H() + .01 * S(p * 2), 0], q: [0, .12 * S(p * .8), -.07 + .03 * S(p * 1.3)], r: [W() + .02 + .03 * c, H() + .06 + .05 * c, .2], l: [-.1, -H() * .62, .56], e: [-.1 + .12 * S(p * 2.2), .22 + .08 * c, 1, .9], o: [-.15, 0, -.35], w: [1, .05 + .02 * S(p * 2), -.18], see: [.6 * S(p * 1.2), .8, 1], R: [W() * .55 + .05, 0, .03, -.4 * Math.max(0, S(p * 6))] }); },
    bits(t, s, p, y) { return none().map((_, i) => i < 3 ? [(i - 1) * .24 - .12, y + H() + opt.ears + .3 + .13 * Math.pow(Math.max(0, S(p * 4 - i * .8)), 1.5), .1, .062] : [0, 0, 0, 0]); } },
  typing: { name: 'Answering', when: 'The agent is writing back', prop: 1, pose(t, s, p) { const k = S(p * 27) > 0 ? 1 : 0, peek = bump(p % 5, 3, 1.1); return sit({ b: [0, -.93 + H() + .05 + .01 * S(p * 13), -.12], q: [.06 - .04 * peek, 0, .02 * S(p * 3)], l: [-.25, -H() * .5 + .09 * k, .62], r: [.25, -H() * .5 + .09 * (1 - k), .62], e: [-.05, .05, 1 + .12 * peek, 1 + .12 * peek], see: [.35 * S(p * 5) * (1 - peek), -.75 + .9 * peek, 1], o: [.8, 0, 0], prop: [0, -H() * 1.02, .7, .8], m: [0, 0, 0, peek] }); } },
  reading: { name: 'Reading logs', when: 'It looks through a run or a log', prop: 3, pose(t, s, p) { const x = S(p * 1.1), [a, b] = step(p * 7, .16, .16), y = p; return pose({ b: [.16 * x, -.76 + H() + .02 * Math.abs(S(y * 7)), .05], q: [.16, .28 * K(p * 1.1), .05 * S(y * 7)], r: [opt.gap + .36, -.18, .66], l: [-W() - .15, -.28, -.1], L: [-W() * .5 + .16 * x, a[0], a[1], a[2] * .6], R: [W() * .5 + .16 * x, b[0], b[1], b[2] * .6], m2: [0, .1, .42, 0], o: [.25, 0, -.4], w: [1, .1, 0], see: [.5 * K(p * 1.1), -.1, 1], prop: [opt.gap + .02, H() * .12, .66, .86], e: [-.12, .12, 1, 1] }); } },
  tuning: { name: 'Tuning', when: 'A constant is being changed', prop: 4, pose(t, s, p) { const a = 1.3 * S(p * 1.7) + .2 * S(p * 4.1), h = v => [S(v) * .32, K(v) * .32]; const l = h(a - PI / 2), r = h(a + PI / 2), y = -H() * .78; return pose({ b: [0, -.68 + H(), 0], q: [.04, 0, -.07 * S(p * 1.7)], l: [l[0], y + l[1], .62], r: [r[0], y + r[1], .62], L: [-W() * .7, 0, .02, 0], R: [W() * .7, 0, .02, 0], prop: [0, y, .66, .74], pv: [a], see: [.25 * S(p * 1.7), -.65, 1], o: [.35, 0, 0], m2: [0, .12, 0, 1], w: [1, -.02, .22], e: [-.12, .12, .95, .95] }); } },
  carrying: { name: 'Sending code', when: 'K Load sends new code', prop: 2, pose(t, s, p) { const c = p * 7.5, [a, b] = step(c, .24, .2), wob = S(c), y = H() + .5; return pose({ b: [0, -.71 + H() + .05 * Math.abs(S(c)), 0], q: [0, .55, .05 * wob], sq: [1 - .04 * Math.abs(K(c))], l: [-.4, H() + .22, .06], r: [.4, H() + .22, .06], L: [-W() * .5, a[0], a[1], a[2]], R: [W() * .5, b[0], b[1], b[2]], prop: [.03 * wob, y + .03 * Math.abs(K(c)), .04, 1], pt: [0, 0, -.05 * wob], o: [.6, 0, .1], e: [-.42, .42, .7, .7], see: [.3, .3, 1] }); } },
  connecting: { name: 'Connecting', when: 'Looking for the robot', prop: 6, pose(t, s, p) { const x = p * .42 % 1, g = x < .55 ? .13 + .07 * S(x * 40) * bump(x, .3, .25) + .03 * S(p * 3) : x < .64 ? mix(.13, 0, smooth((x - .55) / .08)) : x < .92 ? 0 : mix(0, .13, smooth((x - .92) / .08)), on = bump(x, .62, .32), y = -H() * .5; return pose({ b: [0, -.72 + H() + .02 * on, 0], q: [.03, 0, .03 * S(x * 40) * bump(x, .3, .25)], sq: [1 + .05 * on - .04 * bump(x, .3, .25)], l: [-.42 - g, y, .62], r: [.42 + g, y, .62], prop: [0, y, .66, .95], pv: [g], see: [0, -.7, 1 - on], m: [on, 0, 0, 0], m2: [bump(x, .32, .22), 0, 0, 0], o: [.6 + .4 * on, on * .8, 0], e: [-.1 - .12 * on, .1 + .12 * on, 1 + .15 * on, 1 + .15 * on] }); },
    bits(t, s, p, y) { const x = clamp((p * .42 % 1 - .62) / .2); return none().map((_, i) => { const a = i / N * PI * 2 + .3, r = .18 + .42 * x; return [K(a) * r, y - H() * .5 + S(a) * r, .8, .045 * S(x * PI)]; }); } },
  done: { name: 'Done', when: 'It worked', pose(t, s) { const n = s / .6, x = fract(n), hop = [.56, .36, .18][Math.floor(n)] || 0, up = hop * 4 * x * (1 - x), land = hop ? Math.pow(Math.abs(1 - 2 * x), 8) : 0, w = .09 * S(t * 12); return pose({ b: [0, -.7 + H() + up, 0], q: [0, 0, .06 * S(t * 6)], sq: [1 + (hop ? .1 * (1 - Math.abs(1 - 2 * x)) - .2 * land : .02 * S(t * 6))], l: [-W() - .24 + w, .46, .12], r: [W() + .24 + w, .46, .12], L: [-W() * .55 - up * .25, up * .9, 0, -up], R: [W() * .55 + up * .25, up * .9, 0, -up], e: [-.2 - .1 * S(t * 12), .2 + .1 * S(t * 12), 1.15, 1.15], m: [1, 0, 0, 0], o: [1, 1, .1] }); },
    bits(t, s) { return none().map((_, i) => { const a = (i + .5) / N * PI, d = s - .12, v = 1.5 + .5 * (i % 3); return d < 0 || d > 1.9 ? [0, 0, 0, 0] : [K(a) * v * .75 * (1 - Math.exp(-d * 2)) * 1.1, -.1 + S(a) * v * d * 1.5 - 1.45 * d * d, .2 - .5 * (i % 2), .062 * smooth((1.9 - d) * 3) * smooth(d * 8)]; }); } },
  stuck: { name: 'Stuck', when: 'It failed, or the robot is gone', prop: 7, rain: 1, pose(t, s) { return sit({ q: [.1, 0, .04 * S(t * .9)], l: [-W() - .2, -H() + .1, .2], r: [W() + .2, -H() + .1, .2], e: [-1.05, 1.05, .9, .9], m: [0, 0, 1, 0], o: [-1.4, 0, -.1], w: [1, .02, -.45], see: [0, -.4, .7], prop: [.05 * S(t * .8), H() + opt.ears + .42 + .02 * S(t * 1.7), .1, 1] }); },
    bits(t, s, p, y) { return none().map((_, i) => { const f = fract(t * 1.05 + i * .381), top = y + H() + opt.ears + .24, h = mix(top, -.96, f * f * .5 + f * .5); return i < 7 ? [-.33 + .11 * i, h, .46, .042 * smooth(f * 8) * smooth((1 - f) * 8)] : [0, 0, 0, 0]; }); } },
  battery: { name: 'Battery low', when: 'The robot battery is running down', prop: 5, pose(t, s, p) { const nod = Math.pow(Math.max(0, S(p * 1.5)), 6); return pose({ b: [0, -.75 + H() - .02 * nod, 0], q: [.06 + .16 * nod, 0, .05 * S(p * .75)], sq: [.96], l: [-.27, -H() * .84, .58], r: [.27, -H() * .84, .58], prop: [0, -H() * .82, .64, .8], pt: [0, 0, .06 * S(p)], pv: [.2 + .05 * S(p * 5)], m2: [0, .75 + .25 * nod, 0, 0], o: [-.5, .0, -.2], w: [1, -.01, -.3], see: [0, -.7, .8], e: [-.6, .6, .85, .85] }); } },
  asleep: { name: 'Asleep', when: 'The robot is off, or you are away', prop: 8, pose(t) { const br = S(t * 1.3); return pose({ b: [0, -1 + H() - .02 + .008 * br, 0], q: [.04, 0, 0], sq: [.93 + .035 * br], l: [-W() - .15, -H() + .13, .18], r: [W() + .15, -H() + .13, .18], L: [-W() * .55, 0, .16, 0], R: [W() * .55, 0, .16, 0], e: [-.75, .8 - .06 * br, .9, .9], m: [0, 1, 0, 0], o: [.1, .3 + .06 * br, -.6], prop: [W() * .7, H() + .16, .1, 1], pv: [t * .28] }); } },
  /* Not in the list of jobs: used while you move it, and when it walks along an edge. */
  walking: { pose(t, s, p, b) { const c = p * 9, [a, d] = step(c, .22, .18); return pose({ b: [0, -.71 + H() + .05 * Math.abs(S(c)), 0], q: [0, .8 * b.dir, .06 * S(c)], l: [-W() - .16, -.34, .26 * S(c)], r: [W() + .16, -.34, -.26 * S(c)], L: [-W() * .45, a[0], a[1], a[2]], R: [W() * .45, d[0], d[1], d[2]], e: [-.14 - .1 * S(c * 2), .14 + .1 * S(c * 2), 1, 1] }); } },
  held: { pose(t, s, p, b) { const k = S(t * 9) * .1; return pose({ b: [0, -.7 + H(), 0], q: [0, 0, 0], sq: [1.13], l: [-W() - .3, .3 + k, .1], r: [W() + .3, .3 - k, .1], L: [-W() * .5, -.16 + k * .8, .12, .5], R: [W() * .5, -.16 - k * .8, .12, .5], e: [-.05, .05, 1.25, 1.25], m: [0, 0, 0, 1], o: [.2, .8, -.3], w: [1, .08, -.15], hang: 1 }); } },
  dizzy: { pose(t, s) { return sit({ q: [.04, 0, .12 * S(t * 8) * Math.exp(-s * 1.2)], l: [-W() - .2, -H() + .12, .2], r: [W() + .06, H() + .02, .2], m2: [1, 0, 0, 0], o: [-.6, 0, .2], e: [-.3 - .2 * S(t * 9), .3 + .2 * S(t * 9), 1, 1] }); },
    bits(t, s, p, y) { return none().map((_, i) => { const a = t * 4 + i * PI / 2; return i < 4 ? [K(a) * .5, y + H() + opt.ears + .16 + .04 * S(a), S(a) * .4, .05] : [0, 0, 0, 0]; }); } },
};
const IDS = Object.keys(ACT), JOBS = IDS.filter(i => ACT[i].name), LIGHT = { done: [.25, .8, .5], stuck: [1, .28, .17], battery: [1, .5, .08], carrying: [1, .5, .08], connecting: [1, .5, .08] };

const turn2 = (x, y, a) => [x * K(a) - y * S(a), x * S(a) + y * K(a)];
function out(v, q) { let [x, y, z] = v;[x, y] = turn2(x, y, -q[2]);[y, z] = turn2(y, z, -q[0]);[x, z] = turn2(x, z, -q[1]); return [x, y, z]; }
function bend(a, c, len, dir) { const d = c.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1e-4; if (l > len * .995) c = a.map((v, i) => v + d[i] / l * len * .995); const m = Math.sqrt(Math.max(0, len * len - Math.min(l, len * .995) ** 2)) / 2; return [a.map((v, i) => (v + c[i]) / 2 + dir[i] * m), c]; }
const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.pow(l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)), 2.2); }; return [f(0), f(8), f(4)]; };

let gl, cv, ok = true, pr, U, mouse = null, last = 0, slow = 0, scale = 1; const MAX = 1000, live = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)');
(function start() {
  cv = document.createElement('canvas'); cv.width = cv.height = MAX; gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { ok = false; return; }
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }; pr = gl.createProgram(); const f = make(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(pr, make(gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(pr, f); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { ok = false; console.error(gl.getShaderInfoLog(f) || gl.getProgramInfoLog(pr)); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.SCISSOR_TEST); gl.useProgram(pr);
  U = Object.fromEntries('R look T blink px Z Q D E M M2 O W G C1 C2 C3 LED A'.split(' ').map(n => [n, gl.getUniformLocation(pr, n)]));
  addEventListener('pointermove', e => { mouse = [e.clientX, e.clientY]; }, { passive: true }); document.addEventListener('pointerleave', () => { mouse = null; });
})();
const see = new IntersectionObserver(es => es.forEach(e => { if (e.target._b) e.target._b.seen = e.isIntersecting; }));

function show(canvas, act = 'idle', o = {}) {
  const b = { canvas, act, w: Object.fromEntries(IDS.map(i => [i, +(i === act)])), p: Object.fromEntries(IDS.map(i => [i, 0])), since: 9, t: Math.random() * 11, look: [0, 0], blink: 0, next: 2, sq: 0, sv: 0, roll: 0, rv: 0, x: 0, y: 0, vx: 0, vy: 0, dir: 1, own: ACT[act].prop ? act : null, ps: 0, back: 'idle', high: 0, wait: 0, wince: 0, seen: true, zoom: o.zoom, shadow: o.shadow ?? true, ctx: canvas.getContext('2d'),
    set(a, dir) { if (dir) b.dir = dir; if (a === b.act && a !== 'done') return; if (!b.w[a]) b.p[a] = 0; b.act = a; b.since = 0; b.sv -= 1.4; b.dirty = true; },
    poke() { b.sv -= 7; b.rv += (Math.random() - .5) * 9; b.wince = .55; b.dirty = true; },
    grab() { b.back = b.act === 'held' || b.act === 'dizzy' ? b.back : b.act; b.set('held'); b.hold = true; }, move(dx, dy) { b.x = clamp(b.x + dx, -.75, .75); b.y = clamp(b.y + dy, 0, .8); b.rv += dx * 26; },
    drop() { b.hold = false; b.vy = 0; b.high = b.y; }, remove() { live.delete(b); see.unobserve(canvas); } };
  canvas._b = b; live.add(b); see.observe(canvas); return b;
}
function step_(b, dt) {
  const d = dt * opt.energy; b.t += d; b.since += dt; let sum = 0; const k = calm.matches ? 1 : 1 - Math.exp(-dt * 10);
  for (const i of IDS) { b.w[i] += (+(i === b.act) - b.w[i]) * k; if (b.w[i] < .001) b.w[i] = 0; if (b.w[i]) b.p[i] += d; sum += b.w[i]; } for (const i of IDS) b.w[i] /= sum;
  const want = ACT[b.act].prop ? b.act : null; if (b.own !== want) { b.ps = Math.max(0, b.ps - dt * 7); if (!b.ps || calm.matches) b.own = want; } else if (want) b.ps = calm.matches ? 1 : Math.min(1, b.ps + dt * 4);
  for (let i = 0; i < 4; i++) { const h = dt / 4; b.sv += (-170 * b.sq - 11 * b.sv) * h; b.sq += b.sv * h; b.rv += (-90 * b.roll - 5 * b.rv) * h; b.roll += b.rv * h;
    if (!b.hold && b.act === 'held') { b.vy -= 9 * h; b.y += b.vy * h; b.x *= 1 - 3 * h; if (b.y <= 0) { b.y = 0; b.sv -= 4 + b.high * 9; b.set(b.high > .35 ? 'dizzy' : b.back); b.wait = b.high > .35 ? 1.9 : 0; } } else if (!b.hold) b.x *= 1 - 4 * h; }
  if (b.wait > 0 && (b.wait -= dt) <= 0) b.set(b.back); b.wince = Math.max(0, b.wince - dt);
  b.next -= dt; if (b.next < 0) { b.blink = 1; b.next = Math.random() < .2 ? .22 : 2 + Math.random() * 4; } b.blink = Math.max(0, b.blink - dt * 7);
  let to = [.4 * S(b.t * .5) * (S(b.t * .23) > .2 ? 1 : 0), .1 * S(b.t * .37)];
  if (opt.follow && mouse) { const r = b.canvas.getBoundingClientRect(), x = mouse[0] - r.left - r.width / 2, y = mouse[1] - r.top - r.height / 2, l = Math.hypot(x, y) || 1, n = Math.min(1, l / (r.width * .6 + 60)); to = [x / l * n, -y / l * n]; }
  b.to = to; const q = 1 - Math.exp(-dt * 8); b.look[0] += (to[0] - b.look[0]) * q; b.look[1] += (to[1] - b.look[1]) * q;
}
function draw(b) {
  const dpr = Math.min(devicePixelRatio || 1, 2), css = b.canvas.clientWidth; if (!css || !ok) return;
  const px = Math.round(css * dpr), over = css <= 48 ? 3 : css <= 130 ? 1.5 : 1, n = Math.min(MAX, Math.round(px * over * (css > 240 ? scale : 1))); if (b.canvas.width !== px || b.canvas.height !== px) b.canvas.width = b.canvas.height = px;
  const P = rest(), keys = Object.keys(P); keys.forEach(k => P[k] = P[k].map(() => 0)); let bits = null, bw = 0, rain = 0;
  for (const i of IDS) if (b.w[i]) { const v = ACT[i].pose(b.t, b.since, b.p[i], b); keys.forEach(k => v[k].forEach((x, e) => P[k][e] += x * b.w[i])); if (ACT[i].bits && b.w[i] > bw) { bits = ACT[i].bits; bw = b.w[i]; rain = ACT[i].rain; bits.p = b.p[i]; } }
  const look = [0, 1].map(i => mix(b.look[i], P.see[i], clamp(P.see[2]))), q = [P.q[0] - look[1] * .1, P.q[1] + look[0] * -.3 * (1 - clamp(P.see[2]) * .6), P.q[2] + b.roll], lift = b.y, B = [P.b[0] + b.x, P.b[1] + lift, P.b[2]];
  const at = v => out(v, q).map((x, i) => x + B[i]), A = new Float32Array(96); let e = 0; const push = (v, w = 0) => { A.set([v[0], v[1], v[2], w], e * 4); e++; };
  push(B); for (const [s, h] of [[-1, P.l], [1, P.r]]) { const a = at([s * (opt.width - .02), -.04, 0]), [el, c] = bend(a, at(h), opt.arms, [s * .8, h[1] > 0 ? .5 : -.45, -.25]); push(a); push(el); push(c); }
  for (const [s, f] of [[-1, P.L], [1, P.R]]) { const a = at([s * opt.width * .55, -opt.height + .1, 0]), [x, z] = turn2(f[0], f[2], P.q[1]), hang = b.act === 'held' ? 1 : 0, foot = [x + b.x + hang * b.roll * .5, -1 + f[1] + lift, z], [kn, c] = bend(a, [foot[0], foot[1] + .14, foot[2]], .52, [s * .3, .1, .9]); push(a); push(kn); push([c[0], c[1] - .14, c[2]], f[3]); }
  const own = b.own && ACT[b.own], V = own ? own.pose(b.t, b.since, b.p[b.own], b) : null, ps = own ? smooth(b.ps) : 0; if (V) { push(at(V.prop), V.prop[3] * ps); push(V.pt); } else { push([0, 0, 0]); push([0, 0, 0]); }
  push([bits ? (rain ? 2 : 1) : 0, rain ? 0 : 1, 0]); if (bits) bits(b.t, b.since, bits.p, B[1]).forEach(v => push([v[0] + b.x, v[1], v[2]], v[3] * smooth(bw * 1.6 - .6)));
  const small = css <= 48, z = b.zoom || (small ? 1.22 : 1), cy = small ? -.24 : -.04, wince = smooth(b.wince * 5), hue = opt.hue, sq = clamp((P.sq[0] || 1) + b.sq, .6, 1.4), ek = opt.eyes * (css <= 30 ? 1.32 : small ? 1.18 : 1);
  gl.viewport(0, 0, n, n); gl.scissor(0, 0, n, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.R, n, n); gl.uniform2fv(U.look, look); gl.uniform1f(U.T, b.t); gl.uniform1f(U.px, 2.8 / n / z); gl.uniform1f(U.blink, b.blink > .5 ? (1 - b.blink) * 2 : b.blink * 2); gl.uniform3f(U.Z, z, cy, small || !b.shadow ? 0 : 1);
  gl.uniform4f(U.Q, ...q, sq); gl.uniform4f(U.D, opt.width, opt.height, opt.corners, opt.ears); gl.uniform4f(U.E, P.e[0] - b.sv * .03, P.e[1] + b.sv * .03, P.e[2], P.e[3]);
  const calmFace = 1 - wince; gl.uniform4f(U.M, ...P.m.map(v => v * calmFace)); gl.uniform4f(U.M2, Math.max(P.m2[0], wince), P.m2[1], P.m2[2], P.m2[3]); gl.uniform4f(U.O, P.o[0], Math.max(P.o[1], 0), P.o[2], opt.cheeks ? .8 : 0); gl.uniform4f(U.W, small ? 0 : P.w[0] * calmFace, P.w[1], P.w[2], opt.light && css > 60 ? 1 : 0);
  const c2 = hsl(264 + hue, .9, .86), led = LIGHT[b.act] || c2; gl.uniform4f(U.G, ek, opt.gap, own ? own.prop : 0, V ? V.pv[0] : 0); gl.uniform3fv(U.C1, hsl(258 + hue, .8, .7)); gl.uniform3fv(U.C2, c2); gl.uniform3fv(U.C3, hsl(254 + hue, .62, .52)); gl.uniform3fv(U.LED, led); gl.uniform4fv(U.A, A);
  gl.drawArrays(gl.TRIANGLES, 0, 3); const c = b.ctx; c.clearRect(0, 0, px, px); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, MAX - n, n, n, 0, 0, px, px);
}
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  if (!document.hidden) { slow = slow * .95 + dt * .05; if (slow > .026 && scale > .65) { scale -= .1; slow = .016; }
    for (const b of live) if (b.seen && b.canvas.isConnected) { if (!calm.matches || b.hold) { step_(b, dt); draw(b); } else if (b.dirty) { b.since = 1; b.blink = b.sq = b.sv = b.roll = b.rv = 0; for (let i = 0; i < 3; i++) step_(b, 1e-3); draw(b); b.dirty = false; } } }
  requestAnimationFrame(frame);
}
return { show, opt, BASE, LOOKS, ACT, JOBS, IDS, get ok() { return ok; }, run() { if (ok) requestAnimationFrame(frame); }, step: step_, draw, live, wake() { live.forEach(b => b.dirty = true); } };
})();
