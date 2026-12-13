import { currentLeaderboard, tableRows } from "@/lib/data";
import { ChartCard } from "@/components/bar-chart";
import { chartMetrics } from "@/lib/chart-data";
import { groups } from "@/lib/categories";
import { LeaderboardTable } from "@/components/leaderboard-table";

const DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function Home() {
  const { data, sample } = currentLeaderboard();
  const bs = data.benchmarks;
  const metrics = chartMetrics(data, bs);

  return (
    <>
      <section className="chart-title flex flex-wrap items-end justify-between gap-2 pb-5 pt-4 sm:gap-4 sm:pb-6 sm:pt-7">
        <h1 className="font-serif leading-[1.1]">AI Benchmark Ratings</h1>
        <p className="text-[13px] text-muted">
          {!sample && <a href="/coverage/#unrated" className="mr-4 underline underline-offset-4">Not yet rated</a>}
          Updated {DATE.format(new Date(data.generated_at))}
        </p>
      </section>

      <div id="ratings" className="chart-overview scroll-mt-6">
        <ChartCard metrics={metrics} groups={groups(data)} />
      </div>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-[26px]">All scores</h2>
        <LeaderboardTable axes={data.axes} benchmarks={tableRows(bs)} groups={groups(data)} categories={data.categories ?? []} />
      </section>
    </>
  );
}
