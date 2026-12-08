#!/usr/bin/env bash
# Runs every UI test suite in tests/suites against the app.
#   ./tests/run.sh               all suites, local copy (starts a server on :8765 if none is running)
#   ./tests/run.sh subtopics     only suites whose name contains "subtopics"
#   ./tests/run.sh --live        all suites against https://hemanthkumar2k1.github.io/prep-tracker/
# Needs playwright-cli (npm i -g @playwright/cli) and python3. GitHub calls are faked inside the suites.
set -u
cd "$(dirname "$0")/.."
PORT=8765; BASE="http://localhost:$PORT/"; LIVE_URL="https://hemanthkumar2k1.github.io/prep-tracker/"
LIVE=0; ONLY=""
for a in "$@"; do case "$a" in --live) LIVE=1 ;; -h|--help) sed -n '2,6p' "$0"; exit 0 ;; *) ONLY="$a" ;; esac; done
command -v playwright-cli >/dev/null || { echo "playwright-cli not found — npm i -g @playwright/cli"; exit 2; }
mkdir -p /tmp/prep-tracker-shots
if [ "$LIVE" = 0 ] && ! curl -s -o /dev/null "$BASE"; then
  python3 -m http.server "$PORT" >/tmp/prep-tracker-http.log 2>&1 & SRV=$!
  trap 'kill $SRV 2>/dev/null' EXIT; sleep 1
fi
TMP=$(mktemp -d); pass=0; fail=0; checks=0; total=0; failed=()
for f in tests/suites/*.js; do
  n=$(basename "$f" .js); [ -n "$ONLY" ] && [[ "$n" != *"$ONLY"* ]] && continue
  src="$f"; if [ "$LIVE" = 1 ]; then sed "s#$BASE#$LIVE_URL#g" "$f" > "$TMP/$n.js"; src="$TMP/$n.js"; fi
  if [ "$n" != "mobile-app" ]; then { head -1 "$src"; cat tests/classic-layout.js; tail -n +2 "$src"; } > "$TMP/$n.c.js"; src="$TMP/$n.c.js"; fi
  if [ "$n" = "iphone" ]; then playwright-cli -s=prep-tests open --device="iPhone 15" >/dev/null 2>&1; else playwright-cli -s=prep-tests open >/dev/null 2>&1; fi
  out=$(playwright-cli -s=prep-tests --raw run-code --filename="$src" 2>&1 | tr -d '"\\' | sed 's/nPASS/\nPASS/g; s/nFAIL/\nFAIL/g')
  playwright-cli -s=prep-tests close >/dev/null 2>&1
  head=$(echo "$out" | grep -Eo '^(\[[0-9]+\] )?[0-9]+/[0-9]+' | head -1 | sed 's/^\[[0-9]*\] //')
  if [ -n "$head" ]; then checks=$((checks + ${head%/*})); total=$((total + ${head#*/})); fi
  if echo "$out" | grep -qE '^FAIL|### Error|^ERROR' || [ -z "$head" ]; then
    fail=$((fail + 1)); failed+=("$n"); printf '✗ %-34s %s\n' "$n" "${head:-error}"
    echo "$out" | grep -E '^FAIL|Error|waiting for' | head -5 | sed 's/^/    /'
  else
    pass=$((pass + 1)); printf '✓ %-34s %s\n' "$n" "$head"
  fi
done
rm -rf "$TMP"
echo; echo "$pass suites passed, $fail failed — $checks/$total checks"
[ "$fail" = 0 ] || { echo "Failed: ${failed[*]}"; exit 1; }
