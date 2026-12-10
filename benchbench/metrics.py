"""Data-driven axes: discriminative power and novelty, computed from public model scores.

Novelty asks how much of a benchmark's variation across models is already explained by
(a) a general-capability factor fitted on every other benchmark, and (b) its single most
similar benchmark. A benchmark whose scores are mostly predicted by either adds little.
"""

from __future__ import annotations

import math
from datetime import date, timedelta

import numpy as np

from .epoch import EpochData, Score, _date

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
    if not benches:
        return {}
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


PRIOR_MIN_OVERLAP = 10  # small overlaps are discounted by the lower confidence bound
SATURATED_HEADROOM = 0.10  # an earlier benchmark with less room than this no longer counts as a source


def _residual_corr(a: np.ndarray, b: np.ndarray, g: np.ndarray) -> float:
    """Correlation of a and b after regressing each on g (a partial correlation)."""
    if len(g) < 4 or np.std(g) == 0:
        return float("nan")
    X = np.stack([np.ones_like(g), g], 1)
    ra = a - X @ np.linalg.lstsq(X, a, rcond=None)[0]
    rb = b - X @ np.linalg.lstsq(X, b, rcond=None)[0]
    if np.std(ra) == 0 or np.std(rb) == 0:
        return float("nan")
    return float(np.corrcoef(ra, rb)[0, 1])


def _headroom_of(data: EpochData, name: str, vals: dict[str, float]) -> float | None:
    meta = data.meta.get(name) or {}
    try:
        rb = float(meta.get("random_baseline") or 0.0)
        ceil = float(meta.get("score_ceiling") or 1.0)
    except ValueError:
        return None
    if ceil <= rb or not vals:
        return None
    return (ceil - max(vals.values())) / (ceil - rb)


def novelty(
    data: EpochData, target_name: str, target: list[Score], released: date | None = None
) -> dict | None:
    """Does this benchmark tell you something that earlier, still-useful benchmarks don't?

    Redundancy is agreement with an earlier benchmark *beyond* overall model strength: both
    score series have the general factor regressed out, and the residuals are correlated.
    Two benchmarks that use different methods but both track capability leave unrelated
    residuals and are not redundant; two that test the same specific skill the same way are.

    Novelty = 1 - r_low^2 against the most redundant earlier benchmark that still has headroom.
    Tracking a later benchmark or a saturated predecessor costs nothing. How well overall
    strength predicts the benchmark (r2_general) is reported, not penalized.
    """
    tvals = {s.model: s.value for s in target}
    if len(tvals) < MIN_MODELS:
        return None

    theta = _fit_general_factor(data.matrix, exclude=target_name)
    shared = [m for m in tvals if m in theta]
    y = _logit(np.array([tvals[m] for m in shared])) if shared else np.array([])
    r2_general = _r2(y, np.array([theta[m] for m in shared])) if len(shared) >= MIN_MODELS else None

    nearest, considered, skipped_saturated, skipped_later = None, 0, 0, 0
    for b, vals in data.matrix.items():
        if b == target_name:
            continue
        common = [m for m in tvals if m in vals and m in theta]
        if len(common) < PRIOR_MIN_OVERLAP:
            continue
        b_released = _date((data.meta.get(b) or {}).get("release_date"))
        if released and b_released and b_released >= released:
            skipped_later += 1
            continue
        hr = _headroom_of(data, b, vals)
        if hr is not None and hr < SATURATED_HEADROOM:
            skipped_saturated += 1
            continue
        considered += 1
        g = np.array([theta[m] for m in common])
        ya = _logit(np.array([tvals[m] for m in common]))
        yb = _logit(np.array([vals[m] for m in common]))
        r_raw = float(np.corrcoef(ya, yb)[0, 1])
        # Agreement beyond overall strength: correlate what's left after removing the general
        # factor from both. Different methods that both track capability leave unrelated residuals.
        r = _residual_corr(ya, yb, g)
        if math.isnan(r) or r <= 0:
            continue
        r_low = _r_lower_bound(r, len(common) - 1)
        if nearest is None or r_low > nearest["r_low"]:
            nearest = {
                "name": b,
                "r": r,
                "r_raw": r_raw,
                "r_low": r_low,
                "n": len(common),
                "released": b_released.isoformat() if b_released else None,
            }

    if nearest is None and not (skipped_saturated or skipped_later):
        # No other benchmark shares enough models to compare against: unknown, not novel.
        return None
    return {
        "score": 1.0 - (nearest["r_low"] ** 2 if nearest else 0.0),
        "r2_general": r2_general,
        "nearest": nearest,
        "considered": considered,
        "skipped_saturated": skipped_saturated,
        "skipped_later": skipped_later,
        "n_models": len(tvals),
    }
