// The log filter, on made-up lines that copy the shape of real ones.
import assert from 'node:assert/strict';
import { compact, isSystem, isProblem, search, SYSTEM } from '../agent/logs.mjs';
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok  ' + name); };
const L = (level, tag, text, t = 0, k = 1) => ({ t, level, tag, text, n: k });
ok('system lines are hidden, team lines are not', () => {
  for (const t of ['Robocol', 'RobotCore', 'UvcDevice', 'chatty', 'UsbResiliantWebcam.InterveningStateCallback', 'UsbResiliantWebcam|DelCaptureSession', 'SlothTeamCodeLoader']) assert.ok(isSystem(L('D', t, 'x')), t);
  for (const t of ['KLog_KMotor', 'Shooter', 'System.out', 'Robot', 'Artist', 'Cameras are fun', 'shooter', 'Lift', 'SystemCheck', 'CameraMath', 'Webcam align', 'sh-oot']) assert.ok(!isSystem(L('D', t, 'x')), t);
});
ok('a system line that reports a problem is kept, even at debug level', () => { for (const l of [L('E', 'OctoQuadImpl', 'Localizer data CRC error!'), L('E', 'AndroidRuntime', 'FATAL EXCEPTION: main'), L('D', 'RobotCore', "Error communicating with I2C device(s) 'octoquad'."), L('D', 'RobotCore', 'system telemetry: key=$System$Warning$ msg="x"')]) assert.ok(!isSystem(l) && isProblem(l), l.text); });
ok('warnings every healthy robot prints are not problems', () => { for (const l of [L('E', 'UvcDeviceHandle', 'Failed to get min zoom : error -9'), L('W', 'art', 'Suspending all threads took: 6ms')]) assert.ok(isSystem(l), l.text); });
ok('repeats become one line with ranges and a true count', () => { const c = compact(Array.from({ length: 50 }, (_, i) => L('D', 'Motor', `rps ${30 + i / 10} port 2`, i * 100, 3))); assert.equal(c.text, '0.00-4.90 D Motor: rps [30 to 34.9] port 2 (x150)'); });
ok('negative and huge numbers survive', () => assert.match(compact([1, 2, 3, 4].map(i => L('D', 'A', `v=${-i}.5 e=${i}e9`))).text, /v=\[-4\.5 to -1\.5\] e=\[1000000000 to 4000000000\]/));
ok('when space runs out, errors and rare lines win and the rest is named', () => {
  const words = 'abcdefghijklmnopqrstuvwxyz'.split(''), noise = words.flatMap(w => Array.from({ length: 9 }, (_, i) => L('D', 'Noise', `${w.repeat(40)} ${i}`, i)));
  const c = compact([...noise, L('E', 'Arm', 'stalled', 5), L('I', 'Drive', 'reached corner', 6)], { budget: 500 });
  assert.match(c.text, /stalled/); assert.match(c.text, /reached corner/); assert.ok(c.text.length <= 500); assert.ok(c.left > 10); assert.deepEqual(c.leftTags, ['Noise']);
});
ok('tags read out of the SDK and common libraries are hidden', () => { for (const t of ['FtcEventLoop', 'FtcEventLoopIdle', 'WifiDirectChannelManager', 'NetDiscover_name', 'RobotUsbDeviceFtdi', 'BNO055IMU (new)', 'CachingFocusControl', 'AprilTagProcessorImpl', 'OpenCvViewportRenderThread', 'Panels::Configurables', 'Panels@Server', 'PhotonCore', 'MilkMan', 'OnBotJava:Compiler', 'ReadBufferManager']) assert.ok(isSystem(L('D', t, 'x')), t); });
ok('names a team could pick stay visible, even if the SDK has them too', () => { for (const t of ['StateMachine', 'Watchdog', 'Device', 'Console', 'Misc', 'Lifecycle', 'MotionDetection', 'Limelight3A', 'HuskyLens', 'Panels', 'Photon', 'RobotUtil', 'Configuration', 'ControlHub', 'OpenCv', 'AprilTag', 'AprilTagProcessor', 'Pedro', 'Follower', 'Caching', 'WebcamExample', 'BatteryChecker']) assert.ok(!isSystem(L('D', t, 'x')), t); });
ok('the list in a copied prompt is still a pattern that grep -E can read', () => { const p = SYSTEM.replace('RobotCore|', '').replace(/\\w/g, '[A-Za-z0-9_]').replace(/\\S/g, '[^ ]'); assert.doesNotMatch(p, /\(\?|\\[a-z]/); assert.ok(p.length < 1500, p.length); });
ok('a search says what it does not show', () => {
  const l = [L('D', 'Robocol', 'peer found'), ...Array.from({ length: 5 }, (_, i) => L('D', 'Arm', `peer ${i}`, i * 1000, i + 1))];
  assert.equal(search(l, 'PEER', { lines: 2 }), '3.00 D Arm: peer 3 (x4)\n4.00 D Arm: peer 4 (x5)\n3 older lines with that text left out.\n1 system lines with that text hidden. Pass system: true to see them.');
  assert.equal(search(l, 'zzz'), 'No line has that text.'); assert.equal(search(l, 'found', { system: true }), '0.00 D Robocol: peer found');
  assert.equal(search(l, 'found'), 'No line has that text.\n1 system lines with that text hidden. Pass system: true to see them.');
  assert.ok(search(Array.from({ length: 300 }, () => L('D', 'Arm', 'x'.repeat(1000))), 'x', { lines: 300 }).length < 25000);
});
ok('a late line does not turn time around', () => assert.match(compact([5, 6, 7, 8, 2].map(t => L('D', 'A', `v ${t}`, t * 1000))).text, /^2\.00-8\.00 /));
ok('an empty log is fine', () => assert.deepEqual(compact([]), { text: '', hidden: 0, left: 0, leftTags: [] }));
console.log(`${n} log filter tests passed.`);
