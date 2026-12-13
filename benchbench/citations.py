"""Citation counts from OpenAlex, used for checklist item U.7 instead of an auditor's search.

The auditors kept hitting Semantic Scholar rate limits, so U.7 was often left unsettled. OpenAlex
is open and needs no key. For an arXiv paper we read the arXiv DOI's record and any published
version with the same title, and keep the larger count. A missing count is unverified.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from datetime import date

from .models import AuditResult, BenchmarkCard, ItemResult, Status
from .rubric import ROOT

CACHE = ROOT / "research" / "citations" / "openalex.json"
THRESHOLD = 100


def _get(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "benchbench/0.1"})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())


def fetch(card: BenchmarkCard) -> dict:
    rec: dict = {"paper_url": card.paper_url, "count": None, "source": None, "checked": date.today().isoformat()}
    m = re.search(r"arxiv\.org/(?:abs|pdf|html)/(\d{4}\.\d{4,5})", card.paper_url or "")
    if not m:
        return rec
    url = f"https://api.openalex.org/works/doi:10.48550/arXiv.{m.group(1)}"
    try:
        w = _get(url)
    except Exception as e:  # noqa: BLE001 - recorded, not raised
        rec["error"] = str(e)[:120]
        return rec
    rec.update(count=w.get("cited_by_count"), source=url, title=w.get("title"))
    if rec.get("title"):
        q = urllib.parse.quote(rec["title"][:200])
        try:
            res = _get(f"https://api.openalex.org/works?filter=title.search:{q}&per-page=5&select=id,title,cited_by_count")
            same = [x for x in res["results"] if (x.get("title") or "").lower().strip() == rec["title"].lower().strip()]
            best = max(same, key=lambda x: x["cited_by_count"], default=None)
            if best and best["cited_by_count"] > (rec["count"] or 0):
                rec.update(count=best["cited_by_count"], source=best["id"])
        except Exception:  # noqa: BLE001
            pass
    time.sleep(0.2)
    return rec


def item_for(rec: dict) -> ItemResult:
    n = rec.get("count")
    if n is None:
        return ItemResult(
            id="U.7", status=Status.UNVERIFIABLE, evidence=[rec.get("source") or rec.get("paper_url") or "https://openalex.org"],
            note="We couldn’t verify how many papers cite the benchmark or its announcement.",
        )
    ok = n >= THRESHOLD
    return ItemResult(
        id="U.7", status=Status.PASS if ok else Status.FAIL, evidence=[rec["source"]],
        note=f"OpenAlex counts {n} citations on {rec['checked']}, {'at or above' if ok else 'below'} the threshold of {THRESHOLD}.",
    )


def apply(audit: AuditResult, rec: dict) -> AuditResult:
    new = item_for(rec)
    audit.items = [new if i.id == "U.7" else i for i in audit.items]
    if not any(i.id == "U.7" for i in audit.items):
        audit.items.append(new)
    return audit
