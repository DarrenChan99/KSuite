/* Public past-season examples. Every link was opened and read on 2026-12-24 (check.mjs does not go online).
   "shows" says only what the page itself shows or says. No example is a recommendation. */
(() => {
const gm = 'https://gm0.org/en/latest/docs/common-mechanisms/';
const x = (label, url, shows) => ({ label, url, shows });
const penumbra = x('Team 11138, DECODE 2025-26', 'https://github.com/FelixYBW/FTC11138', 'Sorting carousel, turret, flywheel with a servo hood, two odometry pods, AprilTag camera.');
const eclipse = x('Team 20077, INTO THE DEEP 2024-25', 'https://roboftc.github.io/robots/eclipse.html', 'Claws on differential wrists, slides at both ends, intake extension.');
const undefinedBot = x('Team 25782, INTO THE DEEP 2024-25', 'https://www.undefinedrobotics.org/robot', 'Rotating extension arm, claw, mecanum, continuous slides, odometry and camera.');
const cypher = x('Team 23511 Cypher, DECODE 2025-26', 'https://roboftc.github.io/robots/cypher.html', 'Coaxial swerve and a turret.');
const solvers = x('Team 23511, DECODE 2025-26', 'https://www.seattlesolvers.com/robots/decode-2025-26', 'Compliant and vectored intake wheels, ramp, turret, adjustable hood.');
const riptide = x('Team 23511, INTO THE DEEP 2024-25', 'https://www.seattlesolvers.com/robots/into-the-deep-2024-25', 'Claw pickup and a virtual four-bar.');
const g5214 = x('Team 5214 code, DECODE 2025-26', 'https://github.com/FTC-5214/Decode2026', 'Mecanum drivetrain and a roller intake.');
const mayhem = x('Team 12736 build thread, DECODE 2025-26', 'https://www.chiefdelphi.com/t/12736-electric-mayhem-green-2025-26-build-thread/506022', 'Rubber band conveyor, and rollers above and below the piece at the shooter.');
const transfers = shows => x('Game Manual 0: transfer types', gm + 'transfers/transfer-types.html', shows);

KD_DATA.examples = {
  mec: [g5214, undefinedBot],
  tank: [x('Game Manual 0: tank drive', gm + 'drivetrains/tank.html', 'Older robots, from before recent seasons.')],
  swerve: [cypher],
  xd: [x('Chief Delphi: an FTC X-drive chassis, 2019', 'https://www.chiefdelphi.com/t/ftc-x-drive-chassis/363936', 'An older example. We found no recent one.'), x('Game Manual 0: holonomic drives', gm + 'drivetrains/holonomic.html', 'Includes a photo of an older X-drive robot.')],
  both: [x('A two-sided intake concept, DECODE', 'https://www.jerryli.design/projects/ftc-decode-two-sided', 'A design study that was never built. We found no confirmed built robot.')],
  ext: [x('Team 20077, INTO THE DEEP 2024-25', 'https://roboftc.github.io/robots/eclipse.html', 'Intake slides pushed out by a two-bar linkage.')],
  roll: [g5214],
  grab: [riptide],
  comp: [solvers],
  tube: [x('Game Manual 0: types of intakes', gm + 'active-intake/types-of-intakes.html', 'Surgical tubing intakes from older seasons.')],
  vec: [solvers],
  claw: [riptide, undefinedBot],
  diff: [eclipse, x('How a differential wrist works', 'https://roboftc.github.io/cad/differential.html', 'An explainer.')],
  bucket: [transfers('Describes a collection bucket behind the intake on a Freight Frenzy robot.')],
  hand: [transfers('Direct transfer from intake to scorer.'), x('Team 27248 portfolio, INTO THE DEEP', 'https://blackwaterrobotics.org/wp-content/uploads/2026/01/27248-Engineering-Portfolio-2024-v2.0.pdf', 'Names a claw handoff as a design goal.')],
  belt: [mayhem],
  sort: [penumbra, x('Team 12862 build thread, DECODE 2025-26', 'https://www.chiefdelphi.com/t/ftc-12862-build-thread-2025-decode/505789', 'A sorting drum.')],
  fly: [penumbra, x('254’s FTC teams, DECODE 2025-26', 'https://www.team254.com/ftc/2026/', 'Flywheel shooters with adjustable hoods.')],
  fixh: [x('Team 16010 in-season build, DECODE 2025-26', 'https://roboftc.github.io/robots/astrari3d.html', 'A fixed-angle flywheel.')],
  movh: [penumbra, solvers],
  twin: [mayhem],
  cas: [x('Game Manual 0: slide rigging', gm + 'linear-motion-guide/rigging.html', 'Explains cascade and continuous, with a robot that used both.')],
  cont: [x('Game Manual 0: slide rigging', gm + 'linear-motion-guide/rigging.html', 'Explains cascade and continuous.'), undefinedBot],
  slide: [undefinedBot, eclipse],
  arm: [x('Game Manual 0: arms', gm + 'arms.html', 'Arms from INTO THE DEEP robots.')],
  four: [x('Game Manual 0: linkages', gm + 'linkages.html', 'Says a true four-bar is uncommon and the virtual kind is more popular.'), riptide],
  turret: [cypher, x('Game Manual 0: full turrets', gm + 'turrets/full-turret.html', 'How turrets are built.')],
  odo: [x('Game Manual 0: dead wheels', gm + 'dead-wheels.html', 'How odometry pods work.'), eclipse],
  cam: [x('Team 11138, DECODE 2025-26', 'https://github.com/FelixYBW/FTC11138', 'A camera that reads AprilTags, plus two odometry pods.')],
  hang: [x('Team 23511, DECODE 2025-26', 'https://roboftc.github.io/robots/cypher.html', 'Endgame tilt park.'), riptide],
};
const start = (id, ex) => { const s = KD_DATA.starts.find(s => s.id === id); if (s) s.real = ex; };
start('shooter', x('See one: 11138', penumbra.url)); start('place', x('See one: 20077', eclipse.url)); start('bucket', x('See one: 25782', undefinedBot.url));

const manual = 'https://ftc-resources.firstinspires.org/ftc/archive/2026/game/cm-html';
KD_DATA.limitSource = manual;
KD_DATA.sources = [
  x('2025-26 Competition Manual, rule R503', manual, '“ROBOTS are limited to a total of 8 motors and 10 servos.”'),
  x('2024-25 Competition Manual, rule R503', 'https://ftc-resources.firstinspires.org/ftc/archive/2025/game/cm-html', '8 motors and 12 servos that season, so limits change.'),
  x('REV Control Hub basics', 'https://docs.revrobotics.com/duo-control/control-system-overview/control-hub-basics', '4 motor ports and 6 servo ports. An Expansion Hub adds the same.'),
  x('Game Manual 0', 'https://gm0.org', 'The community handbook, a good next read.')];
})();
