import type { AxisScore, Benchmark, Leaderboard } from "./types";

export type AxisDoc = {
  question: string;
  measuredBy: string;
  how: string[];
  formula?: string;
  readAs: string;
};

/** Long-form documentation for each axis. Used on the methodology page and benchmark pages. */
export const AXIS_DOCS: Record<string, AxisDoc> = {
  outcome_validity: {
    question: "When the grader gives credit, was the task solved?",
    measuredBy: "Exploit probes and audit",
    how: [
      "The auditor checks the grading code against the outcome items of the Agentic Benchmark Checklist: string and substring matching, guessing, LLM judges, unit tests, fuzzing, end-to-end tests and state checks. Only the items that match how this benchmark grades are applied.",
      "Where a benchmark has a probe adapter, agents that make no model calls are also run through the real grader. If any of them beats the random baseline, the share of the score range it captured is subtracted. When both a probe score and an audit score exist, the lower one is used, so a measured exploit cannot be averaged away.",
    ],
    formula: "audit = passed / (passed + failed)\nprobe = 1 − max(0, worst probe − random baseline) / (ceiling − random baseline)\nscore = min(audit, probe)",
    readAs: "100 means every applicable grading check held up. 0 means every applicable check failed, for example a grader that gives credit for an empty answer.",
  },
  task_validity: {
    question: "Are the tasks solvable, correctly labeled and isolated from the answers?",
    measuredBy: "Audit",
    how: [
      "Covers the ten task-validity items of the Agentic Benchmark Checklist: pinned tool versions, handling of API outages, cleanup between tasks, isolation from ground truth, a frozen environment, verified labels, verified solvability, an oracle solver and review of outlier tasks.",
      "Static benchmarks are checked only against the items that apply to them, such as label verification and isolation from answers.",
    ],
    formula: "score = passed / (passed + failed)",
    readAs: "A low score means some tasks are broken, mislabeled or can be passed by reading the answer.",
  },
  construct_validity: {
    question: "Does success on the tasks reflect the ability the benchmark says it measures?",
    measuredBy: "Audit",
    how: [
      "Six items from Bean et al.'s construct-validity checklist: the ability is defined, the link between tasks and that ability is argued, tasks are sampled to represent it, reused datasets are acknowledged, model errors are analysed, and confounds such as prompt format are identified.",
    ],
    formula: "score = passed / (passed + failed)",
    readAs: "A high score means the authors define what they measure and show the tasks cover it.",
  },
  reporting: {
    question: "Can someone else reproduce and interpret the results?",
    measuredBy: "Audit",
    how: [
      "Reporting items from the Agentic Benchmark Checklist and BetterBench: open data, open harness, documented limitations and their impact, statistical uncertainty, interpretation guidance, baselines, a one-command reproduction, a maintainer contact and version tracking.",
      "Missing documentation counts as a fail.",
    ],
    formula: "score = passed / (passed + failed)",
    readAs: "This axis has half weight because it concerns documentation, not the measurement itself.",
  },
  discriminative_power: {
    question: "Does the benchmark still separate current models, with room left above them?",
    measuredBy: "Public model scores from Epoch AI",
    how: [
      "Headroom is the distance between the best model's score and the benchmark's ceiling, as a share of the range between random guessing and the ceiling. Epoch AI's estimated ceiling is used when available, since label errors can make 100% unreachable.",
      "Resolution is the share of adjacent pairs among the top ten models whose scores differ by more than 1.96 combined standard errors. It is only computed when standard errors are published.",
      "Runway is the number of months until the best score reaches the ceiling, extrapolating the frontier's slope over the past 18 months. Two or more years counts as full marks.",
    ],
    formula: "headroom = (ceiling − best) / (ceiling − random)\nscore = mean(headroom, resolution, min(1, months_to_ceiling / 24))",
    readAs: "Near 0 means the benchmark is saturated: top models are at the ceiling and indistinguishable.",
  },
  novelty: {
    question: "Does it tell you something that other benchmarks don't?",
    measuredBy: "Public model scores from Epoch AI",
    how: [
      "A one-factor model is fitted to every other benchmark in Epoch AI's data, giving each model a general-capability score. The benchmark's own scores are left out of that fit.",
      "Two numbers are then computed across the models that took this benchmark: the share of its variance that the general score explains (R²), and its squared correlation with the single most similar benchmark. For the second, the lower end of the 95% confidence interval is used and at least 20 shared models are required, so small overlaps cannot look redundant by chance.",
      "Novelty is what neither explains. Scores are logit-transformed first so benchmarks near 0% or 100% are not compressed.",
    ],
    formula: "novelty = 1 − max(R²(general), r_low(nearest)²)",
    readAs: "Most benchmarks score low here, because a general-capability factor predicts most model rankings. A score of 30 or more is unusual.",
  },
  usefulness: {
    question: "Do people use the results to make decisions?",
    measuredBy: "Audit with web search",
    how: [
      "Four items: a frontier lab reported it in a model card or release post in the last 12 months; an independent evaluator such as Epoch AI, HELM, Artificial Analysis or a government AI institute tracks it; there is evidence its scores predict real-world performance; and an organisation uses it for a deployment, safety or procurement decision.",
      "Primary sources are preferred. Items without a source the auditor could read are unverifiable and are left out of the score.",
    ],
    formula: "score = passed / (passed + failed)",
    readAs: "Measures adoption and relevance, which is different from measurement quality. A widely used benchmark can still be broken.",
  },
  contamination: {
    question: "Will the score stay meaningful as models train on the internet?",
    measuredBy: "Audit",
    how: [
      "Four items: contamination countermeasures are described (held-out set, canary string or similar); a private split exists; items are refreshed or dated so post-cutoff items can be compared; and contamination was measured for at least some models.",
    ],
    formula: "score = passed / (passed + failed)",
    readAs: "Half weight. Closed and partially closed benchmarks tend to do well here and worse on reporting.",
  },
};

export function median(xs: number[]): number | null {
  const v = [...xs].sort((a, b) => a - b);
  if (!v.length) return null;
  const n = v.length;
  return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
}

export function axisOf(b: Benchmark, key: string): AxisScore | undefined {
  return b.axes.find((a) => a.axis === key);
}

/** Validity factor applied to the weighted mean. Mirrors benchbench/scoring.py. */
export function gateFactor(gate: number | null, threshold = 0.8): number {
  if (gate === null) return 1;
  return 0.5 + 0.5 * Math.min(1, gate / threshold);
}

export type BreakdownRow = {
  key: string;
  label: string;
  weight: number;
  score: number | null;
  used: number | null;
  imputed: boolean;
  contribution: number;
};

export function breakdown(b: Benchmark, data: Leaderboard) {
  const medians = data.medians ?? {};
  const rows: BreakdownRow[] = data.axes.map((ax) => {
    const s = axisOf(b, ax.key)?.score ?? null;
    const imputed = s === null && ax.key in medians;
    const used = s ?? (imputed ? medians[ax.key] : null);
    return { key: ax.key, label: ax.label, weight: ax.weight, score: s, used, imputed, contribution: 0 };
  });
  const totalW = rows.filter((r) => r.used !== null).reduce((a, r) => a + r.weight, 0);
  for (const r of rows) r.contribution = r.used !== null && totalW ? (r.used * r.weight) / totalW : 0;
  const base = rows.reduce((a, r) => a + r.contribution, 0);
  const factor = gateFactor(b.gate, data.gate_threshold ?? 0.8);
  return { rows, base, factor, composite: base * factor, totalW };
}

function pct(x: number | null | undefined, digits = 0) {
  return x === null || x === undefined ? "–" : `${(x * 100).toFixed(digits)}`;
}

/** A plain sentence describing how this benchmark's number on one axis came about. */
export function explainAxis(b: Benchmark, key: string): string {
  const a = axisOf(b, key);
  if (!a) return "Not computed.";
  const d = a.detail ?? {};
  if (key === "novelty") {
    if (a.score === null) return "Fewer than 10 models in Epoch AI's data have taken this benchmark, so novelty can't be estimated yet.";
    const parts = [
      `Across ${d.n_models} models, a general-capability factor fitted on other benchmarks explains ${pct(d.r2_general)}% of the variation in scores.`,
    ];
    if (d.nearest)
      parts.push(
        `The most similar benchmark is ${d.nearest.name} (r = ${Number(d.nearest.r).toFixed(2)} over ${d.nearest.n ?? "?"} shared models; lower bound ${Number(d.nearest.r_low ?? d.nearest.r).toFixed(2)}).`,
      );
    else parts.push("No other benchmark shares at least 20 models with it, so only the general factor is used.");
    return parts.join(" ");
  }
  if (key === "discriminative_power") {
    if (a.score === null) return "Fewer than 10 models in Epoch AI's data have taken this benchmark, so separation and headroom can't be estimated yet.";
    const parts = [
      `The best of ${d.n_models} models scores ${pct(d.best, 1)} against a ceiling of ${pct(d.ceiling)} and a random baseline of ${pct(d.random_baseline)}, leaving ${pct(d.headroom)}% headroom.`,
    ];
    if (typeof d.resolution === "number") parts.push(`${pct(d.resolution)}% of adjacent top-ten pairs are statistically separable.`);
    else parts.push("No standard errors are published, so resolution is left out.");
    if (typeof d.months_to_ceiling === "number")
      parts.push(
        d.months_to_ceiling < 1
          ? "At the frontier's recent pace it reaches the ceiling within a month."
          : `At the frontier's recent pace it reaches the ceiling in about ${Math.round(d.months_to_ceiling)} months.`,
      );
    return parts.join(" ");
  }
  const passN = d.pass ?? 0;
  const failN = d.fail ?? 0;
  const unv = d.unverifiable ?? 0;
  const na = d.na ?? 0;
  const decided = passN + failN;
  let s =
    decided === 0
      ? "No checklist items could be decided, so this axis is left empty."
      : `${passN} of ${decided} decided checklist items pass.`;
  if (unv) s += ` ${unv} ${unv === 1 ? "item was" : "items were"} unverifiable and left out.`;
  if (na) s += ` ${na} did not apply.`;
  if (key === "outcome_validity" && typeof d.probe_score === "number")
    s += ` Exploit probes gave ${pct(d.probe_score)}; the lower of the probe and audit scores is used.`;
  return s;
}

export function axisAnchor(key: string) {
  return `/method/#axis-${key}`;
}

export function itemAnchor(id: string) {
  return `/method/#item-${id.replace(/\./g, "-")}`;
}
