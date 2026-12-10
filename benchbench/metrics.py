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


# ---------------------------------------------------------------- shared: fit on the strength scale


def _strength_fit(data: EpochData, target_name: str, target: list[Score], rb: float, ceil: float):
    """Place the benchmark on the overall-strength scale, the way Epoch AI's Capabilities Index
    does: logit(share of the usable range) = mu + slope * strength. Returns the fit, the strength
    of every model, and the per-model points used. None when too few models overlap."""
    theta = _fit_general_factor(data.matrix, exclude=target_name)
    if not theta:
        return None
    span = ceil - rb
    pts = [(s, theta[s.model]) for s in target if s.model in theta]
    if len(pts) < MIN_MODELS or span <= 0:
        return None
    t = np.array([th for _, th in pts])
    y = _logit(np.array([(s.value - rb) / span for s, _ in pts]))
    if np.std(t) == 0:
        return None
    slope, mu = np.polyfit(t, y, 1)
    return {"mu": float(mu), "slope": float(slope), "theta": theta, "pts": pts, "y": y, "t": t}


def _frontier_strength(theta: dict[str, float], dates: dict, today: date) -> tuple[float, float | None]:
    """Strength of today's frontier (median of the five strongest models) and how fast the
    frontier has moved per month over the past 18 months."""
    top = sorted(theta.values(), reverse=True)[:5]
    C = float(np.median(top))
    dated = sorted((dates[m], th) for m, th in theta.items() if dates.get(m))
    if not dated:
        return C, None
    pts, best = [], -1e9
    for d, th in dated:
        best = max(best, th)
        if d >= today - timedelta(days=548):
            pts.append(((d - dated[0][0]).days / 30.44, best))
    if len(pts) < 3 or np.ptp([p[0] for p in pts]) == 0:
        return C, None
    g = float(np.polyfit([p[0] for p in pts], [p[1] for p in pts], 1)[0])
    return C, (g if g > 1e-4 else None)


# ---------------------------------------------------------------- headroom on the difficulty curve


def headroom_curve(
    data: EpochData, target_name: str, target: list[Score], rb: float, ceil: float, today: date | None = None
) -> dict | None:
    """Where today's frontier sits on this benchmark's difficulty curve, and how long until it
    reaches 90% of the usable range at the frontier's recent pace.

    room = 1 - expected share of the range for a frontier model
    runway = min(1, months to 90% / 24)
    score = mean(room, runway)
    """
    today = today or date.today()
    fit = _strength_fit(data, target_name, target, rb, ceil)
    if fit is None or fit["slope"] <= 0.05:
        return None
    C, g = _frontier_strength(fit["theta"], data.model_dates, today)
    sig = lambda x: 1 / (1 + math.exp(-x))  # noqa: E731
    expected = sig(fit["mu"] + fit["slope"] * C)
    room = 1 - expected
    theta_sat = (math.log(9) - fit["mu"]) / fit["slope"]  # where the curve reaches 90%
    months = max(0.0, (theta_sat - C) / g) if g else None
    parts = [room] + ([min(1.0, months / 24)] if months is not None else [])
    return {
        "score": float(np.mean(parts)),
        "method": "curve",
        "expected_frontier": expected,
        "room": room,
        "months_to_90": months,
        "difficulty": -fit["mu"] / fit["slope"],
        "slope": fit["slope"],
        "best": max(s.value for s in target),
        "ceiling": ceil,
        "random_baseline": rb,
        "n_models": len(fit["pts"]),
    }


# ---------------------------------------------------------------- reliability


def reliability(
    target: list[Score], today: date | None = None, sims: int = 1000, seed: int = 0, n_items: int | None = None
) -> dict | None:
    """Can the benchmark's numbers rank today's models? Needs per-model standard errors.

    snr: spread of recent models' scores over their median standard error; 20 or more is full marks.
    power: median gap between successive frontier records over the minimum detectable difference.
    rank_stability: mean Kendall tau between two simulated reruns of the top ten models.
    """
    today = today or date.today()
    with_se = [s for s in target if s.stderr is not None and s.stderr > 0]
    source = "published"
    if len(with_se) < 5 and n_items:
        # No published error bars: use the sampling error of a score on n_items questions,
        # sqrt(p(1-p)/n). It ignores run-to-run randomness, so it is a lower bound on noise.
        with_se = [
            Score(s.model, s.value, s.release, math.sqrt(max(s.value * (1 - s.value), 1e-4) / n_items))
            for s in target
        ]
        source = "estimated from item count"
    if len(with_se) < 5:
        return None
    recent = [s for s in with_se if s.release and s.release >= today - timedelta(days=365)]
    if len(recent) < 5:
        recent = sorted(with_se, key=lambda s: s.release or date.min)[-10:]
    se_med = float(np.median([s.stderr for s in recent]))
    signal = float(np.std([s.value for s in recent]))
    snr = signal / se_med if se_med else None
    snr_score = None if snr is None else float(np.clip(math.log10(max(snr, 1e-9)) / math.log10(20), 0, 1))

    mdd = 2.80 * math.sqrt(2) * se_med
    gaps, best = [], None
    for s in sorted((x for x in target if x.release), key=lambda x: x.release):
        if best is not None and s.value > best and s.release >= today - timedelta(days=548):
            gaps.append(s.value - best)
        best = s.value if best is None else max(best, s.value)
    frontier_gap = float(np.median(gaps)) if len(gaps) >= 2 else None
    power = None if frontier_gap is None or mdd == 0 else float(min(1.0, frontier_gap / mdd))

    top = sorted(with_se, key=lambda s: -s.value)[:10]
    tau = None
    if len(top) >= 4:
        rng = np.random.default_rng(seed)
        v = np.array([s.value for s in top])
        se = np.array([s.stderr for s in top])
        taus = []
        for _ in range(sims):
            a = v + rng.normal(0, se)
            b = v + rng.normal(0, se)
            taus.append(_kendall(a, b))
        tau = float(np.mean(taus))

    parts = [p for p in (snr_score, power, None if tau is None else max(0.0, tau)) if p is not None]
    if not parts:
        return None
    return {
        "score": float(np.mean(parts)),
        "snr": snr,
        "snr_score": snr_score,
        "mdd": mdd,
        "frontier_gap": frontier_gap,
        "power": power,
        "rank_stability": tau,
        "stderr_source": source,
        "n_models": len(with_se),
    }


def _kendall(a: np.ndarray, b: np.ndarray) -> float:
    n = len(a)
    s = 0
    for i in range(n):
        for j in range(i + 1, n):
            s += np.sign(a[i] - a[j]) * np.sign(b[i] - b[j])
    return float(s / (n * (n - 1) / 2))


# ---------------------------------------------------------------- contamination signal


def release_drift(
    data: EpochData, target_name: str, target: list[Score], released: date | None, rb: float, ceil: float,
    lag_days: int = 182, min_side: int = 10,
) -> dict | None:
    """Do models released well after the benchmark score above what their overall strength
    predicts? A positive gap (in logit units) suggests leakage into training data or training
    aimed at the benchmark. Genuine progress on a skill other benchmarks miss looks the same,
    so this is a signal, scored gently: score = 1 - min(1, max(0, gap)).
    """
    if released is None:
        return None
    fit = _strength_fit(data, target_name, target, rb, ceil)
    if fit is None:
        return None
    resid = fit["y"] - (fit["mu"] + fit["slope"] * fit["t"])
    cutoff = released + timedelta(days=lag_days)
    after, before = [], []
    for (s, _), r in zip(fit["pts"], resid):
        d = s.release or data.model_dates.get(s.model)
        if d is None:
            continue
        (after if d > cutoff else before if d <= released else []).append(float(r))
    if len(after) < min_side or len(before) < min_side:
        return None
    gap = float(np.mean(after) - np.mean(before))
    se = math.sqrt(np.var(after, ddof=1) / len(after) + np.var(before, ddof=1) / len(before))
    return {
        "score": 1.0 - min(1.0, max(0.0, gap)),
        "gap": gap,
        "gap_se": se,
        "n_after": len(after),
        "n_before": len(before),
    }


# ---------------------------------------------------------------- fallbacks when data is thin


def headroom_best_score(target: list[Score], rb: float, ceil: float) -> dict | None:
    """With too few models to fit a curve: the room above the best reported score."""
    if not target or ceil <= rb:
        return None
    best = max(s.value for s in target)
    room = max(0.0, min(1.0, (ceil - best) / (ceil - rb)))
    return {
        "score": room,
        "method": "best score",
        "room": room,
        "best": best,
        "ceiling": ceil,
        "random_baseline": rb,
        "n_models": len(target),
    }


def reliability_from_items(n_items: int, best: float, reference_step: float) -> dict:
    """With only a question count: compare the smallest difference the benchmark can detect
    (at the level of its best score) with the typical gain from one frontier record to the
    next, measured on benchmarks where we can see it."""
    p = min(max(best, 0.05), 0.95)
    se = math.sqrt(p * (1 - p) / n_items)
    mdd = 2.80 * math.sqrt(2) * se
    power = float(min(1.0, reference_step / mdd)) if mdd else None
    return {
        "score": power,
        "method": "item count",
        "mdd": mdd,
        "reference_step": reference_step,
        "n_items": n_items,
        "stderr_source": "estimated from item count",
    }


def novelty_from_catalog(card, earlier: list) -> dict:
    """With no overlapping score data: compare what the benchmark tests and how it is graded
    with earlier benchmarks in the same area that still have room left.

    similarity = share of grading methods in common (Jaccard), plus 0.25 if both are agentic
    or both static, capped at 1. Novelty = 1 - 0.6 * max similarity, so a close sibling costs
    at most 60 points and a different method in the same area costs much less."""
    def sim(a, b):
        ma, mb = set(a.eval_methods), set(b.eval_methods)
        j = len(ma & mb) / len(ma | mb) if ma | mb else 0.0
        return min(1.0, j + (0.25 if a.kind == b.kind else 0.0))

    if not earlier:
        return {"score": 1.0, "method": "catalog", "nearest": None, "compared": 0}
    scored = sorted(((sim(card, e), e) for e in earlier), key=lambda x: -x[0])
    top, e = scored[0]
    return {
        "score": float(1 - 0.6 * top),
        "method": "catalog",
        "nearest": {"name": e.name, "similarity": top},
        "compared": len(earlier),
    }


def reliability_from_scatter(data: EpochData, target_name: str, target: list[Score], rb: float, ceil: float) -> dict | None:
    """With no error bars and no question count: estimate noise from how far scores scatter
    around the benchmark's difficulty curve. The scatter includes real differences between
    models as well as noise, so this overstates noise and the result is a cautious lower bound."""
    fit = _strength_fit(data, target_name, target, rb, ceil)
    if fit is None:
        return None
    span = ceil - rb
    pred = rb + span / (1 + np.exp(-(fit["mu"] + fit["slope"] * fit["t"])))
    obs = np.array([s.value for s, _ in fit["pts"]])
    se = float(np.std(obs - pred, ddof=2))
    if se <= 0:
        return None
    with_se = [Score(s.model, s.value, s.release or data.model_dates.get(s.model), se) for s, _ in fit["pts"]]
    out = reliability(with_se)
    if out:
        out.update(method="scatter", stderr_source="scatter around the difficulty curve (upper bound on noise)")
    return out
