# Benchmark candidates for Bench-Bench

Researched 2026-12-10. Candidates are benchmarks that labs report or Epoch AI tracks and that Bench-Bench does not yet have a card for (the 14 current cards are excluded). Draft cards for the recommended set are in `research/cards/`.

## How this was checked

Every arXiv ID was confirmed by fetching its abstract page and reading the title. Every repo URL was confirmed with `git ls-remote <url> HEAD`. URLs that failed (for example `openai/browsecomp`, `METR/HCAST`, `openai/gdpval`, `epoch-research/frontiermath`) were dropped. Epoch counts are the number of distinct models the project's own loader (`benchbench.epoch.load().scores(...)`) returns for the source given in the card; every recommended card with an Epoch source was loaded this way and returns scores in [0, 1].

Adoption evidence marked (r) comes from memory of 2025 and early 2026 model cards and launch posts and was not re-fetched in this session. Evidence without the mark was seen in a search result this session. Treat (r) entries as leads to confirm during the usefulness audit.

## December 13 update

Terminal-Bench 4.1 now has its own [audit](../results/terminal-bench-4-1/audit.json). The December 10 exclusions below reflect the evidence at that date. Reopen FrontierSWE v2 after [Anthropic’s results](https://www.anthropic.com/claude-fable-and-mythos-5-2) and CursorBench 4.1 after [Google’s report](https://deepmind.google/models/model-cards/gemini-4-neon/). The [unrated list](../web/components/unrated.tsx) also includes results from [OpenAI](https://openai.com/index/introducing-gpt-6-3-astra/). Prioritize Terminal-Bench-Science 0.1, which all three labs report. Check the exact version and harness before pooling scores.

The expanded [Coverage list](../web/components/unrated.tsx) adds 47 candidates from [Vals AI](https://www.vals.ai/benchmarks), [Artificial Analysis](https://artificialanalysis.ai/methodology/intelligence-benchmarking), [Epoch AI](https://epoch.ai/benchmarks) and OpenAI. These are omissions from our catalog, not necessarily new releases. Each entry links to its evaluation or paper. Model results already listed on Coverage are kept separately. A leaderboard update date does not establish when the benchmark first appeared.

## Ranked candidates

| # | Benchmark | Category / kind | Why it matters | Adoption evidence | Epoch models | Repo | Paper | Access |
|---|---|---|---|---|---|---|---|---|
| 1 | DeepSWE | coding / agentic | Original long-horizon tasks built to resist contamination; quickly became a headline coding number in 2026. | GPT-5.6 launch post cites it; Artificial Analysis reportedly swapped SWE-bench Pro for it in its indices; Epoch review rates v1.1 flawed. | 69 (`deepswe_external.csv`, Pass@1) | datacurve-ai/deep-swe | none (datacurve.ai write-up) | open |
| 2 | Terminal-Bench 2.0 | coding / agentic | Standard agentic terminal benchmark; tasks and tests are fully public. | GPT-5.6 post cites Terminal-Bench 2.1; Claude, Gemini 3, GPT-5.x cards (r). | 59 (`terminalbench_external.csv`) | laude-institute/terminal-bench-2 | 2601.11868 | open |
| 3 | SWE-bench Pro | coding / agentic | The harder successor most labs moved to after SWE-bench Verified saturated. | Claude and GPT-5.x system cards (r); Scale leaderboard. | 0 (listed in metadata, no file) | scaleapi/SWE-bench_Pro-os | 2509.16941 | partial |
| 4 | τ²-bench | agents / agentic | Tool-use customer-service agents with a simulated user who can also act. Natural pair with the existing τ-bench card. | Claude, Gemini 3, GPT-5 cards (r). | 0 | sierra-research/tau2-bench | 2506.07982 | open |
| 5 | BrowseComp | agents / agentic | Main deep-research and browsing number. | GPT-5.6 post (92.2%); Claude and Gemini cards (r). | 0 | openai/simple-evals | 2504.12516 | open (encrypted, canary) |
| 6 | FrontierMath Tiers 1-3 | reasoning / static | Leading hard-math benchmark; a closed-access case for the rubric. | GPT-5 and Gemini 3 launches (r); Epoch runs it directly. | 134 (`frontiermath_tiers_1_3_v2.csv`) | none public | 2411.04872 | closed |
| 7 | METR Time Horizons | agents / agentic | Most cited capability trend metric; used in lab system cards and policy discussion. | METR evaluations in OpenAI and Anthropic system cards (r). | 46 (`metr_time_horizons_external.csv`, average_score) | METR/eval-analysis-public | 2503.14499 | partial |
| 8 | GDPval | agents / agentic | Occupational deliverables judged by experts; the main "economic value" benchmark. | OpenAI GPT-5.x launches (r). | 11 (`gdpval_external.csv`) | none found | 2510.04374 | partial (220 of 1,320 public) |
| 9 | APEX-Agents | agents / agentic | Long-horizon professional work with rubric grading; tests llm_judge items in the rubric. | Gemini and GPT model launches (r); Mercor leaderboard. | 72 (`apex_agents_external.csv`) | Mercor-Intelligence/archipelago | 2601.14242 | partial |
| 10 | SimpleQA Verified | reasoning / static | Standard factuality benchmark after SimpleQA was found noisy. | Gemini 3 model card (r). | 115 (`simpleqa_verified.csv`) | none (Kaggle) | 2509.07968 | open |
| 11 | Aider Polyglot | coding / agentic | Long-running multi-language code editing benchmark with many public scores. | Gemini 2.5, DeepSeek, Qwen cards (r). | 71 (`aider_polyglot_external.csv`) | Aider-AI/polyglot-benchmark | Aider blog post | open |
| 12 | GSO | coding / agentic | Performance optimization; timing-based grading tests rubric items on noise. | Epoch tracks it; fewer lab cards. | 42 (`gso_external.csv`) | gso-bench/gso | 2505.23671 | open |
| 13 | LiveCodeBench | coding / static | Date-windowed competitive programming; the common contamination-aware coding number. | Gemini 3, DeepSeek, Qwen, Kimi cards (r). | 0 | LiveCodeBench/LiveCodeBench | 2403.07974 | open |
| 14 | SciCode | coding / static | Scientist-written research coding; part of the Artificial Analysis index. | Artificial Analysis index (r). | 241 (`scicode_external.csv`) | scicode-bench/SciCode | 2407.13168 | open |
| 15 | Remote Labor Index | agents / agentic | Real freelance projects scored by human acceptance; near-floor scores. | Scale leaderboard; Epoch tracks it. | 21 (`rli_external.csv`) | none found | 2510.26787 | partial (to confirm) |
| 16 | CritPt | reasoning / static | Unpublished physics research problems with private answers. | Epoch tracks it; Anthropic tested a corrected version per Epoch's review. Epoch rates v1 flawed. | 272 rows in `critpt_external.csv` (column Accuracy) | CritPt-Benchmark/CritPt | 2509.26574 | partial |
| 17 | MMMU | reasoning / static | Default multimodal reasoning benchmark in most model cards. Bench-Bench has no multimodal card yet. | GPT-5, Gemini, Claude cards (r). | 0 | MMMU-Benchmark/MMMU | 2311.16502 | partial (test answers hidden) |
| 18 | AIME 2025 via MathArena | reasoning / static | AIME is in nearly every reasoning model card; MathArena is the reproducible harness. | Almost all reasoning model cards (r). Epoch has only OTIS Mock AIME. | 0 (OTIS Mock AIME has 177 in the matrix) | eth-sri/matharena | 2505.23281 | open |
| 19 | LiveBench | reasoning / static | Monthly refreshed mixed benchmark. | Common in open-model cards (r). | 52 (`live_bench_external.csv`, Global average, scale 100) | LiveBench/LiveBench | 2406.19314 | partial (recent questions withheld) |
| 20 | TheAgentCompany | agents / agentic | Simulated software company with checkpoint grading. | Some agent papers; few lab cards. | 13 in matrix | TheAgentCompany/TheAgentCompany | 2412.14161 | open |
| 21 | Vending-Bench 2 | agents / agentic | Long-horizon business simulation. | Gemini 3 and Claude launches (r). | 75 (`vending_bench_2_external.csv`, dollar score, unbounded) | none found | 2502.15840 (v1) | closed |
| 22 | ARC-AGI-1 | reasoning / static | Predecessor to the existing ARC-AGI-2 card; many scores. | ARC Prize leaderboard. | 96 in matrix (`ARC-AGI`) | arcprize/ARC-AGI | 1911.01547 | partial |

Update on 2026-12-12. [FrontierCode 2.0](vetting/frontiercode.yaml) now qualifies through Google DeepMind’s reporting and Artificial Analysis’s independent evaluation.

Others seen and set aside on 2026-12-10: OSWorld 2.0 (9 matrix models; better as a version note on the OSWorld card), FrontierSWE and FrontierCode (Epoch data but little lab adoption yet), CursorBench (closed, vendor-run), SimpleBench and WeirdML (independent leaderboards, no paper), BFCL (no verified arXiv paper found; repo ShishirPatil/gorilla verifies), and WebDev Arena (Elo scores, not bounded accuracy).

## Recommendation

Add these 15 first, in this order: DeepSWE, Terminal-Bench 2.0, SWE-bench Pro, τ²-bench, BrowseComp, FrontierMath Tiers 1-3, METR Time Horizons, GDPval, APEX-Agents, SimpleQA Verified, Aider Polyglot, GSO, LiveCodeBench, SciCode, Remote Labor Index.

The first five are the coding and agent numbers labs put at the top of 2026 launch posts, and four of them have open repos to audit. FrontierMath, GDPval, and Remote Labor Index test how the rubric handles closed or partly closed benchmarks with Epoch data. SWE-bench Pro, τ²-bench, BrowseComp, and LiveCodeBench have no Epoch scores, so their discrimination and novelty metrics will be missing until another score source is added. MMMU and AIME are the next most widely reported, but both need either a multimodal-aware checklist or a score source beyond Epoch.

## Issues to resolve before promoting cards

DeepSWE has no arXiv paper, so `benchbench prepare` may not find a PDF; the card leaves `paper_url` out. Aider Polyglot uses its blog post as `paper_url`, which `prepare` may not handle. METR's headline metric is minutes, not a fraction, so the card uses `average_score`; decide whether that is the right column. GDPval's win rate against experts is about 0.5 at parity, so `score_ceiling: 1.0` may need changing. Epoch's APEX-Agents standard errors are in percentage points while scores are fractions, and DeepSWE reports a CI half-width, so neither card sets `stderr_column`. Terminal-Bench scores in Epoch mix agent harnesses and the loader keeps each model's best row. Version drift also matters: Terminal-Bench 2.1 and DeepSWE v1.1 are what 2026 model cards report.
