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


def missing_series(cards: list[BenchmarkCard], metadata: dict[str, dict]) -> list[str]:
    """Flag current Epoch series without a matching source, including version changes."""
    names = {c.name.casefold() for c in cards if not c.epoch}
    names.update(c.epoch.benchmark.casefold() for c in cards if c.epoch and c.epoch.benchmark)
    files = {c.epoch.file for c in cards if c.epoch and c.epoch.file}
    return sorted(
        name for name, row in metadata.items()
        if not row.get("superseded_by") and row.get("source_file")
        and row["source_file"] not in files and name.casefold() not in names
    )


def terminal_release_notice(cards: list[BenchmarkCard]) -> str | None:
    """Look for a successor without treating the latest development commit as a release."""
    import re

    repo = "https://github.com/harbor-framework/terminal-bench"
    try:
        tags = subprocess.run(
            ["git", "ls-remote", "--refs", "--tags", repo], capture_output=True, text=True,
            timeout=20, check=True,
        ).stdout
    except (subprocess.SubprocessError, OSError):
        return "Could not check Terminal-Bench releases."
    versions = re.findall(r"refs/tags/v(\d+)\.(\d+)\.(\d+)$", tags, re.M)
    if not versions:
        return "No stable Terminal-Bench tags found."
    major, minor, patch = max(tuple(map(int, parts)) for parts in versions)
    version = f"{major}.{minor}" + (f".{patch}" if patch else "")
    if not any(c.name == f"Terminal-Bench {version}" for c in cards):
        return f"Check new release: {repo}/releases/tag/v{major}.{minor}.{patch}"
    return None
