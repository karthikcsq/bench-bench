"""A fresh random sample of verdicts for people to re-check by hand.

`benchbench people-sample` writes review/people/sample.json: 40 pass or fail verdicts drawn at random (fixed seed)
across all benchmarks, each with its check, evidence and note, and empty fields for a person's verdict. Once filled
in, `benchbench instrument` reports how often people agree with the auditor."""

from __future__ import annotations

import json
import random

from .models import Status
from .rubric import ROOT, checklist, load_cards
from . import store

PATH = ROOT / "review" / "people" / "sample.json"
SEED, N = 2027, 40


def sample() -> dict:
    if PATH.exists():
        return json.loads(PATH.read_text())
    text = {i.id: i.text for i in checklist() if i.scored}
    pool = []
    for c in load_cards():
        a = store.load_audit(c.slug)
        for r in a.items if a else []:
            if r.id in text and r.status in (Status.PASS, Status.FAIL) and not r.id.startswith("U."):
                pool.append({"slug": c.slug, "benchmark": c.name, "repo": c.repo_url, "paper": c.paper_url,
                             "commit": a.repo_commit, "check": r.id, "text": text[r.id], "auditor": r.status.value,
                             "evidence": r.evidence, "note": r.note, "person": None, "person_note": "",
                             "reviewer": ""})
    rows = sorted(random.Random(SEED).sample(pool, N), key=lambda x: (x["slug"], x["check"]))
    out = {"instructions": "For each row, open the evidence (and anything else you need) and set person to pass "
                           "or fail for the check as worded, without trusting the auditor's note. Put your name in "
                           "reviewer. Leave person null for rows you did not review.",
           "seed": SEED, "rows": rows}
    PATH.parent.mkdir(parents=True, exist_ok=True)
    PATH.write_text(json.dumps(out, indent=1) + "\n")
    return out


def agreement() -> dict | None:
    if not PATH.exists():
        return None
    records = json.loads(PATH.read_text())["rows"]
    # The public snapshot omits reviewer identities and free-text notes.
    published = PATH.with_name("verdicts.json")
    if published.exists() and not any(r.get("person") for r in records):
        votes = json.loads(published.read_text())
        for r in records:
            r["person"] = votes.get(f"{r['slug']}/{r['check']}")
    rows = [r for r in records if r.get("person") in ("pass", "fail")]
    return {"sampled": len(records), "reviewed": len(rows),
            "agreement": sum(r["person"] == r["auditor"] for r in rows) / len(rows) if rows else None}


def blind_sample() -> dict:
    """Hold out the first round and hide verdicts, selected citations and auditor notes."""
    frozen = PATH.with_name("round-two.json")
    if frozen.exists():
        return json.loads(frozen.read_text())
    from .releases import successors

    seen = {(r["slug"], r["check"]) for r in sample()["rows"]}
    cards = load_cards()
    archived = successors({c.slug for c in cards})
    rules = {i.id: i.text for i in checklist() if i.scored and not i.id.startswith("U.")}
    pool = []
    for card in cards:
        if card.slug in archived or not (audit := store.load_audit(card.slug)):
            continue
        for item in audit.items:
            if item.id not in rules or (card.slug, item.id) in seen or item.status not in (Status.PASS, Status.FAIL):
                continue
            pool.append({"slug": card.slug, "benchmark": card.name, "check": item.id,
                         "text": rules[item.id], "repo": card.repo_url, "commit": audit.repo_commit,
                         "paper": card.paper_url,
                         "person": None, "evidence": []})
    rows = random.Random(2028).sample(pool, N)
    return {"instructions": "Use original sources only. Do not consult Bench-Bench reports. "
            "Set person to pass, fail or unsure and cite the source in evidence. "
            "Use unsure when the available evidence cannot settle the check.",
            "seed": 2028, "rows": rows}
