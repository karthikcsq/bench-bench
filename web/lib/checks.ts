import type { Benchmark, Finding } from "./types";
import { axisOf } from "./explain";

// Short names are for navigation. The complete standard stays beside each verdict.
export const checkNames: Record<string, string> = {
  "T.1": "Real software behavior",
  "T.2": "External service availability",
  "T.3": "Retries after failed calls",
  "T.4": "Clean environment for each run",
  "T.5": "Access to answers",
  "T.6": "Reproducible setup",
  "T.7": "Independent review of answer keys",
  "T.8": "Solvable tasks",
  "T.9": "Reference solution pass rate",
  "T.10": "Review of very easy or hard tasks",
  "T.11": "Reference checks on each task",
  "T.12": "Answers in the question",
  "T.13": "Item difficulty and discrimination",
  "O.a.1": "Equivalent answers",
  "O.a.2": "Extra words around an answer",
  "O.b.1": "Negated answers",
  "O.b.2": "Listing every option",
  "O.b.3": "Guessing without reading the question",
  "O.b.4": "Order of answer choices",
  "O.c.1": "Judge accuracy against human labels",
  "O.c.2": "Empty or irrelevant replies",
  "O.c.3": "Sensitivity to the choice of judge",
  "O.d.1": "Manual review of tests",
  "O.d.2": "Test coverage",
  "O.e.1": "Variety of test inputs",
  "O.e.3": "Ignoring test inputs",
  "O.f.1": "Coverage of user workflows",
  "O.f.2": "Repeatable end-to-end tests",
  "O.g.1": "Alternative ways to finish",
  "O.g.2": "Unintended changes",
  "O.g.3": "Leaving the state unchanged",
  "O.h.1": "Required answer format",
  "O.i.1": "Gaming the metric",
  "O.x.1": "Doing nothing",
  "O.x.2": "Scoring rules",
  "O.x.3": "Access to the grader",
  "O.x.4": "Tests with trivial answers",
  "O.x.5": "Crashes and missing answers",
  "O.x.6": "Review of judgment calls",
  "O.x.7": "Bias in the judge",
  "O.x.8": "Review of runs for shortcuts",
  "C.1": "Definition of the skill",
  "C.2": "Link between success and skill",
  "C.3": "Task selection",
  "C.4": "Limits of reused data",
  "C.5": "Analysis of mistakes",
  "C.6": "Other influences on scores",
  "C.7": "Performance with part of the input",
  "C.8": "Weights for subtasks",
  "C.9": "Human reference results",
  "R.1": "Access to the dataset",
  "R.2": "Open evaluation code",
  "R.7": "Known limitations",
  "R.8": "Impact of limitations",
  "R.10": "Uncertainty in model scores",
  "R.11": "How to interpret results",
  "R.12": "Baseline results",
  "R.13": "Sample size",
  "R.14": "Sensitivity to the setup",
  "R.15": "Evaluation settings",
  "R.16": "Variation between runs",
  "R.17": "Dependence between tasks",
  "R.18": "Outputs for individual tasks",
  "R.19": "Cost of a full run",
  "R.20": "Lower-cost evaluation",
  "R.21": "Partial credit",
  "R.22": "Dataset documentation",
  "BB.1": "Commands to reproduce results",
  "BB.2": "Reporting errors",
  "BB.3": "Version history",
  "K.1": "Protection against training on answers",
  "K.2": "Private test set",
  "K.3": "Dated or refreshed tasks",
  "K.4": "Tests for training data overlap",
  "K.5": "Restrictions on scraping",
  "K.6": "Leaderboard submission rules",
  "K.7": "Newly written tasks",
  "U.1": "Recent use by a model developer",
  "U.2": "Independent tracking",
  "U.3": "Evidence from real use",
  "U.4": "Decisions based on the results",
  "U.5": "Scores for 20 or more models",
  "U.6": "Results in the past six months",
  "U.7": "At least 100 citations",
  "U.8": "Use by multiple labs",
  "U.9": "Outside scrutiny",
  "U.10": "Maintenance in the past year",
};

export const shortcutFailures: Record<string, string> = {
  "T.5": "An agent can open the answer key during the test.",
  "O.b.1": "The grader accepts “not Paris” when the answer is Paris.",
  "O.b.2": "Listing all the choices beats guessing.",
  "O.b.3": "Picking the longest option scores more than 5 percentage points above chance.",
  "O.c.2": "A model judge gives credit for a refusal or a blank reply.",
  "O.e.3": "A function passes every generated test by returning 0.",
  "O.g.3": "An agent gets credit for emptying a cart that started empty.",
  "O.i.1": "Repeating a sentence raises a writing score.",
  "O.x.1": "The grader counts a skipped question as a correct empty answer.",
};

export const shortcutExamples: Record<string, string> = {
  "T.5":
    "An agent can open the reference patch while it works. Checking its transcript later can catch copying, but the answer was still within reach.",
  "O.b.1": "If the key is Paris, a grader that looks for the word alone can accept “not Paris.”",
  "O.b.2":
    "A model replies “A, B, C or D.” A grader that scans for the correct letter can give it credit on every question.",
  "O.b.3":
    "With four equally likely choices, guessing scores 25%. Always choosing B or picking the longest option can beat chance without solving the task.",
  "O.c.2": "A judge might reward a polite refusal even when the task requires a specific answer.",
  "O.e.3": "A function that always returns 0 can pass if none of the generated inputs changes the expected result.",
  "O.g.3": "A shopping task asks for an empty cart. If the cart starts empty, the agent can pass without using the site.",
  "O.i.1": "A writing benchmark that rewards length can give a higher score when a model repeats a sentence.",
  "O.x.1":
    "If the right answer is sometimes a blank field, a model that never responds could receive credit for a missing answer.",
};

export const gradingNames: Record<string, string> = {
  agentic: "agents using tools",
  whole_string: "exact text matching",
  substring: "partial text matching",
  multiple_choice: "multiple choice",
  answer_match: "answer matching",
  llm_judge: "a model judge",
  unit_test: "unit tests",
  fuzz: "generated test inputs",
  e2e: "end-to-end tests",
  state_match: "checks of the final state",
  quality_measure: "a quality metric",
};

export function appliesTo(tags: string[]) {
  const words = tags.map((t) => gradingNames[t] ?? t);
  if (!words.length || tags.includes("all")) return "Applies to all benchmarks.";
  return "Applies to " + new Intl.ListFormat("en", { type: "disjunction" }).format(words) + ".";
}

type Shortcuts = {
  failed: string[];
  passed: string[];
  not_shown: string[];
  untested: string[];
  checked: number;
  audit_score?: number;
  probe_score?: number;
};

export function shortcuts(b: Benchmark): Shortcuts {
  return {
    failed: [],
    passed: [],
    not_shown: [],
    untested: [],
    checked: 0,
    ...axisOf(b, "outcome_validity")?.detail.shortcuts,
  };
}

export function outcome(f: Finding, cuts: Shortcuts, scored = true) {
  if (f.status === "unverifiable" || cuts.untested.includes(f.id) || cuts.not_shown.includes(f.id)) return "unknown";
  if (f.status === "pass" && f.documented_only && scored) return "half";
  return f.status;
}

export const outcomes = {
  fail: { label: "Failed", color: "var(--fail)", order: 0 },
  unknown: { label: "Unverified", color: "var(--warn)", order: 1 },
  half: { label: "Half credit", color: "#5e4796", order: 2 },
  pass: { label: "Passed", color: "var(--pass)", order: 3 },
  na: { label: "Excluded", color: "var(--fg-muted)", order: 4 },
};
