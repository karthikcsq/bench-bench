"""Decide what needs re-scoring. Nothing is re-run on a schedule unless its inputs changed."""

from __future__ import annotations

import subprocess
from dataclasses import dataclass

from .models import BenchmarkCard
from .rubric import RESULTS_DIR
from .store import load_audit


@dataclass
class Stale:
    slug: str
    reason: str
    head: str | None = None


def remote_head(url: str) -> str | None:
    try:
        out = subprocess.run(
            ["git", "ls-remote", url, "HEAD"], capture_output=True, text=True, timeout=60, check=True
        ).stdout
    except (subprocess.SubprocessError, OSError):
        return None
    return out.split()[0] if out.strip() else None


def stale_audits(cards: list[BenchmarkCard], root=RESULTS_DIR, head=remote_head) -> list[Stale]:
    out = []
    for card in cards:
        audit = load_audit(card.slug, root)
        if audit is None:
            out.append(Stale(card.slug, "never audited"))
            continue
        if not card.repo_url:
            continue
        h = head(card.repo_url)
        if h and audit.repo_commit and h != audit.repo_commit:
            out.append(Stale(card.slug, f"repo moved {audit.repo_commit[:8]} -> {h[:8]}", h))
    return out
