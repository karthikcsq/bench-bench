# December 18 shortlist review

The [initial screen](2026-12-18.md) retained nine candidates. Each linked audit records the individual checks. The [selection rules](../selection.md) require a distinct task set and enough evidence to score it. Ratings here are preliminary single-auditor results. A published example can establish how a grader works without establishing that it works on every private task.

| Benchmark | Decision | Report or source | Scope |
|---|---|---|---|
| AutomationBench | Rated | [automationbench](../../results/automationbench/audit.json) | Zapier 1.5.3 private reliability. Every trial must pass. Excludes the 30 easier public examples. |
| Agents’ Last Exam v1.1 | Rated | [agents-last-exam](../../results/agents-last-exam/audit.json) | Snorkel’s strict pass rate on 122 tasks. Excludes footnoted runs. Harnesses differ. |
| Chartography | Rated | [chartography](../../results/chartography/audit.json) | No tools, using the launch paper and Anthropic’s comparison. Current download includes two examples. |
| LVBench | Rated | [lvbench](../../results/lvbench/audit.json) | Overall accuracy. Frame counts vary. The scorer drops omitted question IDs. |
| FrontierSWE v2 | Rated | [frontierswe](../../results/frontierswe/audit.json) | Epoch Proximus mean over five runs. The 34 tasks use separate verifier images. |
| AA-Briefcase v1.1 | Rated | [aa-briefcase](../../results/aa-briefcase/audit.json) | Combined Elo with nonzero published intervals. Rubric percentages stay separate. |
| GDP.pdf | Rated | [gdp-pdf](../../results/gdp-pdf/audit.json) | Artificial Analysis v1.1 All-pass. Only the three summary results, so headroom uses the best observed score. |
| HLE-Diamond | Subset | [HLE decision](https://www.lastexam.ai/blog/hle-diamond) | The authors selected and refined 1,000 questions from the HLE collection. Keep the original [HLE card](../../benchmarks/hle.yaml). Do not pool scores on the subset with scores on the full test. |
| CursorBench 4.1 | Hold | [CursorBench review](cursorbench-4-1.md) | The published results do not establish how the current grader awards points. |

For LVBench we counted all 1,549 letters in the [answer metadata](https://huggingface.co/datasets/THUDM/LVBench). Always choosing D scores 412. Selecting the longest option by trimmed character count, taking the first on ties, scores 447. These are checks of answer keys. The published extraction fallback was not run.
