#!/usr/bin/env bash
# Checks that build.sh never deletes a folder it didn't make. Everything happens in a new folder, with
# stand-ins for npm, git and Gradle, so nothing is downloaded or built.
#   bash examples/quickstart/test.sh
set -u
here="$(cd "$(dirname "$0")" && pwd)"
top="$(mktemp -d "${TMPDIR:-/tmp}/quickstart test.XXXXXX")" || exit 1
trap 'rm -rf "${top:?}"' EXIT
mkdir -p "$top/bin" "$top/sdk"
for tool in npm node javac; do printf '#!/bin/sh\nexit 0\n' > "$top/bin/$tool"; done
# No test gets as far as downloading the FTC project.
printf '#!/bin/sh\nexit 1\n' > "$top/bin/git"
chmod +x "$top/bin/"*

# A stand-in K Suite, as small as build.sh needs.
suite() {
  mkdir -p "$1/examples/quickstart" "$1/dash/core/src" "$1/dash/android/src" "$1/dash/ui/dist" "$1/kload/core/src" "$1/kload/cli/src" "$1/kload/android/src"
  cp "$here/build.sh" "$1/examples/quickstart/"
  touch "$1/dash/kdash.gradle" "$1/kload/kload.gradle"
}
robot() { mkdir -p "$1"; printf '#!/bin/sh\nexit 0\n' > "$1/gradlew"; chmod +x "$1/gradlew"; }
run() { (cd "$1" && PATH="$top/bin:$PATH" ANDROID_HOME="$top/sdk" bash "$2" "$3") > "$top/out" 2>&1; }

bad=0
ok() { echo "ok  $1"; }
no() { echo "FAILED  $1"; sed 's/^/      /' "$top/out"; bad=1; }
# refused <name> <file that must survive> <folder to run in> <script> <project>
refused() {
  if run "$3" "$4" "$5"; then no "$1: it did not refuse"; elif [ ! -f "$2" ]; then no "$1: it deleted $2"; else ok "$1"; fi
}

suite "$top/suite"; other="$top/suite/examples/quickstart/build.sh"

robot "$top/a"; suite "$top/a/ksuite"; echo work > "$top/a/ksuite/mine.txt"
refused "a K Suite clone in the project is left alone" "$top/a/ksuite/mine.txt" "$top/a" ksuite/examples/quickstart/build.sh .
refused "also when another copy of the script runs" "$top/a/ksuite/mine.txt" "$top/a" "$other" .

robot "$top/b"; suite "$top/b/ksuite"; touch "$top/b/ksuite/.made-by-quickstart"; echo work > "$top/b/ksuite/mine.txt"
refused "the script never deletes the folder it is in, marked or not" "$top/b/ksuite/mine.txt" "$top/b" ksuite/examples/quickstart/build.sh .

mkdir -p "$top/c.part"; echo work > "$top/c.part/mine.txt"
refused "a .part folder it didn't make is left alone" "$top/c.part/mine.txt" "$top" "$other" "$top/c"

robot "$top/d"; suite "$top/elsewhere"; echo work > "$top/elsewhere/mine.txt"; ln -s "$top/elsewhere" "$top/d/ksuite"
refused "a link named ksuite is left alone" "$top/elsewhere/mine.txt" "$top" "$other" "$top/d"

mkdir -p "$top/e"; echo work > "$top/e/mine.txt"
refused "a folder without gradlew is not a robot project" "$top/e/mine.txt" "$top" "$other" "$top/e"
[ ! -e "$top/e/ksuite" ] && ok "and nothing is added to it" || no "it added ksuite/ to a folder that is not a robot project"

robot "$top/f"
if run "$top" "$other" "$top/f" && [ -f "$top/f/ksuite/.made-by-quickstart" ]; then ok "it marks the ksuite/ it makes"; else no "it did not mark the ksuite/ it made"; fi
touch "$top/f/ksuite/old"
if run "$top" "$other" "$top/f" && [ ! -e "$top/f/ksuite/old" ]; then ok "and replaces that one on the next run"; else no "a second run did not refresh its own ksuite/"; fi

mkdir -p "$top/g.part"; touch "$top/g.part/.made-by-quickstart" "$top/g.part/half"
run "$top" "$other" "$top/g"   # stops at the stand-in git
[ ! -e "$top/g.part/half" ] && ok "its own half-made .part is started again" || no "its own half-made .part stayed"

run "$top" "$other" "$top/h//"   # stops at the stand-in git
[ -d "$top/h.part" ] && [ ! -e "$top/h" ] && ok "a trailing slash does not put the .part folder inside the project" || no "with a trailing slash the .part folder went inside the project"

[ "$bad" = 0 ] && echo "ALL PASSED" || echo "SOMETHING FAILED"
exit "$bad"
