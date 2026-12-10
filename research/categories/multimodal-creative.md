# Coverage map: vision, audio-video, design, writing, long-context

Researched 2026-12-10. Draft cards for the benchmarks marked "card" are in `cards/`.

## How this was checked

Every arXiv ID was confirmed by fetching its abstract page and reading the title. Every GitHub repo was confirmed with `git ls-remote <url> HEAD`, and Hugging Face datasets the same way against `huggingface.co/datasets/<id>`. Item counts come from the arXiv abstract or the repo README; where neither gave a count, the cell is blank. Release year is the arXiv v1 year.

Best scores have three kinds of source. "Epoch" means the number is in `data/epoch/raw` and was loaded with `benchbench.epoch.load().scores(...)`. "llm-stats" means the leader shown on `https://llm-stats.com/benchmarks/<slug>` on 2026-12-10; those are lab-reported numbers that llm-stats collects, with different harnesses and settings, and small vendors' self-reports sometimes top them. "Repo" or "paper" means the benchmark's own leaderboard. A blank score means no source could be read (several official leaderboards render by script) or sources disagreed.

Adoption claims marked (r) are from memory of 2025 and 2026 model cards and were not re-fetched this session.

Saturation is judged against the leader score. "Yes" means the top model is near the ceiling or above the stated human baseline; "near" means within about 10 points.

## vision

| Benchmark | Year | Tests | Items | Grading | Repo | Paper | Access | Best known (source) | Saturated | Card |
|---|---|---|---|---|---|---|---|---|---|---|
| MMMU | 2023 | College-level multimodal questions in 30 subjects | 11.5K | MC + short answer | MMMU-Benchmark/MMMU | 2311.16502 | open (test answers released Feb 2026) | 0.860 Qwen3.6 Plus (llm-stats, 66 models) | yes | |
| MMMU-Pro | 2024 | MMMU filtered for text-only shortcuts, 10 options, vision-only setting | | MC | MMMU-Benchmark/MMMU (HF MMMU/MMMU_Pro) | 2409.02813 | open | 0.860 GPT-6.1 Sol (llm-stats, 78 models) | near | card |
| CharXiv (reasoning) | 2024 | Questions on 2,323 real arXiv charts | 2,323 charts | answer match, LLM-assisted | princeton-nlp/CharXiv | 2406.18521 | open | 0.932 Claude Mythos Preview (llm-stats, 64 models) | yes | |
| MathVista / MATH-Vision | 2023 / 2024 | Math reasoning over figures | | answer match | lupantech/MathVista, mathllm/MATH-V | 2310.02255, 2402.14804 | open | MathVista 0.907 Seed 2.1 Pro; MATH-Vision 0.978 Kimi K3 (llm-stats) | yes | |
| OCRBench v2 | 2024 | Text localization, reading, and reasoning in 31 scenarios | 10,000 | answer match + metrics | Yuliang-Liu/MultimodalOCR | 2501.00321 | open | 0.671 Qwen3.7-Plus (llm-stats, 8 models) | no | |
| OmniDocBench (v1.5) | 2024 | End-to-end PDF parsing: text, tables, formulas, reading order | | edit distance, TEDS, CDM | opendatalab/OmniDocBench | 2412.07626 | open | 0.916 MiniMax M3 (llm-stats, 20 models) | near | |
| ScreenSpot-Pro | 2025 | GUI grounding in high-res professional apps | | click-in-box | likaixin2000/ScreenSpot-Pro-GUI-Grounding | 2504.07981 | open | 0.927 GPT-6 Astra (llm-stats, 28 models) | near | |
| ZeroBench | 2025 | Visual puzzles built so frontier models score near zero | 100 (+334 sub) | exact match | jonathan-roberts1/zerobench | 2502.09696 | open | 11% Seed 1.8 (llm-stats, 18 models) | no | card |
| ERQA | 2025 | Embodied spatial reasoning questions | | MC | embodiedreasoning/ERQA | none verified | open | 0.778 Qwen3.8 Max (llm-stats, 29 models) | no | |
| SpatialViz-Bench | 2025 | Mental rotation, folding, penetration, animation | 1,180 | MC | none verified | 2507.07610 | open | 0.447 Gemini 2.5 Pro (Epoch, 8 models) | no | card |
| BLINK | 2024 | Core perception tasks humans solve "within a blink" | | MC | zeyofu/BLINK_Benchmark | 2404.12390 | open | 0.814 Seed 2.1 Pro (llm-stats, 18 models) | near | |
| VPCT | 2025 | Predict which bucket a ball falls into from a diagram | | MC (3-way) | none verified | none | open | 0.91 Gemini 3 Pro Preview (Epoch) | near | |
| GeoBench | 2025 | Photo geolocation | | country hit rate, distance | none verified | none | open | 0.89 claude-fable-5_high (Epoch, ACW Country %) | near | |

Saturated document benchmarks such as ChartQA (2203.10244, 0.927) and DocVQA (0.967) still appear in small-model cards but no longer separate frontier models.

Arena: LMArena Vision leaderboard (`arena.ai/leaderboard?category=vision`), pairwise human votes on image prompts.

Epoch data: `vpct_external.csv` column `Correct` (38 models; 26 in the ECI matrix as `VPCT`); `geobench_external.csv` column `ACW Country %` (49 models; 44 in the matrix as `GeoBench`); `spatialviz_bench_external.csv` column `Overall score` (8 models); `mindcube_external.csv` column `Overall score` (5 models, MindCube 2506.21458). Epoch has no MMMU, MMMU-Pro, CharXiv, or document-parsing data.

Judgment: **saturating**. The headline numbers in lab cards (MMMU, MMMU-Pro, CharXiv, MathVista, ScreenSpot-Pro) are all at or above 0.86. Unsaturated options exist (ZeroBench, OCRBench v2, SpatialViz, ERQA) but are either tiny (ZeroBench has 100 items), rarely reported by frontier labs, or have thin independent data. Fine-grained perception, spatial reasoning, and counting are where models still fail, and the field has no widely adopted benchmark for them.

## audio-video

| Benchmark | Year | Tests | Items | Grading | Repo | Paper | Access | Best known (source) | Saturated | Card |
|---|---|---|---|---|---|---|---|---|---|---|
| Video-MME | 2024 | Video QA, 11 s to 1 h, with and without subtitles | 2,700 | MC (4-way) | MME-Benchmarks/Video-MME | 2405.21075 | open | 0.892 Seed 2.1 Pro (llm-stats); 0.797 video-SALMONN-2plus (Epoch) | near | card |
| Video-MMMU | 2025 | Learning from expert lecture videos | 900 | MC + answer match | EvolvingLMMs-Lab/VideoMMMU | 2501.13826 | open | 0.876 Gemini 3 Pro (llm-stats, 29 models) | near | card |
| LongVideoBench | 2024 | Referring reasoning over long interleaved video | | MC | longvideobench/LongVideoBench | 2407.15754 | open | 0.806 Seed 2.1 Pro (llm-stats, 6 models) | no | |
| MLVU | 2024 | Multi-task long video understanding | | MC + generation | JUNJIE99/MLVU | 2406.04264 | open | 0.874 Qwen3.7-Plus (llm-stats, 10 models) | near | |
| EgoSchema | 2023 | Very long-form egocentric video QA | | MC | egoschema/EgoSchema | 2308.09126 | open | | | |
| MMAU | 2024 | Audio QA across speech, sound, music | | MC | Sakshi113/mmau | 2410.19168 | open | 0.818 Qwen3.8 Omni Flash (llm-stats, 5 models) | near | |
| MMAU-Pro | 2025 | Harder audio QA incl. multi-audio, long audio, open-ended | 5,305 | MC + LLM judge | none verified | 2508.13992 | open | 59.2% Gemini 2.5 Flash (paper) | no | card |
| MMAR | 2025 | Deep reasoning over speech, audio, music, and mixes | | MC | ddlBoJack/MMAR | 2505.13032 | open | | | |
| VoiceBench | 2024 | Spoken-instruction voice assistants | | LLM judge + rules | MatthewCYM/VoiceBench | 2410.17196 | open | | | |
| AIR-Bench | 2024 | Generative comprehension of audio | | LLM judge | OFA-Sys/AIR-Bench | 2402.07729 | open | | | |
| Open ASR Leaderboard | 2025 | Speech recognition WER and speed across datasets | | WER | huggingface/open_asr_leaderboard | 2510.06961 | open | | n/a (error rate) | |

Arena: Artificial Analysis speech and video arenas and LMArena video arena rate generation quality, not understanding; they belong to a generation sub-area if one is added.

Epoch data: `video_mme_external.csv` column `Overall (no subtitles)` has 50 models (also `Overall (with subtitles)`, and short/medium/long splits). `VideoMME` is listed in `benchmark_metadata.csv` with `in_eci=False`. No audio benchmark has Epoch data.

Judgment: **under-benchmarked**. Video understanding has two benchmarks labs report (Video-MME, Video-MMMU) and both are near 0.88. Audio understanding has no benchmark that frontier labs report consistently; MMAU-Pro is the strongest open candidate and sits near 60%. Speech-to-speech conversation quality, real-time interaction, and long-video temporal reasoning have no standard measure, and no independent evaluator tracks audio at all in the Epoch dump.

Proposed split: keep `audio-video` for understanding, and add `media-generation` if image, video, and speech generation arenas need to be rated. Audio and video share little test design, so a later split into `audio` and `video` would also be reasonable.

## design

| Benchmark | Year | Tests | Items | Grading | Repo | Paper | Access | Best known (source) | Saturated | Card |
|---|---|---|---|---|---|---|---|---|---|---|
| WebDev Arena (arena) | 2024 | Pairwise human votes on generated web apps | n/a | human preference, Elo | none public | none | closed | 1820.31 claude-opus-5-5_max (Epoch, from web.lmarena.ai) | n/a (Elo) | card |
| Design Arena (arena) | 2025 | Pairwise human votes on web, UI, logo, graphic, 3D outputs | n/a | human preference, Elo | none verified | none | closed | leader not readable (script-rendered); secondary sources disagree | n/a | |
| Design2Code | 2024 | Screenshot to HTML/CSS reproduction | 484 | visual and structural similarity | NoviScl/Design2Code | 2403.03163 | open | 0.948 GLM-5V-Turbo (llm-stats, 2 models) | yes | |
| ArtifactsBench | 2025 | Generate interactive visual artifacts; rendered, judged by MLLM checklist | 1,825 | MLLM judge | Tencent-Hunyuan/ArtifactsBenchmark | 2507.04952 | open | | | card |
| WebGen-Bench | 2025 | Agent builds a full website; functional tests run by a navigation agent | | e2e tests + appearance judge | mnluzimu/WebGen-Bench | 2505.03733 | open | | | card |
| FullFront | 2025 | Front-end workflow: design, perception, code | | mixed | none verified | 2505.17399 | open | | | |
| CadEval | 2025 | Text to OpenSCAD 3D parts checked by geometry | | geometric checks | none verified | none | open | 0.74 o3 (Epoch, 15 models) | no | |

Epoch data: `webdev_arena_external.csv` column `Arena Score` (Elo; loader returns 134 models; `in_eci=False`); `cad_eval_external.csv` column `Overall pass (%)` (15 models; 14 in the matrix as `CadEval`). `blueprint_bench_2_external.csv` also exists but another agent owns it under embodied.

Judgment: **under-benchmarked**. The field relies on two human-preference arenas whose prompts and votes are not public, so neither can be audited or reproduced. The open alternatives either saturated (Design2Code) or use an LLM judge as the only arbiter of taste (ArtifactsBench) and have little lab adoption. Nothing measures graphic design, layout, typography, or design-system consistency with a validated grader, and nothing tests multi-turn design iteration.

## writing

| Benchmark | Year | Tests | Items | Grading | Repo | Paper | Access | Best known (source) | Saturated | Card |
|---|---|---|---|---|---|---|---|---|---|---|
| Lech Mazur Creative Story-Writing | 2025 | Short stories meeting constrained briefs | | LLM-judge panel, pairwise | lechmazur/writing | none | open | 4.302 GPT-6.2 Astra (repo, current pairwise scale); 8.6/10 gpt-5 (Epoch, old scale) | no | card |
| EQ-Bench Creative Writing v3 | 2025 | Creative prompts, rubric + Elo + slop metric | | LLM judge | EQ-bench/creative-writing-bench | none | open | leader not readable; secondary sources disagree | unclear | card |
| EQ-Bench Longform Creative Writing | 2025 | Multi-chapter story planning and writing | | LLM judge | EQ-bench/longform-writing-bench | none | open | | | |
| WritingBench | 2025 | 1,239 queries over 6 domains, query-specific criteria | 1,239 | critic model / LLM judge | X-PLUG/WritingBench | 2503.05244 | open | 0.883 Qwen3-235B-A22B-Thinking-2507 (llm-stats, 16 models) | near | card |
| LongBench-Write (LongWriter) | 2024 | 10,000+ word generation | | length + LLM judge | THUDM/LongWriter | 2408.07055 | open | | | |
| IFEval | 2023 | Verifiable format instructions | | rule checks | google-research/google-research | 2311.07911 | open | 0.967 LFM3-1.7B (llm-stats, 72 models) | yes | |
| IFBench | 2025 | New out-of-distribution verifiable constraints | | rule checks | allenai/IFBench | 2507.02833 | open | 0.828 Qwen3.8 Max (llm-stats, 48 models) | near | |
| MultiChallenge | 2025 | Multi-turn instruction retention and coherence | | LLM judge with rubric | ekwinox117/multi-challenge | 2501.17399 | open | 0.777 Nova 2 Pro (llm-stats, 33 models) | no | |
| Arena-Hard v2 | 2024 | Hard user prompts, pairwise vs baseline | | LLM judge | lmarena/arena-hard-auto | 2406.11939 | open | 0.862 MiMo-V2-Flash (llm-stats, 19 models) | near | |
| WildBench | 2024 | Real user tasks with checklists | | LLM judge | allenai/WildBench | 2406.04770 | open | | | |

Arena: LMArena text leaderboard has a creative writing category (`arena.ai/leaderboard?mode=text`), human pairwise votes.

Epoch data: `lech_mazur_writing_external.csv` column `Mean score` (0 to 10 scale, 49 models; needs `scale: 10` with this loader). `Lech Mazur Writing` is in `benchmark_metadata.csv` with `in_eci=False`. The repo has since switched to a pairwise comparison score, so Epoch's numbers come from the older version.

Judgment: **under-benchmarked**. Every creative-writing benchmark that matters is a single-maintainer project graded only by LLM judges, with no paper, no human validation set, and changing scales. Instruction following is covered by rule-checked sets, but IFEval is saturated and IFBench is close. Nothing measures long-form quality (a full report or chapter) against human expert ratings, and the human arena category is not public data.

## long-context

| Benchmark | Year | Tests | Items | Grading | Repo | Paper | Access | Best known (source) | Saturated | Card |
|---|---|---|---|---|---|---|---|---|---|---|
| OpenAI MRCR (2/4/8 needle) | 2025 | Retrieve the i-th of near-identical requests in a long chat, up to 1M tokens | | string similarity | HF openai/mrcr | 2409.12640 (Michelangelo, original MRCR) | open | 8-needle 1M leaders conflict across aggregators | no at 1M | card |
| GraphWalks | 2025 | Graph traversal queries over graphs in context | | answer match | HF openai/graphwalks | none | open | | no at long lengths | |
| Fiction.LiveBench | 2025 | Story comprehension over 0 to 192k tokens | | answer match | none | none | closed | 120k: 1.0 o3 (Epoch); 192k: 0.906 Gemini 2.5 Pro (Epoch) | yes at ≤120k | card |
| LongBench v2 | 2024 | Deep reasoning, 8k to 2M words, six task types | 503 | MC (4-way) | THUDM/LongBench | 2412.15204 | open | 0.675 Beam 1.0 (llm-stats, 20 models); human experts 53.7% | above human, not ceiling | card |
| Artificial Analysis LCR | 2025 | Reasoning across ~100k-token document sets | | LLM-checked answer | none | none | partial | 0.833 Solar Mini 4 (llm-stats, 32 models; small-vendor self-report) | near | |
| RULER | 2024 | Synthetic retrieval, tracing, aggregation at set lengths | | exact match | NVIDIA/RULER | 2404.06654 | open | 0.947 Nemotron 3 Ultra (llm-stats, 5 models) | yes | |
| NoLiMa | 2025 | Needle retrieval with no literal match to the question | | exact match | adobe-research/NoLiMa | 2502.05167 | open | 32K: 58.5 o3 (repo README) | no | |
| HELMET | 2024 | Seven application categories, up to 128k | | mixed | princeton-nlp/HELMET | 2410.02694 | open | | | |
| BABILong | 2024 | Reasoning facts scattered in long text | | exact match | booydar/babilong | 2406.10149 | open | | | |
| LOFT | 2024 | Long-context retrieval, RAG, SQL replacement | | task metrics | google-deepmind/loft | 2406.13121 | open | | | |
| NoCha | 2024 | True/false claims about whole novels | | paired accuracy | marzenakrp/nocha | 2406.16264 | partial | | | |
| LongProc | 2025 | Long procedural generation up to 8k output | | rule checks | princeton-pli/LongProc | 2501.05414 | open | | | |

Epoch data: `Fiction.LiveBench` is in the ECI matrix (`processed_data_for_eci.csv`, 50 models, scored from the `16k token score` column of `fictionlivebench_external.csv`). The CSV also has columns from `0 token score` to `192k token score`; `120k token score` has 42 models through the loader. `GraphWalks` appears in `benchmark_metadata.csv` with no file. No MRCR or LongBench v2 data.

Judgment: **saturating**. Needle and synthetic retrieval (RULER, NIAH, Fiction.LiveBench up to 120k) are done. The live signal is at 512k to 1M tokens (MRCR 8-needle, GraphWalks), where scores come only from lab-reported runs with differing settings, and from LongBench v2, which is above its human baseline. Long output generation and reasoning over real long documents (codebases, legal or financial filings) have few validated benchmarks, and no independent evaluator in the Epoch dump runs any 1M-token test.

## Under-benchmarked gaps

Audio understanding has the weakest coverage of the five areas: no benchmark that frontier labs report together, no independent tracking, and speech conversation quality has no accepted test. Design is next. Its two widely followed measures are human-preference arenas with private prompts and votes, and the open alternatives use LLM judges for taste with no human validation. Creative and long-form writing has the same problem, with every benchmark run by one maintainer and graded by LLMs. Vision and long-context have plenty of benchmarks, but the ones labs report are at or near ceiling; the remaining unsaturated work is in fine-grained perception and spatial reasoning (ZeroBench, SpatialViz) and in million-token reasoning, where public scores are lab-reported with mismatched settings. Across all five areas, Epoch covers only Video-MME, WebDev Arena, Fiction.LiveBench, Lech Mazur Writing, and a handful of small vision sets, so most of these benchmarks will have no discrimination or novelty metrics in Bench-Bench until another score source such as llm-stats is added.
