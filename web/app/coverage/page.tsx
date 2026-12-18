import { CoverageHelp } from "@/components/coverage-help";
import { Unrated } from "@/components/unrated";
import type { Metadata } from "next";
import Link from "next/link";
import { currentLeaderboard } from "@/lib/data";
import { STATUS_LABEL, groups } from "@/lib/categories";
import { areaStats, coverageScore } from "@/lib/coverage";
import { axisOf } from "@/lib/explain";
import { ChartCard, type Metric } from "@/components/bar-chart";
import { AreaTable, type AreaRow } from "@/components/area-table";

export const metadata: Metadata = { title: "Coverage · Bench-Bench" };

export default function CoveragePage() {
  const { data, sample } = currentLeaderboard();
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
      bars: rows.map((r) => bar(r, r.coverage, r.coverageNote)),
    },
    {
      key: "headroom",
      label: "Most Headroom",
      title: "Most Headroom",
      bars: rows.map((r) => bar(r, r.mostHeadroom, r.note)),
    },
    {
      key: "rating",
      label: "Best Rating",
      title: "Best Rating",
      bars: rows.map((r) => bar(r, r.bestRating, r.bestRatingName ? `Best: ${r.bestRatingName}.` : r.note)),
    },
    {
      key: "avg",
      label: "Average Rating",
      title: "Average Rating",
      bars: rows.map((r) => {
        const st = areaStats(data, cats.find((c) => c.key === r.key)!);
        return bar(r, mean(st.rated.map((b) => b.composite ?? 0)), r.note);
      }),
    },
  ];

  return (
    <>
      <section className="chart-title flex flex-wrap items-end justify-between gap-2 pb-5 pt-4 sm:gap-4 sm:pb-6 sm:pt-7">
        <div>
          <h1 className="font-serif text-[clamp(1.7rem,8.5vw,40px)] leading-[1.1] tracking-[-.035em] sm:text-[48px]">Coverage</h1>
          <CoverageHelp />
        </div>
        <p className="text-[14px] text-muted">
          {!sample && <a className="mr-4 underline underline-offset-4" href="#unrated">Not yet rated</a>}
          <Link href="/method/" className="text-fg underline underline-offset-4">
            Method
          </Link>
        </p>
      </section>

      <div id="coverage" className="chart-overview scroll-mt-6">
        <ChartCard metrics={metrics} groups={gs} searchLabel="Find an area" />
      </div>

      {!sample && <Unrated />}

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-[26px]">All areas</h2>
        <AreaTable rows={rows} groups={gs} />
      </section>
    </>
  );
}
