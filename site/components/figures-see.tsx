'use client';
import { useMemo, useState } from 'react';
import { FREE, HIT, RUNS, amps, bearings, bends, floorSpot, fov, honest, hsv, late, mean, onImage, points, spread, stall, tagEdges, tipG, tipSlope, wobble } from '@/lib/see-math';
import { Arrow, Axes, Box, Circle, Curve, Figure, Label, Line, Path, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const SOFT = '#a8a8a8';
const Floor = ({ y, a, b }: { y: number; a: number; b: number }) => <path d={`M${a} ${y}H${b}`} stroke="#4a4a4a" strokeWidth={1.6} />;

// ---- vision ----

/** Top view of a pinhole camera 640 pixels wide. */
export function PinholeView() {
  const { ref, w, phone } = useWidth(), [f, setF] = useState(622), [z, setZ] = useState(2), eye = phone ? 34 : 60, y = 132, k = (w - eye - (phone ? 26 : 60)) / 3, wide = fov(640, f), px = onImage(0.2, z, f);
  const end = w - 10, reach = Math.min(end - eye, 112 / (320 / f)), top = y - reach * 320 / f, low = y + reach * 320 / f, im = f * (phone ? 0.04 : 0.075), X = eye + z * k, half = 0.1 * k;
  return <Figure svg={ref} w={w} h={272} label="A camera from above. A longer focal length gives a narrower view and a bigger picture of the same object" controls={<><Slide name="Focal length" value={f} set={setF} min={400} max={1200} step={2} unit=" px" /><Slide name="Distance" value={z} set={setZ} min={0.6} max={3} step={0.1} unit=" m" digits={1} /></>}
    note={<>The view is <b>{wide.toFixed(0)}° wide</b>. A 200 mm object covers <b>{px.toFixed(0)}</b> of the 640 pixels. The start value, 622, is the SDK's number for a Logitech C920 at 640 by 480.</>}>
    <path d={`M${eye} ${y}L${eye + reach} ${top}H${end}V${low}H${eye + reach}Z`} fill={BLUE} opacity={0.07} />
    <Line p={[[eye, y], [eye + reach, y - reach * 320 / f]]} stroke={BLUE} /><Line p={[[eye, y], [eye + reach, y + reach * 320 / f]]} stroke={BLUE} />
    <Line p={[[eye, y], [X, y - half]]} stroke={DIM} dash="6 7" /><Line p={[[eye, y], [X, y + half]]} stroke={DIM} dash="6 7" />
    <Line p={[[eye + im, y - 24], [eye + im, y + 24]]} stroke={INK} /><path d={`M${eye + im} ${y - half * im / (X - eye)}V${y + half * im / (X - eye)}`} stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
    <Circle x={eye} y={y} r={5} fill={INK} /><Line p={[[X, y - half], [X, y + half]]} stroke={AMBER} width={6} rough={0.3} />
    <Label x={eye - 24} y={y + 74} anchor="start" size={16}>pinhole</Label><Line p={[[eye, y + 58], [eye, y + 10]]} stroke={DIM} />
    <Label x={eye + im} y={y - 52} size={16} color={SOFT}>picture</Label><Line p={[[eye + im, y - 46], [eye + im, y - 29]]} stroke={DIM} />
    <Label x={clamp(X, 90, w - 40)} y={y + half + 24} size={16} color={AMBER}>object</Label><Label x={w - 8} y={264} size={16} color={BLUE} anchor="end">the edges of the view</Label>
  </Figure>;
}

/** Pictures of the board that teach the solver something, and ones that don't. */
export function CalibrationShots() {
  const { ref, w, phone } = useWidth(), fw = phone ? (w - 16) / 3 : 200, fh = fw * 0.72, gap = phone ? 6 : 20, x0 = (w - fw * 3 - gap * 2) / 2, rows = [30, 30 + fh + 58];
  const board = (x: number, y: number, s: number, tilt: [number, number], key: string) => { const n = 4, at = (i: number, j: number): [number, number] => { const u = i / n - 0.5, v = j / n - 0.5, d = 1 + u * tilt[0] + v * tilt[1]; return [x + u * s * (1 - Math.abs(tilt[0]) * 0.35) / d, y + v * s * (1 - Math.abs(tilt[1]) * 0.35) / d]; };
    return <g key={key}>{range(0, n - 1, n).flatMap(i => range(0, n - 1, n).map(j => { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; return <path key={`${i}${j}`} d={'M' + q.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z'} fill={(i + j) % 2 ? '#3a3a3a' : '#cfcfcf'} />; }))}</g>; };
  const good: [number, number, number, [number, number]][] = [[0.27, 0.36, 0.52, [0.7, 0]], [0.62, 0.55, 0.86, [0, 0.6]], [0.78, 0.7, 0.42, [-0.6, 0.5]]], poor: typeof good = [[0.5, 0.5, 0.42, [0, 0]], [0.52, 0.5, 0.42, [0, 0]], [0.49, 0.52, 0.42, [0, 0]]];
  return <Figure svg={ref} w={w} h={rows[1] + fh + 34} label="Three useful calibration pictures with the board tilted, close and in a corner, and three useless ones that are all the same">
    {[good, poor].map((set, r) => <g key={r}><Label x={x0} y={rows[r] - 9} anchor="start" size={17} color={r ? CORAL : GREEN}>{r ? (phone ? 'no help: flat, all the same' : 'no help: flat, centered, all the same') : (phone ? 'useful: tilted, near, corners' : 'useful: tilted, near and far, into the corners')}</Label>
      {set.map(([u, v, s, t], i) => { const x = x0 + i * (fw + gap), id = `cal${r}${i}`; return <g key={i}><clipPath id={id}><rect x={x} y={rows[r]} width={fw} height={fh} rx={6} /></clipPath><Box x={x} y={rows[r]} w={fw} h={fh} fill="#202020" stroke={r ? CORAL : GREEN} seed={i + 4} /><g clipPath={`url(#${id})`}>{board(x + u * fw, rows[r] + v * fh, s * fh, t, 'b')}</g></g>; })}</g>)}
  </Figure>;
}

/** The two sides of a turned tag, and how little they differ when it is nearly flat. */
export function TagTwoAnswers() {
  const { ref, w, phone } = useWidth(), [yaw, setYaw] = useState(8), [z, setZ] = useState(1.5), [l, r] = tagEdges(yaw, z, 0.1, 822), gap = l - r, flat = gap < 1, S = phone ? 82 : 100, cx = phone ? [w * 0.25, w * 0.75] : [190, 490], y = 118;
  const tag = (x: number, sign: number, c: string) => { const a = yaw * Math.PI / 180, hw = S / 2 * Math.cos(a), t = 0.42 * Math.sin(a) * sign, L = S / 2 * (1 + t), R = S / 2 * (1 - t), P = (u: number, v: number): [number, number] => [x + (u - 0.5) * 2 * hw, y + (v - 0.5) * 2 * (L + (R - L) * u)];
    return <g key={x}><path d={'M' + [P(0, 0), P(1, 0), P(1, 1), P(0, 1)].join('L') + 'Z'} fill="#111" /><path d={'M' + [P(0.25, 0.25), P(0.75, 0.25), P(0.75, 0.5), P(0.5, 0.5), P(0.5, 0.75), P(0.25, 0.75)].join('L') + 'Z'} fill="#e6e6e6" /><Line p={[P(0, 0), P(1, 0), P(1, 1), P(0, 1), P(0, 0)]} stroke={c} width={2.4} rough={0.3} /></g>; };
  return <Figure svg={ref} w={w} h={262} label="The same tag turned left or right by the same angle. Nearly flat, the two pictures look alike" controls={<><Slide name="Turned by" value={yaw} set={setYaw} min={0} max={60} step={1} unit="°" /><Slide name="Distance" value={z} set={setZ} min={0.5} max={3} step={0.1} unit=" m" digits={1} /></>}
    note={<>One side is {flat && 'only '}<b>{gap.toFixed(gap < 10 ? 2 : 1)} pixels</b> taller than the other. {flat ? 'That is under one pixel, so noise can pick the wrong answer and the angle flips.' : 'That is enough to tell left from right.'} A 100 mm tag and a focal length of 822 pixels. The slant is drawn bigger than life.</>}>
    {tag(cx[0], 1, flat ? CORAL : GREEN)}{tag(cx[1], -1, flat ? CORAL : GREEN)}
    <Label x={cx[0]} y={30} size={17}>turned {yaw}° one way</Label><Label x={cx[1]} y={30} size={17}>{phone ? 'or the other' : `turned ${yaw}° the other way`}</Label>
    <Label x={w / 2} y={236} color={flat ? CORAL : GREEN}>{flat ? 'the camera can’t tell them apart' : 'the taller side is the near side'}</Label>
  </Figure>;
}

const PAINT = [0.92, 0.45, 0.12];
/** The same orange paint in more or less light. */
export function LightAndHue() {
  const { ref, w, phone } = useWidth(), [light, set] = useState(60), rgb = PAINT.map(c => c * light / 100), [h, s, v] = hsv(rgb[0], rgb[1], rgb[2]), top = phone ? 128 : 46, base = top + 140, H = 120;
  const bars: [string, number, string, string][] = [['R', rgb[0], CORAL, String(Math.round(rgb[0] * 255))], ['G', rgb[1], GREEN, String(Math.round(rgb[1] * 255))], ['B', rgb[2], BLUE, String(Math.round(rgb[2] * 255))], ['H', h / 360, AMBER, String(Math.round(h / 2))], ['S', s, INK, String(Math.round(s * 255))], ['V', v, INK, String(Math.round(v * 255))]];
  const X = (i: number) => phone ? 26 + i * (w - 52 - 18) / 5 + (i > 2 ? 18 : 0) : 270 + i * 62 + (i > 2 ? 40 : 0);
  return <Figure svg={ref} w={w} h={base + 34} label="One orange patch in changing light. Red, green and blue all change, hue and saturation do not" controls={<Slide name="Light" value={light} set={set} min={15} max={100} step={1} unit="%" />}
    note={<>Red, green, blue and value all moved. <b>Hue stays at {Math.round(h / 2)}</b> and saturation at {Math.round(s * 255)}, on OpenCV's scales (hue 0 to 179, the rest 0 to 255). Real cameras also add noise, a color cast and glare.</>}>
    <Box x={phone ? w / 2 - 60 : 30} y={phone ? 8 : 60} w={phone ? 120 : 150} h={phone ? 74 : 112} fill={`rgb(${rgb.map(c => Math.round(c * 255)).join(',')})`} stroke={DIM} />
    <Label x={phone ? w / 2 : 105} y={phone ? 104 : 198} size={16} color={SOFT}>what the camera sees</Label>
    {bars.map(([n, x, c, t], i) => <g key={n}><rect x={X(i) - 13} y={base - H} width={26} height={H} rx={5} fill="#242424" /><rect x={X(i) - 13} y={base - H * x} width={26} height={Math.max(2, H * x)} rx={5} fill={c} opacity={0.85} /><Label x={X(i)} y={base + 22}>{n}</Label><Label x={X(i)} y={base - H - 7} size={15} color={SOFT}>{t}</Label></g>)}
  </Figure>;
}

/** Side view: a row in the picture is a ray, and the ray lands somewhere. */
export function PixelGround() {
  const { ref, w, phone } = useWidth(), [row, setRow] = useState(300), [tilt, setTilt] = useState(20), cam = { f: 622, cx: 320, cy: 241, height: 0.3, tilt }, at = floorSpot(320, row, cam), next = floorSpot(320, row - 1, cam), x0 = phone ? 34 : 60, k = (w - x0 - 24) / 3, y0 = 206, cy = y0 - 0.3 * k * (phone ? 1.5 : 1), ky = (y0 - cy) / 0.3;
  const down = tilt * Math.PI / 180 + Math.atan((row - 241) / 622), far = at && at.ahead < 2.95 ? at.ahead : null, end: [number, number] = far ? [x0 + far * k, y0] : [x0 + 2.95 * k, cy + 2.95 * Math.tan(down) * ky], lens = Math.min(18, (end[0] - x0) / 3);
  return <Figure svg={ref} w={w} h={252} label="A camera looking down at the floor. Each picture row meets the floor at one distance" controls={<><Slide name="Row in the picture" value={row} set={setRow} min={0} max={479} step={1} /><Slide name="Camera tilt" value={tilt} set={setTilt} min={0} max={45} step={1} unit="° down" /></>}
    note={at ? <>Row {row} is <b>{at.ahead < 10 ? at.ahead.toFixed(2) + ' m' : 'more than 10 m'}</b> ahead. {next && next.ahead < 10 ? <>One row higher is {((next.ahead - at.ahead) * 1000).toFixed(next.ahead - at.ahead < 0.01 ? 1 : 0)} mm farther.</> : 'One row higher is very far away.'} Camera 300 mm up, focal length 622 pixels.</> : <>This row looks at or above the horizon, so it <b>never meets the floor</b>. Your code has to reject it.</>}>
    <Floor y={y0} a={8} b={w - 8} />{[1, 2, 3].map(m => <g key={m}><path d={`M${x0 + m * k} ${y0}v7`} stroke="#4a4a4a" strokeWidth={1.4} /><text x={x0 + m * k - (m === 3 ? 8 : 0)} y={y0 + 24} className="tick" textAnchor="middle">{m} m</text></g>)}
    <Line p={[[x0, y0], [x0, cy + 8]]} stroke={DIM} /><g transform={`translate(${x0} ${cy}) rotate(${tilt})`}><Box x={-16} y={-10} w={28} h={20} fill="#262626" /><Path d="M12 -4 l8 -5 v18 l-8 -5" /></g>
    <Line p={[[x0 + lens, cy + lens * Math.tan(down) * ky / k], end]} stroke={at ? BLUE : CORAL} width={2.2} rough={0.4} />{far && <Circle x={end[0]} y={y0} r={6} stroke={BLUE} fill={BLUE} />}
    <Line p={[[x0 + 22, cy], [Math.min(w - 20, x0 + 2.6 * k), cy]]} stroke={DIM} dash="5 8" /><Label x={w - 16} y={cy - 10} anchor="end" size={16} color={SOFT}>level with the camera</Label><Label x={8} y={y0 + 38} anchor="start" size={16} color={SOFT}>floor</Label>
  </Figure>;
}

/** Where the robot was when the light arrived, and where it is when the answer does. */
export function LatePicture() {
  const { ref, w, phone } = useWidth(), [v, setV] = useState(1.5), [ms, setMs] = useState(80), miss = late(v, ms), x0 = phone ? 38 : 70, k = (w - x0 - (phone ? 46 : 80)) / 300, X = x0 + miss * k, y = 84;
  const bot = (x: number, c: string, dash?: string) => <g><Path d={`M${x - 24} ${y - 24}h48v48h-48Z`} stroke={c} dash={dash} fill={dash ? undefined : '#262626'} /><Line p={[[x - 7, y - 9], [x + 8, y], [x - 7, y + 9]]} stroke={c} /></g>;
  return <Figure svg={ref} w={w} h={196} label="A moving robot. The picture was taken at one place and the answer arrives at another" controls={<><Slide name="Robot speed" value={v} set={setV} min={0} max={2} step={0.1} unit=" m/s" digits={1} /><Slide name="Total delay" value={ms} set={setMs} min={10} max={150} step={5} unit=" ms" /></>}
    note={<>The answer is <b>{miss.toFixed(0)} mm</b> old by the time you read it. The delay here is a slider, not a measurement. Measure yours.</>}>
    <Floor y={y + 26} a={8} b={w - 8} />{bot(x0, DIM, '6 6')}{bot(X, BLUE)}
    {miss > 14 && <Arrow a={[x0, y + 46]} b={[X, y + 46]} stroke={CORAL} />}
    <Label x={8} y={36} anchor="start" size={16} color={SOFT}>{phone ? 'picture taken' : 'picture taken here'}</Label><Label x={w - 8} y={y + 100} anchor="end" size={16} color={BLUE}>{phone ? 'answer read here' : 'answer read here, and the robot kept driving'}</Label>
    <Label x={x0} y={y + 72} size={16} color={CORAL} anchor="start">{miss.toFixed(0)} mm</Label>
  </Figure>;
}

// ---- sensors ----

/** Two square waves a quarter step apart. */
export function QuadratureWaves() {
  const { ref, w, phone } = useWidth(), [dir, set] = useState(0), x0 = phone ? 30 : 60, q = (w - x0 - 14) / 16, wave = (y: number, shift: number) => { let d = '', on = -1; for (let i = 0; i <= 16; i++) { const up = ((i + shift) % 4 + 4) % 4 < 2 ? 1 : 0, Y = y - up * 38; d += i === 0 ? `M${x0} ${Y}` : `H${x0 + i * q}${up !== on && i < 16 ? `V${Y}` : ''}`; on = up; } return d; };
  return <Figure svg={ref} w={w} h={222} label="Encoder channels A and B. Which one changes first tells the direction" controls={<Pick label="Direction" of={['Forward', 'Backward']} at={dir} set={set} />}
    note={<>{dir ? 'B rises first, so the count goes down.' : 'A rises first, so the count goes up.'} A full cycle has four edges, two on A and two on B. Each edge is one count.</>}>
    <path d={wave(74, 0)} fill="none" stroke={BLUE} strokeWidth={2.6} /><path d={wave(140, dir ? 1 : 3)} fill="none" stroke={AMBER} strokeWidth={2.6} /><Label x={x0 - 16} y={62} color={BLUE}>A</Label><Label x={x0 - 16} y={128} color={AMBER}>B</Label>
    {range(1, 15, 15).map(i => <g key={i}><path d={`M${x0 + i * q} 150v8`} stroke={DIM} strokeWidth={1.4} />{(!phone || i % 2 === 1) && <text x={x0 + i * q} y={174} className="tick" textAnchor="middle">{dir ? -i : i}</text>}</g>)}<Label x={w / 2} y={206} size={16} color={SOFT}>count</Label>
  </Figure>;
}

/** Noise that looks random and is the same on every load. */
const JIT = (i: number) => (i * 7919 % 101 + i * i * 31 % 97) / 99 - 1;
/** Tilt from two sensors. Invented signals that show the usual shapes. */
export function GyroAndGravity() {
  const { ref, w, phone } = useWidth(), a = useAxes(0, 10, -10, 30, w, 310), T = range(0, 10, 161), real = (t: number) => t < 3 ? 0 : t < 5 ? (t - 3) * 6 : 12, P = (f: (t: number, i: number) => number) => T.map((t, i) => [a.X(t), a.Y(f(t, i))] as [number, number]);
  return <Figure svg={ref} w={w} h={310} label="Tilt over ten seconds from a gyro, which drifts, and an accelerometer, which is noisy" note={<>Drawn as an example, with the drift made large. Real drift depends on your IMU, so measure it.</>}>
    <Axes a={a} xs={[0, 2, 4, 6, 8, 10]} ys={[-10, 0, 10, 20, 30]} xl="seconds" yl="tilt" fy={v => v + '°'} />
    <Curve p={P((t, i) => real(t) + JIT(i) * 5)} color={AMBER} width={1.3} /><Curve p={P(t => real(t) + t * 1.1)} color={BLUE} /><Curve p={P(real)} color={INK} width={2} dash="7 6" />
    <Label x={a.X(phone ? 0.3 : 5.2)} y={a.Y(phone ? 21.5 : 24)} anchor="start" size={16} color={BLUE}>gyro: smooth, drifts</Label><Label x={a.R} y={a.Y(-4)} anchor="end" size={16} color={AMBER}>gravity: noisy, no drift</Label><Label x={a.X(0.2)} y={a.Y(-8.6)} anchor="start" size={16}>dashed: real tilt</Label>
  </Figure>;
}

/** Four things that fool a distance sensor. */
export function DistanceFools() {
  const { ref, w, phone } = useWidth(), cw = phone ? (w - 10) / 2 : 160, H = 148, cell = (i: number) => phone ? [(i % 2) * (cw + 10), Math.floor(i / 2) * (H + 12)] : [i * (cw + 13), 0], names = [['clear panel', 'light goes through'], ['steep angle', 'the echo leaves'], ['floor in the way', 'cone too low'], ['small target', 'reads the wall']];
  return <Figure svg={ref} w={w} h={phone ? H * 2 + 16 : H + 4} label="Four ways a distance sensor reads wrong: clear panel, steep angle, the floor and a small target">
    {names.map(([n, why], i) => { const [x, y] = cell(i), s = [x + 24, y + (i === 2 ? 72 : 50)] as [number, number], e = x + cw - 26; return <g key={n}><Box x={x + 1} y={y + 2} w={cw - 2} h={H - 4} fill="#1f1f1f" stroke="#4a4a4a" seed={i + 2} /><Box x={s[0] - 14} y={s[1] - 9} w={16} h={18} fill="#262626" />
      {i === 0 && <><path d={`M${x + cw * 0.55} ${y + 22}v56`} stroke={BLUE} strokeWidth={3} opacity={0.5} /><Arrow a={[s[0] + 6, s[1]]} b={[e, s[1]]} stroke={CORAL} /></>}
      {i === 1 && <><Line p={[[e - 26, y + 18], [e + 6, y + 82]]} stroke={INK} width={3} /><Line p={[[s[0] + 6, s[1]], [e - 11, s[1]]]} stroke={CORAL} /><Arrow a={[e - 11, s[1]]} b={[e - 46, y + 86]} stroke={CORAL} /></>}
      {i === 2 && <><path d={`M${s[0] + 6} ${s[1]}L${e + 8} ${y + 46}V${y + 90}L${s[0] + 58} ${y + 90}Z`} fill={CORAL} opacity={0.16} /><Line p={[[s[0] + 6, s[1]], [e + 8, y + 46]]} stroke={CORAL} /><Line p={[[s[0] + 6, s[1]], [s[0] + 58, y + 90]]} stroke={CORAL} /><Floor y={y + 91} a={x + 8} b={x + cw - 8} /></>}
      {i === 3 && <><path d={`M${s[0] + 6} ${s[1]}L${e} ${y + 20}V${y + 80}Z`} fill={CORAL} opacity={0.16} /><Circle x={x + cw * 0.56} y={s[1]} r={6} fill="#3a3a3a" /><Line p={[[e, y + 16], [e, y + 84]]} width={3} /></>}
      <Label x={x + cw / 2} y={y + 112} size={16}>{n}</Label><Label x={x + cw / 2} y={y + 132} size={14} color={SOFT}>{why}</Label></g>; })}
  </Figure>;
}

/** Same object, near and far. The amounts fall together and the shares stay. */
export function ColorShares() {
  const { ref, w, phone } = useWidth(), c = [CORAL, GREEN, BLUE], share = [0.6, 0.3, 0.1], total = [0.8, 0.2], x0 = phone ? 10 : 40, W = w - 2 * x0, row = (y: number, name: string, k: number, scale: number) => { let x = x0; return <g><Label x={x0} y={y - 10} anchor="start" size={16} color={SOFT}>{name}</Label><rect x={x0} y={y} width={W} height={26} rx={6} fill="#242424" />{share.map((s, i) => { const l = s * k * scale * W, r = <rect key={i} x={x} y={y} width={l} height={26} fill={c[i]} opacity={0.85} />; x += l; return r; })}</g>; };
  return <Figure svg={ref} w={w} h={286} label="Raw color readings drop with distance, but the share of red, green and blue stays the same" note={<>Invented readings. The far one gets a quarter of the light. A real sensor also picks up room light, so the shares move a little.</>}>
    {row(34, 'close: raw red, green, blue', total[0], 1)}{row(96, 'farther: same object, less light', total[1], 1)}
    <Path d={`M${x0} 146H${x0 + W}`} stroke="#4a4a4a" />{row(182, 'close: shares of the total', 1, 1)}{row(244, 'farther: shares of the total', 1, 1)}
  </Figure>;
}

/** A switch that chatters as it closes. */
export function SwitchBounce() {
  const { ref, w, phone } = useWidth(), a = useAxes(0, 60, 0, 1, w, 250), flips = [0, 12, 13.5, 15, 17, 21, 60], top = 34, h = 44, y1 = top + h, y2 = y1 + 84; let d = `M${a.X(0)} ${y1}`; flips.slice(1, -1).forEach((t, i) => { d += `H${a.X(t)}V${i % 2 ? y1 : top}`; });
  const X = (t: number) => a.X(t);
  return <Figure svg={ref} w={w} h={236} label="A switch contact bounces for a few milliseconds before it settles. Waiting for a steady reading gives one clean press" note={<>Drawn as an example. How long a real switch bounces depends on the switch.</>}>
    <rect x={X(12)} y={top - 8} width={X(21) - X(12)} height={h + 16} rx={6} fill={CORAL} opacity={0.1} /><path d={d + `H${X(60)}`} fill="none" stroke={CORAL} strokeWidth={2.4} /><path d={`M${X(0)} ${y2}H${X(31)}V${y2 - h}H${X(60)}`} fill="none" stroke={GREEN} strokeWidth={2.4} />
    <Line p={[[X(21), y1 + 14], [X(21), y2 + 6]]} stroke={DIM} dash="4 6" /><Line p={[[X(31), y1 + 14], [X(31), y2 + 6]]} stroke={DIM} dash="4 6" /><Arrow a={[X(21), y2 + 14]} b={[X(31), y2 + 14]} stroke={DIM} />
    <Label x={X(60)} y={y1 + 6} anchor="end" size={16} color={CORAL}>what the wire does</Label><Label x={X(60)} y={y2 - 14} anchor="end" size={16} color={GREEN}>{phone ? 'what you use' : 'what your code should use'}</Label><Label x={X(26)} y={y2 + 38} size={16} color={SOFT}>steady for 10 ms first</Label>
  </Figure>;
}

/** Find the hard stop without being fooled by the start-up spike. */
export function StallFinder() {
  const { ref, w, phone } = useWidth(), [limit, setLimit] = useState(5), [hold, setHold] = useState(0), a = useAxes(0, 2, 0, 10, w, 320), t = stall(limit, hold), early = t !== null && t < HIT, pts = useMemo(() => range(0, 2, 401).map(s => [s, amps(s)] as [number, number]), []);
  return <Figure svg={ref} w={w} h={320} label="Motor current over time: a spike at the start, low while moving, high at the hard stop" controls={<><Slide name="Limit" value={limit} set={setLimit} min={1.3} max={9.5} step={0.1} unit=" A" digits={1} /><Slide name="Must last" value={hold} set={setHold} min={0} max={300} step={10} unit=" ms" /></>}
    note={t === null ? <>The limit is never passed for long enough. The motor <b>keeps pushing on the stop</b>. This is why you also need a time limit.</> : early && limit <= FREE ? <>False alarm at <b>{(t * 1000).toFixed(0)} ms</b>. The limit is below the current it needs just to move. Raise it.</> : early ? <>False alarm at <b>{(t * 1000).toFixed(0)} ms</b>. That is the motor starting, not the stop. Make it last longer.</> : <>Found the stop <b>{((t - HIT) * 1000).toFixed(0)} ms</b> after touching it.</>}>
    <Axes a={a} xs={[0, 0.5, 1, 1.5, 2]} ys={[0, 2, 4, 6, 8, 10]} xl="seconds" yl={phone ? '' : 'motor current (A)'} />
    <Line p={[[a.X(0), a.Y(limit)], [a.X(2), a.Y(limit)]]} stroke={AMBER} dash="7 6" /><Curve p={pts.map(([s, c]) => [a.X(s), a.Y(c)])} />
    {t !== null && <><Line p={[[a.X(t), a.B], [a.X(t), a.T + 8]]} stroke={early ? CORAL : GREEN} /><Circle x={a.X(t)} y={a.Y(amps(t))} r={6} stroke={early ? CORAL : GREEN} fill={early ? CORAL : GREEN} /></>}
    <Label x={a.X(HIT) - 12} y={a.Y(phone ? 0.5 : 0.6)} anchor="end" size={16} color={SOFT}>{phone ? 'moving freely' : 'moving freely, 1.6 A'}</Label><Label x={a.X(HIT) + 14} y={a.Y(0.6)} anchor="start" size={16} color={SOFT}>{phone ? 'on the stop' : 'pushing on the stop'}</Label>
    <Label x={a.X(HIT * 0.55)} y={a.Y(Math.max(limit, 2)) - 10} size={16} color={AMBER}>limit</Label>
  </Figure>;
}

// ---- trust ----

/** The same change, tested with few or many runs. */
export function RunsSpread() {
  const { ref, w, phone } = useWidth(), [n, setN] = useState(3), [s, setS] = useState(0.5), a = useAxes(6.4, 9.4, 0, 1, w, 250), sets: [string, number[], string, number][] = [['before', RUNS.before.slice(0, n).map(z => 8 + z * s), DIM, 74], ['after', RUNS.after.slice(0, n).map(z => 7.6 + z * s), BLUE, 154]];
  const m = sets.map(q => mean(q[1])), gap = m[0] - m[1], un = Math.hypot(...sets.map(q => wobble(spread(q[1]), n))), far = honest(n) * un, clear = Math.abs(gap) > far;
  return <Figure svg={ref} w={w} h={250} label="Times from runs before and after a change, with the average and how sure we are of it" controls={<><Slide name="Runs each" value={n} set={setN} min={2} max={12} step={1} /><Slide name="Spread" value={s} set={setS} min={0.1} max={0.8} step={0.05} unit=" s" digits={2} /></>}
    note={<>Measured gap: <b>{gap.toFixed(2)} s</b>, give or take {far.toFixed(2)}. {clear ? 'Bigger than the doubt, so the change looks real.' : 'Smaller than the doubt, so you can’t say yet.'} Invented runs. The true gap is 0.40 s.</>}>
    <Axes a={a} xs={[6.5, 7, 7.5, 8, 8.5, 9]} ys={[]} xl="seconds to finish (lower is better)" yl="" />
    {sets.map(([name, x, c, y], i) => { const b = far / Math.SQRT2, l = Math.max(a.L, a.X(m[i] - b)), r = Math.min(a.R, a.X(m[i] + b)); return <g key={name}><Label x={a.L} y={y - 26} anchor="start" size={16} color={c === DIM ? SOFT : c}>{name}</Label>{x.map((v, j) => <circle key={j} cx={a.X(v)} cy={y} r={phone ? 4 : 5} fill={c} fillOpacity={0.75} />)}<path d={`M${l} ${y + 24}H${r}M${l} ${y + 18}v12M${r} ${y + 18}v12`} stroke={clear ? GREEN : CORAL} strokeWidth={2.2} /><circle cx={a.X(m[i])} cy={y + 24} r={5} fill={clear ? GREEN : CORAL} /></g>; })}
  </Figure>;
}

/** The four targets. */
export function FourTargets() {
  const { ref, w, phone } = useWidth(), R = phone ? 52 : 60, cx = (i: number) => phone ? w * (i % 2 ? 0.75 : 0.25) : 86 + i * 169, cy = (i: number) => phone ? 66 + Math.floor(i / 2) * 182 : 74, tight = [[-8, 5], [6, -7], [9, 6], [-4, -9], [2, 3]], wide = [[-36, 14], [28, -30], [31, 26], [-20, -34], [-3, 24]];
  const all: [string, string, number[][], number, number, string][] = [['tight, on target', 'done', tight, 0, 0, GREEN], ['tight, off target', 'fix one number', tight, 28, -24, AMBER], ['loose, centered', 'find the wobble', wide, 0, 0, AMBER], ['loose, off target', 'find the wobble', wide.map(([x, y]) => [x * 0.72, y * 0.72]), 20, 18, CORAL]];
  return <Figure svg={ref} w={w} h={phone ? 356 : 196} label="Four targets: tight or loose groups, on or off the center, and what to do for each">{all.map(([n, what, p, dx, dy, c], i) => <g key={n}><Circle x={cx(i)} y={cy(i)} r={R} stroke={DIM} seed={i + 2} /><Circle x={cx(i)} y={cy(i)} r={R * 0.55} stroke="#4a4a4a" seed={i + 5} /><circle cx={cx(i)} cy={cy(i)} r={3} fill={DIM} />{p.map(([x, y], j) => <circle key={j} cx={cx(i) + (x + dx) * R / 60} cy={cy(i) + (y + dy) * R / 60} r={4.5} fill={c} />)}<Label x={cx(i)} y={cy(i) + R + 26} size={16}>{n}</Label><Label x={cx(i)} y={cy(i) + R + 47} size={15} color={c}>{what}</Label></g>)}</Figure>;
}

/** Each layer catches what got past the one before it. */
export function SafetyLayers() {
  const { ref, w, phone } = useWidth(), rows: [string, string, string][] = [['soft limit', 'code won’t ask for more', BLUE], ['time limit', 'code gives up', BLUE], ['hard stop', 'the frame blocks it', GREEN], ['person on stop', 'watches the robot, not the screen', AMBER]], x = phone ? 4 : 60, W = w - 2 * x;
  return <Figure svg={ref} w={w} h={264} label="Four layers of protection: soft limit, time limit, hard stop and a person on stop">{rows.map(([n, what, c], i) => { const y = 6 + i * 64; return <g key={n}><Box x={x} y={y} w={W} h={46} stroke={c} fill="#202020" seed={i + 3} /><Label x={x + 14} y={y + (phone ? 20 : 29)} anchor="start" color={c} size={phone ? 17 : 18}>{n}</Label><Label x={phone ? x + 14 : x + W - 14} y={y + (phone ? 39 : 29)} anchor={phone ? 'start' : 'end'} size={phone ? 15 : 17} color={SOFT}>{what}</Label>{i < 3 && <Arrow a={[w / 2, y + 48]} b={[w / 2, y + 62]} />}</g>; })}</Figure>;
}

// ---- building ----

/** A plate held at one end. */
export function PlateBend() {
  const { ref, w, phone } = useWidth(), [t, setT] = useState(3), [l, setL] = useState(100), many = bends(t, l), x0 = phone ? 40 : 110, k = (w - x0 - (phone ? 46 : 110)) / 200, L = l * k, drop = Math.min(96, many * 12), y = 62, th = t * (phone ? 2.4 : 3), P = range(0, 1, 40).map(s => [x0 + s * L, y + drop * s * s * (3 - s) / 2] as [number, number]);
  return <Figure svg={ref} w={w} h={232} label="A flat plate held at one end bends under a load. Thickness matters most" controls={<><Slide name="Thickness" value={t} set={setT} min={1.5} max={8} step={0.5} unit=" mm" digits={1} /><Slide name="Length" value={l} set={setL} min={50} max={200} step={5} unit=" mm" /></>}
    note={<>Bends <b>{many < 0.1 ? many.toFixed(3) : many < 10 ? many.toFixed(2) : many.toFixed(0)} times</b> as much as a plate 3 mm thick and 100 mm long. Same load, width and material. Big bends are drawn smaller than they are.</>}>
    <Line p={[[x0, y], [x0 + L, y]]} stroke={DIM} dash="6 7" /><Curve p={P} color={many > 8 ? CORAL : BLUE} width={th} /><Box x={x0 - 30} y={y - 40} w={32} h={80} fill="#303030" />
    <Arrow a={[x0 + L, y + drop - th / 2 - 40]} b={[x0 + L, y + drop - th / 2 - 4]} stroke={AMBER} /><Label x={x0 + L + 10} y={y + drop - th / 2 - 26} anchor="start" size={16} color={AMBER}>load</Label>
    <Arrow a={[x0, 206]} b={[x0 + L, 206]} stroke={DIM} /><Label x={x0 + L / 2} y={226} size={16}>{l} mm</Label>
  </Figure>;
}

/** Teeth, turns and torque through one pair. */
export function TeethTrade() {
  const { ref, w, phone } = useWidth(), [n2, setN] = useState(32), R = n2 / 16, y = 122, r1 = phone ? 28 : 36, r2 = r1 * R, x1 = phone ? r1 + 14 : 190, x2 = x1 + r1 + r2 + 2, gear = (x: number, r: number, n: number, c: string) => { const p = range(0, n * 4 - 1, n * 4).map(i => { const a = (i + 0.5) / (n * 4) * 2 * Math.PI, q = r + (i % 4 < 2 ? 4 : -4); return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }); return <><path d={`M${p.join('L')}Z`} fill="#242424" stroke={c} strokeWidth={2} strokeLinejoin="round" /><Circle x={x} y={y} r={4} fill={INK} /></>; };
  return <Figure svg={ref} w={w} h={270} label="A 16 tooth gear driving a bigger gear: less speed and more torque" controls={<Slide name="Driven gear teeth" value={n2} set={setN} min={16} max={48} step={4} />}>
    {gear(x1, r1, 16, AMBER)}{gear(x2, r2, n2, BLUE)}<Label x={x1} y={y + r1 + 24} size={16} color={AMBER}>16 teeth</Label><Label x={x1} y={y + r1 + 44} size={15} color={SOFT}>motor</Label><Label x={x2} y={y + r2 + 26} size={16} color={BLUE}>{n2} teeth</Label>
    <Label x={w - 4} y={20} anchor="end" size={16}>speed ÷ {R.toFixed(2)}</Label><Label x={w - 4} y={44} anchor="end" size={16}>torque × {R.toFixed(2)}</Label>
  </Figure>;
}

/** A load past the end of a shaft, and what the bearings feel. */
export function ShaftSupport() {
  const { ref, w, phone } = useWidth(), [over, setO] = useState(20), { near, far } = bearings(10, 40, over), half = phone ? w : w / 2, one = (ox: number, oy: number, both: boolean) => { const m = ox + half / 2, k = phone ? 2.4 : 2.9, y = oy + (both ? 74 : 94), a = both ? m - 40 * k / 2 : m - 30 * k, b = a + 40 * k, load = both ? m : b + over * k, up = (x: number, v: number, dir: number) => <><Arrow a={dir > 0 ? [x, y + 62] : [x, y - 62]} b={dir > 0 ? [x, y + 22] : [x, y - 22]} stroke={BLUE} /><Label x={x} y={dir > 0 ? y + 82 : y - 68} size={16} color={BLUE}>{v} N</Label></>;
    return <g><Label x={m} y={oy - 4} size={17} color={both ? GREEN : CORAL}>{both ? 'load between the bearings' : 'load past the end'}</Label><Line p={[[a - 16, y], [both ? b + 16 : load + 12, y]]} width={5} rough={0.3} />{[a, b].map(x => <Box key={x} x={x - 8} y={y - 17} w={16} h={34} fill="#303030" stroke={INK} />)}<Arrow a={[load, y - 44]} b={[load, y - 8]} stroke={AMBER} /><Label x={load} y={y - 50} size={16} color={AMBER}>10 N</Label>{both ? <>{up(a, 5, 1)}{up(b, 5, 1)}</> : <>{up(a, far, -1)}{up(b, near, 1)}</>}</g>; };
  return <Figure svg={ref} w={w} h={phone ? 410 : 214} label="With the load between two bearings each carries half. With the load past the end one bearing carries more than the load and the other is pulled the other way" controls={<Slide name="Hanging past by" value={over} set={setO} min={0} max={40} step={2} unit=" mm" />} note={<>Bearings 40 mm apart. In the second drawing the load hangs {over} mm past the near bearing.</>}>{one(0, 26, true)}{one(phone ? 0 : half, phone ? 224 : 26, false)}</Figure>;
}

/** A robot parked on a slope. */
export function TipOver() {
  const { ref, w, phone } = useWidth(), [h, setH] = useState(200), [ramp, setRamp] = useState(15), half = 170, max = tipSlope(half, h), over = ramp >= max, k = phone ? 0.42 : 0.5, a = ramp * Math.PI / 180, ox = phone ? w * 0.42 : 300, oy = 214;
  /** Place on the slope: along it from the downhill wheel, and up from it. */
  const at = (s: number, u: number): [number, number] => [ox + (s * Math.cos(a) - u * Math.sin(a)) * k, oy - (s * Math.sin(a) + u * Math.cos(a)) * k], g = at(half, h), foot = at(0, 0), body = [at(-20, 40), at(2 * half + 20, 40), at(2 * half + 20, 150), at(-20, 150), at(-20, 40)];
  return <Figure svg={ref} w={w} h={262} label="A robot on a ramp. It tips when its weight points outside the downhill wheels" controls={<><Slide name="Balance point height" value={h} set={setH} min={60} max={400} step={10} unit=" mm" /><Slide name="Ramp" value={ramp} set={setRamp} min={0} max={45} step={1} unit="°" /></>}
    note={over ? <><b>It tips.</b> The weight points past the downhill wheels.</> : <>It stays. Parked, it tips at <b>{max.toFixed(0)}°</b>. On flat floor it lifts wheels when braking harder than {tipG(half, h).toFixed(2)} g. Wheels 340 mm apart, with the balance point halfway.</>}>
    <Line p={[at(-160, 0), at(phone ? 440 : 560, 0)]} stroke={DIM} width={2.2} rough={0.4} /><Line p={body} rough={0.6} stroke={INK} /><Line p={[at(half, 150), g]} stroke={DIM} />
    {[0, 2 * half].map(s => { const c = at(s, 34); return <Circle key={s} x={c[0]} y={c[1]} r={34 * k} fill="#262626" />; })}
    <Line p={[g, [g[0], 244]]} stroke={over ? CORAL : GREEN} dash="6 6" /><Circle x={g[0]} y={g[1]} r={8} stroke={AMBER} fill={AMBER} /><Circle x={foot[0]} y={foot[1]} r={4} fill={over ? CORAL : GREEN} stroke={over ? CORAL : GREEN} />
    <Label x={g[0] + 16} y={Math.max(18, g[1] - 8)} anchor="start" size={16} color={AMBER}>balance point</Label><Label x={g[0] + 8} y={256} anchor="start" size={16} color={over ? CORAL : GREEN}>weight</Label>
  </Figure>;
}

/** One layout sketch, many parts. */
export function LayoutFirst() {
  const { ref, w, phone } = useWidth(), [gapMm, setG] = useState(84), parts = phone ? ['plate', 'mount', 'guard'] : ['side plate', 'motor mount', 'guard'], pw = phone ? (w - 20) / 3 : 170, gap = phone ? 10 : 40, x0 = (w - pw * 3 - gap * 2) / 2, m = w / 2;
  return <Figure svg={ref} w={w} h={236} label="One layout sketch holds the shaft centers and sizes, and every part takes its holes from it" controls={<Slide name="Shaft gap" value={gapMm} set={setG} min={60} max={120} step={2} unit=" mm" />}><Box x={m - (phone ? 130 : 170)} y={6} w={phone ? 260 : 340} h={98} stroke={BLUE} fill="#1d2a33" /><Label x={m} y={30} size={17} color={BLUE}>layout sketch</Label>
    <Circle x={m - 60} y={66} r={16} /><Circle x={m - 60 + gapMm * 1.3} y={66} r={26} /><Line p={[[m - 60, 66], [m - 60 + gapMm * 1.3, 66]]} stroke={AMBER} dash="5 5" /><Label x={m - 12} y={59} size={14} color={AMBER}>gap</Label>
    {parts.map((n, i) => { const x = x0 + i * (pw + gap), c = x + pw / 2; return <g key={n}><Arrow a={[m + (i - 1) * 60, 108]} b={[c, 150]} /><Box x={x} y={154} w={pw} h={54} fill="#262626" seed={i + 3} /><Circle x={c - gapMm * 0.3} y={166} r={4} stroke={AMBER} /><Circle x={c + gapMm * 0.3} y={166} r={4} stroke={AMBER} /><Label x={c} y={196} size={17}>{n}</Label></g>; })}<Label x={m} y={230} size={16} color={SOFT}>{phone ? 'move the shaft once, all parts follow' : 'move the shaft once and every part follows'}</Label></Figure>;
}

// ---- team ----

/** What a faster or a surer cycle is worth. */
export function CycleWorth() {
  const { ref, w, phone } = useWidth(), [c, setC] = useState(8), [p, setP] = useState(75), now = points(120, c, 10, p / 100), fast = points(120, c - 1, 10, p / 100), sure = points(120, c, 10, Math.min(100, p + 10) / 100), rows: [string, number, string][] = [['now', now, DIM], ['1 second faster', fast, BLUE], ['scores 10 more in 100', sure, GREEN]], max = 400, x0 = phone ? 8 : 200, W = w - x0 - 60;
  return <Figure svg={ref} w={w} h={phone ? 206 : 178} label="Average points in 120 seconds now, with a faster cycle, and with a surer one" controls={<><Slide name="Cycle time" value={c} set={setC} min={4} max={20} step={0.5} unit=" s" digits={1} /><Slide name="Tries that score" value={p} set={setP} min={30} max={100} step={1} unit="%" /></>}
    note={<>{Math.abs(fast - sure) < 1 ? 'The two are worth about the same.' : fast > sure ? <>Being <b>faster</b> is worth more here.</> : <>Being <b>surer</b> is worth more here.</>} Invented game: 10 points a score, 120 seconds of scoring. Put in your season's numbers.</>}>
    {rows.map(([n, v, col], i) => { const y = phone ? 24 + i * 64 : 18 + i * 54, l = v / max * W; return <g key={n}><Label x={phone ? x0 : x0 - 14} y={phone ? y : y + 21} anchor={phone ? 'start' : 'end'} size={16}>{n}</Label><Box x={x0} y={phone ? y + 8 : y} w={Math.max(8, l)} h={30} stroke={col} fill={col === DIM ? '#2c2c2c' : col === BLUE ? '#1d2a33' : '#1f3329'} seed={i + 2} /><Label x={x0 + l + 10} y={phone ? y + 29 : y + 21} anchor="start" size={16} color={col === DIM ? SOFT : col}>{v.toFixed(0)}</Label></g>; })}
  </Figure>;
}

/** How sure you are of an average after a few matches. */
export function MatchesWatched() {
  const { ref, w, phone } = useWidth(), a = useAxes(1, 12, 0, 80, w, 310), up = range(1, 12, 80), mid = 40, sd = 12, band = (n: number) => 2 * wobble(sd, n);
  return <Figure svg={ref} w={w} h={310} label="The range a team's true average could be in, shrinking as you watch more matches" note={<>Worked out for a team that averages 40 with a spread of 12 points. Both numbers are invented. Watching four times as many matches cuts the doubt in half.</>}>
    <Axes a={a} xs={[1, 2, 4, 6, 8, 10, 12]} ys={[0, 20, 40, 60, 80]} xl="matches watched" yl={phone ? '' : 'points a match'} /><path d={'M' + [...up.map(n => [a.X(n), a.Y(mid + band(n))]), ...up.slice().reverse().map(n => [a.X(n), a.Y(mid - band(n))])].map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z'} fill={BLUE} opacity={0.13} />
    <Line p={[[a.X(1), a.Y(mid)], [a.X(12), a.Y(mid)]]} stroke={DIM} dash="7 7" />{[1, 4, 9].map(n => <g key={n}><path d={`M${a.X(n)} ${a.Y(mid + band(n))}V${a.Y(mid - band(n))}`} stroke={AMBER} strokeWidth={2.4} /><Label x={a.X(n) + (n === 1 ? 8 : 0)} y={a.Y(mid + band(n)) - 9} anchor={n === 1 ? 'start' : 'middle'} size={16} color={AMBER}>±{band(n).toFixed(0)}</Label></g>)}
  </Figure>;
}

/** What turns a claim into evidence. */
export function EvidenceTrail() {
  const { ref, w, phone } = useWidth(), s: [string, string, string][] = [['problem', 'with a number', CORAL], ['idea', 'and what you turned down', INK], ['test', 'same way each time', BLUE], ['result', 'even a bad one', AMBER], ['decision', 'what you did next', GREEN]], bw = phone ? w - 8 : 116;
  return <Figure svg={ref} w={w} h={phone ? 324 : 158} label="A notebook entry that works as evidence: problem, idea, test, result, decision">{s.map(([n, what, c], i) => { const x = phone ? 4 : 6 + i * 138, y = phone ? 4 + i * 64 : 30; return <g key={n}><Box x={x} y={y} w={bw} h={phone ? 46 : 60} stroke={c} fill="#212121" seed={i + 2} />{phone ? <><Label x={x + 14} y={y + 29} anchor="start" color={c}>{n}</Label><Label x={x + bw - 12} y={y + 29} anchor="end" size={15} color={SOFT}>{what}</Label></> : <><Label x={x + bw / 2} y={y + 36} color={c}>{n}</Label>{what.length > 16 ? <><Label x={x + bw / 2} y={y + 84} size={15} color={SOFT}>{what.split(' ').slice(0, 2).join(' ')}</Label><Label x={x + bw / 2} y={y + 103} size={15} color={SOFT}>{what.split(' ').slice(2).join(' ')}</Label></> : <Label x={x + bw / 2} y={y + 84} size={15} color={SOFT}>{what}</Label>}</>}{i < 4 && (phone ? <Arrow a={[w / 2, y + 48]} b={[w / 2, y + 62]} /> : <Arrow a={[x + bw + 3, y + 30]} b={[x + bw + 19, y + 30]} />)}</g>; })}</Figure>;
}
