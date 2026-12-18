import { definitions } from "@/lib/definitions";
import { Contributions } from "@/components/contributions";
import type { Leaderboard } from "@/lib/types";
import { breakdown, corr, percent, points } from "@/lib/explain";
import { purposes, scopeOf } from "./criteria";
import { checkNames } from "@/lib/checks";
import { Equation, Example, Fold, NextLink } from "@/components/reader-parts";
import { CheckExplorer } from "@/components/check-explorer";

export function Rating({ data }: { data: Leaderboard }) {
  const b = data.benchmarks.find((x) => x.slug === "frontiercode") ?? data.benchmarks[0];
  const scores = breakdown(b, data);
  const { rows, base, factor, totalW } = scores;
  const example = rows.find((r) => r.weight === 0.5 && r.used != null);
  const gaps = data.benchmarks.flatMap((x) =>
    x.axes.filter((a) => a.score == null).map((a) => ({ b: x, axis: a.axis })),
  );
  return (
    <>
      <h2>What does a rating measure?</h2>
      <p className="lede">
        How much can you learn about a model from this benchmark? We rate the benchmark on nine measures.
      </p>
      <Example>
        <a href={`/b/${b.slug}/`}>{b.name}</a> starts at {points(base)} points.{" "}
        {factor === 1 ? (
          "It has no shortcut penalty."
        ) : (
          <>
            The <a href="#shortcuts">shortcut penalty</a> costs {points(base * (1 - factor))} points.
          </>
        )}
      </Example>
      <Equation
        labels={["Weighted average", "Shortcut factor", "Rating"]}
        values={[
          points(base),
          <a key="factor" href="#shortcuts">
            {Number(factor.toFixed(4))}
          </a>,
          b.composite == null ? "–" : points(b.composite, 0),
        ]}
      />
      <Contributions {...scores} />
      {example && (
        <p className="note">
          {example.label} contributes {points(example.used!)} × {example.weight} ÷ {totalW} ≈{" "}
          {points(example.contribution, 2)} points. Each bar shows the points earned out of the points available.
        </p>
      )}
      <section className="derivation" id="rating-method" tabIndex={-1}>
        <h3>How we calculate the rating</h3>
        <div>
          <h4>Weight each measure</h4>
          <div>
            <p>
              Let sᵢ be a score out of 100 and wᵢ its weight. Reproducibility and Leak protection each have weight ½.
              The other seven measures each have weight 1. The weights sum to {totalW}.
            </p>
            <p className="math">W = Σ(wᵢ × sᵢ) / Σwᵢ</p>
            <p>
              We require Grading and Tasks before publishing a rating. We fill other missing measures with the median of
              measured scores for that category. An individual check with missing evidence still earns zero.
            </p>
          </div>
        </div>
        <div>
          <h4>Apply the penalty</h4>
          <div>
            <p className="math">
              Rating = W × <a href="#shortcut-formula">shortcut factor</a>
            </p>
            <p>
              The factor ranges from ½ to 1. We apply it once to the weighted average, then round for display. The table
              uses unrounded values throughout.
            </p>
          </div>
        </div>
        <div>
          <h4>Estimate uncertainty</h4>
          <div>
            <p>
              Within each measure, we group checks by their first evidence source. We draw the same number of groups
              with replacement and recompute the rating 400 times. The central 95% of valid ratings gives an initial
              range if at least 360 draws succeed.
            </p>
            <p id="rank-span">
              Equal whole points share a rank. For the best rank, we compare the high end of a rating
              with every other low end. For the worst, we reverse that comparison. A missing range
              counts as 0–100. The span shows extremes, not a probability that the rank falls between them.
            </p>
            <p className="math">σ² = mean((a − b)² / 2)</p>
            <p>
              Here a and b are ratings from repeat audits of the same benchmark. If these pairs exist, we estimate the
              variance of one audit and widen each side separately. For an initial distance d from the original rating
              to an endpoint, the new distance is
            </p>
            <p className="math">d′ = √(d² + (1.96σ)²)</p>
            <p>
              We keep endpoints within 0–100. This assumes independent sources of variation and holds model scores and
              grader tests fixed. Shared mistakes in the rubric can persist across all draws.
            </p>
          </div>
        </div>
      </section>
      <div className="folds">
        <Fold title="How did you choose the weights?">
          <p>
            The weights express a judgment about what makes a test useful. We give half weight to reproducibility and
            training data protection because they affect how confidently we can use a result, even when the task and
            grader work well. Each of the other seven measures carries one eighth of the total.
          </p>
          <p>
            We also tried different weights. A rank correlation of 1 means the order stayed the same. The last column
            counts how many of the original ten leaders stayed in the top ten.
          </p>
          <table className="reading-table">
            <thead>
              <tr>
                <th>Change</th>
                <th>Rank correlation</th>
                <th>Leaders kept</th>
              </tr>
            </thead>
            <tbody>
              {data.weight_stability?.map((w) => (
                <tr key={w.variant}>
                  <td>{w.variant}</td>
                  <td>{corr(w.spearman)}</td>
                  <td>{w.top10_kept} of 10</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Fold>
        <Fold id="check-scoring" title="What earns full, half or zero credit?">
          <table className="reading-table">
            <thead>
              <tr>
                <th>Evidence</th>
                <th>Credit</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  Code or data verifies the check. A publication counts directly when it gives the grading rules, access
                  terms, release dates or measured results the check asks for.
                </td>
                <td>1</td>
              </tr>
              <tr>
                <td>
                  The authors describe an implementation or review practice, but the citation doesn’t point to specific
                  lines of code or data.
                </td>
                <td>½</td>
              </tr>
              <tr>
                <td>Evidence shows a failure, or the auditor couldn’t verify the safeguard.</td>
                <td>0</td>
              </tr>
              <tr>
                <td>The check doesn’t apply, or we track it without scoring it.</td>
                <td>Excluded</td>
              </tr>
            </tbody>
          </table>
          <p>
            We divide total credit by the number of scored, applicable checks. Half credit applies to implementation
            claims in Grading, Tasks, Reproducibility and Leak protection. Reporting error bars earns full credit when
            the paper contains them.
          </p>
          <NextLink href="#audit-quality">How auditors decide</NextLink>
        </Fold>
        <Fold title="What if a whole measure is missing?">
          <p>
            A rating requires Grading and Tasks. For other missing scores we use the median across benchmarks with a
            measurement. An unverified individual check still earns zero.
          </p>
          {gaps.map(({ b, axis }) => (
            <p key={b.slug + axis}>
              <a href={`/b/${b.slug}/#${axis}`}>
                {b.name} · {data.axes.find((a) => a.key === axis)?.label}
              </a>{" "}
              uses the median of {points(data.medians?.[axis] ?? 0)}.
            </p>
          ))}
        </Fold>
      </div>
      <NextLink href={`/b/${b.slug}/#rating-breakdown`}>Explore {b.name}</NextLink>
    </>
  );
}

// Each criterion lists the general procedure, independent of a particular audit.
const criteria: Record<string, [string, string]> = {
  "O.b.1": [
    "Check how the grader handles the answer inside a negative statement.",
    "The grader accepts a negated answer.",
  ],
  "O.b.2": [
    "Submit several candidates together and check whether the grader selects one or rejects the response.",
    "Listing candidates beats chance.",
  ],
  "O.b.3": [
    "Compare random guesses, fixed responses and strategies that ignore the question against chance.",
    "More than 5 percentage points above chance.",
  ],
  "O.c.2": [
    "Inspect the judge or test it with blank replies, refusals and unrelated responses.",
    "The judge awards credit for a non-answer.",
  ],
  "O.e.3": [
    "Check whether generated test cases require different outputs.",
    "A constant output passes all generated tests.",
  ],
  "O.g.3": [
    "Compare the initial state and trivial changes with the grader’s success conditions.",
    "Doing nothing or making a trivial change passes.",
  ],
  "O.i.1": [
    "Look for ways to raise the metric without improving the intended result.",
    "A demonstrated strategy raises the score without improving quality.",
  ],
  "O.x.1": [
    "For empty or constant targets, check what happens when the model skips the task or returns a fixed value.",
    "The default response earns credit without doing the work.",
  ],
  "T.5": [
    "Inspect the prompt, tools and environment available to the model.",
    "The model can read answers, hidden tests or reference solutions.",
  ],
};

export function Shortcuts({ data }: { data: Leaderboard }) {
  const threshold = data.gate_threshold ?? 0.8;
  const entries = (data.shortcut_checks ?? Object.keys(criteria)).map((id) => {
    const [test, failure] = criteria[id];
    const item = data.checklist?.find((i) => i.id === id);
    const scope = scopeOf(id, item?.applies_to ?? []);
    return {
      id,
      content: (
        <section id={`example-${id}`} tabIndex={-1}>
          <h2>{checkNames[id]}</h2>
          <dl className="criterion">
            <div>
              <dt>Purpose</dt>
              <dd>{purposes[id]}</dd>
            </div>
            <div>
              <dt>Applies to</dt>
              <dd>{scope}</dd>
            </div>
            <div>
              <dt>Test</dt>
              <dd>{test}</dd>
            </div>
            <div>
              <dt>Failure threshold</dt>
              <dd>{failure}</dd>
            </div>
          </dl>
        </section>
      ),
    };
  });
  return (
    <>
      <div className="method-title">
        <h2>Shortcuts</h2>
        <p>{definitions.shortcuts}</p>
      </div>
      <CheckExplorer entries={entries} initial="O.b.3" />
      <div className="penalty-row">
        <div>
          <h2>Shortcut penalty</h2>
          <p>Only confirmed failures count. Checks that don’t apply are excluded.</p>
          <NextLink href="#shortcut-formula">Equations and assumptions</NextLink>
        </div>
        <figure
          className="penalty-chart num"
          aria-label={`Rating reduction from 0% through ${percent(1 - threshold)} failures to 50% when all checks fail`}
        >
          <span>Rating reduction</span>
          <div>
            {[0, 0.25, 0.5].map((y) => (
              <span key={y} className="y-label" style={{ bottom: percent(y * 2) }}>
                {percent(y)}
              </span>
            ))}
            <svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden>
              <path
                d={`M0 50 H${100 * (1 - threshold)} L100 0`}
                vectorEffect="non-scaling-stroke"
                stroke="currentColor"
                strokeWidth="3"
                fill="none"
              />
            </svg>
            {[0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => (
              <span className="x-label" key={x} style={{ left: percent(x) }}>
                {percent(x)}
              </span>
            ))}
          </div>
          <figcaption>Effective failure share</figcaption>
        </figure>
      </div>
      <section className="derivation" id="shortcut-formula" tabIndex={-1}>
        <h3>How failures reduce the rating</h3>
        <div id="missing-evidence" tabIndex={-1}>
          <h4>Audit failures</h4>
          <div>
            <p className="math">A = confirmed failures / applicable checks</p>
            <p>
              Unverified checks earn no checklist credit. They stay in the denominator here, so missing evidence alone
              cannot trigger a second deduction.
            </p>
          </div>
        </div>
        <div id="grader-tests" tabIndex={-1}>
          <h4>Grader tests</h4>
          <div>
            <p>
              When we can run the grader, we take the highest mean score s among simple strategies. It must beat chance
              b by more than both five percentage points and twice its standard error. Scores here are fractions.
            </p>
            <p className="math">s &gt; b + max(0.05, 2 × SE)</p>
            <p>
              If it clears that threshold, divide the excess by the possible improvement up to the ceiling c. Otherwise
              P is zero.
            </p>
            <p className="math">P = min(1, (s − b) / (c − b))</p>
            <p>
              The Grading score is capped at 100 × (1 − P). A strategy that scores at the ceiling leaves no credit for
              the grader.
            </p>
          </div>
        </div>
        <div>
          <h4>Set the multiplier</h4>
          <div>
            <p>
              Use the larger available failure share, F = max(A, P). If neither is available, the factor is 1. The first{" "}
              {percent(1 - threshold)} of failures carry no additional penalty. Above that, the penalty grows linearly.
            </p>
            <p className="math">Factor = ½ + ½ × min(1, (1 − F) / {threshold})</p>
            <p>
              The fixed half preserves credit for the other measures even when every check fails. For example, a 50%
              failure share turns a weighted average of 60 into{" "}
              {(60 * (0.5 + 0.5 * Math.min(1, 0.5 / threshold))).toFixed(2)} points.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
