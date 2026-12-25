/** What the two drawings, 3D and flat, are asked to show. All positions are in the drawn field's units: x right, z toward the audience. */
export type View = 'top' | '3d';
export type Picture = { /** yaw is null when no heading is sent: then nothing shows a front. */ robot: [x: number, z: number, yaw: number | null] | null; /** Metres. */ length: number; width: number; image: HTMLImageElement | null; target: [number, number] | null; /** x1, z1, x2, z2 for each piece of line. */ trail: number[]; ghost: number[] };
export type Drawing = { canvas: HTMLCanvasElement; view(v: View): void; size(w: number, h: number): void; show(p: Picture): void; /** Where a wall point is on screen, in CSS pixels. */ at(x: number, z: number): number[]; dispose(): void };

/** Room kept around the field, seen from above, for the wall names. In CSS pixels. */
export const PAD = 20;

/** Without WebGL: tiles, walls, robot and trail, from above. No game pieces. */
export function createFlat(el: HTMLElement, moved: () => void): Drawing {
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', 'Field seen from above, flat drawing'); el.prepend(canvas);
  let w = 0, h = 0, pic: Picture | null = null;
  const HALF = 18.29, k = () => Math.max(10, Math.min(w, h) - 2 * PAD) / (HALF * 2), at = (x: number, z: number) => [w / 2 - x * k(), h / 2 - z * k()];
  function draw() {
    if (!w || !h) return; const d = Math.min(devicePixelRatio, 2), g = canvas.getContext('2d')!, s = k(); canvas.width = w * d; canvas.height = h * d; g.scale(d, d);
    const [left, top] = at(HALF, HALF); g.fillStyle = '#242424'; g.fillRect(left, top, HALF * 2 * s, HALF * 2 * s);
    g.strokeStyle = '#3a3a3a'; for (let i = 0; i <= 6; i++) { const p = i * HALF / 3 * s; g.beginPath(); g.moveTo(left + p, top); g.lineTo(left + p, top + HALF * 2 * s); g.moveTo(left, top + p); g.lineTo(left + HALF * 2 * s, top + p); g.stroke(); }
    canvas.dataset.view = 'flat'; moved(); if (!pic) return;
    for (const [p, color] of [[pic.ghost, '#ededed55'], [pic.trail, '#7cc8ff']] as const) { g.strokeStyle = color; g.lineWidth = p === pic.ghost ? 6 : 2; g.beginPath(); for (let i = 0; i < p.length; i += 4) { g.moveTo(...at(p[i], p[i + 1]) as [number, number]); g.lineTo(...at(p[i + 2], p[i + 3]) as [number, number]); } g.stroke(); }
    if (pic.target) { g.strokeStyle = '#ededed'; g.beginPath(); g.arc(...at(...pic.target) as [number, number], 0.7 * s, 0, Math.PI * 2); g.stroke(); }
    if (!pic.robot) return; const [x, y] = at(pic.robot[0], pic.robot[1]), long = pic.length * 10 * s, wide = pic.width * 10 * s; canvas.dataset.robot = `${x.toFixed(1)},${y.toFixed(1)}`;
    const yaw = pic.robot[2]; g.translate(x, y); g.rotate(-(yaw ?? 0));
    if (pic.image && yaw != null) { g.drawImage(pic.image, -wide / 2, -long / 2, wide, long); g.strokeStyle = '#ededed'; g.strokeRect(-wide / 2, -long / 2, wide, long); g.fillStyle = '#7cc8ff'; g.fillRect(-wide / 2, -long / 2 - 2, wide, 3); return; }
    g.fillStyle = '#ededed'; g.fillRect(-wide / 2, -long / 2, wide, long); if (yaw == null) return; g.fillStyle = '#0b4f7d'; g.beginPath(); g.moveTo(0, -long * 0.38); g.lineTo(wide * 0.26, long * 0.04); g.lineTo(-wide * 0.26, long * 0.04); g.fill();
  }
  return { canvas, view() { draw(); }, size(a, b) { w = a; h = b; draw(); }, show(p) { pic = p; draw(); }, at, dispose() { canvas.remove(); } };
}
