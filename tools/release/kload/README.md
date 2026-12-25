<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/banner-dark.png">
    <img src="docs/img/banner-light.png" alt="KLoad. New robot code in seconds. The old code if it breaks. A little purple robot carries a box to a control hub, while a box with a green tick stays safe behind it." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/DarrenChan99/KLoad/actions/workflows/checks.yml"><img src="https://github.com/DarrenChan99/KLoad/actions/workflows/checks.yml/badge.svg" alt="Checks"></a>
  <img src="https://img.shields.io/badge/FTC%20SDK-11.0-6f5bd6" alt="FTC SDK 11.0">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4d5965" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/FTC-23346%20Kalipso-6b3fb5" alt="FTC team 23346 Kalipso">
</p>

<p align="center">
  <a href="#try-to-break-it"><b>Try to break it</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#how-it-stays-safe">How it stays safe</a> ·
  <a href="docs/messages.md">Messages</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

KLoad sends your team's code to an FTC robot without a full install. It compiles, sends, swaps the code in, and tells you when the robot itself says it is running. If the upload is cut off, the power goes or the new code crashes the app, the robot goes back to code that worked.

```bash
./gradlew kload
```

<img src="docs/img/demo.webp" alt="New code is sent and confirmed. Then code that crashes the app is sent. The robot tries it twice, goes back to the code before it, and the command says so." width="100%">

The real send command and the real part that decides which code runs, with a pretend robot.

> [!WARNING]
> **KLoad has never run on a real Control Hub.** Everything below was tested on a laptop. Do the [first run](docs/first-time.md) with the robot on blocks and a person beside it, not before a match, and [tell us how it went](https://github.com/DarrenChan99/KLoad/issues/new?template=first-run.yml).

## Try to break it

No robot needed. You need Java 11 or newer, and Android Studio already brings one.

```bash
git clone https://github.com/DarrenChan99/KLoad
```

Open the `KLoad/try` folder and double-click **`Try K Load.command`** on a Mac or **`Try K Load.bat`** on Windows. Send some code, then crash it, pull the power or cut the Wi-Fi while it sends. The Windows file has not been run on Windows yet.

## Install

You need your robot project (the folder with `gradlew`), Git, and internet for the first build.

1. **Get KLoad.** In your robot project's folder:

   ```bash
   git clone https://github.com/DarrenChan99/KLoad
   ```

   Add the line `KLoad/` to your project's `.gitignore`. Each laptop that builds the app needs this step.

2. **Tell Gradle.** At the bottom of `TeamCode/build.gradle`:

   ```groovy
   apply from: '../KLoad/kload.gradle'
   ```

   Keep `org.gradle.configuration-cache` off in `gradle.properties`.

3. **Do one normal install.** Press Run in Android Studio. The build makes a key for this laptop by itself.

4. **Commit two small files:** `TeamCode/src/main/assets/kload.keys` and the `.gitattributes` next to it.

From now on, `./gradlew kload` sends your code. **Only `Running on the robot` means you know which code runs.** Treat [every other message](docs/messages.md) as "the new code may run".

<details>
<summary><b>Add another laptop, or shut one out</b></summary>

- **New laptop:** clone KLoad as in step 1, pull your project, press Run once, commit `kload.keys`. There is no password to share. The private half of the key stays in `~/.kload` on that laptop, and only the public half is in the list.
- **Lost laptop:** put `#` in front of its line in `kload.keys` and do a full install. Until that install, the robot still trusts it. Don't delete the line, because a git merge can bring it back.

</details>

<details>
<summary><b>Moving from Sloth</b></summary>

Only one of the two can be installed. [What to delete](docs/install.md#moving-from-sloth) takes four small edits. Sloth had this idea first, and KLoad shares no code with it.

</details>

<details>
<summary><b>Go back to normal, or remove it</b></summary>

Press Run in Android Studio: a normal install replaces hot loaded code. To remove KLoad, delete its line from `build.gradle` and the `kload.keys` file, then do a normal install. [Details](docs/remove.md).

</details>

## How it stays safe

<img src="docs/img/safe.png" alt="You run gradlew kload. The robot checks the signature. The new code runs for ten seconds on trial and then becomes the good code. If it isn't signed, was cut off, or the app dies twice, the last good code runs." width="100%">

- **Signed.** The robot only runs code from a laptop on the list inside its installed app.
- **Never mid-run.** It waits until no OpMode is running.
- **On trial.** New code replaces the old for good only after the app stayed up for 10 seconds.
- **Honest.** The command says it worked only when the robot said so, for exactly the code you sent.

| What was checked, on a laptop | How |
| --- | --- |
| The design survives power cuts, cut-off uploads and several laptops at once | Model checked in TLA+, 50 million states |
| The Java does the same | A power cut at every storage step, 3,864 of them, and every cut-off and flipped bit of an upload |
| The command never says something false | The link broken at each of its first 9 calls, in 3 ways, with the answer compared to what runs |
| The tests can fail | 22 broken versions of the Java and 13 of the model, all caught |

Exact numbers, limits and how to run each one are in [the details](docs/DETAILS.md).

## What it can and can't send

| Sent in seconds | Needs a normal install |
| --- | --- |
| Java and Kotlin in `org.firstinspires.ftc.teamcode`: OpModes, subsystems, constants | Libraries, assets, `res`, the manifest, `FtcRobotController`, hardware drivers |

You don't have to remember this. KLoad compares fingerprints and tells you. It does not warn about methods marked `@OnCreate`, `@OnCreateEventLoop` or `@OpModeRegistrar`, which keep running from the last full install.

**How fast?** In our last test a whole send took 3.3 seconds on a laptop with a small sample app and a pretend robot (the middle of 5 sends). Real Wi-Fi and a real hub will add time we haven't measured. After new code starts, the command waits 10 more seconds on a real robot to see that it stays up.

## What it won't protect you from

- **The trial does not run your OpModes.** Code that drives wrong or throws inside an OpMode is kept.
- Anyone who can use `adb` on the robot's Wi-Fi can still install a whole app. Change the Wi-Fi password.
- If your code leaves a thread or listener running, each send can leave the old code in memory. In a laptop test with 5 MiB per send, 200 sends held on to about 1 GB. Restart the app now and then.

## Contributing

The most useful thing you can do is [try it on a robot and tell us](https://github.com/DarrenChan99/KLoad/issues/new?template=first-run.yml). To change the code, read [CONTRIBUTING.md](CONTRIBUTING.md). Found a way to run code that isn't signed? [Report it privately](SECURITY.md).

| Folder | What's in it |
| --- | --- |
| `core/` | The part that decides which code runs. Plain Java 8, no libraries |
| `cli/` | The laptop side: packs, signs, sends and listens |
| `android/` | Hooks into the FTC app |
| `formal/` | The TLA+ model |
| `try/` | The page with the pretend robot |

Works well with [KDash](https://github.com/DarrenChan99/KDash), live graphs and tuning in your browser.

---

<p align="center">
  Made by FTC team 23346, Kalipso.<br>
  <sub>Not affiliated with <i>FIRST</i>, REV Robotics or Dairy Foundation.</sub>
</p>
