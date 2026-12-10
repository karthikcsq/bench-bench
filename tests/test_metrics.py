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
