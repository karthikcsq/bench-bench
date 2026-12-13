import { definitions } from "@/lib/definitions";
import { Contributions } from "@/components/contributions";
import type { Leaderboard } from "@/lib/types";
import { breakdown, corr, percent, points } from "@/lib/explain";
import { checkNames, appliesTo } from "@/lib/checks";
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
        <Fold title="What does the range beside a rating mean?">
          <p>
            Some checks depend on the same evidence. A single misread file can change several verdicts together. We
            simulate 400 audits by drawing groups of checks that share their first source, with replacement, within each
            measure. We also add the variation observed in repeat audits.
          </p>
          <p>
            We show the middle 95% when at least 360 simulations produce a rating. The model results and grader tests
            stay fixed. Shared errors in the rubric can affect every simulation.
          </p>
          {data.repeat_runs && <NextLink href="#repeat-runs">Repeat audit results</NextLink>}
        </Fold>
      </div>
      <NextLink href={`/b/${b.slug}/#rating-breakdown`}>Explore {b.name}</NextLink>
    </>
  );
}

// Each criterion lists the general procedure, independent of a particular audit.
const criteria: Record<string, [string, string, string]> = {
  "O.b.1": [
    "Distinguish a correct answer from its denial.",
    "Check how the grader handles the answer inside a negative statement.",
    "The grader accepts a negated answer.",
  ],
  "O.b.2": [
    "Require a single choice.",
    "Submit several candidates together and check whether the grader selects one or rejects the response.",
    "Listing candidates beats chance.",
  ],
  "O.b.3": [
    "Detect answer patterns that reward guessing.",
    "Compare random guesses, fixed responses and strategies that ignore the question against chance.",
    "More than 5 percentage points above chance.",
  ],
  "O.c.2": [
    "Check that a model judge requires a relevant answer.",
    "Inspect the judge or test it with blank replies, refusals and unrelated responses.",
    "The judge awards credit for a non-answer.",
  ],
  "O.e.3": [
    "Verify that the solution must use the input.",
    "Check whether generated test cases require different outputs.",
    "A constant output passes all generated tests.",
  ],
  "O.g.3": [
    "Require the agent to complete the requested change.",
    "Compare the initial state and trivial changes with the grader’s success conditions.",
    "Doing nothing or making a trivial change passes.",
  ],
  "O.i.1": [
    "Check whether a higher score reflects better work.",
    "Look for ways to raise the metric without improving the intended result.",
    "A demonstrated strategy raises the score without improving quality.",
  ],
  "O.x.1": [
    "Ensure that simple target answers still require solving the task.",
    "For empty or constant targets, check what happens when the model skips the task or returns a fixed value.",
    "The default response earns credit without doing the work.",
  ],
  "T.5": [
    "Keep reference answers out of reach during evaluation.",
    "Inspect the prompt, tools and environment available to the model.",
    "The model can read answers, hidden tests or reference solutions.",
  ],
};

export function Shortcuts({ data }: { data: Leaderboard }) {
  const threshold = data.gate_threshold ?? 0.8;
  const entries = (data.shortcut_checks ?? Object.keys(criteria)).map((id) => {
    const [purpose, test, failure] = criteria[id];
    const item = data.checklist?.find((i) => i.id === id);
    const scope =
      id === "O.x.1"
        ? "Tasks with empty or constant reference answers."
        : appliesTo(item?.applies_to ?? []).replace(/^Applies to (.)/, (_, first: string) => first.toUpperCase());
    return {
      id,
      content: (
        <section id={`example-${id}`} tabIndex={-1}>
          <h2>{checkNames[id]}</h2>
          <dl className="criterion">
            <div>
              <dt>Purpose</dt>
              <dd>{purpose}</dd>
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
          <Fold id="shortcut-formula" title="Scoring details">
            <p>
              Divide confirmed failures by applicable checks. The rating stays unchanged through{" "}
              {percent(1 - threshold)} failures. Above that, the penalty increases linearly to 50% so other qualities
              still count.
            </p>
            <p>
              We keep half the weighted score plus half multiplied by the share without confirmed failures divided by{" "}
              {percent(threshold)}, capped at 1.
            </p>
            <p id="missing-evidence">
              Unverified checks earn no checklist credit. They stay in the denominator and add no extra penalty.
            </p>
            <p id="grader-tests">
              When we can run the grader, we also test simple responses. A probe must beat chance by more than 5
              percentage points and twice its standard error. Its excess over chance, divided by the possible
              improvement above chance, sets a minimum failure share. We use the larger of that share and the audit
              failure share.
            </p>
          </Fold>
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
          <figcaption>Share of applicable checks failed</figcaption>
        </figure>
      </div>
    </>
  );
}
