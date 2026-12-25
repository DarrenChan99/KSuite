/** The sums behind the vision, sensor, trust, building and team figures. No React here: scripts/see.test.mjs works each one out a second way. */
const rad = Math.PI / 180;

/** Angle a camera sees across some pixels, in degrees. px and f are both in pixels. */
export const fov = (px: number, f: number) => 2 * Math.atan(px / (2 * f)) / rad;
/** How many pixels a thing of this size covers at distance z. Size and z in the same unit. */
export const onImage = (size: number, z: number, f: number) => f * size / z;
/** Heights in pixels of the near and far edge of a square tag turned by yaw degrees. */
export const tagEdges = (yaw: number, z: number, size: number, f: number): [number, number] => { const d = size / 2 * Math.sin(yaw * rad); return [f * size / (z - d), f * size / (z + d)]; };

/** Red, green and blue from 0 to 1 become hue in degrees, then saturation and value from 0 to 1. */
export function hsv(r: number, g: number, b: number): [number, number, number] {
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b), h = d === 0 ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, v === 0 ? 0 : d / v, v];
}
export type Cam = { f: number; cx: number; cy: number; height: number; tilt: number };
/** Pixel (u, v) to a spot on a flat floor, in the unit of height. ahead is along the floor, right is to the right. null when the ray never comes down. */
export function floorSpot(u: number, v: number, { f, cx, cy, height, tilt }: Cam): { ahead: number; right: number } | null {
  const down = tilt * rad + Math.atan((v - cy) / f); if (down <= 1e-6) return null;
  const ahead = height / Math.tan(down), depth = ahead * Math.cos(tilt * rad) + height * Math.sin(tilt * rad);
  return { ahead, right: (u - cx) / f * depth };
}
/** Distance in mm covered while the picture was being worked on. */
export const late = (metresPerSecond: number, ms: number) => metresPerSecond * ms;
/** The smallest speed step an encoder can show, in turns per minute, when ticks are counted over a window. */
export const speedStep = (ticksPerTurn: number, windowMs: number) => 60000 / (ticksPerTurn * windowMs);

/** Width of the patch a cone of light covers at distance d. */
export const spot = (d: number, coneDeg: number) => 2 * d * Math.tan(coneDeg * rad / 2);
/** How far out the lower edge of a level cone meets the floor. */
export const floorHit = (height: number, coneDeg: number) => height / Math.tan(coneDeg * rad / 2);

/** An invented motor current, in amps, for a mechanism that starts at 0 s and meets a hard stop at 1.2 s. */
export const HIT = 1.2;
export const amps = (t: number) => t < HIT ? 1.6 + 7.4 * Math.exp(-t / 0.07) + 0.18 * Math.sin(t * 61) : 1.6 + 6.9 * (1 - Math.exp(-(t - HIT) / 0.05)) + 0.18 * Math.sin(t * 61);
/** The current while it moves freely. A limit below this trips however long it has to last. */
export const FREE = 1.6 + 0.18;
/** First moment the current has stayed above the limit for the whole hold time, or null. */
export function stall(limit: number, holdMs: number, end = 2): number | null {
  let since = -1; for (let ms = 0; ms <= end * 1000; ms++) { if (amps(ms / 1000) > limit) { if (since < 0) since = ms; if (ms - since >= holdMs) return ms / 1000; } else since = -1; } return null;
}

export const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
/** Spread of a few runs. Divides by n - 1 because the mean came from the same runs. */
export const spread = (x: number[]) => { const m = mean(x); return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1)); };
/** How far the mean of n runs usually sits from the true mean. */
export const wobble = (s: number, n: number) => s / Math.sqrt(n);
/** What to multiply the doubt by for n runs a side, so a true gap of nothing is called real 1 time in 20. Student's t with 2n - 2 degrees of freedom, n from 2 to 12. */
export const honest = (n: number) => [4.303, 2.776, 2.447, 2.306, 2.228, 2.179, 2.145, 2.12, 2.101, 2.086, 2.074][n - 2];
/** Chance that a change that does nothing still wins every one of n pairs. */
export const luck = (n: number) => 0.5 ** n;
/** Twelve invented runs a side, as steps of the spread away from the middle. */
export const RUNS = { before: [0.6, -1.1, 0.2, 1.3, -0.4, -0.8, 1.6, 0.1, -1.4, 0.7, -0.2, -0.6], after: [-0.9, 1.2, 0.3, -0.5, 1.0, -1.5, 0.4, -0.1, 0.9, -1.2, 0.8, -0.4] };

/** Push on the two bearings of a shaft with a load hanging past the end. span is between bearings, over is past the near one. */
export const bearings = (load: number, span: number, over: number) => ({ near: load * (span + over) / span, far: load * over / span });
/** How many times more a plate held at one end bends than one 3 thick and 100 long, same load, width and material. */
export const bends = (thick: number, long: number) => (long / 100) ** 3 / (thick / 3) ** 3;
/** Sag at the free end: load N, lengths mm, stiffness E in N/mm². */
export const sag = (load: number, long: number, E: number, wide: number, thick: number) => load * long ** 3 / (3 * E * wide * thick ** 3 / 12);

/** Slope in degrees at which a parked robot starts to tip. half is from the center of mass to the downhill wheels, along the floor. */
export const tipSlope = (half: number, height: number) => Math.atan(half / height) / rad;
/** Speeding up or braking harder than this, in g, lifts wheels on a flat floor. */
export const tipG = (half: number, height: number) => half / height;
/** Balance point of a list of [mass, place]. */
export const balance = (parts: [number, number][]) => parts.reduce((a, [m, x]) => a + m * x, 0) / parts.reduce((a, [m]) => a + m, 0);

/** Distance between two meshing gears. */
export const gearGap = (a: number, b: number, module: number) => (a + b) * module / 2;
/** Length of a belt or chain round two wheels, by the usual short formula. Diameters and gap in mm. */
export const loop = (D: number, d: number, gap: number) => 2 * gap + Math.PI * (D + d) / 2 + (D - d) ** 2 / (4 * gap);

/** Average points in the time given. sure is the share of tries that score, 0 to 1. */
export const points = (seconds: number, cycle: number, each: number, sure: number) => seconds / cycle * each * sure;
