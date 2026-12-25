// Sources: dash/kdash.gradle, dash/android/.../KDashRobot.java, HANDOFF.md T15 (the dashed part is a plan).
export default d => {
  const c = d.setup({ theme: 'dark', message: 'One download and one Gradle line put K Dash inside the robot app.' }), g = d.pen.green, v = d.pen.violet;
  d.title('One download and one Gradle line');
  const y = 195, h = 110;
  d.box('clone', 40, y, 190, h, 'Download\nksuite folder');
  d.box('line', 310, y, 200, h, 'Add one line to\nbuild.gradle', { fill: v[1], strokeColor: v[0] });
  d.zone('gradle', 590, 100, 270, 300, 'Every build, by itself');
  d.box('code', 615, 150, 220, 62, 'Adds the robot code');
  d.box('scan', 615, 236, 220, 62, 'Lists your constants');
  d.box('page', 615, 322, 220, 62, 'Adds the web page');
  d.box('app', 940, y, 170, h, 'Robot app\nwith K Dash', { fill: g[1], strokeColor: g[0] });
  d.arrow('clone', 'line', { sides: ['right', 'left'] });
  d.arrow('line', 'gradle', { sides: ['right', 'left'] });
  d.arrow('gradle', 'app', { sides: ['right', 'left'] });
  d.text(40, 320, 'git clone', { size: 18, font: 'code', color: c.mute });
  d.text(40, 430, "apply from: '../ksuite/dash/kdash.gradle'", { size: 20, font: 'code', color: v[0] });
  d.box('later', 40, 520, 470, 70, 'Later: one published line, no download', { strokeStyle: 'dashed', fill: 'transparent' });
  d.text(540, 530, 'Not built. It needs a license\nand a place to publish.', { size: 18, color: c.mute });
};
