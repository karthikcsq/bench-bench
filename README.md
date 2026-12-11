# Bench-Bench

Bench-Bench rates AI benchmarks as measuring instruments. Each benchmark gets a Rating out of 100 built from nine rubric parts, and every audit verdict cites the line of code, paper section or web page it rests on.

Questions, corrections and disputed verdicts go in [GitHub issues](https://github.com/karthikcsq/bench-bench/issues). Shortcut exploits go in `exploits/` (see `exploits/README.md`).

## Rubric

| Part | Question | Measured by |
|---|---|---|
| Grading | Does a pass mean the task was solved? | Audit, probes |
| Tasks | Are the tasks correct and solvable? | Audit |
| Claim | Does it measure the skill it says it measures? | Audit |
| Reproducible | Can others rerun it and read the results? | Audit (half weight) |
| Headroom | Is there room above today's best models? | Public scores |
| Reliable | Are scores precise enough to rank today's models? | Public scores |
| Novelty | Does it tell you something other benchmarks don't? | Public scores |
| Adoption | Do labs and evaluators use it? | Audit with web search, OpenAlex citations |
| Leak-proof | Are its answers unlikely to be in training data? | Audit (half weight) |

An audited part's score is the share of its checks that pass. A check marked not shown (no public evidence either way) counts as not passing. Checks that almost every benchmark passes or fails are audited but left out of scores. The checklist (`benchbench/checklist.yaml`, 87 checks) adapts the Agentic Benchmark Checklist (Zhu et al., NeurIPS 2025), BetterBench (Reuel et al., NeurIPS 2024) and Bean et al. (2025).

The Rating is the weighted mean of the parts, multiplied by a shortcut factor between 0.5 and 1. The factor drops below 1 when fewer than 80% of the shortcut checks pass or a probe scores well without solving anything. A shortcut check that is not shown counts as not passing, so withholding a grader does not avoid the factor.

Probes are model-free answers (empty, refusal, "N/A", every option, the longest option, doing nothing) run through the benchmark's own grader. A probe that beats chance by at least 5 points and its error bar is an exploit.

The full method is on the site's Method page and in `web/app/method/page.tsx`.

## Usage

```bash
uv sync
uv run benchbench data              # Epoch AI scores
uv run benchbench metrics           # Headroom, Reliable, Novelty
uv run benchbench audit tau-bench   # headless Claude Code audit
uv run benchbench audit-all --parallel 4
uv run benchbench probe SLUG        # needs an adapter in benchbench/adapters/
uv run benchbench score             # scorecards and results/leaderboard.json
uv run pytest -q

cd web && npm install && npm run dev  # site, reads results/leaderboard.json
```

Audits run through Claude Code (`claude -p`) on a Claude login, so no API key is needed. Each session runs in a fresh folder outside the project that holds only the benchmark's repository copy, its paper text and the audit file, so it cannot read earlier audits or the second-audit verdicts. The audit is then validated: every check has a verdict, pass and fail cite evidence, every cited file and line range exists, and a shortcut check marked not applicable shows evidence too. Each audit records the Claude Code version, the models used, a hash of the paper text and the cost. Passes that cite only the paper or docs are then tested against the repository's code and data (`uv run benchbench claim-check`); a contradicted claim becomes a fail, and one the code can't test earns half credit. Codex audits every shortcut check a second time (`second-audit`), and `benchbench instrument` reports how the auditor compares with human reviewers, planted flaws and trivial baselines.

`AGENTS.md` describes the same protocol for other coding agents.

## Layout

```
benchbench/           checklist, audit runner, probes, metrics, scoring
benchbench/adapters/  per-benchmark connectors for probes
benchmarks/           one card per benchmark
self/                 Bench-Bench's own card, audited but not listed
results/              audits, probes, metrics, scorecards, leaderboard.json
review/               blind second audit by Codex and the adjudication of disagreements
research/             candidate vetting, category research, score files
exploits/             exploit submissions
web/                  Next.js site
```

## Data and limits

See `DATASHEET.md` for sources, collection, intended use and maintenance, and `CHANGELOG.md` for changes that move scores. Code is MIT (`LICENSE`). Data is CC BY 4.0 with an added condition that it may not be used to train AI models (`LICENSE-DATA.md`); the data carries the canary string `BENCH-BENCH CANARY f82a03b8-54a4-4853-8561-8aed075498d1`.
