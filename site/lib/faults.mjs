// Pages about a fault open as branches. The symptom, causes and tests come from the page's own table.
// This adds one thing: where each cause is explained. "#fix-it" is a heading on the same page, "gravity" another page, "" nowhere yet.

/** Page, then its causes in the table's order and words. scripts/parts.test.mjs fails when the two disagree. @type {Record<string, [string, string][]>} */
export const FAULTS = {
  'bending-parts': [['Load on the thin direction', '#the-math'], ['Unsupported length too long', '#the-math'], ['Sharp corner or hole at the root', '']],
  'binding-slides': [['Rails not parallel', '#fix-it'], ['Pull off to one side', '#the-math'], ['Uneven string tension', '#fix-it'], ['Stages overlap too little', '#fix-it']],
  'bouncing-arm': [['Slack in gears, hubs or bolts', '#fix-it'], ['Starts and stops too sharp', 'motion-profiles'], ['Arm too flexible', 'bending-parts'], ['Gain too high', 'tune-pid']],
  counterbalance: [['No spring or too little', '#how-much'], ['Too much spring', '#how-much'], ['Spring only matches part of the travel', 'falling-lift#counterbalance']],
  'current-and-stalls': [['Something jammed or past a hard stop', '#what-to-do-when-it-trips'], ['Holding against gravity', 'gravity'], ['Gear ratio too low', 'gear-ratios'], ['Friction or binding', 'binding-slides']],
  'falling-lift': [['Zero power behavior not set to BRAKE', '#the-math'], ['Nothing holds it at zero power', 'gravity'], ['Too little gear ratio, no spring', 'counterbalance'], ['String or hub slipping', 'slipping-hubs']],
  'loose-bolts': [['Nothing locking the thread', '#lock-them'], ['Too few screws, part can pivot', '#the-math'], ['Plastic crushed under the head', '#lock-them']],
  'printed-parts': [['Layers across the load', '#design-for-it'], ['Too few walls', '#design-for-it'], ['Screw hole near an edge', '#design-for-it'], ['Heat', '']],
  'skipping-belts': [['Slack run', '#fix-it'], ['Too little wrap on the small pulley', '#the-math'], ['Plate or shaft mount flexing', '#fix-it'], ['Pulleys out of line', '#fix-it']],
  'slipping-hubs': [['Set screw loose', '#three-ways-to-hold-it'], ['Screw not on the flat', '#three-ways-to-hold-it'], ['Round shaft, friction only', '#three-ways-to-hold-it']],
  'tipping-when-braking': [['Stops too hard for that height', '#fix-it'], ['Heavy things high up', 'center-of-mass'], ['Wheels too close together', '#the-math']],
  traction: [['Dirty wheels', '#against-a-pusher'], ['A wheel not touching', 'wheel-weights'], ['Mecanum against traction wheels', '#the-math'], ['Motors stall before wheels spin', 'slip-or-stall']],
  'wheel-weights': [['A wheel not spinning freely or set up wrong', 'mecanum'], ['A wheel barely touching', '#the-math'], ['Balance point off center', 'center-of-mass']],
  'wire-management': [['Connector being pulled', '#do-it'], ['Loop too short at one end of travel', '#do-it'], ['Loose slack that catches', '#do-it'], ['Broken inside, at a sharp bend', '#the-math']],
};
