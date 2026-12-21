"""Check that the evidence shipped to the site reproduces the displayed numbers offline."""

import csv
import json
import math
from statistics import correlation, mean

import pytest

from benchbench import collected, metrics, rubric, store
from benchbench.epoch import EpochData, Score


def test_frontiercode_uses_the_public_2_0_snapshot():
    card = rubric.load_card("frontiercode")
    # The similarly named Epoch series in this snapshot is version 1.1.
    assert card.name == "FrontierCode 2.0" and not card.epoch
    assert card.n_items == 132
    with (collected.SCORES_DIR / "frontiercode.csv").open(newline="") as f:
        rows = list(csv.DictReader(f))
    assert len({r["model"] for r in rows}) == len(rows) == 37
    assert all(r["source"] == "https://cognition.com/frontiercode" and r["harness"] and r["effort"] for r in rows)
    assert max(float(r["score"]) for r in rows) == 0.502
    audit = store.load_audit(card.slug)
    assert {item.id for item in audit.items} == {item.id for item in rubric.applicable_items(card)}
    assert all(item.note and item.evidence for item in audit.items)


def test_scores_outside_the_strength_fit_still_count_toward_the_record():
    data = EpochData(root=None, model_names={"version": "Label"})
    scores = [Score("version", 0.2), Score("ext:Unmatched", 0.8)]
    rows = metrics.model_evidence(data, scores, {"version": 0.3}, None, {"version"})
    assert rows[0] == {"model": "Unmatched", "source": "Collected", "score": 0.8, "strength": None}
    assert rows[1]["model"] == "Label" and rows[1]["version"] == "version"
    assert rows[1]["source"] == "Epoch AI" and rows[1]["strength"] == 0.3


def _logit(score):
    p = max(0.01, min(0.99, score))
    return math.log(p / (1 - p))


def test_published_headroom_and_novelty_are_reproducible_from_page_inputs():
    board = json.loads((rubric.RESULTS_DIR / "leaderboard.json").read_text())
    for b in board["benchmarks"]:
        slug = b["slug"]
        m = json.loads((rubric.RESULTS_DIR / slug / "metrics.json").read_text())
        rows = m["model_scores"]
        assert len(rows) == b["data"]["n_scores"], slug
        axes = {a["axis"]: a for a in b["axes"]}
        h = m["discrimination"]
        n = m["novelty"]
        for key, inputs in (("discriminative_power", h), ("novelty", n)):
            assert axes[key]["score"] == inputs["score"], slug
            assert axes[key]["detail"] == {k: v for k, v in inputs.items() if k != "score"}, slug
        if h["method"] == "arena":
            p = 1 / (1 + 10 ** ((h["fifth_elo"] - h["leader_elo"]) / 400))
            expected = max(0, min(1, (p - 0.5) / 0.25))
        else:
            assert rows[0]["score"] == h["best"] == max(row["score"] for row in rows), slug
            assert rows[0]["model"] == h["best_model"], slug
            assert sum(row["strength"] is not None for row in rows) == h["matched"], slug
            if h["method"] == "curve":
                x = h["slope"] * (h["frontier_strength"] - h["difficulty"])
                parts = [1 - 1 / (1 + math.exp(-x))]
                months = h["months_to_90"]
            else:
                room = (h["ceiling"] - h["best"]) / (h["ceiling"] - h["random_baseline"])
                parts = [max(0, min(1, room))]
                if h.get("resolution") is not None:
                    parts.append(h["resolution"])
                months = h.get("months_to_ceiling")
            if months is not None:
                parts.append(min(1, months / 24))
            expected = mean(parts)
        assert h["score"] == pytest.approx(expected), slug

        near = n["nearest"]
        if n.get("method") == "catalog":
            assert n["compared"] == len(n.get("candidates", [])), slug
            assert n["score"] == pytest.approx(1 - 0.6 * (near["similarity"] if near else 0)), slug
            continue
        assert n["considered"] == len(n["comparisons"]), slug
        assert all(size < metrics.PRIOR_MIN_OVERLAP for size in n["insufficient"].values()), slug
        assert n["skipped_saturated"] == len(n["saturated"]), slug
        assert n["skipped_later"] == len(n["later"]), slug
        assert n["score"] == pytest.approx(1 - max((c["r_low"] for c in n["comparisons"]), default=0) ** 2), slug
        assert not any("peer" in row for row in rows), slug
        shared = m.get("novelty_scores", [])
        assert len({row["model"] for row in shared}) == len(shared), slug
        assert all(row["strength"] is not None and row["target_release"] and row["peer_release"]
                   for row in shared), slug
        if near is None:
            assert not shared, slug
            continue
        assert near == n["comparisons"][0] and len(shared) == near["n"], slug
        raw = correlation([_logit(r["score"]) for r in shared], [_logit(r["peer"]) for r in shared])
        adjusted = correlation([r["residual"] for r in shared], [r["peer_residual"] for r in shared])
        assert raw == pytest.approx(near["r_raw"]), slug
        assert adjusted == pytest.approx(near["r"]), slug


def test_published_ratings_follow_only_the_documented_shortcut_failures():
    from benchbench import checkcheck, probes

    board = json.loads((rubric.RESULTS_DIR / "leaderboard.json").read_text())
    weights = {axis["key"]: axis["weight"] for axis in board["axes"]}
    ids = set(board["shortcut_checks"])
    audits = checkcheck._audits()
    assert set(audits) == {b["slug"] for b in board["benchmarks"] if b["findings"]}
    assert ids == set(rubric.SHORTCUT_CHECKS)
    for b in board["benchmarks"]:
        slug = b["slug"]
        assert audits.get(slug, {}) == {f["id"]: f["status"] for f in b["findings"]}, slug
        axes = {a["axis"]: a for a in b["axes"]}
        detail = axes["outcome_validity"]["detail"]
        cuts = detail["shortcuts"]
        rows = [f for f in b["findings"] if f["id"] in ids and f["status"] != "na"]
        failed = [f for f in rows if f["status"] == "fail"]
        assert all(f.get("flaw_shown") is not False and any(s.strip() for s in f["evidence"]) for f in failed), slug
        assert {f["id"] for f in failed} == set(cuts["failed"]), slug
        assert {f["id"] for f in rows if f["status"] == "pass"} == set(cuts["passed"]), slug
        assert {f["id"] for f in rows if f["status"] == "unverifiable"} == set(cuts["untested"] + cuts["not_shown"]), slug
        assert cuts["checked"] == len(rows), slug
        limits = []
        if rows:
            limits.append((len(rows) - len(failed)) / len(rows))
            assert cuts["audit_score"] == limits[-1], slug
        if b["probes"]:
            baseline = b["probe_meta"]["random_baseline"]
            span = b["probe_meta"]["score_ceiling"] - baseline
            for result in b["probes"]:
                assert result["exploit"] == probes.is_exploit(result["mean"], result["stderr"], baseline), slug
            top = max(b["probes"], key=lambda p: p["mean"])
            limits.append(max(0, 1 - (top["mean"] - baseline) / span) if top["exploit"] else 1.0)
            assert cuts["probe_score"] == pytest.approx(limits[-1]), slug
        gate = min(limits, default=None)
        assert detail["shortcut_gate"] == gate, slug
        if b["composite"] is None:
            continue
        assert b["gate"] == gate, slug
        factor = 1 if gate is None else 0.5 + 0.5 * min(1, gate / board["gate_threshold"])
        weighted = [
            (weights[key], a["score"] if a["score"] is not None else board["medians"][key])
            for key, a in axes.items()
        ]
        average = sum(w * score for w, score in weighted) / sum(w for w, _ in weighted)
        assert b["composite"] == pytest.approx(average * factor), slug


def test_published_adoption_matches_model_evidence():
    board = json.loads((rubric.RESULTS_DIR / "leaderboard.json").read_text())
    for b in board["benchmarks"]:
        slug = b["slug"]
        axis = next(a for a in b["axes"] if a["axis"] == "usefulness")
        d = axis["detail"]
        e = d["adoption"]
        m = json.loads((rubric.RESULTS_DIR / slug / "metrics.json").read_text())
        assert e == m["adoption"] and e["as_of"] == m["as_of"]
        assert len({x["name"] for x in e["frontier"]}) == len(e["frontier"]) <= 5
        n = d["pass"] + d["fail"] + d["unverifiable"]
        credit = d["pass"] - 0.5 * d["documented_only"]
        if e["recency"] is not None:
            assert e["matched"] * 2 >= e["total"]
            credit += max(0, min(1, (180 - e["age_days"]) / 90))
            n += 1
        if e["coverage"] is not None:
            assert len(e["frontier"]) >= 3
            credit += 2 * mean(x["tested"] for x in e["frontier"])
            n += 2
        assert axis["score"] == pytest.approx(credit / n), slug


def test_public_review_matches_sample_and_published_agreement():
    from benchbench import people

    rows = people.sample()["rows"]
    votes = json.loads(people.PATH.with_name("verdicts.json").read_text())
    assert set(votes) == {f"{r['slug']}/{r['check']}" for r in rows}
    assert len(rows) == 40 and len({r["slug"] for r in rows}) == 33
    assert set(votes.values()) == {"pass", "fail", "unsure"}
    disagreements = {(r["slug"], r["check"]) for r in rows
                     if votes[f"{r['slug']}/{r['check']}"] not in ("unsure", r["auditor"])}
    assert disagreements == {("osworld", "C.4"), ("exploitgym", "T.8"),
                             ("fiction-livebench", "K.3"), ("eq-bench-creative-writing", "BB.1")}
    expected = {"sampled": 40, "reviewed": 36, "agreement": 32/36}
    assert people.agreement() == expected
    assert json.loads((rubric.RESULTS_DIR / "instrument.json").read_text())["people"] == expected
    assert json.loads((rubric.RESULTS_DIR / "leaderboard.json").read_text())["instrument"]["people"] == expected


def test_rank_precision_uses_only_visible_ratings():
    from benchbench.instrument import rank_precision
    data = json.loads((rubric.RESULTS_DIR / "leaderboard.json").read_text())
    visible = [b for b in data["benchmarks"] if not b.get("superseded_by") and b.get("composite_ci")]
    stats = rank_precision()
    assert stats["neighbour_pairs"] == len(visible) - 1
    assert stats["neighbours_separated"] == sum(
        a["composite_ci"][0] > b["composite_ci"][1] for a, b in zip(visible, visible[1:])
    )
    for key, value in stats.items():
        assert data["instrument"]["precision"][key] == value


def test_review_followup_matches_public_evidence():
    from benchbench import store
    audit = {r.id: r for r in store.load_audit("bench-bench").items}
    # The self-audit reports the person's re-check (32 of 36, 89%) and cites where it is published.
    for key in ("O.x.6", "O.c.1"):
        assert any(x in audit[key].note for x in ("32 of 36", "4 of 36", "89%"))
        assert any("verdicts.json" in link or "instrument.json" in link for link in audit[key].evidence)
    for slug, status in [("aider-polyglot", "pass"), ("ifbench", "unverifiable"), ("exploitgym", "fail")]:
        row = next(r for r in store.load_audit(slug).items if r.id == "T.8")
        assert row.status.value == status


def test_second_round_is_blind_and_fresh():
    from benchbench import people
    rows = people.blind_sample()["rows"]
    keys = {(r["slug"], r["check"]) for r in rows}
    assert len(keys) == len(rows) == 40
    assert keys.isdisjoint((r["slug"], r["check"]) for r in people.sample()["rows"])
    assert all(not ({"auditor", "note", "status", "reviewer"} & r.keys()) and not r["evidence"]
               and r["person"] is None for r in rows)
