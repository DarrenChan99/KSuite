'use client';
import { useMemo, useState } from 'react';
import { corners, otherAnswer, turretRun } from '@/lib/aim-math';
import { armHold, hold, lead, shots, table, trapezoid } from '@/lib/motion-math';
import { WHEEL, spin } from '@/lib/physics';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Pick, PlayPause, Slide, Tags, useAxes, useClock, useWidth, DIM, INK, REAL, TARGET, GOOD, WRONG } from './sketch';

type P = [number, number];
const GREY = '#a8a8a8', FILL = '#262626';
const poly = (p: P[]) => 'M' + p.map(q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L') + 'Z';
const Time = ({ clock, max, name = 'Time' }: { clock: ReturnType<typeof useClock>; max: number; name?: string }) => <><PlayPause clock={clock} /><Slide name={name} value={clock.t} set={clock.set} min={0} max={max} step={0.05} unit=" s" digits={1} /></>;
/** A robot or camera from above, pointing up the page, turned clockwise by deg. */
const Bot = ({ x, y, deg = 0, s = 20, c = INK }: { x: number; y: number; deg?: number; s?: number; c?: string }) => <g transform={`translate(${x} ${y}) rotate(${deg})`}><Box x={-s} y={-s} w={2 * s} h={2 * s} fill={FILL} stroke={c} /><Line p={[[-7, -s * 0.2], [0, -s * 0.75], [7, -s * 0.2]]} stroke={c} /></g>;

// ---- vision ----

/** Perspective-n-point: a camera goes round a tag, and a second camera place that draws nearly the same four corners follows it. */
export function TagOrbit() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 12, 1.2), [z, setZ] = useState(1.5), [noise, setN] = useState(0.5);
  const yaw = 50 * Math.sin(clock.t / 12 * 2 * Math.PI), seen = corners(yaw, 0, z, 0.1, 822), o = otherAnswer(yaw, z, 0.1, 822), fooled = o.err < noise, other = corners(o.yaw, o.x, o.z, 0.1, 822), c = fooled ? WRONG : GREY;
  const top = 46, tx = phone ? w / 2 : 165, k = 62, cam = (a: number, d: number): P => [tx - d * k * Math.sin(a * Math.PI / 180), top + d * k * Math.cos(a * Math.PI / 180)];
  const me = cam(yaw, z), alt = cam(o.yaw, o.z), px = phone ? w / 2 : 505, py = phone ? 380 : 125, m = 1.7, at = (p: P): P => [px + p[0] * m, py + p[1] * m];
  // One corner, huge: a box four camera pixels wide.
  const bx = px - 66, by = py + 114, cell = 33, zoom = (p: P): P => [bx + 66 + Math.max(-60, Math.min(60, (p[0] - seen[1][0]) * cell)), by + 46 + Math.max(-40, Math.min(40, (p[1] - seen[1][1]) * cell))];
  const h = phone ? by + 122 : by + 118;
  return <Figure svg={ref} w={w} h={h} label="A camera circling a square tag, seen from above, beside the picture it takes. A second camera place gives almost the same four corners"
    controls={<><Time clock={clock} max={12} /><Slide name="Distance" value={z} set={setZ} min={0.6} max={3} step={0.1} unit=" m" digits={1} /><Slide name="Corner noise" value={noise} set={setN} min={0.1} max={2} step={0.1} unit=" px" digits={1} /></>}
    note={<>{Math.abs(yaw) < 1 ? 'Straight on, both answers are the same place.' : <>Camera {Math.abs(yaw).toFixed(0)}° off straight. {o.own ? 'The other answer' : 'The best fit turned the other way'}, {Math.abs(o.yaw).toFixed(0)}° on the other side, misses the corners by <b>{o.err.toFixed(2)} px</b>: {fooled ? 'less than the noise, so the camera can’t tell which is true.' : 'more than the noise, so the right one wins.'}</>} A made-up 100 mm tag, focal length 822 px, no lens bend. The noise is your slider, not a camera.</>}>
    <Line p={[[tx - 26, top], [tx + 26, top]]} stroke={INK} width={6} rough={0.3} />
    <Line p={[[tx, top], [tx, top + 3 * k]]} stroke="#4a4a4a" dash="5 8" />
    <Line p={[me, [tx, top]]} stroke={REAL} dash="6 6" /><Line p={[alt, [tx, top]]} stroke={c} dash="3 7" />
    <Circle x={alt[0]} y={alt[1]} r={11} stroke={c} dash="4 4" /><Circle x={me[0]} y={me[1]} r={9} stroke={REAL} fill={REAL} />
    <path d={poly(seen.map(at))} fill="#1c2a35" stroke={REAL} strokeWidth={2.4} /><path d={poly(other.map(at))} fill="none" stroke={c} strokeWidth={1.8} strokeDasharray="5 5" />
    {seen.map((p, i) => <circle key={i} cx={at(p)[0]} cy={at(p)[1]} r={4} fill={REAL} />)}
    <rect x={bx} y={by} width={132} height={92} rx={8} fill="#202020" stroke="#4a4a4a" />
    {[1, 2, 3].map(i => <path key={i} d={`M${bx + i * cell} ${by}v92`} stroke="#383838" />)}{[13, 46, 79].map(v => <path key={v} d={`M${bx} ${by + v}h132`} stroke="#383838" />)}
    <circle cx={zoom(seen[1])[0]} cy={zoom(seen[1])[1]} r={7} fill={REAL} /><circle cx={zoom(other[1])[0]} cy={zoom(other[1])[1]} r={9} fill="none" stroke={c} strokeWidth={2.4} />
    <Label x={bx + 66} y={by + 112} size={15} color={GREY}>one corner, in pixels</Label>
    <Label x={tx} y={top - 18} size={16}>tag, from above</Label><Label x={px} y={phone ? py - 92 : 24} size={16} color={GREY}>the picture</Label>
    <Tags w={w} h={h} at={[{ x: me[0] + (yaw < 0 ? 44 : -44), y: me[1] + 6, text: 'camera', color: REAL }, ...(Math.abs(yaw) > 4 ? [{ x: alt[0] + (yaw < 0 ? -16 : 16), y: alt[1] + 36, text: fooled ? 'also fits?' : o.own ? 'second answer' : 'other way', color: c }] : [])]} />
  </Figure>;
}

/** Calibration pictures arrive one by one and leave their corners behind. */
export function CalibrationSweep() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 9, 8.4), [flat, setFlat] = useState(0);
  const fw = phone ? w - 16 : 440, fh = fw * 0.7, x0 = (w - fw) / 2, shot = Math.min(7, Math.floor(clock.t));
  const good: [number, number, number, number, number][] = [[0.5, 0.5, 0.55, 0, 0], [0.2, 0.25, 0.4, 0.6, 0.2], [0.8, 0.25, 0.4, -0.6, 0.3], [0.8, 0.75, 0.42, -0.3, -0.6], [0.2, 0.75, 0.42, 0.4, -0.5], [0.5, 0.5, 0.78, 0.5, 0], [0.62, 0.4, 0.3, 0, 0.7], [0.38, 0.62, 0.62, 0, -0.6]];
  const quad = (i: number) => { const [u, v, s, a, b] = flat ? [0.5 + (i % 3 - 1) * 0.015, 0.5 + (i % 2) * 0.02, 0.45, 0, 0] : good[i]; const n = 4, pt = (p: number, q: number): P => { const x = p / n - 0.5, y = q / n - 0.5, d = 1 + x * a * 0.6 + y * b * 0.6; return [x0 + u * fw + x * s * fh * (1 - Math.abs(a) * 0.3) / d, v * fh + 30 + y * s * fh * (1 - Math.abs(b) * 0.3) / d]; }; return { pt, n }; };
  const now = quad(shot), c = flat ? WRONG : GOOD, all = (i: number) => { const q = quad(i); return Array.from({ length: 25 }, (_, k) => q.pt(k % 5, Math.floor(k / 5))); };
  return <Figure svg={ref} w={w} h={fh + 66} label="Calibration pictures one after another. Tilted and moved boards cover the whole picture. Flat centred ones pile up in the middle"
    controls={<><Time clock={clock} max={9} /><Pick label="How you move the board" of={['Tilt and move it', 'Hold it flat, centred']} at={flat} set={setFlat} /></>}
    note={flat ? <>Eight pictures that are all the same. The corners of the lens were never measured, and <b>bend lives there</b>.</> : <>Picture {shot + 1} of 8. Each one leaves its corners behind. Fill the whole frame.</>}>
    <Box x={x0} y={30} w={fw} h={fh} fill="#1f1f1f" stroke="#4a4a4a" />
    {Array.from({ length: now.n }, (_, i) => Array.from({ length: now.n }, (_, j) => <path key={`${i}${j}`} d={poly([now.pt(i, j), now.pt(i + 1, j), now.pt(i + 1, j + 1), now.pt(i, j + 1)])} fill={(i + j) % 2 ? '#3a3a3a' : '#c4c4c4'} opacity={0.8} />))}
    {Array.from({ length: shot + 1 }, (_, i) => all(i).map((p, k) => <circle key={`${i}-${k}`} cx={p[0]} cy={p[1]} r={2.6} fill={c} />))}
    <Label x={w / 2} y={20} size={16} color={GREY}>what the camera sees</Label><Label x={w / 2} y={fh + 56} size={16} color={c}>{flat ? 'corners measured: only the middle' : 'corners measured so far'}</Label>
  </Figure>;
}

// ---- shooting ----

const ROWS: P[] = [[1, 32], [1.5, 35], [2, 39.5], [2.5, 45.5], [3, 53]];
/** The distance slides along and the speed follows the table. */
export function ShotLookup() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 10, 3.4), d = +(2.05 - 1.35 * Math.cos(clock.t / 10 * 2 * Math.PI)).toFixed(2), out = d < 1 || d > 3, y = table(ROWS, d), a = useAxes(0.6, 3.5, 28, 58, w, 310);
  const i = ROWS.findIndex(r => r[0] >= d), near = out ? [] : [ROWS[Math.max(0, i - 1)], ROWS[Math.max(0, i)]];
  return <Figure svg={ref} w={w} h={310} label="A distance moves along the shot table and the wheel speed is read off the line between two tested rows"
    controls={<><PlayPause clock={clock} /><Slide name="Distance" value={d} set={v => clock.set(10 * Math.acos(Math.max(-1, Math.min(1, (2.05 - v) / 1.35))) / (2 * Math.PI))} min={0.7} max={3.4} step={0.05} unit=" m" digits={2} /></>}
    note={out ? <>{d.toFixed(2)} m is {d < 1 ? 'closer than' : 'farther than'} anything tested. <b>Don't shoot</b>: show the driver.</> : <>At {d.toFixed(2)} m the table gives <b>{y.toFixed(1)} RPS</b>, from the rows on each side. The numbers are invented.</>}>
    <rect x={a.L} y={a.T} width={a.X(1) - a.L} height={a.B - a.T} fill={WRONG} opacity={0.09} /><rect x={a.X(3)} y={a.T} width={a.R - a.X(3)} height={a.B - a.T} fill={WRONG} opacity={0.09} />
    <Axes a={a} xs={[1, 1.5, 2, 2.5, 3]} ys={[30, 40, 50]} xl="distance to the goal (m)" yl={phone ? 'RPS' : 'wheel speed (RPS)'} />
    <Line p={ROWS.map(([x, v]) => [a.X(x), a.Y(v)] as P)} stroke={REAL} width={2.2} rough={0.4} />
    {ROWS.map(r => <Circle key={r[0]} x={a.X(r[0])} y={a.Y(r[1])} r={near.includes(r) ? 9 : 6} fill="#22303a" stroke={near.includes(r) ? TARGET : REAL} />)}
    <Line p={[[a.X(d), a.B], [a.X(d), out ? a.T + 46 : a.Y(y)]]} stroke={out ? WRONG : TARGET} dash="6 6" />
    {!out && <><Line p={[[a.X(d), a.Y(y)], [a.L, a.Y(y)]]} stroke={TARGET} dash="6 6" /><circle cx={a.X(d)} cy={a.Y(y)} r={6} fill={TARGET} /></>}
    <Label x={a.L + 8} y={a.T + 30} anchor="start" size={16} color={out ? WRONG : TARGET}>{out ? 'not tested' : `${y.toFixed(1)} RPS`}</Label>
  </Figure>;
}

/** A goal goes round the robot and the turret follows, the long way at the stop. */
export function TurretFollow() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 9, 1.6), run = useMemo(() => turretRun(9), []), q = run[Math.min(run.length - 1, Math.round(clock.t * 50))];
  const x = w / 2, y = 170, r = phone ? 88 : 104, at = (d: number, l = r): P => [x - l * Math.sin(d * Math.PI / 180), y - l * Math.cos(d * Math.PI / 180)], blind = q.want !== q.want, back = !blind && Math.abs(q.want - q.at) > 20;
  const [gx, gy] = at(q.goal, r + 24), [tx, ty] = at(q.at, r - 16), [nx, ny] = at(q.at + 180, 38);
  return <Figure svg={ref} w={w} h={340} label="A goal circles a robot. Its turret follows until the hard stop, then turns the long way round"
    controls={<Time clock={clock} max={9} />} note={<>Turret at <b>{q.at.toFixed(0)}°</b>, goal at {q.goal.toFixed(0)}°, left is positive. {blind ? 'The goal is in the blind spot: hold still, don’t shoot.' : back ? 'At the stop, so it goes the long way. Don’t shoot until it arrives.' : 'On target.'} It may turn from −170° to 170° at 300° a second, both made up.</>}>
    <Bot x={x} y={y} s={44} c={DIM} />
    <path d={'M' + Array.from({ length: 21 }, (_, i) => at(170 + i).map(n => n.toFixed(1)).join(' ')).join('L')} stroke={WRONG} strokeWidth={11} fill="none" />
    <Line p={[[x, y], [tx, ty]]} stroke={blind || back ? WRONG : REAL} width={6} /><Circle x={x} y={y} r={9} fill={FILL} stroke={REAL} />
    <Line p={[[x, y], [gx, gy]]} stroke={TARGET} dash="4 8" /><Circle x={gx} y={gy} r={11} stroke={TARGET} fill="#33291a" />
    <Tags w={w} h={340} at={[{ x: gx, y: gy + 38, text: 'goal', color: TARGET }, { x: nx, y: ny + 5, text: 'turret', color: REAL }, { x, y: y + r + 30, text: 'wires stop here', color: WRONG }]} />
  </Figure>;
}

/** Shoot while driving: the ball keeps the robot's speed, so what you aim at decides where it lands. */
export function MovingBall() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 2.4, 1), [v, setV] = useState(1.2), [aimed, setA] = useState(1);
  const D = 3, ball = 5, z = lead(0, D, v, 0, d => d / ball, 40).at(-1)!, to = aimed ? [z.x, z.y] : [0, D], len = Math.hypot(to[0], to[1]), T = D / (ball * to[1] / len);
  const k = phone ? 66 : 80, x = w / 2, y = 290, P = (a: number, b: number): P => [x + a * k, y - b * k], shot = 0.4, t = Math.max(0, Math.min(T, clock.t - shot));
  const bx = (ball * to[0] / len + v) * t, by = ball * to[1] / len * t, rob = v * (clock.t - shot), miss = (ball * to[0] / len + v) * T, hit = Math.abs(miss) < 0.05;
  const [rx, ry] = P(Math.max(-2, Math.min(2, rob)), 0), [ox, oy] = P(bx, by), goal = P(0, D);
  return <Figure svg={ref} w={w} h={340} label="A robot drives past a goal and shoots. Aimed straight at the goal the ball drifts past it. Aimed to the side it lands in"
    controls={<><Time clock={clock} max={2.4} /><Slide name="Robot speed" value={v} set={setV} min={-1.5} max={1.5} step={0.1} unit=" m/s" digits={1} /><Pick label="Aim" of={['At the goal', 'To the side']} at={aimed} set={setA} /></>}
    note={<>{hit ? <>This shot <b>lands in the goal</b>.</> : <>This shot misses by <b>{Math.abs(miss).toFixed(2)} m</b>.</>} It leaves at 0.4 s, goes 5 m of floor a second and has no drag: an example ball.</>}>
    <Circle x={goal[0]} y={goal[1]} r={17} stroke={GOOD} fill="#1f3329" />
    <Line p={[P(0, 0), P(to[0], to[1])]} stroke={TARGET} dash="7 7" /><Line p={[P(0, 0), goal]} stroke="#4a4a4a" dash="3 8" />
    {t > 0 && <Line p={[P(0, 0), [ox, oy]]} stroke={hit ? GOOD : WRONG} width={2.6} rough={0.3} />}
    <Bot x={rx} y={ry} s={18} c={REAL} />{t > 0 && <circle cx={ox} cy={oy} r={8} fill={hit ? GOOD : WRONG} />}
    <Tags w={w} h={340} at={[{ x: goal[0] + (v < 0 ? -40 : 40), y: goal[1] + 6, text: 'goal', color: GOOD }, { x: P(to[0] * 0.5, to[1] * 0.5)[0] + (v < 0 ? 42 : -42), y: P(0, to[1] * 0.5)[1], text: 'aim', color: TARGET }, { x: rx, y: ry + 46, text: 'robot', color: REAL }]} />
  </Figure>;
}

/** Two wheels feed three balls. The curves draw themselves as time passes. */
export function DipRace() {
  const { ref, w } = useWidth(), clock = useClock(ref, 2, 1.55), a = useAxes(0, 2, 80, 103, w, 270, 0, 60), light = useMemo(() => shots(0.2, 0.5), []), heavy = useMemo(() => shots(0.1, 1), []);
  const upTo = (p: P[]) => p.filter(q => q[0] <= clock.t), now = (p: P[]) => (upTo(p).at(-1)?.[1] ?? 1) * 100, ball = [0.2, 0.7, 1.2].find(s => clock.t >= s && clock.t < s + 0.25);
  return <Figure svg={ref} w={w} h={330} label="Speed of a light and a heavy wheel while three balls go through"
    controls={<Time clock={clock} max={2} />} note={<>Now <b>{now(light).toFixed(0)}%</b> light, <b>{now(heavy).toFixed(0)}%</b> heavy. Made-up shooter: each ball takes 20% of the light wheel's energy, and the motor could reach 125% of the target.</>}>
    <Axes a={a} xs={[0, 0.5, 1, 1.5, 2]} ys={[80, 90, 100]} xl="seconds" yl="" fy={v => v + '%'} />
    <Curve p={upTo(light).map(([t, v]) => [a.X(t), a.Y(v * 100)])} color={TARGET} /><Curve p={upTo(heavy).map(([t, v]) => [a.X(t), a.Y(v * 100)])} />
    {ball !== undefined && <circle cx={w / 2 - 70 + (clock.t - ball) * 560} cy={34} r={11} fill={INK} />}
    <Circle x={w / 2 - 90} y={34} r={20} fill={FILL} /><Line p={[[w / 2 - 90, 34], [w / 2 - 90 + 18 * Math.cos(clock.t * 14), 34 + 18 * Math.sin(clock.t * 14)]]} stroke={REAL} />
    <Label x={a.R} y={a.Y(86)} anchor="end" size={16} color={TARGET}>light wheel</Label><Label x={a.R} y={a.Y(83)} anchor="end" size={16} color={REAL}>twice the inertia</Label><Label x={w / 2 - 118} y={40} anchor="end" size={16} color={GREY}>a ball</Label>
  </Figure>;
}

// ---- control ----

/** One trip round a feedback loop, with the live numbers of a simulated wheel. */
export function LoopRound() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 4, 0.15), T = 33, kP = 0.05, run = useMemo(() => spin({ kS: WHEEL.kS, kV: WHEEL.kV, kP, target: T, seconds: 4, ball: 2 }), []);
  const v = run[Math.min(run.length - 1, Math.round(clock.t * 100))][1], e = T - v, guess = WHEEL.kS + WHEEL.kV * T, power = Math.max(0, Math.min(1, guess + kP * e));
  const bw = phone ? (w - 40) / 2 : 230, L = phone ? 8 : 70, R = w - L - bw, boxes: [number, number, string, string, string][] = [[L, 30, 'error', `${T} − ${v.toFixed(1)} = ${e.toFixed(1)}`, WRONG], [R, 30, 'power', `${guess.toFixed(2)} + ${(kP * e).toFixed(2)}`, TARGET], [R, 160, 'motor', `${power.toFixed(2)} of full`, INK], [L, 160, 'wheel speed', `${v.toFixed(1)} RPS`, REAL]];
  const cx = [L + bw / 2, R + bw / 2], cy = [64, 194], path: P[] = [[cx[0], cy[0]], [cx[1], cy[0]], [cx[1], cy[1]], [cx[0], cy[1]]], s = clock.t * 3.2 % 4, i = Math.floor(s), a = path[i], b = path[(i + 1) % 4];
  return <Figure svg={ref} w={w} h={262} label="The loop: the error sets the power, the power turns the motor, the wheel speed is read back and makes the next error"
    controls={<Time clock={clock} max={4} />} note={<>Target 33 RPS. A ball goes through at 2 s: <b>the error jumps and the power follows</b>. A real loop goes round many times a second. Simulated from the measured kS, kV and kA, with kP 0.05 and no limit on the correction.</>}>
    <Arrow a={[L + bw + 2, cy[0]]} b={[R - 2, cy[0]]} /><Arrow a={[cx[1], 100]} b={[cx[1], 158]} /><Arrow a={[R - 2, cy[1]]} b={[L + bw + 2, cy[1]]} /><Arrow a={[cx[0], 158]} b={[cx[0], 100]} />
    {boxes.map(([x, y, n, val, c]) => <g key={n}><Box x={x} y={y} w={bw} h={68} fill="#202020" stroke={c} /><Label x={x + bw / 2} y={y + 27} size={16} color={GREY}>{n}</Label><Label x={x + bw / 2} y={y + 53} color={c} size={phone ? 16 : 19}>{val}</Label></g>)}
    <circle cx={a[0] + (b[0] - a[0]) * (s - i)} cy={(a[1] + (b[1] - a[1]) * (s - i))} r={6} fill={TARGET} opacity={Math.abs(s - i - 0.5) < 0.2 ? 1 : 0} />
    <Label x={w / 2} y={250} size={16} color={GREY}>then round again</Label>
  </Figure>;
}

/** An arm swings and the power to hold it follows the sideways distance. */
export function ArmSwing() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 8, 1.33), deg = Math.round(45 - 45 * Math.cos(clock.t / 8 * 2 * Math.PI)), L = phone ? w * 0.48 : 210, x = phone ? 36 : 150, y = 262, r = deg * Math.PI / 180, q: P = [x + L * Math.cos(r), y - L * Math.sin(r)], k = armHold(1, deg), bar = w - (phone ? 34 : 90);
  return <Figure svg={ref} w={w} h={330} label="An arm swinging from level to straight up. The sideways distance to the weight shrinks, and so does the power to hold it"
    controls={<><PlayPause clock={clock} /><Slide name="Angle" value={deg} set={v => clock.set(8 * Math.acos(1 - v / 45) / (2 * Math.PI))} min={0} max={90} step={1} unit="°" /></>}
    note={<>At {deg}° it needs <b>{k.toFixed(2)} of kG</b>: the same share as the amber sideways distance.</>}>
    <Line p={[[x, y], [x + L, y]]} stroke="#4a4a4a" dash="5 7" /><Line p={[[x, y], q]} width={5} stroke={REAL} /><Circle x={x} y={y} r={8} fill={FILL} /><Circle x={q[0]} y={q[1]} r={14} fill="#22303a" stroke={REAL} />
    <Arrow a={[q[0], q[1] + 18]} b={[q[0], q[1] + 46]} stroke={GREY} />
    <Line p={[[x, y + 34], [Math.max(x + 1, q[0]), y + 34]]} stroke={TARGET} width={3} /><Line p={[q, [q[0], y + 34]]} stroke="#4a4a4a" dash="3 7" />
    <rect x={bar} y={y - 180} width={24} height={180} rx={6} fill="#242424" /><rect x={bar} y={y - 180 * k} width={24} height={Math.max(2, 180 * k)} rx={6} fill={TARGET} />
    <Label x={bar + 12} y={y - 192} size={16} color={TARGET}>power</Label><Label x={x + Math.max(40, L * k / 2)} y={y + 58} size={16} color={TARGET}>sideways distance</Label><Label x={8} y={24} anchor="start" size={16}>{deg}°</Label>
  </Figure>;
}

/** The planned move, as a carriage that really drives it. */
export function ProfileRun() {
  const { ref, w, phone } = useWidth(), [d, setD] = useState(1.2), p = trapezoid(d, 1, 2), clock = useClock(ref, 2.8, 0.85), a = useAxes(0, 2.8, 0, 1.2, w, 220, 0, 100), q = p.at(clock.t - 0.2);
  const x0 = phone ? 20 : 60, k = (w - 2 * x0) / 2, T = [0, 0.2, ...Array.from({ length: 80 }, (_, i) => 0.2 + p.T * (i + 1) / 80), 2.8];
  return <Figure svg={ref} w={w} h={320} label="A carriage speeds up, cruises and slows down, with its place on the speed graph"
    controls={<><Time clock={clock} max={2.8} /><Slide name="Distance" value={d} set={setD} min={0.1} max={2} step={0.05} unit=" m" digits={2} /></>}
    note={<>The move takes <b>{p.T.toFixed(2)} s</b>. {p.hold > 1e-9 ? 'Speed up, hold, slow down.' : 'Too short to reach top speed, so the plan is a triangle.'} Limits here: 1 m/s and 2 m/s².</>}>
    <Line p={[[x0, 66], [w - x0, 66]]} stroke={DIM} />
    <Line p={[[x0 + d * k, 34], [x0 + d * k, 76]]} stroke={TARGET} width={3} /><Box x={x0 + q.x * k - 18} y={40} w={36} h={26} fill="#22303a" stroke={REAL} />
    <Label x={Math.max(x0 + 24, Math.min(w - x0, x0 + d * k))} y={24} size={16} color={TARGET}>target</Label>
    <Axes a={a} xs={[0, 0.5, 1, 1.5, 2, 2.5]} ys={[0, 0.5, 1]} xl="seconds" yl="planned speed (m/s)" />
    <Curve p={T.map(t => [a.X(t), a.Y(p.at(t - 0.2).v)])} />
    <Line p={[[a.X(clock.t), a.B], [a.X(clock.t), a.T + 18]]} stroke={GREY} dash="4 6" rough={0.2} /><circle cx={a.X(clock.t)} cy={a.Y(q.v)} r={6} fill={REAL} />
  </Figure>;
}

/** Two slides race to 1 m. One keeps adding to its sum at full power. */
export function WindupRace() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 5, 1.6), runs = useMemo(() => [false, true].map(stopWindup => hold({ kP: 3, kI: 4, target: 1, seconds: 5, stopWindup })), []);
  const x0 = phone ? 16 : 40, k = (w - x0 - (phone ? 30 : 60)) / 1.8, at = (p: typeof runs[number]) => p[Math.min(p.length - 1, Math.round(clock.t * 100))];
  return <Figure svg={ref} w={w} h={262} label="Two slides moving one metre. The one whose sum never stops flies past the target and comes back slowly"
    controls={<Time clock={clock} max={5} />} note={<>The amber bar is the power kI is asking for. Coral keeps <b>adding while the motor is already flat out</b>, so it must run past to empty the sum. Simulated, kP 3 and kI 4.</>}>
    {runs.map((run, i) => { const q = at(run), y = 62 + i * 122, c = i ? GOOD : WRONG; return <g key={i}>
      <Label x={x0} y={y - 40} anchor="start" size={16} color={c}>{i ? 'sum stops at full power' : 'sum never stops'}</Label><Line p={[[x0, y + 16], [w - 8, y + 16]]} stroke={DIM} />
      <Box x={x0 + q.x * k} y={y - 18} w={32} h={32} fill={FILL} stroke={c} />
      <rect x={x0} y={y + 30} width={w - x0 - 8} height={10} rx={5} fill="#242424" /><rect x={x0} y={y + 30} width={Math.max(0, Math.min(w - x0 - 8, q.i / 3 * (w - x0 - 8)))} height={10} rx={5} fill={TARGET} />
      <path d={`M${x0 + (w - x0 - 8) / 3} ${y + 26}v18`} stroke={INK} strokeWidth={1.6} />
      <Line p={[[x0 + k + 16, y - 30], [x0 + k + 16, y + 16]]} stroke={TARGET} dash="4 5" />
    </g>; })}
    <Label x={x0 + k + 16} y={20} size={16} color={TARGET}>target</Label><Label x={x0 + (w - x0 - 8) / 3} y={250} size={15} color={GREY}>all the motor has</Label>
  </Figure>;
}

// ---- wiring ----

const PLUGS = [['battery plug', 0, 'Everything goes dark'], ['switch', 1, 'Everything goes dark'], ['motor power', 3, 'No sensor changes. Turn that motor by hand and its encoder still counts'], ['encoder wire', 4, 'Turn the motor by hand and its number stays stuck']] as const;
/** Wiggle one plug at a time and see what dies. */
export function WiggleTest() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 8, 5), at = Math.min(3, Math.floor(clock.t / 2)), loose = clock.t % 2 > 0.7, [name, , what] = PLUGS[at];
  const nodes = ['battery', 'switch', 'hub', 'motor'], dark = (i: number) => loose && (at === 0 ? i > 0 : at === 1 ? i > 1 : at === 2 ? i === 3 : false);
  const bw = phone ? 120 : 108, pos = (i: number): P => phone ? [w / 2 - bw / 2, 16 + i * 80] : [14 + i * 181, 60];
  const links: [number, number, number][] = [[0, 1, 0], [1, 2, 1], [2, 3, 2], [3, 2, 3]];
  return <Figure svg={ref} w={w} h={phone ? 340 : 190} label="Battery, switch, hub and motor. One connector at a time is wiggled and what goes dark shows where the fault is"
    controls={<><PlayPause clock={clock} /><Pick label="Wiggle" of={PLUGS.map(p => p[0])} at={at} set={i => clock.set(i * 2 + 1.2)} /></>} note={<><b>Wiggle: {name}.</b> {loose ? what + '.' : 'Watch the numbers.'}</>}>
    {links.map(([from, to, plug]) => { const [fx, fy] = pos(from), [tx, ty] = pos(to), enc = plug === 3, sel = plug === at, shake = sel && loose ? Math.sin(clock.t * 40) * 5 : 0;
      const a: P = phone ? [w / 2 + (enc ? 36 : plug === 2 ? -36 : 0), enc ? fy : fy + 50] : [enc ? fx : fx + bw, enc ? 122 : plug === 2 ? 76 : 86], b: P = phone ? [a[0], enc ? ty + 50 : ty] : [enc ? tx + bw : tx, a[1]];
      const m: P = [(a[0] + b[0]) / 2 + (phone ? shake : 0), (a[1] + b[1]) / 2 + (phone ? 0 : shake)], off = sel && loose;
      return <g key={plug}><Line p={[a, m, b]} stroke={off ? WRONG : enc ? REAL : TARGET} width={3} dash={off ? '5 6' : undefined} /><circle cx={m[0]} cy={m[1]} r={sel ? 8 : 5} fill={off ? WRONG : TARGET} /></g>; })}
    {nodes.map((n, i) => { const [x, y] = pos(i); return <g key={n} opacity={dark(i) ? 0.28 : 1}><Box x={x} y={y} w={bw} h={50} fill={FILL} stroke={dark(i) ? DIM : INK} seed={i + 2} /><Label x={x + bw / 2} y={y + 31}>{n}</Label></g>; })}
    <Label x={phone ? w / 2 - 46 : 502} y={phone ? 246 : 58} anchor={phone ? 'end' : 'middle'} size={14} color={TARGET}>power</Label><Label x={phone ? w / 2 + 46 : 502} y={phone ? 246 : 145} anchor={phone ? 'start' : 'middle'} size={14} color={REAL}>encoder</Label>
  </Figure>;
}
