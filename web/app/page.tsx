import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS, axisAnchor, axisOf, breakdown, explainAxis } from "@/lib/explain";
import type { Benchmark } from "@/lib/types";
import { ScoreExplorer, type Metric } from "@/components/column-chart";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { VerifLegend } from "@/components/badges";
import { Band, Card, InsightCard, Section, WithSectionNav } from "@/components/page-ui";

function name(b: Benchmark) {
  return (
    <Link key={b.slug} href={`/b/${b.slug}/`}>
      {b.name}
    </Link>
  );
}

function list(bs: Benchmark[]) {
  return bs.map((b, i) => (
    <span key={b.slug}>
      {i > 0 && (i === bs.length - 1 ? " and " : ", ")}
      {name(b)}
    </span>
  ));
}

export default function Home() {
  const { data } = loadLeaderboard();
  const bs = data.benchmarks;
  const ranked = bs.filter((b) => b.composite !== null).sort((a, b) => (b.composite ?? 0) - (a.composite ?? 0));
  const top = ranked[0];
  const s = (b: Benchmark, k: string) => axisOf(b, k)?.score ?? null;
  const brokenGraders = bs.filter((b) => s(b, "outcome_validity") === 0);
  const novel = bs
    .filter((b) => s(b, "novelty") !== null)
    .sort((a, b) => (s(b, "novelty") ?? 0) - (s(a, "novelty") ?? 0));
  const saturated = bs
    .filter((b) => s(b, "discriminative_power") !== null)
    .sort((a, b) => (s(a, "discriminative_power") ?? 0) - (s(b, "discriminative_power") ?? 0));

  const metrics: Metric[] = [
    {
      key: "composite",
      label: "Bench-Bench Score",
      title: "Bench-Bench Score",
      subtitle: "Weighted mean of eight axes, reduced when the grader or tasks are unreliable. 0 to 100.",
      docHref: "/method/#composite",
      items: bs.map((b) => {
        const bd = breakdown(b, data);
        return {
          slug: b.slug,
          name: b.name,
          kind: b.kind,
          value: b.composite,
          ghost: bd.base,
          provisional: (b.imputed?.length ?? 0) > 0,
          note:
            b.gate !== null && b.gate < (data.gate_threshold ?? 0.8)
              ? `Gate ${Math.round(b.gate * 100)}: the weaker of outcome and task validity is below 80, so the score is multiplied by ${bd.factor.toFixed(2)}.`
              : "Validity is above 80, so no penalty applies.",
        };
      }),
    },
    ...data.axes.map((ax) => ({
      key: ax.key,
      label: ax.label,
      title: ax.label,
      subtitle: AXIS_DOCS[ax.key]?.question ?? ax.short,
      docHref: axisAnchor(ax.key),
      items: bs.map((b) => ({
        slug: b.slug,
        name: b.name,
        kind: b.kind,
        value: s(b, ax.key),
        note: explainAxis(b, ax.key),
      })),
    })),
  ];

  return (
    <>
      <Band>
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <h1 className="font-serif text-[34px] leading-[1.1] sm:text-[44px]">
            Benchmark Leaderboard: how well AI benchmarks measure what they claim
          </h1>
          <div className="space-y-3 text-[14px] text-muted">
            <p>
              Each benchmark is audited against a {data.checklist?.length ?? 53}-item checklist drawn from published best
              practice, and its public scores are tested for headroom and overlap with other benchmarks. Every verdict
              links to the code or paper section it rests on.
            </p>
            <p>
              See the{" "}
              <Link href="/method/" className="text-fg underline underline-offset-2">
                methodology
              </Link>{" "}
              for how each number is computed.
            </p>
          </div>
        </div>
        <div className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {top && (
            <InsightCard label="Highest score" href="/method/#composite">
              {name(top)} scores highest at <b>{((top.composite ?? 0) * 100).toFixed(1)}</b>, followed by{" "}
              {ranked[1] && name(ranked[1])} at {((ranked[1]?.composite ?? 0) * 100).toFixed(1)} and{" "}
              {ranked[2] && name(ranked[2])} at {((ranked[2]?.composite ?? 0) * 100).toFixed(1)}.
            </InsightCard>
          )}
          {brokenGraders.length > 0 && (
            <InsightCard label="Broken graders" href={axisAnchor("outcome_validity")}>
              {list(brokenGraders)} failed every applicable outcome-validity check, so a passing score does not
              reliably mean the task was solved.
            </InsightCard>
          )}
          {novel[0] && (
            <InsightCard label="Most novel" href={axisAnchor("novelty")}>
              {name(novel[0])} adds the most information beyond general capability, with a novelty of{" "}
              <b>{Math.round((s(novel[0], "novelty") ?? 0) * 100)}</b>. Most benchmarks score under 20.
            </InsightCard>
          )}
          {saturated[0] && (
            <InsightCard label="Most saturated" href={axisAnchor("discriminative_power")}>
              {name(saturated[0])} has the least room left, with top models at{" "}
              <b>{Math.round((axisOf(saturated[0], "discriminative_power")?.detail?.best ?? 0) * 100)}</b> of its ceiling.{" "}
              {saturated[1] && <>{name(saturated[1])} is next.</>}
            </InsightCard>
          )}
        </div>
      </Band>

      <WithSectionNav
        items={[
          { id: "score", label: "Score" },
          { id: "table", label: "Comparison table" },
          { id: "methodology", label: "Methodology" },
        ]}
      >
        <Section id="score" title="Score">
          <ScoreExplorer metrics={metrics} />
        </Section>

        <Section id="table" title="Comparison">
          <Card
            title="All axes"
            subtitle={
              <>
                Scores from 0 to 100. Click a column to sort, a benchmark to open its breakdown, or{" "}
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-line text-[9px]">
                  ?
                </span>{" "}
                for what an axis measures.
              </>
            }
          >
            <LeaderboardTable axes={data.axes} benchmarks={bs} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <VerifLegend />
              <span className="text-xs text-muted">
                <span className="text-accent">*</span> gate axis <span className="ml-3">†</span> provisional
              </span>
            </div>
          </Card>
        </Section>

        <Section
          id="methodology"
          title="Methodology"
          aside={
            <Link href="/method/" className="text-[13px] text-muted underline underline-offset-2 hover:text-fg">
              Full methodology
            </Link>
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            {data.axes.map((ax) => {
              const doc = AXIS_DOCS[ax.key];
              return (
                <Link
                  key={ax.key}
                  href={axisAnchor(ax.key)}
                  className="group rounded-xl border border-line bg-card p-5 transition-colors hover:border-fg/30"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-serif text-[19px]">
                      {ax.label}
                      {ax.gate && <span className="ml-1 text-accent">*</span>}
                    </h3>
                    <span className="num text-[12px] text-faint">weight {ax.weight}</span>
                  </div>
                  <p className="mt-1 text-[14px]">{doc?.question}</p>
                  <p className="mt-2 text-[13px] text-muted">{doc?.readAs}</p>
                  <p className="mt-3 text-[12px] text-muted">
                    {doc?.measuredBy} <span className="ml-1 group-hover:text-fg">→</span>
                  </p>
                </Link>
              );
            })}
          </div>
          <Card title="How the score is combined" id="combine">
            <div className="space-y-3 text-[14px] text-muted">
              <p>
                The Bench-Bench Score is the weighted mean of the eight axes. Outcome and task validity act as a gate: when
                the weaker of the two is below 80, the mean is multiplied by a factor between 0.5 and 1, so a benchmark
                with a broken grader keeps at most half its score. The hatched part of each bar is what the penalty
                removed.
              </p>
              <p>
                When an axis cannot be measured yet, usually because Epoch AI has too few model scores for the benchmark,
                it takes the median of the other benchmarks. That keeps missing data from raising or lowering a rank.
                Those scores are marked †.
              </p>
              <p>
                <Link href="/method/#composite" className="text-fg underline underline-offset-2">
                  Formula and a worked example
                </Link>
              </p>
            </div>
          </Card>
        </Section>
      </WithSectionNav>
    </>
  );
}
