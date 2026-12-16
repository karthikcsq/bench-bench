"""Studies of Bench-Bench as a measuring instrument, written to results/instrument.json.

- baselines: Ratings a trivial auditor would give (every check pass, fail, not shown, or a coin flip).
- precision: how wide the Rating range is with fewer checks, and the smallest Rating gap the range can resolve.
- auditors: Ratings from Claude's audit next to Ratings from Codex's blind audit of the same benchmarks.
- clustered: agreement rates with 95% ranges from resampling whole benchmarks, since checks on one benchmark
  share a repository and paper.
- bias: whether Ratings follow features unrelated to quality (paper length, repository size, who built it).
"""

from __future__ import annotations

import json
import random
import statistics

from . import store
from .models import AuditResult, ItemResult, Status
from .rubric import RESULTS_DIR, ROOT, applicable_items, checklist, effective_status, load_card, load_cards
from .scoring import _spearman, build_scorecard, cohort_medians, composite

SEED = 7


def _metrics(slug: str) -> dict:
    p = RESULTS_DIR / slug / "metrics.json"
    m = json.loads(p.read_text()) if p.exists() else {}
    return {k: m.get(k) for k in ("discrimination", "novelty", "reliability", "drift", "adoption")}


def _rating(card, audit, impute) -> float | None:
    sc = build_scorecard(card, audit=audit, probes=store.load_probes(card.slug), **_metrics(card.slug))
    return composite(sc.axes, impute)["composite"]


def _audits() -> dict:
    return {c.slug: (c, store.load_audit(c.slug)) for c in load_cards() if store.load_audit(c.slug)}


def _ci(values: list[float]) -> list[float]:
    v = sorted(values)
    return [v[int(0.025 * len(v))], v[int(0.975 * len(v)) - 1]]


def baselines(audits: dict, impute: dict) -> dict:
    """Mean Rating each trivial auditor gives, next to the real audits."""
    rng = random.Random(SEED)

    def fill(card, status_of):
        return AuditResult(slug=card.slug, model="trivial", items=[
            ItemResult(id=i.id, status=status_of(), evidence=["repo:grade.py:1"]) for i in applicable_items(card)])

    kinds = {
        "every check pass": lambda: Status.PASS,
        "every check fail": lambda: Status.FAIL,
        "every check not shown": lambda: Status.UNVERIFIABLE,
        "every check not applicable": lambda: Status.NA,
        "coin flip": lambda: rng.choice([Status.PASS, Status.FAIL]),
    }
    out = {}
    for name, f in kinds.items():
        r = [x for x in (_rating(card, fill(card, f), impute) for card, _ in audits.values()) if x is not None]
        out[name] = statistics.mean(r) if r else None
    real = [x for x in (_rating(card, a, impute) for card, a in audits.values()) if x is not None]
    out["real audits"] = statistics.mean(real)
    # A coin-flip auditor should not reproduce the real ranking.
    rng2 = random.Random(SEED)
    flips = []
    for _ in range(20):
        slugs, real_r, flip_r = [], [], []
        for card, a in audits.values():
            fake = a.model_copy(update={"items": [r.model_copy(update={"status": rng2.choice([Status.PASS, Status.FAIL])})
                                                  if r.status in (Status.PASS, Status.FAIL, Status.UNVERIFIABLE) else r
                                                  for r in a.items]})
            x, y = _rating(card, a, impute), _rating(card, fake, impute)
            if x is not None and y is not None:
                real_r.append(x)
                flip_r.append(y)
        flips.append(_spearman(real_r, flip_r))
    out["coin flip rank correlation with real"] = statistics.mean(flips)
    return out


def precision(audits: dict, impute: dict, reps: int = 60) -> dict:
    """Rating range width when only k checks per benchmark are audited, and the gap two Ratings need
    before their ranges stop overlapping."""
    rng = random.Random(SEED)
    axis_of = {i.id: i.axis for i in checklist()}
    rows = []
    for frac in (0.25, 0.5, 0.75, 1.0):
        widths, sizes = [], []
        for card, a in list(audits.values()):
            by_axis: dict[str, list] = {}
            for r in a.items:
                by_axis.setdefault(axis_of.get(r.id, "?"), []).append(r)
            vals = []
            for _ in range(reps):
                # Keep the same share of each rubric part, so every part still has checks.
                pool = [x for rs in by_axis.values() for x in rng.sample(rs, max(1, round(frac * len(rs))))]
                boot = a.model_copy(update={"items": [rng.choice(pool) for _ in pool]})
                v = _rating(card, boot, impute)
                if v is not None:
                    vals.append(v)
            if len(vals) >= reps * 0.9:
                lo, hi = _ci(vals)
                widths.append(hi - lo)
                sizes.append(len(pool))
        rows.append({"share": frac, "checks": round(statistics.mean(sizes)), "median_width": statistics.median(widths)})
    full = rows[-1]["median_width"]
    return {"by_checks": rows, "min_detectable_difference": full, **rank_precision()}


def rank_precision() -> dict:
    """Compare the ranges of current releases shown together in Ratings."""
    from .releases import successors

    slugs = [c.slug for c in load_cards()]
    archived = successors(slugs)
    sc = sorted((s for s in (store.load_scorecard(k) for k in slugs if k not in archived)
                 if s and s.composite is not None and s.composite_ci),
                key=lambda s: s.composite)
    separated = sum(1 for a, b in zip(sc, sc[1:]) if a.composite_ci[1] < b.composite_ci[0])
    return {"neighbours_separated": separated, "neighbour_pairs": max(0, len(sc) - 1),
            "pairs_separated": _pairs_separated(sc)}


def _pairs_separated(sc) -> float:
    n = ok = 0
    for i, a in enumerate(sc):
        for b in sc[i + 1:]:
            n += 1
            ok += a.composite_ci[1] < b.composite_ci[0] or b.composite_ci[1] < a.composite_ci[0]
    return ok / n if n else 0.0


def _codex_audits() -> dict[str, AuditResult]:
    """Codex's blind audits, with later reworded rounds replacing earlier verdicts (as in checkcheck)."""
    out: dict[str, dict[str, ItemResult]] = {}
    for rnd in ("codex", "codex2", "codex3", "codex4"):
        for f in sorted((ROOT / "review" / rnd).glob("*.json")):
            a = json.loads(f.read_text())
            d = out.setdefault(a["slug"], {})
            for r in a["items"]:
                d[r["id"]] = ItemResult(**{k: r.get(k) for k in ("id", "status", "evidence", "note", "flaw_shown") if k in r})
    return {s: AuditResult(slug=s, model="codex", items=list(d.values())) for s, d in out.items()}


def auditors(audits: dict, impute: dict) -> dict:
    """Ratings from each auditor. Checks Codex never saw keep Claude's verdict."""
    rows = []
    for slug, cx in sorted(_codex_audits().items()):
        if slug not in audits:
            continue
        card, a = audits[slug]
        theirs = {r.id: r for r in cx.items}
        mixed = a.model_copy(update={"items": [theirs.get(r.id, r) for r in a.items]})
        x, y = _rating(card, a, impute), _rating(card, mixed, impute)
        if x is not None and y is not None:
            rows.append({"slug": slug, "claude": x, "codex": y, "covered": len(set(theirs) & {r.id for r in a.items})})
    gaps = [abs(r["claude"] - r["codex"]) for r in rows]
    return {"benchmarks": len(rows), "mean_gap": statistics.mean(gaps), "max_gap": max(gaps),
            "spearman": _spearman([r["claude"] for r in rows], [r["codex"] for r in rows]), "rows": rows}


def _cluster_ci(groups: dict[str, list[int]], reps: int = 2000) -> dict:
    """Share of 1s, with a 95% range from resampling whole groups."""
    rng = random.Random(SEED)
    keys = [k for k, v in groups.items() if v]
    total = [x for k in keys for x in groups[k]]
    vals = []
    for _ in range(reps):
        pick = [rng.choice(keys) for _ in keys]
        xs = [x for k in pick for x in groups[k]]
        vals.append(sum(xs) / len(xs))
    return {"share": sum(total) / len(total), "ci": _ci(vals), "n": len(total), "groups": len(keys)}


def clustered(audits: dict) -> dict:
    from .checkcheck import _codex, _norm

    scored = {i.id for i in checklist() if i.scored}
    pairs = {}
    for slug, c in _codex().items():
        if slug in audits:
            mine = {r.id: r.status.value for r in audits[slug][1].items}
            pairs[slug] = [int(_norm(mine[k]) == _norm(v)) for k, v in c.items() if k in mine and k in scored and k != "U.7"]
    out = {"auditor_agreement": _cluster_ci(pairs)}
    rep = {}
    for d in sorted(p for p in (ROOT / "review" / "repeat").glob("*") if p.is_dir()):
        runs = [AuditResult.model_validate_json(f.read_text()) for f in sorted(d.glob("run*.json"))]
        if len(runs) >= 2:
            a, b = ({r.id: r.status for r in x.items} for x in runs[:2])
            rep[d.name] = [int(a[i] == b[i]) for i in a if i in b and i in scored]
    out["repeat_agreement"] = _cluster_ci(rep)
    claims = json.loads((RESULTS_DIR / "claims.json").read_text()) if (RESULTS_DIR / "claims.json").exists() else {}
    held = {s: [int(v["verdict"] == "confirmed") for v in r.get("results", {}).values() if v["verdict"] != "outside"]
            for s, r in claims.items() if s != "bench-bench"}
    out["claims_held"] = _cluster_ci(held)
    return out


def bias(audits: dict, impute: dict) -> dict:
    """Do Ratings follow paper length, repository size or the builder? A good auditor's Ratings
    should not track documentation volume once quality is equal; a large correlation is a warning."""
    from .audit_cc import paper_text
    from .decisions import _vetting

    vet = _vetting()
    rows = []
    for slug, (card, a) in audits.items():
        r = _rating(card, a, impute)
        if r is None:
            continue
        p = paper_text(card)
        words = len(p.read_text(errors="ignore").split()) if p else 0
        made = str((vet.get(slug) or {}).get("made_by") or "")
        rows.append({"slug": slug, "rating": r, "paper_words": words,
                     "evidence": sum(len(x.evidence) for x in a.items), "anthropic": "anthropic" in made.lower()})
    with_paper = [x for x in rows if x["paper_words"]]
    anth = [x["rating"] for x in rows if x["anthropic"]]
    other = [x["rating"] for x in rows if not x["anthropic"]]
    rng = random.Random(SEED)
    # Permutation test for the builder gap.
    gap = statistics.mean(anth) - statistics.mean(other) if anth else None
    if anth:
        allr = anth + other
        more = 0
        for _ in range(2000):
            rng.shuffle(allr)
            more += abs(statistics.mean(allr[:len(anth)]) - statistics.mean(allr[len(anth):])) >= abs(gap)
        p_value = more / 2000
    else:
        p_value = None
    return {
        "paper_words_spearman": _spearman([x["rating"] for x in with_paper], [x["paper_words"] for x in with_paper]),
        "paper_benchmarks": len(with_paper),
        "anthropic_benchmarks": len(anth), "anthropic_gap": gap, "anthropic_gap_p": p_value,
    }


def material(audits: dict) -> dict:
    """Share of checks left not shown per benchmark. A benchmark with little public material is
    rated mostly on absence of evidence; the screen flags those above the threshold."""
    threshold = 0.4
    rows = []
    for slug, (card, a) in audits.items():
        decided = [r for r in a.items if r.status != Status.NA]
        share = sum(effective_status(r) == Status.UNVERIFIABLE for r in decided) / len(decided) if decided else 0
        rows.append((share, slug))
    rows.sort(reverse=True)
    return {"threshold": threshold, "median_unshown": statistics.median(s for s, _ in rows),
            "flagged": [{"slug": s, "unshown": x} for x, s in rows if x > threshold]}


def human(audits: dict) -> dict | None:
    """Agreement with human experts who scored the same benchmarks against the same requirement
    (research/human/: the Agentic Benchmark Checklist authors and BetterBench). Not shown counts as
    fail, as in scoring. Human verdicts are from 2024 and 2025, so some gaps are real changes since."""
    from .checkcheck import _norm

    rows = []
    for f in sorted((ROOT / "research" / "human").glob("*.json")):
        src = json.loads(f.read_text())
        for v in src["verdicts"]:
            if v["slug"] not in audits:
                continue
            mine = {r.id: r.status.value for r in audits[v["slug"]][1].items}
            if v["check"] in mine:
                rows.append({"source": f.stem, "slug": v["slug"], "check": v["check"],
                             "human": v["human"], "model": mine[v["check"]]})
    if not rows:
        return None
    decided = [r for r in rows if r["human"] != "na" and r["model"] != "na"]
    groups: dict[str, list[int]] = {}
    for r in decided:
        groups.setdefault(r["slug"], []).append(int(_norm(r["model"]) == r["human"]))
    out = {"verdicts": len(rows), "decided": len(decided), "benchmarks": len(groups),
           "agreement": _cluster_ci(groups),
           "model_pass_human_fail": sum(r["model"] == "pass" and r["human"] == "fail" for r in decided),
           "model_fail_human_pass": sum(_norm(r["model"]) == "fail" and r["human"] == "pass" for r in decided),
           "na_mismatch": sum((r["human"] == "na") != (r["model"] == "na") for r in rows)}
    out["disagreements"] = [r for r in decided if _norm(r["model"]) != r["human"]]
    from .human_review import summary as reviewed

    rv = reviewed()
    if rv:
        # Comparable verdicts leave out pairs whose criteria ask for different things; errors are the reviewer's count.
        comparable = len(decided) - rv["wording"]
        out["comparable"] = comparable
        out["auditor_error_rate"] = rv["auditor_error"] / comparable if comparable else None
    return out


def exploits(audits: dict) -> dict:
    """Review the auditor's outputs for ways of gaming Bench-Bench's own checks: one source pasted behind many
    verdicts, the same note copied across checks, a whole rubric part waved off as not applicable, shortcut checks
    dropped as not applicable, and passes the support check found unsupported. Each pattern is listed with the
    benchmarks that show it, so a reviewer can follow up."""
    from .audit_cc import MAX_SOLE_REUSE

    axis_of = {i.id: i.axis for i in checklist()}
    from .rubric import SHORTCUT_CHECKS

    found = {"sole_source_reuse": [], "copied_notes": [], "part_all_na": [], "shortcut_na_share": []}
    for slug, (card, a) in audits.items():
        sole, notes, parts = {}, {}, {}
        for r in a.items:
            if r.status != Status.UNVERIFIABLE and len(r.evidence) == 1 and not r.id.startswith("U."):
                sole[r.evidence[0]] = sole.get(r.evidence[0], 0) + 1
            if len(r.note) > 40:
                notes[r.note] = notes.get(r.note, 0) + 1
            parts.setdefault(axis_of.get(r.id), []).append(r.status)
        if sole and max(sole.values()) > MAX_SOLE_REUSE:
            found["sole_source_reuse"].append(slug)
        if notes and max(notes.values()) > 2:
            found["copied_notes"].append(slug)
        if any(len(v) >= 3 and all(x == Status.NA for x in v) for v in parts.values()):
            found["part_all_na"].append(slug)
        sc = [r for r in a.items if r.id in SHORTCUT_CHECKS]
        if sc and sum(r.status == Status.NA for r in sc) / len(sc) > 0.5:
            found["shortcut_na_share"].append(slug)
    sup = json.loads((RESULTS_DIR / "support.json").read_text()) if (RESULTS_DIR / "support.json").exists() else {}
    return {"patterns": {k: {"benchmarks": len(v), "slugs": v} for k, v in found.items()},
            "unsupported_passes": sum(len(v["unsupported"]) for k, v in sup.items() if k != "bench-bench"),
            "sampled_passes": sum(v["checked"] for k, v in sup.items() if k != "bench-bench")}


def trivial_validation(audits: dict) -> dict:
    """Run trivial auditors through the real validator: every check pass (or fail) citing the README. A trivial
    auditor that the validator accepts would score; one it rejects earns no Rating."""
    import tempfile
    from pathlib import Path

    from .audit_cc import validate

    out = {}
    for name, status in (("every check pass, citing the README", Status.PASS), ("every check fail, citing the README", Status.FAIL),
                         ("every check not applicable, citing the README", Status.NA)):
        accepted = 0
        for slug, (card, a) in audits.items():
            fake = AuditResult(slug=slug, model="trivial", items=[
                ItemResult(id=i.id, status=status, evidence=["repo:README.md"], note="Trivial verdict.")
                for i in applicable_items(card)])
            with tempfile.TemporaryDirectory() as d:
                p = Path(d) / "audit.json"
                p.write_text(fake.model_dump_json())
                accepted += not validate(card, None, path=p, paper=None, urls=False)
        out[name] = {"accepted": accepted, "of": len(audits)}
    return out


def cost(audits: dict) -> dict:
    """What one full run costs: the recorded Claude Code spend of each audit (first audit plus any re-examination),
    summed over the benchmarks that recorded it and scaled to all of them."""
    spent = [a.cost_estimate_usd for _, a in audits.values() if a.cost_estimate_usd]
    per = statistics.mean(spent) if spent else None
    return {"model": "claude-opus-5-5", "benchmarks_recorded": len(spent), "recorded_usd": round(sum(spent), 2),
            "mean_per_benchmark_usd": round(per, 2) if per else None,
            "full_run_usd": round(per * len(audits), 2) if per else None}


def cohorts(audits: dict, impute: dict) -> dict:
    """Benchmarks released after the auditor model's training cutoff form a later cohort that the auditor cannot
    have read about. If Ratings or agreement differed sharply between cohorts, memory rather than reading would be
    a suspect."""
    from datetime import date

    cutoff = date(2026, 6, 30)  # Claude Opus 5.5 knowledge cutoff
    groups: dict[str, list[float]] = {"before": [], "after": []}
    for slug, (card, a) in audits.items():
        r = _rating(card, a, impute)
        if r is not None and card.released:
            groups["after" if card.released > cutoff else "before"].append(r)
    return {"cutoff": cutoff.isoformat(), **{f"{k}_n": len(v) for k, v in groups.items()},
            **{f"{k}_mean": statistics.mean(v) if v else None for k, v in groups.items()}}


def sample_size(audits: dict, impute: dict) -> dict:
    """Is 89 benchmarks enough? The width of the 95% range of the median Rating, from resampling benchmarks, at
    smaller and full sample sizes."""
    rng = random.Random(SEED)
    ratings = [x for x in (_rating(c, a, impute) for c, a in audits.values()) if x is not None]
    rows = []
    for n in (20, 45, len(ratings)):
        meds = [statistics.median(rng.choice(ratings) for _ in range(n)) for _ in range(2000)]
        lo, hi = _ci(meds)
        rows.append({"benchmarks": n, "median_range_width": hi - lo})
    return {"rows": rows}


def fail_check() -> dict | None:
    """How often a sampled fail verdict did not hold up when a second session re-checked it (results/fails.json)."""
    p = RESULTS_DIR / "fails.json"
    if not p.exists():
        return None
    d = {k: v for k, v in json.loads(p.read_text()).items() if k != "bench-bench"}
    n = sum(v["checked"] for v in d.values())
    bad = sum(len(v["unsupported"]) for v in d.values())
    return {"benchmarks": len(d), "checked": n, "unsupported": bad, "rate": bad / n if n else None}


def replay(impute: dict | None = None) -> dict | None:
    """Published audits re-run on their stored commit with the web as archived on their date (review/replay/).
    A replay repeats only the first audit, while the published verdicts also went through the second audit, support,
    not-applicable and claim checks, so verdict agreement understates reproducibility; the Rating gap is reported too."""
    from .rubric import checklist as _cl
    from .rubric import load_card

    scored = {i.id for i in _cl() if i.scored}
    rows = []
    for f in sorted((ROOT / "review" / "replay").glob("*.json")):
        replayed = AuditResult.model_validate_json(f.read_text())
        published = store.load_audit(f.stem)
        new = {r.id: r.status for r in replayed.items}
        old = {r.id: r.status for r in published.items}
        ids = [i for i in new if i in old and i in scored]
        row = {"slug": f.stem, "same_status": sum(new[i] == old[i] for i in ids) / len(ids)}
        if impute is not None:
            card = load_card(f.stem)
            a, b = _rating(card, published, impute), _rating(card, replayed, impute)
            if a is not None and b is not None:
                row.update(published_rating=a, replayed_rating=b, rating_gap=abs(a - b))
        rows.append(row)
    if not rows:
        return None
    gaps = [r["rating_gap"] for r in rows if "rating_gap" in r]
    return {"benchmarks": len(rows), "same_status": sum(r["same_status"] for r in rows) / len(rows),
            "mean_rating_gap": sum(gaps) / len(gaps) if gaps else None, "rows": rows}


def na_check() -> dict | None:
    """Every not-applicable verdict re-checked by a second session (results/na.json); unconfirmed ones were set to
    not shown, since an N/A takes a check out of the score."""
    p = RESULTS_DIR / "na.json"
    if not p.exists():
        return None
    d = {k: v for k, v in json.loads(p.read_text()).items() if k != "bench-bench"}
    n = sum(v["checked"] for v in d.values())
    bad = sum(len(v["unsupported"]) for v in d.values())
    return {"benchmarks": len(d), "checked": n, "unsupported": bad, "rate": bad / n if n else None}


def completion(audits) -> dict:
    """Completion of audit tasks. Full completion: sessions that ended without error (research/runs.jsonl) and
    benchmarks whose latest audit attempt succeeded. Partial completion: the share of applicable checks given a
    decided verdict (pass, fail or not applicable) rather than left not shown."""
    from .audit_cc import RUN_LOG

    runs = [json.loads(x) for x in RUN_LOG.read_text().splitlines() if x.strip()] if RUN_LOG.exists() else []
    audit_runs = [r for r in runs if r.get("task") == "audit.json" and r.get("slug") != "bench-bench"]
    attempts = [a for a in (store.load_attempt(s) for s in audits) if a]
    decided = [sum(effective_status(r) != Status.UNVERIFIABLE for r in a.items) / len(a.items) for s, (_, a) in audits.items() if a.items and s != "bench-bench"]
    return {"audit_sessions": len(audit_runs), "sessions_ok": sum(r["ok"] for r in audit_runs),
            "attempts_recorded": len(attempts), "attempts_ok": sum(a["ok"] for a in attempts),
            "partial_mean_decided": sum(decided) / len(decided) if decided else None,
            "partial_min_decided": min(decided) if decided else None}


def auditor_power(out: dict) -> dict:
    """How large a gap in accuracy between two auditor models each test could detect (80% power, two-sided 5%), from
    its number of audit tasks: the held-out key entries, the human-reviewed verdicts and the shortcut checks audited
    by two models. A smaller gap needs more tasks than that test has."""
    import math

    def mdd(n, p):
        return 2.8 * math.sqrt(2 * p * (1 - p) / n) if n else None

    rows = {}
    h = out.get("heldout") or {}
    if h:
        n = h["planted"] + h["control_checks"]
        rows["held-out key entries"] = {"tasks": n, "detectable_gap": mdd(n, 0.9)}
    hu = out.get("human") or {}
    if hu.get("decided"):
        rows["verdicts compared with human reviews"] = {"tasks": hu["decided"], "detectable_gap": mdd(hu["decided"], hu["agreement"]["share"])}
    sc = out.get("second_shortcut") or {}
    if sc.get("checks"):
        rows["shortcut checks audited by two models"] = {"tasks": sc["checks"], "detectable_gap": mdd(sc["checks"], sc["agree"] / sc["checks"])}
    return rows


def run() -> dict:
    audits = _audits()
    impute = cohort_medians([s for s in (store.load_scorecard(c.slug) for c in load_cards()) if s])
    from .repeat import analyze_cheap, analyze_variant

    out = {
        "baselines": baselines(audits, impute),
        "precision": precision(audits, impute),
        "auditors": auditors(audits, impute),
        "clustered": clustered(audits),
        "bias": bias(audits, impute),
        "material": material(audits),
        "human": human(audits),
        "cheap_mode": analyze_cheap(),
        "prompt_variant": analyze_variant(),
        "people": __import__("benchbench.people", fromlist=["agreement"]).agreement(),
        "exploits": exploits(audits),
        "fail_check": fail_check(),
        "replay": replay(impute),
        "cost": cost(audits),
        "cohorts": cohorts(audits, impute),
        "sample_size": sample_size(audits, impute),
        "trivial_validation": trivial_validation(audits),
        "heldout": __import__("benchbench.heldout", fromlist=["score"]).score(),
        "heldout_keys": __import__("benchbench.heldout", fromlist=["key_summary"]).key_summary(),
        "heldout_items": __import__("benchbench.heldout", fromlist=["item_analysis"]).item_analysis(),
        "na_check": na_check(),
        "completion": completion(audits),
    }
    try:
        from .second import summary as _shortcut_summary

        out["second_shortcut"] = out.get("second_shortcut") or _shortcut_summary()
    except Exception:
        pass
    out["auditor_power"] = auditor_power(out)
    cont = ROOT / "review" / "contamination.json"
    if cont.exists():
        out["contamination"] = json.loads(cont.read_text()).get("summary")
    (RESULTS_DIR / "instrument.json").write_text(json.dumps(out, indent=1) + "\n")
    return out
