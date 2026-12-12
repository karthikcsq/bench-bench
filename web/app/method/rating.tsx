import type { Leaderboard } from "@/lib/types";
import { breakdown, corr, percent, points } from "@/lib/explain";
import { checkNames, shortcutExamples, shortcuts } from "@/lib/checks";
import { Equation, Example, Fold, NextLink, Stats } from "@/components/reader-parts";
import { ShortcutCalculator } from "@/components/method-calculators";

export function Rating({ data }: { data: Leaderboard }) {
  const b = data.benchmarks.find((x) => x.slug === "frontiercode") ?? data.benchmarks[0];
  const { rows, base, factor, totalW } = breakdown(b, data);
  const example = rows.find((r) => r.weight === 0.5 && r.used != null);
  const gaps = data.benchmarks.flatMap((x) => x.axes.filter((a) => a.score == null).map((a) => ({ b: x, axis: a.axis })));
  return (
    <>
      <h2>What does a rating measure?</h2>
      <p className="lede">
        The rating estimates how much you can learn from a benchmark’s results. A model can score well on a poorly designed
        test.
      </p>
      <Example>
        <a href={`/b/${b.slug}/`}>{b.name}</a> earns {points(base)} points across nine measures.{" "}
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
      <table className="reading-table">
        <thead>
          <tr>
            <th>Measure</th>
            <th className="hidden sm:table-cell text-left">What earns points</th>
            <th>Weight</th>
            <th>Score</th>
            <th>Points</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>
                <a href={`#${r.key}`}>{r.label}</a>
              </td>
              <td className="hidden sm:table-cell text-left">{data.axes.find((a) => a.key === r.key)?.short}</td>
              <td>{r.weight}</td>
              <td>{r.used != null ? points(r.used) : "–"}</td>
              <td>{points(r.contribution, 2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Average</th>
            <td className="hidden sm:table-cell" />
            <th>{totalW}</th>
            <td />
            <th>{points(base, 2)}</th>
          </tr>
        </tfoot>
      </table>
      {example && (
        <p className="note">
          {example.label} contributes {points(example.used!)} × {example.weight} ÷ {totalW} ≈{" "}
          {points(example.contribution, 2)} points. We use unrounded numbers to calculate the rating.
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
            in Grading, Tasks, Reproducible and Leak-proof. Reporting error bars earns full credit when the paper contains
            them.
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
  const documented = data.benchmarks.filter((b) => shortcuts(b).failed.length > 0);
  const penalized = data.benchmarks.filter((b) => b.gate != null && b.gate < threshold);
  const unknownOnly = data.benchmarks.filter((b) => {
    const s = shortcuts(b);
    return !s.failed.length && s.not_shown.length + s.untested.length > 0;
  });
  return (
    <>
      <h2>When does a shortcut lower the rating?</h2>
      <p className="lede">
        A shortcut lets a model earn credit without doing the work. The extra penalty starts when more than{" "}
        {percent(1 - threshold)} of applicable checks have documented failures. A grader test can also trigger it.
      </p>
      <Example>A grader that accepts “A, B, C or D” can give full credit to a model that never picks an answer.</Example>
      <ShortcutCalculator threshold={threshold} max={ids.length} />
      <div className="folds">
        <Fold id="shortcut-checks" title="Which checks count?">
          <p>
            One check covers access to answers during the task. The others cover ways to get past the grader. A test that
            never uses multiple choice skips checks specific to answer options.
          </p>
          {ids.map((id) => (
            <Fold key={id} title={checkNames[id]} id={`example-${id}`}>
              <p>{shortcutExamples[id]}</p>
              <NextLink href={`#rule-${id}`}>Read the standard · {id}</NextLink>
            </Fold>
          ))}
        </Fold>
        <Fold id="missing-evidence" title="What if the evidence is missing?">
          <p>
            Unverified checks stay in the denominator. They earn zero credit in Grading or Tasks. Only a cited failure that
            shows a flaw goes in the numerator. A missing test does not count as a flaw.
          </p>
          <Example>
            One documented failure and two unverified checks give a failure rate of 1 in 3. If an audit verifies the other
            two protections, the multiplier stays the same and the weighted average rises.
          </Example>
          <p>
            A private grader can conceal real problems. We show each unknown so you can judge how much confidence to place in
            a result.
          </p>
          <Stats
            entries={[
              ["With a known failure", documented.length],
              ["Penalized", penalized.length],
              ["Unknowns but no known failure", unknownOnly.length],
            ]}
          />
        </Fold>
        <Fold id="grader-tests" title="Can a grader test change the rating?">
          <p>
            We run a simple answer, such as a refusal, through a real grader without calling a model. We call this a probe.
            It must beat random guessing by more than five percentage points and more than twice its standard error. The
            error estimates how much the mean varies across samples.
          </p>
          <Example>
            With four options, chance is 25%. Always choosing B and scoring 28% earns no penalty. A score of 40% with an
            error of 2 points clears both thresholds.
          </Example>
          <p className="formula">Limit = 1 − (40% − 25%) ÷ (100% − 25%) = 80%</p>
          <p>
            The highest-scoring probe sets the limit if it clears both thresholds. We take the lower of this limit and the
            checklist score for Grading. We separately cap the share without a documented failure at the same limit. At
            exactly 80% the extra penalty is still zero.
          </p>
          <NextLink href="/b/mmlu-pro/#probes">See MMLU-Pro’s grader tests</NextLink>
        </Fold>
        <Fold title="Why 20%? Why stop at half?">
          <p>
            These are editorial choices. One failure in five stays within the allowance. One in two cuts the weighted average
            by 18.75%. Even if every check fails, half the weighted average remains so differences on other measures still
            count.
          </p>
          <p className="formula">Factor = 0.5 + 0.5 × min(1, share without a failure ÷ 0.8)</p>
          <p>
            If neither an applicable check nor a probe is available, the factor is 1. A factor of 1 can mean we lack
            evidence.
          </p>
        </Fold>
      </div>
      <NextLink href="/b/frontiercode/#shortcuts">See FrontierCode 2.0</NextLink>
    </>
  );
}
