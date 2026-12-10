"""Plain-language record of how each benchmark's numbers were made.

Most entries are generated from the same data that produces the numbers, so they can't drift
from what was actually done. Hand-made decisions live in decisions.yaml.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import yaml

from .collected import SCORES_DIR, load_meta
from .models import BenchmarkCard
from .rubric import PACKAGE_DIR, RESULTS_DIR, ROOT

STANDING = {
    "a": "a frontier lab reported it",
    "b": "an independent evaluator tracks it",
    "c": "it was peer-reviewed at a major venue and others use it",
    "d": "it comes from an established group and has real uptake",
}


@lru_cache
def _manual() -> dict:
    p = PACKAGE_DIR / "decisions.yaml"
    return yaml.safe_load(p.read_text()) or {} if p.exists() else {}


@lru_cache
def _vetting() -> dict:
    out: dict = {}
    for f in sorted((ROOT / "research" / "vetting").glob("*.yaml")):
        out.update(yaml.safe_load(f.read_text()) or {})
    return out


def _pct(x) -> str:
    return "–" if x is None else f"{round(float(x) * 100)}"


def decisions_for(card: BenchmarkCard, root: Path = RESULTS_DIR) -> list[dict]:
    d: list[dict] = []
    add = lambda topic, text: d.append({"topic": topic, "text": text})  # noqa: E731
    mpath = root / card.slug / "metrics.json"
    m = json.loads(mpath.read_text()) if mpath.exists() else {}
    meta = load_meta(card.slug)
    v = _vetting().get(card.slug)

    # Why it is on the list
    if v:
        why = [STANDING[s.strip()] for s in str(v.get("standing", "")).replace(";", ",").split(",") if s.strip() in STANDING]
        text = f"Made by {v.get('made_by')}. It passed vetting because {' and '.join(why) or 'it met the bar'}."
        if v.get("nearest_earlier") and not str(v["nearest_earlier"]).lower().startswith("none"):
            text += f" Nearest earlier benchmark: {v['nearest_earlier']}. What it adds: {v.get('difference')}"
        elif v.get("difference"):
            text += f" What it adds: {v.get('difference')}"
        add("Why it's on the list", text)

    # Where the scores came from
    n = m.get("n_scores", 0)
    collected = (SCORES_DIR / f"{card.slug}.csv").exists()
    parts = []
    if card.epoch:
        src = card.epoch.benchmark or card.epoch.file
        parts.append(f"Epoch AI's public data ({src})")
    if collected:
        srcs = meta.get("sources") or []
        first = srcs[0] if isinstance(srcs, list) and srcs else None
        parts.append("scores we collected from public sources" + (f", mainly {first}" if first else ""))
    if parts:
        text = f"Model scores come from {' and '.join(parts)}: {n} models in total."
        if meta.get("setting"):
            text += f" Setting used: {str(meta['setting']).strip()}"
        add("Model scores", text)
    else:
        add("Model scores", "No public per-model scores were found, so only the checklist parts are measured.")

    # Conversions
    scale = str(meta.get("scale", "")).lower()
    if scale.startswith("elo"):
        add("Scale", "Scores are Elo ratings, which have no ceiling. Headroom and Reliable use the arena methods described on the method page.")
    elif str(meta.get("direction", "")).lower().startswith("lower") or (card.epoch and card.epoch.lower_is_better):
        add("Scale", "Lower is better on this benchmark, so scores are flipped (1 minus the score) before rating.")

    # Question count
    if card.n_items:
        add("Question count", f"{card.n_items} items, from the benchmark's card.")
    elif m.get("n_items"):
        add("Question count", f"{m['n_items']} items, found by our collectors" + (f" ({str(meta.get('setting')).strip()})" if meta.get("setting") else "."))

    # Headroom
    h = m.get("discrimination")
    if not h:
        add("Headroom", "Not measured: no public scores.")
    elif h.get("method") == "curve":
        add("Headroom", f"Fitted on the difficulty curve from {h.get('n_models')} models. Today's strongest models would land at about {_pct(h.get('expected_frontier'))}% of the possible range.")
    elif h.get("method") == "best score":
        add("Headroom", f"Too few models to fit the difficulty curve, so Headroom is the room above the best reported score ({_pct(h.get('best'))}).")
    elif h.get("method") == "arena":
        add("Headroom", f"An arena with no ceiling, so Headroom measures how clearly the leaders are separated: the top model would beat the fifth-best {_pct(h.get('win_rate_vs_5th'))}% of the time.")
    else:
        add("Headroom", "Based on the best score, the ceiling and the trend of the best score over the past 18 months.")

    # Reliable
    r = m.get("reliability")
    if not r:
        add("Reliable", "Not measured: no error bars, no fixed question count, and too few scores to estimate noise.")
    elif r.get("method") == "item count":
        add("Reliable", f"No per-model scores with error bars, so we compared the smallest difference {r.get('n_items')} questions can detect ({_pct(r.get('mdd'))} points) with the typical gain between successive top scores elsewhere ({_pct(r.get('reference_step'))} points).")
    elif r.get("method") == "scatter":
        add("Reliable", "No error bars and no question count, so noise was estimated from how far scores scatter around the difficulty curve. That overstates noise, so this is a cautious estimate.")
    elif r.get("method") == "arena":
        add("Reliable", "Uses the published Elo ratings and their error bars directly.")
    elif r.get("stderr_source") == "estimated from item count":
        add("Reliable", f"Error bars were estimated from the question count ({r.get('n_models')} models scored).")
    else:
        add("Reliable", f"Uses the published error bars for {r.get('n_models')} models.")

    # Novelty
    nv = m.get("novelty")
    if not nv:
        add("Novelty", "Not measured.")
    elif nv.get("method") == "catalog":
        near = nv.get("nearest")
        if near:
            add("Novelty", f"Too few models overlap with other benchmarks to compare scores, so we compared how it is graded with earlier benchmarks in the same area that still have room. Closest: {near['name']} ({_pct(near['similarity'])}% similar).")
        else:
            add("Novelty", "Too few models overlap to compare scores, and no earlier benchmark in the same area still has room, so it counts as original.")
    else:
        near = nv.get("nearest")
        if near:
            add("Novelty", f"Closest earlier benchmark with room left: {near['name']}. Once overall model strength is removed, they agree {_pct(max(0.0, near.get('r', 0)))}% (cautious estimate {_pct(near.get('r_low'))}%).")
        else:
            add("Novelty", "No earlier benchmark that still has room left overlaps with it, so it counts as original.")

    # Hand-made decisions and collection notes
    for text in _manual().get(card.slug, []) or []:
        add("Decision", text)
    if meta.get("notes"):
        add("Collection notes", " ".join(str(meta["notes"]).split()))
    return d
