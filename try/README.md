# Try K Dash and K Load

Double-click one. It opens in your browser. You need Java 11 or newer, and Android Studio already brings one. Close the window to stop it.

| | Mac or Linux | Windows |
| --- | --- | --- |
| K Dash | `Try K Dash.command` | `Try K Dash.bat` |
| K Load | `Try K Load.command` | `Try K Load.bat` |

Both use a pretend robot. The Windows files have not been run on Windows yet.

**Clone the repo, don't download the zip.** A Mac blocks files from a downloaded zip.

## K Dash

Press Init, then Start. Then drag a signal onto a graph or change a number in Tune. The dashboard is the real one. The robot isn't.

## K Load

Pick some code, press **Send code**, and try to break it: crash the app, pull the power or cut the Wi-Fi while it sends. The send command and the part that decides which code runs are the real ones. Android, adb and the SDK are pretend. Its files and the logs of each send are in `~/.kload/test-page`.

It compiles and runs what you type on your own computer, so only paste code you trust. The page answers only to this computer.

## K Dash on a real robot

It builds into the FTC SDK 11.0 app. **It has never run on a hub**, so put the robot on blocks the first time. You don't need Node, the page is already built.

1. Clone this repo next to your robot project, and name the folder `ksuite`.
2. Add this to the bottom of `TeamCode/build.gradle`:

```groovy
apply from: '../../ksuite/dash/kdash.gradle'
```

3. In your OpMode's loop, send a number:

```java
KDash.put("speed", speed);
KDash.update();
```

4. Press Run in Android Studio, join the robot's Wi-Fi, and open `http://192.168.43.1:8003`.

To take it out again, delete that line and the `KDash` calls.

## K Load on a real robot

**It has never run on a hub.** The problems in task T0 of [`HANDOFF.md`](../HANDOFF.md) are fixed and reviewed on a laptop, except one: Gradle's configuration cache must stay off. The first try needs the robot on blocks and a person beside it. Follow [first time on a hub](../site/content/docs/kload/first-time.mdx).
