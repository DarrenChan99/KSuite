// The grid's Telemetry panel in a real browser, against the simulator. Needs Playwright, and skips without it.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('SKIPPED: tile tests. Install Playwright to run them.'); process.exit(0); }
const root = fileURLToPath(new URL('..', import.meta.url)), PORT = 18031;
const bot = spawn('java', ['-Xmx256m', '-cp', root + 'build/classes', 'org.ksuite.dash.Bot', root + 'ui/dist', PORT], { stdio: ['pipe', 'pipe', 'ignore'] }); await new Promise(r => bot.stdout.once('data', r));
const say = (...l) => bot.stdin.write('screen ' + l.join('~') + '\n');
const browser = await chromium.launch(), errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }); p.setDefaultTimeout(5000); p.on('pageerror', e => errors.push(String(e)));
  await p.goto(`http://localhost:${PORT}/`); await p.locator('.link.live').waitFor();
  const add = async name => { await p.getByRole('button', { name: 'Add', exact: true }).click(); await p.getByRole('menuitem', { name }).click(); };
  await add('Telemetry'); await p.getByText('Your telemetry shows here').waitFor(); console.log('ok  an empty panel says what will show there');
  await p.getByRole('button', { name: 'Init' }).click(); await p.getByRole('button', { name: 'Start' }).click(); await p.locator('.phase.running').waitFor();
  say('Speed : 31.5', 'Arm : up', 'Wi-Fi password : hunter two', '<b>bold</b>', 'Pose | x : 1 | y : 2');
  const t = p.locator('.tele'); await t.getByText('31.5').waitFor(); const text = await t.innerText();
  assert.ok(text.includes('<b>bold</b>') && text.includes('Pose | x : 1 | y : 2')); assert.ok(!text.includes('hunter') && text.includes('[hidden]')); console.log('ok  lines show as sent, as plain text, with passwords hidden');
  assert.equal(await t.locator('.pins b').innerText(), '31.5'); await t.getByRole('button', { name: 'Pin Arm' }).click(); assert.deepEqual(await t.locator('.pins b').allInnerTexts(), ['31.5', 'up']);
  await p.reload(); await p.locator('.tele .pins b').nth(1).waitFor(); assert.deepEqual(await t.locator('.pins b').allInnerTexts(), ['31.5', 'up']); console.log('ok  pins, the panel and the newest lines are still there after a reload');
  await t.locator('.pins section').first().dragTo(p.locator('.plot').first()); await p.locator('.ghead').first().getByText('telemetry/Speed').or(p.locator('.ghead .key', { hasText: 'Speed' })).first().waitFor(); console.log('ok  a number drags onto a graph');
  await add('Telemetry'); assert.equal(await p.locator('.tele').count(), 1); console.log('ok  adding it twice goes to the one that is there');
  await p.getByRole('button', { name: 'Stop' }).click(); await t.getByText('Stopped. These are the last lines.').waitFor();
  await p.getByRole('button', { name: 'Init' }).click(); await t.getByText('No lines yet').waitFor(); console.log('ok  a stopped OpMode is marked, and the next one starts empty');
  assert.deepEqual(errors, []);
} finally { await browser.close(); bot.kill(); }
