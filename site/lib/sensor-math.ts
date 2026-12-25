// The sums behind the sensor pages. Checked a second way in scripts/sensors.test.mjs.

// ---- magnet and Hall switch ----

/** Field straight through the sensor from a small magnet pointing at it, `gap` mm away and `x` mm to the side. 1 is the value at x = 0 and gap = 10. Point magnet model. */
export const field = (x: number, gap: number) => { const r = Math.hypot(x, gap); return (3 * gap * gap / (r * r) - 1) / 2 * (10 / r) ** 3; };
/** REV gives 10 mm top trigger distance and 5 mm hysteresis. With the point model that is: on at field 1, off again at the field found 15 mm away. */
export const ON = 1, OFF = field(0, 15);
/** An omnipolar switch looks at the size of the field, not its sign. It keeps its old answer between the two points. */
export const flip = (on: boolean, b: number) => Math.abs(b) >= ON ? true : Math.abs(b) <= OFF ? false : on;
/** Slides the magnet from `from` to `to` mm at one gap and returns the places where the output changes. */
export function sweep(gap: number, from = -30, to = 30, step = 0.05) {
  const out: { x: number; on: boolean }[] = []; let on = false;
  for (let i = 0; i <= Math.round(Math.abs(to - from) / step); i++) { const x = from + Math.sign(to - from) * i * step, now = flip(on, field(x, gap)); if (now !== on) out.push({ x, on: now }); on = now; }
  return out;
}

// ---- beam break ----

/** How long a ball of diameter D (mm) blocks a thin beam at `speed` (mm/ms), crossing `off` mm from the ball's middle. */
export const blocked = (D: number, off: number, speed: number) => Math.abs(off) >= D / 2 ? 0 : 2 * Math.sqrt((D / 2) ** 2 - off * off) / speed;
/** Chance that at least one look lands in a blocked time `t`, when the code looks every `loop` ms. */
export const caught = (t: number, loop: number) => Math.min(1, t / loop);

// ---- plunger ----

/** How far a mechanism travels while the code waits to believe the switch. mm/s times ms gives mm after dividing by 1000. */
export const overshoot = (speed: number, waitMs: number) => speed * waitMs / 1000;

// ---- color ----

export type RGB = [number, number, number];
/** Invented surfaces: how much of the red, green and blue light each one sends back. */
export const PIECES: Record<string, RGB> = { red: [0.7, 0.12, 0.1], yellow: [0.75, 0.6, 0.12], blue: [0.08, 0.2, 0.65], 'floor tile': [0.22, 0.22, 0.23] };
/** Color of the invented room light. The sensor's own light is taken as white. */
export const ROOM: RGB = [1, 0.8, 0.5];
/** Invented counts. The sensor's light fades with distance (mm), room light does not. `room` is 0 to 1. */
export const counts = (rho: RGB, mm: number, room: number): RGB => rho.map((r, i) => r * (30000 * (10 / (10 + mm)) ** 2 + room * 6000 * ROOM[i])) as RGB;
export const shares = ([r, g, b]: RGB): RGB => { const s = r + g + b; return s > 0 ? [r / s, g / s, b / s] : [0, 0, 0]; };

// ---- choosing a threshold ----

/** The gap between two piles of readings and the middle of it. A gap below zero means the piles overlap and no limit works. */
export const split = (low: number[], high: number[]) => { const a = Math.max(...low), b = Math.min(...high); return { gap: b - a, mid: (a + b) / 2 }; };
export const wrong = (low: number[], high: number[], limit: number) => low.filter(v => v >= limit).length + high.filter(v => v < limit).length;
const jitter = (i: number) => (i * 7919 % 101 + i * i * 31 % 97) / 99 - 1;
/** Red share of the yellow and red pieces, 40 readings each, at distances from 5 mm to `far`. The noise is a few hundred counts, invented, so it matters more when little light comes back. */
export const redShares = (far: number, room: number) => (['yellow', 'red'] as const).map(n => Array.from({ length: 40 }, (_, i) => shares(counts(PIECES[n], 5 + (far - 5) * i / 39, room).map((v, c) => Math.max(0, v + jitter(i * 3 + c + (n === 'red' ? 57 : 3)) * 150)) as RGB)[0]));

// ---- echo ----

export const soundSpeed = (celsius: number) => 331 * Math.sqrt(1 + celsius / 273);
export const LIGHT = 299792458;
/** Time there and back, in seconds, for a target `m` meters away at speed `c`. */
export const echo = (m: number, c: number) => 2 * m / c;

// ---- reflectance ----

/** Part of a round spot of radius r that lies on the tape, when the tape edge is x mm past the spot's middle (tape on the positive side). */
export const onTape = (x: number, r: number) => { const h = Math.max(-1, Math.min(1, x / r)); return (Math.acos(h) - h * Math.sqrt(1 - h * h)) / Math.PI; };
/** Invented: reading from 0 to 1 over dark tile and bright tape. The spot grows with height, and less light comes back from higher up. */
export const reflect = (x: number, mm: number, floor = 0.2, tape = 0.85) => { const k = Math.min(1, ((5 + 8) / (mm + 8)) ** 2), f = onTape(x, 1 + mm * 0.45); return 0.04 + k * (floor + (tape - floor) * f); };
export const lineReadings = (mm: number) => [-1, 1].map(side => Array.from({ length: 40 }, (_, i) => reflect(-side * (6 + i % 8), mm + jitter(i + 5)) + jitter(i * 3 + side + 2) * 0.03));

// ---- potentiometer ----

/** REV's formula for its potentiometer on a hub, in volts, for a shaft angle from 0 to 270 degrees. */
export const hubPot = (deg: number) => 445.5 * (deg - 270) / (deg * deg - 270 * deg - 36450);
/** The straight line you would expect from a bare divider. */
export const idealPot = (deg: number) => 3.3 * (270 - deg) / 270;

// ---- encoders and dials ----

export const wrap360 = (d: number) => ((d % 360) + 360) % 360;

// ---- optical tracking ----

/** Invented noise on a battery reading, then an exponential filter: each new reading moves the answer by a share `a`. */
export const lowPass = (xs: number[], a: number) => { let y = xs[0]; return xs.map(x => (y += a * (x - y))); };
export const batteryTrace = (n = 200) => Array.from({ length: n }, (_, i) => 13 - 0.1 * (i > 60 && i < 130 ? 20 + 15 * Math.exp(-(i - 61) / 6) : 3) + jitter(i) * 0.12);
/** How far off the position can be after driving `m` meters with an error of `percent`, in mm. */
export const trackError = (m: number, percent: number) => m * 1000 * percent / 100;

// ---- cameras ----

/** Focal length in pixels for a picture `width` pixels wide that sees `hfov` degrees across. */
export const focal = (width: number, hfov: number) => width / 2 / Math.tan(hfov * Math.PI / 360);
/** Smear in pixels near the middle of the picture while turning at `degPerSec` with an exposure of `ms`. */
export const turnBlur = (f: number, degPerSec: number, ms: number) => f * degPerSec * Math.PI / 180 * ms / 1000;
