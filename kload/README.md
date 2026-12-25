<img src="../site/public/logos/k-load-tile.svg" width="56" alt="">

# K Load

Sends new team code to an FTC robot without a full install. If the upload dies, the power goes or the new code crashes the app, the robot goes back to code that worked.

**Not ready for a robot yet.** Tested on a laptop with a pretend robot, never on a Control Hub. An independent check found nine problems, such as old code winning over a fresh install of the same app. They are fixed on a laptop, and nobody else has checked the fixes yet. See task T0 in [`HANDOFF.md`](../HANDOFF.md).

## Install

**Don't install this on a robot until T0 items 1 to 4 in [`HANDOFF.md`](../HANDOFF.md) are fixed and reviewed by someone who didn't fix them.** K Load has never run on a hub.

Get K Suite first. In your robot project's folder (the one with `gradlew`):

```bash
git clone https://github.com/DarrenChan99/ksuite
```

Then add the line `ksuite/` to your project's `.gitignore`. Every laptop that builds the robot app needs this clone.

1. Add this to the bottom of `TeamCode/build.gradle`, with your own path:

```groovy
apply from: '../ksuite/kload/kload.gradle'
```

2. Make this laptop's key, from your project's folder. Give every laptop its own name. The private half goes in `~/.kload` and must never go in a repo. If your home folder is itself a git repo, the command refuses until you add `.kload/` to the home folder's `.gitignore`.

```bash
./gradlew kloadKey -Pkload.laptop=pit-laptop-1
```

3. Put the line it prints (it starts with your laptop's name) in `TeamCode/src/main/assets/kload.keys`. Make the `assets` folder if it isn't there. One line per laptop. These are public, so commit them.
4. Do one normal install from Android Studio.

After that, this sends your code:

```bash
./gradlew kload
```

It says "Running on the robot" only after the robot said so itself. If an OpMode is running, the new code waits for it to stop. It then says the code "was still waiting when the robot last answered". That can already be out of date, because the OpMode can stop or the app can restart right after, so treat the new code as running until you know. If the Wi-Fi or the robot's storage breaks at a bad moment, it says "I can't tell which code will run". Then check the robot before you drive.

When the robot starts hot loaded code, the Driver Station shows a warning that says so. A normal install from Android Studio, even of the same app, goes back to the installed code.

If it says something is different from the robot's app right after a normal install, wait until the app is up and send again.

K Load does not work with Gradle's configuration cache. With the cache on, even a normal build fails. Keep `org.gradle.configuration-cache` off in `gradle.properties`.

If `./gradlew` stops with `Unsupported class file major version`, your Java is too new for your project's Gradle. Point `JAVA_HOME` at JDK 17 and run it again.

## Logs

Every run writes a file in `kload-logs/`, next to `gradlew`, and prints its path. A failed build or a Ctrl-C leaves one too. After a Ctrl-C the path isn't printed, so take the newest file. The last 50 stay, and git ignores the folder.

The file has the laptop's steps with their times, then the robot's own log: what arrived, each check, which code runs, how long it took to load, and why it went back. If the robot can't be reached, the file says so.

To get only the robot's log, without sending code:

```bash
./gradlew kloadLog
```

Nothing is uploaded. The file leaves out keys, passwords, Wi-Fi names, your name and your home folder. It does have class names and error messages from your code, so read it before you post it in public.

## Moving from Sloth

Only one can be installed, and the build stops if it finds both. In `TeamCode/build.gradle`:

- Delete the `buildscript` block with `dev.frozenmilk:Load`.
- Delete `apply plugin: 'dev.frozenmilk.sinister.sloth.load'`.
- Delete `dev.frozenmilk.sinister:Sloth`.
- Change `com.acmerobotics.slothboard:dashboard` to the normal `com.acmerobotics.dashboard:dashboard:0.5.1`.

Then follow Install. K Load never reads the old `/sdcard/FIRST/dairy` folder.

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

## First time on a hub

**Don't install K Load until T0 items 1 to 4 in [`HANDOFF.md`](../HANDOFF.md) are fixed and reviewed by someone who didn't fix them.**

A person does this, robot on blocks. After each step, note what you saw. Stop at the first surprise. **Then send the newest file from `kload-logs/`.** If a step didn't use `kload`, run `./gradlew kloadLog` first.

1. Full install. Run `./gradlew kloadLog`. It should say `running the installed app`, with no `K Load is off`.
2. Change some telemetry text and run `./gradlew kload`. Start the OpMode and look for the new text. Restart the robot and look for the hot code warning on the Driver Station.
3. Restart the robot from the Driver Station. The new text should still be there. Power it off and on, and look again.
4. Add a new OpMode, send it, and find it on the Driver Station. Delete it, send again, and check it's gone.
5. Start an OpMode and send code. It should say `unchecked`, and swap only after you stop.
6. Turn off the laptop's Wi-Fi in the middle of a send. The robot should keep its old code, also after a restart.
7. Pull the robot's power in the middle of a send. Same.
8. Send a change, then press Run in Android Studio without changing anything. The new text should be gone, and the Driver Station should show no hot code warning. FTC builds write the time into the app, so also try the very same file: save the APK, run `adb install -r saved.apk`, send a change, run `adb install -r saved.apk` again. The new text should be gone.
9. Send a `@Config` class with `public static int x = 1;` and `static { System.exit(1); }`. The app should go back by itself after two starts. Take it out again.
10. Change a value in FTC Dashboard after a send, and check that the robot uses it.
11. Send 20 times in a row and watch for slowdowns.
12. Send all the files in `kload-logs/`. The step times and the robot's `loaded in` lines are the first real speed numbers.

## Sloth

[Sloth](https://github.com/Dairy-Foundation/Sloth) had this idea first. K Load shares no code with it. `sloth/repro.sh` downloads Sloth's source and runs it to show the bugs K Load was built to avoid.

Shown by running Sloth's own code, with small stand-ins for Android:

- **0.2.4: a cut-off upload replaces the good code, and the app hangs at every start.** This matches what `kload.sh` in the team repo records from a real robot. `SlothTeamCodeLoader.kt:160` takes the file as soon as it appears. `SinisterImpl.kt:374` retries with no limit.
- **Commit `5708b10`: the deploy task waits for the wrong file.** The robot makes `sloth.lock` (`SlothTeamCodeLoader.kt:25`), the laptop looks for `lock` (`DeploySloth.kt:49` and `:89`). So it reports success while the robot is still loading.
- **Commit `5708b10`: a cut-off upload makes every start throw**, after deleting the last good jar (`SlothTeamCodeLoader.kt:183`, `:102`). An upload slower than 2.5 s is dropped (`:85`).

The hang rests on one guess: that Android's error for a cut-off jar starts with the text Sloth looks for. The team's robot behaved that way.

Only read, not run: 0.2.4's compiled deploy task also looks for `lock`. `SlothClassLoader.kt` looks up pinned classes by the jar's path instead of the class name.
