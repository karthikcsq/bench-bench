"""Repeated audits: the same auditor, prompt and inputs run twice on a random sample of benchmarks,
to measure how much verdicts and Ratings change from run to run."""

from __future__ import annotations

import json
import random
from pathlib import Path

from .models import AuditResult, Status
from .rubric import ROOT, load_card, load_cards

REPEAT_DIR = ROOT / "review" / "repeat"
SEED = 2026
N_BENCHMARKS = 8
RUNS = 2


def sample() -> list[str]:
    """Benchmarks drawn at random with a fixed seed, from those with an audit."""
    slugs = sorted(c.slug for c in load_cards() if (ROOT / "results" / c.slug / "audit.json").exists())
    return sorted(random.Random(SEED).sample(slugs, N_BENCHMARKS))


def run(slug: str, i: int, log=print) -> Path:
    from .audit_cc import run_audit_cc

    path = REPEAT_DIR / slug / f"run{i}.json"
    if path.exists():
        return path
    # Pinned to the commit of the stored audit, so every run reads the same code.
    stored = AuditResult.model_validate_json((ROOT / "results" / slug / "audit.json").read_text())
    audit, _ = run_audit_cc(load_card(slug), log=log, tag=f"run{i}", pin=stored.repo_commit)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(audit.model_dump_json(indent=2) + "\n")
    return path


def _rating(slug: str, audit: AuditResult, impute: dict) -> float | None:
    from . import store
    from .scoring import build_scorecard, composite

    m_path = ROOT / "results" / slug / "metrics.json"
    m = json.loads(m_path.read_text()) if m_path.exists() else {}
    sc = build_scorecard(load_card(slug), audit=audit, probes=store.load_probes(slug),
                         **{k: m.get(k) for k in ("discrimination", "novelty", "reliability", "drift")})
    return composite(sc.axes, impute)["composite"]


def analyze() -> dict:
    """Agreement between runs on the same benchmark, and how far the Rating moves."""
    from . import store
    from .rubric import checklist
    from .scoring import cohort_medians

    scored = {i.id for i in checklist() if i.scored}
    impute = cohort_medians([s for s in (store.load_scorecard(c.slug) for c in load_cards()) if s])
    rows, same, decided_same, n = [], 0, 0, 0
    for d in sorted(p for p in REPEAT_DIR.glob("*") if p.is_dir()):
        runs = [AuditResult.model_validate_json(f.read_text()) for f in sorted(d.glob("run*.json"))]
        if len(runs) < 2:
            continue
        a, b = ({r.id: r.status for r in x.items} for x in runs[:2])
        ids = [i for i in a if i in b and i in scored]
        agree = sum(a[i] == b[i] for i in ids)
        credit = sum((a[i] == Status.PASS) == (b[i] == Status.PASS) for i in ids)
        n += len(ids)
        same += agree
        decided_same += credit
        ratings = [_rating(d.name, r, impute) for r in runs[:2]]
        rows.append({
            "slug": d.name, "checks": len(ids), "same_status": agree / len(ids), "same_credit": credit / len(ids),
            "ratings": ratings,
            "spread": abs(ratings[0] - ratings[1]) if None not in ratings else None,
        })
    spreads = [r["spread"] for r in rows if r["spread"] is not None]
    return {
        "seed": SEED, "benchmarks": len(rows), "checks": n,
        "same_status": same / n if n else None,
        "same_credit": decided_same / n if n else None,
        "mean_spread": sum(spreads) / len(spreads) if spreads else None,
        "max_spread": max(spreads) if spreads else None,
        "rows": rows,
    }
