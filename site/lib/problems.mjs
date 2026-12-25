// Problems a robot has, in the words a team would use. One list for two places: the picker on the front page (the ones marked home) and search.
// Each cause is [what it is, a quick test a person can do, the page]. Cheapest check first.

/** @typedef {{ say: string, also: string[], causes: [string, string, string?][], home?: boolean, first?: string, why?: string, page?: string }} Problem */
/** @type {Problem[]} */
export const PROBLEMS = [
  { home: true, say: 'My auto works at home and misses at events', also: ['auto is inconsistent', 'auto different at competition', 'auto misses'], first: 'Check these before you touch the code', page: 'odometry', why: 'One of our runs fell to 7.57 V. An auto timed on a full battery runs late at that voltage.', causes: [
    ['Battery', 'Start every run on a full battery. Write the voltage down before and after.', 'battery-sag'], ['Start position', 'Use a printed corner to place the robot the same way each time.', 'reset-position'], ['Distance', 'Push the robot 2 meters straight by hand. The screen should say 2 meters.', 'measure-your-pods']] },
  { home: true, say: 'My robot jumps to the wrong place', also: ['position jumps', 'odometry teleports', 'pose suddenly wrong'], first: 'Find the exact moment, then look one line earlier', page: 'sensors', why: 'A corner reset moved our robot 3.1 meters in one loop. It took 1.8 seconds to correct.', causes: [
    ['A reset', 'Did somebody press a reset button? It can send the robot to the wrong corner.', 'reset-position'], ['A bad reading', 'Search the log for "CRC" or "Error communicating".', 'sensors'], ['A camera fix', 'Did the camera move the position by more than it should?', 'camera']] },
  { home: true, say: 'My shooter speed is off', also: ['flywheel not holding speed', 'shooter rpm wrong', 'shooter inconsistent'], first: 'Measure friction before you tune anything else', page: 'flywheel', why: 'Error at 15 RPS went from 0.97 to 0.10 on our wheel. One run, no balls.', causes: [
    ['Wheel and guard', 'Spin it by hand with the robot off. It should turn freely. Then put the guard on.', 'bearings-and-shafts'], ['kS and kV', 'Hold a few steady powers, write down the speeds, and fit a line.', 'feedforward'], ['kP last', 'Raise it only until the error stops shrinking.', 'flywheel']] },
  { home: true, say: 'My robot disconnects', also: ['lost connection', 'driver station disconnected', 'hub stops responding'], first: 'Check wires before Wi-Fi', why: 'We have not tested these on a real failure yet.', causes: [
    ['A wire gets pulled', 'Move each mechanism by hand, power off, and watch each plug.', 'wire-management'],
    ['Power', 'With the wheels off the ground, gently wiggle the battery and hub plugs. Any flicker is your answer.', 'wiring-and-static'], ['Battery under load', 'A battery can look full and still drop when every motor starts.', 'battery-sag'], ['The last lines', 'Save the log right away. The last few lines before silence matter most.', 'logging']] },
  { home: true, say: "My new code didn't load", also: ['old code is running', 'my change does nothing'], first: 'Prove which code is running', why: 'It is easy to spend an hour fixing a bug you already fixed on the laptop.', causes: [
    ['Show a build time', 'Print it on the Driver Station when the robot starts.', 'logging'], ['Compare', 'If the time is old, the robot runs old code. Stop debugging and load again.', 'debug-method'], ['Restart', 'Restart the robot app once, then check the time again.', 'git-for-teams']] },
  { say: 'My robot drifts left or right when driving straight', also: ['robot drifts left', 'does not drive straight', 'pulls to one side', 'veers right'], causes: [
    ['Friction or a bent part on one side', 'Robot off, spin each wheel by hand. One that stops sooner is the suspect.', 'bearings-and-shafts'], ['Weight sits on one side', 'Find the balance point of the robot.', 'center-of-mass'], ['A motor or wheel in backwards', 'Lift the robot and drive forward. Every wheel should turn forward.', 'mecanum'], ['No heading correction', 'Log the heading while driving straight and see if it changes.', 'heading']] },
  { say: "My robot can't strafe straight", also: ['strafing drifts', 'mecanum turns while strafing', 'sideways is crooked'], causes: [
    ['Balance point off center', 'A scale under each wheel.', 'wheel-weights'],
    ['Wheels mounted the wrong way', 'Look from above. The rollers should make an X.', 'mecanum'], ['Uneven weight on the wheels', 'Find the balance point. It should be near the middle.', 'center-of-mass'], ['One wheel not touching', 'Put the robot on a flat table and slide paper under each wheel.', 'traction']] },
  { say: 'My position drifts', also: ['odometry is wrong', 'auto ends in the wrong spot', 'odometry drifts', 'localization is off'], causes: [
    ['Heading error', 'Spin in place ten turns, stop on the start mark, compare the heading.', 'odometry'], ['Pod numbers wrong', 'Push the robot a measured distance by hand and compare.', 'measure-your-pods'], ['A pod lifting or slipping', 'Push slowly and watch that every pod wheel turns.', 'dead-wheels']] },
  { say: 'My tag position jumps', also: ['tag position jumps', 'apriltag pose jumps', 'camera position is noisy', 'limelight position jumps'], causes: [
    ['The tag is too far or small', 'Hold still at two distances and compare how much the number moves.', 'camera'], ['Calibration is wrong', 'Measure the real distance with a tape and compare.', 'camera-calibration'], ['The picture is old', 'Check whether it only jumps while moving.', 'camera-delay'], ['No filter on the fix', 'Log every camera fix and how far it moved you.', 'fuse-two-guesses']] },
  { say: "My camera doesn't see the tag", also: ['tag not detected', 'no apriltag detections', 'tag flickers'], causes: [
    ['Blur or exposure', 'Hold the robot still. If it works now, it is motion blur.', 'camera-delay'], ['Too far or too steep', 'Move closer and face the tag head on.', 'apriltags'], ['Wrong camera or resolution', 'Check the resolution you asked for has a calibration.', 'camera-calibration']] },
  { say: 'Color detection picks the wrong thing', also: ['camera sees wrong color', 'color detection fails at events', 'color sensor wrong'], causes: [
    ['The light changed', 'Take readings under the field lights and compare with the lab.', 'find-a-color'], ['Comparing amounts, not shares', 'Log red, green and blue near and far.', 'color-sensors']] },
  { say: 'My shooter is slow on the third ball', also: ['shots fall short after the first', 'shooter is slow on the third ball', 'second shot misses', 'flywheel slows down when shooting'], causes: [
    ['The wheel has not recovered', 'Log wheel speed through three shots and see where each ball left.', 'shot-recovery'], ['Power already at the limit', 'Log motor power. If it reads 1 during recovery, control cannot help.', 'saturation'], ['Battery sag', 'Log the voltage in the same run.', 'battery-sag']] },
  { say: 'My shots miss when I move', also: ['misses while driving', 'shooting on the move misses'], causes: [
    ['Robot speed is added to the ball', 'Shoot standing still from the same spot. If that scores, it is this.', 'shoot-while-moving'], ['Turret or aim lags', 'Log the target angle and the real angle together.', 'turret-aim']] },
  { say: 'My lift falls down', also: ['lift falls down', 'arm sags', 'slides drop when stopped', 'cannot hold position'], causes: [
    ['Nothing holds it at zero power', 'Watch telemetry: power goes to 0 and the height falls.', 'falling-lift'],
    ['No gravity term', 'Find the smallest power that holds it still, with a hand ready under it.', 'gravity'], ['The motor cannot hold it', 'Work out the torque the weight needs and compare with the motor.', 'arms'], ['Zero power coasts', 'Check the zero power behavior is set to brake.', 'gravity'], ['String or gearing slipping', 'Mark the pulley and the shaft with tape and see if the marks part.', 'lifts']] },
  { say: 'My arm overshoots or slams', also: ['arm slams', 'slides overshoot', 'lift hits the end too hard'], causes: [
    ['Target jumps all at once', 'Log target and position. A step target asks for full power.', 'motion-profiles'], ['Integral windup', 'Turn kI to zero and try again.', 'saturation'], ['Too little damping', 'Change one gain at a time and compare graphs.', 'tune-pid']] },
  { say: 'My arm or lift shakes', also: ['oscillates', 'jitters around the target', 'vibrates when holding'], causes: [
    ['kP too high', 'Halve kP. If the shake goes, you found it.', 'tune-pid'], ['Slow loop', 'Print the loop time.', 'loop-time'], ['Loose gears or string', 'Robot off, wiggle the arm by hand and feel the play.', 'belts-chains-gears'], ['Noisy reading', 'Log the sensor while nothing moves.', 'filters']] },
  { say: 'It never quite reaches the target', also: ['pid stops short', 'steady state error', 'stops before the target'], causes: [
    ['Friction eats the last bit of power', 'Find the smallest power that makes it move.', 'feedforward'], ['Gravity pulls it back', 'See if it stops short only going up.', 'gravity'], ['Gains too low', 'Raise one gain at a time and graph it.', 'tune-pid']] },
  { say: 'My robot overshoots turns', also: ['turns too far', 'overshoots the heading', 'keeps turning past the target'], causes: [
    ['No braking distance', 'Log heading against time and see how fast it arrives.', 'slow-down-in-time'], ['Angle not wrapped', 'Ask for a turn across 180 degrees and watch which way it goes.', 'heading'], ['Gain too high', 'Lower kP and compare.', 'turns']] },
  { say: 'My robot turns the wrong way or drives backwards', also: ['signs are flipped', 'field centric goes the wrong direction', 'controls are reversed'], causes: [
    ['A sign or axis mixed up', 'Push the robot forward and left by hand and read the signs.', 'units-and-signs'], ['Motor direction', 'Wheels off the ground, check each one turns forward.', 'mecanum'], ['Heading not reset', 'Print the heading at start.', 'field-centric']] },
  { say: 'My heading is off after a while', also: ['imu drifts', 'gyro drift', 'field centric slowly rotates', 'heading wrong'], causes: [
    ['IMU drift', 'Leave the robot still for two minutes and watch the number.', 'imu'], ['Hub orientation set wrong', 'Turn a quarter turn by hand. It should read 90.', 'heading']] },
  { say: 'My robot feels slow to react', also: ['laggy controls', 'delay when I press a button', 'loop is slow'], causes: [
    ['Slow loop', 'Print the loop time.', 'loop-time'], ['A sleep in the loop', 'Search the code for sleep.', 'state-machines'], ['A filter adds delay', 'Turn the filter off and compare.', 'filters']] },
  { say: 'A motor is hot, stalls or burned out', also: ['motor overheating', 'motor stopped working', 'intake motor burnt', 'smells burnt'], causes: [
    ['Stalled against a stop or jam', 'Listen and feel: a motor pushing but not turning is stalled.', 'current-and-stalls'], ['Geared too fast for the load', 'Compare the torque needed with what the motor gives.', 'gear-ratios'], ['Something binds', 'Robot off, turn the shaft by hand.', 'bearings-and-shafts']] },
  { say: "My servo jitters or won't move", also: ['servo not working', 'servo shakes', 'servo goes to wrong place'], causes: [
    ['It is blocked', 'Unload the horn and try again.', 'servos'], ['Not enough power', 'See if it only misbehaves when other servos move.', 'servos'], ['A loose plug', 'Robot off, reseat the plug and check the pin order.', 'wiring-and-static']] },
  { say: 'My robot tips over', also: ['falls over when braking', 'tips when lift is up', 'front lifts off the ground'], causes: [
    ['Stops too hard for that height', 'Raise the lift on a still robot, then stop gently. No rocking means it was the braking.', 'tipping-when-braking'],
    ['Balance point too high', 'Find it with the lift up, not down.', 'center-of-mass'], ['Stopping too hard', 'Ramp the power instead of cutting it.', 'motion-profiles']] },
  { say: "My wheels spin and I can't push", also: ['wheels slip', 'gets pushed around', 'no traction'], causes: [
    ['Slip or stall', 'Push against a wall with someone holding the robot. Do the wheels turn or stop?', 'slip-or-stall'],
    ['Not enough grip', 'Pull the robot with a scale while a person holds it powered.', 'traction'], ['Weight not on the driven wheels', 'Find the balance point.', 'center-of-mass'], ['Geared so the wheels cannot slip', 'Compare wheel torque with the grip limit.', 'gear-ratios']] },
  { say: 'My battery dies or the robot browns out', also: ['brownout', 'hub restarts', 'voltage drops', 'weak at the end of a match'], causes: [
    ['A tired battery', 'Log the voltage under load and compare two packs.', 'battery-sag'], ['A stalled motor', 'Find which mechanism is pushing against something.', 'current-and-stalls']] },
  { say: 'A sensor reads zero or nonsense', also: ['sensor not working', 'encoder reads zero', 'i2c errors', 'distance sensor jumps'], causes: [
    ['Plug or wrong port', 'Robot off, reseat it and check the name in the configuration.', 'wiring-and-static'], ['Treating no answer as zero', 'Unplug it on the bench and see what your code reads.', 'sensors'], ['The sensor is fooled', 'Try another target surface and angle.', 'distance-sensors'], ['Encoder cable', 'Turn the shaft by hand and watch the count.', 'encoders']] },
  { say: 'My gears or belt skip', also: ['belt skipping', 'gears grinding', 'chain falls off', 'clicking noise'], causes: [
    ['A slack run or too little wrap', 'Robot off, press the middle of the longest run by hand.', 'skipping-belts'],
    ['Spacing wrong', 'Robot off, press the belt or rock the gear and feel the play.', 'belts-chains-gears'], ['A shaft bends', 'Look for it moving under load. It needs support on both sides.', 'bearings-and-shafts'], ['The plate flexes', 'Push the two shafts apart by hand.', 'materials']] },
  { say: 'My intake jams or drops pieces', also: ['intake not grabbing', 'balls get stuck', 'intake jams'], causes: [
    ['Squeeze or speed', 'Film it in slow motion with the roller at two heights.', 'intakes'], ['No jam detection', 'Log motor current when it jams.', 'current-as-a-sensor']] },
  { say: 'My auto gets stuck', also: ['auto hangs', 'auto stops halfway', 'waiting forever'], causes: [
    ['A wait with no time limit', 'Print the current step on the screen.', 'recover-when-it-fails'], ['A state that cannot finish', 'Log each change of state.', 'state-machines']] },
  { say: 'One button press counts twice', also: ['toggle flickers', 'button registers many times', 'limit switch triggers twice'], causes: [
    ['No edge detection', 'Count presses on the screen.', 'gamepads'], ['Switch bounce', 'Log the raw input around one press.', 'switches-and-beam-breaks']] },
  { say: 'My path cuts corners or wobbles', also: ['path following is bad', 'robot misses the path', 'oscillates on the path'], causes: [
    ['Look-ahead too long or short', 'Try a shorter and a longer one and film both.', 'pure-pursuit'], ['Too fast for the bend', 'Lower the speed and see if the error goes.', 'curvature'], ['Position is wrong, not the follower', 'Push the robot along the path by hand and read the position.', 'odometry']] },
  { say: 'My slides jam or go up crooked', also: ['lift jams', 'slides stick', 'slide racking', 'lift binds', 'one side of the lift is higher'], causes: [
    ['Rails not parallel', 'Power off, move it by hand. A tight spot at one height is this.', 'binding-slides'], ['Uneven string tension', 'Pluck both strings. They should feel alike.', 'binding-slides'], ['String routed wrong', 'Follow the string with the drawing beside you.', 'lifts']] },
  { say: 'My arm bounces after it moves', also: ['arm wobbles', 'arm keeps shaking after a move', 'vibration'], causes: [
    ['Slack in gears, hubs or bolts', 'Holding, hands clear of the swing, rock the tip gently. Free movement is slack.', 'bouncing-arm'], ['Starts and stops too sharp', 'Make the move take twice as long. Is the wobble smaller?', 'motion-profiles']] },
  { say: 'A motor gets hot just holding the arm up', also: ['motor hot holding', 'holding the lift draws a lot of current'], causes: [
    ['No spring or too little', 'Compare holding current at the bottom, middle and top.', 'counterbalance'], ['Gear ratio too low', 'Work out the holding torque.', 'arms']] },
  { say: 'Screws keep coming loose', also: ['screw fell out', 'bolts shake loose', 'parts fall off'], causes: [
    ['Nothing locking the thread', 'Look: a plain nut or a split washer.', 'loose-bolts']] },
  { say: 'A wheel or gear spins on its shaft', also: ['wheel is loose', 'set screw slipping', 'hub slipping'], causes: [
    ['Set screw loose or off the flat', 'Try to turn the hub on the shaft by hand.', 'slipping-hubs']] },
  { say: 'A printed part broke', also: ['3d print cracked', 'print snapped'], causes: [
    ['Layers across the load', 'Does the broken face follow the layer lines?', 'printed-parts']] },
  { say: 'A plate or tube bent or snapped', also: ['bent bracket', 'something snapped', 'frame flexes'], causes: [
    ['Load on the thin direction', 'Push on it by hand each way and watch.', 'bending-parts'], ['Wrong material', 'Compare what bends with what breaks.', 'materials']] },
  { say: 'My robot is too heavy', also: ['over the weight limit', 'robot too slow because of weight'], causes: [
    ['Weight nobody counted', 'Weigh each mechanism.', 'weight-budget']] },
];
