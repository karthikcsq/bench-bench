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
                         **{k: m.get(k) for k in ("discrimination", "novelty", "reliability", "drift", "adoption")})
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


CHEAP_DIR = ROOT / "review" / "cheap"
CHEAP_MODEL = "sonnet"


def run_cheap(slug: str, log=print) -> Path:
    """The cheaper mode: the same audit run by a smaller model, on the same sample and commit."""
    from .audit_cc import run_audit_cc

    path = CHEAP_DIR / f"{slug}.json"
    if path.exists():
        return path
    stored = AuditResult.model_validate_json((ROOT / "results" / slug / "audit.json").read_text())
    audit, _ = run_audit_cc(load_card(slug), model=CHEAP_MODEL, log=log, tag="cheap", pin=stored.repo_commit)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(audit.model_dump_json(indent=2) + "\n")
    return path


def analyze_cheap() -> dict | None:
    """How the cheaper mode agrees with full runs, next to how two full runs agree with each other."""
    from . import store
    from .rubric import checklist
    from .scoring import _spearman, cohort_medians

    scored = {i.id for i in checklist() if i.scored}
    impute = cohort_medians([s for s in (store.load_scorecard(c.slug) for c in load_cards()) if s])
    rows = []
    for f in sorted(CHEAP_DIR.glob("*.json")):
        slug = f.stem
        cheap = AuditResult.model_validate_json(f.read_text())
        fulls = [AuditResult.model_validate_json(p.read_text()) for p in sorted((REPEAT_DIR / slug).glob("run*.json"))]
        if not fulls:
            continue
        c = {r.id: r.status for r in cheap.items}
        agree = []
        for full in fulls:
            s = {r.id: r.status for r in full.items}
            ids = [i for i in c if i in s and i in scored]
            agree.append(sum(c[i] == s[i] for i in ids) / len(ids))
        rows.append({"slug": slug, "same_status": sum(agree) / len(agree), "cost_usd": cheap.cost_estimate_usd,
                     "full_cost_usd": sum(x.cost_estimate_usd or 0 for x in fulls) / len(fulls),
                     "rating_cheap": _rating(slug, cheap, impute),
                     "rating_full": sum(_rating(slug, x, impute) for x in fulls) / len(fulls)})
    if not rows:
        return None
    gaps = [abs(r["rating_cheap"] - r["rating_full"]) for r in rows]
    return {"model": CHEAP_MODEL, "benchmarks": len(rows),
            "same_status": sum(r["same_status"] for r in rows) / len(rows),
            "mean_gap": sum(gaps) / len(gaps), "max_gap": max(gaps),
            "spearman": _spearman([r["rating_cheap"] for r in rows], [r["rating_full"] for r in rows]),
            "rows": rows}


PROMPT_DIR = ROOT / "review" / "prompt"


def run_variant(slug: str, log=print) -> Path:
    """The same audit with a reworded prompt and the checklist in reverse order, on the same sample and commit."""
    from .audit_cc import run_audit_cc

    path = PROMPT_DIR / f"{slug}.json"
    if path.exists():
        return path
    stored = AuditResult.model_validate_json((ROOT / "results" / slug / "audit.json").read_text())
    audit, _ = run_audit_cc(load_card(slug), log=log, tag="variant", pin=stored.repo_commit, variant=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(audit.model_dump_json(indent=2) + "\n")
    return path


def analyze_variant() -> dict | None:
    """Agreement and Rating spread between the reworded-prompt run and the standard runs, next to the spread
    between two standard runs."""
    from . import store
    from .rubric import checklist
    from .scoring import cohort_medians

    scored = {i.id for i in checklist() if i.scored}
    impute = cohort_medians([s for s in (store.load_scorecard(c.slug) for c in load_cards()) if s])
    rows = []
    for f in sorted(PROMPT_DIR.glob("*.json")):
        alt = AuditResult.model_validate_json(f.read_text())
        fulls = [AuditResult.model_validate_json(p.read_text()) for p in sorted((REPEAT_DIR / f.stem).glob("run*.json"))]
        if not fulls:
            continue
        c = {r.id: r.status for r in alt.items}
        agree = []
        for full in fulls:
            s = {r.id: r.status for r in full.items}
            ids = [i for i in c if i in s and i in scored]
            agree.append(sum(c[i] == s[i] for i in ids) / len(ids))
        ra = _rating(f.stem, alt, impute)
        rf = [_rating(f.stem, x, impute) for x in fulls]
        rows.append({"slug": f.stem, "same_status": sum(agree) / len(agree), "rating_variant": ra,
                     "rating_standard": sum(rf) / len(rf), "spread": max([ra, *rf]) - min([ra, *rf])})
    if not rows:
        return None
    return {"benchmarks": len(rows), "same_status": sum(r["same_status"] for r in rows) / len(rows),
            "mean_gap": sum(abs(r["rating_variant"] - r["rating_standard"]) for r in rows) / len(rows),
            "mean_spread": sum(r["spread"] for r in rows) / len(rows), "rows": rows}

