import { S, changed } from './store';

/**
 * The stretch of time on screen. Every graph shares it, so when you go back to look at a dip in speed, power and battery show the same moment.
 * Seconds on the hub's clock. While `live`, the right edge is the newest sample.
 */
export const view = { live: true, span: 15, min: 0, max: 15 };
export const SHORTEST = 0.1, LONGEST = 600;
const end = () => (S.t.at(-1) ?? 0) / 1000, begin = () => (S.t[0] ?? 0) / 1000;
/** Samples kept from the moment you stopped following, because the page forgets old ones while you are looking at them. */
export let kept: { t: number[]; cols: typeof S.cols } | null = null;

export const now = (): [number, number] => view.live ? [end() - view.span, end()] : [view.min, view.max];
/** 0 on the axis is when the run started. */
export const zero = () => (S.runStart ?? S.runs[0]?.t0 ?? S.t[0] ?? 0) / 1000;

export function freeze() {
  if (!view.live) return;
  [view.min, view.max] = now(); view.live = false;
  kept = { t: S.t.slice(), cols: new Map([...S.cols].map(([k, v]) => [k, v.slice()])) }; changed();
}
export function goLive() { view.live = true; view.span = Math.min(LONGEST, Math.max(SHORTEST, view.span)); kept = null; changed(); }

/** Moving into the newest edge follows it again, like a live video. */
export function show(min: number, max: number) {
  const span = Math.min(LONGEST, Math.max(SHORTEST, max - min)), first = Math.min(begin(), (kept?.t[0] ?? Infinity) / 1000);
  freeze(); view.span = span;
  if (max >= end() && min >= first - span) { goLive(); return; }
  if (min < first - span / 2) { min = first - span / 2; max = min + span; }
  view.min = min; view.max = min + span; changed();
}
export const pan = (seconds: number) => { const [a, b] = now(); show(a + seconds, b + seconds); };
export function zoomTime(factor: number, at: number) {
  const [a, b] = now(), span = Math.min(LONGEST, Math.max(SHORTEST, (b - a) * factor));
  // While following, the newest sample is the edge that must not move.
  if (view.live) { view.span = span; changed(); return; }
  const f = span / (b - a); show(at - (at - a) * f, at + (b - at) * f);
}
export function setSpan(s: number) { if (view.live) { view.span = s; changed(); } else show(view.max - s, view.max); }

/** Where to read samples from for the time on screen. */
export function source() { return kept && S.t.length && kept.t.length && S.t[0] / 1000 > now()[0] && kept.t[0] < S.t[0] ? kept : S; }
export function find(t: number[], ms: number) { let a = 0, b = t.length; while (a < b) { const m = (a + b) >> 1; if (t[m] < ms) a = m + 1; else b = m; } return a; }
