'use client';
import { useState, type ReactNode } from 'react';
import { Arrow, Box, Circle, Label, Line, Path, AMBER, GREEN } from './sketch';
import { Wired } from './wires';

const g = { stroke: '#d6d6d6', width: 2.2, rough: 0.7, fill: '#242424' }, o = { ...g, fill: undefined };
/** Where each note is pinned, on the 460 by 600 drawing. */
const PINS = { measure: [246, 60], spring: [186, 150], gears: [163, 478], hold: [330, 286] } as const;
type Pin = keyof typeof PINS;
/** The falling lift page's own sections, pinned to the part they talk about. `heading` is the section's own, so links to it still land. */
export function LiftNotes({ notes }: { notes: Record<Pin, { heading: ReactNode; name: string; body: ReactNode }> }) {
  const [on, set] = useState<Pin>('measure'), keys = Object.keys(PINS) as Pin[];
  const note = (k: Pin) => <section key={k} id={`note-${k}`} data-on={on === k || undefined} onPointerEnter={() => set(k)} onFocus={() => set(k)}>{notes[k].heading}{notes[k].body}</section>;
  return <Wired className="pinned" pairs={keys.map(k => [`note-${k}`, `pin-${k}`, on === k])}><div className="side">{note('measure')}{note('gears')}</div>
    <div className="machine"><svg viewBox="0 0 460 600" role="img" aria-label="A lift: a motor and gearbox turn a spool, a string runs from the spool over a pulley to the load, and a spring helps pull the load up">
      <Line p={[[30, 566], [430, 566]]} stroke="#4a4a4a" /><Line p={[[214, 566], [214, 60]]} {...o} width={3} /><Line p={[[278, 566], [278, 60]]} {...o} width={3} /><Line p={[[176, 58], [288, 58]]} {...o} width={4} />
      <Circle x={308} y={66} r={13} {...g} /><Line p={[[288, 62], [308, 66]]} {...o} /><Path d="M321 68L321 212" {...o} width={1.6} /><Path d="M296 72C284 200 288 380 284 480" {...o} width={1.6} />
      <Box x={196} y={212} w={160} h={74} {...g} /><Label x={276} y={256} size={20}>m</Label>
      <Path d="M186 62L176 80L198 92L176 104L198 116L176 128L198 140L176 152L198 164L176 176L198 188L202 212" stroke={GREEN} width={2} /><Arrow a={[158, 236]} b={[158, 168]} stroke={GREEN} width={3} /><Label x={134} y={206} color={GREEN} size={20}>Fₛ</Label>
      <Arrow a={[384, 226]} b={[384, 300]} stroke={AMBER} width={3} /><Label x={412} y={272} color={AMBER} size={20}>m g</Label>
      <Box x={52} y={470} w={78} h={62} {...g} /><Label x={91} y={507} size={20}>τ</Label><Box x={132} y={478} w={62} h={46} {...g} /><Label x={163} y={508} size={20}>G</Label><Line p={[[194, 501], [250, 501]]} {...o} width={4} />
      <Circle x={262} y={501} r={24} {...g} /><Line p={[[262, 501], [279, 484]]} stroke={AMBER} /><Label x={296} y={524} color={AMBER} size={20}>r</Label>
      <Line p={[[262, 566], [262, 527]]} {...o} />
    </svg>
      {keys.map(k => <a key={k} href={`#note-${k}`} aria-label={notes[k].name} data-on={on === k || undefined} style={{ left: `${PINS[k][0] / 4.6}%`, top: `${PINS[k][1] / 6}%` }} onClick={() => set(k)} onFocus={() => set(k)}><i id={`pin-${k}`} /></a>)}</div>
    <div className="side">{note('spring')}{note('hold')}</div></Wired>;
}
