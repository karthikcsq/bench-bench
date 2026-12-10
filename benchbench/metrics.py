"""Data-driven axes: discriminative power and novelty, computed from public model scores.

Novelty asks how much of a benchmark's variation across models is already explained by
(a) a general-capability factor fitted on every other benchmark, and (b) its single most
similar benchmark. A benchmark whose scores are mostly predicted by either adds little.
"""

from __future__ import annotations

import math
from datetime import date, timedelta

import numpy as np

from .epoch import EpochData, Score

MIN_MODELS = 10
MIN_OVERLAP = 8
NEAREST_MIN_OVERLAP = 20  # pairwise redundancy needs enough shared models to mean anything


def _logit(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0.01, 0.99)
    return np.log(x / (1 - x))


def _normalize(v: float, random_baseline: float, ceiling: float) -> float:
    span = ceiling - random_baseline
    return (v - random_baseline) / span if span > 0 else v


# ---------------------------------------------------------------- discriminative power


def discriminative_power(
    scores: list[Score],
    random_baseline: float,
    ceiling: float,
    today: date | None = None,
    top_k: int = 10,
) -> dict | None:
    """Headroom, resolution among top models, and time-to-saturation estimate."""
    if len(scores) < MIN_MODELS:
        return None
    today = today or date.today()
    best = max(s.value for s in scores)
    headroom = max(0.0, min(1.0, (ceiling - best) / (ceiling - random_baseline)))

    # Resolution: share of adjacent top-k pairs separable at ~95% given reported stderr.
    top = sorted(scores, key=lambda s: -s.value)[:top_k]
    with_se = [s for s in top if s.stderr is not None]
    resolution = None
    if len(with_se) >= 4:
        pairs = list(zip(with_se, with_se[1:]))
        sep = sum(
            1 for a, b in pairs if a.value - b.value > 1.96 * math.hypot(a.stderr, b.stderr)
        )
        resolution = sep / len(pairs)

    # Saturation: slope of the best-so-far frontier over the past 18 months.
    months_to_ceiling = None
    dated = sorted((s for s in scores if s.release), key=lambda s: s.release)
    if dated:
        frontier, running = [], -1.0
        for s in dated:
            running = max(running, s.value)
            frontier.append((s.release, running))
        window = [(d, v) for d, v in frontier if d >= today - timedelta(days=548)]
        if len(window) >= 3:
            t = np.array([(d - window[0][0]).days / 30.44 for d, _ in window])
            v = np.array([v for _, v in window])
            if np.ptp(t) > 0:
                slope = float(np.polyfit(t, v, 1)[0])
                if slope > 1e-4:
                    months_to_ceiling = max(0.0, (ceiling - best) / slope)

    # Score: headroom matters most; resolution and saturation adjust it.
    parts = [headroom]
    if resolution is not None:
        parts.append(resolution)
    if months_to_ceiling is not None:
        parts.append(min(1.0, months_to_ceiling / 24.0))  # 2+ years of runway = full marks
    return {
        "score": float(np.mean(parts)),
        "headroom": headroom,
        "resolution": resolution,
        "best": best,
        "ceiling": ceiling,
        "random_baseline": random_baseline,
        "months_to_ceiling": months_to_ceiling,
        "n_models": len(scores),
    }


# ---------------------------------------------------------------- novelty


def _fit_general_factor(
    matrix: dict[str, dict[str, float]], exclude: str, iters: int = 200, lam: float = 0.1
) -> dict[str, float]:
    """One-factor model x[m,b] = mu[b] + a[b] * theta[m] on logit scores, fitted by
    alternating least squares on observed entries, leaving out `exclude`.
    Returns theta per model. Similar in spirit to Epoch's Capabilities Index."""
    benches = [b for b in matrix if b != exclude and len(matrix[b]) >= MIN_OVERLAP]
    models = sorted({m for b in benches for m in matrix[b]})
    mi = {m: i for i, m in enumerate(models)}
    obs = [(mi[m], j, v) for j, b in enumerate(benches) for m, v in matrix[b].items()]
    rows = np.array([o[0] for o in obs])
    cols = np.array([o[1] for o in obs])
    x = _logit(np.array([o[2] for o in obs]))

    theta = np.zeros(len(models))
    mu = np.array([x[cols == j].mean() for j in range(len(benches))])
    a = np.ones(len(benches))
    # Initialise theta from mean standardized score so ALS starts near the right basin.
    for i in range(len(models)):
        mask = rows == i
        theta[i] = np.mean(x[mask] - mu[cols[mask]]) if mask.any() else 0.0

    for _ in range(iters):
        for j in range(len(benches)):
            mask = cols == j
            t = theta[rows[mask]]
            A = np.stack([np.ones_like(t), t], 1)
            coef = np.linalg.solve(A.T @ A + lam * np.eye(2), A.T @ x[mask])
            mu[j], a[j] = coef
        for i in range(len(models)):
            mask = rows == i
            aj = a[cols[mask]]
            r = x[mask] - mu[cols[mask]]
            theta[i] = (aj @ r) / (aj @ aj + lam)
        theta = (theta - theta.mean()) / (theta.std() or 1.0)
    return dict(zip(models, theta))


def _r2(y: np.ndarray, x: np.ndarray) -> float:
    if len(y) < 3 or np.std(x) == 0 or np.std(y) == 0:
        return 0.0
    r = np.corrcoef(x, y)[0, 1]
    return float(r * r)


def _r_lower_bound(r: float, n: int, z_crit: float = 1.645) -> float:
    """One-sided 95% lower confidence bound on |r| (Fisher z). Small overlaps get shrunk."""
    if n <= 3:
        return 0.0
    z = math.atanh(min(abs(r), 0.999999)) - z_crit / math.sqrt(n - 3)
    return max(0.0, math.tanh(z))


def novelty(data: EpochData, target_name: str, target: list[Score]) -> dict | None:
    """1 - max(R^2 against general factor, lower-bound r^2 against the nearest benchmark)."""
    tvals = {s.model: s.value for s in target}
    if len(tvals) < MIN_MODELS:
        return None

    theta = _fit_general_factor(data.matrix, exclude=target_name)
    shared = [m for m in tvals if m in theta]
    if len(shared) < MIN_MODELS:
        return None
    y = _logit(np.array([tvals[m] for m in shared]))
    r2_general = _r2(y, np.array([theta[m] for m in shared]))

    nearest, nearest_r, nearest_low, nearest_n = None, 0.0, 0.0, 0
    for b, vals in data.matrix.items():
        if b == target_name:
            continue
        common = [m for m in tvals if m in vals]
        if len(common) < NEAREST_MIN_OVERLAP:
            continue
        r = float(
            np.corrcoef(
                _logit(np.array([tvals[m] for m in common])),
                _logit(np.array([vals[m] for m in common])),
            )[0, 1]
        )
        if math.isnan(r):
            continue
        r_low = _r_lower_bound(r, len(common))
        if r_low > nearest_low:
            nearest, nearest_r, nearest_low, nearest_n = b, r, r_low, len(common)

    explained = max(r2_general, nearest_low**2)
    return {
        "score": 1.0 - explained,
        "r2_general": r2_general,
        "nearest": {"name": nearest, "r": nearest_r, "r_low": nearest_low, "n": nearest_n} if nearest else None,
        "n_models": len(shared),
    }
