<img src="../site/public/logos/k-load-tile.svg" width="56" alt="">

# K Load

Sends new team code to an FTC robot without a full install. If the upload dies, the power goes or the new code crashes the app, the robot goes back to code that worked.

**Never run on a real Control Hub.** Tested on a laptop with a pretend robot. Independent checks found problems, which are fixed on a laptop, and the last review said a first try on a hub is OK on blocks with a person present. What they found is under T0 in [`HANDOFF.md`](../HANDOFF.md).

## Use it

The docs for people are in [`site/content/docs/kload`](../site/content/docs/kload), shown at `/docs/kload` on the site: [what it can do](../site/content/docs/kload/index.mdx), [install](../site/content/docs/kload/install.mdx) (also how to move from Sloth), [first time on a hub](../site/content/docs/kload/first-time.mdx), [messages](../site/content/docs/kload/messages.mdx), [going back](../site/content/docs/kload/remove.mdx) and [troubleshooting](../site/content/docs/kload/troubleshooting.mdx).

**Never run on a real hub. Try it first on blocks, with a person present.** Treat every message that isn't "Running on the robot" as "the new code may run". The log in `kload-logs/` leaves out keys, passwords, Wi-Fi names, your name and your home folder, but has class names and error messages from your code.

### A new laptop

Pull the repo, press Run once, commit `kload.keys`. That's all. There is no password to share.

The first build makes a key pair for that laptop. The private half stays in `~/.kload` in its home folder. Only the public half goes in `kload.keys`, and that list is safe in a public repo. The robot runs only code signed by a laptop on the list in its installed app.

- **Why not one key for the team?** It would have to be in the repo or in a chat, and then anyone who reads it can sign code for your robot.
- **"This robot does not trust this laptop yet"** means the last full install came from a laptop that didn't have your line. Pull, press Run once, and commit.
- **Lost laptop?** Put `#` in front of its line in `kload.keys` and do a full install. Until that install, the robot still trusts it. Don't delete the line: a git merge can bring a deleted line back.

## What it reloads

Only `org.firstinspires.ftc.teamcode`. Change it with `kload.hot=your.package` in `gradle.properties`, then do a full install. It refuses packages that would reach the SDK or K Dash.

You need a full install when you change a library, an asset, a Java resource file, `res`, the manifest, anything in `FtcRobotController`, a hardware driver, or code outside that package. You don't have to remember this. K Load compares fingerprints and refuses.

FTC Dashboard's `@Config` values follow the new code. Other tools can do the same with `KLoad.addListener`.

## Check it

```bash
./check.sh
```

About six minutes on a 10-core Mac held to 6 cores, with the `kload.gradle` part. `./check.sh --mutants` breaks the Java 22 ways, one at a time, and prints which test caught each. `./check.sh --full` adds the big model, the broken variants and the Sloth bugs. That needs `GRADLE_HOME`, set to Gradle 8.13. With 8.9, Sloth's own source does not compile.

With `ANDROID_HOME` and `GRADLE_HOME` set, both also build a small FTC app with `kload.gradle` and send code from it to the pretend robot. `--full` fails without them. The first run downloads the Android Gradle plugin and the SDK libraries.

| Claim | How it was checked |
| --- | --- |
| The protocol survives power cuts, cut-off uploads, several laptops and bad bundles | **Model checked** with TLA+: 50,375,138 states with 3 bundles, 2 power cuts and 4 uploads. Only true inside those limits |
| Confirmed code is only replaced by newer code or a full install, and a full install beats anything sent before it | Model checked: 23,193,402 states with 2 bundles, 2 power cuts, 3 uploads and 2 full installs |
| It never gets stuck | Model checked: 5,340,104 states with 2 bundles and 1 full install |
| The model can fail | 13 broken versions of it, all caught |
| The Java does the same | **Tested**: 3,864 power cuts at every storage step, 4,019 runs with a second cut during recovery, random lives, every truncation and bit flip of a bundle, errors from full private and shared storage, 6 laptops at once |
| The Java tests can fail | 22 broken versions of the Java, all caught |
| The deploy command doesn't say false things | Tested through a stand-in adb. The link breaks at each of its first 9 calls, in 3 ways, with and without an OpMode: 81 runs. Each time the answer is compared with what the robot runs. Also with robot storage that fails at each step (176 runs) and a link that drops for a while (162 runs) |
| A normal install beats hot code, even of the same APK | The real `KLoad.java`, on SDK 11.0.0 and 12.0.0, with stand-ins for Android and the robot, on a laptop. Whether a real hub changes the install time is not tested |
| `kload.gradle` builds, fingerprints and sends | A small FTC app made by the check, SDK 11.0.0, Android Gradle plugin 8.7.0, Gradle 8.9 and 8.13, pretend robot |
| A broken log never breaks a load | Tested: the engine tests all run with a log that throws, and the command runs without a usable log folder on either side |
| OpModes swap correctly | Tested on the real `RegisteredOpModes` class from SDK 11.0.0 and 12.0.0, on a laptop |
| It builds | Kalipso's real app, SDK 11.0.0, Android Gradle plugin 8.13.2, Sloth removed |
| Kotlin team code and the normal FTC Dashboard | A small sample on FIRST's SDK 11.0.0 project, Kotlin 2.0.21, Android Gradle plugin 8.7.0, dashboard 0.5.1. Edits were hot loaded onto the pretend robot, which doesn't load the classes. The classes were loaded separately on a laptop's Java |

The model leaves out: laptops taking an upload back, lost replies, storage that gives errors, a damaged state file, a power cut in the middle of loading new code, and the limit of 8 starts for confirmed code. Only the Java tests cover those. The logs are outside it too, because they never change what the engine does.

The model checks the design, not the Java. The tests cover the Java, but tests can't prove there are no bugs.

## Speed

Kalipso's 396 files on a busy 4-core cloud machine, whole Gradle command, Gradle already running, pretend robot: **7.4 to 8.1 s after a one-file edit (5 runs), 6.8 s for a first send with nothing to compile**. That leaves out Wi-Fi and the hub's own work. On a real robot, new code is usable once the command says `trial`. The command then waits 10 more seconds to see that the app stays up.

On a Mac laptop, we sent a small sample app to a pretend robot. We timed five edits before the change and five after, then took the middle time for each step. The whole send took **4.8 s before and 3.3 s after**. Turning classes into robot code took **1.60 s before and 0.88 s after**. The Mac was less busy in the second set, so we don't know how much of the gain came from the change.

## Memory

We ran the real K Load engine on desktop Java 21 with signed bundles. Each load added 5 MiB of static data. After 200 loads, memory use went from **6.9 to 7.0 MiB** when the code cleaned up after itself. When it left a thread and a listener behind each time, memory use went from **6.9 to 1,002.4 MiB**. All 200 old copies were still in memory. Neither the speed tests nor the memory test ran on a real Control Hub.

## Not tested

Everything that needs a hub:

- Android's own class loader and `fsync`, and how `/sdcard` handles files that adb wrote.
- Speed over the robot's Wi-Fi, and memory after many reloads. Old code may stay in memory until a restart.
- The Driver Station's list after a swap.
- What the robot's log costs. It writes a few lines per send, on K Load's own thread.
- Kotlin and FTC Dashboard on Android itself.

## Weak spots

- If the robot's shared storage lets K Load write files but not delete them, waiting code never starts, though the laptop may have said it starts when the OpMode stops. Accepted, not fixed: restart the robot.
- "Confirmed" means the app stayed up for 10 s. It doesn't mean your code is right.
- The signature stops K Load from running code you didn't sign. Anyone who can use adb on the robot's Wi-Fi can still install a whole app. Change the Wi-Fi password.
- It uses two protected members of the SDK's OpMode list. If a new SDK renames them, K Load turns itself off and the installed app runs.
- Methods marked `@OnCreate`, `@OnCreateEventLoop` or `@OpModeRegistrar` in team code keep running from the last full install.
- If the power goes while the robot is reading an upload, that upload is lost. Send it again.
- Debug builds only. A release build shows "K Load is off".

## Sloth

[Sloth](https://github.com/Dairy-Foundation/Sloth) had this idea first. K Load shares no code with it. `sloth/repro.sh` downloads Sloth's source and runs it to show the bugs K Load was built to avoid.

Shown by running Sloth's own code, with small stand-ins for Android:

- **0.2.4: a cut-off upload replaces the good code, and the app hangs at every start.** This matches what `kload.sh` in the team repo records from a real robot. `SlothTeamCodeLoader.kt:160` takes the file as soon as it appears. `SinisterImpl.kt:374` retries with no limit.
- **Commit `5708b10`: the deploy task waits for the wrong file.** The robot makes `sloth.lock` (`SlothTeamCodeLoader.kt:25`), the laptop looks for `lock` (`DeploySloth.kt:49` and `:89`). So it reports success while the robot is still loading.
- **Commit `5708b10`: a cut-off upload makes every start throw**, after deleting the last good jar (`SlothTeamCodeLoader.kt:183`, `:102`). An upload slower than 2.5 s is dropped (`:85`).

The hang rests on one guess: that Android's error for a cut-off jar starts with the text Sloth looks for. The team's robot behaved that way.

Only read, not run: 0.2.4's compiled deploy task also looks for `lock`. `SlothClassLoader.kt` looks up pinned classes by the jar's path instead of the class name.
