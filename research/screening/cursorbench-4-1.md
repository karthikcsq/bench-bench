# CursorBench 4.1

[Cursor’s leaderboard](https://cursor.com/cursorbench) identifies the November 18 edit to instruction-following tasks and the longer time budget. [Google’s model card](https://deepmind.google/models/model-cards/gemini-4-neon/) confirms the 65.4% Gemini 4 Neon result. This establishes the release and adoption. It does not identify the scored denominator or how editing and instruction following combine.

[Cursor’s earlier study](https://cursor.com/blog/cursorbench) describes pairing user requests with committed code, measuring ambiguous multi-file work and comparing results against live usage. Its experiment predates the 4.1 changes. We cannot use that study to certify the revised grading rules.

The following general checks remain unresolved even before selecting grader-specific checks.

| Area | Checks | Evidence needed for 4.1 |
| --- | --- | --- |
| Environment | T.1 T.2 T.3 T.4 T.5 T.6 | Pinned environment, tool access, retry policy, clean state and separation from the reference patch |
| Task review | T.7 T.8 T.9 T.10 T.12 | Independent review, reference runs, pilot exceptions and answer leakage checks |
| Grading | O.x.1 O.x.2 O.x.3 O.x.4 O.x.5 O.x.6 O.x.8 | Scoring procedure, trivial controls, failure handling, grader agreement and exploit review |
| Interpretation | C.8 R.17 R.21 | Aggregation, shared repositories and partial credit |
| Exposure | K.1 K.2 K.4 K.5 K.7 | What is held out, prior exposure and the extent of task reuse |
| External validation | U.3 U.4 U.7 U.8 U.9 | Version-specific downstream validation, use in decisions, citations, second lab and independent inspection |

Reopen when the 4.1 scoring specification or task-level validation is available. Keep the published model results separate from earlier versions in the meantime.
