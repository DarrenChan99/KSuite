#!/usr/bin/env bash
# Gets the FTC SDK classes that the robot side compiles against, into build/ftc. A file with the wrong hash is never used.
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p build/ftc; cd build/ftc
M=https://maven-central.storage-download.googleapis.com/maven2 # Google's official mirror of Maven Central
sha() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }
get() { [ -f "$1" ] && [ "$(sha "$1")" = "$2" ] && return; curl -fsSL -o "$1.part" "$3"; [ "$(sha "$1.part")" = "$2" ] || { echo "$1 has the wrong hash"; exit 1; }; mv "$1.part" "$1"; }
get android.jar 6eb4a8049ff343cace89469441215ee14a1ee90295059729ece51821c078248d "$M/org/robolectric/android-all/7.1.0_r7-robolectric-r1/android-all-7.1.0_r7-robolectric-r1.jar"
while read -r name hash; do
  get "$name.aar" "$hash" "$M/org/firstinspires/ftc/$name/11.0.0/$name-11.0.0.aar"
  mkdir -p "$name"; (cd "$name" && jar xf "../$name.aar")
done <<'L'
FtcCommon f60d92200b1fc73fe145e8300b5b04a52e1f9d9100f6945aba95ff68681076ff
Hardware 93b26e0b5dd88f2485273a766b17d74516624047eb52c85665bec0598773457e
RobotCore 27561eec9519ef3738299a4fc082f357da750cf8e424eb7e9b1b8f16e1ac1074
RobotServer 1af42a2f6cadac040234024e59c130b3d5e41ac12a259e6c92b258c5708ba149
L
