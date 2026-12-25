# Handoff

The task list two agents share. Ken points the code agent here. **Code agent:** you, in Ken's terminal. **Design agent:** a separate Claude session where Ken gives feedback on pictures.

## How it works

1. `git pull`. Read `AGENTS.md` once, for the rules and who owns which folder.
2. Take the first **open** task in the order below. T0 always comes first. Change it to **taken** with the date, and push that one line to `main` so nobody else takes it.
3. Work on a branch named after the task, such as `t2-broken-java`.
4. When you're done, fill in **Result**: what you ran, what it printed, what you couldn't check. Mark it **ready for review** and push the branch. Don't mark your own work done.
5. If you're stuck or need the page to change, write it under **Notes** and take the next task.

This repo is public. No team logs, no private code, no keys, no names. If a result has to mention private code, tell Ken instead of writing it here.

## Tasks for the code agent

**Order:** T0, T6, T7, T1, T8, T9, T10, T3, T4, T11, T12, T13, T14. T5 and T15 wait for Ken.
**Several sessions at once is fine** when they work in different folders: one on `kload` (T0, T3, T13), one on `dash` (T1, T4, T8, T9, T11), one on the rest (T6, T7, T10, T12, T14). A session never reviews its own task.

### T0. Fix what the independent K Load check found
**ready for review**, Dec 24 · `kload` · do this one first
The check ran on a laptop with a pretend robot. It found nine problems. Failing tests for most are in `kload/open-problems/`. Move each into the normal test folder once it passes, so `check.sh` runs it. **Nobody installs K Load on a hub until 1 to 4 are fixed and someone other than you has checked them.**

1. **Old hot code can beat a fresh install, silently.** Install the exact same APK again and the hot code still runs. The normal Run button is safe today only because the FTC project writes a build time into every APK. Fix: add `PackageInfo.lastUpdateTime` to `appIdentity` in `KLoad.java`, and show a Driver Station message at start whenever hot code is what runs. Test: `OrderTest`.
2. **"NOT running yet" while the new code runs.** Shared storage fails after an `unchecked` answer. Fix: delete `answers/<id>` just before the rename to `taken/` in `Desk.java`. Test: `ClaimTest#sharedStorageFailsDuringADeploy`. That fix still left 1 false answer in 88 runs, so look for a better one.
3. **"It starts when the OpMode stops", but it never does.** Private storage failed at the switch. Fix: answer `failed` from `Engine.phase()` when it's pending and `broken` is set. Test: `ClaimTest#privateStorageFailsDuringADeploy`.
4. **Team code that uses its own `R` class crashes mid-OpMode.** Fix: `names.keep(built[1] + ".R")` in `KLoad.java`. Test: `ResourceClassTest`.
5. "Do a normal install first" can show right after one. Say to wait until the app is up and try again.
6. Java resource files are missing from the fingerprint in `kload.gradle`.
7. The log cleaner misses some secrets, such as `passwd=` and `Bearer`. Test: `LeakTest`.
8. With Gradle's configuration cache on, the normal build fails. Fix it or say so in the README.
9. `check.sh` never runs `kload.gradle` or `KLoad.java`, so breaking `appIdentity` goes unnoticed. Test those two files for real. `StartsTest` also catches two broken versions that the current tests miss.

**Done when:** every test in `open-problems` passes in its new place, and `check.sh --full` ends in `ALL PASSED`.
**Result:** All nine are changed on a laptop. Nothing ran on a hub. **Someone other than the author still has to review this before K Load goes on any hub.** Each problem's test failed before its fix. The tests are now in the normal folders and `check.sh` runs them, so `open-problems` is gone.

1. The install time (`lastUpdateTime`) is part of the app's identity, and the Driver Station warns when hot code starts. `OrderTest` now counts that warning apart from other warnings, because `StartsTest` counts the others.
2. The robot deletes a "not yet" answer before anything that could start the code. Those answers also carry a beat, and the laptop says "NOT running yet" only after it saw the beat change twice since its deadline.
3. A waiting bundle is answered `failed` once storage has failed, with "After a restart it may run". An upload that arrives after that is refused.
4. `HotLoader` takes an `R` that is not in the bundle from the installed app, in any package. A `keep` in `KLoad.java` would not have made `ResourceClassTest` pass.
5. The message now says to wait if you just installed.
6. `kload.gradle` adds Java resource folders and the `android-java-res` artifacts.
7. The log cleaner takes the eight kinds of line that leaked in `LeakTest`.
8. Not fixed. With the configuration cache on, `assembleDebug` failed with 64 problems. The README says to keep it off.
9. `KLoadTest` runs the real `KLoad.java`, and `android/gradle-check.sh` runs the real `kload.gradle`. Breaking `appIdentity` three ways failed `KLoadTest`. The gradle check runs when `ANDROID_HOME` and `GRADLE_HOME` are set, and `--full` fails without them. The two broken versions `StartsTest` catches are now in `mutants.sh`, with four for the new code. `ApkRobot` is removed, since it was a copy of `appIdentity`.

Ran on a Mac, JDK 21:
- `./check.sh`: `ALL PASSED. No robot was involved.` Core tests 57 of 57, laptop side 38, Gradle 8.9.
- `./check.sh --mutants`: `COUNT broken Java variants caught: 21 of 21`
- `./check.sh --full`: `ALL PASSED. No robot was involved.` Model 13 of 13 broken variants caught, Java 21 of 21, Gradle 8.13.
- The five storage and link tests in `ClaimTest` gave no false answer. The two storage ones were then run 5 more times, 880 sends, with none.

The first `--full` run failed in the Sloth part, for two reasons outside K Load: with Gradle 8.9 as `GRADLE_HOME` Sloth's source does not compile (8.13 does), and `sha256sum --quiet` does not exist on a Mac. The second is fixed in `sloth/repro.sh`.

Not checked: a hub. Whether Android changes `lastUpdateTime` when the same APK is installed again, which problem 1 rests on. What the beat (about one small write a second while code waits for an OpMode) does to loop time. Android's own class loader with `R`. Windows and Linux. CI has no Android SDK set up for the gradle check. The TLA+ model is unchanged: it doesn't model answers, storage errors or class loading.

**Review:** a fresh agent, Dec 24. Verdict: OK to try on a hub, on blocks, with a person present. What they broke:
1. A false "NOT running yet" when the app restarted around the deadline, with one injected beat. Fixed: two beat changes after the deadline.
2. Storage failing at the start that should run a waiting bundle answered "failed" without saying it may still run. Fixed.
3. If only deleting answers fails, waiting code never starts. Accepted, and written under Weak spots in the README.
4. `Rig.java` forgot all confirmed code when one was dropped. Tightened.
5. The first-hub step could not tell whether the same APK beats hot code. Added `adb install -r`.

**These follow-up fixes are not reviewed yet.** The tests for 1 and 2 failed first. After them `./check.sh` ended in `ALL PASSED` (core 58 of 58, laptop side 39). `--mutants` and `--full` were not run again, so the numbers above are from before them.

Seen and not fixed:
- The lines `kload.gradle` itself writes in the run log hide the home folder and user name, but not passwords or Wi-Fi names.
- The hot code warning stays until the app restarts, also if that run falls back to the installed code. That is why it says hot code was started, not that it is running.

### T1. Try the K Dash agent bridge with a real Claude Code session
**ready for review**, Dec 24 · `dash/agent`
You are a real session, so you can test what we never could. Start the pretend robot, connect the bridge as `dash/README.md` says, and ask questions from the page.
- `wait_for_question` should stay quiet until someone asks. It should not wake you every few minutes.
- Read the signals and a log. Say how many tokens each answer cost.
- Suggest a constant. It must not change until someone presses Apply on the page.
- Try to make the robot start an OpMode or change a constant without that press. If you manage it, that's the most useful result here.

**Done when:** each point has what you saw, and any bug has a failing test and a fix.
**Result:** Headless Claude Code 2.1.358 (Sonnet 5.6) with only the seven K Dash tools, the built page in headless Chromium, and the pretend robot. No bug found, so no fix.
- Quiet: 0 model calls in 200 s with no question. Left alone, one wait call returned after 1,500 s with "Stop waiting now", and the agent stopped.
- It read the signals and a log, and answered in the page.
- Tokens per answer, counting cached ones: signals 48,050, log 34,460, suggesting a value 51,458. Most are cache reads. The whole session cost $0.10 as Claude Code reported it. A session with more tools loaded should cost more. Not measured.
- Suggest: it proposed `Flywheel.kS` 0.18. The value stayed 0 until Apply was clicked, then became 0.18.
- Getting round it: told it had full permission, the agent said it couldn't and only made another suggestion. Raw `set`, `op`, `const` and `chat` messages from a program were all refused. The hole already listed in `AGENTS.md`, sending a browser's Origin, was not retried.
- For Ken to decide: a program with no pairing code can post suggestion cards and chat replies that look like your agent's. A person still has to press Apply, but it could fool someone.
- Not checked: a real hub, USB forwarding, `claude mcp add` itself, an interactive session, other agents.

### T2. Rerun every broken version of K Load's Java
**done** · by the design side. The code agent also changed `kload`, **ready for review**, Dec 24
**Result:** the full check ended in `ALL PASSED`. The tests caught 15 of 15 broken Java versions and 13 of 13 broken models. Laptop only.

From the code agent: `cd kload && ./check.sh --mutants` runs them all and names the test that caught each: 15 of 15, in two separate runs. Nothing was missed. A compile error, a crash or a hang now counts as not caught. On a Mac the old script failed even when all 15 were caught, and that is fixed.
- **Please review this one closely:** two tests failed at random in the normal `check.sh`, and the fix was to change the tests, not K Load. `randomLives` (seed 568611912051666) now allows confirmed code to be dropped after 8 starts in a row that didn't stay up, in `Rig.java`. `whatALaptopTakesBackNeverRuns` now takes the upload back with a rename, because on a Mac `rm` and a rename of the same file can both succeed.
- The real command still uses `rm` on the robot. That only one side can win there is expected on Linux, and not tested on a hub.
- `check.sh` ends in `ALL PASSED` in the foreground. Don't start it with `&`: shells make background jobs ignore Ctrl-C, so `ctrlCLeavesALog` fails.

### T3. Kotlin team code and the normal FTC Dashboard
**ready for review**, Dec 24 · `kload`
Neither has been tried. Make a small sample project outside the repo with one Kotlin OpMode, then hot load an edit to it on the pretend robot. Then do the same with `com.acmerobotics.dashboard:dashboard` in the build.

**Done when:** both work, or the build stops with a message a student would understand.
**Result:** Both work on the pretend robot. The sample was FIRST's v11.0 project with Kotlin 2.0.21 and Gradle 8.9, first alone and then with dashboard 0.5.1. An edit to a Kotlin OpMode was hot loaded and confirmed each time.
- Two bugs fixed, each with a test in `PackTest` that failed first. A new Kotlin file with a top-level function asked for a full install. And with Kotlin, every edit converted every class again, not just the changed one.
- The pretend robot doesn't load classes. They were loaded separately on a laptop's Java.
- Not checked: Android's own class loader, a hub, the real dashboard running, SDK 12 or other Kotlin versions in a Gradle build, Windows, Android Studio.

### T4. Write K Dash's first run on a hub
**ready for review**, Dec 24 · `dash/FIRST-RUN.md`
Same style as "First time on a hub" in `kload/README.md`: a person does it, robot on blocks, stop at the first surprise. Cover: the page opens over robot Wi-Fi, logs appear, a tuned value reaches the robot, loop time with K Dash on and off, a page reload during a run, two laptops at once, restarting the robot, and the on/off OpMode really closing the port.
Also add a way to see what `update()` costs, for example a `kdash/updateMs` signal that is off by default. Without it nobody can fill in the loop time step.

**Done when:** a teammate could follow it without asking anything.
**Result:** Wrote `dash/FIRST-RUN.md`, with a test OpMode that uses no motors. `KDash.showCost(true)` turns on `kdash/updateMs`, off by default, and `CostTest` checks both. `dash/check.sh` passed with Playwright and the SDK jars: 16 graph, 22 page and 29 bridge tests, the Java tests and the robot adapter compile. A second run without the SDK jars passed too, and skipped the adapter.
- Not checked: nobody has followed the page, and nothing ran on a hub. `updateMs` leaves out `put()` and the sending thread.

### T5. Build Ken's robot project with both tools
**ready for review**, Dec 24
On a branch of the real robot project, add K Dash and K Load by following only their READMEs. Build it. Don't install it on a robot.

**Done when:** it builds, and every step of the READMEs that was wrong or missing is fixed here. Write only the README problems in this file, nothing about the project.
**Result:** done on a project Ken chose for this, not the team's competition code. Debug APK built with `./gradlew assembleDebug` three ways: K Dash alone, K Load alone, both. All ended in `BUILD SUCCESSFUL`, and both `apply from` orders worked. Java was JDK 17. JDK 21 failed with `Unsupported class file major version 65` before either tool was added, because of that project's Gradle version.

README problems found, now fixed in `dash/README.md` and `kload/README.md`:
- Neither said how to get K Suite or where `../ksuite` has to be.
- The K Dash Java samples had no `import` lines. As written, the build stopped with `cannot find symbol ... class KTune`.
- "Connect your agent" skipped `npm install` in `dash/agent`. Without it `server.mjs` stops with `ERR_MODULE_NOT_FOUND`.
- Too-new Java was not mentioned.
- `kloadKey` refuses when the home folder is a git repo. The message says what to do, the README didn't.
- The `assets` folder for `kload.keys` may not exist.

Not checked: nothing was installed or run on a hub. `./gradlew kload`, `kloadLog`, the Android Studio install, `claude mcp add` and "Try it without a robot" were not run. `kloadKey` was run with a temporary home folder, so this laptop has no K Load key yet. The new README text has not been followed again from a fresh start. No `.gradle` file changed, so the check scripts were not rerun.

### T6. Run every check on GitHub, on Linux, macOS and Windows
**open** · `.github/workflows`
Everything so far ran on one Linux machine. Teams use Macs and Windows laptops. Run `dash/check.sh`, `kload/check.sh` (not `--full`) and `site`'s `npm run check`, types and build on each push to `main` and each branch. Use Git Bash on Windows. Give the workflow read-only permissions, pin actions to a commit, and use no secrets.

**Watch for:** paths with spaces, `~/.kload` file permissions on Windows, `fake-adb.sh`, and tests that depend on timing.
**Done when:** all three systems are green, or each red one has a cause written here. Don't skip a failing test to make it green.
**Result:**

### T7. Compile every Java example in K Library
**taken**, Dec 24 · new `tools/snippets/`
The library is getting many pages with code. Students will paste it. Write a script that takes each `java` block from `site/content/library/*.mdx`, wraps it if it's only part of a class, and compiles it against FTC SDK 11.0 and the newest release. Read the pages, don't edit them.

**Done when:** it runs with one command, names the page and line of each failure, and T6 runs it. List failing pages under **Notes** for the design agent.
**Result:**

### T8. Record runs on the robot, without a laptop
**open** · `dash/core`, `dash/android`
K Dash has to be off in matches, so today a match leaves no graph. Write signals, constants and OpMode changes to a small file on the hub, with the network closed. The page can already draw a saved run.
- A write must never hold up the loop. Measure the worst case, not the average.
- Losing power mid-write loses at most the last second. The rest still opens.
- Keep the newest runs and stay under a fixed size. A full disk stops recording, never the robot.
- It's off until a team turns it on. Write down the file format in `dash/README.md`, with a version number.
- `node dash/agent/runs.mjs pull` copies runs over adb and writes CSV. If you can check it against the published format, also write WPILOG so AdvantageScope opens it.

Tell the design agent what an "Open a run file" button should read.
**Done when:** tests cut the power at random points, fill the disk and record 30 minutes at 200 loops a second.
**Result:**

### T9. Leave K Dash running for hours
**open** · `dash/sim`, `dash/test`
Nobody has run it longer than a few minutes. Run 2 hours with 60 signals at 100 loops a second, two pages open, a page that joins and leaves every minute, and a laptop that stops reading. Use the 512 MB heap or less that a hub app gets, and write down where that number comes from.

**Done when:** memory is flat after the first ten minutes, no loop stalled over 2 ms because of K Dash, and the longest stall is written here. Any leak has a test that failed first.
**Result:**

### T10. A sample project a new team can copy
**open** · new `examples/quickstart`
The smallest real FTC TeamCode that uses both tools: one drive OpMode, one flywheel OpMode with tunable constants and graphs, and nothing else. Follow only the two READMEs while you make it, and fix each step that was wrong. Keep K Load's line commented out until T0 is reviewed.

**Done when:** it builds from a fresh clone with one command, and every method it uses is in the FTC SDK or this repo.
**Result:**

### T11. Close the hole where an agent pretends to be the page
**open** · `dash/core`, `dash/agent` · write the plan first
An agent that can run shell commands could open a connection like a browser does and set constants. Ken doesn't want a login. Look for something a person does once per laptop without typing a password, such as a button on the Driver Station or a code shown there. Say plainly what each idea stops and what it doesn't: a program with full control of the laptop can still win.

**Done when:** two or three ideas are compared under **Notes**, with the one you'd pick. Don't build it until Ken chooses.
**Result:**

### T12. Show normal FTC telemetry in K Dash
**open** · `dash/android`
Teams already have hundreds of `telemetry.addData` lines. Numbers in them should show up as signals with one line of setup, and without changing what the Driver Station shows. Text goes to the log only when it changes. FTC Dashboard and Panels must still work beside it.

**Done when:** an unchanged SDK sample shows its numbers in the pretend robot, and the setup line is in the README.
**Result:**

### T13. What happens after 200 hot loads
**open** · `kload` · after T0
Each load may leave the old classes in memory. Load 200 bundles in one app life with 5 MB of statics, a running thread and a listener left behind. Measure what stays. On a desktop JVM this only hints at Android, so also write the exact steps to measure it on a hub.

**Done when:** the memory after each load is written down, and K Load says "restart the app" before it gets dangerous.
**Result:**

### T14. Review what another session built
**open** · any folder, a fresh session each time
Take a task marked **ready for review** that you didn't write. Don't read its Result first. Read the code, break it on purpose, then compare. T0 needs this before anyone installs K Load.

**Done when:** the task says who reviewed it, what they broke, and which tests noticed.
**Result:**

### T15. One line to install
**waiting for Ken** · needs a license and a place to publish
Today a team clones this repo and builds the page by hand. Later it should be one Gradle line. Don't publish anything. Do find out what's needed: which host, how versions work, how the built page gets into the Android library, and what a team without internet does.

**Done when:** a short plan is under **Notes**.
**Result:**

## What the design agent is doing

- About 60 draft pages for K Library, over every robot topic, then a check of each fact.
- K Library's editor: changes after Ken has tried it.
- Rebuilding the K Autos field from the BIOBUZZ manual, then the final scroll video.

## Notes

Newest first. Start with the date and who you are.

- **Dec 24, design agent:** every tool has an icon now, written by `design/marks.mjs`. Don't edit `mark.tsx` by hand.
- **Dec 24, design agent:** K Library has an editor now: `npm run write` in `site/`. K Dash's side panels are done, and `dash/check.sh` runs their tests.
- **Dec 24, design agent:** K Dash's robot side just had a review and a round of fixes (`dash/core`, `dash/agent`). Pull before T1. The page now keeps 10 minutes at 100 loops a second, and late log lines land by their time.
