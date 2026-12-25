// Sources: Engine.java (checks, trial, two unconfirmed starts), Watch.java, kload/README.md (10 s, waits for the OpMode).
export default d => {
  d.setup({ theme: 'dark', message: 'New code has to prove itself before it replaces code that worked.' }); const b = d.pen.blue, v = d.pen.violet, g = d.pen.green;
  d.title('New code has to prove itself');
  const w = 190, h = 84, T = 130, B = 330, x = [60, 330, 600, 870];
  d.box('send', x[0], T, w, h, 'You run\ngradlew kload', { fill: b[1], strokeColor: b[0] });
  d.box('check', x[1], T, w, h, 'Robot checks\nthe signature', { fill: v[1], strokeColor: v[0] });
  d.box('trial', x[2], T, w, h, 'New code runs\n10 s on trial', { fill: v[1], strokeColor: v[0] });
  d.box('keep', x[3], T, w, h, 'It is now the\ngood code', { fill: g[1], strokeColor: g[0] });
  d.box('old', x[1], B, x[2] + w - x[1], h, 'The last good code runs', { fill: g[1], strokeColor: g[0] });
  for (const [p, q] of [['send', 'check'], ['check', 'trial'], ['trial', 'keep']]) d.arrow(p, q, { sides: ['right', 'left'] });
  d.freeArrow([[x[1] + w / 2, T + h + 8], [x[1] + w / 2, B - 8]]); d.freeArrow([[x[2] + w / 2, T + h + 8], [x[2] + w / 2, B - 8]]);
  d.text(x[1] - 100, 255, 'not signed, or\ncut off on the way', { size: 18 }); d.text(x[2] + w / 2 + 16, 255, 'the app dies twice,\nor the code will not load', { size: 18 });
  d.text(60, 470, 'It never swaps while an OpMode runs. The trial only proves that the app stays up,\nnot that your code drives right.', { size: 20 });
};
