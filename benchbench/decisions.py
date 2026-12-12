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
        parts.append("our collection of public results")
    if parts:
        text = f"We used scores for {n} models from {' and '.join(parts)}."
        if meta.get("setting"):
            text += f" {str(meta['setting']).strip()}"
        add("Model scores", text)
    else:
        add("Model scores", "No public per-model scores were found, so only the checklist parts are measured.")

    # Conversions
    scale = str(meta.get("scale", "")).lower()
    if scale.startswith("elo"):
        text = "Elo has no ceiling. Headroom compares the first and fifth ratings."
        if (m.get("reliability") or {}).get("method") == "arena":
            text += " Reliable uses the published Elo intervals."
        else:
            text += " Reliable uses scores converted to win probabilities against the median entry."
        add("Scale", text)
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
        add("Headroom", "No usable score range was available." if n else "No public scores were available.")
    elif h.get("method") == "curve":
        add("Headroom", f"Fitted on the difficulty curve from {h.get('n_models')} models. Today's strongest models would land at about {_pct(h.get('expected_frontier'))}% of the possible range.")
    elif h.get("method") == "best score":
        add("Headroom", f"Too few models to fit the difficulty curve, so Headroom is the room above the best reported score ({_pct(h.get('best'))}).")
    elif h.get("method") == "arena":
        add("Headroom", f"An arena with no ceiling, so Headroom measures how clearly the leaders are separated: the top model would beat the fifth-best {_pct(h.get('win_rate_vs_5th'))}% of the time.")
    else:
        parts = ["room above the best reported score"]
        if h.get("resolution") is not None:
            parts.append("separation between adjacent leading scores")
        if h.get("months_to_ceiling") is not None:
            parts.append("time to the ceiling at the recent pace")
        add("Headroom", "Uses " + ", ".join(parts) + ".")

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
            add("Novelty", f"The score comparison was inconclusive. The closest match by grading method and task type was {near['name']} ({_pct(near['similarity'])}% similar).")
        else:
            add("Novelty", "No catalog comparison qualified. Full credit reflects the lack of a qualifying comparison.")
    elif near := nv.get("nearest"):
        add("Novelty", f"Compared with {near['name']} across {near['n']} models. The correlation after adjusting for overall strength was {near['r']:.3f}. The lower bound used for scoring was {near['r_low']:.3f}.")
    elif nv.get("considered"):
        add("Novelty", "No qualifying comparison showed a positive correlation after adjusting for overall strength.")
    else:
        add("Novelty", "All comparisons with enough shared models were excluded by date or saturation.")

    # Hand-made decisions and collection notes
    for note in _manual().get(card.slug, []) or []:
        if isinstance(note, dict):
            d.append({"topic": "Decision", "text": note["text"], "context": note["context"]})
        else:
            add("Decision", note)
    if meta.get("notes"):
        add("Collection notes", " ".join(str(meta["notes"]).split()))
    return d
