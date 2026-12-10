import type { Metric } from "@/components/bar-chart";
import { categoryOf } from "./categories";
import { axisOf, explainAxis } from "./explain";
import type { Benchmark, Leaderboard } from "./types";

/** Chart metrics (Rating plus each rubric part) for a set of benchmarks. */
export function chartMetrics(data: Leaderboard, bs: Benchmark[]): Metric[] {
  const base = (b: Benchmark) => ({
    slug: b.slug,
    name: b.name,
    group: b.group,
    categoryLabel: categoryOf(data, b.category)?.label,
    private: b.access !== "open",
  });
  return [
    { key: "composite", label: "Rating", title: "Rating", bars: bs.map((b) => ({ ...base(b), value: b.composite })) },
    ...data.axes.map((ax) => ({
      key: ax.key,
      label: ax.label,
      title: ax.label,
      bars: bs.map((b) => ({ ...base(b), value: axisOf(b, ax.key)?.score ?? null, note: explainAxis(b, ax.key) })),
    })),
  ];
}
