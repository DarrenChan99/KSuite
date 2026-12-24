/** The value of a number or simple maths such as 0.0125*2 or 1/80. Null if it isn't one. No eval, so nothing typed can run. */
export function calc(text: string): number | null {
  const s = text.trim(); if (!s || s.length > 200) return null;
  const plain = Number(s); if (!Number.isNaN(plain)) return Number.isFinite(plain) ? plain : null;
  const parts = s.match(/\s+|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[-+*/()]|[^]/gi)!.filter(p => p.trim()); let i = 0;
  const atom = (): number => {
    const p = parts[i++];
    if (p === '-') return -atom(); if (p === '+') return atom();
    if (p === '(') { const v = sum(); return parts[i++] === ')' ? v : NaN; }
    return p && /^[\d.]/.test(p) ? Number(p) : NaN;
  };
  const product = () => { let v = atom(); while (parts[i] === '*' || parts[i] === '/') v = parts[i++] === '*' ? v * atom() : v / atom(); return v; };
  const sum = () => { let v = product(); while (parts[i] === '+' || parts[i] === '-') v = parts[i++] === '+' ? v + product() : v - product(); return v; };
  const v = sum(); if (i < parts.length || !Number.isFinite(v)) return null;
  return +v.toPrecision(15); // 0.1*3 is 0.3, not 0.30000000000000004.
}

/** Digits after the point: 3 for 0.125, 10 for 1.5e-9. */
const places = (v: number) => { const [m, e] = String(v).split('e'); return Math.max(0, (m.split('.')[1]?.length ?? 0) - Number(e ?? 0)); };
/** Adds without the stray digits computers leave behind, and without rounding off any real ones. */
export const plus = (a: number, b: number) => +(a + b).toFixed(Math.min(100, Math.max(places(a), places(b))));

/** One step: 1 for 10 and up, and the second digit for smaller numbers, so 0.0125 moves by 0.001 and not by a whole 1. */
export const step = (v: number) => v === 0 ? 0.01 : Math.abs(v) >= 10 ? 1 : +(10 ** (Math.floor(Math.log10(Math.abs(v))) - 1)).toPrecision(1);
/** Dragging covers more ground, so big numbers move in bigger steps. */
export const stride = (v: number) => v === 0 ? 0.01 : +(10 ** (Math.floor(Math.log10(Math.abs(v))) - 1)).toPrecision(1);
