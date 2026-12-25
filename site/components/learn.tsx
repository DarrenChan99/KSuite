'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Play } from './sketch';

/** Wrap a figure and its sliders move by themselves until the reader touches one: <Auto moves={{ 'Loop time': [8, 95] }}><LoopGap /></Auto> */
export function Auto({ moves, children }: { moves: Record<string, [number, number]>; children: ReactNode }) {
  const [on, set] = useState(true), [still, setStill] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setStill(true); set(false); } }, []);
  const stop = (e: { target: EventTarget }) => { if (on && (e.target as Element).closest('input, .fig button, .grip')) set(false); };
  return <div className="auto" ref={box} onPointerDownCapture={stop} onKeyDownCapture={stop}><Play.Provider value={on && !still ? moves : NONE}>{children}</Play.Provider>
    {!still && <button className="auto-btn" onClick={() => set(!on)}>{on ? 'Pause' : 'Play'}</button>}</div>;
}
const NONE = {};

/** Ask before telling. The reader picks, then sees why: <Guess ask="…" options={['a', 'b']} answer={1}>Because …</Guess> */
export function Guess({ ask, options, answer, children }: { ask: string; options: string[]; answer: number; children: ReactNode }) {
  const [at, set] = useState(-1), done = at === answer;
  return <section className="guess not-prose"><p>{ask}</p><div role="group" aria-label={ask}>{options.map((o, i) => <button key={o} aria-pressed={at === i} data-is={at === i ? (done ? 'right' : 'wrong') : done && i === answer ? 'right' : undefined} onClick={() => set(i)}>{o}</button>)}</div>
    <div aria-live="polite">{done ? <div className="why"><b>Yes.</b> {children}</div> : at >= 0 && <div className="why"><b>Not quite.</b> Move the drawing and try again.</div>}</div></section>;
}
