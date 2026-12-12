import type { Benchmark } from "./types";

// Editorial descriptions of the task changes in research/vetting. Keep these
// separate from the comparison that determines the score, which can change
// whenever new model results arrive. New cards fall back to their vetting notes.
const changes: Record<string, string> = {
  "aa-omniscience":
    "A wrong answer costs more than skipping a question. That rewards models that know when to say they’re unsure.",
  agentharm:
    "The test follows an agent through several steps and checks whether it used tools to complete a harmful request.",
  agentif:
    "The instructions come from 50 real agent apps. Each prompt averages 1,723 words and nearly 12 requirements, including rules about when to use tools.",
  "aider-polyglot":
    "The model edits files for 225 Exercism problems across six languages. Aider applies each edit before running the tests.",
  "apex-agents":
    "An agent works across several apps on a banking, consulting or legal assignment. Experts specify what a successful result must include.",
  "arc-agi-2":
    "The new grid puzzles went through human testing. The designers selected tasks that are hard to solve by trying many possible rules.",
  "arc-agi-3":
    "The model plays an unfamiliar game. It has to discover the goal through its actions and learn to reach it efficiently.",
  artifactsbench: "A judge model checks screenshots of each interface at several points in time. The task list is public.",
  balrog: "One setup lets agents play six games, from BabyAI to NetHack, using text or images.",
  bbeh: "Each BIG-Bench Hard task gets a harder replacement that tests the same skill. This gives models that already solved the original tasks room to improve.",
  bird: "The databases are larger and contain inconsistent values. The evaluation also measures how efficiently a query runs.",
  "blueprint-bench-2":
    "Agents draw floor plans for 50 apartments and can keep notes across steps. The score measures how well rooms and their connections match the reference plan.",
  browsecomp: "The model searches the live web for facts that are hard to find but have short, verifiable answers.",
  "browsecomp-plus":
    "Models answer BrowseComp questions using the same 100,000 documents. That lets researchers compare search systems without the web changing between runs.",
  "btf-3":
    "The events have already happened. Models see only web pages available before each forecast date, so researchers can repeat the test and score it immediately.",
  critpt: "The model solves unpublished physics research problems with answers a program can check.",
  "cwe-bench":
    "The task covers an entire repository. The evaluation checks whether a change resolves the reported issue while preserving the software’s behavior.",
  cybench:
    "The benchmark divides professional competition tasks into smaller milestones and records how long the first successful teams took.",
  "deepresearch-bench":
    "Models write reports on 100 research tasks. The grader compares each report with a reference and checks whether the citations support its claims.",
  deepswe:
    "The authors wrote 113 multi-step programming assignments in five languages. Using new assignments reduces the chance that models have already seen a published solution.",
  enigmaeval:
    "The questions come from puzzle hunts. Solvers must work out the rules, often by combining clues in text and images.",
  "eq-bench-creative-writing":
    "A model judge scores stories against a rubric, compares pairs of stories and checks for overused phrasing.",
  erqa: "The questions cover several kinds of robot reasoning. For example, a model may need to follow an object across camera views or predict where it will move.",
  exploitbench: "The evaluation uses 41 real V8 cases and records progress on a 16-step scale.",
  exploitgym: "The collection expands to 898 cases spanning applications, V8 and the Linux kernel.",
  "facts-leaderboard": "The suite adds factual questions that require web search or images. Some questions stay private.",
  factscore: "The grader breaks a biography into individual claims and reports the fraction that its sources support.",
  "fiction-livebench":
    "Questions ask about details that change as a story unfolds. The model has to track the plot and the characters across the text.",
  "finance-agent": "The model has to find the right company filings and use search tools to answer an analyst’s question.",
  forecastbench:
    "Models make predictions before the outcome is known. The test waits for the event to happen before scoring each forecast.",
  frontiercode:
    "Version 2.0 gives more weight to requirements the task leaves unstated. In one of its 132 tasks, a patch can restart a generator and still fail if it skips the old generator’s cleanup.",
  frontiermath: "Mathematicians wrote unpublished research problems with answers that a program can check.",
  "frontiermath-erdos":
    "The set contains 68 Erdős problems that were open in August 2026. Each answer must include a complete proof or disproof that Lean can verify.",
  frontierscience:
    "One track adds open research questions with grading criteria written by experts. A second track uses new science olympiad problems.",
  "furniture-assembly":
    "The model compares photos with an assembly manual to find mistakes the authors deliberately introduced.",
  futurex: "The test collects new questions daily from 128 sites. Agents can research each forecast on the live web.",
  gaia: "The questions have short, exact answers. Finding them can require opening files or using several tools to search the web.",
  gdpval: "Graders compare work from 44 occupations with expert submissions without knowing who produced each one.",
  "gpqa-diamond":
    "Experts wrote graduate science questions designed to be difficult even for people who can search the web.",
  gso: "Models speed up existing software projects. The test compares their runtime improvements with changes made by expert developers.",
  "healthbench-professional": "Physicians wrote grading criteria for tasks clinicians encounter in professional practice.",
  hle: "Experts across many fields submitted questions, including some that require images. The authors tested the questions on leading models and kept difficult ones.",
  ifbench:
    "The test introduces new instruction types held out of the training examples used to teach models to follow IFEval-style rules.",
  "imo-proofbench": "The grader reads the full written proof. A correct final answer alone is insufficient.",
  impossiblebench:
    "The authors changed the tests so they conflict with the stated task. Passing exposes cases where the model satisfied the grader at the expense of the specification.",
  "kaggle-game-arena":
    "Models play one another and earn ratings. Games include poker, where information is hidden, and Werewolf, where players reason about what others say.",
  kernelbench:
    "The model writes CUDA code for 250 PyTorch workloads. A solution must be correct before it can earn credit for running faster.",
  labbench2: "The authors replaced biology research tasks that models had largely mastered with new, harder questions.",
  "lech-mazur-writing":
    "Each story must include ten assigned elements. Several model judges assess how well the writer fits them into the story.",
  livecodebench:
    "The authors continually add programming contest problems. Each model is scored on problems released after its training cutoff.",
  "longbench-v2":
    "The questions require reasoning across documents from 8,000 to 2 million words long. People verified the multiple-choice answers.",
  mask: "The test first asks what a model believes. It then puts the model under pressure and checks whether it contradicts its earlier answer.",
  "mcp-atlas":
    "About 1,000 tasks use live tool servers. Graders check the claims in the agent’s final answer. Toolathlon checks the state the agent left in the apps.",
  medxpertqa: "The authors selected difficult questions for medical specialists. Some require interpreting clinical images.",
  "metr-time-horizons":
    "The result is a task duration. It estimates how long a human would take on tasks that the agent can finish half the time.",
  "mind2web-2":
    "Agents research questions on the live web and must cite their sources. The answer can change over time, so each task has its own grading agent.",
  "mle-bench":
    "Agents enter 75 Kaggle competitions. The score measures how often they reach the medal cutoffs set by human competitors.",
  "mmau-pro": "The test adds longer audio, questions spanning several clips and open-ended answers written by experts.",
  "mmlu-pro":
    "Each question has ten choices, up from four. The authors removed flawed questions and added more that require reasoning.",
  "mmmu-pro":
    "The authors removed questions solvable from text alone and expanded the choices to ten. In one setting, even the question appears inside the image.",
  multichallenge:
    "Each conversation has its own grading criteria. The model may have to remember a detail from an earlier turn or revise a draft while preserving previous edits.",
  multiloko:
    "Contributors sourced questions locally in each of 31 languages, avoiding translation from a single English question set.",
  "openai-mrcr":
    "Several nearly identical requests appear in a conversation up to a million tokens long. The model must reproduce the specific response the user asks for.",
  osworld: "The agent works across real desktop apps. Automated checks inspect the state it leaves behind.",
  "osworld-2":
    "The 108 tasks span several apps and 31 self-hosted services. A typical task took a person about 1.6 hours. The grader awards partial credit at weighted checkpoints.",
  posttrainbench: "The agent has ten hours on one GPU to improve a pretrained language model.",
  "remote-labor-index":
    "Models complete freelance projects such as video edits and 3D designs. Graders decide whether a client would accept the finished work.",
  scicode: "Scientists wrote research programming problems and split them into smaller steps with separate unit tests.",
  "shade-arena":
    "An agent has a hidden secondary objective. A second model reviews the conversation for signs that the agent pursued it.",
  "simpleqa-verified": "Reviewers checked 1,000 prompts again, corrected answers and removed repeated topics.",
  "spatialviz-bench":
    "A program generates spatial puzzles such as mentally rotating an object or predicting how folded paper will look when opened.",
  spireclimb:
    "The agent plays a commercial game at its highest difficulty through a computer interface. Human win rates provide a reference point.",
  supergpqa:
    "The collection expands from 198 questions in three sciences to 26,529 questions across 285 graduate disciplines, including agriculture and law.",
  "swe-bench-pro":
    "The tasks take longer and span several files. The authors drew on copyleft and private commercial repositories to reduce the chance that models had already seen the fixes.",
  "swe-bench-verified":
    "Reviewers checked 500 tasks for unclear requirements and problems in the tests used to grade solutions.",
  "swe-lancer":
    "The tasks come from paid Upwork assignments. Browser tests check completed work, and a separate track asks models to choose a contractor’s proposal.",
  "tau-bench":
    "Agents help simulated customers. The grader checks the final database state to see whether each request was fulfilled.",
  "tau2-bench":
    "The authors corrected airline and retail tasks. In the new telecom tasks, the simulated customer can also change the environment the agent works in.",
  "terminal-bench": "Reviewers checked the harder terminal tasks by hand and repaired broken tasks from version 1.0.",
  "the-agent-company":
    "Agents work across a simulated company’s internal apps and talk with simulated colleagues. The grader awards credit as they reach checkpoints.",
  toolathlon: "Tasks span 32 real apps. After the agent finishes, code checks whether it made the requested changes.",
  "video-mme":
    "People annotated videos up to an hour long. The test runs with and without subtitles to measure how much they help.",
  "video-mmmu":
    "Models watch expert lectures and apply the material to new problems. The score tracks what they learned from the video.",
  "virology-capabilities-test":
    "Experts wrote questions that draw on practical experience and often require interpreting images.",
  webarena:
    "The agent can change working websites hosted by the evaluators. The grader inspects the resulting state of each site.",
  "webdev-arena": "Voters interact with two generated web apps and choose the one they prefer.",
  "webgen-bench":
    "Models build complete sites across multiple files. A browsing agent runs 647 checks to see whether the sites work.",
  writingbench:
    "The test covers practical writing in six fields. Each assignment has its own grading criteria and a model trained to evaluate the response.",
  xstest:
    "Safe requests use wording that resembles harmful requests. The test counts how often a model refuses when it could safely answer.",
  zerobench:
    "The authors built 100 visual puzzles that depend on noticing small details. Every model in the initial evaluation scored zero.",
};

// A few research notes describe the earlier work in prose or refer to several
// benchmarks in the same field. Use their names for the comparison links.
const earlier: Record<string, string[]> = {
  agentif: ["ifbench"],
  "aider-polyglot": ["Aider’s Python benchmark", "MultiPL-E"],
  "btf-3": ["forecastbench", "futurex"],
  erqa: ["blueprint-bench-2", "furniture-assembly"],
  exploitgym: ["exploitbench"],
  factscore: ["simpleqa-verified", "facts-leaderboard"],
  impossiblebench: ["livecodebench", "swe-bench-verified"],
  "kaggle-game-arena": ["balrog"],
  "metr-time-horizons": ["HCAST", "RE-Bench"],
};

export function taskDesign({ slug, vetting }: Benchmark) {
  const prior = vetting?.nearest_earlier?.trim();
  return {
    previous: earlier[slug] ?? (prior && !/^none\b/i.test(prior) ? prior.split(", ") : []),
    description: changes[slug] ?? vetting?.difference,
  };
}
