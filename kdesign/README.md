# K Design

The parts of an FTC robot as a tree: Robot in the middle, then subsystems, then the questions inside each, then the ways to answer them. Open a component to see it move, put in your own numbers, see how it breaks, and set two or three side by side. The longer reading is folded under More. It never picks for you.

Double-click `index.html`. It also works hosted on its own at `/k-design/`. No build, no network, no packages.

## Using it
- Click or press Enter to open. Arrow keys go round in order (right opens, left goes back). Esc or Backspace goes up, Home goes to Robot, `/` searches.
- Every place has its own address: `index.html#casc`, `index.html#compare=cont,casc`.
- Drawings play by themselves until you touch the slider. With "reduce motion" on, they wait.
- "Reverse stringing" means continuous stringing here, and search finds it.

## Folders
| Path | What | Who changes it |
|---|---|---|
| `core/data.js` | the tree, the words, the sources | us |
| `core/scenes.js` | the drawings | us |
| `core/geom.js` | mechanism math the drawings use | us |
| `core/calc.js` | "try your numbers" math | us |
| `core/app.js`, `style.css`, `tex.js`, `ink.js` | the page | us |
| `team/team.js` | your components, sources and starting numbers | you; updates never overwrite it |
| `robot.json` | facts about your robot, read when hosted: `{"load": 0.8, "mass": 13}` | you |

Slider names for `values` and `robot.json` are the `key` fields in `core/calc.js`.

## Trust
- Each component lists the pages it came from. Fields marked **our guess** have no source behind them. A component with no sources says so. Where "how it breaks" is sourced, the failure comes from the pages listed; how to check for it is our advice.
- Calculator defaults are examples. Motor figures are goBILDA's for the 5203 19.2:1, servo figures REV's. Friction and grip numbers are guesses: replace them with measurements.
- The calculators are simple statics and a straight line motor model. Nothing here has been tested on a robot.

## Check
`node check.mjs` tests the data, that lift strings keep their length, stage and gear ratios, that both lifts conserve energy, every calculator against a number worked out by hand and at the ends of every slider, and the files. It does not open a browser.

Physics and how to test it live in K Library; components link to `/library/<page>`.

`core/rough.js` is [Rough.js](https://roughjs.com) (MIT, `core/LICENSE-roughjs.txt`). Fonts are in `core/fonts/`.
