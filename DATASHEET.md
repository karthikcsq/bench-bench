# Datasheet

## Contents

Ratings for 91 AI benchmarks that frontier labs report, independent evaluators track, or that are peer-reviewed and used by others. For each benchmark: a card (`benchmarks/`), an audit of the applicable subset of 87 checks with cited evidence (`results/<slug>/audit.json`), probe results where an adapter exists (`probes.json`), metrics from public model scores (`metrics.json`) and a scorecard (`scorecard.json`). `results/leaderboard.json` collects them for the site.

## Sources

Audits read each benchmark's paper, repository at a recorded commit, and official site or leaderboard. Adoption checks also use web search and OpenAlex citation counts. Model scores come from [Epoch AI](https://epoch.ai/benchmarks) (CC BY 4.0), lab reports and benchmark leaderboards. Collected scores and settings are in `research/scores/`. Each `metrics.json` includes the normalized inputs used for that benchmark, with the corresponding model strength where available. Probes run on public test items downloaded at run time; the items are not stored in this repository.

## Collection and review

Terminal-Bench 4.1 has a preliminary direct audit of 67 checks against the tagged release and leaderboard rules. No agent trials were rerun. Independent review is pending. The 2.0 audit remains separate.

FrontierCode 2.0 has a preliminary audit by GPT-6.3 Astra following `AGENTS.md`. Its private grader could only be assessed through public documentation and examples. Its 71 verdicts passed the evidence validator. Independent support and shortcut reviews are pending.

For the earlier 89 benchmarks, Claude Code made the initial verdicts. Codex (GPT-6.2) re-audited 15 benchmarks blind, and a third model reviewer settled each disagreement against the evidence (`review/`). Checks worded loosely enough to cause disagreement were rewritten and re-audited over four rounds. Passes that cite only documents were tested against the code and data where a repository exists (`results/claims.json`); 94% of the 155 testable ones held up. Codex also audited the shortcut checks blind (`review/shortcut/`). Reviewers settled disagreements about credit. That comparison grouped failures and unverified results together because both earned zero. Reports link the archived second verdicts so readers can inspect differences. Verdicts were compared with published human reviews of 11 benchmarks; after a review of the disagreements, the auditor was wrong on about 4% of comparable verdicts, all corrected (`review/human/`). A second session re-checked every not-applicable verdict; 57 of 443 could not be confirmed and now count as not shown (`results/na.json`). A private set of planted-flaw benchmarks tests the auditor without being published; a SHA-256 of each set is in `research/heldout-commitment.json`, and Codex reviewed its answer keys (65 of 68 entries correct, two ambiguous, one wrong). A first round of four sets was too easy for every auditor model. A second round of five harder sets, written by Codex from a private brief and each flaw demonstrated by a script, was caught 26 of 27 times with no false alarms on 19 working protections; Opus and Sonnet each got 45 of 46 entries right and Codex, which wrote them, all 46. One person reviewed 40 sampled verdicts across 33 benchmarks. The reviewer agreed on 32 of 36 decisions and marked four uncertain. The [responses](review/people/verdicts.json) join to the [sample](review/people/sample.json) by benchmark slug and check ID. The sample excludes Adoption. Reviewers could reveal the auditor’s verdict, so this was not a blinded study. Benchmark selection rules are in `research/selection.md`.

## Auditor configuration

The standard audit uses Claude Opus 5.5 through Claude Code 2.1.332 at high effort, with a $25 cap per session. Claude Code has no temperature or top-p option, so sessions sample at the model's defaults; each audit records these settings in `auditor_settings`. One full run of the first audit costs about $64 in recorded Claude Code spend (`results/instrument.json`, `cost`); the second audit, support, not-applicable and claim checks add to that. Each audit attempt's outcome is kept in `results/<slug>/attempt.json`: an attempt the auditor fails is scored with no check shown, and an infrastructure failure is rerun before scores are published.

## Reading shortcut results

The raw audits preserve the original verdicts. Some auditors recorded an absent test as `fail` with `flaw_shown: false`. We report these checks as unverified. An explicit failure needs a nonempty citation. Two historical failures lack the flag but include evidence of the flaw. See [BTF-3](results/btf-3/audit.json) and [MultiChallenge](results/multichallenge/audit.json).

A missing test earns zero ordinary credit and stays in the denominator of applicable checks. It cannot by itself reduce the shortcut multiplier. A failure can establish that an answer was accessible without showing that a model copied it or earned credit. Unknowns can hide real flaws in a closed grader. The [scoring rule](README.md#shortcut-penalty) explains the threshold and the role of measured results.

## Intended use

Comparing benchmarks as instruments: whether a score means what it claims, whether the benchmark still separates models, and what flaws are shown. Not intended for ranking models, and not a substitute for reading a benchmark's own paper. The data license forbids using it as AI training data.

## Known gaps

Verdicts are model-made. Benchmarks without public items or code are judged from documents only. A Headroom curve needs ten models matched to other benchmarks. Novelty comparisons need ten shared models per pair. When these fits are unavailable, a page can use the best observed score or compare grading methods and task types. Estimated error bars can miss variation between runs, especially on weighted tasks. Two repeated runs of the same auditor on 8 random benchmarks gave the same verdict on 93% of checks (`review/repeat/`). Among the 87 benchmarks with published rating ranges, the median width is 22.4 points. Only 16.6% of pairs have non-overlapping ranges. At 80% power, the held-out set can detect a gap of about 15 points in auditor accuracy and the human comparison about 12 points (`results/instrument.json`, `auditor_power`).

## Maintenance

Maintained by Karthik Thyagarajan through GitHub issues. Benchmarks are re-audited when their repositories change. Changes to the checklist or scoring that move scores are listed in `CHANGELOG.md` with a version number.
