// Sources: dash/agent/server.mjs, KDash.java (an agent's "set" and "op" are refused), dash/ui/src/Guy.tsx.
const { rect } = await import(process.env.HOME + '/.claude/skills/excalidraw/scripts/kit.mjs');
export default d => {
  const c = d.setup({ theme: 'dark', message: 'The agent reads and suggests. Only you change the robot.' }), b = d.pen.blue, v = d.pen.violet;
  d.title('He suggests, you decide');
  const w = 200, h = 80, L = 60, M = 450, R = 840, T = 130, B = 400;
  const you = { fill: b[1], strokeColor: b[0] }, him = { fill: v[1], strokeColor: v[0] };
  d.box('ask', L, T, w, h, 'You ask', you);
  d.box('read', M, T, w, h, 'He reads signals\nand the log', him);
  d.box('suggest', R, T, w, h, 'He suggests\na new value', him);
  d.box('apply', R, B, w, h, 'You press Apply', you);
  d.box('robot', M, B, w, h, 'Robot uses\nthe new value');
  d.box('help', L, B, w, h, 'You press\nDid it help?', you);
  for (const [p, q, s] of [['ask', 'read', ['right', 'left']], ['read', 'suggest', ['right', 'left']], ['suggest', 'apply', ['bottom', 'top']], ['apply', 'robot', ['left', 'right']], ['robot', 'help', ['left', 'right']]]) d.arrow(p, q, { sides: s });
  d.arrow('help', 'read', { sides: ['top', 'bottom'], via: [[160, 305], [550, 305]] });
  d.group('agent', () => { const k = 11, x = 651, y = 262, P = (a, e, f, g, o) => d.poly(rect(x + a * k, y + e * k, f * k, g * k), { fill: v[0], stroke: null, ...o });
    P(0, 0, 8, 6); P(-2, 2, 2, 2); P(8, 2, 2, 2); for (const l of [0, 2, 5, 7]) P(l, 6, 1, 2); for (const e of [1, 6]) P(e, 1, 1, 1, { fill: c.bg }); });
  d.text(60, 530, 'He runs on your laptop and talks to the hub on port 8003. He needs no hook of his own.\nThe robot refuses him if he tries to set a value or start an OpMode.', { size: 20 });
};
