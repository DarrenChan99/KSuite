#!/usr/bin/env node
/**
 * Gets recorded runs off the robot and turns them into CSV and WPILOG (AdvantageScope opens it).
 *   node dash/agent/runs.mjs pull [folder]        copy every run over adb, then convert
 *   node dash/agent/runs.mjs convert folder       convert .kdr files you already have
 * ADB names the adb program, if it isn't on the PATH.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join as path } from 'node:path';
import { read, join, csv, wpilog } from './kdr.mjs';

const ON_HUB = '/sdcard/FIRST/kdash/runs', NAME = /^run-(\d{6,9})-(\d{3,6})\.kdr$/;
const adb = (...args) => execFileSync(process.env.ADB || 'adb', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function pull(folder) {
  let list;
  try { list = adb('shell', 'ls', ON_HUB); }
  catch (e) { throw Error(`adb could not list ${ON_HUB}. Is the hub plugged in, and has a run been recorded?\n${String(e.stderr || e.message).trim()}`); }
  // Only names K Dash makes, so nothing the robot says can write outside the folder.
  const names = list.split(/\r?\n/).map(s => s.trim()).filter(s => NAME.test(s));
  if (!names.length) return console.log('No runs on the robot. A team turns recording on with KDash.record(true).');
  mkdirSync(folder, { recursive: true });
  for (const n of names) adb('pull', `${ON_HUB}/${n}`, path(folder, n));
  console.log(`Copied ${names.length} files to ${folder}`);
  convert(folder);
}

function convert(folder) {
  const runs = new Map();
  for (const n of readdirSync(folder).filter(n => NAME.test(n)).sort()) {
    try { const p = read(readFileSync(path(folder, n))); const key = Number(NAME.exec(n)[1]); if (!runs.has(key)) runs.set(key, []); runs.get(key).push(p); }
    catch (e) { console.log(`${n}: ${e.message}`); }
  }
  for (const [n, parts] of runs) {
    const r = join(parts);
    if (!r.t.length) continue;
    const base = path(folder, `run-${String(n).padStart(6, '0')}${r.op ? '-' + r.op.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') : ''}`);
    writeFileSync(base + '.csv', csv(r));
    writeFileSync(base + '.wpilog', wpilog(r));
    const notes = [r.part > 1 && 'its start was deleted to make room', r.cut && 'it ends in a cut off record', r.lost && `${r.lost} samples left out because the disk was slow`].filter(Boolean);
    console.log(`${base}.csv and .wpilog: ${((r.t.at(-1) - r.t0) / 1000).toFixed(1)} s, ${r.t.length} loops, ${r.cols.size} signals${notes.length ? '. Note: ' + notes.join(', ') : ''}`);
  }
}

const [what, folder] = process.argv.slice(2);
try {
  if (what === 'pull') pull(folder || 'kdash-runs');
  else if (what === 'convert' && folder) convert(folder);
  else { console.log('node runs.mjs pull [folder]\nnode runs.mjs convert folder'); process.exitCode = 1; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
