'use client';
import { useMemo, useState } from 'react';
import { WHEEL, drift, kvOnly, reach, swing } from '@/lib/physics';
import { Arrow, Axes, Box, Curve, Figure, Label, Line, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const pct = (v: number) => (v * 100).toFixed(0) + '%';
/** The next round number up, so an axis only changes size in steps. */
const upTo = (v: number, steps: number[]) => steps.find(s => v <= s) ?? steps[steps.length - 1];

/** Flywheel: what goes wrong when kS is left out and kV is tuned to cover for it. */
export function PowerShare() {
  const { ref, w, phone } = useWidth(), [at, set] = useState(50), left = phone ? 62 : 92, k = w - left - (phone ? 8 : 116);
  return <Figure svg={ref} w={w} h={286} label="Motor power needed at 15, 33 and 50 turns per second, split into friction and speed, next to the power a kV-only guess gives" controls={<Slide name="kV tuned at" value={at} set={set} min={15} max={55} step={1} unit=" RPS" />}
    note={<>With no kS, one kV can only be right at the speed it was tuned at. Worked out from the kS and kV measured on December 23, 2026.</>}>
    <Label x={left} y={20} anchor="start" size={16} color={CORAL}>friction (kS)</Label><Label x={left + (phone ? 100 : 118)} y={20} anchor="start" size={16} color={BLUE}>speed (kV)</Label>{!phone && <Label x={left + 226} y={20} anchor="start" size={16} color={AMBER}>the guess with kV only</Label>}
    {[15, 33, 50].map((v, i) => { const y = 40 + i * 82, { need, guess } = kvOnly(at, v), off = guess - need, f = k * WHEEL.kS; return <g key={v}>
      <Label x={left - 12} y={y + 21} anchor="end">{v}</Label><Label x={left - 12} y={y + 38} anchor="end" size={14} color="#a8a8a8">RPS</Label>
      <Box x={left} y={y} w={f} h={26} stroke={CORAL} fill="#3a2621" seed={i + 2} /><Box x={left + f + 2} y={y} w={k * WHEEL.kV * v} h={26} stroke={BLUE} fill="#1d2a33" seed={i + 5} /><Label x={left + f / 2} y={y + 19} size={15}>{pct(WHEEL.kS / need)}</Label>
      <path d={`M${left + 2} ${y + 38}H${left + k * Math.min(1, guess)}`} stroke={AMBER} strokeWidth={5} strokeLinecap="round" /><Label x={phone ? left : left + k * Math.max(need, Math.min(1, guess)) + 12} y={y + (phone ? 60 : 30)} anchor="start" size={15} color={AMBER}>{phone ? 'kV only: ' : ''}{Math.abs(off / need) < 0.005 ? 'right' : `${pct(Math.abs(off) / need)} ${off < 0 ? 'short' : 'too much'}`}</Label>
    </g>; })}
  </Figure>;
}

/** Odometry: drive laps with one number wrong and see which ones make the miss grow. */
const NUMBERS = [
  { name: 'Counts per mm', key: 'counts', unit: '%', max: 2, step: 0.1, start: 0.5, by: 100, digits: 1 },
  { name: 'Heading scale', key: 'heading', unit: '%', max: 3, step: 0.1, start: 1, by: 100, digits: 1 },
  { name: 'Pod offset', key: 'offset', unit: ' mm', max: 40, step: 1, start: 30, by: 1, digits: 0 },
  { name: 'Track width', key: 'track', unit: ' mm', max: 40, step: 1, start: 30, by: 1, digits: 0 },
] as const;
export function DriftLab() {
  const { ref, w, phone } = useWidth(), [i, pick] = useState(1), [vals, setVals] = useState<number[]>(NUMBERS.map(n => n.start)), [laps, setLaps] = useState(3), n = NUMBERS[i];
  const rows = useMemo(() => drift({ [n.key]: vals[i] / n.by }, laps), [i, vals, laps, n]), worst = Math.max(...rows.map(r => r.miss)), top = upTo(worst * 1.05, [50, 100, 200, 500, 1000, 2000]), end = rows[rows.length - 1], total = end.d / 1000;
  const size = phone ? Math.min(250, w - 20) : 262, mx = phone ? w / 2 : 150, my = phone ? size / 2 + 26 : 172, s = size / 3600, at = (p: readonly number[]): [number, number] => [mx + p[0] * s, my + (1200 - p[1]) * s], thin = rows.filter((_, k) => k % 6 === 0 || k === rows.length - 1);
  const a = useAxes(0, total, 0, top, phone ? w : 380, 296, phone ? 0 : 300, phone ? size + 42 : 14), mark = (p: readonly number[], c: string) => { const [x, y] = at(p); return <g transform={`translate(${x} ${y}) rotate(${-p[2] * 180 / Math.PI})`}><Box x={-13} y={-13} w={26} h={26} stroke={c} fill="#262626" /><Line p={[[-4, -5], [5, 0], [-4, 5]]} stroke={c} /></g>; };
  return <Figure svg={ref} w={w} h={phone ? size + 344 : 326} label="A robot drives laps while one number is wrong. The left picture shows the real path and the path odometry reports. The right chart shows the miss as it drives" controls={<><Pick label="Which number is wrong" of={NUMBERS.map(n => n.name)} at={i} set={pick} />
      <Slide name="Wrong by" value={vals[i]} set={v => setVals(vals.map((q, k) => k === i ? v : q))} min={0} max={n.max} step={n.step} unit={n.unit} digits={n.digits} /><Slide name="Laps" value={laps} set={setLaps} min={1} max={5} step={1} /></>}
    note={<>After {laps} {laps === 1 ? 'lap' : 'laps'} and {total.toFixed(0)} m, odometry is off by <b>{end.miss.toFixed(0)} mm</b>. The worst moment was <b>{worst.toFixed(0)} mm</b>. A simulation with perfect sensors and only this number wrong.{n.key === 'heading' && ' Every lap turns left, so a heading error keeps adding up.'}</>}>
    <Label x={mx} y={my - size / 2 - (phone ? 10 : 18)} size={16} color="#a8a8a8">3.6 m field, seen from above</Label><rect x={mx - size / 2} y={my - size / 2} width={size} height={size} rx={10} fill="#242424" />
    <Curve p={thin.map(r => at(r.real))} color={DIM} width={2} dash="6 6" /><Curve p={thin.map(r => at(r.says))} color={BLUE} width={2.2} />{mark(end.real, DIM)}{mark(end.says, BLUE)}
    <Label x={mx} y={my + 4} size={16} color="#a8a8a8">real path</Label><Label x={mx} y={my + 26} size={16} color={BLUE}>odometry</Label>
    <Axes a={a} xs={Array.from({ length: 10 }, (_, q) => q * (total < 10 ? 2 : total < 30 ? 5 : 10)).filter(q => q <= total)} ys={[0, 0.5, 1].map(q => q * top)} xl="distance driven (m)" yl="miss (mm)" /><Curve p={thin.map(r => [a.X(r.d / 1000), a.Y(r.miss)])} color={CORAL} />
  </Figure>;
}

/** Camera: a wrong heading swings the robot around the tag. */
export function TagSwing() {
  const { ref, w, phone } = useWidth(), [deg, set] = useState(15), [z, setZ] = useState(2), H = phone ? 252 : 292, r = deg * Math.PI / 180, tx = w - (phone ? 30 : 90), ty = phone ? 104 : 80, k = (tx - (phone ? 34 : 90)) / 3.2, L = z * k, off = swing(z, deg);
  const real: [number, number] = [tx - L, ty], bad: [number, number] = [tx - L * Math.cos(r), ty + L * Math.sin(r)], sweep = Array.from({ length: 30 }, (_, i) => { const q = r * i / 29; return [tx - L * Math.cos(q), ty + L * Math.sin(q)] as [number, number]; });
  const bot = ([x, y]: [number, number], a: number, c: string) => <g transform={`translate(${x} ${y}) rotate(${a})`}><Box x={-20} y={-20} w={40} h={40} stroke={c} fill="#262626" /><Line p={[[-6, -8], [8, 0], [-6, 8]]} stroke={c} /></g>;
  return <Figure svg={ref} w={w} h={H} label="The robot's worked-out position swings around the tag when its heading is wrong" controls={<><Slide name="Heading error" value={deg} set={set} min={0} max={20} step={0.5} unit="°" digits={1} /><Slide name="Distance to the tag" value={z} set={setZ} min={0.5} max={3.2} step={0.1} unit=" m" digits={1} /></>}
    note={<>The position moves <b>{off.toFixed(0)} mm</b>, even though the camera measured the tag perfectly. Our parked fixes had headings that jumped 15 to 20 degrees. Our odometry was 2.0 to 2.7 degrees off.</>}>
    <Line p={[real, [tx, ty]]} stroke={DIM} dash="6 7" /><Line p={[bad, [tx, ty]]} stroke={CORAL} dash="6 7" />{deg > 2 && <Curve p={sweep} color={CORAL} width={2} />}
    {bot(real, 0, INK)}{bot(bad, -deg, CORAL)}<Line p={[[tx, ty - 24], [tx, ty + 24]]} stroke={BLUE} width={6} rough={0.3} /><Label x={tx} y={ty - 36} color={BLUE}>tag</Label>
    <Label x={Math.max(phone ? 62 : 90, real[0])} y={ty - 34}>really here</Label><Label x={Math.min(w - 136, bad[0] + (phone ? 8 : 34))} y={Math.min(H - 8, bad[1] + (phone ? 42 : 34))} color={CORAL} anchor="start">worked out here</Label>
  </Figure>;
}

/** Sensors: how much a reading may move in one step, next to the jump we really had. */
export function StepCheck() {
  const { ref, w, phone } = useWidth(), [max, set] = useState(300), [both, setBoth] = useState(0), dt = 0.05, jump = 12.6, a = useAxes(-60, 100, -10, 30, w, 320), lim = reach(dt, max, both ? 3000 : Infinity), pass = jump <= lim, c = pass ? CORAL : GREEN;
  const cone = [0, 0.25, 0.5, 0.75, 1].map(q => [a.X(q * 100), a.Y(reach(q * 0.1, max, both ? 3000 : Infinity))] as [number, number]);
  return <Figure svg={ref} w={w} h={320} label="A 12.6 degree jump in 50 milliseconds, compared with how far the robot could have turned" controls={<><Slide name="Fastest turn allowed" value={max} set={set} min={100} max={600} step={10} unit="°/s" /><Pick label="Which limits" of={['Turn speed only', 'Also how fast speed can change']} at={both} set={setBoth} /></>}
    note={<>The limit allows {lim.toFixed(1)}° in 50 ms, so the jump gets <b>{pass ? 'accepted' : 'rejected'}</b>. It was {jump}° in 50 ms, or {(jump / dt).toFixed(0)}°/s. Set the slider to your robot's fastest real turn. {both ? 'The second limit is 3,000°/s². It was chosen, not measured, and this assumes the robot was not turning before.' : ''}</>}>
    <path d={`M${a.X(0)} ${a.Y(0)}${cone.map(p => `L${p[0]} ${Math.max(a.T, p[1])}`).join('')}L${a.X(100)} ${Math.min(a.B, a.Y(-reach(0.1, max, both ? 3000 : Infinity)))}Z`} fill={BLUE} opacity={0.1} />
    <Axes a={a} xs={[-50, 0, 50, 100]} ys={[0, 10, 20, 30]} xl="milliseconds" yl="heading" fy={v => v + '°'} />
    <Curve p={[[a.X(-50), a.Y(0)], [a.X(0), a.Y(0)]]} color={INK} />{[-50, 0].map(t => <circle key={t} cx={a.X(t)} cy={a.Y(0)} r={5} fill={INK} />)}<Line p={[[a.X(0), a.Y(0)], [a.X(50), a.Y(jump)]]} stroke={c} dash="6 7" /><circle cx={a.X(50)} cy={a.Y(jump)} r={7} fill={c} />
    <Label x={a.X(50) - 12} y={a.Y(jump) - 16} color={c} anchor="end">{phone ? '' : 'December 11: '}{pass ? 'accepted' : 'rejected'}</Label><Label x={a.X(97)} y={a.Y(1.5)} color={BLUE} size={16} anchor="end">{phone ? 'could be real' : 'turns the limit calls possible'}</Label>
  </Figure>;
}

/** Odometry: where the two pods sit, and what the letters in the formula mean. */
export function PodMap() {
  const { ref, w, phone } = useWidth(), cx = phone ? w / 2 - 20 : 250, cy = 140, sx = cx + 24, sy = cy - 78, ax = cx - 62, ay = cy + 42;
  const pod = (x: number, y: number, up: boolean) => <Box x={x - (up ? 8 : 20)} y={y - (up ? 20 : 8)} w={up ? 16 : 40} h={up ? 40 : 16} stroke={BLUE} fill="#1d2a33" />;
  return <Figure svg={ref} w={w} h={phone ? 316 : 272} label="Robot seen from above, facing right. The X pod sits a distance s to the left of the center. The Y pod sits a distance a ahead of the center, negative here because it is behind" note={<>Left and counterclockwise are positive. Here a is negative, because the Y pod is behind the center.</>}>
    <Box x={cx - 104} y={cy - 104} w={208} h={208} fill="#232323" /><Line p={[[cx + 84, cy - 10], [cx + 94, cy], [cx + 84, cy + 10]]} stroke={DIM} />
    <circle cx={cx} cy={cy} r={4.5} fill={INK} /><Label x={cx + 12} y={cy + 24} size={16} anchor="start" color="#a8a8a8">center</Label>
    {pod(sx, sy, false)}<Label x={sx + 28} y={sy + 6} anchor="start" size={16} color={BLUE}>X pod</Label>{pod(ax, ay, true)}<Label x={ax} y={ay + 40} size={16} color={BLUE}>Y pod</Label>
    <Arrow a={[cx, cy - 6]} b={[cx, sy + 2]} stroke={AMBER} /><Label x={cx - 12} y={cy - 34} color={AMBER} anchor="end">s</Label><Arrow a={[cx - 6, cy]} b={[ax + 2, cy]} stroke={AMBER} /><Label x={cx - 32} y={cy + 24} color={AMBER}>a</Label>
    <Arrow a={[cx + 106, cy]} b={[cx + 140, cy]} /><Label x={cx + 124} y={cy - 12} size={16}>x</Label><Arrow a={[cx, cy - 106]} b={[cx, cy - 132]} /><Label x={cx + 14} y={cy - 116} size={16}>y</Label>
    {(phone ? [[16, 278, 'X pod reads forward travel'], [16, 302, 'Y pod reads sideways travel']] as const : [[430, 126, 'X pod reads forward travel'], [430, 156, 'Y pod reads sideways travel']] as const).map(([x, y, t]) => <Label key={t} x={x} y={y} anchor="start" size={phone ? 16 : 17} color="#a8a8a8">{t}</Label>)}
  </Figure>;
}
