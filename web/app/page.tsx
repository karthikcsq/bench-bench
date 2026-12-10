import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS, axisOf, explainAxis } from "@/lib/explain";
import type { Benchmark } from "@/lib/types";
import { ScoreExplorer, type Metric } from "@/components/column-chart";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { PageHeader, SectionLabel } from "@/components/ui";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function Home() {
  const { data } = loadLeaderboard();
  const bs = data.benchmarks;
  const checks = bs.reduce((n, b) => n + b.findings.length, 0);
  const citations = bs.reduce((n, b) => n + b.findings.reduce((m, f) => m + f.evidence.length, 0), 0);

  const weakest = (b: Benchmark) => {
    const w = data.axes
      .map((ax) => ({ ax, s: axisOf(b, ax.key)?.score ?? null }))
      .filter((x): x is { ax: (typeof data.axes)[number]; s: number } => x.s !== null)
      .sort((x, y) => x.s - y.s)[0];
    return w ? `Weakest: ${w.ax.label.toLowerCase()} (${Math.round(w.s * 100)}).` : undefined;
  };

  const metrics: Metric[] = [
    {
      key: "composite",
      label: "Overall",
      hint: "Overall rating out of 100. Select a bar for the full breakdown.",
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
    <>
      <PageHeader
        eyebrow="Bench-Bench"
        title="AI benchmark ratings"
        stats={[
          { label: "Benchmarks", value: bs.length },
          { label: "Checks run", value: checks.toLocaleString("en-US") },
          { label: "Citations", value: citations.toLocaleString("en-US") },
          { label: "Updated", value: DATE.format(new Date(data.generated_at)) },
        ]}
      />
      <div className="mx-auto max-w-6xl space-y-12 px-5 pt-12">
        <section>
          <SectionLabel>Ratings</SectionLabel>
          <ScoreExplorer metrics={metrics} />
        </section>
        <section>
          <SectionLabel
            right={
              <Link href="/method/" className="text-[13px] text-muted hover:text-fg">
                Method →
              </Link>
            }
          >
            All scores
          </SectionLabel>
          <LeaderboardTable axes={data.axes} benchmarks={bs} />
        </section>
      </div>
    </>
  );
}
