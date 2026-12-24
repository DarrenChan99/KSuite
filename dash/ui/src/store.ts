import { useSyncExternalStore } from 'react';
import { startDemo } from './demo';
import { brief } from './prompt';

export type Val = number | string | boolean;
export type Constant = { id: string; group: string; owner: string; name: string; type: 'num' | 'int' | 'bool' | 'text' | 'enum'; value: Val; start: Val; options: string[] | null; java?: string };
export type Log = { t: number; level: string; tag: string; text: string; /** How many lines this one stands for. */ n: number };
export type Mark = { t: number; text: string };
export type Run = { n: number; op: string; t0: number; t: number[]; cols: Map<string, Num[]>; constants: Constant[]; marks: Mark[] };
export type Msg = { from: 'you' | 'agent' | 'read' | 'error'; text: string } | { from: 'propose'; n: number; id: string; old: Val; to: Val; why: string; sent?: boolean; done?: 'applied' | 'dismissed' };

/** undefined: not measured at this moment. null: a real gap, so the line breaks. */
export type Num = number | null | undefined;
const KEEP = 12000;
const q = new URLSearchParams(location.search);
export const isDemo = q.has('demo');

/** Everything the page knows. Samples are plain arrays, all lined up on one time axis `t` in milliseconds. */
export const S = {
  link: 'connecting' as 'connecting' | 'live' | 'lost',
  robot: '', ops: [] as { name: string; kind: string }[], op: '', phase: 'stopped', battery: null as number | null, agent: false,
  constants: [] as Constant[], uses: {} as Record<string, string[]>, logs: [] as Log[],
  t: [] as number[], names: [] as string[], cols: new Map<string, Num[]>(),
  marks: [] as Mark[], runs: [] as Run[], ghost: null as number | null, runStart: null as number | null,
  /** The part of the log that belongs to the current run, or the last one. It starts at Init and ends just after Stop. */
  logFrom: 0, logTo: Infinity,
  chat: [] as Msg[], code: sessionStorage.getItem('k-code') || '', toast: '',
};
let version = 0, dirty = false;
const subs = new Set<() => void>();
/** Many messages arrive per frame. The page redraws once. */
export function changed() { if (dirty) return; dirty = true; requestAnimationFrame(() => { dirty = false; version++; subs.forEach(f => f()); }); }
export const useStore = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => version);

let send: (m: object) => void = () => {};
export const cmd = {
  op: (c: 'init' | 'start' | 'stop', name = '') => send({ k: 'op', cmd: c, name }),
  set: (id: string, value: Val) => send({ k: 'set', id, value }),
  chat: (text: string) => { S.chat.push({ from: 'you', text }); send({ k: 'chat', code: S.code, text, context: brief() }); changed(); },
};

let toastTimer = 0;
export function toast(text: string) { S.toast = text; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { S.toast = ''; changed(); }, 3500); changed(); }

function frame(f: (number | null)[]) {
  const i = S.t.length;
  S.t.push(f[0] as number);
  for (let k = 1; k < f.length; k += 2) {
    const name = S.names[f[k] as number]; if (!name) continue;
    let c = S.cols.get(name); if (!c) S.cols.set(name, c = []);
    while (c.length < i) c.push(undefined);
    c.push(f[k + 1]);
  }
  for (const c of S.cols.values()) while (c.length <= i) c.push(undefined);
  if (S.t.length > KEEP + 1000) { S.t.splice(0, 1000); for (const c of S.cols.values()) c.splice(0, 1000); }
}

/** Breaks every line, so two runs are never joined. */
function gap() { if (!S.t.length) return; S.t.push(S.t.at(-1)! + 0.5); for (const c of S.cols.values()) c.push(null); }

function endRun() {
  if (S.runStart == null) return;
  const a = S.t.findIndex(t => t >= S.runStart!);
  if (a >= 0 && S.t.length - a > 20) {
    const cols = new Map([...S.cols].map(([k, v]) => [k, v.slice(a)]).filter(([, v]) => (v as Num[]).some(x => x != null)) as [string, Num[]][]);
    S.runs.unshift({ n: (S.runs[0]?.n ?? 0) + 1, op: S.op, t0: S.runStart, t: S.t.slice(a), cols, constants: S.constants.map(c => ({ ...c })), marks: S.marks.filter(m => m.t >= S.runStart!) });
    S.runs.length = Math.min(S.runs.length, 12);
  }
  S.runStart = null;
}

const clock = () => Math.max(S.t.at(-1) ?? 0, S.logs.at(-1)?.t ?? 0);

export function receive(m: any) {
  if (m.k === 's') m.f.forEach(frame);
  else if (m.k === 'hello') {
    Object.assign(S, { link: 'live', robot: m.robot, ops: m.ops, constants: m.constants, uses: m.uses ?? S.uses, logs: m.logs, names: m.names, t: [], cols: new Map(), marks: [] });
    m.f.forEach(frame);
    if (clock() < S.logFrom) { S.logFrom = 0; S.logTo = Infinity; }
  } else if (m.k === 'name') S.names[m.id] = m.name;
  else if (m.k === 'state') {
    if (m.phase !== 'stopped' && (S.phase === 'stopped' || m.op !== S.op)) { S.logFrom = clock(); S.logTo = Infinity; }
    if (m.phase === 'stopped' && S.phase !== 'stopped') S.logTo = clock() + 3000;
    if (m.phase === 'running' && S.phase !== 'running') { gap(); S.runStart = S.t.at(-1) ?? 0; }
    if (m.phase !== 'running' && S.phase === 'running') endRun();
    if (m.uses) S.uses = { [m.op]: m.uses };
    S.op = m.op; S.phase = m.phase; S.battery = m.battery; S.agent = m.agent;
  } else if (m.k === 'const') {
    const c = S.constants.find(c => c.id === m.id);
    for (const p of S.chat) if (p.from === 'propose' && p.sent && !p.done && p.id === m.id) p.done = 'applied';
    if (c && c.value !== m.value) { S.marks.push({ t: m.t, text: `${c.name} ${show(m.value)}` }); c.value = m.value; }
  } else if (m.k === 'logs') { S.logs.push(...m.l); if (S.logs.length > 9000) S.logs.splice(0, 1000); }
  else if (m.k === 'reply') {
    if (S.chat.at(-1)?.from === 'you' && /^(Wrong code|Too many wrong codes)\b/.test(m.text)) { S.code = ''; sessionStorage.removeItem('k-code'); }
    S.chat.push({ from: 'agent', text: m.text });
  }
  else if (m.k === 'reading') S.chat.push({ from: 'read', text: m.what });
  else if (m.k === 'propose') S.chat.push({ from: 'propose', n: m.n, id: m.id, old: m.from, to: m.to, why: m.why });
  else if (m.k === 'error') { for (const p of S.chat) if (p.from === 'propose' && p.id === m.id) p.sent = false; toast(m.text); }
  changed();
}

export function connect() {
  if (isDemo) { send = startDemo(receive); return; }
  // The page and the live connection share one port. ?robot=host:port is for working on this page with Vite.
  const host = q.get('robot') || location.host;
  const ws = new WebSocket(`ws://${host}/`);
  send = m => ws.readyState === 1 ? ws.send(JSON.stringify(m)) : toast('Not connected to the robot');
  // Pulled cables and lost Wi-Fi don't close the connection, they just go quiet. The robot sends its state every second.
  let heard = 0; const began = Date.now(), watch = setInterval(() => { if (Date.now() - (heard || began) > (heard ? 5000 : 20000)) gone(); }, 1000);
  ws.onmessage = e => { heard = Date.now(); receive(JSON.parse(e.data)); };
  const gone = ws.onclose = () => { clearInterval(watch); ws.onmessage = ws.onclose = null; ws.close(); endRun(); S.link = 'lost'; S.phase = 'stopped'; changed(); setTimeout(connect, 1000); };
}

/** Short, for reading. Whole numbers stay whole. */
export const show = (v: Val | null | undefined) => typeof v === 'number' ? String(Number.isInteger(v) && Math.abs(v) < 1e10 ? v : +v.toPrecision(5)) : String(v ?? '–');
export const exact = (v: unknown) => typeof v === 'string' ? v : JSON.stringify(v) ?? 'nothing';
export const last = (name: string) => { const c = S.cols.get(name); if (!c) return null; for (let i = c.length - 1; i >= Math.max(0, c.length - 100); i--) if (c[i] != null) return c[i]; return null; };
export const used = (c: Constant) => !!S.op && !!S.uses[S.op]?.includes(c.owner);
export const edited = () => S.constants.filter(c => c.value !== c.start);

export function stats(t: number[], c: Num[]) {
  let n = 0, sum = 0, min = Infinity, max = -Infinity;
  for (let i = 0; i < t.length; i++) { const v = c[i]; if (v == null) continue; n++; sum += v; if (v < min) min = v; if (v > max) max = v; }
  return n ? { mean: sum / n, min, max, n } : null;
}
