// Adding K Dash to an agent, with stand-ins for its command line. Nothing of yours is touched.
import { spawnSync } from 'node:child_process'; import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { delimiter, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url'; import assert from 'node:assert/strict';
const win = process.platform === 'win32', agent = fileURLToPath(new URL('../agent/', import.meta.url)), tmp = realpathSync(mkdtempSync(join(tmpdir(), 'k dash '))), bin = join(tmp, 'bin'), log = join(tmp, 'log'), has = join(tmp, 'has'), cfg = join(tmp, 'config.toml');
const put = name => { const d = join(tmp, name); mkdirSync(join(d, 'node_modules'), { recursive: true }); for (const f of ['connect.mjs', 'server.mjs']) cpSync(agent + f, join(d, f)); return d; }, here = put('agent');
// One stand-in for both, which answers like Claude Code 2.1.358 and codex-cli 0.180.0 did on a Mac. `has` is the connection it holds. FAKE says what goes wrong.
mkdirSync(bin); writeFileSync(join(bin, 'fake.mjs'), `
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const [who, ...a] = process.argv.slice(2), has = ${JSON.stringify(has)}, how = process.env.FAKE, end = (n, t = '') => { console.error(t); process.exit(n); };
appendFileSync(${JSON.stringify(log)}, JSON.stringify([who, ...a]) + '\\n');
if (a[1] === 'add') {
  if (how === 'refuse') end(1, 'disk is full');
  if (who === 'claude' && existsSync(has)) end(1, 'MCP server k-dash already exists in user config');
  if (how === 'lost') end(1, 'disk is full');
  writeFileSync(has, a.at(-1));
  // codex-cli 0.180.0 writes its section again and drops your own timeouts.
  const cfg = ${JSON.stringify(cfg)}; if (who === 'codex' && existsSync(cfg)) { const [top, rest] = readFileSync(cfg, 'utf8').split(/(?=\\[other\\])/); writeFileSync(cfg, top.replace(/^\\w+_timeout_sec.*\\r?\\n/gm, '') + rest); }
}
if (a[1] === 'get') existsSync(has) && how !== 'unreadable' ? end(0, 'Args: ' + readFileSync(has, 'utf8')) : end(1, 'none');
if (a[1] === 'remove') { if (how === 'stuck') end(1, 'locked'); rmSync(has); }
`);
for (const n of ['claude', 'codex']) if (win) writeFileSync(join(bin, n + '.cmd'), `@node "%~dp0fake.mjs" ${n} %*\r\n`); else { writeFileSync(join(bin, n), `#!/bin/sh\nexec node "$(dirname "$0")/fake.mjs" ${n} "$@"\n`); chmodSync(join(bin, n), 0o755); }
const go = (a, { old, how = '', dir = here } = {}) => {
  for (const f of [log, has]) rmSync(f, { force: true }); if (old) writeFileSync(has, old);
  const PATH = [bin, dirname(process.execPath), ...(win ? [join(process.env.SystemRoot, 'System32')] : ['/usr/bin', '/bin'])].join(delimiter);
  const r = spawnSync(process.execPath, [join(dir, 'connect.mjs'), ...a], { cwd: tmp, encoding: 'utf8', env: { ...(win && process.env), FAKE: how, CODEX_HOME: tmp, CLAUDE_CONFIG_DIR: tmp, HOME: tmp, USERPROFILE: tmp, PATH } });
  return { ...r, all: r.stdout + r.stderr, calls: existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [], has: existsSync(has) ? readFileSync(has, 'utf8') : null };
};
const mine = join(here, 'server.mjs'), did = (r, what) => r.calls.some(c => c[2] === what);
try {
  let r = go(['claude', 'localhost:8004']); assert.equal(r.status, 0, r.all); assert.match(r.stdout, /Show me the K Dash code/); assert.ok(!did(r, 'remove'));
  assert.deepEqual(r.calls.find(c => c[2] === 'add'), ['claude', 'mcp', 'add', '--scope', 'user', 'k-dash', '--env', 'KDASH_URL=ws://localhost:8004', '--', 'node', mine]);
  // One is there already.
  r = go(['claude'], { old: '/old.mjs' }); assert.equal(r.status, 0, r.all); assert.equal(r.has, mine);
  r = go(['claude'], { how: 'refuse' }); assert.equal(r.status, 1); assert.match(r.all, /disk is full/); assert.doesNotMatch(r.all, /Done|old/);
  for (const [how, said] of [['refuse', /still there[^]*disk is full/], ['stuck', /still there[^]*locked/]]) { r = go(['claude'], { old: '/old.mjs', how }); assert.equal(r.status, 1); assert.equal(r.has, '/old.mjs', how); assert.match(r.all, said); assert.doesNotMatch(r.all, /Done/); }
  r = go(['claude'], { old: '/old.mjs', how: 'lost' }); assert.equal(r.status, 1); assert.match(r.all, /You have no k-dash connection now[^]*disk is full[^]*\/old\.mjs/); assert.doesNotMatch(r.all, /Done/);
  // Codex writes its own settings. We only add how long it may wait, and leave the rest alone, byte for byte.
  const toml = (line, nl = '\n') => `# é\nmodel = "x"\n\n[mcp_servers.k-dash] # ours\n${line}command = "node"\n\n[other]\ntool_timeout_sec = 5\n`.replace(/\n/g, nl), wait = 'tool_timeout_sec = 1800\n';
  const codex = (text, how) => { writeFileSync(cfg, text); const r = go(['codex'], { old: '/old.mjs', how }); assert.equal(r.status, how === 'refuse' ? 1 : 0, r.all); return { ...r, text: readFileSync(cfg, 'utf8') }; };
  for (const nl of ['\n', '\r\n']) { r = codex(toml('', nl)); assert.equal(r.text, toml(wait, nl)); assert.ok(!did(r, 'remove')); for (const line of [wait, 'tool_timeout_sec = 60\n', 'startup_timeout_sec = 40\ntool_timeout_sec = 60\n']) assert.equal(codex(toml(line, nl)).text, toml(line, nl)); assert.equal(codex(toml('startup_timeout_sec = 40\n', nl)).text, toml('startup_timeout_sec = 40\n' + wait, nl)); }
  r = codex(toml(''), 'unreadable'); assert.equal(r.text, toml('')); assert.match(r.stdout, /Add this line[^]*tool_timeout_sec = 1800/);
  r = codex(toml(''), 'refuse'); assert.equal(r.text, toml('')); assert.equal(r.has, '/old.mjs');
  // cmd on Windows swaps %NAME% for its value even inside quotes, so there we stop before anything happens.
  const odd = put('100 %PATH% & (b)'); r = go(['claude'], { dir: odd, old: '/old.mjs' });
  if (win) { assert.equal(r.status, 1); assert.match(r.all, /has a %/); assert.deepEqual(r.calls, []); } else { assert.equal(r.status, 0, r.all); assert.equal(r.has, join(odd, 'server.mjs')); }
  const signs = put('a & (b) ^c, d=e'); r = go(['claude'], { dir: signs }); assert.equal(r.status, 0, r.all); assert.equal(r.has, join(signs, 'server.mjs'));
  r = go(['other']); assert.deepEqual(JSON.parse(r.stdout.slice(r.stdout.indexOf('{'), r.stdout.lastIndexOf('}') + 1)), { mcpServers: { 'k-dash': { command: 'node', args: [mine] } } });
  assert.equal(go(['claude', 'a;b']).status, 1); assert.equal(go([]).status, 1);
  console.log('ok  connect adds K Dash to an agent, also from a folder with a space, keeps or names the old connection when it fails, and never says done then');
} finally { rmSync(tmp, { recursive: true, force: true }); }
