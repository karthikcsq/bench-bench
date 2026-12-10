# Candidate Criteria for Bench-Bench from the Benchmark-Quality Literature

Status: research note, December 2026. Nothing here changes the rubric yet. It lists published work on what makes a benchmark good, the criteria that work proposes, which of them the current rubric (`benchbench/checklist.yaml`, `benchbench/metrics.py`, `benchbench/rubric.py`) does not cover, and how Bench-Bench could measure each one with what is already in the repo.

Every paper in the table was checked against its arXiv record through the arXiv API (`export.arxiv.org/api/query?id_list=...`) on 2026-12-10. Titles and first authors are copied from that record. Years are the year of the first arXiv version. Venues are left out because only the arXiv records were checked.

Naming collision: Perlitz et al. (arXiv 2407.13696) already published a benchmark-agreement tool and leaderboard called **BenchBench** ("Do These LLM Benchmarks Agree? Fixing Benchmark Evaluation with BenchBench", IBM Research, 2024). Their tool scores benchmarks by agreement with a reference aggregate. If this project is published under the same name, the README should cite them and say how the two differ, or the project should be renamed.

## Papers

Already in the rubric, not repeated below: Zhu et al. 2025, Agentic Benchmark Checklist (2507.02825); Reuel et al. 2024, BetterBench (2411.12990); Bean et al. 2025, Measuring What Matters (2511.04703).

### Statistics, noise and reliability

| Title | Authors | Year | Link | Criteria proposed |
|---|---|---|---|---|
| Signal and Noise: A Framework for Reducing Uncertainty in Language Model Evaluation | David Heineman, Valentin Hofmann, Ian Magnusson, Yuling Gu, Noah A. Smith, Hannaneh Hajishirzi, Kyle Lo, Jesse Dodge | 2025 | [2508.13144](https://arxiv.org/abs/2508.13144) | Signal (spread of scores across models) divided by noise (variation from training-step or run randomness) as a benchmark quality metric; higher SNR predicts better small-scale decisions; drop noisy subtasks, prefer continuous metrics. |
| Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations | Evan Miller | 2024 | [2411.00640](https://arxiv.org/abs/2411.00640) | Report standard errors; cluster standard errors when items share a passage or source; compare models with paired differences; plan item counts with power analysis; resample answers to cut noise. |
| With Little Power Comes Great Responsibility | Dallas Card, Peter Henderson, Urvashi Khandelwal, Robin Jia, Kyle Mahowald, Dan Jurafsky | 2020 | [2010.06595](https://arxiv.org/abs/2010.06595) | Many NLP test sets are too small to detect the differences papers claim; run power analysis and state the minimum detectable effect. |
| Quantifying Variance in Evaluation Benchmarks | Lovish Madaan, Aaditya K. Singh, Rylan Schaeffer, Andrew Poulton, Sanmi Koyejo, Pontus Stenetorp, et al. | 2024 | [2406.10229](https://arxiv.org/abs/2406.10229) | Measure seed variance and monotonicity of scores over training; report run-to-run variance alongside scores. |
| Accounting for Variance in Machine Learning Benchmarks | Xavier Bouthillier, Pierre Delaunay, Mirko Bronzi, Assya Trofimov, Brennan Nichyporuk, Justin Szeto, et al. | 2021 | [2103.03098](https://arxiv.org/abs/2103.03098) | Randomize every source of variation (data order, seeds, hyperparameters) and compare systems on the resulting distribution, not one run. |
| Holistic Agent Leaderboard: The Missing Infrastructure for AI Agent Evaluation | Sayash Kapoor, Benedikt Stroebl, Peter Kirgis, Nitya Nadgir, Zachary S Siegel, Boyi Wei, et al. | 2025 | [2510.11977](https://arxiv.org/abs/2510.11977) | Standardized harness, cost reported with accuracy, release of full agent logs, log inspection to find shortcuts and benchmark-answer lookups. |
| AI Agents That Matter | Sayash Kapoor, Benedikt Stroebl, Zachary S. Siegel, Nitya Nadgir, Arvind Narayanan | 2024 | [2407.01502](https://arxiv.org/abs/2407.01502) | Report cost jointly with accuracy (Pareto); hold-out sets matched to the generality the agent claims; standardize evaluation to avoid irreproducible results. |
| Ask Which, Not How Good: Sizing Benchmarks Scored by an LLM | Atul Anand | 2026 | [2609.27787](https://arxiv.org/abs/2609.27787) | Generalizability theory for judged benchmarks: with one judge, reliability is capped by system-by-judge variance no matter how many items are added; use multiple judges. |

### Item quality, item response theory and label errors

| Title | Authors | Year | Link | Criteria proposed |
|---|---|---|---|---|
| Pervasive Label Errors in Test Sets Destabilize Machine Learning Benchmarks | Curtis G. Northcutt, Anish Athalye, Jonas Mueller | 2021 | [2103.14749](https://arxiv.org/abs/2103.14749) | Estimate test-set label error rate (average at least 3.3% across 10 datasets); label errors can reverse model rankings; flag candidates algorithmically and confirm by human review. |
| Are We Done with MMLU? | Aryo Pradipta Gema, Joshua Ong Jun Leang, Giwon Hong, Alessio Devoto, Alberto Carlo Maria Mancino, Rohit Saxena, et al. | 2024 | [2406.04127](https://arxiv.org/abs/2406.04127) | Error-annotation protocol (wrong key, multiple correct, unclear question, bad options); estimated 6.49% of MMLU questions contain errors; rankings shift on the corrected subset. |
| Do Large Language Model Benchmarks Test Reliability? | Joshua Vendrow, Edward Vendrow, Sara Beery, Aleksander Madry | 2025 | [2502.03461](https://arxiv.org/abs/2502.03461) | "Platinum" benchmarks: clean label errors until any remaining model failure is a real failure; saturated benchmarks hide failures behind label noise. |
| tinyBenchmarks: evaluating LLMs with fewer examples | Felipe Maia Polo, Lucas Weber, Leshem Choshen, Yuekai Sun, Gongjun Xu, Mikhail Yurochkin | 2024 | [2402.14992](https://arxiv.org/abs/2402.14992) | IRT and anchor sets estimate full-benchmark scores from about 100 items; implies most items are redundant and evaluation cost can be cut. |
| Fluid Language Model Benchmarking | Valentin Hofmann, David Heineman, Ian Magnusson, Kyle Lo, Jesse Dodge, Maarten Sap, et al. | 2025 | [2509.11106](https://arxiv.org/abs/2509.11106) | Judges benchmarks on efficiency, validity (predicts a different benchmark of the same capability), variance and saturation; IRT ability estimates and adaptive item selection improve all four; items have value relative to model ability. |
| metabench: A Sparse Benchmark of Reasoning and Knowledge in Large Language Models | Alex Kipnis, Konstantinos Voudouris, Luca M. Schulze Buschoff, Eric Schulz | 2024 | [2407.12844](https://arxiv.org/abs/2407.12844) | Six benchmarks compress to under 3% of items; high correlation within and across benchmarks shows redundancy; keep only informative items. |
| Comparing Test Sets with Item Response Theory | Clara Vania, Phu Mon Htut, William Huang, Dhara Mungra, Richard Yuanzhe Pang, Jason Phang, et al. | 2021 | [2106.00840](https://arxiv.org/abs/2106.00840) | Use IRT item difficulty and discrimination to judge whether a test set can still separate strong models. |
| Lost in Benchmarks? Rethinking Large Language Model Benchmarking with Item Response Theory | Hongli Zhou, Hui Huang, Ziqing Zhao, Lvyuan Han, Huicheng Wang, Kehai Chen, et al. | 2025 | [2505.15055](https://arxiv.org/abs/2505.15055) | Item-level IRT across 11 benchmarks finds low difficulty ceilings, saturated items, weak discrimination at difficulty extremes and contamination; build smaller, more discriminating subsets. |
| Can We Trust Item Response Theory for AI Evaluation? | Han Jiang, Sunbeom Kwon, Jinwen Luo, Ziang Xiao, Susu Zhang | 2026 | [2607.15190](https://arxiv.org/abs/2607.15190) | IRT estimates are unreliable with few models, many items and skewed ability distributions; check estimation stability before using IRT for benchmark claims. |
| Anchor Points: Benchmarking Models with Much Fewer Examples | Rajan Vivek, Kawin Ethayarajh, Diyi Yang, Douwe Kiela | 2023 | [2309.08638](https://arxiv.org/abs/2309.08638) | A handful of representative items rank models as well as the full set; item redundancy measurable from model-by-item correlation. |
| Efficient Benchmarking of Language Models | Yotam Perlitz, Elron Bandel, Ariel Gera, Ofir Arviv, Liat Ein-Dor, Eyal Shnarch, et al. | 2023 | [2308.11696](https://arxiv.org/abs/2308.11696) | Measure how much compute a benchmark wastes; a reliability metric for rankings under reduced evaluation; many items and subscenarios add cost without changing rankings. |
| Efficient Lifelong Model Evaluation in an Era of Rapid Progress | Ameya Prabhu, Vishaal Udandarao, Philip Torr, Matthias Bethge, Adel Bibi, Samuel Albanie | 2024 | [2402.19472](https://arxiv.org/abs/2402.19472) | Living benchmarks with sample ordering by difficulty so new models need only a small subset evaluated. |
| A Rosetta Stone for AI Benchmarks | Anson Ho, Jean-Stanislas Denain, David Atanasov, Samuel Albanie, Rohin Shah | 2025 | [2512.00193](https://arxiv.org/abs/2512.00193) | One latent scale for model capability and benchmark difficulty (basis of Epoch Capabilities Index); each benchmark has a difficulty and a slope, which locates the ability range it measures. |
| BRIDGE: Predicting Human Task Completion Time From Model Performance | Fengyuan Liu, Jay Gala, Nilaksh, Dzmitry Bahdanau, Siva Reddy, Hugo Larochelle | 2026 | [2602.07267](https://arxiv.org/abs/2602.07267) | 2PL IRT across benchmarks; latent task difficulty anchored to human completion time gives scores a human-interpretable unit. |

### Agreement, aggregation and structure across benchmarks

| Title | Authors | Year | Link | Criteria proposed |
|---|---|---|---|---|
| Do These LLM Benchmarks Agree? Fixing Benchmark Evaluation with BenchBench | Yotam Perlitz, Ariel Gera, Ofir Arviv, Asaf Yehudai, Elron Bandel, Eyal Shnarch, et al. | 2024 | [2407.13696](https://arxiv.org/abs/2407.13696) | Benchmark Agreement Testing: compare against an aggregate reference, not one benchmark; agreement depends heavily on which models are included and their spread, so test over many model subsets and recent models; report agreement relative to the distribution of agreements. |
| Inherent Trade-Offs between Diversity and Stability in Multi-Task Benchmarks | Guanhua Zhang, Moritz Hardt | 2024 | [2405.01719](https://arxiv.org/abs/2405.01719) | Multi-task aggregation behaves like voting; the more tasks disagree (diversity), the more the aggregate ranking flips under irrelevant changes such as adding weak models or rescaling a task. Measure both. |
| What are the best systems? New perspectives on NLP Benchmarking | Pierre Colombo, Nathan Noiry, Ekhine Irurozki, Stephan Clemencon | 2022 | [2202.03799](https://arxiv.org/abs/2202.03799) | Mean aggregation of task scores is fragile; use rank aggregation and report robustness of the overall ranking. |
| Vote'n'Rank: Revision of Benchmarking with Social Choice Theory | Mark Rofin, Vladislav Mikhailov, Mikhail Florinskiy, Andrey Kravchenko, Elena Tutubalina, Tatiana Shavrina, et al. | 2022 | [2210.05769](https://arxiv.org/abs/2210.05769) | Aggregation rule changes the winner; choose and justify the rule for the intended use. |
| The Benchmark Lottery | Mostafa Dehghani, Yi Tay, Alexey A. Gritsenko, Zhe Zhao, Neil Houlsby, Fernando Diaz, et al. | 2021 | [2107.07002](https://arxiv.org/abs/2107.07002) | Which tasks are in a suite, and how they are weighted, can decide which method looks best. |
| Observational Scaling Laws and the Predictability of Language Model Performance | Yangjun Ruan, Chris J. Maddison, Tatsunori Hashimoto | 2024 | [2405.10938](https://arxiv.org/abs/2405.10938) | Benchmark scores across about 100 models live in a low-dimensional capability space; a few principal components predict most benchmarks. Supports Bench-Bench's general-factor novelty test. |
| Revealing the structure of language model capabilities | Ryan Burnell, Han Hao, Andrew R. A. Conway, Jose Hernandez Orallo | 2023 | [2306.10062](https://arxiv.org/abs/2306.10062) | Factor analysis of HELM finds a few distinct abilities (reasoning, comprehension, core language modeling); benchmark claims should match the factor they load on. |
| From Crowdsourced Data to High-Quality Benchmarks: Arena-Hard and BenchBuilder Pipeline | Tianle Li, Wei-Lin Chiang, Evan Frick, Lisa Dunlap, Tianhao Wu, Banghua Zhu, et al. | 2024 | [2406.11939](https://arxiv.org/abs/2406.11939) | Benchmark metrics: separability (share of model pairs with non-overlapping confidence intervals) and agreement with human preference rankings. |
| Holistic Evaluation of Language Models | Percy Liang, Rishi Bommasani, Tony Lee, Dimitris Tsipras, Dilara Soylu, Michihiro Yasunaga, et al. | 2022 | [2211.09110](https://arxiv.org/abs/2211.09110) | Measure several metrics per scenario (accuracy, calibration, robustness, efficiency and more) under standardized prompts and settings; state coverage gaps explicitly. |

### Construct validity, external validity and use

| Title | Authors | Year | Link | Criteria proposed |
|---|---|---|---|---|
| AI and the Everything in the Whole Wide World Benchmark | Inioluwa Deborah Raji, Emily M. Bender, Amandalynne Paullada, Emily Denton, Alex Hanna | 2021 | [2111.15366](https://arxiv.org/abs/2111.15366) | Benchmarks claimed to measure "general" ability lack construct validity; scope claims to what the tasks cover. |
| What Will it Take to Fix Benchmarking in Natural Language Understanding? | Samuel R. Bowman, George E. Dahl | 2021 | [2104.02145](https://arxiv.org/abs/2104.02145) | Four criteria: validity (good performance requires the skill), reliable annotation, statistical power, and disincentives for biased models. Adversarial filtering alone does not fix these. |
| Benchmarks as Microscopes: A Call for Model Metrology | Michael Saxon, Ari Holtzman, Peter West, William Yang Wang, Naomi Saphra | 2024 | [2407.16711](https://arxiv.org/abs/2407.16711) | Benchmarks should be built for specific deployment claims, be dynamic, and support confident statements about real use. |
| Position: Evaluating Generative AI Systems Is a Social Science Measurement Challenge | Hanna Wallach, Meera Desai, A. Feder Cooper, Angelina Wang, Chad Atalla, Solon Barocas, et al. | 2025 | [2502.00561](https://arxiv.org/abs/2502.00561) | Separate the concept, its systematized definition, the measurement instrument and the measurements; validate each step. |
| Measurement to Meaning: A Validity-Centered Framework for AI Evaluation | Olawale Salaudeen, Anka Reuel, Ahmed Ahmed, Suhana Bedi, Zachary Robertson, Sudharsan Sundar, et al. | 2025 | [2505.10573](https://arxiv.org/abs/2505.10573) | Tie each claim made from a benchmark to the type of validity evidence it needs (content, criterion, construct, external). |
| More than Marketing? On the Information Value of AI Benchmarks for Practitioners | Amelia Hardy, Anka Reuel, Kiana Jafari Meimandi, Lisa Soder, Allie Griffith, Dylan M. Asmar, et al. | 2024 | [2412.05520](https://arxiv.org/abs/2412.05520) | Practitioners find benchmarks useful only when tasks match their use context and results come with enough detail to interpret. |
| Can We Trust AI Benchmarks? An Interdisciplinary Review of Current Issues in AI Evaluation | Maria Eriksson, Erasmo Purificato, Arman Noroozian, Joao Vinagre, Guillaume Chaslot, Emilia Gomez, et al. | 2025 | [2502.06559](https://arxiv.org/abs/2502.06559) | Catalogue of failure modes: unclear data provenance, construct validity, gaming, narrow focus, ignoring sociotechnical context, misaligned incentives. |
| Utility is in the Eye of the User: A Critique of NLP Leaderboards | Kawin Ethayarajh, Dan Jurafsky | 2020 | [2009.13888](https://arxiv.org/abs/2009.13888) | Leaderboards should report what users pay for: cost, size, latency, robustness, not only accuracy. |
| Correlating and Predicting Human Evaluations of Language Models from Natural Language Processing Benchmarks | Rylan Schaeffer, Punit Singh Koura, Binh Tang, Ranjan Subramanian, Aaditya K Singh, Todor Mihaylov, et al. | 2025 | [2502.18339](https://arxiv.org/abs/2502.18339) | External validity check: correlate a benchmark with large-scale human preference judgments; most standard benchmarks do correlate, some do not. |
| GDPval: Evaluating AI Model Performance on Real-World Economically Valuable Tasks | Tejal Patwardhan, Rachel Dias, Elizabeth Proehl, Grace Kim, Michele Wang, Olivia Watkins, et al. | 2025 | [2510.04374](https://arxiv.org/abs/2510.04374) | Tasks drawn from real occupational work products and graded by experienced professionals, as a design for external validity. |
| Measuring AI Ability to Complete Long Software Tasks | Thomas Kwa, Ben West, Joel Becker, Amy Deng, Katharyn Garcia, Max Hasin, et al. | 2025 | [2503.14499](https://arxiv.org/abs/2503.14499) | Report scores in a human unit (task length a model completes at 50% success) using human completion times as the difficulty scale. |
| HCAST: Human-Calibrated Autonomy Software Tasks | David Rein, Joel Becker, Amy Deng, Seraphina Nix, Chris Canal, Daniel O'Connel, et al. | 2025 | [2503.17354](https://arxiv.org/abs/2503.17354) | Collect human baselines with completion times per task so model results can be interpreted against people. |
| Do ImageNet Classifiers Generalize to ImageNet? | Benjamin Recht, Rebecca Roelofs, Ludwig Schmidt, Vaishaal Shankar | 2019 | [1902.10811](https://arxiv.org/abs/1902.10811) | Rebuild the test set with the original procedure; the score drop on the replica measures how much of the benchmark score was adaptive overfitting. |
| Are Emergent Abilities of Large Language Models a Mirage? | Rylan Schaeffer, Brando Miranda, Sanmi Koyejo | 2023 | [2304.15004](https://arxiv.org/abs/2304.15004) | Discontinuous metrics (exact match, all-or-nothing) produce apparent jumps; continuous metrics show smooth progress. |
| Why Has Predicting Downstream Capabilities of Frontier AI Models with Scale Remained Elusive? | Rylan Schaeffer, Hailey Schoelkopf, Brando Miranda, Gabriel Mukobi, Varun Madan, Adam Ibrahim, et al. | 2024 | [2406.04391](https://arxiv.org/abs/2406.04391) | Multiple-choice accuracy depends on probability mass on wrong options, which makes scores unpredictable; metric design affects predictability. |
| DataDecide: How to Predict Best Pretraining Data with Small Experiments | Ian Magnusson, Nguyen Tai, Ben Bogin, David Heineman, Jena D. Hwang, Luca Soldaini, et al. | 2025 | [2504.11393](https://arxiv.org/abs/2504.11393) | Benchmarks differ in whether small-scale rankings predict large-scale ones; continuous likelihood metrics improve predictivity. |

### Shortcuts, prompt sensitivity and grading

| Title | Authors | Year | Link | Criteria proposed |
|---|---|---|---|---|
| Annotation Artifacts in Natural Language Inference Data | Suchin Gururangan, Swabha Swayamdipta, Omer Levy, Roy Schwartz, Samuel R. Bowman, Noah A. Smith | 2018 | [1803.02324](https://arxiv.org/abs/1803.02324) | Partial-input (hypothesis-only) baselines expose annotation artifacts that let models score without the skill. |
| Artifacts or Abduction: How Do LLMs Answer Multiple-Choice Questions Without the Question? | Nishant Balepur, Abhilasha Ravichander, Rachel Rudinger | 2024 | [2402.12483](https://arxiv.org/abs/2402.12483) | Choices-only baseline: models beat chance on MC benchmarks without seeing the question. |
| Answer Matching Outperforms Multiple Choice for Language Model Evaluation | Nikhil Chandak, Shashwat Goel, Ameya Prabhu, Moritz Hardt, Jonas Geiping | 2025 | [2507.02856](https://arxiv.org/abs/2507.02856) | MC questions are often answerable without the question; generative answers graded by answer matching agree better with humans. |
| Large Language Models Are Not Robust Multiple Choice Selectors | Chujie Zheng, Hao Zhou, Fandong Meng, Jie Zhou, Minlie Huang | 2023 | [2309.03882](https://arxiv.org/abs/2309.03882) | Option-position bias; permute options and report the effect. |
| When Benchmarks are Targets: Revealing the Sensitivity of Large Language Model Leaderboards | Norah Alzahrani, Hisham Abdullah Alyahya, Yazeed Alnumay, Sultan Alrashed, Shaykhah Alsubaie, Yusef Almushaykeh, et al. | 2024 | [2402.01781](https://arxiv.org/abs/2402.01781) | Small changes (option order, answer-selection method) change leaderboard ranks by up to eight positions. |
| Quantifying Language Models' Sensitivity to Spurious Features in Prompt Design or: How I learned to start worrying about prompt formatting | Melanie Sclar, Yejin Choi, Yulia Tsvetkov, Alane Suhr | 2023 | [2310.11324](https://arxiv.org/abs/2310.11324) | Report a range of scores across meaning-preserving prompt formats (up to 76 points difference observed). |
| State of What Art? A Call for Multi-Prompt LLM Evaluation | Moran Mizrahi, Guy Kaplan, Dan Malkin, Rotem Dror, Dafna Shahaf, Gabriel Stanovsky | 2023 | [2401.00595](https://arxiv.org/abs/2401.00595) | Evaluate with a set of paraphrased instructions; report metrics over the prompt distribution. |
| Lessons from the Trenches on Reproducible Evaluation of Language Models | Stella Biderman, Hailey Schoelkopf, Lintang Sutawika, Leo Gao, Jonathan Tow, Baber Abbasi, et al. | 2024 | [2405.14782](https://arxiv.org/abs/2405.14782) | Share exact prompts, code and outputs; small implementation details change results; compare only under identical setups; report sample-level outputs. |
| Judging the Judges: Evaluating Alignment and Vulnerabilities in LLMs-as-Judges | Aman Singh Thakur, Kartik Choudhary, Venkat Srinik Ramayapally, Sankaran Vaidyanathan, Dieuwke Hupkes | 2024 | [2406.12624](https://arxiv.org/abs/2406.12624) | Measure judge agreement with humans using chance-corrected agreement, not percent agreement; judges are lenient and vulnerable to prompt changes. |
| Diagnosing the Reliability of LLM-as-a-Judge via Item Response Theory | Junhyuk Choi, Sohhyung Park, Chanhee Cho, Hyeonchu Park, Bugeun Kim | 2026 | [2602.00521](https://arxiv.org/abs/2602.00521) | Judge reliability has two parts: consistency under prompt variation and alignment with humans. |

### Contamination, gaming and dynamic benchmarks

| Title | Authors | Year | Link | Criteria proposed |
|---|---|---|---|---|
| Dynabench: Rethinking Benchmarking in NLP | Douwe Kiela, Max Bartolo, Yixin Nie, Divyansh Kaushik, Atticus Geiger, Zhengxuan Wu, et al. | 2021 | [2104.14337](https://arxiv.org/abs/2104.14337) | Human-and-model-in-the-loop item creation so the benchmark keeps pace with models. |
| LiveBench: A Challenging, Contamination-Limited LLM Benchmark | Colin White, Samuel Dooley, Manley Roberts, Arka Pal, Ben Feuer, Siddhartha Jain, et al. | 2024 | [2406.19314](https://arxiv.org/abs/2406.19314) | Frequently updated questions from recent sources, objective ground-truth scoring without LLM judges. |
| LiveCodeBench: Holistic and Contamination Free Evaluation of Large Language Models for Code | Naman Jain, King Han, Alex Gu, Wen-Ding Li, Fanjia Yan, Tianjun Zhang, et al. | 2024 | [2403.07974](https://arxiv.org/abs/2403.07974) | Date-stamp problems and compare model scores before and after each model's training cutoff to detect contamination. |
| A Careful Examination of Large Language Model Performance on Grade School Arithmetic | Hugh Zhang, Jeff Da, Dean Lee, Vaughn Robinson, Catherine Wu, Will Song, et al. | 2024 | [2405.00332](https://arxiv.org/abs/2405.00332) | GSM1k: a fresh set matched in difficulty to GSM8k; the score gap per model measures overfitting. |
| Benchmark Inflation: Revealing LLM Performance Gaps Using Retro-Holdouts | Jacob Haimes, Cenny Wenner, Kunvar Thaman, Vassil Tashev, Clement Neo, Esben Kran, et al. | 2024 | [2410.09247](https://arxiv.org/abs/2410.09247) | Build a statistically indistinguishable "retro-holdout" for a public benchmark; the gap measures inflation. |
| Proving Test Set Contamination in Black Box Language Models | Yonatan Oren, Nicole Meister, Niladri Chatterji, Faisal Ladhak, Tatsunori B. Hashimoto | 2023 | [2310.17623](https://arxiv.org/abs/2310.17623) | Exchangeability test: a model that prefers the canonical item order over shuffled orders has seen the dataset. |
| Investigating Data Contamination in Modern Benchmarks for Large Language Models | Chunyuan Deng, Yilun Zhao, Xiangru Tang, Mark Gerstein, Arman Cohan | 2023 | [2311.09783](https://arxiv.org/abs/2311.09783) | TS-Guessing: mask a wrong option or part of a question and check whether the model reproduces it exactly. |
| Benchmarking Benchmark Leakage in Large Language Models | Ruijie Xu, Zengzhi Wang, Run-Ze Fan, Pengfei Liu | 2024 | [2404.18824](https://arxiv.org/abs/2404.18824) | Perplexity and n-gram accuracy to detect leakage; proposes a "benchmark transparency card" for model reports. |
| Benchmark Data Contamination of Large Language Models: A Survey | Cheng Xu, Shuhao Guan, Derek Greene, M-Tahar Kechadi | 2024 | [2406.04244](https://arxiv.org/abs/2406.04244) | Survey of detection (matching, perplexity, guessing) and mitigation (regeneration, private sets, dynamic benchmarks). |
| Stop Uploading Test Data in Plain Text: Practical Strategies for Mitigating Data Contamination by Evaluation Benchmarks | Alon Jacovi, Avi Caciularu, Omer Goldman, Yoav Goldberg | 2023 | [2305.10160](https://arxiv.org/abs/2305.10160) | Publish test data encrypted with a public key, license it against derivative distribution, refuse closed APIs that train on inputs, release context with internet-sourced items. |
| Beyond the Imitation Game: Quantifying and extrapolating the capabilities of language models | Aarohi Srivastava, Abhinav Rastogi, Abhishek Rao, Abu Awal Md Shoeb, Abubakar Abid, Adam Fisch, et al. | 2022 | [2206.04615](https://arxiv.org/abs/2206.04615) | Canary GUID strings in benchmark files so training-data filters and contamination checks can find them. |
| SWE-Bench+: Enhanced Coding Benchmark for LLMs | Reem Aleithan, Haoran Xue, Mohammad Mahdi Mohajer, Elijah Nnorom, Gias Uddin, Song Wang | 2024 | [2410.06992](https://arxiv.org/abs/2410.06992) | Solution leakage (the fix is written in the issue text) and weak tests inflate SWE-bench resolution rates. |
| The SWE-Bench Illusion: When State-of-the-Art LLMs Remember Instead of Reason | Shanchao Liang, Spandan Garg, Roshanak Zilouchian Moghaddam | 2025 | [2506.12286](https://arxiv.org/abs/2506.12286) | Memorization probe: models name the buggy file path from the issue alone far more often on SWE-bench than on comparable unseen repositories. |
| The Leaderboard Illusion | Shivalika Singh, Yiyang Nan, Alex Wang, Daniel D'Souza, Sayash Kapoor, Ahmet Üstün, et al. | 2025 | [2504.20879](https://arxiv.org/abs/2504.20879) | Private variant testing, selective disclosure, score retraction and unequal data access bias leaderboards; disclose all submissions and cap private tests. |
| Chatbot Arena: An Open Platform for Evaluating LLMs by Human Preference | Wei-Lin Chiang, Lianmin Zheng, Ying Sheng, Anastasios Nikolas Angelopoulos, Tianle Li, Dacheng Li, et al. | 2024 | [2403.04132](https://arxiv.org/abs/2403.04132) | Live, crowdsourced prompts resist contamination; rankings need confidence intervals and checks of vote quality. |
| Mapping global dynamics of benchmark creation and saturation in artificial intelligence | Simon Ott, Adriano Barbosa-Silva, Kathrin Blagec, Jan Brauner, Matthias Samwald | 2022 | [2203.04592](https://arxiv.org/abs/2203.04592) | Many benchmarks saturate quickly or stop being used; track saturation trajectories across benchmarks. |
| When AI Benchmarks Plateau: A Systematic Study of Benchmark Saturation | Mubashara Akhtar, Anka Reuel, Prajna Soni, Sanchit Ahuja, Pawan Sasanka Ammanamanchi, Ruchit Rawal, et al. | 2026 | [2602.16763](https://arxiv.org/abs/2602.16763) | 14 properties tied to saturation across 60 benchmarks; expert curation, not keeping test data private, predicts resistance to saturation. |

### Documentation

| Title | Authors | Year | Link | Criteria proposed |
|---|---|---|---|---|
| Datasheets for Datasets | Timnit Gebru, Jamie Morgenstern, Briana Vecchione, Jennifer Wortman Vaughan, Hanna Wallach, Hal Daumé III (listed on arXiv as Hal Daumé), Kate Crawford | 2018 | [1803.09010](https://arxiv.org/abs/1803.09010) | Document motivation, composition, collection process, preprocessing, uses, distribution and maintenance. |
| Data Cards: Purposeful and Transparent Dataset Documentation for Responsible AI | Mahima Pushkarna, Andrew Zaldivar, Oddur Kjartansson | 2022 | [2204.01075](https://arxiv.org/abs/2204.01075) | Structured, reader-oriented summaries of dataset provenance, annotation and intended use. |

Searched for but not included: UK AISI, Apollo Research and METR blog posts on evaluation practice did not turn up as citable primary documents in the searches run, and secondary reports of SWE-bench error rates could not be traced to a primary source.

## Candidate Criteria Not Already Covered

Each entry gives a plain description, the axis, how it is measured, and a concrete procedure. Axis names use the eight in the brief; the internal key from `rubric.py` follows in parentheses where it matters. "Data available" refers to what is in the repo today:

- `data/epoch/raw/*.csv`: per-model scores. 18 Epoch-run files carry a per-model `stderr` and an Inspect log link (GPQA diamond, OTIS Mock AIME, FrontierMath tiers, MATH level 5, SimpleQA Verified, SWE-bench Verified, Chess Puzzles and others). External files (`*_external.csv`) have no stderr but sometimes list the same model several times with different `Source`, `Shots` or `Notes`, and many rows have `Training compute (FLOP)`.
- `data/epoch/raw/epoch_capabilities_index/edi_scores.csv`: per benchmark, a difficulty (`edi`) and a slope (`estimated_slope_scaled`) on the ECI scale. `eci_scores.csv`: per model ECI with a 90% interval and release date.
- `data/repos/`: 13 cloned benchmark repos. `data/papers/`: 14 PDFs.

### Proposed new axis: Reliability (`reliability`)

Several criteria below concern whether a benchmark's numbers are stable enough to rank models, which is different from whether there is room left (Headroom) or whether the tasks are valid. The current `resolution` term inside `discriminative_power` is one piece of this. I propose moving it into a new **Reliability** axis together with criteria 1 to 5, measured mostly by data, weight 1.0. If a new axis is unwanted, these can sit under Headroom, but then Headroom would mix "is there room" with "is the measurement precise", which the literature treats as separate properties (Heineman et al. 2025; Hofmann et al. 2025).

### 1. Signal-to-noise ratio

The spread of scores among current models relative to the measurement error on each score.

- Axis: Reliability (new). Source: Heineman et al. 2025; Miller 2024; Madaan et al. 2024.
- Measured by: data.
- Procedure: take models released in the last 12 months with a score (`Score.release`). Signal `S` is the standard deviation of their scores. Noise `N` is the median `stderr` for those models. Where `stderr` is missing, use the binomial estimate `sqrt(p(1-p)/n_items)` with `n_items` taken from the benchmark card (add an `n_items` field). `SNR = S / N`. Score `min(1, log10(SNR) / log10(20))`, so an SNR of 20 or more gets full marks and 1 gets zero. Heineman et al. define signal with a relative dispersion over checkpoints of one training run; Bench-Bench only has independent models, so this is an adaptation and the threshold of 20 needs calibrating against the 18 files that have stderr.

### 2. Statistical power and minimum detectable difference

Whether the benchmark has enough items to detect the gaps it is used to claim.

- Axis: Reliability (new). Source: Card et al. 2020; Miller 2024; Bowman and Dahl 2021.
- Measured by: data, plus one audit item.
- Procedure: effective item count `n_eff = p(1-p)/stderr²` from the Epoch-run files (this also catches benchmarks like AIME-style sets with 30 items). Minimum detectable difference at 80% power and two-sided alpha 0.05 for two independent models: `MDD = 2.80 × sqrt(2) × stderr_median`. Compare with the median score gap between consecutive frontier releases over the last 12 months (`frontier_gap`). Score `min(1, frontier_gap / MDD)`. A benchmark whose MDD exceeds the typical frontier step cannot say which new model is better.
- Checklist item (reporting): `{id: R.13, axis: reporting, source: Card2020, applies_to: [all], text: "The number of items is justified by a power analysis or a stated minimum detectable difference between models."}`

### 3. Rank reliability under measurement noise

How often the top-model ranking would come out the same if the benchmark were run again.

- Axis: Reliability (new), replacing the adjacent-pair `resolution` term. Source: Heineman et al. 2025; Li et al. 2024 (Arena-Hard separability); Bouthillier et al. 2021.
- Measured by: data.
- Procedure: for the top 10 models with stderr, draw two independent score vectors `v + N(0, stderr²)` 1,000 times and compute Kendall's tau between each pair of draws. Report the mean tau. Also report Arena-Hard separability: share of all top-10 pairs (not only adjacent pairs) whose 95% intervals do not overlap. The current `resolution` uses only adjacent pairs, which penalizes a benchmark when two models are genuinely tied; mean tau degrades smoothly instead.

### 4. Setup sensitivity across reported runs

How much a model's reported score changes with prompt, shot count, scaffold or reporting source, relative to how much models differ.

- Axis: Reproducible (`reporting`) or Reliability. Source: Sclar et al. 2023; Mizrahi et al. 2023; Alzahrani et al. 2024; Biderman et al. 2024.
- Measured by: data where duplicates exist, audit otherwise.
- Procedure (data): in external files, group rows by `Model version` (for example `mmlu_external.csv` has 47 models with more than one row, differing in `Shots` and `Source`). Within-model variance `W` = mean variance of a model's scores across its rows. Between-model variance `B` = variance of per-model means. Report the intraclass correlation `ICC = B / (B + W)`. Score = ICC. Needs at least 10 models with two or more rows; otherwise leave empty.
- Checklist items:
  - `{id: R.14, axis: reporting, source: Sclar2023, applies_to: [all], text: "Scores are reported across more than one prompt template, option order, or scaffold, with the spread across them."}`
  - `{id: R.15, axis: reporting, source: Biderman2024, applies_to: [all], text: "The full evaluation configuration is published: prompt templates, few-shot examples, sampling parameters, number of samples, answer extraction, scaffold, and tool or step budget."}`

### 5. Run-to-run variance and clustered errors

Uncertainty that comes from model sampling and from correlated items, not only from item sampling.

- Axis: Reliability (new) or Reproducible. Source: Miller 2024; Madaan et al. 2024; Kapoor et al. 2025 (HAL).
- Measured by: audit; probe later.
- Checklist items:
  - `{id: R.16, axis: reporting, source: Miller2024, applies_to: [all], text: "Variance across repeated runs of the same model (sampling seeds or repeated attempts) is reported, not only sampling error over items."}`
  - `{id: R.17, axis: reporting, source: Miller2024, applies_to: [all], text: "When items are grouped (shared passage, repository, environment, or source document), standard errors account for the clustering."}`
- Probe: once an adapter exists, run one cheap model five times on a 50-item sample and report the run-to-run standard deviation against the item standard error.

### 6. Answer-key error rate

The estimated share of items whose reference answer is wrong, ambiguous, or one of several correct answers.

- Axis: Tasks (`task_validity`). Also feeds Headroom, because the error rate sets the real ceiling. Source: Northcutt et al. 2021; Gema et al. 2024; Vendrow et al. 2025.
- Measured by: audit, then probe.
- Checklist item: `{id: T.11, axis: task_validity, source: Northcutt2021, applies_to: [all], text: "The rate of wrong, ambiguous, or multiply-correct answer keys was estimated on a re-annotated sample and reported, and flagged items were fixed or removed."}` T.7 asks whether answers were verified; T.11 asks whether the residual error rate is known.
- Probe (for repos with public items: GPQA, MMLU-Pro, HLE, BIRD): sample 50 items with a fixed seed. Have two strong models answer independently with reasoning. Send every item where both agree with each other and disagree with the key to an auditor session that classifies it with the MMLU-Redux error taxonomy (wrong key, multiple correct, unclear question, bad options, correct). Report the estimated error rate with a Wilson interval. Set the Headroom ceiling to `1 - error_rate_upper` instead of the hand-set `score_ceiling` in `benchmark_metadata.csv`, and lower Tasks by the share of items flagged.

### 7. Partial-input and choices-only baseline

Whether a real model can beat chance with the question removed or key context hidden.

- Axis: Claim (`construct_validity`). Source: Gururangan et al. 2018; Balepur et al. 2024; Chandak et al. 2025.
- Measured by: probe (needs model calls, unlike the current zero-call exploit probes).
- Checklist item: `{id: C.7, axis: construct_validity, source: Balepur2024, applies_to: [multiple_choice, answer_match], text: "A partial-input baseline (answer options without the question, or the question without its required context) was run and scores near the random baseline."}`
- Probe: for multiple-choice benchmarks, give one inexpensive model only the options and ask for the most likely answer. Run on 200 items. If accuracy exceeds the random baseline by more than two standard errors, record the excess as a shortcut share and subtract it from Claim the same way exploit probes lower Grading.

### 8. Answer leakage in the task statement

Whether the prompt, issue text, or linked material already contains the answer.

- Axis: Tasks (`task_validity`). Source: Aleithan et al. 2024; Kapoor et al. 2025 (HAL log inspection).
- Measured by: audit and probe. T.5 covers access to ground truth in the environment; this covers the task text itself.
- Checklist item: `{id: T.12, axis: task_validity, source: Aleithan2024, applies_to: [all], text: "Task statements were checked for answer leakage (the reference answer or fix appears in, or is linked from, the prompt or issue text)."}`
- Probe: for every item in a cloned repo, normalize the reference answer (or the added lines of a reference patch) and search for it in the prompt and any provided files. Report the share of items with an exact or near match (token overlap above 0.8 for patches).

### 9. Memorization probe

Whether models reproduce benchmark items or metadata they should not know.

- Axis: Leak-proof (`contamination`). Source: Oren et al. 2023; Deng et al. 2023; Liang et al. 2025; Zhang et al. 2024.
- Measured by: probe.
- Procedure: for public-item benchmarks, mask one wrong option (MC) or the target file path (SWE-style) and ask a recent model to fill it in. Exact-match rate above that on a control set of fresh items of the same format is evidence of exposure. Compare a model released before the benchmark with one released after. K.4 asks whether the benchmark authors measured contamination; this is Bench-Bench measuring it.

### 10. Post-release score drift against general capability

Whether models released after the benchmark became public score higher than their overall capability predicts.

- Axis: Leak-proof (`contamination`). Source: Zhang et al. 2024 (GSM1k); Haimes et al. 2024; Recht et al. 2019; Singh et al. 2025.
- Measured by: data.
- Procedure: reuse `_fit_general_factor` (or the Epoch ECI in `eci_scores.csv`) to predict each model's logit score from its capability. Residual `r_m = observed - predicted`. Regress `r_m` on an indicator `released more than 6 months after benchmark release_date`, controlling for capability. A positive, significant coefficient indicates inflation from contamination or targeted training. Score `1 - min(1, max(0, coef) / 1.0)` on the logit scale. Also report the mean residual per `Organization`; a lab whose models sit consistently above prediction on one benchmark only is a gaming signal worth flagging, not scoring. Caution: genuine progress on a skill that other benchmarks miss also produces positive residuals, so this needs at least 20 models on each side and should be reported with its interval.

### 11. Frontier position on the difficulty scale

Whether the current frontier sits in the range where the benchmark discriminates, using Epoch's fitted difficulty and slope.

- Axis: Headroom (`discriminative_power`). Source: Ho et al. 2025; Vania et al. 2021; Zhou et al. 2025.
- Measured by: data.
- Procedure: Epoch's model has `score ≈ sigmoid(slope × (ECI - EDI))`. From `edi_scores.csv` take `edi` and `slope`. Let `C` be the median ECI of the top five models in `eci_scores.csv`. Position `z = slope × (C - edi)`. The benchmark is informative while expected score is between 0.1 and 0.9, so while `|z| < ln 9`. Months to saturation `= (edi + ln(9)/slope - C) / g`, where `g` is the ECI growth rate per month of the frontier over the last 18 months. This replaces the linear fit on raw scores in `months_to_ceiling`, which overstates runway for benchmarks on the flat top of the sigmoid. It also covers benchmarks Epoch tracks without per-model files.

### 12. Novelty at the frontier and over model subsets

Novelty computed on current models, with its stability over model subsets.

- Axis: Novelty. Source: Perlitz et al. 2024; Zhang and Hardt 2024.
- Measured by: data. This refines the existing metric rather than adding a new one.
- Procedure: compute the existing `r2_general` and nearest-benchmark `r_low²` twice, once on all models and once on models with ECI above the 75th percentile (or released in the last 12 months). Perlitz et al. show that agreement over a wide spread of model sizes is inflated by the spread itself, so a benchmark can look redundant across all models and still separate frontier models differently. Also bootstrap the model set 200 times and report the 5th to 95th percentile of novelty. Use the frontier value as the score when it has at least 20 models.

### 13. Aggregation robustness for multi-task benchmarks

Whether the overall ranking survives a reasonable change in how subtasks are combined.

- Axis: Claim (`construct_validity`). Source: Zhang and Hardt 2024; Colombo et al. 2022; Rofin et al. 2022; Dehghani et al. 2021.
- Measured by: audit, data where subtask scores are published.
- Checklist item: `{id: C.8, axis: construct_validity, source: ZhangHardt2024, applies_to: [all], text: "For benchmarks that aggregate subtasks, the aggregation rule is stated and justified, and the model ranking is shown to be stable under an alternative rule (such as rank averaging) or reweighting."}`
- Data procedure: if a repo or leaderboard publishes per-subtask scores, compute Kendall's tau between the mean-aggregated ranking and the Borda-count ranking, and between the full ranking and rankings with each subtask dropped in turn. Report the minimum tau.

### 14. Item-level results and item analysis

Whether per-item outputs are released and whether items were checked for difficulty and discrimination.

- Axis: Reproducible (`reporting`) for release; Tasks for analysis. Source: Biderman et al. 2024; Kapoor et al. 2025; Vania et al. 2021; Kipnis et al. 2024; Jiang et al. 2026.
- Measured by: audit; data once item-level results are present.
- Checklist items:
  - `{id: R.18, axis: reporting, source: Biderman2024, applies_to: [all], text: "Per-item model outputs and scores (or full agent transcripts) are released for the reported models."}`
  - `{id: T.13, axis: task_validity, source: Vania2021, applies_to: [all], text: "Item difficulty and discrimination were analyzed across models, and items with negative discrimination or that no model can solve were reviewed."}` T.10 asks only about items every model passes or fails in pilot runs.
- Data procedure where per-item results exist (SWE-bench `experiments`, tau-bench trajectories, Epoch Inspect logs if access is granted): fit a 2PL model only if there are at least 30 models, as Jiang et al. warn IRT estimates are unstable below that; otherwise use point-biserial correlation of each item with total score. Report the share of items with correlation below 0. These items most often have bad keys.

### 15. Cost of a full run

What it takes in tokens, dollars or GPU-hours to run the benchmark once.

- Axis: Reproducible (`reporting`). Not a quality score by itself; report it beside the composite. Source: Kapoor et al. 2024; Kapoor et al. 2025; Ethayarajh and Jurafsky 2020; Perlitz et al. 2023; Polo et al. 2024.
- Measured by: audit; data later.
- Checklist items:
  - `{id: R.19, axis: reporting, source: Kapoor2024, applies_to: [all], text: "The cost of a full evaluation run (tokens, dollars, wall-clock time, or GPU-hours) is reported, and results are shown with cost for agentic systems."}`
  - `{id: R.20, axis: reporting, source: Polo2024, applies_to: [all], text: "A validated smaller subset or cheaper evaluation mode is provided, with its agreement with the full benchmark reported."}`

### 16. Test-data protection beyond canaries

Whether released items are hard for crawlers to ingest and licensed against training use.

- Axis: Leak-proof (`contamination`). Source: Jacovi et al. 2023; Srivastava et al. 2022.
- Measured by: audit.
- Checklist item: `{id: K.5, axis: contamination, source: Jacovi2023, applies_to: [all], text: "Public test data is distributed encrypted, gated, or otherwise not as plain text on crawlable pages, and its license forbids use in training."}` K.1 counts a canary string as sufficient; a canary works only if trainers filter for it.

### 17. Leaderboard governance

Whether the benchmark's official leaderboard limits selective disclosure.

- Axis: Leak-proof (`contamination`), which would then read as resistance to gaming. Source: Singh et al. 2025; Chiang et al. 2024.
- Measured by: audit.
- Checklist item: `{id: K.6, axis: contamination, source: Singh2025, applies_to: [all], text: "If an official leaderboard exists, its rules require disclosure of all submitted runs or variants, limit repeated private submissions against the test set, and do not allow scores to be withdrawn selectively."}` Mark `na` when no official leaderboard exists.

### 18. Metric continuity

Whether a partial-credit or continuous score is reported when tasks have partial progress.

- Axis: Headroom (`discriminative_power`). Source: Schaeffer et al. 2023; Schaeffer et al. 2024; Heineman et al. 2025; Magnusson et al. 2025.
- Measured by: audit.
- Checklist item: `{id: R.21, axis: reporting, source: Schaeffer2023, applies_to: [agentic, unit_test, e2e, state_match], text: "Where tasks allow partial progress, a continuous or partial-credit metric (share of tests passed, subgoals reached) is reported alongside the binary success rate."}`

### 19. LLM-judge variance across judges

Whether judged scores hold up when the judge model changes.

- Axis: Grading (`outcome_validity`). Source: Anand 2026; Thakur et al. 2024; Choi et al. 2026.
- Measured by: audit; probe later.
- Checklist item: `{id: O.c.3, axis: outcome_validity, source: Anand2026, applies_to: [llm_judge], text: "Scores were shown to be stable across at least two judge models or judge prompts, or judge variance is included in the reported uncertainty; agreement with humans uses a chance-corrected statistic."}` O.c.1 asks only for accuracy against human labels.

### 20. Option-order and format robustness for multiple choice

Whether shuffling options or changing labels changes scores.

- Axis: Grading (`outcome_validity`). Source: Zheng et al. 2023; Alzahrani et al. 2024.
- Measured by: audit and probe.
- Checklist item: `{id: O.b.4, axis: outcome_validity, source: Zheng2023, applies_to: [multiple_choice], text: "Answer options are randomly permuted or the correct-answer position is balanced, and the effect of option order on scores was measured."}`
- Probe: check the answer-key distribution over positions in the dataset with a chi-square test; a skewed key makes a position-biased guesser beat the random baseline, which the current random-guess probe will miss if it guesses uniformly. Add an "always pick the most common key position" exploit probe.

### 21. Incremental predictive validity

Whether the benchmark predicts a real-world outcome measure beyond what general capability already predicts.

- Axis: Adoption (`usefulness`), or Claim. Source: Schaeffer et al. 2025; Salaudeen et al. 2025; Hofmann et al. 2025; Patwardhan et al. 2025.
- Measured by: data. U.3 asks the auditor to find such evidence in the literature; this computes it.
- Procedure: choose reference benchmarks built from real work and present in the Epoch data (GDPval, Remote Labor Index, METR Time Horizons). For a target benchmark, regress the reference's logit scores on ECI, then add the target's logit score and record the partial R² it adds, with a bootstrap interval over models. Report only with at least 15 shared models. The result is honest only for benchmarks whose claimed capability matches the reference (software benchmarks against METR, professional tasks against GDPval), so map each benchmark to at most one reference in its card.

### 22. Human-unit interpretability

Whether scores can be read in a unit people understand, such as human completion time or expert pass rate.

- Axis: Claim (`construct_validity`). Source: Kwa et al. 2025; Rein et al. 2025; Liu et al. 2026.
- Measured by: audit.
- Checklist item: `{id: C.9, axis: construct_validity, source: Kwa2025, applies_to: [all], text: "Tasks carry a human reference measure (expert completion time, expert success rate, or professional grade), so scores can be stated in human terms."}` R.12 asks for a human baseline score; C.9 asks for per-task human measures.

### 23. Datasheet

Whether the dataset has structured documentation of provenance, annotation, license and maintenance.

- Axis: Reproducible (`reporting`). Source: Gebru et al. 2018; Pushkarna et al. 2022.
- Measured by: audit.
- Checklist item: `{id: R.22, axis: reporting, source: Gebru2018, applies_to: [all], text: "A datasheet or data card documents item sources, collection and annotation process (including who annotated and how they were paid), license, intended uses, and maintenance plan."}`

Criteria found in the literature that the current rubric already covers, and so are not listed: dynamic or refreshed items (K.3), held-out splits (K.2), human and random baselines (R.12), explicit construct definition (C.1, C.2), error analysis (C.5), oracle solvability (T.9), versioning (BB.3), the canary-string part of K.1, and frontier-lab and evaluator adoption (U.1, U.2).

## Recommendation

Ranked by how much each would change scores, weighed against how cheaply Bench-Bench can measure it today.

1. **Answer-key error rate (6).** Label errors are the most replicated finding in this literature (Northcutt, MMLU-Redux, platinum benchmarks), they set the true ceiling that Headroom currently takes from a hand-entered number, and the probe runs on the public-item repos already cloned.
2. **Signal-to-noise ratio (1)** in a new Reliability axis. It is the single quantity AI2 found best separates useful from unhelpful benchmarks, and the 18 Epoch files with stderr can compute it now.
3. **Frontier position on the difficulty scale (11).** Epoch's `edi_scores.csv` already holds difficulty and slope for 57 benchmarks, so this gives a better saturation estimate than the linear frontier fit with almost no new code, including for benchmarks without per-model files.
4. **Partial-input and choices-only baseline (7).** It catches a class of shortcut that the zero-call exploit probes cannot, and three independent papers show it is common in multiple-choice benchmarks.
5. **Novelty at the frontier and over model subsets (12).** Perlitz et al. show the current all-models correlation is biased by model spread, so this fixes a known weakness in an existing axis rather than adding a new one.
6. **Statistical power and minimum detectable difference (2).** It turns stderr into a direct statement of whether a benchmark can tell consecutive frontier models apart, and it exposes small benchmarks that the current resolution term only partly catches.
7. **Post-release score drift against general capability (10).** It is the only contamination criterion Bench-Bench can compute from public scores, which matters because the Leak-proof axis is currently all self-report.
8. **Full configuration and per-item results released (R.15 and R.18 in 4 and 14).** Biderman et al. and HAL both find that missing configuration and missing outputs are the main reasons results cannot be reproduced, and these are cheap audit items.
9. **Answer leakage in the task statement (8).** A string-matching probe over the cloned repos is cheap and SWE-Bench+ shows the problem changes headline numbers on a benchmark Bench-Bench already rates.
10. **LLM-judge variance across judges (19).** Generalizability theory shows a single judge caps reliability regardless of item count, which matters for the growing share of judged benchmarks.
