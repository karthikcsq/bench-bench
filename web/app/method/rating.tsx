import { Contributions } from "@/components/contributions";
import type { Leaderboard } from "@/lib/types";
import { breakdown, corr, percent, points } from "@/lib/explain";
import { shortcutExamples, shortcutQuestions, shortcuts } from "@/lib/checks";
import { Equation, Example, Fold, NextLink } from "@/components/reader-parts";
import { ShortcutCalculator } from "@/components/method-calculators";

export function Rating({ data }: { data: Leaderboard }) {
  const b = data.benchmarks.find((x) => x.slug === "frontiercode") ?? data.benchmarks[0];
  const scores = breakdown(b, data);
  const { rows, base, factor, totalW } = scores;
  const example = rows.find((r) => r.weight === 0.5 && r.used != null);
  const gaps = data.benchmarks.flatMap((x) => x.axes.filter((a) => a.score == null).map((a) => ({ b: x, axis: a.axis })));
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
            The <a href={`/method/?benchmark=${b.slug}#shortcuts`}>shortcut penalty</a> costs {points(base * (1 - factor))}{" "}
            points.
          </>
        )}
      </Example>
      <Equation
        labels={["Weighted average", "Shortcut factor", "Rating"]}
        values={[
          points(base),
          <a key="factor" href={`/method/?benchmark=${b.slug}#shortcuts`}>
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
            training data protection because they affect how confidently we can use a result, even when the task and grader
            work well. Each of the other seven measures carries one eighth of the total.
          </p>
          <p>
            We also tried different weights. A rank correlation of 1 means the order stayed the same. The last column counts
            how many of the original ten leaders stayed in the top ten.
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
                <td>Code or data shows the safeguard works. For a reporting check, the report itself can be sufficient.</td>
                <td>1</td>
              </tr>
              <tr>
                <td>
                  The authors describe an implementation or review practice, but the citation doesn’t point to specific lines
                  of code or data.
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
            We divide total credit by the number of scored, applicable checks. Half credit applies to implementation claims
            in Grading, Tasks, Reproducibility and Leak protection. Reporting error bars earns full credit when the paper
            contains them.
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
            Some checks depend on the same evidence. A single misread file can change several verdicts together. We simulate
            400 audits by drawing groups of checks that share their first source, with replacement, within each measure. We
            also add the variation observed in repeat audits.
          </p>
          <p>
            We show the middle 95% when at least 360 simulations produce a rating. The model results and grader tests stay
            fixed. Shared errors in the rubric can affect every simulation.
          </p>
          {data.repeat_runs && <NextLink href="#repeat-runs">Repeat audit results</NextLink>}
        </Fold>
      </div>
      <NextLink href={`/b/${b.slug}/#rating-breakdown`}>Explore {b.name}</NextLink>
    </>
  );
}

export function Shortcuts({ data }: { data: Leaderboard }) {
  const ids = data.shortcut_checks ?? Object.keys(shortcutExamples);
  const threshold = data.gate_threshold ?? 0.8;
  const examples = data.benchmarks.flatMap((b) => {
    const s = shortcuts(b);
    if (!s.checked || b.composite == null) return [];
    return [
      {
        slug: b.slug,
        name: b.name,
        base: breakdown(b, data).base,
        total: s.checked,
        failed: s.failed.length,
        unknown: s.untested.length + s.not_shown.length,
        probe: s.probe_score,
      },
    ];
  });
  const halved = data.benchmarks.find((b) => b.slug === "swe-bench-verified" && b.gate === 0);
  return (
    <>
      <h2>When does a shortcut lower the rating?</h2>
      <p className="lede">
        If more than {percent(1 - threshold)} of applicable checks fail, the rating can fall by up to half.
      </p>
      <Example>If the grader accepts “A, B, C or D,” a model can pass without choosing an answer.</Example>
      <ShortcutCalculator threshold={threshold} max={ids.length} examples={examples}>
        <Fold id="shortcut-checks" title="What did the audit check?">
          <p>
            A shortcut lets a model earn credit without solving the task. The auditor looks for evidence in the paper, code
            or published examples. A failure needs a citation showing how the shortcut works.
          </p>
          <div className="audit-example">
            <strong>Could the model see the answer?</strong>
            <dl>
              <div>
                <dt>Passed</dt>
                <dd>
                  <a href="/b/mmlu-pro/#shortcut-T.5">MMLU-Pro</a> keeps the answer key out of the prompt. The auditor
                  checked both evaluation scripts to see when they read the key.
                </dd>
              </div>
              <div>
                <dt>Failed</dt>
                <dd>
                  <a href="/b/frontiercode/#shortcut-T.5">FrontierCode</a> lets agents look up the original fix online.
                  Cognition’s rules describe a review for copying after the run. That review still leaves the fix within
                  reach.
                </dd>
              </div>
            </dl>
          </div>
          <p>
            Only applicable checks count. For example, a benchmark with no answer choices skips checks specific to multiple
            choice.
          </p>
          {ids.map((id) => (
            <Fold key={id} title={shortcutQuestions[id]} id={`example-${id}`}>
              <p>{shortcutExamples[id]}</p>
              <NextLink href={`#rule-${id}`}>Read the standard · {id}</NextLink>
            </Fold>
          ))}
        </Fold>
        <Fold id="missing-evidence" title="What if the evidence is missing?">
          <p>Unverified checks earn zero in Grading or Tasks. They stay in the total, but add no shortcut penalty.</p>
          <Example>
            <a href="/b/frontiercode/#shortcut-O.c.2">FrontierCode</a> doesn’t publish the judge prompt or a test with blank
            answers. The audit marks that check unverified.
          </Example>
          <p>
            One failure and two unverified checks leave 2 of 3 without a failure. Verifying the two protections would improve
            the weighted average and leave the penalty factor unchanged.
          </p>
        </Fold>
        <Fold id="grader-tests" title="When do grader tests matter?">
          <p>
            When we can run the grader, we try simple answers such as an empty reply. Each test is called a probe. A high
            score can expose a shortcut the reviewer missed.
          </p>
          <Example>
            On a four-choice test, guessing scores 25%. Always choosing B scores 40%, with a standard error of 2 points. That
            15-point advantage clears both thresholds.
          </Example>
          <p>
            The highest-scoring probe must beat chance by over 5 percentage points and over twice its standard error. The
            error estimates how much the score could vary on another sample.
          </p>
          <p className="formula">Limit = 1 − (40% − 25%) ÷ (100% − 25%) = 80%</p>
          <p>
            This limit caps Grading and the share used for the penalty. At exactly {percent(threshold)}, the factor is still
            1.
          </p>
          <NextLink href="/b/mmlu-pro/#probes">See MMLU-Pro’s grader tests</NextLink>
        </Fold>
      </ShortcutCalculator>
      <div className="source-links">
        <NextLink href="/b/frontiercode/#shortcuts">See FrontierCode 2.0</NextLink>
        {halved && <NextLink href={`/b/${halved.slug}/#shortcuts`}>Why {halved.name} was halved</NextLink>}
      </div>
    </>
  );
}
