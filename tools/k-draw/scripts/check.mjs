// Layout and fact checks. Pure functions: elements in, problems out. No browser needed, so they are easy to test.
export const RULES = { gap: 16, showWidth: 800, minText: 13, maxColors: 6, fonts: [5] };
const box = e => e.points
  ? (() => { const x = e.points.map(p => e.x + p[0]), y = e.points.map(p => e.y + p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; })()
  : [e.x, e.y, e.x + e.width, e.y + e.height];
const hit = (a, b, pad = 0) => a[0] < b[2] + pad && b[0] < a[2] + pad && a[1] < b[3] + pad && b[1] < a[3] + pad;
const inside = (a, b) => a[0] >= b[0] - 1 && a[1] >= b[1] - 1 && a[2] <= b[2] + 1 && a[3] <= b[3] + 1;
const cross = (p, q, r, s) => { const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); return o(p, q, r) !== o(p, q, s) && o(r, s, p) !== o(r, s, q); };
const segs = e => e.points.slice(1).map((p, i) => [[e.x + e.points[i][0], e.y + e.points[i][1]], [e.x + p[0], e.y + p[1]]]);
const segHits = ([p, q], b) => [p, q].some(v => v[0] > b[0] && v[0] < b[2] && v[1] > b[1] && v[1] < b[3]) ||
  [[[b[0], b[1]], [b[2], b[1]]], [[b[2], b[1]], [b[2], b[3]]], [[b[2], b[3]], [b[0], b[3]]], [[b[0], b[3]], [b[0], b[1]]]].some(s => cross(p, q, ...s));
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const solid = c => /^#[0-9a-f]{6}$/i.test(c || '');

export function check(els, spec = {}, readSource = () => null) {
  const out = [], bad = (rule, ids, msg) => out.push({ rule, ids, msg }), R = { ...RULES, ...spec.rules };
  const by = Object.fromEntries(els.map(e => [e.id, e])), meta = id => (spec.elements || []).find(s => s.id === id) || {};
  const shapes = els.filter(e => ['rectangle', 'ellipse', 'diamond', 'image'].includes(e.type));
  const texts = els.filter(e => e.type === 'text'), arrows = els.filter(e => e.type === 'arrow');
  const zone = e => meta(e.id).zone === true, name = e => e.type === 'text' ? `"${e.text.replace(/\n/g, ' ').slice(0, 40)}"` : e.id;
  const pageW = Math.max(...els.map(e => box(e)[2])) - Math.min(...els.map(e => box(e)[0]));

  for (const t of texts) {
    const c = by[t.containerId], b = box(t);
    if (c && c.type !== 'arrow') {
      const f = c.type === 'ellipse' ? .72 : c.type === 'diamond' ? .55 : 1, w = c.width * f - 16, h = c.height * f - 12;
      if (t.width > w + 1 || t.height > h + 1) bad('text-overflow', [c.id], `${name(t)} needs ${Math.ceil(t.width)}x${Math.ceil(t.height)} but ${c.id} gives ${Math.floor(w)}x${Math.floor(h)}. Make the box bigger or cut words.`);
    }
    const shown = t.fontSize * Math.min(1, R.showWidth / pageW);
    if (shown < R.minText) bad('text-too-small', [t.id], `${name(t)} shows at ${shown.toFixed(1)}px when the drawing is ${R.showWidth}px wide. Minimum ${R.minText}. Use bigger text or a narrower drawing.`);
    if (!R.fonts.includes(t.fontFamily)) bad('font', [t.id], `${name(t)} is not in Excalifont. Only math may differ, as a "math" element.`);
    const bg = c && c.type !== 'arrow' && solid(c.backgroundColor) ? c.backgroundColor : '#ffffff';
    if (solid(t.strokeColor) && contrast(t.strokeColor, bg) < 4.5) bad('contrast', [t.id], `${name(t)} is ${contrast(t.strokeColor, bg).toFixed(1)}:1 on ${bg}. Needs 4.5:1.`);
    for (const o of texts) if (o.id > t.id && hit(b, box(o))) bad('text-overlap', [t.id, o.id], `${name(t)} and ${name(o)} overlap.`);
    for (const s of shapes) if (!zone(s) && s.id !== t.containerId && hit(b, box(s)) && !meta(t.id).on?.includes(s.id)) bad('text-overlap', [t.id, s.id], `${name(t)} runs into ${s.id}.`);
  }
  for (const s of shapes) { const m = meta(s.id); if (m.height && (s.height > m.height + 1 || s.width > m.width + 1)) bad('box-grew', [s.id], `${s.id} was stretched from ${m.width}x${m.height} to ${Math.round(s.width)}x${Math.round(s.height)} to fit its text. Set a bigger size or cut words.`); }
  for (const [i, a] of shapes.entries()) for (const c of shapes.slice(i + 1)) {
    const [p, q] = [box(a), box(c)];
    if (zone(a) || zone(c)) { const [z, s] = zone(a) ? [p, q] : [q, p]; if (hit(p, q) && !inside(s, z) && !inside(z, s)) bad('zone-edge', [a.id, c.id], `${a.id} and ${c.id} cross at the edge. Put one fully inside or outside.`); }
    else if (meta(a.id).on?.includes(c.id) || meta(c.id).on?.includes(a.id)) { if (!inside(p, q) && !inside(q, p)) bad('shape-overlap', [a.id, c.id], `${a.id} sticks out of ${c.id}.`); }
    else if (hit(p, q)) bad('shape-overlap', [a.id, c.id], `${a.id} and ${c.id} overlap.`);
    else if (hit(p, q, R.gap)) bad('too-close', [a.id, c.id], `${a.id} and ${c.id} are under ${R.gap}px apart.`);
  }
  for (const a of arrows) {
    const m = meta(a.id), ends = [a.startBinding?.elementId, a.endBinding?.elementId];
    if (!m.free && ends.some(x => !by[x])) bad('loose-arrow', [a.id], `${a.id} is not attached at both ends. Use from and to, or free:true for a dimension line.`);
    for (const s of shapes) if (!zone(s) && !ends.includes(s.id) && !m.over?.includes(s.id) && segs(a).some(g => segHits(g, box(s)))) bad('arrow-through', [a.id, s.id], `${a.id} passes through ${s.id}. Add via points to go around.`);
    for (const t of texts) if (t.containerId !== a.id && !ends.includes(t.containerId) && !m.over?.includes(t.id) && segs(a).some(g => segHits(g, box(t)))) bad('arrow-through', [a.id, t.id], `${a.id} passes through ${name(t)}.`);
    const root = x => x.startBinding?.elementId; // two arrows leaving the same shape may share a trunk
    for (const b of arrows) if (b.id > a.id && !(root(a) && root(a) === root(b)) && !m.over?.includes(b.id) && !meta(b.id).over?.includes(a.id) && segs(a).some(g => segs(b).some(h => cross(...g, ...h)))) bad('arrows-cross', [a.id, b.id], `${a.id} and ${b.id} cross.`);
  }
  const colors = new Set(els.flatMap(e => [e.strokeColor, e.backgroundColor]).filter(solid).map(c => c.toLowerCase()));
  if (colors.size > R.maxColors) bad('too-many-colors', [], `${colors.size} colors used, limit ${R.maxColors}: ${[...colors].join(' ')}`);
  if (!spec.message) bad('no-message', [], 'Add "message": the one thing a reader should learn. The blind reader is graded against it.');
  const words = [...texts.map(t => t.text), ...(spec.elements || []).filter(e => e.type === 'math').map(e => e.tex)].join(' ');
  for (const n of new Set(words.match(/\d+\.\d+|\d{3,}/g) || [])) {
    const src = spec.sources?.[n];
    if (!src) { bad('unsourced-number', [], `${n} has no entry in "sources". Say which file or test it came from, or remove it.`); continue; }
    if (src.file) { const body = readSource(src.file); if (body === null) bad('source-missing', [], `${n}: cannot read ${src.file}.`); else if (!body.includes(src.find ?? n)) bad('source-mismatch', [], `${n}: "${src.find ?? n}" is not in ${src.file}.`); }
    else if (!src.calc && !src.note) bad('unsourced-number', [], `${n}: give file, calc or note.`);
    if (src.calc) { const ok = /^[\d\s+\-*/().a-zA-Z]+$/.test(src.calc) && /^(?:[\d\s+\-*/().]|tan|sin|cos|sqrt|deg)+$/.test(src.calc); const v = ok ? Function('tan', 'sin', 'cos', 'sqrt', 'deg', `return ${src.calc}`)(Math.tan, Math.sin, Math.cos, Math.sqrt, Math.PI / 180) : NaN; if (!(Math.abs(v - +n) <= Math.abs(+n) * .015)) bad('source-mismatch', [], `${n}: calc gives ${v}.`); }
  }
  return out;
}
