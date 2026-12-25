/* "Try your numbers": pure math from sliders to forces, speeds, currents and curves. No drawing, so check.mjs tests it.
   Defaults are starting points to replace with your own, except the motor and servo figures, which are from the maker. */
(() => {
const g = 9.81, D2R = Math.PI / 180;
/* goBILDA 5203 19.2:1 at 12 V: 312 rpm, 24.3 kg·cm stall, 9.2 A stall, 0.25 A free. REV SRS V2 at 6 V: 13.5 kg·cm. */
const MOTOR = { free: 312 * 2 * Math.PI / 60, stall: 24.3 * g / 100, iStall: 9.2, iFree: .25 };
const SERVO_STALL = 13.5 * g / 100;
/* Straight line DC motor model: current rises with torque, speed falls with it. */
const amps = tau => MOTOR.iFree + (MOTOR.iStall - MOTOR.iFree) * Math.min(1, Math.abs(tau) / MOTOR.stall);
/* Standing still there is no free running current: current is torque over stall torque, times stall current. */
const holdAmps = tau => MOTOR.iStall * Math.min(1, Math.abs(tau) / MOTOR.stall);
const omega = tau => MOTOR.free * Math.max(0, 1 - Math.abs(tau) / MOTOR.stall);

const IN = (key, label, unit, min, max, step, value) => ({ key, label, unit, min, max, step, value });
const eff = IN('eff', 'Friction keeps this share (guess)', '', .4, 1, .05, .8), ratio = IN('ratio', 'Extra reduction after the 312 rpm motor', ': 1', 1, 8, .5, 1), motors = IN('n_m', 'Motors sharing it', '', 1, 2, 1, 1);
const load = IN('load', 'What it carries', 'kg', 0, 4, .1, .5);
const f = (n, d = 1) => (Math.abs(n) < 5 * 10 ** (-d - 1) ? 0 : n).toFixed(d);
const range = (n, to) => Array.from({ length: n + 1 }, (_, i) => to * i / n);
const stallRow = (label, tau) => [label, `${f(tau, 2)} N·m, ${f(tau / MOTOR.stall * 100, 0)}% of stall`, tau > MOTOR.stall ? 'bad' : tau > MOTOR.stall / 2 ? 'watch' : 'good'];

/* ---------- lifts ---------- */
/* String tension at height h, with no friction. Continuous: top stage moves first. Cascade: stage i climbs i times as fast. */
function tension(rig, h, v) {
  if (rig === 'cascade') return g * (v.stage * v.stages * (v.stages + 1) / 2 + v.stages * v.load);
  const moving = Math.min(v.stages, Math.max(1, Math.ceil(h / v.stroke - 1e-9)));
  return g * (v.load + moving * v.stage);
}
function lift(rig) {
  const belt = rig === 'belt';
  return {
    inputs: [load, IN('stage', belt ? 'Carriage mass' : 'Mass of each stage', 'kg', .05, 1, .05, .3), ...(belt ? [] : [IN('stages', 'Moving stages', '', 1, 4, 1, 2)]), IN('stroke', belt ? 'Travel' : 'Travel of one stage', 'm', .1, belt ? 1 : .4, .01, belt ? .5 : .25), IN('spool', belt ? 'Pulley pitch diameter' : 'Spool diameter', 'mm', 15, 80, 1, 35), ratio, motors, eff],
    run(v) {
      if (belt) v = { ...v, stages: 1 };
      const r = v.spool / 2000, n = v.stages, H = n * v.stroke, casc = rig === 'cascade';
      const at = h => { const T = tension(casc ? 'cascade' : 'cont', h, v), tauL = T * r, up = tauL / (v.ratio * v.n_m * v.eff), hold = tauL * v.eff / (v.ratio * v.n_m); return { T, up, hold, speed: omega(up) / v.ratio * r * (casc ? n : 1) }; };
      const steps = range(100, H), worst = at(H), time = steps.slice(1).reduce((t, h) => t + (H / 100) / at(h - H / 200).speed, 0);
      return {
        rows: [['String tension, worst', `${f(worst.T)} N`], stallRow('Motor torque going up', worst.up), ['Top speed going up', `${f(worst.speed, 2)} m/s`], ['Time to full height', isFinite(time) ? `${f(time, 2)} s for ${f(H, 2)} m` : 'it stalls', isFinite(time) ? '' : 'bad'], ['Current going up, each motor', `${f(amps(worst.up))} A`], ['Current holding, each motor', `${f(holdAmps(worst.hold))} A`]],
        chart: { x: 'height (m)', y: 'string tension (N)', series: [{ name: 'this rigging', cls: 'blue', pts: steps.map(h => [h, at(Math.max(h, 1e-6)).T]) }, { name: casc ? 'continuous, same parts' : 'cascade, same parts', cls: 'dash', pts: belt ? [] : steps.map(h => [h, tension(casc ? 'cont' : 'cascade', Math.max(h, 1e-6), v)]) }] },
        eq: casc ? ['T = g \\left(m_s \\frac{n (n+1)}{2} + n m_l\\right)', '\\tau = \\frac{T r}{G N \\eta}'] : ['T = g (m_l + k m_s)', '\\tau = \\frac{T r}{G N \\eta}'],
        sym: `m_l: load. m_s: one stage. ${casc ? 'n: moving stages.' : 'k: stages moving now.'} r: spool radius. G: extra reduction. N: motors. η: share kept after friction. Current uses the goBILDA 312 rpm motor figures as a straight line.`,
      };
    },
  };
}

/* ---------- a spring helping (counter) or fighting (return) ---------- */
/* Spring pull upward at height share q: a straight line from bottom to top. Negative pulls down. */
const springAt = (v, q) => v.fb + (v.ft - v.fb) * q;
function spring(kind) {
  const counter = kind === 'counter', string = kind === 'string', base = [load, IN('mass', 'Mass of the moving stages', 'kg', .1, 3, .1, .8), IN('fric', 'Friction (guess)', 'N', 0, 15, .5, 3)];
  const own = string ? [] : counter ? [IN('fb', 'Spring pull at the bottom', 'N', 0, 40, .5, 12), IN('ft', 'Spring pull at the top', 'N', 0, 40, .5, 12)] : [IN('k', 'Tubing stiffness', 'N/m', 0, 60, 1, 15)];
  return {
    inputs: [...base, ...own, IN('H', 'Travel', 'm', .1, 1, .05, .5), IN('spool', 'Spool diameter', 'mm', 15, 80, 1, 35), ratio],
    presets: counter ? [['Constant force spring', { fb: 12, ft: 12 }], ['Surgical tubing', { fb: 18, ft: 6 }], ['Gas spring (guessed slope)', { fb: 14, ft: 11 }], ['No spring', { fb: 0, ft: 0 }]] : null,
    run(v) {
      if (string) v = { ...v, fb: 0, ft: 0 }; else if (!counter) v = { ...v, fb: 0, ft: -v.k * v.H };
      const W = (v.load + v.mass) * g, r = v.spool / 2000;
      const T = (q, dir, s = v) => W + dir * v.fric - springAt(s, q);             // +1 up, -1 down, 0 held
      const A = t => amps(t * r / v.ratio), AH = t => holdAmps(t * r / v.ratio), none = { fb: 0, ft: 0 }, qs = range(50, 1);
      const hold = q => `${f(T(q, 0))} N, ${f(AH(T(q, 0)))} A` + (string ? '' : ` (${f(AH(T(q, 0, none)))} A without)`);
      const needsDown = qs.some(q => T(q, -1) < 0);
      return {
        rows: [['Holding at the bottom', hold(0), AH(T(0, 0)) <= AH(T(0, 0, none)) ? 'good' : 'bad'], ['Holding at the top', hold(1), AH(T(1, 0)) <= AH(T(1, 0, none)) ? 'good' : 'bad'], ['Going up at the top', `${f(T(1, 1))} N, ${f(A(T(1, 1)))} A`], ['Going down at the bottom', `${f(T(0, -1))} N, ${f(A(T(0, -1)))} A`], ['Coming down', string ? 'powered down by the return string' : needsDown ? 'the motor must pull it down: you need a return string' : counter ? 'gravity still brings it down' : 'gravity and the tubing bring it down', needsDown && !string ? 'bad' : 'good']],
        chart: { x: 'height (m)', y: 'string tension (N), below 0 means pulling down', series: [{ name: 'up', cls: 'blue', pts: qs.map(q => [q * v.H, T(q, 1)]) }, { name: 'held', cls: 'amber', pts: qs.map(q => [q * v.H, T(q, 0)]) }, { name: 'down', cls: 'blue faint', pts: qs.map(q => [q * v.H, T(q, -1)]) }, { name: 'held, no spring', cls: 'dash', pts: string ? [] : qs.map(q => [q * v.H, T(q, 0, none)]) }] },
        eq: string ? ['T_{up} = M g + f', 'T_{hold} = M g', 'T_{down} = M g - f'] : ['T_{up} = M g + f - F_s(h)', 'T_{hold} = M g - F_s(h)', 'T_{down} = M g - f - F_s(h)'],
        sym: string ? 'M: moving mass. f: friction. T: what the motor\'s spool must pull, both spools on one axle and the same size, continuous lift. A negative T_down means the return string does the pulling. String pretension cancels on the axle and is left out.' : counter ? 'M: moving mass. f: friction. F_s: spring pull upward, drawn as a straight line from bottom to top. A negative T needs a string that pulls down.' : 'M: moving mass. f: friction. F_s = -k h: the tubing pulls down, harder as it stretches.',
      };
    },
  };
}

/* ---------- other slide drives ---------- */
const belt = lift('belt');
const rack = {
  inputs: [load, IN('mod', 'Gear module', 'mm', .5, 2, .25, 1), IN('z', 'Pinion teeth', '', 12, 60, 1, 30), ratio, eff],
  run(v) {
    const r = v.mod * v.z / 2000, up = v.load * g * r / (v.ratio * v.eff);
    return { rows: [['Travel per pinion turn', `${f(Math.PI * v.mod * v.z)} mm`], stallRow('Motor torque going up', up), ['Speed going up', `${f(omega(up) / v.ratio * r, 2)} m/s`], ['Current', `${f(amps(up))} A`]], eq: ['F = m g', '\\tau = \\frac{F r}{G \\eta}'], sym: 'r: pinion pitch radius, module × teeth / 2. G: extra reduction. η: share kept after friction.' };
  },
};
/* Square thread power screw (the formula on the cited Leadscrew page). */
const screwTorque = (F, lead, d, mu) => F * d / 2 * (lead + Math.PI * mu * d) / (Math.PI * d - mu * lead);
const screw = {
  inputs: [load, IN('lead', 'Lead, travel per turn', 'mm', 1, 16, 1, 8), IN('dia', 'Mean thread diameter', 'mm', 4, 16, 1, 7), IN('mu', 'Friction coefficient (guess)', '', .05, .5, .01, .2), ratio],
  run(v) {
    const F = v.load * g, lead = v.lead / 1000, d = v.dia / 1000, up = screwTorque(F, lead, d, v.mu) / v.ratio, holds = v.mu > lead / (Math.PI * d);
    return { rows: [stallRow('Motor torque going up', up), ['Speed going up', `${f(omega(up) / v.ratio / (2 * Math.PI) * v.lead)} mm/s`], ['Work that reaches the load', `${f(F * lead / (2 * Math.PI * screwTorque(F, lead, d, v.mu) || 1) * 100, 0)}%`], ['Holds itself, motor off', holds ? 'yes, unless shaken' : 'no, it can run back', holds ? 'good' : 'bad']], eq: ['T = \\frac{F d}{2} \\cdot \\frac{L + \\pi \\mu d}{\\pi d - \\mu L}', '\\mu > \\tan \\lambda = \\frac{L}{\\pi d}'], sym: 'T: torque to raise. F: load. d: mean diameter. L: lead. μ: friction coefficient. Square thread, end bearing friction left out.' };
  },
};
const overlap = {
  inputs: [load, IN('x', 'Load past the overlap', 'm', .05, .8, .01, .3), IN('b', 'Overlap (or bearing spacing)', 'm', .02, .3, .005, .08)],
  run(v) {
    const W = v.load * g, far = W * v.x / v.b, near = W * (v.x + v.b) / v.b, bs = range(60, .28).map(b => b + .02);
    return { rows: [['Sticking out flat: end nearer the load', `${f(near)} N`, near > 3 * W ? 'watch' : 'good'], ['Sticking out flat: end farther from it', `${f(far)} N, the other way`], ['Upright lift, load held off to one side: each end', `${f(far)} N`], ['Nearer end compared with the load', `${f((v.x + v.b) / v.b)} times`]], chart: { x: 'overlap (m)', y: 'force inside (N)', series: [{ name: 'nearer end', cls: 'blue', pts: bs.map(b => [b, W * (v.x + b) / b]) }, { name: 'farther end', cls: 'amber', pts: bs.map(b => [b, W * v.x / b]) }] }, eq: ['R_{far} = \\frac{W x}{b}', 'R_{near} = \\frac{W (x + b)}{b}'], sym: 'W: load weight. x: distance from the nearer end of the overlap to the load. b: overlap length. Upright, the two ends push sideways in opposite directions, W x / b each. Stage weight and rail bending left out.' };
  },
};

/* ---------- arms ---------- */
const armLen = IN('L', 'Arm length', 'm', .1, .6, .01, .3), armMass = IN('am', 'Arm mass', 'kg', 0, 1.5, .05, .3), armRatio = IN('ratio', 'Extra reduction after the 312 rpm motor', ': 1', 1, 30, 1, 6);
const degs = range(60, 150).map(a => a - 30);
function armFactory(mode) {
  const factor = mode === 'dr4b' ? 2 : 1;   // a double reverse rises 2L sin θ, so gravity acts through twice the length
  return {
    inputs: [load, armLen, armMass, armRatio, motors, eff, IN('deg', 'Arm angle', '°', -30, 120, 5, 0)],
    run(v) {
      const tau = a => g * Math.cos(a * D2R) * factor * (v.load * v.L + v.am * v.L / 2), m = t => Math.abs(t) / (v.ratio * v.n_m * v.eff), top = m(tau(0)), now = m(tau(v.deg)), hold = Math.abs(tau(v.deg)) * v.eff / (v.ratio * v.n_m);
      return { rows: [['Torque at the joint here', `${f(tau(v.deg), 2)} N·m`], stallRow('Motor torque here, moving up', now), stallRow('Worst case, arm level', top), ['Swing speed when level', `${f(omega(top) / v.ratio / D2R, 0)}°/s`], ['Current holding here, each', `${f(holdAmps(hold))} A`]], chart: { x: 'arm angle (°)', y: 'torque at the joint (N·m)', mark: v.deg, series: [{ name: 'gravity', cls: 'blue', pts: degs.map(a => [a, tau(a)]) }, { name: 'motor can give', cls: 'good', pts: degs.map(a => [a, MOTOR.stall * v.ratio * v.n_m * v.eff]) }] }, eq: [mode === 'dr4b' ? '\\tau = 2 g L \\cos \\theta \\left(m_l + \\frac{m_a}{2}\\right)' : '\\tau = g L \\cos \\theta \\left(m_l + \\frac{m_a}{2}\\right)'], sym: 'm_l: load at the end. m_a: arm mass, taken at half length (half height on a double reverse). L: arm length. θ: angle above level. Stall torque is a limit, not a working point: aim well under it.' };
    },
  };
}
const armWeight = {
  inputs: [load, armLen, armMass, IN('M', 'Counterweight', 'kg', 0, 3, .05, .5), IN('D', 'Its distance behind the joint', 'm', .02, .3, .01, .1), armRatio],
  run(v) {
    const heavy = v.load * v.L + v.am * v.L / 2, net = (a, M = v.M) => g * Math.cos(a * D2R) * (heavy - M * v.D), m = t => Math.abs(t) / v.ratio;
    return { rows: [['Left for the motor when level', `${f(net(0), 2)} N·m`, Math.abs(net(0)) < .3 * g * heavy ? 'good' : 'watch'], ['Without the counterweight', `${f(net(0, 0), 2)} N·m`], ['Holding current, level', `${f(holdAmps(m(net(0))))} A (${f(holdAmps(m(net(0, 0))))} A without)`], ['Exact balance needs', `${f(heavy / v.D, 2)} kg at this distance`], ['Added to the robot', `${f(v.M, 2)} kg`]], chart: { x: 'arm angle (°)', y: 'torque left (N·m)', series: [{ name: 'with weight', cls: 'blue', pts: degs.map(a => [a, net(a)]) }, { name: 'without', cls: 'dash', pts: degs.map(a => [a, net(a, 0)]) }] }, eq: ['\\tau = g \\cos \\theta (m_l L + m_a \\frac{L}{2} - M D)'], sym: 'M: counterweight. D: its distance behind the joint. Others as for a plain arm. Friction left out.' };
  },
};
function springTorque(a, v) {
  const t = a * D2R, l = Math.sqrt(v.a * v.a + v.b * v.b - 2 * v.a * v.b * Math.sin(t));
  return v.k * v.a * v.b * Math.cos(t) * Math.max(0, l - v.l0) / l;
}
const armSpring = {
  inputs: [load, armLen, armMass, IN('k', 'Spring stiffness', 'N/m', 0, 600, 5, 160), IN('a', 'Anchor height above the joint', 'm', .03, .3, .01, .1), IN('b', 'Hook distance along the arm', 'm', .03, .3, .01, .12), IN('l0', 'Spring slack length', 'm', 0, .2, .005, .04), armRatio],
  run(v) {
    const grav = a => g * Math.cos(a * D2R) * (v.load * v.L + v.am * v.L / 2), net = a => grav(a) - springTorque(a, v), as = range(48, 120).map(a => a - 30);
    const worst = as.reduce((w, a) => Math.abs(net(a)) > Math.abs(net(w)) ? a : w, as[0]), was = grav(0);
    return { rows: [['Left for the motor, worst angle', `${f(net(worst), 2)} N·m at ${f(worst, 0)}°`, Math.abs(net(worst)) < was / 3 ? 'good' : 'watch'], ['Without the spring, level', `${f(was, 2)} N·m`], ['Holding current, level', `${f(holdAmps(net(0) / v.ratio))} A (${f(holdAmps(was / v.ratio))} A without)`], ['With the motor off', net(0) > 0 ? 'the arm sags down from level' : 'the arm lifts from level']], chart: { x: 'arm angle (°)', y: 'torque (N·m)', series: [{ name: 'gravity', cls: 'blue', pts: as.map(a => [a, grav(a)]) }, { name: 'spring', cls: 'amber', pts: as.map(a => [a, springTorque(a, v)]) }, { name: 'left over', cls: 'dash', pts: as.map(a => [a, net(a)]) }] }, eq: ['\\tau_s = k a b \\cos \\theta \\, \\frac{l - l_0}{l}', 'l = \\sqrt{a^2 + b^2 - 2 a b \\sin \\theta}'], sym: 'k: stiffness. a: anchor height. b: hook distance. l: spring length now. l_0: slack length. Set l_0 to 0 to see the ideal balance.' };
  },
};
const diff = {
  inputs: [IN('tp', 'Torque needed to tilt', 'N·m', 0, 2.5, .05, .8), IN('tq', 'Torque needed to twist', 'N·m', 0, 1.5, .05, .2), IN('gr', 'Side gear teeth ÷ output gear teeth', '', .5, 2, .25, 1)],
  run(v) {
    const a = (v.tp + v.tq * v.gr) / 2, b = (v.tp - v.tq * v.gr) / 2, worst = Math.max(Math.abs(a), Math.abs(b));
    return { rows: [['Left servo gives', `${f(a, 2)} N·m`], ['Right servo gives', `${f(b, 2)} N·m`], ['Busier servo, share of 6 V stall', `${f(worst / SERVO_STALL * 100, 0)}%`, worst > SERVO_STALL ? 'bad' : worst > SERVO_STALL / 2 ? 'watch' : 'good']], eq: ['\\tau_a = \\frac{\\tau_p + \\tau_q N}{2}, \\quad \\tau_b = \\frac{\\tau_p - \\tau_q N}{2}'], sym: 'τ_p, τ_q: torque needed to tilt and twist. N: side teeth over output teeth. From work in equals work out, no friction. Compared with a REV SRS V2 at 6 V, 13.5 kg·cm.' };
  },
};

/* ---------- drive ---------- */
function drive(kind) {
  const k = kind === 'xdrive' ? Math.SQRT2 : 1;    // X drive: wheels at 45°, faster forward and pushing less
  return {
    inputs: [IN('mass', 'Robot mass', 'kg', 5, 19, .5, 12), IN('D', 'Wheel diameter', 'mm', 60, 120, 1, 96), IN('ratio', 'Extra reduction after the 312 rpm motor', ': 1', .5, 3, .1, 1), IN('mu', kind === 'mecanum' ? 'Grip coefficient, forward (guess)' : 'Grip coefficient (guess)', '', .2, 1.5, .05, kind === 'tank' || kind === 'swerve' ? 1 : .7), eff],
    run(v) {
      const r = v.D / 2000, speed = MOTOR.free / v.ratio * r * k, stall = 4 * MOTOR.stall * v.ratio * v.eff / r / k, grip = v.mu * v.mass * g / k;
      const push = Math.min(stall, grip), tau = push * r * k / (4 * v.ratio * v.eff), slips = grip < stall;
      return { rows: [['Free speed forward', `${f(speed, 2)} m/s`], ['Push the motors could make', `${f(stall, 0)} N`], ['Push the floor allows', `${f(grip, 0)} N`], ['When you push a wall', slips ? 'wheels slip first, motors survive' : 'motors stall first', slips ? 'good' : 'bad'], ['Current while pushing', `${f(amps(tau) * 4, 0)} A in all`, amps(tau) * 4 > 20 ? 'watch' : ''], ['Fastest possible start', `${f(push / v.mass, 1)} m/s²`]], chart: { x: 'speed (m/s)', y: 'push (N)', series: [{ name: 'motors', cls: 'blue', pts: [[0, stall], [speed, 0]] }, { name: 'grip limit', cls: 'amber', pts: [[0, grip], [speed, grip]] }] }, eq: kind === 'xdrive' ? ['v = \\sqrt{2} \\frac{\\omega D}{2 G}', 'F = \\min \\left(\\frac{8 \\tau_s G \\eta}{\\sqrt{2} D}, \\frac{\\mu m g}{\\sqrt{2}}\\right)'] : ['v = \\frac{\\omega D}{2 G}', 'F = \\min \\left(\\frac{8 \\tau_s G \\eta}{D}, \\mu m g\\right)'], sym: `ω: motor free speed (rad/s). τ_s: stall torque of one motor. G: extra reduction. D: wheel diameter. m: mass. μ: grip. Four motors.${kind === 'mecanum' ? ' Sideways, a real mecanum is slower and pushes less than this: measure it.' : ''}${kind === 'xdrive' ? ' Ideal omni wheels.' : ''}` };
    },
  };
}
const bearing = {
  inputs: [IN('F', 'Load on the wheel', 'N', 0, 300, 5, 60), IN('a', 'Wheel overhang past the bearing', 'mm', 5, 60, 1, 25), IN('b', 'Space between bearings', 'mm', 8, 120, 2, 40)],
  run(v) { const far = v.F * v.a / v.b, near = v.F * (v.a + v.b) / v.b; return { rows: [['Near bearing carries', `${f(near, 0)} N`, near > 2 * v.F ? 'watch' : 'good'], ['Far bearing carries', `${f(far, 0)} N, the other way`], ['Shaft bending moment at the near bearing', `${f(v.F * v.a / 1000, 2)} N·m`]], eq: ['R_{far} = \\frac{F a}{b}', 'R_{near} = \\frac{F (a + b)}{b}'], sym: 'F: load. a: overhang. b: spacing. Statics, stiff shaft.' }; },
};

/* ---------- cables ---------- */
/* igus: LK = S/2 + K, plus the offset of the fixed end, with K = π R + a safety buffer. */
const chainLength = (S, R, buffer, off) => S / 2 + Math.PI * R + buffer + Math.abs(off);
const echain = {
  inputs: [IN('S', 'Travel of the moving end', 'mm', 50, 1200, 10, 500), IN('R', 'Bend radius', 'mm', 10, 80, 1, 28), IN('buf', 'Safety buffer (guess)', 'mm', 0, 80, 5, 30), IN('p', 'Link pitch', 'mm', 5, 30, 1, 15), IN('e', 'Fixed end off the middle of travel', 'mm', -600, 600, 10, 0), IN('H', 'Outside height of a link', 'mm', 8, 30, 1, 15)],
  run(v) {
    const L = chainLength(v.S, v.R, v.buf, v.e), es = range(60, v.S).map(x => x - v.S / 2);
    return { rows: [['Chain length needed', `${f(L, 0)} mm, about ${Math.ceil(L / v.p)} links`], ['Shortest it could be', `${f(chainLength(v.S, v.R, v.buf, 0), 0)} mm, fixed end in the middle`, v.e ? 'watch' : 'good'], ['Height it takes', `${f(2 * v.R + v.H, 0)} mm plus its upward curve`], ['Free upper run, at most about', `${f(v.S / 2 + Math.abs(v.e), 0)} mm, check the maker's limit`]], chart: { x: 'fixed end off centre (mm)', y: 'chain length (mm)', mark: v.e, series: [{ name: 'length', cls: 'blue', pts: es.map(e => [e, chainLength(v.S, v.R, v.buf, e)]) }] }, eq: ['L = \\frac{S}{2} + \\pi R + b + |e|', 'H_F = 2 R + H_G'], sym: 'S: travel. R: bend radius. b: safety buffer. e: fixed end off the middle. H_G: link height. igus writes the bend add-on as K = πR + a safety buffer; use the K in your chain\'s table.' };
  },
};
const fill = {
  inputs: [IN('d', 'Widest wire or bundle', 'mm', 2, 15, .5, 6), IN('n', 'Wires side by side', '', 1, 10, 1, 4), IN('hi', 'Inside height of chain', 'mm', 5, 30, .5, 10), IN('wi', 'Inside width of chain', 'mm', 5, 80, 1, 30)],
  run(v) { const needH = 1.1 * v.d, needW = 1.1 * v.d * v.n; return { rows: [['Height needed', `${f(needH)} mm of ${f(v.hi)} mm`, needH <= v.hi ? 'good' : 'bad'], ['Width needed, one layer', `${f(needW)} mm of ${f(v.wi)} mm`, needW <= v.wi ? 'good' : 'bad']], eq: ['H_i \\ge 1.1 d', 'W_i \\ge 1.1 \\sum d'], sym: 'd: wire diameter. H_i, W_i: inside height and width. 10% clearance is the igus figure for electric cables. Width assumes all wires lie in one layer, all as wide as the widest.' }; },
};
const circle = {
  inputs: [IN('r', 'Tray radius', 'mm', 40, 220, 5, 100), IN('deg', 'Total turn', '°', 90, 540, 10, 360), IN('R', 'Fold bend radius', 'mm', 10, 60, 1, 20)],
  run(v) { const s = v.r * v.deg * D2R; return { rows: [['Arc the moving end travels', `${f(s, 0)} mm`], ['Chain length, about', `${f(s / 2 + Math.PI * v.R, 0)} mm`], ['Tray width, at least', `${f(2 * v.R, 0)} mm plus walls`]], eq: ['s = r \\theta', 'L \\approx \\frac{s}{2} + \\pi R'], sym: 's: arc length. r: tray radius. θ: turn in radians. R: fold radius. A first estimate from the straight chain rule, not an igus rotary design.' }; },
};

globalThis.KD_CALC = { liftCont: lift('cont'), liftCasc: lift('cascade'), belt, retString: spring('string'), counter: spring('counter'), elastic: spring('return'), rack, screw, overlap, arm: armFactory(), armDr4b: armFactory('dr4b'), armWeight, armSpring, diff, mecanum: drive('mecanum'), tank: drive('tank'), swerve: drive('swerve'), xdrive: drive('xdrive'), bearing, echain, fill, circle };
globalThis.KD_PHYS = { g, MOTOR, amps, holdAmps, SERVO_STALL, omega, tension, springTorque, screwTorque, chainLength };
})();
