import { useState } from 'react';
import { Check, Copy, Plug } from 'lucide-react';
import { S, changed } from './store';
import { copy } from './bits';
import { Guy } from './Guy';
import './connect.css';

const SAY = 'Show me the K Dash code, then wait for my questions.';
/** Any agent that takes MCP servers works. These only differ in how you add one. */
const WHO = {
  claude: { name: 'Claude Code', logo: 'claude', word: 'claude', paste: '' },
  codex: { name: 'Codex', logo: 'codex', word: 'codex', paste: '' },
  antigravity: { name: 'Antigravity', logo: 'antigravity', word: 'other', paste: 'It prints a few lines. In Antigravity open Manage MCP Servers, then View raw config, and paste them there.' },
  other: { name: 'Another agent', logo: '', word: 'other', paste: "It prints a few lines. Paste them into your app's MCP settings. T3 Code, Cursor and most others have one." },
};
type Who = keyof typeof WHO;
/** Which agent you use, and whether it ever connected from this browser. Never an account, a code or a key. */
const KEY = 'k-agent', saved = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { who: v.who in WHO ? v.who as Who : null, done: v.done === true }; } catch { return { who: null, done: false }; } };
const save = (who: Who, done: boolean) => { try { localStorage.setItem(KEY, JSON.stringify({ who, done })); } catch { /* It still works, it just asks again next time. */ } };

const Line = ({ text, code }: { text: string; code?: boolean }) => <button className="cmd" title="Copy" onClick={() => copy(text, 'Copied')}>{code ? <code>{text}</code> : <span>{text}</span>}<Copy size={14} /></button>;
const Step = ({ n, title, done, children }: { n: number; title: string; done?: boolean; children?: React.ReactNode }) => <li className={done ? 'done' : ''}><i>{done ? <Check size={12} strokeWidth={3} /> : n}</i><div><h4>{title}{done && <span className="sr">, done</span>}</h4>{!done && children}</div></li>;

/** Only when the box appears, and not while you are typing somewhere else. Written inside the page it would run at every redraw, and open a phone's keyboard again. */
const arrive = (e: HTMLInputElement | null) => { if (document.activeElement === document.body) e?.focus(); };

/** Three steps from nothing to talking in this panel. `code` means an agent is here and only the code is missing. */
export function Connect({ code }: { code: boolean }) {
  const [me, setMe] = useState(saved), [open, setOpen] = useState(false), w = me.who && WHO[me.who], steps = open || code;
  const pick = (who: Who) => { save(who, false); setMe({ who, done: false }); };
  // The robot serves this page, so its address is where the agent has to look. The usual two it finds by itself.
  const at = ['localhost:8003', '192.168.43.1:8003'].includes(location.host) ? '' : ' ' + location.host;
  const send = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); S.code = new FormData(e.currentTarget).get('c') as string; sessionStorage.setItem('k-code', S.code); if (me.who) save(me.who, true); changed(); };
  return <div className="setup">
    {!steps && <><h3>Ask your agent about this run</h3><p>Type a question below, copy it, and paste it into any agent. The run's numbers and log go with it.</p>
      <button className="btn" onClick={() => setOpen(true)}><Plug size={14} />{w && me.done ? `Connect ${w.name === 'Another agent' ? 'your agent' : w.name}` : 'Or chat right here'}</button></>}
    {steps && <><h3>{code ? 'Your agent is here' : 'Chat with your agent here'}</h3>
      {!code && <><p>{w ? 'K Dash remembers your pick in this browser.' : 'Which one do you use? It keeps its own sign-in, K Dash never sees your account.'}</p>
        <div className="picks" role="group" aria-label="Your agent">{(Object.keys(WHO) as Who[]).map(k => <button key={k} aria-pressed={me.who === k} onClick={() => me.who !== k && pick(k)}>{WHO[k].logo ? <img src={`./logos/${WHO[k].logo}.svg`} alt="" /> : <Plug size={15} />}{WHO[k].name}</button>)}</div></>}
      {(w || code) && <ol className="steps">
        <Step n={1} title={w ? `Add K Dash to ${w.name === 'Another agent' ? 'your agent' : w.name}` : 'Add K Dash to your agent'} done={code || me.done}><p>Once per laptop. Open a terminal in the folder that has <code>kdash.gradle</code> in it.</p>{w && <Line code text={`node agent/connect.mjs ${w.word}${at}`} />}{w?.paste && <p>{w.paste}</p>}</Step>
        <Step n={2} title={code ? 'Start it' : 'Start it and say'} done={code}><Line text={SAY} /><p>Needs internet. Plug the hub in by USB and your Wi-Fi stays free.</p></Step>
        <Step n={3} title="Type the code it shows">{code ? <form onSubmit={send}><div className="perch"><Guy /></div><input name="c" ref={arrive} required inputMode="numeric" pattern="\d{6}" placeholder="6 digits" autoComplete="off" aria-label="Code from your agent" /><button className="btn main">Connect</button><p>Without it, other pages on the robot's Wi-Fi can't talk to your agent.</p></form> : <p>The box shows up here as soon as your agent is found.</p>}</Step>
      </ol>}
      {!code && <div className="foot">{me.done && me.who && <button className="plain" onClick={() => pick(me.who!)}>New laptop? Show step 1</button>}<button className="plain" onClick={() => setOpen(false)}>Just copy and paste instead</button></div>}</>}
  </div>;
}
