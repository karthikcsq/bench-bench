import { taskDesign } from "@/lib/task-design";
import { Contributions } from "./contributions";
import { checkNames, shortcuts } from "@/lib/checks";
import { scoreDownload } from "@/lib/data";
import { breakdown, corr, percent, points } from "@/lib/explain";
import type { Benchmark, Leaderboard, ModelScore } from "@/lib/types";
import { Equation, Fold, Linkified, NextLink, Stats } from "./reader-parts";
import { Icon } from "./reader-icon";

type Props = { b: Benchmark; data: Leaderboard };

export function WeightedAverage({ b, data }: Props) {
  const scores = breakdown(b, data);
  const { rows, base, factor, totalW } = scores;
  const ranked = rows.filter((r) => r.used != null && !r.imputed).sort((a, z) => z.contribution - a.contribution);
  const weak = [...ranked].sort((a, z) => (1 - z.used!) * z.weight - (1 - a.used!) * a.weight)[0];
  const best = ranked[0];
  return (
    <>
      {best && weak && (
        <p className="lede">
          <a href={`#${best.key}`}>{best.label}</a> contributes {points(best.contribution)} points.{" "}
          <a href={`#${weak.key}`}>{weak.label}</a> could add up to {points(((1 - weak.used!) * weak.weight) / totalW)} more
          before the shortcut penalty.
        </p>
      )}
      {b.composite != null && (
        <Equation
          labels={["Weighted average", "Shortcut factor", "Rating"]}
          values={[
            points(base),
            <a key="penalty" href="#factor">
              {Number(factor.toFixed(4))}
            </a>,
            points(b.composite, 0),
          ]}
        />
      )}
      <Contributions {...scores} />
      <p className="note">
        Points = score × weight ÷ {totalW}. Each bar shows how many available points the benchmark earned.
      </p>
      <div className="folds">
        <Fold
          id="rating-range"
          title={
            b.composite_ci
              ? `What does the range of ${points(b.composite_ci[0], 0)} to ${points(b.composite_ci[1], 0)} mean?`
              : "Why is there no rating range?"
          }
        >
          {b.composite_ci ? (
            <p>
              The middle 95% of simulated ratings fall in this range. Small rank differences can disappear if the audit
              changes.
            </p>
          ) : (
            <p>We need at least 360 valid ratings from 400 simulations. Each needs scores for both Grading and Tasks.</p>
          )}
          <p>
            We resample checks 400 times, keeping checks that share a first source together within each measure. We include
            variation seen between audits. The model results and grader tests stay fixed, so the range leaves out uncertainty
            in those inputs.
          </p>
        </Fold>
        {b.imputed?.length ? (
          <Fold title="Where we used a median">
            <p>
              For a missing score, we substitute the median of the benchmarks we could measure. This keeps an unavailable
              result from changing the weights.
            </p>
          </Fold>
        ) : null}
      </div>
      <NextLink href="/method/#rating">Why these weights?</NextLink>
    </>
  );
}

export function Changes({ b, data }: Props) {
  const cuts = shortcuts(b);
  return (
    <>
      <p className="lede">
        Each estimate shows how much the rating would rise if that check alone earned full credit. Changes can overlap, so
        the gains don’t add up.
      </p>
      <div className="folds">
        {b.improvements?.map((x, i) => (
          <Fold
            key={x.id}
            id={`change-${x.id}`}
            open={i === 0}
            title={
              <>
                <span>{checkNames[x.id] ?? x.id}</span>
                <span className="num">{x.gain == null ? "Unscored" : `+${points(x.gain)}`}</span>
              </>
            }
          >
            <p>
              {x.status === "documented_only"
                ? "Back the authors’ description with inspectable code, data or independent verification."
                : x.fix}
            </p>
            {x.note && (
              <p>
                <Linkified text={x.note} />
              </p>
            )}
            {cuts.failed.includes(x.id) && (
              <p>
                Passing this check also changes the <a href={`#shortcut-${x.id}`}>shortcut calculation</a>.
              </p>
            )}
            <NextLink href={`#check-${x.id}`}>
              {data.axes.find((a) => a.key === x.axis)?.label} evidence · {x.id}
            </NextLink>
          </Fold>
        ))}
      </div>
    </>
  );
}

export function Sources({ b, models }: { b: Benchmark; models: ModelScore[] }) {
  const csv = scoreDownload(b);
  const design = taskDesign(b);
  const arena = b.data?.methods.headroom === "arena";
  const archive = `https://github.com/karthikcsq/bench-bench/blob/main/results/${b.slug}`;
  const decisions = (b.decisions ?? []).filter((x) => !["Headroom", "Reliable", "Novelty"].includes(x.topic) && !x.context);
  const quoted = b.description_source?.startsWith("http");
  const review = b.decisions?.find((x) => x.context === "review");
  return (
    <>
      <Stats
        entries={[
          ["Results as of", b.data?.as_of ?? "No date"],
          ["Audited", b.audited_at ?? "No date"],
          ["Auditor", b.audit_model ?? "Unrecorded"],
        ]}
      />
      {review && <p>{review.text}</p>}
      <div className="source-links">
        {b.paper_url && (
          <NextLink href={b.paper_url} external>
            {b.paper_url.includes("/blog/") ? "Methodology" : "Publication"}
          </NextLink>
        )}
        {b.repo_url && (
          <NextLink
            href={
              b.repo_commit && b.repo_url.includes("github.com")
                ? `${b.repo_url.replace(/\/$/, "")}/tree/${b.repo_commit}`
                : b.repo_url
            }
            external
          >
            Code{b.repo_commit && ` · ${b.repo_commit.slice(0, 8)}`}
          </NextLink>
        )}
        {b.audited_at && (
          <NextLink href={`${archive}/audit.json`} external>
            Audit JSON
          </NextLink>
        )}
        <NextLink href={`${archive}/scorecard.json`} external>
          Scorecard JSON
        </NextLink>
        {models.length > 0 && (
          <NextLink href={`${archive}/metrics.json`} external>
            Calculation inputs
          </NextLink>
        )}
        {csv && (
          <a className="action-link" href={csv} download={`${b.slug}.csv`}>
            Collected scores CSV <Icon name="download" />
          </a>
        )}
      </div>
      <div className="folds">
        {b.description && (
          <Fold id="description" title={quoted ? "In the authors’ words" : "What the benchmark measures"} open>
            {quoted ? <blockquote>“{b.description}”</blockquote> : <p>{b.description}</p>}
            {design.description && <p>{design.description}</p>}
            {b.decisions
              ?.filter((x) => x.context === "novelty")
              .map((x) => (
                <p key={x.text}>{x.text}</p>
              ))}
            {quoted && (
              <NextLink external href={b.description_source!}>
                Original description
              </NextLink>
            )}
          </Fold>
        )}
        {models.length > 0 && (
          <Fold id="model-scores" title="Model results">
            <p>
              Higher scores are better. The identifier under each name is the Epoch match. Reasoning effort can differ
              between runs. Models without a strength estimate stay out of the fitted curve and score comparisons.
            </p>
            {arena && (
              <p>
                {b.data?.sources.includes("Epoch AI")
                  ? "The table shows Epoch results used for Novelty."
                  : "The table shows win probabilities against the median entry."}{" "}
                Headroom uses Elo ratings from the CSV.
              </p>
            )}
            <table className="reading-table model-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th className="hidden sm:table-cell">Source</th>
                  <th className="hidden sm:table-cell">Released</th>
                  <th>Score</th>
                  <th>Strength</th>
                </tr>
              </thead>
              <tbody>
                {models.map((m, i) => (
                  <tr key={i}>
                    <td>
                      {m.model}
                      {m.version && <small className="block text-muted">{m.version}</small>}
                      <small className="block text-muted sm:hidden">
                        {m.source}
                        {m.released && ` · ${m.released}`}
                      </small>
                    </td>
                    <td className="hidden sm:table-cell">{m.source}</td>
                    <td className="hidden sm:table-cell">{m.released ?? "–"}</td>
                    <td>{percent(m.score)}</td>
                    <td>{corr(m.strength)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Fold>
        )}
        {decisions.map((x, i) => (
          <Fold key={i} title={x.topic === "Decision" ? "Editorial decision" : x.topic}>
            <p>
              <Linkified text={x.text} />
            </p>
            {x.topic === "Model scores" &&
              b.data?.source_urls?.map((url) => (
                <p key={url}>
                  <Linkified text={url} />
                </p>
              ))}
            {x.topic === "Why it's on the list" &&
              b.vetting?.sources?.map((url) => (
                <p key={url}>
                  <Linkified text={url} />
                </p>
              ))}
          </Fold>
        ))}
      </div>
    </>
  );
}
