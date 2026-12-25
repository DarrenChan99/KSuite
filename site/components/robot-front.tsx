'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Search } from 'lucide-react';
import { BESIDE, PARTS } from '@/lib/parts.mjs';
import { Icon, type IconName } from './icons';
import { Mark } from './mark';
import { openOn } from './search';
import { Box, Circle, Line, Path } from './sketch';
import { Wired } from './wires';

export type Leaf = { url: string; short: string; title: string; icon: IconName };

const s = { stroke: 'currentColor', width: 2.2, rough: 0.7, fill: '#1f1f1f' }, n = { ...s, fill: undefined };
const gear = (x: number, y: number, r: number, teeth: number) => <><Circle x={x} y={y} r={r} {...s} />{Array.from({ length: teeth }, (_, i) => { const a = i / teeth * 2 * Math.PI, c = (v: number) => Math.round(v * 10) / 10; return <Line key={i} p={[[c(x + r * Math.cos(a)), c(y + r * Math.sin(a))], [c(x + (r + 5) * Math.cos(a)), c(y + (r + 5) * Math.sin(a))]]} {...n} width={3} />; })}<Circle x={x} y={y} r={3} {...n} /></>;
const wheel = (x: number) => <><Circle x={x} y={458} r={41} {...s} /><Circle x={x} y={458} r={8} {...n} />{[-1, 0, 1].map(k => <Line key={k} p={[[x - 14 + k * 20, 436 + Math.abs(k) * 8], [x + 10 + k * 20, 482 - Math.abs(k) * 8]]} {...n} />)}</>;
/** Side view of a made-up robot. Later parts are drawn in front. */
const ART: Record<string, ReactNode> = {
  path: <Path d="M560 522C630 508 660 530 726 512" {...n} dash="9 8" />,
  auto: <><Line p={[[730, 512], [730, 474], [752, 483], [731, 493]]} {...n} /></>,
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
const KEEP = 'k-library-part';
/** The library's front page. Pick a part of the robot, or an idea beside it, and get its pages. */
export function RobotFront({ leaves, children }: { leaves: Record<string, Leaf>; children?: ReactNode }) {
  // The public build holds only finished pages. A part with none left can't be picked.
  const full = <T extends { pages: string[] }>(l: T[]) => l.map(p => ({ ...p, pages: p.pages.filter(k => leaves[k]) })).filter(p => p.pages.length), parts = full(PARTS), beside = full(BESIDE), all = [...parts, ...beside];
  const [on, set] = useState(() => (all.find(p => p.key === 'lift') ?? all[0]).key), { setOpenSearch } = useSearchContext();
  const pick = (k: string) => { set(k); try { localStorage.setItem(KEEP, k); } catch {} };
  useEffect(() => { try { const was = localStorage.getItem(KEEP); if (all.some(p => p.key === was)) set(was!); } catch {} }, []);
  const button = (p: { key: string; name: string }, more?: { icon?: IconName; at?: [number, number] }) => <button type="button" id={`part-${p.key}`} key={p.key} aria-pressed={p.key === on} aria-controls="part-pages" onClick={() => pick(p.key)} style={more?.at && { left: `${more.at[0] / 7.6}%`, top: `${more.at[1] / 5.7}%` }}>{more?.icon && <Icon name={more.icon} />}{p.name}</button>;
  return <div className="lib-map not-prose">
    <header><h1><Mark of="library" />K Library</h1><Link href="/">K Suite</Link>
      <button type="button" className="find" onClick={() => { openOn('fix'); setOpenSearch(true); }}><Search aria-hidden />What is going wrong?<kbd>⌘ K</kbd></button></header>
    <Wired className="by-part" pairs={[[`part-${on}`, `head-${on}`, true]]}>
      <div className="scene"><div className="bot"><svg viewBox="0 0 760 570" aria-hidden><g color="#4a4a4a"><Line p={[[16, 501], [746, 501]]} {...n} /></g>
        {Object.entries(ART).map(([k, art]) => { const there = parts.some(p => p.key === k); return <g key={k} data-part={there || undefined} data-on={k === on || undefined} onClick={there ? () => pick(k) : undefined}>{art}</g>; })}</svg>
        <div className="names" role="group" aria-label="Parts of the robot">{parts.map(p => button(p, { at: p.at }))}</div></div>
        <div className="beside" role="group" aria-label="Beside the robot">{beside.map(p => button(p, { icon: p.icon }))}</div></div>
      <div id="part-pages">{all.map(p => <section key={p.key} data-off={p.key !== on || undefined} aria-labelledby={`head-${p.key}`}><h2 id={`head-${p.key}`}>{p.name}</h2><ul>{p.pages.map(k => <li key={k}><Link href={leaves[k].url} title={leaves[k].title}><Icon name={leaves[k].icon} page={k} />{leaves[k].short}</Link></li>)}</ul></section>)}</div>
      <noscript><style>{'#part-pages section[data-off]{display:block}'}</style></noscript>
    </Wired>{children}
  </div>;
}
