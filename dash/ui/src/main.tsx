import { Mark } from './mark';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DockviewReact, type AddPanelOptions, type DockviewApi, type IDockviewPanelProps } from 'dockview-react';
import { Activity, SlidersHorizontal, ScrollText, Bot, History, Plus, Square, Play, Power, LineChart, X, Keyboard } from 'lucide-react';
import 'dockview-react/dist/styles/dockview.css';
import 'uplot/dist/uPlot.min.css';
import './style.css';
import { S, useStore, connect, cmd, isDemo, isInside, hush, linger } from './store';
import { Graph, DRAG, dragged } from './Graph';
import { Signals, Tune, Runs, Logs, Agent } from './panels';
import { TILES, tileViews } from './tiles';
import { Menu } from './bits';
import { Help, useKeys, STOP } from './keys';
import { CopyToAgent } from './Copy';

const GraphPanel = (p: IDockviewPanelProps<{ signals: string[] }>) => {
  return <Graph id={p.api.id} signals={p.params.signals ?? []} onChange={s => put(p.api.id, s)} moves={{ others: () => graphs().filter(g => g.id !== p.api.id), move: (n, to) => { if (to) addTo(to, n); else addGraph([n], { referencePanel: p.api.id, direction: 'right' }); leave(p.api.id, n); } }} />;
};
const title = (s: string[]) => s.length ? s.map(n => n.split('/').pop()).join(', ') : 'Graph';
let dock: DockviewApi | null = null, made = Date.now();
type Place = AddPanelOptions['position'];
const graphs = () => (dock?.panels ?? []).filter(p => p.view.contentComponent === 'graph').map(p => ({ id: p.id, title: p.title ?? 'Graph', signals: (p.params?.signals ?? []) as string[] }));
const addGraph = (signals: string[], position?: Place) => dock?.addPanel({ id: `g${made++}`, component: 'graph', title: title(signals), params: { signals }, position });
const put = (id: string, signals: string[]) => { const p = dock?.getPanel(id); p?.api.updateParameters({ signals }); p?.api.setTitle(title(signals)); };
const addTo = (id: string, n: string) => { const g = graphs().find(g => g.id === id); if (!g) return; if (!g.signals.includes(n)) put(id, [...g.signals, n]); dock!.getPanel(id)!.api.setActive(); };
/** A graph whose last signal was moved away goes too. */
const leave = (id: string, n: string) => { const g = graphs().find(g => g.id === id); if (!g) return; const rest = g.signals.filter(s => s !== n); if (rest.length) put(id, rest); else dock!.getPanel(id)!.api.close(); };
/** Dropped in the middle of a graph it joins that graph. At an edge, or on a row of tabs, it becomes a new one there. */
function drops(api: DockviewApi) {
  api.onUnhandledDragOver(e => { if (dragged && (e.nativeEvent as DragEvent).dataTransfer?.types.includes(DRAG)) e.accept(); });
  api.onDidDrop(e => {
    if (!dragged || !(e.nativeEvent as DragEvent).dataTransfer?.types.includes(DRAG)) return;
    const { n, from } = dragged, group = e.group, tabs = e.index != null, on = !tabs && e.position === 'center' ? graphs().find(g => g.id === group?.activePanel?.id) : undefined;
    if (on) { if (on.id === from) return; addTo(on.id, n); }
    else if (!group) addGraph([n], api.panels.length ? { direction: ({ top: 'above', bottom: 'below', left: 'left', right: 'right', center: 'right' } as const)[e.position] } : undefined);
    else addGraph([n], tabs ? { referenceGroup: group, index: e.index } : { referenceGroup: group, direction: ({ top: 'above', bottom: 'below', left: 'left', right: 'right', center: 'within' } as const)[e.position] });
    if (from) leave(from, n);
  });
}
const views = { graph: GraphPanel, ...tileViews };
const LAYOUT = 'k-dash-layout-1', SIDES = 'k-dash-sides-1';

type Tool = 'signals' | 'tune' | 'agent' | 'runs' | 'logs';
const TOOLS: Record<Tool, { side: 'left' | 'right' | 'bottom'; name: string; icon: typeof Activity }> = {
  tune: { side: 'left', name: 'Tune', icon: SlidersHorizontal }, signals: { side: 'left', name: 'Signals', icon: Activity },
  agent: { side: 'right', name: 'Agent', icon: Bot }, runs: { side: 'right', name: 'Runs', icon: History }, logs: { side: 'bottom', name: 'Logs', icon: ScrollText },
};
const SIZE = { left: { usual: 280, least: 210, most: () => 560 }, right: { usual: 320, least: 210, most: () => 560 }, bottom: { usual: 200, least: 110, most: () => innerHeight * 0.6 } };
type Sides = { left: Tool | null; right: Tool | null; bottom: Tool | null; w: { left: number; right: number; bottom: number } };
const save = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Keep the layout in memory when storage is full. */ } };
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k)!) ?? d; } catch { return d; } };

/**
 * A button that waits half a second before it works. Init, Start and Stop take each other's place,
 * so without this the second click of a double click would press the next one.
 */
function Slow(p: React.ComponentProps<'button'>) {
  const [ready, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => set(true), 500); return () => clearTimeout(t); }, []);
  return <button {...p} disabled={p.disabled || !ready} />;
}

function App() {
  useStore();
  const small = innerWidth < 900;
  // With several robots or servers open, the tab says which one this is.
  useEffect(() => { if (S.robot && !isInside) document.title = `${S.robot} · ${isDemo ? 'K Dash' : `${location.host} · K Dash`}`; }, [S.robot]);
  const [sides, setSides] = useState<Sides>(() => isDemo || small ? { left: small ? null : 'tune', right: innerWidth > 1150 ? 'agent' : null, bottom: null, w: { left: 270, right: 300, bottom: 200 } } : load(SIDES, { left: 'tune', right: 'agent', bottom: null, w: { left: 280, right: 320, bottom: 200 } }));
  useEffect(() => { if (!isDemo) save(SIDES, sides); }, [sides]);
  const addTile = (id: string) => { const p = dock?.getPanel(id); if (p) p.api.setActive(); else dock?.addPanel({ id, component: id, title: TILES[id].name, position: innerWidth > 760 && dock.panels.length ? { direction: 'right' } : undefined }); };
  const [adding, setAdding] = useState<{ x: number; y: number } | null>(null);
  const recent = useRef<Tool | null>(null), [snap, setSnap] = useState<Tool | null>(null), [help, setHelp] = useState(false), bar = useRef<HTMLElement>(null);
  const toggle = (t: Tool) => setSides(s => { const side = TOOLS[t].side; const next = { ...s, [side]: s[side] === t ? null : t }; recent.current = next[side]; if (small && side !== 'bottom' && next[side]) next[side === 'left' ? 'right' : 'left'] = null; if (small && t === 'logs' && next.bottom) next.left = next.right = null; return next; });
  /** The keyboard goes back to the button that opened the panel. */
  const close = (t: Tool) => { const inside = document.querySelector('.tool.' + TOOLS[t].side)?.contains(document.activeElement); toggle(t); if (inside) document.querySelector<HTMLElement>(`[data-tool=${t}]`)?.focus(); };
  const shown = [sides.left, sides.right, sides.bottom].filter(t => t != null);
  useKeys({ close: () => { const at = document.activeElement?.closest<HTMLElement>('.tool')?.dataset.name as Tool | undefined, t = at ?? shown.find(t => t === recent.current); if (t) close(t); return !!t; }, first: recent.current, help: () => setHelp(h => !h) });
  // Init, Start and Stop share one place. The keyboard moves to the bar itself, so a second Enter does nothing.
  const op_ = (c: 'init' | 'start' | 'stop', name?: string) => { cmd.op(c, name); bar.current?.focus(); };
  const [choice, setChoice] = useState(''), op = S.phase === 'stopped' ? choice || S.op || S.ops[0]?.name || '' : S.op;

  // Plain functions, not components. A component made here is a new one on every sample, so its buttons would be replaced mid-click.
  const stripe = (side: 'left' | 'right') => <nav className={'stripe ' + side} aria-label={`${side} tools`}>
    {(Object.keys(TOOLS) as Tool[]).filter(t => TOOLS[t].side === side).map(tab)}
    <span className="sp" />{side === 'left' && tab('logs')}</nav>;
  const tab = (t: Tool) => { const I = TOOLS[t].icon, on = sides[TOOLS[t].side] === t; return <button key={t} data-tool={t} className={'tab' + (t === 'agent' && S.agent ? ' live' : '')} aria-pressed={on} onClick={() => toggle(t)}><I size={19} strokeWidth={1.6} /><span>{TOOLS[t].name}</span></button>; };
  const tool = (side: 'left' | 'right' | 'bottom') => { const t = sides[side]; if (!t) return null;
    const z = SIZE[side], w = sides.w[side], resize = (to: (w: number) => number) => setSides(s => ({ ...s, w: { ...s.w, [side]: Math.max(z.least, Math.min(z.most(), to(s.w[side]))) } })), out = side === 'left' ? 1 : -1;
    // Narrower than half the smallest width closes it, like VS Code. Dragging back out before letting go brings it back.
    const drag = (e: React.PointerEvent<HTMLElement>) => { if (e.button) return; const at = (m: PointerEvent | React.PointerEvent) => side === 'bottom' ? m.clientY : m.clientX, a = at(e), el = e.currentTarget; el.setPointerCapture(e.pointerId); let shut = false;
      el.onpointermove = m => { const to = w + (at(m) - a) * out; shut = to < z.least / 2; setSnap(shut ? t : null); if (!shut) resize(() => to); };
      el.onlostpointercapture = () => { el.onpointermove = el.onlostpointercapture = null; setSnap(null); if (shut) { setSides(s => ({ ...s, [side]: s[side] === t ? null : s[side], w: { ...s.w, [side]: w } })); recent.current = null; } }; };
    const nudge = (e: React.KeyboardEvent) => { const k = side === 'bottom' ? { ArrowUp: 1, ArrowDown: -1 }[e.key] : { ArrowRight: out, ArrowLeft: -out }[e.key]; if (k) { e.preventDefault(); resize(w => w + k * 16); } else if (e.key === 'Enter') resize(() => z.usual); };
    return <aside className={'tool ' + side + (snap === t ? ' snap' : '')} data-name={t} aria-label={TOOLS[t].name} style={side === 'bottom' ? { height: w } : { width: w }}><header><h2>{TOOLS[t].name}</h2><button className="ic" aria-label={`Close ${TOOLS[t].name}`} title="Close (Esc)" onClick={() => close(t)}><X size={15} /></button></header>
      {t === 'signals' ? <Signals open={s => addGraph([s])} graphs={graphs} add={addTo} /> : t === 'tune' ? <Tune /> : t === 'agent' ? <Agent /> : t === 'runs' ? <Runs /> : <Logs />}
      <div className="grip" role="separator" tabIndex={0} aria-orientation={side === 'bottom' ? 'horizontal' : 'vertical'} aria-label={`Resize ${TOOLS[t].name}`} aria-valuenow={Math.round(w)} aria-valuemin={z.least} aria-valuemax={Math.round(z.most())} title="Drag to resize, double click to reset" onPointerDown={drag} onMouseDown={e => e.preventDefault() /* or a double click selects text, and the next drag drags that */} onDoubleClick={() => resize(() => z.usual)} onKeyDown={nudge} /></aside>; };

  return <div className="app">
    <header className="top" ref={bar} tabIndex={-1} aria-label="Robot controls"><b className="logo"><Mark size={18} />K Dash</b>
      <select className="op" aria-label="OpMode" value={op} disabled={S.phase !== 'stopped'} onChange={e => setChoice(e.target.value)}>{S.ops.map(o => <option key={o.name}>{o.name}</option>)}{!S.ops.length && <option>No OpModes</option>}</select>
      {S.phase === 'stopped' && <Slow key="init" className="btn" disabled={!op || S.link !== 'live'} onClick={() => op_('init', op)}><Power size={15} />Init</Slow>}
      {S.phase === 'init' && <Slow key="start" className="btn go" onClick={() => op_('start')}><Play size={15} />Start</Slow>}
      {S.phase !== 'stopped' && <button className="btn stop" title={`Stop (${STOP})`} aria-keyshortcuts="Shift+Space" onClick={() => op_('stop')}><Square size={14} />Stop</button>}
      <span className={'phase ' + S.phase}>{S.phase === 'running' ? 'Running' : S.phase === 'init' ? 'Ready' : 'Stopped'}</span>
      <span className="sp" />
      <button className="btn ghosty" aria-label="Add" aria-haspopup="menu" aria-expanded={!!adding} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setAdding({ x: r.right - 180, y: r.bottom + 4 }); }}><Plus size={15} /><span>Add</span></button>
      {adding && <Menu x={adding.x} y={adding.y} name="Add to the grid" close={() => setAdding(null)} items={[{ label: 'Graph', icon: <LineChart size={15} />, run: () => addGraph([]) }, ...Object.entries(TILES).map(([id, { name, icon: I }]) => ({ label: name, icon: <I size={15} />, run: () => addTile(id) }))]} />}
      <CopyToAgent />
    </header>
    <div className="mid">{stripe('left')}{tool('left')}
      <main><div className="dock"><DockviewReact className="dockview-theme-k" components={views} onReady={e => {
        dock = e.api; drops(e.api);
        const saved = isDemo ? null : load<any>(LAYOUT, null);
        try { if (!saved) throw 0; e.api.fromJSON(saved); } catch {
          e.api.clear();
          const a = e.api.addPanel({ id: 'g1', component: 'graph', title: 'target, speed', params: { signals: ['flywheel/target', 'flywheel/speed'] } });
          const b = e.api.addPanel({ id: 'g2', component: 'graph', title: 'error', params: { signals: ['flywheel/error'] }, position: { referencePanel: a, direction: 'below' } });
          if (innerWidth > 760) e.api.addPanel({ id: 'g3', component: 'graph', title: 'power', params: { signals: ['flywheel/power'] }, position: { referencePanel: b, direction: 'right' } });
        }
        if (!isDemo) e.api.onDidLayoutChange(() => save(LAYOUT, e.api.toJSON()));
      }} /></div>{tool('bottom')}</main>
      {tool('right')}{stripe('right')}</div>
    <footer className="status"><span className={'link ' + S.link}>{S.link === 'live' ? S.robot : S.link === 'lost' ? 'Lost the robot. Trying again every second.' : 'Looking for the robot'}</span>{isDemo && <span>Physics from one real Kalipso wheel. The ball dip is invented.</span>}<span className="sp" /><span className={S.battery != null && S.battery < 11 ? 'low' : ''}>{S.battery == null ? '' : `${S.battery.toFixed(2)} V`}</span><button className="ic keys" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={() => setHelp(true)}><Keyboard size={15} strokeWidth={1.6} /></button></footer>
    <div role="status">{S.toast && <div className="toast" key={S.toast} style={sides.bottom ? { bottom: sides.w.bottom + 44 } : undefined} onPointerEnter={() => linger(true)} onPointerLeave={() => linger(false)} onFocus={() => linger(true)} onBlur={() => linger(false)}><span>{S.toast}</span>{S.act && <button onPointerDown={e => e.preventDefault()} onClick={() => { const a = S.act; hush(); a?.run(); }}>{S.act.label}</button>}</div>}</div>
    {help && <Help close={() => setHelp(false)} />}
  </div>;
}
if (isInside) {
  // The page around this one scrolls until you click in here. Moving out hands it back.
  document.documentElement.classList.add('inside');
  addEventListener('pointerdown', () => document.documentElement.classList.add('using'), true);
  document.documentElement.addEventListener('pointerleave', () => document.documentElement.classList.remove('using'));
}
connect();
createRoot(document.getElementById('root')!).render(<App />);
