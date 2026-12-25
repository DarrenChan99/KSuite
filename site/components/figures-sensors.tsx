'use client';
import { useMemo, useState } from 'react';
import * as M from '@/lib/sensor-math';
import { hsv, speedStep } from '@/lib/see-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Path, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const SOFT = '#a8a8a8', RULE = '#4a4a4a';
const Flat = ({ d, c = RULE, w = 1.6, dash }: { d: string; c?: string; w?: number; dash?: string }) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeDasharray={dash} strokeLinecap="round" />;
/** A small lamp that says what the hub reads. */
const Lamp = ({ x, y, on, yes, no, anchor = 'start' }: { x: number; y: number; on: boolean; yes: string; no: string; anchor?: 'start' | 'end' }) => <g><circle cx={anchor === 'end' ? x + 14 : x - 14} cy={y - 6} r={7} fill={on ? AMBER : '#2e2e2e'} stroke={on ? AMBER : DIM} /><Label x={x + (anchor === 'end' ? -2 : 2)} y={y} anchor={anchor} color={on ? AMBER : SOFT}>{on ? yes : no}</Label></g>;

/** A magnet slides past a Hall switch. The field curve, the two switching points and what the output does. */
export function HallSlide() {
  const { ref, w, phone } = useWidth(), [x, setX] = useState(-22), [gap, setGap] = useState(8), [way, setWay] = useState(0);
  const top = Math.max(1.6, M.field(0, gap) * 1.15), low = Math.min(-0.4, M.field(2 * gap, gap) * 1.2), a = useAxes(-25, 25, low, top, w, 250, 0, 120);
  const trips = useMemo(() => M.sweep(gap, way ? 25 : -25, way ? -25 : 25), [gap, way]);
  const on = trips.filter(t => way ? t.x >= x : t.x <= x).at(-1)?.on ?? false;
  const X = a.X(x), sy = 92, my = sy - 18 - gap * 2.6;
  return <Figure svg={ref} w={w} h={370} label="A magnet slides past a Hall sensor. The field rises and falls, the output turns on above one level and off below a lower one"
    controls={<><Slide name="Magnet position" value={x} set={setX} min={-25} max={25} step={0.5} unit=" mm" digits={1} /><Slide name="Air gap" value={gap} set={setGap} min={2.4} max={14} step={0.2} unit=" mm" digits={1} /><Pick label="Sliding" of={['Sliding right', 'Sliding left']} at={way} set={setWay} /></>}
    note={trips.length === 0 ? <>At this gap the field never reaches the on level. <b>The switch never fires.</b></> : trips.length === 2 ? <>It turns on at <b>{trips[0].x.toFixed(1)} mm</b> and off at <b>{trips[1].x.toFixed(1)} mm</b>. Turn the sliding direction round and the two places swap sides.</> : <>This close, the field on each side of the magnet is strong enough to fire it too. <b>{trips.length / 2} separate presses</b> in one pass, in this model.</>}>
    {/* Poles top and bottom: the field model has the magnet pointing at the sensor. */}<Box x={X - 17} y={my - 16} w={34} h={16} fill="#262626" /><Box x={X - 17} y={my - 8} w={34} h={8} fill={DIM} stroke={DIM} />
    <Arrow a={[X + 22, my - 8]} b={[X + (way ? 6 : 56), my - 8]} stroke={way ? 'none' : DIM} />{way === 1 && <Arrow a={[X - 22, my - 8]} b={[X - 56, my - 8]} stroke={DIM} />}
    <Box x={a.X(0) - 26} y={sy} w={52} h={20} fill="#262626" /><Label x={a.X(0)} y={sy + 38} size={15} color={SOFT}>Hall sensor</Label>
    <Flat d={`M${a.X(0)} ${my}V${sy}`} dash="3 5" c={DIM} />
    <Lamp x={w - 100} y={24} on={on} yes="triggered" no="open" />
    <Axes a={a} xs={phone ? [-20, 0, 20] : [-20, -10, 0, 10, 20]} ys={[0, 1]} xl="magnet position, mm" yl="field" fy={v => v ? 'on' : '0'} />
    <Flat d={`M${a.L} ${a.Y(M.ON)}H${a.R}`} c={AMBER} dash="6 6" /><Flat d={`M${a.L} ${a.Y(M.OFF)}H${a.R}`} c={DIM} dash="6 6" />
    <Label x={a.R} y={a.Y(M.ON) - 7} anchor="end" size={15} color={AMBER}>on above</Label><Label x={a.R} y={a.Y(M.OFF) - 7} anchor="end" size={15} color={SOFT}>off below</Label>
    <Curve p={range(-25, 25, 201).map(v => [a.X(v), a.Y(M.field(v, gap))])} color={BLUE} />
    {trips.map((t, i) => <circle key={i} cx={a.X(t.x)} cy={a.Y(M.field(t.x, gap))} r={5} fill={t.on ? AMBER : SOFT} />)}
    <circle cx={X} cy={a.Y(M.field(x, gap))} r={6} fill="none" stroke={INK} strokeWidth={2} />
  </Figure>;
}

/** A ball crosses a light beam while the code looks now and then. */
export function BeamGap() {
  const { ref, w, phone } = useWidth(), [pos, setPos] = useState(-120), [v, setV] = useState(2), [loop, setLoop] = useState(100);
  const D = 127, k = (w - 40) / 340, cx = w / 2 + pos * k, top = 40, bot = 40 + 190, mid = (top + bot) / 2, cut = Math.abs(pos) < D / 2, t = M.blocked(D, 0, v), p = M.caught(t, loop);
  const x0 = 20, x1 = w - 20, ms = (x1 - x0) / 400, ty = 300;
  return <Figure svg={ref} w={w} h={354} label="A ball rolls through a light beam. The hub sees it only if a look happens while the beam is blocked"
    controls={<><Slide name="Ball position" value={pos} set={setPos} min={-150} max={150} step={2} unit=" mm" /><Slide name="Ball speed" value={v} set={setV} min={0.2} max={4} step={0.1} unit=" m/s" digits={1} /><Slide name="Loop time" value={loop} set={setLoop} min={5} max={150} step={5} unit=" ms" /></>}
    note={<>The beam is blocked for <b>{t.toFixed(0)} ms</b>. {p >= 1 ? <>A look every {loop} ms <b>always</b> lands inside that.</> : <>A look every {loop} ms catches it only <b>{(p * 100).toFixed(0)}%</b> of the time.</>} Ball width 127 mm is an example.</>}>
    <Box x={w / 2 - 20} y={top - 24} w={40} h={20} fill="#262626" /><Label x={w / 2 + 30} y={top - 8} anchor="start" size={16} color={SOFT}>emitter</Label>
    <Box x={w / 2 - 20} y={bot} w={40} h={20} fill="#262626" /><Label x={w / 2 + 30} y={bot + 16} anchor="start" size={16} color={SOFT}>receiver</Label>
    <Flat d={`M${w / 2} ${top}V${cut ? mid - Math.sqrt((D / 2) ** 2 - pos * pos) * k : bot}`} c={AMBER} w={3} />
    <circle cx={cx} cy={mid} r={D / 2 * k} fill="#2a2a2a" stroke={INK} strokeWidth={2} />
    <Lamp x={phone ? 30 : 40} y={18} on={cut} yes="blocked" no="clear" />
    <rect x={x0} y={ty - 14} width={Math.min(t * ms, x1 - x0)} height={28} rx={4} fill={AMBER} opacity={0.22} />
    <Flat d={`M${x0} ${ty}H${x1}`} />
    {range(0, Math.floor(400 / loop), Math.floor(400 / loop) + 1).map(i => { const at = i * loop + loop * 0.5, seen = at < t; return at <= 400 && <path key={i} d={`M${x0 + at * ms} ${ty - 11}v22`} stroke={seen ? GREEN : DIM} strokeWidth={seen ? 3 : 1.5} />; })}
    <Label x={x0} y={ty - 24} anchor="start" size={15} color={AMBER}>blocked</Label><Label x={x1} y={ty + 34} anchor="end" size={15} color={SOFT}>marks: when the code looks, over 400 ms</Label>
  </Figure>;
}

/** An arm comes down on a plunger that trips before the hard stop. */
export function PlungerTrip() {
  const { ref, w, phone } = useWidth(), [left, setLeft] = useState(30), [speed, setSpeed] = useState(300), [wait, setWait] = useState(10);
  const over = M.overshoot(speed, wait), room = 4, k = 4.2, bx = phone ? 44 : w / 2 - 160, floor = 230, pressed = left <= room, ay = floor - 40 - Math.max(0, left) * k - 14, tipY = floor - 40 - room * k;
  return <Figure svg={ref} w={w} h={280} label="A moving arm presses a switch plunger a few millimeters before it reaches the hard stop"
    controls={<><Slide name="Distance to the stop" value={left} set={setLeft} min={0} max={30} step={0.5} unit=" mm" digits={1} /><Slide name="Arm speed" value={speed} set={setSpeed} min={20} max={800} step={20} unit=" mm/s" /><Slide name="Code waits" value={wait} set={setWait} min={0} max={50} step={1} unit=" ms" /></>}
    note={over < room ? <>The switch trips 4 mm early. Waiting {wait} ms costs <b>{over.toFixed(1)} mm</b>, so {(room - over).toFixed(1)} mm is left to stop in.</> : <>Waiting {wait} ms costs <b>{over.toFixed(1)} mm</b>. That is more than the 4 mm of warning, so <b>the arm hits the stop</b> before the code believes the switch.</>}>
    <Flat d={`M16 ${floor}H${w - 16}`} />
    <Box x={bx} y={floor - 26} w={80} h={26} fill="#262626" /><Box x={bx + 28} y={pressed ? floor - 30 : tipY} w={24} h={pressed ? 6 : floor - 26 - tipY} fill={pressed ? AMBER : '#555'} stroke={pressed ? AMBER : INK} />
    <Box x={bx + 110} y={floor - 40} w={60} h={40} fill="#333" /><Label x={bx + 140} y={floor + 24} size={15} color={SOFT}>hard stop</Label><Label x={bx + 40} y={floor + 24} size={15} color={SOFT}>switch</Label>
    <Box x={bx - 12} y={ay} w={200} h={14} fill="#2a2a2a" /><Arrow a={[bx + 210, ay - 8]} b={[bx + 210, ay + 26]} stroke={DIM} /><Label x={bx + 90} y={ay - 8} size={15} color={SOFT}>arm</Label>
    <Lamp x={w - 110} y={18} on={pressed} yes="pressed" no="not pressed" />
  </Figure>;
}

const NAMES = Object.keys(M.PIECES), SHOW: Record<string, string> = { red: CORAL, yellow: AMBER, blue: BLUE, 'floor tile': DIM };
/** The sensor's light hits a piece and comes back as three counts. */
export function ColorBounce() {
  const { ref, w, phone } = useWidth(), [mm, setMm] = useState(10), [room, setRoom] = useState(20), [which, setWhich] = useState(0), name = NAMES[which];
  const c = M.counts(M.PIECES[name], mm, room / 100), s = M.shares(c), hue = hsv(...(c.map(v => v / 65535) as M.RGB))[0];
  const sx = 40, px = sx + 60 + mm * (phone ? (w - 160) / 80 : 2.6), cy = 82, base = phone ? 300 : 300, H = 100, bw = phone ? 24 : 34, col = [CORAL, GREEN, BLUE];
  const X = (group: number, i: number) => (group ? w / 2 + (phone ? 14 : 40) : (phone ? 14 : 60)) + i * (bw + (phone ? 12 : 26));
  return <Figure svg={ref} w={w} h={340} label="White light leaves the sensor, hits a colored piece and comes back as red, green and blue counts. Farther away, fewer counts come back"
    controls={<><Pick label="Piece" of={NAMES} at={which} set={setWhich} /><Slide name="Distance" value={mm} set={setMm} min={2} max={80} step={1} unit=" mm" /><Slide name="Room light" value={room} set={setRoom} min={0} max={100} step={5} unit="%" /></>}
    note={<>Hue <b>{hue.toFixed(0)}°</b>. The counts fall fast with distance. The shares move much less, until so few counts come back that noise and room light take over. Surfaces and light are invented.</>}>
    <Box x={sx - 16} y={cy - 42} w={34} h={84} fill="#262626" /><Label x={sx} y={cy + 62} size={15} color={SOFT}>sensor</Label>
    <Box x={px} y={cy - 46} w={26} h={92} fill={SHOW[name]} stroke={SHOW[name]} /><Label x={clamp(px + 13, 40, w - 50)} y={cy + 66} size={15} color={SOFT}>{name}</Label>
    {[-28, 0, 28].map(d => <Arrow key={d} a={[sx + 24, cy + d * 0.45]} b={[px - 4, cy + d]} stroke={INK} width={1.4} />)}
    {col.map((k, i) => <path key={i} d={`M${px - 4} ${cy + (i - 1) * 28 + 7}L${sx + 24} ${cy + (i - 1) * 12 + 7}`} stroke={k} strokeWidth={0.8 + 7 * M.PIECES[name][i]} opacity={clamp(0.2 + c[i] / 9000, 0.15, 0.85)} strokeDasharray="9 7" />)}
    <Label x={X(0, 0) - bw / 4} y={166} anchor="start" size={16}>raw counts</Label><Label x={X(1, 0) - bw / 4} y={166} anchor="start" size={16}>shares</Label>
    {[c.map(v => [v / 25000, v.toFixed(0)] as const), s.map(v => [v, (v * 100).toFixed(0) + '%'] as const)].map((set, g) => set.map(([h, t], i) => <g key={`${g}${i}`}><rect x={X(g, i)} y={base - H} width={bw} height={H} rx={5} fill="#242424" /><rect x={X(g, i)} y={base - H * clamp(h, 0.01, 1)} width={bw} height={H * clamp(h, 0.01, 1)} rx={5} fill={col[i]} opacity={0.85} /><Label x={X(g, i) + bw / 2} y={base - H - 7} size={phone ? 12 : 14} color={SOFT}>{t}</Label><Label x={X(g, i) + bw / 2} y={base + 20} size={15}>{'RGB'[i]}</Label></g>))}
  </Figure>;
}

/** Two piles of readings, a limit, and the gap between them. */
function Piles({ a, b, names, limit, max, y, w, phone, unit }: { a: number[]; b: number[]; names: [string, string]; limit: number; max: number; y: number; w: number; phone: boolean; unit: string }) {
  const x0 = 16, x1 = w - 16, X = (v: number) => x0 + clamp(v / max, 0, 1) * (x1 - x0), n = phone ? 32 : 50, H = 90;
  const bins = (xs: number[]) => xs.reduce((h, v) => (h[clamp(Math.floor(v / max * n), 0, n - 1)]++, h), Array<number>(n).fill(0));
  const hs = [bins(a), bins(b)], top = Math.max(...hs.flat());
  return <g>{hs.map((h, g) => h.map((k, i) => k > 0 && <rect key={`${g}${i}`} x={x0 + i * (x1 - x0) / n + 0.5} y={y + H - H * k / top} width={(x1 - x0) / n - 1} height={H * k / top} rx={2} fill={g ? BLUE : SOFT} opacity={0.75} />))}
    <Flat d={`M${x0} ${y + H}H${x1}`} />{range(0, max, 5).map(v => <text key={v} x={X(v)} y={y + H + 18} className="tick" textAnchor={v === 0 ? 'start' : v === max ? 'end' : 'middle'}>{v.toFixed(unit ? 0 : 2)}</text>)}
    <Line p={[[X(limit), y - 4], [X(limit), y + H]]} stroke={AMBER} width={2.4} rough={0.3} /><Label x={clamp(X(limit), 40, w - 40)} y={y - 10} size={15}>limit</Label>
    <Label x={x0} y={y + H + 40} anchor="start" size={16} color={SOFT}>{names[0]}</Label><Label x={x1} y={y + H + 40} anchor="end" size={16} color={BLUE}>{names[1]}</Label></g>;
}
const verdict = (s: { gap: number; mid: number }, bad: number) => s.gap > 0 ? <>The piles are <b>{s.gap.toFixed(2)}</b> apart. Put the limit near <b>{s.mid.toFixed(2)}</b>. Your limit gets <b>{bad}</b> of 80 wrong.</> : <>The piles <b>overlap</b>, so no limit is always right. Yours gets <b>{bad}</b> of 80 wrong. Fix the mounting, not the number.</>;

export function ColorThreshold() {
  const { ref, w, phone } = useWidth(), [far, setFar] = useState(30), [room, setRoom] = useState(20), [lim, setLim] = useState(0.45), [y, r] = M.redShares(far, room / 100), s = M.split(y, r);
  return <Figure svg={ref} w={w} h={186} label="Two histograms of red share, one for the yellow piece and one for the red piece, with a limit between them"
    controls={<><Slide name="Farthest piece" value={far} set={setFar} min={10} max={100} step={5} unit=" mm" /><Slide name="Room light" value={room} set={setRoom} min={0} max={100} step={5} unit="%" /><Slide name="Limit" value={lim} set={setLim} min={0.4} max={0.85} step={0.01} digits={2} /></>}
    note={<>{verdict(s, M.wrong(y, r, lim))} Invented readings, 40 of each.</>}>
    <Piles a={y} b={r} names={['yellow piece', 'red piece']} limit={lim} max={1} y={30} w={w} phone={phone} unit="" />
  </Figure>;
}

export function LineThreshold() {
  const { ref, w, phone } = useWidth(), [mm, setMm] = useState(5), [lim, setLim] = useState(0.5), [lo, hi] = M.lineReadings(mm), s = M.split(lo, hi);
  return <Figure svg={ref} w={w} h={186} label="Two histograms of reflectance readings, over the tile and over the tape, closing up as the sensor is mounted higher"
    controls={<><Slide name="Sensor height" value={mm} set={setMm} min={3} max={40} step={1} unit=" mm" /><Slide name="Limit" value={lim} set={setLim} min={0.05} max={0.9} step={0.01} digits={2} /></>}
    note={<>{verdict(s, M.wrong(lo, hi, lim))} Invented readings, 40 of each.</>}>
    <Piles a={lo} b={hi} names={['over the tile', 'over the tape']} limit={lim} max={1} y={30} w={w} phone={phone} unit="" />
  </Figure>;
}

/** A pulse goes out and comes back. */
export function EchoTime() {
  const { ref, w, phone } = useWidth(), [m, setM] = useState(1), [go, setGo] = useState(30), [kind, setKind] = useState(0), [temp, setTemp] = useState(20);
  const c = kind ? M.soundSpeed(temp) : M.LIGHT, t = M.echo(m, c), x0 = 70, xt = x0 + (w - x0 - 30) * m / 2, out = go < 50, at = x0 + (xt - x0) * (out ? go / 50 : (100 - go) / 50), y = 76;
  const drift = (M.soundSpeed(20) / M.soundSpeed(temp) - 1) * m * 1000;
  return <Figure svg={ref} w={w} h={176} label="A pulse of light or sound goes to a wall and back. The sensor turns the travel time into a distance"
    controls={<><Pick label="Kind" of={['Light', 'Sound']} at={kind} set={setKind} /><Slide name="Distance" value={m} set={setM} min={0.2} max={2} step={0.05} unit=" m" digits={2} /><Slide name="Pulse" value={go} set={setGo} min={0} max={100} step={1} unit="%" />{kind === 1 && <Slide name="Air temperature" value={temp} set={setTemp} min={0} max={40} step={1} unit=" °C" />}</>}
    note={kind ? <>There and back takes <b>{(t * 1000).toFixed(2)} ms</b>. A sensor that assumes 20 °C air would be <b>{drift >= 0 ? '+' : ''}{drift.toFixed(0)} mm</b> off here.</> : <>There and back takes <b>{(t * 1e9).toFixed(1)} billionths of a second</b>. 1 mm more distance adds only 0.0067 of a billionth, which is why this needs a special chip.</>}>
    <Box x={x0 - 44} y={y - 26} w={40} h={52} fill="#262626" /><Label x={x0 - 24} y={y + 48} size={15} color={SOFT}>sensor</Label>
    <Line p={[[xt, y - 40], [xt, y + 40]]} width={4} /><Label x={clamp(xt, 40, w - 30)} y={y + 62} size={15} color={SOFT}>wall</Label>
    {[0, 1, 2].map(i => <path key={i} d={`M${at + (out ? -1 : 1) * i * 10} ${y - 16 + i * 2}q${out ? 9 : -9} ${16 - i * 2} 0 ${32 - i * 4}`} fill="none" stroke={BLUE} strokeWidth={2.6 - i * 0.7} strokeLinecap="round" />)}
    <Label x={(x0 + xt) / 2} y={20} size={16}>{out ? 'going out' : 'coming back'}</Label>
  </Figure>;
}

/** A reflectance sensor crosses the edge of a tape. */
export function LineScan() {
  const { ref, w, phone } = useWidth(), [x, setX] = useState(-10), [mm, setMm] = useState(5), a = useAxes(-20, 20, 0, 1, w, 210, 0, 110);
  // reflect() takes where the tape edge is, seen from the spot: the opposite sign of the sensor's position.
  const v = M.reflect(-x, mm), r = 1 + mm * 0.45, X = a.X(x), px = (a.R - a.L) / 40, floor = 90, sy = floor - 12 - mm * 1.3;
  return <Figure svg={ref} w={w} h={320} label="A sensor slides across a tape edge. The reading rises smoothly as more of its spot lands on the tape"
    controls={<><Slide name="Sensor position" value={x} set={setX} min={-20} max={20} step={0.5} unit=" mm" digits={1} /><Slide name="Sensor height" value={mm} set={setMm} min={3} max={40} step={1} unit=" mm" /></>}
    note={<>Reading <b>{v.toFixed(2)}</b>. Halfway between tile and tape is the edge itself, which is what a line follower steers to. Higher up, the spot is wider and the whole curve flattens. The model is invented.</>}>
    <rect x={a.X(0)} y={floor} width={a.R - a.X(0)} height={12} fill="#cfcfcf" /><rect x={a.L} y={floor} width={a.X(0) - a.L} height={12} fill="#3a3a3a" />
    <Label x={a.R} y={floor - 8} anchor="end" size={15} color={SOFT}>tape</Label><Label x={a.L} y={floor - 8} anchor="start" size={15} color={SOFT}>tile</Label>
    <path d={`M${X} ${sy}L${X - r * px} ${floor}H${X + r * px}Z`} fill={AMBER} opacity={0.2} /><Box x={X - 16} y={sy - 20} w={32} h={20} fill="#262626" />
    <Axes a={a} xs={[-20, -10, 0, 10, 20]} ys={[0, 0.5, 1]} xl="position, mm (edge at 0)" yl="reading" />
    <Curve p={range(-20, 20, 161).map(u => [a.X(u), a.Y(M.reflect(-u, mm))])} color={BLUE} /><circle cx={X} cy={a.Y(v)} r={6} fill={AMBER} />
  </Figure>;
}

/** The dial and the voltage it gives, on paper and on a hub. */
export function PotDial() {
  const { ref, w, phone } = useWidth(), [deg, setDeg] = useState(135), cx = phone ? w / 2 : 120, cy = 100, a = useAxes(0, 270, 0, 3.3, phone ? w : w - 250, 240, phone ? 0 : 250, phone ? 190 : 0);
  const th = (deg - 135 - 90) * Math.PI / 180;
  return <Figure svg={ref} w={w} h={phone ? 434 : 240} label="A potentiometer shaft turns and its output voltage changes. On a hub the line is curved"
    controls={<Slide name="Shaft angle" value={deg} set={setDeg} min={0} max={270} step={1} unit="°" />}
    note={<>On the hub: <b>{M.hubPot(deg).toFixed(2)} V</b> (REV's formula). A straight line would say {M.idealPot(deg).toFixed(2)} V. Which end reads high depends on the direction you count from.</>}>
    <Circle x={cx} y={cy} r={62} stroke={DIM} /><Path d={`M${cx - 44} ${cy + 44}A62 62 0 1 1 ${cx + 44} ${cy + 44}`} stroke={AMBER} width={3} />
    <Line p={[[cx, cy], [cx + 58 * Math.cos(th), cy + 58 * Math.sin(th)]]} width={4} /><Circle x={cx} y={cy} r={10} fill="#262626" />
    <Label x={cx} y={cy + 86} size={16}>{deg}° of 270°</Label>
    <Axes a={a} xs={[0, 90, 180, 270]} ys={[0, 1.1, 2.2, 3.3]} xl="shaft angle" yl="volts" fx={v => v + '°'} />
    <Curve p={range(0, 270, 91).map(d => [a.X(d), a.Y(M.idealPot(d))])} color={DIM} width={1.6} dash="6 6" /><Curve p={range(0, 270, 91).map(d => [a.X(d), a.Y(M.hubPot(d))])} color={BLUE} />
    <circle cx={a.X(deg)} cy={a.Y(M.hubPot(deg))} r={6} fill={AMBER} />
    <Label x={a.R} y={a.T + 24} anchor="end" size={15} color={BLUE}>on the hub</Label><Label x={a.R} y={a.T + 44} anchor="end" size={15} color={DIM}>dashed: straight line</Label>
  </Figure>;
}

/** Same shaft, power lost and regained: one kind of encoder forgets, the other does not. */
export function AbsoluteDial() {
  const { ref, w, phone } = useWidth(), [turn, setTurn] = useState(70), [cycled, set] = useState(0), R = phone ? Math.min(52, w / 5.5) : 62, cx = [w * 0.26, w * 0.74], cy = 104;
  const boot = 200, abs = M.wrap360(turn), rel = cycled ? M.wrap360(turn - boot) : abs;
  const dial = (x: number, v: number, name: string, c: string) => { const t = (v - 90) * Math.PI / 180; return <g><Circle x={x} y={cy} r={R} stroke={DIM} /><Line p={[[x, cy - R - 8], [x, cy - R + 6]]} /><Arrow a={[x, cy]} b={[x + (R - 6) * Math.cos(t), cy + (R - 6) * Math.sin(t)]} stroke={c} width={3} /><Label x={x} y={cy + R + 28} size={16}>{name}</Label><Label x={x} y={cy + R + 52} color={c}>reads {v.toFixed(0)}°</Label></g>; };
  return <Figure svg={ref} w={w} h={232} label="Two encoders on one shaft. After a restart the incremental one reads from a new zero and the absolute one still reads the true angle"
    controls={<><Slide name="Arm angle" value={turn} set={setTurn} min={0} max={359} step={1} unit="°" /><Pick label="Power" of={['Since zeroing', 'After restart at 200°']} at={cycled} set={set} /></>}
    note={cycled ? <>The incremental count started again from 0 where the arm was. It is <b>200° wrong</b> until you home it.</> : <>Both agree. Now press the other button.</>}>
    {dial(cx[0], rel, 'incremental', cycled ? CORAL : BLUE)}{dial(cx[1], abs, 'absolute', GREEN)}
  </Figure>;
}

/** How high the optical tracker sits. */
export function TrackerHeight() {
  const { ref, w, phone } = useWidth(), [mm, setMm] = useState(10), [m, setM] = useState(3), [pct, setPct] = useState(1);
  const off = Math.abs(mm - 10), tile = off <= 1 ? [GREEN, 'good on foam tile'] : off <= 3 ? [AMBER, 'less accurate on foam tile'] : [CORAL, 'loses the foam tile'];
  const floor = 190, k = 5, cx = w / 2, y = floor - mm * k, miss = M.trackError(m, pct);
  return <Figure svg={ref} w={w} h={250} label="An optical tracking sensor above a field tile. Its height decides whether it can see the floor move"
    controls={<><Slide name="Height above tile" value={mm} set={setMm} min={4} max={30} step={0.5} unit=" mm" digits={1} /><Slide name="Distance driven" value={m} set={setM} min={0.5} max={10} step={0.5} unit=" m" digits={1} /><Slide name="Error rate" value={pct} set={setPct} min={0.5} max={5} step={0.5} unit="%" digits={1} /></>}
    note={<>SparkFun says 10 mm on foam, within 1 mm. At {pct}% error, {m} m of driving can leave you <b>{miss.toFixed(0)} mm</b> out.</>}>
    <rect x={16} y={floor - 11 * k} width={w - 32} height={2 * k} fill={GREEN} opacity={0.14} /><Label x={w - 20} y={floor - 11 * k - 6} anchor="end" size={14} color={GREEN}>9 to 11 mm</Label>
    <Box x={cx - 44} y={y - 30} w={88} h={30} fill="#262626" /><path d={`M${cx - 8} ${y}L${cx - 26} ${floor}H${cx + 26}L${cx + 8} ${y}Z`} fill={tile[0]} opacity={0.2} />
    <Flat d={`M16 ${floor}H${w - 16}`} c={INK} />{range(30, w - 30, phone ? 12 : 26).map((x, i) => <circle key={i} cx={x} cy={floor + 6 + i * 7 % 9} r={1.8} fill={DIM} />)}
    <Label x={cx} y={floor + 40} color={tile[0]}>{tile[1]}</Label><Label x={16} y={24} anchor="start" size={16} color={SOFT}>the floor’s texture is what it tracks</Label>
  </Figure>;
}

/** A battery reading with motors pulling, raw and filtered. */
export function VoltageTrace() {
  const { ref, w, phone } = useWidth(), [al, setA] = useState(0.2), a = useAxes(0, 199, 9, 14, w, 260), raw = useMemo(() => M.batteryTrace(), []), out = M.lowPass(raw, al);
  const P = (xs: number[]) => xs.map((v, i) => [a.X(i), a.Y(v)] as [number, number]);
  return <Figure svg={ref} w={w} h={260} label="Battery voltage dips while motors pull current. A filter removes noise but follows the dip late"
    controls={<Slide name="Share of each new reading" value={al} set={setA} min={0.02} max={1} step={0.02} digits={2} />}
    note={<>Small share: smooth and late. Share of 1: no filter at all. Invented trace: 13 V with no load, 0.1 ohm, motors on for the middle third.</>}>
    <Axes a={a} xs={[0, 50, 100, 150, 199]} ys={[9, 10, 11, 12, 13, 14]} xl="reading number" yl="volts" />
    <Curve p={P(raw)} color={DIM} width={1.2} /><Curve p={P(out)} color={BLUE} />
    <Label x={a.R} y={a.Y(9.5)} anchor="end" size={15} color={BLUE}>filtered</Label><Label x={a.R} y={a.Y(10.1)} anchor="end" size={15} color={DIM}>raw</Label>
  </Figure>;
}

/** Speed from whole counts moves in steps. */
export function SpeedSteps() {
  const { ref, w, phone } = useWidth(), [ms, setMs] = useState(50), [rpm, setRpm] = useState(300), N = 28;
  const step = speedStep(N, ms), exact = Math.round(rpm / step * 1e6) / 1e6, x0 = 16, x1 = w - 16, q = (x1 - x0) / Math.max(10, Math.ceil(exact) + 1), end = x0 + exact * q;
  return <Figure svg={ref} w={w} h={150} label="Counts that fit in one timing window. Only whole counts are seen, so the speed reading jumps between two values"
    controls={<><Slide name="Real speed" value={rpm} set={setRpm} min={20} max={600} step={5} unit=" rpm" /><Slide name="Counting time" value={ms} set={setMs} min={10} max={100} step={5} unit=" ms" /></>}
    note={<>One count is worth <b>{step.toFixed(0)} rpm</b>. The hub can only report {(Math.floor(exact) * step).toFixed(0)}{Number.isInteger(exact) ? '' : ` or ${(Math.ceil(exact) * step).toFixed(0)}`} rpm here. 28 counts per turn, a bare motor shaft.</>}>
    <rect x={x0} y={48} width={end - x0} height={36} rx={5} fill={BLUE} opacity={0.18} /><Flat d={`M${x0} 66H${x1}`} />
    {range(1, Math.floor((x1 - x0) / q), Math.floor((x1 - x0) / q)).map(i => <path key={i} d={`M${x0 + i * q} 52v28`} stroke={i <= exact ? AMBER : DIM} strokeWidth={i <= exact ? 3 : 1.4} />)}
    <Label x={x0} y={36} anchor="start" size={16}>one counting window: {Math.floor(exact)} whole counts</Label><Label x={x0} y={116} anchor="start" size={15} color={SOFT}>marks: counts</Label>
  </Figure>;
}

const CAMERAS: [string, number, number][] = [['Thrifty Cam 80°', 71, 1600], ['C920 at 640', 54.4, 640], ['Limelight 3A', 54.5, 640]];
/** How many pixels a tag covers as it gets farther, against how far turning smears it. */
export function TagPixels() {
  const { ref, w, phone } = useWidth(), [hfov, setF] = useState(71), [px, setW] = useState(1600), [size, setS] = useState(100), [z, setZ] = useState(2), [ms, setMs] = useState(6), [turn, setT] = useState(90);
  const f = M.focal(px, hfov), across = f * size / 1000 / z, blur = M.turnBlur(f, turn, ms), a = useAxes(0.5, 4, 0, 200, w, 260), bad = blur > across / 8;
  return <Figure svg={ref} w={w} h={260} label="Pixels across a tag against distance, with a line for how many pixels turning smears the picture"
    controls={<><Pick label="Camera" of={CAMERAS.map(c => c[0])} at={CAMERAS.findIndex(c => c[1] === hfov && c[2] === px)} set={i => { setF(CAMERAS[i][1]); setW(CAMERAS[i][2]); }} />
      <Slide name="View across" value={hfov} set={setF} min={40} max={110} step={0.1} unit="°" /><Slide name="Picture width" value={px} set={setW} min={320} max={1920} step={160} unit=" px" /><Slide name="Tag size" value={size} set={setS} min={50} max={200} step={5} unit=" mm" /><Slide name="Distance" value={z} set={setZ} min={0.5} max={4} step={0.1} unit=" m" digits={1} /><Slide name="Exposure" value={ms} set={setMs} min={1} max={33} step={1} unit=" ms" /><Slide name="Turn speed" value={turn} set={setT} min={0} max={360} step={10} unit="°/s" /></>}
    note={<>The tag is <b>{across.toFixed(0)} pixels</b> across and the smear is <b>{blur.toFixed(0)} pixels</b>. {bad ? <>The smear is more than one of the tag’s 8 squares, so expect trouble.</> : <>The smear is under one of the tag’s 8 squares.</>} That rule of thumb is our guess.</>}>
    <Axes a={a} xs={[0.5, 1, 2, 3, 4]} ys={[0, 50, 100, 150, 200]} xl="distance, m" yl="pixels" />
    <Curve p={range(0.5, 4, 141).filter(d => f * size / 1000 / d <= 185).map(d => [a.X(d), a.Y(f * size / 1000 / d)])} />
    <Flat d={`M${a.L} ${a.Y(Math.min(200, blur))}H${a.R}`} c={bad ? CORAL : AMBER} w={2} dash="6 6" /><Label x={a.R} y={a.Y(Math.min(200, blur)) - 6} anchor="end" size={15} color={bad ? CORAL : AMBER}>smear</Label>
    <circle cx={a.X(z)} cy={a.Y(Math.min(200, across))} r={6} fill={BLUE} /><Label x={clamp(a.X(z) + 10, a.L, a.R - 110)} y={a.Y(Math.min(188, across)) - 10} anchor="start" size={15} color={BLUE}>tag</Label>
  </Figure>;
}

/** A moving post, photographed all at once and row by row. */
export function ShutterSkew() {
  const { ref, w } = useWidth(), [speed, setV] = useState(1500), [read, setR] = useState(20);
  const lean = speed * read / 1000, pw = Math.min(150, (w - 40) / 2), k = pw / 200, cx = [w * 0.26, w * 0.74], top = 36, H = 130;
  return <Figure svg={ref} w={w} h={212} label="The same moving post seen by a global shutter, upright, and a rolling shutter, leaning"
    controls={<><Slide name="Speed in the picture" value={speed} set={setV} min={0} max={3000} step={100} unit=" px/s" /><Slide name="Time to read all rows" value={read} set={setR} min={0} max={33} step={1} unit=" ms" /></>}
    note={<>The bottom row is read <b>{read} ms</b> after the top, so the post leans by <b>{lean.toFixed(0)} pixels</b>. The read time here is an example; yours is likely not listed.</>}>
    {cx.map((x, i) => <g key={i}><Box x={x - pw / 2} y={top} w={pw} h={H} fill="#1f1f1f" stroke={RULE} />
      {range(0, 9, 10).map(r => <rect key={r} x={x - 7 + (i ? (r / 9 - 0.5) * lean * k : 0)} y={top + 5 + r * 12} width={14} height={11} fill={i ? CORAL : BLUE} />)}
      <Label x={x} y={top - 12} size={16}>{i ? 'rolling' : 'global'}</Label></g>)}
    <Label x={w / 2} y={top + H + 30} size={15} color={SOFT}>post moving right</Label>
  </Figure>;
}
