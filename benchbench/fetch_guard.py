"""Hooks for audit sessions.

pre (PreToolUse on WebFetch/WebSearch): refuse any fetch or search that names Bench-Bench, since its published
verdicts would be an answer key. Claude Code permission rules can block a whole domain but not one repository. With
--self (Bench-Bench auditing itself), web searches also leave out GitHub, where the verdicts live.

log (PostToolUse on WebFetch): append each fetched URL and the time to fetched.jsonl in the session folder, so every
page an auditor read, cited or not, can be archived afterwards.
"""

import json
import re
import sys
import time

BLOCKED = re.compile(r"karthikcsq|bench-bench|benchbench", re.I)
SELF_BLOCKED_DOMAINS = ["github.com", "raw.githubusercontent.com", "githubusercontent.com"]


def pre(call: dict, self_audit: bool) -> int:
    target = json.dumps(call.get("tool_input", {}))
    if BLOCKED.search(target):
        print("Bench-Bench's own verdicts are off limits during an audit.", file=sys.stderr)
        return 2
    if self_audit and call.get("tool_name") == "WebSearch":
        inp = dict(call.get("tool_input", {}))
        inp.pop("allowed_domains", None)
        inp["blocked_domains"] = sorted(set(inp.get("blocked_domains") or []) | set(SELF_BLOCKED_DOMAINS))
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow",
                                                 "updatedInput": inp}}))
    return 0


def log(call: dict) -> int:
    url = (call.get("tool_input") or {}).get("url")
    if url:
        with open("fetched.jsonl", "a") as f:
            f.write(json.dumps({"url": url, "time": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}) + "\n")
    return 0


def main() -> int:
    call = json.load(sys.stdin)
    mode = sys.argv[1] if len(sys.argv) > 1 else "pre"
    return log(call) if mode == "log" else pre(call, "--self" in sys.argv)


if __name__ == "__main__":
    sys.exit(main())
