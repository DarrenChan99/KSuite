import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { S, isDemo, type Msg } from './store';
import { loose, play, type Body } from './guy-frames.js';
import './guy.css';

const SAYS: Record<string, string> = { thinking: 'Thinking', stuck: 'No robot', connecting: 'Connecting', asking: 'Your turn', tuning: 'Changing it', sending: 'Copied' };
type Change = Extract<Msg, { from: 'propose' }>;
const applied = () => S.chat.filter((m): m is Change => m.from === 'propose' && m.done === 'applied');
/** The robot now has the very value that was suggested. A change to the same constant from somewhere else doesn't count. */
const landed = (p: Change) => { const v = S.constants.find(c => c.id === p.id)?.value; return v === p.to || typeof v === 'number' && typeof p.to === 'number' && Math.fround(v) === Math.fround(p.to); };
/** The agent's program writes these by itself. They aren't answers. */
const REFUSED = /^(Wrong code|Too many wrong codes)\b/, MISSED = /^Your agent has not picked this up\b/;
/** What the last little agent on the page knew. Typing the code swaps one for another, and that isn't news. */
const knew = { agent: false, link: '', live: Infinity, gone: -Infinity };

/** The little agent. It only shows what K Dash really knows: the link, the chat and the battery. Asleep means no agent is listening. */
export function Guy({ typing = false }: { typing?: boolean }) {
  const box = useRef<HTMLCanvasElement>(null), [brief, setBrief] = useState(''), [slow, setSlow] = useState(false);
  const m = S.chat.at(-1), n = S.chat.length, all = applied(), yes = all.length, seen = useRef({ n, yes, all, missed: false }), body = useRef<Body>(null);
  const missed = m?.from === 'agent' && MISSED.test(m.text);
  // Things that happen once, such as an answer coming in, show for a moment.
  // Before the browser draws. In a later redraw he stands idle first, and on a busy page that redraw can be late.
  useLayoutEffect(() => {
    const was = seen.current, sure = yes > was.yes && all.some(p => !was.all.includes(p) && landed(p)); seen.current = { n, yes, all, missed }; setSlow(false);
    const more = n > was.n, now = sure ? 'done' : more && (m?.from === 'error' || m?.from === 'agent' && REFUSED.test(m.text)) ? 'stuck' : more && m?.from === 'agent' && !missed ? 'answering' : ''; setBrief(now);
    if (sure) body.current?.fx('applied'); else if (was.missed && more && S.agent && (m?.from === 'read' || m?.from === 'propose' || now === 'answering')) body.current?.fx('joined');
    const a = now ? setTimeout(() => setBrief(''), 2200) : 0, b = setTimeout(() => setSlow(true), 90000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [n, yes]);
  // Copied for an agent somewhere else: he throws the box off. S.copied only counts copies that worked.
  const had = useRef(S.copied);
  useEffect(() => { if (S.copied === had.current) return; had.current = S.copied; setBrief('sending'); const t = setTimeout(() => setBrief(''), 2200); return () => clearTimeout(t); }, [S.copied]);
  const open = S.chat.filter(p => p.from === 'propose' && !p.done), setting = open.some(p => p.from === 'propose' && p.sent), wait = !slow && (m?.from === 'you' ? 'thinking' : m?.from === 'read' ? 'reading' : '');
  const code = S.agent && !S.code && !isDemo;
  const act = S.link === 'lost' ? 'stuck' : S.link === 'connecting' ? 'connecting' : brief === 'sending' ? brief : !S.agent ? typing ? 'listening' : 'asleep' : brief || (code ? 'connecting' : setting ? 'tuning' : wait || (typing ? 'listening' : open.length ? 'asking' : missed ? 'asleep' : S.battery != null && S.battery < 11.5 && !isDemo ? 'battery' : 'idle'));
  const says = act === 'stuck' && S.link !== 'lost' ? '' : act === 'asleep' ? S.agent ? 'Not listening' : '' : act === 'connecting' && S.link === 'live' ? 'What is my code?' : act === 'reading' && m?.from === 'read' ? `Reading ${m.text.split(',')[0]}` : SAYS[act];
  useEffect(() => {
    const c = box.current!, k = Math.max(2, Math.round(3 * devicePixelRatio)), color = getComputedStyle(c).color, yard = c.closest<HTMLElement>('.ask,.perch')!;
    // He may go as wide as the ask box and as high as the panel. Measured from his row, which stays put when he moves.
    const room = () => { const y = yard.getBoundingClientRect(), g = c.parentElement!.getBoundingClientRect(), top = (yard.closest('.chat') ?? yard).parentElement!.getBoundingClientRect().top; return { left: Math.min(0, y.left - g.right + 60), right: 12, up: Math.max(0, g.bottom - 54 - top) }; };
    const b = body.current = loose(play(c, () => color, () => [24 * k, k, 0], act === 'sending' ? 'sent' : act), room);
    return () => { b.stop(); body.current = null; };
  }, []);
  useEffect(() => { body.current?.set(act === 'sending' ? 'sent' : act); }, [act]);
  // An agent arrived, or the robot went. Opening the page or the panel isn't either one.
  useEffect(() => {
    const now = performance.now(), here = now - knew.gone < 300; if (S.link !== 'live') knew.live = Infinity; else if (knew.link !== 'live') knew.live = now;
    if (here && knew.link === 'live' && S.link === 'lost') body.current?.fx('lost'); else if (here && S.agent && !knew.agent && now - knew.live > 1500) body.current?.fx('joined');
    knew.agent = S.agent; knew.link = S.link; knew.gone = Infinity; return () => { knew.gone = performance.now(); };
  }, [S.agent, S.link]);
  return <div className="guy" data-act={act} aria-hidden><span>{says}</span><canvas ref={box} /></div>;
}
