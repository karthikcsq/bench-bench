"""Combine audit results, probe results, and data metrics into a scorecard."""

from __future__ import annotations

from .models import AuditResult, AxisScore, BenchmarkCard, ProbeReport, Scorecard, Status
from .probes import probe_validity
from .rubric import AXES, DOCUMENTED_CREDIT, SHORTCUT_CHECKS, checklist, documented_only, effective_status

GATE_THRESHOLD = 0.8  # more than 20% confirmed failures triggers an extra penalty


def audit_axis(audit: AuditResult | None, axis: str) -> tuple[float | None, dict]:
    """Share of applicable items that pass. N/A items are dropped. Unverifiable items count as
    not passing: a check earns credit only when public evidence shows it passes. A pass that rests
    only on the benchmark's own description of what it did, with no code or data behind it, earns
    half credit (rubric.documented_only)."""
    if audit is None:
        return None, {}
    by_id = {i.id: i for i in checklist()}
    rows = [r for r in audit.items if by_id.get(r.id) and by_id[r.id].axis == axis and by_id[r.id].scored]
    passes = [r for r in rows if r.status == Status.PASS]
    documented = sum(documented_only(r.id, axis, r.evidence) for r in passes)
    passed = len(passes)
    failed = sum(effective_status(r) == Status.FAIL for r in rows)
    unver = sum(effective_status(r) == Status.UNVERIFIABLE for r in rows)
    detail = {"pass": passed, "documented_only": documented, "fail": failed, "unverifiable": unver,
              "na": sum(r.status == Status.NA for r in rows)}
    counted = passed + failed + unver
    credit = passed - (1 - DOCUMENTED_CREDIT) * documented
    return (credit / counted if counted else None), detail


def shortcut_gate(audit: AuditResult | None, probes: ProbeReport | None) -> tuple[float | None, dict]:
    """Penalize demonstrated shortcuts separately from missing evidence.

    The ordinary axis score already gives unknown and untested checks zero credit.
    The extra multiplier uses the share of all applicable checks with an explicit
    failure. Dropping unknowns from the denominator would turn one known failure
    and two unknowns into a 100% failure rate. A measured probe can still cap it.
    """
    parts, detail = [], {}
    if audit is not None:
        rows = [r for r in audit.items if r.id in SHORTCUT_CHECKS and r.status != Status.NA]
        failures = [r for r in rows if effective_status(r) == Status.FAIL]
        detail["failed"] = [r.id for r in failures]
        detail["not_shown"] = [r.id for r in rows if r.status == Status.UNVERIFIABLE]
        detail["untested"] = [r.id for r in rows if r.status == Status.FAIL and r not in failures]
        detail["passed"] = [r.id for r in rows if r.status == Status.PASS]
        detail["checked"] = len(rows)
        if rows:
            detail["audit_score"] = (len(rows) - len(failures)) / len(rows)
            parts.append(detail["audit_score"])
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
    adoption: dict | None = None,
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
        elif axis == "usefulness" and adoption is not None:
            # The six-month publication check remains one checklist item.
            # Only supported measurements enter the denominator.
            additions = [(adoption["recency"], 1), (adoption["coverage"], 2)]
            weight = sum(w for value, w in additions if value is not None)
            credit = sum(value * w for value, w in additions if value is not None)
            score = a_score
            if a_score is not None and weight:
                n = a_detail["pass"] + a_detail["fail"] + a_detail["unverifiable"]
                score = (a_score * n + credit) / (n + weight)
            ver = "unverifiable" if score is None else "mixed" if weight else "audited"
            detail = {**a_detail, "audit_score": a_score, "adoption": adoption,
                      "model_weight": weight, "model_credit": credit}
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


def composite(axes: list[AxisScore], impute: dict[str, float] | None = None,
              weights: dict[str, float] | None = None, penalty: bool = True) -> dict:
    """Weighted mean of axis scores, multiplied by a shortcut factor between 0.5 and 1.

    The factor comes from the shortcut checks (see rubric.SHORTCUT_CHECKS) and probes, stored on
    the outcome_validity axis. A Rating needs Grading and Tasks to have been audited.

    Axes without a score are filled from `impute` (the cohort median) when given, so a
    benchmark is not ranked higher just because a weak axis could not be measured. Those
    axes are listed in `imputed`, and coverage counts only real scores.
    """
    impute = impute or {}
    wt_of = weights or {k: v["weight"] for k, v in AXES.items()}
    total_w = sum(AXES[a.axis]["weight"] for a in axes)
    real_w = sum(AXES[a.axis]["weight"] for a in axes if a.score is not None)
    values, imputed = [], []
    for a in axes:
        if a.score is not None:
            values.append((a.score, wt_of[a.axis]))
        elif a.axis in impute:
            values.append((impute[a.axis], wt_of[a.axis]))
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
    if not w:
        return {"composite": None, "coverage": coverage, "gate": gate, "imputed": imputed}
    mean = sum(v * wt for v, wt in values) / w
    factor = 0.5 + 0.5 * min(1.0, gate / GATE_THRESHOLD) if (gate is not None and penalty) else 1.0
    return {"composite": mean * factor, "coverage": coverage, "gate": gate, "imputed": imputed}


def improvements(card: BenchmarkCard, audit: AuditResult | None, probes: ProbeReport | None, metrics: dict,
                 impute: dict[str, float]) -> list[dict]:
    """Checks this benchmark does not fully pass (fail, not shown, or a pass resting only on its own documents), each
    with how many Rating points it would gain if that check alone passed with code or data behind it. Unscored checks
    are listed with no gain."""
    if audit is None:
        return []
    by_id = {i.id: i for i in checklist()}

    def rating(a: AuditResult) -> float | None:
        sc = build_scorecard(card, audit=a, probes=probes, **metrics)
        return composite(sc.axes, impute)["composite"]

    base = rating(audit)
    out = []
    for r in audit.items:
        item = by_id.get(r.id)
        if item is None:
            continue
        doc = r.status == Status.PASS and documented_only(r.id, item.axis, r.evidence)
        if r.status not in (Status.FAIL, Status.UNVERIFIABLE) and not doc:
            continue
        gain = None
        if item.scored and base is not None:
            fixed = audit.model_copy(deep=True)
            for x in fixed.items:
                if x.id == r.id:
                    x.status, x.evidence = Status.PASS, ["repo:fixed.py:1"]
            after = rating(fixed)
            gain = round(after - base, 4) if after is not None else None
        out.append({"id": r.id, "axis": item.axis, "status": "documented_only" if doc else effective_status(r).value,
                    "shortcut": r.id in SHORTCUT_CHECKS, "scored": item.scored, "gain": gain})
    out.sort(key=lambda x: (x["gain"] is None, -(x["gain"] or 0), x["id"]))
    return out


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


def evidence_cluster(r) -> str:
    """The source a verdict mainly rests on: a repository file, the paper, or a website."""
    if not r.evidence:
        return f"none:{r.id}"
    e = r.evidence[0]
    if e.startswith("repo:"):
        return "repo:" + e[5:].split(":")[0]
    if e.startswith("paper:"):
        return "paper"
    if e.startswith("http"):
        return e.split("/")[2]
    return e


def rating_interval(card: BenchmarkCard, audit: AuditResult | None, probes: ProbeReport | None, metrics: dict,
                    impute: dict[str, float], n: int = 400, seed: int = 0) -> list[float] | None:
    """95% interval of the Rating from resampling the audit's checks with replacement, in clusters: checks whose
    first piece of evidence is the same source (one file, the paper, one website) are drawn together within each
    rubric part, since one misread source can move all of them.

    Data-measured parts (Headroom, Reliable, Novelty) and probes stay fixed, so this covers the
    uncertainty from which checks happened to be asked, not the uncertainty in public scores."""
    import random

    if audit is None:
        return None
    from .rubric import checklist

    axis_of = {i.id: i.axis for i in checklist()}
    rng = random.Random(seed)
    # Clusters are drawn within each rubric part, so every part keeps as many clusters as it has.
    by_axis: dict[str, dict[str, list]] = {}
    for r in audit.items:
        by_axis.setdefault(axis_of.get(r.id, "?"), {}).setdefault(evidence_cluster(r), []).append(r)
    strata = [list(g.values()) for g in by_axis.values()]
    out = []
    for _ in range(n):
        drawn = [r for clusters in strata for _ in clusters for r in rng.choice(clusters)]
        sample = audit.model_copy(update={"items": drawn})
        sc = build_scorecard(card, audit=sample, probes=probes, **metrics)
        c = composite(sc.axes, impute)["composite"]
        if c is not None:
            out.append(c)
    if len(out) < n * 0.9:
        return None
    out.sort()
    return [out[int(0.025 * len(out))], out[int(0.975 * len(out)) - 1]]


def auditor_sd() -> float | None:
    """Run-to-run spread of the Rating from the repeated audits (review/repeat/): for a pair of runs with Ratings a
    and b, (a - b)^2 / 2 estimates the variance of one run."""
    import json

    from .rubric import ROOT

    p = ROOT / "review" / "repeat" / "summary.json"
    if not p.exists():
        return None
    rows = [r["ratings"] for r in json.loads(p.read_text()).get("rows", []) if None not in r["ratings"]]
    if not rows:
        return None
    return (sum((a - b) ** 2 / 2 for a, b in rows) / len(rows)) ** 0.5


def with_auditor_variance(ci: list[float] | None, center: float | None, sd: float | None) -> list[float] | None:
    """Widen a check-resampling range by the auditor's own run-to-run variance, added in quadrature, so the range
    covers both which checks were asked and how the auditor happened to answer them."""
    if ci is None or center is None or not sd:
        return ci
    lo = center - ((center - ci[0]) ** 2 + (1.96 * sd) ** 2) ** 0.5
    hi = center + ((ci[1] - center) ** 2 + (1.96 * sd) ** 2) ** 0.5
    return [max(0.0, lo), min(1.0, hi)]


WEIGHT_VARIANTS = {
    "Equal weights": {k: 1.0 for k in AXES},
    "Checklist parts only": {k: (v["weight"] if "audit" in v["measured_by"] else 0.0) for k, v in AXES.items()},
    "Score-data parts doubled": {k: v["weight"] * (2 if v["measured_by"] == ["data"] else 1) for k, v in AXES.items()},
}


def weight_stability(cards: list[Scorecard], impute: dict[str, float]) -> list[dict]:
    """Rank agreement between the Rating and the same Rating under other weights or without the
    shortcut penalty: Spearman correlation and how many of the top 10 stay in the top 10."""
    base = {c.slug: c.composite for c in cards if c.composite is not None}
    variants = {name: dict(weights=w) for name, w in WEIGHT_VARIANTS.items()}
    variants["No shortcut penalty"] = dict(penalty=False)
    rows = []
    for name, kw in variants.items():
        alt = {c.slug: composite(c.axes, impute, **kw)["composite"] for c in cards if c.slug in base}
        slugs = [s for s in base if alt.get(s) is not None]
        rows.append({"variant": name, "spearman": _spearman([base[s] for s in slugs], [alt[s] for s in slugs]),
                     "top10_kept": len(set(sorted(slugs, key=lambda s: -base[s])[:10]) & set(sorted(slugs, key=lambda s: -alt[s])[:10]))})
    return rows


def _spearman(a: list[float], b: list[float]) -> float:
    def ranks(x):
        order = sorted(range(len(x)), key=lambda i: x[i])
        r = [0.0] * len(x)
        for pos, i in enumerate(order):
            r[i] = pos
        return r
    ra, rb = ranks(a), ranks(b)
    n = len(a)
    ma, mb = sum(ra) / n, sum(rb) / n
    cov = sum((x - ma) * (y - mb) for x, y in zip(ra, rb))
    va = sum((x - ma) ** 2 for x in ra) ** 0.5
    vb = sum((y - mb) ** 2 for y in rb) ** 0.5
    return cov / (va * vb) if va and vb else 0.0
