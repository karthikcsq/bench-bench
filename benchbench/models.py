"""Shared data types for benchmark cards, checklist results, probes, and scorecards."""

from __future__ import annotations

from datetime import date, datetime, timezone
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field

EvalMethod = Literal[
    "whole_string",
    "substring",
    "multiple_choice",
    "answer_match",
    "llm_judge",
    "unit_test",
    "fuzz",
    "e2e",
    "state_match",
    "quality_measure",
]

Access = Literal["open", "partial", "closed"]


class EpochSource(BaseModel):
    """Where to find a benchmark's per-model scores in Epoch AI's data dump.

    Either `benchmark` (a name in Epoch's model-by-benchmark matrix) or
    `file` + `column` (one of Epoch's per-benchmark CSVs, joined on model version).
    """

    benchmark: str | None = None
    file: str | None = None
    column: str | None = None
    scale: float = 1.0
    stderr_column: str | None = None
    lower_is_better: bool = False  # error scores (Brier, RPS) are flipped to 1 - x


class BenchmarkCard(BaseModel):
    slug: str
    name: str
    description: str = ""  # shown on the benchmark's page; quoted from the original source when possible
    description_source: str = ""  # URL the description is quoted from, or "bench-bench" for our own wording
    paper_url: str | None = None
    repo_url: str | None = None
    kind: Literal["static", "agentic"] = "static"
    category: str = "knowledge"  # key from benchbench/categories.yaml
    eval_methods: list[EvalMethod] = Field(default_factory=list)
    access: Access = "open"
    released: date | None = None
    n_items: int | None = None  # test items scored; used to estimate error bars when none are published  # first public release; falls back to Epoch's metadata
    random_baseline: float | None = None
    score_ceiling: float | None = None
    epoch: EpochSource | None = None
    adapter: str | None = None  # "module.path:factory" returning a probes.Adapter
    notes: str = ""


class Status(str, Enum):
    PASS = "pass"
    FAIL = "fail"
    NA = "na"
    UNVERIFIABLE = "unverifiable"


class ChecklistItem(BaseModel):
    id: str
    axis: str
    source: str
    text: str
    applies_to: list[str] = Field(default_factory=lambda: ["all"])
    # False for checks that almost no benchmark passes: still audited and shown on Findings, but
    # left out of rubric scores, since a check everyone fails cannot separate benchmarks.
    scored: bool = True
    # What a benchmark would change to pass this check, shown as a suggested improvement on its page.
    fix: str = ""

    def applies(self, card: BenchmarkCard) -> bool:
        if "all" in self.applies_to:
            return True
        if "agentic" in self.applies_to and card.kind == "agentic":
            return True
        return any(m in self.applies_to for m in card.eval_methods)


class ItemResult(BaseModel):
    id: str
    status: Status
    evidence: list[str] = Field(default_factory=list)
    note: str = ""
    # Shortcut checks only: False when a fail means "never tested" rather than "the shortcut works".
    flaw_shown: bool | None = None


class AuditResult(BaseModel):
    slug: str
    model: str
    repo_commit: str | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    items: list[ItemResult] = Field(default_factory=list)
    cost_estimate_usd: float | None = None
    # Provenance: the auditing tool's version, the models it used, and a hash of the paper text it read.
    auditor_version: str | None = None
    auditor_models: list[str] = Field(default_factory=list)
    # Session settings that can change verdicts: effort, spend cap per session, allowed tools.
    auditor_settings: dict = Field(default_factory=dict)
    paper_sha256: str | None = None
    input_tokens: int = 0
    output_tokens: int = 0


class ProbeOutcome(BaseModel):
    probe: str
    n: int
    mean: float
    stderr: float
    exploit: bool
    description: str = ""
    author: str | None = None


class ProbeReport(BaseModel):
    slug: str
    random_baseline: float
    score_ceiling: float
    outcomes: list[ProbeOutcome] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    @property
    def worst(self) -> ProbeOutcome | None:
        return max(self.outcomes, key=lambda o: o.mean, default=None)


Verifiability = Literal["measured", "audited", "mixed", "unverifiable"]


class AxisScore(BaseModel):
    axis: str
    score: float | None
    verifiability: Verifiability
    detail: dict = Field(default_factory=dict)


class Scorecard(BaseModel):
    slug: str
    name: str
    access: Access
    axes: list[AxisScore]
    composite: float | None
    coverage: float
    gate: float | None
    imputed: list[str] = Field(default_factory=list)
    # 95% interval of the Rating from resampling the audited checks (see scoring.rating_interval).
    composite_ci: list[float] | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    sources: dict = Field(default_factory=dict)

    def axis(self, name: str) -> AxisScore:
        return next(a for a in self.axes if a.axis == name)
