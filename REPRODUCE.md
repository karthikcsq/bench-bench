# Reproducing the Ratings

Use the pinned environment in `Dockerfile.audit` (Claude Code 2.1.332, Codex 0.174.0, Python 3.13.18, git and CA certificates from a dated Debian snapshot) with a Claude login; Codex steps need a Codex login. Sessions sample at the model's defaults because Claude Code exposes no temperature setting; effort is pinned to high and recorded in each audit's `auditor_settings`.

## Checking a published Rating

The standard audit records the repository commit (`repo_commit`) and paper hash (`paper_sha256`) where available, plus fetched pages (`research/citations/fetched/`), with Wayback Machine copies listed in `research/citations/archive.json`. A replay freezes all three:

```bash
uv sync --frozen
uv run benchbench audit SLUG --replay      # stored commit, web as archived on the audit date, web search off
uv run benchbench replay-all --n 10        # a seeded random sample of 10 benchmarks
uv run benchbench instrument               # scores each replay and compares verdicts and Rating with the published audit ("replay")
uv run benchbench score                    # recomputes every Rating from the stored audits
```

`score` is deterministic given the stored audits, so it reproduces the published Ratings exactly. A replayed audit reruns the model on the same frozen inputs; `instrument` scores it and reports its Rating beside the published one. A replay repeats the first audit only, while published verdicts also went through the second audit and the support, not-applicable and claim checks, so part of the difference comes from those stages and the rest from run-to-run variation, which `review/repeat/` measures. A pinned commit that cannot be checked out stops the replay. Pages with no recorded snapshot are read from the Wayback copy nearest the audit date.

### Recomputing the shortcut multiplier

Run `uv run --frozen benchbench score` against the stored evidence. Each scorecard records `shortcuts` under Grading. Its `checked` count includes passed, failed, unverified (`not_shown`) and untested safeguards. Exclusions do not count. Only the `failed` list reduces the audit share. The lower of this share and the optional `probe_score` is `gate`. Use the [rating formula](README.md#shortcut-penalty) with the unrounded axis scores. Rebuild `repeat --analyze` and `instrument` when changing the rule, then run `score` again to include those studies.

The files in `review/shortcut/` preserve historical second opinions. The original comparison grouped unverified checks with failures. Version 0.8.0 distinguishes them when a fresh second audit is run. The published review counts describe those original sessions.

### Terminal-Bench 4.1

The [official board](https://www.tbench.ai/?version=4.1) listed 72 submissions through December 12, 2026. The [snapshot](research/scores/terminal-bench-4-1.csv) records each agent and effort. Use successes divided by 330 trials, taking the best submission per model. Divide the published 95% half-width in percentage points by 196 for the fractional standard error. The [metric code](https://github.com/harbor-framework/terminal-bench/blob/v4.1.0/leaderboard/src/leaderboard/core/metrics.py) uses variation within tasks. Model release dates come from the board. Matching to Epoch ignores effort.

The preliminary audit used [v4.1.0](https://github.com/harbor-framework/terminal-bench/tree/v4.1.0) and the [release notes](https://www.tbench.ai/news/terminal-bench-4-1). Validate with `benchbench validate-audit terminal-bench-4-1 --repo PATH_TO_TAGGED_CHECKOUT --no-urls`. Rebuild with `benchbench metrics --as-of 2026-12-12` and `benchbench score`. The separate 2.0 card still uses Epoch’s 89-task series.

### FrontierCode 2.0

We used the weighted Score column on [Cognition’s leaderboard](https://cognition.com/frontiercode) on December 12, 2026. The 37 best-effort rows, including harness and effort, are in [the snapshot](research/scores/frontiercode.csv). The earlier Epoch Main series covers 1.1, so we keep it separate. A match to an Epoch version estimates model strength and may use a different effort setting.

The [2.0 report](https://cognition.com/blog/frontier-code-2.0) and public examples stand in for a paper and repository. GPT-6.3 Astra followed the direct review protocol in [AGENTS.md](AGENTS.md). This audit has no private grader access or second review. `uv run benchbench validate-audit frontiercode` checks the verdicts and citations. `uv run benchbench score frontiercode` rebuilds the Rating from stored metrics. Running `metrics` again can move the results as the date window and Epoch data change.

## Refreshing every Rating

This is the standard sequence for a full refresh. It reads each benchmark's repository at its current commit and the live web, so it measures the benchmarks as they are now; where a benchmark has changed, its verdicts change with it.

```bash
uv run benchbench data                         # Epoch AI scores
uv run benchbench metrics                      # Headroom, Reliable, Novelty from public scores
uv run benchbench audit-all --parallel 4       # first audit of every benchmark (Claude Opus)
uv run benchbench citations                    # U.7 from OpenAlex
uv run benchbench fix-invalid --parallel 4     # re-examine verdicts that break the evidence rules
uv run benchbench second-audit --parallel 4    # Codex audits every shortcut check blind; disagreements settled
uv run benchbench verify-support --k 999 --parallel 5   # a second session checks every pass against its sources
uv run benchbench verify-na --parallel 6       # a second session checks every not-applicable verdict
uv run benchbench claim-check --parallel 6     # documented-only passes tested against code and data
uv run benchbench verify-fails --parallel 8    # a sample of fails re-checked
uv run benchbench human-review                 # disagreements with published human reviews, settled by Codex
uv run benchbench human-review --fix           # auditor errors found there are re-examined
uv run benchbench probe SLUG                   # probes, for benchmarks with an adapter
uv run benchbench archive-citations            # Wayback Machine snapshots of every cited or fetched page
uv run benchbench score                        # scorecards and results/leaderboard.json
uv run benchbench repeat --parallel 4 && uv run benchbench repeat --analyze   # run-to-run agreement
uv run benchbench instrument                   # baselines, precision, human agreement, bias, held-out test
uv run benchbench score                        # again, so the leaderboard carries the instrument results
```

Each audit attempt's outcome is written to `results/<slug>/attempt.json`. An attempt the auditor fails (invalid or refused output) is scored with every check not shown. An infrastructure failure (rate limit, network, timeout) is rerun: `score` refuses to publish while one is outstanding.

## Held-out benchmarks

The planted-flaw benchmarks that test the auditor (`benchbench/heldout.py`) are private so no auditor can train on or search for them. `research/heldout-commitment.json` publishes a SHA-256 of each one, keys included, so they can be revealed later and checked against what was used. The hash covers every file of a set except auditor outputs (`audit*.json`) and key reviews, which are written into the folder later; a committed set keeps its label, and new sets get the next labels with the round they were added in. Their answer keys were reviewed by Codex; the results are in `results/instrument.json` (`heldout_keys`, and `heldout` and `heldout_items` broken down by round).

## Projecting older model scores

`benchbench metrics --as-of 2026-12-12` also writes a separate `projection` object for linked releases in [projection.py](benchbench/projection.py). FrontierCode uses Epoch's 1.1 Main series. OSWorld and Terminal-Bench use their earlier cards. The five-model minimum is a screening choice. Exact version IDs can still span different harnesses or effort settings. We drop ambiguous matches and never reuse estimates as inputs.

The median paired change in log odds gives a multiplier on the earlier odds of success. We leave each pair out in turn and require lower mean absolute error than both an unchanged score and the held-in median for the new release. Held-out errors only describe shared models. When at least ten measured strengths exist, projections cover only older models below their range. Estimates remain outside the fit, coverage counts and all ratings.
