/** The sums and rules behind the drawings in components/figures-start.tsx. Tested in scripts/start.test.mjs. */

export const STATES = ['WAITING', 'RAISING', 'DUMPING', 'LOWERING'] as const;
/** Each event, and where it moves each state. null means that state doesn't listen. */
export const EVENTS: [string, (number | null)[]][] = [['X pressed', [1, null, null, null]], ['at the top', [null, 2, null, null]], ['0.5 s passed', [null, null, 3, null]], ['at the bottom', [null, null, null, 0]], ['took too long', [null, 3, null, 0]]];
/** What the drawing plays by itself: a good cycle with an extra press in it, then a jam on the way up. */
export const DEMO = [0, 0, 1, 2, 3, 0, 4, 3];
/** The state after the first n events of the demo. */
export const stateAfter = (n: number) => DEMO.slice(0, n).reduce((s, e) => EVENTS[e][1][s] ?? s, 0);

/** A button held over a row of loops. `held` flips the toggle in every loop it is down, `edge` only in the loop it goes down. */
export function presses(down: boolean[]) {
  let held = false, edge = false;
  return down.map((d, i) => { if (d) held = !held; if (d && !down[i - 1]) edge = !edge; return { held, edge }; });
}

/** Push forward, push left, turn left: what x, y and heading read after `t` pushes (0 to 3). */
export function pushed(t: number) {
  const part = (i: number) => Math.max(0, Math.min(1, t - i));
  return { x: 300 * part(0), y: 300 * part(1), heading: 90 * part(2) };
}

/** What is wrong before a match. A reading that failed (NaN) counts as a problem, never as fine. */
export function problems(volts: number, camera: boolean, home: boolean) {
  return [!(volts >= 12.5) && 'battery', !camera && 'camera', !home && 'arm not home'].filter(Boolean) as string[];
}
