"""Pin cited web pages: record a Wayback Machine snapshot for every URL an audit cites, asking the archive to take
one when none exists. Verdicts that rest on a page can then be checked against the page as the auditor saw it.
Written to research/citations/archive.json as {url: snapshot URL or null}."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request

from .audit_cc import _cited_urls
from .models import AuditResult
from .rubric import RESULTS_DIR, ROOT

PATH = ROOT / "research" / "citations" / "archive.json"
BLOCK = __import__("re").compile(r"karthikcsq|bench-bench", __import__("re").I)
UA = {"User-Agent": "Mozilla/5.0 (bench-bench citation archiver)"}


def _get(url: str, timeout: int = 60):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read().decode("utf-8", "ignore"), r.geturl()


def available(url: str, stamp: str) -> str | None:
    q = urllib.parse.urlencode({"url": url, "timestamp": stamp})
    for wait in (0, 5, 20):
        time.sleep(wait)
        try:
            body, _ = _get(f"https://archive.org/wayback/available?{q}")
            snap = json.loads(body).get("archived_snapshots", {}).get("closest")
            return snap["url"] if snap and snap.get("available") else None
        except Exception:
            continue
    return None


def save(url: str) -> str | None:
    for wait in (0, 30, 90):
        time.sleep(wait)
        try:
            _, final = _get(f"https://web.archive.org/save/{url}", timeout=180)
            return final if "/web/" in final else None
        except urllib.error.HTTPError:
            return None  # refused (anonymous Save Page Now often answers 520); waiting does not help
        except Exception:
            continue
    return None


def run(log=print, retry: bool = True) -> dict:
    """Pin every URL not yet pinned. With retry, URLs whose earlier attempt failed (null) are tried again."""
    done = json.loads(PATH.read_text()) if PATH.exists() else {}
    if retry:
        done = {u: v for u, v in done.items() if v is not None}
    todo: dict[str, str] = {}
    for f in sorted(RESULTS_DIR.glob("*/audit.json")):
        a = AuditResult.model_validate_json(f.read_text())
        for u in _cited_urls(a):
            if u not in done:
                todo.setdefault(u, a.created_at.strftime("%Y%m%d"))
    for f in sorted((ROOT / "research" / "citations" / "fetched").glob("*.json")):
        for u, t in json.loads(f.read_text()).items():
            if u not in done and not BLOCK.search(u):
                todo.setdefault(u, t[:10].replace("-", ""))
    log(f"{len(todo)} URLs to pin")
    for i, (u, stamp) in enumerate(sorted(todo.items())):
        snap = available(u, stamp) or save(u) or available(u, "")
        done[u] = snap
        time.sleep(4)  # stay under the archive's rate limit
        PATH.write_text(json.dumps(dict(sorted(done.items())), indent=0) + "\n")
        if i % 20 == 0:
            log(f"{i + 1}/{len(todo)}")
    PATH.write_text(json.dumps(dict(sorted(done.items())), indent=0) + "\n")
    return {"urls": len(done), "pinned": sum(v is not None for v in done.values())}
