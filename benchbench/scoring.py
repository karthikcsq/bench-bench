"""Combine audit results, probe results, and data metrics into a scorecard."""

from __future__ import annotations

from .models import AuditResult, AxisScore, BenchmarkCard, ProbeReport, Scorecard, Status
from .probes import probe_validity
from .rubric import AXES, checklist

GATE_THRESHOLD = 0.8  # validity below this scales the composite down proportionally


def audit_axis(audit: AuditResult | None, axis: str) -> tuple[float | None, dict]:
    """Share of decided items that pass. N/A items are dropped; unverifiable items are
    reported but do not count either way."""
    if audit is None:
        return None, {}
    by_id = {i.id: i for i in checklist()}
    rows = [r for r in audit.items if by_id.get(r.id) and by_id[r.id].axis == axis]
    passed = sum(r.status == Status.PASS for r in rows)
    failed = sum(r.status == Status.FAIL for r in rows)
    unver = sum(r.status == Status.UNVERIFIABLE for r in rows)
    detail = {"pass": passed, "fail": failed, "unverifiable": unver, "na": sum(r.status == Status.NA for r in rows)}
    decided = passed + failed
    return (passed / decided if decided else None), detail


def build_scorecard(
    card: BenchmarkCard,
    audit: AuditResult | None = None,
    probes: ProbeReport | None = None,
    discrimination: dict | None = None,
    novelty: dict | None = None,
) -> Scorecard:
    axes: list[AxisScore] = []

    for axis in AXES:
        a_score, a_detail = audit_axis(audit, axis)

        if axis == "outcome_validity":
            p_score = probe_validity(probes) if probes and probes.outcomes else None
            parts = [s for s in (p_score, a_score) if s is not None]
            score = min(parts) if parts else None  # a measured exploit can't be averaged away
            ver = (
                "mixed" if p_score is not None and a_score is not None
                else "measured" if p_score is not None
                else "audited" if a_score is not None
                else "unverifiable"
            )
            detail = {**a_detail, "probe_score": p_score, "audit_score": a_score}
        elif axis == "discriminative_power":
            score = discrimination["score"] if discrimination else None
            ver = "measured" if discrimination else "unverifiable"
            detail = {k: v for k, v in (discrimination or {}).items() if k != "score"}
        elif axis == "novelty":
            score = novelty["score"] if novelty else None
            ver = "measured" if novelty else "unverifiable"
            detail = {k: v for k, v in (novelty or {}).items() if k != "score"}
        else:
            score, detail = a_score, a_detail
            ver = "audited" if score is not None else "unverifiable"

        axes.append(AxisScore(axis=axis, score=score, verifiability=ver, detail=detail))

    return Scorecard(
        slug=card.slug,
        name=card.name,
        access=card.access,
        axes=axes,
        **composite(axes),
        sources={
            "audit_model": audit.model if audit else None,
            "audit_commit": audit.repo_commit if audit else None,
            "audit_date": audit.created_at.isoformat() if audit else None,
            "probes_date": probes.created_at.isoformat() if probes else None,
            "epoch": card.epoch.model_dump(exclude_none=True) if card.epoch else None,
        },
    )


def composite(axes: list[AxisScore]) -> dict:
    """Weighted mean of axes that have a score, scaled down when validity is below threshold."""
    total_w = sum(AXES[a.axis]["weight"] for a in axes)
    scored = [(a, AXES[a.axis]["weight"]) for a in axes if a.score is not None]
    w = sum(wt for _, wt in scored)
    coverage = w / total_w if total_w else 0.0
    gates = [a.score for a in axes if AXES[a.axis].get("gate") and a.score is not None]
    gate = min(gates) if gates else None
    if not scored:
        return {"composite": None, "coverage": 0.0, "gate": gate}
    mean = sum(a.score * wt for a, wt in scored) / w
    factor = min(1.0, gate / GATE_THRESHOLD) if gate is not None else 1.0
    return {"composite": mean * factor, "coverage": coverage, "gate": gate}
