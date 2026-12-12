# Bench-Bench web

Static Next.js site. Reads `../results/leaderboard.json` at build time and falls back to `fixtures/sample.json` if it is missing. Each benchmark page also reads `../results/<slug>/metrics.json` for the model plots, links historical second opinions from `../review/shortcut/` and includes its collected CSV from `../research/scores/` when available. Run `uv run benchbench metrics` then `uv run benchbench score` from the repository root to refresh the inputs together.

```sh
npm install
npm run dev     # http://localhost:3000
npm run build   # static site in out/
./node_modules/.bin/tsc --noEmit    # type checks
python3 tests/check-reports.py      # check links, plots, evidence and CSVs after build
```

Reports and Method use `ScoreExplorer`. An axis link like `/b/frontiercode/#novelty` selects the topic. Nested links such as `/b/frontiercode/#check-T.5` and `/method/#rule-T.5` open the relevant evidence. The server supplies the report panels. Interactions and charts stay in the small client components. Short labels are in `lib/checks.ts` and the opening questions are in `lib/questions.ts`. Keep the full audit wording and original descriptions available in the report.
