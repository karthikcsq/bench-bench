# Changelog

Versions change when the checklist, scoring or audit process changes in a way that can move scores.

## 0.11.1 (2026-12-21)

- Every audit's web search now leaves out benchbench.dev. Before, a search that named only the audited benchmark could return a published verdict. Found by Codex in Bench-Bench's self-audit.

## 0.11.0 (2026-12-13)

- Novelty compares first release dates on both sides. A benchmark cannot lose points to its own earlier version. The audited version still supplies the model scores.
- Comparison views use the latest rated release in each series. Reports link back to prior releases. Coverage lists 47 more candidates with links to their sources.

## 0.10.0 (2026-12-13)

- Headroom now fits the logistic curve by minimizing squared errors in score units. The frontier remains the median strength of the five strongest versions. On the December 12 snapshot, holding out the strongest fifth per benchmark reduced mean absolute error from 9.11 to 8.48 points of the usable range across 68 benchmarks including Terminal-Bench 4.1. The direct fit did better on 39.
- Added a separate preliminary Terminal-Bench 4.1 audit and 72 submissions. Only results for the audited version count toward coverage. Recent model releases now have a list of unrated benchmarks on Coverage.
- Added optional older-model projections to Headroom. They use the median change in log odds between versions and stay separate from all measured scores and ratings.

## 0.9.0 (2026-12-13)

- Added [model recency and frontier coverage](README.md#adoption-and-model-coverage) to Adoption. The same December 12 score snapshot supports recency for 72 of 90 benchmarks and coverage for 58. Ratings changed by 0.76 points on average in absolute terms. Nine of the ten leaders stayed in the top ten. All other measures and audit verdicts are unchanged.
- Report pages distinguish release dates from publication evidence and flag Headroom extrapolation. Reproduce the comparison using the frozen inputs with `benchbench metrics --as-of 2026-12-12`. This reference date sets the calculation windows. It does not retrieve historical inputs.

## 0.8.0 (2026-12-12)

- Unverified shortcut checks and missing tests still earn zero ordinary credit. The extra multiplier now counts only documented failures and measured grader weaknesses. With the same 90 audits and model results, 34 ratings rose and none fell. The mean increase was 3.69 points. The number of penalties fell from 70 to 52.
- Future second reviews distinguish a confirmed failure from a missing test. Reports link the earlier reviews and flag differences. Checklist analysis excludes the self-audit and treats untested shortcut safeguards as unverified. Of 70 checks that could be assessed, 55 met every applicable threshold.
- Rebuilt benchmark reports around a score breakdown with links to each verdict, source and suggested change. The Method page includes calculators for shortcuts, Headroom and Novelty. Findings links to the underlying evidence.
- Added [Cognition’s FrontierCode 2.0](https://cognition.com/frontiercode) with 37 weighted scores. Its preliminary Rating uses a direct review of the public documentation and examples. The grader is private and an independent reviewer has yet to check the audit.
- Each benchmark page now explains its Rating and links every scored part to the underlying evidence. Headroom shows the fit or the fallback that applied. Novelty shows the comparison pool and exclusions, the scores before and after adjusting for model strength, and the uncertainty behind the deduction.
- The metric files retain model results and fitted strengths. A single strength fit now serves all calculations for the same omitted benchmark. When lower bounds tie, the page names the pair with the higher adjusted correlation. All 89 previous Novelty scores are unchanged.
- Fixed FActScore’s ceiling after converting error rates to accuracy. Its best score leaves 1% room, replacing a missing Headroom value. Its rounded Rating moved from 25 to 23. Refreshing the rolling date windows moved SWE-bench Pro from 59 to 58 and Kaggle Game Arena from 50 to 51.

## 0.7.1 (2026-12-12)

No Rating changed.

- Every benchmark page lists suggested improvements: each check it fails, does not show or passes only on its own documents, with the change that would pass it and the Rating points that one change would add. Each checklist item now carries that change (`fix`).
- A second round of five held-out benchmarks, harder than the first, written by Codex with a script demonstrating each planted flaw. The auditor caught 26 of 27 flaws with no false alarms; held-out results are reported by round.
- The held-out commitment hashes only the benchmark files, so auditor outputs written later no longer change it; the four published hashes are unchanged.
- Audits run on the pinned Claude Code release when the native installer still holds it after a self-update.
- Wayback snapshots that failed earlier are retried, and a refused save no longer waits through retries. 1,070 of 1,172 cited or fetched pages now have a snapshot. The other 102 had none, and the archive refuses anonymous saves.

## 0.7.0 (2026-12-11)

- A shortcut check that is not shown now counts as not passing in the shortcut factor, as it already did on every axis. Before, a benchmark that withheld its grader escaped the factor while one with a public, flawed grader was halved. Ratings fell 1.7 points on average and 26 at most. Found by Bench-Bench's own self-audit.
- Replays read the exact Wayback snapshot recorded for each page when one exists, instead of the copy nearest the audit date.
- Held-out answer-key entries that the independent key review judged wrong or ambiguous are left out of the held-out counts.
- Rating ranges resample checks in clusters by the source they rest on, within each rubric part, so one misread file or paper moves its checks together. The typical range widened from about 21 to 31 points.
- A pinned commit that cannot be checked out now stops the audit instead of reading the latest code. A session that runs past its time limit counts as a failed audit, not an infrastructure failure.
- `results/instrument.json` reports how large an accuracy gap between auditor models each test can detect, and each replay's Rating beside the published one.
- The audit prompt says plainly that when Bench-Bench audits itself, the local redacted copy is the material to audit.

## 0.6.0 (2026-12-11)

- Every not-applicable verdict is re-checked by a second session, since an N/A takes a check out of the score. 57 of 443 could not be confirmed and now count as not shown. Ratings fell 0.2 points on average and at most 2.9.
- The API audit path's web search blocks Bench-Bench's repository for every audit and all of GitHub for the self-audit, matching the headless path.
- Each audit attempt's outcome is recorded in `results/<slug>/attempt.json`. A failed re-audit no longer hides behind an older stored audit: an attempt the auditor fails is scored with no check shown, and an infrastructure failure must be rerun before `score` publishes.
- `benchbench replay-all` replays a seeded random sample of published audits on frozen inputs. Ten replays plus XSTest kept 78% of verdicts and moved Ratings by 6 points on average. `REPRODUCE.md` now leads with checking a published Rating this way.
- The held-out planted-flaw sets are committed by SHA-256 in `research/heldout-commitment.json`. Codex reviewed their answer key (19 of 21 entries correct, one ambiguous, one wrong), and the sets were also audited by Sonnet and Codex: 20 of 21 key entries were answered correctly by all three auditors.
- An auditor that marks every check not applicable earns no Rating and is rejected by the validator; this baseline is now reported with the others.
- Audits record their sampling settings; Claude Code exposes no temperature, so sessions use the model's defaults.
- `results/instrument.json` reports completion: sessions that finished, and the share of checks given a decided verdict within each audit.

## 0.5.0 (2026-12-11)

- Half credit for passes that rest only on the benchmark's own description of how its grader, tasks or data work. A pass backed by code or data, or one met by what the paper itself reports (error bars, baselines), keeps full credit. Ratings fell 2.8 points on average from this alone.
- Two auditors on every shortcut check: Codex audited the shortcut checks of all 89 benchmarks blind, without network access. They agreed on 188 of 295; a third session settled the other 107 from the sources, siding with Claude 69 times, Codex 35 and neither 3. Codex found shortcuts Claude had missed, among them an `eval()` of model output in LiveCodeBench and a solved count in CyBench that credits a flag found anywhere in the output.
- Human comparison: the auditor's verdicts were compared with published human reviews (the Agentic Benchmark Checklist authors on 10 benchmarks, BetterBench on GPQA). A Codex reviewer settled the 51 disagreements: 7 auditor errors (all corrected), 33 human errors, 1 benchmark change, 10 different requirements.
- Held-out test: four private benchmarks written for this test, three with planted flaws and one clean. The auditor caught 12 of 12 planted flaws with no false alarms on the control.
- New studies in `results/instrument.json` (`benchbench instrument`): trivial-auditor baselines, Rating precision by number of checks, Ratings under each auditor, agreement with ranges from resampling whole benchmarks, a bias test against paper length and builder, a cheaper Sonnet mode (83% same verdicts at a third of the cost), and a contamination test of the auditor models (no recall of the canary or of 48 verdicts).
- The audit environment is pinned to Claude Code 2.1.332 and explicit model versions, cited web pages are saved to the Wayback Machine, and failed page loads are retried with backoff.
- Data license: CC BY 4.0 with an added condition forbidding use as AI training data. The site asks AI training crawlers to stay out.
- A single source may be the only evidence for at most 8 verdicts in an audit (adoption checks aside), so an auditor that cites the README for everything is rejected. 153 verdicts on 9 benchmarks that leaned on one source were re-examined. Every audit is scanned for this and other signs of gaming the rules.
- Code evidence needs specific lines: a bare file name no longer earns full credit.
- Audit sessions read git history only through `benchbench repo-git`, a read-only command confined to the benchmark's repository; in the self-audit, web searches leave out GitHub. Every page an auditor fetches is logged for archiving, and sessions that fail on rate limits or server errors are retried.
- The support check now covers every pass, not a sample: a second session opened the sources of 2,355 passes and found 117 (5%) not shown by them, which became not shown. A pass earns credit only when a second reader confirmed its source.
- The self-audit copy loses Bench-Bench's entries in every aggregate file (claims, support, review records), not only its own folders, and the API audit path reads the same redacted copy.
- Rating ranges include the auditor's run-to-run spread, estimated from the repeated runs, on top of resampling checks. Ranges widened to about 20 points.
- A reworded prompt with the checklist reversed kept 92% of verdicts on 7 benchmarks and moved Ratings by 6 points on average.
- Each audit records its session settings (effort, spend cap per session, Claude Code version); `Dockerfile.audit` pins Node, Python, uv, Claude Code and Codex; `REPRODUCE.md` lists the full pipeline in order; every session, failed or not, is logged to `research/runs.jsonl`.
- Fails are re-checked too: a second session re-read the sources of 267 randomly drawn fail verdicts and found 14 (5%) that did not hold; re-examined, 11 became passes.
- A failed or rejected audit is scored, not dropped: the benchmark keeps its place with every check not shown.
- Replay mode (`benchbench audit SLUG --replay`) re-runs a published audit on its stored commit with every web page served from the Wayback Machine as of the audit date and web search off.
- A PDF or arXiv paper that cannot be fetched after retries stops the audit instead of running without it; a cited page that still fails to load after retries needs an archived copy.
- `Dockerfile.audit` also pins git and CA certificates through a dated Debian snapshot.
- `benchbench people-sample` draws 40 random verdicts for people to re-check by hand (`review/people/sample.json`).
- Selection rules are written down in `research/selection.md`, including a screen for benchmarks with too little public material.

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
