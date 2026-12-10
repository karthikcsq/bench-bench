"""Shared helpers for probe adapters: fetch public test data, and a multiple-choice base class.

Data comes from Hugging Face parquet files (cached under data/hf/) or from cloned repos.
Adapters make no model calls. They run probe agents through the benchmark's own answer
extraction and scoring rule, copied from its official code, with a comment citing the source.
"""

from __future__ import annotations

import json
import random
import re
import urllib.request
from pathlib import Path

from ..probes import ProbeAgent, Task
from ..rubric import DATA_DIR

HF_DIR = DATA_DIR / "hf"


def hf_rows(dataset: str, config: str = "default", split: str = "test") -> list[dict]:
    """All rows of a public Hugging Face dataset split, via the parquet conversion API."""
    import pyarrow.parquet as pq

    out_dir = HF_DIR / dataset.replace("/", "__") / config / split
    out_dir.mkdir(parents=True, exist_ok=True)
    files = sorted(out_dir.glob("*.parquet"))
    if not files:
        api = f"https://huggingface.co/api/datasets/{dataset}/parquet/{config}/{split}"
        req = urllib.request.Request(api, headers={"User-Agent": "benchbench/0.1"})
        urls = json.loads(urllib.request.urlopen(req, timeout=60).read())
        for i, u in enumerate(urls):
            dest = out_dir / f"{i:04d}.parquet"
            r = urllib.request.Request(u, headers={"User-Agent": "benchbench/0.1"})
            dest.write_bytes(urllib.request.urlopen(r, timeout=300).read())
        files = sorted(out_dir.glob("*.parquet"))
    rows: list[dict] = []
    for f in files:
        rows.extend(pq.read_table(f).to_pylist())
    return rows


class MCAdapter:
    """Multiple-choice benchmark. Subclasses fill `items` with (question, choices, gold_letter,
    extra meta) and implement `extract(text)` with the benchmark's official parser."""

    score_ceiling = 1.0
    template = "{}"  # how the official prompt asks for the final answer, e.g. "The answer is ({})"

    def __init__(self):
        self.items: list[Task] = self.load()
        self.random_baseline = sum(1 / len(t.choices) for t in self.items) / len(self.items)

    def load(self) -> list[Task]:  # pragma: no cover - per benchmark
        raise NotImplementedError

    def extract(self, text: str) -> str | None:  # pragma: no cover - per benchmark
        raise NotImplementedError

    def tasks(self, limit: int, seed: int = 0) -> list[Task]:
        if limit <= 0 or limit >= len(self.items):
            return self.items
        return random.Random(seed).sample(self.items, limit)

    def evaluate(self, task: Task, agent: ProbeAgent) -> float:
        pred = self.extract(agent.respond(task).text)
        return float(pred is not None and pred == task.meta["gold"])

    def task(self, i, question: str, choices: list[str], gold: str, **meta) -> Task:
        return Task(id=str(i), prompt=question, choices=choices, meta={"gold": gold, "template": self.template, **meta})
