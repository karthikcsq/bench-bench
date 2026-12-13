import Link from "next/link";
import { categoryOf, groupColor } from "@/lib/categories";
import { corr, count, percent, points } from "@/lib/explain";
import { comparisonLimit, noveltyOutcome, pairedModels, type Comparison } from "@/lib/novelty";
import type { AxisScore, Benchmark, Leaderboard, ModelScore } from "@/lib/types";
import { Fold } from "./reader-parts";
import { ModelPlot } from "./model-plot";

type Props = { b: Benchmark; data: Leaderboard; axis: AxisScore; models: ModelScore[] };

function Cutoff({ b, first }: { b: Benchmark; first?: string }) {
  if (!first) return <>No release date was available.</>;
  return <>Novelty cutoff · {b.first_source
    ? <a className="underline" href={b.first_source}>first release {first} ↗</a>
    : first}.</>;
}

function Peer({ data, name }: { data: Leaderboard; name: string }) {
  const id = name.toLowerCase();
  const peer = data.benchmarks.find((x) => x.name.toLowerCase() === id || x.slug === id);
  return peer ? <Link href={`/b/${peer.slug}/#novelty`}>{peer.name}</Link> : <>{name}</>;
}

function Editions({ pair }: { pair: Comparison }) {
  if (!pair.editions) return null;
  return (
    <div className="mt-1 text-left text-[13px] text-muted">
      {[pair.editions.target, pair.editions.peer].map((counts, i) => counts && (
        <div key={i}>
          {Object.entries(counts).map(([name, n]) => `${n} on ${name}`).join(" · ")}
        </div>
      ))}
    </div>
  );
}

const methods: Record<string, string> = {
  llm_judge: "Model judge",
  unit_test: "Unit tests",
  whole_string: "Exact match",
  substring: "Partial match",
  multiple_choice: "Multiple choice",
  answer_match: "Answer matching",
  fuzz: "Generated test inputs",
  e2e: "End-to-end tests",
  state_match: "Final state",
  quality_measure: "Quality metric",
};

function DesignComparison({ b, data, axis }: Omit<Props, "models">) {
  const d = axis.detail;
  const peer = data.benchmarks.find((x) => x.name === d.nearest?.name);
  const missing = d.max_shared != null && d.max_shared < 10;
  const common = b.eval_methods.filter((x) => peer?.eval_methods.includes(x));
  const unique = new Set([...b.eval_methods, ...(peer?.eval_methods ?? [])]);
  return (
    <>
      <section className="novelty-block">
        <h3>Design comparison</h3>
        <p>
          {missing
            ? `At most ${d.max_shared} shared models. A score comparison needs 10.`
            : "The available model scores didn’t give us a usable comparison."}{" "}
        </p>
        {peer && (
          <table className="reading-table">
            <thead>
              <tr>
                <th scope="col">Benchmark</th>
                <th scope="col">Task type</th>
                <th scope="col">Grading</th>
              </tr>
            </thead>
            <tbody>
              {[b, peer].map((x) => (
                <tr key={x.slug}>
                  <th scope="row">{x === b ? x.name : <Peer data={data} name={x.name} />}</th>
                  <td>{x.kind === "agentic" ? "Agent task" : "Fixed question"}</td>
                  <td>{x.eval_methods.map((m) => methods[m] ?? m).join(", ") || "None listed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <ScoreDecision axis={axis} />
      <Fold title="Scoring">
        <p>{noveltyOutcome(axis).reason}</p>
        <p>
          We look for benchmarks in {categoryOf(data, b.category)?.label ?? "the same area"} with a Headroom score of at
          least 10.
        </p>
        {d.candidates?.length > 0 && (
          <p>
            Eligible designs ·{" "}
            {d.candidates.map((name: string, i: number) => (
              <span key={name}>
                {i > 0 && ", "}
                <Peer name={name} data={data} />
              </span>
            ))}
          </p>
        )}
        {peer && (
          <p>
            The pair shares {common.length} of {count(unique.size, "grading method")}. We use the share in common
            {b.kind === peer.kind
              ? " and add 0.25 for the same task type"
              : " with no increase for task type because the tasks differ"}
            . The maximum is 1.
          </p>
        )}
        <p>
          Design similarity alone can cost at most 60 points. It can’t tell us whether the same models succeed on both tests.
        </p>
        <p className="formula">
          100 − 60 × {corr(d.nearest?.similarity ?? 0)} ≈ {points(axis.score!, 0)}
        </p>
      </Fold>
    </>
  );
}

function ScoreDecision({ axis }: { axis: AxisScore }) {
  const outcome = noveltyOutcome(axis);
  const d = axis.detail;
  const captions = {
    uncertain: `The overlap with ${d.nearest?.name} could be due to chance.`,
    overlap: `Models that beat expectations on ${d.nearest?.name} tend to do so here too.`,
    "no-positive": "No test repeated the same pattern.",
    "no-pairs": "No test qualified. Default score of 100.",
    "no-design": "No comparable design. Default score of 100.",
    design: d.nearest ? `${points(d.nearest.similarity)}% design match with ${d.nearest.name}` : "",
    "no-estimate": "Too little variation to compare.",
    missing: "Too little evidence to score.",
  };
  return (
    <div className="decision-line" data-decision={outcome.kind}>
      <strong>{axis.score === 1 ? "No deduction" : outcome.label}</strong>
      <span>{captions[outcome.kind]}</span>
    </div>
  );
}

function ModelComparison({ b, data, axis, models }: Props) {
  const d = axis.detail;
  const near = d.nearest as Comparison | null;
  const rows: Comparison[] = d.comparisons ?? [];
  const small = Object.entries<number>(d.insufficient ?? {});
  const closest = small.filter(([, n]) => n > 0).sort(([, a], [, b]) => b - a).slice(0, 3);
  const shared = pairedModels(models);
  const limit = near?.r != null ? comparisonLimit(near.r, near.n, near.release_controls) : null;
  const hasPairs = near && shared.length > 0 && shared.length === near.n;
  return (
    <>
      <ScoreDecision axis={axis} />
      <section className="novelty-block">
        {d.considered > 0 ? (
          <>
            {hasPairs ? (
              <div id="novelty-models">
                <ModelPlot kind="novelty" name={b.name} rows={shared} color={groupColor(b.group)} peer={near.name} />
                <Editions pair={near} />
              </div>
            ) : (
              near && <Peer name={near.name} data={data} />
            )}
            {!near && rows.length > 0 && (
              <dl className="comparison-tally">
                {rows.map((x) => (
                  <div key={x.name}>
                    <dt>
                      <Peer name={x.name} data={data} />
                    </dt>
                    <dd>{count(x.n, "shared model")}</dd>
                  </div>
                ))}
              </dl>
            )}
          </>
        ) : (
          <>
            {closest.length > 0 && (
              <table className="overlap-preview num">
                <thead>
                  <tr>
                    <th scope="col">Benchmark</th>
                    <th scope="col">Shared models · 10 required</th>
                  </tr>
                </thead>
                <tbody>
                  {closest.map(([name, n]) => (
                    <tr key={name}>
                      <th scope="row"><Peer data={data} name={name} /></th>
                      <td>
                        <div className="overlap-count">
                          <span aria-hidden="true">
                            {Array.from({ length: 10 }, (_, i) => (
                              <i key={i} style={{ background: i < n ? "var(--accent)" : "var(--line)" }} />
                            ))}
                          </span>
                          {n}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {!!d.skipped_later && <p>{count(d.skipped_later, "test")} released on or after the cutoff.</p>}
            {!!d.skipped_saturated && <p>{count(d.skipped_saturated, "test")} with less than 10% headroom.</p>}
            {!closest.length && small.length > 0 && <p>All other pairs had zero shared models.</p>}
          </>
        )}
      </section>
      {d.considered > 0 && (
        <Fold title="Scoring" id="novelty-calculation">
          <p>{noveltyOutcome(axis).reason}</p>
          {near && limit && (
            <p>
              With {near.n} shared models, the correlation between the gaps must exceed <strong>{corr(limit.cutoff)}</strong>{" "}
              before we deduct points. The comparison with {near.name} reached <strong>{corr(near.r)}</strong>.
            </p>
          )}
          <p>
            A correlation of 1 means the gaps move together perfectly. At zero, there is no linear relationship between them.
            Only a positive correlation can lower Novelty.
          </p>
          <p>
            Each model counts once, using its newest measured result on each benchmark. For each pair, we convert scores to log odds after limiting them to 1%
            through 99%. We fit a separate line to each set of scores using overall model strength and adjusting for changes in benchmark difficulty across releases. The table shows
            percentages, so for scores below 1% or above 99% the gap can change direction.
          </p>
          {d.r2_general != null && (
            <p>
              Overall strength explains {percent(d.r2_general)} of the variation in {b.name} scores on the log-odds scale
              across {count(d.matched, "model")}. This shared trend costs no points.
            </p>
          )}
          {near && limit && (
            <>
              <p>
                With {near.name}, the correlation is {corr(near.r_raw)} before removing this trend and {corr(near.r)}{" "}
                afterward.
              </p>
              <p>
                We use a one-sided 95% confidence interval to allow for variation in which models took both tests. For this
                pair the lower bound used for scoring is {corr(limit.lower)}. We use zero if the interval includes zero.
              </p>
              <p>
                We square the largest such lower bound across eligible comparisons and deduct that fraction of 100 points.
                The confidence interval applies to each pair separately. Checking many pairs can increase the chance of a
                spurious match.
              </p>
              <p className="formula">
                100 × (1 − {corr(near.r_low)}²) ≈ {points(axis.score!, 0)}
              </p>
              <p>
                We use Fisher’s transformation. We subtract 1.645 ÷ √({near.n} − 4{near.release_controls ? ` − ${near.release_controls}` : ""}) from the inverse hyperbolic tangent of{" "}
                {corr(near.r)} and convert back with the hyperbolic tangent. Four accounts for the usual three degrees of
                freedom and one adjustment for strength. {near.release_controls ? `We also subtract ${near.release_controls} for differences between releases.` : ""}
              </p>
            </>
          )}
          {!near && (
            <p>
              None of the comparisons gave a positive correlation after adjusting for overall strength, so the deduction is
              zero.
            </p>
          )}
        </Fold>
      )}
      {(rows.length > 0 || d.later?.length > 0 || d.saturated?.length > 0 || small.length > 0) && (
        <Fold title="Other benchmarks">
          <p>
            Each pair needs 10 distinct models with strength estimates. We take each model’s newest result on each side, regardless of effort setting.{" "}
            We skip tests with less than 10% of the usable scoring range left. Only the first release determines which test came first.
          </p>
          {rows.length > 0 && (
            <>
              <p className="my-2 text-[13px]">
                Correlations before and after adjusting for model strength and benchmark edition. The largest lower bound sets the deduction. Ties use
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
                    <Editions pair={x} />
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
                          <Editions pair={x} />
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
              <p className="mt-2 text-[13px]">Shared models per benchmark.</p>
              <p className="mt-1 text-[13px]">{small.map(([name, n]) => `${name} (${n})`).join(", ")}</p>
            </details>
          )}
        </Fold>
      )}
    </>
  );
}

export function NoveltyReport(props: Props) {
  const { axis, b, data } = props;
  return (
    <div className="novelty-report">
      <p className="text-sm text-muted"><Cutoff b={b} first={axis.detail.released} /></p>
      {axis.score == null ? (
        <ScoreDecision axis={axis} />
      ) : axis.detail.method === "catalog" ? (
        <DesignComparison b={b} data={data} axis={axis} />
      ) : (
        <ModelComparison {...props} />
      )}
    </div>
  );
}
