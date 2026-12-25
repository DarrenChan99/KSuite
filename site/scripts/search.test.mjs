// Real queries, and the page each must give: first, or else in the first three links. a|b means either one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildIndex, guideIndex } from '../lib/search-index.mjs';
import { searcher, order } from '../lib/search.mjs';
import { PROBLEMS } from '../lib/problems.mjs';

const { coming = [] } = JSON.parse(readFileSync(new URL('../content/library/meta.json', import.meta.url), 'utf8'));
const docs = [...buildIndex(fileURLToPath(new URL('../content/library/', import.meta.url))), ...guideIndex(fileURLToPath(new URL('../content/docs/', import.meta.url)))], search = searcher(docs, PROBLEMS);
const FIRST = { SOTM: 'shoot-while-moving', 'shoot on the move': 'shoot-while-moving', PID: 'pid', IMU: 'imu', CoG: 'center-of-mass', TOF: 'distance-sensors', EKF: 'kalman', FF: 'feedforward', SysId: 'system-identification', fsm: 'state-machines', gyro: 'imu', kG: 'gravity|system-identification', strafe: 'mecanum', 'road runner': 'pick-a-library', 'pure pursuit': 'pure-pursuit', 'bulk reads': 'loop-time', 'dead wheels': 'dead-wheels', brownout: 'battery-sag', 'april tag': 'apriltags', 'limit switch': 'touch-sensor', 'beam break': 'beam-break', 'hall effect': 'magnetic-limit-switch', 'color sensor': 'color-sensors', homing: 'switches-and-beam-breaks', windup: 'saturation', portfolio: 'show-your-work', 'field centric': 'field-centric',
  // typos
  odometery: 'odometry', mecanam: 'mecanum', feedfoward: 'feedforward', 'kalmen filter': 'kalman', turet: 'turret-aim', encoder: 'encoders' };
const TOP3 = { 'robot drifts left': 'bearings-and-shafts', 'shooter is slow on the third ball': 'shot-recovery', 'lift falls down': 'gravity', 'tag position jumps': 'camera', 'arm sags': 'gravity', 'robot disconnects': 'wiring-and-static', 'auto misses at competition': 'battery-sag', 'odometry drifts': 'odometry', 'my robot tips over': 'center-of-mass', 'wheels slip': 'traction', 'motor overheating': 'current-and-stalls', 'servo jitter': 'servos', 'imu drifts': 'imu', 'brownout': 'battery-sag', 'belt skipping': 'belts-chains-gears', 'intake jams': 'intakes', 'auto stuck': 'recover-when-it-fails', 'loop is slow': 'loop-time', 'how to tune pid': 'tune-pid', 'shots miss while driving': 'shoot-while-moving', 'my code change does nothing': 'logging', 'color sensor wrong': 'find-a-color', 'gear ratio': 'gear-ratios', 'how do i choose a camera': 'pick-a-camera', 'jiter around target': 'tune-pid' };

const bad = [], at = q => order(search(q)).map(u => u.split('/').filter(Boolean).pop());
for (const [q, page] of Object.entries(FIRST)) if (!page.split('|').includes(at(q)[0])) bad.push(`"${q}": wanted ${page} first, got ${at(q).slice(0, 3)}`);
for (const [q, page] of Object.entries(TOP3)) if (!at(q).slice(0, 3).some(p => page.split('|').includes(p))) bad.push(`"${q}": wanted ${page} in the first three, got ${at(q).slice(0, 4)}`);
// Symptoms lead when it reads like a problem, a page's own name never loses to them.
assert.equal(search('lift falls down').first, 'problems'); assert.equal(search('SOTM').first, 'pages'); assert.equal(search('brownout').first, 'pages');
for (const p of PROBLEMS) for (const [, , page] of p.causes) if (page && !coming.includes(page) && !docs.some(d => d.url === `/library/${page}/`)) bad.push(`problems.mjs, "${p.say}": there is no page ${page}`);
assert.deepEqual(order(search('zzqx')), []);
assert.equal(bad.length, 0, '\n' + bad.join('\n'));
console.log(`ok  search: ${Object.keys(FIRST).length + Object.keys(TOP3).length} queries, ${PROBLEMS.length} problems`);

// The tools' guides are in the same search.
for (const [q, url] of Object.entries({ 'install k dash': '/docs/dash/install/', 'install k load': '/docs/kload/install/', 'tune a constant': '/docs/dash/tune/', 'k load messages': '/docs/kload/messages/' })) assert.ok(search(q).pages.slice(0, 3).some(p => p.url === url), `${q}: ${search(q).pages.slice(0, 3).map(p => p.url)}`);
