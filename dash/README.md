<img src="../site/public/logos/k-dash-tile.svg" width="56" alt="">

# K Dash

A live dashboard for an FTC robot. Graphs in the middle, tools on the sides, logs when you want them.

**Tested on a simulated robot. Not run on a Control Hub yet.** The first time on a real one, follow [FIRST-RUN.md](FIRST-RUN.md).

## Try it without a robot

Double-click `Try K Dash.command` in the [`try`](../try) folder (`Try K Dash.bat` on Windows). It needs Java, and Android Studio brings one.

To run every check instead, you need JDK 11 or newer, Node and npm:

```bash
cd dash/ui && npm install && cd ../agent && npm install && cd .. && ./check.sh
```

It opens http://localhost:8003. The flywheel uses kS, kV and kA measured on Kalipso's wheel. The dip when a ball goes through is invented.

## Use it

The docs for people are in [`site/content/docs/dash`](../site/content/docs/dash), shown at `/docs/dash` on the site: [install](../site/content/docs/dash/install.mdx), [first signal](../site/content/docs/dash/first-signal.mdx), [graphs](../site/content/docs/dash/graphs.mdx), [tuning](../site/content/docs/dash/tune.mdx), [logs](../site/content/docs/dash/logs.mdx), [telemetry](../site/content/docs/dash/telemetry.mdx), [saved runs](../site/content/docs/dash/runs.mdx), [field](../site/content/docs/dash/field.mdx), [keys](../site/content/docs/dash/keys.mdx), [matches](../site/content/docs/dash/matches.mdx) and [troubleshooting](../site/content/docs/dash/troubleshooting.mdx).

Before a match, K Dash must be off. The `K Dash on/off` OpMode is a switch: press Init, read whether it is on, and press Start only if it says ON. The 2026-27 manual's R704.D bans extra streaming tools on the robot's Wi-Fi. Read the current manual yourself.

Your telemetry shows up as `telemetry/...` signals. It reads what goes to the Driver Station, keeps at most 200 telemetry signals, and was not tried with Panels' own telemetry. `KDash.showTelemetry(false);` turns it off.

## Camera and Limelight

[Camera](../site/content/docs/dash/camera.mdx) and [Limelight](../site/content/docs/dash/limelight.mdx) panels. In the simulator the picture is drawn and the Limelight is a stand-in (`sim/.../FakeLimelight.java`). **No real camera or Limelight has been tried.** Pictures go over plain HTTP from the same port (`core/.../Media.java`), one at a time, newest only.

## Ask an agent

Without MCP: press **Copy to agent** at the top right and paste it into any agent. To add a question, type it in the Agent panel and copy from there. The run's constants, signals and log go with it.

## Connect your agent with MCP

Any agent that takes MCP servers works. In the Agent panel press **Or chat right here**, pick yours, and follow the three steps. K Dash remembers your pick in that browser. It never sees or saves your account.

The first step is one command, once per laptop, in the `dash` folder:

```bash
node agent/connect.mjs claude   # or codex, or other
```

`other` prints what to paste into any other app. Then start your agent and say "Show me the K Dash code, then wait for my questions", and type the code into the panel. The agent looks for the robot over USB first, then on the robot's Wi-Fi.

Waiting is one long call, so it doesn't use tokens. After 25 quiet minutes it stops. Say "check K Dash" to start again.

Interrupted your agent? A question it took and never answered comes back once when it waits again. Two agents can be connected at the same time. Each has its own code, and the code you type picks the one you ask.

## Logs

K Dash reads the app's own Android log. Android and FTC system lines are hidden unless they report a problem. Lines that differ only in numbers are thinned to about two a second on the hub. The log files on the hub are not thinned.

The SDK writes the hub's Wi-Fi password in the log. K Dash replaces passwords and long keys with `[hidden]` before a line leaves the hub. It goes by words like "password", so it can't catch every secret. The files on the hub are not changed.

## What K Dash costs your loop

Unknown on a hub. To see it, call `KDash.showCost(true);` once. It is off unless you do. The signal `kdash/updateMs` is how long the `update()` before took, in ms. It doesn't count `put()` or the thread that sends, so also time your whole loop with K Dash on and off. It stays on until the app restarts or you call `KDash.showCost(false)`.

## Record runs on the robot

How to turn it on and get the runs is in [saved runs](../site/content/docs/dash/runs.mdx). What is true about it:

- AdvantageScope opens `.wpilog` files. That it does is not checked here: the files were read back with WPILib's own reader.
- A run is what one OpMode sends, from its first sample to Stop.
- The hub keeps the newest runs, at most 100 MB (`/sdcard/FIRST/kdash/runs`). The oldest files are deleted first. 60 signals at 100 loops a second is about 25 KB a second, so 100 MB holds about an hour of OpMode time (worked out from the format, then 30 minutes at 200 loops a second was written and measured at 91 MB).
- Values are saved as 32-bit floats, about 7 digits. A value that isn't a number is left empty.
- The file is synced to the disk twice a second, so losing power should lose less than the last second. Tested by cutting files and timing syncs on a laptop, not by pulling a hub's plug.
- A full disk stops the recording and puts one line in the log. The robot carries on, and the next run tries again.
- A disk too slow to keep up loses samples, never loop time. `runs.mjs` says how many.

### Run file format, version 1

Each file is `run-RRRRRR-PPP.kdr`: run number, then part. A part is at most about 8 MB and can be read on its own. All numbers are big-endian, all text is UTF-8.

A file starts with the 4 bytes `KDRN` and a u16 version, 1. Then records, each:

| Bytes | What |
| --- | --- |
| u32 | length of type and payload |
| u8 | type |
| length - 1 | payload |
| u32 | CRC-32 (as in zip) of type and payload |

Stop reading at the first record that is cut short or whose check is wrong. Skip a type you don't know. `t` is in ms on the robot's clock, which starts when the app starts.

| Type | Payload |
| --- | --- |
| 1 start | JSON `{"run","part","t","wall"}`. `wall` is the hub's date in ms, which may be wrong |
| 2 name | u16 signal id, then its name. Comes before the id is used |
| 3 ids | u16 for each signal in the samples that follow |
| 4 samples | u32 `t`, then a 32-bit float for each of those ids, in order. One loop |
| 5 constant | JSON `{"t","id","value"}`. All of them at the start of each part, then each change, from a page or from the robot's own code |
| 6 state | JSON `{"t","op","phase"}`, phase is `init`, `running` or `stopped` |
| 7 lost | u32 count of loops left out before this point |

`agent/kdr.mjs` reads it and needs nothing from Node, so a web page can use it too.

## What the agent can do

It can read signals, constants and logs, and suggest a change. **It can't change a constant or start an OpMode.** The robot refuses both.

## Change the page

`dash/ui/dist` is the built page, and it is in git so nobody needs Node to use K Dash. After a change in `dash/ui/src`, run `npm run build` in `dash/ui` and commit `dist` with it.

## Before a match

Turn K Dash off with the "K Dash on/off" OpMode. It is a switch, so read the screen: it must say `K Dash is OFF`. Recording, if you turned it on, carries on. FTC rule R704 doesn't allow this kind of streaming on the robot's network at competitions. Read the current manual yourself.

## Limits

- Reading the hub's log is tested with a stand-in program, not on a hub.
- System tags come from Kalipso's logs, the class files of FTC SDK 11.0, and a few libraries. Tags a team could also pick, like `StateMachine`, stay visible. Add yours in `dash/agent/logs.mjs`.
- While an OpMode runs, a changed constant waits for the next `KDash.update()`. An OpMode that never calls it gets changes about two seconds after Start, at any moment.
- The hub keeps at least three minutes for a page that connects late. The last 30 seconds are complete (less above 100 loops a second). Older samples are thinned to 20 a second or fewer, so a very short spike can be missing after a reload.
- At most 1,000 signal names. Don't put a changing number in a name.
- The Tune panel finds constants by reading your compiled code. It misses constants reached through reflection.
- Arrays, and objects with public fields, show each part as its own constant, like `steps[1]`. Arrays longer than 64 are left out. So is anything that was `null` when the app started.
- If your code changes a constant itself, the page follows within about a quarter of a second.
- `kdash.gradle` builds Kalipso's real robot app (Android Gradle plugin 8.13.2, SDK 11.0). It hasn't been installed on a hub.
- After a hot reload, K Dash tunes the new code, but the "This OpMode" list stays the same until a full install.
