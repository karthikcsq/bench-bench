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
        <h1>BenchBench</h1>
      </header>
      <Ranking {...benchmarkRanking(data)} groups={groups(data)} />
      <footer className="index-meta page-note">
        <span>Updated {DATE.format(new Date(data.generated_at))}</span>
        <a href="/method/#rating">How ratings work</a>
        {!sample && <a href="/coverage/#unrated">Not yet rated</a>}
      </footer>
    </>
  );
}
