/**
 * Where a pose lands on the field.
 *
 * ftc: metres from the middle. Seen from the red wall, +x is right and +y is away (ftc-docs, "Field Coordinate System").
 *      BIOBUZZ has the red alliance on the audience's left (manual 9.5), so +x is toward the audience and +y toward blue.
 * pedro: inches from the corner of the red wall and the audience wall, +x toward blue, +y away from the audience.
 *      The conversion is the one on pedropathing.com/docs/pathing/reference/coordinates.
 * Headings are radians, counterclockwise from +x.
 */
export type Sys = 'ftc' | 'pedro';
export type Pose = { x: number; y: number; h: number };
const IN = 0.0254;

export const toFtc = (sys: Sys, p: Pose): Pose => sys === 'ftc' ? p : { x: (72 - p.y) * IN, y: (p.x - 72) * IN, h: p.h + Math.PI / 2 };
export const fromFtc = (sys: Sys, p: Pose): Pose => sys === 'ftc' ? p : { x: p.y / IN + 72, y: 72 - p.x / IN, h: p.h - Math.PI / 2 };

/** The drawn field (site/components/field.ts): 1 unit is 100 mm, x is right and z is toward the audience, red on the left. Its yaw about y is the FTC heading. */
export const toScene = (ftc: { x: number; y: number }): [x: number, z: number] => [ftc.y * 10, ftc.x * 10];
export const fromScene = (x: number, z: number) => ({ x: z / 10, y: x / 10 });
