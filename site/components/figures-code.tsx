'use client';
import { useState, type ReactNode } from 'react';
import { MOTOR, RUN, bisect, bisectSteps, currentAt, fastest, lift, loop, motorAt, pulse, sag, stick } from '@/lib/code-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Path, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const SOFT = '#a8a8a8', FILL = '#262626', range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
/** A box with one or two centred lines in it. */
function Card({ x, y, w, h, a, b, size = 17, stroke = INK, fill = FILL, seed, color = INK }: { x: number; y: number; w: number; h: number; a: ReactNode; b?: ReactNode; size?: number; stroke?: string; fill?: string; seed?: number; color?: string }) {
  const m = x + w / 2, c = y + h / 2; return <><Box x={x} y={y} w={w} h={h} stroke={stroke} fill={fill} seed={seed} /><Label x={m} y={b ? c - 3 : c + 6} size={size} color={color}>{a}</Label>{b && <Label x={m} y={c + 17} size={14} color={SOFT}>{b}</Label>}</>;
}

/** Sense, decide, act, and round again. */
export function RobotLoop() {
  const { ref, w, phone } = useWidth(), S = [['Sense', 'read each sensor once', BLUE, '#22303a'], ['Decide', 'turn numbers into powers', INK, FILL], ['Act', 'send the powers', GREEN, '#1f3329']], label = 'A loop: sense, decide, act, then the robot moves and it all starts again';
  if (phone) { const bw = Math.min(210, w - 90), x = 10; return <Figure svg={ref} w={w} h={330} label={label}>
    {S.map(([a, b, c, f], i) => <g key={a}><Card x={x} y={14 + i * 100} w={bw} h={64} a={a} b={b} stroke={c} fill={f} seed={i + 3} />{i < 2 && <Arrow a={[x + bw / 2, 80 + i * 100]} b={[x + bw / 2, 111 + i * 100]} />}</g>)}
    <Path d={`M${x + bw + 4} 246 H${x + bw + 34} V46`} stroke={DIM} /><Arrow a={[x + bw + 34, 46]} b={[x + bw + 5, 46]} stroke={DIM} /><Label x={x + bw / 2} y={308} size={16} color={SOFT}>the robot moves, then again</Label>
  </Figure>; }
  return <Figure svg={ref} h={200} label={label}>
    {S.map(([a, b, c, f], i) => <g key={a}><Card x={14 + i * 232} y={26} w={188} h={76} a={a} b={b} stroke={c} fill={f} size={20} seed={i + 3} />{i < 2 && <Arrow a={[205 + i * 232, 64]} b={[243 + i * 232, 64]} />}</g>)}
    <Path d="M572 104 V158 H108" stroke={DIM} /><Arrow a={[108, 158]} b={[108, 106]} stroke={DIM} /><Label x={340} y={184} size={16} color={SOFT}>the robot moves, and the loop runs again</Label>
  </Figure>;
}

/** Two sets of axes FTC teams meet. The Pinpoint sample uses the first, the FTC field definition the second. */
export function RobotSigns() {
  const { ref, w, phone } = useWidth(), pw = phone ? w : 340, one = (ox: number, oy: number, robot: boolean) => { const cx = ox + pw / 2, cy = oy + 150, L = 88, r = 58, at = (d: number): [number, number] => [cx + r * Math.cos(d * Math.PI / 180), cy - r * Math.sin(d * Math.PI / 180)], s = at(200), e = at(318);
    return <g><Label x={cx} y={oy + 22} color={SOFT} size={16}>{robot ? 'on the robot (Pinpoint)' : 'on the field, from the red wall'}</Label>
      {robot ? <><Box x={cx - 27} y={cy - 27} w={54} h={54} fill={FILL} /><Line p={[[cx - 9, cy + 6], [cx, cy - 9], [cx + 9, cy + 6]]} /></> : <><Box x={cx - 112} y={cy - 94} w={224} h={188} stroke="#5a5a5a" /><Line p={[[cx - 104, cy + 94], [cx + 104, cy + 94]]} stroke={CORAL} width={4} /></>}
      <Arrow a={[cx, cy - (robot ? 32 : 0)]} b={[cx, cy - L]} stroke={BLUE} width={2.4} /><Arrow a={robot ? [cx - 32, cy] : [cx, cy]} b={[robot ? cx - L : cx + L, cy]} stroke={GREEN} width={2.4} />
      <Label x={cx + 12} y={cy - L + 8} anchor="start" color={BLUE} size={16}>{robot ? '+x forward' : '+y away'}</Label><Label x={robot ? cx - L - 6 : cx + 82} y={robot ? cy + 26 : cy + 24} anchor={robot ? 'middle' : 'end'} color={GREEN} size={16}>{robot ? '+y left' : '+x right'}</Label>
      <Path d={`M${s[0]} ${s[1]} A${r} ${r} 0 0 0 ${e[0]} ${e[1]}`} stroke={AMBER} width={2.2} /><Arrow a={at(308)} b={at(322)} stroke={AMBER} width={2.2} /><Label x={cx} y={cy + 82} color={AMBER} size={16}>+ turn</Label></g>; };
  return <Figure svg={ref} w={w} h={phone ? 530 : 262} label="Two sets of axes. On the robot x is forward and y is left. On the FTC field x is right and y points away from the red wall. Both turn counterclockwise">
    {one(0, 0, true)}{phone ? one(0, 264, false) : one(340, 0, false)}
  </Figure>;
}

/** What the SDK calls, and when. */
export function OpModeLife() {
  const { ref, w, phone } = useWidth(), P = [['init()', 'once', 'before'], ['init_loop()', 'again and again', 'waitForStart()'], ['start()', 'once', 'after'], ['loop()', 'again and again', 'waitForStart()'], ['stop()', 'once', 'runOpMode() ends']], B = [['INIT', 0], ['START', 2], ['STOP', 4]] as [string, number][], label = 'INIT calls init once, then init_loop again and again. START calls start once, then loop again and again. STOP calls stop once';
  if (phone) { const x = 94, bw = w - x - 8; return <Figure svg={ref} w={w} h={372} label={label}>
    {P.map(([a, b], i) => { const y = 14 + i * 72; return <g key={a}><Card x={x} y={y} w={bw} h={54} a={a} b={b} stroke={b === 'once' ? INK : BLUE} fill={b === 'once' ? FILL : '#22303a'} seed={i + 2} />{i < 4 && <Arrow a={[x + bw / 2, y + 55]} b={[x + bw / 2, y + 70]} />}</g>; })}
    {B.map(([n, i]) => <g key={n}><Label x={4} y={14 + i * 72 + 33} anchor="start" color={AMBER} size={16}>{n}</Label><Arrow a={[64, 14 + i * 72 + 27]} b={[90, 14 + i * 72 + 27]} stroke={AMBER} /></g>)}
  </Figure>; }
  const W = [92, 136, 92, 136, 92], X = W.map((_, i) => 14 + W.slice(0, i).reduce((s, v) => s + v + 26, 0));
  return <Figure svg={ref} h={150} label={label}>
    {P.map(([a, b], i) => <g key={a}><Card x={X[i]} y={64} w={W[i]} h={64} a={a} b={b} stroke={b === 'once' ? INK : BLUE} fill={b === 'once' ? FILL : '#22303a'} seed={i + 2} />{i < 4 && <Arrow a={[X[i] + W[i] + 3, 96]} b={[X[i + 1] - 4, 96]} />}</g>)}
    {B.map(([n, i]) => <g key={n}><Label x={X[i] + W[i] / 2} y={26} color={AMBER}>{n}</Label><Arrow a={[X[i] + W[i] / 2, 34]} b={[X[i] + W[i] / 2, 60]} stroke={AMBER} /></g>)}
  </Figure>;
}

/** What the driver's thumb gives, and what the robot gets. */
export function StickShape() {
  const { ref, w } = useWidth(), [dead, setD] = useState(0.05), [curve, setC] = useState(2), a = useAxes(0, 1, 0, 1, w, 310), half = stick(0.5, dead, curve);
  return <Figure svg={ref} w={w} h={310} label="Output power against stick position, with a deadband and a curve" controls={<><Slide name="Deadband" value={dead} set={setD} min={0} max={0.3} step={0.01} digits={2} /><Slide name="Curve" value={curve} set={setC} min={1} max={4} step={0.1} digits={1} /></>}
    note={<>Half stick gives <b>{(half * 100).toFixed(0)}%</b> power. Full stick still gives 100%.</>}>
    <Axes a={a} xs={[0, 0.25, 0.5, 0.75, 1]} ys={[0, 0.5, 1]} xl="stick" yl="power" />
    {dead > 0 && <rect x={a.X(0)} y={a.T + 14} width={a.X(dead) - a.X(0)} height={a.B - a.T - 14} fill={AMBER} opacity={0.12} />}
    <Line p={[[a.X(0), a.Y(0)], [a.X(1), a.Y(1)]]} stroke={DIM} dash="7 7" /><Curve p={range(0, 1, 101).map(x => [a.X(x), a.Y(stick(x, dead, curve))])} />
    <circle cx={a.X(0.5)} cy={a.Y(half)} r={6} fill={BLUE} /><Label x={a.X(0.5)} y={a.Y(0.5) - 34} anchor="end" color={SOFT} size={16}>raw stick</Label><Label x={a.X(0.72)} y={Math.min(a.B - 10, a.Y(stick(0.72, dead, curve)) + 34)} anchor="start" color={BLUE} size={16}>shaped</Label>
  </Figure>;
}

/** Each hub command waits for the one before it. */
export function LoopBudget() {
  const { ref, w, phone } = useWidth(), [reads, setR] = useState(8), [writes, setW] = useState(4), [bulk, setB] = useState(0), l = loop({ reads, writes, bulk: bulk === 1 }), x0 = phone ? 10 : 24, k = (w - 2 * x0) / 40, X = (ms: number) => x0 + ms * k;
  return <Figure svg={ref} w={w} h={168} label="The commands in one loop, laid end to end on a line of milliseconds" controls={<><Slide name="Reads" value={reads} set={setR} min={0} max={12} step={1} /><Slide name="Writes" value={writes} set={setW} min={0} max={8} step={1} /><Pick label="How encoders are read" of={['One at a time', 'Bulk read']} at={bulk} set={setB} /></>}
    note={<>About <b>{l.ms} ms</b> talking to one hub{l.ms > 0 && <>, so at most {Math.floor(1000 / l.ms)} loops a second</>}. Counted at 2 ms a command, Game Manual 0's figure for a Control Hub. Your own code and I2C sensors add more.</>}>
    <Label x={X(0)} y={30} anchor="start" size={16} color={BLUE}>{l.asks} read{l.asks === 1 ? '' : 's'}</Label><Label x={X(40)} y={30} anchor="end" size={16} color={GREEN}>{writes} write{writes === 1 ? '' : 's'}</Label>
    {range(0, l.asks + writes - 1, l.asks + writes).slice(0, l.asks + writes).map((_, i) => <Box key={i} x={X(i * 2) + 1} y={50} w={2 * k - 2} h={48} stroke={i < l.asks ? BLUE : GREEN} fill={i < l.asks ? '#22303a' : '#1f3329'} width={1.4} seed={i + 2} />)}
    <path d={`M${X(0)} 116H${X(40)}`} stroke="#4a4a4a" strokeWidth={1.4} />{[0, 10, 20, 30, 40].map(v => <text key={v} x={X(v)} y={136} className="tick" textAnchor={v ? v === 40 ? 'end' : 'middle' : 'start'}>{v}</text>)}<Label x={w / 2} y={158} size={16} color={SOFT}>milliseconds</Label>
  </Figure>;
}

const STATES = ['WAITING', 'RAISING', 'DUMPING', 'LOWERING'], EVENTS: [string, (number | null)[]][] = [['X pressed', [1, null, null, null]], ['at the top', [null, 2, null, null]], ['0.5 s passed', [null, null, 3, null]], ['at the bottom', [null, null, null, 0]], ['took too long', [null, 3, null, 0]]];
/** Press an event and see whether this state cares. */
export function LiftStates() {
  const { ref, w, phone } = useWidth(), [s, set] = useState(0), [said, say] = useState('Start by pressing X.'), bw = phone ? 102 : 150, bh = 56, xl = phone ? 4 : 90, xr = w - bw - xl, yt = 18, yb = 176, at: [number, number][] = [[xl, yt], [xr, yt], [xr, yb], [xl, yb]], mid = w / 2, sz = phone ? 14 : 16;
  const press = (i: number) => { const to = EVENTS[i][1][s]; if (to === null) say(`${STATES[s]} doesn't listen for "${EVENTS[i][0]}", so nothing happens.`); else { say(`"${EVENTS[i][0]}" moved it from ${STATES[s]} to ${STATES[to]}.`); set(to); } };
  return <Figure svg={ref} w={w} h={252} label="Four states of a lift: waiting, raising, dumping and lowering, with the event that moves it on" controls={<div className="toggles" role="group" aria-label="Events">{EVENTS.map(([n], i) => <button key={n} className="btn" onClick={() => press(i)}>{n}</button>)}</div>} note={<span aria-live="polite">{said}</span>}>
    {STATES.map((n, i) => <Card key={n} x={at[i][0]} y={at[i][1]} w={bw} h={bh} a={n} size={phone ? 15 : 18} stroke={i === s ? BLUE : '#6a6a6a'} fill={i === s ? '#22303a' : '#1f1f1f'} color={i === s ? INK : SOFT} seed={i + 4} />)}
    <Arrow a={[xl + bw + 5, yt + 28]} b={[xr - 5, yt + 28]} /><Label x={mid} y={yt + 18} size={sz}>X pressed</Label>
    <Arrow a={[xr + bw * (phone ? 0.78 : 0.6), yt + bh + 5]} b={[xr + bw * (phone ? 0.78 : 0.6), yb - 5]} /><Label x={xr + bw * (phone ? 0.78 : 0.6) - 8} y={yt + bh + (phone ? 38 : 56)} anchor="end" size={sz}>at the top</Label>
    <Arrow a={[xr - 5, yb + 28]} b={[xl + bw + 5, yb + 28]} /><Label x={mid} y={yb + 48} size={sz}>0.5 s passed</Label>
    <Arrow a={[xl + bw * 0.3, yb - 5]} b={[xl + bw * 0.3, yt + bh + 5]} /><Label x={xl + bw * 0.3 + 8} y={yt + bh + (phone ? 38 : 56)} anchor="start" size={sz}>at the bottom</Label><Label x={xl + bw * 0.3 + 8} y={yt + bh + (phone ? 56 : 76)} anchor="start" size={sz} color={CORAL}>or too long</Label>
    <Arrow a={[xr - 2, yt + bh + 3]} b={[xl + bw + 3, yb - 4]} stroke={CORAL} dash="6 6" /><Label x={mid + (phone ? 6 : 20)} y={yb - (phone ? 12 : 22)} anchor="start" size={sz} color={CORAL}>took too long</Label>
  </Figure>;
}

/** The same two jobs, with a sleep and without. */
export function SideBySide() {
  const { ref, w, phone } = useWidth(), x0 = phone ? 52 : 74, R = w - 10, X = (v: number) => x0 + v * (R - x0), bar = (a: number, b: number, y: number, c: string, f: string, t?: string, seed = 3) => <><Box x={X(a)} y={y} w={X(b) - X(a)} h={32} stroke={c} fill={f} seed={seed} />{t && <Label x={(X(a) + X(b)) / 2} y={y + 22} size={16}>{t}</Label>}</>;
  const rows = (y: number) => <><Label x={x0 - 10} y={y + 22} anchor="end" size={16} color={SOFT}>drive</Label><Label x={x0 - 10} y={y + 62} anchor="end" size={16} color={SOFT}>arm</Label></>;
  return <Figure svg={ref} w={w} h={286} label="With sleep the drive stops while the arm moves. Without it both run at once">
    <Label x={10} y={24} anchor="start" size={17} color={CORAL}>with sleep()</Label>{rows(38)}{bar(0, 0.3, 38, BLUE, '#22303a')}{bar(0.72, 1, 38, BLUE, '#22303a', undefined, 5)}{bar(0.3, 0.72, 78, GREEN, '#1f3329', 'arm moves')}<Line p={[[X(0.31), 54], [X(0.71), 54]]} stroke={CORAL} dash="5 6" /><Label x={X(0.51)} y={46} size={phone ? 14 : 15} color={CORAL}>sticks ignored</Label>
    <Label x={10} y={166} anchor="start" size={17} color={GREEN}>checked every loop</Label>{rows(180)}{bar(0, 1, 180, BLUE, '#22303a', 'driver still has control', 6)}{bar(0.3, 0.72, 220, GREEN, '#1f3329', 'arm moves', 8)}
    <Arrow a={[x0, 270]} b={[R, 270]} stroke={DIM} /><Label x={x0 - 10} y={275} anchor="end" size={14} color={SOFT}>time</Label>
  </Figure>;
}

/** Who may touch what. */
export function CodeLayers() {
  const { ref, w, phone } = useWidth(), g = phone ? 8 : 24, bw = (w - 8 - 2 * g) / 3, X = (i: number) => 4 + i * (bw + g), mid = w / 2, rw = phone ? 150 : 200;
  return <Figure svg={ref} w={w} h={332} label="OpModes use one Robot object. The Robot holds the parts, and only the parts touch motors and sensors">
    <Card x={mid - rw - g / 2} y={10} w={rw} h={48} a="TeleOp" stroke={BLUE} fill="#22303a" /><Card x={mid + g / 2} y={10} w={rw} h={48} a="Auto" stroke={BLUE} fill="#22303a" seed={4} />
    <Arrow a={[mid - rw / 2, 60]} b={[mid - 34, 92]} /><Arrow a={[mid + rw / 2, 60]} b={[mid + 34, 92]} /><Card x={mid - 75} y={96} w={150} h={48} a="Robot" seed={5} />
    {['Drive', 'Lift', 'Intake'].map((n, i) => <g key={n}><Arrow a={[mid + (i - 1) * 46, 146]} b={[X(i) + bw / 2, 180]} /><Card x={X(i)} y={184} w={bw} h={48} a={n} seed={i + 6} /><Arrow a={[X(i) + bw / 2, 234]} b={[X(i) + bw / 2, 264]} stroke={GREEN} /></g>)}
    <Card x={4} y={268} w={w - 8} h={48} a="motors, servos and sensors" stroke={GREEN} fill="#1f3329" seed={9} />
  </Figure>;
}

/** An invented fault. Three lines on one clock show which came first. */
export function LogStory() {
  const { ref, w, phone } = useWidth(), v = (t: number) => t < 2 ? 0 : t < 4 ? 1 - Math.exp(-(t - 2) / 0.25) : Math.exp(-(t - 4) / 0.3), volts = (t: number) => 12.6 - 2.6 * v(t), power = (t: number) => Math.min(1, 0.78 * 12.6 / volts(t)), speed = (t: number) => 40 * Math.min(1, 0.985 - 0.03 * v(t) + 0.015 * Math.sin(t * 9) * 0.4), T = range(0, 6, 181);
  const a = useAxes(0, 6, 34, 42, w, 128, 0, 0), b = useAxes(0, 6, 0.45, 1.05, w, 128, 0, 104), c = useAxes(0, 6, 9, 13, w, 128, 0, 208), row = (x: typeof a, ys: number[], name: string, f: (t: number) => number, col: string, up: number) => <><path d={`M${x.L} ${x.B}H${x.R}`} stroke="#3a3a3a" />{ys.map(y => <text key={y} x={x.L - 8} y={x.Y(y) + 4} className="tick" textAnchor="end">{y}</text>)}<Curve p={T.map(t => [x.X(t), x.Y(f(t))])} color={col} width={2.3} /><Label x={x.L + 6} y={x.Y(f(0.4)) + up} anchor="start" size={15} color={col}>{name}</Label></>;
  return <Figure svg={ref} w={w} h={352} label="Speed, power and battery voltage on one time line. The voltage drops first" note="An invented example. Speed alone looks like a bad kP. With voltage on the same clock, you can see the battery sag when the lift runs.">
    <rect x={a.X(2)} y={a.T - 6} width={a.X(4) - a.X(2)} height={c.B - a.T + 6} fill={CORAL} opacity={0.08} />
    {row(a, [36, 40], 'speed', speed, BLUE, 26)}{row(b, [0.7, 1], 'power', power, GREEN, 24)}{row(c, [10, 12], phone ? 'volts' : 'battery volts', volts, AMBER, 24)}
    <Label x={(a.X(2) + a.X(4)) / 2} y={c.Y(12.15)} size={phone ? 13 : 15} color={CORAL}>{phone ? 'lift runs' : 'the lift is running'}</Label>
    {[0, 2, 4, 6].map(t => <text key={t} x={c.X(t)} y={c.B + 20} className="tick" textAnchor="middle">{t}</text>)}<Label x={(c.L + c.R) / 2} y={c.B + 40} size={15} color={SOFT}>seconds</Label>
  </Figure>;
}

/** Halve the list until one commit is left. */
export function BisectSteps() {
  const N = 16, { ref, w } = useWidth(), [bad, set] = useState(11), { tried, found } = bisect(N, bad), k = (w - 20) / N, X = (i: number) => 10 + k * (i - 0.5), r = Math.min(11, k * 0.36);
  return <Figure svg={ref} w={w} h={164} label="Sixteen commits. Testing the middle one each time finds the first broken one" controls={<Slide name="First broken commit" value={bad} set={set} min={1} max={N} step={1} />}
    note={<>Found commit <b>{found}</b> in <b>{tried.length} tests</b>. One at a time could take 15. {N} commits never need more than {bisectSteps(N)}.</>}>
    <Label x={10} y={24} anchor="start" size={16} color={SOFT}>oldest</Label><Label x={w - 10} y={24} anchor="end" size={16} color={SOFT}>newest, broken</Label><path d={`M${X(1)} 84H${X(N)}`} stroke="#4a4a4a" strokeWidth={1.4} />
    {range(1, N, N).map(i => { const n = tried.findIndex(t => t.at === i), t = tried[n], c = t ? t.ok ? GREEN : CORAL : '#6a6a6a'; return <g key={i}><Circle x={X(i)} y={84} r={r} stroke={c} fill={t ? t.ok ? '#1f3329' : '#3a2620' : '#1f1f1f'} seed={i} />{t && <Label x={X(i)} y={62} size={16} color={c}>{n + 1}</Label>}</g>; })}
    <Arrow a={[X(found), 134]} b={[X(found), 100]} stroke={CORAL} /><Label x={Math.max(66, Math.min(w - 66, X(found)))} y={154} size={16} color={CORAL}>first broken one</Label>
  </Figure>;
}

/** Keep the thinking apart from the hardware, and a laptop can check it. */
export function TestShell() {
  const { ref, w, phone } = useWidth(), label = 'Sensors feed numbers to plain Java, which gives numbers to motors. A laptop test feeds the same plain Java';
  if (phone) { const x = 6, bw = 150, m = x + bw / 2; return <Figure svg={ref} w={w} h={300} label={label}>
    <Card x={x} y={10} w={bw} h={52} a="read sensors" b="needs a robot" /><Arrow a={[m, 64]} b={[m, 108]} /><Label x={m + 10} y={92} anchor="start" size={15} color={SOFT}>numbers</Label>
    <Card x={x} y={112} w={bw} h={64} a="plain Java" b="decides" stroke={GREEN} fill="#1f3329" seed={4} /><Arrow a={[m, 178]} b={[m, 222]} /><Label x={m + 10} y={206} anchor="start" size={15} color={SOFT}>numbers</Label><Card x={x} y={226} w={bw} h={52} a="set power" b="needs a robot" seed={5} />
    <Card x={w - 106} y={112} w={102} h={64} a="test" b="on a laptop" stroke={BLUE} fill="#22303a" seed={6} /><Arrow a={[w - 109, 144]} b={[x + bw + 5, 144]} stroke={BLUE} />
  </Figure>; }
  return <Figure svg={ref} h={206} label={label}>
    <Card x={10} y={20} w={168} h={66} a="read sensors" b="needs a robot" /><Arrow a={[181, 53]} b={[252, 53]} /><Label x={216} y={42} size={15} color={SOFT}>numbers</Label>
    <Card x={256} y={20} w={168} h={66} a="plain Java" b="decides" stroke={GREEN} fill="#1f3329" seed={4} /><Arrow a={[427, 53]} b={[498, 53]} /><Label x={462} y={42} size={15} color={SOFT}>numbers</Label><Card x={502} y={20} w={168} h={66} a="set power" b="needs a robot" seed={5} />
    <Card x={256} y={134} w={168} h={58} a="test" b="on a laptop" stroke={BLUE} fill="#22303a" seed={6} /><Arrow a={[340, 131]} b={[340, 90]} stroke={BLUE} />
  </Figure>;
}

/** One branch for one job, merged when it works. */
export function BranchFlow() {
  const { ref, w, phone } = useWidth(), X = (v: number) => (phone ? 20 : 40) + v * (w - (phone ? 40 : 80)), y = 70, yb = 150, dot = (x: number, yy: number, c: string, s: number) => <Circle key={x + '-' + yy} x={X(x)} y={yy} r={9} stroke={c} fill={c === GREEN ? '#1f3329' : '#22303a'} seed={s} />;
  return <Figure svg={ref} w={w} h={206} label="A branch leaves main, gets three commits, is tested on the robot and merges back. A tag marks the code used at an event">
    <Line p={[[X(0), y], [X(1), y]]} stroke={GREEN} /><Curve color={BLUE} width={2} p={[[X(0.14), y], [X(0.27), yb], [X(0.65), yb], [X(0.8), y]]} />
    {[0, 0.14, 0.8, 1].map((v, i) => dot(v, y, GREEN, i + 2))}{[0.27, 0.46, 0.65].map((v, i) => dot(v, yb, BLUE, i + 7))}
    <Label x={X(0.45)} y={y - 14} color={GREEN} size={17}>main: always runs</Label><Label x={X(0.46)} y={yb + 36} color={BLUE} size={17}>lift-timeout: one job</Label>
    <Line p={[[X(1), y - 12], [X(1), y - 32]]} stroke={AMBER} /><Label x={w - 4} y={y - 40} anchor="end" color={AMBER} size={16}>tag: event-1</Label><Label x={X(0.82)} y={y + 50} color={SOFT} size={15} anchor="start">merge</Label>
  </Figure>;
}

/** The straight-line motor, from the dyno numbers. */
export function MotorLoad() {
  const { ref, w, phone } = useWidth(), [load, set] = useState(25), a = useAxes(0, 100, 0, 1.12, w, 320), q = load / 100, m = motorAt(q), P = range(0, 1, 61), pk = motorAt(0.5).out, line = (f: (l: number) => number, c: string) => <><Curve p={P.map(l => [a.X(l * 100), a.Y(f(l))])} color={c} /><circle cx={a.X(load)} cy={a.Y(f(q))} r={6} fill={c} /></>;
  return <Figure svg={ref} w={w} h={320} label="Speed falls, current rises and power peaks in the middle as the load on a motor grows" controls={<Slide name="Load" value={load} set={set} min={0} max={100} step={1} unit="%" />}
    note={<><b>{(m.rpm).toFixed(0)} RPM</b>, <b>{m.amps.toFixed(1)} A</b>, <b>{m.out.toFixed(0)} W</b> of useful power and {m.heat.toFixed(0)} W of heat. A straight-line model of a bare goBILDA motor at 12 V.</>}>
    <Axes a={a} xs={[0, 25, 50, 75, 100]} ys={[0, 0.5, 1]} xl="load (% of stall torque)" yl={phone ? '' : 'share of its maximum'} fy={v => v * 100 + '%'} />
    <Line p={[[a.X(load), a.B], [a.X(load), a.Y(1)]]} stroke={DIM} dash="5 6" rough={0.3} />
    {line(l => motorAt(l).rpm / MOTOR.rpm, BLUE)}{line(l => motorAt(l).amps / MOTOR.stall, CORAL)}{line(l => motorAt(l).out / pk, GREEN)}
    <Label x={a.X(49)} y={a.Y(0.22)} anchor="end" size={16} color={BLUE}>speed</Label><Label x={a.X(60)} y={a.Y(0.48)} anchor="start" size={16} color={CORAL}>current</Label><Label x={a.X(50)} y={a.Y(1) - 10} size={16} color={GREEN}>power</Label>
  </Figure>;
}

/** The same lift with every ratio. */
export function RatioRace() {
  const { ref, w, phone } = useWidth(), [g, set] = useState(19.2), [m, setM] = useState(3), L = { m, r: 0.02, h: 0.9 }, a = useAxes(0, 60, 0, 6, w, 320), now = lift(g, L), best = fastest(L), from = best / 2, pts = range(from * 1.02, 60, 300).map(x => [x, lift(x, L).seconds] as [number, number]).filter(p => p[1] <= 6), stuck = !isFinite(now.seconds);
  return <Figure svg={ref} w={w} h={320} label="Time to raise a lift against gear ratio. Too low stalls, and too high is slow" controls={<><Slide name="Gear ratio" value={g} set={set} min={1} max={60} step={0.1} unit=":1" digits={1} /><Slide name="Load" value={m} set={setM} min={0.5} max={8} step={0.5} unit=" kg" digits={1} /></>}
    note={stuck ? <>It <b>stalls</b>. The motor can't hold the load, and draws {MOTOR.stall} A trying. The least it needs is {from.toFixed(1)}:1.</> : <><b>{now.seconds.toFixed(2)} s</b> to raise 0.9 m, at {now.amps.toFixed(1)} A. The fastest ratio is {best.toFixed(1)}:1, at {(lift(best, L).amps + 1e-6).toFixed(1)} A. One motor, a 40 mm spool, no friction.</>}>
    <Axes a={a} xs={[0, 10, 20, 30, 40, 50, 60]} ys={[0, 2, 4, 6]} xl={phone ? 'gear ratio' : 'gear ratio (motor turns per spool turn)'} yl="seconds to the top" />
    <rect x={a.X(0)} y={a.T + 12} width={a.X(from) - a.X(0)} height={a.B - a.T - 12} fill={CORAL} opacity={0.13} />{from > (phone ? 14 : 7) && <Label x={a.X(from / 2)} y={a.Y(3)} size={16} color={CORAL}>stalls</Label>}
    <Curve p={pts.map(([x, y]) => [a.X(x), a.Y(y)])} /><Line p={[[a.X(best), a.B], [a.X(best), a.Y(lift(best, L).seconds) - 58]]} stroke={GREEN} dash="5 6" rough={0.3} /><Label x={a.X(best) + 8} y={a.Y(lift(best, L).seconds) - 50} size={16} color={GREEN} anchor="start">fastest</Label>
    {!stuck && now.seconds <= 6 ? <circle cx={a.X(g)} cy={a.Y(now.seconds)} r={7} fill={AMBER} /> : <circle cx={a.X(g)} cy={a.B} r={7} fill={CORAL} />}
  </Figure>;
}

/** Volts lost inside the battery. */
export function PackSag() {
  const { ref, w, phone } = useWidth(), [mo, setR] = useState(100), [amps, setA] = useState(20), a = useAxes(0, 40, 6, 14, w, 310), v = sag(13, mo / 1000, amps), low = v < 9;
  return <Figure svg={ref} w={w} h={310} label="Battery voltage falls in a straight line as current rises" controls={<><Slide name="Internal resistance" value={mo} set={setR} min={30} max={170} step={5} unit=" mΩ" /><Slide name="Current" value={amps} set={setA} min={0} max={40} step={1} unit=" A" /></>}
    note={<>The robot gets <b>{v.toFixed(1)} V</b>. {(13 - v).toFixed(1)} V is lost inside the pack, which makes {(amps * (13 - v)).toFixed(0)} W of heat there. {amps > 20 ? 'This is over the 20 A fuse rating, so it can only last a moment.' : ''} The 13 V start and the resistance are examples. Measure your own.</>}>
    <Axes a={a} xs={[0, 10, 20, 30, 40]} ys={[6, 8, 10, 12, 14]} xl="amps out of the battery" yl="volts at the robot" />
    <rect x={a.L} y={a.Y(9)} width={a.R - a.L} height={a.B - a.Y(9)} fill={CORAL} opacity={0.09} /><Label x={a.L + 12} y={a.Y(9) + (phone ? 40 : 44)} anchor="start" size={16} color={CORAL}>below 9 V: never</Label>
    <Line p={[[a.X(20), phone ? a.Y(9) : a.B], [a.X(20), a.Y(13.2)]]} stroke={DIM} dash="5 6" rough={0.3} /><Label x={a.X(20) + 8} y={a.Y(13.2) + 4} anchor="start" size={16} color={SOFT}>20 A fuse</Label>
    <Curve p={[[a.X(0), a.Y(13)], [a.X(40), a.Y(sag(13, mo / 1000, 40))]]} /><circle cx={a.X(amps)} cy={a.Y(v)} r={7} fill={low ? CORAL : BLUE} />
  </Figure>;
}

/** Current through a start, a steady run and a jam. */
export function CurrentSpikes() {
  const { ref, w, phone } = useWidth(), [now, setN] = useState(2.6), a = useAxes(0, 3.5, 0, 12, w, 300), T = range(0, 3.5, 701);
  return <Figure svg={ref} w={w} h={300} label="Motor current spikes at the start, settles, then jumps and stays high when the motor jams" controls={<Slide name="Time" value={now} set={setN} min={0} max={3.5} step={0.05} unit=" s" digits={2} />} note={<>At {now.toFixed(2)} s the motor draws <b>{currentAt(now).toFixed(1)} A</b>. Drawn from the straight-line motor model with an example load. The start and the jam reach the same current. Only the jam stays there.</>}>
    <rect x={a.X(RUN.jam)} y={a.T + 10} width={a.X(3.5) - a.X(RUN.jam)} height={a.B - a.T - 10} fill={CORAL} opacity={0.09} /><Axes a={a} xs={[0, 1, 2, 3]} ys={[0, 4, 8, 12]} xl="seconds" yl="amps" />
    <Line p={[[a.L, a.Y(8)], [a.R, a.Y(8)]]} stroke={AMBER} dash="7 7" rough={0.3} /><Label x={a.X(1.55)} y={a.Y(8) - 10} size={16} color={AMBER}>your limit</Label>
    <Curve p={T.map(t => [a.X(t), a.Y(currentAt(t))])} /><circle cx={a.X(now)} cy={a.Y(currentAt(now))} r={7} fill={AMBER} /><Label x={a.X(RUN.start) + 14} y={a.Y(11) + 4} anchor="start" size={16}>start</Label><Label x={a.X(1.6)} y={a.Y(2.4) - 14} size={16}>running</Label><Label x={(a.X(RUN.jam) + a.R) / 2} y={a.Y(phone ? 5 : 5)} size={16} color={CORAL}>jammed</Label>
  </Figure>;
}

/** Position to pulse to angle. The servo is an example that turns 300 degrees over 500 to 2500 microseconds. */
export function ServoPulse() {
  const { ref, w, phone } = useWidth(), [p, set] = useState(0.5), [full, setF] = useState(0), us = full ? pulse(p, 500, 2500) : pulse(p), deg = (us - 500) / 2000 * 300, cw = phone ? w : 420, X = (u: number) => 20 + u / 3000 * (cw - 40), top = 54, base = 134, cx = phone ? w / 2 : 560, cy = phone ? 262 : 104, R = 58, dir = (d: number, r: number): [number, number] => { const t = (240 - d) * Math.PI / 180; return [cx + r * Math.cos(t), cy - r * Math.sin(t)]; }, lo = full ? 0 : 15, hi = full ? 300 : 285;
  return <Figure svg={ref} w={w} h={phone ? 352 : 200} label="A longer pulse turns the servo farther" controls={<><Slide name="setPosition" value={p} set={set} min={0} max={1} step={0.01} digits={2} /><Pick label="Pulse range" of={['600 to 2400 µs', '500 to 2500 µs']} at={full} set={setF} /></>}
    note={<>The pulse lasts <b>{us.toFixed(0)} µs</b> and repeats every 20 ms. This example servo turns 300° over 500 to 2500 µs, so it goes to <b>{deg.toFixed(0)}°</b>. It can reach {hi - lo}° with this range.</>}>
    <Label x={X(0)} y={26} anchor="start" size={16} color={SOFT}>signal wire</Label><Line p={[[X(0), base], [X(150), base], [X(150), top], [X(150) + (X(us) - X(0)), top], [X(150) + (X(us) - X(0)), base], [cw - 10, base]]} stroke={BLUE} width={2.4} rough={0.3} />
    <Arrow a={[X(150) + 40, base + 20]} b={[X(150), base + 20]} stroke={DIM} /><Arrow a={[X(150) + 30, base + 20]} b={[X(150) + X(us) - X(0), base + 20]} stroke={DIM} /><Label x={X(150)} y={base + 44} anchor="start" size={16}>{us.toFixed(0)} µs</Label>
    <Path d={`M${dir(lo, R + 12).join(' ')} A${R + 12} ${R + 12} 0 1 1 ${dir(hi, R + 12).join(' ')}`} stroke={GREEN} /><Circle x={cx} y={cy} r={20} fill={FILL} /><Line p={[dir(deg, 20), dir(deg, R)]} stroke={AMBER} width={6} rough={0.3} /><Label x={cx} y={cy + 86} size={16} color={GREEN}>what it can reach</Label>
  </Figure>;
}

/** Every dot is a connector. */
export function PowerPath() {
  const { ref, w, phone } = useWidth(), label = 'Power goes from the battery through a 20 amp fuse and a switch to the hub, then to motors, servos and sensors', S = [['battery', '12 V'], ['fuse', '20 A'], ['switch', ''], ['hub', '']], dot = (x: number, y: number) => <circle cx={x} cy={y} r={5} fill={AMBER} />;
  if (phone) { const x = 10, bw = 116, L = w - 116; return <Figure svg={ref} w={w} h={330} label={label}>
    {S.map(([a, b], i) => { const y = 12 + i * 78, on = i === 1; return <g key={a}><Card x={x} y={y} w={bw} h={52} a={a} b={b || undefined} seed={i + 2} stroke={on ? CORAL : INK} />{i < 3 && <><Line p={[[x + bw / 2, y + 53], [x + bw / 2, y + 77]]} stroke={CORAL} width={3} />{dot(x + bw / 2, y + 65)}</>}</g>; })}
    {['motors', 'servos', 'sensors'].map((n, i) => { const y = 122 + i * 72, c = i === 2 ? BLUE : CORAL, s: [number, number] = [x + bw + 2, 252 + i * 14], e: [number, number] = [L - 4, y + 23], on = (t: number) => dot(s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t); return <g key={n}><Line p={[s, e]} stroke={c} width={i === 2 ? 1.8 : 3} />{on(0.08)}{on(0.95)}<Card x={L} y={y} w={108} h={46} a={n} stroke={c} seed={i + 7} /></g>; })}
    <Label x={w - 4} y={34} anchor="end" size={15} color={AMBER}>dot = a connector</Label>
  </Figure>; }
  return <Figure svg={ref} h={226} label={label}>
    {S.map(([a, b], i) => <g key={a}><Card x={10 + i * 130} y={78} w={96} h={58} a={a} b={b || undefined} seed={i + 2} stroke={i === 1 ? CORAL : INK} />{i < 3 && <><Line p={[[107 + i * 130, 107], [139 + i * 130, 107]]} stroke={CORAL} width={3} />{dot(123 + i * 130, 107)}</>}</g>)}
    {['motors', 'servos', 'sensors'].map((n, i) => { const y = 16 + i * 74, c = i === 2 ? BLUE : CORAL, s: [number, number] = [498, 90 + i * 17], e: [number, number] = [556, y + 23]; return <g key={n}><Line p={[s, e]} stroke={c} width={i === 2 ? 1.8 : 3} />{dot(s[0] + 6, s[1] + (e[1] - s[1]) * 0.1)}{dot(e[0] - 5, e[1] - (e[1] - s[1]) * 0.09)}<Card x={560} y={y} w={108} h={46} a={n} stroke={c} seed={i + 7} /></g>; })}
    <Label x={12} y={196} anchor="start" size={16} color={AMBER}>dot = a connector, and a place to come loose</Label>
  </Figure>;
}
