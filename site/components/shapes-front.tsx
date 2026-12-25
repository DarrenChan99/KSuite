'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PROBLEMS } from '@/lib/problems.mjs';
import { KINDS, PARTS, ROBOT_LOOP, SHOWN, YOUR_LOOP, type Spot } from '@/lib/shapes.mjs';
import { Icon, type IconName } from './icons';
import { PageLink, Wires, to } from './shapes-shell';
import { Box, Circle, Line, Path } from './sketch';

export type Leaf = { slug: string; short: string; title: string; desc: string; icon: IconName };
export type Topic = { key: string; name: string; groups: { name: string; pages: string[] }[] };
type Leaves = { leaf: Record<string, Leaf> };

/* ---- 1. The robot ---- */
const s = { stroke: 'currentColor', width: 2.2, rough: 0.7, fill: '#1f1f1f' }, n = { ...s, fill: undefined };
const gear = (x: number, y: number, r: number, teeth: number) => <><Circle x={x} y={y} r={r} {...s} />{Array.from({ length: teeth }, (_, i) => { const a = i / teeth * 2 * Math.PI, c = (v: number) => Math.round(v * 10) / 10; return <Line key={i} p={[[c(x + r * Math.cos(a)), c(y + r * Math.sin(a))], [c(x + (r + 5) * Math.cos(a)), c(y + (r + 5) * Math.sin(a))]]} {...n} width={3} />; })}<Circle x={x} y={y} r={3} {...n} /></>;
const wheel = (x: number) => <><Circle x={x} y={458} r={41} {...s} /><Circle x={x} y={458} r={8} {...n} />{[-1, 0, 1].map(k => <Line key={k} p={[[x - 14 + k * 20, 436 + Math.abs(k) * 8], [x + 10 + k * 20, 482 - Math.abs(k) * 8]]} {...n} />)}</>;
/** Side view of a made-up robot. Later parts are drawn in front. */
const ART: Record<string, ReactNode> = {
  path: <><Path d="M590 522C650 508 672 530 730 512" {...n} dash="9 8" /><Line p={[[730, 512], [730, 474], [752, 483], [731, 493]]} {...n} /></>,
  you: <Path d="M52 452H98C116 452 122 500 111 505C100 509 96 489 87 489H63C54 489 50 509 39 505C28 500 34 452 52 452Z" {...s} />,
  lift: <><Line p={[[518, 400], [518, 118]]} {...n} width={3} /><Line p={[[550, 400], [550, 118]]} {...n} width={3} /><Line p={[[526, 330], [526, 66], [542, 66], [542, 330]]} {...n} /><Box x={508} y={196} w={52} h={44} {...s} /><Line p={[[534, 196], [534, 72]]} {...n} dash="3 6" /></>,
  arm: <><Line p={[[562, 218], [634, 176]]} {...n} width={5} /><Circle x={562} y={218} r={8} {...s} /><Path d="M634 176L664 172L672 184M634 176L650 200L664 198" {...n} /></>,
  shooter: <><Line p={[[178, 400], [190, 296]]} {...n} /><Line p={[[232, 400], [220, 296]]} {...n} /><Box x={148} y={284} w={114} h={14} {...s} /><Circle x={208} y={250} r={29} {...s} /><Circle x={208} y={250} r={5} {...n} /><Path d="M158 280C146 236 166 208 200 206" {...n} /><Path d="M150 226C120 176 92 146 56 128" {...n} dash="6 9" /><Circle x={42} y={122} r={13} {...s} /></>,
  camera: <><Line p={[[402, 400], [402, 262]]} {...n} /><Box x={378} y={228} w={48} h={32} {...s} /><Circle x={402} y={244} r={9} {...s} /></>,
  hub: <><Box x={288} y={332} w={96} h={56} {...s} />{[304, 320, 336].map(x => <Line key={x} p={[[x, 342], [x, 352]]} {...n} />)}<Circle x={364} y={368} r={5} {...n} /></>,
  battery: <><Box x={176} y={350} w={82} h={42} {...s} /><Line p={[[190, 364], [204, 364]]} {...n} /><Line p={[[197, 357], [197, 371]]} {...n} /><Line p={[[230, 364], [244, 364]]} {...n} /><Path d="M258 360C270 340 274 376 288 360" {...n} /><Path d="M384 372C400 388 414 356 428 372" {...n} /></>,
  frame: <Box x={166} y={400} w={428} h={34} {...s} />,
  motor: <>{gear(452, 372, 19, 9)}{gear(488, 384, 9, 6)}</>,
  intake: <><Line p={[[594, 414], [642, 442]]} {...n} width={3} /><Circle x={650} y={450} r={22} {...s} /><Line p={[[636, 436], [664, 464]]} {...n} /><Line p={[[664, 436], [636, 464]]} {...n} /><Circle x={700} y={486} r={13} {...s} /></>,
  pods: <><Line p={[[375, 434], [375, 474]]} {...n} /><Circle x={375} y={486} r={13} {...s} /></>,
  wheels: <>{wheel(230)}{wheel(520)}</>,
};
/** Name the part, get its pages. The robot is the menu. */
export function RobotFront({ leaf }: Leaves) {
  const [on, set] = useState('lift'), part = PARTS.find(p => p.key === on)!, box = useRef<HTMLDivElement>(null);
  return <div className="sh-robot" ref={box}><h1 className="sr-only">K Library, by part of the robot</h1>
    <div className="bot"><svg viewBox="0 0 760 570" aria-hidden><g color="#4a4a4a"><Line p={[[16, 501], [746, 501]]} {...n} /></g>
      {Object.entries(ART).map(([k, art]) => <g key={k} data-part={k} data-on={k === on || undefined} onClick={() => set(k)}>{art}</g>)}</svg>
      <div className="names" role="group" aria-label="Parts of the robot">{PARTS.map(p => <button type="button" id={`part-${p.key}`} key={p.key} aria-pressed={p.key === on} aria-controls="part-pages" onClick={() => set(p.key)} style={{ left: `${p.at[0] / 7.6}%`, top: `${p.at[1] / 5.7}%` }}>{p.name}</button>)}</div></div>
    <section id="part-pages" aria-live="polite" aria-label={part.name}><h2 id="part-head">{part.name}</h2><ul key={on} data-many={part.pages.length > 11 || undefined}>{part.pages.map(k => <li key={k}><PageLink shape="robot" leaf={leaf[k]} /></li>)}</ul></section>
    <Wires box={box} pairs={[{ a: `part-${on}`, b: 'part-head', on: true }]} /></div>;
}

/* ---- 2. The loops ---- */
/** A phone shows one stop at a time, starting where the example page is. */
const N0 = (stops: { pages: string[] }[]) => Math.max(0, stops.findIndex(st => st.pages.includes(SHOWN)));
/** One loop, with the pages beside the stop they belong to. The dot goes round once, to say which way it runs. */
function Ring({ stops, leaf, name, often, size }: Leaves & { stops: typeof ROBOT_LOOP; name: string; often: string; size: number }) {
  const [on, set] = useState(N0(stops)), N = stops.length, half = N / 2, r = size / 2 - 16, c = size / 2, at = (i: number): [number, number] => { const a = (N === 6 ? [-52, 0, 52, 128, 180, 232] : [-32, 32, 148, 212])[i] * Math.PI / 180; return [Math.round(c + r * Math.cos(a)), Math.round(c + r * Math.sin(a))]; };
  const tip = (deg: number) => { const a = deg * Math.PI / 180, x = c + r * Math.cos(a), y = c + r * Math.sin(a), q = (k: number): [number, number] => [Math.round(x - 14 * Math.cos(a + Math.PI / 2 + k)), Math.round(y - 14 * Math.sin(a + Math.PI / 2 + k))]; return <Line key={deg} p={[q(0.5), [Math.round(x), Math.round(y)], q(-0.5)]} stroke="#8a8a8a" />; };
  return <section className="orbit" data-n={N} aria-label={name}><div className="wheel"><svg viewBox={`0 0 ${size} ${size}`} aria-hidden><Circle x={c} y={c} r={r} stroke="#6a6a6a" width={2} rough={0.35} />{(N === 6 ? [-90, 26, 154] : [-90, 90]).map(tip)}
      {stops.map((_, i) => { const [x, y] = at(i); return <Circle key={i} x={x} y={y} r={15} fill="#191919" stroke="#d6d6d6" />; })}{stops.map((_, i) => { const [x, y] = at(i); return <text key={i} x={x} y={y + 5} textAnchor="middle" fontSize="15" fill="#d6d6d6" fontFamily="Excalifont, cursive">{i + 1}</text>; })}
      <g className="lap" style={{ transformOrigin: `${c}px ${c}px` }}><circle cx={c} cy={16} r={5} fill="#f5b83d" /></g></svg><p><b>{name}</b>{often}</p>{stops.map((st, i) => { const [x, y] = at(i); return <button type="button" key={st.name} aria-label={st.name} aria-pressed={i === on} style={{ left: `${x / size * 100}%`, top: `${y / size * 100}%` }} onClick={() => set(i)}>{i + 1}</button>; })}</div>
    <ol>{stops.map((st, i) => <li key={st.name} data-on={i === on || undefined} style={{ gridColumn: i < half ? 3 : 1, gridRow: i < half ? i + 1 : N - i }} data-left={i >= half || undefined}><h2><i aria-hidden>{i + 1}</i>{st.name}</h2><ul>{st.pages.map(k => <li key={k}><PageLink shape="loop" leaf={leaf[k]} icon={false} /></li>)}</ul></li>)}</ol></section>;
}
export function LoopFront({ leaf }: Leaves) {
  return <div className="sh-loop"><h1 className="sr-only">K Library, by its place in the loop</h1>
    <Ring stops={ROBOT_LOOP} leaf={leaf} name="The robot's loop" often="many times a second" size={420} /><Ring stops={YOUR_LOOP} leaf={leaf} name="Your loop" often="once a run" size={250} /></div>;
}

/* ---- 3. The branches ---- */
type Twig = { name: string; kids: Twig[] } | { name: string; test?: string; page: string };
export function BranchFront({ leaf, topics }: Leaves & { topics: Topic[] }) {
  const wrong: Twig[] = KINDS.map(k => ({ name: k.name, kids: k.says.map(w => PROBLEMS.find(p => p.say.startsWith(w))!).map(p => ({ name: p.say, kids: p.causes.flatMap(([name, test, page]) => page && leaf[page] ? [{ name, test, page }] : []) })) }));
  const learn: Twig[] = topics.map(t => ({ name: t.name, kids: t.groups.length === 1 && !t.groups[0].name ? t.groups[0].pages.map(p => ({ name: leaf[p].short, page: p })) : t.groups.map(g => ({ name: g.name, kids: g.pages.map(p => ({ name: leaf[p].short, page: p })) })) }));
  const all = [...wrong, ...learn], [a, setA] = useState(0), [b, setB] = useState(0), box = useRef<HTMLDivElement>(null), limb = all[a] as { name: string; kids: Twig[] }, bough = limb.kids[b], ends = bough && 'kids' in bough ? bough.kids : [];
  const pick = (i: number) => { setA(i); setB(0); };
  const end = (t: Twig, i: number, id: string) => 'page' in t && <li key={i} id={id}><Link href={to('branches', t.page)} data-shown={t.page === SHOWN || undefined} title={leaf[t.page].title}>{t.test ? <><b>{t.name}</b><span>{t.test}</span><em><Icon name={leaf[t.page].icon} page={t.page} />{leaf[t.page].short}</em></> : <em><Icon name={leaf[t.page].icon} page={t.page} />{t.name}</em>}</Link></li>;
  const trunk = (name: string, from: number, list: Twig[]) => <><h2>{name}</h2><ul>{list.map((t, i) => <li key={t.name}><button type="button" id={`a${from + i}`} aria-expanded={a === from + i} onClick={() => pick(from + i)}>{t.name}</button>{a === from + i && <div className="only-phone">{second('p')}</div>}</li>)}</ul></>;
  const third = (id: string) => <ul className="ends">{ends.map((t, i) => end(t, i, `${id}c${i}`))}</ul>;
  const second = (id: string) => <ul>{limb.kids.map((t, i) => 'kids' in t ? <li key={t.name}><button type="button" id={`${id}b${i}`} aria-expanded={b === i} onClick={() => setB(i)}>{t.name}</button>{id === 'p' && b === i && third('p')}</li> : end(t, i, `${id}b${i}`))}</ul>;
  return <div className="sh-tree" ref={box}><h1 className="sr-only">K Library, by what is wrong or what you want to learn</h1>
    <div className="trunk">{trunk('Something is wrong', 0, wrong)}{trunk('I want to learn', wrong.length, learn)}</div>
    <section className="bough" aria-label={limb.name} aria-live="polite">{second('')}</section><section className="leaves" aria-label={bough?.name} aria-live="polite">{third('')}</section>
    <Wires box={box} pairs={[...limb.kids.map((_, i) => ({ a: `a${a}`, b: `b${i}`, on: i === b })), ...ends.map((_, i) => ({ a: `b${b}`, b: `c${i}`, on: true }))]} /></div>;
}

/* ---- 4. The map ---- */
type Sheet = { W: number; H: number; at: Spot[] };
/** Pages sit near the pages they link to. Point at one to see what it touches. Arrow keys walk to the nearest page that way. */
export function MapFront({ leaf, pairs, topics, wide, tall }: Leaves & { pairs: [string, string][]; topics: { key: string; name: string; pages: string[] }[]; wide: Sheet; tall: Sheet }) {
  const [on, set] = useState(SHOWN), [small, setSmall] = useState(false), go = useRouter(), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const m = matchMedia('(max-width: 900px)'), f = () => setSmall(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const { W, H, at } = small ? tall : wide, spot = Object.fromEntries(at.map(a => [a.id, a])), out = pairs.filter(p => p[0] === on).map(p => p[1]), back = pairs.filter(p => p[1] === on).map(p => p[0]), near = new Set([on, ...out, ...back]);
  const keys = (e: KeyboardEvent) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); const me = spot[on];
    const next = at.filter(a => !a.head && a.id !== on).map(a => { const x = a.x - me.x, y = a.y - me.y, along = x * d[0] + y * d[1], off = Math.abs(x * d[1] + y * d[0]); return { a, far: along <= 4 || off > along * 2.5 ? Infinity : along + off * 2 }; }).sort((p, q) => p.far - q.far)[0];
    if (next.far < Infinity) { set(next.a.id); box.current?.querySelector<HTMLElement>(`[data-id="${next.a.id}"]`)?.focus(); }
  };
  // A finger has no hover: the first tap shows what a page touches, the second opens it.
  const was = useRef(on), tap = (e: React.MouseEvent, id: string) => { if ((e.nativeEvent as unknown as PointerEvent).pointerType === 'touch' && id !== was.current) { e.preventDefault(); set(id); } };
  const names = (l: string[]) => l.map((k, i) => <span key={k}>{i > 0 && ', '}<Link href={to('map', k)}>{leaf[k].short}</Link></span>);
  return <div className="sh-map"><h1 className="sr-only">K Library, by how the pages connect</h1>
    <div className="scroll"><div className="sheet" ref={box} style={{ width: W, height: H }} onKeyDown={keys}><svg viewBox={`0 0 ${W} ${H}`} aria-hidden>{pairs.map(([a, b]) => { const p = spot[a], q = spot[b], hot = a === on || b === on; return p && q && <path key={a + b} data-on={hot || undefined} d={`M${p.x} ${p.y}Q${(p.x + q.x) / 2 + (q.y - p.y) * 0.1} ${(p.y + q.y) / 2 - (q.x - p.x) * 0.1} ${q.x} ${q.y}`} />; })}</svg>
      {topics.map(t => { const h = spot[`t:${t.key}`]; return <section key={t.key} aria-label={t.name}><h2 style={{ left: h.x, top: h.y }}>{t.name}</h2><ul>{t.pages.map(k => { const p = spot[k]; return <li key={k} style={{ left: p.x, top: p.y }}><Link href={to('map', k)} data-id={k} tabIndex={k === on ? 0 : -1} data-on={k === on || undefined} data-near={near.has(k) || undefined} data-shown={k === SHOWN || undefined} onPointerEnter={e => e.pointerType === 'mouse' && set(k)} onPointerDown={() => { was.current = on; }} onFocus={() => set(k)} onClick={e => tap(e, k)}>{!small && <Icon name={leaf[k].icon} page={k} />}{leaf[k].short}</Link></li>; })}</ul></section>; })}</div></div>
    <aside aria-live="polite"><Icon name={leaf[on].icon} page={on} /><div><button type="button" onClick={() => go.push(to('map', on))}>{leaf[on].title}</button><p>{leaf[on].desc}</p></div><dl>{out.length > 0 && <div><dt>Leads to</dt><dd>{names(out)}</dd></div>}{back.length > 0 && <div><dt>Used by</dt><dd>{names(back)}</dd></div>}</dl></aside></div>;
}
