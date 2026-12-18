import { CoverageHelp } from "@/components/coverage-help";
import type { Metadata } from "next";
import { Ranking } from "@/components/ranking";
import { Unrated } from "@/components/unrated";
import { groups } from "@/lib/categories";
import { coverageScore } from "@/lib/coverage";
import { currentLeaderboard } from "@/lib/data";
import { axisOf } from "@/lib/explain";
import type { Entry, Measure } from "@/lib/rankings";

export const metadata: Metadata = { title: "Coverage · Bench-Bench" };

const measures: Measure[] = [
  { key: "coverage", label: "Coverage" },
  { key: "benchmarks", label: "Benchmarks", count: true },
  { key: "best", label: "Best Rating" },
  { key: "room", label: "Most Headroom" },
  { key: "novelty", label: "Average Novelty" },
  { key: "rating", label: "Average Rating" },
];

export default function CoveragePage() {
  const { data, sample } = currentLeaderboard();
  const entries: Entry[] = (data.categories ?? []).map(c => {
    const { coverage, st } = coverageScore(data, c);
    const novelty = st.bs.map(b => axisOf(b, "novelty")?.score).filter((n): n is number => n != null);
    return {
      name: c.label, href: `/coverage/${c.key}/`, group: c.group, status: c.status, note: c.note,
      values: {
        coverage, benchmarks: st.bs.length, best: st.best?.composite ?? null, room: st.roomiest?.h ?? null,
        novelty: novelty.length ? novelty.reduce((sum, n) => sum + n, 0) / novelty.length : null,
        rating: st.rated.length ? st.rated.reduce((sum, b) => sum + b.composite!, 0) / st.rated.length : null,
      },
    };
  });

  return (
    <>
      <header className="index-intro">
        <div>
          <h1>Coverage</h1>
          <CoverageHelp />
        </div>
        {!sample && <div className="index-meta"><a href="#unrated">Not yet rated</a></div>}
      </header>
      <Ranking entries={entries} measures={measures} groups={groups(data)} coverage />
      {!sample && <Unrated />}
    </>
  );
}
