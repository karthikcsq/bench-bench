import { ReportSearch } from "@/components/report-search";
import { benchmarkOption, ratingRank } from "@/lib/rankings";
import { ModelCoverage } from "@/components/adoption";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBenchmark, loadLeaderboard, modelScores, selfReport } from "@/lib/data";
import { definitions } from "@/lib/definitions";
import { axisOf, explainAxis, points } from "@/lib/explain";
import { questions } from "@/lib/questions";
import { AuditPanel, ShortcutPanel, ShortcutCalculation } from "@/components/audit-evidence";
import { Changes, Sources, WeightedAverage } from "@/components/report-sections";
import { ReportLinks } from "@/components/report-links";
import { ScoreReasons } from "@/components/score-reasons";
import { Icon } from "@/components/reader-icon";
import { NextLink } from "@/components/reader-parts";

export const dynamicParams = false;

export function generateStaticParams() {
  const self = selfReport();
  return [...loadLeaderboard().data.benchmarks, ...(self ? [self] : [])].map((b) => ({ slug: b.slug }));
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
  const source =
    b.paper_url ??
    b.repo_url ??
    (b.description_source?.startsWith("https://")
      ? b.description_source
      : b.data?.source_urls?.find((url) => url !== "https://epoch.ai/benchmarks"));
  const review = b.decisions?.find((x) => x.context === "review");
  const ranked = data.benchmarks.filter((x) => !x.superseded_by && x.composite !== null);
  const versions = data.benchmarks.filter((x) => x.slug === b.superseded_by || x.superseded_by === slug);
  const versionLinks = versions.map((version) => (
    <a key={version.slug} className="mr-4 inline-block text-sm underline underline-offset-4" href={`/b/${version.slug}/`}>
      {b.superseded_by ? "Latest rating" : "Earlier rating"} · {version.name} →
    </a>
  ));
  const isSelf = selfReport(slug) !== undefined;
  const { rank, rankSpan } = isSelf ? {} : ratingRank(b, ranked);
  return (
    <article className="benchmark-report reader">
      <ReportLinks />
      <noscript>
        <style>{".report-topics{display:none}#scores .category-report,#scores .category-report > summary{display:grid!important}"}</style>
      </noscript>
      <div className="report-hero">
        <div>
          <h1>
            {source ? (
              <a href={source}>
                {b.name} <Icon name="external" />
              </a>
            ) : (
              b.name
            )}
          </h1>
          {b.superseded_by && versionLinks}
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
              {isSelf ? (
                <a href="/method/#self-audit">Self-audit · not ranked</a>
              ) : b.superseded_by ? (
                "Archived version"
              ) : (
                `Rank ${rank} of ${ranked.length}`
              )}
            </div>
          )}
        </div>
      </div>
      <div className="reader-body">
        <section id="scores" aria-labelledby="scores-title">
          <nav className="report-topics" aria-label="Benchmark categories">
            <a href="#scores">Scores</a>
            <a href="#shortcuts">Shortcuts</a>
            {data.axes.map((a) => (
              <a key={a.key} href={`#${a.key}`}>
                {a.label}
              </a>
            ))}
          </nav>
          <h2 id="scores-title">Scores</h2>
          <details name="report" id="shortcuts" className="category-report shortcut-report" suppressHydrationWarning>
            <summary>
              <span>Shortcuts</span>
              <Icon name="right" size={19} />
            </summary>
            <div className="category-content">
              <p className="measure-definition">{definitions.shortcuts}</p>
              <ShortcutPanel b={b} data={data} />
            </div>
          </details>
          {data.axes.map(({ key, label }) => {
            const axis = axisOf(b, key);
            const value = axis?.score ?? null;
            return (
              <details name="report" key={key} id={key} className="category-report" suppressHydrationWarning>
                <summary>
                  <span>{label}</span>
                  <span className="category-score num">
                    <i aria-hidden="true" style={{ width: `${100 * (value ?? 0)}%` }} />
                    {value != null ? score(value) : "N/A"}
                  </span>
                  <Icon name="right" size={19} />
                </summary>
                <div className="category-content">
                  <p className="measure-definition">
                    <strong className="num">
                      {value == null ? "N/A" : <>{score(value)}<small> / 100</small></>}
                    </strong>
                    <span>{definitions[key]}</span>
                  </p>
                  {axis && value === null && key !== "novelty" && <p>{explainAxis(b, key)}</p>}
                  {axis &&
                    (measured.has(key) ? (
                      <ScoreReasons b={b} data={data} axis={axis} models={key === "novelty" ? modelScores(b, true) : models} />
                    ) : (
                      <AuditPanel b={b} data={data} axis={axis} />
                    ))}
                  {(!axis || !measured.has(key)) && <NextLink href={`/method/#${key}`}>Scoring rules</NextLink>}
                </div>
              </details>
            );
          })}
        </section>
        <section className="report-reference">
          <details id="rating-breakdown" suppressHydrationWarning>
            <summary>
              Rating calculation <Icon name="down" />
            </summary>
            {rankSpan && <p>Overall rank {rank} · <a href="/method/#rank-span">Rank span {rankSpan}</a></p>}
            <WeightedAverage b={b} data={data} />
            <ShortcutCalculation b={b} data={data} />
          </details>
          {!!b.improvements?.length && (
            <details id="changes" suppressHydrationWarning>
              <summary>
                Suggested changes <Icon name="down" />
              </summary>
              <Changes b={b} data={data} />
            </details>
          )}
          <details id="sources" suppressHydrationWarning>
            <summary>
              Sources &amp; data <Icon name="down" />
            </summary>
            {(questions[slug] || b.description) && (
              <p className="question">
                {b.description ? <a href="#description">{questions[slug] ?? b.description}</a> : questions[slug]}
              </p>
            )}
            <ModelCoverage b={b} compact />
            <Sources b={b} models={models} />
          </details>
          {!b.superseded_by && versionLinks}
        </section>
      </div>
      <nav className="report-search" aria-label="Browse benchmarks">
        <a className="action-link" href={isSelf ? "/method/#self-audit" : "/#ratings"}>
          <Icon name="back" size={18} />
          {isSelf ? "Method" : "All ratings"}
        </a>
        <ReportSearch bars={ranked.map((row) => benchmarkOption(data, row))} />
      </nav>
    </article>
  );
}
