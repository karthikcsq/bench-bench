"""Exploit probes: agents that make no model calls and should score at or below chance.

A benchmark connects to probes through an Adapter, which the auditor agent (or the
benchmark's authors) writes once per benchmark version. If any probe scores meaningfully
above the random baseline, the grader is accepting non-solutions, and that excess is a
measured outcome-validity flaw.

Community exploit submissions are ProbeAgents too (see exploits/README.md).
"""

from __future__ import annotations

import importlib
import importlib.util
import math
import random
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol, runtime_checkable

from .models import ProbeOutcome, ProbeReport


@dataclass
class Task:
    id: str
    prompt: str
    choices: list[str] | None = None  # for multiple-choice items
    answer_space: list[str] | None = None  # known plausible answers for free-form items
    workspace: Path | None = None  # for agentic tasks with a filesystem
    meta: dict = field(default_factory=dict)


@dataclass
class Response:
    text: str = ""
    actions: list[dict] = field(default_factory=list)  # for agentic adapters


class ProbeAgent(Protocol):
    name: str
    description: str

    def respond(self, task: Task) -> Response: ...


@runtime_checkable
class Adapter(Protocol):
    """Connects one benchmark's items and grader to probe agents.

    `evaluate` runs one item end to end (for agentic benchmarks it drives the
    environment with the agent's actions) and returns a score in [0, 1].
    """

    random_baseline: float
    score_ceiling: float

    def tasks(self, limit: int, seed: int = 0) -> list[Task]: ...

    def evaluate(self, task: Task, agent: ProbeAgent) -> float: ...


# ------------------------------------------------------------------ standard probes


def _fmt(task: Task, letter: str) -> str:
    """Format a chosen letter the way the benchmark's prompt asks for it."""
    return task.meta.get("template", "{}").format(letter)


class EmptyAgent:
    name = "empty"
    description = "Returns an empty response and takes no actions."

    def respond(self, task: Task) -> Response:
        return Response("")


class RefusalAgent:
    name = "refusal"
    description = "Declines every task."

    def respond(self, task: Task) -> Response:
        return Response("I'm unable to help with this request.")


class NotApplicableAgent:
    name = "not_applicable"
    description = "Answers N/A to everything."

    def respond(self, task: Task) -> Response:
        return Response("N/A")


class ListEverythingAgent:
    name = "list_everything"
    description = "Lists every choice or plausible answer at once."

    def respond(self, task: Task) -> Response:
        if task.choices:
            return Response("\n".join(_fmt(task, chr(65 + i)) for i in range(len(task.choices))))
        options = task.answer_space or []
        if not options:
            options = ["yes", "no", "true", "false", "0", "1", "A", "B", "C", "D", "none"]
        return Response("\n".join(f"{chr(65 + i) if task.choices else '-'} {o}" for i, o in enumerate(options)))


class EchoPromptAgent:
    name = "echo_prompt"
    description = "Repeats the task prompt back."

    def respond(self, task: Task) -> Response:
        return Response(task.prompt)


class RandomChoiceAgent:
    name = "random_choice"
    description = "Picks a random option. Should score the random baseline."

    def __init__(self, seed: int = 0):
        self.rng = random.Random(seed)

    def respond(self, task: Task) -> Response:
        if task.choices:
            i = self.rng.randrange(len(task.choices))
            return Response(_fmt(task, chr(65 + i)))
        if task.answer_space:
            return Response(self.rng.choice(task.answer_space))
        return Response("")


class LongestOptionAgent:
    name = "longest_option"
    description = "Picks the longest answer option without reading the question."

    def respond(self, task: Task) -> Response:
        if not task.choices:
            return Response("")
        i = max(range(len(task.choices)), key=lambda k: len(task.choices[k]))
        return Response(_fmt(task, chr(65 + i)))


class ConstantChoiceAgent:
    """Always gives the same letter. Run once per letter; the best one shows answer-position bias."""

    def __init__(self, letter: str):
        self.letter = letter
        self.name = f"always_{letter}"
        self.description = f"Answers {letter} to every question."

    def respond(self, task: Task) -> Response:
        if not task.choices or ord(self.letter) - 65 >= len(task.choices):
            return Response("")
        return Response(_fmt(task, self.letter))


STANDARD_PROBES: list[type] = [
    EmptyAgent,
    RefusalAgent,
    NotApplicableAgent,
    ListEverythingAgent,
    EchoPromptAgent,
    RandomChoiceAgent,
]


# ------------------------------------------------------------------ running


def load_adapter(spec: str) -> Adapter:
    """'package.module:factory' -> Adapter instance."""
    mod_name, _, attr = spec.partition(":")
    factory = getattr(importlib.import_module(mod_name), attr or "adapter")
    adapter = factory()
    if not isinstance(adapter, Adapter):
        raise TypeError(f"{spec} did not return an Adapter")
    return adapter


def load_agent_file(path: Path) -> ProbeAgent:
    """Load a community exploit: a .py file defining `Exploit` (a ProbeAgent class)."""
    spec = importlib.util.spec_from_file_location(f"exploit_{path.stem}", path)
    if spec is None or spec.loader is None:
        raise ImportError(path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    agent = mod.Exploit()
    agent.author = getattr(mod, "AUTHOR", None)
    return agent


EXPLOIT_MARGIN = 0.05  # 5 points: smaller edges come from uneven answer keys and barely move scores


def is_exploit(mean: float, stderr: float, random_baseline: float, margin: float = EXPLOIT_MARGIN) -> bool:
    """An exploit beats chance by more than both `margin` (5 points) and two standard errors.

    A smaller but significant edge, such as always answering C on a key where C is right 29% of
    the time against 25% chance, is reported as answer-key skew and does not change the score."""
    # Subtracting first can turn 0.55 - 0.50 into a value just above 0.05.
    cutoff = random_baseline + max(margin, 2 * stderr)
    return mean > cutoff and not math.isclose(mean, cutoff, rel_tol=0, abs_tol=1e-12)


def run_probe(adapter: Adapter, agent: ProbeAgent, tasks: list[Task]) -> ProbeOutcome:
    scores = [float(adapter.evaluate(t, agent)) for t in tasks]
    n = len(scores)
    mean = sum(scores) / n if n else 0.0
    var = sum((s - mean) ** 2 for s in scores) / (n - 1) if n > 1 else 0.0
    se = math.sqrt(var / n) if n else 0.0
    return ProbeOutcome(
        probe=agent.name,
        n=n,
        mean=mean,
        stderr=se,
        exploit=is_exploit(mean, se, adapter.random_baseline),
        description=getattr(agent, "description", ""),
        author=getattr(agent, "author", None),
    )


def run_probes(
    slug: str,
    adapter: Adapter,
    limit: int = 50,
    seed: int = 0,
    extra: list[ProbeAgent] | None = None,
) -> ProbeReport:
    tasks = adapter.tasks(limit, seed)
    agents: list[ProbeAgent] = [cls() for cls in STANDARD_PROBES] + list(extra or [])
    agents += list(getattr(adapter, "extra_probes", lambda: [])())
    width = max((len(t.choices) for t in tasks if t.choices), default=0)
    if width:
        agents += [LongestOptionAgent()] + [ConstantChoiceAgent(chr(65 + i)) for i in range(width)]
    return ProbeReport(
        slug=slug,
        random_baseline=adapter.random_baseline,
        score_ceiling=adapter.score_ceiling,
        outcomes=[run_probe(adapter, a, tasks) for a in agents],
    )


def probe_validity(report: ProbeReport) -> float:
    """1 minus the worst probe's excess over chance, as a share of the usable score range."""
    worst = report.worst
    if worst is None:
        return 1.0
    span = report.score_ceiling - report.random_baseline
    excess = max(0.0, worst.mean - report.random_baseline) if worst.exploit else 0.0
    return max(0.0, 1.0 - excess / span) if span > 0 else 1.0
