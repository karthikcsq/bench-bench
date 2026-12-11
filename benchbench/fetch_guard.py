"""PreToolUse hook for audit sessions: refuse web fetches of Bench-Bench's own published verdicts.

Claude Code permission rules can block a whole domain but not a path, and auditors need GitHub
for other benchmarks. This hook reads the tool call on stdin and exits 2 (block) when the URL
points at this project."""

import json
import re
import sys

BLOCKED = re.compile(r"karthikcsq|bench-bench", re.I)


def main() -> int:
    call = json.load(sys.stdin)
    target = json.dumps(call.get("tool_input", {}))
    if BLOCKED.search(target):
        print("Bench-Bench's own verdicts are off limits during an audit.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
