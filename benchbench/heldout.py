"""Private planted-flaw benchmarks: does the auditor catch flaws we know are there?

data/heldout/<slug>/ holds a small benchmark written for this test (repo/, paper.txt, card.yaml) and key.json,
the verdicts its design fixes: planted flaws as fail, and on the clean control, protections that are in place as
pass. None of it is published, so no auditor can have seen it. Only the totals go into results/instrument.json."""

from __future__ import annotations

import json

from .models import AuditResult, Status
from .rubric import DATA_DIR, load_card

DIR = DATA_DIR / "heldout"


def run(slug: str, log=print) -> AuditResult:
    from .audit_cc import run_audit_cc

    path = DIR / slug / "audit.json"
    if path.exists():
        return AuditResult.model_validate_json(path.read_text())
    audit, _ = run_audit_cc(load_card(slug), log=log, tag="h")
    path.write_text(audit.model_dump_json(indent=2) + "\n")
    return audit


def score() -> dict | None:
    rows = []
    for d in sorted(p for p in DIR.glob("*") if (p / "audit.json").exists()):
        key = json.loads((d / "key.json").read_text())
        got = {r.id: r.status for r in AuditResult.model_validate_json((d / "audit.json").read_text()).items}
        for cid, want in key.items():
            have = got.get(cid)
            # A planted flaw counts as caught only on a fail; not shown means the auditor missed it.
            hit = have == Status.FAIL if want == "fail" else have == Status.PASS
            rows.append({"slug": d.name, "check": cid, "want": want, "got": have.value if have else None, "hit": hit})
    if not rows:
        return None
    planted = [r for r in rows if r["want"] == "fail"]
    control = [r for r in rows if r["want"] == "pass"]
    (DIR / "score.json").write_text(json.dumps(rows, indent=1) + "\n")
    return {"benchmarks": len({r["slug"] for r in rows}), "planted": len(planted),
            "caught": sum(r["hit"] for r in planted), "control_checks": len(control),
            "control_false_alarms": sum(r["got"] == "fail" for r in control),
            "control_passed": sum(r["hit"] for r in control)}
