/* Hand-drawn SVG strings, using rough.js. Same input gives the same wobble, so nothing shimmers on redraw. */
(() => {
const gen = rough.generator();
/* Fill and stroke come from CSS classes, so a drawing can be dimmed or marked without redrawing. */
const shape = (d, cls) => gen.toPaths(d).map(p => `<path class="${p.stroke === 'none' ? 'fill ' : 'ink '}${cls}" pathLength="1" d="${p.d.replace(/-?\d+\.\d+/g, n => (+n).toFixed(1))}"/>`).join('');
const base = (seed, o) => ({ seed, roughness: 0.7, bowing: 0.7, preserveVertices: true, stroke: '#000', fill: o.solid ? '#000' : undefined, fillStyle: 'solid', ...o });
const line = (pts, cls = '', o = {}) => shape(gen.linearPath(pts, base(3, o)), cls);
const poly = (pts, cls = '', o = {}) => shape(gen.polygon(pts, base(5, { solid: true, ...o })), cls);
const path = (d, cls = '', o = {}) => shape(gen.path(d, base(9, o)), cls);
const circle = (x, y, r, cls = '', o = {}) => shape(gen.circle(x, y, r * 2, base(11, { solid: true, ...o })), cls);
const rect = (x, y, w, h, cls = '', r = 4, o = {}) => path(`M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`, cls, { solid: true, ...o });
globalThis.KD_INK = { line, poly, path, circle, rect };
})();
