#!/bin/sh
# Double-click me. Starts K Dash with a pretend robot and opens it in the browser.
cd "$(dirname "$0")" || exit 1
. ./java.sh
echo "Getting K Dash ready"
rm -rf build/dash; mkdir -p build/dash
find ../dash/core/src ../dash/sim/src dash/src -name '*.java' > build/dash.txt
"$J/javac" --release 11 -nowarn -Xlint:none -encoding UTF-8 -d build/dash @build/dash.txt || { [ -t 0 ] && read -r _; exit 1; }
exec "$J/java" -cp build/dash org.ksuite.tryit.TryDash ../dash/ui/dist "$@"
