'use client';
import { useEffect, useMemo, useState } from 'react';
import * as M from '@/lib/learn-math';
import { Axes, Box, Circle, Curve, Figure, Line, Label, Pick, Slide, useAxes, useWidth, INK, DIM, BLUE, AMBER, GREEN, CORAL } from './sketch';

const SOFT = '#a8a8a8';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A clock from 0 to `end` that loops while running. Stands still, fully drawn, for reduced motion. */
function useClock(end: number, box: React.RefObject<Element | null>) {
  const [t, set] = useState(end), [on, run] = useState(false);
  useEffect(() => { if (!still()) run(true); }, []);
  useEffect(() => {
    if (!on) return; let raf = 0, last = 0, at = t >= end ? 0 : t;
    const tick = (now: number) => { raf = requestAnimationFrame(tick); if (last && now - last < 32) return; at += last ? Math.min(60, now - last) : 0; last = now; if (at > end * 1.35) at = 0; set(Math.min(end, at)); };
    const o = new IntersectionObserver(e => { cancelAnimationFrame(raf); last = 0; if (e.at(-1)!.isIntersecting) raf = requestAnimationFrame(tick); }); o.observe(box.current!); return () => { o.disconnect(); cancelAnimationFrame(raf); };
  }, [on, end]); // eslint-disable-line react-hooks/exhaustive-deps
  // moving a slider stops the loop and shows the whole drawing, so the reader is in charge
  useEffect(() => { const f = box.current!.closest('figure')!, stop = () => { run(false); set(end); }; f.addEventListener('input', stop); return () => f.removeEventListener('input', stop); }, [box, end]);
  return { t, on, toggle: () => run(!on) };
}

const VIEWS: M.Test[] = ['ramp', 'step', 'unseen'], TROUBLES: M.Trouble[] = ['none', 'sag', 'coarse', 'still'];
/** Play a ramp and a step, drag the three numbers until the model lies on the dots, and watch what is left over. */
export function SysIdFit() {
  const { ref, w, phone } = useWidth(), [kS, setS] = useState(0.4), [kV, setV] = useState(0.2), [kA, setA] = useState(0.03), [view, setView] = useState(0), [bad, setBad] = useState(0);
  const test = VIEWS[view], trouble = TROUBLES[bad], end = M.LENGTH[test];
  const logs = useMemo(() => Object.fromEntries(VIEWS.map(v => [v, M.record(v, trouble)])) as Record<M.Test, M.Log>, [trouble]);
  const g = { kS, kV, kA }, log = logs[test], sim = M.drive(g, log.V), left = log.v.map((v, i) => v - sim[i]), clock = useClock(end * 1000, ref);
  const now = clock.t / 1000, seen = log.t.filter(t => t <= now).length;
  const a = useAxes(0, end, -2, 40, w, 270), b = useAxes(0, end, -8, 8, w, 150, 0, 270);
  const solve = () => { const f = M.fit([logs.ramp, logs.step], trouble === 'still' ? -99 : 1); setS(+f.kS.toFixed(2)); setV(+f.kV.toFixed(3)); setA(+f.kA.toFixed(3)); };
  const ticks = Array.from({ length: Math.floor(end) + 1 }, (_, i) => i);
  return <Figure svg={ref} w={w} h={420} label="A logged test run, the model's prediction over it, and below them the difference between the two" controls={<>
      <Pick label="Which run" of={['Slow ramp', 'Sudden step', 'A run the fit never saw']} at={view} set={setView} />
      <Slide name="kS" value={kS} set={setS} min={0} max={2.5} step={0.01} unit=" V" digits={2} /><Slide name="kV" value={kV} set={setV} min={0.08} max={0.25} step={0.001} digits={3} /><Slide name="kA" value={kA} set={setA} min={0.01} max={0.16} step={0.001} digits={3} />
      <Pick label="What is wrong with the log" of={['Clean log', 'Battery sags', 'Coarse speed', 'Still samples kept']} at={bad} set={setBad} />
      <button className="btn main" onClick={solve}>Fit by least squares</button><button className="btn" onClick={clock.toggle}>{clock.on ? 'Pause' : 'Play'}</button></>}
    note={<>The line misses by <b>{M.rms(left).toFixed(2)} turns/s</b> on this run. {view === 2 ? 'This run was not used by the fit, so it is the honest score. ' : ''}{trouble === 'none' ? 'The data was made with kS 1.2, kV 0.15, kA 0.08.' : trouble === 'sag' ? 'The log says what the code asked for, but a tired battery gave less. The fit hides that inside kV and kA.' : trouble === 'coarse' ? 'Speed arrives in steps of 4 turns/s, so acceleration is mostly jumps. kA goes wrong first.' : 'The fit used samples from before it moved, where the friction rule does not hold.'} Invented mechanism.</>}>
    <Axes a={a} xs={ticks} ys={[0, 10, 20, 30, 40]} xl="" yl="speed (turns/s)" />
    <Curve p={log.t.map((t, i) => [a.X(t), a.Y(Math.min(40, log.V[i] * 4))])} color={DIM} width={1.6} dash="6 6" />
    <Label x={a.R} y={a.B - 10} anchor="end" size={15} color={SOFT}>{phone ? 'dashes: volts × 4' : 'dashes: volts asked, drawn × 4'}</Label>
    {log.t.slice(0, seen).map((t, i) => i % (phone ? 3 : 2) ? null : <circle key={i} cx={a.X(t)} cy={a.Y(Math.max(-2, Math.min(40, log.v[i])))} r={2.6} fill={BLUE} fillOpacity={0.75} />)}
    <Curve p={log.t.slice(0, Math.max(1, seen)).map((t, i) => [a.X(t), a.Y(Math.min(40, sim[i]))])} color={AMBER} />
    <Axes a={b} xs={ticks} ys={[-8, 0, 8]} xl="seconds" yl="left over: dots minus line" />
    <Line p={[[b.X(0), b.Y(0)], [b.X(end), b.Y(0)]]} stroke={DIM} width={1.2} />
    <Curve p={log.t.slice(0, Math.max(1, seen)).map((t, i) => [b.X(t), b.Y(Math.max(-8, Math.min(8, left[i])))])} color={CORAL} width={1.8} />
  </Figure>;
}

/** Eleven runs of the same move, each corrected by the one before. */
export function IlcRuns() {
  const { ref, w, phone } = useWidth(), [gain, setG] = useState(0.8), [random, setR] = useState(0.2), [lead, setL] = useState(3), [filter, setF] = useState(1);
  const runs = useMemo(() => M.learn({ gain, random, lead, filter: filter === 1 }), [gain, random, lead, filter]), clock = useClock(11 * 450, ref);
  const upto = Math.min(10, Math.floor(clock.t / 450)), a = useAxes(0, 2, -0.3, 1.5, w, 300), top = Math.max(0.3, ...runs.map(r => r.miss)), b = useAxes(-0.6, 10.6, 0, Math.min(2, top * 1.15), w, 160, 0, 300);
  const line = (y: number[]) => y.map((v, t) => [a.X(t * 0.02), a.Y(Math.max(-0.3, Math.min(1.5, v)))] as [number, number]);
  const worse = runs[10].miss > Math.min(...runs.map(r => r.miss)) * 1.5;
  return <Figure svg={ref} w={w} h={460} label="Speed over the same two second move, run after run, with the typical miss of each run below" controls={<>
      <Slide name="Learning gain" value={gain} set={setG} min={0} max={2.5} step={0.1} digits={1} /><Slide name="Random share" value={random * 100} set={v => setR(v / 100)} min={0} max={100} step={5} unit="%" /><Slide name="Look ahead" value={lead * 20} set={v => setL(v / 20)} min={0} max={160} step={20} unit=" ms" />
      <Pick label="Smoothing filter" of={['No filter', 'Filter']} at={filter} set={setF} /><button className="btn" onClick={clock.toggle}>{clock.on ? 'Pause' : 'Play'}</button></>}
    note={<>Run 0 misses by <b>{runs[0].miss.toFixed(2)}</b>, run {upto} by <b>{runs[upto].miss.toFixed(2)}</b> (speed wanted is 1). {worse ? <><b>Learning made it worse.</b> Lower the gain, fix the look ahead or turn the filter on.</> : random > 0.6 ? 'Most of the error is new every run, so there is little to learn.' : 'The repeating error shrinks. The random part stays.'} Simulated: a lagging, late motor with a repeating drag.</>}>
    <Axes a={a} xs={[0, 0.5, 1, 1.5, 2]} ys={[0, 0.5, 1, 1.5]} xl="seconds into the run" yl={phone ? 'speed' : 'speed, as a share of cruise'} />
    <Curve p={line(M.WANT)} color={AMBER} width={1.8} dash="7 6" />
    {runs.slice(0, upto).map((r, k) => <g key={k} opacity={k ? 0.12 + 0.05 * k : 0.8}><Curve p={line(r.y)} color={k ? BLUE : CORAL} width={1.4} /></g>)}
    <Curve p={line(runs[upto].y)} color={upto ? BLUE : CORAL} />
    <Label x={phone ? a.R : a.X(1.02)} y={a.Y(1.32)} anchor={phone ? 'end' : undefined} size={16} color={AMBER}>dashes: wanted</Label>
    <Label x={a.L} y={a.T + 30} anchor="start" size={16} color={CORAL}>run 0</Label><Label x={a.L + 58} y={a.T + 30} anchor="start" size={16} color={BLUE}>run {upto}</Label>
    <Axes a={b} xs={[0, 2, 4, 6, 8, 10]} ys={[0]} xl="run" yl="miss" />
    {runs.map((r, k) => <rect key={k} x={b.X(k - 0.3)} width={b.X(0.3) - b.X(-0.3)} y={b.Y(Math.min(2, r.miss))} height={b.B - b.Y(Math.min(2, r.miss))} rx={3} fill={k === upto ? (k ? BLUE : CORAL) : '#4a4a4a'} opacity={k <= upto ? 1 : 0.35} />)}
  </Figure>;
}

const CASES = ['piece', 'empty', 'jam', 'tired'] as const;
/** A roller takes in a piece while the current plays. Below: every labelled run sorted by the number the rule compares. */
export function RollerCurrent() {
  const { ref, w, phone } = useWidth(), [amps, setAmps] = useState(1.2), [total, setTotal] = useState(0.08), [held, setHeld] = useState(40), [at, setAt] = useState(0), [how, setHow] = useState(1);
  // the running total has its own threshold and needs no hold time
  const sum = how === 2, limit = sum ? total : amps, hold = sum ? 0 : held, top = sum ? 0.5 : 5;
  const shots = useMemo(() => CASES.map(c => M.SHOW[c]()), []), runs = useMemo(() => M.batch(), []), shot = shots[at], x = M.signal(shot, how);
  const s = useMemo(() => M.scores(runs, hold, how), [runs, hold, how]), miss = s.piece.filter(v => v <= limit).length, alarm = s.empty.filter(v => v > limit).length;
  const clock = useClock(M.RUN, ref), now = clock.t, seen = Math.max(1, Math.min(x.length, Math.floor(now / M.EVERY) + 1)), hit = M.detect(x, limit, hold), said = hit >= 0 && hit < seen;
  const a = useAxes(0, 1.6, sum ? -0.05 : -1.5, sum ? 0.5 : 8, w, 250, 0, 96), bins = 50, cx = phone ? w * 0.62 : 400, cy = 52, R = 36;
  const piece = shot.piece, inPiece = piece && now >= piece.from && (at === 2 || now < piece.to);
  // the piece rolls in from the right, reaches the roller at contact and leaves on the far side
  const px = !piece ? w + 40 : now < piece.from ? cx + R + 14 + (piece.from - now) * 0.25 : at === 2 ? cx + R + 4 : cx + R + 14 - (now - piece.from) / (piece.to - piece.from) * (2 * R + 70);
  const spin = [0, 1, 2].map(k => shot.rpm.slice(0, seen).reduce((q, r) => q + r / 60 * M.EVERY / 1000 * 360 * 0.15, 0) + k * 120);
  const hist = (v: number[]) => { const n = Array(bins).fill(0); for (const q of v) n[Math.max(0, Math.min(bins - 1, Math.floor(q / top * bins)))]++; return n; };
  const rows: [string, number[], number][] = [['runs with a piece', s.piece, 402], ['runs with none', s.empty, 482]];
  const H = useAxes(0, top, 0, 1, w, 130, 0, 376);
  return <Figure svg={ref} w={w} h={530} label="A roller taking in a game piece, its motor current over time, and two histograms of labelled runs split by the threshold" controls={<>
      <Pick label="Which run to play" of={['Takes a piece', 'Empty, bumps', 'Jam', 'Tired battery']} at={at} set={setAt} />
      <Pick label="What is compared" of={['Raw current', 'Minus an empty log', 'Running total (CUSUM)']} at={how} set={setHow} />
      {sum ? <Slide name="Total threshold" value={total} set={setTotal} min={0.01} max={0.48} step={0.01} unit=" A·s" digits={2} /> : <>{how ? <Slide name="Threshold" value={amps} set={setAmps} min={0.2} max={4.8} step={0.1} unit=" A" digits={1} /> : <Slide name="Raw threshold" value={amps} set={setAmps} min={0.2} max={4.8} step={0.1} unit=" A" digits={1} />}<Slide name="Must last" value={held} set={setHeld} min={0} max={160} step={20} unit=" ms" /></>}<button className="btn" onClick={clock.toggle}>{clock.on ? 'Pause' : 'Play'}</button></>}
    note={<><b>{miss} of {s.piece.length}</b> pieces missed, <b>{alarm} of {s.empty.length}</b> empty runs gave a false alarm. {hit < 0 ? 'This run never fires.' : `This run fires at ${hit * M.EVERY} ms${piece && hit * M.EVERY >= piece.from ? `, ${hit * M.EVERY - piece.from} ms after contact` : ', before anything touched'}.`} {at === 2 ? 'A jam looks like a piece at first. It differs because it never ends.' : ''} {how ? 'The empty log it subtracts was taken at 12.6 V with 30% less friction. ' : ''}Simulated traces, not from a robot.</>}>
    <Circle x={cx} y={cy} r={R} stroke={inPiece ? AMBER : INK} fill="#222" />
    {spin.map((d, i) => <line key={i} x1={cx} y1={cy} x2={+(cx + R * 0.8 * Math.cos(-d * Math.PI / 180)).toFixed(1)} y2={+(cy + R * 0.8 * Math.sin(-d * Math.PI / 180)).toFixed(1)} stroke={DIM} strokeWidth={2.5} strokeLinecap="round" />)}
    {px < w - 16 && px > 16 && <Circle x={+px.toFixed(1)} y={cy + 18} r={15} stroke={GREEN} fill="#1f2b25" />}
    <path d={`M12 ${cy + 34}H${w - 12}`} stroke="#4a4a4a" strokeWidth={1.6} />
    <Label x={14} y={28} anchor="start" size={17} color={said ? GREEN : SOFT}>{said ? (phone ? 'detected' : 'the code says: something is in') : phone ? 'watching' : 'the code says: nothing yet'}</Label>
    <Axes a={a} xs={[0, 0.4, 0.8, 1.2, 1.6]} ys={sum ? [0, 0.1, 0.2, 0.3, 0.4, 0.5] : [0, 2, 4, 6, 8]} xl="seconds" yl={sum ? (phone ? 'total (A·s)' : 'running total (amp-seconds)') : how ? (phone ? 'extra amps' : 'amps above the empty log') : 'motor current (A)'} />
    {piece && <rect x={a.X(piece.from / 1000)} width={a.X(piece.to / 1000) - a.X(piece.from / 1000)} y={a.T} height={a.B - a.T} fill={GREEN} opacity={0.09} />}
    <Line p={[[a.L, a.Y(limit)], [a.R, a.Y(limit)]]} stroke={AMBER} dash="7 6" />
    <Curve p={x.slice(0, seen).map((v, i) => [a.X(i * M.EVERY / 1000), a.Y(Math.max(sum ? 0 : -1.5, Math.min(sum ? 0.5 : 8, v)))])} />
    {said && <><Line p={[[a.X(hit * M.EVERY / 1000), a.B], [a.X(hit * M.EVERY / 1000), a.T + 14]]} stroke={GREEN} /><Circle x={a.X(hit * M.EVERY / 1000)} y={a.Y(Math.min(sum ? 0.5 : 8, x[hit]))} r={5} stroke={GREEN} fill={GREEN} /></>}
    {rows.map(([name, v, y], row) => <g key={name}><Label x={a.R} y={y - 34} anchor="end" size={16} color={SOFT}>{name}</Label>
      {hist(v).map((n, i) => { if (!n) return null; const lo = i * top / bins, wrong = row === 0 ? lo < limit - 1e-9 : lo >= limit - 1e-9, h = Math.min(44, n * 3); return <rect key={i} x={H.X(lo) + 1} width={H.X(top / bins) - H.X(0) - 1} y={y - h} height={h} rx={2} fill={wrong ? CORAL : row === 0 ? GREEN : '#6a6a6a'} />; })}
      <path d={`M${H.L} ${y + 0.5}H${H.R}`} stroke="#4a4a4a" /></g>)}
    <Line p={[[H.X(limit), 362], [H.X(limit), 486]]} stroke={AMBER} dash="7 6" />
    {[0, 1, 2, 3, 4, 5].map(i => <text key={i} x={H.X(i * top / 5)} y={500} className="tick" textAnchor="middle">{(i * top / 5).toFixed(sum ? 1 : 0) + (i === 5 ? '+' : '')}</text>)}
    <Label x={(H.L + H.R) / 2} y={522} size={16} color={SOFT}>{sum ? 'highest total each run reached' : phone ? 'highest held level (A)' : 'highest level each run held for that long (A)'}</Label>
  </Figure>;
}
