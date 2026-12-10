import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS, axisOf, explainAxis } from "@/lib/explain";
import { categoryOf, groups } from "@/lib/categories";
import { ChartCard, type Metric } from "@/components/bar-chart";
import { LeaderboardTable } from "@/components/leaderboard-table";

const DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function Home() {
  const { data } = loadLeaderboard();
  const bs = data.benchmarks;
  const base = (b: (typeof bs)[number]) => ({
    slug: b.slug,
    name: b.name,
    group: b.group,
    categoryLabel: categoryOf(data, b.category)?.label,
    private: b.access !== "open",
  });

  const metrics: Metric[] = [
    {
      key: "composite",
      label: "Rating",
      title: "Rating",
      subtitle: "",
      bars: bs.map((b) => ({ ...base(b), value: b.composite })),
    },
    ...data.axes.map((ax) => ({
      key: ax.key,
      label: ax.label,
      title: ax.label,
      subtitle: AXIS_DOCS[ax.key]?.what ?? ax.short,
      bars: bs.map((b) => ({ ...base(b), value: axisOf(b, ax.key)?.score ?? null, note: explainAxis(b, ax.key) })),
    })),
  ];

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4 pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] tracking-[-0.01em] sm:text-[52px]">AI Benchmark Ratings</h1>
        <p className="text-[14px] text-muted">
          Updated {DATE.format(new Date(data.generated_at))} ·{" "}
          <Link href="/method/" className="text-fg underline underline-offset-4">
            Method
          </Link>
        </p>
      </section>

      <div id="ratings" className="scroll-mt-6">
        <ChartCard metrics={metrics} groups={groups(data)} />
      </div>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-[26px]">All scores</h2>
        <LeaderboardTable axes={data.axes} benchmarks={bs} groups={groups(data)} categories={data.categories ?? []} />
      </section>
    </>
  );
}
