"""Historical comparisons for compatible versions with missing lower-strength data."""

from collections import Counter
from datetime import date

import numpy as np

from .metrics import MIN_MODELS, _logit

# Only paired fractional scores where higher is better. Do not join distinct
# domains (e.g. retail vs telecom) or use any projected input as an observation.
PREDECESSORS = {
    "terminal-bench-4-1": ("terminal-bench", "Terminal-Bench 2.0"),
    "osworld-2": ("osworld", "OSWorld"),
    "frontiercode": (None, "FrontierCode 1.1"),
}
MIN_PAIRS = 5


def project(old, new, names, dates, theta, released: date, source: str):
    """Estimate a common change in log odds with one vote per model name."""
    def name(key):
        return names.get(key, key.removeprefix("ext:")).casefold()

    def eligible(rows):
        return {s.model: s.value for s in rows if not s.model.startswith("ext:") and 0 <= s.value <= 1}

    before, after = eligible(old), eligible(new)
    measured = {name(s.model) for s in new}
    strengths = [theta[k] for k in after if k in theta]
    shared = sorted(before.keys() & after.keys())
    # Exclude ambiguous pairs rather than taking whichever effort performed best.
    counts = Counter(map(name, shared))
    pairs = [k for k in shared if counts[name(k)] == 1]
    report = {"source": source, "shared": len(pairs), "minimum": MIN_PAIRS, "rows": []}
    if len(pairs) < MIN_PAIRS:
        return dict(report, reason="overlap")
    x, y = np.array([(before[k], after[k]) for k in pairs]).T
    shifts = _logit(y) - _logit(x)
    held = np.array([np.median(np.delete(shifts, i)) for i in range(len(pairs))])
    naive = np.array([np.median(np.delete(y, i)) for i in range(len(pairs))])
    predictions = x * np.exp(held) / (1 - x + x * np.exp(held))
    error = float(np.mean(abs(y - predictions)))
    report["mae"] = error
    report["baseline_mae"] = float(min(np.mean(abs(y - x)), np.mean(abs(y - naive))))
    if error >= report["baseline_mae"] or np.median(shifts) >= 0:
        return dict(report, reason="validation")
    shift = float(np.median(shifts))
    report.update(shift=shift, low=float(min(x)), high=float(max(x)))
    candidates = {}
    for key in before:
        if (name(key) in measured or key not in theta or key not in dates or dates[key] >= released
                or (len(strengths) >= MIN_MODELS and theta[key] >= min(strengths))):
            continue
        candidates.setdefault(name(key), []).append(key)
    for keys in candidates.values():
        if len(keys) != 1:
            continue
        key = keys[0]
        p = before[key]
        # Apply the odds multiplier without clipping genuine zeros or ones.
        odds_factor = float(np.exp(shift))
        report["rows"].append({
            "model": names.get(key, key), "version": key, "strength": theta[key],
            "previous": p, "score": p * odds_factor / (1 - p + p * odds_factor),
            "outside": not min(x) <= p <= max(x), "source": source,
        })
    report["rows"].sort(key=lambda row: (-row["score"], row["model"]))
    return report
