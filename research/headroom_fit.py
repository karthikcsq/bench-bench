"""Exploratory upper-tail validation. Run with uv run python research/headroom_fit.py.

Hold strength fixed and omit the strongest fifth of matched rows (including
ties at the boundary) from each fit. This tests extrapolation within the
snapshot, not forecasting future releases. Each benchmark has equal weight.
"""
import json
from pathlib import Path

import numpy as np


def predict(x, coefficients):
    slope, intercept = coefficients
    return 1 / (1 + np.exp(-np.clip(slope * x + intercept, -700, 700)))


def fits(x, y):
    p = np.clip(y, .01, .99)
    baseline = np.polyfit(x, np.log(p / (1 - p)), 1)
    # Damped Gauss-Newton on score errors, initialized at the log-odds fit.
    design = np.column_stack((x, np.ones_like(x)))
    direct = baseline.copy()
    for _ in range(60):
        prob = predict(x, direct)
        jac = design * (prob * (1 - prob))[:, None]
        direct += np.linalg.solve(jac.T @ jac + .001 * np.eye(2), jac.T @ (y - prob))
    return baseline, direct


def main():
    errors = []
    for path in sorted((Path(__file__).resolve().parents[1] / "results").glob("*/metrics.json")):
        data = json.loads(path.read_text())
        curve = data.get("discrimination") or {}
        if curve.get("method") != "curve":
            continue
        x, scores = np.array(sorted((r["strength"], r["score"]) for r in data["model_scores"]
                                    if r["strength"] is not None)).T
        low = curve["random_baseline"]
        y = (scores - low) / (curve["ceiling"] - low)
        split = np.searchsorted(x, x[int(.8 * len(x))])
        if split < 2 or np.ptp(x[:split]) == 0:
            continue
        errors.append([np.mean(abs(predict(x[split:], fit) - y[split:]))
                       for fit in fits(x[:split], y[:split])])
        if path.parent.name == "zerobench":
            print("ZeroBench held-out errors", np.array(errors[-1]) * 100)
            for fit in fits(x, y):
                print("Slope, frontier share", fit[0], predict(curve["frontier_strength"], fit))
    print("Mean absolute error in usable-range points (log odds, direct)", np.mean(errors, axis=0) * 100)
    print("Direct fit wins", sum(int(b < a) for a, b in errors), "of", len(errors))


if __name__ == "__main__":
    main()
