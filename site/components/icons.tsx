'use client';
import type { ReactNode } from 'react';
import type names from '@/lib/icons.json';
import { PAGE_ART } from './page-icons';
import { Arrow, Box, Circle, Line, Path } from './sketch';

export type IconName = keyof typeof names;
const s = { stroke: 'currentColor', width: 2.6, rough: 0.6 };
/** Drawn on a 48 by 48 square. To add one, add its name and words to lib/icons.json, then draw it here. */
const ART: Record<IconName, ReactNode> = {
  book: <><Path d="M24 13C19 8 12 8 6 10V38C12 36 19 36 24 41C29 36 36 36 42 38V10C36 8 29 8 24 13Z" {...s} /><Line p={[[24, 14], [24, 40]]} {...s} /></>,
  loop: <><Box x={16} y={7} w={18} h={15} {...s} /><Line p={[[4, 14], [15, 14]]} {...s} /><Path d="M35 14H43V38H9V20" {...s} /><Line p={[[4, 25], [9, 18], [14, 25]]} {...s} /></>,
  flywheel: <><Circle x={24} y={24} r={18} {...s} /><Circle x={24} y={24} r={5} {...s} /><Line p={[[24, 18], [24, 7]]} {...s} /><Line p={[[29, 27], [39, 33]]} {...s} /><Line p={[[19, 27], [9, 33]]} {...s} /></>,
  drift: <><Line p={[[7, 40], [41, 40]]} {...s} dash="4 6" /><Path d="M7 40C18 38 30 30 37 13" {...s} /><Line p={[[28, 17], [38, 10], [42, 22]]} {...s} /></>,
  camera: <><Box x={5} y={14} w={38} h={27} {...s} /><Circle x={24} y={27} r={8} {...s} /><Line p={[[16, 13], [19, 7], [29, 7], [32, 13]]} {...s} /></>,
  sensor: <><Path d="M6 35A19 19 0 1 1 42 35" {...s} /><Line p={[[24, 32], [34, 19]]} {...s} /><Circle x={24} y={33} r={3} {...s} /><Line p={[[6, 41], [42, 41]]} {...s} /></>,
  checks: <><Line p={[[5, 13], [9, 18], [17, 7]]} {...s} /><Line p={[[5, 33], [9, 38], [17, 27]]} {...s} /><Line p={[[24, 14], [43, 14]]} {...s} /><Line p={[[24, 34], [43, 34]]} {...s} /></>,
  clock: <><Circle x={24} y={24} r={18} {...s} /><Line p={[[24, 12], [24, 25], [33, 30]]} {...s} /></>,
  battery: <><Box x={4} y={14} w={35} h={21} {...s} /><Line p={[[43, 20], [43, 29]]} {...s} width={3.4} /><Line p={[[12, 20], [12, 29]]} {...s} width={3.4} /><Line p={[[19, 20], [19, 29]]} {...s} width={3.4} /></>,
  merge: <><Path d="M5 9C20 9 20 24 31 24" {...s} /><Path d="M5 39C20 39 20 24 31 24" {...s} /><Arrow a={[30, 24]} b={[44, 24]} {...s} /></>,
  dice: <><Box x={7} y={7} w={34} h={34} {...s} /><Circle x={16} y={16} r={2.2} {...s} /><Circle x={32} y={32} r={2.2} {...s} /><Circle x={24} y={24} r={2.2} {...s} /></>,
  tag: <><Box x={11} y={11} w={26} h={26} {...s} /><Path d="M4 13V4H13M35 4H44V13M44 35V44H35M13 44H4V35" {...s} /><Box x={19} y={19} w={10} h={10} {...s} /></>,
  repeat: <><Path d="M39 17A17 17 0 1 0 41 28" {...s} /><Line p={[[29, 17], [40, 18], [41, 6]]} {...s} /></>,
  chart: <><Line p={[[6, 6], [6, 41], [43, 41]]} {...s} /><Line p={[[15, 40], [15, 28]]} {...s} width={4} /><Line p={[[26, 40], [26, 20]]} {...s} width={4} /><Line p={[[37, 40], [37, 10]]} {...s} width={4} /></>,
  board: <><Box x={12} y={7} w={24} h={34} {...s} />{[14, 24, 34].map(y => <g key={y}><Line p={[[4, y], [11, y]]} {...s} /><Line p={[[37, y], [44, y]]} {...s} /></g>)}<Circle x={24} y={16} r={2.5} {...s} /></>,
  ruler: <><Box x={4} y={15} w={40} h={18} {...s} />{[12, 20, 28, 36].map((x, i) => <Line key={x} p={[[x, 16], [x, i % 2 ? 26 : 22]]} {...s} />)}</>,
  ramp: <><Line p={[[5, 7], [5, 41], [44, 41]]} {...s} /><Path d="M6 40L17 15H31L42 40" {...s} /></>,
  turret: <><Circle x={20} y={29} r={13} {...s} /><Line p={[[20, 29], [42, 9]]} {...s} width={3.4} /><Circle x={20} y={29} r={2.5} {...s} /></>,
  arm: <><Line p={[[5, 42], [27, 42]]} {...s} /><Line p={[[16, 41], [16, 27], [37, 11]]} {...s} /><Circle x={16} y={26} r={4} {...s} /><Arrow a={[38, 15]} b={[38, 34]} {...s} /></>,
  code: <><Line p={[[16, 12], [5, 24], [16, 36]]} {...s} /><Line p={[[32, 12], [43, 24], [32, 36]]} {...s} /><Line p={[[27, 8], [21, 40]]} {...s} /></>,
  gamepad: <><Path d="M14 14H34C42 14 45 36 40 38C35 40 33 31 29 31H19C15 31 13 40 8 38C3 36 6 14 14 14Z" {...s} /><Line p={[[12, 22], [20, 22]]} {...s} /><Line p={[[16, 18], [16, 26]]} {...s} /><Circle x={33} y={22} r={2.2} {...s} /></>,
  gear: <><Circle x={24} y={24} r={12} {...s} /><Circle x={24} y={24} r={4} {...s} />{[0, 1, 2, 3, 4, 5, 6, 7].map(k => { const c = Math.cos(k * Math.PI / 4), n = Math.sin(k * Math.PI / 4), r = (v: number) => Math.round(v * 10) / 10; return <Line key={k} p={[[r(24 + 13 * c), r(24 + 13 * n)], [r(24 + 19 * c), r(24 + 19 * n)]]} {...s} width={4} />; })}</>,
  bolt: <Path d="M27 4L10 27H22L19 44L38 19H26Z" {...s} />,
  wheel: <><Circle x={24} y={24} r={18} {...s} /><Line p={[[13, 17], [22, 38]]} {...s} /><Line p={[[20, 9], [31, 36]]} {...s} /><Line p={[[29, 9], [37, 28]]} {...s} /></>,
  switch: <><Line p={[[4, 34], [14, 34]]} {...s} /><Line p={[[34, 34], [44, 34]]} {...s} /><Circle x={16} y={34} r={2.6} {...s} /><Circle x={32} y={34} r={2.6} {...s} /><Line p={[[17, 32], [33, 15]]} {...s} width={3.4} /></>,
  axes: <><Arrow a={[10, 38]} b={[10, 7]} {...s} /><Arrow a={[10, 38]} b={[42, 38]} {...s} /><Path d="M10 22C19 22 26 29 26 38" {...s} /></>,
  compass: <><Circle x={24} y={24} r={18} {...s} /><Path d="M33 14L27 27L15 34L21 21Z" {...s} /></>,
  route: <><Circle x={9} y={38} r={4} {...s} /><Path d="M13 38C32 38 14 13 33 10" {...s} /><Line p={[[34, 3], [44, 10], [34, 17], [34, 3]]} {...s} /></>,
  brake: <><Path d="M6 40V28C6 14 18 9 33 9" {...s} /><Line p={[[24, 3], [34, 9], [25, 17]]} {...s} /><Line p={[[22, 40], [42, 40]]} {...s} width={3.4} /><Line p={[[22, 32], [36, 32]]} {...s} width={3.4} /><Line p={[[22, 24], [30, 24]]} {...s} width={3.4} /></>,
  ball: <><Path d="M6 40C10 18 22 10 31 14" {...s} dash="5 6" /><Circle x={37} y={18} r={6} {...s} /><Line p={[[27, 41], [44, 41]]} {...s} /></>,
  block: <><Path d="M24 5L41 14V33L24 43L7 33V14Z" {...s} /><Line p={[[7, 14], [24, 23], [41, 14]]} {...s} /><Line p={[[24, 23], [24, 42]]} {...s} /></>,
  shield: <><Path d="M24 5L40 11V24C40 34 32 40 24 44C16 40 8 34 8 24V11Z" {...s} /><Line p={[[16, 24], [22, 30], [32, 18]]} {...s} /></>,
  wave: <><Path d="M4 25L8 16L12 31L16 13L20 34L24 20" {...s} /><Path d="M24 24C29 14 33 14 36 24C38 31 41 31 44 26" {...s} /></>,
  notes: <><Box x={9} y={6} w={30} h={37} {...s} /><Line p={[[16, 17], [32, 17]]} {...s} /><Line p={[[16, 25], [32, 25]]} {...s} /><Line p={[[16, 33], [26, 33]]} {...s} /></>,
  steps: <><Circle x={24} y={9} r={5} {...s} /><Circle x={9} y={36} r={5} {...s} /><Circle x={39} y={36} r={5} {...s} /><Arrow a={[28, 14]} b={[36, 29]} {...s} /><Arrow a={[33, 37]} b={[16, 37]} {...s} /><Arrow a={[12, 30]} b={[20, 15]} {...s} /></>,
  page: <><Path d="M10 5H29L39 15V43H10Z" {...s} /><Line p={[[17, 23], [32, 23]]} {...s} /><Line p={[[17, 32], [28, 32]]} {...s} /></>,
};
/** `page` is a page's file name: its own drawing wins over the shared one. */
export const Icon = ({ name, page }: { name: IconName; page?: string }) => <svg className="k-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">{(page && PAGE_ART[page]) || ART[name]}</svg>;
