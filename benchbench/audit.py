"""Auditor agent: reads a benchmark's paper and repository and scores the checklist.

Every pass or fail must cite evidence (a repo path with line numbers, a paper section,
or a URL). Items the agent never records, or records without evidence, count as
unverifiable. The agent only reads; it never executes benchmark code.
"""

from __future__ import annotations

import base64
import re
import subprocess
import urllib.request
from pathlib import Path

import anthropic
from anthropic import beta_tool
from anthropic.lib.tools import ToolError

from .models import AuditResult, BenchmarkCard, ItemResult, Status
from .rubric import DATA_DIR, applicable_items

MODEL = "claude-opus-5-5"
REPOS_DIR = DATA_DIR / "repos"
PAPERS_DIR = DATA_DIR / "papers"
MAX_READ_LINES = 400
SKIP_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", "dist", "build"}

SYSTEM = """You audit AI benchmarks for measurement quality. You are given one benchmark's paper \
and a read-only copy of its repository, plus a checklist. For each checklist item, investigate \
and call record_item once with your verdict.

Verdicts:
- pass: the benchmark clearly satisfies the item. Cite evidence.
- fail: the benchmark clearly does not, or the evidence shows a flaw. Cite evidence.
- na: the item does not apply to how this benchmark is built. Say why in the note.
- unverifiable: you could not find enough evidence either way.

Evidence strings must be specific: "repo:path/to/file.py:120-134", "paper:Section 3.2", or a URL. \
Absence of documentation is evidence of a fail for reporting items, cite where you looked. \
Be skeptical: graders often accept non-solutions (empty answers, listing every option, editing \
tests). Read the grading code itself, not only the README. Keep notes to one or two plain \
sentences. When every item is recorded, reply with a short summary and stop."""


def clone_repo(url: str, dest_root: Path = REPOS_DIR, pin: str | None = None) -> tuple[Path, str]:
    """Shallow clone (or update) a repo. Returns (path, commit sha).

    With `pin`, check out that commit instead of the latest, so a top-up audit reads the same
    code as the audit it extends."""
    dest_root.mkdir(parents=True, exist_ok=True)
    name = re.sub(r"[^A-Za-z0-9_.-]", "_", url.rstrip("/").split("github.com/")[-1])
    path = dest_root / name
    if pin:
        if not path.exists():
            subprocess.run(["git", "clone", "--depth=1", url, str(path)], check=True, capture_output=True)
        head = subprocess.run(["git", "-C", str(path), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
        if head != pin:
            got = subprocess.run(["git", "-C", str(path), "fetch", "--depth=1", "origin", pin], capture_output=True)
            if got.returncode == 0:
                subprocess.run(["git", "-C", str(path), "reset", "--hard", pin], check=True, capture_output=True)
        head = subprocess.run(["git", "-C", str(path), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
        if head != pin:
            # Never read a different commit than the one asked for: a replay or top-up on the wrong code is wrong.
            raise RuntimeError(f"could not check out pinned commit {pin} of {url} (have {head})")
        return path, head
    if path.exists():
        subprocess.run(["git", "-C", str(path), "fetch", "--depth=1", "origin"], check=True, capture_output=True)
        subprocess.run(["git", "-C", str(path), "reset", "--hard", "FETCH_HEAD"], check=True, capture_output=True)
    else:
        subprocess.run(["git", "clone", "--depth=1", url, str(path)], check=True, capture_output=True)
    sha = subprocess.run(
        ["git", "-C", str(path), "rev-parse", "HEAD"], check=True, capture_output=True, text=True
    ).stdout.strip()
    return path, sha


def _paper_paths(url: str, dest_root: Path = PAPERS_DIR) -> tuple[str, Path]:
    m = re.search(r"arxiv\.org/(?:abs|pdf|html)/([0-9.]+(?:v\d+)?)", url)
    pdf_url = f"https://arxiv.org/pdf/{m.group(1)}" if m else url
    return pdf_url, dest_root / (re.sub(r"[^A-Za-z0-9_.-]", "_", pdf_url) + ".pdf")


def paper_path(url: str) -> Path:
    return _paper_paths(url)[1]


def fetch_paper(url: str, dest_root: Path = PAPERS_DIR) -> bytes | None:
    """Download a paper PDF. arXiv abs links are rewritten to the PDF."""
    pdf_url, cache = _paper_paths(url, dest_root)
    dest_root.mkdir(parents=True, exist_ok=True)
    if cache.exists():
        return cache.read_bytes()
    req = urllib.request.Request(pdf_url, headers={"User-Agent": "benchbench/0.1"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        body = resp.read()
    if not body.startswith(b"%PDF"):
        return None
    cache.write_bytes(body)
    return body


class RepoTools:
    """Read-only file tools confined to one directory."""

    def __init__(self, root: Path | None):
        self.root = root.resolve() if root else None

    def _resolve(self, rel: str) -> Path:
        if self.root is None:
            raise ToolError("This benchmark has no repository to read.")
        p = (self.root / rel).resolve()
        if p != self.root and self.root not in p.parents:
            raise ToolError(f"Path {rel!r} is outside the repository.")
        if not p.exists():
            raise ToolError(f"{rel} does not exist.")
        return p

    def list_files(self, path: str = ".", max_depth: int = 2) -> str:
        base = self._resolve(path)
        out = []
        for p in sorted(base.rglob("*")):
            rel = p.relative_to(base)
            if any(part in SKIP_DIRS for part in rel.parts) or len(rel.parts) > max_depth:
                continue
            out.append(f"{rel}{'/' if p.is_dir() else ''}")
            if len(out) >= 500:
                out.append("... (truncated)")
                break
        return "\n".join(out) or "(empty)"

    def read_file(self, path: str, start_line: int = 1, num_lines: int = 200) -> str:
        p = self._resolve(path)
        if p.is_dir():
            raise ToolError(f"{path} is a directory.")
        lines = p.read_text(errors="replace").splitlines()
        num_lines = min(num_lines, MAX_READ_LINES)
        chunk = lines[start_line - 1 : start_line - 1 + num_lines]
        body = "\n".join(f"{i}\t{line}" for i, line in enumerate(chunk, start_line))
        return f"{path} ({len(lines)} lines total)\n{body}"

    def search(self, pattern: str, path: str = ".", max_results: int = 80) -> str:
        base = self._resolve(path)
        try:
            rx = re.compile(pattern)
        except re.error as e:
            raise ToolError(f"Bad regex: {e}")
        hits = []
        files = [base] if base.is_file() else base.rglob("*")
        for p in files:
            if p.is_dir() or any(part in SKIP_DIRS for part in p.parts) or p.stat().st_size > 2_000_000:
                continue
            try:
                for n, line in enumerate(p.read_text(errors="ignore").splitlines(), 1):
                    if rx.search(line):
                        hits.append(f"{p.relative_to(self.root)}:{n}: {line.strip()[:200]}")
                        if len(hits) >= max_results:
                            return "\n".join(hits) + "\n... (truncated)"
            except OSError:
                continue
        return "\n".join(hits) or "No matches."


def build_tools(repo: RepoTools, card: BenchmarkCard, results: dict[str, ItemResult]):
    valid_ids = {i.id for i in applicable_items(card)}

    @beta_tool
    def list_files(path: str = ".", max_depth: int = 2) -> str:
        """List files in the benchmark repository.

        Args:
            path: Directory relative to the repo root.
            max_depth: How many directory levels to show.
        """
        return repo.list_files(path, max_depth)

    @beta_tool
    def read_file(path: str, start_line: int = 1, num_lines: int = 200) -> str:
        """Read lines from a file in the benchmark repository, with line numbers.

        Args:
            path: File path relative to the repo root.
            start_line: First line to return (1-indexed).
            num_lines: Number of lines to return, at most 400.
        """
        return repo.read_file(path, start_line, num_lines)

    @beta_tool
    def search(pattern: str, path: str = ".") -> str:
        """Search the repository with a Python regular expression. Returns file:line matches.

        Args:
            pattern: Regular expression.
            path: Directory or file to search, relative to the repo root.
        """
        return repo.search(pattern, path)

    @beta_tool
    def record_item(item_id: str, status: str, evidence: list[str], note: str) -> str:
        """Record the verdict for one checklist item. Call once per item; a later call overwrites.

        Args:
            item_id: Checklist item id, e.g. "T.5" or "O.b.2".
            status: One of "pass", "fail", "na", "unverifiable".
            evidence: Specific citations ("repo:path:lines", "paper:Section N", or URL). Required for pass and fail.
            note: One or two plain sentences explaining the verdict.
        """
        if item_id not in valid_ids:
            raise ToolError(f"Unknown or inapplicable item {item_id!r}. Valid: {sorted(valid_ids)}")
        try:
            st = Status(status)
        except ValueError:
            raise ToolError("status must be pass, fail, na, or unverifiable")
        if st in (Status.PASS, Status.FAIL) and not [e for e in evidence if e.strip()]:
            raise ToolError("pass and fail need at least one evidence citation")
        results[item_id] = ItemResult(id=item_id, status=st, evidence=evidence, note=note)
        remaining = sorted(valid_ids - results.keys())
        return f"Recorded {item_id}. {len(remaining)} left: {', '.join(remaining) or 'none'}"

    return [list_files, read_file, search, record_item]


def checklist_text(card: BenchmarkCard) -> str:
    return "\n".join(f"- {i.id} [{i.axis}]: {i.text}" for i in applicable_items(card))


# Where Bench-Bench publishes verdicts. Blocked from every API-path web search.
API_BLOCKED_DOMAINS = ["github.com/karthikcsq", "raw.githubusercontent.com/karthikcsq", "benchbench.dev"]


def run_audit(
    card: BenchmarkCard,
    client: anthropic.Anthropic | None = None,
    model: str = MODEL,
    effort: str = "high",
    max_iterations: int = 120,
    web_search: bool = True,
    repo_path: Path | None = None,
    repo_commit: str | None = None,
    paper_pdf: bytes | None = None,
    probe_summary: str | None = None,
    log=print,
) -> AuditResult:
    client = client or anthropic.Anthropic()

    if repo_path is None and card.repo_url:
        log(f"cloning {card.repo_url}")
        repo_path, repo_commit = clone_repo(card.repo_url)
    if paper_pdf is None and card.paper_url:
        log(f"fetching paper {card.paper_url}")
        try:
            paper_pdf = fetch_paper(card.paper_url)
        except Exception as e:  # network or format problems should not kill the audit
            log(f"paper fetch failed: {e}")

    if repo_path is not None and (repo_path / "benchbench" / "checklist.yaml").exists():
        # Bench-Bench auditing itself through the API: read a redacted copy, as the headless path does.
        import shutil

        from .audit_cc import WORK_ROOT, redact_self

        copy = WORK_ROOT / f"{card.slug}-api" / "repo"
        shutil.rmtree(copy.parent, ignore_errors=True)
        copy.parent.mkdir(parents=True)
        subprocess.run(["cp", "-al", str(repo_path), str(copy)], check=True)
        redact_self(copy, card.slug)
        repo_path = copy
    results: dict[str, ItemResult] = {}
    tools: list = build_tools(RepoTools(repo_path), card, results)
    if web_search:
        # The API's web search takes no hook, so the answer key is kept out by domain: Bench-Bench's repository
        # and site always, and all of GitHub when Bench-Bench audits itself, as the headless fetch guard does.
        from .fetch_guard import SELF_BLOCKED_DOMAINS

        self_audit = card.slug == "bench-bench" or (repo_path is not None and (repo_path / "benchbench" / "checklist.yaml").exists())
        blocked = SELF_BLOCKED_DOMAINS if self_audit else API_BLOCKED_DOMAINS
        tools.append({"type": "web_search_20260209", "name": "web_search", "max_uses": 8, "blocked_domains": blocked})

    content: list[dict] = []
    if paper_pdf:
        content.append(
            {
                "type": "document",
                "source": {
                    "type": "base64",
                    "media_type": "application/pdf",
                    "data": base64.standard_b64encode(paper_pdf).decode(),
                },
                "title": f"{card.name} paper",
            }
        )
    intro = [
        f"Benchmark: {card.name}",
        f"Kind: {card.kind}. Evaluation methods: {', '.join(card.eval_methods) or 'unknown'}.",
        f"Access: {card.access}. Paper: {card.paper_url or 'none'}. Repo: {card.repo_url or 'none'}"
        + (f" at commit {repo_commit}" if repo_commit else "."),
    ]
    if not paper_pdf:
        intro.append("The paper could not be attached; use web search if you need it.")
    if probe_summary:
        intro.append(f"Measured exploit-probe results (treat as evidence for outcome items):\n{probe_summary}")
    if card.notes:
        intro.append(f"Notes: {card.notes}")
    intro.append(f"Checklist:\n{checklist_text(card)}")
    content.append({"type": "text", "text": "\n".join(intro)})

    runner = client.beta.messages.tool_runner(
        model=model,
        max_tokens=16000,
        system=SYSTEM,
        tools=tools,
        thinking={"type": "adaptive"},
        output_config={"effort": effort},
        cache_control={"type": "ephemeral"},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        max_iterations=max_iterations,
        messages=[{"role": "user", "content": content}],
    )
    in_tok = out_tok = 0
    for message in runner:
        in_tok += message.usage.input_tokens + (message.usage.cache_read_input_tokens or 0)
        out_tok += message.usage.output_tokens
        if message.stop_reason == "refusal":
            break
        log(f"  turn: {len(results)} items recorded")

    # An audit that stops early (a refusal or the turn limit) is an error, not a set of unverifiable verdicts,
    # so it is never saved and the previous audit stays in place.
    missing = [item.id for item in applicable_items(card) if item.id not in results]
    if missing:
        raise RuntimeError(f"audit incomplete: no verdict for {len(missing)} items ({', '.join(missing[:8])})")
    items = [results[item.id] for item in applicable_items(card)]
    return AuditResult(
        slug=card.slug,
        model=model,
        repo_commit=repo_commit,
        items=items,
        input_tokens=in_tok,
        output_tokens=out_tok,
    )
