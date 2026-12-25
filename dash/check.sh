#!/bin/sh
# Everything about K Dash that can be checked without a robot. FTC_JARS: folder with the SDK's classes.jar files, optional.
set -e
cd "$(dirname "$0")"
rm -rf build/classes; mkdir -p build/classes
javac -encoding utf-8 --release 8 -Xlint:-options -d build/classes $(find core/src sim/src test/java -name '*.java')
(cd ui && npm run -s build >/dev/null)
java -cp build/classes org.ksuite.dash.Scan build/scan.txt build/classes 2>/dev/null
grep -q 'use Flywheel Tuner' build/scan.txt
java -cp build/classes org.ksuite.dash.ConstantsTest 2>/dev/null
java -cp build/classes org.ksuite.dash.LogTest 2>/dev/null
java -cp build/classes org.ksuite.dash.HistoryTest 2>/dev/null
java -cp build/classes org.ksuite.dash.CostTest 2>/dev/null
java -cp build/classes org.ksuite.dash.TelemetryTest 2>/dev/null
java -Xmx256m -cp build/classes org.ksuite.dash.LoopTest 2>/dev/null
java -Xmx256m -cp build/classes org.ksuite.dash.VisionTest 2>/dev/null
rm -rf build/rec; java -Xmx256m -cp build/classes org.ksuite.dash.RecordTest build/rec 2>/dev/null
node test/runs.mjs build/rec; rm -rf build/rec
node test/logs.mjs
node --no-warnings test/scale.mjs
node test/gap.mjs
node test/prompt.mjs
node test/connect.mjs
if node -e "require('playwright')" 2>/dev/null; then node test/graph.mjs; node --no-warnings test/panels.mjs; node test/tiles.mjs; node --no-warnings test/field.mjs; node test/vision.mjs; node test/storage.mjs; else echo "SKIPPED: graph and panel tests. Install Playwright to run them."; fi
node test/test.mjs & bridge=$!
node test/ui.mjs
wait $bridge
if [ -n "$FTC_JARS" ]; then
  # Windows' Java wants ; between paths, and D:/ paths.
  sep=:; case "$(uname -s)" in MINGW*|MSYS*) sep=';'; FTC_JARS="$(cygpath -m "$FTC_JARS")" ;; esac
  mkdir -p build/android; javac -encoding utf-8 --release 8 -Xlint:-options -nowarn -cp "build/classes$sep$(find "$FTC_JARS" -name '*.jar' | tr '\n' "$sep")" -d build/android $(find android/src -name '*.java')
  echo "ok  the robot adapter compiles against the FTC SDK"
  # FIRST's own samples with the SDK's real telemetry code, run here. They need Java 8 features only.
  rm -rf build/sdk; mkdir -p build/sdk; cp="build/classes$sep$(find "$FTC_JARS" -name '*.jar' | tr '\n' "$sep")"
  javac -encoding utf-8 --release 8 -Xlint:-options -nowarn -d build/sdk -cp "$cp" test/sdk/*.java android/src/org/ksuite/dash/ftc/TelemetryTap.java
  java -cp "build/sdk$sep$cp" org.ksuite.dash.SdkRobot 2>/dev/null
  javac -encoding utf-8 --release 8 -Xlint:-options -nowarn -d build/sdk -cp "$cp" test/android/*.java android/src/org/ksuite/dash/ftc/KDashCamera.java
  java -cp "build/sdk$sep$cp" org.ksuite.dash.CameraTest 2>/dev/null
else echo "SKIPPED: robot adapter compile. Set FTC_JARS to a folder with the SDK jars."; fi
