# Quickstart

A small FTC robot project with K Dash: a drive OpMode, a flywheel OpMode with constants you tune live, and their graphs. K Load is in the project but switched off.

**It builds. It has never run on a robot.** K Load's line is commented out until its open problems are fixed and checked (task T0 in [`HANDOFF.md`](../../HANDOFF.md)).

## You need

- Git, Node with npm, and a JDK, 17 or 21. If your Java is newer, point `JAVA_HOME` at one of those.
- Android Studio, or the Android SDK with `ANDROID_HOME` set and its licenses accepted.
- Internet for the first build.
- On Windows, run it in Git Bash.

## Build it

From the K Suite folder:

```bash
bash examples/quickstart/build.sh ~/my-robot
```

It downloads FIRST's FTC SDK 11.0 project into `~/my-robot`, adds the code in `TeamCode/` and K Dash, and builds the app. Without a folder name it uses `examples/quickstart/build/robot`.

Then open `~/my-robot` in Android Studio and change code there. Running the script again keeps your files. It only replaces the `ksuite/` it made, and builds. If there is a `ksuite/` it did not make, such as your own clone, it stops and deletes nothing.

## Set up the robot

In the Driver Station's configuration, name the motors `left`, `right` and `flywheel`. The flywheel needs its encoder cable.

Put the robot on blocks the first time, and follow [`dash/FIRST-RUN.md`](../../dash/FIRST-RUN.md) for K Dash.

- **Drive:** left stick drives, right stick turns. If a side runs backwards, change which motor is reversed in `Drive.java`.
- **Flywheel:** all its numbers start at zero. Open K Dash, set `kV` and a small `target` under Flywheel, and hold A to spin. It stops when you let go.

## Use your own project instead

Follow "Put it on your robot" in [`dash/README.md`](../../dash/README.md), then copy the Java files from `TeamCode/` here.
