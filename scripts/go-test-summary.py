"""Consume go test -json, retain failure diagnostics and fail CI on skipped cases."""
import json
import sys
from collections import Counter

counts = Counter()
for line in sys.stdin:
    event = json.loads(line)
    name, action = event.get("Test"), event["Action"]
    if name and action in ("pass", "skip", "fail"):
        counts[action] += 1
        if action != "pass":
            print(action, event["Package"], name)
    if action == "output":
        print(event["Output"], end="")
print("Go tests (including subtests):", dict(counts))
if not counts["pass"] or counts["skip"] or counts["fail"]:
    sys.exit(1)
