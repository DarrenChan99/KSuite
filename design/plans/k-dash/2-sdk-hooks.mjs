// Sources: KDashRobot.java (attach, onOpModePreInit, onOpModePreStart, onOpModePostStop) and TelemetryTap.java. FTC SDK 11.0.
export default d => {
  const c = d.setup({ theme: 'dark', message: 'K Dash listens at five moments the FTC SDK already has, so OpModes need no change.' }), b = d.pen.blue, v = d.pen.violet;
  d.title('The SDK calls K Dash at five moments');
  d.text(40, 92, 'FTC SDK', { size: 20, color: b[0] });
  d.freeArrow([[40, 210], [1130, 210]], { strokeColor: b[0] });
  const S = [['App starts', '@OnCreate\nEventLoop', 'Opens port 8003,\nlists constants'], ['Init', 'onOpMode\nPreInit', 'Reads battery,\ntaps telemetry'], ['Start', 'onOpMode\nPreStart', 'Starts a run'], ['Telemetry', 'refreshUser\nTelemetry', 'Copies the\nnumbers'], ['Stop', 'onOpMode\nPostStop', 'Ends the run']];
  S.forEach(([when, hook, does], i) => {
    const x = 125 + i * 220;
    d.text(x, 150, when, { align: 'center', color: b[0] });
    d.circle(x, 210, 9, { fill: b[0], stroke: null });
    d.text(x, 238, hook, { size: 18, font: 'code', align: 'center', color: c.mute });
    d.freeArrow([[x, 300], [x, 362]], { strokeColor: v[0] });
    d.box('k' + i, x - 92, 370, 184, 84, does, { fill: v[1], strokeColor: v[0] });
  });
  d.text(40, 470, 'K Dash', { size: 20, color: v[0] });
  d.text(40, 530, 'Telemetry is the fragile one: it reaches a private SDK field. If that breaks, you lose\ntelemetry signals and get one line in the log. The robot still runs.', { size: 20 });
};
