import csv
import math
from types import SimpleNamespace

from benchbench import collected, rubric, store, watch


def test_terminal_versions_have_separate_sources():
    card = rubric.load_card("terminal-bench-4-1")
    assert card.n_items == 66 and not card.epoch
    assert rubric.load_card("terminal-bench").n_items == 89
    with (collected.SCORES_DIR / f"{card.slug}.csv").open() as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == 72 and len({row["model"] for row in rows}) == 59
    for row in rows:
        assert row["source"] == "https://www.tbench.ai/?version=4.1"
        assert int(row["trials"]) == 5 * card.n_items
        assert math.isclose(float(row["score"]), int(row["successes"]) / int(row["trials"]))
        assert 0 <= float(row["stderr"]) < 1
        if float(row["stderr"]) == 0:
            assert int(row["successes"]) == 0
    audit = store.load_audit(card.slug)
    assert {i.id for i in audit.items} == {i.id for i in rubric.applicable_items(card)}


def test_release_detection(monkeypatch):
    cards = [rubric.load_card("terminal-bench"), rubric.load_card("terminal-bench-4-1")]
    assert watch.missing_series(cards, {
        "Terminal Bench": {"source_file": "terminalbench_external.csv"},
        "Older": {"source_file": "old.csv", "superseded_by": "New"},
        "New": {"source_file": "new.csv"},
    }) == ["New"]
    tags = SimpleNamespace(stdout="abc refs/tags/v4.1.0\nabc refs/tags/v5.0.0-rc1\n")
    monkeypatch.setattr(watch.subprocess, "run", lambda *args, **kwargs: tags)
    assert watch.terminal_release_notice(cards) is None
    tags.stdout += "abc refs/tags/v10.0.0\n"
    assert "v10.0.0" in watch.terminal_release_notice(cards)


def test_projection_is_downward_only_and_excludes_measured_names():
    from datetime import date

    from benchbench.epoch import Score
    from benchbench.projection import project

    old = [Score(str(i), p) for i, p in enumerate([.2, .3, .5, .7, .9, .1, .4])]
    # A common halving of the odds, with another effort for model 6 already measured.
    new = [Score(s.model, s.value / (2 - s.value)) for s in old[:5]] + [Score("6-high", .5)]
    dates = {s.model: date(2025, 1, 1) for s in old}
    names = {"6-high": "Six", "6": "Six"}
    theta = {s.model: i for i, s in enumerate(old)}

    def run(target):
        return project(old, target, names, dates, theta, date(2026, 1, 1), "Earlier")

    assert run(new[:4])["reason"] == "overlap"
    assert run(old[:5])["reason"] == "validation"
    result = run(new)
    assert result["mae"] < 1e-10
    row, = result["rows"]
    assert row["version"] == "5" and row["outside"]
    assert math.isclose(row["score"], .1 / 1.9)


def test_historical_estimates_do_not_enter_reported_scores():
    import json

    for slug in ("frontiercode", "osworld-2", "terminal-bench-4-1"):
        data = json.loads((rubric.RESULTS_DIR / slug / "metrics.json").read_text())
        projection = data["projection"]
        actual = data["model_scores"]
        assert len(actual) == data["n_scores"]
        if slug == "terminal-bench-4-1":
            assert projection["reason"] == "overlap" and not projection["rows"]
            continue
        assert projection["rows"] and projection["mae"] < projection["baseline_mae"]
        for row in projection["rows"]:
            assert row["model"] not in {m["model"] for m in actual}
            assert row["strength"] < min(m["strength"] for m in actual if m["strength"] is not None)
            assert 0 <= row["score"] <= row["previous"]


def test_novelty_uses_first_dates_for_target_and_peer():
    from datetime import date

    from benchbench.epoch import EpochData, Score
    from benchbench.metrics import novelty
    from benchbench.releases import BY_CARD

    theta = {str(i): i / 10 for i in range(15)}
    values = {key: .15 + .2 * (int(key) % 3) for key in theta}
    matrix = {k: values for k in ("OSWorld", "OSWorld 2.0", "Terminal Bench", "unrelated")}
    data = EpochData(root=None, matrix=matrix, meta={
        "OSWorld 2.0": {"release_date": "2026-06-26"},
        "unrelated": {"release_date": "2025-07-01"},
    })
    result = novelty(data, "Terminal-Bench 4.1", [Score(k, v) for k, v in values.items()],
                     date(2026, 11, 9), theta=theta, series=BY_CARD["terminal-bench-4-1"])
    assert result["released"] == "2025-05-19"
    assert result["later"] == ["unrelated"]
    assert [(r["name"], r["released"]) for r in result["comparisons"]] == [("OSWorld 2.0", "2024-04-11")]


def test_archives_remain_accessible_and_never_compare_to_their_own_series():
    import json

    from benchbench.releases import BY_CARD, successors

    assert successors({"terminal-bench"}) == {}
    board = json.loads((rubric.RESULTS_DIR / "leaderboard.json").read_text())
    rows = {r["slug"]: r for r in board["benchmarks"]}
    assert {slug: b["superseded_by"] for slug, b in rows.items() if "superseded_by" in b} == successors(rows)
    for slug, series in BY_CARD.items():
        row = rows[slug]
        n = next(a["detail"] for a in row["axes"] if a["axis"] == "novelty")
        assert n["released"] == series.first
        assert not set(series.epoch).intersection(c["name"] for c in n.get("comparisons", []))
        assert not set(n.get("candidates", [])).intersection(rows[k]["name"] for k in series.cards)
    assert rows["terminal-bench-4-1"]["released"] == "2026-11-09"
