#!/usr/bin/env bash
# Makes a robot project with K Dash (K Load is there, switched off) and builds its app. Nothing is installed on a robot.
#   bash examples/quickstart/build.sh [new-project-folder]
# The first run makes the project: FIRST's FtcRobotController, the TeamCode here, and K Suite inside it.
# Later runs keep your files and only refresh ksuite/ before building.
# It only ever replaces a ksuite/ or .part folder that it made itself, which it marks with a file.
set -eu
here="$(cd "$(dirname "$0")" && pwd -P)"
repo="$(cd "$here/../.." && pwd -P)"
project="${1:-$here/build/robot}"
# "my-robot/" would put my-robot.part inside the project.
while [ "$project" != "${project%/}" ] && [ "$project" != / ]; do project="${project%/}"; done
# FTC SDK 11.0 (Gradle 8.9, Android Gradle plugin 8.7.0), pinned to the commit its v11.0 tag names.
sdk=40bc118a401cc9a6814d0eda0121b9fbca052337
marker=.made-by-quickstart

# Before anything is changed: both of these get deleted and made again.
for dir in "$project/ksuite" "$project.part"; do
  [ -e "$dir" ] || [ -L "$dir" ] || continue
  if [ -L "$dir" ] || [ ! -f "$dir/$marker" ]; then
    echo "Stopped: $dir is already there and this script did not make it, so it will not delete it."
    echo "If it is your own K Suite clone, keep it: follow \"Put it on your robot\" in dash/README.md instead. Or give another folder."
    exit 1
  fi
  case "$here/" in "$(cd "$dir" && pwd -P)"/*) echo "Stopped: this script is inside $dir, which it would delete. Run the one in another copy of K Suite."; exit 1 ;; esac
done
if [ -e "$project" ] && [ ! -f "$project/gradlew" ]; then
  echo "Stopped: $project is there but has no gradlew, so it is not a robot project. Give a new folder name."; exit 1
fi

for tool in git javac node npm; do
  command -v "$tool" >/dev/null || [ -x "${JAVA_HOME:-}/bin/$tool" ] || { echo "Install $tool first. See the README next to this script."; exit 1; }
done
if [ -z "${ANDROID_HOME:-}" ] && [ ! -f "$project/local.properties" ]; then
  for dir in "$HOME/Library/Android/sdk" "$HOME/Android/Sdk" "${LOCALAPPDATA:-}/Android/Sdk"; do
    if [ -d "$dir" ]; then export ANDROID_HOME="$dir"; break; fi
  done
  [ -n "${ANDROID_HOME:-}" ] || { echo "No Android SDK found. Install Android Studio, or set ANDROID_HOME."; exit 1; }
fi

if [ ! -d "$project" ]; then
  new="$project.part"
  rm -rf "$new"; mkdir -p "$new"; touch "$new/$marker"
  git -C "$new" init -q
  # Windows line endings would break the gradlew script.
  git -C "$new" config core.autocrlf false
  git -C "$new" fetch -q --depth 1 https://github.com/FIRST-Tech-Challenge/FtcRobotController "$sdk"
  git -C "$new" checkout -q FETCH_HEAD
  cp -R "$here/TeamCode/." "$new/TeamCode/"
  # FIRST's .gitignore has no newline at its end.
  printf '\nksuite/\n' >> "$new/.gitignore"
  cat >> "$new/TeamCode/build.gradle" <<'GRADLE'

apply from: '../ksuite/dash/kdash.gradle'
// K Load is off until its open problems are fixed and checked (task T0 in K Suite's HANDOFF.md).
// apply from: '../ksuite/kload/kload.gradle'
GRADLE
  rm "$new/$marker"
  mv "$new" "$project"
fi

(cd "$repo/dash/ui" && npm ci --no-fund --no-audit && npm run build)

# The same layout as cloning K Suite into the project, without its history and tests.
ks="$project/ksuite"
rm -rf "$ks"
mkdir -p "$ks"; touch "$ks/$marker"
mkdir -p "$ks/dash/core" "$ks/dash/android" "$ks/dash/ui" "$ks/kload/core" "$ks/kload/cli" "$ks/kload/android"
cp "$repo/dash/kdash.gradle" "$ks/dash/"
cp -R "$repo/dash/core/src" "$ks/dash/core/"
cp -R "$repo/dash/android/src" "$ks/dash/android/"
cp -R "$repo/dash/ui/dist" "$ks/dash/ui/"
cp "$repo/kload/kload.gradle" "$ks/kload/"
for part in core cli android; do cp -R "$repo/kload/$part/src" "$ks/kload/$part/"; done

cd "$project"
./gradlew :TeamCode:assembleDebug
echo
echo "Built $project/TeamCode/build/outputs/apk/debug/TeamCode-debug.apk"
echo "Open $project in Android Studio to change code and install it."
