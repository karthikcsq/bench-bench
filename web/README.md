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

`NoveltyReport` uses the saved comparison in `lib/novelty.ts`. The chart and score table share one model picker. Headroom uses a separate fitted curve. Editorial notes about the tasks belong with the benchmark description in Sources.

For a new benchmark, supply the card and audit through the usual scoring process. Add the task comparison to the vetting record and its editorial question to `lib/questions.ts`. Use `lib/task-design.ts` for a reader-facing edit of the comparison when the research notes use shorthand. Keep citations and original descriptions accessible in the report. Run the static export checks against both the current leaderboard and the sample by setting `LEADERBOARD_PATH` to a nonexistent path for the sample build and checks.

## Release

Run these commands from the repository root with Node 22 and Python 3.11 or later.

```sh
npm ci --prefix web
npm --prefix web run build:release
```

Vercel builds the repository root and serves only `web/out`. The build reads the committed leaderboard, metrics, score CSVs and shortcut reviews from outside `web/`. The release command rejects missing data and local leaderboard overrides. It checks report links, rank spans, evidence and downloads before publishing. No model API key or reviewer credentials are required.

For a manual preview, link the root with `vercel link --project bench-bench` and run `vercel deploy --environment preview`. Verify Ratings, Coverage, a benchmark report and a CSV download on the protected preview. Promote the verified deployment in the Vercel dashboard when ready. For rollback, promote the last known good deployment.

Keep completed reviews under ignored `data/review/`. Enable the local staged-file check once per clone with `git config --local core.hooksPath .githooks`. The public repository contains blank packets and anonymized counts and verdicts.
