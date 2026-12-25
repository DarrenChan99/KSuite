<img src="../site/public/logos/k-dash-tile.svg" width="56" alt="">

# K Dash

A live dashboard for an FTC robot. Graphs in the middle, tools on the sides, logs when you want them.

**Tested on a simulated robot. Not run on a Control Hub yet.** The first time on a real one, follow [FIRST-RUN.md](FIRST-RUN.md).

## Try it without a robot

You need JDK 11 or newer, Node and npm. In the K Suite folder (`git clone https://github.com/DarrenChan99/ksuite`, then `cd ksuite`):

```bash
cd dash/ui && npm install && cd ../agent && npm install && cd .. && ./check.sh
```

```bash
java -cp build/classes org.firstinspires.ftc.teamcode.sim.Main
```

Open http://localhost:8003. The flywheel uses kS, kV and kA measured on Kalipso's wheel. The dip when a ball goes through is invented.

## Put it on your robot

Get K Suite first. In your robot project's folder (the one with `gradlew`):

```bash
git clone https://github.com/DarrenChan99/ksuite
```

Then add the line `ksuite/` to your project's `.gitignore`. Every laptop that builds the robot app needs this clone, and needs step 1.

You need Node and npm. Starting a new project? [`examples/quickstart`](../examples/quickstart/README.md) does these steps for you.

1. Build the page once, from your project's folder: `(cd ksuite/dash/ui && npm install && npm run build)`
2. Add this to the bottom of `TeamCode/build.gradle`, with your own path:

```groovy
apply from: '../ksuite/dash/kdash.gradle'
```

3. Send numbers from any OpMode:

```java
import org.ksuite.dash.KDash;   // at the top of the file

KDash.put("target", target);
KDash.put("speed", speed);
KDash.update();   // once per loop
```

4. Make constants tunable. **Already using `@Config` (FTC Dashboard) or `@Configurable` (Panels)? Skip this, K Dash reads both.** Otherwise:

```java
import org.ksuite.dash.KTune;

@KTune
public class Flywheel {
    public static double kS = 0.176, kV = 0.0125;
}
```

5. Build and install the app as usual. If `./gradlew` stops with `Unsupported class file major version`, your Java is too new for your project's Gradle. Point `JAVA_HOME` at JDK 17 and run it again.

## Your telemetry, with one line

The line is the one in step 2:

```groovy
apply from: '../ksuite/dash/kdash.gradle'
```

With it, numbers in your `telemetry.addData` lines show up as signals named `telemetry/...`. No code changes. Text goes to the log when its words change. The Driver Station gets the same lines as before, and your `telemetry` object is left alone, so FTC Dashboard's `MultipleTelemetry` still works. Panels has its own telemetry and was not tried.

- K Dash reads what goes to the Driver Station, so it graphs at that pace: about 4 samples a second unless your OpMode changes `setMsTransmissionInterval`. For every loop, use `KDash.put`.
- A value with several numbers becomes several signals: `left (0.50), right (0.25)` is `telemetry/Motors 1` and `2`. `true` and `false` are 1 and 0.
- A line with no `caption : value` is only logged. So are numbers written inside words, like `motor2`. A comma as the decimal point splits a number in two.
- At most 200 telemetry signals. Keep changing numbers out of captions.
- To turn it off: `KDash.showTelemetry(false);`

## Open it

| How | Address | Laptop internet |
| --- | --- | --- |
| Robot Wi-Fi | `http://192.168.43.1:8003` | No |
| USB cable | `adb forward tcp:8003 tcp:8003`, then `http://localhost:8003` | Yes |

Use USB when you want your agent. Claude needs the internet, and the robot's Wi-Fi has none.

## Connect your agent

Run these in the `ksuite` folder. The first line is needed once.

```bash
(cd dash/agent && npm install)
claude mcp add k-dash -- node "$PWD/dash/agent/server.mjs"
```

Ask it for the K Dash code, type that into the Agent panel, then tell it to wait for K Dash questions. Waiting is one long call, so it doesn't use tokens. After 25 quiet minutes it stops. Say "check K Dash" to start again.

Interrupted your agent? A question it took and never answered comes back once when it waits again. Two agents can be connected at the same time. Each has its own code, and the code you type picks the one you ask.

No connection, or another agent? The arrow next to Copy to agent has two choices:

- **Logs** puts the last run and its log in the prompt. It works in any chat.
- **Folder** is shorter. It names your code folder and tells the agent how to pull the full log from the hub.

## Logs

K Dash reads the app's own Android log, so `Log.d` and `RobotLog` lines show up without any change. Android and FTC system lines are hidden unless they report a problem. Lines that differ only in numbers are thinned to about two a second on the hub, with a count, so a loop that prints thousands of lines doesn't fill the connection. The full log is still in `/sdcard/FIRST/matchlogs`.

The SDK writes the hub's Wi-Fi password in the log. K Dash replaces passwords and long keys with `[hidden]` before a line leaves the hub. It goes by words like "password", so it can't catch every secret. The files on the hub are not changed.

## What K Dash costs your loop

Unknown on a hub. To see it, call `KDash.showCost(true);` once. It is off unless you do. The signal `kdash/updateMs` is how long the `update()` before took, in ms. It doesn't count `put()` or the thread that sends, so also time your whole loop with K Dash on and off. It stays on until the app restarts or you call `KDash.showCost(false)`.

## Record runs on the robot

Records signals, constants and OpMode changes to files on the hub, so a match leaves a graph with no laptop connected. Off until you turn it on, for example in your OpMode's init:

```java
KDash.record(true);   // stays on until the app restarts
```

It works while K Dash is switched off. Nothing is sent over the network. Read the current manual yourself before a competition. Log lines are not recorded.

Get the runs, with the hub plugged in:

```bash
node dash/agent/runs.mjs pull          # copies to ./kdash-runs, writes a .csv and a .wpilog for each run
```

AdvantageScope opens `.wpilog` files. That it does is not checked here: the files were read back with WPILib's own reader.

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

## Before a match

Turn K Dash off with the "K Dash on/off" OpMode. It is a switch, so read the screen: it must say `K Dash is OFF`. Recording, if you turned it on, carries on. FTC rule R704 doesn't allow this kind of streaming on the robot's network at competitions. Read the current manual yourself.

## Limits

- Reading the hub's log is tested with a stand-in program, not on a hub.
- System tags come from Kalipso's logs, the class files of FTC SDK 11.0, and a few libraries. Tags a team could also pick, like `StateMachine`, stay visible. Add yours in `dash/agent/logs.mjs`.
- While an OpMode runs, a changed constant waits for the next `KDash.update()`. An OpMode that never calls it gets changes about two seconds after Start, at any moment.
- The hub keeps at least three minutes for a page that connects late. The last 30 seconds are complete (less above 100 loops a second). Older samples are thinned to 20 a second or fewer, so a very short spike can be missing after a reload.
- At most 1,000 signal names. Don't put a changing number in a name.
- The Tune panel finds constants by reading your compiled code. It misses constants reached through reflection.
- What you type is **unsaved** (amber ring) until you press Enter or Save. Then it is written to the static field in the running app, the same as FTC Dashboard does. The + and - buttons, dragging a name, switches and lists save at once.
- A green dot means the robot has a value your code doesn't. It lasts until the app restarts. Use "Copy as Java" to keep it.
- Arrays, and objects with public fields, show each part as its own constant, like `steps[1]`. Arrays longer than 64 are left out. So is anything that was `null` when the app started.
- If your code changes a constant itself, the page follows within about a quarter of a second.
- `kdash.gradle` builds Kalipso's real robot app (Android Gradle plugin 8.13.2, SDK 11.0). It hasn't been installed on a hub.
- After a hot reload, K Dash tunes the new code, but the "This OpMode" list stays the same until a full install.
