import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Minus, Plus, X, RotateCcw, Copy, Check, Send, LineChart } from 'lucide-react';
import './panels.css';
import { S, useStore, show, exact, last, used, edited, unsaved, full, draft, save, meant, isNum, cmd, changed, isDemo, coming, gesture, type Constant, type Val } from './store';
import { color, dragSignal } from './Graph';
import { copy, Empty, Find, useMenu, type Item } from './bits';
import { plus, step, stride } from './calc';
export { copy } from './bits';
export { Runs } from './Runs';
export { Logs } from './Logs';

export type GraphRef = { id: string; title: string; signals: string[] };
const abc = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;

export function Signals({ open, graphs, add }: { open: (n: string) => void; graphs: () => GraphRef[]; add: (graph: string, n: string) => void }) {
  useStore(); const [q, setQ] = useState('');
  const names = [...S.cols.keys()].filter(n => n.toLowerCase().includes(q.trim().toLowerCase())).sort(abc), groups = [...new Set(names.map(n => n.split('/')[0]))].sort(abc);
  const items = (n: string): Item[] => { const l = graphs().filter(g => !g.signals.includes(n)); return [{ label: 'New graph', icon: <LineChart size={14} />, run: () => open(n) }, ...(l.length ? [{ head: 'Add to' }, ...l.map(g => ({ label: g.title, icon: <Plus size={14} />, run: () => add(g.id, n) }))] : []), { label: 'Copy name', icon: <Copy size={14} />, run: () => copy(n, `Copied ${n}`) }]; };
  const menu = useMenu(items);
  return <><Find hint="Find a signal" q={q} set={setQ} />
    <div className="scroll">{groups.map(g => <section key={g}><h3>{g}</h3>{names.filter(n => n.split('/')[0] === g).map(n =>
      <button key={n} className="sig" aria-haspopup="menu" draggable={!matchMedia('(pointer: coarse)').matches} onDragStart={e => dragSignal(e, n)} onClick={() => { if (!menu.held()) open(n); }} {...menu.on(n)}
        title="Click for a new graph, drag it anywhere, or right click for more"><i style={{ background: color(n) }} /><span>{n.split('/').slice(1).join('/') || n}</span><b>{show(last(n))}</b></button>)}</section>)}
      {!names.length && <Empty>{q ? 'No signal has that name.' : <>No signals yet. In your loop, call <code>KDash.put("arm/angle", angle)</code> and then <code>KDash.update()</code>.</>}</Empty>}</div>
    {menu.shown}</>;
}

function Row({ c }: { c: Constant }) {
  const typed = S.drafts.get(c.id) ?? null, [inside, setInside] = useState(false), [, poke] = useState(0), setTyped = (t: string | null) => { draft(c, t); poke(n => n + 1); }, box = useRef<HTMLInputElement>(null), clicked = useRef(false);
  const drag = useRef<{ x: number; v: number; by: number } | null>(null), pace = useRef({ size: 0, by: 0, at: 0 });
  const changedNow = c.value !== c.start, num = isNum(c), bad = typed != null && meant(c, typed) == null, whole = c.type === 'int', shown = typed ?? (inside ? full(coming(c)) : show(coming(c)));
  const set = (x: Val, how?: { by?: number; say?: boolean }) => { x = whole && typeof x === 'number' ? Math.round(x) : x; if (x === coming(c) || cmd.set(c.id, x, how)) setTyped(null); };
  // Selected again after each change, so typing replaces the whole number.
  useLayoutEffect(() => { if (typed == null && inside && document.activeElement === box.current) box.current!.select(); }, [shown, typed, inside]);
  /** The step stays the same while you keep pressing, so up then down always ends where it began. */
  const bump = (d: number) => {
    const p = pace.current, from = typed == null || bad ? coming(c) as number : meant(c, typed) as number, t = Date.now();
    if (t - p.at > 3000 || !p.size) p.size = whole ? 1 : step(from || c.start as number); if (t - p.at > 800 || !p.by) p.by = gesture(); p.at = t;
    set(plus(from, whole ? Math.sign(d) * Math.max(1, Math.abs(d)) : d * p.size), { by: p.by });
  };
  const times = (e: { shiftKey: boolean; altKey: boolean }) => e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
  return <div className={'row' + (typed != null ? ' unsaved' : changedNow ? ' mod' : '')}>
    <span className={'nm' + (num ? ' drag' : '')} title={typed != null ? `${c.name} is unsaved. The robot still has ${full(c.value) || 'nothing'}.` : num ? `${c.name}. Drag sideways to change.` : c.id}
      onPointerDown={e => { if (num && e.button === 0) { drag.current = { x: e.clientX, v: coming(c) as number, by: gesture() }; e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerMove={e => { const d = drag.current; if (!d) return; const k = Math.trunc((e.clientX - d.x) / 4); if (!k) return; d.x += k * 4; const by = k * (whole ? Math.max(1, times(e)) : times(e) * stride(d.v || c.start as number)); d.v = plus(d.v, by); set(d.v, { by: d.by }); }}
      onLostPointerCapture={() => { drag.current = null; }}><i className="dot" />{c.name}{typed != null && <small>Robot has {show(c.value) || 'nothing'}</small>}</span>
    {typed == null && changedNow && <button className="ic was" title={`Back to ${show(c.start)}, as in the code`} aria-label={`Set ${c.name} back to ${show(c.start)}`} onClick={() => set(c.start, { say: true })}><RotateCcw size={12} />{show(c.start)}</button>}
    {c.type === 'bool' ? <button role="switch" aria-checked={!!c.value} aria-label={c.name} className="switch" onClick={() => set(!c.value)}><i /></button>
      : c.type === 'enum' ? <select aria-label={c.name} value={String(c.value)} onChange={e => set(e.target.value)}>{c.options!.map(o => <option key={o}>{o}</option>)}</select>
      : <span className={'num' + (bad ? ' bad' : '')}>{typed != null ? <button tabIndex={-1} aria-label={`Discard ${c.name}`} title="Discard (Esc)" onClick={() => setTyped(null)}><X size={12} /></button> : num && <button tabIndex={-1} aria-label={`Lower ${c.name}`} onClick={e => bump(-times(e))}><Minus size={12} /></button>}
          <input ref={box} aria-label={c.name} value={shown} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" data-undo={typed == null ? 'page' : undefined} title={num ? 'Enter saves it to the robot. Up and down change it at once. Shift is 10x, Alt is 0.1x. Maths like 1/80 works.' : undefined}
            onPointerDown={() => { clicked.current = document.activeElement !== box.current; }} onMouseUp={e => { const t = e.currentTarget; if (clicked.current && t.selectionStart === t.selectionEnd) { e.preventDefault(); t.select(); } clicked.current = false; }}
            onFocus={e => { pace.current.at = 0; flushSync(() => setInside(true)); e.target.select(); }} onChange={e => { pace.current.at = 0; S.drafts.set(c.id, e.target.value); poke(n => n + 1); changed(); }} onBlur={() => { if (typed != null) setTyped(typed); setInside(false); }}
            onKeyDown={e => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter') { pace.current.at = 0; save(c); poke(n => n + 1); e.currentTarget.select(); } else if (e.key === 'Escape') { e.preventDefault(); const t = e.currentTarget; flushSync(() => setTyped(null)); t.blur(); } else if (num && !e.metaKey && !e.ctrlKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); bump((e.key === 'ArrowUp' ? 1 : -1) * times(e)); } }} />
          {typed != null ? <button tabIndex={-1} className="ok" aria-label={`Save ${c.name}`} title="Save to the robot (Enter)" disabled={bad} onClick={() => save(c)}><Check size={13} /></button> : num && <button tabIndex={-1} aria-label={`Raise ${c.name}`} onClick={e => bump(times(e))}><Plus size={12} /></button>}</span>}
  </div>;
}

/** As you would write it in the class. A bare 0.1 doesn't fit a float, and 3000000000 doesn't fit an int. */
const literal = (c: Constant, v: Val) => v == null ? 'null' : c.type === 'text' ? JSON.stringify(v) : c.type === 'enum' ? `${c.java}.${v}` : c.java === 'float' ? `${v}f` : c.java === 'long' ? `${v}L` : c.type === 'num' && Number.isInteger(v) && !String(v).includes('e') ? `${v}.0` : String(v);

/** So a closed group still shows that something in it is waiting or changed. */
const Marks = ({ rows }: { rows: Constant[] }) => { const u = rows.filter(c => S.drafts.has(c.id)).length, m = rows.filter(c => !S.drafts.has(c.id) && c.value !== c.start).length; return <>{u > 0 && <em className="unsaved"><i className="dot" />{u} unsaved</em>}{m > 0 && <em className="mod"><i className="dot" />{m} changed</em>}</>; };

export function Tune() {
  useStore(); const [all, setAll] = useState(false), [q, setQ] = useState('');
  const mine = S.constants.filter(used), near = S.uses[S.op] ?? [], rank = new Map(near.map((f, i) => [f, i])), scoped = !all && !!S.op, hit = (c: Constant) => c.id.toLowerCase().includes(q.trim().toLowerCase()),
    list = (scoped ? [...mine].sort((a, b) => (rank.get(a.owner) ?? 1e9) - (rank.get(b.owner) ?? 1e9)) : S.constants).filter(hit), groups = [...new Set(list.map(c => c.group))], ed = edited(), wait = unsaved();
  const java = () => copy(ed.map(c => { const [cls, field] = c.owner.split('#'), rest = c.id.slice(c.group.length + 1 + field.length); return `${cls.split('.').pop()!.replace('$', '.')}.${field}${rest} = ${literal(c, c.value)}; // was ${literal(c, c.start)}`; }).join('\n'), 'Copied as Java');
  return <><div className="seg" role="tablist"><button role="tab" aria-selected={!all} onClick={() => setAll(false)}>This OpMode{S.op ? ` (${mine.length})` : ''}</button><button role="tab" aria-selected={all} onClick={() => setAll(true)}>All ({S.constants.length})</button></div>
    {S.constants.length > 12 && <div className="bar"><Find hint="Find a constant" q={q} set={setQ} /></div>}
    <div className="scroll">{groups.map((g, i) => { const rows = list.filter(c => c.group === g); return <details key={g + !!q + all + S.op} open={!!q || list.length <= 24 || (scoped && i < 2)}><summary><span className="g">{g} <span>({rows.length})</span></span><Marks rows={rows} /></summary>{rows.map(c => <Row key={c.id} c={c} />)}</details>; })}
      {!list.length && <Empty>{q ? <>Nothing matches "{q}".</> : S.constants.length ? <>{S.op} doesn't use any tunable constants.</> : <>Put <code>@KTune</code> on a class and its public static fields show up here.</>}</Empty>}</div>
    {wait.length > 0 && <footer className="unsaved"><p><i className="dot" />{wait.length} unsaved. The robot is still using the old {wait.length === 1 ? 'value' : 'values'}.</p><div><button className="btn" onClick={() => wait.forEach(save)}><Check size={14} />Save {wait.length === 1 ? 'it' : `all ${wait.length}`} to the robot</button><button className="btn ghosty" onClick={() => { S.drafts.clear(); changed(); }}>Discard</button></div></footer>}
    {ed.length > 0 && <footer className="mod"><p><i className="dot" />{ed.length} on the robot but not in your code. Lost when the robot restarts.</p><button className="btn" onClick={java}><Copy size={14} />Copy as Java</button></footer>}</>;
}

const SETUP = 'claude mcp add k-dash -- node dash/agent/server.mjs';
export function Agent() {
  useStore(); const [text, setText] = useState(''), box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 1e9); }, [S.chat.length]);
  const ask = (t: string) => { if (t.trim()) { cmd.chat(t.trim()); setText(''); } };
  const need = !isDemo && S.agent && !S.code;
  return <><div className="scroll chat" ref={box}>
      {!S.agent && <div className="setup"><h3>Use your own agent</h3><p>Run this once on your laptop, in this repo. Then start Claude Code and say "wait for K Dash questions".</p><button className="cmd" onClick={() => copy(SETUP, 'Copied')}><code>{SETUP}</code><Copy size={14} /></button><p>Your laptop needs internet too. Plug into the hub by USB so your Wi-Fi stays free.</p><p>No agent? Use Copy to agent at the top and paste it anywhere.</p></div>}
      {need && <form className="setup" onSubmit={e => { e.preventDefault(); S.code = new FormData(e.currentTarget).get('c') as string; sessionStorage.setItem('k-code', S.code); changed(); }}><h3>Type the code from your agent</h3><p>Ask it: "what is the K Dash code?" This stops anyone else on the robot's Wi-Fi from talking to it.</p><input name="c" required inputMode="numeric" pattern="\d{6}" placeholder="6 digits" autoComplete="off" /><button className="btn main">Connect</button></form>}
      {S.agent && !need && !S.chat.length && <div className="setup"><h3>{isDemo ? 'Scripted example' : 'Agent connected'}</h3><p>It can read signals, constants and logs. It can suggest a change, but only you can apply it. It can't start the robot.</p>{!isDemo && <p>No answer? Tell it "check K Dash". Waiting doesn't use tokens.</p>}<button className="btn" onClick={() => ask('Why does the speed settle below the target?')}>Why does the speed settle below the target?</button></div>}
      {S.chat.map((m, i) => m.from === 'propose' ? <div className="prop" key={i}><p>{m.why}</p><div><code>{m.id}</code><span>{exact(m.old)}</span><b>{exact(m.to)}</b></div>{m.done ? <em>{m.done === 'applied' ? <><Check size={14} />Applied</> : 'Dismissed'}</em> : <div><button className="btn main" onClick={() => { m.sent = S.link === 'live'; cmd.set(m.id, m.to, { say: true }); changed(); }}>Apply</button><button className="btn" onClick={() => { m.done = 'dismissed'; changed(); }}>Dismiss</button></div>}</div>
        : <p key={i} className={'m ' + m.from}>{m.from === 'read' ? `Read ${m.text}` : m.text}</p>)}
    </div>
    {S.agent && !need && <form className="ask" onSubmit={e => { e.preventDefault(); ask(text); }}><textarea rows={2} aria-label="Ask about this run" placeholder="Ask about this run" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(text); } }} /><button className="ic" aria-label="Send" disabled={!text.trim()}><Send size={16} /></button></form>}</>;
}

/** 3.66 m field from above. +x is up and +y is left, like the FTC field frame. */
export function Field() {
  useStore(); const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = c.current!, box = el.parentElement!, n = Math.min(box.clientWidth, box.clientHeight) - 16, d = devicePixelRatio; if (n < 40) return;
    el.width = el.height = n * d; el.style.width = el.style.height = n + 'px';
    const g = el.getContext('2d')!, k = n / 3.66, X = (y: number) => n / 2 - y * k, Y = (x: number) => n / 2 - x * k; g.scale(d, d);
    g.fillStyle = '#1f1f1f'; g.fillRect(0, 0, n, n); g.strokeStyle = '#2c2c2c'; for (let i = 0; i <= 6; i++) { const p = i * n / 6; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, n); g.moveTo(0, p); g.lineTo(n, p); g.stroke(); }
    const x = S.cols.get('pose/x'), y = S.cols.get('pose/y'); if (!x || !y) return;
    g.strokeStyle = '#7cc8ff'; g.lineWidth = 2; g.beginPath(); let pen = false;
    for (let i = Math.max(0, x.length - 1500); i < x.length; i++) if (x[i] != null && y[i] != null) { pen ? g.lineTo(X(y[i]!), Y(x[i]!)) : g.moveTo(X(y[i]!), Y(x[i]!)); pen = true; }
    g.stroke();
    const px = last('pose/x'), py = last('pose/y'), h = last('pose/heading') ?? 0; if (px == null || py == null) return;
    g.save(); g.translate(X(py), Y(px)); g.rotate(-h); const s = 0.45 * k; g.fillStyle = '#ededed'; g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, 5); g.fill(); g.fillStyle = '#191919'; g.beginPath(); g.moveTo(0, -s * 0.34); g.lineTo(s * 0.18, -s * 0.04); g.lineTo(-s * 0.18, -s * 0.04); g.fill(); g.restore();
  });
  return <div className="field"><canvas ref={c} aria-label="Field seen from above" />{last('pose/x') == null && <p className="hint">Call <code>KDash.pose(x, y, heading)</code> to see the robot here.</p>}</div>;
}
