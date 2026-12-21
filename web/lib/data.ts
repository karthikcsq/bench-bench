import fs from "node:fs";
import path from "node:path";
import type { Benchmark, Leaderboard, ModelScore } from "./types";

// LEADERBOARD_PATH overrides the default location (useful for testing).
const REAL = process.env.LEADERBOARD_PATH ?? path.join(process.cwd(), "..", "results", "leaderboard.json");
const SAMPLE = path.join(process.cwd(), "fixtures", "sample.json");

// One display order across the ratings table, benchmark reports and Method.
// The input supplies weights, scores and compact column labels.
const reportLabels: Record<string, string> = {
  novelty: "Novelty",
  construct_validity: "Claim",
  usefulness: "Adoption",
  discriminative_power: "Headroom",
  reporting: "Reproducibility",
  reliability: "Reliability",
  contamination: "Leak protection",
  outcome_validity: "Grading",
  task_validity: "Tasks",
};
const reportOrder = new Map(Object.keys(reportLabels).map((key, i) => [key, i]));

let cache: { data: Leaderboard; sample: boolean } | null = null;

export function loadLeaderboard(): { data: Leaderboard; sample: boolean } {
  // In development, re-read on every request so `benchbench score` shows up without a restart.
  if (cache && process.env.NODE_ENV === "production") return cache;
  const sample = !fs.existsSync(REAL);
  const raw = fs.readFileSync(sample ? SAMPLE : REAL, "utf8");
  const data = JSON.parse(raw) as Leaderboard;
  data.axes = data.axes
    .map((a) => ({ ...a, label: reportLabels[a.key] ?? a.label }))
    .sort((a, b) => (reportOrder.get(a.key) ?? Infinity) - (reportOrder.get(b.key) ?? Infinity));
  cache = { data, sample };
  return cache;
}

// Preserve every audit for static routes. Comparisons use one release per series.
export function currentLeaderboard() {
  const { data, sample } = loadLeaderboard();
  return { sample, data: { ...data, benchmarks: data.benchmarks.filter((b) => !b.superseded_by) } };
}

export function getBenchmark(slug: string): Benchmark | undefined {
  const { data } = loadLeaderboard();
  return data.benchmarks.find((b) => b.slug === slug) ?? selfReport(slug);
}

// Bench-Bench's own report: built like any other, reached from Method, never ranked or listed.
export function selfReport(slug?: string): Benchmark | undefined {
  const report = loadLeaderboard().data.self_audit?.report;
  return report && (slug === undefined || report.slug === slug) ? report : undefined;
}

// Keep the model-level inputs alongside the individual metrics, off the home page.
export function versionProjection(b: Benchmark): {
  source: string; shared: number; minimum: number; rows: ModelScore[];
  reason?: string; mae: number; low: number; high: number;
} | undefined {
  if (!/^[a-z0-9-]+$/.test(b.slug) || !fs.existsSync(REAL)) return;
  const file = path.join(path.dirname(REAL), b.slug, "metrics.json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")).projection;
}

export function modelScores(b: Benchmark, novelty = false): ModelScore[] {
  if (!/^[a-z0-9-]+$/.test(b.slug)) return [];
  if (!fs.existsSync(REAL)) return loadLeaderboard().data.sample_scores?.[b.slug] ?? [];
  const file = path.join(path.dirname(REAL), b.slug, "metrics.json");
  if (!fs.existsSync(file)) return [];
  const metrics = JSON.parse(fs.readFileSync(file, "utf8"));
  if (novelty && Array.isArray(metrics.novelty_scores)) return metrics.novelty_scores;
  const rows = metrics.model_scores;
  return Array.isArray(rows) && rows.length === b.data?.n_scores ? rows : [];
}

export function scoreDownload(b: Benchmark): string | null {
  if (!fs.existsSync(REAL) || !b.data?.sources.includes("collected") || !/^[a-z0-9-]+$/.test(b.slug)) return null;
  const file = path.join(process.cwd(), "..", "research", "scores", `${b.slug}.csv`);
  return fs.existsSync(file) ? `data:text/csv;charset=utf-8;base64,${fs.readFileSync(file, "base64")}` : null;
}

type ReviewVerdict = {
  id: string;
  status: "pass" | "fail" | "na" | "unverifiable";
  note: string;
  evidence: string[];
  flaw_shown?: boolean | null;
};
export type ShortcutReview = { codex: ReviewVerdict[]; settled: ReviewVerdict[] };

// These are historical review records. They predate some source corrections.
export function shortcutReview(b: Benchmark): ShortcutReview | null {
  if (!fs.existsSync(REAL) || !/^[a-z0-9-]+$/.test(b.slug)) return null;
  const file = path.join(process.cwd(), "..", "review", "shortcut", `${b.slug}.json`);
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as ShortcutReview) : null;
}
