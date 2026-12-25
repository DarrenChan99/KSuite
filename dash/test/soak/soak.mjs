// Runs Soak.java for some minutes with laptops around it, then says what happened.
//   node test/soak/soak.mjs FOLDER [minutes]      after: javac into build/soak (see below)
//   javac --release 8 -d build/soak $(find core/src test/java -name '*.java') test/soak/Soak.java
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), dash = join(here, '..', '..');
const WebSocket = createRequire(join(dash, 'agent', 'server.mjs'))('ws');
const out = process.argv[2], minutes = +(process.argv[3] ?? 120);
mkdirSync(out, { recursive: true });
// Heap capped well under the 512 MB the task allows. Two processors each, so GC threads stay few.
const java = role => spawn('java', ['-Xms16m', '-Xmx256m', '-XX:ActiveProcessorCount=2', `-Xlog:gc,safepoint:file=${join(out, role + '-gc.log')}:uptimemillis`, '-cp', join(dash, 'build', 'soak'), 'org.ksuite.dash.Soak', role, out, String(minutes)], { stdio: ['ignore', 'pipe', 'inherit'] });
const robot = java('robot'), control = java('control');
control.stdout.resume();
const note = m => appendFileSync(join(out, 'pages.jsonl'), JSON.stringify({ s: Math.round(process.uptime()), ...m }) + '\n');
writeFileSync(join(out, 'pages.jsonl'), '');

let port, ending = false, two = [], joins = 0, good = 0, bad = 0, done = '';
/** A page. It counts what it gets and checks that time never goes back. */
function page(name, onHello) {
  const ws = new WebSocket(`ws://localhost:${port}`, { origin: `http://localhost:${port}` }), p = { ws, frames: 0, messages: 0, last: -1, backwards: 0 };
  ws.on('message', d => {
    const m = JSON.parse(d);
    p.messages++;
    if (m.k === 'hello') { onHello?.(m); p.last = m.f.at(-1)?.[0] ?? -1; }
    if (m.k === 's') for (const f of m.f) { p.frames++; if (f[0] < p.last) p.backwards++; p.last = f[0]; }
  });
  ws.on('error', e => note({ page: name, error: e.message }));
  ws.on('close', () => { if (!ending && !p.left) note({ page: name, dropped: true }); });
  return p;
}
/** A laptop that opens the dashboard and then reads nothing. */
function deaf() {
  const s = net.connect(port, 'localhost', () => { s.write(`GET / HTTP/1.1\r\nHost: localhost:${port}\r\nOrigin: http://localhost:${port}\r\nSec-WebSocket-Key: x\r\n\r\n`); s.pause(); });
  s.on('error', () => {});
  return s;
}

robot.on('exit', () => { ending = true; });
robot.stdout.on('data', d => {
  done = /robot done: .*/.exec(d)?.[0] ?? done;
  const m = /port (\d+)/.exec(d);
  if (!m || port) return;
  port = +m[1];
  two = [page('one'), page('two')];
  let sets = 0, quiet = deaf();
  setInterval(() => {
    const t = Date.now(), p = page('joiner', h => { if (h.names.length >= 55) good++; else bad++; note({ joined: h.names.length, frames: h.f.length, logs: h.logs.length, ms: Date.now() - t }); });
    joins++;
    setTimeout(() => { p.left = true; p.ws.close(); }, 20000);
  }, 60000);
  setInterval(() => { quiet.destroy(); quiet = deaf(); note({ deaf: 'new' }); }, 300000);
  setInterval(() => { if (two[0].ws.readyState === 1) { two[0].ws.send(JSON.stringify({ k: 'set', id: 'Soak.gain', value: 1 + (++sets % 5) / 10 })); } }, 30000);
  setInterval(() => note({ pages: two.map(p => ({ frames: p.frames, backwards: p.backwards, open: p.ws.readyState === 1 })), joins, good, bad }), 60000);
});

let left = 2;
// 'close', not 'exit': the last line the robot printed has arrived by then.
for (const child of [robot, control]) child.on('close', code => { note({ exit: code }); if (--left === 0) { note({ end: true, done, pages: two.map(p => ({ frames: p.frames, backwards: p.backwards })), joins, good, bad }); report(); process.exit(code); } });

function report() {
  const rows = f => { const [head, ...l] = readFileSync(join(out, f), 'utf8').trim().split('\n'); const h = head.split(','); return l.map(r => Object.fromEntries(r.split(',').map((v, i) => [h[i], v === '' ? null : +v]))); };
  for (const role of ['robot', 'control']) {
    const s = rows(`${role}-samples.csv`), st = rows(`${role}-stalls.csv`), end = s.at(-1);
    const gc = readFileSync(join(out, `${role}-gc.log`), 'utf8').split('\n').map(l => /^\[(\d+)ms\].*Pause (.*?) (\d+)M->(\d+)M\(\d+M\) ([\d.]+)ms/.exec(l)).filter(Boolean).map(m => ({ at: +m[1], what: m[2], ms: +m[5] }));
    const forced = gc.filter(g => g.what.includes('System.gc')), own = st.filter(x => !forced.some(g => Math.abs(g.at - x.uptimeMs) < g.ms + 50));
    const inGc = x => gc.some(g => x.uptimeMs >= g.at - 1 && x.uptimeMs - x.wallMs <= g.at + 1);
    const kinds = { 'CPU over 2 ms': own.filter(x => x.cpuMs > 2 && !inGc(x)), 'waited for a lock': own.filter(x => x.cpuMs <= 2 && x.monitorWaits > 0 && !inGc(x)), 'during a GC pause': own.filter(inGc), 'off the CPU, no GC and no lock': own.filter(x => x.cpuMs <= 2 && !x.monitorWaits && !inGc(x)) };
    console.log(`\n${role}: ${end.loops} loops in ${end.seconds} s, worst ${end.worstMs} ms (CPU ${end.worstCpuMs} ms), over 2 ms: ${end.over2ms}, over 10 ms: ${end.over10ms}`);
    console.log(`  stalls over 2 ms, not counting the ${forced.length} GCs this test forced: ${own.length}`);
    for (const [k, v] of Object.entries(kinds)) console.log(`    ${k}: ${v.length}${v.length ? `, longest ${Math.max(...v.map(x => x.wallMs))} ms` : ''}`);
    const pauses = gc.filter(g => !g.what.includes('System.gc')).map(g => g.ms);
    console.log(`  GC pauses: ${pauses.length}, longest ${pauses.length ? Math.max(...pauses) : 0} ms`);
    console.log(`  live heap after a full GC, MB: ${s.filter(r => r.liveAfterFullGcMB != null).map(r => `${Math.round(r.seconds / 60)}min=${r.liveAfterFullGcMB}`).join(' ')}`);
    console.log(`  threads ${Math.min(...s.map(r => r.threads))} to ${Math.max(...s.map(r => r.threads))}, open files ${Math.min(...s.map(r => r.openFiles))} to ${Math.max(...s.map(r => r.openFiles))}, clients ${s.map(r => r.clients).filter((c, i) => i % 30 === 0).join('')} (every 5 min), K Dash threads ${Math.min(...s.slice(1).map(r => r.kdashThreads))} to ${Math.max(...s.map(r => r.kdashThreads))}, recorded ${end.recordedMB} MB, load ${Math.min(...s.map(r => r.load))} to ${Math.max(...s.map(r => r.load))}`);
  }
  console.log('\nlast page line: ' + readFileSync(join(out, 'pages.jsonl'), 'utf8').trim().split('\n').filter(l => l.includes('"end"')).at(-1));
}
