# For coding agents

Read this, then `CLAUDE.md` for the owner's rules, then the README of the folder you work in. State: December 24, 2026.

K Suite is a set of open tools for FTC robotics teams and their AI agents, by Kalipso Robotics 23346. The owner is Ken. **Nothing here has ever run on a real Control Hub.** Every result comes from a laptop, a simulator or a pretend robot. Keep saying so until a person has run it on one.

## Who works where

Design happens in a separate Claude session, where Ken gives feedback on pictures. You do the code.

| Yours | Leave to the design session |
| --- | --- |
| `kload/` | `site/` |
| `dash/core`, `dash/android`, `dash/agent`, `dash/sim`, `dash/test` | `dash/ui` |
| `dash/check.sh`, `dash/kdash.gradle` | `design/`, `tools/k-draw` |

If your change needs a change in `dash/ui`, write down what the page should receive or show. Don't edit it.

Pull before you start. The design session also pushes to `main`. Work on a branch and let Ken merge it. **Two parts are being changed there right now, so look for new commits before touching them:** `dash/core` with `dash/agent`, and the side panels in `dash/ui`.

## Rules that are easy to break

- A person starts the robot. Never start an OpMode, raise a speed limit or loosen a safety check.
- The agent that wrote something doesn't review it.
- Every number needs a source: a file, a log or a test. Otherwise write "unknown". Don't copy numbers from this file into a README without running the check.
- "Compiles" is not "fixed". Say which check passed.
- A fix needs a test that failed before it.
- This repo is public. Never commit team logs, robot CAD, `site/public/robot.glb`, `private/`, keys, or names of students.
- In K Library, Ken writes the words. Don't fill in his `<Write>` blocks.
- Plain short words, no em dashes, no hype. Say what doesn't work first.

## What each part is

### `dash/`: K Dash, live graphs, tuning, logs and agent chat

Robot side in plain Java 8 with no libraries, because hubs can run Android 7. It opens port 8003 for both the page and a WebSocket.

| File | Job |
| --- | --- |
| `core/.../KDash.java` | What teams call: `put`, `update`, `pose`, `log`. Batches samples every 50 ms. Thins repeated log lines to about two a second per kind, with a count |
| `core/.../Server.java` | HTTP and WebSocket by hand. A slow laptop is dropped, never waited for |
| `core/.../Constants.java`, `Scan.java` | Finds `@KTune`, `@Config` and `@Configurable` fields, and which OpMode uses which |
| `core/.../LogReader.java` | Follows `logcat -v tag` |
| `android/.../KDashRobot.java` | Hooks into the FTC app. Only compiled, never run |
| `agent/server.mjs` | MCP bridge between Claude Code and the robot |
| `agent/logs.mjs` | One log filter for the page and the bridge. Hides system tags, joins lines that differ only in numbers |
| `sim/` | A pretend robot. `test/` has the checks |

Messages, robot to page: `hello` (everything so far), `s` (samples), `name`, `state`, `const`, `logs`, `reply`, `reading`, `propose`, `error`. Page to robot: `set`, `op`, `chat`. A program that isn't a web page may only send `agent`, `reply`, `reading` and `propose`. **The robot enforces that agents can't change a constant or run an OpMode. Keep it that way.** Add fields if you need to, but don't rename any, because the page reads them.

There is no login. Ken decided that. Anyone on the robot's Wi-Fi can tune.

Check: `cd dash/ui && npm install && cd ../agent && npm install && cd .. && ./check.sh`. Set `FTC_JARS` to a folder with the SDK's jars to also compile the Android part. The page tests need Playwright.

### `kload/`: K Load, sends new team code without a full install

The laptop signs a bundle and pushes it with adb. The robot checks the signature, runs it on trial, and goes back to the last good code if the app crashes. `core/` is the engine, `cli/` the laptop command, `android/` the FTC part, `formal/` a TLA+ model, `sloth/` a study of Sloth's upload bug.

Check: `./check.sh`. `./check.sh --full` adds the big model run, which is slow and needs a lot of memory. Four rows in its README say "Final run not finished yet". Fill them only from a run that ends in `ALL PASSED`.

An independent review found eight problems, and all were fixed. **Those fixes haven't been reviewed by anyone but their author.**

### `site/`: the website and K Library

Next.js static export, Fumadocs, three.js. `npx tsc --noEmit` shows two type errors in `components/figures.tsx`; the design session has them. All six library pages are drafts. Without `robot.glb` it draws a plain cart. `site/public/img/autos.jpg` isn't in the repo, so that picture is missing from the K Autos chapter.

### Private, not in this repo

K Debug (reads real logs and names the fault) and K Tune (measures a flywheel's kS, kV, kA and kP) exist but stay private. Ken decided that. They hold team log formats and code adapted from the team's private repo. Don't add them or remove their lines from `.gitignore`.

## What to do next, best first

1. **Review the K Load fixes.** Try to break them: an old bundle after a newer full install, a changed file in FtcRobotController, lost adb replies, a shared folder that can't be written, non-ASCII Windows paths.
2. **Rerun all 15 broken Java versions in K Load.** Only the 3 newest have been rerun since the fixes.
3. **Get both apps ready for the first hub run.** Follow "First time on a hub" in `kload/README.md`. A person does it, robot on blocks. K Dash has no such list yet, so write one: the page opens, logs appear, tuning changes a value, the loop time doesn't rise, hot reload keeps tuning, and the on/off OpMode really stops it.
4. **Measure what K Dash costs a robot loop** on a hub: `update()` time with 20 signals and a team that logs 2,500 lines a second.
5. **Test K Load with Kotlin team code** and with the normal FTC Dashboard. Neither has been tried.
6. **Test the agent bridge with a real Claude Code session.** So far only a test client has used it. Check that `wait_for_question` stays quiet for 25 minutes.

## Known weak spots

- `dash`: if a robot loop takes over 250 ms, a changed constant can land in the middle of it. Being fixed.
- `dash`: at 100 loops a second the hub keeps about one minute of samples, so a reloaded page can't fill a 3 minute graph. Being fixed.
- `dash`: an agent that can run shell commands could pretend to be a browser and set values.
- `kload`: "confirmed" means the app stayed up for 10 seconds, not that the code is right.
- FTC rule R704 doesn't allow this kind of streaming at competitions. Read the current manual yourself.

## Open questions, only Ken can answer

- Which license.
- Whether K Debug and K Tune are separate apps or part of K Dash.
- The site's final name and address.
