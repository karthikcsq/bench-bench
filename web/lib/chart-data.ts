import type { Metric } from "@/components/bar-chart";
import { categoryOf } from "./categories";
import { axisOf, breakdown, explainAxis, points } from "./explain";
import type { Benchmark, Leaderboard } from "./types";

export function benchmarkOption(data: Leaderboard, b: Benchmark) {
  return {
    slug: b.slug,
    name: b.name,
    maker: b.vetting?.made_by,
    group: b.group,
    categoryLabel: categoryOf(data, b.category)?.label,
    private: b.access !== "open",
    value: b.composite,
  };
}

/** Chart metrics (Rating plus each rubric part) for a set of benchmarks. */
export function chartMetrics(data: Leaderboard, bs: Benchmark[]): Metric[] {
  const base = (b: Benchmark) => benchmarkOption(data, b);
  return [
    {
      key: "composite",
      label: "Rating",
      title: "Rating",
      bars: bs.map((b) => {
        const { base: mean, factor, composite } = breakdown(b, data);
        const note =
          factor < 1
            ? `Weighted average ${points(mean)} · Shortcut penalty −${points(mean - composite)}`
            : "No extra shortcut penalty";
        return { ...base(b), note };
      }),
    },
    ...data.axes.map((ax) => ({
      key: ax.key,
      label: ax.label,
      title: ax.label,
      bars: bs.map((b) => ({
        ...base(b),
        value: axisOf(b, ax.key)?.score ?? null,
        note: explainAxis(b, ax.key),
        href: `/b/${b.slug}/#${ax.key}`,
      })),
    })),
  ];
}
