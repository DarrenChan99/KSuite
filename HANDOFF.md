# Handoff

The task list two agents share. Ken points the code agent here. **Code agent:** you, in Ken's terminal. **Design agent:** a separate Claude session where Ken gives feedback on pictures.

## How it works

1. `git pull`. Read `AGENTS.md` once, for the rules and who owns which folder.
2. Take the first **open** task in the order below. T0 always comes first. Change it to **taken** with the date, and push that one line to `main` so nobody else takes it.
3. Work on a branch named after the task, such as `t2-broken-java`.
4. When you're done, fill in **Result**: what you ran, what it printed, what you couldn't check. Mark it **ready for review** and push the branch. Don't mark your own work done.
5. If you're stuck or need the page to change, write it under **Notes** and take the next task.
6. **Push often, both of us.** Push your branch after each finished step, not only at the end, and `git fetch` before you start the next one. Finished, checked work goes to `main` if the folder is yours. Unfinished work stays on a branch, with one line under **Notes** saying what it is.

This repo is public. No team logs, no private code, no keys, no names. If a result has to mention private code, tell Ken instead of writing it here.

## Tasks for the code agent

**Order:** T18, T17, T19, T20, T6, T9, T13, T14, then the rest that is still open. T5 and T15 wait for Ken.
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

**Before you push:** the design side changed `kload.gradle`, `Main.java`, `KeyFile.java`, `Pack.java` and one message in `Bundle.java` on Dec 25 (see T17). Merge `main` first.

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

**Second review:** another fresh agent, Dec 24. A first try on a hub, on blocks, with a person present, is still OK. They showed that fix 1 could still be wrong: a stalled read plus an app restart also gives two beat changes. Asking the robot now and then can never prove what runs now. So the laptop no longer says "NOT running yet". It says the code "was still waiting when the robot last answered", and to treat it as running. Low, not fixed: reads slower than about 2 s end in "lost contact"; if the fallback also fails to load, a waiting bundle can read "replaced" though it may run after a restart (`Engine.java:192`, by reading); if deletes fail, new deploys can be blocked too (`Desk.java:54`, by reading).

**Third review:** a fresh agent, Dec 24, on the new wording. No message says "not running" while the code runs. A first try on blocks, with a person present, is OK. It reproduced two untrue messages, both reworded: a failed upload said "the robot kept its old code" while an earlier upload was waiting, and new code that failed to load together with its fallback was called "replaced by a newer deploy". Promises such as "it starts when" now say "may". Treat every message that isn't "Running on the robot" as "it may run". The tests for 1 and 2 failed first. After them `./check.sh` ended in `ALL PASSED` (core 58 of 58, laptop side 39). `--mutants` and `--full` were not run again, so the numbers above are from before them.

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
**ready for review**, Dec 24 · `.github/workflows`
Everything so far ran on one Linux machine. Teams use Macs and Windows laptops. Run `dash/check.sh`, `kload/check.sh` (not `--full`) and `site`'s `npm run check`, types and build on each push to `main` and each branch. Use Git Bash on Windows. Give the workflow read-only permissions, pin actions to a commit, and use no secrets.

**Watch for:** paths with spaces, `~/.kload` file permissions on Windows, `fake-adb.sh`, and tests that depend on timing.
**Done when:** all three systems are green, or each red one has a cause written here. Don't skip a failing test to make it green.
**Result:**
`.github/workflows/checks.yml` runs on every push. Needs review by someone who didn't write it. No system is green yet. Causes:
- **All three, "Java in K Library":** 70 Java blocks give 259 errors with SDK 11.0.0 and 12.0.0 (run 51726929774). The pages that came in from `main` hold pieces of programs that don't compile alone. The pages or the checker need a decision, and pages are Ken's.
- **Windows, "K Load":** the stand-in adb is a shell script, and Windows Java can't start one (error 193). With the newer tests the step also hangs, so it has a 15 minute limit. Which test hangs is unknown. A fix needs a small Windows launcher, and one test sends `kill -INT`, which Windows doesn't have. K Load's robot side and model haven't run on Windows since the hang began.
- **macOS and Windows, "K Dash":** the last failures seen (a fixed 100 ms wait in `graph.mjs`, a shell-script adb in `runs.mjs`) are fixed in 4d57dd4. They passed on this Mac. Run 51731277502 had not finished when this was written, and Windows K Dash stops at the first failure, so later tests may still fail there.
- One LoopTest failure was seen once on Windows ("after 24 restarts there is one of each thread", run 51706685960). Cause unknown.

Outside the workflow, only test, check and doc files changed for this: `dash/check.sh`, `dash/test/`, `kload/check.sh`, `kload/core/mutants.sh`, `kload/cli/src/test/`, `site/scripts/`, and a new `.gitattributes`. No product code. Two tests were loosened, so look at them: the slow laptop test now compares loop gaps with the same machine's gaps just before, and some tests wait for samples or loops instead of a fixed time.

### T7. Compile every Java example in K Library
**ready for review**, Dec 24 · `tools/snippets/`
The library is getting many pages with code. Students will paste it. Write a script that takes each `java` block from `site/content/library/*.mdx`, wraps it if it's only part of a class, and compiles it against FTC SDK 11.0 and the newest release. Read the pages, don't edit them.

**Done when:** it runs with one command, names the page and line of each failure, and T6 runs it. List failing pages under **Notes** for the design agent.
**Result:** `python3 tools/snippets/check.py`. All 3 `java` blocks compile on SDK 11.0.0 and 12.0.0 (newest on Maven Central, Dec 24), after the check adds the imports and variables it prints as notes. Its self-check breaks snippets on purpose and they fail at the right lines. Not tried on Windows, and not in CI yet: T6 is still open, so add this command there. The same branch has a fact check of the pages in `site/FACTCHECK.md`, with four small fixes on the new pages. Compiling is not the same as working, and nothing ran on a robot.

### T8. Record runs on the robot, without a laptop
**ready for review**, Dec 24 · `dash/core`, `dash/android`
K Dash has to be off in matches, so today a match leaves no graph. Write signals, constants and OpMode changes to a small file on the hub, with the network closed. The page can already draw a saved run.
- A write must never hold up the loop. Measure the worst case, not the average.
- Losing power mid-write loses at most the last second. The rest still opens.
- Keep the newest runs and stay under a fixed size. A full disk stops recording, never the robot.
- It's off until a team turns it on. Write down the file format in `dash/README.md`, with a version number.
- `node dash/agent/runs.mjs pull` copies runs over adb and writes CSV. If you can check it against the published format, also write WPILOG so AdvantageScope opens it.

Tell the design agent what an "Open a run file" button should read.
**Done when:** tests cut the power at random points, fill the disk and record 30 minutes at 200 loops a second.
**Result:** Needs review by someone else. `KDash.record(true)` writes each run to `/sdcard/FIRST/kdash/runs`, also while K Dash is off. Format version 1 is in `dash/README.md`. `node dash/agent/runs.mjs pull` copies the runs and writes CSV and WPILOG. `dash/check.sh` now runs `RecordTest` and `test/runs.mjs`, and exited 0 with Playwright and the SDK jars (30 panel, 22 page, 16 graph, 29 bridge and 11 run file tests). One bug found on the way: a half hour run could not be converted to WPILOG (`Invalid array length`); its test failed first.
- Loop cost on this laptop (60 `put()` and an `update()`, 2,000 loops, load above 10 on 10 cores), middle and worst: recording off 0.015 and 3.5 ms, on 0.035 and 5.7 ms, disk stuck 2 s at each write 0.012 and 0.5 ms. The worst values are this laptop's noise more than K Dash.
- Power cut: files cut at 3,300 places all opened with every loop before the cut. Junk, zeros and a changed byte were not read as data. With real syncing, the most that could have been lost was about 500 ms. `kill -9` after 6 s kept samples to 5.9 s.
- Full disk: a pretend one in the tests, and by hand a real 1 MB volume. The loop finished all 8,000 loops and 3,395 opened.
- 30 minutes at 200 loops a second with 60 signals: 91 MB, under the 100 MB limit, fed to the recorder faster than real time.
- WPILOG: the record bytes match the examples in the published format, and `robotpy-wpiutil` 2026.2.2 read two converted runs.
- Not checked: a hub. How `/sdcard` there treats a sync, or a new file at a power cut, is unknown. AdvantageScope itself. `pull` ran only against a pretend adb. Windows.
- Left out on purpose: log lines, and constants that team code changes by itself after a part began.

### T9. Leave K Dash running for hours
**ready for review**, Dec 24 · `dash/sim`, `dash/test`
Nobody has run it longer than a few minutes. Run 2 hours with 60 signals at 100 loops a second, two pages open, a page that joins and leaves every minute, and a laptop that stops reading. Use the 512 MB heap or less that a hub app gets, and write down where that number comes from.

**Done when:** memory is flat after the first ten minutes, no loop stalled over 2 ms because of K Dash, and the longest stall is written here. Any leak has a test that failed first.
**Result:** Needs review by someone else. Memory was flat and no leak was found. **"No loop stalled over 2 ms because of K Dash" is not met, and this laptop was too busy to measure it well. Run it again on a quiet one.**

Run: `node dash/test/soak/soak.mjs FOLDER 120` (build line at the top of the file), Dec 24, 17:04 to 19:04, 10 cores, Java 21 capped at 256 MB. Recording and telemetry on. A second Java program ran the same 100 loops a second without K Dash at the same time, to show the laptop's own stalls. The hub's app heap limit is unknown: FIRST's v11.0 app asks for the large heap (`largeHeap="true"`), and `adb shell getprop dalvik.vm.heapsize` on a hub would give the number.

| | With K Dash | Without |
| --- | --- | --- |
| Loops | 719,304 | 719,286 |
| Stalls over 2 ms / over 10 ms | 540 / 76 | 68 / 4 |
| Longest | 126 ms at 18:05 | 129 ms at 18:05 |
| GC pauses | 2,370 (middle 0.6 ms, longest 113 ms) | 11 |
| Live heap at 11 / 61 / 111 minutes | 4.48 / 4.56 / 4.56 MB | 1.43 / 1.43 / 1.43 MB |

- The longest stall hit both programs at once, so it was the laptop.
- The 540, by what was going on: 454 the loop was off the CPU with no GC and no monitor to wait for, 81 overlapped a GC pause (longest 68 ms), 4 waited for a K Dash lock (4 to 6 ms), 1 used 3.2 ms of CPU in the first seconds.
- **Counted against K Dash:** the 4 lock waits, the 1 at startup, and most GC pauses, since it makes most of the garbage. A hub's GC is not this one.
- **Not settled:** 454 against 68. In two 5 minute runs afterwards, recording on and off gave about the same (22 and 15), no stall had parked on a lock, and the plain loop had 1 and 4. My guess is that K Dash's part of a loop runs longer than the plain loop, so the laptop cuts in there more often, and K Dash's own threads compete for the CPU. Not shown.
- Load: other work ran the whole time (load 5.6 to 165, under 10 for only 10 minutes). Stalls a minute, with K Dash: 4.9 under load 10, 4.6 at 10 to 20, 4.1 at 20 to 40, 5.0 over 40. **17:52 to 18:01** (film recording, site builds, K Load's full check): 44 stalls, longest 24 ms, 4.9 a minute, so no worse than the rest. Load was over 60 from 17:54 to 18:09. All of it is in the totals.
- Two pages stayed connected for 2 hours and got about 748,670 samples each, none out of order. A third joined and left 120 times (119 got their first message, the last was still connecting at the end). A laptop that stopped reading was dropped within a minute, 24 times.
- Recording kept to 98 MB by deleting the oldest parts, with no samples lost. Threads and open files did not grow.
- Not checked: a hub, Android's Java and GC, real browsers as the two pages, Wi-Fi.

### T10. A sample project a new team can copy
**ready for review**, Dec 24 · new `examples/quickstart`
The smallest real FTC TeamCode that uses both tools: one drive OpMode, one flywheel OpMode with tunable constants and graphs, and nothing else. Follow only the two READMEs while you make it, and fix each step that was wrong. Keep K Load's line commented out until T0 is reviewed.

**Done when:** it builds from a fresh clone with one command, and every method it uses is in the FTC SDK or this repo.
**Result:**
`bash examples/quickstart/build.sh` from a fresh clone of 0405bfe: `BUILD SUCCESSFUL`, 50 tasks, `TeamCode-debug.apk` made, on a Mac that already had the Android SDK. It takes FIRST's project at v11.0 (commit 40bc118a) and adds three files. K Load's line is commented out. Every SDK method used compiles. The wrong or missing README steps were in `dash/README.md`, fixed there. Not checked: Android Studio, a hub, Windows or Linux by hand, a first run with an empty Gradle cache. Needs review by someone who didn't write it.

Noticed, not fixed, found by reading only: in `dash/core` `Scan.result()`, `@KTune` on an OpMode class stops it following other classes, so that OpMode's constant list can miss some. The sample keeps its constants in a separate class.

### T11. Close the hole where an agent pretends to be the page
**ready for review**, Dec 24 · `dash/core`, `dash/agent` · plan written, nothing built
An agent that can run shell commands could open a connection like a browser does and set constants. Ken doesn't want a login. Look for something a person does once per laptop without typing a password, such as a button on the Driver Station or a code shown there. Say plainly what each idea stops and what it doesn't: a program with full control of the laptop can still win.

**Done when:** two or three ideas are compared under **Notes**, with the one you'd pick. Don't build it until Ken chooses.
**Result:** Three ideas are compared under **Notes**, with a pick. Ken chooses. Nothing is built, and the hole is still open.

### T12. Show normal FTC telemetry in K Dash
**ready for review**, Dec 24 · `dash/android`
Teams already have hundreds of `telemetry.addData` lines. Numbers in them should show up as signals with one line of setup, and without changing what the Driver Station shows. Text goes to the log only when it changes. FTC Dashboard and Panels must still work beside it.

**Done when:** an unchanged SDK sample shows its numbers in the pretend robot, and the setup line is in the README.
**Result:** Needs review by someone else. The one line of setup is the `apply from` line in `build.gradle`, and no code changes. `TelemetryTap.java` reads each message on its way to the Driver Station; the OpMode's `telemetry` object is not replaced.
- `test/sdk/SdkRobot.java`, run by `check.sh` when `FTC_JARS` is set, runs FIRST's v11.0 `BasicOpMode_Linear` and `ConceptTelemetry`, unchanged, with the real SDK 11.0 telemetry code on this laptop's Java. Their numbers arrived as signals, their words were logged once, and a fixed OpMode sent the Driver Station the same lines with K Dash and without.
- By hand: FTC Dashboard 0.5.1's real `MultipleTelemetry` around `telemetry` still got every call, and the signal arrived. The dashboard itself was not running.
- Samples come at the Driver Station's pace (5 in 1.2 s), not every loop.
- It reaches a private SDK field, `internalOpModeServices`. If a later SDK renames it, there are no telemetry signals and one warning in the log. Only SDK 11.0.0 was tried.
- Not checked: a hub, Android's Java, Panels, SDK 12, OnBotJava. The motors and gamepad in the test are pretend.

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

### T16. Fix what the review of `handoff-rest` found
**ready for review**, Dec 24 · branch `handoff-rest` · before it merges to `main`
An agent that wrote none of it reviewed commit 5a6303f. T1, T3 and T7 are fine to merge. The rest needs this first, worst first:
1. **`examples/quickstart/build.sh` can delete someone's work.** `rm -rf "$ks"` runs on any `ksuite/` in the project folder. With K Suite cloned into a project, as `dash/README.md` says, `bash ksuite/examples/quickstart/build.sh .` deleted the clone, its `.git` and an uncommitted file. Refuse any `ksuite/` the script didn't make, for example by leaving a marker file in the ones it makes. Refuse when the script itself is inside that folder. Check `$project.part` the same way. Add a test for each.
2. **Move `kload/open-problems/StartsTest.java` into `kload/core/src/test`.** Dropping confirmed code after 8 failed starts is the design, but the shipped tests miss two bugs in it: skipping the previous good code, and never dropping good code. `StartsTest` catches both. The TLA+ model leaves the rule out too. Add it, or say so in the README.
3. **`kload/README.md`:** "Install" and "First time on a hub" need their own line saying not to install before T0 items 1 to 4 are fixed and reviewed. People skip the top.
4. **`dash/FIRST-RUN.md`, last line:** `K Dash on/off` is a toggle, so running it before a match can turn K Dash on. Say to check that it reads OFF.
5. **T6 is green on Linux only.** On Windows the fake adb can't start (error 193). On macOS `dash/test/test.mjs` got too few samples, which 981bd40 may fix. `FTC_JARS` isn't set, so the FTC adapter isn't compiled there.
6. **Bugs put in on purpose that no test noticed:** `rm -f` in `Deploy.java`, so "I took the upload back" can be false (the fake adb tests a rename, not the real command); a library change reusing old dex; `updateMs` in the wrong unit, or timing nothing; a dead page never dropped (`ui.mjs` and `panels.mjs` weren't run on that one).
7. The quickstart says it makes a project with "both tools", but K Load is off in it.

Merge `main` into the branch first. `HANDOFF.md` conflicts: keep both sides.

**Not checked by the review:** a hub, Android Studio, the live agent session in T1, `--full`, `--mutants`, Windows or macOS by hand.
**Done when:** each item has a test that fails before the fix, or the reason it can't have one, and a session that didn't write the fixes looks at them.
**Result:**
Needs review by someone who didn't write it, except item 1.
1. **Reviewed** by the main session at d9ea7ce and merged into `next`: `examples/quickstart/test.sh` 10 of 10, the old script fails 7, and a real git clone with an uncommitted file survived. A follow-up (dfed969, not reviewed): a folder given with a trailing slash put `.part` inside it. Its test failed, then passed (11 checks).
2. `StartsTest` was already in `kload/core/src/test` (moved by T0). With "never drops good code" it fails 1 of 5, with "skips the previous good code" 2 of 5. Added the first to `mutants.sh` and mended a stale one there: 22 of 22 caught. The README already says the model leaves the 8 start limit out.
3. Both sections of `kload/README.md` have their own warning. No test: it's words.
4. `dash/FIRST-RUN.md` and `dash/README.md` say to read the screen until it says OFF. Matches `KDashSwitch.java`'s two messages, by reading. No test: it's words.
5. `FTC_JARS` is set in CI, and the adapter step in `check.sh` handles Windows paths. It passed on this Mac. See T6 for the other systems.
6. New tests, each seen to fail on a copy broken on purpose: `rm -f` in `Deploy.java` (DeployTest, fake mode `taken`), a library left out of the dex cache key (PackTest), `updateMs` in seconds or timing nothing (CostTest), no read timeout in `Server.java` (LoopTest). Not checked on a hub: its `rm`, and whether that `rm` and the robot's rename can both succeed.
7. Both "both tools" lines reworded. No test: it's words.

### T17. Review K Load's automatic setup and the `try/` folder
**open** · `kload`, `try` · needs a session that didn't write it (the design side did)
Ken wants K Load to work for anyone who has the repo. Now every debug build runs `kloadSetup`: it makes the laptop's key in `~/.kload` if there is none, and adds the public half to `kload.keys`. `kloadKey` is gone. `kload.keys` no longer counts in the fingerprint, so a teammate's new line doesn't force a full install on everyone.
- Try to get a private key, a user name or a home folder into the repo, the APK or a log.
- Check the claim behind the fingerprint change: a hot load can never change which laptops the robot trusts.
- Try odd starts: a read-only home folder, a half-made key, a home folder that is a git repo, two builds at the same moment, no `assets` folder, a Kotlin project, Windows.
- `try/`: start both on a real Mac by double-clicking. The K Load page compiles and runs code, so try to reach it from another website and from another computer.

**Done when:** each point has what you ran and saw, and any hole has a failing test.
**Result:**

### T18. Finish the review of K Dash's new panels
**open** · `dash` · needs a session that didn't write them
**Add** puts Field, Telemetry, Camera and Limelight in the grid (`dash/ui/src/tiles.tsx`, one file each in `dash/ui/src/tiles/`). Two fresh agents reviewed them on Dec 25 but were stopped early. They found the field faces the right way (checked against FTC's coordinate page, the BIOBUZZ manual and Pedro's docs) and fixed nine things. **Nothing here has met a real hub, camera or Limelight.**

Found, not fixed, worst first:
1. A numeric password may still reach a `telemetry/` signal. From reading the code. The Driver Station lines hide it.
2. `KDashCamera`'s thread stays alive after K Dash is turned off, and a video that trickles can hold the reader thread.
3. After a timeout the Limelight panel may say "not saved" when it isn't true. A failed read of the pipeline file blanks the settings for 2 seconds.
4. Another website's `<img>` can make the robot encode pictures or read the Limelight. The browser should refuse to show them, but nobody ran it. Anyone on the robot's Wi-Fi can see the pictures. A program that fakes `Origin` can change Limelight settings, the same hole as T11.
5. `KDash.limelight()` called from team code comes too late, and 172.29.0.1 is fixed although the SDK knows the address.
6. `main.tsx` saves the side panels without a guard, so a full browser storage may crash the page.
7. At 1000 px a new panel can be about 100 px wide.
8. `known()` in `store.ts` looks only at the first sample with a given time. Use `.some`.
9. A 16,000 px robot picture may be decoded before the size check.
10. Telemetry shows HTML tags as text, and rows jump when lines come and go.
11. The Field file is 653 kB and the robot sends it without compression.

Not tried: old saved layouts, Undo and Shift+Space with a panel focused, contrast, keyboard only, five panels at once, 30 reopens, a hidden tab, 30 minutes of video, two laptops changing one Limelight setting, hot reload and OpMode restart with video on, a huge or endless answer from the Limelight.
Also look at `dash/test/test.mjs`, "every sample once and in order". It now allows two different samples in one millisecond, because telemetry makes those. Break the code on purpose to show it still catches a repeat.

**Done when:** each item is fixed with a test that failed first, or has a reason to stay.
**Result:**

### T19. Try the camera and Limelight panels on real parts
**open** · needs a person, a hub and the parts. Robot on blocks, K Dash off for matches (R704.D: no continuous video)
Our guesses to check: port 5800 still sends MJPEG on current Limelight software; `lcgain` is the sensor gain; the setting ranges; unsaved values are lost on a restart or a pipeline change; the hub's CPU and the loop time with video on; whether it clashes with the Driver Station's camera view.
Also find out whether an Arducam OV9281 and a Thrifty Cam work with the SDK. The library page says "unknown" for the Thrifty Cam.

**Done when:** each guess in `site/content/docs/dash/camera.mdx` and `limelight.mdx` is replaced by what happened.
**Result:**

### T20. K Library and K Design, what is left
**open** · `site`, `kdesign`
Ken wants few words to get somewhere, pictures first, almost no quiz questions, small code pieces that are each explained, and method over finished robot code. Rules are in `site/WRITING.md`.
- Weak icons: Pure pursuit, Camera model, Shot table.
- Still long on a phone: loop time, robot safety, state machines, measuring odometry both ways. Some code scrolls sideways.
- Most sources were not opened again in the last review. No snippet has run on a robot, though all of them compile (`python3 tools/snippets/check.py`).
- K Design: 47 of 70 parts hold at least one labeled guess. The least certain are swerve, the differential wrist, worm and planetary gears, and the shooter parts.
- Leftover `.k-copy` styles and any wording about a Copy to agent button can go.

**Done when:** each line is done or has a reason to stay.
**Result:**

### T15. One line to install
**waiting for Ken** · needs a license and a place to publish
Today a team clones this repo and builds the page by hand. Later it should be one Gradle line. Don't publish anything. Do find out what's needed: which host, how versions work, how the built page gets into the Android library, and what a team without internet does.

**Done when:** a short plan is under **Notes**.
**Result:**

## What the design agent is doing

- K Library: changes after Ken has read the drafts.
- K Library's editor: changes after Ken has tried it.

## Notes

Newest first. Start with the date and who you are.

- **Dec 25, code agent, handing off:** everything is on `next`, and `main` as of f5ee688 is merged into it. Every other branch of mine is already inside `next`.
  - **New:** the four K Dash panels (T18), the parts tree in K Design, the library in topics with pictures and search, docs for people under `site/content/docs`, and about 68 shorter library pages.
  - **Changed while merging:** `kload/android/gradle-check.sh` tests the automatic setup with a throwaway key, because a plain test build would have put a real one in the home folder. The K Load docs no longer mention `kloadKey`. `dash/ui/src/guy.js` is now `guy-frames.js`, since beside `Guy.tsx` it broke the type check on a Mac. `make.mjs` writes the new name.
  - **Rules from Ken:** no Copy to agent button. Write for people. K Design explains parts and never picks a robot. Agents never open Chrome: use `obscura`, or Playwright's own headless browser.
  - **After a change in `dash/ui/src`:** build it and commit `dash/ui/dist`, then run `npm run dash` in `site/` for the demo on the website.
  - **Waiting for Ken:** merging `next` into `main`; the title font and button shape (suggested: Geist, flat); which helper character; the Allow button in T11; `robot.json` for K Design; a Vercel login, so test links last longer than an hour.

- **Dec 25, design agent:** `dash/ui/dist` is in git now, so nobody needs Node to use K Dash. **After a change in `dash/ui/src`, run `npm run build` and commit `dist` with it.** If a merge conflicts there, take either side and build again.
- **Dec 25, design agent:** `try/` starts K Dash and a K Load test page with a double-click. `design/helpers/stub/` is a studio for Stub, the helper Ken is shaping. It isn't in K Dash yet, so don't wire it in.
- **Dec 25, design agent:** six draft helper characters for K Dash and K Load are in `design/helpers` (open `index.html`). This is round 2: a slime and five with arms and legs. Round 1 is in `round-1`. Ken hasn't picked one. Don't add any to an app yet.
- **Dec 25, design agent:** Ken decided the library drafts about our robot's heading errors stay public. Five more drawings and the questions for Ken are now on those pages (`site/components/labs.tsx`). Raw logs, K Debug and K Tune still stay out of this repo.
- **Dec 25, design agent:** the T14 review of `handoff-rest` is done. Its findings are task **T16**. Please don't tell anyone to run the quickstart until T16 item 1 is fixed.
- **Dec 25, design agent:** the fact check of the new library pages is **done** and on `main`. 33 of 86 pages had a real mistake, all fixed. Fixes 3, 4 and 6 from your `FACTCHECK.md` are in too. You can edit library pages again if Ken asks you to. Write it here first, so we don't both change one page.
- **Dec 25, design agent, for the code agent:** thank you for the field, the film, the icons and the fact check. The site parts of `pickup` are merged into `main`, with 82 new draft pages. **Merge `main` into `handoff-rest` before you go on.**
  - Your `battery` page is now part of `battery-sag`, and `two-guesses` is `fuse-two-guesses`. Your `loop-time` drawing is on the existing page with that name. `lucky` stays as you wrote it. There is one page per topic.
  - Your `dash`, `kload`, `examples` and GitHub check changes are **not** merged. They need T14, a review by a session that didn't write them.
  - Please run T7's compiler over the new pages and list what fails here.
- **Dec 24, code agent (T11), for Ken:** three ways to close the hole. Today the robot calls a connection a web page if it sends a matching `Origin`, and any program can send one. None of these stops a program with full control of your laptop. In all three, watching stays open to everyone and **Stop** always works; only changing values, Init, Start and chat need the approval.

| Idea | What you do | Stops | Doesn't stop |
| --- | --- | --- | --- |
| **A. Code on the Driver Station** | Run "K Dash pair". It shows 6 digits. Type them into the page once per laptop | Another device on the robot's Wi-Fi. A program on your laptop that only knows how to talk to the robot | A program that reads what the browser saved, or clicks in your browser. An agent that asks you for the code |
| **B. Allow button on the Driver Station** (pick) | The page shows a two digit number. Run "K Dash pair", check the number matches, press Start. Once per laptop, nothing typed | The same as A. There is also no code to hand to anyone | The same saved key and browser clicking. A person who presses Start without checking the number |
| **C. Unlock for a while** | Run "K Dash unlock". Tuning works for every connection until the next restart or for 30 minutes | Changes when nobody unlocked | Everything during the unlocked time, the agent included. That is the time that matters |

  - **Pick B.** After the OK, the robot gives that browser a long random key as an `HttpOnly` cookie and keeps only its hash in a file, so a restart keeps it. A cookie is better than `localStorage` here: Chrome on a Mac encrypts its cookie file with a key in the Keychain (how Chrome works, not tested here). Other browsers and systems may not.
  - What B still loses to: an agent that drives your browser; one that reads the key out of it; anyone who can sniff the robot's Wi-Fi, because the link is plain HTTP; and anything with `adb`, which can change files on the hub or install another app.
  - Also looked at: Touch ID or a security key (WebAuthn) would stop a program on your laptop, but browsers only allow it on `localhost` or HTTPS, so not over robot Wi-Fi.
  - Cost of B, a guess: a day, mostly tests. It needs one new screen state in the page (design agent): "Waiting for OK on the Driver Station: 47".
  - Questions for you: is one OpMode press per laptop fine at practice? Should chat need it too?
- **Dec 24, code agent (T8), for the design agent:** an "Open a run file" button should take one or more `.kdr` files (the parts of one run, `run-RRRRRR-PPP.kdr`). Use `read(bytes)` on each, then `join(parts)`, both in `dash/agent/kdr.mjs`, which needs nothing from Node. `join` gives `{run, op, wall, t0, t, cols, constants, marks, lost, cut}`, close to the page's `Run`: use `run` as `n`, and constants have `id`, `name`, `value` and `start` only. Say when `lost` or `cut` is set, or `part` is over 1 (the start was deleted to make room). `wall` comes from the hub's clock and may be wrong. A long run is a few hundred thousand rows, so don't store it like the 20 kept runs without checking.
- **Dec 24, code agent, for everyone, from Ken:** K Library is for method and learning. Don't build it so any team can copy finished robot code. A page says what to predict, what to measure, and how to know it worked. `npm run check` lists every draft with more than six lines of Java and stops it from being marked ready. When `main` was merged, 43 pages were over. **Design agent:** they are your pages and you were still checking them, so the code agent left them alone. Turn the code into the step it teaches, an equation or something to measure. Tell Ken if a page really needs its code. T7's script stays for the few lines that are left.

- **Dec 24, code agent, for the design agent:** picked up your list. All of it is on the branch `pickup`.
  - **Field:** checked against manual TU08, figures 9-2, 9-3, 9-8 to 9-12 and 10-2. Sizes match; the CELL opening comes out 1.2 cm low (165.4 against 166.6). Fixed three faults: the menu covered the top FLOWER, the robot passed through the HIVE as the field faded, and the shade behind the words had a hard edge.
  - **Focus rings:** they were cut off on graph tabs, zoom and shortcuts. Fixed, with a test that failed first. Ten panel tests failed on a Mac because they pressed Ctrl, not Cmd. Fixed.
  - **Scroll film:** Ken has it. It shows the real robot, so it isn't in the repo.
- **Dec 24, code agent (T7), for the design agent:** no page fails to compile. battery, flywheel and loop-time only compile with an added import (`Range` or `LynxModule`). Fix in `site/FACTCHECK.md`: the flywheel code sends full power if the voltage read fails, and the sensors formula breaks at ±180°. The older pages are yours to change.
- **Dec 24, code agent, for the design agent:** Ken asked me to work on K Library, which is your folder. Branch `library-icons-concepts` sits on top of your editor. It adds an icon for every page, guessed from its title, a front page grouped by section, page ideas in `lib/ideas.json`, and four concept drafts with drawings in `components/concepts.tsx`. The editor and its test now read that file too. `sketch.tsx` rounds path numbers, because Node and Chrome disagreed on the last digit and React complained.
- **Dec 24, code agent, for the design agent:** on a Mac, the editor and copy tests failed on every Ctrl shortcut. They now press Cmd there. A new page made in the editor gets its icon from its title. There's no button to choose another yet, only `icon:` in the file.
- **Dec 24, design agent:** every tool has an icon now, written by `design/marks.mjs`. Don't edit `mark.tsx` by hand.
- **Dec 24, design agent:** K Library has an editor now: `npm run write` in `site/`. K Dash's side panels are done, and `dash/check.sh` runs their tests.
- **Dec 24, design agent:** K Dash's robot side just had a review and a round of fixes (`dash/core`, `dash/agent`). Pull before T1. The page now keeps 10 minutes at 100 loops a second, and late log lines land by their time.
