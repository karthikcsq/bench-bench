import math
import random
from datetime import date, timedelta

from benchbench.epoch import EpochData, Score
from benchbench.metrics import discriminative_power, novelty


def _world(seed=0, n_models=80):
    """Eight earlier benchmarks that track only overall strength g, plus one ("prior") that
    also tests a specific skill k. Scores are scaled to 0.8 so none is saturated."""
    rng = random.Random(seed)
    g = {f"m{i}": rng.gauss(0, 1) for i in range(n_models)}
    k = {m: rng.gauss(0, 1) for m in g}  # a specific skill, independent of g
    sig = lambda x: 0.8 / (1 + math.exp(-x))  # noqa: E731
    matrix = {f"b{j}": {m: sig(1.2 * g[m] + rng.gauss(0, 0.3)) for m in g} for j in range(8)}
    matrix["prior"] = {m: sig(1.2 * g[m] + 1.2 * k[m] + rng.gauss(0, 0.3)) for m in g}
    meta = {b: {"release_date": "2020-01-01", "random_baseline": "0", "score_ceiling": "1"} for b in matrix}
    return EpochData(root=None, matrix=matrix, meta=meta), g, k, sig, rng


LATER = date(2025, 1, 1)


def test_tracking_overall_strength_is_not_penalized():
    data, g, k, sig, rng = _world()
    target = [Score(m, sig(1.2 * g[m] + rng.gauss(0, 0.3))) for m in g]
    n = novelty(data, "t", target, LATER)
    assert n["r2_general"] > 0.7  # mostly general capability
    assert n["score"] > 0.9  # but that is not redundancy


def test_same_specific_skill_as_earlier_benchmark_is_redundant():
    data, g, k, sig, rng = _world()
    target = [Score(m, sig(1.2 * g[m] + 1.2 * k[m] + rng.gauss(0, 0.3))) for m in g]
    n = novelty(data, "t", target, LATER)
    assert n["nearest"]["name"] == "prior"
    assert n["score"] < 0.5


def test_later_or_saturated_benchmarks_do_not_count():
    data, g, k, sig, rng = _world()
    target = [Score(m, sig(1.2 * g[m] + 1.2 * k[m] + rng.gauss(0, 0.3))) for m in g]
    assert novelty(data, "t", target, date(2019, 1, 1))["score"] == 1.0  # prior came later
    data.matrix["prior"] = {m: 0.99 for m in data.matrix["prior"]} | {"m0": 0.995}
    assert novelty(data, "t", target, LATER)["score"] > 0.9  # prior is saturated


def test_novelty_needs_overlap():
    data = EpochData(root=None, matrix={"a": {"x1": 0.5}})
    assert novelty(data, "t", [Score("m1", 0.5)]) is None
    target = [Score(f"m{i}", 0.1 * i) for i in range(12)]
    assert novelty(data, "t", target) is None  # nothing shares models with it


def test_discrimination_saturated_vs_open():
    today = date(2026, 12, 1)
    sat = [Score(f"m{i}", 0.90 + i * 0.006, today - timedelta(days=30 * (15 - i)), 0.01) for i in range(15)]
    open_ = [Score(f"m{i}", 0.05 + i * 0.01, today - timedelta(days=30 * (15 - i)), 0.01) for i in range(15)]
    s = discriminative_power(sat, 0.0, 1.0, today)
    o = discriminative_power(open_, 0.0, 1.0, today)
    assert s["headroom"] < 0.05 and o["headroom"] > 0.75
    assert o["score"] > s["score"]


def test_reliability_estimates_error_bars_from_item_count():
    from benchbench.metrics import reliability

    today = date(2026, 12, 1)
    scores = [Score(f"m{i}", 0.3 + 0.05 * i, today - timedelta(days=20 * (12 - i))) for i in range(12)]
    assert reliability(scores, today) is None  # no error bars, no item count
    few = reliability(scores, today, n_items=30)
    many = reliability(scores, today, n_items=3000)
    assert few["stderr_source"] == "estimated from item count"
    assert many["score"] > few["score"]  # more questions, less noise


def test_novelty_accounts_for_every_eligible_comparison_and_exclusion():
    data, g, k, sig, rng = _world()
    target = [Score(m, sig(1.2 * g[m] + 1.2 * k[m] + rng.gauss(0, 0.3))) for m in g]
    data.meta["b0"]["release_date"] = LATER.isoformat()
    data.matrix["b1"]["m0"] = 0.99
    data.matrix["b2"] = dict(list(data.matrix["b2"].items())[:9])
    n = novelty(data, "target", target, LATER)
    assert n["later"] == ["b0"]
    assert n["saturated"] == ["b1"]
    assert len(n["comparisons"]) == n["considered"] == 6
    assert n["nearest"] == n["comparisons"][0]
    assert n["score"] == 1 - n["nearest"]["r_low"] ** 2
    assert n["matched"] == len(target)
    assert all(c["n"] >= 10 for c in n["comparisons"])


def test_zero_lower_bounds_show_strongest_observed_match_without_a_penalty(monkeypatch):
    from benchbench import metrics

    data, g, _, sig, _ = _world(n_models=12)
    target = [Score(m, sig(g[m])) for m in g]
    values = iter([0.05, 0.4] + [-0.25] * 7)
    monkeypatch.setattr(metrics, "_residual_corr", lambda *args: next(values))
    n = novelty(data, "target", target, LATER)
    assert n["score"] == 1
    assert n["nearest"]["name"] == "b1"
    assert n["nearest"]["r_low"] == 0
    assert n["nearest"] == n["comparisons"][0]


def test_headroom_components_reproduce_the_score():
    from benchbench.metrics import headroom_curve

    data, g, _, sig, _ = _world()
    target = [Score(m, sig(g[m]), stderr=0.03) for m in g]
    d = headroom_curve(data, "target", target, 0.2, 1.0)
    assert d["monthly_gain"] is None and d["months_to_90"] is None
    assert d["score"] == d["room"] == 1 - d["expected_frontier"]
    y = d["slope"] * (d["frontier_strength"] - d["difficulty"])
    assert math.isclose(d["expected_frontier"], 1 / (1 + math.exp(-y)))
    observed = discriminative_power(target, 0.2, 1.0)
    assert observed["method"] == "observed"
    assert observed["pairs"] == 9
    assert observed["score"] == (observed["headroom"] + observed["resolution"]) / 2


def test_catalog_and_arena_expose_their_inputs():
    from benchbench.collected import elo_separation
    from benchbench.metrics import novelty_from_catalog
    from benchbench.models import BenchmarkCard

    target = BenchmarkCard(name="Target", slug="target", eval_methods=["unit_test"])
    other = BenchmarkCard(name="Other", slug="other", eval_methods=["llm_judge"])
    near = BenchmarkCard(name="Near", slug="near", eval_methods=["unit_test", "llm_judge"])
    n = novelty_from_catalog(target, [other, near])
    assert n["candidates"] == ["Near", "Other"]
    assert n["nearest"]["similarity"] == 0.75
    assert n["score"] == 1 - 0.6 * 0.75
    assert novelty_from_catalog(target, [])["compared"] == 0
    arena = elo_separation([1500, 1420, 1300, 1440, 1400, 1380])
    assert (arena["leader_elo"], arena["fifth_elo"]) == (1500, 1380)
    assert math.isclose(arena["score"], (arena["win_rate_vs_5th"] - 0.5) / 0.25)


def test_adoption_uses_release_dates_and_counts_public_names_once():
    from benchbench.metrics import adoption_evidence
    today = date(2026, 12, 12)
    models = ["a", "a2", "b", "c", "old", "future", "other", "thin"]
    data = EpochData(root=None, model_names={"a": "A", "a2": "A"})
    data.matrix = {str(j): dict.fromkeys(models + ["extra"], 0.5) for j in range(4)}
    del data.matrix["2"]["thin"]
    data.model_dates = {m: today - timedelta(days=135) for m in models}
    data.model_dates["old"] = today - timedelta(days=183)
    data.model_dates["future"] = today + timedelta(days=1)
    theta = dict(zip(models, (1, 2, 3, 4, 5, 6, 7, 8)))
    rows = [Score("a2", 0.2, today), Score("ext:unknown", 0.4, today)]
    result = adoption_evidence(data, "3", rows, set(models) - {"other"}, theta, today)
    assert result["matched"] == 1
    assert result["recency"] == 0.5
    assert result["coverage"] == 1 / 3
    assert result["frontier"] == [
        {"name": "c", "tested": False}, {"name": "b", "tested": False}, {"name": "A", "tested": True},
    ]
    rows.append(Score("ext:another", 0.9, today))
    sparse = adoption_evidence(data, "3", rows, set(models), theta, today)
    assert sparse["coverage"] is sparse["recency"] is None
    assert adoption_evidence(data, "3", rows[:1], {"b", "c"}, theta, today)["coverage"] is None
    for age, expected in ((0, 1), (90, 1), (180, 0), (181, 0)):
        data.model_dates["a2"] = today - timedelta(days=age)
        assert adoption_evidence(data, "3", rows[:1], set(), theta, today)["recency"] == expected


def test_headroom_minimizes_score_errors_with_floor_and_ceiling():
    import numpy as np
    from benchbench.metrics import _logit, headroom_curve

    data, *_ = _world()
    x = np.linspace(-2, 2, 15)
    shares = 1 / (1 + np.exp(-1.8 * (x - .4)))
    theta = {str(i): t for i, t in enumerate(x)}

    def fit(y):
        target = [Score(str(i), .2 + .6 * v, None) for i, v in enumerate(y)]
        return headroom_curve(data, "target", target, .2, .8, theta=theta)

    d = fit(shares)
    assert np.isclose(d["slope"], 1.8)
    assert np.isclose(d["difficulty"], .4)
    shares[0], shares[-1] = -.1, 1
    d = fit(shares)
    predicted = 1 / (1 + np.exp(-d["slope"] * (x - d["difficulty"])))
    previous = 1 / (1 + np.exp(-np.polyval(np.polyfit(x, _logit(shares), 1), x)))
    assert np.sum((shares - predicted) ** 2) < np.sum((shares - previous) ** 2)
    assert fit(shares[::-1]) is None
