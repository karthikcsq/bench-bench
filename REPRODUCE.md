# Reproducing the Ratings

The published Ratings come from this sequence, run in order. Each step writes files under `results/` or `review/`, so a step can be rerun on its own. Use the pinned environment in `Dockerfile.audit` (Claude Code 2.1.332, Codex 0.174.0, Python 3.13.18) and a Claude login; Codex steps need a Codex login.

```bash
uv sync --frozen
uv run benchbench data                         # Epoch AI scores
uv run benchbench metrics                      # Headroom, Reliable, Novelty from public scores
uv run benchbench audit-all --parallel 4       # first audit of every benchmark (Claude Opus, pinned commit)
uv run benchbench citations                    # U.7 from OpenAlex
uv run benchbench fix-invalid --parallel 4     # re-examine verdicts that break the evidence rules
uv run benchbench second-audit --parallel 4    # Codex audits every shortcut check blind; disagreements settled
uv run benchbench verify-support --k 999 --parallel 5   # a second session checks every pass against its sources
uv run benchbench claim-check --parallel 6     # documented-only passes tested against code and data
uv run benchbench human-review                 # disagreements with published human reviews, settled by Codex
uv run benchbench human-review --fix           # auditor errors found there are re-examined
uv run benchbench probe SLUG                   # probes, for benchmarks with an adapter
uv run benchbench archive-citations            # Wayback Machine snapshots of every cited or fetched page
uv run benchbench score                        # scorecards and results/leaderboard.json
uv run benchbench repeat --parallel 4 && uv run benchbench repeat --analyze   # run-to-run agreement
uv run benchbench instrument                   # baselines, precision, human agreement, bias, held-out test
uv run benchbench score                        # again, so the leaderboard carries the instrument results
```

A fresh run reads the benchmarks' repositories at their current commits and the live web, so verdicts can differ from the published ones where a benchmark changed. To check a published verdict instead, read the repository at the commit in `results/<slug>/audit.json` (`repo_commit`) and the archived pages in `research/citations/archive.json`. Model verdicts also vary between runs: two runs of the same audit agree on about 93% of checks (`review/repeat/`), and the Rating range on each benchmark page includes that variation.

The held-out planted-flaw benchmarks (`benchbench/heldout.py`) are private by design and are not part of a reproduction.
