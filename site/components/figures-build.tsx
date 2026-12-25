'use client';
import { useState } from 'react';
import { PLA, armHz, armStiffness, bend, brakeFall, breaks, chainLength, springLeft, fromScales, gripPush, holdTorque, inMesh, jamShare, jointGrip, leftSwing, liftedHeight, motorPush, preload, section, shaftForce, slipRatio, startAccel, tipAccel, wheelLoads, wrapAngle, yawTorque, G } from '@/lib/build-math';
import { MOTOR } from '@/lib/code-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

type P = [number, number];
const SOFT = '#a8a8a8', FILL = '#262626';
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const Floor = ({ y, w }: { y: number; w: number }) => <path d={`M8 ${y}H${w - 8}`} stroke="#4a4a4a" strokeWidth={1.6} />;
/** A sideways bar that fills up to a limit, with its words above it. */
const Bar = ({ x, y, w, share, color, name }: { x: number; y: number; w: number; share: number; color: string; name: string }) => <g><Label x={x} y={y - 8} anchor="start" size={16}>{name}</Label><rect x={x} y={y} width={w} height={20} rx={5} fill="#242424" /><rect x={x} y={y} width={Math.max(3, w * Math.min(1, share))} height={20} rx={5} fill={color} opacity={0.85} /></g>;

/** Braking with the lift up. */
export function BrakeTip() {
  const { ref, w, phone } = useWidth(), [z, setZ] = useState(400), [a, setA] = useState(5), h = liftedHeight(10, 0.15, 4, z / 1000), max = tipAccel(0.15, h), over = a > max;
  const k = phone ? 0.21 : 0.26, x = w / 2, y = 290, b = 150 * k * 1.6, cg = y - h * 1000 * k, lean = over ? Math.min(14, (a - max) * 4) : 0, top = y - 40 - z * k;
  return <Figure svg={ref} w={w} h={328} label="A robot braking with its lift raised. It tips forward about the front wheels when braking harder than g times b over h" controls={<><Slide name="Lift height" value={z} set={setZ} min={100} max={900} step={20} unit=" mm" /><Slide name="Braking" value={a} set={setA} min={0} max={9} step={0.1} unit=" m/s²" digits={1} /></>}
    note={<>The balance point is <b>{(h * 1000).toFixed(0)} mm</b> up, so wheels lift above <b>{max.toFixed(1)} m/s²</b>. {over ? <b>This braking tips it.</b> : 'This braking is safe.'} Example robot: 10 kg with its balance point 150 mm up, plus 4 kg on the lift, wheels 150 mm each side.</>}>
    <Floor y={y} w={w} />
    <g transform={`rotate(${lean} ${x + b} ${y})`}>
      <Box x={x - b - 6} y={y - 40} w={2 * b + 12} h={22} fill={FILL} />{[-b, b].map(o => <Circle key={o} x={x + o} y={y - 14} r={14} fill="#1f1f1f" />)}
      <Line p={[[x - 10, y - 40], [x - 10, top]]} width={5} rough={0.3} /><Box x={x - 8} y={top - 14} w={54} h={24} fill="#303030" /><Label x={x + 54} y={top + 4} anchor="start" size={16}>lift load</Label>
      <Circle x={x} y={cg} r={7} fill={AMBER} stroke={AMBER} /><Line p={[[x - b - 14, cg], [x - 9, cg]]} stroke={DIM} dash="4 5" rough={0.3} /><Label x={x - b - 18} y={cg + 5} anchor="end" size={16} color={AMBER}>{phone ? 'weight' : 'balance point'}</Label>
    </g>
    <Arrow a={[x - b - (phone ? 6 : 40), y - 210]} b={[x - b - (phone ? 6 : 40) + 12 + a * 7, y - 210]} stroke={BLUE} width={3} /><Label x={x - b - (phone ? 6 : 40)} y={y - 224} anchor="start" size={16} color={BLUE}>weight keeps going</Label>
    <Circle x={x + b} y={y} r={5} fill={over ? CORAL : GREEN} stroke={over ? CORAL : GREEN} /><Label x={x} y={y + 30} size={16} color={over ? CORAL : GREEN}>{over ? 'tipping over the front wheels' : 'all four wheels down'}</Label>
  </Figure>;
}

/** What extra mass costs. */
export function WeightCost() {
  const { ref, w, phone } = useWidth(), [m, setM] = useState(12), a = useAxes(6, 24, 0, 12, w, 310), push = motorPush(4, MOTOR.torque, 19.2, 0.048), mu = 1.1, acc = (kg: number) => startAccel(push / 2, mu, kg), now = acc(m), joules = m * 1.5 ** 2 / 2;
  return <Figure svg={ref} w={w} h={310} label="Starting acceleration against robot mass. It is flat while grip limits and falls once the motors limit" controls={<Slide name="Robot mass" value={m} set={setM} min={6} max={24} step={0.5} unit=" kg" digits={1} />}
    note={<>At {m} kg: <b>{now.toFixed(1)} m/s²</b>, and <b>{joules.toFixed(0)} J</b> of motion to make and then throw away each time it reaches 1.5 m/s. Example: grip 1.1, and the motors held to half their stall push, {(push / 2).toFixed(0)} N.</>}>
    <Axes a={a} xs={[6, 10, 14, 18, 22]} ys={[0, 4, 8, 12]} xl="robot mass (kg)" yl={phone ? 'm/s²' : 'starting acceleration (m/s²)'} />
    <Curve p={range(6, 24, 90).map(kg => [a.X(kg), a.Y(acc(kg))])} /><circle cx={a.X(m)} cy={a.Y(now)} r={7} fill={AMBER} />
    <Label x={a.X(6.3)} y={a.Y(mu * G) + 28} anchor="start" size={16} color={SOFT}>grip sets it</Label><Label x={a.R} y={a.Y(4)} anchor="end" size={16} color={SOFT}>motors set it</Label>
  </Figure>;
}

/** Which runs out first, motors or grip. */
export function SlipOrStall() {
  const { ref, w, phone } = useWidth(), [g, setG] = useState(19.2), [mu, setMu] = useState(1), a = useAxes(0, 40, 0, 400, w, 320), grip = gripPush(mu, 12), motors = motorPush(4, MOTOR.torque, g, 0.048), edge = slipRatio(mu, 12, 4, MOTOR.torque, 0.048), share = Math.min(1, grip / motors), amps = MOTOR.free + (MOTOR.stall - MOTOR.free) * share;
  return <Figure svg={ref} w={w} h={320} label="Push at the floor against gear ratio. The motor line climbs, the grip line is flat, and they cross" controls={<><Slide name="Gear ratio" value={g} set={setG} min={3} max={40} step={0.1} unit=":1" digits={1} /><Slide name="Grip" value={mu} set={setMu} min={0.4} max={1.4} step={0.05} digits={2} /></>}
    note={g > edge ? <><b>Wheels slip first.</b> Pushing a wall, each motor draws about {amps.toFixed(1)} A, {(share * 100).toFixed(0)}% of stall torque.</> : <><b>Motors stall first.</b> Pushing a wall, each draws {MOTOR.stall} A until something gives. The lines cross at {edge.toFixed(1)}:1.</>}>
    <Axes a={a} xs={[0, 10, 20, 30, 40]} ys={[0, 100, 200, 300, 400]} xl="gear ratio" yl={phone ? 'N' : 'push at the floor (N)'} />
    <Curve p={[[a.X(0), a.Y(grip)], [a.X(40), a.Y(grip)]]} color={GREEN} /><Curve p={range(0, Math.min(40, motorRatio(400)), 40).map(x => [a.X(x), a.Y(motorPush(4, MOTOR.torque, x, 0.048))])} />
    <Line p={[[a.X(g), a.B], [a.X(g), a.Y(Math.min(400, motors, grip))]]} stroke={AMBER} dash="5 6" rough={0.3} /><circle cx={a.X(g)} cy={a.Y(Math.min(400, motors, grip))} r={7} fill={AMBER} />
    <Label x={a.R} y={a.Y(grip) - 10} anchor="end" size={16} color={GREEN}>grip</Label><Label x={a.X(phone ? 27 : 24)} y={a.Y(motorPush(4, MOTOR.torque, 24, 0.048)) - 8} anchor="end" size={16} color={BLUE}>motors</Label>
  </Figure>;
}
const motorRatio = (push: number) => push * 0.048 / (4 * MOTOR.torque);

/** Weight on each wheel, seen from above. */
export function WheelLoads() {
  const { ref, w, phone } = useWidth(), [x, setX] = useState(40), [y, setY] = useState(0), loads = wheelLoads(12, 0.34, 0.34, x / 1000, y / 1000), k = phone ? 0.5 : 0.62, c = w / 2, m = 150, half = 170 * k;
  const at: P[] = [[c - half, m - half], [c + half, m - half], [c - half, m + half], [c + half, m + half]], g: P = [c - y * k, m - x * k];
  return <Figure svg={ref} w={w} h={300} label="A robot from above. Each wheel's circle grows with the weight on it" controls={<><Slide name="Balance point forward" value={x} set={setX} min={-100} max={100} step={5} unit=" mm" /><Slide name="Balance point left" value={y} set={setY} min={-100} max={100} step={5} unit=" mm" /></>}
    note={<>Strafing at 3 m/s², the pushes act through the middle and the weight resists at the balance point, so it tries to turn with <b>{yawTorque(12, 3, Math.abs(x) / 1000).toFixed(1)} N·m</b>. A 12 kg example, wheels 340 mm apart.</>}>
    <Box x={c - half + 14} y={m - half + 10} w={2 * half - 28} h={2 * half - 20} fill={FILL} />
    {at.map(([px, py], i) => <g key={i}><Circle x={px} y={py} r={8 + loads[i] * 0.55} stroke={BLUE} fill="#22303a" seed={i + 2} /><Label x={px + (i % 2 ? 36 : -36)} y={py + 6} anchor={i % 2 ? 'start' : 'end'} size={16} color={BLUE}>{loads[i].toFixed(0)} N</Label></g>)}
    <path d={`M${c - 7} ${m}h14M${c} ${m - 7}v14`} stroke={SOFT} strokeWidth={1.6} /><Circle x={g[0]} y={g[1]} r={8} stroke={AMBER} fill={AMBER} /><Label x={g[0] + 14} y={g[1] + 5} anchor="start" size={16} color={AMBER}>weight</Label>
    <Label x={c} y={16} size={16} color={SOFT}>front</Label>
  </Figure>;
}

/** A slide carriage pushed off its guide. */
export function SlideBind() {
  const { ref, w, phone } = useWidth(), [d, setD] = useState(30), [L, setL] = useState(80), mu = 0.2, share = jamShare(mu, d, L), jam = share >= 1, x = phone ? 76 : 200, k = phone ? 0.9 : 1.2, top = 130 - L * k / 2, bot = 130 + L * k / 2, px = x + d * k;
  return <Figure svg={ref} w={w} h={262} label="A carriage with two bearings on a rail, pushed by a force to one side. The offset presses the bearings sideways and makes friction" controls={<><Slide name="Push is off the rail by" value={d} set={setD} min={0} max={200} step={5} unit=" mm" /><Slide name="Bearings apart" value={L} set={setL} min={30} max={160} step={5} unit=" mm" /></>}
    note={jam ? <><b>Stuck.</b> Friction is as big as the push, so pushing harder changes nothing.</> : <>Friction eats <b>{(share * 100).toFixed(0)}%</b> of the push, with a friction number of 0.2, which is a guess.</>}>
    <Line p={[[x, 8], [x, 254]]} width={6} rough={0.3} stroke={DIM} /><Box x={x - 14} y={top} w={28} h={bot - top} fill="#303030" /><Line p={[[x + 14, 130], [px, 130]]} width={4} rough={0.3} />
    <Arrow a={[px, 138]} b={[px, 218]} stroke={jam ? CORAL : GREEN} width={3.4} /><Label x={px} y={238} size={16} color={jam ? CORAL : GREEN}>push</Label>
    <Arrow a={[x + 58, top]} b={[x + 16, top]} stroke={CORAL} /><Arrow a={[x - 58, bot]} b={[x - 16, bot]} stroke={CORAL} />
    <Label x={x + 66} y={top + 5} anchor="start" size={16} color={CORAL}>pressed</Label><Label x={x - 26} y={bot + 22} anchor="end" size={16} color={CORAL}>pressed</Label>
    {!phone && <Label x={w - 20} y={40} anchor="end" size={16} color={SOFT}>bearings far apart: less pressing</Label>}
  </Figure>;
}

/** Holding a lift, and what a spring takes away. */
export function LiftHold() {
  const { ref, w, phone } = useWidth(), [help, setH] = useState(0), [ratio, setR] = useState(19.2), t = holdTorque(3, 0.02, ratio, 1, help), share = Math.abs(t) / MOTOR.torque, up = help > 3 * G + 0.5, down = help < 3 * G - 0.5, v = brakeFall(t, MOTOR.torque, MOTOR.rpm, 0.02, ratio), x = phone ? 56 : 150, bx = phone ? 118 : 290, bw = w - bx - 16;
  return <Figure svg={ref} w={w} h={230} label="A lift load hanging from a spool, with a spring helping. Bars show the holding torque" controls={<><Slide name="Spring pull" value={help} set={setH} min={0} max={45} step={1} unit=" N" /><Slide name="Gear ratio" value={ratio} set={setR} min={5} max={60} step={0.1} unit=":1" digits={1} /></>}
    note={<>{down ? <>Power off with BRAKE, it sinks at about <b>{(v * 1000).toFixed(0)} mm/s</b> in this model, with no friction.</> : up ? <>The spring <b>beats the weight</b>. Power off, the lift rises.</> : <>Balanced: the motor holds <b>almost nothing</b>.</>} 3 kg on a 40 mm spool, one motor.</>}>
    <Circle x={x} y={46} r={22} fill={FILL} /><Line p={[[x + 22, 46], [x + 22, 140]]} /><Box x={x - 4} y={140} w={52} h={44} fill="#303030" /><Label x={x + 22} y={168} size={16}>3 kg</Label>
    <Arrow a={[x + 22, 188]} b={[x + 22, 218]} stroke={AMBER} width={3} />{help > 0 && <Arrow a={[x + 62, 162]} b={[x + 62, 162 - help * 2.4]} stroke={GREEN} width={3} />}{help > 0 && <Label x={x + 62} y={180} size={16} color={GREEN} anchor="start">spring</Label>}
    <Bar x={bx} y={70} w={bw} share={share * 2} color={share > 0.25 ? CORAL : BLUE} name={`holding: ${(share * 100).toFixed(0)}% of stall`} />
    <Line p={[[bx + bw / 2, 64], [bx + bw / 2, 100]]} stroke={AMBER} dash="4 4" rough={0.3} /><Label x={bx + bw / 2} y={118} size={15} color={AMBER}>25% of stall</Label>
  </Figure>;
}

/** An arm that keeps swinging after it stops. */
export function ArmBounce() {
  const { ref, w, phone } = useWidth(), [ramp, setT] = useState(0.2), [len, setL] = useState(300), L = len / 1000, hz = armHz(armStiffness(70e9, 0.025, 0.003, L), 0.2), acc = 4, left = leftSwing(acc, hz, ramp) * 1000, a = useAxes(0.05, 0.6, 0, 16, w, 300), pts = range(0.05, 0.6, 220).map(T => [a.X(T), a.Y(Math.min(16, leftSwing(acc, hz, T) * 1000))] as P);
  return <Figure svg={ref} w={w} h={300} label="How far an arm keeps swinging against how long it took to speed up. It dips to zero at whole numbers of bounces" controls={<><Slide name="Time to speed up" value={ramp} set={setT} min={0.05} max={0.6} step={0.005} unit=" s" digits={2} /><Slide name="Arm length" value={len} set={setL} min={200} max={400} step={10} unit=" mm" /></>}
    note={<>This arm bounces <b>{hz.toFixed(1)} times a second</b>. After the move its tip still swings <b>{left.toFixed(1)} mm</b> each way. Example: 200 g on a 25 by 3 mm aluminum bar, tip speeding up at 4 m/s², no damping.</>}>
    <Axes a={a} xs={[0.1, 0.2, 0.3, 0.4, 0.5, 0.6]} ys={[0, 4, 8, 12, 16]} xl="seconds spent speeding up" yl={phone ? 'mm' : 'left-over swing (mm)'} />
    <Curve p={pts} /><circle cx={a.X(ramp)} cy={a.Y(Math.min(16, left))} r={7} fill={AMBER} />
    {hz * 0.6 >= 1 && 1 / hz <= 0.6 && <><Line p={[[a.X(1 / hz), a.B], [a.X(1 / hz), a.T + 26]]} stroke={GREEN} dash="5 6" rough={0.3} /><Label x={a.X(1 / hz) + 8} y={a.T + 36} anchor="start" size={16} color={GREEN}>{phone ? '1 bounce' : 'exactly one bounce'}</Label></>}
  </Figure>;
}

const SHAPES = ['flat', 'edge', 'tube'] as const;
/** The same metal in three shapes. */
export function BeamShapes() {
  const { ref, w, phone } = useWidth(), [i, setI] = useState(0), [F, setF] = useState(20), s = section(SHAPES[i]), r = bend(F, 200, 70000, s), x0 = phone ? 24 : 70, len = w - x0 - (phone ? 110 : 210), drop = Math.min(80, r.drop * 8), y = 70, k = 3, ex = w - (phone ? 46 : 90);
  return <Figure svg={ref} w={w} h={244} label="A bar held at one end with a load at the other, drawn as a flat strip, a strip on edge and a square tube" controls={<><Pick label="Shape" of={['flat strip', 'on edge', 'square tube']} at={i} set={setI} /><Slide name="Load" value={F} set={setF} min={5} max={60} step={1} unit=" N" /></>}
    note={<>The end moves <b>{r.drop.toFixed(r.drop < 1 ? 2 : 1)} mm</b> and the worst stress is <b>{r.stress.toFixed(0)} MPa</b>. 200 mm of aluminum, about {s.area} mm² of metal in each shape. Small bends are drawn bigger.</>}>
    <Box x={x0 - 18} y={y - 40} w={20} h={80} fill="#303030" /><Line p={[[x0, y], [x0 + len, y]]} stroke={DIM} dash="6 7" /><Curve p={range(0, 1, 40).map(t => [x0 + t * len, y + drop * t * t * (3 - t) / 2] as P)} width={Math.max(4, s.tall / 2)} />
    <Arrow a={[x0 + len, y + drop - 52]} b={[x0 + len, y + drop - 12]} stroke={AMBER} /><Label x={x0 + len + 8} y={y + drop - 30} anchor="start" size={16} color={AMBER}>load</Label>
    {i === 2 ? <><Box x={ex - s.wide * k / 2} y={192 - s.tall * k / 2} w={s.wide * k} h={s.tall * k} fill="#22303a" stroke={BLUE} /><Box x={ex - 13.5 * k / 2} y={192 - 13.5 * k / 2} w={13.5 * k} h={13.5 * k} fill="#1f1f1f" stroke={BLUE} /></> : <Box x={ex - s.wide * k / 2} y={192 - s.tall * k / 2} w={s.wide * k} h={s.tall * k} fill="#22303a" stroke={BLUE} />}
    <Label x={ex - 56} y={198} anchor="end" size={16} color={SOFT}>cut end</Label>
  </Figure>;
}

/** Which way the layers run. */
export function PrintLayers() {
  const { ref, w, phone } = useWidth(), [up, setU] = useState(0), [F, setF] = useState(1000), mpa = up ? PLA.upright : PLA.flat, max = breaks(mpa, 40), broke = F >= max, c = phone ? w / 2 : 200, gap = broke ? 14 : 0;
  const layers = range(1, 9, 9).map(i => up ? <Line key={i} p={[[c - 30, 30 + i * 16], [c + 30, 30 + i * 16]]} stroke={DIM} rough={0.3} width={1.2} /> : <Line key={i} p={[[c - 30 + i * 6, 34], [c - 30 + i * 6, 186]]} stroke={DIM} rough={0.3} width={1.2} />);
  return <Figure svg={ref} w={w} h={phone ? 300 : 236} label="A printed strap pulled from both ends. Printed upright, the layers lie across the pull" controls={<><Pick label="How it was printed" of={['lying flat', 'standing up']} at={up} set={setU} /><Slide name="Pull" value={F} set={setF} min={200} max={2400} step={50} unit=" N" /></>}
    note={<>This strap, 10 by 4 mm, would hold up to about <b>{max.toFixed(0)} N</b>. The strengths are one study's best for one PLA, so treat them as hopeful.</>}>
    <Arrow a={[c, 30 - 2]} b={[c, 4]} stroke={AMBER} width={3} /><Arrow a={[c, 190]} b={[c, 218]} stroke={AMBER} width={3} />
    <g transform={`translate(0 ${-gap / 2})`}><Box x={c - 34} y={30} w={68} h={80} fill="#242424" stroke={broke ? CORAL : BLUE} /></g><g transform={`translate(0 ${gap / 2})`}><Box x={c - 34} y={110} w={68} h={80} fill="#242424" stroke={broke ? CORAL : BLUE} /></g>
    {!broke && layers}
    <Bar x={phone ? 20 : 380} y={phone ? 268 : 110} w={phone ? w - 40 : 260} share={F / max} color={broke ? CORAL : GREEN} name={broke ? 'broken' : `${(F / max * 100).toFixed(0)}% of breaking`} />
  </Figure>;
}

/** A bolted joint holds by squeeze. */
export function BoltJoint() {
  const { ref, w, phone } = useWidth(), [T, setT] = useState(2), [F, setF] = useState(300), clamp = preload(T, 0.2, 0.004), hold = jointGrip(0.3, 2, clamp), slips = F > hold, c = w / 2, half = phone ? 100 : 170, shift = slips ? 14 : 0;
  return <Figure svg={ref} w={w} h={236} label="Two plates held by two screws. The squeeze makes friction, and a sideways pull slides them when it is bigger" controls={<><Slide name="Screw torque" value={T} set={setT} min={0.2} max={3} step={0.1} unit=" N·m" digits={1} /><Slide name="Sideways pull" value={F} set={setF} min={0} max={2000} step={50} unit=" N" /></>}
    note={<>Each M4 screw squeezes with about <b>{clamp.toFixed(0)} N</b>, so the joint holds <b>{hold.toFixed(0)} N</b> by friction. The torque factor 0.2 and friction 0.3 are guesses, and real clamp force scatters widely. These are not torques to aim for: use your part maker&apos;s.</>}>
    <g transform={`translate(${-shift} 0)`}><Box x={c - half - 20} y={92} w={half + 80} h={30} fill="#303030" /></g><g transform={`translate(${shift} 0)`}><Box x={c - 60} y={122} w={half + 80} h={30} fill={FILL} /></g>
    {[-30, 34].map(o => <g key={o}><Line p={[[c + o, 74], [c + o, 170]]} width={8} rough={0.3} stroke={SOFT} /><Box x={c + o - 15} y={72} w={30} h={20} fill="#444" /><Box x={c + o - 15} y={152} w={30} h={20} fill="#444" /><Arrow a={[c + o, 40]} b={[c + o, 68]} stroke={GREEN} /><Arrow a={[c + o, 204]} b={[c + o, 176]} stroke={GREEN} /></g>)}
    <Arrow a={[c - half - 26, 107]} b={[Math.max(6, c - half - 70), 107]} stroke={AMBER} width={3} /><Arrow a={[c + half + 26, 137]} b={[Math.min(w - 6, c + half + 70), 137]} stroke={AMBER} width={3} />
    <Label x={c} y={24} size={16} color={GREEN}>squeeze</Label><Label x={c} y={228} size={16} color={slips ? CORAL : GREEN}>{slips ? 'slipping: the screws now take hits and work loose' : 'held by friction'}</Label>
  </Figure>;
}

/** The same torque on shafts of different sizes. */
export function HubForce() {
  const { ref, w, phone } = useWidth(), [mm, setD] = useState(6), [t, setT] = useState(2), F = shaftForce(t, mm), r = mm * 4.2, c = phone ? w / 2 : 190, y = 110;
  return <Figure svg={ref} w={w} h={phone ? 290 : 228} label="A shaft seen end on inside a hub. The force at its surface is the torque divided by the radius" controls={<><Slide name="Shaft across" value={mm} set={setD} min={5} max={12} step={0.5} unit=" mm" digits={1} /><Slide name="Torque" value={t} set={setT} min={0.2} max={4} step={0.1} unit=" N·m" digits={1} /></>}
    note={<>The joint between shaft and hub has to carry <b>{F.toFixed(0)} N</b> at the shaft&apos;s surface, the weight of about {(F / G).toFixed(0)} kg.</>}>
    <Circle x={c} y={y} r={74} fill="#242424" /><Circle x={c} y={y} r={r} fill="#303030" stroke={BLUE} /><Box x={c - 9} y={y - 76} w={18} h={Math.max(14, 76 - r)} fill="#555" />
    <Label x={c + 24} y={y - 82} anchor="start" size={16}>set screw</Label><Arrow a={[c, y - r]} b={[c + 14 + F / 14, y - r]} stroke={AMBER} width={3} />
    <Label x={c} y={y + 100} size={16} color={AMBER}>force at the surface</Label>
    <Bar x={phone ? 20 : 370} y={phone ? 262 : 104} w={phone ? w - 40 : 270} share={F / 1600} color={AMBER} name={`${F.toFixed(0)} N`} />
  </Figure>;
}

/** Teeth of the small pulley that carry the load. */
export function BeltWrap() {
  const { ref, w, phone } = useWidth(), [C, setC] = useState(90), [t, setT] = useState(16), d = t * 5 / Math.PI, D = 72 * 5 / Math.PI, angle = wrapAngle(D, d, C), mesh = inMesh(t, angle), few = mesh < 6;
  const k = phone ? Math.min(1.15, (w - 30) / 300) : 1.5, x1 = phone ? 15 + d * k / 2 : 130, x2 = x1 + C * k, y = 112, a = Math.asin((D - d) / 2 / C), pt = (x: number, r: number, s: number): P => [x - r * Math.sin(a), y + s * r * Math.cos(a)];
  return <Figure svg={ref} w={w} h={240} label="A belt around a small and a large pulley. Moving them closer covers fewer teeth on the small one" controls={<><Slide name="Shafts apart" value={C} set={setC} min={70} max={200} step={2} unit=" mm" /><Slide name="Small pulley teeth" value={t} set={setT} min={10} max={36} step={1} /></>}
    note={<>The belt wraps <b>{angle.toFixed(0)}°</b>, so <b>{mesh.toFixed(1)} teeth</b> are in mesh. {few ? <b>Under 6: it can jump or shear.</b> : 'Six or more.'} 5 mm pitch, 72 teeth on the big pulley.</>}>
    <Circle x={x1} y={y} r={d * k / 2} fill="#242424" stroke={few ? CORAL : GREEN} /><Circle x={x2} y={y} r={D * k / 2} fill="#242424" />
    <Line p={[pt(x1, d * k / 2, -1), pt(x2, D * k / 2, -1)]} stroke={BLUE} width={3} rough={0.3} /><Line p={[pt(x1, d * k / 2, 1), pt(x2, D * k / 2, 1)]} stroke={BLUE} width={3} rough={0.3} />
    <Label x={Math.max(4, x1 - 34)} y={y + d * k / 2 + 40} anchor="start" size={16} color={few ? CORAL : GREEN}>{mesh.toFixed(1)} teeth</Label>
  </Figure>;
}

/** Two scales under the front and back wheels. */
export function TwoScales() {
  const { ref, w, phone } = useWidth(), [front, setF] = useState(5), back = 12 - front, x = fromScales(340, front, back), a = phone ? 40 : 160, b = w - a, at = a + (b - a) * x / 340, y = 108;
  return <Figure svg={ref} w={w} h={220} label="A robot resting on two scales. The balance point sits nearer the scale that reads more" controls={<Slide name="Front scale" value={front} set={setF} min={1} max={11} step={0.5} unit=" kg" digits={1} />}
    note={<>The back scale reads {back.toFixed(1)} kg, so the balance point is <b>{x.toFixed(0)} mm</b> ahead of the back axle. A 12 kg example with axles 340 mm apart.</>}>
    <Box x={a - 24} y={60} w={b - a + 48} h={34} fill={FILL} />{[a, b].map((p, i) => <g key={i}><Circle x={p} y={y} r={18} fill="#1f1f1f" /><Box x={p - 34} y={128} w={68} h={30} fill="#303030" /><Label x={p} y={149} size={16} color={BLUE}>{(i ? front : back).toFixed(1)} kg</Label><Label x={p} y={180} size={15} color={SOFT}>{i ? 'front' : 'back'}</Label></g>)}
    <Circle x={at} y={52} r={9} stroke={AMBER} fill={AMBER} /><Arrow a={[at, 62]} b={[at, 118]} stroke={AMBER} /><Label x={at} y={30} size={16} color={AMBER}>balance point</Label>
    <Arrow a={[a, 202]} b={[at, 202]} stroke={DIM} /><Label x={(a + at) / 2} y={197} size={15}>x</Label>
  </Figure>;
}


/** How much of an arm's weight a spring takes away. */
export function SpringShare() {
  const { ref, w, phone } = useWidth(), [pct, setP] = useState(80), a = useAxes(0, 130, -2, 6, w, 310), empty = (p: number) => springLeft(1.2, 0, 0.4, p / 100), full = (p: number) => springLeft(1.2, 0.3, 0.4, p / 100), line = (f: (p: number) => number) => [[a.X(0), a.Y(f(0))], [a.X(130), a.Y(f(130))]] as P[];
  return <Figure svg={ref} w={w} h={310} label="Torque left for the motor against how much weight the spring cancels, empty and holding a game piece. Below zero the spring wins" controls={<Slide name="Weight cancelled" value={pct} set={setP} min={0} max={130} step={1} unit="%" />}
    note={<>Empty, the motor holds <b>{empty(pct).toFixed(1)} N·m</b>. With the piece, <b>{full(pct).toFixed(1)} N·m</b>. {empty(pct) < -0.05 ? <b>The spring lifts the empty arm.</b> : ''} Example: 1.2 kg arm, 0.3 kg piece, both 0.4 m out. The shaded band, where slack can flip it, is a drawing, not a number.</>}>
    <rect x={a.L} y={a.Y(0.5)} width={a.R - a.L} height={a.Y(-0.5) - a.Y(0.5)} fill={CORAL} opacity={0.13} /><Axes a={a} xs={[0, 25, 50, 75, 100, 125]} ys={[-2, 0, 2, 4, 6]} xl="weight cancelled (%)" yl={phone ? 'N·m' : 'torque left for the motor (N·m)'} />
    <Curve p={line(empty)} /><Curve p={line(full)} color={GREEN} /><circle cx={a.X(pct)} cy={a.Y(empty(pct))} r={7} fill={BLUE} /><circle cx={a.X(pct)} cy={a.Y(full(pct))} r={7} fill={GREEN} />
    <Label x={a.X(48)} y={a.Y(full(48)) - 12} anchor="start" size={16} color={GREEN}>holding a piece</Label><Label x={a.X(48)} y={a.Y(empty(48)) + 26} anchor="end" size={16} color={BLUE}>empty</Label><Label x={a.L + 8} y={a.Y(-1.2)} anchor="start" size={16} color={CORAL}>below zero: the spring wins</Label>
  </Figure>;
}

/** A drag chain following a slide. */
export function CableChain() {
  const { ref, w, phone } = useWidth(), [x, setX] = useState(150), R = 40, S = 600, L = chainLength(S, R), bendAt = (L - Math.PI * R + S / 2 + x) / 2, k = (w - (phone ? 56 : 120)) / (S + 60), X = (mm: number) => (phone ? 20 : 50) + mm * k, top = 60, low = top + (phone ? 56 : 80), r = (low - top) / 2;
  return <Figure svg={ref} w={w} h={low + 60} label="A cable chain with a fixed end in the middle of the travel and a moving end. The bend moves half as far as the slide" controls={<Slide name="Slide position" value={x} set={setX} min={0} max={600} step={10} unit=" mm" />}
    note={<>The slide is at {x} mm and the bend is at <b>{bendAt.toFixed(0)} mm</b>. Chain length stays <b>{L.toFixed(0)} mm</b> for {S} mm of travel and a {R} mm bend radius.</>}>
    <path d={`M${X(S / 2)} ${low}H${X(bendAt)}A${r} ${r} 0 0 0 ${X(bendAt)} ${top}H${X(x)}`} fill="none" stroke={BLUE} strokeWidth={9} strokeLinecap="round" strokeDasharray="10 3" />
    <Box x={X(x) - 18} y={top - 20} w={36} h={30} fill="#303030" /><Box x={X(S / 2) - 18} y={low - 8} w={36} h={30} fill={FILL} />
    <Label x={X(x)} y={top - 30} size={16}>moving end</Label><Label x={X(S / 2)} y={low + 44} size={16} color={SOFT}>fixed end</Label>
  </Figure>;
}
