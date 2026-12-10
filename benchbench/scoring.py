"""Combine audit results, probe results, and data metrics into a scorecard."""

from __future__ import annotations

from .models import AuditResult, AxisScore, BenchmarkCard, ProbeReport, Scorecard, Status
from .probes import probe_validity
from .rubric import AXES, SHORTCUT_CHECKS, checklist

GATE_THRESHOLD = 0.8  # shortcut-check pass share below this scales the composite down, to at most half


def audit_axis(audit: AuditResult | None, axis: str) -> tuple[float | None, dict]:
    """Share of applicable items that pass. N/A items are dropped. Unverifiable items count as
    not passing: a check earns credit only when public evidence shows it passes."""
    if audit is None:
        return None, {}
    by_id = {i.id: i for i in checklist()}
    rows = [r for r in audit.items if by_id.get(r.id) and by_id[r.id].axis == axis and by_id[r.id].scored]
    passed = sum(r.status == Status.PASS for r in rows)
    failed = sum(r.status == Status.FAIL for r in rows)
    unver = sum(r.status == Status.UNVERIFIABLE for r in rows)
    detail = {"pass": passed, "fail": failed, "unverifiable": unver, "na": sum(r.status == Status.NA for r in rows)}
    counted = passed + failed + unver
    return (passed / counted if counted else None), detail


def shortcut_gate(audit: AuditResult | None, probes: ProbeReport | None) -> tuple[float | None, dict]:
    """Share of decided shortcut checks that pass, lowered further by any measured probe exploit.
    Not shown items are left out here: the penalty is for shortcuts that were shown to work."""
    parts, detail = [], {}
    if audit is not None:
        rows = [
            r for r in audit.items
            if r.id in SHORTCUT_CHECKS and (r.status == Status.PASS or (r.status == Status.FAIL and r.flaw_shown is not False))
        ]
        if rows:
            parts.append(sum(r.status == Status.PASS for r in rows) / len(rows))
        detail["failed"] = [r.id for r in rows if r.status == Status.FAIL]
        detail["checked"] = len(rows)
    if probes and probes.outcomes:
        p = probe_validity(probes)
        parts.append(p)
        detail["probe_score"] = p
    return (min(parts) if parts else None), detail


def build_scorecard(
    card: BenchmarkCard,
    audit: AuditResult | None = None,
    probes: ProbeReport | None = None,
    discrimination: dict | None = None,
    novelty: dict | None = None,
    reliability: dict | None = None,
    drift: dict | None = None,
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
            sg, sg_detail = shortcut_gate(audit, probes)
            detail = {**a_detail, "probe_score": p_score, "audit_score": a_score, "shortcut_gate": sg, "shortcuts": sg_detail}
        elif axis == "discriminative_power":
            score = discrimination["score"] if discrimination else None
            ver = "measured" if discrimination else "unverifiable"
            detail = {k: v for k, v in (discrimination or {}).items() if k != "score"}
        elif axis == "reliability":
            score = reliability["score"] if reliability else None
            ver = "measured" if reliability else "unverifiable"
            detail = {k: v for k, v in (reliability or {}).items() if k != "score"}
        elif axis == "contamination":
            d_score = drift["score"] if drift else None
            parts = [x for x in (a_score, d_score) if x is not None]
            score = float(sum(parts) / len(parts)) if parts else None
            ver = (
                "mixed" if a_score is not None and d_score is not None
                else "measured" if d_score is not None
                else "audited" if a_score is not None
                else "unverifiable"
            )
            detail = {**a_detail, "audit_score": a_score, "drift": drift}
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


def composite(axes: list[AxisScore], impute: dict[str, float] | None = None) -> dict:
    """Weighted mean of axis scores, multiplied by a shortcut factor between 0.5 and 1.

    The factor comes from the shortcut checks (see rubric.SHORTCUT_CHECKS) and probes, stored on
    the outcome_validity axis. A Rating needs Grading and Tasks to have been audited.

    Axes without a score are filled from `impute` (the cohort median) when given, so a
    benchmark is not ranked higher just because a weak axis could not be measured. Those
    axes are listed in `imputed`, and coverage counts only real scores.
    """
    impute = impute or {}
    total_w = sum(AXES[a.axis]["weight"] for a in axes)
    real_w = sum(AXES[a.axis]["weight"] for a in axes if a.score is not None)
    values, imputed = [], []
    for a in axes:
        if a.score is not None:
            values.append((a.score, AXES[a.axis]["weight"]))
        elif a.axis in impute:
            values.append((impute[a.axis], AXES[a.axis]["weight"]))
            imputed.append(a.axis)
    required = [a for a in axes if AXES[a.axis].get("gate")]
    if any(a.score is None for a in required) or not required:
        # Grading and Tasks have not been checked: no Rating until the audit exists.
        real_w = sum(AXES[a.axis]["weight"] for a in axes if a.score is not None)
        return {"composite": None, "coverage": real_w / total_w if total_w else 0.0, "gate": None, "imputed": []}
    ov = next((a for a in axes if a.axis == "outcome_validity"), None)
    gate = (ov.detail or {}).get("shortcut_gate") if ov else None
    coverage = real_w / total_w if total_w else 0.0
    if not real_w:
        return {"composite": None, "coverage": 0.0, "gate": gate, "imputed": []}
    w = sum(wt for _, wt in values)
    mean = sum(v * wt for v, wt in values) / w
    factor = 0.5 + 0.5 * min(1.0, gate / GATE_THRESHOLD) if gate is not None else 1.0
    return {"composite": mean * factor, "coverage": coverage, "gate": gate, "imputed": imputed}


def cohort_medians(cards: list[Scorecard]) -> dict[str, float]:
    """Median score per axis across scorecards that have one."""
    out = {}
    for axis in AXES:
        vals = sorted(c.axis(axis).score for c in cards if c.axis(axis).score is not None)
        if vals:
            n = len(vals)
            out[axis] = vals[n // 2] if n % 2 else (vals[n // 2 - 1] + vals[n // 2]) / 2
    return out


def rescore_with_cohort(cards: list[Scorecard]) -> list[Scorecard]:
    med = cohort_medians(cards)
    for c in cards:
        for k, v in composite(c.axes, med).items():
            setattr(c, k, v)
    return cards
