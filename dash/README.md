# K Dash

A live dashboard for an FTC robot. Graphs in the middle, tools on the sides, logs when you want them.

**Tested on a simulated robot. Not run on a Control Hub yet.**

## Try it without a robot

```bash
cd dash/ui && npm install && cd ../agent && npm install && cd .. && ./check.sh
```

```bash
java -cp build/classes org.firstinspires.ftc.teamcode.sim.Main
```

Open http://localhost:8003. The flywheel uses kS, kV and kA measured on Kalipso's wheel. The dip when a ball goes through is invented.

## Put it on your robot

1. Build the page once: `cd dash/ui && npm install && npm run build`
2. Add this to the bottom of `TeamCode/build.gradle`, with your own path:

```groovy
apply from: '../ksuite/dash/kdash.gradle'
```

3. Send numbers from any OpMode:

```java
KDash.put("target", target);
KDash.put("speed", speed);
KDash.update();   // once per loop
```

4. Make constants tunable. **Already using `@Config` (FTC Dashboard) or `@Configurable` (Panels)? Skip this, K Dash reads both.** Otherwise:

```java
@KTune
public class Flywheel {
    public static double kS = 0.176, kV = 0.0125;
}
```

## Open it

| How | Address | Laptop internet |
| --- | --- | --- |
| Robot Wi-Fi | `http://192.168.43.1:8003` | No |
| USB cable | `adb forward tcp:8003 tcp:8003`, then `http://localhost:8003` | Yes |

Use USB when you want your agent. Claude needs the internet, and the robot's Wi-Fi has none.

## Connect your agent

```bash
claude mcp add k-dash -- node "$PWD/dash/agent/server.mjs"
```

Ask it for the K Dash code, type that into the Agent panel, then tell it to wait for K Dash questions. Waiting is one long call, so it doesn't use tokens. After 25 quiet minutes it stops. Say "check K Dash" to start again.

No connection, or another agent? The arrow next to Copy to agent has two choices:

- **Logs** puts the last run and its log in the prompt. It works in any chat.
- **Folder** is shorter. It names your code folder and tells the agent how to pull the full log from the hub.

## Logs

K Dash reads the app's own Android log, so `Log.d` and `RobotLog` lines show up without any change. Android and FTC system lines are hidden unless they report a problem. Lines that differ only in numbers are thinned to about two a second on the hub, with a count, so a loop that prints thousands of lines doesn't fill the connection. The full log is still in `/sdcard/FIRST/matchlogs`.

## What the agent can do

It can read signals, constants and logs, and suggest a change. **It can't change a constant or start an OpMode.** The robot refuses both.

## Before a match

Run the "K Dash on/off" OpMode and turn it off. FTC rule R704 doesn't allow this kind of streaming on the robot's network at competitions. Read the current manual yourself.

## Limits

- Reading the hub's log is tested with a stand-in program, not on a hub.
- The list of system tags comes from Kalipso's logs. A tag from a library they don't use will show as yours. Add it in `dash/agent/logs.mjs`.
- The Tune panel finds constants by reading your compiled code. It misses constants reached through reflection.
- A changed constant lasts until the app restarts. Use "Copy as Java" to keep it.
- `kdash.gradle` builds Kalipso's real robot app (Android Gradle plugin 8.13.2, SDK 11.0). It hasn't been installed on a hub.
- After a hot reload, K Dash tunes the new code, but the "This OpMode" list stays the same until a full install.
