'use client';
import type { ReactNode } from 'react';
import { FlywheelFit, HeadingMiss, PodArc, StepResponse, TagDistance } from './figures';
import { BatterySag, LoopGap, LuckyRuns, PullTogether } from './concepts';
import { Icon, type IconName } from './icons';
import { Play } from './sketch';

type Card = [page: string, icon: IconName, title: string, figure: ReactNode, moves: Record<string, [number, number]>];
/** Real figures from the library, moving their own sliders. Two columns drift past each other. */
const LEFT: Card[] = [
  ['flywheel', 'flywheel', 'Hold a flywheel at speed', <FlywheelFit key="f" />, { kS: [0, 0.176], kV: [0.016, 0.0125] }],
  ['odometry', 'drift', 'Why your position drifts', <PodArc key="f" />, { 'Turn during the step': [5, 105] }],
  ['battery-sag', 'battery', 'Why a tired battery changes your robot', <BatterySag key="f" />, { Battery: [13.6, 8.6] }],
  ['fuse-two-guesses', 'merge', 'Blend odometry with a camera', <PullTogether key="f" />, { 'How far apart': [30, 230], 'Camera spread': [110, 35] }],
], RIGHT: Card[] = [
  ['loop-time', 'clock', 'Why loop time matters', <LoopGap key="f" />, { 'Loop time': [8, 95] }],
  ['pid', 'loop', 'PID, in one picture', <StepResponse key="f" />, { kS: [0, 0.17], kP: [0.005, 0.06] }],
  ['camera', 'camera', 'When to trust the camera', <TagDistance key="f" />, { 'Distance to the tag': [0.6, 3.5] }],
  ['lucky', 'dice', 'Fixed, or just lucky?', <LuckyRuns key="f" />, { 'Clean runs since': [1, 26] }],
  ['odometry', 'drift', 'Why your position drifts', <HeadingMiss key="f" />, { 'Heading error': [0, 9] }],
];

export function Wall({ pages }: { pages: string[] }) {
  const column = (cards: Card[], way: string) => <div className={'col ' + way}>{cards.filter(c => pages.includes('/library/' + c[0])).map(([page, icon, title, figure, moves]) => <div className="leaf" key={page + title + icon + Object.keys(moves)[0]}><p><Icon name={icon} />{title}</p><Play.Provider value={moves}>{figure}</Play.Provider></div>)}</div>;
  return <div className="wall" aria-hidden="true" inert>{column(LEFT, 'rise')}{column(RIGHT, 'fall')}</div>;
}
