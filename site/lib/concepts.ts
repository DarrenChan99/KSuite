/** The sums behind the concept pages. No React here, so scripts/concepts.test.mjs can check them. */

/** How far the robot moves between two looks at its sensors. Meters a second times milliseconds is millimeters. */
export const blind = (metersPerSecond: number, loopMs: number) => metersPerSecond * loopMs;

/** Two guesses of one position, each with its own spread. The steadier one gets more of the say. apart is the gap, counted in spreads. */
export function fuse(a: number, spreadA: number, b: number, spreadB: number) {
  const total = spreadA ** 2 + spreadB ** 2, say = spreadA ** 2 / total;
  return { at: a + say * (b - a), spread: spreadA * spreadB / Math.sqrt(total), say, apart: Math.abs(a - b) / Math.sqrt(total) };
}

/** Speed a wheel settles at when the code does multiply power by 12 / volts. It holds the target until the battery can't give any more. */
export const corrected = (volts: number, target: number, wheel: { kS: number; kV: number }) => Math.max(0, Math.min(target, (volts / 12 - wheel.kS) / wheel.kV));
/** The same wheel when the code sends power as it is. Full power is judged at the speed it ends up at, not at the start. */
export function uncorrected(volts: number, kP: number, target: number, { kS, kV }: { kS: number; kV: number }) {
  const u = volts / 12, v = (u * (kS + (kV + kP) * target) - kS) / (kV + u * kP), power = kS + kV * target + kP * (target - v);
  return Math.max(0, power > 1 ? (u - kS) / kV : v);
}
