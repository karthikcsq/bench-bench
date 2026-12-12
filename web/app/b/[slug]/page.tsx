import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBenchmark, loadLeaderboard, modelScores } from "@/lib/data";
import { categoryOf, groupColor } from "@/lib/categories";
import { AXIS_DOCS, axisOf, breakdown, explainAxis, points } from "@/lib/explain";
import { questions } from "@/lib/questions";
import { AuditPanel, ShortcutPanel } from "@/components/audit-evidence";
import { Changes, Sources, WeightedAverage } from "@/components/report-sections";
import { ScoreExplorer, type Panel } from "@/components/score-explorer";
import { ScoreReasons } from "@/components/score-reasons";
import { Icon } from "@/components/reader-icon";
import { NextLink } from "@/components/reader-parts";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadLeaderboard().data.benchmarks.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = getBenchmark(slug);
  return { title: b ? `${b.name} · Bench-Bench` : "Bench-Bench", description: questions[slug] };
}

const score = (x: number | null) => (x == null ? "–" : points(x, 0));
const measured = new Set(["discriminative_power", "novelty", "reliability"]);

export default async function BenchmarkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = getBenchmark(slug);
  if (!b) notFound();
  const { data } = loadLeaderboard();
  const models = modelScores(b);
  const { base, factor, composite } = breakdown(b, data);
  const review = b.decisions?.find((x) => x.context === "review");
  const ranked = data.benchmarks.filter((x) => x.composite !== null);
  const rank = 1 + ranked.filter((x) => x.composite! > b.composite!).length;
  const panels: Panel[] = [
    {
      id: "rating-breakdown",
      label: "Weighted average",
      value: points(base),
      style: "primary",
      content: <WeightedAverage b={b} data={data} />,
    },
    {
      id: "shortcuts",
      label: "Shortcuts",
      value: factor < 1 ? `−${points(base - composite)}` : "0",
      style: factor < 1 ? "penalty" : "primary",
      content: <ShortcutPanel b={b} data={data} />,
    },
    ...data.axes.map((ax) => {
      const axis = axisOf(b, ax.key);
      const value = axis?.score ?? null;
      const calculated = measured.has(ax.key);
      return {
        id: ax.key,
        label: ax.label,
        value: score(value),
        score: value,
        content: (
          <>
            <div className="score-heading">
              <h2>{ax.label}</h2>
              {value != null && (
                <span className="num">
                  {score(value)}
                  <small> / 100</small>
                </span>
              )}
            </div>
            <p className="lede">{calculated ? explainAxis(b, ax.key) : AXIS_DOCS[ax.key]?.what}</p>
            {axis &&
              (calculated ? (
                <ScoreReasons b={b} data={data} axis={axis} models={models} />
              ) : (
                <AuditPanel b={b} data={data} axis={axis} />
              ))}
            <NextLink href={`/method/#${ax.key}`}>How we score {ax.label}</NextLink>
          </>
        ),
      };
    }),
  ];
  if (b.improvements?.length)
    panels.push({
      id: "changes",
      style: "tune",
      label: "Suggested changes",
      divider: true,
      content: <Changes b={b} data={data} />,
    });
  panels.push({
    id: "sources",
    style: "data",
    label: "Sources & data",
    divider: true,
    content: <Sources b={b} models={models} />,
  });
  return (
    <>
      <div className="report-hero">
        <div>
          <a className="action-link" href="/#ratings">
            <Icon name="back" size={18} />
            All ratings
          </a>
          <h1>{b.name}</h1>
          <div className="byline">
            {b.vetting?.made_by && <span>{b.vetting.made_by}</span>}
            {b.category && <a href={`/coverage/${b.category}/`}>{categoryOf(data, b.category)?.label}</a>}
            <span>
              {b.access === "open"
                ? "Open test set"
                : b.access === "partial"
                  ? "Partly private test set"
                  : "Private test set"}
            </span>
            {b.paper_url && (
              <NextLink href={b.paper_url} external>
                {b.paper_url.includes("/blog/") ? "Methodology" : "Paper"}
              </NextLink>
            )}
            {b.repo_url && (
              <NextLink href={b.repo_url} external>
                Code
              </NextLink>
            )}
          </div>
          {b.description && (
            <p className="question">
              <a href="#description">{questions[slug] ?? b.description}</a>
            </p>
          )}
          {review && (
            <details className="review-note">
              <summary>
                <Icon name="info" />
                Preliminary audit
                <Icon name="down" size={14} />
              </summary>
              <p>{review.text}</p>
            </details>
          )}
        </div>
        <div className="headline-score num">
          <a href="#rating-breakdown">
            Rating
            <strong>
              {score(b.composite)} <small>/ 100</small>
            </strong>
          </a>
          {b.composite != null && (
            <div>
              Rank {rank} of {ranked.length}
              {b.composite_ci && (
                <>
                  {" "}
                  ·{" "}
                  <a href="#rating-range">
                    Range {score(b.composite_ci[0])}–{score(b.composite_ci[1])}
                  </a>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <ScoreExplorer panels={panels} initial={factor < 1 ? "shortcuts" : "rating-breakdown"} color={groupColor(b.group)} />
    </>
  );
}
