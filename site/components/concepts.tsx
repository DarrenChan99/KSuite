'use client';
import { useState } from 'react';
import { blind, corrected, fuse, uncorrected } from '@/lib/concepts';
import { lucky, runsFor, WHEEL } from '@/lib/physics';
import { Axes, Box, Circle, Curve, Figure, Label, Line, Slide, useAxes, useWidth, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const steps = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

/** The robot only knows where it is once per loop. This draws the worst case: it looks just before the line. */
export function LoopGap() {
  const { ref, w } = useWidth(), [ms, setMs] = useState(50), [v, setV] = useState(1.5), gap = blind(v, ms), X = (mm: number) => w * (0.059 + mm * 0.001265), line = 400, y = 108;
  const looks: number[] = []; for (let p = line - 1; p >= 0; p -= gap) looks.push(p);
  const seen = line - 1 + gap;
  return <Figure svg={ref} w={w} h={196} label="A robot driving toward a line. It passes the line before the next loop notices" controls={<><Slide name="Loop time" value={ms} set={setMs} min={5} max={100} step={1} unit=" ms" /><Slide name="Speed" value={v} set={setV} min={0.5} max={2.5} step={0.1} unit=" m/s" digits={1} /></>}
    note={<>The robot moves <b>{gap.toFixed(0)} mm</b> between looks, so it can pass the line by that much before the code knows. Braking distance comes on top. An example, not from a log.</>}>
    <Line p={[[X(0), y], [X(710), y]]} stroke={DIM} /><rect x={X(line)} y={y - 34} width={X(seen) - X(line)} height={68} fill={CORAL} opacity={0.13} />
    {looks.map((p, i) => <circle key={i} cx={X(p)} cy={y} r={gap < 12 ? 2 : 4.5} fill={BLUE} />)}
    <Line p={[[X(line), y - 52], [X(line), y + 44]]} stroke={AMBER} width={2.6} /><Label x={X(line)} y={y - 62} color={AMBER}>stop here</Label>
    <g transform={`translate(${X(seen)} ${y})`}><Box x={-20} y={-20} w={40} h={40} fill="#262626" stroke={CORAL} /><Line p={[[-6, -8], [8, 0], [-6, 8]]} stroke={CORAL} /></g>
    <Label x={X(0)} y={y + 40} color={BLUE} anchor="start">each dot is one look</Label><Label x={Math.min(w - 84, Math.max(X(line) + 74, X(seen)))} y={y + 62} color={CORAL}>first look past the line</Label>
  </Figure>;
}

/** Kalipso's measured wheel, with and without power * 12 / volts. */
export function BatterySag() {
  const { ref, w } = useWidth(), [volts, setU] = useState(10.5), [target, setT] = useState(50), [kP, setP] = useState(0.01), a = useAxes(8, 14, 0, 70, w), us = steps(8, 14, 61);
  const raw = uncorrected(volts, kP, target, WHEEL), fix = corrected(volts, target, WHEEL);
  return <Figure svg={ref} w={w} h={320} label="Wheel speed against battery voltage, with and without voltage correction" controls={<><Slide name="Battery" value={volts} set={setU} min={8} max={14} step={0.1} unit=" V" digits={1} /><Slide name="Target" value={target} set={setT} min={15} max={55} step={1} unit=" RPS" /><Slide name="kP" value={kP} set={setP} min={0} max={0.3} step={0.005} digits={3} /></>}
    note={<>At {volts.toFixed(1)} V the plain code settles <b>{Math.abs(raw - target).toFixed(1)} RPS</b> {raw <= target ? 'low' : 'high'}. {target - fix < 0.05 ? <>The corrected code holds the target.</> : <>The corrected code is out of push, <b>{(target - fix).toFixed(1)} RPS</b> low.</>} Calculated from the kS and kV we measured on December 23, 2026. Not a battery test.</>}>
    <Axes a={a} xs={[8, 9, 10, 11, 12, 13, 14]} ys={[0, 20, 40, 60]} xl="battery (volts)" yl="speed it settles at (RPS)" />
    <Line p={[[a.X(8), a.Y(target)], [a.X(14), a.Y(target)]]} stroke={DIM} dash="7 7" />
    <Curve p={us.map(u => [a.X(u), a.Y(Math.min(70, uncorrected(u, kP, target, WHEEL)))])} color={CORAL} /><Curve p={us.map(u => [a.X(u), a.Y(corrected(u, target, WHEEL))])} color={GREEN} />
    <Circle x={a.X(volts)} y={a.Y(Math.min(70, raw))} r={6} stroke={CORAL} fill="#1f1f1f" /><Circle x={a.X(volts)} y={a.Y(fix)} r={6} stroke={GREEN} fill="#1f1f1f" />
    <Label x={a.R} y={a.B - 40} color={GREEN} anchor="end">power × 12 / volts</Label><Label x={a.R} y={a.B - 14} color={CORAL} anchor="end">power as it is</Label>
  </Figure>;
}

/** Two bell curves and the one you get by weighing them. */
export function PullTogether() {
  const { ref, w } = useWidth(), [sa, setA] = useState(80), [sb, setB] = useState(50), [gap, setG] = useState(120), f = fuse(0, sa, gap, sb), a = useAxes(-250, 550, 0, 1.12, w, 300);
  const xs = steps(-250, 550, 201), hill = (m: number, s: number) => xs.map(x => [a.X(x), a.Y(f.spread / s * Math.exp(-((x - m) ** 2) / (2 * s * s)))] as [number, number]), far = f.apart > 3;
  return <Figure svg={ref} w={w} h={300} label="Two uncertain guesses of one position, and the combined guess between them" controls={<><Slide name="Odometry spread" value={sa} set={setA} min={15} max={150} step={5} unit=" mm" /><Slide name="Camera spread" value={sb} set={setB} min={15} max={150} step={5} unit=" mm" /><Slide name="How far apart" value={gap} set={setG} min={0} max={400} step={10} unit=" mm" /></>}
    note={far ? <>They are <b>{f.apart.toFixed(1)} spreads</b> apart. That almost never happens by chance, so one of them is probably wrong. Averaging would land where nobody thinks you are.</> : <>The camera gets <b>{(f.say * 100).toFixed(0)}%</b> of the say. The answer's spread is <b>{f.spread.toFixed(0)} mm</b>, tighter than either guess. Example numbers, not from a log.</>}>
    <Axes a={a} xs={[-200, 0, 200, 400]} ys={[]} xl="position along the field (mm)" yl="" />
    <Curve p={hill(0, sa)} color={BLUE} /><Curve p={hill(gap, sb)} color={AMBER} /><Curve p={hill(f.at, f.spread)} color={far ? CORAL : GREEN} width={3.2} dash={far ? '8 7' : undefined} />
    <Label x={a.R} y={38} color={BLUE} anchor="end">odometry</Label><Label x={a.R} y={64} color={AMBER} anchor="end">camera</Label><Label x={a.R} y={90} color={far ? CORAL : GREEN} anchor="end">{far ? "don't combine these" : 'combined'}</Label>
  </Figure>;
}

/** How long a lucky streak can run when nothing was fixed. */
export function LuckyRuns() {
  const { ref, w } = useWidth(), [rate, setR] = useState(0.2), [n, setN] = useState(5), a = useAxes(0, 30, 0, 1, w), need = runsFor(rate), chance = lucky(rate, n);
  return <Figure svg={ref} w={w} h={320} label="Chance that every run looks clean when the bug is still there" controls={<><Slide name="It used to fail" value={rate * 100} set={v => setR(v / 100)} min={5} max={60} step={5} unit="%" /><Slide name="Clean runs since" value={n} set={setN} min={1} max={30} step={1} /></>}
    note={<>If the fix did nothing, {n} clean run{n > 1 ? 's' : ''} would still happen <b>{chance < 0.001 ? 'less than 0.1' : (chance * 100).toFixed(chance < 0.1 ? 1 : 0)}%</b> of the time. You need <b>{need}</b> in a row to get that under 5%. This assumes each run fails on its own, at the same rate as before.</>}>
    <Axes a={a} xs={[0, 5, 10, 15, 20, 25, 30]} ys={[0, 0.25, 0.5, 0.75, 1]} xl="clean runs in a row" yl="chance all are clean" fy={v => v * 100 + '%'} />
    <Line p={[[a.X(0), a.Y(0.05)], [a.X(30), a.Y(0.05)]]} stroke={GREEN} dash="7 7" /><Curve p={steps(0, 30, 31).map(k => [a.X(k), a.Y(lucky(rate, k))])} color={BLUE} />
    <Circle x={a.X(n)} y={a.Y(chance)} r={7} stroke={AMBER} fill="#1f1f1f" /><Label x={Math.min(a.X(n) + 16, a.R - 104)} y={Math.max(a.Y(chance) - 14, a.T + 27)} color={AMBER} anchor="start">you are here</Label>
    {need <= 30 && <Circle x={a.X(need)} y={a.Y(0.05)} r={5} stroke={GREEN} fill={GREEN} />}<Label x={a.R} y={a.T + 27} color={GREEN} anchor="end">enough: {need} {w < 560 ? 'runs' : 'clean runs'}</Label>
  </Figure>;
}
