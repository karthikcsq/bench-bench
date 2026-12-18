import { categoryOf } from "./categories";
import { breakdown, points } from "./explain";
import type { Benchmark, Leaderboard } from "./types";

export type Measure = { key: string; label: string; abbr?: string; short?: string; count?: boolean };
export type Entry = {
  name: string;
  href: string;
  group?: string;
  area?: string;
  maker?: string;
  private?: boolean;
  status?: string;
  note: string;
  rankSpan?: string;
  values: Record<string, number | null>;
};

export function benchmarkOption(data: Leaderboard, b: Benchmark) {
  return {
    slug: b.slug,
    name: b.name,
    maker: b.vetting?.made_by,
    group: b.group,
    categoryLabel: categoryOf(data, b.category)?.label,
    value: b.composite,
  };
}

const rounded = (x: number) => Math.round(x * 100);

export function ratingRank(b: Benchmark, population: Benchmark[]) {
  if (b.superseded_by || b.composite == null) return {};
  const others = population.filter(x => x.slug !== b.slug && !x.superseded_by && x.composite != null);
  const rank = 1 + others.filter(x => rounded(x.composite!) > rounded(b.composite!)).length;
  if (!b.composite_ci) return { rank };
  const low = (x: Benchmark) => rounded(Math.min(x.composite!, x.composite_ci?.[0] ?? 0));
  const high = (x: Benchmark) => rounded(Math.max(x.composite!, x.composite_ci?.[1] ?? 1));
  const best = 1 + others.filter(x => low(x) > high(b)).length;
  const worst = 1 + others.filter(x => high(x) > low(b)).length;
  return { rank, rankSpan: best === worst ? String(best) : `${best}–${worst}` };
}

// Send only the index fields to the browser. Detailed evidence stays on reports.
export function benchmarkRanking(data: Leaderboard, benchmarks = data.benchmarks) {
  const measures: Measure[] = [{ key: "rating-breakdown", label: "Rating" }, ...data.axes];
  const entries: Entry[] = benchmarks.map(b => {
    const { categoryLabel, maker } = benchmarkOption(data, b);
    const { base, composite, factor } = breakdown(b, data);
    return {
      name: b.name, href: `/b/${b.slug}/`, group: b.group, area: categoryLabel, maker,
      rankSpan: ratingRank(b, data.benchmarks).rankSpan,
      private: b.access !== "open",
      note: factor < 1 ? `Shortcut penalty −${points(base - composite)} points` : "No shortcut penalty",
      values: {
        "rating-breakdown": b.composite,
        ...Object.fromEntries(b.axes.map(a => [a.axis, a.score])),
      },
    };
  });
  return { measures, entries };
}
