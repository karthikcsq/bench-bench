import { axisOf } from "./explain";
import type { Benchmark, Category, Leaderboard } from "./types";

export const STATUS_ORDER: Record<string, number> = { "under-benchmarked": 0, saturating: 1, "well-covered": 2 };

export function areaStats(data: Leaderboard, c: Category) {
  const bs = data.benchmarks.filter((b) => b.category === c.key);
  const rated = bs.filter((b) => b.composite !== null).sort((a, b) => (b.composite ?? 0) - (a.composite ?? 0));
  const withRoom = bs
    .map((b) => ({ b, h: axisOf(b, "discriminative_power")?.score ?? null }))
    .filter((x): x is { b: Benchmark; h: number } => x.h !== null)
    .sort((x, y) => y.h - x.h);
  return { bs, rated, best: rated[0] ?? null, roomiest: withRoom[0] ?? null };
}
