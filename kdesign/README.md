# K Design: choose your robot

A map of the ways to build an FTC robot. Press parts, see a sketch of the robot they make, and see what clashes. Open a section for moving drawings of each choice and links to real robots.

## What it does not do yet

- **No builder has checked it.** Every clash rule, watch-out, effort rating and motor or servo count is our guess from general FTC knowledge.
- **No match data.** It never says which robot is best.
- The robot is a sketch, not CAD, and not to scale.
- Some choices have no real example linked (star wheels, elevator, stopper and others). The two-sided intake link is a concept that was never built.
- Limits come from the 2025-26 manual (8 motors, 10 servos). Check the current one.
- Game pieces are drawn as one generic ball.
- Tested in Playwright's headless Chromium only. Not in Safari, Firefox or on a real phone.

## Open it

Double-click `index.html`. It needs no server and nothing from the internet (the example links do).

To host it, upload this whole `kdesign/` folder to any static host.

## Check it

    node kdesign/check.mjs

It loads the data, rules, drawings and engine without a browser. It does not test the page's layout, and it does not open the links.

## Make it yours

| Where | What | Updates |
| --- | --- | --- |
| `team/team.js` | Your own parts, clashes, pairings, links and limits | Never overwritten |
| `robot.json` | Your robot's picks. Read when the page is hosted; use **Open** when it is a local file | Never overwritten |
| `core/` | The choices, rules, drawings and page | Updated by us |

A part you add in `team/team.js` shows up on the map and counts in clashes and budgets. It gets a plain box drawing.

**Copy to agent** copies your picks, clashes, budget, settings and the version. No names or file paths.

## Files

`core/data.js` choices and rules. `core/examples.js` links and sources. `core/engine.js` clashes, counting and filling. `core/app.js` the page. `core/robot.js` the robot sketch. `core/thumbs.js` the small drawings.

`core/tokens.css` and `core/k-copy.js` are copies of `design/`, so this folder can be hosted alone. The check fails if they drift.

## Credits

[Rough.js](https://roughjs.com) (MIT) for the hand-drawn lines. Geist (OFL). Excalifont (OFL), from Excalidraw. Agent logos from `@lobehub/icons-static-svg` (MIT); the marks belong to their owners.
