// Reads back what RecordTest recorded, cuts the files where a power cut might, and pulls them over a pretend adb.
//   node test/runs.mjs build/rec
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join as path, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { read, join, csv, wpilog, record, start, header } from '../agent/kdr.mjs';

const rec = resolve(process.argv[2]), here = dirname(fileURLToPath(import.meta.url));
let passed = 0, failed = 0;
const test = (what, f) => { try { f(); passed++; console.log('ok  ' + what); } catch (e) { failed++; console.log(`FAILED  ${what}\n${e.message}`); } };
const load = (dir, n) => read(readFileSync(path(rec, dir, n)));

test('a recorded run has its signals, constants, OpMode changes and tuned values', () => {
  const r = join([load('basics', 'run-000001-001.kdr')]);
  assert.equal(r.op, 'Red Auto');
  assert.equal(r.t.length, 100);
  assert.deepEqual([...r.cols.keys()], ['i', 'sig/baaaaa', 'sig/caaaaa', 'sig/daaaaa']);
  assert.equal(r.cols.get('i')[99], 99);
  assert.equal(r.cols.get('sig/daaaaa')[10], undefined);
  assert.ok(Math.abs(r.cols.get('sig/baaaaa')[60] - Math.sin(60 / 50 + 1)) < 1e-6);
  assert.deepEqual(r.constants.map(c => [c.id, c.value]), [['Rec.k', 1.5], ['Rec.on', true]]);
  assert.deepEqual(r.marks.map(m => m.text), ['init', 'running', 'stopped']);
  const tuned = join([load('basics', 'run-000003-001.kdr')]);
  assert.deepEqual(tuned.constants[0], { id: 'Rec.k', name: 'Rec.k', value: 2.5, start: 1.5 });
  assert.ok(tuned.marks.some(m => m.text === 'Rec.k 2.5'));
});

const whole = readFileSync(path(rec, 'cut', 'run-000001-001.kdr')), all = read(whole);
test('cut anywhere, the file opens and holds every loop before the cut', () => {
  assert.equal(all.frames.length, 1000);
  assert.ok(!all.cut);
  let seed = 7;
  const at = [...Array(300).keys()].map(i => i + 6);
  for (let i = 0; i < 3000; i++) at.push(6 + (seed = seed * 48271 % 2147483647) % (whole.length - 6));
  let before = 0, last = 0;
  for (const n of at.sort((a, b) => a - b)) {
    const r = read(whole.subarray(0, n));
    assert.deepEqual(r.frames.at(-1), all.frames[r.frames.length - 1], `cut at ${n}`);
    assert.ok(r.frames.length >= before, `cut at ${n}`);
    // Between one cut and a later one, only the bytes between them can add loops.
    assert.ok(r.frames.length - before <= Math.ceil((n - last) / 100) + 1);
    before = r.frames.length; last = n;
  }
  for (let n = 0; n < 6; n++) assert.throws(() => read(whole.subarray(0, n)), /cut off/);
});

test('zeros, junk or a changed byte after a cut are not read as data', () => {
  const half = whole.subarray(0, whole.length >> 1), good = read(half).frames.length;
  for (const tail of [Buffer.alloc(4096), Buffer.alloc(4096, 0xff), whole.subarray(100, 900)]) {
    const r = read(Buffer.concat([half, tail]));
    assert.equal(r.frames.length, good);
    assert.ok(r.cut);
  }
  const bad = Buffer.from(whole);
  bad[whole.length >> 1] ^= 1;
  const r = read(bad);
  assert.ok(r.cut && r.frames.length >= good - 1 && r.frames.length <= good);
});

test('at every moment, all but the last second was on the disk', () => {
  const { loops, syncs } = JSON.parse(readFileSync(path(rec, 'cut.json'), 'utf8'));
  const safe = syncs.map(([t, n]) => [t, n < 6 ? -1 : read(whole.subarray(0, n)).frames.at(-1)?.[1 + 1] ?? -1]);
  let longest = 0;
  // Until the next sync finishes, the disk holds what the last one did. The oldest loop not on it must be under a second old.
  for (let i = 0; i + 1 < safe.length; i++) {
    const oldest = loops[safe[i][1] + 1];
    if (oldest != null) longest = Math.max(longest, safe[i + 1][0] - oldest);
  }
  console.log(`      the most a power cut could have lost here: ${longest.toFixed(0)} ms`);
  assert.ok(longest <= 1000, `${longest} ms`);
  assert.equal(safe.at(-1)[1], 999);
});

test('CSV has one row per loop, with gaps left empty', () => {
  const lines = csv(join([load('basics', 'run-000001-001.kdr')])).trim().split('\n');
  assert.equal(lines.length, 101);
  assert.equal(lines[0], 'seconds,i,sig/baaaaa,sig/caaaaa,sig/daaaaa');
  assert.match(lines[1], /^0\.000,0,0\.841471,0\.9092974,$/);
});

// The examples in the published format. Its Start example spells int64 wrong in hex (66 64 for 36 34), so those two bytes are right here.
const hex = s => s.split(' ').map(x => parseInt(x, 16));
test('WPILOG records match the examples in the published format', () => {
  assert.deepEqual(header, hex('57 50 49 4c 4f 47 00 01 00 00 00 00'));
  assert.deepEqual(record(1, 1000000, [3, 0, 0, 0, 0, 0, 0, 0]), hex('20 01 08 40 42 0f 03 00 00 00 00 00 00 00'));
  assert.deepEqual(start(1, 1000000, 'test', 'int64'), hex('20 00 1a 40 42 0f 00 01 00 00 00 04 00 00 00 74 65 73 74 05 00 00 00 69 6e 74 36 34 00 00 00 00'));
});

/** A reader written from the format alone. */
function datalog(b) {
  assert.equal(Buffer.from(b.subarray(0, 6)).toString(), 'WPILOG');
  const names = new Map(), values = new Map();
  let at = 12;
  const int = (n) => { let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + b[at + i]; at += n; return v; };
  while (at < b.length) {
    const h = b[at++], id = int((h & 3) + 1), size = int((h >> 2 & 3) + 1), us = int((h >> 4 & 7) + 1), p = Buffer.from(b.subarray(at, at + size));
    assert.ok(at + size <= b.length);
    at += size;
    if (id === 0) { const n = p.readUInt32LE(5), name = p.toString('utf8', 9, 9 + n), m = p.readUInt32LE(9 + n); names.set(p.readUInt32LE(1), { name, type: p.toString('utf8', 13 + n, 13 + n + m) }); values.set(name, []); }
    else { const { name, type } = names.get(id); values.get(name).push([us, type === 'double' ? p.readDoubleLE() : type === 'boolean' ? !!p[0] : p.toString()]); }
  }
  return values;
}
test('the WPILOG of a run reads back with every sample', () => {
  const r = join([load('basics', 'run-000003-001.kdr')]), v = datalog(wpilog(r));
  assert.equal(v.get('i').length, 3);
  assert.deepEqual(v.get('i').map(x => x[1]), [0, 1, 2]);
  assert.equal(v.get('i')[0][0], r.t[0] * 1000);
  assert.deepEqual(v.get('constants/Rec.k').map(x => x[1]), [1.5, 2.5]);
  assert.deepEqual(v.get('constants/Rec.on').map(x => x[1]), [true]);
  assert.deepEqual(v.get('opmode/state').map(x => x[1]), ['Tuned running', 'Tuned stopped']); // No samples came during init, so the file begins at running.
});

test('a long run in parts joins back together, also when its first part was deleted', () => {
  const names = readdirSync(path(rec, 'half')).sort(), parts = names.map(n => load('half', n));
  const r = join(parts);
  assert.equal(r.t.length, 360000);
  assert.equal(r.t.at(-1) - r.t0, 1799995);
  assert.ok(r.cols.size === 60 && !r.cut && !r.lost);
  for (let i = 0; i < 360000; i += 997) assert.equal(r.cols.get('sig/aaaaaa')[i], i);
  const late = join(parts.slice(3));
  assert.equal(late.part, 4);
  assert.ok(late.t.length > 0 && late.t.length < 360000);
});

test('half an hour of 60 signals at 200 loops a second converts to WPILOG', () => {
  const r = join(readdirSync(path(rec, 'half')).sort().map(n => load('half', n))), b = wpilog(r);
  // 21.6 million samples, each at least a header, an id, a size, a time and 8 bytes.
  assert.ok(b.length > 21.6e6 * 13, `${b.length} bytes`);
});

const tmp = path(rec, 'pull'), runs = path(here, '..', 'agent', 'runs.mjs');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(path(tmp, 'hub'), { recursive: true });
for (const n of readdirSync(path(rec, 'basics'))) writeFileSync(path(tmp, 'hub', n), readFileSync(path(rec, 'basics', n)));
// A pretend adb. It also lists a name that tries to get out of the folder.
// Windows cannot start a shell script as a program, so node stands in: "adb shell ls" runs the file "shell" in the folder it starts in.
writeFileSync(path(tmp, 'package.json'), '{"type":"commonjs"}');
writeFileSync(path(tmp, 'shell'), `const fs = require('fs');
if (process.env.NO_HUB) { console.error('adb: no devices/emulators found'); process.exit(1); }
if (process.argv[2] !== 'ls') process.exit(1);
console.log([...fs.readdirSync('hub'), '../../evil.kdr', 'run-000001-001.kdr;rm x'].join('\\n'));
`);
writeFileSync(path(tmp, 'pull'), `const fs = require('fs'), name = require('path').basename(process.argv[2]);
if (process.env.NO_HUB) process.exit(1);
fs.appendFileSync('pulled', process.argv[2] + '\\n'); fs.copyFileSync('hub/' + name, process.argv[3]);
`);
const cli = (args, env = {}) => execFileSync('node', [runs, ...args], { cwd: tmp, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, ADB: process.execPath, ADB_SERVER_SOCKET: 'tcp:127.0.0.1:1', ...env } });

test('runs.mjs pull copies only run files and writes CSV and WPILOG', () => {
  const said = cli(['pull', path(tmp, 'out')]);
  assert.match(said, /Copied 3 files/);
  assert.equal(readFileSync(path(tmp, 'pulled'), 'utf8').trim().split('\n').length, 3);
  for (const n of ['run-000001-Red-Auto.csv', 'run-000001-Red-Auto.wpilog', 'run-000003-Tuned.wpilog']) assert.ok(existsSync(path(tmp, 'out', n)), n);
});
test('with no hub it says so', () => {
  assert.throws(() => cli(['pull', path(tmp, 'none')], { NO_HUB: '1' }), e => /adb could not list/.test(e.stderr) && /no devices/.test(e.stderr));
});

console.log(failed ? `${failed} FAILED` : `${passed} run file tests passed.`);
process.exit(failed ? 1 : 0);
