# Datasheet

## Contents

Ratings for 89 AI benchmarks that frontier labs report, independent evaluators track, or that are peer-reviewed and used by others. For each benchmark: a card (`benchmarks/`), an audit of 87 checks with cited evidence (`results/<slug>/audit.json`), probe results where an adapter exists (`probes.json`), metrics from public model scores (`metrics.json`) and a scorecard (`scorecard.json`). `results/leaderboard.json` collects them for the site.

## Sources

Audits read each benchmark's paper, repository at a recorded commit, and official site or leaderboard. Adoption checks also use web search and OpenAlex citation counts. Model scores come from Epoch AI (CC BY 4.0) and, where Epoch has none, from lab reports and benchmark leaderboards, with the source recorded in `research/scores/`. Probes run on public test items downloaded at run time; the items are not stored in this repository.

## Collection and review

Claude Code made every verdict. Codex (GPT-6.2) re-audited 15 benchmarks blind, and a third model reviewer settled each disagreement against the evidence (`review/`). Checks worded loosely enough to cause disagreement were rewritten and re-audited over four rounds. Passes that cite only documents were tested against the code and data where a repository exists (`results/claims.json`); 94% of the 155 testable ones held up. Codex also audited every shortcut check blind, with disagreements settled from the sources (`review/shortcut/`). Verdicts were compared with published human reviews of 11 benchmarks; after a review of the disagreements, the auditor was wrong on about 4% of comparable verdicts, all corrected (`review/human/`). A second session re-checked every not-applicable verdict; 57 of 443 could not be confirmed and now count as not shown (`results/na.json`). A private set of planted-flaw benchmarks tests the auditor without being published; a SHA-256 of each set is in `research/heldout-commitment.json`, and Codex reviewed its answer keys (65 of 68 entries correct, two ambiguous, one wrong). A first round of four sets was too easy for every auditor model. A second round of five harder sets, written by Codex from a private brief and each flaw demonstrated by a script, was caught 26 of 27 times with no false alarms on 19 working protections; Opus and Sonnet each got 45 of 46 entries right and Codex, which wrote them, all 46. People have not reviewed a fresh random sample of verdicts. Benchmark selection rules are in `research/selection.md`.

## Auditor configuration

Claude Opus 5.5 through Claude Code 2.1.332 at high effort, with a $25 cap per session. Claude Code has no temperature or top-p option, so sessions sample at the model's defaults; each audit records these settings in `auditor_settings`. One full run of the first audit costs about $64 in recorded Claude Code spend (`results/instrument.json`, `cost`); the second audit, support, not-applicable and claim checks add to that. Each audit attempt's outcome is kept in `results/<slug>/attempt.json`: an attempt the auditor fails is scored with no check shown, and an infrastructure failure is rerun before scores are published.

## Intended use

Comparing benchmarks as instruments: whether a score means what it claims, whether the benchmark still separates models, and what flaws are shown. Not intended for ranking models, and not a substitute for reading a benchmark's own paper. The data license forbids using it as AI training data.

## Known gaps

Verdicts are model-made. Benchmarks without public items or code are judged from documents only. Headroom, Reliable and Novelty need public results for at least ten models. Two repeated runs of the same auditor on 8 random benchmarks gave the same verdict on 93% of checks (`review/repeat/`). A Rating range spans about 31 points once checks resting on the same source are resampled together and the auditor's run-to-run spread is added, so only about 10% of benchmark pairs have ranges that don't overlap. Comparing auditor models is limited too: the held-out set can detect only a 27-point gap in accuracy and the human comparison a 12-point gap (`results/instrument.json`, `auditor_power`).

## Maintenance

Maintained by Karthik Thyagarajan through GitHub issues. Benchmarks are re-audited when their repositories change. Changes to the checklist or scoring that move scores are listed in `CHANGELOG.md` with a version number.
