'use client';
import type { ReactNode } from 'react';
import { AMBER, BLUE, Box, CORAL, Circle, GREEN, Line, Path } from './sketch';

/** One drawing for each library page, on the same 48 by 48 square as components/icons.tsx. Names are in lib/nav.json.
 *  At most one accent colour in each: amber = watch this, blue = measured, coral = wrong, green = good. */
type Pt = [number, number];
type S = { c?: string; w?: number; dash?: string };
const s = ({ c = 'currentColor', w = 2.6, dash }: S) => ({ stroke: c, width: w, rough: 0.5, dash });
/** A line through points: "x y x y". */
const L = ({ p, ...o }: { p: string } & S) => { const n = p.split(' ').map(Number); return <Line p={Array.from({ length: n.length / 2 }, (_, i): Pt => [n[2 * i], n[2 * i + 1]])} {...s(o)} />; };
const P = ({ d, ...o }: { d: string } & S) => <Path d={d} {...s(o)} />;
const B = ({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c?: string }) => <Box x={x} y={y} w={w} h={h} {...s({ c })} />;
const C = ({ x, y, r, ...o }: { x: number; y: number; r: number } & S) => <Circle x={x} y={y} r={r} {...s(o)} />;
const D = ({ x, y, r = 2.6, c = 'currentColor' }: { x: number; y: number; r?: number; c?: string }) => <circle cx={x} cy={y} r={r} fill={c} />;

export const PAGE_ART: Record<string, ReactNode> = {
  // Start here
  index: <><P d="M24 13C19 8 12 8 6 10V38C12 36 19 36 24 41C29 36 36 36 42 38V10C36 8 29 8 24 13Z" /><L p="24 14 24 40" /></>,
  'how-a-robot-thinks': <><P d="M40 17A18 18 0 0 0 9 16" /><L p="8 8 8 17 17 17" /><P d="M8 31A18 18 0 0 0 39 32" /><L p="40 40 40 31 31 31" /><B x={16} y={18} w={16} h={13} /><D x={21} y={24} r={2} c={AMBER} /><D x={27} y={24} r={2} c={AMBER} /></>,
  'units-and-signs': <><B x={4} y={28} w={40} h={14} /><L p="12 29 12 35" /><L p="20 29 20 33" /><L p="28 29 28 35" /><L p="36 29 36 33" /><L p="7 14 19 14" c={AMBER} /><L p="13 8 13 20" c={AMBER} /><L p="29 14 41 14" c={AMBER} /></>,
  words: <><B x={6} y={6} w={30} h={36} /><L p="36 11 43 11 43 18 36 18" /><L p="36 22 43 22 43 29 36 29" c={AMBER} /><L p="13 16 29 16" w={3.6} /><L p="13 25 29 25" /><L p="13 33 24 33" /></>,
  // Weight and balance
  'center-of-mass': <><B x={6} y={22} w={36} h={12} /><C x={13} y={38} r={5} /><C x={35} y={38} r={5} /><C x={24} y={14} r={8} c={AMBER} /><L p="16 14 32 14" c={AMBER} /><L p="24 6 24 22" c={AMBER} /><L p="24 24 24 43" c={AMBER} dash="2 5" /></>,
  'tipping-when-braking': <><L p="3 43 45 43" /><P d="M9 24L32 29L29 39L6 34Z" /><C x={31} y={37} r={5} /><C x={8} y={33} r={5} /><L p="24 27 33 8" w={3.4} /><B x={31} y={3} w={12} h={9} c={CORAL} /><P d="M38 18Q44 22 44 30" c={CORAL} /><L p="40 27 44 31 46 25" c={CORAL} /></>,
  'weight-budget': <><P d="M14 18H34L42 42H6Z" /><C x={24} y={11} r={7} /><L p="16 31 32 31" c={AMBER} /></>,
  'wheel-weights': <><B x={13} y={10} w={22} h={28} /><B x={4} y={7} w={7} h={13} /><B x={37} y={7} w={7} h={13} /><B x={4} y={28} w={7} h={13} /><B x={37} y={28} w={7} h={13} c={AMBER} /><D x={28} y={31} r={4.5} c={AMBER} /></>,
  // Torque, grip and gears
  'gear-ratios': <><C x={15} y={30} r={10} />{[0, 1, 2, 3, 4, 5].map(k => <L key={k} p={spoke(15, 30, 10, 14, k / 6)} w={3.4} />)}<D x={15} y={30} /><C x={35} y={16} r={6} c={AMBER} />{[0, 1, 2, 3, 4].map(k => <L key={k} p={spoke(35, 16, 6, 10, k / 5 + 0.04)} c={AMBER} w={3.4} />)}</>,
  traction: <><C x={16} y={24} r={13} /><D x={16} y={24} /><B x={31} y={13} w={13} h={24} /><L p="3 39 45 39" /><L p="28 45 6 45" c={BLUE} w={3} /><L p="11 41 6 45 11 48" c={BLUE} w={3} /></>,
  'slip-or-stall': <><C x={28} y={23} r={13} /><D x={28} y={23} /><L p="6 40 45 40" /><P d="M11 14Q6 23 11 32" c={CORAL} /><P d="M5 17Q2 23 5 29" c={CORAL} /><L p="10 45 16 40" c={CORAL} /><L p="20 45 26 40" c={CORAL} /></>,
  'belts-chains-gears': <><C x={14} y={24} r={10} /><C x={38} y={24} r={5} /><D x={14} y={24} /><D x={38} y={24} /><P d="M13 10L39 15C47 17 47 31 39 33L13 38C-1 37 -1 11 13 10Z" c={AMBER} /></>,
  'skipping-belts': <><L p="3 43 7 43 10 34 16 34 19 43 23 43 26 34 32 34 35 43 39 43 42 34 45 34" /><L p="3 20 7 20 10 27 15 27 18 20 23 20 26 27 31 27 34 20 45 20" c={CORAL} w={3} /><P d="M13 13Q21 2 29 11" c={CORAL} /><L p="23 11 29 11 30 5" c={CORAL} /></>,
  'bearings-and-shafts': <><C x={24} y={24} r={19} /><C x={24} y={24} r={8} />{[0, 1, 2, 3, 4, 5].map(k => <D key={k} x={Math.round(24 + 13.5 * Math.cos(k * Math.PI / 3))} y={Math.round(24 + 13.5 * Math.sin(k * Math.PI / 3))} r={3.4} />)}</>,
  'slipping-hubs': <><C x={24} y={30} r={15} /><P d="M18 25H30C34 30 32 38 24 38S14 30 18 25Z" /><L p="20 4 20 19 24 24 28 19 28 4 20 4" c={AMBER} /><L p="24 4 24 11" c={AMBER} /></>,
  // Structure and materials
  materials: <><P d="M5 6H19V11H14V25H19V30H5V25H10V11H5Z" /><B x={26} y={7} w={18} h={18} /><B x={31} y={12} w={8} h={8} /><C x={14} y={39} r={6} /><L p="26 39 44 39" w={5} /></>,
  'bending-parts': <><L p="6 6 6 42" w={3.6} /><L p="7 17 42 17" dash="3 5" /><P d="M7 17C22 17 33 21 42 31" w={4} /><L p="42 34 42 45" c={CORAL} /><L p="38 41 42 45 46 41" c={CORAL} /></>,
  'printed-parts': <><P d="M17 4H31V10L24 17L17 10Z" /><L p="7 24 25 24" w={4} /><L p="7 31 19 31 23 28" c={CORAL} /><L p="25 33 29 31 41 31" c={CORAL} /><L p="7 39 41 39" w={4} /><L p="4 45 44 45" /></>,
  'loose-bolts': <><B x={5} y={32} w={38} h={11} /><B x={13} y={5} w={22} h={8} /><L p="20 13 20 32" /><L p="28 13 28 32" /><L p="19 20 29 18" /><L p="19 27 29 25" /><P d="M39 6Q46 13 39 20" c={AMBER} /><P d="M9 6Q2 13 9 20" c={AMBER} /></>,
  'cad-habits': <><P d="M16 5L31 11V27L16 33L4 27V11Z" /><L p="4 11 16 17 31 11" /><L p="16 17 16 33" /><L p="40 11 40 28" c={AMBER} /><L p="36 11 44 11" c={AMBER} /><L p="36 28 44 28" c={AMBER} /><L p="6 41 31 41" c={AMBER} /><L p="6 37 6 45" c={AMBER} /><L p="31 37 31 45" c={AMBER} /></>,
  // Lifts, arms and intakes
  lifts: <><L p="5 44 43 44" /><B x={9} y={26} w={9} h={17} /><B x={17} y={15} w={9} h={17} /><B x={25} y={4} w={9} h={17} /><L p="41 32 41 8" c={AMBER} /><L p="37 13 41 8 45 13" c={AMBER} /></>,
  'binding-slides': <><L p="11 4 11 44" w={3.4} /><L p="37 4 37 44" w={3.4} /><P d="M12 26L34 14L37 25L15 37Z" c={CORAL} /><D x={11} y={32} r={3.6} c={CORAL} /><D x={37} y={19} r={3.6} c={CORAL} /></>,
  'falling-lift': <><L p="9 4 9 44" w={3.4} /><L p="4 44 44 44" /><B x={11} y={21} w={24} h={11} /><L p="17 6 17 15" c={CORAL} /><L p="29 6 29 15" c={CORAL} /><L p="23 34 23 42" c={CORAL} /><L p="18 37 23 42 28 37" c={CORAL} /></>,
  arms: <><L p="4 43 24 43" /><L p="10 43 14 33 18 43" /><L p="14 33 37 20" w={3.6} /><B x={34} y={11} w={11} h={11} /><P d="M22 9C13 7 6 12 5 21" c={AMBER} /><L p="17 5 23 9 18 14" c={AMBER} /></>,
  counterbalance: <><L p="10 6 10 43" w={3.4} /><L p="4 43 24 43" /><L p="11 16 43 16" w={3.6} /><D x={10} y={16} r={3.6} /><L p="11 36 15 32 14 40 22 29 21 37 28 25 28 32 33 18" c={GREEN} /></>,
  'bouncing-arm': <><D x={7} y={26} r={4} /><L p="7 26 38 26" w={3.6} /><C x={40} y={26} r={4} /><L p="7 26 36 10" dash="3 5" /><L p="7 26 36 42" dash="3 5" /><P d="M42 8Q48 17 42 19" c={AMBER} /><P d="M42 33Q48 35 42 44" c={AMBER} /></>,
  intakes: <><C x={11} y={14} r={8} /><C x={11} y={36} r={8} /><D x={11} y={14} /><D x={11} y={36} /><C x={30} y={25} r={9} c={AMBER} /><L p="45 25 40 25" /><L p="44 16 40 18" /><L p="44 34 40 32" /></>,
  // Motors, battery and wires
  'motor-curve': <><L p="6 5 6 42 44 42" /><L p="7 12 41 40" c={BLUE} /><P d="M7 41C16 11 31 11 41 41" /></>,
  'current-and-stalls': <><B x={4} y={22} w={23} h={19} /><L p="27 31 37 31" w={4} /><L p="40 20 40 43" w={4.4} /><P d="M8 17C5 13 11 10 8 5" c={CORAL} /><P d="M16 17C13 13 19 10 16 5" c={CORAL} /><P d="M24 17C21 13 27 10 24 5" c={CORAL} /></>,
  servos: <><B x={9} y={23} w={28} h={20} /><L p="3 29 9 29" /><L p="37 29 43 29" /><C x={17} y={21} r={5} /><L p="17 21 34 8" w={4} /><P d="M38 9Q43 14 42 21" c={AMBER} /></>,
  'battery-sag': <><B x={3} y={16} w={26} h={20} /><L p="10 16 10 11" w={3.4} /><L p="22 16 22 11" w={3.4} /><P d="M33 12C39 13 38 36 43 37" c={CORAL} /><L p="37 37 43 37 44 31" c={CORAL} /></>,
  'wiring-and-static': <><B x={3} y={28} w={12} h={14} /><L p="15 32 21 32" /><L p="15 38 21 38" /><B x={32} y={28} w={13} h={14} /><P d="M27 3L18 17H24L21 28L32 13H26Z" c={AMBER} /></>,
  'wire-management': <><P d="M4 38H30C44 38 44 14 30 14H14" w={3.4} /><B x={4} y={8} w={10} h={12} /><L p="13 33 13 43" c={AMBER} w={3.4} /><L p="24 33 24 43" c={AMBER} w={3.4} /></>,
  // Sensors: turning and heading
  encoders: <><C x={21} y={25} r={17} /><D x={21} y={25} r={3.4} />{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <L key={k} p={spoke(21, 25, 9, 14, k / 8)} />)}<P d="M45 17H34V33H45" c={BLUE} w={3} /></>,
  imu: <><B x={16} y={16} w={16} h={16} /><L p="20 16 20 11" /><L p="28 16 28 11" /><L p="20 32 20 37" /><L p="28 32 28 37" /><P d="M41 15A19 19 0 1 0 43 27" c={AMBER} /><L p="33 15 42 16 43 7" c={AMBER} /></>,
  'potentiometers-and-absolute-encoders': <><C x={24} y={21} r={14} /><L p="24 21 33 12" c={BLUE} w={3.6} /><D x={24} y={21} r={3.4} /><L p="15 35 15 45" /><L p="24 36 24 45" /><L p="33 35 33 45" /></>,
  'optical-odometry': <><B x={11} y={5} w={26} h={13} /><C x={24} y={12} r={3} /><L p="19 20 10 36" dash="3 5" /><L p="29 20 38 36" dash="3 5" /><L p="3 40 45 40" /><L p="15 32 32 32" c={BLUE} /><L p="27 28 32 32 27 36" c={BLUE} /></>,
  // Touch and switches
  'switches-and-beam-breaks': <><L p="4 37 14 37 14 13 19 13 19 37 24 37 24 13 27 13 27 37 31 37 31 13 45 13" /><L p="14 44 31 44" c={AMBER} w={3.4} /></>,
  'touch-sensor': <><B x={6} y={28} w={36} h={15} /><L p="10 27 35 17" w={3.4} /><C x={37} y={17} r={4} /><L p="24 3 24 16" c={AMBER} /><L p="19 11 24 16 29 11" c={AMBER} /></>,
  'magnetic-limit-switch': <><P d="M4 12H14C27 12 27 36 14 36H4V28H14C17 28 17 20 14 20H4Z" /><B x={33} y={15} w={11} h={18} c={AMBER} /><P d="M25 15Q30 24 25 33" dash="3 4" /></>,
  'beam-break': <><B x={3} y={25} w={9} h={14} /><B x={36} y={25} w={9} h={14} /><L p="13 32 35 32" c={BLUE} dash="3 5" /><C x={24} y={32} r={8} c={AMBER} /><L p="24 6 24 18" /><L p="19 13 24 18 29 13" /></>,
  // Distance and colour
  'distance-sensors': <><B x={3} y={13} w={10} h={23} /><C x={8} y={19} r={2.5} /><C x={8} y={30} r={2.5} /><P d="M18 17Q23 24 18 32" c={BLUE} /><P d="M25 12Q33 24 25 37" c={BLUE} /><L p="42 5 42 43" w={4.4} /></>,
  'color-sensors': <><C x={24} y={16} r={11} /><C x={16} y={30} r={11} /><C x={32} y={30} r={11} c={BLUE} /></>,
  'line-sensors': <><B x={13} y={4} w={22} h={12} /><L p="18 19 22 33" /><L p="30 19 26 33" /><L p="26 24 30 19 32 25" /><L p="3 42 16 42" /><L p="17 39 31 39" c={AMBER} w={6} /><L p="32 42 45 42" /></>,
  // Current and faults
  'current-as-a-sensor': <><P d="M5 36C5 7 43 7 43 36Z" /><P d="M33 18Q39 23 40 31" c={AMBER} w={4.4} /><L p="24 34 34 23" /><D x={24} y={34} r={3.4} /><L p="10 43 38 43" /></>,
  'feel-the-object': <><C x={13} y={34} r={9} /><D x={13} y={34} /><C x={33} y={34} r={10} c={AMBER} /><L p="4 16 17 16 22 4 27 20 31 16 44 16" /></>,
  'battery-voltage': <><B x={4} y={24} w={27} h={18} /><L p="11 24 11 19" w={3.4} /><L p="24 24 24 19" w={3.4} /><C x={35} y={13} r={10} c={BLUE} /><L p="35 14 40 8" c={BLUE} /></>,
  sensors: <><P d="M24 5L44 39H4Z" c={CORAL} /><L p="24 17 24 27" c={CORAL} w={3.6} /><D x={24} y={33} c={CORAL} /><L p="5 45 43 45" dash="4 6" /></>,
  // Running your code
  opmodes: <><C x={15} y={24} r={12} /><P d="M12 18L21 24L12 30Z" c={GREEN} /><B x={32} y={18} w={12} h={12} /></>,
  gamepads: <><P d="M14 13H34C42 13 45 35 40 37C35 39 33 30 29 30H19C15 30 13 39 8 37C3 35 6 13 14 13Z" /><L p="12 21 20 21" /><L p="16 17 16 25" /><D x={33} y={21} c={AMBER} r={3} /></>,
  'loop-time': <><C x={24} y={28} r={16} /><L p="20 5 28 5" w={3.4} /><L p="24 6 24 12" /><L p="36 14 40 10" /><L p="24 28 33 21" c={AMBER} w={3.4} /></>,
  // Shaping your code
  'state-machines': <><C x={10} y={13} r={7} /><C x={38} y={13} r={7} c={AMBER} /><C x={24} y={38} r={7} /><L p="19 13 29 13" /><L p="25 9 29 13 25 17" /><L p="36 22 30 32" /><L p="36 30 30 32 29 26" /><L p="18 32 12 22" /><L p="11 28 12 22 18 24" /></>,
  'actions-and-commands': <><B x={4} y={9} w={32} h={11} /><B x={13} y={28} w={31} h={11} /><L p="24 3 24 45" c={AMBER} dash="4 5" /></>,
  'robot-structure': <><B x={16} y={5} w={16} h={12} /><L p="24 17 24 31" /><L p="9 31 9 24 39 24 39 31" /><B x={3} y={31} w={12} h={12} /><B x={18} y={31} w={12} h={12} /><B x={33} y={31} w={12} h={12} /></>,
  // Finding bugs
  'debug-method': <><P d="M17 17C28 11 30 33 21 33S8 23 17 17Z" c={CORAL} /><L p="15 12 17 16" c={CORAL} /><L p="25 12 22 16" c={CORAL} /><L p="6 19 12 21" c={CORAL} /><L p="7 33 13 28" c={CORAL} /><C x={21} y={22} r={17} /><L p="33 35 44 45" w={4.4} /></>,
  logging: <><P d="M9 4H31L40 13V44H9Z" /><L p="15 15 27 15" /><L p="14 32 19 32 23 23 27 38 31 29 35 29" c={BLUE} /></>,
  'test-without-a-robot': <><B x={9} y={8} w={30} h={25} /><P d="M9 33L3 41H45L39 33" /><L p="16 21 22 27 32 15" c={GREEN} w={3.4} /></>,
  'git-for-teams': <><L p="13 11 13 37" /><P d="M13 35C13 23 34 30 34 19" c={AMBER} /><C x={13} y={9} r={5} /><C x={13} y={39} r={5} /><C x={34} y={14} r={5} c={AMBER} /></>,
  // Feedback and feedforward
  pid: <><L p="5 5 5 43 45 43" /><L p="7 19 44 19" c={AMBER} dash="4 5" /><P d="M6 42C13 40 13 9 21 9S27 24 32 23S38 19 44 19" /></>,
  feedforward: <><C x={33} y={32} r={8} /><L p="29 32 37 32" /><L p="33 28 33 36" /><L p="3 32 23 32" /><B x={13} y={6} w={16} h={12} c={AMBER} /><L p="6 32 6 12 13 12" c={AMBER} /><L p="29 12 33 12 33 22" c={AMBER} /><L p="42 32 46 32" /></>,
  cascade: <><B x={4} y={5} w={40} h={38} /><B x={13} y={15} w={22} h={18} c={AMBER} /><L p="21 2 27 5 21 9" /><L p="22 12 28 15 22 19" c={AMBER} /></>,
  // Tuning, modelling, learning
  'tune-pid': <><L p="11 5 11 43" /><L p="24 5 24 43" /><L p="37 5 37 43" /><C x={11} y={31} r={5} /><C x={24} y={15} r={5} c={AMBER} /><C x={37} y={25} r={5} /></>,
  'system-identification': <><L p="5 5 5 43 45 43" /><L p="6 36 43 9" /><D x={13} y={28} c={BLUE} r={3} /><D x={21} y={28} c={BLUE} r={3} /><D x={27} y={18} c={BLUE} r={3} /><D x={37} y={17} c={BLUE} r={3} /></>,
  'learn-from-the-last-run': <><P d="M4 37C14 37 16 8 24 8S34 37 44 37" dash="3 5" /><P d="M4 37C14 37 16 23 24 23S34 37 44 37" c={GREEN} /><L p="35 7 35 19" c={GREEN} /><L p="31 14 35 19 39 14" c={GREEN} /></>,
  // Moving within limits
  gravity: <><B x={13} y={18} w={22} h={13} /><L p="24 17 24 4" c={GREEN} w={3.2} /><L p="19 9 24 4 29 9" c={GREEN} w={3.2} /><L p="24 32 24 44" w={3.2} /><L p="19 39 24 44 29 39" w={3.2} /></>,
  'motion-profiles': <><L p="4 6 4 41 45 41" /><L p="5 40 16 14 32 14 43 40" c={AMBER} w={3.4} /></>,
  saturation: <><L p="5 5 5 43 45 43" /><L p="6 20 45 20" c={CORAL} w={3.4} /><L p="7 40 22 20 43 20" /><L p="24 17 36 4" dash="3 5" /></>,
  // Noisy readings
  filters: <><P d="M3 26L7 14L11 27L15 9L19 22L23 12L27 30L31 24L35 38L39 27L45 34" w={1.5} /><P d="M3 19C17 13 22 17 28 26S39 33 45 32" c={BLUE} w={3.6} /></>,
  kalman: <><L p="3 42 45 42" /><P d="M3 41C9 41 9 24 14 24S19 41 25 41" /><P d="M23 41C29 41 29 28 35 28S40 41 45 41" /><P d="M17 41C22 41 21 6 25 6S28 41 33 41" c={GREEN} /></>,
  // Drivetrains
  mecanum: <><B x={3} y={4} w={11} h={17} /><B x={34} y={4} w={11} h={17} /><B x={3} y={27} w={11} h={17} /><B x={34} y={27} w={11} h={17} /><L p="5 8 12 17" /><L p="43 8 36 17" /><L p="5 40 12 31" /><L p="43 40 36 31" /><L p="18 24 31 24" c={AMBER} w={3.2} /><L p="26 19 31 24 26 29" c={AMBER} w={3.2} /></>,
  'field-centric': <><B x={4} y={4} w={40} h={40} /><P d="M10 31L22 24L29 36L17 43Z" /><L p="33 36 33 11" c={AMBER} w={3.2} /><L p="28 17 33 11 38 17" c={AMBER} w={3.2} /></>,
  'tank-drive': <><B x={4} y={17} w={11} h={28} /><B x={28} y={17} w={11} h={28} />{[24, 31, 38].map(y => <g key={y}><L p={`5 ${y} 14 ${y}`} /><L p={`29 ${y} 38 ${y}`} /></g>)}<L p="15 31 28 31" /><P d="M16 11C22 2 35 2 42 12" c={AMBER} /><L p="35 12 42 12 43 5" c={AMBER} /></>,
  swerve: <><B x={18} y={13} w={12} h={22} /><L p="18 20 30 20" /><L p="18 28 30 28" /><P d="M40 14C49 33 32 48 17 42" c={AMBER} /><L p="21 37 16 42 22 46" c={AMBER} /><P d="M8 34C-1 15 16 0 31 6" c={AMBER} /><L p="27 11 32 6 26 2" c={AMBER} /></>,
  // Where you are
  coordinates: <><L p="8 41 8 7" /><L p="4 13 8 7 12 13" /><L p="8 41 43 41" /><L p="37 37 43 41 37 45" /><L p="9 17 30 17 30 40" dash="3 5" /><D x={30} y={17} c={AMBER} r={5} /></>,
  odometry: <><D x={7} y={40} r={4} /><P d="M7 40C20 38 32 28 38 9" dash="3 5" /><P d="M7 40C22 42 36 38 42 24" c={CORAL} w={3.2} /><L p="34 27 42 24 44 33" c={CORAL} w={3.2} /></>,
  'dead-wheels': <><B x={3} y={9} w={42} h={11} /><L p="13 20 13 28" /><L p="35 20 35 28" /><C x={13} y={34} r={7} c={AMBER} /><C x={35} y={34} r={7} c={AMBER} /><D x={13} y={34} c={AMBER} /><D x={35} y={34} c={AMBER} /><L p="3 43 45 43" /></>,
  'pose-exponential': <><P d="M8 39C8 18 22 7 40 8" c={GREEN} w={3.2} /><L p="8 39 40 8" dash="3 5" /><D x={8} y={39} r={4} /><D x={40} y={8} r={4} /></>,
  heading: <><C x={24} y={25} r={18} /><L p="24 3 24 11" w={3.4} /><L p="24 25 34 36" c={AMBER} w={3.4} /><L p="24 25 14 36" dash="3 4" /><D x={24} y={25} r={3.4} /></>,
  'motor-encoder-position': <><C x={15} y={25} r={13} /><D x={15} y={25} /><B x={31} y={18} w={14} h={14} /><L p="28 25 31 25" w={4} /><L p="33 39 33 44" c={BLUE} /><L p="38 39 38 44" c={BLUE} /><L p="43 39 43 44" c={BLUE} /></>,
  'measure-your-pods': <><C x={18} y={19} r={13} /><D x={18} y={19} /><B x={3} y={34} w={42} h={11} /><L p="11 34 11 39" c={BLUE} /><L p="19 34 19 41" c={BLUE} /><L p="27 34 27 39" c={BLUE} /><L p="35 34 35 41" c={BLUE} /></>,
  'odometry-both-ways': <><C x={7} y={24} r={4} /><C x={41} y={24} r={4} /><P d="M9 17C17 5 31 5 39 17" c={BLUE} /><L p="32 15 39 17 40 10" c={BLUE} /><P d="M39 31C31 43 17 43 9 31" /><L p="16 33 9 31 8 38" /></>,
  // Correcting the guess
  camera: <><B x={3} y={16} w={32} h={24} /><C x={19} y={28} r={7} /><L p="10 16 13 9 25 9 28 16" /><L p="32 10 37 15 45 4" c={GREEN} w={3.4} /></>,
  'fuse-two-guesses': <><P d="M5 9C20 9 20 24 30 24" /><P d="M5 39C20 39 20 24 30 24" /><D x={6} y={9} r={3.4} /><D x={6} y={39} r={3.4} /><L p="30 24 43 24" c={GREEN} w={3.4} /><L p="37 18 43 24 37 30" c={GREEN} w={3.4} /></>,
  'reset-position': <><L p="8 3 8 45" w={4} /><L p="2 12 8 6" /><L p="2 25 8 19" /><L p="2 38 8 32" /><B x={11} y={13} w={22} h={22} c={GREEN} /><L p="45 24 37 24" /><L p="41 20 37 24 41 28" /></>,
  // Drawing a path
  'path-or-trajectory': <><P d="M5 43C25 43 8 22 24 20" /><D x={5} y={43} c={AMBER} r={3.4} /><D x={17} y={35} c={AMBER} r={3.4} /><D x={24} y={20} c={AMBER} r={3.4} /><C x={35} y={13} r={10} /><L p="35 7 35 13 40 15" /></>,
  splines: <><P d="M6 39C6 9 42 39 42 9" /><L p="6 39 6 14" c={AMBER} /><L p="42 9 42 34" c={AMBER} /><C x={6} y={11} r={3.4} c={AMBER} /><C x={42} y={37} r={3.4} c={AMBER} /><D x={6} y={39} r={3.4} /><D x={42} y={9} r={3.4} /></>,
  curvature: <><P d="M4 43H20C45 43 45 8 20 8H4" w={3.2} /><C x={25} y={26} r={11} c={AMBER} dash="3 4" /><L p="25 26 33 19" c={AMBER} /></>,
  'path-around-things': <><B x={16} y={17} w={16} h={16} c={CORAL} /><D x={6} y={39} r={4} /><P d="M6 39C3 5 24 2 42 12" /><L p="36 5 42 12 33 15" /></>,
  'pick-a-library': <><L p="3 43 45 43" /><B x={7} y={9} w={9} h={33} /><B x={18} y={15} w={9} h={27} c={AMBER} /><P d="M29 14L37 11L45 39L37 42Z" /></>,
  // Following it
  'pure-pursuit': <><P d="M3 24C20 24 30 9 45 9" /><C x={17} y={31} r={14} dash="3 5" /><B x={12} y={26} w={10} h={10} /><D x={26} y={17} c={AMBER} r={5.5} /></>,
  'follow-a-path': <><L p="3 37 45 37" w={3.2} /><P d="M10 7H24V20H10Z" /><L p="17 22 17 34" c={CORAL} w={3.2} /><L p="12 29 17 34 22 29" c={CORAL} w={3.2} /><L p="26 13 43 13" /><L p="37 8 43 13 37 18" /></>,
  'slow-down-in-time': <><L p="42 5 42 43" w={4.4} /><B x={9} y={15} w={16} h={14} /><L p="2 18 4 18" /><L p="2 26 4 26" /><L p="26 37 39 37" c={AMBER} w={3} /><L p="26 32 26 42" c={AMBER} w={3} /><L p="39 32 39 42" c={AMBER} w={3} /><L p="3 46 42 46" /></>,
  turns: <><B x={12} y={20} w={18} h={23} /><L p="6 23 6 40" w={4} /><L p="36 23 36 40" w={4} /><L p="15 30 21 24 27 30" /><P d="M13 11C24 2 39 6 43 20" c={AMBER} w={3.2} /><L p="36 16 43 21 46 13" c={AMBER} w={3.2} /></>,
  // Autonomous
  'plan-an-auto': <><B x={3} y={28} w={42} h={13} /><L p="16 29 16 40" /><L p="27 29 27 40" /><L p="39 27 39 6" c={AMBER} /><P d="M39 6L23 11L39 17" c={AMBER} /></>,
  'recover-when-it-fails': <><P d="M5 40H16C24 40 24 14 34 14" /><L p="34 8 43 20" c={CORAL} w={3.6} /><L p="43 8 34 20" c={CORAL} w={3.6} /><L p="16 40 41 40" /><L p="35 34 42 40 35 46" /></>,
  'reliable-autos': <><L p="4 14 8 18 15 8" /><L p="19 14 23 18 30 8" /><L p="34 14 38 18 45 8" /><L p="4 36 8 40 15 30" /><L p="20 30 29 40" c={CORAL} w={3.2} /><L p="29 30 20 40" c={CORAL} w={3.2} /><L p="34 36 38 40 45 30" /></>,
  // The camera
  'camera-model': <><D x={5} y={24} r={4} /><L p="5 24 42 6" w={1.6} /><L p="5 24 42 42" w={1.6} /><L p="20 11 20 37" c={BLUE} w={3.4} /><L p="42 42 42 8" w={3.4} /><L p="37 13 42 7 47 13" w={3.4} /></>,
  'camera-calibration': <><P d="M10 8L40 4L44 42L4 38Z" /><L p="20 7 18 39" /><L p="30 5 31 41" /><L p="8 18 41 16" /><L p="6 28 43 29" /><D x={14} y={13} r={4} /><D x={25} y={23} r={4} /><D x={36} y={35} r={4} /><D x={36} y={11} r={4} /><D x={13} y={33} r={4} /></>,
  'pick-a-camera': <><C x={13} y={18} r={10} /><C x={13} y={18} r={3.4} /><L p="13 29 13 39" /><L p="6 41 20 41" /><B x={27} y={20} w={18} h={21} c={AMBER} /><C x={36} y={30} r={5} c={AMBER} /></>,
  'camera-delay': <><B x={3} y={19} w={28} h={22} /><C x={17} y={30} r={6.5} /><L p="9 19 12 13 21 13 24 19" /><C x={36} y={13} r={10} c={AMBER} /><L p="36 7 36 13 41 15" c={AMBER} /></>,
  // Finding things
  apriltags: <><B x={5} y={5} w={38} h={38} /><path d="M13 13H24V19H19V24H13ZM29 13H35V24H29ZM24 24H29V29H24ZM13 29H19V35H13ZM24 29H35V35H24Z" fill="currentColor" /></>,
  'find-a-color': <><P d="M16 17C26 10 37 20 32 30S13 37 13 27Z" c={AMBER} w={3.2} /><P d="M4 14V4H14M34 4H44V14M44 34V44H34M14 44H4V34" /></>,
  'pixel-to-floor': <><B x={3} y={5} w={13} h={11} /><L p="9 17 9 42" /><L p="3 43 45 43" /><L p="16 14 37 36" c={BLUE} dash="4 4" /><B x={32} y={33} w={11} h={10} c={BLUE} /></>,
  'perspective-n-point': <><P d="M5 8L25 4L22 30L7 24Z" /><D x={5} y={8} c={AMBER} r={3.4} /><D x={25} y={4} c={AMBER} r={3.4} /><D x={22} y={30} c={AMBER} r={3.4} /><D x={7} y={24} c={AMBER} r={3.4} /><L p="6 9 40 39" w={1.4} /><L p="25 5 40 39" w={1.4} /><L p="22 30 40 39" w={1.4} /><L p="7 24 40 39" w={1.4} /><B x={35} y={35} w={11} h={10} /></>,
  // The ball
  'ball-flight': <><P d="M4 42C14 -4 32 -4 44 42" dash="3 5" /><P d="M4 42C10 14 27 5 34 28" /><C x={34} y={32} r={6} c={AMBER} /><L p="3 45 45 45" /></>,
  'shot-table': <><B x={5} y={7} w={38} h={34} /><L p="6 18 42 18" /><L p="24 8 24 40" /><L p="10 29 19 29" c={AMBER} w={4} /><L p="29 29 38 29" c={AMBER} w={4} /></>,
  // The shooter
  flywheel: <><C x={17} y={30} r={14} /><D x={17} y={30} r={3.4} /><L p="17 30 17 18" /><L p="17 30 7 36" /><L p="17 30 27 36" /><C x={32} y={13} r={8} c={AMBER} /><L p="41 7 45 4" /><L p="42 14 46 13" /></>,
  'shot-recovery': <><L p="4 5 4 43 45 43" /><L p="5 21 45 21" c={AMBER} dash="4 5" /><P d="M6 21H13L18 36C25 36 27 21 35 21H44" w={3.2} /><C x={24} y={10} r={6.5} /></>,
  'turret-aim': <><C x={19} y={27} r={14} /><L p="19 27 39 7" w={5} /><D x={19} y={27} r={4} /><P d="M38 21C46 33 37 46 24 45" c={AMBER} /><L p="29 41 24 45 30 47" c={AMBER} /></>,
  'shoot-while-moving': <><B x={13} y={29} w={21} h={9} /><C x={17} y={41} r={4} /><C x={30} y={41} r={4} /><L p="2 30 8 30" /><L p="2 38 8 38" /><P d="M25 28C25 12 30 6 36 9" dash="3 5" /><C x={39} y={13} r={6} c={AMBER} /></>,
  // Honest testing
  'five-checks': <><L p="10 9 10 39" /><L p="19 9 19 39" /><L p="28 9 28 39" /><L p="37 9 37 39" /><L p="3 34 45 13" c={GREEN} w={3.4} /></>,
  lucky: <><B x={7} y={7} w={34} h={34} /><D x={16} y={16} r={3} /><D x={32} y={32} r={3} /><D x={24} y={24} r={3} /><D x={32} y={16} r={3} /><D x={16} y={32} r={3} /></>,
  'fair-tests': <><L p="24 7 24 42" /><L p="14 43 34 43" /><L p="7 12 41 12" /><L p="10 13 4 27 16 27 10 13" /><L p="38 13 32 27 44 27 38 13" /><D x={24} y={12} r={3.6} c={AMBER} /></>,
  'repeatable-or-accurate': <><C x={22} y={26} r={18} /><C x={22} y={26} r={7} /><D x={33} y={10} c={CORAL} r={3} /><D x={40} y={12} c={CORAL} r={3} /><D x={36} y={17} c={CORAL} r={3} /></>,
  // Match day
  'match-checklist': <><B x={8} y={8} w={32} h={37} /><B x={17} y={3} w={14} h={9} /><L p="13 22 16 25 21 19" c={GREEN} /><L p="13 34 16 37 21 31" c={GREEN} /><L p="26 23 34 23" /><L p="26 35 34 35" /></>,
  'safe-robot': <><P d="M11 24C11 4 37 4 37 24Z" c={CORAL} w={3.4} /><L p="17 25 17 32" /><L p="31 25 31 32" /><B x={6} y={32} w={36} h={12} /></>,
  // Strategy and portfolio
  'score-per-second': <><P d="M18 4L22 14L33 15L25 22L28 33L18 27L8 33L11 22L3 15L14 14Z" c={AMBER} /><C x={35} y={35} r={10} /><L p="35 29 35 35 40 37" /></>,
  scouting: <><C x={12} y={32} r={10} /><C x={36} y={32} r={10} /><P d="M3 29L9 9H18L21 29" /><P d="M45 29L39 9H30L27 29" /><L p="21 25 27 25" /></>,
  'show-your-work': <><B x={4} y={5} w={28} h={38} /><L p="10 14 25 14" /><L p="10 22 22 22" /><L p="10 30 18 30" /><P d="M22 42L24 33L40 14L46 19L30 39Z" c={AMBER} /></>,
};

/** A short line out from a circle's edge: gear teeth and encoder slots. `turn` is a share of a full turn. */
function spoke(x: number, y: number, a: number, b: number, turn: number) {
  const c = Math.cos(turn * 2 * Math.PI), n = Math.sin(turn * 2 * Math.PI);
  return [x + a * c, y + a * n, x + b * c, y + b * n].map(v => v.toFixed(1)).join(' ');
}
