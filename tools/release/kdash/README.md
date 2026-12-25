<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/banner-dark.png">
    <img src="docs/img/banner-light.png" alt="KDash. See what your robot is doing. Tune it while it runs. A little purple robot pushes a slider in front of live graph lines." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/DarrenChan99/KDash/actions/workflows/checks.yml"><img src="https://github.com/DarrenChan99/KDash/actions/workflows/checks.yml/badge.svg" alt="Checks"></a>
  <img src="https://img.shields.io/badge/FTC%20SDK-11.0-6f5bd6" alt="FTC SDK 11.0">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4d5965" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/FTC-23346%20Kalipso-6b3fb5" alt="FTC team 23346 Kalipso">
</p>

<p align="center">
  <a href="#try-it-now"><b>Try it now</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#your-first-signal">First signal</a> ·
  <a href="#ask-an-agent">Agents</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

KDash is a live dashboard for *FIRST* Tech Challenge robots. Open a page in your browser and you get graphs of any number in your code, constants you can change while the robot runs, saved runs to compare, and logs. An AI agent can read the run with you and suggest a fix. You press Apply, never the agent.

<img src="docs/img/demo.webp" alt="A flywheel settles below its target. The agent reads the run, suggests kS 0.176, and after Apply the speed climbs to the target. Then the run is copied for another agent." width="100%">

The real page with a simulated flywheel. The agent's answers here are a scripted example.

> [!WARNING]
> **KDash has not run on a real Control Hub yet.** It is tested against a simulated robot and built into the FTC SDK 11.0 app. Do your first run with the robot on blocks and [the checklist](FIRST-RUN.md), and [tell us how it went](https://github.com/DarrenChan99/KDash/issues/new?template=first-run.yml).

## What you get

<table>
<tr>
<td width="50%" valign="top"><img src="docs/img/overview.jpg" alt="The Tune panel beside live graphs" width="100%"><h3>Live graphs and tuning</h3><p>Drag signals together, zoom and pause. Change a constant and see the line move. Undo works, and <b>Copy as Java</b> puts your values back in the code.</p></td>
<td width="50%" valign="top"><img src="docs/img/runs.jpg" alt="A saved run drawn faintly behind the live one" width="100%"><h3>Compare runs</h3><p>Each run is saved in the browser. Put an old one behind the live graph and see what your change did.</p></td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/img/field.jpg" alt="The robot and its path on the field" width="100%"><h3>Field view</h3><p>Send a pose and watch the robot and its trail on the field.</p></td>
<td width="50%" valign="top"><img src="docs/img/telemetry.jpg" alt="Telemetry with pinned values" width="100%"><h3>Your telemetry, unchanged</h3><p>Numbers from <code>telemetry.addData</code> become signals with no code changes. The Driver Station still gets the same lines.</p></td>
</tr>
</table>

There are also panels for [logs](docs/logs.md), a [camera](docs/camera.md) and a [Limelight](docs/limelight.md).

## Try it now

No robot needed. You need Java 11 or newer, and Android Studio already brings one.

```bash
git clone https://github.com/DarrenChan99/KDash
```

Open the `KDash/try` folder and double-click **`Try K Dash.command`** on a Mac or **`Try K Dash.bat`** on Windows. Your browser opens with a pretend robot. Press **Init**, then **Start**. The Windows file has not been run on Windows yet.

## Install

You need your robot project (the folder with `gradlew`), Git, and internet for the first build.

1. **Get KDash.** In your robot project's folder:

   ```bash
   git clone https://github.com/DarrenChan99/KDash
   ```

   Add the line `KDash/` to your project's `.gitignore`. Each laptop that builds the app needs this step.

2. **Tell Gradle.** At the bottom of `TeamCode/build.gradle`:

   ```groovy
   apply from: '../KDash/kdash.gradle'
   ```

3. **Install the app.** Press Run in Android Studio, as usual.

4. **Open the page.** Join the robot's Wi-Fi and open **http://192.168.43.1:8003**. With a USB cable, run `adb forward tcp:8003 tcp:8003` and open http://localhost:8003.

That's all. The page is already built, so you don't need Node.

<details>
<summary><b>Update, turn off or remove it</b></summary>

- **Update:** `git -C KDash pull`, then press Run.
- **Turn it off for a match:** use the `K Dash on/off` OpMode and read the screen: it must say `K Dash is OFF`. FTC rule R704 limits streaming on the robot's Wi-Fi at competitions. Read the [current manual](https://ftc-docs.firstinspires.org/) yourself. [More about matches](docs/matches.md).
- **Remove it:** delete the line from `build.gradle`, your `KDash` calls and the `KDash` folder.

</details>

<details>
<summary><b>It doesn't work</b></summary>

| What you see | Try this |
| --- | --- |
| `Unsupported class file major version` | Your Java is too new for your project's Gradle. Point `JAVA_HOME` at JDK 17. |
| The page won't open | Check you are on the robot's Wi-Fi and the robot app is running. |
| "Looking for the robot" | It tries again every second. Check the Wi-Fi or the cable. |

More in [troubleshooting](docs/troubleshooting.md).

</details>

## Your first signal

```java
import org.ksuite.dash.KDash;
import org.ksuite.dash.KTune;

@KTune                                  // its public static fields show up in Tune
public class Flywheel {
    public static double kS = 0, kV = 0.0118;
}

// in your loop
KDash.put("flywheel/speed", speed);     // as many as you like
KDash.update();                         // once per loop, after them
```

Run the OpMode, open **Signals** and click `speed`. If you already use FTC Dashboard's `@Config`, those classes work too. [More about tuning](docs/tune.md).

## Ask an agent

**Any agent, no setup.** Press **Copy to agent** and paste. The run's constants, signals and log go with your question.

**Chat right in the page.** Any agent that takes MCP servers can answer in the Agent panel: Claude Code, Codex, Antigravity and others. Press **Or chat right here**, pick yours, and follow three steps. The first is one command, once per laptop, in the `KDash` folder. It needs Node:

```bash
node agent/connect.mjs claude   # or codex, or other
```

<img src="docs/img/connect.png" alt="The Agent panel: pick Claude Code, Codex, Antigravity or another agent, then add KDash, start the agent, and type its code" width="340">

KDash remembers which agent you picked. It never sees your account. Tried so far with Claude Code and Codex.

<img src="docs/img/agent.png" alt="You ask, the agent reads signals and the log and suggests a new value, you press Apply, the robot uses it, and you ask if it helped" width="100%">

**The agent can't change a constant or start an OpMode.** The robot refuses both. Passwords in the log are replaced before a line leaves the hub, but that goes by words like "password", so it can't catch every secret.

## What to know before you trust it

- **Anyone on the robot's Wi-Fi who opens the page can start OpModes and change constants.** Change the Wi-Fi password and keep clear of the robot.
- What KDash costs your loop on a real hub is unknown. `KDash.showCost(true)` measures it.
- No real camera or Limelight has been tried.

The full list, the run file format and how everything was tested are in [the details](docs/DETAILS.md).

## Contributing

The most useful thing you can do is [try it on a robot and tell us](https://github.com/DarrenChan99/KDash/issues/new?template=first-run.yml). To change the code, read [CONTRIBUTING.md](CONTRIBUTING.md).

| Folder | What's in it |
| --- | --- |
| `core/` | The robot side: signals, server and recorder. Plain Java 8, no libraries |
| `android/` | Hooks into the FTC app |
| `ui/` | The page, in React. `ui/dist` is the built one |
| `agent/` | The MCP server for AI agents, and tools for recorded runs |
| `sim/`, `try/` | The pretend robot |
| `test/`, `check.sh` | Everything that can be checked without a robot |

Works well with [KLoad](https://github.com/DarrenChan99/KLoad), which sends new code without a full install.

---

<p align="center">
  Made by FTC team 23346, Kalipso.<br>
  <sub>Not affiliated with <i>FIRST</i>, REV Robotics, Limelight, Anthropic, OpenAI or Google.</sub>
</p>
