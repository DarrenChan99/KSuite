/** What a graph's Y axis does. Kept apart from the drawing so test/scale.mjs can try it with every kind of data. */
export type Range = [number, number];
export type Y =
  | { mode: 'auto' }
  /** The same height always. It moves up or down in whole grid steps, so 45 to 50 and 50 to 55 look alike. */
  | { mode: 'steady'; height: number }
  | { mode: 'locked'; min: number; max: number };

const clean = (v: number) => +v.toPrecision(12);
/** The next 1, 2 or 5 times a power of ten. */
export function nice(v: number): number {
  if (!(v > 0) || !isFinite(v)) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p;
  return clean((f <= 1.0001 ? 1 : f <= 2.0001 ? 2 : f <= 5.0001 ? 5 : 10) * p);
}
/** Grid lines about 45 pixels apart. */
export const stepFor = (span: number, pixels: number) => nice(span / Math.max(2, Math.floor(pixels / 45)));
export function ticks([a, b]: Range, step: number): number[] {
  const out: number[] = []; if (!(step > 0) || (b - a) / step > 200) return out;
  for (let i = Math.ceil(a / step - 1e-6); i * step <= b + step * 1e-6; i++) out.push(clean(i * step) || 0);
  return out;
}
/** Every label on an axis has the same number of decimals. */
export function label(v: number, step: number): string {
  const big = Math.abs(v);
  if (v !== 0 && (big >= 1e9 || step < 1e-5)) return v.toExponential(Math.min(4, Math.max(0, Math.floor(Math.log10(big)) - Math.floor(Math.log10(step))))).replace('e+', 'e');
  if (step >= 1e5) return clean(v / 1e6) + 'M';
  if (step >= 1e3) return clean(v / 1e3) + 'k';
  return v.toFixed(Math.max(0, -Math.floor(Math.log10(step) + 1e-9)));
}

/** `low` and `high` are old edges worth keeping. They get no extra room. */
function fit(lo: number, hi: number, pixels: number, low = Infinity, high = -Infinity): Range {
  if (!(lo <= hi)) return [0, 1];
  let pad = (hi - lo) * 0.05;
  // A flat line gets room around it, in proportion to its size.
  if (hi - lo <= Math.max(Math.abs(lo), Math.abs(hi)) * 1e-9) pad = lo === 0 ? 1 : Math.abs(lo) * 0.05;
  // Rounding out to a grid line can call for a wider grid, so check once more.
  if (lo >= 0 && hi > 0) low = Math.max(0, low);
  if (hi <= 0 && lo < 0) high = Math.min(0, high);
  const l = Math.min(lo - pad, low), h = Math.max(hi + pad, high);
  let step = stepFor(h - l, pixels), a = 0, b = 0;
  for (let i = 0; i < 4; i++) {
    a = Math.floor(l / step + 1e-6) * step; if (lo >= 0 && hi > 0 && a < 0) a = 0; b = Math.ceil(h / step - 1e-6) * step;
    const wider = stepFor(b - a, pixels); if (wider <= step) break; step = wider;
  }
  return [clean(a), clean(b)];
}

export type Auto = { range: Range; since: number | null };
/** Fits the data. Grows at once, but shrinks only after two seconds of spare room, so noise and single spikes don't make it jump. */
export function auto(was: Auto | null, lo: number, hi: number, pixels: number, now: number): Auto {
  const want = fit(lo, hi, pixels); if (!was || !(lo <= hi)) return { range: want, since: null };
  const [a, b] = was.range, tall = b - a, need = want[1] - want[0];
  if (lo < a || hi > b || (a < 0 && lo >= 0 && hi > 0 && a > -tall * 0.6)) {
    const both = fit(lo, hi, pixels, a, b);
    return { range: both[1] - both[0] <= need * 2 ? both : want, since: null };
  }
  if (need >= tall * 0.6) return { range: was.range, since: null };
  if (was.since == null) return { range: was.range, since: now };
  return now - was.since < 2000 ? was : { range: want, since: null };
}

/** Stays put while the data fits. When it leaves, the window moves by whole grid steps and centres on it, so a value sitting on an edge can't make it flip. */
export function steady(was: Range | null, height: number, lo: number, hi: number, newest: number | null): Range {
  const step = nice(height / 5), same = was && Math.abs(was[1] - was[0] - height) <= height * 1e-6;
  const fits = hi - lo <= height;
  // Data taller than the window: follow the newest value and let the rest run off the edge.
  if (!fits) { lo = hi = newest ?? (lo + hi) / 2; }
  if (!(lo <= hi)) return same ? was : [0, clean(height)];
  if (same && lo >= was[0] && hi <= was[1]) return was;
  let a = Math.round(((lo + hi) / 2 - height / 2) / step) * step;
  if (lo < a) a = Math.floor(lo / step + 1e-9) * step; else if (hi > a + height) a = Math.ceil((hi - height) / step - 1e-9) * step;
  return [clean(a), clean(a + height)];
}

/** Zoom around a point that stays where it is. A factor over 1 zooms out. */
export function zoom([a, b]: Range, factor: number, at: number): Range {
  const tall = (b - a) * factor, least = Math.max(1e-12, Math.max(Math.abs(a), Math.abs(b)) * 1e-9);
  if (!isFinite(tall) || tall < least || tall > 1e300) return [a, b];
  return [at - (at - a) * factor, at + (b - at) * factor];
}
