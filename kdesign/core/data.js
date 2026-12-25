/* The choices, the clash rules and the starting points. Updated by K Suite.
   Your own parts and rules go in team/team.js, which updates never overwrite.
   Everything about effort, watch-outs, clashes and motor or servo counts is our guess. A builder should check it. */
(() => {
const O = (id, name, what, watch, effort, motors = 0, servos = 0, sub) => ({ id, name, what, watch, effort, motors, servos, sub: sub || [] });
const D = (id, name, ask, options) => ({ id, name, ask, options });
const S = (id, name, blurb, decisions) => ({ id, name, blurb, decisions });

const sections = [
S('drive', 'Drivetrain', 'How the robot moves.', [
  D('dt', 'Wheels', 'What does it drive on?', [
    O('mec', 'Mecanum', 'Four angled-roller wheels. Drives in any direction.', 'Gets pushed around more than grippy wheels, and the rollers need clean tiles.', 1, 4),
    O('tank', 'Tank', 'Grippy wheels down each side. Strong and simple.', 'Cannot slide sideways, so lining up takes longer.', 1, 4),
    O('swerve', 'Swerve', 'Every wheel steers, so it keeps grip in every direction.', 'Many custom parts and a lot of tuning. Hard to finish early in a season.', 3, 4, 4),
    O('xd', 'X-drive', 'Four omni wheels set at 45 degrees.', 'Takes an awkward frame shape and pushes weakly.', 2, 4)])]),
S('intake', 'Intake', 'How game pieces get in.', [
  D('reach', 'Reach', 'Where does it pick up?', [
    O('one', 'One side', 'A single intake at the front.', 'You turn around more often.', 1),
    O('both', 'Both sides', 'An intake at each end, so you turn around less.', 'Twice the wiring and repairs, and less room inside.', 2, 1),
    O('ext', 'Extending', 'Slides carry the intake out past the frame.', 'Slides bend when hit, and the moving wires need a path.', 3, 1, 1)]),
  D('pick', 'Pickup', 'What touches the piece first?', [
    O('roll', 'Spinning roller', 'Pulls pieces in while you drive.', 'The gap to the piece has to be right. Test it with cardboard first.', 1, 1, 0, [
      D('surf', 'Roller', 'What is the roller made of?', [
        O('comp', 'Compliant wheels', 'Soft wheels you can buy.', 'Heavier than tubing.', 1),
        O('tube', 'Surgical tubing', 'Cheap flaps that forgive bad aim.', 'Wears out, so bring spares.', 1),
        O('vec', 'Vectoring wheels', 'Angled wheels push pieces toward the middle.', 'Needs testing to find the angle and spacing.', 2)])]),
    O('grab', 'No intake', 'The holding tool picks pieces straight off the floor.', 'One piece at a time, and the driver has to aim.', 1)])]),
S('hold', 'Holding tool', 'The hand that holds a piece.', [
  D('tool', 'Tool', 'What holds the piece?', [
    O('noee', 'No tool', 'Pieces run straight through the robot.', 'Only works if something else scores them, like a shooter.', 0),
    O('claw', 'Claw', 'Two fingers closed by a servo.', 'Needs good alignment.', 1, 0, 1, [
      D('wrist', 'Wrist', 'How does the claw turn?', [
        O('fixw', 'Fixed', 'No wrist. Fewest parts.', 'The whole robot has to line up with the piece.', 0),
        O('spin', 'One axis', 'One servo turns the claw.', 'More weight at the end of the arm.', 1, 0, 1),
        O('diff', 'Differential', 'Two servos share the work to tilt and turn.', 'Gears and code are fiddly to set up.', 3, 0, 2)])]),
    O('rclaw', 'Roller claw', 'Small powered wheels suck the piece in.', 'More weight and wiring out on the end.', 2, 0, 2),
    O('bucket', 'Bucket', 'A tray that catches pieces and tips them out.', 'Drops them less precisely.', 1, 0, 1)])]),
S('transfer', 'Transfer', 'How pieces get from intake to scoring.', [
  D('path', 'Path', 'What carries them?', [
    O('nopath', 'No transfer', 'Whatever picks it up carries it all the way.', 'Nothing can be stored inside the robot.', 0),
    O('hand', 'Handoff', 'The intake passes the piece to the holding tool.', 'Both sides must line up every single time.', 2),
    O('belt', 'Belt ramp', 'A belt lifts pieces up a ramp.', 'Can jam when pieces touch each other.', 1, 1),
    O('star', 'Star wheels', 'Flexible stars push pieces up a curved ramp.', 'Spacing matters. Expect a few prototypes.', 2, 1),
    O('elev', 'Elevator', 'Belts or rollers lift pieces straight up.', 'Tall, and hard to clear when it jams.', 2, 1)]),
  D('gate', 'Gate', 'What holds pieces back until you score?', [
    O('stop', 'Stopper', 'A small servo arm that opens to score.', 'The servo can stall if pieces press on it.', 1, 0, 1),
    O('free', 'No gate', 'Pieces flow straight through.', 'You cannot control when they leave.', 1),
    O('sort', 'Sorting drum', 'Turns to choose which piece goes next.', 'Big, slow to load, and needs a way to tell pieces apart.', 3, 0, 1)])]),
S('score', 'Scoring', 'How the robot scores.', [
  D('out', 'Method', 'Throw it, lift it or swing it?', [
    O('fly', 'Shooter', 'A spinning flywheel launches pieces from a distance.', 'The wheel slows after each shot and has to recover.', 2, 1, 0, [
      D('wheels', 'Contact', 'What squeezes the piece?', [
        O('plate', 'Wheel and hood', 'Wheels on one side, a curved plate on the other.', 'Puts spin on the piece, which changes its path.', 1),
        O('twin', 'Two wheels', 'Driven wheels on both sides of the piece.', 'Two speeds to keep matched.', 2, 1)]),
      D('hood', 'Hood', 'Can the launch angle change?', [
        O('fixh', 'Fixed hood', 'One angle, found by testing.', 'You can shoot well from fewer places.', 0),
        O('movh', 'Moving hood', 'A servo changes the angle with distance.', 'Needs a table of angle against distance.', 2, 0, 1)])]),
    O('slide', 'Lift slides', 'Raises pieces straight up to a goal.', 'String tension and bending need regular attention.', 2, 2, 0, [
      D('rig', 'Rigging', 'How do the stages move?', [
        O('cas', 'Cascade', 'All stages move together, so it is quick.', 'Pulls harder on the motors.', 2),
        O('cont', 'Continuous', 'One long string. Stages move one after another.', 'More pulleys to route, and slower for the same gearing.', 1)])]),
    O('arm', 'Swing arm', 'Rotates pieces from the floor to the goal.', 'The motor fights gravity, more when stretched out.', 1, 1, 0, [
      D('joint', 'Joint', 'How does it swing?', [
        O('piv', 'Single pivot', 'One strong joint.', 'The piece tilts as it swings.', 1),
        O('four', 'Four-bar', 'Two linked bars keep the piece level.', 'More pivots to keep tight.', 2)])])])]),
S('extra', 'Extras', 'Aiming, position and endgame.', [
  D('aim', 'Aiming', 'Can the scorer aim on its own?', [
    O('notur', 'No turret', 'The whole robot turns to aim.', 'You stop or turn before scoring.', 0),
    O('turret', 'Turret', 'The scorer turns while the robot drives.', 'Wires twist, and the code must track the angle.', 3, 1)]),
  D('pos', 'Position', 'How does it know where it is?', [
    O('enc', 'Drive encoders', 'Counts turns of the drive motors.', 'Drifts when wheels slip.', 0),
    O('odo', 'Odometry pods', 'Unpowered wheels measure movement over the floor.', 'Small errors still add up over a match.', 1),
    O('cam', 'Pods and camera', 'A camera corrects drift using field tags.', 'Bad readings have to be thrown out in code.', 2)]),
  D('end', 'Endgame', 'Anything for the last seconds?', [
    O('noend', 'Nothing extra', 'Keep scoring instead.', 'You give up endgame points, if the game has them.', 0),
    O('hang', 'Hang', 'Hooks and a winch lift the robot off the floor.', 'Needs a strong frame, and it is a lot of load on a motor.', 2, 1)])])];

/* [option, option, why]. Our guess, all of them. */
const clashes = [
  ['grab', 'noee', 'With no intake, something has to grab the piece.'],
  ['slide', 'noee', 'Slides need something on top to hold the piece.'],
  ['arm', 'noee', 'An arm needs something on the end to hold the piece.'],
  ['grab', 'both', 'One tool cannot pick up from both ends without a long swing.'],
  ['fly', 'nopath', 'A shooter needs a transfer to feed it.'],
  ['fly', 'hand', 'A shooter is usually fed by a path, not a handoff.'],
  ['fly', 'claw', 'A shooter leaves the claw with no job.'],
  ['fly', 'rclaw', 'A shooter leaves the roller claw with no job.'],
  ['fly', 'bucket', 'A shooter leaves the bucket with no job.'],
  ['hand', 'noee', 'There is nothing to hand the piece to.'],
  ['roll', 'nopath', 'A roller needs somewhere to send the piece.'],
  ['stop', 'nopath', 'With no transfer there is no path to stop.'],
  ['sort', 'nopath', 'With no transfer there is nowhere to put a drum.'],
  ['sort', 'hand', 'A direct handoff leaves no room for a drum.'],
  ['grab', 'belt', 'A tool that picks up from the floor skips the ramp.'],
  ['grab', 'star', 'A tool that picks up from the floor skips the ramp.'],
  ['grab', 'elev', 'A tool that picks up from the floor skips the elevator.'],
  ['turret', 'slide', 'Turning a whole lift is heavy and rare.']];

/* [option, option, why]. Also our guess. */
const goesWith = [
  ['turret', 'cam', 'Aiming while driving needs a good position.'],
  ['movh', 'cam', 'The hood angle depends on distance.'],
  ['both', 'vec', 'Vectoring wheels center pieces from either end.'],
  ['ext', 'hand', 'A common pairing for pick and place.'],
  ['slide', 'claw', 'A common pairing for tall goals.'],
  ['fly', 'stop', 'Holds pieces until the wheel is up to speed.'],
  ['mec', 'odo', 'Mecanum wheels slip, so separate pods measure better.']];

/* Generic starting points. Pick one, then change anything. */
const starts = [
  { id: 'shooter', name: 'Simple shooter', blurb: 'Roller, ramp, flywheel.', picks: ['mec', 'one', 'roll', 'comp', 'noee', 'belt', 'stop', 'fly', 'plate', 'fixh', 'notur', 'odo', 'noend'] },
  { id: 'place', name: 'Claw and slides', blurb: 'Grab it, lift it, place it.', picks: ['mec', 'one', 'grab', 'claw', 'spin', 'nopath', 'free', 'slide', 'cont', 'notur', 'odo', 'noend'] },
  { id: 'bucket', name: 'Intake and bucket lift', blurb: 'Hand off, then tip it in high.', picks: ['mec', 'ext', 'roll', 'tube', 'bucket', 'hand', 'free', 'slide', 'cas', 'notur', 'odo', 'noend'] },
  { id: 'arm', name: 'Arm and roller claw', blurb: 'The fewest moving pieces.', picks: ['tank', 'one', 'grab', 'rclaw', 'nopath', 'free', 'arm', 'piv', 'notur', 'enc', 'noend'] }];

/* Sourced limits. See core/sources.js for the links. */
const limits = { motors: 8, servos: 10 };

globalThis.KD_DATA = { version: '0.1.0', sections, clashes, goesWith, starts, limits, examples: {}, sources: [] };
})();
