"""Hooks for audit sessions.

pre (PreToolUse on WebFetch/WebSearch): refuse any fetch or search that names Bench-Bench, since its published
verdicts would be an answer key. Claude Code permission rules can block a whole domain but not one repository. Every
web search also leaves out the published site, whose pages search engines index, so a query that names only the
audited benchmark cannot return a verdict. With --self (Bench-Bench auditing itself), web searches also leave out
GitHub, where the verdicts live.

With --replay YYYYMMDD (reproducing a published audit), every web fetch is redirected to the Wayback Machine snapshot
recorded in research/citations/archive.json, or to the copy nearest that date when none was recorded, and web search is refused, so the session reads the web as the original audit saw it.

log (PostToolUse on WebFetch): append each fetched URL and the time to fetched.jsonl in the session folder, so every
page an auditor read, cited or not, can be archived afterwards.
"""

import json
import re
import sys
import time

BLOCKED = re.compile(r"karthikcsq|bench-bench|benchbench", re.I)
SITE_DOMAINS = ["benchbench.dev"]
SELF_BLOCKED_DOMAINS = ["github.com", "raw.githubusercontent.com", "githubusercontent.com", *SITE_DOMAINS]


def _snapshots() -> dict:
    from pathlib import Path

    p = Path(__file__).resolve().parents[1] / "research" / "citations" / "archive.json"
    try:
        return json.loads(p.read_text())
    except (OSError, ValueError):
        return {}


def pre(call: dict, self_audit: bool, replay: str | None = None) -> int:
    target = json.dumps(call.get("tool_input", {}))
    if BLOCKED.search(target):
        print("Bench-Bench's own verdicts are off limits during an audit.", file=sys.stderr)
        return 2
    if replay:
        if call.get("tool_name") == "WebSearch":
            print("This is a replay of a published audit: web search is off. Fetch the pages you need; they are "
                  "served from the archive as of the original audit date.", file=sys.stderr)
            return 2
        inp = dict(call.get("tool_input", {}))
        url = inp.get("url", "")
        if url and "web.archive.org" not in url:
            # The snapshot recorded for this page when the audit's citations were archived, if there is one;
            # otherwise Wayback's nearest copy to the audit date.
            inp["url"] = _snapshots().get(url) or f"https://web.archive.org/web/{replay}/{url}"
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow",
                                                 "updatedInput": inp}}))
        return 0
    if call.get("tool_name") == "WebSearch":
        inp = dict(call.get("tool_input", {}))
        if self_audit:
            inp.pop("allowed_domains", None)
        # An allow-list already excludes the site: naming it is refused above. Otherwise block it outright.
        if self_audit or not inp.get("allowed_domains"):
            blocked = SELF_BLOCKED_DOMAINS if self_audit else SITE_DOMAINS
            inp["blocked_domains"] = sorted(set(inp.get("blocked_domains") or []) | set(blocked))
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
    replay = sys.argv[sys.argv.index("--replay") + 1] if "--replay" in sys.argv else None
    return log(call) if mode == "log" else pre(call, "--self" in sys.argv, replay)


if __name__ == "__main__":
    sys.exit(main())
