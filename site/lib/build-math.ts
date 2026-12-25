/** The sums behind components/figures-build.tsx. No React here, so scripts/build.test.mjs can work each one out a second way. SI units unless a name says otherwise. */
export const G = 9.81;

/** Height of the balance point of a robot (mass M at height h0) carrying a lift load (mass m at height z). */
export const liftedHeight = (M: number, h0: number, m: number, z: number) => (M * h0 + m * z) / (M + m);
/** Hardest braking on flat floor before wheels lift. b is along the floor to the wheels it would tip over. */
export const tipAccel = (b: number, h: number) => G * b / h;
/** Balance point from two scales: distance forward of the back axle. */
export const fromScales = (wheelbase: number, front: number, back: number) => wheelbase * front / (front + back);

/** Push at the floor from n drive motors stalled, with no losses. stall is one bare motor's stall torque (N m), r the wheel radius (m). */
export const motorPush = (n: number, stall: number, ratio: number, r: number) => n * stall * ratio / r;
/** Push at which the wheels slip. */
export const gripPush = (mu: number, m: number) => mu * m * G;
/** The ratio where the two are equal. Above it the wheels slip before the motors stall. */
export const slipRatio = (mu: number, m: number, n: number, stall: number, r: number) => gripPush(mu, m) * r / (n * stall);
/** Acceleration from rest: whichever runs out first. */
export const startAccel = (push: number, mu: number, m: number) => Math.min(push / m, mu * G);

/** Load on each of four wheels if the weight splits evenly along each axis. x is the balance point forward of the middle, y to the left. Order: front left, front right, back left, back right. */
export function wheelLoads(m: number, L: number, W: number, x: number, y: number) {
  const f = 0.5 + x / L, l = 0.5 + y / W, N = m * G;
  return [N * f * l, N * f * (1 - l), N * (1 - f) * l, N * (1 - f) * (1 - l)] as const;
}
/** Turning effect about the balance point when four equal motor forces push sideways through the middle of the robot. */
export const yawTorque = (m: number, a: number, x: number) => m * a * x;

/** A force P pushes a slide carriage d off its guide, with bearings L apart and friction mu. Share of P eaten by friction: 1 or more means it can't move at any force. */
export const jamShare = (mu: number, d: number, L: number) => 2 * mu * d / L;
/** Pull needed to raise a weight W that hangs d out from the guide, pulled straight up along the guide. */
export const loadedPull = (W: number, mu: number, d: number, L: number) => W * (1 + 2 * mu * d / L);

/** Torque at each motor to hold a lift still: mass m, spool radius r, ratio, n motors, help is a spring's pull in N. */
export const holdTorque = (m: number, r: number, ratio: number, n = 1, help = 0) => (m * G - help) * r / ratio / n;
/** Speed a lift sinks at with the motor's leads shorted (BRAKE), straight-line motor and no friction. rpm and stall are the bare motor's. */
export const brakeFall = (torque: number, stall: number, rpm: number, r: number, ratio: number) => Math.abs(torque) / stall * rpm * 2 * Math.PI / 60 * r / ratio;

/** Tip stiffness of an arm that is a solid flat bar: width b, thickness t, length L, material stiffness E. */
export const armStiffness = (E: number, b: number, t: number, L: number) => 3 * E * (b * t ** 3 / 12) / L ** 3;
/** Vibrations per second of a mass on that tip, ignoring the bar's own mass. */
export const armHz = (k: number, m: number) => Math.sqrt(k / m) / (2 * Math.PI);
/** How far the tip keeps swinging after a move that speeds up at a, then holds speed, when speeding up took T seconds. */
export const leftSwing = (a: number, hz: number, T: number) => { const w = 2 * Math.PI * hz; return 2 * a / w ** 2 * Math.abs(Math.sin(w * T / 2)); };

/** A section with the same metal, three ways. Sizes in mm. */
export function section(kind: 'flat' | 'edge' | 'tube') {
  if (kind === 'flat') return { wide: 30, tall: 3, I: 30 * 3 ** 3 / 12, area: 90 };
  if (kind === 'edge') return { wide: 3, tall: 30, I: 3 * 30 ** 3 / 12, area: 90 };
  const o = 16.5, i = o - 3;
  return { wide: o, tall: o, I: (o ** 4 - i ** 4) / 12, area: o * o - i * i };
}
/** A cantilever with force F (N) at the end of length L (mm). E in MPa. Gives stress in MPa and end movement in mm. */
export const bend = (F: number, L: number, E: number, s: { tall: number; I: number }) => ({ stress: F * L * (s.tall / 2) / s.I, drop: F * L ** 3 / (3 * E * s.I) });

/** Force (N) to pull apart a cross section of area (mm2) at a strength in MPa. */
export const breaks = (mpa: number, area: number) => mpa * area;
/** Best tensile strengths of one PLA in one study (von Windheim and others, 2021), in MPa. */
export const PLA = { flat: 53.9, upright: 33.8 };

/** Clamp force in N from screw torque T (N m), thread diameter d (m) and torque coefficient K. */
export const preload = (T: number, K: number, d: number) => T / (K * d);
/** Sideways force a bolted joint holds by friction before the parts slide. */
export const jointGrip = (mu: number, bolts: number, clamp: number) => mu * bolts * clamp;

/** Force at the surface of a shaft (diameter in mm) that carries a torque in N m. */
export const shaftForce = (torque: number, mm: number) => torque / (mm / 2000);

/** Degrees of a small pulley the belt touches, open belt. D and d are pitch diameters. */
export const wrapAngle = (D: number, d: number, C: number) => 180 - 2 * Math.asin((D - d) / 2 / C) * 180 / Math.PI;
/** Teeth of the small pulley inside the belt. */
export const inMesh = (teeth: number, angle: number) => teeth * angle / 360;

/** Torque left for the motor with a level arm, when a spring cancels a share of the empty arm's weight. */
export const springLeft = (arm: number, piece: number, L: number, share: number) => G * L * (arm + piece - share * arm);
/** Cable chain length with the fixed end at the middle of the travel: half the travel plus a half circle of radius R. */
export const chainLength = (travel: number, R: number) => travel / 2 + Math.PI * R;
