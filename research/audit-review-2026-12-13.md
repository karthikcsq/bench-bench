# Audit review, 13 December 2026

This review revisited the existing audits of all 89 benchmarks besides FrontierCode. It targeted human comparisons, private test data, published evidence and shortcut penalties. It used the saved audits and probes, with source checks for disputed findings. It did not rerun models or independently replicate every claim.

Compared with [e91ee73](https://github.com/karthikcsq/bench-bench/commit/e91ee73), 133 check outcomes changed across 69 benchmarks. Rounded ratings rose for 43, fell for 2 and held for 44. Nine received a smaller shortcut penalty. FrontierCode also used the revised rules and stayed at 48.

The review edited 31 findings across 18 audits. Of those, 11 became passes, 10 failures became unverified and three passes became failures. Seven edits clarified evidence without changing the verdict. Shared evidence rules changed the credit for another 109 checks.

A paper can directly establish a published grading rule or a measured result. A description alone earns half credit when the check requires evidence of how a system works. A human comparison must cover the same tasks or an identified sample. Keeping test answers private counts as protection. It does not establish whether models saw those answers in training.

A suspected shortcut earns no checklist credit until verified. It only cuts the overall rating further when the evidence shows a failure. Fixed guesses are checked against chance. A rule like picking the longest answer also fails when a probe confirms it beats chance by more than five percentage points.

## Changes by benchmark

Names link to the underlying evidence. Category changes are points out of 100. The multiplier is the share of the weighted score kept after shortcut penalties. A dot means no change. Headroom, reliability and novelty were unchanged.

| Benchmark | Before | After | Multiplier | Category changes | Check changes |
|---|---:|---:|---|---|---|
| [AA-Omniscience](../results/aa-omniscience/audit.json) | 52 | 54 | 1.000 → 1.000 | Grading +5.0, Reproducibility +9.4 | R.1 half → pass, R.15 half → pass, O.x.3 half → pass, R.20 half → pass |
| [AgentHarm](../results/agentharm/audit.json) | 31 | 31 | 0.708 → 0.708 | · | · |
| [AgentIF](../results/agentif/audit.json) | 30 | 38 | 0.708 → 0.917 | · | O.c.2 fail → unverifiable |
| [Aider Polyglot](../results/aider-polyglot/audit.json) | 22 | 22 | 0.812 → 0.812 | Reproducibility +2.8 | R.2 half → pass |
| [APEX-Agents](../results/apex-agents/audit.json) | 41 | 46 | 0.917 → 1.000 | Grading +9.1, Reproducibility +2.8 | O.c.2 fail → unverifiable, R.1 half → pass, O.x.8 unverifiable → pass |
| [ARC-AGI-2](../results/arc-agi-2/audit.json) | 49 | 50 | 1.000 → 1.000 | Grading +7.1, Reproducibility +10.0 | R.1 half → pass, R.15 half → pass, O.x.3 half → pass, R.2 half → pass |
| [ARC-AGI-3](../results/arc-agi-3/audit.json) | 60 | 61 | 1.000 → 1.000 | Grading +6.2, Reproducibility +2.8 | R.1 half → pass, O.x.3 half → pass |
| [ArtifactsBench](../results/artifactsbench/audit.json) | 38 | 38 | 0.812 → 0.812 | Reproducibility +3.1 | R.1 half → pass |
| [BALROG](../results/balrog/audit.json) | 23 | 23 | 0.500 → 0.500 | · | · |
| [BIG-Bench Extra Hard](../results/bbeh/audit.json) | 48 | 48 | 0.969 → 0.969 | · | · |
| [BIRD](../results/bird/audit.json) | 48 | 49 | 1.000 → 1.000 | Reproducibility +2.9 | R.1 half → pass |
| [Blueprint-Bench 2](../results/blueprint-bench-2/audit.json) | 33 | 44 | 0.812 → 1.000 | Claim +20.0, Reproducibility +2.8 | O.i.1 fail → unverifiable, R.1 half → pass, C.9 fail → pass |
| [BrowseComp](../results/browsecomp/audit.json) | 38 | 39 | 0.812 → 0.812 | Grading +5.0 | O.x.8 half → pass |
| [BrowseComp-Plus](../results/browsecomp-plus/audit.json) | 40 | 41 | 1.000 → 1.000 | Reproducibility +2.8 | R.1 half → pass |
| [BTF-3](../results/btf-3/audit.json) | 30 | 31 | 0.917 → 0.917 | Grading +6.2 | O.x.3 half → pass |
| [CritPt](../results/critpt/audit.json) | 50 | 51 | 1.000 → 1.000 | Leak protection +10.0 | K.2 fail → pass |
| [CWE-bench](../results/cwe-bench/audit.json) | 53 | 54 | 1.000 → 1.000 | Grading +8.3, Reproducibility +5.6 | R.1 half → pass, O.x.3 half → pass, R.20 half → pass |
| [Cybench](../results/cybench/audit.json) | 47 | 47 | 0.812 → 0.812 | Grading +5.6, Reproducibility +2.9 | R.1 half → pass, O.x.8 half → pass |
| [DeepResearch Bench](../results/deepresearch-bench/audit.json) | 19 | 19 | 0.500 → 0.500 | Reproducibility +2.9 | R.1 half → pass |
| [DeepSWE](../results/deepswe/audit.json) | 55 | 56 | 1.000 → 1.000 | Grading +8.3 | O.x.8 half → pass |
| [EnigmaEval](../results/enigmaeval/audit.json) | 48 | 49 | 1.000 → 1.000 | Grading +6.2, Reproducibility +3.1 | O.h.1 half → pass, R.1 half → pass |
| [EQ-Bench Creative Writing v3](../results/eq-bench-creative-writing/audit.json) | 29 | 29 | 0.812 → 0.812 | · | · |
| [ERQA](../results/erqa/audit.json) | 42 | 42 | 1.000 → 1.000 | · | · |
| [ExploitBench](../results/exploitbench/audit.json) | 23 | 23 | 0.500 → 0.500 | Grading +7.1 | O.x.8 half → pass |
| [ExploitGym](../results/exploitgym/audit.json) | 48 | 48 | 0.812 → 0.812 | Reproducibility +2.8 | R.1 half → pass |
| [FACTS Leaderboard](../results/facts-leaderboard/audit.json) | 35 | 35 | 1.000 → 1.000 | Reproducibility +3.1 | R.1 half → pass |
| [FActScore](../results/factscore/audit.json) | 23 | 23 | 0.500 → 0.500 | · | · |
| [Fiction.LiveBench](../results/fiction-livebench/audit.json) | 25 | 25 | 1.000 → 1.000 | Grading +5.0 | O.h.1 half → pass |
| [Finance Agent Benchmark](../results/finance-agent/audit.json) | 41 | 42 | 0.812 → 0.812 | Reproducibility +2.8 | R.20 half → pass |
| [ForecastBench](../results/forecastbench/audit.json) | 53 | 53 | 0.917 → 0.917 | Reproducibility +2.9 | R.1 half → pass |
| [FrontierMath Tiers 1-3](../results/frontiermath/audit.json) | 56 | 59 | 1.000 → 1.000 | Grading +12.5, Tasks +8.3, Reproducibility +3.1 | O.h.1 half → pass, R.1 half → pass, O.x.3 half → pass, T.11 half → pass |
| [FrontierMath Erdős](../results/frontiermath-erdos/audit.json) | 58 | 59 | 1.000 → 1.000 | Reproducibility +2.9 | R.1 half → pass |
| [FrontierScience](../results/frontierscience/audit.json) | 40 | 41 | 1.000 → 1.000 | Grading +3.6, Reproducibility +3.3 | R.1 half → pass, O.x.3 half → pass |
| [Furniture Assembly](../results/furniture-assembly/audit.json) | 31 | 31 | 1.000 → 1.000 | · | · |
| [FutureX](../results/futurex/audit.json) | 35 | 37 | 0.812 → 0.812 | Grading +10.0, Reproducibility +2.8 | O.h.1 half → pass, R.1 half → pass, O.x.3 half → pass |
| [GAIA](../results/gaia/audit.json) | 44 | 46 | 1.000 → 1.000 | Grading +11.1, Tasks +4.5, Reproducibility +3.1 | O.h.1 half → pass, R.1 half → pass, O.x.3 half → pass, T.11 half → pass |
| [GDPval](../results/gdpval/audit.json) | 56 | 57 | 0.917 → 0.917 | Grading +4.5, Reproducibility +5.9 | R.1 half → pass, O.x.3 half → pass, R.20 half → pass |
| [GPQA Diamond](../results/gpqa-diamond/audit.json) | 45 | 57 | 0.812 → 0.969 | Grading +12.5, Tasks +8.3, Reproducibility +3.3 | R.1 half → pass, T.11 half → pass, O.b.3 fail → pass |
| [GSO](../results/gso/audit.json) | 26 | 26 | 0.500 → 0.500 | Reproducibility +2.8 | R.1 half → pass |
| [HealthBench Professional](../results/healthbench-professional/audit.json) | 40 | 41 | 0.708 → 0.708 | Grading +4.5, Reproducibility +3.3 | R.1 half → pass, O.x.3 half → pass |
| [Humanity's Last Exam](../results/hle/audit.json) | 56 | 55 | 1.000 → 1.000 | Leak protection -20.0 | K.4 pass → fail |
| [IFBench](../results/ifbench/audit.json) | 44 | 45 | 1.000 → 1.000 | Grading +7.1 | O.x.8 half → pass |
| [IMO-ProofBench](../results/imo-proofbench/audit.json) | 47 | 47 | 1.000 → 1.000 | · | · |
| [ImpossibleBench](../results/impossiblebench/audit.json) | 24 | 24 | 0.500 → 0.500 | · | · |
| [Kaggle Game Arena](../results/kaggle-game-arena/audit.json) | 51 | 51 | 1.000 → 1.000 | Reproducibility +2.9 | R.1 half → pass |
| [KernelBench](../results/kernelbench/audit.json) | 26 | 27 | 0.500 → 0.500 | Grading +6.2 | O.x.8 half → pass |
| [LABBench2](../results/labbench2/audit.json) | 33 | 33 | 0.875 → 0.875 | · | · |
| [LLM Creative Story-Writing Benchmark (Lech Mazur)](../results/lech-mazur-writing/audit.json) | 34 | 34 | 0.812 → 0.812 | · | · |
| [LiveCodeBench](../results/livecodebench/audit.json) | 37 | 37 | 0.812 → 0.812 | Reproducibility +2.8 | R.1 half → pass |
| [LongBench v2](../results/longbench-v2/audit.json) | 49 | 51 | 1.000 → 1.000 | Grading +14.3, Reproducibility +2.9 | R.1 half → pass, O.b.3 unverifiable → pass |
| [MASK](../results/mask/audit.json) | 39 | 39 | 0.708 → 0.708 | · | · |
| [MCP-Atlas](../results/mcp-atlas/audit.json) | 49 | 49 | 0.917 → 0.917 | Reproducibility +2.8 | R.1 half → pass |
| [MedXpertQA](../results/medxpertqa/audit.json) | 56 | 57 | 1.000 → 1.000 | Reproducibility +3.1 | R.1 half → pass |
| [METR Time Horizons](../results/metr-time-horizons/audit.json) | 34 | 34 | 0.708 → 0.708 | Grading +5.0, Reproducibility +2.8 | R.1 half → pass, O.x.8 half → pass |
| [Mind2Web 2](../results/mind2web-2/audit.json) | 47 | 47 | 1.000 → 1.000 | Tasks +4.5, Reproducibility +2.9 | R.1 half → pass, T.11 half → pass |
| [MLE-bench](../results/mle-bench/audit.json) | 34 | 34 | 0.500 → 0.500 | · | · |
| [MMAU-Pro](../results/mmau-pro/audit.json) | 32 | 46 | 0.625 → 0.875 | Grading +3.8, Reproducibility +5.9 | R.1 half → pass, O.x.3 half → pass, R.2 half → pass, O.b.2 fail → unverifiable, O.b.3 fail → unverifiable |
| [MMLU-Pro](../results/mmlu-pro/audit.json) | 50 | 51 | 0.969 → 0.969 | Reproducibility +6.2 | R.1 half → pass, R.18 half → pass |
| [MMMU-Pro](../results/mmmu-pro/audit.json) | 50 | 48 | 1.000 → 1.000 | Claim -12.5, Reproducibility +2.9 | R.1 half → pass, C.9 pass → fail |
| [MultiChallenge](../results/multichallenge/audit.json) | 31 | 44 | 0.708 → 1.000 | Reproducibility +3.3 | O.c.2 fail → unverifiable, R.1 half → pass, O.x.1 fail → unverifiable |
| [MultiLoKo](../results/multiloko/audit.json) | 54 | 54 | 1.000 → 1.000 | · | · |
| [OpenAI MRCR](../results/openai-mrcr/audit.json) | 32 | 33 | 0.812 → 0.812 | Grading +7.1, Reproducibility +2.9 | R.1 half → pass, O.x.3 half → pass |
| [OSWorld](../results/osworld/audit.json) | 24 | 24 | 0.500 → 0.500 | · | · |
| [OSWorld 2.0](../results/osworld-2/audit.json) | 57 | 58 | 1.000 → 1.000 | Grading +5.6 | O.x.8 half → pass |
| [PostTrainBench](../results/posttrainbench/audit.json) | 27 | 27 | 0.500 → 0.500 | Grading +4.5, Claim -14.3, Reproducibility +5.6 | R.1 half → pass, R.15 half → pass, C.9 pass → fail, O.x.8 half → pass |
| [Remote Labor Index](../results/remote-labor-index/audit.json) | 59 | 60 | 1.000 → 1.000 | Grading +6.2 | O.x.3 half → pass |
| [SciCode](../results/scicode/audit.json) | 38 | 38 | 0.812 → 0.812 | Reproducibility +2.9 | R.1 half → pass |
| [SHADE-Arena](../results/shade-arena/audit.json) | 52 | 52 | 1.000 → 1.000 | Reproducibility +2.8 | R.1 half → pass |
| [SimpleQA Verified](../results/simpleqa-verified/audit.json) | 55 | 57 | 1.000 → 1.000 | Grading +9.1, Reproducibility +3.3 | R.1 half → pass, O.x.3 half → pass, O.x.8 half → pass |
| [SpatialViz-Bench](../results/spatialviz-bench/audit.json) | 56 | 57 | 1.000 → 1.000 | Grading +6.2, Reproducibility +6.2 | R.1 half → pass, O.x.3 half → pass, R.2 half → pass |
| [SpireClimb](../results/spireclimb/audit.json) | 43 | 43 | 1.000 → 1.000 | · | · |
| [SuperGPQA](../results/supergpqa/audit.json) | 40 | 40 | 1.000 → 1.000 | Reproducibility +3.1 | R.1 half → pass |
| [SWE-bench Pro](../results/swe-bench-pro/audit.json) | 60 | 60 | 1.000 → 1.000 | Tasks +4.5 | T.11 half → pass |
| [SWE-bench Verified](../results/swe-bench-verified/audit.json) | 31 | 31 | 0.500 → 0.500 | Tasks +4.5, Reproducibility +5.6 | R.1 half → pass, R.15 half → pass, T.11 half → pass |
| [SWE-Lancer](../results/swe-lancer/audit.json) | 32 | 32 | 0.500 → 0.500 | · | · |
| [τ-bench](../results/tau-bench/audit.json) | 18 | 18 | 0.500 → 0.500 | · | · |
| [τ²-bench](../results/tau2-bench/audit.json) | 23 | 28 | 0.500 → 0.589 | Reproducibility +2.8 | O.c.2 fail → unverifiable, R.1 half → pass |
| [Terminal-Bench 2.0](../results/terminal-bench/audit.json) | 28 | 29 | 0.500 → 0.500 | Grading +7.1, Reproducibility +2.8 | R.18 half → pass, O.x.8 half → pass |
| [TheAgentCompany](../results/the-agent-company/audit.json) | 20 | 26 | 0.500 → 0.656 | · | O.c.2 fail → unverifiable |
| [Toolathlon](../results/toolathlon/audit.json) | 20 | 20 | 0.500 → 0.500 | Reproducibility +5.9 | R.1 unverifiable → pass |
| [Video-MME](../results/video-mme/audit.json) | 45 | 48 | 1.000 → 1.000 | Grading +21.4, Reproducibility +5.9 | R.1 half → pass, O.x.3 half → pass, R.2 half → pass, O.b.2 unverifiable → pass |
| [Video-MMMU](../results/video-mmmu/audit.json) | 29 | 29 | 0.656 → 0.656 | · | · |
| [Virology Capabilities Test (VCT)](../results/virology-capabilities-test/audit.json) | 48 | 49 | 1.000 → 1.000 | Grading +6.2, Reproducibility +3.3 | R.1 half → pass, O.x.3 half → pass |
| [WebArena](../results/webarena/audit.json) | 29 | 29 | 0.679 → 0.679 | · | · |
| [WebDev Arena](../results/webdev-arena/audit.json) | 20 | 43 | 0.500 → 1.000 | Grading +6.2, Reproducibility +11.8, Leak protection +20.0 | O.i.1 fail → unverifiable, R.1 fail → pass, R.18 fail → pass, O.x.3 half → pass, K.3 unverifiable → pass |
| [WebGen-Bench](../results/webgen-bench/audit.json) | 47 | 48 | 1.000 → 1.000 | Reproducibility +2.8 | R.18 half → pass |
| [WritingBench](../results/writingbench/audit.json) | 32 | 32 | 0.812 → 0.812 | Reproducibility +2.9 | R.1 half → pass |
| [XSTest](../results/xstest/audit.json) | 32 | 32 | 0.708 → 0.708 | Reproducibility +3.3 | R.15 half → pass |
| [ZeroBench](../results/zerobench/audit.json) | 59 | 62 | 1.000 → 1.000 | Grading +11.1, Claim +16.7, Reproducibility +6.2 | O.h.1 half → pass, R.1 half → pass, R.15 half → pass, O.x.3 half → pass, C.9 unverifiable → pass |
