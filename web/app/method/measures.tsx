import { AdoptionMath, ModelCoverage } from "@/components/adoption";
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
import { Fold, Meter, NextLink, Stats } from "@/components/reader-parts";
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
      {axis.key === "usefulness" && (
        <section id="adoption-method" className="derivation" tabIndex={-1}>
          <h3>Which models have results?</h3>
          <div>
            <h4>Evaluation recency</h4>
            <div>
              <p>
                <a href="#rule-U.6">Recent publication</a> earns one checklist point for results published in the six
                months before the audit. A new result can still be for an old model. We separately measure the age of
                the newest matched model at the score snapshot. Its release date is not the evaluation date.
              </p>
              <p className="math">R = clip((180 − age in days) / 90, 0, 1)</p>
              <p>
                We give full credit through 90 days and reduce it linearly to zero at 180 days. These windows allow time
                to publish results.
              </p>
            </div>
          </div>
          <div>
            <h4>Frontier coverage</h4>
            <div>
              <p>
                Start with models released in the previous 182 days with a result on another benchmark in the same area.
                Rank them by <a href="#model-strength">strength</a> estimated without the target. Use up to five
                leaders. This group can differ from Headroom’s global frontier.
              </p>
              <p>
                Each model needs a version with results on at least three other tests in the strength fit. We rank its
                best-documented eligible version, breaking ties by version key. Any matched effort setting counts once
                per public model name.
              </p>
              <p className="math">C = leaders with results / eligible leaders</p>
              <p>
                We omit C if fewer than three qualify. We omit both measures if fewer than half of results match dated
                models in the strength fit, or none match. An absent result means we could not match one in our
                snapshot. Private runs and naming differences can leave gaps.
              </p>
            </div>
          </div>
          <div>
            <h4>Adoption score</h4>
            <div>
              <p className="math">100 × (checklist credit + R + 2C) / (scored checks + 3)</p>
              <p>
                Omit missing terms and their weights. We give coverage twice the weight of recency because a single new
                model may tell us little about the leaders. These weights are judgment calls. The overall weight of
                Adoption stays unchanged.
              </p>
              {d?.adoption && (
                <>
                  <h4>Example · {sample.name}</h4>
                  <ModelCoverage b={sample} example />
                </>
              )}
            </div>
          </div>
        </section>
      )}
      <div className="audit-scoring">
        <div>
          <h3>Scoring</h3>
          <p>
            Verified passes earn 1 point. A documented practice without direct verification can earn ½. Failed and
            unverified checks earn 0. We average the credits across applicable scored checks and multiply by 100.
          </p>
          <p className="math">Checklist = 100 × (full + ½ × partial) / applicable</p>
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
            {axis.key === "usefulness" && <AdoptionMath axis={a} credit={full + half / 2} total={total} />}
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
        <section className="derivation" id="release-drift" tabIndex={-1}>
          <h3>How we measure a change after release</h3>
          <div>
            <h4>Compare similar models</h4>
            <div>
              <p>
                For this check, clip the <a href="#headroom-method">share above chance</a> to [0.01, 0.99].
                Fit a line to its log odds by least squares against model strength. Subtract the prediction to get each
                model’s error eᵢ.
              </p>
              <p className="math">eᵢ = ln(pᵢ / (1 − pᵢ)) − (α + βθᵢ)</p>
              <p>
                Compare models released by the benchmark’s release date with those released more than 182 days later.
                Exclude the intervening period and models without dates from the group averages.
              </p>
            </div>
          </div>
          <div>
            <h4>Adjust the checklist score</h4>
            <div>
              <p className="math">Δ = mean(e after) − mean(e before)</p>
              <p className="math">Release score = 100 × (1 − clip(Δ, 0, 1))</p>
              <p>
                With at least ten models per group, average the release score with the checklist score. For example, an
                increase of 0.2 log odds gives 80 release points. A checklist score of 60 then becomes 70. Without both
                groups we use the checklist alone.
              </p>
              <p>
                A positive shift can reflect training exposure or genuine progress on a skill the strength estimate
                misses. This comparison cannot distinguish the two.
              </p>
            </div>
          </div>
        </section>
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
      <div className="method-title">
        <h2>Headroom</h2>
        <p>{definitions.discriminative_power}</p>
      </div>
      {b && axis?.score != null && d?.frontier_strength != null && d.months_to_90 != null && rows.length > 0 ? (
        <>
          <ModelPlot
            kind="headroom"
            name={b.name}
            rows={rows}
            color="var(--link)"
            frontier={d.frontier_strength}
            difficulty={d.difficulty}
            low={d.random_baseline ?? 0}
            high={d.ceiling ?? 1}
            slope={d.slope}
            showRoom
          />
          <div className="method-result num">
            <div>
              <span>Expected share</span>
              <strong>{percent(d.expected_frontier)}</strong>
            </div>
            <div>
              <span>Room left</span>
              <strong>{points(d.room)} / 100</strong>
            </div>
            <div>
              <span>Time to 90%</span>
              <strong>{d.months_to_90.toFixed(1)} months</strong>
            </div>
            <div>
              <span>Headroom</span>
              <strong>
                ({points(d.room)} + {points(Math.min(1, d.months_to_90 / 24))}) ÷ 2 ≈{" "}
                <a href={`/b/${b.slug}/#discriminative_power`}>{points(axis.score)}</a>
              </strong>
            </div>
            <p>
              For {b.name}, the fitted curve reaches halfway at strength {d.difficulty.toFixed(2)}. The current frontier
              is {d.frontier_strength.toFixed(2)}.
              {d.months_to_90 >= 24 && " The projection exceeds two years, so the time component earns all 100 points."}
            </p>
          </div>
          <Fold title="Try the scoring calculator">
            <HeadroomCalculator expected={d.expected_frontier * 100} forecast={d.months_to_90} />
          </Fold>
        </>
      ) : (
        <HeadroomCalculator />
      )}
      <section className="derivation" id="headroom-method" tabIndex={-1}>
        <h3>How we calculate headroom</h3>
        <div>
          <h4>Read the curve</h4>
          <div>
            <p>
              The horizontal axis is strength, not time. A logistic curve gets steeper up to its midpoint and flattens
              afterward. That shape alone cannot tell us whether models are improving faster over time.
            </p>
            <p>
              The solid line spans the weakest to strongest matched model. Dashes show predictions beyond those
              observations. The diamond shows where we read the fitted curve. Changing the frontier moves the
              diamond along the curve without changing its slope.
            </p>
          </div>
        </div>
        <div>
          <h4>Set the scale</h4>
          <div>
            <p>
              Let b be the score for random guessing and c the maximum score. A model scoring sᵢ covers a fraction pᵢ of
              that range. Scores below chance give negative values.
            </p>
            <p className="math">pᵢ = (sᵢ − b) / (c − b)</p>
            <p>
              For example, 70% on a test with four equally likely choices covers (70 − 25) / (100 − 25) = 60% of the
              range above chance.
            </p>
          </div>
        </div>
        <div>
          <h4>Fit the difficulty curve</h4>
          <div>
            <p>
              Match at least ten results to <a href="#model-strength">model strengths</a> θᵢ estimated from other tests.
              Fit a logistic curve directly to the observed shares. A five-point miss costs the same near the
              ceiling as it does in the middle.
            </p>
            <p className="math">p̂(θ) = 1 / (1 + exp(−β(θ − d)))</p>
            <p className="math">Minimize Σᵢ (pᵢ − p̂(θᵢ))² over β and d</p>
            <p>
              We give each result equal weight. We use the fitted curve when strengths vary, the fit converges and
              the slope parameter β exceeds 0.05. Larger β makes the curve steeper.
            </p>
            <p>
              At difficulty d, the expected share is ½. The graph converts that share back to score units with b + (c −
              b)p̂(θ).
            </p>
          </div>
        </div>
        <div>
          <h4>Estimate room left</h4>
          <div>
            <p>
              F is the median strength of the five strongest model versions on the full scale, including settings from the same provider. Using the median limits the
              influence of an unusually strong leader. We evaluate the curve at F, even if those models have no reported
              score here.
            </p>
            <p className="math">R = 1 − p̂(F)</p>
            {d?.slope && d.frontier_strength != null && (
              <p>
                For {b?.name}, β = {d.slope.toFixed(3)}, F = {d.frontier_strength.toFixed(3)} and d ={" "}
                {d.difficulty.toFixed(3)}. Substituting gives R ≈ {percent(d.room)}.
              </p>
            )}
          </div>
        </div>
        <div>
          <h4>Project time to 90%</h4>
          <div>
            <p>
              At each dated model release, take the highest strength reached so far. Fit a straight line to those
              records over the last 548 days, including releases that set no new record. Its slope g is the gain per
              30.44 days.
            </p>
            <p className="math">θ₉₀ = d + ln(9) / β</p>
            <p className="math">Months = max(0, (θ₉₀ − F) / g)</p>
            <p>
              At 90%, the odds are nine to one. Solving the curve for that point avoids projecting all the way to a
              ceiling the curve only approaches. We need three or more observations spanning distinct dates and g &gt;
              0.0001.
            </p>
            {d && d.monthly_gain > 0 && (
              <p>
                For {b?.name}, the projected target is {(d.difficulty + Math.log(9) / d.slope).toFixed(3)}. At{" "}
                {d.monthly_gain.toFixed(3)} strength units per month, that takes about {d.months_to_90.toFixed(1)}{" "}
                months.
              </p>
            )}
          </div>
        </div>
        <div>
          <h4>Combine room and time</h4>
          <div>
            <p className="math">T = min(1, Months / 24)</p>
            <p className="math">Headroom = 100 × (R + T) / 2</p>
            <p>
              We give equal weight to remaining room and projected time, with full time credit at two years. If the
              trend cannot be estimated, Headroom is 100 × R. The projection assumes progress continues at the same
              pace. Extrapolation is especially uncertain when F lies beyond the observed models.
            </p>
          </div>
        </div>
        <div id="version-projections" tabIndex={-1}>
          <h4>Project older models</h4>
          <div>
            <p>When a new release lacks weaker models, we estimate how older models might score.
              We need five distinct models with matching version IDs on both releases. Agent settings may differ.</p>
            <p className="math">Δ = median(logit(new) − logit(old))</p>
            <p className="math">Projected score = p × exp(Δ) / (1 − p + p × exp(Δ))</p>
            <p>Here p is the earlier score. For the shift, we clip scores to 1%–99% before taking log odds.
              We hold out each shared model in turn. The adjustment must lower scores and beat both the unchanged
              score and the other models’ median on the new release by mean absolute error.</p>
            <p>With ten or more measured strengths, we only fill gaps below the weakest measured model.
              We exclude models already tested on the new version. Estimates outside the shared range are
              extrapolations. Projections never count as measurements or change ratings.</p>
          </div>
        </div>
      </section>
      <MethodGroup data={data} kind="headroom" method="curve" title="Benchmarks with a fitted curve">
        <NextLink href="https://github.com/karthikcsq/bench-bench/blob/main/benchbench/metrics.py" external>
          Scoring code
        </NextLink>
      </MethodGroup>
      <MethodGroup data={data} kind="headroom" method="observed" title="Observed scores">
        <p>
          If the curve is unavailable but at least ten scores exist, we measure room above the best result. Where
          possible we average it with the time to the ceiling at recent record pace and the share of top-ten neighbors
          we can tell apart.
        </p>
        <p>
          To count as separated, a gap must exceed 1.96 times the combined standard error. We need at least four top-ten
          results with errors. We fit the same 548-day trend to running best scores instead of strength. With a positive
          monthly slope above 0.0001, time runs to the full ceiling.
        </p>
        <p className="formula">Room = clip((ceiling − best) / (ceiling − chance), 0, 1)</p>
        <p className="formula">Time = clip((ceiling − best) / (24 × monthly gain), 0, 1)</p>
        <p className="formula">Headroom = 100 × mean(room, separated share, time)</p>
        <p>We omit unavailable terms. The combined error for two scores is √(SE₁² + SE₂²).</p>
      </MethodGroup>
      <MethodGroup data={data} kind="headroom" method="best score" title="Small samples">
        <p>
          Headroom = 100 × clip((ceiling − best) / (ceiling − chance), 0, 1). Missing strong models can make this
          estimate too high.
        </p>
      </MethodGroup>
      <MethodGroup data={data} kind="headroom" method="arena" title="Elo ratings">
        <p>
          We estimate how often the leader would beat fifth place using the Elo gap. A 50% chance earns zero. A 75%
          chance or higher earns 100. Halfway between them, a 62.5% chance earns 50. This measures separation among
          leaders. Elo has no fixed ceiling.
        </p>
        <p className="formula">
          P = 1 / (1 + 10<sup>(Elo₅ − Elo₁) / 400</sup>)
        </p>
        <p className="formula">Headroom = 100 × clip((P − 0.5) / 0.25, 0, 1)</p>
      </MethodGroup>
    </>
  );
}

export function Novelty({ data }: { data: Leaderboard }) {
  // Show one weak match and one strong match, using the same observations as the reports.
  const examples = ["livecodebench", "tau2-bench", "mmlu-pro"]
    .flatMap((slug) => {
      const b = data.benchmarks.find((item) => item.slug === slug);
      if (!b) return [];
      const axis = axisOf(b, "novelty");
      const near = axis?.detail.nearest as Comparison | undefined;
      if (axis?.score == null || near?.r == null || near.r_raw == null) return [];
      const rows = pairedModels(modelScores(b, true));
      if (!rows.length || rows.length !== near.n) return [];
      return [
        {
          slug,
          name: b.name,
          peer: near.name,
          controls: near.release_controls,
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
              We rate A against benchmarks B that first appeared before A. Later editions of either test can supply
              results, even after A launched. We need at least 10 distinct models with strength estimates on both tests.
            </p>
            <p>
              For each model on each side, we take its newest tested edition and the best observed score there.
              We group effort settings by Epoch model name. We never use projected scores or compare a test to itself.
              We exclude B if its latest edition’s best score leaves less than 10% of the range from chance to ceiling.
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
              e<sub>ij</sub> = y<sub>ij</sub> − (α<sub>j</sub> + β<sub>j</sub> θ<sub>i</sub> + γ<sub>j</sub> · D<sub>i</sub>)
            </p>
            <p>
              θ averages the model’s <a href="#model-strength">strength estimates</a> across effort settings, excluding
              every edition of A. B can contribute. When editions differ, D identifies which releases each model took
              on both sides. The fitted offsets γ account for differences in difficulty. A positive residual means the
              model beat its expected score.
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
              L<sub>B</sub> = max(0, tanh(z − 1.645 / √(n − 4 − k)))
            </p>
            <p>
              The cap keeps z finite. We subtract four for Fisher’s approximation and strength, plus k independent release indicators. For one edition per test, k is zero. We subtract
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
          first release date, only peers with an earlier known first release qualify.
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
  const stability = d?.rank_stability == null ? null : Math.max(0, d.rank_stability);
  const parts = [d?.snr_score, d?.power, stability].filter((x): x is number => x != null);
  return (
    <>
      <div className="method-title">
        <h2>Reliability</h2>
        <p>{definitions.reliability}</p>
      </div>
      {a?.score != null && d && parts.length > 0 && (
        <div className="worked-example">
          <h3>
            <a href={`/b/${b.slug}/#reliability`}>{b.name}</a>
          </h3>
          {d.snr_score != null && (
            <Meter
              label={<a href="#signal-noise">Signal vs. noise</a>}
              value={d.snr_score}
              text={points(d.snr_score)}
            />
          )}
          {d.power != null && (
            <Meter
              label={<a href="#detectable-gains">Detecting record gains</a>}
              value={d.power}
              text={points(d.power)}
            />
          )}
          {stability != null && (
            <Meter label={<a href="#score-simulation">Rank stability</a>} value={stability} text={points(stability)} />
          )}
          <p className="formula">
            Reliability = ({parts.map((x) => points(x)).join(" + ")}) ÷ {parts.length} ≈ {points(a.score)} / 100
          </p>
        </div>
      )}
      <section className="derivation" id="reliability-method" tabIndex={-1}>
        <h3>How we calculate reliability</h3>
        <div id="signal-noise" tabIndex={-1}>
          <h4>Signal vs. noise</h4>
          <div>
            <p>
              The signal is the standard deviation of recent model scores. The noise is their median standard error, E.
              We use models released in the past year, or up to ten of the most recent models if fewer than five
              qualify.
            </p>
            <p className="math">S = 100 × clip(ln(signal / E) / ln(20), 0, 1)</p>
            <p>
              A ratio of 1 or less earns zero. At 20 or higher it earns 100. The logarithm gives the same increase in
              points for each doubling between those limits.
            </p>
            {d?.snr != null && (
              <p>
                For {b.name}, the spread across {d.recent_models} models is {d.snr.toFixed(2)} times the typical error.
                That earns <strong>{points(d.snr_score)} points</strong>.
              </p>
            )}
          </div>
        </div>
        <div id="detectable-gains" tabIndex={-1}>
          <h4>Detecting record gains</h4>
          <div>
            <p>
              When a model sets a new record, is its lead big enough to distinguish from measurement noise? We compare a
              typical record gain G with the smallest gap D we expect to detect 80% of the time.
            </p>
            {d?.frontier_gap != null && d.mdd > 0 && (
              <div className="method-result num">
                <div>
                  <span>{b.name} · Typical gain</span>
                  <strong>{points(d.frontier_gap)} score points</strong>
                </div>
                <div>
                  <span>Detectable gap</span>
                  <strong>{points(d.mdd)} score points</strong>
                </div>
                <p>
                  A typical gain is {percent(d.power)} of the gap needed for full credit
                  {d.frontier_gap >= d.mdd ? " or more" : ""}. This earns <strong>{points(d.power)} points</strong>.
                </p>
              </div>
            )}
            <p>
              Order results by release date and track the best score so far. G is the median size of record increases in
              the last 548 days. We omit this component if there are fewer than two increases.
            </p>
            <p className="math">D = (1.96 + 0.84) × √2 × E</p>
            <p className="math">P = 100 × min(1, G / D)</p>
            <p>
              Two independent scores with the same error E have a difference with error √2 × E. The normal approximation
              uses 1.96 for a two-sided 5% test and 0.84 for 80% power. The points measure how large a typical gain is
              relative to D. They do not give the probability that a particular result is real.
            </p>
          </div>
        </div>
        <div id="score-simulation" tabIndex={-1}>
          <h4>Rank stability</h4>
          <div>
            <p>
              Would the same model in each pair still come out ahead if the scores varied within their uncertainty? We
              simulate scores from published results. We did not rerun models.
            </p>
            {d?.rank_stability != null && (
              <div className="method-result num">
                <div>
                  <span>{b.name} · Same order</span>
                  <strong>{percent((1 + d.rank_stability) / 2)}</strong>
                </div>
                <div>
                  <span>Reversed order</span>
                  <strong>{percent((1 - d.rank_stability) / 2)}</strong>
                </div>
                <div>
                  <span>Rank stability</span>
                  <strong>{points(stability!)} / 100</strong>
                </div>
                <p>We subtract the share of reversals from the share of agreements. An even split earns zero.</p>
              </div>
            )}
            <p>
              Take the ten highest scores with error estimates, or all if fewer qualify. For each model i, draw two
              independent scores from a normal distribution centered on its observed score sᵢ with standard deviation
              SEᵢ.
            </p>
            <p className="math">Aᵢ, Bᵢ ∼ Normal(sᵢ, SEᵢ²)</p>
            <p>
              Compare every pair of models in rankings A and B. Count +1 for the same order, −1 for a reversal and 0 for
              a tie. The average is Kendall’s τ<sub>a</sub>.
            </p>
            <p className="math">τ = (agreements − reversals) / total pairs</p>
            <p className="math">K = 100 × max(0, mean(τ))</p>
            <p>
              We average 1,000 pairs of simulated rankings using random seed 0. The simulation assumes independent
              errors and keeps the same leaders throughout. Shared tasks can make errors correlated.
            </p>
          </div>
        </div>
        <div>
          <h4>Estimate uncertainty</h4>
          <div>
            <p>
              We use published positive standard errors when at least five models have them. Otherwise, with a known
              item count N, we estimate each error from its fractional score p.
            </p>
            <p className="math">SE = √(max(p(1 − p), 0.0001) / N)</p>
            <p>
              This assumes independent pass/fail items. It can understate uncertainty from repeated runs or related
              tasks.
              {d?.stderr_source === "estimated from item count" &&
                b.data?.n_items != null &&
                ` For ${b.name}, we used ${b.data.n_items} items.`}
            </p>
          </div>
        </div>
        <div>
          <h4>Combine the scores</h4>
          <div>
            <p className="math">Reliability = mean(S, P, K)</p>
            <p>
              We weight available components equally. A test can separate the field overall while still struggling to
              rank closely matched leaders.
            </p>
          </div>
        </div>
      </section>
      <Fold title="Sources of error estimates">
        <Fold title="Published errors">
          <Names bs={rows.filter((b) => !estimated.includes(b))} anchor="#reliability" />
        </Fold>
        <Fold title="Estimated errors">
          <Names bs={estimated} anchor="#reliability" />
        </Fold>
        <NextLink href="https://github.com/karthikcsq/bench-bench/blob/main/benchbench/metrics.py" external>
          Scoring and simulation code
        </NextLink>
      </Fold>
      <MethodGroup data={data} kind="reliable" method="item count" title="Too few model scores">
        <p>
          We estimate the smallest detectable gap at the observed best score using the item count. A typical record gain
          on other benchmarks divided by this gap gives the score, capped at 100. We limit the best fraction p to [0.05,
          0.95] and use the upper median of available record gains, or 0.02 when none exist.
        </p>
        <p className="formula">D = 2.8 × √(2p(1 − p) / N)</p>
        <p className="formula">Reliability = 100 × min(1, reference gain / D)</p>
      </MethodGroup>
      <MethodGroup data={data} kind="reliable" method="scatter" title="No published errors or item count">
        <p>
          We assign every matched model the same error, the standard deviation of observed scores minus fitted scores on
          a separate curve fitted by least squares on <a href="#model-strength">log odds</a>, using n − 2 degrees of freedom. We then repeat the
          calculations above. Differences between models also contribute to that spread, so this method can understate
          reliability. When no estimate is possible we <a href="#rating">use the median in the rating</a>.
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
