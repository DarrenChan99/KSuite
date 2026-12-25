/** Where to write each name on a drawing so no two names cover each other, or cover a spot being named. No React here, so a script can check it. */
export type Tag = { x: number; y: number; text: string; size?: number };
type Box = [left: number, top: number, right: number, bottom: number];

/** The room a name takes in Excalifont, a little generous. */
export const room = (text: string, size = 17) => ({ w: text.length * size * 0.56 + 4, h: size * 1.2 });
const hits = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** For each tag, the middle of its baseline. Above the spot if it can be, else below, right, left, else the nearest free place. `keep` are boxes already used. */
export function place(tags: Tag[], W: number, H: number, keep: Box[] = []) {
  const used: Box[] = [...keep, ...tags.map(t => [t.x - 6, t.y - 6, t.x + 6, t.y + 6] as Box)];
  return tags.map(t => {
    const size = t.size ?? 17, { w, h } = room(t.text, size), box = (x: number, y: number): Box => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    const free = (x: number, y: number) => { const b = box(x, y); return b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H && !used.some(u => hits(u, b)); };
    let at: [number, number] | undefined = ([[0, -h / 2 - 9], [0, h / 2 + 9], [w / 2 + 11, 0], [-w / 2 - 11, 0]] as const).map(([dx, dy]) => [t.x + dx, t.y + dy] as [number, number]).find(([x, y]) => free(x, y));
    if (!at) { let near = Infinity; for (let x = w / 2; x <= W - w / 2; x += 6) for (let y = h / 2; y <= H - h / 2; y += 6) { const d = Math.hypot(x - t.x, y - t.y); if (d < near && free(x, y)) { near = d; at = [x, y]; } } }
    // ponytail: a drawing with no room left gets the name above its spot, overlap and all. Fewer names is the fix.
    const [x, y] = at ?? [t.x, t.y - h];
    used.push(box(x, y));
    return { x, y: y + size * 0.34, far: Math.hypot(x - t.x, y - t.y) > Math.max(w / 2 + 16, h + 16), free: !!at };
  });
}
