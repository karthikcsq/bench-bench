import random
from datetime import date, timedelta

from benchbench.epoch import EpochData, Score
from benchbench.metrics import discriminative_power, novelty


def _world(seed=0, n_models=60, n_bench=8):
    rng = random.Random(seed)
    g = {f"m{i}": rng.gauss(0, 1) for i in range(n_models)}
    other = {m: rng.gauss(0, 1) for m in g}  # a second, independent ability
    sig = lambda x: 1 / (1 + 2.718281828 ** (-x))  # noqa: E731
    matrix = {f"b{j}": {m: sig(1.5 * g[m] + rng.gauss(0, 0.2)) for m in g} for j in range(n_bench)}
    return g, other, sig, rng, matrix


def test_novelty_separates_redundant_from_new():
    g, other, sig, rng, matrix = _world()
    data = EpochData(root=None, matrix=matrix)
    redundant = [Score(m, sig(1.5 * g[m] + rng.gauss(0, 0.2))) for m in g]
    new = [Score(m, sig(1.5 * other[m] + rng.gauss(0, 0.2))) for m in g]
    r = novelty(data, "redundant", redundant)
    n = novelty(data, "new", new)
    assert r["score"] < 0.2
    assert n["score"] > 0.7


def test_novelty_needs_enough_models():
    data = EpochData(root=None, matrix={"a": {"m1": 0.5}})
    assert novelty(data, "t", [Score("m1", 0.5)]) is None


def test_discrimination_saturated_vs_open():
    today = date(2026, 12, 1)
    sat = [Score(f"m{i}", 0.90 + i * 0.006, today - timedelta(days=30 * (15 - i)), 0.01) for i in range(15)]
    open_ = [Score(f"m{i}", 0.05 + i * 0.01, today - timedelta(days=30 * (15 - i)), 0.01) for i in range(15)]
    s = discriminative_power(sat, 0.0, 1.0, today)
    o = discriminative_power(open_, 0.0, 1.0, today)
    assert s["headroom"] < 0.05 and o["headroom"] > 0.75
    assert o["score"] > s["score"]
