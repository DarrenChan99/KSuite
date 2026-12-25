// What the page costs a laptop. Not part of check.sh, because timings depend on the machine. Needs Playwright.
//   node test/speed.mjs            every case, 3 times
//   KDASH_UI=/some/build/ RUNS=5 ONLY=heavy node test/speed.mjs      PROF=1 lists the busiest functions
// A pretend robot sends 100 loops a second in 20 messages a second, as the real one does.
import http from 'node:http'; import os from 'node:os'; import { createHash } from 'node:crypto'; import { existsSync, readFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), UI = (process.env.KDASH_UI || fileURLToPath(new URL('../ui/dist', import.meta.url))).replace(/\/?$/, '/'), RUNS = +(process.env.RUNS || 3), SECONDS = +(process.env.SECONDS || 4), sleep = ms => new Promise(r => setTimeout(r, ms));
const CASES = {
  'default':            { signals: 8, history: 30 },
  'heavy':              { signals: 60, history: 600 },
  'heavy, 3 min shown': { signals: 60, history: 600, span: '180' },
  'heavy, Signals open':{ signals: 60, history: 600, tool: 'Signals' },
  'heavy, 6 hidden tabs':{ signals: 60, history: 600, hidden: 6 },
  'heavy, mouse on graph':{ signals: 60, history: 600, hover: true },
  'heavy, no side panels':{ signals: 60, history: 600, bare: true },
};
let now = CASES.default;
const FLY = ['flywheel/target', 'flywheel/speed', 'flywheel/error', 'flywheel/power', 'robot/battery', 'robot/loopMs', 'pose/x', 'pose/y'];
const names = n => Array.from({ length: n }, (_, i) => FLY[i] ?? `part${i % 7}/signal${i}`);
const value = (k, i) => k === 0 ? 33 : +(Math.sin(i / 60 + k) * 10 + Math.sin(i * 1.7 + k) * 0.3).toFixed(15);
const loop = (i, n) => { let s = '[' + i * 10; for (let k = 0; k < n; k++) s += ',' + k + ',' + value(k, i); return s + ']'; };
const packet = s => { const d = Buffer.from(s), h = d.length < 126 ? Buffer.from([0x81, d.length]) : d.length < 65536 ? Buffer.from([0x81, 126, d.length >> 8, d.length & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x81; b[1] = 127; b.writeBigUInt64BE(BigInt(d.length), 2); return b; })(); return Buffer.concat([h, d]); };
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0], f = UI + (p === '/' ? 'index.html' : p.slice(1)); if (!existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] ?? 'text/plain' }).end(readFileSync(f)); });
srv.on('upgrade', (q, s) => {
  s.on('error', () => {}); s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
  const n = now.signals, say = m => s.write(packet(typeof m === 'string' ? m : JSON.stringify(m))), state = t => say({ k: 'state', t, op: 'Speed', phase: 'running', battery: 12.4, agent: false, pages: 1, uses: Array.from({ length: 12 }, (_, i) => `C#k${i}`) });
  const constants = Array.from({ length: 12 }, (_, i) => ({ id: `C.k${i}`, group: 'C', owner: `C#k${i}`, name: `k${i}`, type: 'num', value: i, start: i, options: null }));
  say({ k: 'hello', v: 1, robot: 'Speed test', names: names(n), ops: [{ name: 'Speed', kind: 'TeleOp' }], constants, logs: Array.from({ length: 1000 }, (_, i) => ({ t: i, level: 'I', tag: 'Robot', text: `line ${i} of a log`, n: 1 })), f: [] });
  let i = 0; const past = now.history * 100;
  while (i < past) { const f = []; for (let k = 0; k < 1000 && i < past; k++) f.push(loop(i++, n)); say(`{"k":"s","f":[${f}]}`); }
  state(1); const t0 = performance.now() - i * 10;
  const every = setInterval(() => { const f = []; while (i * 10 < performance.now() - t0) f.push(loop(i++, n)); if (f.length) say(`{"k":"s","f":[${f}]}`); }, 50), beat = setInterval(() => state(i * 10), 1000);
  s.on('close', () => { clearInterval(every); clearInterval(beat); }); s.on('data', () => {});
});
await new Promise(r => srv.listen(18009, r));
const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];
const b = await chromium.launch({ args: ['--enable-precise-memory-info'] });
async function once(c) {
  now = c; const x = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: +(process.env.DPR || 1) }), p = await x.newPage(), open = async () => { await p.goto('http://localhost:18009/'); await p.locator('.link.live').waitFor({ timeout: 60000 }); };
  if (c.bare) await p.addInitScript(() => localStorage.setItem('k-dash-sides-1', JSON.stringify({ left: null, right: null, bottom: null, w: { left: 280, right: 320, bottom: 200 } })));
  await open();
  if (c.hidden) {
    // The page saves its layout only after a change, so add a graph and close it again.
    await p.getByRole('button', { name: 'Add', exact: true }).click(); await p.getByRole('menuitem', { name: 'Graph' }).click(); await p.locator('.dv-tab', { hasText: 'Graph' }).locator('.dv-default-tab-action').click(); await p.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('k-dash-layout-1'))?.panels ?? {}).length === 3, null, { timeout: 5000 });
    await p.evaluate(n => { const l = JSON.parse(localStorage.getItem('k-dash-layout-1')), leaf = o => o.type === 'leaf' ? o : leaf(o.data[0]), d = leaf(l.grid.root).data; for (let i = 0; i < n; i++) { const id = 'h' + i; d.views.push(id); l.panels[id] = { ...l.panels.g1, id, title: id, params: { signals: [`part${(8 + i) % 7}/signal${8 + i}`] } }; } localStorage.setItem('k-dash-layout-1', JSON.stringify(l)); }, c.hidden);
    await open(); if (await p.locator('.dv-tab').count() !== 3 + c.hidden) throw Error('the hidden tabs are missing');
  }
  if (c.tool) await p.locator('.stripe').getByRole('button', { name: c.tool, exact: true }).click();
  if (c.span) await p.getByLabel('Time shown').first().selectOption(c.span);
  if (c.hover) { const r = await p.locator('.u-over').first().boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + 50); }
  await sleep(1200);
  const s = await x.newCDPSession(p); await s.send('Performance.enable'); await s.send('HeapProfiler.collectGarbage');
  const read = async () => Object.fromEntries((await s.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await p.evaluate(() => { window.gaps = []; let was = 0; requestAnimationFrame(function f(t) { if (was) gaps.push(t - was); was = t; requestAnimationFrame(f); }); });
  await s.send('Profiler.enable'); await s.send('Profiler.setSamplingInterval', { interval: 500 }); await s.send('Profiler.start');
  const a = await read(), t = performance.now(); await sleep(SECONDS * 1000); const z = await read(), secs = (performance.now() - t) / 1000, gaps = await p.evaluate(() => gaps);
  const { profile } = await s.send('Profiler.stop'), own = new Map(), by = new Map(profile.nodes.map(n => [n.id, n])); profile.samples.forEach((id, i) => { const f = by.get(id).callFrame, k = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}:${f.columnNumber + 1}`; own.set(k, (own.get(k) ?? 0) + profile.timeDeltas[i] / 1000 / secs); });
  if (process.env.PROF) console.log([...own].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => `    ${v.toFixed(1).padStart(6)} ms/s  ${k}`).join('\n'));
  await s.send('HeapProfiler.collectGarbage'); const heap = (await read()).JSHeapUsedSize / 1e6; await x.close();
  const per = k => (z[k] - a[k]) * 1000 / secs; return { script: [...own].reduce((n, [k, v]) => /^\((idle|program|root)\)/.test(k) ? n : n + v, 0), task: per('TaskDuration'), fps: gaps.length / secs, long: gaps.filter(g => g > 34).length / secs, heap };
}
console.log(`${UI}\n${RUNS} runs of ${SECONDS} s each, middle value (lowest to highest)`);
for (const [name, c] of Object.entries(CASES)) { if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) continue;
  const r = []; for (let i = 0; i < RUNS; i++) r.push(await once(c)); const f = (k, d = 0) => { const l = r.map(x => x[k]); return `${mid(l).toFixed(d)} (${Math.min(...l).toFixed(d)} to ${Math.max(...l).toFixed(d)})`; };
  console.log(`${name.padEnd(22)} script ${f('script')} ms/s, all main thread ${f('task')} ms/s, ${f('fps')} fps, late frames ${f('long', 1)}/s, heap ${f('heap')} MB, load ${os.loadavg()[0].toFixed(1)}`); }
await b.close(); srv.close(); process.exit(0);
