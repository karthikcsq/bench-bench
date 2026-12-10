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

export const ROOMY = 0.2; // a benchmark "still has room" at Headroom of 20 or more
export const ENOUGH = 3; // three such benchmarks count as full coverage

/** Coverage, 0 to 1: the average of room left, quality and depth.
 *  Higher means the area is more fully covered. An area with no benchmarks scores 0. */
export function coverageScore(data: Leaderboard, c: Category) {
  const st = areaStats(data, c);
  if (!st.bs.length) return { coverage: 0, room: 0, quality: 0, depth: 0, roomy: 0, st };
  const room = st.roomiest?.h ?? 0;
  const quality = st.best?.composite ?? 0;
  const roomy = st.bs.filter((b) => (axisOf(b, "discriminative_power")?.score ?? 0) >= ROOMY).length;
  const depth = Math.min(1, roomy / ENOUGH);
  return { coverage: (room + quality + depth) / 3, room, quality, depth, roomy, st };
}
