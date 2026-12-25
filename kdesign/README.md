# K Design

The parts of an FTC robot as a tree of small drawings: Robot in the middle, then the subsystems, then every part, grouped on its branch. Any part is two clicks from the start. Open one to see it move, put in your own numbers, read what it gives and costs and how it breaks, and set two or three side by side. The longer reading is folded. It never picks for you.

Double-click `index.html`. It also works hosted on its own at `/k-design/`. No build, no network, no packages.

## Using it
- Point at a picture, or Tab to it, and it moves and says what it is. Click, tap or press Enter to open.
- Arrow keys step through the pictures. Esc or Backspace goes up, Home goes to Robot, `/` searches.
- Every place has its own address: `index.html#casc`, `index.html#compare=cont,casc`. The start of a name works too (`#cascade`), and a branch (`#strung`) opens its subsystem there.
- Drawings play by themselves until you touch the slider. With "reduce motion" on, they wait.
- "Reverse stringing" means continuous stringing here, and search finds it.

## Folders
| Path | What | Who changes it |
|---|---|---|
| `core/data.js` | the tree, the words, the sources | us |
| `core/scenes.js` | the moving drawings | us |
| `core/art.js` | the small pictures: a drawing cropped, or its own | us |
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
`node check.mjs` tests the data, that every subsystem and part has a picture and a label of three words or fewer, that lift strings keep their length, stage and gear ratios, that both lifts conserve energy, every calculator against a number worked out by hand and at the ends of every slider, and the files. It does not open a browser.

Physics and how to test it live in K Library; components link to `/library/<page>`.

`core/rough.js` is [Rough.js](https://roughjs.com) (MIT, `core/LICENSE-roughjs.txt`). Fonts are in `core/fonts/`.
