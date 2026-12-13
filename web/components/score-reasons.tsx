import { versionProjection } from "@/lib/data";
import { NoveltyReport } from "./novelty-report";
import type { ReactNode } from "react";
import type { AxisScore, Benchmark, Leaderboard, ModelScore } from "@/lib/types";
import { ModelPlot } from "./model-plot";
import { Fold, Meter, NextLink, Stats } from "./reader-parts";
import { corr, count, months, percent, points } from "@/lib/explain";
import { groupColor } from "@/lib/categories";

function Step({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-t border-line py-3 first:border-0 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="font-semibold text-fg">{label}</dt>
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
        <Fold title="Scoring">
          <div className="measure-evidence">
            <dl>
              <Step label="Elo ratings">
                These {d.n_models} entries have no fixed maximum. A close race at the top leaves little ability to separate
                the leaders.
              </Step>
              <Step label="First vs. fifth">
                {d.leader_elo != null && (
                  <>
                    First place has {d.leader_elo} Elo and fifth has {d.fifth_elo}.{" "}
                  </>
                )}
                Their rating gap implies a {percent(d.win_rate_vs_5th)} win probability for the leader. A coin flip earns
                zero points. A win probability of 75% or above earns 100.
              </Step>
            </dl>
            <Result score={axis.score}>100 × ({percent(d.win_rate_vs_5th)} − 50%) ÷ 25%, capped at 100 points</Result>
          </div>
        </Fold>
      </>
    );
  if (d.best == null) return null;
  const curve = d.method === "curve";
  const projection = versionProjection(b);
  const allOutside = projection?.rows.every((r) => r.outside);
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
        <div id="headroom-models">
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
            projections={projection?.rows}
          />
        </div>
      )}
      {curve ? (
        <Stats
          entries={[
            ["Expected leader", percent(expected)],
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
          <Meter label="Room left" value={room} color={groupColor(b.group)} text={percent(room)} />
          {d.resolution != null && (
            <Meter label="Separation" value={d.resolution} color={groupColor(b.group)} text={percent(d.resolution)} />
          )}
          {time != null && (
            <Meter label="Time to ceiling" value={time} color={groupColor(b.group)} text={months(forecast)} />
          )}
        </>
      )}
      {curve && room != null && (
        <div className="room-track" aria-hidden>
          <i style={{ width: percent(Math.min(1, Math.max(0, 1 - room))) }} />
        </div>
      )}
      {projection && (projection.reason || projection.rows.length > 0) && (
        <Fold title="Older models">
          {projection.reason === "overlap" ? (
            <p>{projection.source} shares {count(projection.shared, "model version")} with this release.
              We need at least {projection.minimum} to project scores.</p>
          ) : projection.reason ? (
            <p>The shared results did not support a reliable downward adjustment.</p>
          ) : (
            <>
              <p>Holding out each of {projection.shared} shared models in turn, we missed by {points(projection.mae, 1)} percentage
                points on average. Their {projection.source} scores ranged from {percent(projection.low)} to {percent(projection.high)}.</p>
              <table className="reading-table">
                <thead><tr><th>Model</th><th>{projection.source}</th><th>Projected</th></tr></thead>
                <tbody>{projection.rows.map((row) => (
                  <tr key={row.version}>
                    <th scope="row">{row.model}</th><td>{percent(row.previous!)}</td>
                    <td>{percent(row.score)}{row.outside && !allOutside && "*"}</td>
                  </tr>
                ))}</tbody>
              </table>
              {allOutside ? <p>All estimates fall outside that range. Their error is unknown.</p>
                : projection.rows.some((r) => r.outside) && <p>* Outside the shared score range. Error here is unknown.</p>}
            </>
          )}
          <a className="underline" href="/method/#version-projections">How we project scores</a>
        </Fold>
      )}
      <Fold title="Scoring">
        <div className="measure-evidence">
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
                " The observed best exceeds the configured ceiling. The fitted prediction is bounded by the ceiling."}
              {b.decisions?.find((x) => x.topic === "Scale" && x.text.startsWith("Lower")) &&
                " Scores here are inverted so higher is better."}
            </Step>
            {curve ? (
              <>
                <Step label="Expected leader">
                  The logistic curve fitted to {d.n_models} results predicts a typical top-five score of <strong>{percent(expected)}</strong>.
                </Step>
                <Step label="Room left">
                  {low !== 0 && <>We measure progress above the {percent(low)} baseline. </>}The estimate leaves{" "}
                  <strong>{percent(room)}</strong> of the usable range for future models. That earns {points(room)} points.
                </Step>
              </>
            ) : (
              <Step label="Room left">
                {d.matched != null && d.matched < 10
                  ? `Only ${d.matched} of ${total} models matched the strength scale. A curve needs at least 10. `
                  : "The data did not support an increasing difficulty curve. "}
                We use the observed best instead. ({points(high)} − {points(d.best)}) ÷ ({points(high)} − {points(low)})
                leaves <strong>{percent(room)}</strong> of the range.
              </Step>
            )}
            {d.resolution != null && (
              <Step label="Separation">
                Among top-ten results with error bars,{" "}
                {d.pairs != null &&
                  `${Math.round(d.resolution * d.pairs)} of ${d.pairs} adjacent gaps (${percent(d.resolution)})`}
                {d.pairs == null && percent(d.resolution)} cleared the 95% threshold of 1.96 times the combined standard
                error. That adds a component worth {points(d.resolution)} out of 100.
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
                    At the pace set by {curve ? "leading models" : "record scores"} over the last 18 months, reaching it
                    would take <strong>{months(forecast)}</strong>.{" "}
                  </>
                )}
                We give {points(time)} points for time, with full credit at 24 months.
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
        </div>
      </Fold>
    </>
  );
}

function Reliability({ b, axis }: { b: Benchmark; axis: AxisScore }) {
  const d = axis.detail;
  if (axis.score == null || d.mdd == null) return null;
  const gap = (x: number) => (d.method === "arena" ? `${x.toFixed(1)} Elo` : `${points(x)} pts`);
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
        <Fold title="Scoring">
          <div className="measure-evidence">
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
          </div>
        </Fold>
      </>
    );
  const estimates = d.stderr_source === "estimated from item count";
  const parts = [d.snr_score, d.power, d.rank_stability == null ? null : Math.max(0, d.rank_stability)].filter(
    (x): x is number => typeof x === "number",
  );
  return (
    <>
      <Stats
        entries={[
          ["Typical record gain", d.frontier_gap == null ? "N/A" : gap(d.frontier_gap)],
          ["Detectable gap", gap(d.mdd)],
          ["Estimated agreement", d.rank_stability == null ? "N/A" : percent((1 + d.rank_stability) / 2)],
        ]}
      />
      {d.rank_stability != null && (
        <p className="note mb-4">
          We varied the published scores to estimate how often models keep their order. We didn’t rerun the models.{" "}
          <a href="/method/#score-simulation">How we simulated scores</a>
        </p>
      )}
      <Fold title="Scoring">
        <div className="measure-evidence">
          <dl>
            <Step label="Recent scores">
              {d.median_stderr != null && (
                <>
                  For {count(d.recent_models, "recent model")}, the typical uncertainty (one standard error) is{" "}
                  <strong>{gap(d.median_stderr)}</strong>.{" "}
                </>
              )}
              {d.method === "scatter"
                ? "We estimated it from how far results fall from the fitted curve. This can overstate uncertainty."
                : estimates
                  ? `We estimated it from ${b.data?.n_items ?? "the available"} items. It leaves out variation between runs.`
                  : "We used the published error estimates."}
            </Step>
            <Step label="Record gains">
              {d.frontier_gap == null ? (
                "Too few dated records show how large a typical improvement is. "
              ) : (
                <>
                  A typical new record improves by <strong>{gap(d.frontier_gap)}</strong>.{" "}
                </>
              )}
              The benchmark needs a gap of about <strong>{gap(d.mdd)}</strong> to tell two models apart reliably.
            </Step>
            {d.rank_stability != null && (
              <Step label="Simulated scores">
                We generated two rankings of the top {Math.min(d.n_models, 10)} models 1,000 times, varying each score
                according to its estimated uncertainty. Across all model pairs, the same model ranked higher in both rankings{" "}
                <strong>{percent((1 + d.rank_stability) / 2)}</strong> of the time.
              </Step>
            )}
          </dl>
        </div>
        <div className="my-6">
          {d.snr_score != null && <Meter label="Signal vs. noise" value={d.snr_score} color={groupColor(b.group)} />}
          {d.power != null && <Meter label="Detecting record gains" value={d.power} color={groupColor(b.group)} />}
          {d.rank_stability != null && (
            <Meter label="Rank stability" value={Math.max(0, d.rank_stability)} color={groupColor(b.group)} />
          )}
        </div>
        <Average parts={parts} score={axis.score} />
        <dl>
          <Step label="Uncertainty">
            {d.method === "scatter"
              ? "Scatter around the difficulty curve substitutes for missing error bars. Real differences between models can inflate this noise estimate."
              : estimates
                ? `Error bars are estimated from ${b.data?.n_items ?? "the available"} items using √(p × (1 − p) ÷ items). This approximation leaves out run-to-run variation.`
                : `Published error bars are available for ${d.n_models} models.`}{" "}
            We use the median standard error for recent models.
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
              Agreement earns +1 for a model pair and a reversal earns −1. The average across pairs and simulations
              (Kendall’s τ) is {corr(d.rank_stability)}. Negative values earn zero. This earns{" "}
              <strong>{points(Math.max(0, d.rank_stability))} points</strong>.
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
      {key === "novelty" && <NoveltyReport b={b} data={data} axis={axis} models={models} />}
      {key === "discriminative_power" && <Headroom b={b} axis={axis} models={models} />}
      {key === "reliability" && <Reliability b={b} axis={axis} />}
      <div className="source-links mb-0">
        <NextLink href={`/method/#${key}`}>Scoring rules</NextLink>
        {models.length > 0 && <NextLink href="#model-scores">Model results</NextLink>}
        <NextLink href="#sources">Data and settings</NextLink>
        {key === "novelty" && (
          <NextLink href="https://epoch.ai/benchmarks" external>
            Epoch data
          </NextLink>
        )}
      </div>
    </>
  );
}
