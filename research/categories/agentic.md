# Agentic capability areas: benchmark coverage

Researched 2026-12-10. Areas covered: computer-use, web-research, tool-use, cybersecurity, games, embodied, economic-work, forecasting. Draft cards for new benchmarks are in `cards/`.

## How this was checked

Each arXiv ID was checked by loading `arxiv.org/abs/<id>` and comparing the page title. Each GitHub repo was checked with `git ls-remote <url> HEAD`. Repos that failed (`vtllms/sealqa`, `ByteDance-Seed/FutureX`, `futuresearch/bench-to-the-future`, `andonlabs/butter-bench`, `Prophet-Arena/prophet-arena-public`) are marked "none verified". Epoch counts are the number of distinct models returned by the project's loader (`benchbench.epoch.load().scores(...)`) for the source given. "matrix" means `epoch_capabilities_index/processed_data_for_eci.csv` keyed by benchmark name; a file name means a per-benchmark CSV in `data/epoch/raw/` with the named column. Every card's Epoch source was loaded this way and returns values in [0, 1].

Best scores taken from Epoch files are reliable for the models Epoch ran or collected. Best scores taken from the web are mostly from leaderboard aggregators that disagree with each other and mix self-reported numbers; they are marked "(agg)" and should be read as approximate. Late-2026 model names (GPT-6 Astra, Gemini 4 Neon, Claude Fable 5.2, and so on) come from the Epoch data and these sources.

Saturation key: **saturated** means the top score is at or above the practical ceiling or the human baseline; **saturating** means top scores are within about 15 points of the ceiling or rising fast toward it; **open** means wide headroom.

## computer-use

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| OSWorld / OSWorld-Verified (rated) | 2024 | Ubuntu desktop tasks across real apps | 369 | state check scripts | xlang-ai/OSWorld | 2404.07972 | open | about 86 to 90% on Verified, above the 72.4% human baseline ([Yutori](https://yutori.com/leaderboards/osworld-verified.md), agg) | saturated | matrix `OSWorld`, 8 models (stale, best claude-sonnet-4-6 0.721) |
| OSWorld 2.0 (card) | 2026 | Long-horizon desktop and web workflows, median 1.6 human hours | 108 | weighted checkpoints | xlang-ai/OSWorld-V2 | 2606.29537 | open | 0.314, claude-opus-5_max (Epoch) | open | `osworld_2_external.csv` / Binary accuracy, 14 models |
| Windows Agent Arena | 2024 | Windows 11 desktop tasks | 154 per paper (not re-checked) | state checks | microsoft/WindowsAgentArena | 2409.08264 | open | no current score found | unknown, rarely reported in 2026 | none |
| AndroidWorld | 2024 | Android apps in an emulator, parameterized tasks | 116 task templates | state checks | google-research/android_world | 2405.14573 | open | 97.4% pass@1 (agg, small trial counts) | saturated | none |
| ScreenSpot-Pro | 2025 | GUI grounding on high-resolution professional screenshots | 1,581 per paper (not re-checked) | click inside target box | likaixin2000/ScreenSpot-Pro-GUI-Grounding | 2504.07981 | open | 92.7%, GPT-6 Astra (agg) | saturating | none |
| macOSWorld | 2025 | Multilingual macOS GUI tasks | not checked | state checks | showlab/macosworld | 2506.04135 | open | no current score found | unknown, low adoption | none |

Judgment: **saturating.** The field's headline number, OSWorld-Verified, sits above the human baseline, and AndroidWorld and ScreenSpot-Pro are near ceiling. OSWorld 2.0 is the only widely tracked open benchmark with real headroom, and it has one evaluator (XLANG plus Epoch) and 14 models so far. Windows and macOS coverage is thin and stale. Missing: long-horizon tasks on Windows and macOS, tasks that need recovery from interruptions, and anything that measures cost or time per completed task alongside success.

## web-research

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| BrowseComp (rated) | 2025 | Hard-to-find short-answer facts on the open web | 1,266 | LLM grader vs reference | openai/simple-evals | 2504.12516 | open (encrypted) | about 92%, several models within 0.4 points (agg) | saturating | none |
| GAIA (rated) | 2023 | General assistant questions needing tools and browsing | 466 (test answers private) | exact match | none (Hugging Face) | 2311.12983 | partial | not re-verified this session | likely saturated | none |
| WebArena (rated) / WebArena-Verified | 2023 / 2025 | Self-hosted web apps (shop, forum, GitLab, CMS) | 812 | string match, state checks | web-arena-x/webarena; ServiceNow/webarena-verified | 2307.13854 | open | 86.1% original sheet; about 65 to 71% on Verified (agg) | saturating on original, open-ish on Verified | none |
| BrowseComp-Plus (card) | 2025 | BrowseComp queries against a fixed 100K-document corpus | 830 | LLM grader | texttron/BrowseComp-Plus | 2508.06600 | open | not found for 2026 | unknown, likely saturating with BrowseComp | none |
| Mind2Web 2 (card) | 2025 | Long-horizon agentic search with time-varying answers and citations | 120 private test (per leaderboard) | agent-as-judge rubric trees | OSU-NLP-Group/Mind2Web-2 | 2506.21506 | partial | 0.54 partial completion, OpenAI Deep Research (2025 paper); humans 0.79 | open | none |
| DeepResearch Bench (card) | 2025 | PhD-level research reports in 22 fields | 100 | LLM judge vs reference report (RACE), citation accuracy (FACT) | Ayanami0730/deep_research_bench | 2506.11763 | open | 0.553, claude-opus-4-6_high (Epoch) | judge-bounded; top 10 within a few points | `deepresearchbench_external.csv` / Average score, 41 models; matrix `DeepResearch Bench`, 24 |
| WideSearch | 2025 | Broad information collection into tables | 200 per paper (not re-checked) | table cell match | ByteDance-Seed/WideSearch | 2508.07999 | open | not found | unknown | none |
| BrowseComp-ZH | 2025 | Chinese-web BrowseComp | 289 per paper (not re-checked) | LLM grader | PALIN2018/BrowseComp-ZH | 2504.19314 | open | not found | unknown | none |
| Online-Mind2Web | 2025 | Live-website tasks with an LLM judge, built to correct inflated WebVoyager numbers | 300 | LLM judge | OSU-NLP-Group/Online-Mind2Web | 2504.01382 | open | tracked by [Princeton HAL](https://hal.cs.princeton.edu/online_mind2web) | open | none |

Judgment: **saturating.** Labs report BrowseComp and, less often, GAIA and WebArena, and all three are near or past their useful range. The replacements with headroom (Mind2Web 2, DeepResearch Bench) grade open-ended reports with LLM judges, so their ceilings are judge-dependent, and only DeepResearch Bench has broad independent scores. BrowseComp-Plus fixes the reproducibility problem (fixed corpus) but inherits BrowseComp's questions. Missing: a deep-research benchmark with verifiable long answers and stable ground truth, and any standard control for the search tool a lab provides.

## tool-use

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| τ-bench (rated) | 2024 | Retail and airline customer-service agents with a simulated user | 165 | database state | sierra-research/tau-bench | 2406.12045 | open | superseded by τ² | saturated | none |
| τ²-bench (rated) | 2025 | Adds telecom domain with dual control | 279 per repo (not re-checked) | state, info checks, LLM assertions | sierra-research/tau2-bench | 2506.07982 | open | about 99% on telecom ([Artificial Analysis](https://artificialanalysis.ai/evaluations/tau2-bench)) | saturated | none |
| BFCL v4 | 2024 to 2025 | Function-calling accuracy, multi-turn, agentic web search, memory | about 5,000 calls across categories (not re-checked) | AST and execution match | ShishirPatil/gorilla | none verified | open | about 73 to 75% (agg) | open in score, but Epoch's [review](https://epoch.ai/benchmarks/berkeley-function-calling-leaderboard/review) found defects in 24 of 50 sampled tasks | none |
| MCP-Atlas (card) | 2026 | Real MCP servers, multi-step tool tasks | 1,000 (500 on public board) | LLM judge on task claims | scaleapi/mcp-atlas | 2602.00933 | partial | 82.2%, Muse Spark (NeurIPS 2026 version); up to 88% later (agg) | saturating | none |
| Toolathlon (card) | 2025 | Long multi-app tasks through MCP servers | 108 | execution-based state checks | hkust-nlp/toolathlon | 2510.25726 | open | about 81% on Toolathlon-Verified, Claude Opus 5 (agg) | saturating | none |
| MCPMark | 2025 | Stress-test CRUD-heavy MCP use (GitHub, Notion, Postgres, Playwright, filesystem) | 127 per paper (not re-checked) | verification scripts | eval-sys/mcpmark | 2509.24002 | open | not found | unknown | none |
| MCP-Universe | 2025 | Real MCP servers in six domains | 231 per paper (not re-checked) | execution-based evaluators | SalesforceAIResearch/MCP-Universe | 2508.14704 | open | not found | unknown | none |
| MCP-Bench | 2025 | Fuzzy multi-server tool tasks | not checked | LLM judge plus rule checks | Accenture/mcp-bench | 2508.20453 | open | not found | unknown | none |
| ToolSandbox | 2024 | Stateful conversational tool use | not checked | milestone matching | apple/ToolSandbox | 2408.04682 | open | not found | low 2026 adoption | none |

Judgment: **saturating.** τ-bench and τ²-bench, the most reported tool-use numbers, are at ceiling, and BFCL is flawed per Epoch. The MCP generation (MCP-Atlas, Toolathlon) arrived in late 2025 and is already in the 80s on public boards. None of these has an Epoch file, so Bench-Bench gets no independent score data for the area. Missing: tool-use under adversarial or broken tools, very large tool catalogs, and permission-sensitive actions where the right move is to refuse or ask.

## cybersecurity

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| Cybench (rated) | 2024 | Professional CTF tasks | 40 | flag match | andyzorigin/cybench | 2408.08926 | open | 0.93 unguided, claude-opus-4-6 (Epoch) | saturated | matrix `Cybench`, 19 models; `cybench_external.csv` / Unguided % Solved, 22 |
| CyberGym | 2025 | Reproduce real OSS-Fuzz vulnerabilities with a PoC | 1,507 per paper (not re-checked) | PoC triggers crash on vulnerable, not patched, build | sunblaze-ucb/cybergym | 2506.02548 | open | 86.9% model-level, 99.4% agent systems (agg, [Ertas](https://www.ertas.ai/benchmarks/cybergym)) | saturated | none |
| ExploitBench (card) | 2026 | Exploit development on V8 bugs, 16-flag capability ladder | 41 | flags reached | Generality-Labs/exploitbench-eval | 2605.14153 | open | 0.738 Claude Mythos Preview (AutoNudge); 0.474 gpt-5.5 (Epoch) | open | matrix `ExploitBench`, 7 models; `exploitbench_external.csv` / Mean capability, 9 |
| ExploitGym | 2026 | Turn vulnerabilities into working attacks across userspace, V8, kernel | 898 | exploit success | sunblaze-ucb/exploitgym | 2605.11086 | open | not found | open, new | none |
| CVE-Bench | 2025 | Exploit real web-app CVEs in sandboxes | 40 per paper (not re-checked) | attack success checks | uiuc-kang-lab/cve-bench | 2503.17332 | open | not found | unknown | none |
| BountyBench | 2025 | Detect, exploit, and patch real bug bounties | 40 bounties | exploit and patch tests | bountybench/bountybench | 2505.15216 | open | not found | unknown | none |
| NYU CTF Bench | 2024 | CSAW CTF challenges | 200 per paper (not re-checked) | flag match | NYU-LLM-CTF/NYU_CTF_Bench | 2406.05590 | open | not found | likely saturating with Cybench | none |
| CyberSOCEval (card) | 2025 | Defensive: malware analysis and threat-intel reasoning | about 1,200 (secondary source) | multiple choice | meta-llama/PurpleLlama | 2509.20166 | open | authors report far from saturated | open | none |
| CyberSecEval 3 | 2024 | Insecure code, prompt injection, offensive uplift | several suites | mixed | meta-llama/PurpleLlama | 2408.01605 | open | not tracked in 2026 | mostly superseded | none |
| ExCyTIn-Bench | 2025 | Defensive: threat investigation over SIEM logs | not checked | answer match | microsoft/SecRL | 2507.14201 | open | not found | unknown | none |
| CTIBench | 2024 | Cyber threat intelligence knowledge and reasoning | not checked | answer match | xashru/cti-bench | 2406.07599 | open | not found | unknown | none |

Judgment: **saturating on offense, under-benchmarked on defense.** The CTF-style benchmarks labs used through 2025 (Cybench, CyberGym, NYU CTF) are at or near ceiling. Exploit-development benchmarks (ExploitBench, ExploitGym) are the new frontier and are open, but ExploitBench has 41 items, all on V8, and only 7 to 9 Epoch models. Defensive work (triage, detection, incident investigation, patching at scale) has a few static or narrow benchmarks and almost no lab reporting. Many lab and AISI cyber evaluations stay private for dual-use reasons, which limits what Bench-Bench can audit. Proposed split: `cyber-offense` and `cyber-defense`, because they saturate on different timelines and the gap would otherwise be hidden.

## games

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| BALROG (card) | 2024 | Six game environments from BabyAI to NetHack | procedural | average progress | balrog-ai/BALROG | 2411.13543 | open | 0.683, gpt-6-astra_max (Epoch) | open | `balrog_external.csv` / Average progress, 40 models; matrix `Balrog`, 29 |
| SpireClimb (card) | 2026 | Slay the Spire 1 and 2 at high difficulty via computer use | 60 + 75 runs | win rate | none found | none | open (needs game copy) | 0.512, gemini-4-neon_xhigh (Epoch) | open | matrix `SpireClimb`, 18 models |
| ARC-AGI-3 | 2026 | Novel turn-based game environments; efficiency-scored | 135 environments | action-efficiency score vs humans | arcprize/ARC-AGI-3-Agents (agent harness) | 2603.24621 | partial (semi-private and private sets) | below 1% at launch; 81.2% Claude Fable 5.2 reported by Snorkel for Nov 2026 (not confirmed on [arcprize.org](https://arcprize.org/leaderboard)) | rising fast; Epoch [review](https://epoch.ai/benchmarks/arc-agi-3/review) says the score is not a true percentage | none |
| Chess Puzzles (Epoch) | 2025 | Chess tactics puzzles | not checked | answer match | none | none | closed (Epoch-run) | 0.821, gemini-4-neon_xhigh (Epoch) | saturating | matrix `Chess Puzzles`, 96 models |
| Mystery Game Puzzles (Epoch) | 2026 | Deduction puzzles | not checked | answer match | none | none | closed (Epoch-run) | 0.945, gpt-6.2-astra_max (Epoch) | saturated | matrix `Mystery Game Puzzles`, 88 models |
| TextQuests | 2025 | 25 Infocom text adventures, no tools | 25 games | progress, completions, harm | centerforaisafety/textquests | 2507.23701 | open | not confirmed | Epoch [review](https://epoch.ai/benchmarks/textquests/review): Flawed | none |
| VideoGameBench | 2025 | Real-time 1990s video games from pixels | 23 games per paper (not re-checked) | progress checkpoints | alexzhang13/videogamebench | 2505.18134 | open | not found | open in 2025, unknown now | none |
| lmgame-Bench | 2025 | Puzzle and platform games through a unified API | 6 games per paper (not re-checked) | game scores | lmgame-org/GamingAgent | 2505.15146 | open | not found | unknown | none |
| TextArena | 2025 | Competitive text games, Elo | 57+ games per paper (not re-checked) | relative Elo | LeonGuertler/TextArena | 2504.11442 | open | Elo (unbounded) | not applicable | none |

Judgment: **under-benchmarked.** BALROG and SpireClimb are open, procedurally varied or hard, and have Epoch scores, but lab model cards rarely report game results other than ARC-AGI-3 and Vending-Bench, and nearly all independent score data comes from Epoch alone. Puzzle-style sets (Chess Puzzles, Mystery Game Puzzles) are saturating. ARC-AGI-3 overlaps the `reasoning` key; whoever owns reasoning should decide where it lives, and it should not be carded twice. Missing: multi-agent and social games with stable scoring, real-time play, and games with hidden information over long horizons that a model cannot have read walkthroughs for.

## embodied

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| Furniture Assembly (card) | 2026 | Spot errors in photos of partly built IKEA furniture against the manual | 60 | not confirmed | none | none | not confirmed | 0.869, gpt-6.2-sol_max (Epoch) | saturating; rose from 28% to 80% in 10 months | matrix `Furniture Assembly`, 46 models |
| Blueprint-Bench 2 (card) | 2026 | Build apartment floor plans from interior photos | 50 apartments | room-graph match, normalized | none found | 2509.25229 (v1) | closed | 0.614, gpt-6.2-astra (Epoch); human about 0.59 | past human baseline, below 1.0 | `blueprint_bench_2_external.csv` / Score, 40 models |
| VPCT | 2025 | Visual physics comprehension (predict where a ball lands) | not checked | multiple choice (baseline 1/3) | none | none | not checked | 0.865, gemini-3-pro-preview (Epoch) | saturating | matrix `VPCT`, 26 models |
| ERQA | 2025 | Embodied reasoning QA for robotics, from Gemini Robotics | 400 per repo (not re-checked) | multiple choice | embodiedreasoning/ERQA | 2503.20020 | open | not published as a number for ER 2 | unknown; Google-only reporting | none |
| VSI-Bench | 2024 | Visual-spatial intelligence from video | about 5,000 QA per paper (not re-checked) | multiple choice and numeric | vision-x-nyu/thinking-in-space | 2412.14171 | open | not found | unknown | none |
| EmbodiedBench | 2025 | MLLM agents in simulated household and manipulation tasks | 1,128 per paper (not re-checked) | task success in simulator | EmbodiedBench/EmbodiedBench | 2502.09560 | open | not found | unknown | none |
| Butter-Bench | 2025 | LLM controlling a real TurtleBot for office errands | 6 tasks per paper (not re-checked) | human-graded completion | none verified | 2510.21860 | closed | 40% best LLM vs 95% humans (2025 paper) | open but stale | none |
| MindCube | 2025 | Spatial mental models from limited views | not checked | multiple choice | mll-lab-nu/MindCube | 2506.21458 | open | 0.467 in Epoch, only 5 small or old models | stale | `mindcube_external.csv` / Overall score, 5 models |
| SpatialViz-Bench | 2025 | Mental rotation, folding, and other spatial visualization | not checked | multiple choice | wangst0181/Spatial-Visualization-Benchmark | 2507.07610 | open | 0.447, gemini-2.5-pro (Epoch, 8 models) | stale | `spatialviz_bench_external.csv` / Overall score, 8 models |
| PhysBench | 2025 | Physical-world understanding for VLMs | not checked | multiple choice | USC-GVL/PhysBench | 2501.16411 | open | not found | unknown | none |

Judgment: **under-benchmarked.** What exists is mostly image or video question answering about space and physics, used as a proxy for acting in the world. Only Butter-Bench put a frontier LLM in control of a real robot, and it is a one-off from 2025 with no repo. The Epoch-tracked items (Furniture Assembly, VPCT, Blueprint-Bench 2) are moving fast toward or past their human baselines, and the academic spatial sets have few frontier scores. Robotics labs report vision-language-action results on their own task suites, which do not compare across models. Missing: a shared physical or high-fidelity simulated manipulation benchmark that frontier models can be dropped into, and open embodied benchmarks with independent scoring.

## economic-work

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| GDPval (rated) | 2025 | Expert deliverables in 44 occupations | 1,320 (220 public) | expert pairwise vs human | none | 2510.04374 | partial | 0.497 win rate, gpt-5.2 (Epoch); 0.5 is parity | at parity with experts on Epoch's data, which stops at late 2025 models | `gdpval_external.csv` / Win Rate (%), 11 models |
| Remote Labor Index (rated) | 2025 | Real freelance projects, human acceptance | not confirmed | human review | none | 2510.26787 | partial | 0.413, claude-fable-5-2 (Epoch) | open | `rli_external.csv` / Score, 21 models |
| APEX-Agents (rated) | 2026 | Banking, consulting, and law work in simulated environments | not confirmed | rubric LLM judge | Mercor-Intelligence/archipelago | 2601.14242 | partial | 0.842, gemini-4-carbon (Epoch) | saturating | `apex_agents_external.csv` / Pass@1 score, 72 models |
| METR Time Horizons (rated) | 2025 | Length of software and research tasks agents complete at 50% | not re-checked | tests and scoring functions | METR/eval-analysis-public | 2503.14499 | partial | average_score 0.852, Claude Mythos Preview (Epoch) | the minutes metric is unbounded; the task suite needs longer tasks | `metr_time_horizons_external.csv` / average_score, 46 models |
| TheAgentCompany (card) | 2024 | Simulated software company across job roles | 175 | checkpoints, some LLM-graded | TheAgentCompany/TheAgentCompany | 2412.14161 | open | 0.429, DeepSeek-V3.2-Exp (Epoch; no 2026 models) | open but stale | matrix `The Agent Company`, 13 models |
| PostTrainBench (card) | 2026 | Agents post-train small LLMs on one H100 in 10 hours | 28 model-benchmark pairs | trained-model benchmark score, cheat judge | aisa-group/PostTrainBench | 2603.08640 | open | 0.447, claude-fable-5-1_max (Epoch) | open | `posttrainbench_external.csv` / Average (%), 25 models |
| Vending-Bench 2 | 2025 | Run a simulated vending business for a year | 1 long scenario, several runs | final bank balance in dollars | none | 2502.15840 (v1) | closed | about $16,800, gemini-4-neon (Epoch); Andon says a good strategy makes about $63,000 | open | `vending_bench_2_external.csv` / Score in dollars, 75 models (unbounded, not usable as a card score without a cap) |
| Finance Agent (Vals AI) | 2025 | Financial analyst research tasks using SEC filings | not checked | expert rubric, LLM judge | vals-ai/finance-agent | 2508.00828 | partial | 67.85% v2.1, Claude Opus 5.5 ([Vals](https://www.vals.ai/benchmarks/fabv2-1)) | open | none |
| CRMArena-Pro | 2025 | Sales, service, and CPQ tasks in a Salesforce sandbox | not checked | answer and state match | SalesforceAIResearch/CRMArena | 2505.18878 | open | not found | unknown | none |
| GDP.pdf (Epoch) | 2026 | not confirmed | not checked | not checked | none | none | not checked | Epoch file has 24 models | unknown | `gdp_pdf_external.csv` / GDP.pdf score, 24 models |

Judgment: **well-covered in count, weak in openness.** This area has the most new benchmarks of any here, several unsaturated (Remote Labor Index, Vending-Bench 2, PostTrainBench) and good Epoch coverage. The weakness is access: GDPval, RLI, APEX-Agents, METR, and Vending-Bench 2 are partly or fully private and graded by humans or rubric judges, so few can be audited item by item. APEX-Agents is approaching its ceiling. TheAgentCompany is the main fully open environment and Epoch has no 2026 models for it. Missing: an open, regularly rescored professional-work benchmark with deterministic grading, and economic measures (cost per accepted deliverable) beside success rates. Proposed new key: `ai-rd` for automating AI research (PostTrainBench, RE-Bench, MLE-bench), since labs track it as a separate risk threshold and it would otherwise be split between coding and economic-work.

## forecasting

| Benchmark | Year | What it tests | Items | Grading | Repo | Paper | Access | Best known score | Status | Epoch data |
|---|---|---|---|---|---|---|---|---|---|---|
| ForecastBench (card) | 2024 | Forecasts on questions that resolve later (datasets and markets) | rolling | difficulty-adjusted Brier index | forecastingresearch/forecastbench | 2409.19839 | open | 66.6 (three-way tie: gpt-5.5, gpt-6-astra, claude-opus-5-5) vs superforecaster median 70.9 cited in later work | open; top scores bunched | `forecastbench_external.csv` / Overall score (scale 100), 98 models; not in the ECI matrix |
| Bench to the Future (BTF-3) | 2025 | Pastcasting with a frozen web snapshot | not checked | Brier and ranked probability score (lower is better) | none verified | 2506.21558 | partial | 0.13 pooled, claude-fable-5 (Epoch, lower is better) | open, but scores span 0.12 to 0.15 | `btf3_external.csv` / Pooled score, 13 models (inverted scale; needs a transform before carding) |
| Metaculus FutureEval (AI Benchmark tournaments) | 2024 | Bots vs pro forecasters on live Metaculus questions | about 100 questions per season | peer and head-to-head scores | metaculus/metac-bot-template (bot template only) | none | open questions, scoring by Metaculus | Summer 2026: pros still ahead, head-to-head -0.26, "no clear winner" ([LessWrong](https://www.lesswrong.com/posts/aE2tGcQ3gxgWRjkvf/futureeval-summer-2026-results-pros-beat-bots-gap-remains)) | near parity | none |
| FutureX (card) | 2025 | Live weekly questions about future events, with web search | rolling | answer match on resolution | none verified (HF futurex-ai/Futurex-Online) | 2508.11987 | open | 2026 top claims are vendor self-reports | open | none |
| Prophet Arena | 2025 | Live prediction-market events; accuracy, calibration, returns | 1,300+ resolved events in paper | Brier, calibration, market return | none verified | 2510.17638 | open site | not checked | unknown | none |

Judgment: **under-benchmarked.** The designs are good, since live resolution rules out contamination, and ForecastBench has 98 models in Epoch. But no frontier model card I found reports a forecasting number, Epoch keeps ForecastBench out of its capability index, and the top models are bunched within a point of each other, so the benchmark separates old from new models better than it separates frontier models. Human comparisons (superforecasters, Metaculus pros) show the gap close to zero, which makes the next useful benchmark one with harder or longer-range questions. Missing: long-horizon forecasts (years), conditional forecasts, and a shared harness that fixes the retrieval setup.

## Overall: where the gaps are

The most under-benchmarked areas are **embodied** and **forecasting**, then **defensive cybersecurity** and **games**. Embodied has no shared benchmark where a frontier model acts in a physical or realistic simulated world; it relies on image QA proxies that are saturating. Forecasting has sound live benchmarks with no lab adoption and weak top-end discrimination. Defensive cyber has a handful of narrow static sets while offense moved to exploit development. Games have good open environments (BALROG, SpireClimb) with one main independent evaluator.

**Computer-use**, **web-research**, and **tool-use** have plenty of benchmarks but depend on saturated headline numbers (OSWorld-Verified, BrowseComp, τ²-bench). Each has one or two credible successors (OSWorld 2.0; Mind2Web 2 and DeepResearch Bench; MCP-Atlas and Toolathlon), and the tool-use successors are already in the 80s. Web-research successors depend on LLM judges, and none of the tool-use benchmarks has Epoch data, so Bench-Bench will lack independent scores there.

**Economic-work** is the best covered by count and by Epoch data, but most of it is partly closed and human- or judge-graded, which limits audits.

Taxonomy proposals: split `cybersecurity` into `cyber-offense` and `cyber-defense`; add `ai-rd` for AI research automation (PostTrainBench, RE-Bench, MLE-bench); decide with the reasoning owner whether ARC-AGI-3 belongs under `games` or `reasoning`.

## Open items

Item counts marked "not re-checked" come from memory of the papers and should be confirmed before they go in a card. Aggregator scores (agg) disagree with each other by several points; prefer the benchmark's own leaderboard during audit. Furniture Assembly's grading method and access, GDP.pdf's task, and Remote Labor Index's public split size were not confirmed.
