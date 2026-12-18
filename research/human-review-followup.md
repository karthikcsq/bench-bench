# Follow-up to the December 2026 human review

One reviewer agreed with 17 of 17 passes and 15 of 19 failures. Four unsure answers were excluded. The reviewer could reveal the auditor's decision. The sample suggests checking for overly strict failures, but it is too small to estimate bias for individual rules.

I compared the recorded verdicts and evidence notes for the four disputed rules across 91 reports, including older versions. This was a consistency check of existing audits. Only the Aider correction below involved a fresh inventory of every task file.

| Rule | Original failures | Decision |
| --- | ---: | --- |
| BB.1 | 58 | Commands must cover generation and grading under the published settings. EQ-Bench's example uses a different judge setup. |
| C.4 | 14 | Acknowledging reuse earns credit when the authors also explain a consequence. OSWorld lists the sources of 84 tasks without discussing the limits of reuse. |
| K.3 | 74 | A dated batch qualifies when earlier and later items can be distinguished. Fiction.LiveBench's changelog doesn't identify the added questions. |
| T.8 | 28 | Accept a reference solution for each retained task or an independent solvability check. ExploitGym's removals alone establish neither. |

## Corrections

[Aider Polyglot](https://github.com/Aider-AI/polyglot-benchmark/tree/7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f) earned a pass on T.8. The original audit required a record of execution. The rubric accepts the reference solutions themselves. All 225 exercises had nonempty reference files. We did not execute them. Its rating rose from 19.59 to 20.52 out of 100.

To reproduce the inventory at the pinned commit, run this from the benchmark repository root.

```python
import json
from pathlib import Path

tasks = [p for p in Path(".").glob("*/exercises/practice/*") if p.is_dir()]
assert len(tasks) == 225
for task in tasks:
    files = json.loads((task / ".meta/config.json").read_text())["files"]["example"]
    assert files and all((task / f).is_file() and (task / f).stat().st_size for f in files)
```

Ten T.8 reports did not establish whether independent verification occurred. BALROG, BBEH, ERQA, FACTS Leaderboard, Fiction.LiveBench, Furniture Assembly, IFBench, SpireClimb, WebDev Arena and XSTest now show Unverified. Each still earns zero credit. The original [sample](../review/people/sample.json) and [reviewer decisions](../review/people/verdicts.json) stay fixed so later corrections cannot inflate agreement.

## Remaining validation

For the next independent review, hide the auditor's verdict and notes. Draw fresh cases and record uncertainty separately. Evaluate any targeted sample of disputed rules separately from the random sample.

Testing usefulness requires independent outcomes. Freeze the ratings before collecting future results. For benchmarks of the same skill, test whether higher ratings predict better agreement with model performance on separately graded real tasks, using the same models for both benchmarks. Exclude those task results from the ratings and report uncertainty across benchmarks.

Generate the second round from this revision with the command below. The packet contains 40 new checks across 31 current benchmarks. It excludes Adoption and the first round's benchmark/check pairs. It omits the auditor's decisions, notes and selected citations. Send only the packet to an independent reviewer and keep completed responses private.

```sh
uv run python -c 'import json; from benchbench.people import blind_sample; print(json.dumps(blind_sample(), indent=2))'
```

The [blank second round](../review/people/round-two.json) is frozen so adding benchmarks cannot change an assigned review. Run `python -m benchbench.blind_review` for a self-contained offline form. Give the reviewer only the generated HTML. Save returned files in ignored `data/review/`. Check completeness with `python -m benchbench.blind_review data/review/round-two-answers.json`. This verifies structure and source presence only. Check the citations independently before comparing with the audit snapshot at commit eb86a5c. Keep round two separate from round one.
