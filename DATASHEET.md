# Datasheet

## Contents

Ratings for 89 AI benchmarks that frontier labs report, independent evaluators track, or that are peer-reviewed and used by others. For each benchmark: a card (`benchmarks/`), an audit of 87 checks with cited evidence (`results/<slug>/audit.json`), probe results where an adapter exists (`probes.json`), metrics from public model scores (`metrics.json`) and a scorecard (`scorecard.json`). `results/leaderboard.json` collects them for the site.

## Sources

Audits read each benchmark's paper, repository at a recorded commit, and official site or leaderboard. Adoption checks also use web search and OpenAlex citation counts. Model scores come from Epoch AI (CC BY 4.0) and, where Epoch has none, from lab reports and benchmark leaderboards, with the source recorded in `research/scores/`. Probes run on public test items downloaded at run time; the items are not stored in this repository.

## Collection and review

Claude Code made every verdict. Codex (GPT-6.2) re-audited 15 benchmarks blind, and a third model reviewer settled each disagreement against the evidence (`review/`). Checks worded loosely enough to cause disagreement were rewritten and re-audited over four rounds. Passes that cite only documents were tested against the code and data where a repository exists (`results/claims.json`); 94% of the 155 testable ones held up. Codex also audited every shortcut check blind, with disagreements settled from the sources (`review/shortcut/`). Verdicts were compared with published human reviews of 11 benchmarks; after a review of the disagreements, the auditor was wrong on about 4% of comparable verdicts, all corrected (`review/human/`). A private set of planted-flaw benchmarks tests the auditor without being published. People have not reviewed a fresh random sample of verdicts. Benchmark selection rules are in `research/selection.md`.

## Intended use

Comparing benchmarks as instruments: whether a score means what it claims, whether the benchmark still separates models, and what flaws are shown. Not intended for ranking models, and not a substitute for reading a benchmark's own paper. The data license forbids using it as AI training data.

## Known gaps

Verdicts are model-made. Benchmarks without public items or code are judged from documents only. Headroom, Reliable and Novelty need public results for at least ten models. Two repeated runs of the same auditor on 8 random benchmarks gave the same verdict on 93% of checks (`review/repeat/`). A Rating range spans about 20 points once the auditor's run-to-run spread is included, so most pairs of neighbouring benchmarks can't be told apart.

## Maintenance

Maintained by Karthik Thyagarajan through GitHub issues. Benchmarks are re-audited when their repositories change. Changes to the checklist or scoring that move scores are listed in `CHANGELOG.md` with a version number.
