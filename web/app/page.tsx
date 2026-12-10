import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS, axisOf, explainAxis } from "@/lib/explain";
import { Ranking, type Metric } from "@/components/ranking";
import { LeaderboardTable } from "@/components/leaderboard-table";

const DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function Home() {
  const { data } = loadLeaderboard();
  const bs = data.benchmarks;

  const metrics: Metric[] = [
    {
      key: "composite",
      label: "Overall",
      hint: "Overall rating out of 100.",
      rows: bs.map((b) => ({ slug: b.slug, name: b.name, value: b.composite })),
    },
    ...data.axes.map((ax) => ({
      key: ax.key,
      label: ax.label,
      hint: AXIS_DOCS[ax.key]?.what ?? ax.short,
      rows: bs.map((b) => ({ slug: b.slug, name: b.name, value: axisOf(b, ax.key)?.score ?? null, note: explainAxis(b, ax.key) })),
    })),
  ];

  return (
    <>
      <section className="pb-14 pt-20 sm:pt-28">
        <h1 className="text-[32px] font-medium leading-[1.15] tracking-[-0.025em] sm:text-[40px]">AI benchmark ratings</h1>
        <p className="mt-3 text-[15px] text-muted">
          {bs.length} benchmarks, rated {DATE.format(new Date(data.generated_at))}.{" "}
          <Link href="/method/" className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
            Method
          </Link>
        </p>
      </section>

      <Ranking metrics={metrics} />

      <section className="mt-24">
        <h2 className="mb-6 text-[18px] font-medium tracking-[-0.01em]">All scores</h2>
        <LeaderboardTable axes={data.axes} benchmarks={bs} />
      </section>
    </>
  );
}
