import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Minus, Plus, RotateCcw, Copy, Check, Download, Layers, Trash2, Send, Search } from 'lucide-react';
import { S, useStore, show, exact, last, used, edited, cmd, toast, changed, isDemo, type Constant, type Val, type Run, type Log } from './store';
import { color, DRAG } from './Graph';
import { isSystem } from '../../agent/logs.mjs';

export async function copy(text: string, said: string) {
  try { await navigator.clipboard.writeText(text); }
  catch { // The hub's page isn't https, so browsers hide the clipboard. This older way still works.
    const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove();
    if (!ok) return toast('Your browser blocked copying');
  }
  toast(said);
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="empty">{children}</p>;

export function Signals({ open }: { open: (n: string) => void }) {
  useStore(); const [q, setQ] = useState('');
  const names = [...S.cols.keys()].filter(n => n.toLowerCase().includes(q.toLowerCase())), groups = [...new Set(names.map(n => n.split('/')[0]))];
  return <><label className="find"><Search size={14} /><input placeholder="Find a signal" value={q} onChange={e => setQ(e.target.value)} /></label>
    <div className="scroll">{groups.map(g => <section key={g}><h3>{g}</h3>{names.filter(n => n.split('/')[0] === g).map(n =>
      <button key={n} className="sig" draggable onDragStart={e => e.dataTransfer.setData(DRAG, n)} onClick={() => open(n)} title="Click for a new graph, or drag onto one"><i style={{ background: color(n) }} /><span>{n.split('/').slice(1).join('/') || n}</span><b>{show(last(n))}</b></button>)}</section>)}
      {!names.length && <Empty>{q ? 'No signal has that name.' : <>No signals yet. In your loop, call <code>KDash.put("arm/angle", angle)</code> and then <code>KDash.update()</code>.</>}</Empty>}</div></>;
}

const step = (v: number) => v === 0 ? 0.01 : 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1);

function Row({ c }: { c: Constant }) {
  const [text, setText] = useState<string | null>(null), drag = useRef<{ x: number; v: number } | null>(null), opened = useRef<string | null>(null);
  const changedNow = c.value !== c.start, num = c.type === 'num' || c.type === 'int', v = c.value as number;
  const set = (x: Val) => cmd.set(c.id, typeof x === 'number' ? (c.type === 'int' ? Math.round(x) : x) : x), tidy = (x: number) => +x.toPrecision(c.type === 'int' ? 16 : 8);
  // Only what was typed is sent. Visiting a box must never change the robot.
  const commit = () => { if (text == null || text === opened.current) return setText(null); opened.current = text; if (num) { const n = Number(text); if (text.trim() === '' || !Number.isFinite(n)) toast(`${c.name} needs a number`); else if (n !== v) set(n); } else if (text !== c.value) set(text); setText(null); };
  const bump = (d: number) => set(tidy(v + d * (c.type === 'int' ? 1 : step(v || c.start as number))));
  return <div className={'row' + (changedNow ? ' mod' : '')}>
    <span className={'nm' + (num ? ' drag' : '')} title={num ? 'Drag sideways to change' : c.id}
      onPointerDown={e => { if (num) { drag.current = { x: e.clientX, v }; e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerMove={e => { const d = drag.current; if (d) { const k = Math.round((e.clientX - d.x) / 4), n = k ? tidy(d.v + k * (c.type === 'int' ? 1 : step(d.v || c.start as number))) : d.v; if (n !== v) set(n); } }}
      onLostPointerCapture={() => { drag.current = null; }}>{c.name}</span>
    {changedNow && <button className="ic was" title={`Back to ${show(c.start)}`} aria-label={`Set ${c.name} back to ${show(c.start)}`} onClick={() => set(c.start)}><RotateCcw size={12} />{show(c.start)}</button>}
    {c.type === 'bool' ? <button role="switch" aria-checked={!!c.value} aria-label={c.name} className="switch" onClick={() => set(!c.value)}><i /></button>
      : c.type === 'enum' ? <select aria-label={c.name} value={String(c.value)} onChange={e => set(e.target.value)}>{c.options!.map(o => <option key={o}>{o}</option>)}</select>
      : <span className="num">{num && <button aria-label={`Lower ${c.name}`} onClick={() => bump(-1)}><Minus size={12} /></button>}
          <input aria-label={c.name} value={text ?? show(c.value)} onFocus={e => { flushSync(() => setText(opened.current = c.value == null ? '' : String(c.value))); e.target.select(); }} onChange={e => setText(e.target.value)} onBlur={commit}
            onKeyDown={e => { if (e.key === 'Enter') { commit(); e.currentTarget.blur(); } if (e.key === 'Escape') { setText(null); const t = e.currentTarget; requestAnimationFrame(() => t.blur()); } if (num && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); setText(opened.current = null); bump(e.key === 'ArrowUp' ? 1 : -1); } }} />
          {num && <button aria-label={`Raise ${c.name}`} onClick={() => bump(1)}><Plus size={12} /></button>}</span>}
  </div>;
}

/** As you would write it in the class. A bare 0.1 doesn't fit a float, and 3000000000 doesn't fit an int. */
const literal = (c: Constant, v: Val) => v == null ? 'null' : c.type === 'text' ? JSON.stringify(v) : c.type === 'enum' ? `${c.java}.${v}` : c.java === 'float' ? `${v}f` : c.java === 'long' ? `${v}L` : c.type === 'num' && Number.isInteger(v) && !String(v).includes('e') ? `${v}.0` : String(v);

export function Tune() {
  useStore(); const [all, setAll] = useState(false), [q, setQ] = useState('');
  const mine = S.constants.filter(used), near = S.uses[S.op] ?? [], rank = new Map(near.map((f, i) => [f, i])), scoped = !all && !!S.op, hit = (c: Constant) => c.id.toLowerCase().includes(q.trim().toLowerCase()),
    list = (scoped ? [...mine].sort((a, b) => (rank.get(a.owner) ?? 1e9) - (rank.get(b.owner) ?? 1e9)) : S.constants).filter(hit), groups = [...new Set(list.map(c => c.group))], ed = edited();
  const java = () => copy(ed.map(c => { const [cls, field] = c.owner.split('#'), rest = c.id.slice(c.group.length + 1 + field.length); return `${cls.split('.').pop()!.replace('$', '.')}.${field}${rest} = ${literal(c, c.value)}; // was ${literal(c, c.start)}`; }).join('\n'), 'Copied as Java');
  return <><div className="seg" role="tablist"><button role="tab" aria-selected={!all} onClick={() => setAll(false)}>This OpMode{S.op ? ` ${mine.length}` : ''}</button><button role="tab" aria-selected={all} onClick={() => setAll(true)}>All {S.constants.length}</button></div>
    {S.constants.length > 12 && <div className="bar"><label className="find"><Search size={14} /><input placeholder="Find a constant" value={q} onChange={e => setQ(e.target.value)} /></label></div>}
    <div className="scroll">{groups.map((g, i) => { const rows = list.filter(c => c.group === g); return <details key={g + !!q + all + S.op} open={!!q || list.length <= 24 || (scoped && i < 2)}><summary>{g}<span>{rows.length}</span></summary>{rows.map(c => <Row key={c.id} c={c} />)}</details>; })}
      {!list.length && <Empty>{q ? <>Nothing matches "{q}".</> : S.constants.length ? <>{S.op} doesn't use any tunable constants.</> : <>Put <code>@KTune</code> on a class and its public static fields show up here.</>}</Empty>}</div>
    {ed.length > 0 && <footer><p>{ed.length === 1 ? '1 change' : `${ed.length} changes`}, lost when the robot restarts</p><button className="btn" onClick={java}><Copy size={14} />Copy as Java</button></footer>}</>;
}

function csv(r: Run) {
  const n = [...r.cols.keys()], rows = r.t.map((t, i) => [((t - r.t0) / 1000).toFixed(3), ...n.map(k => r.cols.get(k)![i] ?? '')].join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([['seconds', ...n].join(',') + '\n' + rows.join('\n')], { type: 'text/csv' })); a.download = `${r.op.replace(/\W+/g, '-')}-run-${r.n}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

export function Runs() {
  useStore();
  return <div className="scroll">{S.runs.map(r => { const on = S.ghost === r.n, mod = r.constants.filter(c => c.value !== c.start); return <div className={'run' + (on ? ' on' : '')} key={r.n}>
      <b>Run {r.n}</b><span>{r.op}, {((r.t.at(-1)! - r.t0) / 1000).toFixed(0)} s</span>
      {mod.length > 0 && <code>{mod.map(c => `${c.name} ${show(c.value)}`).join(', ')}</code>}
      <div><button className="btn" aria-pressed={on} onClick={() => { S.ghost = on ? null : r.n; changed(); }}><Layers size={14} />{on ? 'Hide' : 'Compare'}</button><button className="ic" title="Save as CSV" aria-label="Save as CSV" onClick={() => csv(r)}><Download size={15} /></button><button className="ic" title="Delete" aria-label="Delete run" onClick={() => { S.runs = S.runs.filter(x => x !== r); if (on) S.ghost = null; changed(); }}><Trash2 size={15} /></button></div>
    </div>; })}
    {!S.runs.length && <Empty>Each run is kept here when the OpMode stops. Compare one to see it faintly behind the live graph.</Empty>}</div>;
}

export function Logs() {
  useStore(); const [q, setQ] = useState(''), [lvl, setLvl] = useState(''), [all, setAll] = useState(false), end = useRef<HTMLDivElement>(null), stick = useRef(true);
  const l: Log[] = [], want = q.toLowerCase();
  for (let i = S.logs.length - 1; i >= 0 && l.length < 500; i--) { const x = S.logs[i]; if ((!lvl || lvl.includes(x.level)) && (all || !isSystem(x)) && (!want || (x.tag + ' ' + x.text).toLowerCase().includes(want))) l.push(x); }
  l.reverse();
  useEffect(() => { if (stick.current) end.current?.scrollTo(0, 1e9); });
  return <><div className="bar"><label className="find"><Search size={14} /><input placeholder="Search the log" value={q} onChange={e => setQ(e.target.value)} /></label><select aria-label="Level" value={lvl} onChange={e => setLvl(e.target.value)}><option value="">Everything</option><option value="WE">Warnings and errors</option><option value="E">Errors</option></select><label className="tick"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />System lines</label></div>
    <div className="scroll logs" ref={end} onScroll={e => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 30; }}>{l.map((x, i) => <div key={i} className={'l' + x.level}><span>{(x.t / 1000).toFixed(2)}</span><b>{x.tag}</b><p>{x.text}</p>{x.n > 1 && <em title={`${x.n} lines like this in a row. This is the last one.`}>×{x.n}</em>}</div>)}{!l.length && <Empty>Nothing to show.</Empty>}</div></>;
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
      {S.chat.map((m, i) => m.from === 'propose' ? <div className="prop" key={i}><p>{m.why}</p><div><code>{m.id}</code><span>{exact(m.old)}</span><b>{exact(m.to)}</b></div>{m.done ? <em>{m.done === 'applied' ? <><Check size={14} />Applied</> : 'Dismissed'}</em> : <div><button className="btn main" onClick={() => { m.sent = S.link === 'live'; cmd.set(m.id, m.to); changed(); }}>Apply</button><button className="btn" onClick={() => { m.done = 'dismissed'; changed(); }}>Dismiss</button></div>}</div>
        : <p key={i} className={'m ' + m.from}>{m.from === 'read' ? `Read ${m.text}` : m.text}</p>)}
    </div>
    {S.agent && !need && <form className="ask" onSubmit={e => { e.preventDefault(); ask(text); }}><textarea rows={2} placeholder="Ask about this run" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(text); } }} /><button className="ic" aria-label="Send" disabled={!text.trim()}><Send size={16} /></button></form>}</>;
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
