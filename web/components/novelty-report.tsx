import Link from "next/link";
import { categoryOf, groupColor } from "@/lib/categories";
import { corr, count, percent, points } from "@/lib/explain";
import { comparisonLimit, noveltyOutcome, pairedModels, type Comparison } from "@/lib/novelty";
import { taskDesign } from "@/lib/task-design";
import type { AxisScore, Benchmark, Leaderboard, ModelScore } from "@/lib/types";
import { Fold, NextLink } from "./reader-parts";
import { ModelPlot } from "./model-plot";
import { NoveltyExample } from "./novelty-example";

type Props = { b: Benchmark; data: Leaderboard; axis: AxisScore; models: ModelScore[] };

function Peer({ data, name }: { data: Leaderboard; name: string }) {
  const id = name.toLowerCase();
  const peer = data.benchmarks.find((x) => x.name.toLowerCase() === id || x.slug === id);
  return peer ? <Link href={`/b/${peer.slug}/#novelty`}>{peer.name}</Link> : <>{name}</>;
}

function DesignChange({ b, data }: Pick<Props, "b" | "data">) {
  const { previous, description } = taskDesign(b);
  const source = b.vetting?.sources?.[0] ?? b.paper_url ?? b.repo_url;
  const note = b.decisions?.filter((x) => x.context === "novelty");
  if (!description && !note?.length) return null;
  return (
    <section className="novelty-block">
      {previous.length > 0 && (
        <div className="comparison-name">
          Compared with{" "}
          {previous.map((name, i) => (
            <span key={name}>
              {i > 0 && ", "}
              <Peer name={name} data={data} />
            </span>
          ))}
        </div>
      )}
      {description && (
        <p>
          {description}{" "}
          {source && (
            <NextLink href={source} external>
              Source
            </NextLink>
          )}
        </p>
      )}
      {note?.map((x) => (
        <p className="comparison-limit" key={x.text}>
          {x.text}
        </p>
      ))}
    </section>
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
      <Fold title="Comparison rules and scoring">
        <p>{noveltyOutcome(axis).reason}</p>
        <p>
          We look for benchmarks in {categoryOf(data, b.category)?.label ?? "the same area"} with a Headroom score of at
          least 10.{" "}
          {d.released ? `The cutoff was ${d.released}.` : "No release date was available, so later releases can qualify."}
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
  const excluded = small.length + (d.skipped_saturated ?? 0) + (d.skipped_later ?? 0);
  const shared = pairedModels(models);
  const limit = near?.r != null ? comparisonLimit(near.r, near.n) : null;
  const hasPairs = near && shared.length > 0 && shared.length === near.n;
  return (
    <>
      <ScoreDecision axis={axis} />
      <section className="novelty-block">
        {d.considered > 0 ? (
          <>
            {near && (
              <div className="match-title">
                <div>
                  <small>{d.considered === 1 ? "Compared with" : `Closest of ${d.considered} tests`}</small>
                  <h3>
                    <Peer name={near.name} data={data} />
                  </h3>
                </div>
                <span>{hasPairs ? "One model per column" : count(near.n, "shared model")}</span>
              </div>
            )}
            {hasPairs && <NoveltyExample rows={shared} name={b.name} peer={near.name} />}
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
            <p>{excluded ? `${count(excluded, "test")} excluded` : "There were no other tests to compare."}</p>
            {excluded > 0 && (
              <dl className="comparison-tally">
                <div>
                  <dt>Fewer than 10 shared models</dt>
                  <dd>{small.length}</dd>
                </div>
                <div>
                  <dt>Released at the same time or later</dt>
                  <dd>{d.skipped_later ?? 0}</dd>
                </div>
                <div>
                  <dt>Less than 10% of the scoring range left</dt>
                  <dd>{d.skipped_saturated ?? 0}</dd>
                </div>
              </dl>
            )}
          </>
        )}
      </section>
      <Fold title="Comparison data and scoring">
        {hasPairs && (
          <Fold title={`All ${near.n} shared models`} id="novelty-models">
            <ModelPlot kind="novelty" name={b.name} rows={shared} color={groupColor(b.group)} peer={near.name} />
          </Fold>
        )}
        {d.considered > 0 && (
          <Fold title="Scoring and uncertainty" id="novelty-calculation">
            <p>{noveltyOutcome(axis).reason}</p>
            {near && limit && (
              <p>
                With {near.n} shared models, the correlation between the gaps must exceed{" "}
                <strong>{corr(limit.cutoff)}</strong> before we deduct points. The comparison with {near.name} reached{" "}
                <strong>{corr(near.r)}</strong>.
              </p>
            )}
            <p>
              A correlation of 1 means the gaps move together perfectly. At zero, there is no linear relationship between
              them. Only a positive correlation can lower Novelty.
            </p>
            <p>
              We compare matching model versions. For each pair, we convert scores to log odds after limiting them to 1%
              through 99%. We fit a separate line to each set of scores using overall model strength. The example opens on
              the model that fell furthest below its estimate here on that scale. The table shows percentages, so for scores
              below 1% or above 99% the gap can change direction.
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
                  pair the lower end is {corr(limit.lower)}. We use zero if the interval includes zero.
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
                  We use Fisher’s transformation. We subtract 1.645 ÷ √({near.n} − 4) from the inverse hyperbolic tangent of{" "}
                  {corr(near.r)} and convert back with the hyperbolic tangent. Four accounts for the usual three degrees of
                  freedom and one adjustment for strength.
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
          <Fold title={rows.length ? `${count(rows.length, "comparison")} and exclusions` : "Excluded comparisons"}>
            <p>
              Each pair needs 10 shared model versions with strength estimates.{" "}
              {d.released ? `The release cutoff was ${d.released}.` : "There was no release cutoff for this benchmark."} We
              skip tests with less than 10% of the usable scoring range left. Tests with missing dates can qualify.
            </p>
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
      </Fold>
    </>
  );
}

export function NoveltyReport(props: Props) {
  const { axis, b, data } = props;
  return (
    <div className="novelty-report">
      {axis.score == null ? (
        <ScoreDecision axis={axis} />
      ) : axis.detail.method === "catalog" ? (
        <DesignComparison b={b} data={data} axis={axis} />
      ) : (
        <ModelComparison {...props} />
      )}
      <Fold title="Task design">
        <DesignChange b={b} data={data} />
      </Fold>
    </div>
  );
}
