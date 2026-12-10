#!/usr/bin/env bash
# Runs every UI test suite in tests/suites against the app, several at once.
#   ./tests/run.sh               all suites, local copy (starts a server on :8765 if none is running)
#   ./tests/run.sh subtopics     only suites whose name contains "subtopics"
#   ./tests/run.sh --live        all suites against https://hemanthkumar2k1.github.io/prep-tracker/
#   ./tests/run.sh -j 1          one suite at a time (default: 6 in parallel; each gets its own browser)
# Needs playwright-cli (npm i -g @playwright/cli) and python3. GitHub calls are faked inside the suites.
set -u
cd "$(dirname "$0")/.."
PORT=8765; BASE="http://localhost:$PORT/"; LIVE_URL="https://hemanthkumar2k1.github.io/prep-tracker/"
LIVE=0; ONLY=""; JOBS=6
while [ $# -gt 0 ]; do case "$1" in
  --live) LIVE=1 ;; -j) shift; JOBS="${1:-6}" ;; -j*) JOBS="${1#-j}" ;;
  -h|--help) sed -n '2,7p' "$0"; exit 0 ;; *) ONLY="$1" ;; esac; shift; done
command -v playwright-cli >/dev/null || { echo "playwright-cli not found — npm i -g @playwright/cli"; exit 2; }
mkdir -p /tmp/prep-tracker-shots
if [ "$LIVE" = 0 ] && ! curl -s -o /dev/null "$BASE"; then
  python3 -m http.server "$PORT" >/tmp/prep-tracker-http.log 2>&1 & SRV=$!
  trap 'kill $SRV 2>/dev/null' EXIT; sleep 1
fi
TMP=$(mktemp -d); export TMP LIVE BASE LIVE_URL
START=$(date +%s)

# One suite: build its script, run it in its own browser session, save the output to $TMP/<name>.out
run_one() {
  f="$1"; n=$(basename "$f" .js); src="$f"; s="prep-tests-$n"
  if [ "$LIVE" = 1 ]; then sed "s#$BASE#$LIVE_URL#g" "$f" > "$TMP/$n.js"; src="$TMP/$n.js"; fi
  if [ "$n" != "mobile-app" ]; then { head -1 "$src"; cat tests/classic-layout.js; tail -n +2 "$src"; } > "$TMP/$n.c.js"; src="$TMP/$n.c.js"; fi
  if [ "$n" = "iphone" ]; then playwright-cli -s="$s" open --device="iPhone 15" >/dev/null 2>&1; else playwright-cli -s="$s" open >/dev/null 2>&1; fi
  playwright-cli -s="$s" --raw run-code --filename="$src" 2>&1 | tr -d '"\\' | sed 's/nPASS/\nPASS/g; s/nFAIL/\nFAIL/g' > "$TMP/$n.out"
  playwright-cli -s="$s" close >/dev/null 2>&1
  head=$(grep -Eo '^(\[[0-9]+\] )?[0-9]+/[0-9]+' "$TMP/$n.out" | head -1 | sed 's/^\[[0-9]*\] //')
  if grep -qE '^FAIL|### Error|^ERROR' "$TMP/$n.out" || [ -z "$head" ]; then printf '✗ %-34s %s\n' "$n" "${head:-error}"; else printf '✓ %-34s %s\n' "$n" "$head"; fi
}
export -f run_one

SUITES=()
for f in tests/suites/*.js; do n=$(basename "$f" .js); [ -n "$ONLY" ] && [[ "$n" != *"$ONLY"* ]] && continue; SUITES+=("$f"); done
[ ${#SUITES[@]} -gt 0 ] || { echo "No suites match \"$ONLY\""; exit 2; }
printf '%s\n' "${SUITES[@]}" | xargs -P "$JOBS" -I{} bash -c 'run_one "$1"' _ {}

# Summary in a stable order, with the first failing checks of each failed suite
pass=0; fail=0; checks=0; total=0; failed=()
for f in "${SUITES[@]}"; do
  n=$(basename "$f" .js); out=$(cat "$TMP/$n.out" 2>/dev/null)
  head=$(echo "$out" | grep -Eo '^(\[[0-9]+\] )?[0-9]+/[0-9]+' | head -1 | sed 's/^\[[0-9]*\] //')
  if [ -n "$head" ]; then checks=$((checks + ${head%/*})); total=$((total + ${head#*/})); fi
  if echo "$out" | grep -qE '^FAIL|### Error|^ERROR' || [ -z "$head" ]; then
    fail=$((fail + 1)); failed+=("$n"); echo "✗ $n"; echo "$out" | grep -E '^FAIL|Error|waiting for' | head -5 | sed 's/^/    /'
  else pass=$((pass + 1)); fi
done
rm -rf "$TMP"
echo; echo "$pass suites passed, $fail failed — $checks/$total checks in $(( $(date +%s) - START ))s ($JOBS at a time)"
[ "$fail" = 0 ] || { echo "Failed: ${failed[*]}"; exit 1; }
