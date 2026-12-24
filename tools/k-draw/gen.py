import math
import json
V,VF,G,R,INK='#5f4bb0','#e4dcff','#f1f3f5','#c92a2a','#1e1e1e'
def T(id,x,y,s,z=20,c=INK,**k): return dict(type='text',id=id,x=x,y=y,text=s,fontSize=z,strokeColor=c,**k)
def B(id,x,y,w,h,s,f=G,z=20,t='rectangle',**k): return dict(type=t,id=id,x=x,y=y,width=w,height=h,backgroundColor=f,label=dict(text=s,fontSize=z),**k)
def A(id,a,b,**k): return dict(type='arrow',id=id,**{'from':a},to=b,**k)
def save(n,**k): json.dump(k,open(f'examples/{n}.json','w'),indent=1,ensure_ascii=False)
save('flywheel',message='kS and kV predict most of the motor power from the target speed. kP only corrects what is left, using the measured speed.',
 sources={'0.97':dict(file='sources/flywheel-run.md',find='0.968',note='rounded'),'0.10':dict(file='sources/flywheel-run.md',find='0.095',note='rounded')},
 elements=[T('h',40,20,'What sets the motor power for a flywheel?',32),
 B('target',40,210,150,80,'Target\nspeed'),
 B('ff',290,100,290,150,'',VF),T('fft',395,112,'Predict',24,on=['ff']),dict(type='math',id='m1',on=['ff'],x=435,y=155,center=True,tex='k_S + k_V\\,\\omega_{\\text{target}}',size=24),T('ffn',342,212,'does most of the work',18,on=['ff']),
 B('fb',290,300,290,150,''),T('fbt',392,312,'Correct',24,on=['fb']),dict(type='math',id='m2',on=['fb'],x=435,y=355,center=True,tex='k_P\\,(\\omega_{\\text{target}}-\\omega)',size=24),T('fbn',328,412,'small if Predict is good',18,on=['fb']),
 B('sum',680,208,84,84,'+',t='ellipse',z=32),B('wheel',890,190,150,120,'Flywheel',G,22,t='ellipse'),
 A('a1','target','ff',sides=['right','left'],via=[[240,250],[240,175]]),A('a2','target','fb',sides=['right','left'],via=[[240,250],[240,375]]),
 A('a3','ff','sum',sides=['right','left'],via=[[630,175],[630,250]]),A('a4','fb','sum',sides=['right','bottom'],via=[[722,375]]),
 A('a5','sum','wheel'),T('pow',786,184,'motor\npower',18),A('a6','wheel','fb',sides=['bottom','bottom'],via=[[965,500],[435,500]]),
 T('meas',620,508,'measured speed, ω',20),
 T('k1',40,560,'kS: power to beat friction        kV: extra power per unit of speed',20),
 T('k2',40,594,'kP: push per unit of error        ω: motor speed',20),
 T('res',40,650,'On our robot, measuring kS and kV cut the error at 15 RPS from 0.97 to 0.10 RPS.',20,V)])
arc=[[178+260*math.cos(t),150+260*math.sin(t)] for t in [i*.3038/8 for i in range(9)]]
save('drift',message='A small heading error turns into a big sideways miss that grows with distance, so fix heading before tuning anything else.',
 sources={'2.5':dict(file='sources/drift.md',find='2.5° over 3 m'),'130':dict(file='sources/drift.md',find='130 mm',calc='3000*tan(2.5*deg)')},
 elements=[T('h',40,20,'A tiny heading error becomes a big miss',32),
 B('start',60,110,110,80,'Start'),B('think',760,110,200,80,'Where the\nrobot thinks it is'),B('real',760,290,200,80,'Where it\nreally is',VF),
 A('p1','start','think',sides=['right','left'],strokeStyle='dashed'),A('p2','start','real',sides=['right','left'],strokeColor=V),
 T('d1',420,112,'3 m drive',20),
 dict(type='arrow',id='arc',points=arc,free=True,endArrowhead=None,over=['p1','p2'],strokeColor=V),T('ang',462,166,'2.5° heading error\n(drawn bigger)',20,V),
 dict(type='arrow',id='dim',points=[[990,152],[990,328]],free=True,startArrowhead='arrow',strokeColor=R),T('dt',1006,212,'130 mm\noff',22,R),
 T('n',60,310,'Heading is the way the robot faces.',20),T('n2',60,420,'Drive twice as far, miss by twice as much. Fix heading before other tuning.',24)])
xs=[40,230,420,610,800]
save('system',message='The robot is described once, in robot.json. Tools read it, K Tune writes measured numbers back, and run logs feed the simulator and dashboard.',
 elements=[T('h',40,20,'Describe the robot once, then share it',32),
 B('site',40,90,920,70,'One website links to them all',G,22),
 *[B(i,x,250,160,90,s) for i,x,s in zip(['tools','autos','tune','sim','dash'],xs,['K Tools\nCAD parts','K Autos\nplan autos','K Tune\ntune motors','K Sim\ntest runs','K Dashboard\nfind faults'])],
 B('robot',40,460,660,100,'robot.json\nsize, which way is forward, motors, tuned numbers',VF,22),B('logs',730,460,230,100,'Run logs\nsaved by the robot',VF,22),
 *[dict(type='arrow',id='s%d'%x,points=[[x+80,244],[x+80,168]],free=True,endArrowhead=None,strokeStyle='dotted') for x in xs],
 *[dict(type='arrow',id='r%d'%x,points=[[x,452],[x,348]],free=True) for x in(120,310,460,650,745,880)],
 dict(type='arrow',id='w',points=[[540,348],[540,452]],free=True,strokeColor=V),
 *[T('t%d'%x,x+10,390,'reads',18) for x in(120,310,650,880)],T('t745',755,408,'reads',18),T('t460',400,390,'reads',18),T('l4',550,378,'writes\nback',18,V)])
save('pid',message='A PID controller compares target and measured speed, turns the error into power three ways, and adds them up.',
 elements=[B('t',20,130,120,70,'Target'),B('c',200,125,80,80,'-',t='ellipse',z=30),
 B('p',360,20,210,70,'P: error now'),B('i',360,130,210,70,'I: error so far'),B('d',360,240,210,70,'D: error change'),
 B('s',650,125,80,80,'+',t='ellipse',z=28),B('m',810,130,120,70,'Motor',VF),
 A('a','t','c'),A('b1','c','p',sides=['right','left'],via=[[320,165],[320,55]]),A('b2','c','i'),A('b3','c','d',sides=['right','left'],via=[[320,165],[320,275]]),
 A('e1','p','s',sides=['right','top'],via=[[690,55]]),A('e2','i','s'),A('e3','d','s',sides=['right','bottom'],via=[[690,275]]),A('f','s','m'),
 A('g','m','c',sides=['bottom','bottom'],via=[[870,360],[240,360]],strokeColor=V),T('ms',500,368,'measured speed',20,V)])
save('broken',elements=[B('a',0,0,120,50,'This label is far too long for its box'),B('b',100,20,120,60,'Overlaps'),B('c',400,0,120,60,'Middle'),B('d',700,0,120,60,'End'),A('x','b','d',sides=['right','left']),T('t',420,20,'on top of a box',14,'#bbbbbb',fontFamily=6),dict(type='arrow',id='y',points=[[0,200],[100,200]]),T('n',0,300,'97.3% faster',8)])
