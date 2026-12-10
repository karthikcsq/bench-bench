# Changelog

Versions change when the checklist, scoring or audit process changes in a way that can move scores.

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
