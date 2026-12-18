import { currentLeaderboard } from "@/lib/data";
import { groups } from "@/lib/categories";
import { benchmarkRanking } from "@/lib/rankings";
import { Ranking } from "@/components/ranking";

const DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function Home() {
  const { data, sample } = currentLeaderboard();
  return (
    <>
      <header className="index-intro">
        <div>
          <h1>AI Benchmark Ratings</h1>
          <p>We rate how well each benchmark measures AI performance. <a href="/method/#rating">How ratings work</a></p>
        </div>
        <div className="index-meta">
          <span>Updated {DATE.format(new Date(data.generated_at))}</span>
          {!sample && <a href="/coverage/#unrated">Not yet rated</a>}
        </div>
      </header>
      <Ranking {...benchmarkRanking(data)} groups={groups(data)} />
    </>
  );
}
