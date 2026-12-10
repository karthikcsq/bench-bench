import type { Metadata } from "next";
import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { STATUS_LABEL, groups } from "@/lib/categories";
import { areaStats, coverageScore } from "@/lib/coverage";
import { axisOf } from "@/lib/explain";
import { ChartCard, type Metric } from "@/components/bar-chart";
import { AreaTable, type AreaRow } from "@/components/area-table";

export const metadata: Metadata = { title: "Coverage · Bench-Bench" };

export default function CoveragePage() {
  const { data } = loadLeaderboard();
  const cats = data.categories ?? [];
  const gs = groups(data);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  const rows: AreaRow[] = cats.map((c) => {
    const st = areaStats(data, c);
    const g = coverageScore(data, c);
    return {
      coverage: g.coverage,
      coverageNote: `Room left ${Math.round(g.room * 100)}, quality ${Math.round(g.quality * 100)}, depth ${Math.round(g.depth * 100)} (${g.roomy} benchmark${g.roomy === 1 ? "" : "s"} with room left).`,
      key: c.key,
      label: c.label,
      group: c.group,
      groupLabel: gs.find((g) => g.key === c.group)?.label ?? c.group,
      status: c.status,
      note: c.note,
      benchmarks: st.bs.length,
      bestRating: st.best?.composite ?? null,
      bestRatingName: st.best?.name ?? null,
      mostHeadroom: st.roomiest?.h ?? null,
      avgNovelty: mean(st.bs.map((b) => axisOf(b, "novelty")?.score).filter((v): v is number => v !== null && v !== undefined)),
    };
  });

  const bar = (r: AreaRow, value: number | null, note: string) => ({
    slug: r.key,
    name: r.label,
    value,
    group: r.group,
    categoryLabel: `${STATUS_LABEL[r.status] ?? r.status} · ${r.benchmarks} benchmark${r.benchmarks === 1 ? "" : "s"}`,
    note,
    href: `/coverage/${r.key}/`,
  });

  const metrics: Metric[] = [
    {
      key: "coverage",
      label: "Coverage",
      title: "Coverage",
      subtitle: "How well each area is measured today. Higher means more fully covered.",
      bars: rows.map((r) => bar(r, r.coverage, r.coverageNote)),
    },
    {
      key: "headroom",
      label: "Most headroom",
      title: "Most headroom",
      subtitle: "Room left in each area's least saturated benchmark.",
      bars: rows.map((r) => bar(r, r.mostHeadroom, r.note)),
    },
    {
      key: "rating",
      label: "Best Rating",
      title: "Best Rating",
      subtitle: "The highest-rated benchmark in each area.",
      bars: rows.map((r) => bar(r, r.bestRating, r.bestRatingName ? `Best: ${r.bestRatingName}.` : r.note)),
    },
    {
      key: "avg",
      label: "Average Rating",
      title: "Average Rating",
      subtitle: "Mean Rating of each area's benchmarks.",
      bars: rows.map((r) => {
        const st = areaStats(data, cats.find((c) => c.key === r.key)!);
        return bar(r, mean(st.rated.map((b) => b.composite ?? 0)), r.note);
      }),
    },
  ];

  const under = cats.filter((c) => c.status === "under-benchmarked").length;
  const sat = cats.filter((c) => c.status === "saturating").length;

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4 pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] tracking-[-0.01em] sm:text-[52px]">Coverage</h1>
        <p className="text-[14px] text-muted">
          {cats.length} areas · {under} under-benchmarked · {sat} saturating ·{" "}
          <Link href="/method/" className="text-fg underline underline-offset-4">
            Method
          </Link>
        </p>
      </section>

      <div id="coverage" className="scroll-mt-6">
        <ChartCard metrics={metrics} groups={gs} searchLabel="Find an area" />
      </div>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-[26px]">All areas</h2>
        <AreaTable rows={rows} groups={gs} />
      </section>
    </>
  );
}
