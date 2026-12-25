// Sums for the driving pages' own drawings. Tested in scripts/drive.test.mjs.
import { arcStep } from './place-math';

/** A robot that believes it drove a square, and where it really went. side in mm; turn is 1 for counterclockwise, -1 for clockwise.
 *  over: extra turn at every corner, in radians, in the direction of the turn. bend: heading drift along every side, in radians, always to the left.
 *  Returns every place passed through, `steps` per side. */
export function squareRun(side: number, turn: 1 | -1, over: number, bend: number, steps = 20) {
  let p: [number, number, number] = [0, 0, 0]; const out = [p];
  for (let leg = 0; leg < 4; leg++) {
    for (let i = 0; i < steps; i++) out.push(p = arcStep(p, [side / steps, 0, bend / steps]));
    out.push(p = [p[0], p[1], p[2] + turn * (Math.PI / 2 + over)]);
  }
  return out;
}
