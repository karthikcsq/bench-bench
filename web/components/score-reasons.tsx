import Link from "next/link";
import type { ReactNode } from "react";
import type { AxisScore, Benchmark, Leaderboard, ModelScore } from "@/lib/types";
import { ModelPlot } from "./model-plot";
import { Fold, Meter, NextLink, Stats } from "./reader-parts";
import { corr, count, months, percent, points } from "@/lib/explain";
import { categoryOf, groupColor } from "@/lib/categories";

const link = "underline decoration-line-2 underline-offset-4 hover:decoration-fg";

function Step({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-t border-line py-3 first:border-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="font-medium text-fg">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Result({ children, score }: { children: ReactNode; score: number }) {
  return (
    <div className="num flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg bg-hover px-4 py-3 text-fg">
      <span>{children}</span>
      <strong>{points(score, 0)} / 100</strong>
    </div>
  );
}

function Average({ parts, score }: { parts: number[]; score: number }) {
  return (
    <Result score={score}>
      {parts.length > 1
        ? `(${parts.map((x) => points(x)).join(" + ")}) ÷ ${parts.length} ≈ ${points(score)}`
        : `${points(score)} points`}
    </Result>
  );
}

function Headroom({ b, axis, models }: { b: Benchmark; axis: AxisScore; models: ModelScore[] }) {
  const d = axis.detail;
  if (axis.score == null || !d.n_models) return null;
  if (d.method === "arena")
    return (
      <>
        <Stats
          entries={[
            ["First place", `${d.leader_elo} Elo`],
            ["Fifth place", `${d.fifth_elo} Elo`],
            ["Win probability", percent(d.win_rate_vs_5th)],
          ]}
        />
        <Fold title={`Why does a ${d.leader_elo - d.fifth_elo} Elo gap earn ${points(axis.score, 0)} points?`}>
          <dl>
            <Step label="Elo ratings">
              These {d.n_models} entries have no fixed maximum. A close race at the top leaves little ability to separate the
              leaders.
            </Step>
            <Step label="First vs. fifth">
              {d.leader_elo != null && (
                <>
                  First place has {d.leader_elo} Elo and fifth has {d.fifth_elo}.{" "}
                </>
              )}
              Their rating gap implies a {percent(d.win_rate_vs_5th)} win probability for the leader. A coin flip earns zero
              points. A win probability of 75% or above earns 100.
            </Step>
          </dl>
          <Result score={axis.score}>100 × ({percent(d.win_rate_vs_5th)} − 50%) ÷ 25%, capped at 100 points</Result>
        </Fold>
      </>
    );
  if (d.best == null) return null;
  const curve = d.method === "curve";
  const low = d.random_baseline ?? 0;
  const high = d.ceiling ?? 1;
  const room = d.room ?? d.headroom;
  const forecast = curve ? d.months_to_90 : d.months_to_ceiling;
  const time = forecast == null ? null : Math.min(1, forecast / 24);
  const parts = [room, d.resolution, time].filter((x): x is number => typeof x === "number");
  const total = b.data?.n_scores ?? d.n_models;
  const expected = low + (high - low) * d.expected_frontier;
  return (
    <>
      {curve && d.frontier_strength != null && models.length > 0 && (
        <ModelPlot
          kind="headroom"
          name={b.name}
          rows={models.filter((m) => m.strength != null)}
          color={groupColor(b.group)}
          frontier={d.frontier_strength}
          difficulty={d.difficulty}
          low={low}
          high={high}
          slope={d.slope}
        />
      )}
      {curve ? (
        <Stats
          entries={[
            ["Best result", percent(d.best)],
            ["Room left", percent(room)],
            ["Time to 90%", forecast == null ? "No trend" : months(forecast)],
          ]}
        />
      ) : (
        <>
          <Stats
            entries={[
              ["Baseline", percent(low)],
              ["Best result", percent(d.best)],
              ["Ceiling", percent(high)],
            ]}
          />
          <p className="note">
            {d.best_model} led {count(total, "result")}
            {d.tied > 1 && `, tied with ${count(d.tied - 1, "other")}`}.{" "}
            {d.matched < 10
              ? `Only ${d.matched} matched the strength scale. A curve needs 10.`
              : "The results don’t support an increasing curve."}
          </p>
          <Meter label="Room left" value={room} color={groupColor(b.group)} text={percent(room)} />
          {d.resolution != null && (
            <Meter label="Separation" value={d.resolution} color={groupColor(b.group)} text={percent(d.resolution)} />
          )}
          {time != null && (
            <Meter label="Time to ceiling" value={time} color={groupColor(b.group)} text={months(forecast)} />
          )}
        </>
      )}
      <Fold title={`How we got ${points(axis.score, 0)} for Headroom`}>
        <dl>
          <Step label="Best observed">
            The highest of {count(total, "result")} was <strong>{percent(d.best)}</strong>
            {d.best_model && (
              <>
                {" "}
                from {d.best_model}
                {d.tied > 1 && ` and ${count(d.tied - 1, "other")}`}
              </>
            )}
            . The scale runs from a baseline of {percent(low)} to a ceiling of {percent(high)}.
            {d.best > high &&
              " The observed best exceeds the configured ceiling. The curve treats scores above it as saturated."}
            {b.decisions?.find((x) => x.topic === "Scale" && x.text.startsWith("Lower")) &&
              " Scores here are inverted so higher is better."}
          </Step>
          {curve ? (
            <>
              <Step label="Fitted estimate">
                We matched {d.n_models} of {total} models to their results on other benchmarks and fitted a curve relating
                strength to score. At the median strength of the five strongest models, it predicts{" "}
                <strong>{percent(expected)}</strong> on {b.name}. This is a prediction for a typical leader. The strongest
                models on other tests may never have run here.
              </Step>
              <Step label="Room left">
                The estimate uses {percent(d.expected_frontier)} of the range above baseline. The remaining {percent(room)}{" "}
                contributes <strong>{points(room)} points</strong> before averaging.
              </Step>
            </>
          ) : (
            <Step label="Room left">
              {d.matched != null && d.matched < 10
                ? `Only ${d.matched} of ${total} models matched the strength scale. A curve needs at least 10. `
                : "The data did not support an increasing difficulty curve. "}
              We use the observed best instead. ({points(high)} − {points(d.best)}) ÷ ({points(high)} − {points(low)}) leaves{" "}
              <strong>{percent(room)}</strong> of the range.
            </Step>
          )}
          {d.resolution != null && (
            <Step label="Separation">
              Among top-ten results with error bars,{" "}
              {d.pairs != null &&
                `${Math.round(d.resolution * d.pairs)} of ${d.pairs} adjacent gaps (${percent(d.resolution)})`}
              {d.pairs == null && percent(d.resolution)} cleared the 95% threshold of 1.96 times the combined standard error.
              That adds a component worth {points(d.resolution)} out of 100.
            </Step>
          )}
          {time != null ? (
            <Step label="Time left">
              {curve ? (
                <>
                  The target is 90% of the usable range
                  {(low !== 0 || high !== 1) && `, or ${percent(low + 0.9 * (high - low))} on this scale`}.{" "}
                </>
              ) : (
                <>The target here is the ceiling of {percent(high)}. </>
              )}
              {forecast === 0 ? (
                "The estimate has already reached it. "
              ) : (
                <>
                  Extending the last 18 months of growth in {curve ? "frontier strength" : "record scores"} gives{" "}
                  {months(forecast)} to reach it.{" "}
                </>
              )}
              Each month counts for 1/24 of this component, capped at two years. That gives{" "}
              <strong>{points(time)} points</strong>. The projection depends on that pace continuing.
            </Step>
          ) : (
            d.method !== "best score" && (
              <Step label="Time left">There is no usable upward trend in the dated results. Time gets no weight.</Step>
            )
          )}
          {!curve && d.resolution == null && d.method !== "best score" && (
            <Step label="Separation">
              Fewer than four of the top ten results have error bars, so this component gets no weight.
            </Step>
          )}
        </dl>
        {parts.length > 0 && <Average parts={parts} score={axis.score} />}
      </Fold>
      {curve && d.frontier_strength != null && (
        <Fold title={`Curve inputs · ${d.n_models} of ${total} models matched`}>
          <p className="mt-2">
            Frontier strength is {corr(d.frontier_strength)}. Difficulty is {corr(d.difficulty)}, the strength needed for
            half the range. The fitted share is 1 ÷ (1 + exp(−{corr(d.slope)} × (strength − difficulty))).
            {d.monthly_gain != null && (
              <>
                {" "}
                The 90% threshold is at strength {corr(d.difficulty + Math.log(9) / d.slope)}. The estimated monthly gain is{" "}
                {corr(d.monthly_gain)} strength units.
              </>
            )}
          </p>
        </Fold>
      )}
    </>
  );
}

function Peer({ data, name }: { data: Leaderboard; name: string }) {
  const peer = data.benchmarks.find((x) => x.name.toLowerCase() === name.toLowerCase());
  return peer ? (
    <Link className={link} href={`/b/${peer.slug}/`}>
      {peer.name}
    </Link>
  ) : (
    <>{name}</>
  );
}

const grading: Record<string, string> = {
  llm_judge: "model judgment",
  unit_test: "unit tests",
  whole_string: "exact string matching",
  substring: "substring matching",
  multiple_choice: "multiple choice",
  answer_match: "answer matching",
  fuzz: "fuzzing",
  e2e: "end-to-end tests",
  state_match: "state checks",
  quality_measure: "quality metrics",
};
function Catalog({ b, data, axis }: { b: Benchmark; data: Leaderboard; axis: AxisScore }) {
  const d = axis.detail;
  const peer = data.benchmarks.find((x) => x.name === d.nearest?.name);
  const methods = (x: Benchmark) => x.eval_methods.map((m) => grading[m] ?? m).join(", ") || "no listed grading methods";
  const union = new Set([...b.eval_methods, ...(peer?.eval_methods ?? [])]);
  const shared = b.eval_methods.filter((m) => peer?.eval_methods.includes(m));
  const similarity = d.nearest?.similarity ?? 0;
  return (
    <>
      <Stats
        entries={[
          ["Most models in common", d.max_shared ?? "–"],
          ["Earlier designs", d.compared],
          ["Points deducted", points(0.6 * similarity)],
        ]}
      />
      {peer && (
        <table className="reading-table">
          <thead>
            <tr>
              <th>Benchmark</th>
              <th>Task type</th>
              <th>Grading</th>
            </tr>
          </thead>
          <tbody>
            {[b, peer].map((x) => (
              <tr key={x.slug}>
                <td>{x === b ? x.name : <Peer name={x.name} data={data} />}</td>
                <td>{x.kind === "agentic" ? "Agent" : "Static"}</td>
                <td>{methods(x)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="note">
        This estimate uses task design. We couldn’t compare enough results to tell whether the same models succeed.
      </p>
      <Fold title={`How we got ${points(axis.score!, 0)} for Novelty`}>
        <dl>
          <Step label="Why a proxy?">
            {d.max_shared != null && d.max_shared < 10
              ? `The largest overlap with another score series was ${count(d.max_shared, "model")}. We need at least 10. `
              : "No usable comparison emerged from the model results. "}
            The fallback compares task type and grading. It cannot tell whether the same models succeed.
          </Step>
          <Step label="Comparison pool">
            {d.compared ? count(d.compared, "benchmark") : "No benchmarks"} in{" "}
            {categoryOf(data, b.category)?.label ?? "this area"} qualified with Headroom of at least 10.
            {d.released
              ? ` We only included releases before ${d.released}.`
              : " No release date was available for this benchmark, so the pool can include later releases."}
            {d.candidates?.length > 0 && (
              <div className="mt-1">
                {d.candidates.map((name: string, i: number) => (
                  <span key={name}>
                    {i > 0 && ", "}
                    <Peer name={name} data={data} />
                  </span>
                ))}
              </div>
            )}
          </Step>
          {peer && (
            <Step label="Closest design">
              {b.name} uses {methods(b)}. {peer.name} uses {methods(peer)}. {shared.length} of {union.size} distinct grading
              methods overlap.
              {b.kind === peer.kind
                ? ` Both are ${b.kind}, adding 0.25.`
                : " One is static and one is agentic, so there is no task-type bonus."}{" "}
              Similarity is {corr(similarity)}, capped at 1.
            </Step>
          )}
          <Step label="Deduction">
            {d.nearest
              ? `The largest similarity costs up to 60 points. Here it costs ${points(0.6 * similarity)}.`
              : "There is no qualifying peer, so the deduction is zero. Full credit here gives weak evidence about originality."}
          </Step>
        </dl>
        <Result score={axis.score!}>100 − 60 × {corr(similarity)}</Result>
      </Fold>
    </>
  );
}

type Comparison = {
  name: string;
  n: number;
  r_raw: number | null;
  r: number | null;
  r_low: number;
  released: string | null;
};
function Novelty({ b, data, axis, models }: { b: Benchmark; data: Leaderboard; axis: AxisScore; models: ModelScore[] }) {
  const d = axis.detail;
  if (axis.score == null) return null;
  if (d.method === "catalog") return <Catalog b={b} data={data} axis={axis} />;
  const near = d.nearest;
  if (d.considered == null) return null;
  const rows: Comparison[] = d.comparisons ?? [];
  const small = Object.entries<number>(d.insufficient ?? {});
  const shared = models.filter((m) => m.peer != null && m.residual != null && m.peer_residual != null);
  return (
    <>
      {near && near.r_raw != null && shared.length === near.n && (
        <ModelPlot kind="novelty" name={b.name} rows={shared} color={groupColor(b.group)} peer={near.name} />
      )}
      {near ? (
        <Stats
          entries={[
            ["Raw correlation", corr(near.r_raw)],
            ["Adjusted", corr(near.r)],
            ["Lower bound", corr(near.r_low)],
          ]}
        />
      ) : (
        <>
          <Stats
            entries={[
              ["Too few models", small.length],
              ["Same date or later", d.skipped_later ?? 0],
              ["Little room left", d.skipped_saturated ?? 0],
            ]}
          />
          <p className="note">
            {d.considered ? `${count(d.considered, "comparison")} qualified.` : "No comparison qualified."} A full score here
            tells us little about whether the tasks are original.
          </p>
        </>
      )}
      <Fold title={`Why is the score ${points(axis.score, 0)}?`}>
        <dl>
          <Step label="Eligible results">
            {count(d.considered, "benchmark")} qualified for comparison. Each needs at least 10 shared model versions with
            strength estimates. We compare scores on a log-odds scale, clipping fractions to the range 0.01 to 0.99.
            {d.released
              ? ` The cutoff was ${d.released}.`
              : " This benchmark lacks a release date in the score data, so later tests can count."}
            {small.length > 0 && ` ${small.length} other series had too few shared models.`}
            {d.skipped_later > 0 && ` We excluded ${d.skipped_later} released on that date or later.`}
            {d.skipped_saturated > 0 &&
              ` We excluded ${d.skipped_saturated} with less than 10% of the usable range above their best result.`}
            {rows.some((x) => !x.released) && " A missing comparison date does not disqualify a result."}
            {b.decisions
              ?.filter((x) => x.context === "novelty")
              .map((x) => (
                <p key={x.text} className="mt-2">
                  {x.text}
                </p>
              ))}
          </Step>
          {d.r2_general != null && (
            <Step label="Model strength">
              Results on other tests explain <strong>{percent(d.r2_general)}</strong> of the variation in {b.name} scores on
              the log-odds scale{d.matched != null && ` across ${d.matched} matched models`}. We remove that shared trend
              from each series before comparing which models overperform or underperform. General strength costs no points.
            </Step>
          )}
          {near ? (
            <Step label="Strongest overlap">
              On {near.n} shared models, the correlation with <Peer name={near.name} data={data} /> is {corr(near.r_raw)}{" "}
              before the adjustment and <strong>{corr(near.r)}</strong> afterward. A positive correlation means the same
              models tend to beat expectations on both.
            </Step>
          ) : (
            <Step label="No deduction">
              {d.considered > 0
                ? "No eligible pair had a measurable positive correlation after adjustment."
                : "All pairs with enough shared models were filtered out."}{" "}
              Full credit means we found no overlap to penalize. It cannot establish that the tasks are unique.
            </Step>
          )}
          {near && (
            <Step label="Uncertainty">
              Smaller samples make correlations less certain. We take the largest one-sided 95% lower bound on a positive
              adjusted correlation, floored at zero. Here it is <strong>{corr(near.r_low)}</strong>. Squaring it costs{" "}
              {points(1 - axis.score, 2)} points out of 100.
              {near.r_low === 0 &&
                " The sample leaves zero overlap plausible. A score of 100 here does not establish that the tasks are unique."}
              <details className="mt-2 text-[13px] text-muted">
                <summary className="cursor-pointer font-medium hover:text-fg">How the lower bound is calculated</summary>
                <p className="mt-1">
                  We use Fisher’s transformation so the uncertainty depends on the number of shared models. With {near.n}{" "}
                  models and one adjustment for strength, the margin is 1.645 ÷ √({near.n} − 4) ≈{" "}
                  {corr(1.645 / Math.sqrt(near.n - 4))}. We subtract it from atanh({corr(near.r)}) ≈{" "}
                  {corr(Math.atanh(Math.min(near.r, 0.999999)))}, apply tanh and round any negative bound up to zero. Each
                  bound describes one pair. Comparing many pairs increases the chance of a spurious match.
                </p>
              </details>
            </Step>
          )}
        </dl>
        <Result score={axis.score}>100 × (1 − {corr(near?.r_low ?? 0)}²)</Result>
      </Fold>
      {(rows.length > 0 || d.later?.length > 0 || d.saturated?.length > 0 || small.length > 0) && (
        <Fold title={`${count(rows.length, "comparison")} and exclusions`}>
          {rows.length > 0 && (
            <>
              <p className="my-2 text-[13px]">
                Correlations before and after adjusting for strength. The largest lower bound sets the deduction. Ties use
                the higher adjusted correlation.
              </p>
              <ul className="num divide-y divide-line text-[13px] sm:hidden">
                {rows.map((x) => (
                  <li key={x.name} className="py-2">
                    <div className="flex justify-between gap-3">
                      <strong>
                        <Peer data={data} name={x.name} />
                      </strong>
                      <span className="shrink-0">{x.n} shared</span>
                    </div>
                    <div className="mt-1 flex flex-wrap justify-between gap-x-3">
                      <span>
                        {corr(x.r_raw)} → {corr(x.r)}
                      </span>
                      <span>Lower bound {corr(x.r_low)}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto sm:block">
                <table className="num w-full text-right text-[13px] [overflow-wrap:normal]">
                  <thead>
                    <tr>
                      {["Benchmark", "Shared models", "Before", "After", "Lower bound"].map((x) => (
                        <th key={x} scope="col" className="px-1 py-2 font-medium first:text-left">
                          {x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x.name} className="border-t border-line">
                        <th scope="row" className="px-1 py-2 text-left font-normal">
                          <Peer data={data} name={x.name} />
                        </th>
                        <td className="px-1">{x.n}</td>
                        <td className="px-1">{corr(x.r_raw)}</td>
                        <td className="px-1">{corr(x.r)}</td>
                        <td className="px-1">{corr(x.r_low)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {d.saturated?.length > 0 && (
            <p className="mt-3">
              <strong>Under 10% room</strong> · {d.saturated.join(", ")}
            </p>
          )}
          {d.later?.length > 0 && (
            <p className="mt-2">
              <strong>Same date or later</strong> · {d.later.join(", ")}
            </p>
          )}
          {small.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer font-medium">Fewer than 10 shared models ({small.length})</summary>
              <p className="mt-2 text-[13px]">Epoch series with the number of shared model versions in parentheses.</p>
              <p className="mt-1 text-[13px]">{small.map(([name, n]) => `${name} (${n})`).join(", ")}</p>
            </details>
          )}
        </Fold>
      )}
    </>
  );
}

function Reliability({ b, axis }: { b: Benchmark; axis: AxisScore }) {
  const d = axis.detail;
  if (axis.score == null || d.mdd == null) return null;
  const gap = (x: number) => (d.method === "arena" ? `${x.toFixed(1)} Elo` : `${points(x)} score points`);
  if (d.method === "item count")
    return (
      <>
        <Stats
          entries={[
            ["Items", d.n_items],
            ["Typical gain elsewhere", gap(d.reference_step)],
            ["Detectable gap", gap(d.mdd)],
          ]}
        />
        <Fold title="Why use the question count?">
          <dl>
            <Step label="Item count">
              Without enough per-model errors, we estimate noise at the best observed result using {d.n_items} items. This
              leaves out variation between runs.
            </Step>
            <Step label="Detectable gap">
              The estimated minimum gap is {gap(d.mdd)}. Successive records on other benchmarks typically improve by{" "}
              {gap(d.reference_step)}. A gap this test can detect in one such step earns full credit.
            </Step>
          </dl>
          <Result score={axis.score}>
            100 × {points(d.reference_step, 2)} ÷ {points(d.mdd, 2)}, capped at 100 points
          </Result>
        </Fold>
      </>
    );
  const estimates = d.stderr_source === "estimated from item count";
  const parts = [d.snr_score, d.power, d.rank_stability == null ? null : Math.max(0, d.rank_stability)].filter(
    (x): x is number => typeof x === "number",
  );
  return (
    <>
      <div className="my-6">
        {d.snr_score != null && <Meter label="Signal vs. noise" value={d.snr_score} color={groupColor(b.group)} />}
        {d.power != null && <Meter label="Detecting record gains" value={d.power} color={groupColor(b.group)} />}
        {d.rank_stability != null && (
          <Meter label="Rank stability" value={Math.max(0, d.rank_stability)} color={groupColor(b.group)} />
        )}
      </div>
      <Average parts={parts} score={axis.score} />
      <p className="note">
        {d.method === "scatter"
          ? "We estimated uncertainty from variation around the fitted curve."
          : estimates
            ? `Uncertainty is estimated from ${b.data?.n_items ?? "the available"} items. Repeated runs may vary more.`
            : "We used the published error estimates."}
      </p>
      <Fold title="What do the bars measure?">
        <dl>
          <Step label="Uncertainty">
            {d.method === "scatter"
              ? "Scatter around the difficulty curve substitutes for missing error bars. Real differences between models can inflate this noise estimate."
              : estimates
                ? `Error bars are estimated from ${b.data?.n_items ?? "the available"} items using √(p × (1 − p) ÷ items). This approximation leaves out run-to-run variation.`
                : `Published error bars are available for ${d.n_models} models.`}
            {d.median_stderr != null &&
              ` The median standard error across the ${d.recent_models} models used for the spread is ${gap(d.median_stderr)}.`}
          </Step>
          {d.snr_score != null && (
            <Step label="Signal vs. noise">
              Scores vary by {d.snr.toFixed(2)} times the typical error. The logarithmic scale awards zero at 1× and full
              credit at 20×. This earns <strong>{points(d.snr_score)} points</strong>.
            </Step>
          )}
          <Step label="Record gains">
            A detectable gap is about 2.8 × √2 times that typical error.
            {d.power == null ? (
              " Too few dated record gains were available to score this component."
            ) : (
              <>
                {" "}
                Dividing a typical gain of {gap(d.frontier_gap)} by {gap(d.mdd)} gives{" "}
                <strong>{points(d.power)} points</strong>, capped at 100.
              </>
            )}
          </Step>
          {d.rank_stability != null && (
            <Step label="Rank stability">
              Across 1,000 pairs of simulated reruns of the top {Math.min(d.n_models, 10)}, the mean rank correlation
              (Kendall’s τ) is {corr(d.rank_stability)}. A value of 1 means identical ordering. Negative values earn zero.
              This earns <strong>{points(Math.max(0, d.rank_stability))} points</strong>.
            </Step>
          )}
        </dl>
      </Fold>
    </>
  );
}

export function ScoreReasons({
  b,
  data,
  axis,
  models,
}: {
  b: Benchmark;
  data: Leaderboard;
  axis: AxisScore;
  models: ModelScore[];
}) {
  const key = axis.axis;
  return (
    <>
      {axis.score == null && b.imputed?.includes(key) && data.medians?.[key] != null && (
        <p className="note">
          The rating uses {points(data.medians[key])}, the median among benchmarks with a score. This benchmark contributes
          no measurement of its own.
        </p>
      )}
      {key === "novelty" && (
        <>
          <Novelty b={b} data={data} axis={axis} models={models} />
          {b.vetting?.difference && (
            <Fold
              title={
                b.vetting.nearest_earlier
                  ? `What changed since ${b.vetting.nearest_earlier}?`
                  : "What makes the tasks different?"
              }
            >
              <p>{b.vetting.difference}</p>
              {b.decisions
                ?.filter((x) => x.context === "novelty")
                .map((x) => (
                  <p key={x.text}>{x.text}</p>
                ))}
              <p>This is an editorial comparison. The numerical score uses the comparison pool above.</p>
            </Fold>
          )}
        </>
      )}
      {key === "discriminative_power" && <Headroom b={b} axis={axis} models={models} />}
      {key === "reliability" && <Reliability b={b} axis={axis} />}
      <div className="source-links mb-0">
        {models.length > 0 && <NextLink href="#model-scores">All {models.length} model results</NextLink>}
        <NextLink href="#sources">Data and settings</NextLink>
        {key === "novelty" && (
          <NextLink href="https://epoch.ai/benchmarks" external>
            Epoch comparison data
          </NextLink>
        )}
      </div>
    </>
  );
}
