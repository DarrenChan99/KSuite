#!/usr/bin/env bash
# Breaks the real Java one rule at a time and requires the tests to notice.
# Usage: core/mutants.sh <classpath with junit> <compiled tests>
set -u
command -v timeout >/dev/null || timeout() { shift; "$@"; }   # Macs have no timeout
HERE="$(cd "$(dirname "$0")" && pwd)"; JUNIT="$1"; TESTS="$2"; W="$(mktemp -d)"
SRC="$HERE/src/main/java/com/kalipso/kload"
# name | file | exact text | replacement | and maybe a second pair
one() {
  local n="$1" f="$2"; mkdir -p "$W/$n/src" "$W/$n/out"; cp "$SRC"/*.java "$W/$n/src/"
  python3 - "$W/$n/src/$f" "${@:3}" <<'P' || { echo "  MUTANT $n: text not found, update mutants.sh"; echo x > "$W/$n/missed"; return; }
import sys
p,*rest=sys.argv[1:]; s=open(p).read()
for a,b in zip(rest[::2],rest[1::2]):
    if s.count(a)!=1: sys.exit(1)
    s=s.replace(a,b)
open(p,'w').write(s)
P
  javac -Xlint:-options --release 8 -d "$W/$n/out" "$W/$n"/src/*.java || { echo x > "$W/$n/missed"; return; }
  if timeout 300 java -Dkload.seed=1 -Dkload.lives=150 -cp "$W/$n/out:$TESTS:$JUNIT" com.kalipso.kload.AllTests > "$W/$n/log" 2>&1; then
    echo "  MISSED $n"; echo x > "$W/$n/missed"
  else echo "  broken on purpose, $n -> $(grep -m1 -oE 'FAILED [A-Za-z]+' "$W/$n/log" || echo 'FAILED (no answer)')"; fi
}
one no-file-sync   Engine.java 'fs.sync(staged);' '' &
one no-folder-sync Engine.java 'fs.syncDir(BUNDLES);' '' &
one state-in-place Engine.java 'fs.write(STATE_NEW, next.encode());' 'fs.write(STATE, next.encode()); fs.write(STATE_NEW, next.encode());' &
wait
one state-no-sync  Engine.java 'fs.sync(STATE_NEW);' '' &
one no-counting    Engine.java 'if (next.tries >= limit) {' 'if (false) {' &
one replay         Engine.java 'if (b.build <= state.highest) {' 'if (false) {' &
wait
one stale-libs     Engine.java 'if (!b.libs.equals(libs)) {' 'if (false) {' &
one trust-trial    Engine.java 'if (s.good) s.previous = s.current;' 's.previous = s.current;' &
one no-signature   Bundle.java 'if (signer == null) throw' 'if (false) throw' &
wait
# Two checks each compare the file hashes, so both have to go.
one no-hash        Bundle.java 'if (!Bytes.sha256(raw, at, length).equals(f[0])) throw' 'if (false) throw' \
                               'if (!Arrays.equals(manifest, manifest(build, libs, note, files))) {' 'if (false) {' &
one delete-early   Engine.java 'if (!f.equals(state.current) && !f.equals(state.previous) && !f.equals(state.pending)) {' 'if (!f.equals(state.current) && !f.equals(state.pending)) {' &
one write-when-broken Engine.java 'if (broken != null) return false;' '' &
one install-app-on-fallback Engine.java 's.current = s.previous;' 's.current = State.BASE;' &
one old-inbox      Desk.java   'if (!parts[1].equals(engine.app())) throw' 'if (false) throw' &
one confirm-needs-desk Watch.java 'trouble = "deploys are off, because the shared folder failed: " + e.getMessage();' 'return "deploys are off";' &
wait
MISSED=$(ls "$W"/*/missed 2>/dev/null | wc -l)
echo "COUNT broken Java variants caught: $((15 - MISSED)) of 15"
[ "$MISSED" = 0 ]
