'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { HOLD, allOf, astar, bell, bend, bezier, bezierA, bezierV, blend, blocked, corner, cornerSpeed, held, lookAhead, mayGo, moveTime, offPath, openRates, planAt, pursue, spinTrace, toField, wrap, type Four, type XY } from '@/lib/place-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Path, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';
import { useRun } from './figures-drive';

const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)), rad = Math.PI / 180, GREY = '#a8a8a8';
/** A robot from above. The arrow is its front. deg turns it counterclockwise. */
const Bot = ({ x, y, deg = 0, size = 44, color = INK, children }: { x: number; y: number; deg?: number; size?: number; color?: string; children?: ReactNode }) => <g transform={`translate(${x} ${y}) rotate(${-deg})`}><Box x={-size / 2} y={-size / 2} w={size} h={size} stroke={color} fill="#262626" />{children ?? <Line p={[[-size * 0.14, -size * 0.18], [size * 0.18, 0], [-size * 0.14, size * 0.18]]} stroke={color} />}</g>;

// ---- position ----
/** The same "400 forward, 200 left" lands somewhere else for every heading. */
export function FrameTurn() {
  const { ref, w, phone } = useWidth(), [deg, set] = useState(35), h = deg * rad, cx = phone ? w * 0.56 : 350, cy = 172, k = phone ? 0.24 : 0.28, at = ([x, y]: XY): [number, number] => [cx + x * k, cy - y * k], f = toField([400, 0], h), both = toField([400, 200], h), out = ([x, y]: XY, by: number): [number, number] => { const l = Math.hypot(x, y); return at([x + x / l * by, y + y / l * by]); };
  const tag = out(f, 100), end = out(both, 90);
  return <Figure svg={ref} w={w} h={330} label="A step of 400 forward and 200 left, drawn on the field for any robot heading" controls={<Slide name="Heading" value={deg} set={set} min={-180} max={180} step={1} unit="°" />}
    note={<>The robot always does 400 mm forward, 200 mm left. On the field that is <b>{both[0].toFixed(0)} mm in x</b> and <b>{both[1].toFixed(0)} mm in y</b>.</>}>
    <Arrow a={[34, 296]} b={[34, 226]} stroke={DIM} /><Arrow a={[34, 296]} b={[104, 296]} stroke={DIM} /><Label x={34} y={214} size={16} color={GREY}>field y</Label><Label x={112} y={302} size={16} color={GREY} anchor="start">field x</Label>
    <Line p={[at([0, 0]), at(both)]} stroke={DIM} dash="6 7" /><Bot x={cx} y={cy} deg={deg} size={50} /><Arrow a={at([0, 0])} b={at(f)} stroke={BLUE} width={2.4} /><Arrow a={at(f)} b={at(both)} stroke={GREEN} width={2.4} />
    <Label x={tag[0]} y={tag[1] + 6} color={BLUE} size={16}>400</Label><Label x={end[0]} y={end[1] + 6} color={GREEN} size={16}>+ 200</Label>
  </Figure>;
}

/** Where each pod sits, measured from the tracking point. */
export function PodLayout() {
  const { ref, w, phone } = useWidth(), cx = w / 2, cy = 150, s = phone ? 176 : 184, d = 70, { t, controls } = useRun(ref, 6, 1.5), turn = 25 * Math.sin(t * Math.PI / 3), mm = (v: number) => `${v > 0.5 ? '+' : ''}${Math.round(v) || 0} mm`, pod = (x: number, y: number, flat: boolean, c: string) => <Box x={x - (flat ? 22 : 8)} y={y - (flat ? 8 : 22)} w={flat ? 44 : 16} h={flat ? 16 : 44} stroke={c} fill="#1b1b1b" />;
  return <Figure svg={ref} w={w} h={350} label="A robot turning on the spot with a left pod, a right pod and a sideways pod. The right pod counts one way and the left the other" controls={controls} note="Turning on the spot: the two forward pods count opposite ways. In this example they sit 90 mm from the middle and the side pod 120 mm behind it.">
    <g transform={`rotate(${-turn} ${cx} ${cy})`}>
    <Box x={cx - s / 2} y={cy - s / 2} w={s} h={s} fill="#232323" /><Arrow a={[cx, cy - 34]} b={[cx, cy - 82]} stroke={DIM} /><Label x={cx + 12} y={cy - 62} size={16} color={GREY} anchor="start">front</Label>
    <Arrow a={[cx - 6, cy]} b={[cx - d + 12, cy]} stroke={BLUE} /><Arrow a={[cx + 6, cy]} b={[cx + d - 12, cy]} stroke={GREEN} /><Arrow a={[cx, cy + 6]} b={[cx, cy + d - 12]} stroke={AMBER} />
    <Label x={cx - 36} y={cy - 12} color={BLUE} size={17}>yL</Label><Label x={cx + 36} y={cy - 12} color={GREEN} size={17}>yR</Label><Label x={cx + 12} y={cy + 42} color={AMBER} size={17} anchor="start">xS</Label>
    {pod(cx - d, cy, false, BLUE)}{pod(cx + d, cy, false, GREEN)}{pod(cx, cy + d, true, AMBER)}<Circle x={cx} y={cy} r={4} fill={INK} /></g>
    <Label x={cx - (phone ? 100 : 130)} y={290} color={BLUE} size={17}>left pod</Label><Label x={cx - (phone ? 100 : 130)} y={316} color={BLUE} size={17}>{mm(-90 * turn * rad)}</Label><Label x={cx} y={316} color={AMBER} size={17}>{mm(-120 * turn * rad)}</Label><Label x={cx + (phone ? 100 : 130)} y={316} color={GREEN} size={17}>{mm(90 * turn * rad)}</Label><Label x={cx} y={290} color={AMBER} size={17}>side pod</Label><Label x={cx + (phone ? 100 : 130)} y={290} color={GREEN} size={17}>right pod</Label><Label x={cx} y={344} size={15} color={GREY}>dot: the point you track</Label>
  </Figure>;
}

/** A quarter turn added up in n loops, with straight steps. */
export function LoopsCorner() {
  const { ref, w, phone } = useWidth(), [n, set] = useState(4), [how, pick] = useState(0), R = 500, k = phone ? (w - 54) / 680 : 300 / R, x0 = phone ? 40 : 150, y0 = R * k + 34, to = (p: number[]): [number, number] => [x0 + p[0] * k, y0 - p[1] * k];
  const steps = corner(n, R, Math.PI / 2, how ? 'middle' : 'start'), end = steps.at(-1)!, miss = Math.hypot(end[0] - R, end[1] - R), T = to([R, R]), E = to(end);
  return <Figure svg={ref} w={w} h={y0 + 40} label="A quarter circle added up from straight steps, next to the real arc" controls={<><Slide name="Loops in the turn" value={n} set={set} min={2} max={30} step={1} /><Pick label="Which way each step points" of={['Heading at the start', 'Heading halfway']} at={how} set={pick} /></>}
    note={<>After a quarter turn with a 500 mm radius it is <b>{miss < 10 ? miss.toFixed(1) : miss.toFixed(0)} mm</b> away from the truth. Arc steps would land on it with any number of loops.</>}>
    <Curve p={range(0, Math.PI / 2, 50).map(a => to([R * Math.sin(a), R * (1 - Math.cos(a))]))} color={DIM} dash="7 7" /><Line p={steps.map(to)} stroke={CORAL} width={2.4} rough={0.4} />{n < 13 && steps.slice(1, -1).map((p, i) => <circle key={i} cx={to(p)[0]} cy={to(p)[1]} r={3.6} fill={CORAL} />)}
    <Bot x={x0} y={y0} size={36} /><Circle x={T[0]} y={T[1]} r={7} stroke={INK} /><Circle x={E[0]} y={E[1]} r={5} stroke={CORAL} fill={CORAL} />
    <Label x={phone ? x0 + R * k * 0.45 : x0 + 12} y={phone ? y0 + 34 : 40} color={GREY} anchor="start" size={16}>dashed: the real arc</Label><Label x={phone ? 14 : x0 + 12} y={phone ? 24 : 66} color={CORAL} anchor="start" size={16}>straight steps</Label>
  </Figure>;
}

/** Subtracting two headings, with and without the wrap. */
export function ShortWay() {
  const { ref, w } = useWidth(), [now, setNow] = useState(170), [goal, setGoal] = useState(-160), [fix, set] = useState(0), cx = w / 2, cy = 142, r = 92, raw = goal - now, turn = fix ? wrap(raw) : raw, at = (deg: number, q: number): [number, number] => [cx + q * Math.cos(deg * rad), cy - q * Math.sin(deg * rad)], c = Math.abs(turn) > 180 ? CORAL : GREEN, pts = range(0, 1, 60).map(s => at(now + turn * s, 52)), tip = pts.at(-1)!, back = pts[Math.max(0, 59 - Math.ceil(700 / Math.max(12, Math.abs(turn))))], gap = Math.abs(wrap(raw)) < 26;
  return <Figure svg={ref} w={w} h={290} label="A robot heading and a target heading, and the turn between them" controls={<><Slide name="Heading now" value={now} set={setNow} min={-180} max={180} step={1} unit="°" /><Slide name="Target" value={goal} set={setGoal} min={-180} max={180} step={1} unit="°" /><span style={{ flexBasis: '100%' }} /><Pick label="How the error is worked out" of={['Plain subtraction', 'Wrapped']} at={fix} set={set} /></>}
    note={<>The robot turns <b>{Math.abs(turn).toFixed(0)}° {turn < 0 ? 'right' : 'left'}</b>.{Math.abs(turn) > 180 ? <> That's the long way. The short way is {Math.abs(wrap(raw)).toFixed(0)}° {wrap(raw) < 0 ? 'right' : 'left'}.</> : ''}</>}>
    <Circle x={cx} y={cy} r={r} stroke="#4a4a4a" />{[0, 90, 180, -90].map(d => { const p = at(d, r + 24); return <text key={d} x={p[0]} y={p[1] + 4} className="tick" textAnchor="middle">{d === 180 ? '±180°' : `${d}°`}</text>; })}
    <Curve p={pts} color={c} width={3} />{Math.abs(turn) > 14 && <Arrow a={back} b={tip} stroke={c} width={2.4} />}<Arrow a={at(now, 14)} b={at(now, r - 6)} stroke={BLUE} width={2.4} /><Arrow a={at(goal, 14)} b={at(goal, r - 6)} stroke={AMBER} width={2.4} />
    <circle cx={cx} cy={cy} r={5} fill={INK} /><Label x={cx - (gap ? 90 : 90)} y={282} color={BLUE} size={17}>heading now</Label><Label x={cx + 90} y={282} color={AMBER} size={17}>target</Label>
  </Figure>;
}

/** What a wrong pod offset looks like: spin on the spot and the reported position draws a circle. */
export function SpinCircle() {
  const { ref, w, phone } = useWidth(), k = phone ? 4.4 : 5.4, two = phone ? [w * 0.27, w * 0.75] : [190, 490], cy = 118, tr = spinTrace(6, 8), { t, controls } = useRun(ref, 6, 5), part = Math.min(1, t / 5), shown = tr.slice(0, Math.max(2, Math.round(part * tr.length))), end = shown.at(-1)!;
  return <Figure svg={ref} w={w} h={232} label="Spinning in place. With the right offsets the reported position stays still. With wrong ones it draws a circle" controls={controls} note={<>Computed for offsets that are 6 mm and 8 mm out. The circle's radius is <b>10 mm</b>, because √(6² + 8²) = 10.</>}>
    {two.map((x, i) => <g key={i} opacity={1}><g opacity={0.45}><Bot x={x} y={cy} deg={28 + 360 * part} size={phone ? 92 : 116}><path /></Bot></g>{i ? <Curve p={shown.map(p => [x + p[0] * k, cy - p[1] * k])} color={CORAL} /> : null}<circle cx={i ? x + end[0] * k : x} cy={i ? cy - end[1] * k : cy} r={5} fill={i ? INK : GREEN} /></g>)}
    <Label x={two[0]} y={214} color={GREEN} size={17}>offsets right</Label><Label x={two[1]} y={214} color={CORAL} size={17}>offsets wrong</Label>
  </Figure>;
}

/** Two guesses with their spreads, and the blend that trusts the sharper one more. */
export function TwoGuesses() {
  const { ref, w, phone } = useWidth(), [so, setO] = useState(20), [sc, setC] = useState(40), b = blend(0, so, 60, sc), a = useAxes(-80, 140, 0, 1.08, w, 290), top = bell(b.at, b.at, b.spread), X = range(-80, 140, 160), draw = (at: number, s: number): [number, number][] => X.map(x => [a.X(x), a.Y(bell(x, at, s) / top)]);
  return <Figure svg={ref} w={w} h={290} label="Two bell curves for odometry and the camera, and a narrower one for the blend" controls={<><Slide name="Odometry spread" value={so} set={setO} min={5} max={60} step={1} unit=" mm" /><Slide name="Camera spread" value={sc} set={setC} min={5} max={60} step={1} unit=" mm" /></>}
    note={<>Odometry says 0 mm and the camera says 60 mm. The blend moves <b>{(b.gain * 100).toFixed(0)}%</b> of the way, to <b>{b.at.toFixed(0)} mm</b>, with a spread of {b.spread.toFixed(0)} mm. Made-up example.</>}>
    <Axes a={a} xs={phone ? [-50, 0, 50, 100] : [-50, 0, 50, 100]} ys={[]} xl="position (mm)" yl="" /><Curve p={draw(0, so)} color={BLUE} /><Curve p={draw(60, sc)} color={AMBER} /><Curve p={draw(b.at, b.spread)} color={GREEN} width={3.2} /><Line p={[[a.X(b.at), a.B], [a.X(b.at), a.Y(1)]]} stroke={GREEN} dash="5 6" width={1.4} />
    {[['odometry', BLUE], ['camera', AMBER], ['blend', GREEN]].map(([t, c], i) => <Label key={t} x={w - 14} y={26 + i * 23} anchor="end" color={c} size={17}>{t}</Label>)}
  </Figure>;
}

/** Touching a wall gives one coordinate: the wall's place minus half the robot. */
export function WallReset() {
  const { ref, w, phone } = useWidth(), x0 = phone ? 26 : 70, wall = phone ? w - 22 : 610, k = (wall - x0) / 1790, half = 200 * k, c = wall - half, y = 104, { t, controls } = useRun(ref, 6, 4), go = Math.min(1, t / 2.5), from = x0 + half + (phone ? 100 : 160), rx = from + (c - from) * go, tilt = 14 * Math.min(1, 4 * (1 - go)), there = go === 1;
  return <Figure svg={ref} w={w} h={236} label="A robot drives into a wall, squares up and then knows its place" controls={controls}>
    <Line p={[[wall + 2, 22], [wall + 2, 186]]} width={6} stroke={INK} rough={0.4} /><Label x={wall + 6} y={16} anchor="end" size={16} color={GREY}>wall</Label><Circle x={x0} y={y} r={5} fill={INK} /><Label x={x0 - (phone ? 16 : 30)} y={y - 44} anchor="start" size={16} color={GREY}>field centre</Label>
    <Bot x={rx} y={y} deg={tilt} size={half * 2} />{there && <><Arrow a={[x0 + 10, y]} b={[c - half - 6, y]} stroke={BLUE} /><Label x={(x0 + c - half) / 2 + 6} y={y + 28} color={BLUE} size={17}>what we want</Label>
    <Arrow a={[x0, 176]} b={[wall - 4, 176]} stroke={DIM} /><Label x={(x0 + wall) / 2} y={200} size={17}>1,790 mm to the wall</Label><Label x={c - 24} y={y - half - 12} color={AMBER} size={16}>{phone ? '200' : 'half: 200 mm'}</Label><Label x={(x0 + wall) / 2} y={228} color={BLUE} size={17}>1,790 − 200 = 1,590 mm</Label></>}
  </Figure>;
}

/** Which way each mecanum wheel rolls for three basic moves. */
export function WheelMix() {
  const { ref, w, phone } = useWidth(), s = phone ? 58 : 100, h = phone ? 32 : 46, moves: [string, number[]][] = [['forward', [1, 1, 1, 1]], [phone ? 'left' : 'sideways, left', [-1, 1, 1, -1]], [phone ? 'turn left' : 'turn left', [-1, 1, -1, 1]]], cy = 112, { t, controls } = useRun(ref, 3), go = Math.min(1, t / 2.2), at = (i: number, cx: number) => i === 0 ? `translate(0 ${-26 * go})` : i === 1 ? `translate(${-22 * go} 0)` : `rotate(${-35 * go} ${cx} ${cy})`;
  return <Figure svg={ref} w={w} h={236} label="The direction each wheel rolls when a mecanum robot drives forward, slides left and turns left" controls={controls}>
    {moves.map(([name, d], i) => { const cx = w * (i * 2 + 1) / 6, spot: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]]; return <g key={name}><g transform={at(i, cx)}><Box x={cx - s / 2 + 8} y={cy - s / 2 - 4} w={s - 16} h={s + 8} fill="#232323" stroke="#6a6a6a" />
      {spot.map(([sx, sy], j) => { const x = cx + sx * s / 2, y = cy + sy * s * 0.52, up = d[j] > 0, c = up ? GREEN : CORAL; return <Arrow key={j} a={[x, y + (up ? h / 2 : -h / 2)]} b={[x, y + (up ? -h / 2 : h / 2)]} stroke={c} width={3} />; })}
      </g><Label x={cx} y={cy + 98} size={17}>{name}</Label></g>; })}
    <Label x={phone ? 8 : w / 2 - 20} y={232} color={GREEN} size={16} anchor={phone ? 'start' : 'end'}>green rolls forward</Label><Label x={phone ? w - 8 : w / 2 + 20} y={232} color={CORAL} size={16} anchor={phone ? 'end' : 'start'}>coral rolls back</Label>
  </Figure>;
}

// ---- paths ----
/** The same hold-up, for a robot that follows a stopwatch and one that follows the path. */
export function HeldUp() {
  const { ref, w, phone } = useWidth(), [wait, set] = useState(0.6), [mode, pick] = useState(0), a = useAxes(0, 4, 0, 2.2, w, 310), run = useMemo(() => held(wait, mode === 0), [wait, mode]), plan = moveTime(HOLD.d, HOLD.v, HOLD.a).time, thin = run.line.filter((_, i) => i % 12 === 0 || i === run.line.length - 1);
  return <Figure svg={ref} w={w} h={310} label="Distance along a path over time, for a robot that is held up for a moment" controls={<><Slide name="Held up for" value={wait} set={set} min={0} max={1.2} step={0.05} unit=" s" digits={2} /><Pick label="What the robot follows" of={['Follow the clock', 'Follow the path']} at={mode} set={pick} /></>}
    note={mode ? <>The target waits for the robot. It arrives at <b>{run.time.toFixed(1)} s</b> instead of {plan.toFixed(1)} s, and is never far behind.</> : <>The target runs on without it. The robot falls <b>{(run.gap * 1000).toFixed(0)} mm</b> behind, then needs spare speed to catch up. It arrives at {run.time.toFixed(1)} s, planned {plan.toFixed(1)} s.</>}>
    {wait > 0 && <rect x={a.X(HOLD.at)} y={a.T} width={a.X(HOLD.at + wait) - a.X(HOLD.at)} height={a.B - a.T} rx={6} fill={CORAL} opacity={0.09} />}<Axes a={a} xs={[0, 1, 2, 3, 4]} ys={[0, 0.5, 1, 1.5, 2]} xl="seconds" yl="metres driven" />
    {!mode && <Curve p={range(0, 4, 160).map(t => [a.X(t), a.Y(planAt(t, HOLD.d, HOLD.v, HOLD.a).s)])} color={DIM} dash="7 7" />}<Curve p={thin.map(([t, s]) => [a.X(t), a.Y(s)])} color={mode ? GREEN : BLUE} />
    <Label x={a.R} y={a.Y(0.72)} anchor="end" color={mode ? GREEN : BLUE} size={17}>robot</Label>{!mode && <Label x={a.R} y={a.Y(0.72) + 24} anchor="end" color={GREY} size={17}>dashed: the plan</Label>}{wait >= 0.3 && <Label x={a.X(HOLD.at + wait / 2)} y={a.B - 10} color={CORAL} size={phone ? 14 : 16}>held</Label>}
  </Figure>;
}

/** Two ends, two handles. The longer the handle, the harder the curve is pulled. */
export function PullHandles() {
  const { ref, w, phone } = useWidth(), [p, setP] = useState(500), [q, setQ] = useState(400), P: Four = [[0, 0], [p, 0], [1200, 700 - q], [1200, 700]], k = phone ? (w - 60) / 1240 : 0.36, x0 = phone ? 26 : 120, y0 = 700 * k + 34, to = ([x, y]: XY): [number, number] => [x0 + x * k, y0 - y * k];
  const T = range(0, 1, 121), tight = T.reduce((b, t) => { const c = Math.abs(bend(bezierV(P, t), bezierA(P, t))); return c > b.c ? { c, t } : b; }, { c: 0, t: 0 }), spot = to(bezier(P, tight.t)), R = 1000 / (tight.c * 1000);
  const knob = (a: XY, b: XY, c: string) => <><Line p={[to(a), to(b)]} stroke={c} dash="5 6" /><Circle x={to(b)[0]} y={to(b)[1]} r={7} stroke={c} fill="#1f1f1f" /></>;
  return <Figure svg={ref} w={w} h={y0 + 44} label="A Bezier curve between two poses, shaped by a handle at each end" controls={<><Slide name="Start handle" value={p} set={setP} min={50} max={1200} step={10} unit=" mm" /><Slide name="End handle" value={q} set={setQ} min={50} max={700} step={10} unit=" mm" /></>}
    note={<>Tightest bend: a radius of <b>{R.toFixed(0)} mm</b>, at the coral dot. Long handles bend gently at the ends, but push the bend somewhere else.</>}>
    {knob(P[0], P[1], AMBER)}{knob(P[3], P[2], GREEN)}<Curve p={T.map(t => to(bezier(P, t)))} width={3} /><Bot x={to(P[0])[0]} y={to(P[0])[1]} size={30} /><Bot x={to(P[3])[0]} y={to(P[3])[1]} deg={90} size={30} /><circle cx={spot[0]} cy={spot[1]} r={6} fill={CORAL} />
    <Label x={x0 + 20} y={y0 + 36} anchor="start" color={AMBER} size={17}>start handle</Label><Label x={to(P[3])[0] - 24} y={phone ? 24 : 38} anchor="end" color={GREEN} size={17}>end handle</Label>
  </Figure>;
}

/** The two limits on speed in a bend, for one example robot. */
export function CornerSpeed() {
  const { ref, w, phone } = useWidth(), a = useAxes(0, 1.5, 0, 2.8, w, 310), R = range(0.02, 1.5, 120), f = (r: number) => cornerSpeed(r, 4, 2, 0.3), low = (r: number) => Math.min(f(r).grip, f(r).wheel), m = [0.25, 1], { t, controls } = useRun(ref, 7, 4), r0 = 0.1 + 1.4 * Math.min(1, t / 6), now = f(r0);
  return <Figure svg={ref} w={w} h={310} label="The fastest speed in a bend against its radius, limited by grip and by wheel speed" controls={controls} note={<>A {r0.toFixed(2)} m bend: <b>{low(r0).toFixed(2)} m/s</b>, set by {now.grip < now.wheel ? 'grip' : 'the outside wheel'}. An example robot: 4 m/s² of sideways grip, wheels that top out at 2 m/s, and l + w = 0.3 m. Measure your own numbers.</>}>
    <Axes a={a} xs={[0, 0.5, 1, 1.5]} ys={[0, 0.5, 1, 1.5, 2]} xl="radius of the bend (m)" yl="speed (m/s)" /><Curve p={R.map(r => [a.X(r), a.Y(f(r).grip)])} color={AMBER} dash="7 6" /><Curve p={R.map(r => [a.X(r), a.Y(f(r).wheel)])} color={BLUE} dash="7 6" /><Curve p={R.map(r => [a.X(r), a.Y(low(r))])} color={GREEN} width={3.4} />
    <Line p={[[a.X(r0), a.B], [a.X(r0), a.Y(low(r0))]]} stroke={INK} dash="4 6" width={1.4} /><circle cx={a.X(r0)} cy={a.Y(low(r0))} r={7} fill={INK} />
    {m.map(r => <g key={r}><circle cx={a.X(r)} cy={a.Y(low(r))} r={5} fill={GREEN} /><Label x={r === 1 ? a.X(r) : a.X(r) + 10} y={a.Y(low(r)) + (r === 1 ? 28 : 24)} anchor={r === 1 ? 'end' : 'start'} size={16} color={GREEN}>{low(r).toFixed(1)} m/s</Label></g>)}
    <Label x={a.R} y={a.Y(f(1.5).grip) - 14} anchor="end" color={AMBER} size={17}>grip runs out</Label><Label x={a.R} y={a.Y(f(1.5).wheel) + (phone ? 62 : 28)} anchor="end" color={GREEN} size={17}>outer wheel</Label>
  </Figure>;
}

const ELL: XY[] = [[0, 0], [1500, 0], [1500, 1000]];
/** A robot that steers at a point ahead of it on the path. */
export function LookAhead() {
  const { ref, w, phone } = useWidth(), [r, set] = useState(350), [s, setS] = useState(48), k = phone ? (w - 74) / 1500 : 0.29, x0 = phone ? 26 : 130, y0 = 1000 * k + 50, to = (p: number[]): [number, number] => [x0 + p[0] * k, y0 - p[1] * k];
  const run = useMemo(() => pursue(ELL, [0, 220, 0], r), [r]), worst = Math.max(...run.filter(p => p[0] > 700).map(p => offPath(ELL, [p[0], p[1]]))), i = Math.round(s / 100 * (run.length - 1)), me = run[i], aim = lookAhead(ELL, [me[0], me[1]], r, me[0] > 1300 && me[1] > 150 ? 1 : 0).at, M = to(me), A = to(aim);
  return <Figure svg={ref} w={w} h={y0 + 46} label="Pure pursuit on a path with a corner" controls={<><Slide name="Look ahead" value={r} set={set} min={100} max={700} step={10} unit=" mm" /><Slide name="Along the drive" value={s} set={setS} min={0} max={100} step={1} unit="%" /></>}
    note={<>At the corner it gets up to <b>{worst.toFixed(0)} mm</b> away from the path. A simulation of a robot that only drives forward and steers.</>}>
    <Line p={ELL.map(to)} stroke={DIM} dash="8 7" width={2.2} /><Curve p={run.map(to)} /><clipPath id="ahead"><rect x={0} y={0} width={w} height={y0 + 46} /></clipPath><circle cx={M[0]} cy={M[1]} r={r * k} fill="none" stroke={AMBER} strokeWidth={1.4} strokeDasharray="4 6" clipPath="url(#ahead)" /><Line p={[M, A]} stroke={AMBER} /><Bot x={M[0]} y={M[1]} deg={me[2] / rad} size={28} /><circle cx={A[0]} cy={A[1]} r={6} fill={AMBER} />
    <Label x={phone ? 12 : x0} y={phone ? 50 : 66} anchor="start" color={GREY} size={16}>dashed: the path</Label><Label x={phone ? 12 : x0} y={phone ? 26 : 40} anchor="start" color={AMBER} size={16}>amber: the point it aims at</Label>
  </Figure>;
}

/** One error, two jobs: along the path and across it. */
export function ErrorSplit() {
  const { ref, w, phone } = useWidth(), o: [number, number] = phone ? [w * 0.27, 208] : [210, 208], d = 24 * rad, u: XY = [Math.cos(d), -Math.sin(d)], n: XY = [Math.sin(d), Math.cos(d)], L = phone ? 140 : 230, H = 86, start: [number, number] = [o[0] - n[0] * H, o[1] - n[1] * H], far = (q: number): [number, number] => [start[0] + u[0] * q, start[1] + u[1] * q], { t, controls } = useRun(ref, 5), across = H * Math.exp(-1.1 * t), along = 70 + (L - 70) * Math.exp(-0.7 * t), lead = L + 14 * t, aim = far(lead), foot = far(lead - along), bot: [number, number] = [foot[0] + n[0] * across, foot[1] + n[1] * across];
  return <Figure svg={ref} w={w} h={270} label="A robot off its path closes the error across the path faster than the error along it" controls={controls}>
    <Line p={[far(phone ? -24 : -110), far(L + (phone ? 40 : 130))]} stroke={DIM} dash="8 7" width={2.2} /><Line p={[bot, aim]} stroke={INK} dash="4 6" />{across > 14 && <Arrow a={bot} b={foot} stroke={CORAL} width={2.8} />}<Arrow a={foot} b={aim} stroke={GREEN} width={2.8} /><Bot x={bot[0]} y={bot[1]} deg={24} size={42} /><Circle x={aim[0]} y={aim[1]} r={8} stroke={AMBER} fill={AMBER} />
    <Label x={aim[0] + 14} y={aim[1] + 22} color={AMBER} anchor="start" size={17}>target</Label><Label x={(foot[0] + aim[0]) / 2 - 8} y={(foot[1] + aim[1]) / 2 - 16} color={GREEN} anchor="end" size={17}>along</Label>{across > 24 && <><Label x={(bot[0] + foot[0]) / 2 - 12} y={(bot[1] + foot[1]) / 2 + 4} color={CORAL} anchor="end" size={17}>across</Label><Label x={(bot[0] + aim[0]) / 2 + 14} y={(bot[1] + aim[1]) / 2 + 24} anchor="start" size={17}>whole error</Label></>}<Label x={w - 12} y={262} anchor="end" color={GREY} size={16}>dashed grey: the path</Label>
  </Figure>;
}

/** The speed you may still have at each distance from the end. */
export function StopInTime() {
  const { ref, w, phone } = useWidth(), a = useAxes(0, 0.8, 0, 2.4, w, 310), D = range(0, 0.8, 140), v = 1.5, { t, controls } = useRun(ref, 5, 2), left = 0.8 * (1 - Math.min(1, t / 4));
  return <Figure svg={ref} w={w} h={310} label="The fastest allowed speed against distance left, with and without a delay before braking" controls={controls} note={<>With <b>{(left * 1000).toFixed(0)} mm</b> left you may go <b>{mayGo(left, 3).toFixed(2)} m/s</b>, or {mayGo(left, 3, 0.1).toFixed(2)} m/s if braking starts 0.1 s late. Example braking of 3 m/s². At 1.5 m/s you need <b>375 mm</b> to stop. If nothing happens for the first 0.1 s, you need <b>525 mm</b>.</>}>
    <Axes a={a} xs={[0, 0.2, 0.4, 0.6, 0.8]} ys={[0, 0.5, 1, 1.5, 2]} xl="distance left (m)" yl="speed (m/s)" /><Line p={[[a.L, a.Y(v)], [a.X(0.525), a.Y(v)]]} stroke={DIM} dash="6 7" />{[0.375, 0.525].map((d, i) => <g key={d}><Line p={[[a.X(d), a.Y(v)], [a.X(d), a.B]]} stroke={i ? AMBER : GREEN} dash="5 6" width={1.5} /><circle cx={a.X(d)} cy={a.Y(v)} r={5} fill={i ? AMBER : GREEN} /></g>)}
    <Curve p={D.map(d => [a.X(d), a.Y(mayGo(d, 3))])} color={GREEN} width={3} /><Curve p={D.map(d => [a.X(d), a.Y(mayGo(d, 3, 0.1))])} color={AMBER} width={3} />{[0, 0.1].map(late => <circle key={late} cx={a.X(left)} cy={a.Y(mayGo(left, 3, late))} r={7} fill={late ? AMBER : GREEN} />)}<Label x={a.X(0.38)} y={a.Y(phone ? 2.08 : 1.98)} color={GREEN} anchor="end" size={17}>{phone ? 'brakes at once' : 'brakes act at once'}</Label><Label x={a.R} y={a.Y(1.22)} color={AMBER} anchor="end" size={17}>0.1 s late</Label>
  </Figure>;
}

/** Three turns with the same limits. The short one never reaches top speed. */
export function TurnProfile() {
  const { ref, w, phone } = useWidth(), a = useAxes(0, 3.4, 0, 210, w, 300), C = [GREEN, AMBER, BLUE], turns = [90, 180, 360], { t, controls } = useRun(ref, 4, 1), now = Math.min(3, t);
  return <Figure svg={ref} w={w} h={300} label="Turning speed over time for turns of 90, 180 and 360 degrees" controls={controls} note={<>After {now.toFixed(1)} s they have turned {turns.map(d => planAt(now, d, 180, 180).s.toFixed(0) + '°').join(', ')}. Limits of 180°/s and 180°/s², the starting values in the Road Runner quickstart. A 90° turn takes <b>1.4 s</b>, 180° takes <b>2.0 s</b> and 360° takes <b>3.0 s</b>.</>}>
    <Axes a={a} xs={[0, 1, 2, 3]} ys={[0, 60, 120, 180]} xl="seconds" yl="turning speed" fy={v => v + '°/s'} />
    {turns.map((d, i) => { const { time } = moveTime(d, 180, 180); return <Curve key={d} p={range(0, time, 121).map(t => [a.X(t), a.Y(planAt(t, d, 180, 180).v)])} color={C[i]} width={3} />; }).reverse()}
    <Line p={[[a.X(now), a.B], [a.X(now), a.Y(200)]]} stroke={INK} dash="4 6" width={1.4} />{turns.map((d, i) => <circle key={d} cx={a.X(now)} cy={a.Y(planAt(now, d, 180, 180).v)} r={6} fill={C[i]} />)}
    <Label x={a.X(0.71)} y={a.Y(24)} color={GREEN} size={17}>90°</Label><Label x={a.X(phone ? 1.6 : 1.62)} y={a.Y(phone ? 12 : 24)} color={AMBER} size={phone ? 15 : 17}>180°</Label><Label x={a.X(2.4)} y={a.Y(24)} color={BLUE} size={17}>360°</Label>
  </Figure>;
}

const ROOM = [{ x: 9, y: 0, w: 5, h: 17 }, { x: 9, y: 23, w: 5, h: 13 }, { x: 22, y: 9, w: 5, h: 27 }];
/** A* on 100 mm squares. The walls and blocks grow by the margin first. */
export function GridPath() {
  const { ref, w, phone } = useWidth(), [m, set] = useState(150), k = (phone ? Math.min(w - 4, 320) : 324) / 36, x0 = (w - 36 * k) / 2, y0 = 6, shut = useMemo(() => blocked(36, 36, ROOM, m / 100), [m]), r = useMemo(() => astar(shut, [4, 4], [31, 31]), [shut]), to = ([c, d]: XY): [number, number] => [x0 + (c + 0.5) * k, y0 + (d + 0.5) * k];
  const shade = shut.map((row, j) => row.map((s, i) => s ? `M${(x0 + i * k).toFixed(1)} ${(y0 + j * k).toFixed(1)}h${(k + 0.2).toFixed(1)}v${(k + 0.2).toFixed(1)}h${(-k - 0.2).toFixed(1)}Z` : '').join('')).join(''), S = to([4, 4]), E = to([31, 31]);
  return <Figure svg={ref} w={w} h={36 * k + 14} label="A path found on a grid around three blocks, with a safety margin" controls={<Slide name="Margin" value={m} set={set} min={0} max={400} step={10} unit=" mm" />}
    note={r.path ? <>Path length: <b>{(r.cost / 10).toFixed(2)} m</b>. Shaded squares are too close for the robot's middle.</> : <><b>No path.</b> With this margin the robot doesn't fit through the gap.</>}>
    <path d={shade} fill={CORAL} opacity={0.16} /><Box x={x0} y={y0} w={36 * k} h={36 * k} stroke="#6a6a6a" />{ROOM.map((b, i) => <Box key={i} x={x0 + b.x * k} y={y0 + b.y * k} w={b.w * k} h={b.h * k} fill="#333" seed={i + 2} />)}
    {r.path && <Curve p={r.path.map(to)} color={BLUE} width={3} />}<Circle x={S[0]} y={S[1]} r={7} fill={BLUE} stroke={BLUE} /><Circle x={E[0]} y={E[1]} r={7} fill={GREEN} stroke={GREEN} /><Label x={S[0]} y={S[1] - 13} size={16} color={BLUE}>start</Label><Label x={E[0]} y={E[1] + 25} size={16} color={GREEN}>goal</Label>
  </Figure>;
}

// ---- autonomous ----
/** Thirty seconds as blocks, with the spare time left visible. */
export function AutoBudget() {
  const { ref, w, phone } = useWidth(), parts: [string, number, string][] = [['score 1', 7, BLUE], ['score 2', 8, BLUE], ['score 3', 8, AMBER], ['park', 3, GREEN], ['spare', 4, DIM]], x0 = phone ? 8 : 24, k = (w - x0 * 2) / 30, { t: time, controls } = useRun(ref, 7, 6), now = Math.min(30, time * 5); let t = 0;
  if (phone) return <Figure svg={ref} w={w} h={286} controls={controls} label="A 30 second plan: two safe scores, one risky score, parking and spare time">{parts.map(([n, s, c], i) => { const x = x0 + t * k; t += s; return <g key={n}><Box x={x} y={10 + i * 46} w={s * k - 3} h={36} stroke={c} fill={now > t - s ? '#333' : '#232323'} seed={i + 3} /><Label x={i < 2 ? x + s * k + 8 : x - 8} y={34 + i * 46} anchor={i < 2 ? 'start' : 'end'} color={c === DIM ? GREY : c} size={16}>{`${n}, ${s} s`}</Label></g>; })}{[0, 10, 20, 30].map(s => <text key={s} x={x0 + s * k} y={258} className="tick" textAnchor={s === 0 ? 'start' : s === 30 ? 'end' : 'middle'}>{s}</text>)}<Label x={w / 2} y={280} size={16} color={GREY}>seconds</Label><circle cx={x0 + now * k} cy={240} r={6} fill={INK} /></Figure>;
  return <Figure svg={ref} h={150} controls={controls} label="A 30 second plan: two safe scores, one risky score, parking and spare time">{parts.map(([n, s, c], i) => { const x = x0 + t * k; t += s; return <g key={n}><Box x={x + 2} y={20} w={s * k - 4} h={60} stroke={c} fill={now > t - s ? '#333' : '#232323'} seed={i + 3} /><Label x={x + s * k / 2} y={47} color={c === DIM ? GREY : c} size={17}>{n}</Label><Label x={x + s * k / 2} y={68} color={GREY} size={15}>{s} s</Label></g>; })}{[0, 5, 10, 15, 20, 25, 30].map(s => <text key={s} x={x0 + s * k} y={102} className="tick" textAnchor="middle">{s}</text>)}<Label x={w / 2} y={132} size={16} color={GREY}>seconds</Label><Line p={[[x0 + now * k, 10], [x0 + now * k, 88]]} stroke={INK} width={2} /></Figure>;
}

/** Every step has three ways out, and all of them go somewhere. */
export function FallbackFlow() {
  const { ref, w, phone } = useWidth(), bw = phone ? 126 : 190, l = phone ? 4 : 110, r = phone ? w - bw - 4 : 380, mid = l + bw / 2, rm = r + bw / 2, { t, controls } = useRun(ref, 9, 1.5), way = Math.min(2, Math.floor(t / 3)), q = Math.min(1, (t - way * 3) / 2.2),
    paths: [number, number][][] = [[[mid, 54], [mid, 136]], [[l + bw + 2, 30], [rm, 30], [rm, 136]], [[w - 14, 222], [w - 14, 288], [(w + bw) / 2 + 4, 288]]],
    at = (p: [number, number][]) => { const long = p.slice(1).map((b, i) => Math.hypot(b[0] - p[i][0], b[1] - p[i][1])); let go = q * long.reduce((x, y) => x + y), i = 0; while (i < long.length - 1 && go > long[i]) go -= long[i++]; const k = long[i] ? Math.min(1, go / long[i]) : 0; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k]; }, dot = at(paths[way]),
    box = (x: number, y: number, t: string, c: string, s: number) => <><Box x={x} y={y} w={bw} h={44} stroke={c} fill="#232323" seed={s} /><Label x={x + bw / 2} y={y + 28} size={17}>{t}</Label></>;
  return <Figure svg={ref} w={w} h={328} label="A step can finish, run out of time, or be cut off by the match clock" controls={controls}>
    {box(l, 8, 'do the step', BLUE, 3)}<Arrow a={[mid, 54]} b={[mid, 136]} stroke={GREEN} /><Label x={mid + 12} y={100} anchor="start" color={GREEN} size={16}>it worked</Label>{box(l, 140, 'next step', GREEN, 4)}
    <Path d={`M${l + bw + 2} 30 H${rm} V62`} stroke={AMBER} /><Arrow a={[rm, 50]} b={[rm, 136]} stroke={AMBER} /><Label x={rm + (phone ? 4 : 0) - (phone ? 0 : 12)} y={phone ? 22 : 100} anchor={phone ? 'middle' : 'end'} color={AMBER} size={16}>too slow</Label>{box(r, 140, phone ? 'plan B' : 'plan B: skip or retry', AMBER, 5)}
    <Arrow a={[r - 2, 162]} b={[l + bw + 4, 162]} stroke={INK} />
    {way === 2 && <Line p={paths[2]} stroke={CORAL} />}<circle cx={dot[0]} cy={dot[1]} r={8} fill={[GREEN, AMBER, CORAL][way]} />
    <Line p={[[4, 222], [w - 4, 222]]} stroke="#4a4a4a" dash="6 7" /><Label x={w / 2} y={248} color={CORAL} size={16}>{phone ? 'any time: the clock is nearly out' : 'at any moment: the match clock is nearly out'}</Label>{box((w - bw) / 2, 266, 'go and park', CORAL, 6)}
  </Figure>;
}

/** Chance that a whole auto works, for three qualities of step. */
export function ChainOdds() {
  const { ref, w, phone } = useWidth(), a = useAxes(1, 12, 0, 1.05, w, 300), C: [number, string][] = [[0.99, GREEN], [0.95, AMBER], [0.9, CORAL]], N = range(1, 12, 12), { t, controls } = useRun(ref, 7, 2.5), n = Math.min(12, 1 + Math.floor(t * 2));
  return <Figure svg={ref} w={w} h={300} label="The chance that every step works, against the number of steps" controls={controls} note={<>With <b>{n} step{n > 1 ? 's' : ''}</b> in a row, all work {C.map(([p]) => `${Math.round(allOf(p, n) * 100)}%`).join(', ')} of the time.</>}><Axes a={a} xs={[1, 3, 6, 9, 12]} ys={[0, 0.25, 0.5, 0.75, 1]} xl="steps in a row" yl="" fy={v => Math.round(v * 100) + '%'} />
    <Line p={[[a.X(n), a.B], [a.X(n), a.Y(1)]]} stroke={INK} dash="4 6" width={1.4} />{C.map(([p, c]) => <circle key={c} cx={a.X(n)} cy={a.Y(allOf(p, n))} r={7} fill={c} />)}
    {C.map(([p, c]) => <g key={p}><Curve p={N.map(n => [a.X(n), a.Y(allOf(p, n))])} color={c} />{N.map(n => <circle key={n} cx={a.X(n)} cy={a.Y(allOf(p, n))} r={3.6} fill={c} />)}<Label x={a.R} y={a.Y(allOf(p, 12)) + (p === 0.9 ? 28 : 26)} anchor="end" color={c} size={16}>{Math.round(p * 100)}%{phone ? '' : ' per step'}</Label></g>)}</Figure>;
}

/** What a count of good runs does and doesn't tell you. */
export function RunsTell() {
  const { ref, w, phone } = useWidth(), [n, setN] = useState(10), [miss, setM] = useState(1), k = Math.max(0, n - miss), { low, high } = openRates(k, n), x0 = phone ? 18 : 60, X = (p: number) => x0 + p * (w - x0 * 2), pc = (p: number) => `${Math.round(p * 100)}%`;
  return <Figure svg={ref} w={w} h={150} label="The range of real success rates that fits a number of good runs" controls={<><Slide name="Runs" value={n} set={v => { setN(v); setM(Math.min(miss, v)); }} min={1} max={60} step={1} /><Slide name="Failed" value={miss} set={v => setM(Math.min(v, n))} min={0} max={20} step={1} /></>}
    note={<><b>{k} of {n}</b> worked, which is {pc(k / n)}. The real rate could still be anywhere from <b>{pc(low)} to {pc(high)}</b>.</>}>
    <Line p={[[X(0), 84], [X(1), 84]]} stroke="#4a4a4a" />{[0, 0.25, 0.5, 0.75, 1].map(p => <text key={p} x={X(p)} y={112} className="tick" textAnchor="middle">{pc(p)}</text>)}<Label x={w / 2} y={140} size={16} color={GREY}>real success rate</Label>
    <path d={`M${X(low)} 84H${Math.max(X(high), X(low) + 1)}`} stroke={BLUE} strokeWidth={14} strokeLinecap="round" opacity={0.75} /><circle cx={X(k / n)} cy={84} r={7} fill="#191919" stroke={AMBER} strokeWidth={3} /><Label x={Math.max(X(0) + 40, Math.min(X(1) - 40, X(k / n)))} y={56} color={AMBER} size={17}>you saw</Label><Label x={x0} y={24} anchor="start" color={BLUE} size={17}>blue: still possible</Label>
  </Figure>;
}
