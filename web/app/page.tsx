import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS, axisOf, explainAxis } from "@/lib/explain";
import type { Benchmark } from "@/lib/types";
import { ScoreExplorer, type Metric } from "@/components/column-chart";
import { LeaderboardTable } from "@/components/leaderboard-table";

export default function Home() {
  const { data } = loadLeaderboard();
  const bs = data.benchmarks;

  const weakest = (b: Benchmark) => {
    const scored = data.axes
      .map((ax) => ({ ax, s: axisOf(b, ax.key)?.score ?? null }))
      .filter((x): x is { ax: (typeof data.axes)[number]; s: number } => x.s !== null)
      .sort((x, y) => x.s - y.s)[0];
    return scored ? `Weakest: ${scored.ax.label.toLowerCase()} (${Math.round(scored.s * 100)}).` : undefined;
  };

  const metrics: Metric[] = [
    {
      key: "composite",
      label: "Overall",
      hint: "Out of 100. Click a bar to see what's behind it.",
      items: bs.map((b) => ({ slug: b.slug, name: b.name, value: b.composite, note: weakest(b) })),
    },
    ...data.axes.map((ax) => ({
      key: ax.key,
      label: ax.label,
      hint: AXIS_DOCS[ax.key]?.what ?? ax.short,
      items: bs.map((b) => ({ slug: b.slug, name: b.name, value: axisOf(b, ax.key)?.score ?? null, note: explainAxis(b, ax.key) })),
    })),
  ];

  return (
    <div className="space-y-6">
      <h1 className="pb-6 pt-16 text-[40px] font-semibold leading-[1.1] tracking-tight sm:pt-24 sm:text-[56px]">
        Which AI benchmarks
        <br />
        can you trust?
      </h1>
      <ScoreExplorer metrics={metrics} />
      <LeaderboardTable axes={data.axes} benchmarks={bs} />
      <p className="pt-2 text-[14px] text-muted">
        <Link href="/method/" className="text-fg underline decoration-line underline-offset-4 hover:decoration-fg">
          How we score benchmarks
        </Link>
      </p>
    </div>
  );
}
