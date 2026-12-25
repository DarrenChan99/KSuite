'use client';
import { useState, type ReactNode } from 'react';
import { MOTOR, RUN, bisect, bisectSteps, currentAt, fastest, lift, loop, motorAt, pulse, sag, stick } from '@/lib/code-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Path, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const SOFT = '#a8a8a8', FILL = '#262626', range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
/** A box with one or two centred lines in it. */
function Card({ x, y, w, h, a, b, size = 17, stroke = INK, fill = FILL, seed, color = INK }: { x: number; y: number; w: number; h: number; a: ReactNode; b?: ReactNode; size?: number; stroke?: string; fill?: string; seed?: number; color?: string }) {
  const m = x + w / 2, c = y + h / 2; return <><Box x={x} y={y} w={w} h={h} stroke={stroke} fill={fill} seed={seed} /><Label x={m} y={b ? c - 3 : c + 6} size={size} color={color}>{a}</Label>{b && <Label x={m} y={c + 17} size={14} color={SOFT}>{b}</Label>}</>;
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
