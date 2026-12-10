import fs from "node:fs";
import path from "node:path";
import type { Benchmark, Leaderboard } from "./types";

// LEADERBOARD_PATH overrides the default location (useful for testing).
const REAL = process.env.LEADERBOARD_PATH ?? path.join(process.cwd(), "..", "results", "leaderboard.json");
const SAMPLE = path.join(process.cwd(), "fixtures", "sample.json");

let cache: { data: Leaderboard; sample: boolean } | null = null;

export function loadLeaderboard(): { data: Leaderboard; sample: boolean } {
  // In development, re-read on every request so `benchbench score` shows up without a restart.
  if (cache && process.env.NODE_ENV === "production") return cache;
  const sample = !fs.existsSync(REAL);
  const raw = fs.readFileSync(sample ? SAMPLE : REAL, "utf8");
  cache = { data: JSON.parse(raw) as Leaderboard, sample };
  return cache;
}

export function getBenchmark(slug: string): Benchmark | undefined {
  return loadLeaderboard().data.benchmarks.find((b) => b.slug === slug);
}
