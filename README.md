# Bench-Bench

Bench-Bench rates AI benchmarks on how well they measure what they claim to. Each benchmark gets a score on eight axes and a composite, and every audit verdict links to the line of code or paper section it rests on.

## How a Benchmark Is Scored

| Axis | Question | Measured by |
|---|---|---|
| Outcome validity | Does a high score mean the task was solved? | Exploit probes, audit |
| Task validity | Are the tasks solvable and set up correctly? | Audit |
| Construct validity | Does success reflect the claimed capability? | Audit |
| Reporting | Is it open and reproducible, with uncertainty and baselines? | Audit |
| Discrimination | Does it separate current models, with room left? | Public scores |
| Novelty | Does it measure something other benchmarks miss? | Public scores |
| Usefulness | Is it used for real decisions? | Audit with web search |
| Contamination | Does it resist leaking into training data? | Audit |

**Audit.** An agent reads the paper and the grading code and marks each checklist item pass, fail, not applicable, or unverifiable. Pass and fail require a citation. The checklist (`benchbench/checklist.yaml`) adapts the Agentic Benchmark Checklist (Zhu et al., NeurIPS 2025), BetterBench (Reuel et al., NeurIPS 2024), and the construct-validity checklist from Bean et al. (2025). An axis score is the share of applicable items that pass. Unverifiable items count as not passing, because a check earns credit only when public evidence shows it passes. Every benchmark faces at least seven applicable items on each audited axis.

**Exploit probes.** Agents that make no model calls (empty answers, refusals, "N/A", listing every option, echoing the prompt, random guessing) are run through the benchmark's own grader. Any probe that beats the random baseline by more than two standard errors is a measured flaw, and it lowers outcome validity by the share of the score range it captured. Anyone can submit a new exploit (see `exploits/README.md`).

**Discrimination** combines headroom below the ceiling, the share of top-model pairs that are statistically separable, and months until the frontier reaches the ceiling at its current pace.

**Novelty** is 1 minus the larger of two numbers. The first is the share of the benchmark's variance across models explained by a general-capability factor fitted on every other benchmark. The second is the squared correlation with its nearest benchmark, using a 95% lower bound and at least 20 shared models. Scores come from Epoch AI's public benchmark data (CC BY 4.0).

**Composite** is the weighted mean of the axes that have a score. If outcome or task validity is below 0.8, the composite is scaled down in proportion, so a broken grader caps the result. Axes that could not be assessed are left empty and excluded, and the scorecard reports how much of the total weight was covered.

## Usage

```bash
uv sync
uv run benchbench data            # Epoch AI scores
uv run benchbench metrics         # discrimination and novelty
uv run benchbench audit tau-bench # headless Claude Code session on your Claude login
uv run benchbench audit-all --parallel 4   # every benchmark, four sessions at a time
uv run benchbench audit tau-bench --via api  # same audit through the API instead
uv run benchbench probe SLUG      # exploit probes, needs an adapter
uv run benchbench score           # scorecards and results/leaderboard.json
uv run benchbench watch --run     # re-audit only what changed
uv run pytest -q
```

The site lives in `web/` and reads `results/leaderboard.json` at build time:

```bash
cd web && npm install && npm run dev
```

Audits run through Claude Code by default (`claude -p`), so they use a Claude subscription and need no API key. Each session can read the repository and paper, search the web, run the validator, and write only `results/<slug>/audit.json`. After it finishes, the audit is validated, including a check that every cited file and line range exists, and one repair session runs if anything fails. The same protocol is written out in `AGENTS.md` for any other coding agent.

## Keeping It Current

`.github/workflows/refresh.yml` runs weekly. It downloads Epoch's data only when it has changed. It re-audits a benchmark only when its repository has new commits, capped at three audits per run. It needs a `CLAUDE_CODE_OAUTH_TOKEN` secret, created with `claude setup-token`. Benchmarks that haven't changed cost nothing to keep.

## Adding a Benchmark

Add `benchmarks/<slug>.yaml` with the name, paper, repo, evaluation methods, and access level. Add an `epoch:` source if Epoch AI tracks it. Then run `metrics`, `audit`, and `score` for that slug.

## Layout

```
benchbench/          engine: checklist, audit agent, probes, metrics, scoring
benchbench/adapters/ per-benchmark connectors for exploit probes
benchmarks/          one card per benchmark
results/             audits, probe runs, metrics, scorecards, leaderboard.json
exploits/            community exploit submissions
web/                 Next.js site
```
