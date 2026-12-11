# Changelog

Versions change when the checklist, scoring or audit process changes in a way that can move scores.

## 0.4.0 (2026-12-11)

- Claim check: every pass in Grading, Tasks, Reproducible or Leak-proof that cites only documents was tested against the benchmark's code and data by a second session (Claude Sonnet). Of 813 such claims on 69 benchmarks, 155 could be tested: 145 were confirmed and now cite the code, 5 were contradicted and became fails, and 5 describe steps the code doesn't carry out and became not shown. 658 can't be tested from code and keep their pass. 291 more on benchmarks without a repository stay untested.
- Results the paper reports (error bars, prompt comparisons, judge stability, run-to-run variance) are not counted as absent when the released code doesn't compute them. Two Leak-proof verdicts were reverted by hand for the same reason.
- Audit sessions cannot fetch Bench-Bench's own repository (a hook blocks any web fetch or search naming it), and the self-audit copy has no git history, which held the earlier verdicts. The fifth self-audit found both leaks.
- The checklist's own evaluation gains a sixth test: at least 80% of a check's tested passes must hold up in the code. Every check with at least 5 tested passes meets it; 94% of tested claims held up overall.
- Sixth self-audit: Rating 55 (range 28 to 66), 28th of 90.

## 0.3.0 (2026-12-11)

- A not-applicable verdict needs evidence unless the check opens with a condition. 67 such verdicts were re-examined.
- Paper citations must name a label found in the paper text, and cited URLs must load (404 and 410 fail). 9 dead links were re-examined.
- Repeated runs: 8 benchmarks drawn at random (seed 2026) audited twice more at the same commit. Same verdict on 93% of 483 checks; Rating moved 3 points on average, 16 at most.
- When Bench-Bench audits itself, its own earlier verdicts and the Method page's self-audit section are removed from the copy the auditor reads, and it cannot fetch GitHub.
- Support check: a second session (Claude Sonnet) opened the cited sources for 6 random passes per benchmark, 534 in all. 62 (12%) were not shown by their citations and became not shown. Most were adoption checks citing web pages.

## 0.2.0 (2026-12-10)

- Audit sessions run in an isolated folder with only the benchmark's repository, paper and audit file.
- A shortcut check marked not applicable needs evidence. 32 such verdicts on 30 benchmarks were re-examined.
- Audits record the Claude Code version, models, paper hash and cost.
- An API audit that stops early is an error and is not saved, instead of filling missing checks as not shown.
- Card notes are no longer shown to the auditor.
- Added licenses (MIT for code, CC BY 4.0 for data), a datasheet and a canary string.
- Published the repository.

## 0.1.0 (2026-12-09)

- 87-check checklist after four rounds of blind second audit by Codex; checklist scores 90% on its own tests.
- Rating penalty applies only to shown shortcuts.
- Probes on 12 benchmarks, with a 5-point exploit margin.
- 89 benchmarks rated, plus a self-audit of Bench-Bench.
