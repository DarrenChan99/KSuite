import { useEffect, useRef, useState } from 'react';
import { S, changed } from './store';
import { copy } from './bits';
import { prompt } from './prompt';
import './copy.css';

/** Copies the run and a question, for any agent. No MCP needed. */
export async function give(question = '') {
  const text = prompt(question), n = text.length / 4; // Four characters a token is a common rule of thumb.
  if (await copy(text, `Copied, about ${n < 1000 ? Math.ceil(n / 100) * 100 : (n / 1000).toFixed(1) + 'k'} tokens. Paste it to your agent.`)) { S.copied++; changed(); }
}

const W = 100, H = 24;
/** The end of a signal that moves, as a line. It is your run that flies to the agents, not a drawing of one. */
function trace() {
  for (const name of S.names) {
    const v = (S.cols.get(name) ?? []).slice(-240).filter((x): x is number => typeof x === 'number' && Number.isFinite(x)), lo = Math.min(...v), hi = Math.max(...v);
    if (v.length < 12 || hi - lo < 1e-9) continue;
    return Array.from({ length: 40 }, (_, i) => `${(i / 39 * W).toFixed(1)},${(H - 4 - (v[Math.round(i / 39 * (v.length - 1))] - lo) / (hi - lo) * (H - 8)).toFixed(1)}`).reverse().join(' ');
  }
  return `${W},${H / 2} 0,${H / 2}`;
}
/** Where each pixel of the burst goes, in px from the middle of the circles. */
const BITS = [[-30, -13], [-19, -21], [-3, -23], [14, -20], [27, -12], [-24, 15], [-6, 21], [12, 20], [28, 12]];

export function CopyToAgent() {
  // The effect belongs to a copy that worked. A browser can refuse, and then nothing here moves.
  const had = useRef(S.copied), [fly, setFly] = useState({ n: 0, on: false, line: '' });
  useEffect(() => {
    if (S.copied === had.current) return; had.current = S.copied;
    setFly({ n: S.copied, on: true, line: trace() });
    const t = setTimeout(() => setFly(f => ({ ...f, on: false })), 2200); return () => clearTimeout(t);
  }, [S.copied]);
  return <button className={'k-copy tight' + (fly.on ? ' did' : '')} aria-label="Copy to agent" title="Copy this run for any agent" onClick={() => give()}>
    <span className="who" key={'w' + fly.n}>{['claude', 'codex', 'antigravity'].map(l => <span key={l}><img src={`./logos/${l}.svg`} alt="" /></span>)}{fly.on && BITS.map(([x, y], i) => <i key={i} style={{ '--x': `${x}px`, '--y': `${y}px` } as React.CSSProperties} />)}</span>
    <em><span>Copy to agent</span><span aria-hidden>Copied</span>{fly.on && <svg key={fly.n} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden><polyline points={fly.line} pathLength={1} /></svg>}</em>
    <svg className="cp" viewBox="0 0 24 24" aria-hidden><g><rect x="8" y="8" width="14" height="14" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></g><path className="tick" d="M4 12.5 9.5 18 20 6.5" pathLength={1} /></svg>
  </button>;
}
