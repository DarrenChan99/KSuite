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

## What the agent can do

It can read signals, constants and logs, and suggest a change. **It can't change a constant or start an OpMode.** The robot refuses both.

## Before a match

Run the "K Dash on/off" OpMode and turn it off. FTC rule R704 doesn't allow this kind of streaming on the robot's network at competitions. Read the current manual yourself.

## Limits

- Reading the hub's log is tested with a stand-in program, not on a hub.
- System tags come from Kalipso's logs, the class files of FTC SDK 11.0, and a few libraries. Tags a team could also pick, like `StateMachine`, stay visible. Add yours in `dash/agent/logs.mjs`.
- While an OpMode runs, a changed constant waits for the next `KDash.update()`. An OpMode that never calls it gets changes about two seconds after Start, at any moment.
- The hub keeps at least three minutes for a page that connects late. The last 30 seconds are complete (less above 100 loops a second). Older samples are thinned to 20 a second or fewer, so a very short spike can be missing after a reload.
- At most 1,000 signal names. Don't put a changing number in a name.
- The Tune panel finds constants by reading your compiled code. It misses constants reached through reflection.
- A changed constant lasts until the app restarts. Use "Copy as Java" to keep it.
- `kdash.gradle` builds Kalipso's real robot app (Android Gradle plugin 8.13.2, SDK 11.0). It hasn't been installed on a hub.
- After a hot reload, K Dash tunes the new code, but the "This OpMode" list stays the same until a full install.
