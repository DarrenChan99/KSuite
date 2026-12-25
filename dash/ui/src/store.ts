import { useRef, useSyncExternalStore } from 'react';
import { startDemo } from './demo';
import { brief } from './prompt';
import * as keep from './keep';
import { calc } from './calc';

export type Val = number | string | boolean;
export type Constant = { id: string; group: string; owner: string; name: string; type: 'num' | 'int' | 'bool' | 'text' | 'enum'; value: Val; start: Val; options: string[] | null; java?: string };
export type Log = { t: number; level: string; tag: string; text: string; /** How many lines this one stands for. */ n: number };
export type Mark = { t: number; text: string };
export type Run = { n: number; op: string; t0: number; t: number[]; cols: Map<string, Num[]>; constants: Constant[]; marks: Mark[];
  /** When it began by this computer's clock, in ms. The robot's own clock starts again with every restart. */ wall: number;
  name?: string; /** The page went away or lost the robot before the run ended. */ cut?: boolean; /** The page was opened mid-run and doesn't know when it began. */ late?: boolean };
export const runName = (r: Run) => r.name || `Run ${r.n}`;
export type Msg = { from: 'you' | 'agent' | 'read' | 'error'; text: string } | { from: 'propose'; n: number; id: string; old: Val; to: Val; why: string; sent?: boolean; done?: 'applied' | 'dismissed' };

/** undefined: not measured at this moment. null: a real gap, so the line breaks. */
export type Num = number | null | undefined;
/** Ten minutes at 100 loops a second. Fewer when a robot sends hundreds of signals, so the tab stays small. */
const keepRows = () => Math.max(12000, Math.min(60000, Math.floor(6e6 / (S.cols.size + 1))));
const q = new URLSearchParams(location.search);
/** A page served over https can't open a plain ws:// link to a robot, so a hosted copy always runs the simulated one. */
export const isDemo = q.has('demo') || location.protocol === 'https:' || location.pathname.includes('/dash-demo/');
/** Shown inside another page, like the K Suite front page. That page keeps its scroll wheel. */
export const isInside = window.parent !== window;

/** Everything the page knows. Samples are plain arrays, all lined up on one time axis `t` in milliseconds. */
export const S = {
  link: 'connecting' as 'connecting' | 'live' | 'lost',
  robot: '', ops: [] as { name: string; kind: string }[], op: '', phase: 'stopped', battery: null as number | null, agent: false,
  constants: [] as Constant[], uses: {} as Record<string, string[]>, logs: [] as Log[],
  t: [] as number[], names: [] as string[], cols: new Map<string, Num[]>(),
  /** Typed but not sent, by constant. It stays here until you save it or throw it away, also when the panel is closed. */
  drafts: new Map<string, string>(),
  /** What the Driver Station shows now. `c` sits between a caption and its value, `i` between items on one line. */
  screen: { l: [] as string[], c: ' : ', i: ' | ' },
  marks: [] as Mark[], runs: [] as Run[], ghost: null as number | null, runStart: null as number | null,
  /** The part of the log that belongs to the current run, or the last one. It starts at Init and ends just after Stop. */
  logFrom: 0, logTo: Infinity,
  chat: [] as Msg[], code: sessionStorage.getItem('k-code') || '', toast: '', act: null as Act | null, canSave: true, /** Times the run was copied for an agent. */ copied: 0,
};
export type Act = { label: string; run: () => void };
let version = 0, dirty = false, seen = true;
const subs = new Set<() => void>();
/** Many messages arrive per frame. The page redraws once. */
export function changed() { if (dirty || !seen) return; dirty = true; requestAnimationFrame(() => { dirty = false; version++; subs.forEach(f => f()); }); }
// Inside another page and scrolled out of sight, drawing would only slow that page down.
if (isInside) new IntersectionObserver(l => { seen = l.at(-1)!.isIntersecting; changed(); }).observe(document.documentElement);
const listen = (f: () => void) => (subs.add(f), () => { subs.delete(f); });
/** `here` says whether this part is on the page. While it isn't, as in a hidden tab, new samples cost it nothing. */
export const useStore = (here?: () => boolean) => { const drawn = useRef(-1); return useSyncExternalStore(listen, () => here && !here() ? drawn.current : drawn.current = version); };

let send: (m: object) => boolean = () => false;
/** For a panel with messages of its own. */
export const tell = (m: object) => send(m);
export const cmd = {
  op: (c: 'init' | 'start' | 'stop', name = '') => send({ k: 'op', cmd: c, name }),
  /** `by` joins the many small changes of one drag into one undo. `say` shows a message with an Undo button. */
  set: (id: string, value: Val, how: { by?: number; say?: boolean; /** The typed text this came from. */ draft?: string } = {}) => change({ kind: 'new', id, to: value, ...how }),
  /** False if it never left this page. Then it isn't shown as asked either. */
  chat: (text: string) => { const m: Msg = { from: 'you', text }; S.chat.push(m); const ok = send({ k: 'chat', code: S.code, text, context: brief() }); if (!ok) S.chat = S.chat.filter(x => x !== m); changed(); return ok; },
};

let toastTimer = 0;
export function hush() { S.toast = ''; S.act = null; changed(); }
/** Something you can undo stays longer, and waits while the pointer or keyboard is on it. */
export const linger = (on: boolean) => { clearTimeout(toastTimer); if (!on && S.toast) toastTimer = window.setTimeout(hush, S.act ? 8000 : 3500); };
export function toast(text: string, act: Act | null = null) { S.toast = text; S.act = act; linger(false); changed(); }

// ---- undo and redo ----
type SetEdit = { k: 'set'; id: string; name: string; from: Val; to: Val; by?: number };
type Edit = SetEdit | { k: 'run'; run: Run; ghost: boolean };
/** Sent, but the robot hasn't said yes yet. Nothing goes in the undo list before it does. */
type Sent = { kind: 'new' | 'undo' | 'redo'; id: string; to: Val; by?: number; say?: boolean; draft?: string; edit?: SetEdit; at: number };
let done: Edit[] = [], undone: Edit[] = [], sent: Sent[] = [], gestures = 0;
export const gesture = () => ++gestures;
const find = (id: string) => S.constants.find(c => c.id === id);
const alike = (c: Constant, a: Val, b: Val) => a === b || (typeof a === 'number' && typeof b === 'number' && c.java === 'float' && Math.fround(a) === Math.fround(b));
/** The value once everything already sent has landed. */
export const coming = (c: Constant): Val => { for (let i = sent.length - 1; i >= 0; i--) if (sent[i].id === c.id) return sent[i].to; return c.value; };

function change(s: Omit<Sent, 'at'>) {
  const p: Sent = { ...s, at: Date.now() }; sent.push(p);
  if (send({ k: 'set', id: p.id, value: p.to })) return true;
  sent = sent.filter(x => x !== p); return false;
}
function landed(p: Sent, c: Constant, from: Val, to: Val) {
  const undo = (e: Edit) => ({ label: 'Undo', run: () => undoLast(e) }), now = `${c.name} is now ${show(to)}`;
  if (p.kind === 'undo') { undone.push(p.edit!); return toast(`${c.name} is back to ${show(to)}`, { label: 'Redo', run: () => redoLast(p.edit) }); }
  if (p.kind === 'redo') { done.push(p.edit!); return toast(now, undo(p.edit!)); }
  if (alike(c, from, to)) return;
  let e = done.at(-1); undone = [];
  if (e?.k === 'set' && e.id === c.id && p.by != null && e.by === p.by && alike(c, e.to, from)) { e.to = to; if (alike(c, e.from, to)) done.pop(); }
  else { done.push(e = { k: 'set', id: c.id, name: c.name, from, to, by: p.by }); if (done.length > 200) done.shift(); }
  if (p.say) toast(now, undo(e));
}
/** Refused, or the link broke. Typed text goes back in its box as unsaved, unless something newer is there. */
const unsent = (p: Sent) => { if (p.draft != null && !S.drafts.has(p.id)) S.drafts.set(p.id, p.draft); };
/** An undo that never happened can be tried again. */
function bounced(p: Sent) { unsent(p); if (p.kind === 'undo') done.push(p.edit!); if (p.kind === 'redo') undone.push(p.edit!); }

function go(e: Edit | undefined, kind: 'undo' | 'redo') {
  const list = kind === 'undo' ? done : undone, take = () => { const i = list.indexOf(e!); if (i >= 0) list.splice(i, 1); };
  if (!e) return toast(`Nothing to ${kind}`);
  if (!list.includes(e)) return;
  if (e.k === 'run') { take(); if (kind === 'undo') { undone.push(e); putBack(e.run, e.ghost); toast(`${runName(e.run)} is back`, { label: 'Redo', run: () => redoLast(e) }); } else removeRun(e.run); return; }
  const c = find(e.id), want = kind === 'undo' ? e.from : e.to, had = kind === 'undo' ? e.to : e.from;
  if (!c) { take(); return toast(`${e.name} isn't on this robot`); }
  if (want === null) { take(); return toast(`${c.name} had no value before, and the robot can't set that`); }
  // Another laptop, or a robot restart, may have changed it since. That is only overwritten on purpose.
  if (!alike(c, coming(c), had)) { take(); return toast(`${c.name} has changed since, to ${show(coming(c))}`, { label: `Set ${show(want)} anyway`, run: () => { cmd.set(c.id, want, { say: true }); } }); }
  if (change({ kind, id: e.id, to: want, edit: e })) take();
}
/** Undo pressed before the robot has said yes to the newest change waits for that answer. Otherwise it would undo the change before it. Redo waits for an undo the same way, and undo for a redo. */
const busy = (kind: 'undo' | 'redo') => sent.some(p => p.kind !== kind);
let later: ('undo' | 'redo')[] = [];
const step = (kind: 'undo' | 'redo') => { if (later.length || busy(kind)) later.push(kind); else go((kind === 'undo' ? done : undone).at(-1), kind); };
const settle = () => queueMicrotask(() => { while (later.length && !busy(later[0])) { const kind = later.shift()!; go((kind === 'undo' ? done : undone).at(-1), kind); } });
export const undoLast = (e?: Edit) => e ? go(e, 'undo') : step('undo');
export const redoLast = (e?: Edit) => e ? go(e, 'redo') : step('redo');

// ---- saved runs ----
const lost = () => { if (!S.canSave) return; S.canSave = false; changed(); }, stored = (p: Promise<unknown>) => { if (!isDemo) p.then(() => { if (!S.canSave) { S.canSave = true; changed(); } }, lost); };
const store = (r: Run, trim = true) => { if (!isDemo) stored(keep.save(S.robot, r, trim)); };
let top = 0, loadedFor: string | null = null; const shelf = new Map<string, Run[]>();
export function removeRun(run: Run) {
  const ghost = S.ghost === run.n, e: Edit = { k: 'run', run, ghost };
  S.runs = S.runs.filter(x => x !== run); if (ghost) S.ghost = null;
  done.push(e); if (!isDemo) keep.drop(S.robot, run).catch(() => {});
  toast(`${runName(run)} deleted`, { label: 'Undo', run: () => undoLast(e) });
}
function putBack(run: Run, ghost: boolean) { const i = S.runs.findIndex(r => r.n < run.n); const at = i < 0 ? S.runs.length : i; S.runs = [...S.runs.slice(0, at), run, ...S.runs.slice(at)]; if (ghost) S.ghost = run.n; store(run, false); }
export function renameRun(run: Run, name: string) { run.name = name.trim() || undefined; store(run, false); changed(); }

/** Brings back this robot's saved runs. Runs made before they arrive get later numbers. */
function restore(robot: string) {
  if (isDemo || loadedFor === robot) return;
  if (loadedFor != null) { shelf.set(loadedFor, S.runs); S.runs = shelf.get(robot) ?? []; S.ghost = null; done = []; undone = []; top = S.runs[0]?.n ?? 0; }
  loadedFor = robot;
  keep.load(robot).then(old => {
    if (loadedFor !== robot) return;
    // The robot's clock starts again when it restarts. Runs from before that move to where this one's samples begin, so times and Compare still line up.
    for (const r of old) { const by = Math.abs(r.wall - r.t0 - (now?.epoch ?? 0)) < 3000 ? 0 : (S.t[0] ?? 0) - r.t0; if (by) { r.t0 += by; r.t = r.t.map(t => t + by); for (const m of r.marks) m.t += by; } }
    old = old.filter(r => !S.runs.some(x => Math.abs(x.wall - r.wall) < 2000));
    const most = Math.max(0, ...old.map(r => r.n)), clash = S.runs.length && !shelf.has(robot) ? most : 0;
    if (clash) { for (const r of S.runs) r.n += clash; if (S.ghost != null) S.ghost += clash; }
    top = Math.max(top + clash, most); S.runs = [...S.runs, ...old].sort((a, b) => b.n - a.n); rejoin();
    // The newest saved run is from before the robot restarted, so the log on the robot now isn't about it.
    if (!same && S.phase === 'stopped' && old.length && S.runs[0] === old[0] && !S.logFrom) { S.logFrom = Number.MAX_SAFE_INTEGER; note(); }
    changed();
  }).catch(lost);
}

/** What was going on, kept across a reload so a run in progress is recognised. */
type Now = { robot: string; epoch: number; last: string; at: number; op: string; phase: string; start: number | null; late: boolean; from: number; to: number | null };
const NOW = 'k-dash-now-1';
let now: Now | null = (() => { try { return isDemo ? null : JSON.parse(localStorage.getItem(NOW)!); } catch { return null; } })(), same = false, fresh = false, late = false, resumed: Run | null = null;
function note() {
  if (isDemo || !now) return;
  Object.assign(now, { op: S.op, phase: S.phase, start: S.runStart, late, from: S.logFrom, to: S.logTo === Infinity ? null : S.logTo });
  try { localStorage.setItem(NOW, JSON.stringify(now)); } catch { /* Only needed after a reload. */ }
}
function heard(f: (number | null)[][]) { const l = f.at(-1); if (l && now) { now.last = JSON.stringify(l); now.at = l[0]!; now.epoch = Math.min(now.epoch, Date.now() - l[0]!); } }
/** Is this the same robot, not restarted since? Either it still has the last sample this page saw, or its clock reads what it should. */
function known(m: any) {
  if (!now || now.robot !== m.robot || !m.f.length) return false;
  const t = m.f.at(-1)[0], { at, last } = now;
  return m.f.some((f: number[]) => f[0] === at && JSON.stringify(f) === last) || Math.abs(Date.now() - t - now.epoch) < 3000;
}

/** Is this run from before the robot last restarted? Then the log on the robot isn't about it. */
export const earlier = (r: Run) => !!now && Math.abs(r.wall - r.t0 - now.epoch) > 3000;
/** A run that was cut off by a reload or a lost link, and is in fact still going: join the two parts. */
function rejoin() {
  if (S.phase !== 'running' || S.runStart == null || !now) return;
  const wall = now.epoch + S.runStart, r = S.runs.find(r => r.cut && r.op === S.op && Math.abs(r.wall - wall) < 3000); if (!r) return;
  S.runs = S.runs.filter(x => x !== r); if (S.ghost === r.n) S.ghost = null; resumed = r;
  const first = S.t[0] ?? Infinity; let n = r.t.findIndex(t => t >= first); if (n < 0) n = r.t.length;
  for (const k of r.cols.keys()) if (!S.cols.has(k)) S.cols.set(k, S.t.map(() => undefined));
  for (const [k, c] of S.cols) S.cols.set(k, [...(r.cols.get(k)?.slice(0, n) ?? Array(n).fill(undefined)), ...c]);
  S.t = [...r.t.slice(0, n), ...S.t]; const seen = S.marks[0]?.t ?? Infinity; S.marks = [...r.marks.filter(m => m.t < seen), ...S.marks];
}
/** Opened in the middle of a run nobody here saw begin. OpModes that aren't running send nothing, so it began after the last silence. */
function began(after = -Infinity) { for (let i = S.t.length - 1; i > 0; i--) { if (S.t[i - 1] < after) return null; if (S.t[i] - S.t[i - 1] > 1500) return S.t[i]; } return after === -Infinity ? S.t[0] ?? 0 : null; }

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
  const extra = S.t.length - keepRows(); if (extra > 1000) { S.t.splice(0, extra); for (const c of S.cols.values()) c.splice(0, extra); }
}

/** Breaks every line, so two runs are never joined. */
function gap() { if (!S.t.length) return; S.t.push(S.t.at(-1)! + 0.5); for (const c of S.cols.values()) c.push(null); }

/** The run so far, or null if there is nearly nothing in it. */
function snapshot(cut: boolean): Run | null {
  if (S.runStart == null) return null;
  const a = S.t.findIndex(t => t >= S.runStart!); if (a < 0 || S.t.length - a <= 20) return null;
  const cols = new Map([...S.cols].map(([k, v]) => [k, v.slice(a)]).filter(([, v]) => (v as Num[]).some(x => x != null)) as [string, Num[]][]);
  return { n: resumed?.n ?? top + 1, name: resumed?.name, op: S.op, t0: S.runStart, wall: resumed?.wall ?? Math.round((now?.epoch ?? Date.now() - S.t.at(-1)!) + S.runStart), t: S.t.slice(a), cols, constants: S.constants.map(c => ({ ...c })), marks: S.marks.filter(m => m.t >= S.runStart!), cut: cut || undefined, late: late || undefined };
}
function endRun(cut = false) {
  const r = snapshot(cut);
  if (r) { top = Math.max(top, r.n); S.runs = [r, ...S.runs].slice(0, keep.MOST); store(r); }
  S.runStart = resumed = null; late = false;
}
if (!isDemo) addEventListener('pagehide', () => { if (S.link !== 'live') return; note(); const r = snapshot(true); if (r) keep.rush(S.robot, r); });

/** Lines can arrive late. They go where their time says, after any line with the same time. */
function addLog(x: Log) { let i = S.logs.length; while (i > 0 && S.logs[i - 1].t > x.t) i--; if (i === S.logs.length) S.logs.push(x); else S.logs.splice(i, 0, x); }

const clock = () => Math.max(S.t.at(-1) ?? 0, S.logs.at(-1)?.t ?? 0);

export function receive(m: any) {
  if (m.k === 's') { m.f.forEach(frame); heard(m.f); }
  else if (m.k === 'hello') {
    same = known(m); fresh = true;
    const old = same ? { t: S.t, cols: S.cols } : null, marks = same ? S.marks : [];
    Object.assign(S, { link: 'live', robot: m.robot, ops: m.ops, constants: m.constants, uses: m.uses ?? S.uses, logs: m.logs, names: m.names, t: [], cols: new Map(), marks });
    m.f.forEach(frame);
    for (const c of S.constants) if (S.drafts.get(c.id) === full(c.value)) S.drafts.delete(c.id);
    // The robot only keeps its newest samples. If this page has older ones from the same run, they stay.
    if (old && S.runStart != null && S.t.length) { let a = old.t.findIndex(t => t >= S.runStart!), b = old.t.findIndex(t => t >= S.t[0]); if (b < 0) b = old.t.length; if (a >= 0 && b > a) {
      for (const k of old.cols.keys()) if (!S.cols.has(k)) S.cols.set(k, S.t.map(() => undefined));
      for (const [k, c] of S.cols) S.cols.set(k, [...(old.cols.get(k)?.slice(a, b) ?? Array(b - a).fill(undefined)), ...c]);
      S.t = [...old.t.slice(a, b), ...S.t]; } }
    if (same) { S.logFrom = now!.from; S.logTo = now!.to ?? Infinity; } else { S.logFrom = 0; S.logTo = Infinity; }
    if (!isDemo) { if (!same) now = { robot: m.robot, epoch: Date.now() - clock(), last: '', at: -1, op: '', phase: 'stopped', start: null, late: false, from: 0, to: null }; heard(m.f); }
    restore(m.robot);
    S.screen = { l: [], c: ' : ', i: ' | ' };
  } else if (m.k === 'screen') S.screen = m;
  else if (m.k === 'name') S.names[m.id] = m.name;
  else if (m.k === 'state') {
    const was = fresh && S.phase === 'stopped' && same && now && now.op === m.op ? now : null, joined = fresh && S.phase !== 'running' && m.phase === 'running' && S.t.length > 0; fresh = false;
    if (joined) {
      // The page was reloaded or lost the robot. If the samples go silent after the last one seen, that was another run.
      const again = was?.phase === 'running' && was.start != null ? began(was.at) : null, mine = !!was && was.phase === 'running' && was.start != null && again == null;
      S.runStart = mine ? was!.start! : again ?? began()!; late = mine ? was!.late : again == null;
      if (!mine) { S.logFrom = S.runStart; S.logTo = Infinity; }
    } else {
      if (m.phase !== 'stopped' && (S.phase === 'stopped' || m.op !== S.op) && !(was && was.phase !== 'stopped')) { S.logFrom = clock(); S.logTo = Infinity; }
      if (m.phase === 'stopped' && (S.phase !== 'stopped' || (was && was.phase !== 'stopped'))) S.logTo = clock() + 3000;
      // The run starts when the robot says so. The last sample may be long before, from before the robot was stopped.
      if (m.phase === 'running' && S.phase !== 'running') { gap(); S.runStart = Math.max(m.t ?? 0, S.t.at(-1) ?? 0); }
      if (m.phase !== 'running' && S.phase === 'running') endRun();
      // A stopped robot sends nothing, so the break goes in now, or the next sample is joined to this one.
      if (m.phase === 'stopped' && S.phase !== 'stopped') gap();
    }
    if (m.uses) S.uses = { [m.op]: m.uses };
    S.op = m.op; S.phase = m.phase; S.battery = m.battery; S.agent = m.agent;
    if (joined) rejoin();
    note();
  } else if (m.k === 'const') {
    const c = S.constants.find(c => c.id === m.id);
    // Another value means someone else changed it, so the suggestion is open again.
    for (const p of S.chat) if (p.from === 'propose' && p.sent && !p.done && p.id === m.id) { if (!c || alike(c, c.type === 'int' && typeof p.to === 'number' ? Math.round(p.to) : p.to, m.value)) p.done = 'applied'; else p.sent = false; }
    const from = c?.value, i = c && !m.code ? sent.findIndex(p => p.id === m.id && alike(c, p.to, m.value)) : -1, mine = m.code ? undefined : sent[i];
    sent = sent.filter((p, k) => k !== i && Date.now() - p.at < 30000); settle();
    if (c && c.value !== m.value) { if (!m.code) S.marks.push({ t: m.t, text: `${c.name} ${show(m.value)}` }); c.value = m.value; }
    if (c && (S.drafts.get(c.id) === full(c.value))) S.drafts.delete(c.id);
    if (c && mine) landed(mine, c, from!, m.value);
  } else if (m.k === 'logs') { for (const x of m.l as Log[]) addLog(x); if (S.logs.length > 9000) S.logs.splice(0, 1000); }
  else if (m.k === 'reply') {
    if (S.chat.at(-1)?.from === 'you' && /^(Wrong code|Too many wrong codes)\b/.test(m.text)) { S.code = ''; sessionStorage.removeItem('k-code'); }
    S.chat.push({ from: 'agent', text: m.text });
  }
  else if (m.k === 'reading') S.chat.push({ from: 'read', text: m.what });
  else if (m.k === 'propose') S.chat.push({ from: 'propose', n: m.n, id: m.id, old: m.from, to: m.to, why: m.why });
  else if (m.k === 'error') { for (const p of S.chat) if (p.from === 'propose' && p.id === m.id) p.sent = false; const i = sent.findIndex(p => p.id === m.id); if (i >= 0) unsent(sent.splice(i, 1)[0]); toast(m.text); settle(); }
  changed();
}

export function connect() {
  if (isDemo) { const say = startDemo(receive); send = m => (say(m), true); return; }
  // The page and the live connection share one port. ?robot=host:port is for working on this page with Vite.
  const host = q.get('robot') || location.host;
  const ws = new WebSocket(`ws://${host}/`);
  send = m => { if (ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } toast('Not connected to the robot'); return false; };
  // Pulled cables and lost Wi-Fi don't close the connection, they just go quiet. The robot sends its state every second.
  let lastly = 0; const opened = Date.now(), watch = setInterval(() => { if (Date.now() - (lastly || opened) > (lastly ? 5000 : 20000)) gone(); }, 1000);
  ws.onmessage = e => { lastly = Date.now(); receive(JSON.parse(e.data)); };
  const gone = ws.onclose = () => { clearInterval(watch); ws.onmessage = ws.onclose = null; ws.close(); endRun(true); sent.forEach(bounced); sent = []; for (const p of S.chat) if (p.from === 'propose' && !p.done) p.sent = false; later = []; S.link = 'lost'; S.phase = 'stopped'; changed(); setTimeout(connect, 1000); };
}

/** Short, for reading. Whole numbers stay whole. */
export const show = (v: Val | null | undefined) => typeof v === 'number' ? String(Number.isInteger(v) && Math.abs(v) < 1e10 ? v : +v.toPrecision(5)) : String(v ?? '–');
export const exact = (v: unknown) => typeof v === 'string' ? v : JSON.stringify(v) ?? 'nothing';
/** The newest value, unless it is over 100 samples old. `end` looks from an earlier sample instead. */
export const last = (name: string, end = Infinity) => { const c = S.cols.get(name); if (!c) return null; end = Math.min(end, c.length); for (let i = end - 1; i >= Math.max(0, end - 100); i--) if (c[i] != null) return c[i]; return null; };
/** The same, but after Stop it stays what it was at Stop: the battery is still sent then, and would push it out. Stop leaves a null in every column (see gap). */
export const held = (name: string) => { const v = last(name); if (v != null || S.phase === 'running') return v; const stop = S.cols.get(name)?.lastIndexOf(null) ?? -1; return stop < 0 ? null : last(name, stop); };
export const used = (c: Constant) => !!S.op && !!S.uses[S.op]?.includes(c.owner);
/** Every digit, for a box you type in. */
export const full = (v: Val | null | undefined) => v == null ? '' : String(v);
export const isNum = (c: Constant) => c.type === 'num' || c.type === 'int';
export function draft(c: Constant, text: string | null) { if (text == null || text === full(c.value) && coming(c) === c.value) S.drafts.delete(c.id); else S.drafts.set(c.id, text); changed(); }
/** What the typed text would set. null when it isn't a number. */
export const meant = (c: Constant, text: string): Val | null => { if (!isNum(c)) return text; const n = calc(text); return n != null && c.type === 'int' ? Math.round(n) : n; };
/** Sends what was typed. If the robot refuses it or the link breaks, it comes back as unsaved. */
export function save(c: Constant) {
  const text = S.drafts.get(c.id); if (text == null) return;
  const v = meant(c, text); if (v == null) return toast(`${c.name} needs a number`);
  if (v === coming(c) || cmd.set(c.id, v, { draft: text })) draft(c, null);
}
export const unsaved = () => S.constants.filter(c => S.drafts.has(c.id));
export const edited = () => S.constants.filter(c => c.value !== c.start);

export function stats(t: number[], c: Num[]) {
  let n = 0, sum = 0, min = Infinity, max = -Infinity;
  for (let i = 0; i < t.length; i++) { const v = c[i]; if (v == null) continue; n++; sum += v; if (v < min) min = v; if (v > max) max = v; }
  return n ? { mean: sum / n, min, max, n } : null;
}
