'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play as Go } from 'lucide-react';
import { Play } from './sketch';

const NONE = {};
/** A figure that runs by itself until the reader touches it.
 *  With sliders: <Auto moves={{ 'Loop time': [8, 95] }}><LoopGap /></Auto> moves them.
 *  Without: <Auto><OpModeLife /></Auto> draws the figure again piece by piece, in the order it was drawn. */
export function Auto({ moves, children }: { moves?: Record<string, [number, number]>; children: ReactNode }) {
  const [on, set] = useState(true), [still, setStill] = useState(false), [clocked, setClocked] = useState(false), box = useRef<HTMLDivElement>(null), run = on && !still && !clocked;
  // A figure with its own clock already plays and has its own button.
  useEffect(() => setClocked(!!box.current?.querySelector('[data-clock]')), []);
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) setStill(true); }, []);
  useEffect(() => {
    const svg = box.current?.querySelector('.fig > svg'); if (moves || !run || !svg || box.current!.querySelector('[data-clock]')) return;
    const parts = [...svg.children], a = parts.map((el, i) => { const from = i / parts.length * 0.55; return el.animate([{ opacity: 0.08 }, { opacity: 0.08, offset: from }, { opacity: 1, offset: from + 0.05 }, { opacity: 1, offset: 0.97 }, { opacity: 0.08 }], { duration: 8000, iterations: Infinity }); });
    const seen = new IntersectionObserver(e => a.forEach(x => e.at(-1)!.isIntersecting ? x.play() : x.pause())); seen.observe(svg);
    return () => { seen.disconnect(); a.forEach(x => x.cancel()); };
  }, [run, !moves]);
  const stop = (e: { target: EventTarget }) => { if (on && (e.target as Element).closest(moves ? 'input, .fig button, .grip' : '.fig')) set(false); };
  return <div className="auto" ref={box} onPointerDownCapture={stop} onKeyDownCapture={stop}><Play.Provider value={run && moves ? moves : NONE}>{children}</Play.Provider>
    {!still && !clocked && <button type="button" className="auto-btn" onClick={() => set(!on)}>{on ? <Pause aria-hidden /> : <Go aria-hidden />}{on ? 'Pause' : 'Play'}</button>}</div>;
}

/** Ask before telling. The reader picks, then sees why. `hints` says what each wrong answer got wrong, in the same order as options:
 *  <Guess ask="…" options={["a", "b"]} answer={1} hints={["That forgets …", ""]}>Because …</Guess> */
export function Guess({ ask, options, answer, hints, children }: { ask: string; options: string[]; answer: number; hints?: string[]; children: ReactNode }) {
  const [tried, set] = useState<number[]>([]), [at, setAt] = useState(-1), done = tried.includes(answer);
  const pick = (i: number) => { setAt(i); if (!tried.includes(i)) set([...tried, i]); };
  return <section className="guess not-prose" aria-label="Guess first"><p>{ask}</p>
    <div role="group" aria-label={ask}>{options.map((o, i) => <button type="button" key={o} aria-pressed={at === i} data-is={i === answer ? (done ? 'right' : undefined) : tried.includes(i) ? 'wrong' : undefined} onClick={() => pick(i)}><i aria-hidden>{'ABCDEF'[i]}</i>{o}</button>)}</div>
    <div aria-live="polite">{done && (at === answer || at < 0) ? <div className="why"><b>{tried[0] === answer ? 'Yes.' : 'That’s it.'}</b> {children}</div>
      : at >= 0 && <div className="why"><b>Not that one.</b> {hints?.[at] || 'Check it against the drawing or the math, then pick again.'}{!done && tried.length >= Math.min(2, options.length - 1) && <button type="button" className="show" onClick={() => { set([...tried, answer]); setAt(-1); }}>Show me</button>}</div>}</div>
  </section>;
}

/** Answer by doing: set the figure's slider, then check. `goal` is in the slider's own units. `low` and `high` say what a setting under or over it does.
 *  <Try ask="Set the loop time so the robot moves under 2 cm between looks." slider="Loop time" goal={[5, 13]} why="…" high="…"><LoopGap /></Try> */
export function Try({ ask, slider, goal, why, low, high, free, children }: { ask: string; slider: string; goal: [number, number]; why: string; low?: string; high?: string; /** Sliders that only play the drawing, so moving them is fine. */ free?: string[]; children: ReactNode }) {
  const [said, say] = useState<'low' | 'high' | 'hit' | { moved: string }>(), box = useRef<HTMLDivElement>(null), start = useRef(new Map<string, string>());
  const sliders = () => [...box.current!.querySelectorAll('label.slide')].map(l => ({ name: l.firstElementChild?.textContent ?? '', value: l.querySelector('input')?.value ?? '' }));
  useEffect(() => { start.current = new Map(sliders().map(l => [l.name, l.value])); }, []);
  // The goal is only right with the other sliders where they started.
  const check = () => { const all = sliders(), l = all.find(l => l.name === slider), moved = all.find(l => l.name !== slider && !free?.includes(l.name) && start.current.has(l.name) && start.current.get(l.name) !== l.value), v = Number(l?.value); if (moved) say({ moved: moved.name }); else if (l) say(v < goal[0] ? 'low' : v > goal[1] ? 'high' : 'hit'); };
  return <div className="try" ref={box} data-hit={said === 'hit' || undefined} onInput={() => say(undefined)}><section className="guess not-prose" aria-label="Try it on the drawing"><p>{ask}</p>
    <button type="button" className="check" onClick={check}>Check</button>
    <div aria-live="polite">{said && <div className="why">{typeof said === 'object' ? <><b>You also moved {said.moved}.</b> Put it back where it started, then use only {slider}.</> : said === 'hit' ? <><b>That’s it.</b> {why}</> : said === 'low' ? <><b>Not yet, go higher.</b> {low}</> : <><b>Not yet, go lower.</b> {high}</>}</div>}</div></section>
    <Play.Provider value={NONE}>{children}</Play.Provider></div>;
}
