import { loadLeaderboard } from "@/lib/data";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { VerifLegend } from "@/components/badges";

export default function Home() {
  const { data } = loadLeaderboard();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-lg font-semibold tracking-tight">Benchmark leaderboard</h1>
        <span className="num text-xs text-muted">{data.benchmarks.length} benchmarks</span>
      </div>
      <LeaderboardTable axes={data.axes} benchmarks={data.benchmarks} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <VerifLegend />
        <span className="text-xs text-muted">
          <span className="text-accent">*</span> gate axis <span className="ml-3">†</span> provisional, some axes not yet measurable
        </span>
      </div>
    </div>
  );
}
