'use client';
import { useMemo, type RefObject } from 'react';
import { squareRun } from '@/lib/drive-math';
import { Circle, Curve, Figure, Label, Line, PlayPause, Slide, useClock, useWidth, INK, REAL, TARGET, GOOD, WRONG } from './sketch';

/** A figure's own clock, with Play and a Time slider. It waits at `rest` with reduced motion. */
export const useRun = (ref: RefObject<Element | null>, seconds: number, rest = 0) => {
  const clock = useClock(ref, seconds, rest);
  return { t: clock.t, controls: <><PlayPause clock={clock} /><Slide name="Time" value={clock.t} set={clock.set} min={0} max={seconds} step={0.1} unit=" s" digits={1} /></> };
};

// ---- driving ----
/** Two errors that cancel one way round a square and add up the other way. */
export function BothWays() {
  const { ref, w, phone } = useWidth(), clock = useClock(ref, 7, 5.5), e = 4 * Math.PI / 180;
  const runs = useMemo(() => [squareRun(2000, 1, -e, e), squareRun(2000, -1, -e, e)], [e]);
  const col = w / 2, k = (col - (phone ? 34 : 120)) / 2500, h = 2900 * k + 96, part = Math.min(1, clock.t / 5);
  return <Figure svg={ref} w={w} h={h} label="The same robot drives a square counterclockwise and clockwise. Counterclockwise it ends where it started. Clockwise it ends far away"
    controls={<><PlayPause clock={clock} /><Slide name="Time" value={clock.t} set={clock.set} min={0} max={7} step={0.1} unit=" s" digits={1} /></>}
    note={<>Both runs have the same two errors, drawn at 4° each so you can see them. One way they cancel. The other way the miss is <b>840 mm</b> on a 2 m square.</>}>
    {runs.map((run, i) => {
      // Counterclockwise goes up and left of the start, clockwise down and left of it: each square sits in the middle of its half.
      const x0 = col * i + col / 2 - 1000 * k, y0 = i ? 72 : 72 + 2450 * k, to = (p: number[]): [number, number] => [x0 + p[0] * k, y0 - p[1] * k];
      const s = 2000 * (i ? -1 : 1), shown = run.slice(0, Math.max(2, Math.round(part * run.length))), at = shown.at(-1)!, [x, y] = to(at), done = part === 1, c = done ? (i ? WRONG : GOOD) : REAL;
      return <g key={i}>
        <Line p={[[0, 0], [2000, 0], [2000, s], [0, s], [0, 0]].map(to)} stroke={TARGET} dash="6 7" width={1.4} rough={0.4} />
        <Curve p={shown.map(to)} color={REAL} />
        <Circle x={x0} y={y0} r={7} stroke={INK} />
        <g transform={`translate(${x} ${y}) rotate(${-at[2] * 180 / Math.PI})`}><circle r={8} fill={c} /><path d="M0 0H15" stroke={c} strokeWidth={3} /></g>
        {done && i === 1 && <Line p={[[x0, y0], [x, y]]} stroke={WRONG} width={2.4} />}
        <Label x={col * i + col / 2} y={26} size={phone ? 15 : 18}>{i ? 'clockwise' : 'counterclockwise'}</Label>
        {done && <Label x={col * i + col / 2} y={h - 14} color={c} size={17}>{i ? 'misses' : 'back home'}</Label>}
      </g>;
    })}
  </Figure>;
}
