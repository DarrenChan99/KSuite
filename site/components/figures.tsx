'use client';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import run from '@/lib/flywheel-run.json';
import { WHEEL as FIT, leftover, pixel, spin } from '@/lib/physics';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Path, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Drag the line, or the sliders, until it goes through the real points. */
export function FlywheelFit() {
  const { ref, w, phone } = useWidth(), [kS, setS] = useState(0), [kV, setV] = useState(0.016), a = useAxes(0, 55, 0, 1, w, 320), held = useRef('');
  const miss = run.points.reduce((s, [x, y]) => s + Math.abs(kS + kV * x - y), 0) / run.points.length;
  const best = run.points.reduce((s, [x, y]) => s + Math.abs(FIT.kS + FIT.kV * x - y), 0) / run.points.length;
  // A finger on a handle moves the line. Anywhere else on the chart it scrolls the page.
  useEffect(() => { const s = ref.current!, hold = (e: TouchEvent) => { if ((e.target as Element).classList.contains('grip')) e.preventDefault(); }; s.addEventListener('touchstart', hold, { passive: false }); return () => s.removeEventListener('touchstart', hold); }, [ref]);
  const grip = 42, end = Math.min(55, (1 - kS) / kV), at = (x: number) => kS + kV * x;
  const drag = (e: PointerEvent<SVGCircleElement>) => {
    if (!held.current) return; const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(ref.current!.getScreenCTM()!.inverse()), y = (a.B - q.y) / (a.B - a.T);
    if (held.current === 'kS') setS(clamp(Math.round(y * 500) / 500, 0, 0.4)); else setV(clamp(Math.round((y - kS) / grip * 1e4) / 1e4, 0.005, 0.02));
  };
  const handle = (name: string, x: number) => <g key={name}><circle cx={a.X(x)} cy={a.Y(at(x))} r={8} fill="#1f1f1f" stroke={AMBER} strokeWidth={2.4} /><circle className="grip" cx={a.X(x)} cy={a.Y(at(x))} r={24} fill="transparent" onPointerDown={e => { held.current = name; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={drag} onPointerUp={() => { held.current = ''; }} onPointerCancel={() => { held.current = ''; }} /></g>;
  return <Figure svg={ref} w={w} h={320} label="Motor power needed at each wheel speed, with a line you can fit" controls={<>
      <Slide name="kS" value={kS} set={setS} min={0} max={0.4} step={0.002} digits={3} /><Slide name="kV" value={kV} set={setV} min={0.005} max={0.02} step={0.0001} digits={4} />
      <button className="btn" onClick={() => { setS(FIT.kS); setV(FIT.kV); }}>Use what the tuner found</button></>}
    note={<>Average miss: <b>{(miss * 100).toFixed(1)}%</b> of full power. The tuner's numbers miss by {(best * 100).toFixed(1)}%. {run.points.length} points from Kalipso's run on December 23, 2026.</>}>
    <Axes a={a} xs={[0, 10, 20, 30, 40, 50]} ys={[0, 0.25, 0.5, 0.75, 1]} xl="wheel speed (motor turns per second)" yl="power needed" />
    {run.points.map(([x, y], i) => <circle key={i} cx={a.X(x)} cy={a.Y(y)} r={phone ? 3 : 3.6} fill={BLUE} fillOpacity={0.75} />)}
    <Line p={[[a.X(0), a.Y(kS)], [a.X(end), a.Y(at(end))]]} stroke={AMBER} width={2.4} />
    <Label x={a.X(14)} y={Math.min(a.B - 10, a.Y(kS) + 6)} color={AMBER} anchor="start">kS: where it starts</Label>
    <Label x={a.R} y={clamp(a.Y(at(grip)) + (phone ? 76 : 60), 60, a.B - 40)} color={AMBER} anchor="end">kV: how steep</Label>
    {handle('kV', grip)}{handle('kS', 0)}
  </Figure>;
}

/** The same wheel as the K Dash simulator, with an optional sensor that is as slow as a real hub's. */
export function StepResponse() {
  const { ref, w, phone } = useWidth(), [kS, setS] = useState(0), [kV, setV] = useState(0.0125), [kP, setP] = useState(0.01), [hub, setHub] = useState(0), T = 33, a = useAxes(0, 6, 0, 45, w, 330);
  const pts = useMemo(() => spin({ kS, kV, kP, target: T, hub: hub === 1 }), [kS, kV, kP, hub]), last = pts.slice(320, 400).map(p => p[1]), low = Math.min(...last), high = Math.max(...last), end = pts[399][1], swings = high - low > 0.6 && low < end - 0.2 && high > end + 0.2 || high - low > 3;
  const guess = Math.min(T, leftover(kS, kV, kP, T)); // a wheel that never starts misses by all of it
  return <Figure svg={ref} w={w} h={330} label="Wheel speed over time, with sliders for kS, kV and kP" controls={<><Slide name="kS" value={kS} set={setS} min={0} max={0.3} step={0.002} digits={3} /><Slide name="kV" value={kV} set={setV} min={0} max={0.02} step={0.0001} digits={4} /><Slide name="kP" value={kP} set={setP} min={0} max={1.2} step={0.005} digits={3} />
      <Pick label="Speed sensor" of={['Perfect sensor', 'Sensor as slow as a hub']} at={hub} set={setHub} /></>}
    note={<>{swings ? <>Never settles. It swings between <b>{low.toFixed(1)} and {high.toFixed(1)} RPS</b>.</> : <>Just before the ball it is <b>{Math.abs(T - end).toFixed(2)} RPS</b> {end < T ? 'below' : 'above'} the target. Given long enough it ends up {Math.abs(guess).toFixed(2)} {guess >= 0 ? 'below' : 'above'}.</>} A simulation built from the measured kS, kV and kA. The ball at 4 seconds is invented. The slow sensor is an example: it counts over 50 ms in a 20 ms loop.</>}>
    <Axes a={a} xs={[0, 1, 2, 3, 4, 5, 6]} ys={[0, 10, 20, 30, 40]} xl="seconds" yl="speed (RPS)" />
    <Line p={[[a.X(0), a.Y(T)], [a.X(6), a.Y(T)]]} stroke={DIM} dash="7 7" /><Label x={a.X(6)} y={a.Y(T) - 12} color="#a8a8a8" anchor="end">target</Label>
    <Curve p={pts.filter((_, i) => i % 2 === 0).map(([t, v]) => [a.X(t), a.Y(Math.min(45, v))])} />
    <Arrow a={[a.X(4) + (phone ? -20 : 34), a.Y(10)]} b={[a.X(4) + (phone ? -3 : 4), a.Y(Math.max(16, pts[402][1])) + 12]} /><Label x={a.X(4) + (phone ? -14 : 40)} y={a.Y(10) + 20}>a ball goes through</Label>
  </Figure>;
}

export function PidLoop() {
  const { ref, w, phone } = useWidth(), label = 'Control loop: target minus measured speed gives the error, kP times error plus feedforward drives the motor, and the encoder feeds speed back';
  if (phone) { const x = Math.round(w * 0.58), l = 14, r = w - 22; return <Figure svg={ref} w={w} h={468} label={label}>
    <Label x={x} y={24}>target</Label><Arrow a={[x, 34]} b={[x, 64]} /><Circle x={x} y={86} r={20} fill="#262626" /><Label x={x} y={93} size={24}>−</Label>
    <Arrow a={[x, 108]} b={[x, 146]} /><Label x={x + 12} y={132} size={16} color={CORAL} anchor="start">error</Label><Box x={x - 48} y={150} w={96} h={48} fill="#262626" /><Label x={x} y={180}>× kP</Label>
    <Arrow a={[x, 200]} b={[x, 264]} /><Circle x={x} y={288} r={20} fill="#262626" /><Label x={x} y={295} size={24}>+</Label><Arrow a={[x, 310]} b={[x, 350]} /><Label x={x + 12} y={334} size={16} color="#a8a8a8" anchor="start">power</Label>
    <Box x={x - 58} y={354} w={116} h={56} fill="#22303a" stroke={BLUE} /><Label x={x} y={388}>motor</Label>
    <Path d={`M${x - 36} 18 H${l} V288 H${x - 26}`} stroke={AMBER} /><Arrow a={[x - 60, 288]} b={[x - 24, 288]} stroke={AMBER} /><Label x={l + 8} y={226} size={16} color={AMBER} anchor="start">the guess:</Label><Label x={l + 8} y={246} size={16} color={AMBER} anchor="start">kS + kV × target</Label>
    <Path d={`M${x} 412 V440 H${r} V86 H${x + 26}`} stroke={GREEN} /><Arrow a={[x + 60, 86]} b={[x + 24, 86]} stroke={GREEN} /><Label x={r} y={462} size={16} color={GREEN} anchor="end">measured speed</Label>
  </Figure>; }
  return <Figure svg={ref} h={250} label={label}>
    <Label x={52} y={91}>target</Label><Arrow a={[86, 85]} b={[142, 85]} /><Circle x={166} y={85} r={21} fill="#262626" /><Label x={166} y={92} size={24}>−</Label>
    <Arrow a={[190, 85]} b={[272, 85]} /><Label x={230} y={74} size={16} color={CORAL}>error</Label><Box x={276} y={58} w={96} h={54} fill="#262626" /><Label x={324} y={92}>× kP</Label>
    <Arrow a={[374, 85]} b={[424, 85]} /><Circle x={448} y={85} r={21} fill="#262626" /><Label x={448} y={92} size={24}>+</Label><Arrow a={[472, 85]} b={[536, 85]} /><Label x={504} y={74} size={16} color="#a8a8a8">power</Label>
    <Box x={540} y={54} w={112} h={62} fill="#22303a" stroke={BLUE} /><Label x={596} y={92}>motor</Label>
    <Path d="M52 70 V22 H448 V60" stroke={AMBER} /><Arrow a={[448, 40]} b={[448, 61]} stroke={AMBER} /><Label x={262} y={42} size={17} color={AMBER}>the guess: kS + kV × target</Label>
    <Path d="M596 118 V206 H166" stroke={GREEN} /><Arrow a={[166, 206]} b={[166, 110]} stroke={GREEN} /><Label x={380} y={232} color={GREEN}>measured speed</Label>
  </Figure>;
}

export function HeadingMiss() {
  const { ref, w, phone } = useWidth(), [deg, set] = useState(2.5), [d, setD] = useState(3), r = deg * Math.PI / 180, miss = d * Math.sin(r) * 1000, x0 = phone ? 28 : 70, k = (w - x0 - (phone ? 34 : 70)) / 3.6, y0 = phone ? 96 : 118;
  const end: [number, number] = [x0 + d * k * Math.cos(r), y0 - d * k * Math.sin(r)], real: [number, number] = [x0 + d * k, y0], gap = y0 - end[1];
  return <Figure svg={ref} w={w} h={y0 + 52} label="A robot driving straight with a small heading error ends up to one side" controls={<><Slide name="Heading error" value={deg} set={set} min={0} max={10} step={0.1} unit="°" digits={1} /><Slide name="Distance" value={d} set={setD} min={0.5} max={3.6} step={0.1} unit=" m" digits={1} /></>}
    note={<>Off by <b>{miss.toFixed(0)} mm</b> sideways, about {(1000 * Math.sin(r)).toFixed(0)} mm for every meter.</>}>
    <Line p={[[x0, y0], real]} stroke={DIM} dash="7 7" /><Line p={[[x0, y0], end]} stroke={BLUE} width={2.4} />
    <g transform={`translate(${x0} ${y0})`}><Box x={-22} y={-22} w={44} h={44} fill="#262626" /><Line p={[[-7, -9], [9, 0], [-7, 9]]} /></g>
    <Circle x={real[0]} y={real[1]} r={7} stroke={DIM} /><Circle x={end[0]} y={end[1]} r={7} stroke={BLUE} fill={BLUE} />
    {gap > 18 && <Arrow a={[real[0] + 17, real[1] - 3]} b={[end[0] + 17, end[1] + 3]} stroke={CORAL} />}
    <Label x={Math.max(x0 + 130, x0 + d * k * 0.55)} y={y0 + (phone ? 42 : 34)} color="#a8a8a8" size={phone ? 16 : 18}>where odometry says it went</Label><Label x={Math.max(x0 + 112, x0 + d * k * 0.46)} y={y0 - d * k * 0.5 * Math.sin(r) - 30} color={BLUE} size={phone ? 16 : 18}>where it really went</Label>
  </Figure>;
}

/** One loop of pod readings, drawn as the arc the robot really drove. */
export function PodArc() {
  const { ref, w, phone } = useWidth(), [deg, set] = useState(70), th = deg * Math.PI / 180, L = phone ? w * 0.62 : 300, x0 = phone ? 28 : 90, y0 = L * 0.72 + 46, R = L / Math.max(th, 1e-6);
  const dx = th < 1e-3 ? L : R * Math.sin(th), dy = th < 1e-3 ? 0 : R * (1 - Math.cos(th)), pts = range(0, 1, 40).map(s => th < 1e-3 ? [x0 + L * s, y0] : [x0 + R * Math.sin(th * s), y0 - R * (1 - Math.cos(th * s))]) as [number, number][];
  const bot = (x: number, y: number, a: number, c: string) => <g transform={`translate(${x} ${y}) rotate(${-a})`}><Box x={-22} y={-22} w={44} h={44} stroke={c} fill="#262626" /><Line p={[[-6, -8], [8, 0], [-6, 8]]} stroke={c} /></g>;
  return <Figure svg={ref} w={w} h={y0 + 44} label="A robot that turns while driving follows an arc, not a straight line" controls={<Slide name="Turn during the step" value={deg} set={set} min={0} max={110} step={1} unit="°" />}
    note={<>Drawn huge so you can see it. The straight guess lands <b>{(Math.hypot(L - dx, dy) / L * 100).toFixed(deg < 6 ? 1 : 0)}%</b> of the step away from the truth. Real loops turn far less each time, but they add up.</>}>
    <Line p={[[x0, y0], [x0 + L, y0]]} stroke={DIM} dash="7 7" /><Curve p={pts} />{bot(x0, y0, 0, INK)}{bot(x0 + dx, y0 - dy, deg, BLUE)}<Circle x={x0 + L} y={y0} r={6} stroke={DIM} />
    {phone ? <Label x={x0 + L} y={y0 + 34} color="#a8a8a8">straight guess</Label> : <Label x={x0 + L + (deg < 12 ? 40 : 14)} y={y0 + 6} anchor="start" color="#a8a8a8">straight guess</Label>}{deg >= 12 && <Label x={x0 + dx + 40} y={y0 - dy - 16} anchor="start" color={BLUE}>arc</Label>}
  </Figure>;
}

/** Why a far tag is hard: one pixel is worth more distance. The small tag is this season's: 3.25 in, BIOBUZZ manual section 9.9. */
export function TagDistance() {
  const { ref, w, phone } = useWidth(), [z, set] = useState(2), [small, setSmall] = useState(0), f = 1200, s = small ? 0.08255 : 0.1651, px = f * s / z, err = pixel(z, f, s) * 100, cam = phone ? 44 : 74, X = cam + 34 + z * (w - cam - (phone ? 56 : 110)) / 3.6, half = small ? 26 : 52, eye = cam + 8, im = cam + (phone ? 40 : 58), tall = (im - eye) * half / (X - eye);
  return <Figure svg={ref} w={w} h={262} label="A camera looking at a tag. The farther the tag, the smaller it looks" controls={<><Slide name="Distance to the tag" value={z} set={set} min={0.5} max={3.6} step={0.1} unit=" m" digits={1} /><Pick label="Tag size" of={['165 mm tag', '83 mm tag (BIOBUZZ)']} at={small} set={setSmall} /></>}
    note={<>The tag is <b>{px.toFixed(0)} pixels</b> tall. Being wrong by one pixel moves the answer by <b>{err.toFixed(1)} cm</b>. Example camera with a focal length of 1,200 pixels. BIOBUZZ tags are 3.25 inches, from section 9.9 of the game manual.</>}>
    <Path d={`M${cam - 40} 90 h34 v50 h-34 Z`} fill="#262626" /><Path d={`M${cam - 6} 104 l14 -9 v40 l-14 -9`} /><Line p={[[eye, 115], [X, 115 - half]]} stroke={DIM} dash="6 7" /><Line p={[[eye, 115], [X, 115 + half]]} stroke={DIM} dash="6 7" />
    <path d={`M${im} ${115 - tall}V${115 + tall}`} stroke={AMBER} strokeWidth={4} strokeLinecap="round" /><Label x={im} y={204} color={AMBER}>its image</Label><Line p={[[im, 186], [im, 122 + tall]]} stroke={DIM} />
    <Line p={[[X, 115 - half], [X, 115 + half]]} stroke={BLUE} width={6} rough={0.3} /><Label x={X} y={115 - half - 14} color={BLUE}>tag</Label><Arrow a={[eye, 236]} b={[X, 236]} /><Label x={(eye + X) / 2} y={258} size={17}>{z.toFixed(1)} m</Label>
  </Figure>;
}

/** The order and limits come from RezeroDecision.java and AprilTagConfig.java in the team repo, read on 2026-12-24. */
const GATES = [['Field map loaded?', 'the map did not load'], ['Robot parked?', 'faster than 20 mm/s or 5°/s'], ['Turret still?', 'the turret is moving'], ['6 or more samples?', 'too few in the last second'], ['Samples agree?', 'spread over 50 mm or 3°']];
export function RezeroGates() {
  const { ref, w, phone } = useWidth(), [ok, set] = useState([true, true, true, true, true]), stop = ok.indexOf(false), x = phone ? 4 : 150, bw = phone ? 176 : 230, mid = x + bw / 2;
  return <Figure svg={ref} w={w} h={330} label="Five checks a camera position must pass before it replaces odometry" controls={<div className="toggles">{GATES.map(([q], i) => <button key={q} className="btn" aria-pressed={ok[i]} onClick={() => set(ok.map((v, k) => k === i ? !v : v))}>{q} <b>{ok[i] ? 'yes' : 'no'}</b></button>)}</div>}
    note={stop < 0 ? <>All five pass, so x and y are replaced. Heading is separate. Kalipso has it turned off for now.</> : <>Stopped: {GATES[stop][1]}. The robot keeps its odometry. A skipped fix costs nothing, and a bad one ruins the match.</>}>
    {GATES.map(([q], i) => { const y = 14 + i * 50, live = stop < 0 || i <= stop, c = !live ? '#4a4a4a' : i === stop ? CORAL : GREEN; return <g key={q}><Box x={x} y={y} w={bw} h={36} stroke={c} fill="#232323" seed={i + 3} /><Label x={mid} y={y + 24} size={17} color={live ? INK : '#777'}>{q}</Label>{i < 4 && <Arrow a={[mid, y + 37]} b={[mid, y + 49]} stroke={stop >= 0 && i >= stop ? '#4a4a4a' : INK} />}{i === stop && <><Arrow a={[x + bw + 4, y + 18]} b={[x + bw + (phone ? 26 : 98), y + 18]} stroke={CORAL} />{phone ? <><Label x={x + bw + 34} y={y + 14} anchor="start" color={CORAL}>keep</Label><Label x={x + bw + 34} y={y + 34} anchor="start" color={CORAL}>odometry</Label></> : <Label x={x + bw + 110} y={y + 24} anchor="start" color={CORAL}>keep odometry</Label>}</>}</g>; })}
    <Arrow a={[mid, 251]} b={[mid, 274]} stroke={stop < 0 ? INK : '#4a4a4a'} /><Box x={x} y={276} w={bw} h={40} stroke={stop < 0 ? GREEN : '#4a4a4a'} fill={stop < 0 ? '#1f3329' : '#1f1f1f'} /><Label x={mid} y={302} color={stop < 0 ? INK : '#777'}>use the camera</Label>
  </Figure>;
}

export function FiveChecks() {
  const { ref, w, phone } = useWidth(), c = [['Compiles', 'agent', 'valid Java'], ['Laptop test', 'agent', 'the logic'], ['Replay', 'agent', 'the bad run'], ['Bench', 'you', 'wheels up'], ['Robot run', 'you', 'the number']];
  const look = (who: string, i: number) => ({ stroke: who === 'you' ? AMBER : BLUE, fill: who === 'you' ? '#2b2619' : '#1d2a33', seed: i + 2 });
  if (phone) return <Figure svg={ref} w={w} h={352} label="Five checks, each proving more than the last">{c.map(([n, who, what], i) => { const k = w * (0.52 + i * 0.12) - 6, y = 8 + (4 - i) * 54; return <g key={n}><Box x={3} y={y} w={k} h={48} {...look(who, i)} /><Label x={16} y={y + 21} anchor="start" size={17}>{n}</Label><Label x={16} y={y + 40} size={14} anchor="start" color="#a8a8a8">{what}</Label></g>; })}
    <Label x={4} y={308} color={BLUE} anchor="start" size={17}>blue: your agent can do it</Label><Label x={4} y={334} color={AMBER} anchor="start" size={17}>amber: a person has to</Label></Figure>;
  return <Figure svg={ref} h={270} label="Five checks, each proving more than the last">{c.map(([n, who, what], i) => { const x = 14 + i * 132, y = 178 - i * 34; return <g key={n}><Box x={x} y={y} w={120} h={250 - y} {...look(who, i)} /><Label x={x + 60} y={y + 27}>{n}</Label><Label x={x + 60} y={y + 50} size={15} color="#a8a8a8">{what}</Label></g>; })}
    <Label x={16} y={36} color={BLUE} anchor="start">blue: your agent can do it</Label><Label x={16} y={62} color={AMBER} anchor="start">amber: a person has to</Label></Figure>;
}

/** Two ways to handle a sensor that dies mid-run. */
export function SensorLies() {
  const { ref, w, phone } = useWidth(), [mode, set] = useState(0), a = useAxes(0, 6, -40, 100, w, 320), truth = (t: number) => 60 * Math.sin(t / 1.9), bad = (t: number) => t > 3.2;
  const seen = (t: number) => !bad(t) ? truth(t) : mode === 0 ? 0 : truth(3.2), P = range(0, 6, 121);
  return <Figure svg={ref} w={w} h={320} label="Heading over time when the sensor stops and returns zero" controls={<Pick label="What the code does" of={['Trust it', 'Hold the last good value']} at={mode} set={set} />}
    note={mode ? <>Still wrong, but not suddenly. It buys time to switch sensors and warn the driver. Drawn as an example, not from a log.</> : <>The sensor says 0° and reports no error. The robot turns to fix a problem it doesn't have. Drawn as an example, not from a log.</>}>
    <rect x={a.X(3.2)} y={a.T} width={a.X(6) - a.X(3.2)} height={a.B - a.T} rx={8} fill={CORAL} opacity={0.07} /><Axes a={a} xs={[0, 1, 2, 3, 4, 5, 6]} ys={[-40, 0, 40, 80]} xl="seconds" yl="heading" fy={v => v + '°'} />
    <Curve p={P.map(t => [a.X(t), a.Y(truth(t))])} color={DIM} width={2} dash="6 6" /><Curve p={P.map(t => [a.X(t), a.Y(seen(t))])} color={mode ? AMBER : CORAL} />
    <Label x={(a.X(3.2) + a.R) / 2} y={38} color={CORAL} size={phone ? 15 : 18}>{phone ? 'sensor stopped' : 'the sensor has stopped'}</Label><Label x={a.X(phone ? 0.3 : 0.75)} y={a.Y(phone ? 62 : 48)} color="#a8a8a8" anchor={phone ? 'start' : 'middle'}>real heading</Label></Figure>;
}
