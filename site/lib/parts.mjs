// The front page: which part of the robot holds each page. No React here, so scripts/parts.test.mjs can check it.

const list = s => s.trim().split(/\s+/);

/** On the drawing. `at` is the middle of the name on the 760 by 570 sheet. The drawing of each is in components/robot-front.tsx. */
export const PARTS = [
  { key: 'shooter', name: 'Shooter', at: [205, 200], pages: list('flywheel shot-recovery ball-flight shot-table turret-aim shoot-while-moving') },
  { key: 'camera', name: 'Camera', at: [402, 206], pages: list('camera pick-a-camera camera-model camera-calibration camera-delay apriltags find-a-color pixel-to-floor perspective-n-point') },
  { key: 'lift', name: 'Lift', at: [534, 44], pages: list('lifts falling-lift binding-slides counterbalance gravity motion-profiles switches-and-beam-breaks touch-sensor magnetic-limit-switch') },
  { key: 'arm', name: 'Arm', at: [664, 150], pages: list('arms bouncing-arm servos cascade potentiometers-and-absolute-encoders') },
  { key: 'intake', name: 'Intake', at: [672, 396], pages: list('intakes feel-the-object current-as-a-sensor beam-break color-sensors distance-sensors') },
  { key: 'motor', name: 'Motors', at: [462, 324], pages: list('motor-curve current-and-stalls gear-ratios belts-chains-gears skipping-belts bearings-and-shafts slipping-hubs encoders') },
  { key: 'hub', name: 'Hub', at: [336, 306], pages: list('opmodes loop-time state-machines actions-and-commands robot-structure sensors') },
  { key: 'battery', name: 'Battery', at: [112, 372], pages: list('battery-sag battery-voltage wiring-and-static wire-management') },
  { key: 'frame', name: 'Frame', at: [126, 418], pages: list('center-of-mass tipping-when-braking weight-budget materials bending-parts printed-parts loose-bolts cad-habits') },
  { key: 'wheels', name: 'Wheels', at: [230, 526], pages: list('mecanum field-centric tank-drive swerve traction slip-or-stall wheel-weights') },
  { key: 'pods', name: 'Odometry pods', at: [375, 526], pages: list('odometry dead-wheels measure-your-pods odometry-both-ways pose-exponential motor-encoder-position optical-odometry line-sensors') },
  { key: 'path', name: 'Path', at: [620, 546], pages: list('path-or-trajectory splines curvature path-around-things pick-a-library pure-pursuit follow-a-path slow-down-in-time turns') },
  { key: 'auto', name: 'Autos', at: [724, 450], pages: list('plan-an-auto recover-when-it-fails reliable-autos') },
];
/** Ideas that aren't a part you can touch. They stand beside the robot, each with an icon from lib/icons.json. */
export const BESIDE = [
  { key: 'start', name: 'Start here', icon: 'book', pages: list('how-a-robot-thinks units-and-signs words') },
  { key: 'control', name: 'Control', icon: 'loop', pages: list('pid feedforward tune-pid system-identification saturation learn-from-the-last-run') },
  { key: 'where', name: 'Where it is', icon: 'compass', pages: list('coordinates heading imu filters kalman fuse-two-guesses reset-position') },
  { key: 'debug', name: 'Debugging', icon: 'code', pages: list('debug-method logging test-without-a-robot git-for-teams') },
  { key: 'testing', name: 'Testing', icon: 'checks', pages: list('five-checks fair-tests lucky repeatable-or-accurate') },
  { key: 'match', name: 'Match and team', icon: 'gamepad', pages: list('gamepads safe-robot match-checklist score-per-second scouting show-your-work') },
];
