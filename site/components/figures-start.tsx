'use client';
/** Moving drawings for the pages a new student reads first. Each plays by itself; the Step slider takes over. */
import { useState, type ReactNode } from 'react';
import { DEMO, EVENTS, STATES, presses, problems, pushed, stateAfter } from '@/lib/start-math';
import { wobble } from '@/lib/see-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, PlayPause, Slide, Pick, useAxes, useClock, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const SOFT = '#a8a8a8', FILL = '#262626', BLUEFILL = '#22303a', GREENFILL = '#1f3329', AMBERFILL = '#2b2619', OFF = '#6a6a6a';
function Card({ x, y, w, h, a, b, size = 17, stroke = INK, fill = FILL, seed, color = INK }: { x: number; y: number; w: number; h: number; a: ReactNode; b?: ReactNode; size?: number; stroke?: string; fill?: string; seed?: number; color?: string }) {
  const m = x + w / 2, c = y + h / 2; return <><Box x={x} y={y} w={w} h={h} stroke={stroke} fill={fill} seed={seed} /><Label x={m} y={b ? c - 3 : c + 6} size={size} color={color}>{a}</Label>{b && <Label x={m} y={c + 17} size={14} color={SOFT}>{b}</Label>}</>;
}
/** A clock cut into n steps. `rest` is the step shown with reduced motion. */
function useSteps(n: number, per: number, rest = n - 1) {
  const view = useWidth(), clock = useClock(view.ref, n * per, (rest + 0.9) * per), i = Math.min(n - 1, Math.floor(clock.t / per));
  const controls = <><PlayPause clock={clock} /><Slide name="Step" value={i + 1} set={v => clock.set((v - 1 + 0.9) * per)} min={1} max={n} step={1} /></>;
  return { ...view, clock, i, part: clock.t / per - i, controls };
}

/** Sense, decide, act, then the robot moves and it all starts again. */
export function ThinkLoop() {
  const { ref, w, i, part, controls } = useSteps(12, 0.8, 3), at = i % 4, loops = Math.floor(i / 4) + (at === 3 ? part : 0), g = w < 560 ? 14 : 36, bw = (w - 8 - 2 * g) / 3, x0 = 30, hop = (w - 2 * x0) / 3;
  const S = [['Sense', BLUE, BLUEFILL], ['Decide', AMBER, AMBERFILL], ['Act', GREEN, GREENFILL]], said = ['read each sensor once', 'turn numbers into powers', 'send the powers', 'the robot moves, unwatched'];
  return <Figure svg={ref} w={w} h={220} label="A loop: sense, decide, act, then the robot moves a little and it starts again" controls={controls}>
    {S.map(([a, c, f], k) => <g key={a}><Card x={4 + k * (bw + g)} y={8} w={bw} h={52} a={a} stroke={at === k ? c : OFF} fill={at === k ? f : '#1f1f1f'} color={at === k ? INK : SOFT} size={19} seed={k + 3} />{k < 2 && <Arrow a={[6 + bw + k * (bw + g), 34]} b={[2 + (k + 1) * (bw + g), 34]} stroke={DIM} />}</g>)}
    <Label x={w / 2} y={92} color={at === 3 ? AMBER : SOFT}>{said[at]}</Label>
    <Line p={[[x0, 168], [w - x0, 168]]} stroke={DIM} />{[0, 1, 2, 3].filter(k => k <= loops + 0.01).map(k => <circle key={k} cx={x0 + k * hop} cy={168} r={5} fill={BLUE} />)}
    <g transform={`translate(${x0 + loops * hop} 140)`}><Box x={-18} y={-16} w={36} h={30} fill={FILL} stroke={at === 3 ? AMBER : INK} /></g>
    <Label x={w / 2} y={206} size={15} color={BLUE}>each dot is one look at the sensors</Label>
  </Figure>;
}

/** Push it forward, push it left, turn it left, and watch which number goes up. */
export function SignDrive() {
  const { ref, w, i, part, controls } = useSteps(3, 1.8, 2), [field, setF] = useState(0), v = pushed(i + Math.min(1, part * 1.3)), phone = w < 560;
  const cx = phone ? w / 2 : 220, cy = 160, far = 70, px = field ? cx - 35 + v.x / 300 * far : cx + 35 - v.y / 300 * far, py = field ? cy + 35 - v.y / 300 * far : cy + 35 - v.x / 300 * far;
  const said = field ? ['move it right', 'move it away from the red wall', 'turn it left'] : ['push it forward', 'push it left', 'turn it left'];
  const rows: [string, string][] = [['x', `${v.x.toFixed(0)} mm`], ['y', `${v.y.toFixed(0)} mm`], ['heading', `${v.heading.toFixed(0)}°`]];
  return <Figure svg={ref} w={w} h={phone ? 372 : 290} label="A robot is pushed forward, then left, then turned left. x, then y, then heading go up" controls={<><Pick label="Whose axes" of={['On the robot (Pinpoint)', 'On the field']} at={field} set={setF} />{controls}</>}>
    <Label x={cx} y={24} color={AMBER}>{said[i]}</Label>
    {field ? <><Line p={[[cx - 105, 262], [cx + 105, 262]]} stroke={CORAL} width={4} /><Label x={cx} y={283} size={15} color={CORAL}>red wall</Label></> : null}
    <Arrow a={[field ? cx - 100 : cx + 110, cy + 75]} b={field ? [cx - 30, cy + 75] : [cx + 110, cy + 5]} stroke={BLUE} /><Label x={field ? cx - 25 : cx + 110} y={field ? cy + 80 : cy - 5} anchor={field ? 'start' : 'middle'} size={15} color={BLUE}>+x</Label>
    <Arrow a={field ? [cx - 100, cy + 75] : [cx + 110, cy + 75]} b={field ? [cx - 100, cy + 5] : [cx + 40, cy + 75]} stroke={GREEN} /><Label x={field ? cx - 100 : cx + 30} y={field ? cy - 5 : cy + 80} anchor={field ? 'middle' : 'end'} size={15} color={GREEN}>+y</Label>
    <g transform={`translate(${px} ${py}) rotate(${-v.heading - (field ? -90 : 0)})`}><Box x={-24} y={-24} w={48} h={48} fill={FILL} /><Line p={[[-10, 4], [0, -13], [10, 4]]} stroke={AMBER} width={2.6} /></g>
    {rows.map(([n, s], k) => { const x = phone ? w * (k + 0.5) / 3 : 480, y = phone ? 320 : 95 + k * 60; return <g key={n}><Label x={x} y={y} color={i === k ? AMBER : SOFT} size={16}>{n}</Label><Label x={x} y={y + 24} color={i === k ? AMBER : INK} size={20}>{s}</Label></g>; })}
  </Figure>;
}

/** INIT, START, STOP, and which method the SDK is calling. */
export function OpModeRun() {
  const { ref, w, phone, i, controls } = useSteps(8, 1.1, 4), P = ['init()', 'init_loop()', 'start()', 'loop()', 'stop()'], m = [0, 1, 1, 2, 3, 3, 3, 4][i], count = i === 2 ? 2 : i >= 4 && i <= 6 ? i - 3 : 0;
  const button = i < 3 ? 0 : i < 7 ? 1 : 2, B = ['INIT', 'START', 'STOP'], linear = ['code above waitForStart()', 'while (opModeInInit())', 'just after waitForStart()', 'while (opModeIsActive())', 'code after that loop'][m];
  const at = (k: number): [number, number] => phone ? [8, 64 + k * 58] : [14 + [0, 110, 262, 372, 524][k], 98], W = (k: number) => phone ? w - 16 : [96, 138, 96, 138, 120][k];
  return <Figure svg={ref} w={w} h={phone ? 356 : 176} label="INIT calls init once, then init_loop again and again. START calls start once, then loop again and again. STOP calls stop once" controls={controls} note={<>Same moment in a <code>LinearOpMode</code>: <code>{linear}</code></>}>
    {B.map((n, k) => { const bw = phone ? (w - 32) / 3 : 130, x = phone ? 8 + k * (bw + 8) : [57, 275, 519][k]; return <Card key={n} x={x} y={8} w={bw} h={38} a={n} stroke={button === k ? AMBER : OFF} fill={button === k ? AMBERFILL : '#1f1f1f'} color={button === k ? AMBER : SOFT} seed={k + 11} />; })}
    {P.map((n, k) => { const [x, y] = at(k), on = k === m; return <g key={n}><Card x={x} y={y} w={W(k)} h={phone ? 44 : 60} a={on && count ? `${n} ×${count}` : n} stroke={on ? BLUE : OFF} fill={on ? BLUEFILL : '#1f1f1f'} color={on ? INK : SOFT} seed={k + 2} />{k < 4 && (phone ? <Arrow a={[w / 2, y + 45]} b={[w / 2, y + 57]} stroke={DIM} /> : <Arrow a={[x + W(k) + 2, 128]} b={[at(k + 1)[0] - 2, 128]} stroke={DIM} />)}</g>; })}
  </Figure>;
}

const DOWN = Array.from({ length: 12 }, (_, i) => i >= 2 && i <= 6), PRESSED = presses(DOWN);
/** One press held for five loops: flipping while held, against flipping on the edge. */
export function PressOnce() {
  const { ref, w, phone, i, controls } = useSteps(12, 0.55), x0 = 12, k = (w - 2 * x0) / 12, X = (n: number) => x0 + k * (n + 0.5), r = Math.min(13, k * 0.36);
  const row = (y: number, on: (n: number) => boolean, col: string, name: string) => <><Label x={x0} y={y - 22} anchor="start" size={phone ? 15 : 16} color={col}>{name}</Label>{DOWN.map((_, n) => <Circle key={n} x={X(n)} y={y} r={r} stroke={n <= i && on(n) ? col : OFF} fill={n <= i && on(n) ? col : '#1f1f1f'} seed={n + 2} />)}</>;
  return <Figure svg={ref} w={w} h={262} label="The button is held for five loops. Flipping while held changes the intake five times. Flipping on the press changes it once" controls={controls} note={<>One circle is one loop. A filled circle under the button means down, or intake on. Loop {i + 1}.</>}>
    {row(48, n => DOWN[n], BLUE, 'button A held down')}
    {row(130, n => PRESSED[n].held, CORAL, phone ? 'if (a): flickers' : 'if (gamepad1.a): the intake flickers')}
    {row(212, n => PRESSED[n].edge, GREEN, phone ? 'if (aWasPressed()): once' : 'if (gamepad1.aWasPressed()): flips once')}
    <Line p={[[X(i), 66], [X(i), 100]]} stroke={AMBER} /><Line p={[[X(i), 230], [X(i), 252]]} stroke={AMBER} />
  </Figure>;
}

/** A lift's four states, stepping by themselves until an event is pressed. */
export function LiftRun() {
  const { ref, w, phone, clock, i, controls } = useSteps(DEMO.length + 1, 1.4, 1), [mine, setMine] = useState<{ s: number; said: string } | null>(null);
  const hand = !clock.playing && mine, s = hand ? mine.s : stateAfter(i), ev = hand || i === 0 ? -1 : DEMO[i - 1], before = stateAfter(Math.max(0, i - 1)), ignored = ev >= 0 && EVENTS[ev][1][before] === null;
  const said = hand ? mine.said : ev < 0 ? 'Waiting for X.' : ignored ? `${STATES[before]} doesn't listen for "${EVENTS[ev][0]}", so nothing happens.` : `"${EVENTS[ev][0]}" moved it from ${STATES[before]} to ${STATES[s]}.`;
  const press = (e: number) => { const to = EVENTS[e][1][s]; clock.stop(); setMine({ s: to ?? s, said: to === null ? `${STATES[s]} doesn't listen for "${EVENTS[e][0]}", so nothing happens.` : `"${EVENTS[e][0]}" moved it from ${STATES[s]} to ${STATES[to]}.` }); };
  const bw = phone ? 102 : 150, xl = phone ? 4 : 90, xr = w - bw - xl, yt = 18, yb = 176, at: [number, number][] = [[xl, yt], [xr, yt], [xr, yb], [xl, yb]], mid = w / 2, sz = phone ? 14 : 16, lit = (e: number, c = INK) => ev === e && !ignored ? AMBER : c;
  return <Figure svg={ref} w={w} h={252} label="Four states of a lift: waiting, raising, dumping and lowering, with the event that moves it on" note={<span aria-live={clock.playing ? 'off' : 'polite'}>{said}</span>}
    controls={<><div className="toggles" role="group" aria-label="Events">{EVENTS.map(([n], e) => <button type="button" key={n} className="btn" onClick={() => press(e)}>{n}</button>)}</div>{controls}</>}>
    {STATES.map((n, k) => <Card key={n} x={at[k][0]} y={at[k][1]} w={bw} h={56} a={n} size={phone ? 15 : 18} stroke={k === s ? BLUE : OFF} fill={k === s ? BLUEFILL : '#1f1f1f'} color={k === s ? INK : SOFT} seed={k + 4} />)}
    <Arrow a={[xl + bw + 5, yt + 28]} b={[xr - 5, yt + 28]} stroke={lit(0)} /><Label x={mid} y={yt + 18} size={sz} color={lit(0)}>X pressed</Label>
    <Arrow a={[xr + bw * 0.7, yt + 61]} b={[xr + bw * 0.7, yb - 5]} stroke={lit(1)} /><Label x={xr + bw * 0.7 - 8} y={yt + (phone ? 94 : 112)} anchor="end" size={sz} color={lit(1)}>at the top</Label>
    <Arrow a={[xr - 5, yb + 28]} b={[xl + bw + 5, yb + 28]} stroke={lit(2)} /><Label x={mid} y={yb + 48} size={sz} color={lit(2)}>0.5 s passed</Label>
    <Arrow a={[xl + bw * 0.3, yb - 5]} b={[xl + bw * 0.3, yt + 61]} stroke={lit(3)} /><Label x={xl + bw * 0.3 + 8} y={yt + (phone ? 94 : 112)} anchor="start" size={sz} color={lit(3)}>at the bottom</Label><Label x={xl + bw * 0.3 + 8} y={yt + (phone ? 113 : 132)} anchor="start" size={sz} color={lit(3, CORAL)}>or too long</Label>
    <Arrow a={[xr - 2, yt + 59]} b={[xl + bw + 3, yb - 4]} stroke={lit(4, CORAL)} dash="6 6" /><Label x={mid + (phone ? 6 : 20)} y={yb - (phone ? 12 : 22)} anchor="start" size={sz} color={lit(4, CORAL)}>took too long</Label>
  </Figure>;
}

/** Time sweeps across the same two jobs, with a sleep and without. */
export function BothJobs() {
  const { ref, w, phone, i, part, controls } = useSteps(20, 0.3), now = (i + part) / 20, x0 = phone ? 52 : 74, R = w - 10, X = (v: number) => x0 + v * (R - x0), asleep = now > 0.3 && now < 0.72;
  const bar = (a: number, b: number, y: number, c: string, f: string, seed: number) => <><Box x={X(a)} y={y} w={X(b) - X(a)} h={32} stroke={OFF} seed={seed} />{now > a && <rect x={X(a)} y={y + 2} width={X(Math.min(now, b)) - X(a)} height={28} rx={8} fill={f} stroke={c} />}</>;
  const rows = (y: number) => <><Label x={x0 - 10} y={y + 22} anchor="end" size={16} color={SOFT}>drive</Label><Label x={x0 - 10} y={y + 62} anchor="end" size={16} color={SOFT}>arm</Label></>;
  return <Figure svg={ref} w={w} h={270} label="With sleep the driver is ignored while the arm moves. Without it both run at once" controls={controls}>
    <Label x={10} y={24} anchor="start" color={CORAL}>with sleep()</Label>{rows(38)}{bar(0, 0.3, 38, BLUE, BLUEFILL, 3)}{bar(0.72, 1, 38, BLUE, BLUEFILL, 5)}{bar(0.3, 0.72, 78, GREEN, GREENFILL, 4)}<Label x={X(0.51)} y={60} size={phone ? 14 : 16} color={asleep ? CORAL : OFF}>sticks ignored</Label>
    <Label x={10} y={158} anchor="start" color={GREEN}>checked every loop</Label>{rows(172)}{bar(0, 1, 172, BLUE, BLUEFILL, 6)}{bar(0.3, 0.72, 212, GREEN, GREENFILL, 8)}
    <Line p={[[X(now), 32], [X(now), 252]]} stroke={AMBER} /><Label x={x0 - 10} y={262} anchor="end" size={14} color={SOFT}>time</Label>
  </Figure>;
}

/** A request travels down through the layers to one motor. */
export function RequestPath() {
  const { ref, w, phone, i, part, controls } = useSteps(8, 0.8, 2), who = i < 4 ? 0 : 1, step = i % 4, g = phone ? 8 : 24, bw = (w - 8 - 2 * g) / 3, X = (k: number) => 4 + k * (bw + g), mid = w / 2, rw = phone ? 140 : 200;
  const top: [number, number] = [who ? mid + g / 2 + rw / 2 : mid - rw / 2 - g / 2, 58], stops: [number, number][] = [top, [mid, 96], [X(1) + bw / 2, 184], [X(1) + bw / 2, 268]], a = stops[step], b = stops[Math.min(3, step + 1)], e = Math.min(1, part * 1.4);
  const on = (k: number) => k === step;
  return <Figure svg={ref} w={w} h={320} label="TeleOp or Auto asks the Robot object, which asks the Lift, and only the Lift touches its motor" controls={controls} note={<>{who ? 'Auto' : 'TeleOp'} asks for <code>lift.goTo(TOP)</code>. Only <code>Lift</code> touches the motor.</>}>
    {['TeleOp', 'Auto'].map((n, k) => <Card key={n} x={k ? mid + g / 2 : mid - rw - g / 2} y={10} w={rw} h={48} a={n} stroke={on(0) && who === k ? AMBER : OFF} fill={on(0) && who === k ? AMBERFILL : '#1f1f1f'} seed={k + 3} />)}
    <Arrow a={[mid - rw / 2, 60]} b={[mid - 34, 92]} stroke={DIM} /><Arrow a={[mid + rw / 2, 60]} b={[mid + 34, 92]} stroke={DIM} /><Card x={mid - 75} y={96} w={150} h={48} a="Robot" stroke={on(1) ? AMBER : OFF} fill={on(1) ? AMBERFILL : '#1f1f1f'} seed={5} />
    {['Drive', 'Lift', 'Intake'].map((n, k) => <g key={n}><Arrow a={[mid + (k - 1) * 46, 146]} b={[X(k) + bw / 2, 180]} stroke={DIM} /><Card x={X(k)} y={184} w={bw} h={48} a={n} stroke={on(2) && k === 1 ? AMBER : OFF} fill={on(2) && k === 1 ? AMBERFILL : '#1f1f1f'} seed={k + 6} /><Arrow a={[X(k) + bw / 2, 234]} b={[X(k) + bw / 2, 264]} stroke={DIM} /></g>)}
    <Card x={4} y={268} w={w - 8} h={48} a={on(3) ? 'the lift motor moves' : 'motors, servos and sensors'} stroke={on(3) ? GREEN : OFF} fill={on(3) ? GREENFILL : '#1f1f1f'} seed={9} />
    {step < 3 && <circle cx={a[0] + (b[0] - a[0]) * e} cy={a[1] + (b[1] - a[1]) * e} r={7} fill={AMBER} />}
  </Figure>;
}

/** An invented fault, drawn as it happens. Three lines on one clock show what changed together. */
export function LogPlay() {
  const { ref, w, phone, i, part, controls } = useSteps(30, 0.2), now = (i + part) / 5;
  const v = (t: number) => t < 2 ? 0 : t < 4 ? 1 - Math.exp(-(t - 2) / 0.25) : Math.exp(-(t - 4) / 0.3), volts = (t: number) => 12.6 - 2.6 * v(t), power = (t: number) => Math.min(1, 0.78 * 12.6 / volts(t)), speed = (t: number) => 40 * Math.min(1, 0.985 - 0.03 * v(t) + 0.006 * Math.sin(t * 9)), T = Array.from({ length: 181 }, (_, k) => k / 30);
  const a = useAxes(0, 6, 34, 42, w, 128, 0, 0), b = useAxes(0, 6, 0.45, 1.05, w, 128, 0, 104), c = useAxes(0, 6, 9, 13, w, 128, 0, 208);
  const row = (x: typeof a, ys: number[], name: string, f: (t: number) => number, col: string, up: number) => <><path d={`M${x.L} ${x.B}H${x.R}`} stroke="#3a3a3a" />{ys.map(y => <text key={y} x={x.L - 8} y={x.Y(y) + 4} className="tick" textAnchor="end">{y}</text>)}<Curve p={T.filter(t => t <= now + 0.01).map(t => [x.X(t), x.Y(f(t))])} color={col} width={2.3} /><Label x={x.L + 6} y={x.Y(f(0.4)) + up} anchor="start" size={15} color={col}>{name}</Label></>;
  return <Figure svg={ref} w={w} h={352} label="Speed, power and battery voltage on one time line. When the lift runs, voltage sags, power rises and speed dips" controls={controls} note="An invented example. Speed alone looks like a bad kP. With voltage on the same clock, you can see the battery sag when the lift runs.">
    {now > 2 && <rect x={a.X(2)} y={a.T - 6} width={a.X(Math.min(now, 4)) - a.X(2)} height={c.B - a.T + 6} fill={CORAL} opacity={0.08} />}
    {row(a, [36, 40], 'speed', speed, BLUE, 26)}{row(b, [0.7, 1], 'power', power, GREEN, 24)}{row(c, [10, 12], phone ? 'volts' : 'battery volts', volts, AMBER, 24)}
    {now > 2.3 && <Label x={(a.X(2) + a.X(4)) / 2} y={c.Y(12.15)} size={phone ? 13 : 15} color={CORAL}>{phone ? 'lift runs' : 'the lift is running'}</Label>}
    <path d={`M${a.X(now)} ${a.T - 6}V${c.B}`} stroke="#555" />{[0, 2, 4, 6].map(t => <text key={t} x={c.X(t)} y={c.B + 20} className="tick" textAnchor="middle">{t}</text>)}<Label x={(c.L + c.R) / 2} y={c.B + 40} size={15} color={SOFT}>seconds</Label>
  </Figure>;
}

/** The robot and a laptop test feed the same plain Java. */
export function NumbersFlow() {
  const { ref, w, phone, i, part, controls } = useSteps(4, 1.2, 3), test = i >= 2, e = Math.min(1, part * 1.3), bw = phone ? (w - 40) / 3 : 168, X = (k: number) => 4 + k * (bw + (w - 8 - 3 * bw) / 2), mid = X(1) + bw / 2;
  const from: [number, number] = i === 0 ? [X(0) + bw, 53] : i === 1 ? [X(1) + bw, 53] : i === 2 ? [mid - 24, 134] : [mid + 24, 90], to: [number, number] = i === 0 ? [X(1), 53] : i === 1 ? [X(2), 53] : i === 2 ? [mid - 24, 90] : [mid + 24, 134], x = from[0] + (to[0] - from[0]) * e, y = from[1] + (to[1] - from[1]) * e;
  const card = (k: number, a: string, b: string, on: boolean, c: string, f: string) => <Card x={X(k)} y={20} w={bw} h={66} a={a} b={b} size={phone ? 15 : 17} stroke={on ? c : OFF} fill={on ? f : '#1f1f1f'} seed={k + 3} />;
  return <Figure svg={ref} w={w} h={206} label="Sensors give numbers to plain Java, which gives numbers to motors. A laptop test gives the same plain Java a number and checks the answer" controls={controls} note={['On the robot, a sensor gives a number.', 'The plain Java answers, and a motor gets it.', 'On a laptop, the test gives 340 degrees.', 'The same Java must answer -20. If not, the test fails.'][i]}>
    {card(0, phone ? 'sensors' : 'read sensors', phone ? 'robot' : 'needs a robot', i === 0, BLUE, BLUEFILL)}<Arrow a={[X(0) + bw + 2, 53]} b={[X(1) - 2, 53]} stroke={DIM} />
    {card(1, 'plain Java', 'decides', true, GREEN, GREENFILL)}<Arrow a={[X(1) + bw + 2, 53]} b={[X(2) - 2, 53]} stroke={DIM} />{card(2, phone ? 'motors' : 'set power', phone ? 'robot' : 'needs a robot', i === 1, BLUE, BLUEFILL)}
    <Card x={X(1)} y={134} w={bw} h={58} a="test" b="on a laptop" stroke={test ? AMBER : OFF} fill={test ? AMBERFILL : '#1f1f1f'} seed={6} /><Arrow a={[mid - 24, 131]} b={[mid - 24, 90]} stroke={DIM} /><Arrow a={[mid + 24, 90]} b={[mid + 24, 131]} stroke={DIM} />
    <circle cx={x} cy={y} r={6} fill={test ? AMBER : BLUE} />{test && <Label x={i === 2 ? mid - 34 : mid + 34} y={118} anchor={i === 2 ? 'end' : 'start'} color={AMBER}>{i === 2 ? '340' : '−20 ✓'}</Label>}
  </Figure>;
}

/** A branch grows, is tested, merges and gets a tag, with the command for each step. */
export function BranchMerge() {
  const { ref, w, phone, i, controls } = useSteps(8, 1.3), X = (v: number) => (phone ? 20 : 40) + v * (w - (phone ? 40 : 80)), y = 70, yb = 150, dot = (v: number, yy: number, c: string, s: number) => <Circle x={X(v)} y={yy} r={9} stroke={c} fill={c === GREEN ? GREENFILL : BLUEFILL} seed={s} />;
  const cmd = ['main works on the robot', 'git switch -c lift-timeout', 'git commit', 'git commit', 'git commit', 'test on the robot', 'merge the pull request', 'git tag event-1'];
  return <Figure svg={ref} w={w} h={206} label="A branch leaves main, gets three commits, is tested on the robot and merges back. A tag marks the code used at an event" controls={controls} note={<>Now: <code>{cmd[i]}</code></>}>
    <Line p={[[X(0), y], [X(i >= 6 ? 0.8 : 0.14), y]]} stroke={GREEN} />{dot(0, y, GREEN, 2)}{dot(0.14, y, GREEN, 3)}<Label x={X(0)} y={y - 22} anchor="start" color={GREEN}>main</Label>
    {i >= 1 && <><Curve color={BLUE} width={2} p={[[X(0.14), y], [X(0.27), yb], [X(i >= 4 ? 0.65 : i >= 3 ? 0.46 : 0.27), yb]]} /><Label x={X(0.27)} y={yb + 34} anchor="start" color={BLUE}>lift-timeout</Label></>}
    {[0.27, 0.46, 0.65].map((v, k) => i >= k + 2 && <g key={v}>{dot(v, yb, BLUE, k + 7)}</g>)}
    {i === 5 && <Label x={X(0.65)} y={yb - 22} size={16} color={AMBER}>tested?</Label>}
    {i >= 6 && <><Curve color={BLUE} width={2} p={[[X(0.65), yb], [X(0.8), y]]} />{dot(0.8, y, GREEN, 4)}<Label x={X(0.8) + 12} y={y + 30} anchor="start" size={16} color={SOFT}>merged</Label></>}
    {i >= 7 && <><Line p={[[X(0.8), y - 12], [X(0.8), y - 40]]} stroke={AMBER} /><Label x={X(0.8) + 6} y={y - 46} anchor="end" size={16} color={AMBER}>event-1</Label></>}
  </Figure>;
}

/** Five checks passed one after another. Amber ones need a person. */
export function CheckClimb() {
  const { ref, w, phone, i, controls } = useSteps(5, 1.6), c = [['Compiles', 'agent', 'valid Java'], ['Laptop test', 'agent', 'the logic'], ['Replay', 'agent', 'the bad run'], ['Bench', 'you', 'wheels up'], ['Robot run', 'you', 'the number']];
  const look = (who: string, k: number) => ({ stroke: k > i ? OFF : who === 'you' ? AMBER : BLUE, fill: k > i ? '#1f1f1f' : who === 'you' ? AMBERFILL : BLUEFILL, seed: k + 2 });
  const note = i < 4 ? <>Passed: {c[i][0].toLowerCase()}. Not passed yet: {c[i + 1][0].toLowerCase()}. So it isn't "fixed" yet.</> : <>All five passed. Now you can say "fixed".</>;
  return <Figure svg={ref} w={w} h={phone ? 342 : 270} label="Five checks, each proving more than the last" controls={controls} note={note}>
    {c.map(([n, who, what], k) => { if (phone) { const bw = w * (0.52 + k * 0.12) - 6, y = 8 + (4 - k) * 54; return <g key={n}><Box x={3} y={y} w={bw} h={48} {...look(who, k)} /><Label x={16} y={y + 21} anchor="start" size={17} color={k > i ? SOFT : INK}>{n}</Label><Label x={16} y={y + 40} size={14} anchor="start" color={SOFT}>{what}</Label></g>; }
      const x = 14 + k * 132, y = 178 - k * 34; return <g key={n}><Box x={x} y={y} w={120} h={250 - y} {...look(who, k)} /><Label x={x + 60} y={y + 27} color={k > i ? SOFT : INK}>{n}</Label><Label x={x + 60} y={y + 50} size={15} color={SOFT}>{what}</Label></g>; })}
    <Label x={phone ? 4 : 16} y={phone ? 300 : 36} color={BLUE} anchor="start" size={17}>blue: your agent can do it</Label><Label x={phone ? 4 : 16} y={phone ? 326 : 62} color={AMBER} anchor="start" size={17}>amber: a person has to</Label>
  </Figure>;
}

/** Shots land one at a time on four targets, then the average shows. */
export function ShotsLand() {
  const { ref, w, phone, i, controls } = useSteps(7, 0.8, 6), R = phone ? 52 : 60, cx = (k: number) => phone ? w * (k % 2 ? 0.75 : 0.25) : 86 + k * 169, cy = (k: number) => phone ? 66 + Math.floor(k / 2) * 182 : 74;
  const tight = [[-8, 5], [6, -7], [9, 6], [-4, -9], [2, 3]], wide = [[-36, 14], [28, -30], [31, 26], [-20, -34], [-3, 24]];
  const all: [string, string, number[][], number, number, string][] = [['tight, on target', 'done', tight, 0, 0, GREEN], ['tight, off target', 'fix one number', tight, 28, -24, AMBER], ['loose, centered', 'find the wobble', wide, 0, 0, AMBER], ['loose, off target', 'find the wobble', wide.map(([x, y]) => [x * 0.72, y * 0.72]), 20, 18, CORAL]];
  return <Figure svg={ref} w={w} h={phone ? 356 : 196} label="Four targets: tight or loose groups, on or off the center, and what to do for each" controls={controls} note={i >= 5 ? 'The ring is the average shot. Its distance from the center is the bias.' : `Shot ${i + 1} of 5.`}>
    {all.map(([n, what, p, dx, dy, c], k) => { const at = ([x, y]: number[]) => [cx(k) + (x + dx) * R / 60, cy(k) + (y + dy) * R / 60], mean = at([0, 1].map(d => p.reduce((s, q) => s + q[d], 0) / p.length));
      return <g key={n}><Circle x={cx(k)} y={cy(k)} r={R} stroke={DIM} seed={k + 2} /><Circle x={cx(k)} y={cy(k)} r={R * 0.55} stroke="#4a4a4a" seed={k + 5} /><circle cx={cx(k)} cy={cy(k)} r={3} fill={DIM} />{p.slice(0, i + 1).map((q, j) => <circle key={j} cx={at(q)[0]} cy={at(q)[1]} r={4.5} fill={c} />)}{i >= 5 && <circle cx={mean[0]} cy={mean[1]} r={9} fill="none" stroke={INK} strokeWidth={1.8} />}
        <Label x={cx(k)} y={cy(k) + R + 26} size={16}>{n}</Label><Label x={cx(k)} y={cy(k) + R + 47} size={15} color={i >= 5 ? c : OFF}>{what}</Label></g>; })}
  </Figure>;
}

/** A bad command falls until one layer stops it. */
export function LayerCatch() {
  const { ref, w, phone, i, part, controls } = useSteps(4, 2.2, 1), x = phone ? 4 : 60, W = w - 2 * x;
  const rows: [string, string, string][] = [['soft limit', 'code won’t ask for more', BLUE], ['time limit', 'code gives up', BLUE], ['hard stop', 'the frame blocks it', GREEN], ['person on stop', 'watches the robot', AMBER]];
  const said = ['The soft limit catches it. Nothing else is needed.', 'The encoder started in the wrong place, so the soft limit is wrong too. The time limit catches it.', 'The code is stuck or wrong. The frame catches it.', 'Everything else failed, or there is no hard stop here. A person presses stop.'][i];
  const fall = Math.min(1, part * 1.6), dot = 6 + fall * i * 64;
  return <Figure svg={ref} w={w} h={272} label="Four layers of protection: soft limit, time limit, hard stop and a person on stop" controls={controls} note={said}>
    {rows.map(([n, what, c], k) => { const y = 12 + k * 64, got = k === i && fall === 1, missed = k < i && dot > y; return <g key={n}><Box x={x} y={y} w={W} h={46} stroke={got ? c : missed ? CORAL : OFF} fill={got ? '#2a2a2a' : '#1f1f1f'} dash={missed ? '6 6' : undefined} seed={k + 3} /><Label x={x + 14} y={y + (phone ? 20 : 29)} anchor="start" color={missed ? CORAL : c} size={phone ? 17 : 18}>{n}</Label><Label x={phone ? x + 14 : x + W - 14} y={y + (phone ? 39 : 29)} anchor={phone ? 'start' : 'end'} size={phone ? 15 : 17} color={SOFT}>{missed ? 'missed it' : what}</Label></g>; })}
    <circle cx={w / 2 + (phone ? 40 : 0)} cy={dot + 5} r={9} fill={CORAL} />
  </Figure>;
}

const SEEN = [52, 31, 44, 28, 47, 55, 26, 40, 36, 49, 33, 39];
/** Matches arrive one by one and the range narrows. */
export function MatchByMatch() {
  const { ref, w, phone, i, controls } = useSteps(12, 0.8, 3), n = i + 1, a = useAxes(0, 13, 0, 80, w, 300), mid = 40, sd = 12, band = (k: number) => 2 * wobble(sd, k), up = Array.from({ length: 80 }, (_, k) => 1 + k * 11 / 79);
  return <Figure svg={ref} w={w} h={300} label="The range a team's true average could be in, narrowing as you watch more matches" controls={controls} note={<>After <b>{n}</b> match{n > 1 ? 'es' : ''}: 40, give or take <b>{band(n).toFixed(0)}</b>. An invented team that averages 40 with a spread of 12.</>}>
    <Axes a={a} xs={[1, 2, 4, 6, 8, 10, 12]} ys={[0, 20, 40, 60, 80]} xl="matches watched" yl={phone ? '' : 'points a match'} />
    <path d={'M' + [...up.map(k => [a.X(k), a.Y(mid + band(k))]), ...up.slice().reverse().map(k => [a.X(k), a.Y(mid - band(k))])].map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z'} fill={BLUE} opacity={0.13} />
    <Line p={[[a.X(1), a.Y(mid)], [a.X(12), a.Y(mid)]]} stroke={DIM} dash="7 7" />{SEEN.slice(0, n).map((v, k) => <circle key={k} cx={a.X(k + 1)} cy={a.Y(v)} r={4.5} fill={BLUE} />)}
    <path d={`M${a.X(n)} ${a.Y(mid + band(n))}V${a.Y(mid - band(n))}`} stroke={AMBER} strokeWidth={2.4} /><Label x={a.X(n) + (n < 11 ? 8 : -8)} y={a.Y(mid + band(n)) - 6} anchor={n < 11 ? 'start' : 'end'} color={AMBER}>±{band(n).toFixed(0)}</Label>
  </Figure>;
}

/** The example notebook entry, filling in one box at a time. */
export function EntryBuild() {
  const { ref, w, phone, i, controls } = useSteps(5, 1.8), bw = phone ? w - 8 : 116;
  const s: [string, string, string][] = [['problem', CORAL, '6 of 20 pickups failed'], ['idea', INK, 'softer wheels, not slower speed or a wider opening'], ['test', BLUE, '20 pickups before, 20 after, same battery'], ['result', AMBER, '6 failed before, 2 after'], ['decision', GREEN, 'keep them, and run 20 more']];
  return <Figure svg={ref} w={w} h={phone ? 304 : 84} label="A notebook entry that works as evidence: problem, idea, test, result, decision" controls={controls} note={<><b>{s[i][0]}:</b> {s[i][2]}</>}>
    {s.map(([n, c], k) => { const x = phone ? 4 : 6 + k * 138, y = phone ? 4 + k * 60 : 12; return <g key={n}><Box x={x} y={y} w={bw} h={phone ? 44 : 60} stroke={k <= i ? c : OFF} fill={k === i ? '#2c2c2c' : '#1f1f1f'} seed={k + 2} /><Label x={x + bw / 2} y={y + (phone ? 28 : 36)} color={k <= i ? c : SOFT}>{n}</Label>{k < 4 && (phone ? <Arrow a={[w / 2, y + 45]} b={[w / 2, y + 59]} stroke={DIM} /> : <Arrow a={[x + bw + 3, y + 30]} b={[x + bw + 19, y + 30]} stroke={DIM} />)}</g>; })}
  </Figure>;
}

/** The robot checks itself during init and prints one line. */
export function PreMatch() {
  const { ref, w, i, controls } = useSteps(8, 1, 7), bad = i >= 4, step = i % 4, found = problems(13.1, !bad, true), bw = Math.min(w - 8, 420), x = (w - bw) / 2;
  const rows: [string, string, boolean][] = [['battery', '13.1 V', true], ['camera', bad ? 'not answering' : 'ready', !bad], ['arm home', 'switch pressed', true]];
  const done = step === 3;
  return <Figure svg={ref} w={w} h={232} label="Battery, camera and arm are checked in turn. The screen then says READY, or names what is wrong" controls={controls} note={bad ? 'Second try: the camera cable is loose.' : 'First try: everything is fine.'}>
    {rows.map(([n, v, good], k) => { const y = 8 + k * 52, seen = step >= k, c = !seen ? OFF : good ? GREEN : CORAL; return <g key={n}><Box x={x} y={y} w={bw} h={42} stroke={c} fill="#1f1f1f" seed={k + 2} /><Label x={x + 14} y={y + 27} anchor="start" color={seen ? INK : SOFT}>{n}</Label><Label x={x + bw - 14} y={y + 27} anchor="end" color={seen ? c : OFF}>{seen ? v : '…'}</Label></g>; })}
    <Box x={x} y={172} w={bw} h={52} stroke={!done ? OFF : found.length ? CORAL : GREEN} fill={!done ? '#1f1f1f' : found.length ? '#3a2620' : GREENFILL} seed={9} /><Label x={w / 2} y={205} size={22} color={done ? INK : SOFT}>{!done ? 'checking' : found.length ? `CHECK: ${found.join(' ')}` : 'READY'}</Label>
  </Figure>;
}
