import { useEffect, useRef, useState } from 'react';
import { S, isDemo } from './store';
import { still } from './bits';
import { frame } from './guy-frames.js';

const SAYS: Record<string, string> = { thinking: 'Thinking', reading: 'Reading', stuck: 'No robot', connecting: 'Connecting' };
const applied = () => S.chat.filter(m => m.from === 'propose' && m.done === 'applied').length;

/** The little agent on top of the ask box. It only shows what K Dash really knows: the link, the chat and the battery. */
export function Guy({ typing }: { typing: boolean }) {
  const box = useRef<HTMLCanvasElement>(null), [brief, setBrief] = useState(''), [slow, setSlow] = useState(false);
  const m = S.chat.at(-1), n = S.chat.length, yes = applied(), seen = useRef({ n, yes });
  // Things that happen once, such as an answer coming in, show for a moment.
  useEffect(() => {
    const was = seen.current; seen.current = { n, yes }; setSlow(false);
    const now = yes > was.yes ? 'done' : n > was.n && m?.from === 'agent' ? 'answering' : n > was.n && m?.from === 'error' ? 'stuck' : ''; setBrief(now);
    const a = now ? setTimeout(() => setBrief(''), 2200) : 0, b = setTimeout(() => setSlow(true), 90000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [n, yes]);
  const setting = S.chat.some(p => p.from === 'propose' && p.sent && !p.done), wait = !slow && (m?.from === 'you' ? 'thinking' : m?.from === 'read' ? 'reading' : '');
  const act = S.link === 'lost' ? 'stuck' : S.link === 'connecting' ? 'connecting' : brief || (setting ? 'tuning' : wait || (typing ? 'listening' : S.battery != null && S.battery < 11.5 && !isDemo ? 'battery' : 'idle'));
  useEffect(() => {
    const c = box.current!, g = c.getContext('2d')!, k = Math.max(2, Math.round(3 * devicePixelRatio)), from = performance.now(); c.width = c.height = 24 * k;
    const color = getComputedStyle(c).color, draw = (s: number) => { g.clearRect(0, 0, c.width, c.height); frame(act, s, s, color, [0, 0], (x, y, w, h, col) => { g.fillStyle = col; const l = Math.round(x * k), u = Math.round(y * k); g.fillRect(l, u, Math.max(1, Math.round((x + w) * k) - l), Math.max(1, Math.round((y + h) * k) - u)); }); };
    draw(still() ? 1 : 0); if (still()) return;
    const every = setInterval(() => { if (!document.hidden) draw((performance.now() - from) / 1000); }, 70); return () => clearInterval(every);
  }, [act]);
  return <div className="guy" data-act={act} aria-hidden><span>{act === 'stuck' && S.link !== 'lost' ? '' : SAYS[act]}</span><canvas ref={box} /></div>;
}
