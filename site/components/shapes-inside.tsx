'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { track } from '@/lib/shapes.mjs';
import { Icon } from './icons';
import { Wires } from './shapes-shell';
import type { Leaf } from './shapes-front';
import { Arrow, Box, Circle, Label, Line, Path, AMBER, GREEN } from './sketch';

export type Parts = Record<'symptom' | 'drawing' | 'math' | 'formula' | 'drives' | 'spring' | 'measure' | 'worked' | 'next' | 'sources', ReactNode> & { heads: ReactNode[]; causes: ReactNode[][] };
type Props = { p: Parts; me: Leaf & { draft: boolean }; near: { to: Leaf[]; from: Leaf[] } };

const Head = ({ me }: { me: Props['me'] }) => <div className="in-head"><Icon name={me.icon} page={me.slug} /><div><h1>{me.title}{me.draft && <span className="draft">Draft</span>}</h1><p>{me.desc}</p></div></div>;
const Text = ({ children }: { children: ReactNode }) => <div className="prose">{children}</div>;
const Foot = ({ p }: { p: Parts }) => <footer className="in-foot"><section><h2>Read next</h2><Text>{p.next}</Text></section><section><h2>Sources</h2><Text>{p.sources}</Text></section></footer>;

/* ---- 1. Pinned to the machine ---- */
const g = { stroke: '#d6d6d6', width: 2.2, rough: 0.7, fill: '#242424' }, o = { ...g, fill: undefined };
/** Where each note is pinned, on the 460 by 600 drawing. */
const PINS = { stage: [246, 60], weight: [330, 250], spring: [186, 150], motor: [91, 470], gears: [163, 478], spool: [262, 477], hold: [330, 286] } as const;
export function RobotPage({ p, me }: Props) {
  const box = useRef<HTMLDivElement>(null), [on, set] = useState('weight');
  const note = (at: keyof typeof PINS, name: string, body: ReactNode, side: 'l' | 'r') => <section id={`n-${at}`} data-side={side} data-on={on === at || undefined} onPointerEnter={() => set(at)} onFocus={() => set(at)}><h2>{name}</h2>{body}</section>;
  const cause = (i: number) => <div className="cause"><p><i>{i + 1}</i><b>{p.causes[i][0]}</b></p><p>{p.causes[i][1]}</p></div>;
  const dots: [keyof typeof PINS, string][] = [['weight', 'The lift'], ['spring', 'Counterbalance'], ['stage', 'Measure it yourself'], ['motor', 'Motor'], ['gears', 'Gearbox'], ['spool', 'String and hub'], ['hold', 'How you know it worked']];
  return <article className="in-robot"><Head me={me} /><div className="pinned" ref={box}>
    <div className="side">{note('stage', 'Measure it yourself', <Text>{p.measure}</Text>, 'l')}{note('spring', 'Counterbalance', <Text>{p.spring}</Text>, 'l')}{note('motor', 'Motor', <>{cause(0)}{cause(1)}</>, 'l')}{note('gears', 'Gearbox', <>{cause(2)}<Text>{p.drives}</Text></>, 'l')}</div>
    <div className="machine"><svg viewBox="0 0 460 600" role="img" aria-label="A lift: a motor and gearbox turn a spool, a string runs from the spool over a pulley to the load, and a spring helps pull the load up">
      <Line p={[[30, 566], [430, 566]]} stroke="#4a4a4a" /><Line p={[[214, 566], [214, 60]]} {...o} width={3} /><Line p={[[278, 566], [278, 60]]} {...o} width={3} /><Line p={[[176, 58], [288, 58]]} {...o} width={4} />
      <Circle x={308} y={66} r={13} {...g} /><Line p={[[288, 62], [308, 66]]} {...o} /><Path d="M321 68L321 212" {...o} width={1.6} /><Path d="M296 72C284 200 288 380 284 480" {...o} width={1.6} />
      <Box x={196} y={212} w={160} h={74} {...g} /><Label x={276} y={256} size={20}>m</Label>
      <Path d="M186 62L176 80L198 92L176 104L198 116L176 128L198 140L176 152L198 164L176 176L198 188L202 212" stroke={GREEN} width={2} /><Arrow a={[158, 236]} b={[158, 168]} stroke={GREEN} width={3} /><Label x={134} y={206} color={GREEN} size={20}>Fₛ</Label>
      <Arrow a={[384, 226]} b={[384, 300]} stroke={AMBER} width={3} /><Label x={412} y={272} color={AMBER} size={20}>m g</Label>
      <Box x={52} y={470} w={78} h={62} {...g} /><Label x={91} y={507} size={20}>τ</Label><Box x={132} y={478} w={62} h={46} {...g} /><Label x={163} y={508} size={20}>G</Label><Line p={[[194, 501], [250, 501]]} {...o} width={4} />
      <Circle x={262} y={501} r={24} {...g} /><Line p={[[262, 501], [279, 484]]} stroke={AMBER} /><Label x={296} y={524} color={AMBER} size={20}>r</Label>
      <Line p={[[262, 566], [262, 527]]} {...o} />
    </svg>{dots.map(([k, name]) => <button type="button" key={k} aria-label={name} aria-pressed={on === k} aria-controls={`n-${k}`} style={{ left: `${PINS[k][0] / 4.6}%`, top: `${PINS[k][1] / 6}%` }} onClick={() => set(k)}><i id={`d-${k}`} /></button>)}</div>
      <div className="only-phone chips" role="group" aria-label="Parts of the lift">{dots.map(([k, name]) => <button type="button" key={k} aria-pressed={on === k} onClick={() => set(k)}>{name}</button>)}</div>
    <div className="side">{note('weight', 'The lift', <Text>{p.symptom}</Text>, 'r')}{note('hold', 'How you know it worked', <Text>{p.worked}</Text>, 'r')}{note('spool', 'String and hub', cause(3), 'r')}</div>
    <Wires box={box} pairs={dots.map(([k]) => ({ a: `n-${k}`, b: `d-${k}`, on: on === k }))} /></div>
    <div className="under"><section><h2>The math</h2><Text>{p.formula}</Text></section><section aria-label="Try it"><Text>{p.drawing}</Text></section></div><Foot p={p} /></article>;
}

/* ---- 2. Round the track ---- */
export function LoopPage({ p, me }: Props) {
  const [at, set] = useState(0), [lap, setLap] = useState(0), box = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), dot = useRef<HTMLElement>(null), was = useRef(0), [[w, h], size] = useState([1120, 640]);
  useLayoutEffect(() => { const f = () => size([box.current!.clientWidth, box.current!.clientHeight]), r = new ResizeObserver(f); f(); r.observe(box.current!); return () => r.disconnect(); }, []);
  const stops: [string, ReactNode][] = [
    ['Likely causes', <><Text>{p.symptom}</Text><ol className="tries">{p.causes.map((c, i) => <li key={i} aria-current={i === lap ? 'step' : undefined}><b>{c[0]}</b><span>{c[1]}</span></li>)}</ol></>],
    ['See it move', <Text>{p.drawing}</Text>], ['The math', <Text>{p.math}</Text>], ['Counterbalance', <Text>{p.spring}</Text>], ['Measure it yourself', <Text>{p.measure}</Text>], ['How you know it worked', <Text>{p.worked}</Text>]];
  const N = stops.length, spot = (i: number) => track(i / N - 1 / 12, w, h);
  const go = (i: number, move = true) => { if (i === N) { setLap(l => (l + 1) % p.causes.length); i = 0; } set(i); if (move) body.current?.focus({ preventScroll: true }); };
  // The dot drives the way the loop runs, so the last stop leads back into the first.
  useEffect(() => {
    const from = was.current, ahead = (at - from + N) % N; was.current = at; const put = (f: number) => { const [x, y] = track(f / N - 1 / 12, w, h); dot.current!.style.translate = `${x}px ${y}px`; };
    if (!ahead || matchMedia('(prefers-reduced-motion: reduce)').matches) return put(at);
    let raf = 0, t0 = 0; const run = (t: number) => { t0 ||= t; const k = Math.min(1, (t - t0) / 520), e = 1 - (1 - k) ** 3; put(from + ahead * e); if (k < 1) raf = requestAnimationFrame(run); }; raf = requestAnimationFrame(run); return () => cancelAnimationFrame(raf);
  }, [at, w, h]);
  const r = h / 2, tick = (i: number) => { const f = (i + 0.5) / N - 1 / 12, [x, y] = track(f, w, h), [x2, y2] = track(f + 0.004, w, h), a = Math.atan2(y2 - y, x2 - x), q = (k: number) => `${x - 13 * Math.cos(a + k)} ${y - 13 * Math.sin(a + k)}`; return <path key={i} d={`M${q(0.5)}L${x} ${y}L${q(-0.5)}`} />; };
  return <article className="in-loop"><Head me={me} /><div className="circuit"><div className="lane" ref={box}><svg aria-hidden width={w} height={h}><rect x={0} y={0} width={w} height={h} rx={Math.min(r, w / 2)} />{stops.map((_, i) => tick(i))}</svg><i className="car" ref={dot as any} aria-hidden />
    <nav aria-label="Steps, in a loop"><ol>{stops.map(([name], i) => { const [x, y] = spot(i); return <li key={name} style={{ left: x, top: y }}><button type="button" aria-current={i === at ? 'step' : undefined} onClick={() => go(i, false)}><i>{i + 1}</i><span>{name}</span></button></li>; })}</ol></nav></div>
    <div className="infield" ref={body} tabIndex={-1}>{stops.map(([name, el], i) => <section key={name} hidden={i !== at} aria-label={name}><h2>{i ? name : p.heads[0]}</h2>{el}</section>)}
      <button type="button" className="btn" onClick={() => go(at + 1)}>{at === N - 1 ? 'Still sinking? Try the next cause' : `Next: ${stops[at + 1][0]}`}</button></div></div><Foot p={p} /></article>;
}

/* ---- 3. Which cause is it ---- */
export function BranchPage({ p, me, near }: Props) {
  const [on, set] = useState(0), box = useRef<HTMLDivElement>(null), link = (slug: string) => near.to.find(l => l.slug === slug)!;
  const go = (slug: string) => { const l = link(slug); return <Link className="go" href={`/library/${slug}/`}><Icon name={l.icon} page={slug} /><b>{l.title}</b><span>{l.desc}</span></Link>; };
  const ways: [string, ReactNode][] = [['See it move', <Text>{p.drawing}</Text>], ['The math', <><Text>{p.math}</Text>{go('gravity')}</>], ['Counterbalance', <><Text>{p.spring}</Text>{go('counterbalance')}{go('current-and-stalls')}</>], ['The page on hubs', go('slipping-hubs')]];
  return <article className="in-branch"><Head me={me} /><div className="fork" ref={box}>
    <section className="root" id="root"><Text>{p.symptom}</Text></section>
    <section className="tests" aria-label={String(p.heads[0])}><p className="hint">{p.heads[0]}</p><ol>{p.causes.map((c, i) => <li key={i} id={`w${i}`} data-on={i === on || undefined}><button type="button" aria-expanded={i === on} aria-controls="way" onClick={() => set(i)}><i>{i + 1}</i>{c[0]}</button><p>{c[1]}</p><div className="only-phone">{i === on && <><h2>{ways[i][0]}</h2>{ways[i][1]}</>}</div></li>)}</ol></section>
    <section className="way" id="way" aria-live="polite">{ways.map(([name, el], i) => <div key={name} hidden={i !== on}><h2>{name}</h2>{el}</div>)}</section>
    <Wires box={box} pairs={[...p.causes.map((_, i) => ({ a: 'root', b: `w${i}`, on: i === on })), { a: `w${on}`, b: 'way', on: true }]} /></div>
    <div className="join"><section><h2>Measure it yourself</h2><Text>{p.measure}</Text></section><section><h2>How you know it worked</h2><Text>{p.worked}</Text></section></div><Foot p={p} /></article>;
}

/* ---- 4. A page and what it touches ---- */
/** The same web, small enough for a phone. Tap a name to read it. */
const MINI: Record<string, [number, number, string]> = { causes: [21, 12, 'Likely causes'], drawing: [79, 12, 'See it move'], math: [50, 38, 'The math'], measure: [25, 63, 'Measure it yourself'], spring: [79, 63, 'Counterbalance'], worked: [32, 88, 'How you know it worked'] };
export function MapPage({ p, me, near }: Props) {
  const box = useRef<HTMLDivElement>(null), [on, set] = useState('causes');
  const ties: [string, string][] = [['causes', 'math'], ['drawing', 'math'], ['spring', 'math'], ['measure', 'math'], ['worked', 'measure'], ['causes', 'x-slipping-hubs'], ['spring', 'x-counterbalance'], ['math', 'x-gravity'], ['worked', 'x-current-and-stalls'], ...near.from.filter(l => l.slug !== 'counterbalance').map((l): [string, string] => ['causes', `x-${l.slug}`])];
  const node = (k: string, name: ReactNode, body: ReactNode) => <section id={`m-${k}`} className={`m-${k}`} data-on={on === k || undefined} onPointerEnter={() => set(k)} onFocus={() => set(k)}><h2>{name}</h2>{body}</section>;
  const out = [...near.to, ...near.from.filter(l => !near.to.some(t => t.slug === l.slug))];
  return <article className="in-map"><Head me={me} /><nav className="only-phone mini" aria-label="Parts of this page"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{ties.slice(0, 5).map(([a, b]) => <line key={a} x1={MINI[a][0]} y1={MINI[a][1]} x2={MINI[b][0]} y2={MINI[b][1]} data-on={a === on || b === on || undefined} />)}</svg>{Object.entries(MINI).map(([k, [x, y, name]]) => <button type="button" key={k} aria-pressed={on === k} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => set(k)}>{name}</button>)}</nav>
    <div className="web" ref={box}>
    {node('causes', p.heads[0], <><Text>{p.symptom}</Text><ol className="tries">{p.causes.map((c, i) => <li key={i}><b>{c[0]}</b><span>{c[1]}</span></li>)}</ol></>)}
    {node('drawing', 'See it move', <Text>{p.drawing}</Text>)}{node('math', 'The math', <Text>{p.math}</Text>)}{node('spring', 'Counterbalance', <Text>{p.spring}</Text>)}{node('measure', 'Measure it yourself', <Text>{p.measure}</Text>)}{node('worked', 'How you know it worked', <Text>{p.worked}</Text>)}
    {out.map(l => <Link key={l.slug} id={`m-x-${l.slug}`} className={`out o-${l.slug}`} href={`/library/${l.slug}/`} title={l.desc}><Icon name={l.icon} page={l.slug} />{l.short}</Link>)}
    <Wires box={box} way="near" pairs={ties.map(([a, b]) => ({ a: `m-${a}`, b: `m-${b}`, on: a === on || b === on }))} /></div><Foot p={p} /></article>;
}
