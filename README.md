# Bench-Bench

Bench-Bench rates how much you can learn from an AI benchmark’s results. Each rating combines nine measures into a score out of 100. Each report links individual checks to the evidence behind them. Equal whole scores share a rank. Expand a row to see how much the rank could move within the audit ranges.

[Request a benchmark](https://github.com/karthikcsq/bench-bench/issues/new?template=01-benchmark.yml) · [Report a site issue or discuss ratings](https://github.com/karthikcsq/bench-bench/issues/new/choose) · [Contributing guide](CONTRIBUTING.md)

[Coverage](web/app/coverage/page.tsx) groups benchmarks by capability and lists candidates that still need evidence. Only audited benchmarks enter Ratings. Both `benchbench data` and `benchbench watch` check the official Terminal-Bench tags and flag active Epoch score files without a matching card. The list can include earlier exclusions. Review each release against [the selection rules](research/selection.md) before adding it.

[Release history](benchbench/releases.py) groups editions from oldest to newest. Rankings show the latest rated version. Earlier reports stay available through version links. Audits and Headroom use only the edition under review.

Novelty uses first public releases to decide which benchmarks came earlier. We use the original paper or public code when a launch date is unavailable. [Model matching](benchbench/novelty_data.py) includes later results on both sides. Each model contributes its best measured score on the newest edition it took, grouping effort settings by Epoch model name. Projected scores never enter the calculation.

A comparison needs ten shared models with strength estimates. We estimate strength without the target family, then adjust both sets of scores for strength and edition differences. Only the latest measured edition determines whether the earlier benchmark has enough room left. Each family enters once and never competes with itself.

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
| Adoption | Do labs and evaluators use it? | Audit, citations, model release dates and frontier coverage |
| Leak-proof | Are its answers unlikely to be in training data? | Audit (half weight) |

We score the applicable checks on each audited measure. A pass earns one point. Some implementation claims earn half a point when only the authors’ documentation supports them. Failed and unverified checks earn zero. Excluded and unscored checks stay out of the denominator. The [87 checks](benchbench/checklist.yaml) draw on the [Agentic Benchmark Checklist](https://arxiv.org/abs/2507.02825), [BetterBench](https://arxiv.org/abs/2411.12990) and [Measuring What Matters](https://arxiv.org/abs/2511.04703).

## Adoption and model coverage

The audit checks for results published within six months. Separately, the newest dated model matched to our strength scale earns one point through 90 days after its release, declining linearly to zero at 180 days. The share of eligible frontier models with matched results earns up to two points. Add those credits and weights to the Adoption checklist before averaging. Missing measurements contribute neither points nor weight.

For each target we consider recent models seen on another test in its category. We rank by strength estimated without the target, with at least three other tests per version and release within 182 days of the snapshot. We take the most widely measured eligible version per public name and up to five leading names. Any matched setting counts. Coverage needs at least three eligible names. Both measures need dated matches for at least half of the score rows and at least one match. Unmatched names and private runs can leave gaps. A model release date cannot tell us when an evaluation ran.

Headroom fits a logistic curve directly to scores scaled from chance to the ceiling. It minimizes squared errors with equal weight per result. Run `uv run python research/headroom_fit.py` to compare predictions for the strongest fifth of models held out of each fit. Dashed segments mark extrapolation outside the observed strength range. The diamond shows the fitted score at the median strength of the five strongest model versions.

## Shortcut penalty

A shortcut lets a model earn credit without solving the task. Nine checks cover ways this can happen. We count a cited failure when the evidence shows a flaw. An unverified protection or a missing test still earns zero credit in Grading or Tasks, but adds no extra penalty.

The penalty starts when documented failures exceed 20% of applicable shortcut checks. Unverified checks stay in the denominator. A probe can also set a limit. We run simple answers through the benchmark’s grader and check whether the highest score beats chance by more than five percentage points and more than two standard errors. When it does, we subtract the excess above chance as a fraction of the usable range from 1. That result caps both Grading and the share used in the formula below.

```text
share  = 1 − documented failures / applicable shortcut checks
factor = 0.5 + 0.5 × min(1, share / 0.8)
rating = weighted average × factor
```

Without applicable checks or a probe, the factor stays at 1. [FrontierCode 2.0](results/frontiercode/scorecard.json) has one documented failure and two unverified checks. Its factor is 0.9167. A weighted average of 54.60 gives a rating of 50.

Select a score in the table to inspect its calculation. Headroom shows the fitted curve or the measure used when a curve is unavailable. Novelty shows which models overlap, how the scores change after adjusting for strength, and why a comparison costs points. The [Method page](web/app/method/page.tsx) includes interactive examples.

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

The standard audit uses Claude Code (`claude -p`) in a fresh directory with the benchmark’s repository and paper. The auditor cannot read previous verdicts. Validation checks that every applicable rule has a verdict and that repository citations point to existing files and line ranges. A shortcut exclusion also needs a citation.

`uv run benchbench claim-check` compares claims from documentation with the available code. A contradiction fails the check. A practice described only by the authors may earn half credit if the code cannot settle the question. `second-audit` asks Codex to review shortcut checks independently. `benchbench instrument` measures how well the audits hold up against human reviews and other tests.

`AGENTS.md` describes the direct protocol for other coding agents. FrontierCode 2.0 has a preliminary documentation audit using that protocol. See [REPRODUCE.md](REPRODUCE.md#frontiercode-20) for its sources and review status.

## Website

See the [website guide](web/README.md#release) for the release build and Vercel setup. Please use [private reporting](SECURITY.md) for security concerns.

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
