# Selection rules

A benchmark is rated when it meets all three rules below. The per-benchmark decisions are in `vetting/` and dropped candidates in `dropped/`.

**Standing.** At least one of: (a) a frontier lab reports it in a model card or release post, (b) an independent evaluator such as Epoch AI or Artificial Analysis tracks it, (c) it was published at a major peer-reviewed venue and others use it, (d) an established organization built it and it has real uptake.

**Distinctness.** It measures something no benchmark already on the list measures, or measures it in a way that changes what a score means (for example newly written tasks where the earlier benchmark reused public items).

**Enough public material.** The paper, repository and site settle most checks. After the audit, a benchmark with more than 40% of its applicable checks left not shown is flagged as rated mostly on missing evidence and is not listed until more material exists. `benchbench instrument` reports the share for every benchmark (`results/instrument.json`, `material`); on December 12, 2026 the highest was 19% (FrontierCode 2.0, 13 of 68 applicable checks) and the median was 4.8%. No benchmark crossed the threshold.

**Solvability of each audit.** Every benchmark was checked for enough public material to settle its checks (the screen above), and the auditor's prompt was checked to contain no verdicts: it holds only the benchmark's repository, paper and the check texts (`benchbench/audit_cc.py`, `PROMPT`), so no answer leaks into the task.

**Checks every benchmark passes or fails.** After the first audits, checks that nearly every benchmark passed or failed were inspected. Those that could not separate benchmarks were kept as tracked but unscored, and those whose wording caused it were rewritten (`benchbench/checkcheck.py`, `review/reworded*.json`).
