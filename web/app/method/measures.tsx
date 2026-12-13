import { purposes, scopeOf } from "./criteria";
import { CheckExplorer } from "@/components/check-explorer";
import { ModelPlot } from "@/components/model-plot";
import { modelScores } from "@/lib/data";
import { pairedModels, type Comparison } from "@/lib/novelty";
import { NoveltyGraphs } from "@/components/novelty-graphs";
import { definitions } from "@/lib/definitions";
import { axisOf, percent, points } from "@/lib/explain";
import type { Axis, Benchmark, Leaderboard } from "@/lib/types";
import { checkNames, shortcutExamples, shortcuts } from "@/lib/checks";
import { Example, Fold, Meter, NextLink, Stats } from "@/components/reader-parts";
import { HeadroomCalculator, NoveltyCalculator } from "@/components/method-calculators";

const guidance: Record<string, { example: string; slug: string }> = {
  outcome_validity: {
    example: "A test checks that a file exists. An empty file would pass even though the user asked for a report.",
    slug: "frontiercode",
  },
  task_validity: {
    example:
      "A correct query returns no rows because the database wasn’t restored between tasks. The model gets a failure for someone else’s mistake.",
    slug: "swe-bench-verified",
  },
  construct_validity: {
    example:
      "If a model can pick the right answer without seeing the passage, a high score tells you less about reading comprehension.",
    slug: "gpqa-diamond",
  },
  reporting: {
    example:
      "Two labs test the same model, but one allows ten attempts. Without the attempt limit, readers can’t tell what caused the difference.",
    slug: "mmlu-pro",
  },
  usefulness: {
    example:
      "A release report from a model developer counts separately from a score published by an independent evaluator.",
    slug: "hle",
  },
  contamination: {
    example:
      "A private test set can keep answers out of training. A public test can reduce the risk by adding questions written after a model’s training cutoff.",
    slug: "livecodebench",
  },
};

function standardSource(source: string) {
  const names: Record<string, string> = {
    ABC: "Agentic Benchmark Checklist",
    BB: "BetterBench",
    MWM: "Measuring What Matters",
    BBX: "Bench-Bench",
  };
  return names[source] ?? source.replace(/([a-z])(\d{4})$/, "$1 $2");
}

export function Names({ bs, anchor = "" }: { bs: Benchmark[]; anchor?: string }) {
  return (
    <>
      {bs.map((b, i) => (
        <span key={b.slug}>
          {i > 0 && ", "}
          <a href={`/b/${b.slug}/${anchor}`}>{b.name}</a>
        </span>
      ))}
    </>
  );
}

export function AuditedMeasure({ axis, data }: { axis: Axis; data: Leaderboard }) {
  const { example, slug } = guidance[axis.key];
  const rules = (data.checklist ?? []).filter((i) => i.axis === axis.key);
  const sample = data.benchmarks.find((b) => b.slug === slug) ?? data.benchmarks[0];
  const a = axisOf(sample, axis.key);
  const d = a?.detail;
  const total = d && d.pass + d.fail + d.unverifiable;
  const half = d?.documented_only ?? 0;
  const full = (d?.pass ?? 0) - half;
  const audit = (full + 0.5 * half) / total;
  const entries = rules.map((rule) => {
    const matches = data.benchmarks.filter((b) => b.findings.some((f) => f.id === rule.id && f.status !== "na"));
    const failed = matches.find(
      (b) =>
        b.findings.some((f) => f.id === rule.id && f.status === "fail") && !shortcuts(b).untested.includes(rule.id),
    );
    const passed = matches.find((b) => b.findings.some((f) => f.id === rule.id && f.status === "pass"));
    return {
      id: rule.id,
      content: (
        <section id={`rule-${rule.id}`} tabIndex={-1}>
          <h2>{checkNames[rule.id]}</h2>
          <dl className="criterion">
            <div>
              <dt>Purpose</dt>
              <dd>{purposes[rule.id]}</dd>
            </div>
            <div>
              <dt>Applies to</dt>
              <dd>{scopeOf(rule.id, rule.applies_to)}</dd>
            </div>
            <div>
              <dt>Pass criterion</dt>
              <dd>{rule.text}</dd>
            </div>
            {shortcutExamples[rule.id] && (
              <div>
                <dt>Example</dt>
                <dd>{shortcutExamples[rule.id]}</dd>
              </div>
            )}
            <div>
              <dt>Source</dt>
              <dd>
                <a href="#sources">{standardSource(rule.source)}</a> · {rule.id}
                {rule.scored === false && (
                  <>
                    {" "}
                    · <a href="#checklist-quality">Unscored</a>
                  </>
                )}
              </dd>
            </div>
          </dl>
          <div className="source-links">
            {passed && <NextLink href={`/b/${passed.slug}/#check-${rule.id}`}>Pass · {passed.name}</NextLink>}
            {failed && <NextLink href={`/b/${failed.slug}/#check-${rule.id}`}>Failure · {failed.name}</NextLink>}
          </div>
        </section>
      ),
    };
  });
  return (
    <>
      <div className="method-title">
        <h2>{axis.label}</h2>
        <p>{definitions[axis.key]}</p>
      </div>
      {entries.length > 0 && <CheckExplorer entries={entries} initial={entries[0].id} category={axis} />}
      <div className="audit-scoring">
        <div>
          <h3>Scoring</h3>
          <p>
            Verified passes earn 1 point. A documented practice without direct verification can earn ½. Failed and
            unverified checks earn 0. We average the credits across applicable scored checks and multiply by 100.
          </p>
          <NextLink href="#check-scoring">Evidence requirements</NextLink>
        </div>
        {a && d && total > 0 && (
          <div className="worked-example">
            <h3>
              <a href={`/b/${sample.slug}/#${axis.key}`}>{sample.name}</a>
            </h3>
            <Stats
              entries={[
                ["Full credit", full],
                ["Half credit", half],
                ["Zero credit", d.fail + d.unverifiable],
              ]}
            />
            <p className="formula">
              ({full} + {half} × ½) ÷ {total} × 100 ≈ {points(audit)} points
            </p>
            {d.probe_score != null && (
              <p>
                The <a href="#grader-tests">grader tests</a> cap this at {points(d.probe_score)}.
              </p>
            )}
            {d.drift && (
              <p>
                Average this with {points(d.drift.score)} for the release-date comparison to get {points(a.score!, 0)}.
              </p>
            )}
          </div>
        )}
      </div>
      <Fold title="Example">
        <p>{example}</p>
      </Fold>
      {axis.key === "usefulness" && (
        <Fold title="Citations">
          <p>
            We count papers citing a benchmark paper or announcement. Our automatic lookup uses arXiv records in
            OpenAlex. An unavailable count is unverified and earns no credit. Release posts and independent evaluations
            count separately.
          </p>
        </Fold>
      )}
      {axis.key === "contamination" && (
        <Fold title="Scoring">
          <p>
            Published safeguards, a private test set and new tasks each earn full credit when documented. Testing for
            training overlap requires results from evaluated models.
          </p>
        </Fold>
      )}
      {axis.key === "outcome_validity" && (
        <Fold title="Grading and shortcut penalties">
          <p>
            Grading uses the lower of the audit score and the <a href="#grader-tests">grader test limit</a>. A failure
            that lets a model get credit without doing the task can also lower the{" "}
            <a href="#shortcuts">shortcut factor</a>. An unverified check only affects the ordinary score.
          </p>
        </Fold>
      )}
      {axis.key === "task_validity" && (
        <Fold title="Answer access during a test">
          <p>
            Tasks checks whether an agent can get the answer during a run. <a href="#contamination">Leak protection</a>{" "}
            checks whether a model may have learned it before the run.
          </p>
        </Fold>
      )}
      {axis.key === "contamination" && (
        <Fold title="Before and after release">
          <p>
            Using the fitted score for each model’s strength, we calculate how far each result is above or below
            expectations on a log-odds scale. We compare the average for models available when the benchmark came out
            with those released more than 182 days later.
          </p>
          <p className="formula">Release-date score = 100 × (1 − increase in average log odds)</p>
          <p>
            We keep the score between 0 and 100 and average it with the checklist. Without a fitted curve or ten models
            per group, only the checklist counts. A jump can also reflect real progress on this skill.
          </p>
        </Fold>
      )}
    </>
  );
}

function MethodGroup({
  data,
  kind,
  method,
  title,
  children,
  id,
}: {
  data: Leaderboard;
  id?: string;
  kind: "headroom" | "novelty" | "reliable";
  method: string;
  title: string;
  children: React.ReactNode;
}) {
  const bs = data.benchmarks.filter((b) => b.data?.methods?.[kind] === method);
  const key = { headroom: "discriminative_power", novelty: "novelty", reliable: "reliability" }[kind];
  return (
    <Fold title={title} id={id}>
      {children}
      {bs.length > 0 && (
        <Fold title="Benchmarks">
          <Names bs={bs} anchor={`#${key}`} />
        </Fold>
      )}
    </Fold>
  );
}

export function Headroom({ data }: { data: Leaderboard }) {
  const b = ["zerobench", "hle", "frontiercode"]
    .map((slug) => data.benchmarks.find((x) => x.slug === slug))
    .find((item) => item && axisOf(item, "discriminative_power")?.detail.method === "curve");
  const axis = b && axisOf(b, "discriminative_power");
  const d = axis?.detail;
  const rows = b ? modelScores(b).filter((row) => row.strength != null) : [];

  return (
    <>
      <h2>Headroom</h2>
      <p className="lede">{definitions.discriminative_power}</p>
      {b && axis?.score != null && d?.frontier_strength != null && d.months_to_90 != null && rows.length > 0 ? (
        <>
          <ModelPlot
            kind="headroom"
            name={b.name}
            rows={rows}
            color="#164ed9"
            frontier={d.frontier_strength}
            difficulty={d.difficulty}
            low={d.random_baseline ?? 0}
            high={d.ceiling ?? 1}
            slope={d.slope}
            showRoom
          />
          <div className="decision-line">
            <a href={`/b/${b.slug}/#discriminative_power`}>
              <strong>
                {b.name} · Headroom {points(axis.score, 0)}/100
              </strong>
            </a>
            <span>At the current pace, leaders would reach 90% in {Number(d.months_to_90.toFixed(1))} months.</span>
          </div>
          <Fold title="Try the scoring calculator">
            <HeadroomCalculator expected={d.expected_frontier * 100} forecast={d.months_to_90} />
          </Fold>
        </>
      ) : (
        <HeadroomCalculator />
      )}
      <MethodGroup data={data} kind="headroom" method="curve" title="Expected scores">
        <p>
          The strongest models may never have taken this test. A difficulty curve estimates how they would score using
          their results elsewhere. It needs at least ten models on the same <a href="#model-strength">strength scale</a>{" "}
          and a slope above 0.05.
        </p>
        <p className="formula">Expected share = 1 ÷ (1 + exp(−slope × (strength − difficulty)))</p>
        <p>
          Difficulty is the strength at which the curve reaches half the usable range. Slope controls how quickly it
          rises. We read the curve at the median strength of the five strongest models.
        </p>
        <p>
          We extend the last 18 months of record strength gains to estimate when the curve will reach 90%. A missing
          upward trend leaves the time estimate out. A test already at 90% gets zero for that component.
        </p>
      </MethodGroup>
      <MethodGroup data={data} kind="headroom" method="observed" title="Observed scores">
        <p>
          With at least ten scores, we take the room above the best result. Where possible we average it with the time
          to the ceiling at recent record pace and the share of top-ten neighbors we can tell apart.
        </p>
        <p>
          To count as separated, a gap must exceed 1.96 times the combined standard error. We need at least four top-ten
          results with errors. Time uses the full ceiling in this fallback.
        </p>
      </MethodGroup>
      <MethodGroup data={data} kind="headroom" method="best score" title="Small samples">
        <p>
          We use only the fraction above the best observed score. Missing strong models can make this estimate too high.
        </p>
      </MethodGroup>
      <MethodGroup data={data} kind="headroom" method="arena" title="Elo ratings">
        <p>
          We estimate how often the leader would beat fifth place using the Elo gap. A 50% chance earns zero. A 75%
          chance or higher earns 100. Halfway between them, a 62.5% chance earns 50. This measures separation among
          leaders.
        </p>
      </MethodGroup>
    </>
  );
}

export function Novelty({ data }: { data: Leaderboard }) {
  // Show one weak match and one strong match, using the same observations as the reports.
  const examples = ["livecodebench", "tau-bench", "mmlu-pro"]
    .flatMap((slug) => {
      const b = data.benchmarks.find((item) => item.slug === slug);
      if (!b) return [];
      const axis = axisOf(b, "novelty");
      const near = axis?.detail.nearest as Comparison | undefined;
      if (axis?.score == null || near?.r == null || near.r_raw == null) return [];
      const rows = pairedModels(modelScores(b));
      if (!rows.length || rows.length !== near.n) return [];
      return [
        {
          slug,
          name: b.name,
          peer: near.name,
          raw: near.r_raw,
          adjusted: near.r,
          lower: near.r_low,
          score: axis.score,
          rows,
        },
      ];
    })
    .slice(0, 2);
  return (
    <>
      <div className="method-title">
        <h2>Novelty</h2>
        <p>{definitions.novelty}</p>
      </div>
      <p className="novelty-intro">
        Strong models tend to score well on many tests. To isolate what two tests share, we ask whether the same models
        beat expectations on both after accounting for overall strength.{" "}
        <a href="#novelty-method">Equations and assumptions</a>
      </p>
      {examples.length > 0 ? <NoveltyGraphs examples={examples} /> : <NoveltyCalculator />}
      <section className="derivation" id="novelty-method" tabIndex={-1}>
        <h3>How we calculate novelty</h3>
        <div>
          <h4>Choose comparisons</h4>
          <div>
            <p>
              For each candidate benchmark B, match model versions to the benchmark being rated, A. We need at least 10
              shared versions with a strength estimate. We use all matches, across subject areas.
            </p>
            <p>
              When both dates are known, B must predate A. We skip B if its best score leaves less than 10% of the range
              from chance to the ceiling. An older test that models have exhausted is a weak substitute. Missing dates
              or an unknown range do not by themselves exclude a pair.
            </p>
          </div>
        </div>
        <div>
          <h4>Estimate expected scores</h4>
          <div>
            <p>
              For each model i, convert its fractional score p to log odds y. We clip p to [0.01, 0.99] so perfect
              scores and zeros stay finite. For each test j in the pair, fit a separate line by ordinary least squares
              on the same n models.
            </p>
            <p className="math">
              y<sub>ij</sub> = ln(p<sub>ij</sub> / (1 − p<sub>ij</sub>))
            </p>
            <p className="math">
              e<sub>ij</sub> = y<sub>ij</sub> − (α<sub>j</sub> + β<sub>j</sub> θ<sub>i</sub>)
            </p>
            <p>
              θ is <a href="#model-strength">model strength</a> estimated without A. B can contribute to θ. The
              intercept α and slope β set the expected score. A positive residual e means the model exceeded it.
            </p>
          </div>
        </div>
        <div>
          <h4>Measure shared variation</h4>
          <div>
            <p>
              The first plot labels scores as percentages and computes Pearson correlation on log odds. The second uses
              the residuals. This gives the partial correlation controlling for strength.
            </p>
            <p className="math">
              r<sub>B</sub> = corr(e<sub>A</sub>, e<sub>B</sub>)
            </p>
            <p>
              Positive r means the same models tend to exceed expectations on both tests. Negative correlation indicates
              a tradeoff. We only penalize positive agreement. Constant strength or constant residuals leave the
              correlation undefined.
            </p>
          </div>
        </div>
        <div>
          <h4>Account for sample size</h4>
          <div>
            <p>
              A high correlation from a few models can be unstable. For positive r we use Fisher’s transformation to
              estimate a one-sided 95% lower bound, floored at zero.
            </p>
            <p className="math">
              z = atanh(min(r<sub>B</sub>, 0.999999))
            </p>
            <p className="math">
              L<sub>B</sub> = max(0, tanh(z − 1.645 / √(n − 4)))
            </p>
            <p>
              The cap keeps z finite. The standard error uses n − 4 because we control for one variable. We subtract
              1.645 standard errors and transform back to correlation units. Nonpositive or undefined correlations
              contribute zero.
            </p>
          </div>
        </div>
        <div>
          <h4>Score the strongest match</h4>
          <div>
            <p className="math">
              L = max<sub>B</sub> L<sub>B</sub>
            </p>
            <p className="math">Novelty = 100 × (1 − L²)</p>
            <p>
              In a linear regression of one set of residuals on the other, r² is the fraction of variation explained. We
              use L² as a conservative estimate. Taking the largest bound avoids counting similar peers repeatedly. The
              higher r breaks ties.
            </p>
            <p>
              <strong>100 means no deduction.</strong> A small sample can produce a zero bound even when overlap exists.
              The interval is approximate for each pair. Related model versions may violate independence, and comparing
              many peers increases the chance of a false match. We make no multiple-comparison adjustment.
            </p>
          </div>
        </div>
      </section>
      <MethodGroup data={data} kind="novelty" method="data" title="Score data and implementation">
        <p>
          Strength comes from a one-factor fit to observed log odds on other benchmarks with at least eight scores. We
          initialize each model with its mean score after centering each test. We alternate between updating test
          coefficients and model strengths for 200 iterations with a ridge penalty of 0.1, standardizing strengths after
          each iteration.
        </p>
        <NextLink href="https://github.com/karthikcsq/bench-bench/blob/main/benchbench/metrics.py" external>
          Scoring code
        </NextLink>
      </MethodGroup>
      <MethodGroup
        data={data}
        kind="novelty"
        method="catalog"
        id="design-comparison"
        title="Fallback when score comparisons are insufficient"
      >
        <p>
          We use the catalog when A has fewer than ten scores, or when no positive match exists and no pair with at
          least ten shared models was excluded by release date or saturation. If either filter removed a pair and no
          positive match remains, the data method gives 100 instead.
        </p>
        <p>
          The catalog compares benchmarks in the same area with a Headroom score of at least 10. If the test has a known
          release date, only peers with an earlier known date qualify.
        </p>
        <p>
          We divide the number of shared grading methods by the number of distinct methods across the pair. We add 0.25
          if both use agents or both use static tasks, then cap the sum at 1.
        </p>
        <p className="formula">Novelty = 100 − 60 × largest similarity</p>
        <p>
          We cap the deduction at 60 points because task design is indirect evidence. If no peer qualifies, the
          deduction is zero. This estimate can miss two tests that measure the same skill with different graders.
        </p>
      </MethodGroup>
    </>
  );
}

export function Reliability({ data }: { data: Leaderboard }) {
  const b = data.benchmarks.find((b) => b.slug === "frontiercode") ?? data.benchmarks[0];
  const a = axisOf(b, "reliability");
  const d = a?.detail;
  const rows = (data.benchmarks ?? []).filter((x) => x.data?.methods.reliable === "data");
  const estimated = rows.filter((x) => axisOf(x, "reliability")?.detail.stderr_source === "estimated from item count");
  return (
    <>
      <h2>Reliability</h2>
      <p className="lede">{definitions.reliability}</p>
      <Example>
        With a typical standard error of 2 points, two independent scores need a gap of roughly 8 points for a reliable
        comparison at our chosen power.
      </Example>
      {a?.score != null && d && (
        <div className="worked-example">
          <h3>
            <a href={`/b/${b.slug}/#reliability`}>{b.name}</a>
          </h3>
          {d.snr_score != null && <Meter label="Signal vs. noise" value={d.snr_score} text={points(d.snr_score)} />}
          {d.power != null && <Meter label="Detecting record gains" value={d.power} text={points(d.power)} />}
          {d.rank_stability != null && (
            <Meter
              label="Rank stability"
              value={Math.max(0, d.rank_stability)}
              text={points(Math.max(0, d.rank_stability))}
            />
          )}
          <p className="formula">Mean of the available components ≈ {points(a.score, 0)}</p>
        </div>
      )}
      <Fold title="Signal and noise">
        <p>
          The signal is the standard deviation of recent model scores. The noise is their median standard error. We use
          the past year, or up to ten of the most recent models if fewer than five qualify.
        </p>
        <p className="formula">Points = 100 × log(signal ÷ noise) ÷ log(20)</p>
        <p>A ratio of 1 or less earns zero. A ratio of 20 or higher earns 100.</p>
      </Fold>
      <Fold title="Detectable gains">
        <p>
          We estimate the minimum detectable gap at 80% power for a two-sided 5% test. This means a true gap of that
          size would usually produce a statistically significant result.
        </p>
        <p className="formula">Detectable gap ≈ 2.8 × √2 × median standard error</p>
        <p>
          We divide the median increase between consecutive records over the last 18 months by this gap, up to full
          credit. Fewer than two new records leave this component out.
        </p>
      </Fold>
      <Fold title="How we simulated scores" id="score-simulation">
        <p>
          <strong>We didn’t rerun the models.</strong> We used published scores to estimate how often uncertainty alone
          could change the ranking.
        </p>
        <p>
          We take up to ten top scores with error estimates. For each score, we draw two independent values from a
          normal distribution centered on the published score, with its standard error as the spread. That gives us two
          rankings. We repeat this 1,000 times.
        </p>
        {d?.rank_stability != null && (
          <Example>
            {d.stderr_source === "estimated from item count" && b.data?.n_items != null && (
              <>
                For {b.name}, we estimated each score’s uncertainty from {b.data.n_items} tasks. This leaves out
                variation in model behavior between runs.{" "}
              </>
            )}
            In {percent((1 + d.rank_stability) / 2)} of the pairwise comparisons for {b.name}, the same model ranked
            higher in both simulated rankings.
          </Example>
        )}
        <p>
          To score rank stability, we give each model pair +1 for the same order, −1 for a reversal and zero for a tie.
          We average those values (Kendall’s τ), replace negative averages with zero and multiply by 100.
        </p>
      </Fold>
      <Fold title="Error estimates">
        <p>
          A standard error estimates how much a score might move on another sample. We use published values when at
          least five models have them. Otherwise we can approximate them from the question count.
        </p>
        <p className="formula">Estimated error = √(score × (1 − score) ÷ items)</p>
        <p>
          This assumes independent pass/fail items. Weighted scores and repeated tasks can have different uncertainty.
        </p>
        <Fold title="Published errors">
          <Names bs={rows.filter((b) => !estimated.includes(b))} anchor="#reliability" />
        </Fold>
        <Fold title="Estimated errors">
          <Names bs={estimated} anchor="#reliability" />
        </Fold>
      </Fold>
      <MethodGroup data={data} kind="reliable" method="item count" title="Too few model scores">
        <p>
          We estimate the smallest detectable gap at the observed best score using the item count. A typical record gain
          on other benchmarks divided by this gap gives the score, capped at 100.
        </p>
      </MethodGroup>
      <MethodGroup data={data} kind="reliable" method="scatter" title="No published errors or item count">
        <p>
          The spread around the difficulty curve estimates noise. Differences between models also contribute to that
          spread, so this method can understate reliability. When no estimate is possible we{" "}
          <a href="#rating">use the median in the rating</a>.
        </p>
      </MethodGroup>
      <MethodGroup data={data} kind="reliable" method="arena" title="Elo ratings">
        <p>
          We use Elo points and their published error estimates directly. The ratios stay comparable because numerator
          and denominator have the same units.
        </p>
      </MethodGroup>
      <NextLink href={`/b/${b.slug}/#reliability`}>See the {b.name} calculation</NextLink>
    </>
  );
}
