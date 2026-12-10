"""Load the audit checklist and benchmark cards."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import yaml

from .models import BenchmarkCard, ChecklistItem

PACKAGE_DIR = Path(__file__).parent
ROOT = PACKAGE_DIR.parent
BENCHMARKS_DIR = ROOT / "benchmarks"
RESULTS_DIR = ROOT / "results"
DATA_DIR = ROOT / "data"

# Shortcut checks: each catches a way a benchmark gives credit without the task being solved
# (wrong or empty answers that pass, graders that can be gamed, answers the model can read).
# Only these, plus measured probe exploits, scale the Rating down. Checks about documentation
# do not, so the penalty separates broken graders from benchmarks that are merely undocumented.
SHORTCUT_CHECKS = ("O.b.1", "O.b.2", "O.b.3", "O.c.2", "O.e.3", "O.g.3", "O.i.1", "O.x.1", "T.5")

# Axes in report order. "measured_by" says what can feed each axis.
AXES: dict[str, dict] = {
    "outcome_validity": {"measured_by": ["probe", "audit"], "weight": 1.0, "gate": True},  # "gate": needed before a Rating exists
    "task_validity": {"measured_by": ["audit"], "weight": 1.0, "gate": True},
    "construct_validity": {"measured_by": ["audit"], "weight": 1.0},
    "reporting": {"measured_by": ["audit"], "weight": 0.5},
    "discriminative_power": {"measured_by": ["data"], "weight": 1.0},
    "reliability": {"measured_by": ["data"], "weight": 1.0},
    "novelty": {"measured_by": ["data"], "weight": 1.0},
    "usefulness": {"measured_by": ["audit"], "weight": 1.0},
    "contamination": {"measured_by": ["audit"], "weight": 0.5},
}


@lru_cache
def checklist() -> tuple[ChecklistItem, ...]:
    raw = yaml.safe_load((PACKAGE_DIR / "checklist.yaml").read_text())
    items = tuple(ChecklistItem(**i) for i in raw["items"])
    ids = [i.id for i in items]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate checklist ids")
    for i in items:
        if i.axis not in AXES:
            raise ValueError(f"{i.id}: unknown axis {i.axis}")
    return items


@lru_cache
def categories() -> dict:
    """Category list from categories.yaml: {"groups": [...], "categories": [...]}."""
    data = yaml.safe_load((PACKAGE_DIR / "categories.yaml").read_text())
    details_path = PACKAGE_DIR / "category_details.yaml"
    details = yaml.safe_load(details_path.read_text()) if details_path.exists() else {}
    for c in data["categories"]:
        c.update(details.get(c["key"], {}))
    return data


def _check_category(card: BenchmarkCard) -> BenchmarkCard:
    keys = {c["key"] for c in categories()["categories"]}
    if card.category not in keys:
        raise ValueError(f"{card.slug}: unknown category {card.category!r}; add it to categories.yaml")
    return card


def applicable_items(card: BenchmarkCard) -> list[ChecklistItem]:
    return [i for i in checklist() if i.applies(card)]


def load_card(slug: str, benchmarks_dir: Path = BENCHMARKS_DIR) -> BenchmarkCard:
    path = benchmarks_dir / f"{slug}.yaml"
    if not path.exists() and (ROOT / "self" / f"{slug}.yaml").exists():
        path = ROOT / "self" / f"{slug}.yaml"  # Bench-Bench's own card, audited but not listed
    if not path.exists():
        raise FileNotFoundError(f"no benchmark card at {path}")
    return _check_category(BenchmarkCard(**yaml.safe_load(path.read_text())))


def load_cards(benchmarks_dir: Path = BENCHMARKS_DIR) -> list[BenchmarkCard]:
    return [_check_category(BenchmarkCard(**yaml.safe_load(p.read_text()))) for p in sorted(benchmarks_dir.glob("*.yaml"))]
