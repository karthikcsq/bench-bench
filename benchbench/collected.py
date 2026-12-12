"""Scores collected from public sources beyond Epoch AI (research/scores/<slug>.csv).

Each row is one model's headline score, with a source URL. Rows whose `epoch_model`
matches a model name in Epoch's data are placed on the same overall-strength scale,
so they can be compared with every other benchmark.
"""

from __future__ import annotations

import csv
import math
from pathlib import Path

import yaml

from .epoch import EpochData, Score, _date, _num
from .rubric import ROOT

SCORES_DIR = ROOT / "research" / "scores"


def load_meta(slug: str) -> dict:
    p = SCORES_DIR / "meta" / f"{slug}.yaml"
    try:
        return yaml.safe_load(p.read_text()) or {} if p.exists() else {}
    except yaml.YAMLError:
        return {}


def load_scores(slug: str, data: EpochData, meta: dict) -> list[Score]:
    """Collected scores on a 0..1, higher-is-better scale, keyed by Epoch model key when matched.

    Elo ratings become the expected win rate against the median listed model.
    Lower-is-better fractions are flipped (1 - x)."""
    p = SCORES_DIR / f"{slug}.csv"
    if not p.exists():
        return []
    rows = []
    with p.open(newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            v = _num(r.get("score"))
            if v is None:
                continue
            name = (r.get("epoch_model") or "").strip()
            key = data.name_to_key.get(name) if name else None
            rows.append((key or f"ext:{(r.get('model') or '').strip()}", v, _num(r.get("stderr")), _date(r.get("date"))))
    if not rows:
        return []
    scale = str(meta.get("scale", "fraction")).lower()
    direction = str(meta.get("direction", "higher")).lower()
    if scale.startswith("elo"):
        ref = sorted(v for _, v, _, _ in rows)[len(rows) // 2]
        rows = [(k, 1 / (1 + 10 ** ((ref - v) / 400)), None, d) for k, v, _, d in rows]
    elif any(v > 1.0 for _, v, _, _ in rows):
        rows = [(k, v / 100, se / 100 if se else se, d) for k, v, se, d in rows]  # percentages
    elif any(v < 0 for _, v, _, _ in rows):
        # Net scores on -1..1 (correct minus incorrect, abstaining scores 0): map onto 0..1.
        rows = [(k, (v + 1) / 2, se / 2 if se else se, d) for k, v, se, d in rows]
    if direction.startswith("lower") and not scale.startswith("elo"):
        rows = [(k, 1 - v, se, d) for k, v, se, d in rows]
    best: dict[str, Score] = {}
    for k, v, se, d in rows:
        s = Score(k, max(0.0, min(1.0, v)), d or data.model_dates.get(k), se)
        if k not in best or s.value > best[k].value:
            best[k] = s
    return list(best.values())


def raw_elos(slug: str) -> list[float]:
    p = SCORES_DIR / f"{slug}.csv"
    if not p.exists():
        return []
    with p.open(newline="", encoding="utf-8") as f:
        return [v for r in csv.DictReader(f) if (v := _num(r.get("score"))) is not None]


def elo_separation(elos: list[float], k: int = 5) -> dict | None:
    """Arenas have no ceiling. Instead: how likely the top model is to beat the k-th best.
    50% means the leaders are indistinguishable (score 0); 75% or more scores 100."""
    top = sorted(elos, reverse=True)
    if len(top) < k:
        return None
    p = 1 / (1 + 10 ** ((top[k - 1] - top[0]) / 400))
    return {
        "score": float(max(0.0, min(1.0, (p - 0.5) / 0.25))),
        "method": "arena",
        "win_rate_vs_5th": p,
        "leader_elo": top[0],
        "fifth_elo": top[k - 1],
        "n_models": len(elos),
    }


def elo_rows(slug: str) -> list[Score]:
    """Raw Elo ratings with their standard errors (in Elo points), one per model row."""
    p = SCORES_DIR / f"{slug}.csv"
    if not p.exists():
        return []
    out = []
    with p.open(newline="", encoding="utf-8") as f:
        for i, r in enumerate(csv.DictReader(f)):
            v = _num(r.get("score"))
            if v is None:
                continue
            out.append(Score(f"row{i}:{r.get('model', '')}", v, _date(r.get("date")), _num(r.get("stderr"))))
    return out
