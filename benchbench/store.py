"""Read and write per-benchmark results and the site's leaderboard.json."""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

from .releases import BY_CARD, successors
from .models import AuditResult, BenchmarkCard, ProbeReport, Scorecard
from .rubric import AXES, RESULTS_DIR, SHORTCUT_CHECKS, categories, checklist
from .scoring import GATE_THRESHOLD, cohort_medians
from .decisions import _vetting, decisions_for
from .rubric import documented_only, effective_status

# Marks Bench-Bench data so it can be filtered from training corpora. See LICENSE-DATA.md.
CANARY = "BENCH-BENCH CANARY f82a03b8-54a4-4853-8561-8aed075498d1"

# Plain names for the site. Keys match rubric.AXES.
AXIS_ABBR = {
    "outcome_validity": "Grading",
    "task_validity": "Tasks",
    "construct_validity": "Claim",
    "reporting": "Reproducible",
    "discriminative_power": "Headroom",
    "reliability": "Reliable",
    "novelty": "Novelty",
    "usefulness": "Adoption",
    "contamination": "Leak-proof",
}

AXIS_LABELS = {
    "outcome_validity": ("Grading", "A pass means the task was solved."),
    "task_validity": ("Tasks", "The tasks are correct and solvable."),
    "construct_validity": ("Claim", "It measures the skill it says it measures."),
    "reporting": ("Reproducible", "Others can rerun it and read the results."),
    "discriminative_power": ("Headroom", "It still has room above today's best models."),
    "reliability": ("Reliable", "Its scores are precise enough to rank today's models."),
    "novelty": ("Novelty", "It tells you something other benchmarks don't."),
    "usefulness": ("Adoption", "Labs and evaluators use it."),
    "contamination": ("Leak-proof", "Its answers are unlikely to be in training data."),
}


def _dir(slug: str, root: Path) -> Path:
    d = root / slug
    d.mkdir(parents=True, exist_ok=True)
    return d


def save(obj, slug: str, name: str, root: Path = RESULTS_DIR) -> Path:
    path = _dir(slug, root) / f"{name}.json"
    path.write_text(obj.model_dump_json(indent=2) + "\n")
    return path


def load_audit(slug: str, root: Path = RESULTS_DIR) -> AuditResult | None:
    p = root / slug / "audit.json"
    return AuditResult.model_validate_json(p.read_text()) if p.exists() else None


def load_probes(slug: str, root: Path = RESULTS_DIR) -> ProbeReport | None:
    p = root / slug / "probes.json"
    return ProbeReport.model_validate_json(p.read_text()) if p.exists() else None


def load_scorecard(slug: str, root: Path = RESULTS_DIR) -> Scorecard | None:
    p = root / slug / "scorecard.json"
    return Scorecard.model_validate_json(p.read_text()) if p.exists() else None


def leaderboard(cards: list[BenchmarkCard], root: Path = RESULTS_DIR) -> dict:
    rows = []
    scorecards = [sc for sc in (load_scorecard(c.slug, root) for c in cards) if sc is not None]
    by_slug = {sc.slug: sc for sc in scorecards}
    archived = successors(by_slug)
    for card in cards:
        sc = by_slug.get(card.slug)
        if sc is not None:
            rows.append(_row(card, sc, archived, root))
    rows.sort(key=lambda r: (r["composite"] is None, -(r["composite"] or 0), r["name"]))
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "medians": cohort_medians(scorecards),
        "self_audit": _self_audit(root),
        "gate_threshold": GATE_THRESHOLD,
        "shortcut_checks": list(SHORTCUT_CHECKS),
        "checklist_quality": _checklist_quality(),
        "weight_stability": json.loads((root / "stability.json").read_text()) if (root / "stability.json").exists() else [],
        "disagreement_causes": _disagreement_causes(),
        "repeat_runs": _repeat_summary(),
        "support_check": _support_summary(root),
        "claim_check": _claims_summary(root),
        "instrument": _instrument(root),
        "checklist": [i.model_dump() for i in checklist()],
        "groups": categories()["groups"],
        "dropped": _dropped(),
        "categories": categories()["categories"],
        "axes": [
            {"key": k, "label": AXIS_LABELS[k][0], "abbr": AXIS_ABBR[k], "short": AXIS_LABELS[k][1], "weight": v["weight"], "gate": bool(v.get("gate"))}
            for k, v in AXES.items()
        ],
        "benchmarks": rows,
    }


SELF = "bench-bench"


def _self_audit(root: Path) -> dict | None:
    """Bench-Bench's own report and the independent Codex audit's Rating. Kept apart from the rated set."""
    from .rubric import load_card

    sc = load_scorecard(SELF, root)
    if sc is None:
        return None
    p = root / SELF / "audits.json"
    return {"report": _row(load_card(SELF), sc, {}, root), "audits": json.loads(p.read_text()) if p.exists() else []}


def _row(card: BenchmarkCard, sc: Scorecard, archived: dict, root: Path) -> dict:
    items = {i.id: i for i in checklist()}
    audit = load_audit(card.slug, root)
    probes = load_probes(card.slug, root)
    return {
        "slug": card.slug,
        **({"superseded_by": archived[card.slug]} if card.slug in archived else {}),
        **({"first_source": BY_CARD[card.slug].source} if card.slug in BY_CARD else {}),
        "name": card.name,
        "description": card.description,
        "description_source": card.description_source,
        "access": card.access,
        "kind": card.kind,
        "category": card.category,
        "group": next(c["group"] for c in categories()["categories"] if c["key"] == card.category),
        "eval_methods": card.eval_methods,
        "paper_url": card.paper_url,
        "repo_url": card.repo_url,
        "composite": sc.composite,
        "composite_ci": sc.composite_ci,
        "coverage": sc.coverage,
        "gate": sc.gate,
        "imputed": sc.imputed,
        "repo_commit": audit.repo_commit if audit else None,
        # Every audit is dated, so Ratings made after an auditor model's training cutoff can be told apart.
        "audited_at": audit.created_at.date().isoformat() if audit else None,
        "audit_model": audit.model if audit else None,
        "released": str(card.released) if card.released else None,
        "axes": [a.model_dump() for a in sc.axes],
        "findings": [
            {
                "id": r.id,
                "axis": items[r.id].axis,
                "status": effective_status(r).value,
                **({"flaw_shown": r.flaw_shown} if r.id in SHORTCUT_CHECKS and r.status.value == "fail" else {}),
                "text": items[r.id].text,
                "source": items[r.id].source,
                "evidence": r.evidence,
                "note": r.note,
                "documented_only": r.status.value == "pass" and documented_only(r.id, items[r.id].axis, r.evidence),
            }
            for r in (audit.items if audit else [])
            if r.id in items
        ],
        "probes": [o.model_dump() for o in probes.outcomes] if probes else [],
        "probe_meta": (
            {"random_baseline": probes.random_baseline, "score_ceiling": probes.score_ceiling}
            if probes
            else None
        ),
        "data": _data_provenance(card, root),
        "decisions": decisions_for(card, root),
        "improvements": _improvements(card.slug, root),
        "vetting": _vetting_of(card.slug),
        "created_at": sc.created_at.isoformat(),
    }


def _improvements(slug: str, root: Path) -> list[dict]:
    """Suggested fixes for checks the benchmark does not fully pass, ranked by Rating gain (scoring.improvements)."""
    p = root / slug / "improvements.json"
    if not p.exists():
        return []
    items = {i.id: i for i in checklist()}
    notes = {r.id: r.note for r in (load_audit(slug, root).items if load_audit(slug, root) else [])}
    return [{**x, "fix": items[x["id"]].fix, "note": notes.get(x["id"])} for x in json.loads(p.read_text()) if x["id"] in items]


def _support_summary(root: Path) -> dict | None:
    """How many sampled pass verdicts a second session found unsupported by their citations."""
    p = root / "support.json"
    if not p.exists():
        return None
    d = json.loads(p.read_text())
    return {"benchmarks": len(d), "checked": sum(v["checked"] for v in d.values()),
            "unsupported": sum(len(v["unsupported"]) for v in d.values())}


def _claims_summary(root: Path) -> dict | None:
    """How documented-only passes fared when tested against the benchmark's code and data."""
    p = root / "claims.json"
    if not p.exists():
        return None
    d = {k: v for k, v in json.loads(p.read_text()).items() if k != "bench-bench"}  # the self-audit is not rated
    tally: dict[str, int] = {}
    for v in d.values():
        for r in v.get("results", {}).values():
            tally[r["verdict"]] = tally.get(r["verdict"], 0) + 1
    return {"benchmarks": sum(1 for v in d.values() if v.get("results")), "tested": sum(tally.values()), **tally,
            "no_repo": sum(v["checked"] for v in d.values() if not v.get("repo"))}


def _instrument(root: Path) -> dict | None:
    """Studies of Bench-Bench as an instrument (benchbench/instrument.py), plus the two-auditor shortcut review
    and the human-disagreement review."""
    from .human_review import summary as human_summary
    from .second import summary as second_summary

    p = root / "instrument.json"
    d = json.loads(p.read_text()) if p.exists() else {}
    if d.get("auditors"):
        d["auditors"] = {k: v for k, v in d["auditors"].items() if k != "rows"}
    if d.get("human"):
        d["human"] = {k: v for k, v in d["human"].items() if k != "disagreements"}
    d["second_shortcut"] = second_summary()
    d["human_review"] = human_summary()
    return d or None


def _repeat_summary() -> dict | None:
    """Run-to-run agreement of the auditor, from review/repeat/summary.json."""
    from .rubric import ROOT

    p = ROOT / "review" / "repeat" / "summary.json"
    return json.loads(p.read_text()) if p.exists() else None


def _disagreement_causes() -> dict:
    """Why the two auditors disagreed, from the third reviewer's records in review/adjudication."""
    from .rubric import ROOT

    causes: dict[str, int] = {}
    right: dict[str, int] = {}
    for f in sorted((ROOT / "review" / "adjudication").glob("*.json")):
        d = json.loads(f.read_text())
        for i in d["items"] if isinstance(d, dict) else d:
            causes[i.get("cause") or "other"] = causes.get(i.get("cause") or "other", 0) + 1
            right[i.get("right") or "neither"] = right.get(i.get("right") or "neither", 0) + 1
    return {"causes": causes, "right": right}


def _dropped() -> list[dict]:
    """Benchmarks removed in vetting, with the reason, for the method page."""
    import yaml

    from .rubric import ROOT

    v = _vetting()
    out = []
    for d in sorted((ROOT / "research" / "dropped").glob("*/card.yaml")):
        card = yaml.safe_load(d.read_text())
        slug = card.get("slug", d.parent.name)
        out.append({"slug": slug, "name": card.get("name", slug), **{k: (v.get(slug) or {}).get(k) for k in ("made_by", "reason")}})
    return out


def _checklist_quality() -> dict | None:
    from .checkcheck import analyze

    try:
        return analyze()
    except Exception:  # noqa: BLE001 - the site works without it
        return None


def _vetting_of(slug: str) -> dict | None:
    return _vetting().get(slug)


def _data_provenance(card: BenchmarkCard, root: Path) -> dict:
    """Where the score data behind the data-based rubric parts came from."""
    from .collected import SCORES_DIR, load_meta

    mpath = root / card.slug / "metrics.json"
    m = json.loads(mpath.read_text()) if mpath.exists() else {}
    collected = (SCORES_DIR / f"{card.slug}.csv").exists()
    sources = [x for x, on in (("Epoch AI", bool(card.epoch)), ("collected", collected)) if on]
    return {
        "sources": sources,
        "source_urls": (["https://epoch.ai/benchmarks"] if card.epoch else [])
                       + [url for url in load_meta(card.slug).get("sources", []) or []
                          if isinstance(url, str) and url.startswith(("https://", "http://"))],
        "as_of": m.get("as_of"),
        "n_scores": m.get("n_scores", 0),
        "n_items": m.get("n_items"),
        "methods": {
            k: (m.get(src) or {}).get("method", "observed" if k == "headroom" else "data") if m.get(src) else None
            for k, src in (("headroom", "discrimination"), ("reliable", "reliability"), ("novelty", "novelty"))
        },
    }


def write_leaderboard(cards: list[BenchmarkCard], root: Path = RESULTS_DIR) -> Path:
    path = root / "leaderboard.json"
    root.mkdir(parents=True, exist_ok=True)
    data = {"canary": CANARY, **leaderboard(cards, root)}
    path.write_text(json.dumps(data, indent=2) + "\n")
    return path


def audit_or_failed(card: BenchmarkCard) -> AuditResult:
    """The stored audit, or, when a benchmark's audit failed or was rejected, an audit with every applicable check
    not shown. A failure is scored, not dropped: it stays in the list and earns no credit for its checks."""
    from .models import ItemResult, Status
    from .rubric import applicable_items

    a = load_audit(card.slug)
    last = load_attempt(card.slug)
    # A stored audit counts only if the latest attempt did not fail on the auditor's side (invalid output, refusal, or
    # running past the session time limit). An infrastructure failure (rate limit, server error, network) keeps the stored audit, and `score` refuses to publish until it is rerun.
    failed = last is not None and not last["ok"] and last["cause"] == "auditor"
    if a is not None and not failed:
        return a
    return AuditResult(slug=card.slug, model="none", items=[
        ItemResult(id=i.id, status=Status.UNVERIFIABLE, note="The audit failed or was rejected, so no check is shown.")
        for i in applicable_items(card)])


INFRA = re.compile(r"rate.?limit|overloaded|\b(429|500|502|503|529)\b|ECONNRESET|socket|network|connection (reset|refused)|"
                   r"could not be fetched|pinned commit|\bclone\b|\bfetch\b|\bgit\b|exit status 128|\blogin\b|\bauthenticat|\bunauthori[sz]ed\b", re.I)


def record_attempt(slug: str, ok: bool, error: str | None = None) -> None:
    from datetime import datetime, timezone

    cause = None if ok else ("infra" if INFRA.search(error or "") else "auditor")
    p = RESULTS_DIR / slug / "attempt.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps({"time": datetime.now(timezone.utc).isoformat(timespec="seconds"), "ok": ok,
                             "cause": cause, "error": (error or "")[:500] or None}, indent=1) + "\n")


def load_attempt(slug: str) -> dict | None:
    p = RESULTS_DIR / slug / "attempt.json"
    return json.loads(p.read_text()) if p.exists() else None

