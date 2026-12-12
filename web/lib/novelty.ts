import type { AxisScore, ModelScore } from "./types";
import { count, points } from "./explain";

export type Comparison = {
  name: string;
  n: number;
  r_raw: number | null;
  r: number | null;
  r_low: number;
  released: string | null;
};

export type MatchedModel = ModelScore & Required<Pick<ModelScore, "peer" | "residual" | "peer_residual">>;

export function pairedModels(models: ModelScore[]): MatchedModel[] {
  return models.filter((m): m is MatchedModel => m.peer != null && m.residual != null && m.peer_residual != null);
}

// Fisher lower limit used in metrics._r_lower_bound. The scorer accounts for
// the extra fitted variable by passing n - 1 into its usual n - 3 formula.
export function comparisonLimit(r: number, n: number) {
  const margin = 1.645 / Math.sqrt(n - 4);
  const lower = Math.tanh(Math.atanh(Math.min(0.999999, r)) - margin);
  return { margin, cutoff: Math.tanh(margin), lower };
}

// Invert the log-odds fit in metrics.model_evidence for this pair of benchmarks.
// The Headroom curve uses a different set of models and a different scale.
export function expectedScore(actual: number, residual: number) {
  const p = Math.min(0.99, Math.max(0.01, actual));
  return 1 / (1 + Math.exp(residual - Math.log(p / (1 - p))));
}

// This count describes the percentages in the example. The score uses the
// correlation of the actual residuals, including their size, on the fitted scale.
export function sameDirection(rows: MatchedModel[]) {
  return rows.filter(
    (m) => (m.score - expectedScore(m.score, m.residual)) * (m.peer - expectedScore(m.peer, m.peer_residual)) > 0,
  ).length;
}

type Outcome = {
  kind: "missing" | "no-design" | "design" | "no-pairs" | "no-estimate" | "no-positive" | "uncertain" | "overlap";
  label: string;
  reason: string;
};

// Report the engine's decision. A default 100, an inconclusive comparison and a
// small deduction that rounds to 100 all need different explanations.
export function noveltyOutcome({ detail: d, score }: AxisScore): Outcome {
  const near = d.nearest;
  if (score == null) return { kind: "missing", label: "No score", reason: "There is too little evidence to score novelty." };
  const loss = 1 - score;
  const cost = loss > 0 && loss < 0.001 ? "Less than 0.1" : points(loss);
  const deducted = `${cost} ${cost === "1" ? "point" : "points"} deducted`;
  if (d.method === "catalog") {
    if (!near)
      return {
        kind: "no-design",
        label: "No eligible design",
        reason:
          "No benchmark in this area met the comparison rules. Novelty stays at 100 by default. We can’t tell how much the test adds.",
      };
    return {
      kind: "design",
      label: loss > 0 ? deducted : "No deduction",
      reason:
        loss > 0
          ? `The task type and grading give a ${points(near.similarity)}% match with ${near.name}. A full match costs 60 points. This leaves ${points(score)} out of 100 for Novelty.`
          : "No eligible benchmark shared either the task type or a grading method. Novelty stays at 100. We still don’t know if the same models would do well on both tests.",
    };
  }
  if (!near) {
    if (!d.considered)
      return {
        kind: "no-pairs",
        label: "No eligible comparison",
        reason: "Novelty stays at 100 by default. We couldn’t check whether another test would tell us the same thing.",
      };
    const measuredRows = (d.comparisons as Comparison[] | undefined)?.filter((c) => c.r != null);
    const measured = measuredRows?.length ?? d.considered;
    if (!measured)
      return {
        kind: "no-estimate",
        label: "No usable estimate",
        reason: "The scores varied too little to measure a pattern. Novelty stays at 100 by default.",
      };
    return {
      kind: "no-positive",
      label: "No deduction",
      reason:
        measured === 1
          ? `Models that beat expectations on ${measuredRows?.[0]?.name ?? "the other test"} showed no tendency to beat them here. Novelty stays at 100.`
          : `Across ${count(measured, "comparison")}, models that beat expectations on another test didn’t consistently beat them here. Novelty stays at 100.`,
    };
  }
  if (near.r_low === 0)
    return {
      kind: "uncertain",
      label: "No deduction",
      reason: `With ${count(near.n, "shared model")}, the match with ${near.name} could still be a coincidence. ${d.considered === 1 ? "Novelty stays at its starting score of 100." : `None of the ${d.considered} tests reliably predicted the gaps, so Novelty stays at 100.`}`,
    };
  const final =
    points(score, 0) === "100"
      ? "The deduction is small enough that the score rounds to 100."
      : `That leaves ${points(score)} out of 100 points.`;
  return {
    kind: "overlap",
    label: deducted,
    reason: `After allowing for chance, we estimate that ${near.name} explains ${points(loss, 2)}% of the variation in the gaps. Each percentage point costs one Novelty point. ${final}`,
  };
}
