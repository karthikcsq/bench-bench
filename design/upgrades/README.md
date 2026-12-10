# Bench-Bench design upgrades

## Linked ratings chart and table

[Mockup](1-linked-ratings.png)

A compact header leaves room for the column chart and score table in one panel. Hovering over a bar or focusing it also highlights the matching row, so readers can find its eight axis scores quickly.

- In `web/app/page.tsx`, put `ScoreExplorer` and `LeaderboardTable` in one client wrapper. Use `border-line` between the toolbar, chart, and table. Show the benchmark count and update date below the title.
- Keep a 0 to 100 chart with level labels. Use short chart labels where needed and full names in the table and accessible labels. The mockup shows six table rows. Render all 14 and allow horizontal scrolling on narrow screens.
- Share the active metric and highlighted benchmark slug. A metric tab sets the chart metric and the table's initial sort to that metric, descending. Table headers can still change its sort. Match the bar and row on pointer hover and keyboard focus. Both keep their detail links.
- Use `band()` on the raw score for bar colors and round the printed value. SWE-bench Verified displays 40 and falls just below the Mixed cutoff. Show the more precise score in its tooltip.

## Audit findings beside the scores

[Mockup](2-audit-evidence.png)

The detail page puts the axis scores beside the findings for the selected axis. On τ-bench, readers can see Grading's 17 and open the cited grader code without scrolling past the other axes.

- In `web/app/b/[slug]/page.tsx`, keep the name, paper and code links, and overall rating in `PageHeader`. Render the axis list and findings in a client component with a roughly 2:3 desktop grid. Stack the panels on small screens.
- Make each axis row a button with a visible selected state. Start on Grading and show Failed checks by default. Add an All checks toggle for the selected axis. Show three findings first and compute the count on the Show more button from the filtered list.
- Use `explainAxis()` for the score summary and `band()` for the meters. Show No data for missing scores and an empty track with a numeric label for zero. For axes without a checklist, show the metric explanation in the findings panel.
- Reuse `evidenceHref()` to link citations to the audited commit. Keep all citations with their finding, including the extra references omitted from the mockup. Keep the collapsible score breakdown below both panels.

## Side-by-side benchmark comparison

[Mockup](3-compare-benchmarks.png)

A Compare page puts two benchmarks on the same scale. GPQA Diamond and MMLU-Pro both display 44 overall, while their Reproducible scores are 90 and 50.

- Add `/compare/` to the top nav. Load the leaderboard in `web/app/compare/page.tsx` and pass it to a client component. Use labeled selectors for the two benchmarks, default to the pair in the mockup, and keep the selected slugs in `left` and `right` query parameters so the view is shareable on the static site.
- Use one ruled table with a row header for each axis, equal benchmark columns, and an overall row above the axes. Use the same left-to-right 0 to 100 scale and score colors in both columns, with tabular numerals. On small screens, keep the axis labels visible while the benchmark columns scroll horizontally.
- Mark a real zero at the baseline and show its number. Use plain No data text for null scores, as with MMLU-Pro's Headroom and Novelty. Put a link to each benchmark's audit below its column.
