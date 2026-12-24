// One log filter for the page and the agent bridge. A line: { t: ms, level, tag, text, n: how many lines it stands for }.

/**
 * The noisiest tags of Android, the FTC SDK and common libraries. Also sent in a copied prompt for grep, so it stays short.
 * Anything that is not here or in MORE counts as the team's own.
 */
export const SYSTEM = 'chatty|art|sh|zygote|dalvikvm|System|Robocol|RobotCore|Hardware(Map|Factory)|EventLoopManager|Uvc\\w*|Usb\\w*(\\.\\w+)?|LibUsb\\w*|libusb|Lynx\\w*|BHI260IMU|BNO055\\w*|OctoQuadImpl|I2C|WebcamNameImpl|Camera(Manager|Impl|CalibrationManager)|DelCaptureSe\\w+|CachingExposureControl|ContinuationSynchronizer|SoundPlayer|Embedded\\w*Module|Configur(ation|able)\\w*Scanner|Sinister\\w*|Sloth\\w*|FtcDashboard\\w*|OnBot\\w*|ProcessLoadEvent|ReadXMLFileHandler|NetworkSecurityConfig|tflite|com\\.qualcomm\\.\\S*';
/**
 * Quieter ones, read out of the class files of FTC SDK 11.0 and the source of EasyOpenCV, Panels, Photon, Dairy and Sloth.
 * Left out on purpose, because a team could pick the same name: StateMachine, Watchdog, Device, Console, Misc, Assert, ThreadPool, Lifecycle,
 * MotionDetection, ManualControl, UpdateUI, SerialPort, ReadWriteFile, BatteryChecker, SwitchableCamera, HuskyLens, Limelight3A, LightBlinker.
 */
const MORE = `
FtcConfigTag FtcEventLoop\\w* FtcWebSocket\\w* FtcLynx\\w* FtcWifiDirect\\w* FtcRobotController\\w* FtcAdvancedRCSettingsActivity FTCService FtDevice\\w*
RobotUsb\\w* RobotConfigFile\\w* RobotControllerAccessPointAssistant SoftApAssistant AccessPointAssistant DSAccessPointAssistant
WifiDirect\\w* WifiMuteStateMachine NetDiscover\\w* NetworkConnectionHandler PeerDiscovery WebSocketManager TooTallWebSocket\\w*
ControlHub\\w*Manager ControlHubImuBHI260AP EmbeddedControlHubModule ChUpdaterCommManager EthernetOverUsbConfiguration
OpModeManager OpmodeRegistration RegisteredOpModes AnnotatedHooksClassFilter InstantRunHelper HardwareDeviceManager ConfigurationUtility ConfigurationTree ConfigFromTemplate
BNO055IMU\\s\\(new\\) AMSColorSensorImpl BroadcomColorSensorImpl ServoHubConfiguration DeviceConfiguration BulkPacketInWorker ReadBuffer(Manager|Worker)
Caching(WhiteBalance|Ptz|Gain|Focus)Control CameraCalibrationHelper RenumberedCameraFrame SwitchableCam(Impl|eraName) DelegatingCamera MonitoredUsbDeviceConnection
AprilTagProcessorImpl OpenCv(Viewport\\w*|InternalCamera\\w*|Camera) ExternalLibrar(y|ies) OnBotJava:\\w+ UploadedTempFileManager FileSystemObserver MTPMonitor\\w* AndroidTextToSpeech
PermissionValidator\\w* RCActivity AppAliveNotifier VisualIDManager USBScan TELEMETRY_DATA Vuforia_Texture Rock960 Rev3328 Dragonboard AndroidBoard FakeAndroidBoard
Panels(::|@)\\S* PhotonCore\\w* MilkMan`.trim().split(/\s+/).join('|');
const system = new RegExp(`^(${SYSTEM}|${MORE})(\\|.*)?$`);
/** Warnings that come up on every healthy robot. */
const HARMLESS = /^(art|System|sh)$|^libusb$|Failed to get (min |max )?(zoom|pan\/tilt)|placeholder: readStatusQuery|Driver Station app is obsolete/;
const BAD = /\$System\$(Warning|Error)\$|exception|error communicating|stuck in/i;

/** A real problem, whoever logged it. */
export const isProblem = l => !(HARMLESS.test(l.tag) || HARMLESS.test(l.text)) && (/[WEFA]/.test(l.level) || BAD.test(l.text));
/** Hidden by default. A system line that reports a problem is never hidden. */
export const isSystem = l => system.test(l.tag) && !isProblem(l);

const NUMBER = /-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/g;
const short = v => String(Number.isInteger(v) ? v : +v.toPrecision(4));

/** Lines that differ only in their numbers become one line with the range of each number. */
export function group(lines) {
  const m = new Map();
  for (const l of lines) {
    const nums = (l.text.match(NUMBER) ?? []).map(Number), key = l.level + l.tag + '\n' + l.text.replace(NUMBER, '#');
    let g = m.get(key);
    if (!g) m.set(key, g = { level: l.level, tag: l.tag, first: l.t, last: l.t, n: 0, kept: 0, texts: [], lo: nums.slice(), hi: nums.slice(), problem: isProblem(l) });
    g.n += l.n ?? 1; g.kept++; if (l.t < g.first) g.first = l.t; if (l.t > g.last) g.last = l.t; g.text = l.text; if (g.texts.length < 3) g.texts.push(l);
    nums.forEach((v, i) => { if (v < g.lo[i]) g.lo[i] = v; if (v > g.hi[i]) g.hi[i] = v; });
  }
  return [...m.values()];
}

/**
 * The log, small enough to paste. Problems come first in line for the space, then rare lines, then repeated ones.
 * Returns { text, hidden: system lines, left: kinds that did not fit, leftTags: where those came from }.
 */
export function compact(lines, { system: all = false, budget = 12000, zero = 0 } = {}) {
  let hidden = 0; const mine = [];
  for (const l of lines) if (all || !isSystem(l)) mine.push(l); else hidden += l.n ?? 1;
  const at = t => ((t - zero) / 1000).toFixed(2), clip = s => s.length > 300 ? s.slice(0, 300) + '...' : s, rows = [];
  for (const g of group(mine)) {
    if (g.kept <= 3 && g.n === g.kept) { for (const l of g.texts) rows.push({ tag: l.tag, t: l.t, rank: g.problem ? 0 : 1, n: g.n, s: `${at(l.t)} ${l.level} ${l.tag}: ${clip(l.text)}` }); continue; }
    let i = 0; const s = g.text.replace(NUMBER, () => { const a = g.lo[i], b = g.hi[i++]; return a === b ? short(a) : `[${short(a)} to ${short(b)}]`; });
    rows.push({ tag: g.tag, t: g.first, rank: g.problem ? 0 : 2, n: g.n, s: `${at(g.first)}-${at(g.last)} ${g.level} ${g.tag}: ${clip(s)} (x${g.n})` });
  }
  rows.sort((a, b) => a.rank - b.rank || (a.rank === 1 ? b.t - a.t : a.n - b.n));
  let used = 0, left = 0; const kept = [], leftTags = new Set();
  for (const r of rows) if (used + r.s.length + 1 <= budget) { used += r.s.length + 1; kept.push(r); } else { left++; leftTags.add(r.tag); }
  return { text: kept.sort((a, b) => a.t - b.t).map(r => r.s).join('\n'), hidden, left, leftTags: [...leftTags] };
}

/** The newest lines with a text in them, as they were logged. It says what it left out, so "nothing found" is never a hidden line. */
export function search(all, text, { system = false, lines = 40, budget = 24000 } = {}) {
  const hits = all.filter(l => `${l.tag}: ${l.text}`.toLowerCase().includes(text.toLowerCase())), mine = system ? hits : hits.filter(l => !isSystem(l)), out = [], most = Math.min(300, Math.max(1, +lines || 40));
  for (let i = mine.length - 1, used = 0; i >= 0 && out.length < most; i--) { const l = mine[i], s = `${(l.t / 1000).toFixed(2)} ${l.level} ${l.tag}: ${l.text}${l.n > 1 ? ` (x${l.n})` : ''}`; if ((used += s.length + 1) > budget && out.length) break; out.unshift(s); }
  const older = mine.length - out.length;
  if (!out.length) out.push('No line has that text.');
  if (older) out.push(`${older} older lines with that text left out.`);
  if (hits.length > mine.length) out.push(`${hits.length - mine.length} system lines with that text hidden. Pass system: true to see them.`);
  return out.join('\n');
}
