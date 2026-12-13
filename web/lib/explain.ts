import type { AxisScore, Benchmark, Leaderboard } from "./types";

/** One plain sentence on what each axis checks, and one on how. */
export const AXIS_DOCS: Record<string, { what: string; how: string }> = {
  outcome_validity: {
    what: "When the grader marks a task as passed, was it solved?",
    how: "The checks ask whether the scoring rule is written down, whether an empty answer can score, whether anyone measured how often the grader is wrong and whether models can game it.",
  },
  task_validity: {
    what: "Are the tasks correct and solvable, with the answers kept from the model?",
    how: "The checks look for wrong answer keys, broken or unpinned environments and answers the model can reach.",
  },
  construct_validity: {
    what: "Does it measure the skill it claims to?",
    how: "The checks look for a definition of the skill, an account of how tasks were chosen and an analysis of why models fail.",
  },
  reporting: {
    what: "Can someone else rerun it and read the numbers correctly?",
    how: "The checks look for open code and data, error bars, baselines and written-up limitations. Half weight in the Rating.",
  },
  discriminative_power: {
    what: "How much room is left above today's best models?",
    how: "Where data permits, a fitted curve estimates how leading models would score and how long it could take to reach 90% of the usable range.",
  },
  reliability: {
    what: "Are its scores precise enough to rank today's models?",
    how: "Compares the gaps between recent models with the error bar on each score, and varies published scores to estimate how often the ranking holds.",
  },
  novelty: {
    what: "Does it tell you something earlier benchmarks don't?",
    how: "Compares its results with earlier benchmarks that still have room left, after removing the part explained by overall model strength.",
  },
  usefulness: {
    what: "Do labs and evaluators use it?",
    how: "We combine evidence of use and maintenance with the age of the newest matched model and coverage of leading models in the same area.",
  },
  contamination: {
    what: "Will its answers stay out of training data?",
    how: "The checks look for a private test set, refreshed questions and contamination tests. Models released after the benchmark are also tested for scoring higher than their strength predicts. Half weight in the Rating.",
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

export function gateFactor(gate: number | null, threshold = 0.8): number {
  if (gate === null) return 1;
  return 0.5 + 0.5 * Math.min(1, gate / threshold);
}

export function breakdown(b: Benchmark, data: Leaderboard) {
  const medians = data.medians ?? {};
  const rows = data.axes.map((ax) => {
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

export const points = (x: number, digits = 1) => (100 * x).toFixed(digits).replace(/\.0+$/, "");
export const percent = (x: number) => points(x) + "%";
export const corr = (x: number | null | undefined) => (x == null ? "–" : x.toFixed(3));
export const months = (x: number) => (x > 0 && x < 0.1 ? "under 0.1 months" : `${Number(x.toFixed(1))} months`);
export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Also used by the leaderboard tooltips. State the evidence, including when it is weak. */
export function explainAxis(b: Benchmark, key: string): string {
  const a = axisOf(b, key);
  if (!a) return "";
  const d = a.detail;
  if (a.score === null) {
    const reason = b.decisions?.find(
      (x) =>
        x.topic ===
        ({ reliability: "Reliable", discriminative_power: "Headroom", novelty: "Novelty" } as Record<string, string>)[key],
    );
    return reason?.text ?? "There is too little evidence to score this part.";
  }
  if (key === "novelty") {
    const near = d.nearest;
    if (d.method === "catalog") {
      if (near?.similarity === 0)
        return "No eligible design shares a grading method or task type. This is a catalog estimate.";
      return near
        ? `Task type and grading put ${near.name} closest at ${percent(near.similarity)} similarity. This is a catalog estimate.`
        : "No comparable benchmark qualified in this area. The catalog gives full credit by default.";
    }
    if (!near && d.considered === 1)
      return "The only eligible comparison showed no positive correlation after adjusting for model strength.";
    if (!near)
      return d.considered
        ? `None of the ${count(d.considered, "comparison")} showed a positive correlation after adjusting for model strength.`
        : "Every benchmark with enough shared models was excluded by date or saturation. Full credit follows by default.";
    if (near.r_low == null) return `The closest match in the available scores is ${near.name}.`;
    if (near.r_low === 0)
      return `Even the strongest match, ${near.name} (${near.n} shared models), is too uncertain to cost points.`;
    return `Overlap with ${near.name} across ${near.n} shared models costs ${points(1 - a.score, 2)} points after adjusting for model strength.`;
  }
  if (key === "discriminative_power") {
    if (d.method === "arena")
      return `The Elo leader has a ${percent(d.win_rate_vs_5th)} chance of beating fifth place. This measures separation at the top.`;
    if (d.method === "curve") {
      const pace =
        d.months_to_90 == null
          ? "The recent trend is inconclusive."
          : d.months_to_90 === 0
            ? "The estimate already reaches the 90% threshold."
            : `At the recent pace, reaching 90% would take ${months(d.months_to_90)}.`;
      return `The fitted curve puts leading models at ${percent(d.expected_frontier)} of the usable range. ${pace}`;
    }
    const room = d.room ?? d.headroom;
    if (room == null || d.best == null) return "Based on the available model results.";
    const extra = [d.resolution != null && "separation", d.months_to_ceiling != null && "time to the ceiling"].filter(
      Boolean,
    );
    return `The best result of ${percent(d.best)} leaves ${percent(room)} of the usable range.${extra.length ? " The score also includes " + extra.join(" and ") + "." : ""}`;
  }
  if (key === "reliability") {
    if (d.mdd == null) return "Based on the available error estimates.";
    const unit = d.method === "arena" ? `${d.mdd.toFixed(1)} Elo` : `${points(d.mdd)} points`;
    const gap =
      d.frontier_gap != null
        ? ` The typical record improved by ${d.method === "arena" ? d.frontier_gap.toFixed(1) + " Elo" : points(d.frontier_gap) + " points"}.`
        : "";
    return `A gap of about ${unit} is needed to tell two models apart.${gap}`;
  }
  if (d.pass == null) return "";
  const half = d.documented_only ?? 0;
  const total = d.pass + d.fail + d.unverifiable;
  const summary = [
    `${d.pass - half} full`,
    half && `${half} half`,
    d.fail && `${d.fail} failed`,
    d.unverifiable && `${d.unverifiable} unverified`,
  ].filter(Boolean);
  const extra = d.model_weight ? " · Includes model results" : d.drift ? " · Includes change after release" : d.probe_score != null ? " · Includes grader tests" : "";
  return `${count(total, "scored check")} · ${summary.join(" · ")}${extra}`;
}
