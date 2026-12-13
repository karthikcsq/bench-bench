"""Load the audit checklist and benchmark cards."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import yaml

from .models import BenchmarkCard, ChecklistItem, ItemResult, Status

PACKAGE_DIR = Path(__file__).parent
ROOT = PACKAGE_DIR.parent
BENCHMARKS_DIR = ROOT / "benchmarks"
RESULTS_DIR = ROOT / "results"
DATA_DIR = ROOT / "data"

# Shortcut checks: each catches a way a benchmark gives credit without the task being solved
# (wrong or empty answers that pass, graders that can be gamed, answers the model can read).
# Cited failures and measured probe exploits can scale the Rating down. A missing
# test or an unverifiable protection costs ordinary axis credit only.
SHORTCUT_CHECKS = ("O.b.1", "O.b.2", "O.b.3", "O.c.2", "O.e.3", "O.g.3", "O.i.1", "O.x.1", "T.5")


def effective_status(row: ItemResult) -> Status:
    """Apply the current interpretation without changing the original audit.

    A missing test gives no checklist credit but does not demonstrate a flaw.
    Older audits without a flag can still establish a failure with a citation.
    """
    if row.id in SHORTCUT_CHECKS and row.status == Status.FAIL:
        if row.flaw_shown is False or not any(e.strip() for e in row.evidence):
            return Status.UNVERIFIABLE
    return row.status


# Axes in report order. "measured_by" says what can feed each axis.
AXES: dict[str, dict] = {
    "outcome_validity": {"measured_by": ["probe", "audit"], "weight": 1.0, "gate": True},  # "gate": needed before a Rating exists
    "task_validity": {"measured_by": ["audit"], "weight": 1.0, "gate": True},
    "construct_validity": {"measured_by": ["audit"], "weight": 1.0},
    "reporting": {"measured_by": ["audit"], "weight": 0.5},
    "discriminative_power": {"measured_by": ["data"], "weight": 1.0},
    "reliability": {"measured_by": ["data"], "weight": 1.0},
    "novelty": {"measured_by": ["data"], "weight": 1.0},
    "usefulness": {"measured_by": ["audit", "data"], "weight": 1.0},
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
    if not path.exists() and (DATA_DIR / "heldout" / slug / "card.yaml").exists():
        path = DATA_DIR / "heldout" / slug / "card.yaml"  # private planted-flaw benchmarks (benchbench/heldout.py)
    if not path.exists():
        raise FileNotFoundError(f"no benchmark card at {path}")
    return _check_category(BenchmarkCard(**yaml.safe_load(path.read_text())))


def load_cards(benchmarks_dir: Path = BENCHMARKS_DIR) -> list[BenchmarkCard]:
    return [_check_category(BenchmarkCard(**yaml.safe_load(p.read_text()))) for p in sorted(benchmarks_dir.glob("*.yaml"))]


# Rubric parts whose checks describe what the code, grader or data do, so a repository can test them.
CLAIM_AXES = {"outcome_validity", "task_validity", "reporting", "contamination"}
# Checks met by what the documents themselves report (results, error bars, baselines, contacts). The document is
# the evidence, so a document-only pass earns full credit.
REPORTED = {
    "R.1", "R.7", "R.8", "R.10", "R.11", "R.12", "R.14", "R.15", "R.16", "R.17", "R.19", "R.20", "R.21",
    "O.x.2", "O.x.3", "O.x.4", "O.x.5", "O.x.6", "O.x.7", "O.x.8", "O.c.1", "O.c.3", "O.h.1",
    "BB.2", "BB.3", "T.11", "K.1", "K.2", "K.3", "K.4",
}
DOC_SUFFIXES = {".md", ".rst", ".txt", ".html", ".htm", ".pdf", ".tex", ".bib"}
DOCUMENTED_CREDIT = 0.5


def code_evidence(e: str) -> bool:
    """A repo citation to specific lines of code or data, as opposed to the repository's own documentation or a
    bare file name, which says nothing about what the file does."""
    import re
    from pathlib import PurePosixPath

    m = re.match(r"repo:(.+?):\d+(?:-\d+)?$", e.strip())
    if not m:
        return False
    p = PurePosixPath(m.group(1))
    return p.suffix.lower() not in DOC_SUFFIXES and not p.name.upper().startswith(("README", "LICENSE", "CHANGELOG"))


def documented_only(item_id: str, axis: str, evidence: list[str]) -> bool:
    """A pass that rests on what the benchmark says it did, with no code or data behind it."""
    # A direct link to released code or outputs establishes availability.
    # It does not establish what the code does on a specific input.
    for ref in evidence:
        if (item_id == "R.2" and ref.startswith("https://github.com/") and "/blob/" in ref
                and ref.split("#")[0].endswith((".py", ".js", ".ts", ".ipynb"))):
            return False
        if item_id == "R.18" and (ref.startswith("https://huggingface.co/datasets/") or
                                 (ref.startswith("repo:") and ref.endswith((".zip", ".jsonl", ".parquet")))):
            return False
        if (item_id in {"O.b.2", "O.b.3"} and ref.endswith("/probes.json")
                and ref.startswith("https://github.com/karthikcsq/bench-bench/blob/main/results/")):
            return False
    return axis in CLAIM_AXES and item_id not in REPORTED and not any(code_evidence(e) for e in evidence)

