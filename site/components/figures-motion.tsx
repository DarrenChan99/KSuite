'use client';
import { useMemo, useState } from 'react';
import { SLIDE, armTorque, blend, cascade, continuous, dragK, flight, gains, hold, lagLow, lagMedian, lead, lowPass, mecanum, mecanumBack, median, module, readings, sCurve, score, shots, table, trapezoid } from '@/lib/motion-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Path, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';
import { useRun } from './figures-drive';

type P = [number, number];
const GREY = '#a8a8a8', FILL = '#262626';
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const polar = (x: number, y: number, r: number, deg: number): P => [x + r * Math.cos(deg * Math.PI / 180), y - r * Math.sin(deg * Math.PI / 180)];
const arcOf = (x: number, y: number, r: number, a: number, b: number) => range(a, b, 40).map(d => polar(x, y, r, d));
/** Names for the lines, above the chart so they never sit on a curve. */
type Key = [text: string, color: string, dash?: string];
function keys(of: Key[], w: number) { let x = 4, y = 18; return of.map(([t, c, d]) => { const long = 32 + t.length * 8.1; if (x > 4 && x + long > w) { x = 4; y += 24; } const at = { x, y, t, c, d }; x += long + 16; return at; }); }
const Keys = ({ at }: { at: ReturnType<typeof keys> }) => <>{at.map(k => <g key={k.t}><path d={`M${k.x} ${k.y - 5}h20`} stroke={k.c} strokeWidth={2.8} strokeLinecap="round" strokeDasharray={k.d} /><Label x={k.x + 27} y={k.y} size={16} anchor="start" color={k.c === DIM ? GREY : k.c}>{k.t}</Label></g>)}</>;
const tall = (k: ReturnType<typeof keys>) => k[k.length - 1].y + 8;
/** A robot from above. Front points along deg, 0 is up the page, counterclockwise. */
const Bot = ({ x, y, deg = 0, s = 24, c = INK }: { x: number; y: number; deg?: number; s?: number; c?: string }) => <g transform={`translate(${x} ${y}) rotate(${-deg})`}><Box x={-s} y={-s} w={2 * s} h={2 * s} fill={FILL} stroke={c} /><Line p={[[-8, 2 - s * 0.35], [0, -s * 0.35 - 7], [8, 2 - s * 0.35]]} stroke={c} /></g>;

// ---- control ----
export function FeedforwardParts() {
  const { ref, w } = useWidth(), k = keys([['kS: friction', AMBER], ['kV × speed', BLUE], ['kA × acceleration', GREEN], ['all three', INK]], w), y0 = tall(k), a = useAxes(0, 1.8, -0.2, 1, w, 300, 0, y0), g = gains(12, 19.2, 0.048, 4), p = trapezoid(1.5, 1.1, 4);
  const T = range(0.001, p.T - 0.001, 200), line = (f: (q: { v: number; a: number }) => number) => T.map(t => [a.X(t), a.Y(f(p.at(t)))] as P);
  return <Figure svg={ref} w={w} h={y0 + 300} label="Power during a move, split into the kS, kV and kA parts" note={<>A worked example, not a real robot: 12 kg, four 19.2:1 motors, 96 mm wheels, speeding up at 4 m/s² to 1.1 m/s. kV and kA come from the sums on this page. kS is made up.</>}>
    <Keys at={k} /><Axes a={a} xs={[0, 0.5, 1, 1.5]} ys={[0, 0.5, 1]} xl="seconds" yl="power" /><path d={`M${a.L} ${a.Y(0)}H${a.R}`} stroke="#4a4a4a" />
    <Curve p={line(() => 0.05)} color={AMBER} /><Curve p={line(q => g.kV * q.v)} /><Curve p={line(q => g.kA * q.a)} color={GREEN} /><Curve p={line(q => 0.05 + g.kV * q.v + g.kA * q.a)} color={INK} width={2} />
  </Figure>;
}

export function TunePosition() {
  const { ref, w } = useWidth(), [kP, setP] = useState(2), [kD, setD] = useState(0), T = 0.6, a = useAxes(0, 2, 0, 0.8, w, 310), p = useMemo(() => hold({ kP, kD, target: T, seconds: 6 }), [kP, kD]), s = score(p, T);
  return <Figure svg={ref} w={w} h={310} label="Position of a slide over time, with sliders for kP and kD" controls={<><Slide name="kP" value={kP} set={setP} min={0.5} max={20} step={0.5} digits={1} /><Slide name="kD" value={kD} set={setD} min={0} max={5} step={0.1} digits={1} /></>}
    note={<>{s.over > 0.005 ? <>Goes <b>{(s.over * 100).toFixed(0)}% past</b> the target. </> : <>Doesn't pass the target. </>}{Number.isFinite(s.settle) ? <>Within 2% for good after <b>{s.settle.toFixed(2)} s</b>.</> : <>After 6 s it's still <b>{(Math.abs(T - s.end) * 1000).toFixed(0)} mm</b> off.</>} A simulated level slide, {(1 / SLIDE.kV).toFixed(1)} m/s flat out, with a 20 ms loop. The numbers are invented.</>}>
    <Axes a={a} xs={[0, 0.5, 1, 1.5, 2]} ys={[0, 0.2, 0.4, 0.6, 0.8]} xl="seconds" yl="position (m)" />
    <Line p={[[a.X(0), a.Y(T)], [a.X(2), a.Y(T)]]} stroke={DIM} dash="7 7" /><Label x={a.R} y={a.Y(T) + 24} anchor="end" color={GREY}>target</Label>
    <Curve p={p.filter(q => q.t <= 2).map(q => [a.X(q.t), a.Y(q.x)])} />
  </Figure>;
}

export function ArmGravity() {
  const { ref, w, phone } = useWidth(), L = phone ? 66 : 124, y = L + 44, xs = phone ? [22, w * 0.4, w * 0.76] : [60, 290, 500], h = y + 82;
  return <Figure svg={ref} w={w} h={h} label="An arm at 0, 45 and 90 degrees. The sideways distance to the weight shrinks as it rises, and so does the power to hold it">
    {[0, 45, 90].map((d, i) => { const x = xs[i], q = polar(x, y, L, d), lever = q[0] - x; return <g key={d}>
      {d > 0 && <Line p={[[x, y], [x + L, y]]} stroke="#4a4a4a" dash="5 7" />}<Line p={[[x, y], q]} width={4} stroke={BLUE} /><Circle x={x} y={y} r={7} fill={FILL} /><Circle x={q[0]} y={q[1]} r={phone ? 9 : 13} fill="#22303a" stroke={BLUE} />
      <Arrow a={[q[0], q[1] + (phone ? 12 : 17)]} b={[q[0], q[1] + (phone ? 34 : 42)]} stroke={CORAL} />
      {lever > 5 && <Line p={[[x, y + 48], [q[0], y + 48]]} stroke={AMBER} width={2.6} />}
      <Label x={d === 90 ? x : Math.max(x + L / 2, 34)} y={y + 74} size={phone ? 16 : 18} color={AMBER}>{['all of kG', '0.71 kG', '0'][i]}</Label><Label x={x + (d === 90 ? 24 : d ? 6 : L / 2)} y={d === 45 ? y - L * 0.8 : d ? y - L * 0.45 : y - 24} size={phone ? 16 : 18} anchor={d === 90 ? 'start' : 'middle'}>{d}°</Label></g>; })}
  </Figure>;
}

export function MotionProfile() {
  const { ref, w } = useWidth(), [d, setD] = useState(1.2), [soft, setSoft] = useState(0), v = 1, acc = 2, a = useAxes(0, 2.8, 0, 1.1, w, 210), b = useAxes(0, 2.8, -2.4, 2.4, w, 190, 0, 205);
  const p = trapezoid(d, v, acc), q = soft ? sCurve(d, v, acc, 0.2) : p, T = [0, ...range(0.0005, q.T - 0.0005, 400), q.T], c = (f: (t: number) => number, ax: typeof a) => T.map(t => [ax.X(t), ax.Y(f(t))] as P);
  return <Figure svg={ref} w={w} h={395} label="Speed and acceleration during a planned move" controls={<><Slide name="Distance" value={d} set={setD} min={0.1} max={2} step={0.05} unit=" m" digits={2} /><Pick label="Shape" of={['Trapezoid', 'Rounded corners']} at={soft} set={setSoft} /></>}
    note={<>Takes <b>{q.T.toFixed(2)} s</b>. {p.hold > 1e-9 ? <>It holds top speed for {p.hold.toFixed(2)} s.</> : <>Too short to reach top speed. It peaks at {p.top.toFixed(2)} m/s.</>} {soft ? 'The acceleration now ramps instead of jumping, and the move takes 0.2 s longer.' : 'The acceleration jumps at each corner.'} Limits here: 1 m/s and 2 m/s².</>}>
    <Axes a={a} xs={[]} ys={[0, 0.5, 1]} xl="" yl="speed (m/s)" /><Axes a={b} xs={[0, 0.5, 1, 1.5, 2, 2.5]} ys={[-2, 0, 2]} xl="seconds" yl="" /><path d={`M${b.L} ${b.Y(0)}H${b.R}`} stroke="#4a4a4a" />
    <Label x={b.R} y={b.T + 4} size={16} anchor="end" color={GREY}>acceleration (m/s²)</Label>
    <Curve p={c(t => q.at(t).v, a)} /><Curve p={c(t => q.at(t).a, b)} color={AMBER} />
  </Figure>;
}

export function Windup() {
  const { ref, w } = useWidth(), k = keys([['sum never stops', CORAL], ['sum stops at full power', GREEN]], w), y0 = tall(k), a = useAxes(0, 5, 0, 1.8, w, 220, 0, y0), b = useAxes(0, 5, -0.5, 3, w, 200, 0, y0 + 212);
  const [bad, good] = useMemo(() => [false, true].map(stopWindup => hold({ kP: 3, kI: 4, target: 1, seconds: 5, stopWindup })), []), s = [score(bad, 1), score(good, 1)];
  return <Figure svg={ref} w={w} h={y0 + 412} label="A slide moving 1 metre with and without a limit on the integral" note={<>With no limit it goes <b>{(s[0].over * 100).toFixed(0)}% past</b>. With the sum stopped at full power, {(s[1].over * 100).toFixed(0)}%. Both use kP 3 and kI 4 on the invented slide from <a href="/library/tune-pid/">the tuning page</a>.</>}>
    <Keys at={k} /><Axes a={a} xs={[]} ys={[0, 0.5, 1, 1.5]} xl="" yl="position (m)" /><Line p={[[a.L, a.Y(1)], [a.R, a.Y(1)]]} stroke={DIM} dash="7 7" />
    <Axes a={b} xs={[0, 1, 2, 3, 4, 5]} ys={[0, 1, 2, 3]} xl="seconds" yl="" /><Label x={b.R} y={b.T + 4} size={16} anchor="end" color={GREY}>power asked for by kI</Label><Line p={[[b.L, b.Y(1)], [b.R, b.Y(1)]]} stroke={DIM} dash="7 7" /><Label x={b.R} y={b.Y(1) - 9} size={15} anchor="end" color={GREY}>all the motor has</Label>
    {([[bad, CORAL], [good, GREEN]] as const).map(([p, c]) => <g key={c}><Curve p={p.map(q => [a.X(q.t), a.Y(q.x)])} color={c} /><Curve p={p.map(q => [b.X(q.t), b.Y(q.i)])} color={c} /></g>)}
  </Figure>;
}

export function FilterLab() {
  const { ref, w, phone } = useWidth(), [m, set] = useState(0), [al, setA] = useState(0.2), k = keys([['the truth', DIM, '6 6'], ['readings', INK], ['filtered', BLUE]], w), y0 = tall(k), a = useAxes(0, 3, 0, 1.3, w, 300, 0, y0), { real, seen } = useMemo(readings, []);
  const med = median(seen, 5), z = m === 0 ? lowPass(seen, al) : m === 1 ? med : lowPass(med, al), lag = 20 * ((m !== 1 ? lagLow(al) : 0) + (m ? lagMedian(5) : 0)), pt = (q: number[]) => q.map((v, i) => [a.X(i * 0.02), a.Y(v)] as P);
  return <Figure svg={ref} w={w} h={y0 + 300} label="Noisy distance readings and what each filter makes of them" controls={<><Pick label="Filter" of={['Low pass', 'Median of 5', 'Median, then low pass']} at={m} set={set} />{m !== 1 && <Slide name="α" value={al} set={setA} min={0.05} max={1} step={0.05} digits={2} />}</>}
    note={<>On a steady move this answer is <b>{lag.toFixed(0)} ms</b> late, with a new reading every 20 ms. {m ? 'The median drops the three bad readings.' : al === 1 ? 'With α at 1 nothing is filtered.' : 'The low pass smears the three bad readings instead of dropping them.'} The readings are made up.</>}>
    <Keys at={k} /><Axes a={a} xs={[0, 1, 2, 3]} ys={[0, 0.5, 1]} xl="seconds" yl="distance (m)" />
    {pt(seen).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={phone ? 1.9 : 2.6} fill={INK} fillOpacity={0.6} />)}<Curve p={pt(real)} color={DIM} width={2} dash="6 6" /><Curve p={pt(z)} />
  </Figure>;
}

export function CascadeLoops() {
  const { ref, w, phone } = useWidth(), label = 'The position loop asks for a speed. A faster speed loop inside it sets the power';
  if (phone) { const x = Math.round(w * 0.5), l = 16, r = w - 16; return <Figure svg={ref} w={w} h={520} label={label}>
    <Label x={x} y={20}>target position</Label><Arrow a={[x, 30]} b={[x, 56]} /><Circle x={x} y={76} r={18} fill={FILL} /><Label x={x} y={83} size={22}>−</Label><Arrow a={[x, 96]} b={[x, 122]} />
    <Box x={x - 84} y={126} w={168} h={52} fill="#2b2619" stroke={AMBER} /><Label x={x} y={158} size={17}>position loop: kP</Label><Arrow a={[x, 180]} b={[x, 224]} /><Label x={x + 10} y={208} size={16} color={AMBER} anchor="start">target speed</Label>
    <Circle x={x} y={244} r={18} fill={FILL} /><Label x={x} y={251} size={22}>−</Label><Arrow a={[x, 264]} b={[x, 290]} /><Box x={x - 84} y={294} w={168} h={70} fill="#22303a" stroke={BLUE} /><Label x={x} y={322} size={17}>speed loop:</Label><Label x={x} y={346} size={17}>kS + kV + kP</Label>
    <Arrow a={[x, 366]} b={[x, 402]} /><Label x={x + 10} y={390} size={16} color={GREY} anchor="start">power</Label><Box x={x - 60} y={406} w={120} h={50} fill={FILL} /><Label x={x} y={437}>motor</Label>
    <Path d={`M${x + 62} 430 H${r} V244 H${x + 24}`} stroke={BLUE} /><Arrow a={[x + 60, 244]} b={[x + 22, 244]} stroke={BLUE} /><Label x={r} y={482} size={16} color={BLUE} anchor="end">speed, every loop</Label>
    <Path d={`M${x - 62} 430 H${l} V76 H${x - 24}`} stroke={AMBER} /><Arrow a={[x - 60, 76]} b={[x - 22, 76]} stroke={AMBER} /><Label x={l} y={508} size={16} color={AMBER} anchor="start">position, every loop</Label>
  </Figure>; }
  return <Figure svg={ref} h={268} label={label}>
    <Label x={40} y={92}>target</Label><Label x={40} y={114}>position</Label><Arrow a={[78, 100]} b={[108, 100]} /><Circle x={130} y={100} r={19} fill={FILL} /><Label x={130} y={107} size={22}>−</Label><Arrow a={[151, 100]} b={[178, 100]} />
    <Box x={182} y={68} w={104} h={64} fill="#2b2619" stroke={AMBER} /><Label x={234} y={96}>position</Label><Label x={234} y={118}>loop: kP</Label><Arrow a={[288, 100]} b={[348, 100]} /><Label x={318} y={64} size={16} color={AMBER}>target</Label><Label x={318} y={84} size={16} color={AMBER}>speed</Label>
    <Circle x={370} y={100} r={19} fill={FILL} /><Label x={370} y={107} size={22}>−</Label><Arrow a={[391, 100]} b={[414, 100]} /><Box x={418} y={68} w={118} h={64} fill="#22303a" stroke={BLUE} /><Label x={477} y={96} size={17}>speed loop:</Label><Label x={477} y={118} size={16}>kS + kV + kP</Label>
    <Arrow a={[538, 100]} b={[596, 100]} /><Label x={567} y={86} size={16} color={GREY}>power</Label><Box x={600} y={70} w={74} h={60} fill={FILL} /><Label x={637} y={106}>motor</Label>
    <Path d="M614 132 V178 H370" stroke={BLUE} /><Arrow a={[370, 178]} b={[370, 123]} stroke={BLUE} /><Label x={490} y={200} size={17} color={BLUE}>speed, every loop</Label><Path d="M646 132 V232 H130" stroke={AMBER} /><Arrow a={[130, 232]} b={[130, 123]} stroke={AMBER} /><Label x={300} y={256} size={17} color={AMBER}>position, every loop</Label>
  </Figure>;
}

export function KalmanBlend() {
  const { ref, w } = useWidth(), [sa, setA] = useState(0.3), [sb, setB] = useState(0.2), A = 1.1, B = 1.8, c = blend(A, sa, B, sb), k = keys([['the guess', AMBER], ['the sensor', GREEN], ['the blend', BLUE]], w), y0 = tall(k), a = useAxes(0, 3, 0, 6, w, 270, 0, y0);
  const bell = (m: number, s: number) => range(0, 3, 240).map(x => [a.X(x), a.Y(Math.exp(-(((x - m) / s) ** 2) / 2) / s / Math.sqrt(2 * Math.PI))] as P);
  return <Figure svg={ref} w={w} h={y0 + 270} label="Two bell curves, a guess and a sensor reading, and the narrower curve that combines them" controls={<><Slide name="Guess is unsure by" value={sa} set={setA} min={0.1} max={0.6} step={0.01} unit=" m" digits={2} /><Slide name="Sensor is unsure by" value={sb} set={setB} min={0.1} max={0.6} step={0.01} unit=" m" digits={2} /></>}
    note={<>K is <b>{c.K.toFixed(2)}</b>, so the blend moves {(c.K * 100).toFixed(0)}% of the way from the guess to the sensor: {c.x.toFixed(2)} m. It is unsure by {c.s.toFixed(2)} m, less than either one.</>}>
    <Keys at={k} /><Axes a={a} xs={[0, 1, 2, 3]} ys={[]} xl="distance (m)" yl="" /><Curve p={bell(A, sa)} color={AMBER} /><Curve p={bell(B, sb)} color={GREEN} /><Curve p={bell(c.x, c.s)} width={3.2} />
  </Figure>;
}

// ---- drivetrain ----
export function MecanumWheels() {
  const { ref, w, phone } = useWidth(), [f, setF] = useState(0), [r, setR] = useState(1), [t, setT] = useState(0), m = mecanum(f, r, t), go = mecanumBack(m), x = w / 2, y = 158, dx = phone ? 78 : 104, dy = 82, L = 46;
  const wheels = [['fl', -1, -1], ['fr', 1, -1], ['bl', -1, 1], ['br', 1, 1]] as const, speed = Math.hypot(go.forward, go.right);
  return <Figure svg={ref} w={w} h={330} label="A mecanum robot from above, with the push from each wheel" controls={<><Slide name="Forward" value={f} set={setF} min={-1} max={1} step={0.1} digits={1} /><Slide name="Right" value={r} set={setR} min={-1} max={1} step={0.1} digits={1} /><Slide name="Turn right" value={t} set={setT} min={-1} max={1} step={0.1} digits={1} /></>}
    note={<>{speed > 0.01 ? <>With no slip it moves at <b>{(speed * 100).toFixed(0)}%</b> of top speed.</> : <>It isn't going anywhere{Math.abs(go.turn) > 0.01 ? ', only turning' : ''}.</>} Green is the push on each wheel, blue is where the robot goes. Front is up, and the lines on the wheels are the rollers you see from above.</>}>
    <Box x={x - dx + 22} y={y - 104} w={2 * dx - 44} h={208} fill={FILL} />
    {wheels.map(([n, sx, sy]) => { const cx = x + sx * dx, cy = y + sy * dy, p = m[n], lean = sx * sy > 0 ? 1 : -1, d = lean > 0 ? 1 : -1, side = n === 'fl' || n === 'br' ? 1 : -1; return <g key={n}><Box x={cx - 15} y={cy - 32} w={30} h={64} fill="#1f1f1f" />{[-16, 0, 16].map(o => <Line key={o} p={[[cx - 9, cy + o - 9 * d], [cx + 9, cy + o + 9 * d]]} stroke={DIM} />)}
      {Math.abs(p) > 0.04 && <Arrow a={[cx, cy]} b={[cx + side * p * L, cy - p * L]} stroke={GREEN} width={2.8} />}<Label x={cx + sx * (phone ? 26 : 30)} y={cy + (sy < 0 ? -40 : 52)} size={17} anchor={sx < 0 ? 'end' : 'start'}>{p.toFixed(2)}</Label></g>; })}
    {speed > 0.04 && <Arrow a={[x, y]} b={[x + go.right * 62, y - go.forward * 62]} stroke={BLUE} width={3.4} />}<Label x={x} y={y - 112} size={16} color={GREY}>front</Label>
  </Figure>;
}

export function FieldCentric() {
  const { ref, w, phone } = useWidth(), h = 306, half = w / 2, s = phone ? 24 : 30, { t, controls } = useRun(ref, 8, 2), deg = t * 45, d = deg * Math.PI / 180;
  const one = (x: number, title: string, to: P, c: string) => <g key={title}><Label x={x} y={24} size={phone ? 16 : 18}>{title}</Label><Bot x={x} y={122} deg={deg} s={s} /><Arrow a={[x + to[0] * (s + 6), 122 + to[1] * (s + 6)]} b={[x + to[0] * (s + 48), 122 + to[1] * (s + 48)]} stroke={c} width={3} />
    <Circle x={x} y={238} r={24} fill={FILL} /><Arrow a={[x, 238]} b={[x, 206]} stroke={AMBER} width={3} /><Label x={x} y={286} size={16} color={GREY}>stick: up</Label></g>;
  return <Figure svg={ref} w={w} h={h} label="The stick is held up while the robot turns. Robot centric drives where the robot faces. Field centric always drives up the field" controls={controls} note="From above, driver at the bottom, stick held away the whole time. As the robot turns, only field centric keeps going up.">
    {one(half / 2, 'robot centric', [-Math.sin(d), -Math.cos(d)], CORAL)}{one(half * 1.5, 'field centric', [0, -1], GREEN)}<Line p={[[half, 14], [half, 290]]} stroke="#4a4a4a" dash="5 8" />
  </Figure>;
}

export function TankArc() {
  const { ref, w, phone } = useWidth(), track = phone ? 76 : 100, R = track * 2, cx = phone ? 26 : 130, y = phone ? 214 : 262, x = cx + R, u = track / 2, k = phone ? 92 : 120, { t, controls } = useRun(ref, 4), gone = Math.min(1, t / 3) * (phone ? 52 : 62);
  return <Figure svg={ref} w={w} h={y + 78} label="A tank robot driving an arc because its right side is faster than its left" controls={controls} note="Both sides turn around the same point, so the outer side has farther to go in the same time. Here the right side is 1.67 times as fast, which makes R twice the track width.">
    {[-u, 0, u].map(o => <Curve key={o} p={arcOf(cx, y, R + o, 0, phone ? 52 : 62)} color={o ? DIM : BLUE} dash={o ? '6 7' : undefined} width={o ? 1.8 : 2.6} />)}
    <Line p={[[cx, y], [x - u - 12, y]]} stroke={AMBER} /><Circle x={cx} y={y} r={5} stroke={AMBER} fill={AMBER} /><Label x={(cx + x - u) / 2} y={y - 10} color={AMBER}>R</Label>
    <g transform={`rotate(${-gone} ${cx} ${y})`}><Box x={x - u + 9} y={y - 34} w={track - 18} h={68} fill={FILL} />{[-u, u].map(o => <Box key={o} x={x + o - 9} y={y - 34} w={18} h={68} fill="#1f1f1f" />)}
    <Arrow a={[x - u, y - 8]} b={[x - u, y - 8 - k * 0.6]} stroke={GREEN} width={3} /><Arrow a={[x + u, y - 8]} b={[x + u, y - 8 - k]} stroke={GREEN} width={3} />
    <Label x={x - u - 14} y={y + 28} color={GREEN} anchor="end">left</Label><Label x={x + u + 14} y={y + 8} color={GREEN} anchor="start">right</Label>
    <Line p={[[x - u, y + 50], [x + u, y + 50]]} stroke={INK} /><Label x={x} y={y + 72}>track width, T</Label></g>
  </Figure>;
}

export function SwerveVectors() {
  const { ref, w, phone } = useWidth(), k = keys([['drive', BLUE], ['turn', AMBER], ['what the wheel does', GREEN]], w), y0 = tall(k), x = w / 2, y = y0 + 180, d = phone ? 74 : 92, s = 58, half = 0.16, { t: now, controls } = useRun(ref, 8), om = 3.2 * Math.cos(now * Math.PI / 4), vx = 0.9;
  return <Figure svg={ref} w={w} h={y0 + 312} label="Four swerve modules. Each wheel adds the drive speed and the turning speed at its corner" controls={controls} note={<>Driving forward (up), {om > 0.2 ? 'turning left: the right wheels, on the outside, go faster.' : om < -0.2 ? 'turning right: the left wheels, on the outside, go faster.' : 'not turning: all four wheels match.'}</>}>
    <Keys at={k} /><Box x={x - d} y={y - d} w={2 * d} h={2 * d} fill={FILL} />
    {([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).map(([fx, fy]) => { const cx = x - fy * d, cy = y - fx * d, m = module(vx, 0, om, fx * half, fy * half), t = { x: -om * fy * half, y: om * fx * half }, end: P = [cx - m.speed * Math.sin(m.deg * Math.PI / 180) * s, cy - m.speed * Math.cos(m.deg * Math.PI / 180) * s], mid: P = [cx, cy - vx * s];
      return <g key={fx + ',' + fy}><Circle x={cx} y={cy} r={21} fill="#1f1f1f" stroke={DIM} /><g transform={`translate(${cx} ${cy}) rotate(${-m.deg})`}><Box x={-6} y={-16} w={12} h={32} fill="#3a3a3a" /></g><Arrow a={[cx, cy]} b={mid} stroke={BLUE} width={1.8} />{Math.abs(om) > 0.2 && <Arrow a={mid} b={[mid[0] - t.y * s, mid[1] - t.x * s]} stroke={AMBER} width={1.8} />}<Arrow a={[cx, cy]} b={end} stroke={GREEN} width={3} /></g>; })}
    <Label x={x} y={y + 6} size={16} color={GREY}>front is up</Label>
  </Figure>;
}

export function TipLimit() {
  const { ref, w, phone } = useWidth(), [mu, setMu] = useState(1), [tall_, setH] = useState(250), x = w / 2, b = phone ? 78 : 110, y = 236, k = (phone ? 78 : 110) / 150, h = tall_ * k, cg = y - h, slip = mu * 9.81, tip = 9.81 * 150 / tall_;
  return <Figure svg={ref} w={w} h={y + 66} label="Side view of a robot speeding up. The push acts at the floor, the weight at the centre of mass, and it tips about the back wheels" controls={<><Slide name="Grip" value={mu} set={setMu} min={0.3} max={1.4} step={0.05} digits={2} /><Slide name="Balance point height" value={tall_} set={setH} min={80} max={290} step={10} unit=" mm" /></>} note={<>Wheels slip at <b>{slip.toFixed(1)} m/s²</b> and lift at <b>{tip.toFixed(1)} m/s²</b>, so it <b>{slip < tip ? 'slides' : 'tips'}</b> first. Wheels 150 mm each side of the balance point, every wheel driven.</>}>
    <Line p={[[8, y], [w - 8, y]]} stroke={DIM} /><Box x={x - b - 6} y={y - 60} w={2 * b + 12} h={36} fill={FILL} /><Box x={x - 34} y={y - 196} w={68} h={134} fill={FILL} />{[-b, b].map(o => <Circle key={o} x={x + o} y={y - 19} r={18} fill="#1f1f1f" />)}
    <Circle x={x} y={cg} r={7} fill={AMBER} stroke={AMBER} /><Arrow a={[x, cg + 12]} b={[x, cg + 76]} stroke={AMBER} width={3} /><Label x={x + (phone ? 42 : 46)} y={cg + 34} color={AMBER} anchor="start" size={17}>weight</Label>
    <Arrow a={[x - b, y + 12]} b={[x - b + 74, y + 12]} stroke={GREEN} width={3} /><Label x={x - b + 82} y={y + 19} color={GREEN} anchor="start" size={17}>{phone ? "floor's push" : 'push from the floor'}</Label>
    <Line p={[[x - b, y + 34], [x, y + 34]]} stroke={AMBER} /><Label x={x - b / 2} y={y + 57} color={AMBER}>b</Label>
    <Line p={[[x - b - 26, y], [x - b - 26, cg]]} stroke={AMBER} /><Label x={x - b - 38} y={(y + cg) / 2 + 6} color={AMBER} anchor="end">h</Label><Line p={[[x - b - 26, cg], [x - 14, cg]]} stroke="#4a4a4a" dash="5 7" /><Label x={x + 44} y={cg - 40} color={GREY} anchor="start" size={16}>speeding up</Label><Arrow a={[x + 46, cg - 28]} b={[x + 116, cg - 28]} stroke={GREY} />
  </Figure>;
}

// ---- shooting ----
const BALLS = [['100 g ball', 0.1], ['40 g ball', 0.04]] as const;
export function BallFlight() {
  const { ref, w } = useWidth(), [v, setV] = useState(6), [deg, setD] = useState(55), [ball, setB] = useState(0), k = keys([['no air', DIM, '6 6'], ['with drag', BLUE]], w), y0 = tall(k), a = useAxes(0, 6, 0, 3, w, w < 560 ? 240 : 330, 0, y0), h = w < 560 ? 240 : 330;
  const [free, real] = useMemo(() => [flight(v, deg, 0), flight(v, deg, dragK(BALLS[ball][1], 0.1))], [v, deg, ball]), px = (p: P[]) => p.filter((_, i) => i % 12 === 0).filter(q => q[0] <= 6).map(([x, y]) => [a.X(x), a.Y(Math.min(3, Math.max(0, y)))] as P), end = (f: typeof free) => f.path[f.path.length - 1][0];
  return <Figure svg={ref} w={w} h={y0 + h} label="Path of a ball with and without air drag" controls={<><Slide name="Speed (m/s)" value={v} set={setV} min={3} max={7} step={0.1} digits={1} /><Slide name="Angle" value={deg} set={setD} min={20} max={75} step={1} unit="°" /><Pick label="Ball" of={BALLS.map(b => b[0])} at={ball} set={setB} /></>}
    note={<>With drag it lands at <b>{end(real).toFixed(2)} m</b>, {((end(free) - end(real)) * 100).toFixed(0)} cm short of the sum with no air. Both are example balls, 100 mm wide, smooth, with no spin.</>}>
    <Keys at={k} /><Axes a={a} xs={[0, 1, 2, 3, 4, 5, 6]} ys={[0, 1, 2, 3]} xl="distance (m)" yl="height (m)" /><Curve p={px(free.path)} color={DIM} dash="6 6" width={2} /><Curve p={px(real.path)} />
  </Figure>;
}

const ROWS: P[] = [[1, 32], [1.5, 35], [2, 39.5], [2.5, 45.5], [3, 53]];
export function ShotTable() {
  const { ref, w, phone } = useWidth(), a = useAxes(0.8, 3.2, 28, 58, w, 310), q = 2.2, y = table(ROWS, q);
  return <Figure svg={ref} w={w} h={310} label="Wheel speed at five tested distances, joined by straight lines, with one distance looked up between two of them" note={<>At 2.2 m the table gives <b>{y.toFixed(1)} RPS</b>: two fifths of the way from 39.5 to 45.5. The numbers are invented to show the method.</>}>
    <Axes a={a} xs={[1, 1.5, 2, 2.5, 3]} ys={[30, 40, 50]} xl="distance to the goal (m)" yl="wheel speed (RPS)" /><Line p={ROWS.map(([x, v]) => [a.X(x), a.Y(v)] as P)} stroke={BLUE} width={2.2} rough={0.4} />{ROWS.map(([x, v]) => <Circle key={x} x={a.X(x)} y={a.Y(v)} r={7} fill="#22303a" stroke={BLUE} />)}
    <Line p={[[a.X(q), a.B], [a.X(q), a.Y(y)]]} stroke={AMBER} dash="6 6" /><Arrow a={[a.X(q), a.Y(y)]} b={[a.L + 4, a.Y(y)]} stroke={AMBER} dash="6 6" /><Label x={a.L + 12} y={a.Y(y) - 12} color={AMBER} anchor="start" size={phone ? 16 : 18}>{y.toFixed(1)}</Label><Label x={a.X(q) + 10} y={a.B - 14} color={AMBER} anchor="start" size={phone ? 16 : 18}>{q} m</Label>
  </Figure>;
}

export function TurretWrap() {
  const { ref, w, phone } = useWidth(), x = w / 2, y = 168, r = 92, up = (d: number) => d + 90, now = up(150), goal = up(-165);
  return <Figure svg={ref} w={w} h={330} label="A turret at 150 degrees asked to point at 195 degrees. The short way crosses the hard stop, so it goes the long way round to minus 165" note="From above, front is up, left turns are positive. The target is at 195°, which is the same direction as -165°. The short way is 45° but goes through the stop. The turret has to go 315° the other way.">
    <Bot x={x} y={y} s={54} c={DIM} /><path d={`M${arcOf(x, y, r, up(170), up(190)).map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}`} stroke={CORAL} strokeWidth={11} fill="none" /><Label x={x + 18} y={y + 130} anchor="end" color={CORAL}>hard stop</Label>
    <Curve p={arcOf(x, y, r, now - 5, goal + 9)} color={GREEN} /><Arrow a={polar(x, y, r, goal + 10)} b={polar(x, y, r, goal + 1)} stroke={GREEN} />
    <Line p={[[x, y], polar(x, y, r - 12, now)]} stroke={BLUE} width={5} /><Line p={[[x, y], polar(x, y, r + 34, goal)]} stroke={AMBER} dash="6 6" /><Circle x={x} y={y} r={9} fill={FILL} stroke={BLUE} />
    <Label x={x - 84} y={y + 100} color={BLUE} anchor="end" size={phone ? 16 : 18}>now: 150°</Label><Label x={x + (phone ? 58 : 50)} y={y + 128} color={AMBER} anchor="start" size={phone ? 16 : 18}>{phone ? 'goal: 195°' : 'goal: 195°, or -165°'}</Label><Label x={x} y={y - r - 12} color={GREEN}>the way round</Label>
  </Figure>;
}

export function MovingShot() {
  const { ref, w, phone } = useWidth(), [side, setS] = useState(1.2), [toward, setT] = useState(0), D = 3, ball = 5, st = lead(0, D, side, toward, d => d / ball, 40), z = st[st.length - 1], k = phone ? 68 : 80, x = w / 2, y = 24 + 4.65 * k, at = (a: number, b: number): P => [x + a * k, y - b * k], aim = Math.atan2(z.x, z.y) * 180 / Math.PI, goal = at(0, D), v = at(z.x, z.y), far = Math.hypot(v[0] - goal[0], v[1] - goal[1]) > 24;
  return <Figure svg={ref} w={w} h={y + 62} label="A robot driving past a goal and aiming at a point beside it" controls={<><Slide name="Speed to the right" value={side} set={setS} min={-2} max={2} step={0.1} unit=" m/s" digits={1} /><Slide name="Speed to the goal" value={toward} set={setT} min={-1.5} max={1.5} step={0.1} unit=" m/s" digits={1} /></>}
    note={<>Aim {Math.abs(aim) < 0.05 ? <b>straight at the goal</b> : <><b>{Math.abs(aim).toFixed(1)}° {aim < 0 ? 'left' : 'right'}</b> of the goal</>} and shoot as if it were {Math.hypot(z.x, z.y).toFixed(2)} m away. It's really {D} m. Flight time {z.t.toFixed(2)} s, for an example ball that covers 5 m of floor each second and has no drag.</>}>
    <Line p={[at(0, 0), goal]} stroke={GREEN} width={2.2} /><Line p={[at(0, 0), v]} stroke={AMBER} dash="7 7" /><Circle x={goal[0]} y={goal[1]} r={15} stroke={GREEN} fill="#1f3329" />{far && <Circle x={v[0]} y={v[1]} r={10} stroke={AMBER} dash="4 5" />}
    <Label x={goal[0] + (side >= 0 ? 26 : -26)} y={goal[1] + 6} color={GREEN} anchor={side >= 0 ? 'start' : 'end'}>goal</Label><Label x={v[0]} y={v[1] > goal[1] + 20 && Math.abs(v[0] - goal[0]) < 60 ? v[1] + 32 : v[1] - (far ? 18 : 24)} color={AMBER}>aim here</Label>
    <Bot x={x} y={y} s={20} />{Math.hypot(side, toward) > 0.05 && <Arrow a={at(0, 0)} b={at(side * 0.7, toward * 0.7)} stroke={BLUE} width={3} />}<Label x={x + (side >= 0 ? -30 : 30)} y={y + 8} color={BLUE} size={16} anchor={side >= 0 ? 'end' : 'start'}>robot's speed</Label>
  </Figure>;
}

export function ShotDip() {
  const { ref, w } = useWidth(), k = keys([['light wheel', AMBER], ['twice the inertia', BLUE]], w), y0 = tall(k), a = useAxes(0, 2, 85, 102, w, 300, 0, y0), light = shots(0.2, 0.5), heavy = shots(0.1, 1), low = (p: P[]) => Math.min(...p.map(q => q[1])) * 100;
  return <Figure svg={ref} w={w} h={y0 + 300} label="Wheel speed during three shots for a light and a heavy wheel" note={<>Lowest speed: <b>{low(light).toFixed(0)}%</b> for the light wheel, <b>{low(heavy).toFixed(0)}%</b> for the heavy one. A made-up shooter: each ball takes 20% of the light wheel's energy, shots are 0.5 s apart, and the motor could reach 125% of the target.</>}>
    <Keys at={k} /><Axes a={a} xs={[0, 0.5, 1, 1.5, 2]} ys={[85, 90, 95, 100]} xl="seconds" yl="" fy={v => v + '%'} /><Curve p={light.map(([t, v]) => [a.X(t), a.Y(v * 100)])} color={AMBER} /><Curve p={heavy.map(([t, v]) => [a.X(t), a.Y(v * 100)])} />
  </Figure>;
}

// ---- mechanisms ----
export function LiftStages() {
  const { ref, w, phone } = useWidth(), [reel, set] = useState(50), S = 86, step = 58, y = 326, bw = phone ? 15 : 20, X = [w * 0.25, w * 0.75], both = [['cascade', cascade(reel / 100), BLUE], ['continuous', continuous(reel / 100), GREEN]] as const, sum = (a: readonly number[]) => a.reduce((p, q) => p + q, 0);
  return <Figure svg={ref} w={w} h={356} label="Two three stage lifts with the same length of string pulled in" controls={<Slide name="String pulled in" value={reel} set={set} min={0} max={300} step={5} unit=" mm" />}
    note={<>With <b>{reel} mm</b> of string in, the cascade lift is up {Math.round(sum(both[0][1]) * 100)} mm and the continuous one {Math.round(sum(both[1][1]) * 100)} mm. Each stage here can move 100 mm.{reel > 100 ? ' The cascade lift was already at the top at 100 mm.' : ''}</>}>
    {both.map(([n, up, c], j) => { let rise = 0; const x = X[j] - 2 * bw; return <g key={n}><Label x={X[j]} y={24}>{n}</Label><Box x={x} y={y - S} w={bw} h={S} fill="#1f1f1f" stroke={DIM} />{up.map((u, i) => { rise += u * step; return <Box key={i} x={x + (i + 1) * (bw + 1)} y={y - S - rise} w={bw} h={S} fill="#22303a" stroke={c} seed={i + 3} />; })}<Box x={x + 4 * bw + 5} y={y - S - rise} w={phone ? 26 : 34} h={20} fill={FILL} /></g>; })}
    <Line p={[[8, y + 6], [w - 8, y + 6]]} stroke={DIM} />
  </Figure>;
}

export function ArmBalance() {
  const { ref, w } = useWidth(), [deg, setD] = useState(30), k = keys([['arm alone', CORAL], ['with a counterweight', GREEN]], w), y0 = tall(k), a = useAxes(-90, 90, 0, 7, w, 290, 0, y0), D = range(-90, 90, 120);
  return <Figure svg={ref} w={w} h={y0 + 290} label="Torque needed to hold an arm at each angle, with and without a counterweight" controls={<Slide name="Arm angle" value={deg} set={setD} min={-90} max={90} step={1} unit="°" />} note={<>At {deg}° the arm needs <b>{armTorque(1.5, 0.4, deg).toFixed(1)} N·m</b>. A sum, not a test: 1.5 kg at 0.4 m needs {armTorque(1.5, 0.4, 0).toFixed(1)} N·m when level. A 3 kg weight 0.15 m behind the pivot leaves {(armTorque(1.5, 0.4, 0) - armTorque(3, 0.15, 0)).toFixed(1)} N·m.</>}>
    <Keys at={k} /><Axes a={a} xs={[-90, -45, 0, 45, 90]} ys={[0, 2, 4, 6]} xl="arm angle, 0° is level" yl="torque (N·m)" fx={v => v + '°'} /><Curve p={D.map(d => [a.X(d), a.Y(armTorque(1.5, 0.4, d))])} color={CORAL} /><Curve p={D.map(d => [a.X(d), a.Y(armTorque(1.5, 0.4, d) - armTorque(3, 0.15, d))])} color={GREEN} /><circle cx={a.X(deg)} cy={a.Y(armTorque(1.5, 0.4, deg))} r={7} fill={CORAL} /><circle cx={a.X(deg)} cy={a.Y(armTorque(1.5, 0.4, deg) - armTorque(3, 0.15, deg))} r={7} fill={GREEN} />
  </Figure>;
}

export function IntakeRoller() {
  const { ref, w, phone } = useWidth(), [s, setS] = useState(3), v = 1.5, ball = (v - s) / 2, x = phone ? w * 0.36 : 230, floor = 262, rb = 62, rr = 40, y = floor - 2 * rb - rr + 14, cx = x - 4, gx = x + rb + (phone ? 20 : 44);
  return <Figure svg={ref} w={w} h={304} label="A roller above a ball on the floor. The gap under the roller is smaller than the ball" controls={<Slide name="Roller surface speed" value={s} set={setS} min={0} max={4} step={0.1} unit=" m/s" digits={1} />} note={<>Driving at 1.5 m/s with no slip, the middle of the ball {Math.abs(ball) < 0.001 ? <b>stays still on the floor</b> : <>moves <b>{Math.abs(ball).toFixed(2)} m/s {ball > 0 ? 'away from' : 'toward'} you</b></>}.</>}>
    <Line p={[[8, floor], [w - 8, floor]]} stroke={DIM} /><Circle x={x} y={floor - rb} r={rb} fill="#22303a" stroke={BLUE} /><Circle x={x} y={y} r={rr} fill="#1f1f1f" /><Circle x={x} y={y} r={6} fill={DIM} stroke={DIM} />
    <Curve p={arcOf(x, y, rr + 14, 150, 40)} color={GREEN} /><Arrow a={polar(x, y, rr + 14, 144)} b={polar(x, y, rr + 14, 156)} stroke={GREEN} /><Label x={x + rr + 22} y={y - 28} color={GREEN} anchor="start">roller</Label>
    {Math.abs(ball) > 0.05 && <Arrow a={[cx, floor - 2 * rb + 34]} b={[cx - ball * 45, floor - 2 * rb + 34]} stroke={GREEN} width={3} />}<Label x={x} y={floor - rb + 28} color={BLUE}>ball</Label>
    <Line p={[[gx, floor], [gx, y + rr]]} stroke={AMBER} /><Line p={[[gx - 8, y + rr], [gx + 8, y + rr]]} stroke={AMBER} /><Line p={[[gx - 8, floor], [gx + 8, floor]]} stroke={AMBER} /><Label x={gx + 12} y={(floor + y + rr) / 2 + 2} color={AMBER} anchor="start" size={phone ? 16 : 18}>{phone ? 'gap: less' : 'gap: a little less'}</Label><Label x={gx + 12} y={(floor + y + rr) / 2 + 24} color={AMBER} anchor="start" size={phone ? 16 : 18}>than the ball</Label>
    <Label x={w - 10} y={floor + 30} anchor="end" color={GREY} size={16}>robot is on this side, driving left</Label>
  </Figure>;
}
