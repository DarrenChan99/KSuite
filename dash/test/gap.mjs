// The stopped time between two runs is a break, on the live lines and on a compared run. Needs ui/node_modules.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ui = fileURLToPath(new URL('../ui/', import.meta.url));
const { createServer } = await import(pathToFileURL(createRequire(ui + 'package.json').resolve('vite')).href);
const none = () => {}, store = { getItem: () => null, setItem: none, removeItem: none };
Object.assign(globalThis, { location: { search: '', protocol: 'http:', pathname: '/' }, window: { parent: null }, localStorage: store, sessionStorage: store, addEventListener: none, requestAnimationFrame: none });
window.parent = window;
const server = await createServer({ root: ui, logLevel: 'silent', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
try {
  const { S, receive } = await server.ssrLoadModule('/src/store.ts'), { ghost } = await server.ssrLoadModule('/src/view.ts');
  const state = (phase, t) => receive({ k: 'state', op: 'A', phase, t, battery: 12, agent: false });
  const samples = (from, n) => receive({ k: 's', f: Array.from({ length: n }, (_, i) => [from + i * 100, 0, i]) });
  /** Every stretch with no samples has a null in it, so no line is drawn across. */
  const broken = line => { for (let i = 1; i < S.t.length; i++) if (S.t[i] - S.t[i - 1] > 1000) assert.ok(line[i - 1] === null || line[i] === null, `a line crosses ${S.t[i - 1]} to ${S.t[i]}: ${line[i - 1]} to ${line[i]}`); };
  receive({ k: 'hello', robot: 'r', names: ['speed'], ops: [], constants: [], logs: [], f: [] });
  state('running', 1000); samples(1000, 100); state('stopped', 10950);   // a 10 s run
  state('running', 12000); samples(12000, 30); state('stopped', 14950);  // a 3 s run
  state('init', 18000); samples(18000, 30);                              // the next one, waiting at Init
  S.ghost = S.runs[1].n;                                                 // compare the long run
  broken(S.cols.get('speed')); broken(ghost('speed', S.t));
  state('running', 40000); samples(40030, 30);
  assert.equal(S.runStart, 40000, 'a run starts when the robot says, not where the last one ended');
  broken(S.cols.get('speed')); broken(ghost('speed', S.t));
  assert.equal(ghost('speed', S.t)[S.t.indexOf(40030)], 1, 'and the compared run is lined up with that start');
  state('stopped', 43100);
  assert.ok(S.runs[0].t[0] >= 40000 && S.runs[0].cols.get('speed')[0] !== null, 'the saved run holds none of the stopped time');
  console.log('ok  stopped time is a break, and Compare lines up from Start');
  // A clock mismatch forces reconnect to use the last sample, even if another had the same time.
  receive({ k: 's', f: [[43000, 0, 29]] });
  S.marks.push({ t: 43000, text: 'kept' });
  receive({ k: 'hello', robot: 'r', names: ['speed'], ops: [], constants: [], logs: [],
    f: [[43000, 0, 1], [43000, 0, 29], [53000, 0, 2]] });
  assert.equal(S.marks.length, 1, 'reconnect matches the second sample in a millisecond');
} finally { await server.close(); }
