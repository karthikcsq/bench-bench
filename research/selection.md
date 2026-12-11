# Selection rules

A benchmark is rated when it meets all three rules below. The per-benchmark decisions are in `vetting/` and dropped candidates in `dropped/`.

**Standing.** At least one of: (a) a frontier lab reports it in a model card or release post, (b) an independent evaluator such as Epoch AI or Artificial Analysis tracks it, (c) it was published at a major peer-reviewed venue and others use it, (d) an established organization built it and it has real uptake.

**Distinctness.** It measures something no benchmark already on the list measures, or measures it in a way that changes what a score means (for example newly written tasks where the earlier benchmark reused public items).

**Enough public material.** The paper, repository and site settle most checks. After the audit, a benchmark with more than 40% of its applicable checks left not shown is flagged as rated mostly on missing evidence and is not listed until more material exists. `benchbench instrument` reports the share for every benchmark (`results/instrument.json`, `material`); in December 2026 the highest was 10% (Furniture Assembly) and the median 2%, so no benchmark is flagged.
