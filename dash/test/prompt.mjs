// What Copy to agent copies when the messages look like a real robot's, which forgets the OpMode's name at Stop. Needs ui/node_modules.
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
  const { S, receive, cmd } = await server.ssrLoadModule('/src/store.ts'), { prompt } = await server.ssrLoadModule('/src/prompt.ts');
  const T = Date.now() % 1e6, C = (id, owner) => ({ id, group: id.split('.')[0], owner, name: id.split('.')[1], type: 'num', value: 1, start: 1, options: null });
  const state = (op, phase, t) => receive({ k: 'state', op, phase, t: T + t, battery: 12, agent: true, uses: op ? [op] : null });
  const samples = (from, n) => receive({ k: 's', f: Array.from({ length: n }, (_, i) => [T + from + i * 100, 0, from + i]) }), say = (t, text) => receive({ k: 'logs', l: [{ t: T + t, level: 'I', tag: 'Team', text, n: 1 }] });
  const set = value => receive({ k: 'const', id: 'Lift.kP', value, t: T });
  receive({ k: 'hello', robot: 'Control Hub', names: ['speed'], ops: [], constants: [C('Lift.kP', 'Lift'), C('Arm.kP', 'Arm')], logs: [], f: [[T, 0, 0]] });
  state('Lift', 'init', 900); state('Lift', 'running', 1000); assert.doesNotMatch(prompt(''), /speed: /, 'no old samples before the first new one');
  samples(1000, 40); say(2000, 'lift line'); set(2); state('', 'stopped', 5000);
  set(9); assert.match(prompt(''), /OpMode: Lift[^]*- Lift\.kP = 2 \(1 in the code\)[^]*lift line/, 'the values and log of the run, not of now'); assert.doesNotMatch(prompt(''), /Arm\.kP/);
  state('Arm', 'init', 20000); say(20100, 'arm line'); const t = prompt('Why?');
  assert.match(t, /^Why\?[^]*OpMode: Lift[^]*All constants[^]*lift line/); assert.doesNotMatch(t, /arm line/, 'not the log of the next OpMode');
  assert.equal(cmd.chat('lost?'), false); assert.equal(S.chat.length, 0, 'a question that never left is not shown as asked');
  receive({ k: 'propose', n: 1, id: 'Lift.kP', from: 9, to: 5, why: '' }); S.chat[0].sent = true; set(7); assert.equal(S.chat[0].done, undefined, 'another value is not this suggestion'); S.chat[0].sent = true; set(5); assert.equal(S.chat[0].done, 'applied');
  console.log('ok  Copy to agent keeps one run together: its constants, samples and log');
} finally { await server.close(); }
