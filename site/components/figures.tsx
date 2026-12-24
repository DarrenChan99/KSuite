'use client';
import { useMemo, useState } from 'react';
import run from '@/lib/flywheel-run.json';
import { Arrow, Axes, Box, Circle, Figure, Label, Line, Path, Slide, useAxes, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const FIT = { kS: 0.17607, kV: 0.01246, kA: 0.02177 };
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

/** Drag kS and kV until the line goes through the real points. */
export function FlywheelFit() {
  const [kS, setS] = useState(0), [kV, setV] = useState(0.016), a = useAxes(0, 55, 0, 1);
  const miss = run.points.reduce((s, [x, y]) => s + Math.abs(kS + kV * x - y), 0) / run.points.length;
  const best = run.points.reduce((s, [x, y]) => s + Math.abs(FIT.kS + FIT.kV * x - y), 0) / run.points.length;
  return <Figure h={320} label="Motor power needed at each wheel speed, with a line you can fit" controls={<>
      <Slide name="kS" value={kS} set={setS} min={0} max={0.4} step={0.002} digits={3} /><Slide name="kV" value={kV} set={setV} min={0.005} max={0.02} step={0.0001} digits={4} />
      <button className="btn" onClick={() => { setS(FIT.kS); setV(FIT.kV); }}>Use what the tuner found</button></>}
    note={<>Average miss: <b>{(miss * 100).toFixed(1)}%</b> of full power. The tuner's numbers miss by {(best * 100).toFixed(1)}%. {run.points.length} points from Kalipso's run on December 23, 2026.</>}>
    <Axes a={a} xs={[0, 10, 20, 30, 40, 50]} ys={[0, 0.25, 0.5, 0.75, 1]} xl="wheel speed (motor turns per second)" yl="power needed" />
    {run.points.map(([x, y], i) => <circle key={i} cx={a.X(x)} cy={a.Y(y)} r={3.6} fill={BLUE} fillOpacity={0.75} />)}
    <Line p={[[a.X(0), a.Y(kS)], [a.X(Math.min(55, (1 - kS) / kV)), a.Y(Math.min(1, kS + kV * 55))]]} stroke={AMBER} width={2.4} />
    <Circle x={a.X(0)} y={a.Y(kS)} r={6} stroke={AMBER} fill="#1f1f1f" /><Label x={a.X(9)} y={a.Y(kS) - 6} color={AMBER} anchor="start">kS: where it starts</Label>
    <Label x={a.X(40)} y={Math.max(36, Math.min(270, a.Y(kS + kV * 40) + 34))} color={AMBER}>kV: how steep</Label>
  </Figure>;
}

/** The same wheel as the K Dash simulator. */
function spin(kS: number, kV: number, kP: number, target: number) {
  let v = 0; const out: [number, number][] = [];
  for (let t = 0; t <= 6; t += 0.01) { if (Math.round(t * 100) === 400) v *= 0.86; out.push([t, v]); const p = Math.max(0, Math.min(1, kS + kV * target + kP * (target - v))); v = Math.max(0, v + (p - (v > 0.01 ? FIT.kS : Math.min(p, FIT.kS)) - FIT.kV * v) / FIT.kA * 0.01); }
  return out;
}
export function StepResponse() {
  const [kS, setS] = useState(0), [kV, setV] = useState(0.0125), [kP, setP] = useState(0.01), T = 33, a = useAxes(0, 6, 0, 45);
  const pts = useMemo(() => spin(kS, kV, kP, T), [kS, kV, kP]), settled = pts[395][1];
  return <Figure h={320} label="Wheel speed over time, with sliders for kS, kV and kP" controls={<><Slide name="kS" value={kS} set={setS} min={0} max={0.3} step={0.002} digits={3} /><Slide name="kV" value={kV} set={setV} min={0} max={0.02} step={0.0001} digits={4} /><Slide name="kP" value={kP} set={setP} min={0} max={0.3} step={0.002} digits={3} /></>}
    note={<>Settles <b>{Math.abs(T - settled).toFixed(2)} RPS</b> {settled < T ? 'below' : 'above'} the target. A simulation built from the measured kS, kV and kA. The ball at 4 seconds is invented, and there is no sensor delay, so a very high kP looks better here than on a robot.</>}>
    <Axes a={a} xs={[0, 1, 2, 3, 4, 5, 6]} ys={[0, 10, 20, 30, 40]} xl="seconds" yl="speed (RPS)" />
    <Line p={[[a.X(0), a.Y(T)], [a.X(6), a.Y(T)]]} stroke={DIM} dash="7 7" /><Label x={a.X(0.1)} y={a.Y(T) - 9} color="#a8a8a8" anchor="start">target</Label>
    <path d={'M' + pts.filter((_, i) => i % 3 === 0).map(([t, v]) => `${a.X(t).toFixed(1)} ${a.Y(Math.min(45, v)).toFixed(1)}`).join('L')} fill="none" stroke={BLUE} strokeWidth={2.6} strokeLinejoin="round" />
    <Arrow a={[a.X(4) + 34, a.Y(12)]} b={[a.X(4) + 4, a.Y(settled * 0.86) + 10]} stroke={INK} /><Label x={a.X(4) + 40} y={a.Y(12) + 18}>a ball goes through</Label>
  </Figure>;
}

export function PidLoop() {
  return <Figure h={250} label="Control loop: target minus measured speed gives the error, kP times error plus feedforward drives the motor, and the encoder feeds speed back">
    <Label x={52} y={91}>target</Label><Arrow a={[86, 85]} b={[142, 85]} /><Circle x={166} y={85} r={21} fill="#262626" /><Label x={166} y={92} size={24}>−</Label>
    <Arrow a={[190, 85]} b={[272, 85]} /><Label x={230} y={74} size={16} color={CORAL}>error</Label><Box x={276} y={58} w={96} h={54} fill="#262626" /><Label x={324} y={92}>× kP</Label>
    <Arrow a={[374, 85]} b={[424, 85]} /><Circle x={448} y={85} r={21} fill="#262626" /><Label x={448} y={92} size={24}>+</Label><Arrow a={[472, 85]} b={[536, 85]} /><Label x={504} y={74} size={16} color="#a8a8a8">power</Label>
    <Box x={540} y={54} w={112} h={62} fill="#22303a" stroke={BLUE} /><Label x={596} y={92}>motor</Label>
    <Path d="M52 70 V22 H448 V60" stroke={AMBER} /><Arrow a={[448, 40]} b={[448, 61]} stroke={AMBER} /><Label x={262} y={42} size={17} color={AMBER}>the guess: kS + kV × target</Label>
    <Path d="M596 118 V206 H166" stroke={GREEN} /><Arrow a={[166, 206]} b={[166, 110]} stroke={GREEN} /><Label x={380} y={232} color={GREEN}>measured speed</Label>
  </Figure>;
}

export function HeadingMiss() {
  const [deg, set] = useState(2.5), [d, setD] = useState(3), r = deg * Math.PI / 180, miss = d * Math.sin(r) * 1000, k = 150, x0 = 70, y0 = 142, vis = Math.min(r * 1, 0.6);
  const end: [number, number] = [x0 + d * k * Math.cos(vis), y0 - d * k * Math.sin(vis)], real: [number, number] = [x0 + d * k, y0];
  return <Figure h={190} label="A robot driving straight with a small heading error ends up to one side" controls={<><Slide name="Heading error" value={deg} set={set} min={0} max={10} step={0.1} unit="°" digits={1} /><Slide name="Distance" value={d} set={setD} min={0.5} max={3.6} step={0.1} unit=" m" digits={1} /></>}
    note={<>Off by <b>{miss.toFixed(0)} mm</b> sideways, about {(1000 * Math.sin(r)).toFixed(0)} mm for every meter.</>}>
    <Line p={[[x0, y0], real]} stroke={DIM} dash="7 7" /><Line p={[[x0, y0], end]} stroke={BLUE} width={2.4} />
    <g transform={`translate(${x0} ${y0})`}><Box x={-24} y={-24} w={48} h={48} fill="#262626" /><Line p={[[-7, -9], [9, 0], [-7, 9]]} /></g>
    <Circle x={real[0]} y={real[1]} r={7} stroke={DIM} /><Circle x={end[0]} y={end[1]} r={7} stroke={BLUE} fill={BLUE} />
    {deg > 1.2 && <Arrow a={[real[0] + 16, real[1] - 4]} b={[end[0] + 18, end[1] + 4]} stroke={CORAL} />}
    <Label x={x0 + d * k * 0.55} y={y0 + 30} color="#a8a8a8">where odometry says it went</Label><Label x={x0 + d * k * 0.46} y={y0 - d * k * 0.46 * Math.sin(vis) - 18} color={BLUE}>where it really went</Label>
  </Figure>;
}

/** One loop of pod readings, drawn as the arc the robot really drove. */
export function PodArc() {
  const [deg, set] = useState(70), th = deg * Math.PI / 180, L = 300, x0 = 90, y0 = 262, R = L / Math.max(th, 1e-6);
  const dx = th < 1e-3 ? L : R * Math.sin(th), dy = th < 1e-3 ? 0 : R * (1 - Math.cos(th)), pts = range(0, 1, 40).map(s => th < 1e-3 ? [x0 + L * s, y0] : [x0 + R * Math.sin(th * s), y0 - R * (1 - Math.cos(th * s))]) as [number, number][];
  const bot = (x: number, y: number, a: number, c: string) => <g transform={`translate(${x} ${y}) rotate(${-a})`}><Box x={-22} y={-22} w={44} h={44} stroke={c} fill="#262626" /><Line p={[[-6, -8], [8, 0], [-6, 8]]} stroke={c} /></g>;
  return <Figure h={310} label="A robot that turns while driving follows an arc, not a straight line" controls={<Slide name="Turn during the step" value={deg} set={set} min={0} max={110} step={1} unit="°" />}
    note={<>Drawn huge so you can see it. The straight guess lands <b>{(Math.hypot(L - dx, dy) / L * 100).toFixed(deg < 6 ? 1 : 0)}%</b> of the step away from the truth. Real loops turn far less each time, but they add up.</>}>
    <Line p={[[x0, y0], [x0 + L, y0]]} stroke={DIM} dash="7 7" /><Line p={pts} stroke={BLUE} width={2.6} rough={0.4} />{bot(x0, y0, 0, INK)}{bot(x0 + dx, y0 - dy, deg, BLUE)}<Circle x={x0 + L} y={y0} r={6} stroke={DIM} />
    <Label x={x0 + L + 14} y={y0 + 6} anchor="start" color="#a8a8a8">straight guess</Label><Label x={x0 + dx + 40} y={y0 - dy - 16} anchor="start" color={BLUE}>arc</Label>
  </Figure>;
}

/** Why a far tag is hard: one pixel is worth more distance. */
export function TagDistance() {
  const [z, set] = useState(2), f = 1200, s = 0.1651, px = f * s / z, err = z * z / (f * s) * 100, cam = 74, X = cam + z * 145, half = 52;
  return <Figure h={270} label="A camera looking at a tag. The farther the tag, the smaller it looks" controls={<Slide name="Distance to the tag" value={z} set={set} min={0.5} max={3.6} step={0.1} unit=" m" digits={1} />}
    note={<>The tag is <b>{px.toFixed(0)} pixels</b> tall. Being wrong by one pixel moves the answer by <b>{err.toFixed(1)} cm</b>. Example camera with a focal length of 1,200 pixels and a 165 mm tag.</>}>
    <Path d={`M${cam - 44} 110 h38 v50 h-38 Z`} fill="#262626" /><Path d={`M${cam - 6} 124 l14 -9 v40 l-14 -9`} /><Line p={[[cam + 8, 135], [X, 135 - half]]} stroke={DIM} dash="6 7" /><Line p={[[cam + 8, 135], [X, 135 + half]]} stroke={DIM} dash="6 7" />
    <Line p={[[cam + 58, 135 - 50 * half / (X - cam - 8)], [cam + 58, 135 + 50 * half / (X - cam - 8)]]} stroke={AMBER} width={4} rough={0.3} /><Label x={cam + 58} y={222} color={AMBER}>its image</Label><Line p={[[cam + 58, 204], [cam + 58, 146 + 50 * half / (X - cam - 8)]]} stroke={DIM} />
    <Line p={[[X, 135 - half], [X, 135 + half]]} stroke={BLUE} width={6} rough={0.3} /><Label x={X} y={216} color={BLUE}>tag</Label><Arrow a={[cam + 16, 250]} b={[X, 250]} stroke={INK} /><Label x={(cam + X) / 2 + 24} y={244} size={17}>{z.toFixed(1)} m</Label>
  </Figure>;
}

/** The order and limits come from RezeroDecision.java and AprilTagConfig.java in the team repo, read on 2026-12-24. */
const GATES = [['Field map loaded?', 'the map did not load'], ['Robot parked?', 'faster than 20 mm/s or 5°/s'], ['Turret still?', 'the turret is moving'], ['6 or more samples?', 'too few in the last second'], ['Samples agree?', 'spread over 50 mm or 3°']];
export function RezeroGates() {
  const [ok, set] = useState([true, true, true, true, true]), stop = ok.indexOf(false);
  return <Figure h={330} label="Five checks a camera position must pass before it replaces odometry" controls={<div className="toggles">{GATES.map(([q], i) => <button key={q} className="btn" aria-pressed={ok[i]} onClick={() => set(ok.map((v, k) => k === i ? !v : v))}>{q} <b>{ok[i] ? 'yes' : 'no'}</b></button>)}</div>}
    note={stop < 0 ? <>All five pass, so x and y are replaced. Heading is separate. Kalipso has it turned off for now.</> : <>Stopped: {GATES[stop][1]}. The robot keeps its odometry. A skipped fix costs nothing, and a bad one ruins the match.</>}>
    {GATES.map(([q], i) => { const y = 14 + i * 50, live = stop < 0 || i <= stop, c = !live ? '#4a4a4a' : i === stop ? CORAL : GREEN; return <g key={q}><Box x={70} y={y} w={230} h={36} stroke={c} fill="#232323" seed={i + 3} /><Label x={185} y={y + 24} size={17} color={live ? INK : '#777'}>{q}</Label>{i < 4 && <Arrow a={[185, y + 37]} b={[185, y + 49]} stroke={stop >= 0 && i >= stop ? '#4a4a4a' : INK} />}{i === stop && <><Arrow a={[304, y + 18]} b={[398, y + 18]} stroke={CORAL} /><Label x={410} y={y + 24} anchor="start" color={CORAL}>keep odometry</Label></>}</g>; })}
    <Arrow a={[185, 251]} b={[185, 274]} stroke={stop < 0 ? INK : '#4a4a4a'} /><Box x={70} y={276} w={230} h={40} stroke={stop < 0 ? GREEN : '#4a4a4a'} fill={stop < 0 ? '#1f3329' : '#1f1f1f'} /><Label x={185} y={302} color={stop < 0 ? INK : '#777'}>use the camera</Label>
  </Figure>;
}

export function FiveChecks() {
  const c = [['Compiles', 'agent', 'valid Java'], ['Laptop test', 'agent', 'the logic'], ['Replay', 'agent', 'the bad run'], ['Bench', 'you', 'wheels up'], ['Robot run', 'you', 'the number']];
  return <Figure h={270} label="Five checks, each proving more than the last">{c.map(([n, who, what], i) => { const x = 14 + i * 132, y = 178 - i * 34; return <g key={n}><Box x={x} y={y} w={120} h={250 - y} stroke={who === 'you' ? AMBER : BLUE} fill={who === 'you' ? '#2b2619' : '#1d2a33'} seed={i + 2} /><Label x={x + 60} y={y + 27}>{n}</Label><Label x={x + 60} y={y + 50} size={15} color="#a8a8a8">{what}</Label></g>; })}
    <Label x={76} y={42} color={BLUE} anchor="start">blue: your agent can do it</Label><Label x={76} y={68} color={AMBER} anchor="start">amber: a person has to</Label></Figure>;
}

/** Three ways to handle a sensor that dies mid-run. */
export function SensorLies() {
  const [mode, set] = useState(0), a = useAxes(0, 6, -40, 100), truth = (t: number) => 60 * Math.sin(t / 1.9), bad = (t: number) => t > 3.2;
  const seen = (t: number) => !bad(t) ? truth(t) : mode === 0 ? 0 : truth(3.2), P = range(0, 6, 121);
  return <Figure h={320} label="Heading over time when the sensor stops and returns zero" controls={<div className="toggles">{['Trust it', 'Hold the last good value'].map((n, i) => <button key={n} className="btn" aria-pressed={mode === i} onClick={() => set(i)}>{n}</button>)}</div>}
    note={mode ? <>Still wrong, but not suddenly. It buys time to switch sensors and warn the driver. Drawn as an example, not from a log.</> : <>The sensor says 0° and reports no error. The robot turns to fix a problem it doesn't have. Drawn as an example, not from a log.</>}>
    <Axes a={a} xs={[0, 1, 2, 3, 4, 5, 6]} ys={[-40, 0, 40, 80]} xl="seconds" yl="heading" fy={v => v + '°'} /><rect x={a.X(3.2)} y={a.m.t} width={a.X(6) - a.X(3.2)} height={a.Y(-40) - a.m.t} fill={CORAL} opacity={0.07} />
    <path d={'M' + P.map(t => `${a.X(t)} ${a.Y(truth(t))}`).join('L')} fill="none" stroke={DIM} strokeWidth={2} strokeDasharray="6 6" /><path d={'M' + P.map(t => `${a.X(t)} ${a.Y(seen(t))}`).join('L')} fill="none" stroke={mode ? AMBER : CORAL} strokeWidth={2.6} strokeLinejoin="round" />
    <Label x={a.X(4.7)} y={38} color={CORAL}>the sensor has stopped</Label><Label x={a.X(0.75)} y={a.Y(48)} color="#a8a8a8">real heading</Label></Figure>;
}
