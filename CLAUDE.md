# K Suite

Open tools and methods for FTC robotics teams and their AI agents, from Kalipso Robotics (23346, spelled with a K). Owner: Ken.

## Where things are
- `site/` website and K Library, `dash/` K Dash, `kload/` K Load, `tools/` drawing and stats scripts. Each has a README and a check to run.
- `private/` is never committed. It holds the plan, handoff and old sketches. `private/PLAN.md` decisions are suggestions until Ken says yes.
- In K Library, Ken writes the words. You add drawings, math, structure and sourced facts inside `<Write>` blocks. Never fill one in for him unless he asks.

## Three goals, all equal
Win a good award this season. Get other teams using it. Make a strong portfolio piece.

## Core idea
People should be able to change anything. Every tool splits into `core/` (tested, updated by us), `team/` (their changes, never overwritten) and `robot.json` (facts about their robot). Every tool gets a Copy to agent button that packs the log, version, settings and robot file, with names and paths removed.

## Rules
- Every number needs a source: a file, a log or a test. Otherwise write "unknown".
- Never start a robot OpMode or raise a speed limit. A person presses start.
- Don't commit, push, publish or message anyone unless Ken asks.
- The agent that made something doesn't review it.
- "Compiles" is not "fixed". Say which check a fix has passed. See `private/library/k-debug.md`.
- Never put keys or tokens in chat or in a repo.
- Work in Ken's real repos on a branch, not on copies in this folder.
- The robot CAD file is large and shows season strategy. Never commit it.

## Look
- Background is Ken's color, #191919. The theme is `design/tokens.css` and the button is `design/k-copy.js`. Run `sh design/sync.sh` after a change.
- Lavender means "the agent" or "the one main action". Code, equations and diagrams share one quiet panel.
- Still open: title font (Geist, serif or Sora) and button shape (flat or pressed). See `private/old-apps/`.
- Diagrams and icons use the Sketch look. Real Excalidraw through `tools/k-draw`, and its checks must pass. Math is LaTeX.
- Straight captions, never italic. A faint solid panel behind equations.
- Not wanted: Grid, Hairline, Stage's big tiles, strong purple, anything that looks like generic AI design.

## Writing for Ken
Answer first. Short. Say what's weak before what's good. No flattery, no em dashes. Mark what you know, what you're guessing and what you don't know.
