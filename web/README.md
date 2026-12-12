# Bench-Bench web

Static Next.js site. Reads `../results/leaderboard.json` at build time and falls back to `fixtures/sample.json` if it is missing. Each benchmark page also reads `../results/<slug>/metrics.json` for the model plots, links historical second opinions from `../review/shortcut/` and includes its collected CSV from `../research/scores/` when available. Run `uv run benchbench metrics` then `uv run benchbench score` from the repository root to refresh the inputs together.

```sh
npm install
npm run dev     # http://localhost:3000
npm run build   # static site in out/
./node_modules/.bin/tsc --noEmit    # type checks
python3 tests/check-reports.py      # check links, plots, evidence and CSVs after build
```

## Benchmark reports

The server renders every report from the same data. `lib/data.ts` sets the measure order for the tables, reports and Method. Each row in `app/b/[slug]/page.tsx` opens one report. `ReportLinks` opens its parent sections when someone follows a link like `/b/frontiercode/#check-T.5`. Method uses `ScoreExplorer` to switch topics.

`AuditPanel` groups audit notes by verdict and shows the cited evidence. `ShortcutPanel` shows documented failures first. The current verdict comes from the scorecard. Historical second opinions are labeled separately. Short check names live in `lib/checks.ts`.

`NoveltyReport` shows the task change from the vetting record, the comparison used for scoring and the reason for the deduction or default score. `lib/novelty.ts` selects the explanation from the saved metrics. A model example requires the complete set of paired results. Its expected scores come from the pair’s fitted log odds. The count of models above or below both estimates describes the examples and never enters the rating. Headroom uses a separate fitted curve.

For a new benchmark, supply the card and audit through the usual scoring process. Add the task comparison to the vetting record and its editorial question to `lib/questions.ts`. Use `lib/task-design.ts` for a reader-facing edit of the comparison when the research notes use shorthand. Keep citations and original descriptions accessible in the report. Run the static export checks against both the current leaderboard and the sample by setting `LEADERBOARD_PATH` to a nonexistent path for the sample build and checks.
