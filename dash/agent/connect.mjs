#!/usr/bin/env node
/**
 * Adds K Dash to your agent. Run it once, in the folder that has kdash.gradle in it:
 *   node agent/connect.mjs claude     Claude Code
 *   node agent/connect.mjs codex      Codex
 *   node agent/connect.mjs other      prints what to paste into any other app that takes MCP servers
 * A second word is the address of the page, if it isn't the usual one: node agent/connect.mjs claude localhost:8004
 * It saves no account and no key. Your agent keeps using whatever it is signed in to.
 */
import { spawnSync } from 'node:child_process'; import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const [who = '', at = ''] = process.argv.slice(2), here = fileURLToPath(new URL('.', import.meta.url)), server = fileURLToPath(new URL('server.mjs', import.meta.url)), win = process.platform === 'win32';
const fail = t => { console.error('\n' + t); process.exit(1); };
if (!['claude', 'codex', 'other'].includes(who)) fail('Say which agent: node agent/connect.mjs claude, codex or other');
if (at && !/^[\w.-]+(:\d+)?$/.test(at)) fail(`"${at}" is not an address like localhost:8003`);
// On Windows these commands are .cmd files, which only start through a shell. Quotes keep a path whole there, except for % and ", which no quoting makes safe.
if (win && who !== 'other' && /[%"]/.test(server)) fail(`This folder has a % or a " in its path, and Windows would change it on the way to your agent:\n  ${here}\nMove or rename the folder, then run this again. Nothing was changed.`);
const run = (cmd, args, o = {}) => spawnSync(cmd, win ? args.map(a => /^[\w.:/\\-]+$/.test(a) ? a : `"${a}"`) : args, { stdio: 'inherit', shell: win, ...o });
const quiet = (cmd, args) => { const r = run(cmd, args, { stdio: 'pipe', encoding: 'utf8' }); return { ok: r.status === 0, text: `${r.stdout || ''}${r.stderr || ''}`.trim() }; };
if (!existsSync(here + 'node_modules')) { console.log('Getting two small libraries...'); const r = run('npm', ['ci', '--no-fund', '--no-audit'], { cwd: here }); if (r.status !== 0) fail('npm could not get them. Your laptop needs internet for this step.'); }
const env = at ? { KDASH_URL: 'ws://' + at } : {}, vars = Object.entries(env).map(([k, v]) => `${k}=${v}`);
if (who === 'other') console.log(`\nPaste this into your app's MCP settings:\n\n${JSON.stringify({ mcpServers: { 'k-dash': { command: 'node', args: [server], ...(at && { env }) } } }, null, 2)}`);
else {
  const name = who === 'claude' ? 'Claude Code' : 'Codex', user = who === 'claude' ? ['--scope', 'user'] : [];
  if (run(who, ['--version'], { stdio: 'ignore' }).status !== 0) fail(`${name} isn't installed on this laptop, or its command "${who}" isn't found.`);
  const f = join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'config.toml'), read = () => existsSync(f) ? readFileSync(f, 'latin1') : ''; // latin1 gives every byte back as it was.
  const before = who === 'codex' ? read() : '', add = () => quiet(who, ['mcp', 'add', ...user, 'k-dash', ...vars.flatMap(v => ['--env', v]), '--', 'node', server]);
  // Codex replaces an older k-dash by itself. Claude Code refuses, and only then is the old one removed.
  let r = add();
  if (!r.ok) {
    const old = quiet(who, ['mcp', 'get', 'k-dash']);
    if (!old.ok) fail(`${name} did not take it:\n${r.text}`);
    if (!/already exists/i.test(r.text)) fail(`${name} did not take it. Your old k-dash connection is still there. It said:\n${r.text}`);
    const gone = quiet(who, ['mcp', 'remove', ...user, 'k-dash']);
    if (!gone.ok) fail(`${name} could not replace your old k-dash connection, so that one is still there. It said:\n${gone.text}`);
    r = add();
    if (!r.ok) fail(`Your old k-dash connection was removed, and then ${name} did not take the new one. You have no k-dash connection now. It said:\n${r.text}\n\nThe old one was:\n${old.text}\n\nRun this again, or add the old one back by hand.`);
  }
  console.log(r.text);
  if (who === 'codex') {
    // Codex gives up on a tool after a minute. Waiting for your question is one long call, up to 25 minutes.
    const want = 'tool_timeout_sec = 1800', section = t => {
      const h = /^[ \t]*\[mcp_servers\.k-dash\][ \t]*(?:#.*)?(\r?\n)/m.exec(t); if (!h) return;
      const at = h.index + h[0].length, rest = t.slice(at), end = rest.search(/^[ \t]*\[/m);
      return { at, eol: h[1], lines: [...(end < 0 ? rest : rest.slice(0, end)).matchAll(/^[ \t]*(\w+_timeout_\w+)[ \t]*=.*$/gm)] };
    };
    const now = read(); let t = now, ok = false;
    // `codex mcp add` drops the \r of a Windows file and any timeout you set yourself. Both go back.
    if (/\r\n/.test(before) && !/(^|[^\r])\n/.test(before)) t = t.replace(/\r?\n/g, '\r\n');
    const s = section(t), lacks = (l, key) => !l.some(x => x[1] === key);
    if (s) { const yours = (section(before)?.lines ?? []).filter(x => lacks(s.lines, x[1])), all = yours.map(x => x[0]); if (lacks([...s.lines, ...yours], 'tool_timeout_sec')) all.push(want); t = t.slice(0, s.at) + all.map(l => l + s.eol).join('') + t.slice(s.at); }
    try { if (s) { if (t !== now) writeFileSync(f, t, 'latin1'); ok = quiet('codex', ['mcp', 'get', 'k-dash']).ok; if (!ok) writeFileSync(f, now, 'latin1'); } } catch (e) { console.error(`${f}: ${e.message}`); }
    if (!ok) console.log(`\nK Dash is added, but its waiting time isn't set. Add this line under [mcp_servers.k-dash] in ${f}, or Codex stops waiting after a minute:\n  ${want}`);
  }
}
console.log(`\nDone. Now start ${{ claude: 'Claude Code', codex: 'Codex', other: 'your agent' }[who]} and say:\n\n  Show me the K Dash code, then wait for my questions.\n`);
