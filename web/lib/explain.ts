import type { AxisScore, Benchmark, Leaderboard } from "./types";

/** One plain sentence on what each axis checks, and one on how. */
export const AXIS_DOCS: Record<string, { what: string; how: string }> = {
  outcome_validity: {
    what: "When the grader says a task passed, was it actually solved?",
    how: "We read the grading code and check that the scoring rule is stated, that empty or trivial answers fail, that grading errors were measured and that models can't game the grader.",
  },
  task_validity: {
    what: "Are the tasks correct, solvable and kept apart from the answers?",
    how: "We check for wrong labels, broken environments, unpinned dependencies and answers the agent can read.",
  },
  construct_validity: {
    what: "Does it measure the skill it claims to?",
    how: "We check that the authors define the skill, pick tasks that cover it and study why models fail.",
  },
  reporting: {
    what: "Can someone else rerun it and make sense of the numbers?",
    how: "We look for open code and data, error bars, baselines and documented limitations. Counts half.",
  },
  discriminative_power: {
    what: "Is there room left above today's best models?",
    how: "We place the benchmark on the same strength scale as the models and project where today's frontier lands on it, and how soon it reaches the top.",
  },
  reliability: {
    what: "Are its scores precise enough to rank today's models?",
    how: "We compare how far apart recent models score with how uncertain each score is, and check whether the ranking holds up if the benchmark were rerun.",
  },
  novelty: {
    what: "Does it tell you something earlier benchmarks don't?",
    how: "We compare it with earlier benchmarks that still have room left, after removing what overall model strength explains. Only agreement that remains counts as overlap.",
  },
  usefulness: {
    what: "Do labs and evaluators actually use it?",
    how: "We look for it in recent model cards and independent trackers, count models with public scores and citations, and check that it is still run and maintained.",
  },
  contamination: {
    what: "Will its answers stay out of training data?",
    how: "We look for a private test set, refreshed questions and contamination checks, and test whether models released later score higher than their strength predicts. Counts half.",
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

const pct = (x: number | null | undefined) => (x === null || x === undefined ? "–" : `${Math.round(x * 100)}%`);

/** One short line on where this benchmark's number came from. */
export function explainAxis(b: Benchmark, key: string): string {
  const a = axisOf(b, key);
  if (!a) return "";
  const d = a.detail ?? {};
  if (key === "novelty") {
    if (a.score === null) return "No other benchmark shares enough models with it to compare.";
    if (!d.nearest) return "No earlier benchmark with room left overlaps with it.";
    return `Closest earlier benchmark: ${d.nearest.name}. Beyond overall strength, they agree ${Math.round(Math.max(0, d.nearest.r) * 100)}%.`;
  }
  if (key === "discriminative_power") {
    if (a.score === null) return "Not enough public model scores yet.";
    if (d.method === "curve") {
      const exp = Math.round((d.expected_frontier ?? 0) * 100);
      if ((d.months_to_90 ?? 1) <= 0.5) return `Today's best models would score about ${exp}% of the possible range, so little room is left.`;
      return `Today's best models would score about ${exp}% of the possible range, reaching 90% in about ${Math.round(d.months_to_90)} months at the current pace.`;
    }
    return `Best model: ${Math.round((d.best ?? 0) * 100)}, out of ${Math.round((d.ceiling ?? 1) * 100)} possible.`;
  }
  if (key === "reliability") {
    if (a.score === null) return "Needs error bars or the number of questions, and neither is known for this benchmark yet.";
    const parts = [];
    if (typeof d.snr === "number") parts.push(`Recent models are spread ${d.snr.toFixed(1)}× wider than their error bars.`);
    if (typeof d.rank_stability === "number") parts.push(`A rerun would keep ${Math.round(d.rank_stability * 100)}% of the top-ten ordering.`);
    if (d.stderr_source === "estimated from item count") parts.push("Error bars estimated from the number of questions.");
    return parts.join(" ");
  }
  const passN = d.pass ?? 0;
  const counted = passN + (d.fail ?? 0) + (d.unverifiable ?? 0);
  if (!counted) return "Couldn't be checked from public information.";
  return `${passN} of ${counted} checks pass.`;
}
