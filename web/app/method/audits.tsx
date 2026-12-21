import { Fold, Meter, NextLink, Stats } from "@/components/reader-parts";
import { corr, median, percent, points } from "@/lib/explain";
import type { Leaderboard } from "@/lib/types";

const github = "https://github.com/karthikcsq/bench-bench";
const pts = (x?: number | null) => (x == null ? "–" : points(x));
const pct = (x?: number | null) => (x == null ? "–" : percent(x));

function Results({ headings, rows }: { headings: string[]; rows: React.ReactNode[][] }) {
  return (
    <table className="reading-table">
      <thead>
        <tr>
          {headings.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((x, j) => (
              <td key={j}>{x}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AuditQuality({ data, children }: { data: Leaderboard; children: React.ReactNode }) {
  const {
    checklist_quality: q,
    repeat_runs: repeat,
    support_check: support,
    claim_check: claims,
    disagreement_causes: reasons,
  } = data;
  const {
    human,
    people,
    human_review: review,
    second_shortcut: shortcuts,
    fail_check: fail,
    na_check: na,
    completion,
    heldout,
    heldout_keys: keys,
    heldout_items: items,
    auditor_power: power,
    precision,
    auditors,
    cheap_mode: cheap,
    prompt_variant: prompt,
    replay,
    clustered,
    bias,
    cost,
    sample_size: samples,
    material,
    contamination,
    cohorts,
    baselines,
    trivial_validation: trivial,
  } = data.instrument ?? {};
  const widths = data.benchmarks.flatMap((b) => (!b.superseded_by && b.composite_ci ? [b.composite_ci[1] - b.composite_ci[0]] : []));
  const rates =
    clustered &&
    ([
      ["Second auditor", clustered.auditor_agreement],
      ["Repeat audits", clustered.repeat_agreement],
      ["Claims confirmed in code", clustered.claims_held],
    ] as const);
  return (
    <>
      <h2>How much can you trust an audit?</h2>
      {people?.agreement != null && (
        <section className="worked-example">
          <Meter label="Human review" value={people.agreement} text={pct(people.agreement)} />
          <p>One reviewer agreed with the auditor on <strong>{Math.round(people.agreement * people.reviewed)} of {people.reviewed}</strong> decisions.
            {" "}They marked {people.sampled - people.reviewed} more checks unsure. We excluded those from the percentage.</p>
          <Fold title="Four disagreements">
            <p>The reviewer agreed with all 17 passes and 15 of 19 failures. We kept the four disputed failures after checking the sources.</p>
            <Results headings={["Check", "Why the failure stands"]} rows={[
              [<a key="eq" href="/b/eq-bench-creative-writing/#check-BB.1">EQ-Bench Creative Writing · BB.1</a>,
               "The command runs the evaluation with one judge. The leaderboard uses different judges for rubric scores and pairwise comparisons."],
              [<a key="eg" href="/b/exploitgym/#check-T.8">ExploitGym · T.8</a>,
               "Removing flawed tasks leaves an open question. The authors did not establish that every remaining task had a solution."],
              [<a key="fl" href="/b/fiction-livebench/#check-K.3">Fiction.LiveBench · K.3</a>,
               "The February 2025 changelog mentions more questions. It does not identify which ones were added, so readers cannot compare old and new items."],
              [<a key="os" href="/b/osworld/#check-C.4">OSWorld · C.4</a>,
               "The paper names the sources of 84 reused tasks. It does not discuss how prior exposure to those tasks could affect results."],
            ]} />
          </Fold>
          <Fold title="What changed after review">
            <p>We checked the same four rules across 91 reports. <a href="/b/aider-polyglot/#check-T.8">Aider Polyglot</a> earned credit for reference solutions in all 225 exercises. Ten other reports lacked evidence of an independent check. We changed those verdicts from Failed to Unverified. Both earn zero points.</p>
            <a href={`${github}/blob/main/research/human-review-followup.md`}>Review decisions</a>
          </Fold>
          <Fold title="How we sampled">
            <p>We randomly selected 40 pass or fail verdicts across 33 benchmarks, excluding Adoption. The reviewer could reveal the auditor’s answer. Agreement measures consistency with one person and cannot establish accuracy.</p>
            <a href={`${github}/blob/main/review/people/sample.json`}>Sample and evidence</a>{" · "}
            <a href={`${github}/blob/main/review/people/verdicts.json`}>Reviewer decisions</a>
          </Fold>
        </section>
      )}
      <div className="worked-example">
        {human && <Meter label="Published reviews" value={human.agreement.share} text={pct(human.agreement.share)} />}
        {q?.agreement != null && <Meter label="Between auditors" value={q.agreement} text={pct(q.agreement)} />}
        {repeat?.same_status != null && (
          <Meter label="Same auditor twice" value={repeat.same_status} text={pct(repeat.same_status)} />
        )}
        <p className="note">These comparisons use different samples. Two reviewers can agree and still be wrong.</p>
      </div>
      <section className="derivation" id="audit-method" tabIndex={-1}>
        <h3>How we compare audits</h3>
        <div><h4>Measure agreement</h4><div>
          <p className="math">Agreement = matching verdicts / compared verdicts</p>
          <p>Checks from one benchmark often share evidence. For the clustered ranges, we draw whole benchmarks with replacement 2,000 times. Each draw keeps all the checks from each selected benchmark. We recompute agreement and report the middle 95% of those estimates.</p>
        </div></div>
        <div><h4>Estimate detectable differences</h4><div>
          <p>For n tasks and a reference accuracy p, we approximate the smallest difference in accuracy that a two-sided 5% test would detect with 80% power.</p>
          <p className="math">Gap ≈ 2.8 × √(2p(1 − p) / n)</p>
          <p>For held-out keys we assume p = 0.90. With 100 independent tasks that gives about 11.9 percentage points. For human comparisons and shortcut audits we substitute the observed agreement rate. Correlated judgments can change the actual precision.</p>
        </div></div>
      </section>
      <Fold title="How does a benchmark get audited?" id="audit-process">
        <p>
          The auditor reads the paper and available code, then records an outcome for each relevant check. A pass or failure
          needs a citation. A shortcut exclusion also needs evidence. A script checks the file paths and line ranges. The
          auditor looks again before marking a check unverified.
        </p>
        <p>
          The authors’ materials can establish a pass for their own practices. Outside studies can identify a flaw, and
          outside evidence counts for Adoption. We skip conditional checks when the condition doesn’t hold.
        </p>
        <p>
          The standard Claude Code runner works in a separate directory without earlier verdicts. It records the model and
          source versions. Invalid or unfinished audits leave checks unverified. Infrastructure errors require a retry before
          publication.
        </p>
        <p>
          <a href="/b/frontiercode/#sources">FrontierCode 2.0</a> {data.benchmarks.some((b) => b.slug === "terminal-bench-4-1")
            ? <>and <a href="/b/terminal-bench-4-1/#sources">Terminal-Bench 4.1</a> have preliminary GPT audits pending independent review.</>
            : "has a preliminary GPT audit pending independent review."}
        </p>
        {completion && (
          <p>
            Of {completion.audit_sessions} logged sessions, {completion.sessions_ok} finished successfully. On average, the
            auditor could decide {pct(completion.partial_mean_decided)} of checks. The lowest share was{" "}
            {pct(completion.partial_min_decided)}.
          </p>
        )}
        <NextLink href={`${github}/blob/main/AGENTS.md`} external>
          Audit protocol
        </NextLink>
      </Fold>
      {shortcuts && (
        <Fold title="Who checked the shortcut verdicts?">
          <p>
            Codex reviewed {shortcuts.checks} shortcut checks across {shortcuts.benchmarks} benchmarks without seeing the
            original verdicts or using the network. The auditors assigned the same credit on {shortcuts.agree}. That
            comparison grouped failures with unverified checks, since both earned zero credit. A third review settled{" "}
            {shortcuts.settled} disagreements using the cited material.
          </p>
          <Stats
            entries={[
              ["Claude upheld", shortcuts.sided_with.claude ?? 0],
              ["Codex upheld", shortcuts.sided_with.codex ?? 0],
              ["Neither", shortcuts.sided_with.neither ?? 0],
            ]}
          />
          <p>
            Those reviews predate FrontierCode 2.0. The new comparison distinguishes a missing test from evidence of a flaw.
            The current rating counts only cited failures that show a flaw, plus evidence from direct grader tests.
          </p>
          <NextLink href="#shortcuts">Shortcut scoring</NextLink>
        </Fold>
      )}
      <Fold id="checklist-quality" title="How do you check the checklist?">
        <p>
          Reviewers look for checks that apply often enough to compare benchmarks, separate them and have public evidence.
          They also test agreement and check whether claims hold up against code.
        </p>
        {q && (
          <p>
            {q.good} of {q.judged} evaluated checks meet all applicable tests. We still show {q.tracked} unscored checks that
            almost everyone passed or almost everyone failed in the initial review.
          </p>
        )}
        {reasons && (
          <p>
            In the first round, ambiguous wording accounted for {reasons.causes.wording} disagreements, missed evidence for{" "}
            {reasons.causes.evidence} and different levels of strictness for {reasons.causes.strictness}. Reviewers rewrote
            ambiguous checks and repeated those audits.
          </p>
        )}
        {q?.score != null && <NextLink href="/findings/#checklist-quality">Results for each rule</NextLink>}
      </Fold>
      <Fold title="Do the citations support the verdicts?">
        <Results
          headings={["Verdict", "Benchmarks", "Reviewed", "Unsupported"]}
          rows={[
            ...(support ? [["Pass", support.benchmarks, support.checked, support.unsupported]] : []),
            ...(fail ? [["Failure", fail.benchmarks, fail.checked, fail.unsupported]] : []),
            ...(na ? [["Excluded", na.benchmarks, na.checked, na.unsupported]] : []),
          ]}
        />
        <p>
          Another session reopened the sources. Unsupported passes and exclusions became unverified. Reviewers rechecked
          disputed failures. The failure check used a sample.
        </p>
        {claims && (
          <>
            <p>
              A second model checked {claims.tested} claims made in documentation against {claims.benchmarks} public
              repositories. {claims.no_repo} additional claims lacked a repository to check.
            </p>
            <Results
              headings={["What the code showed", "Claims", "Action"]}
              rows={[
                ["Confirmed", claims.confirmed, "Cite the code"],
                ["Contradicted", claims.contradicted, "Fail"],
                ["Missing implementation", claims.absent, "Unverified"],
                ["Outside the code", claims.outside, "Keep documented credit"],
              ]}
            />
            <p>
              For example, source code may show how a grader handles a blank answer. It rarely tells us how annotators were
              trained.
            </p>
          </>
        )}
      </Fold>
      {human && (
        <Fold title="Where did the human judgments come from?">
          <p>
            We compared verdicts with published reviews by the Agentic Benchmark Checklist authors on {human.benchmarks - 1}{" "}
            benchmarks and BetterBench on GPQA. The reviews date from 2024 and 2025.
          </p>
          <Stats
            entries={[
              ["Decided verdicts", human.decided],
              ["Agreement", pct(human.agreement.share)],
              ["95% range", `${pct(human.agreement.ci[0])}–${pct(human.agreement.ci[1])}`],
            ]}
          />
          {review && (
            <>
              <p>Codex reviewed {review.reviewed} disagreements. This was a model’s assessment of who was right.</p>
              <Results
                headings={["Reason", "Count"]}
                rows={[
                  ["Auditor error", review.auditor_error],
                  ["Human review error", review.human_error],
                  ["Benchmark changed", review.benchmark_changed],
                  ["Different requirements", review.wording],
                ]}
              />
              <p>
                The reviewer attributed {pct(human.auditor_error_rate)} of {human.comparable} comparable verdicts to auditor
                error. Those verdicts were rechecked.
              </p>
            </>
          )}
        </Fold>
      )}
      {repeat && (
        <Fold title="How much do repeat runs change a rating?" id="repeat-runs">
          <p>
            We drew {repeat.benchmarks} benchmarks at random with seed {repeat.seed}. Two fresh runs used the same model,
            instructions and repository revision. The recorded verdict matched on {pct(repeat.same_status)} of{" "}
            {repeat.checks} checks. The auditors agreed on whether to award credit {pct(repeat.same_credit)} of the time.
          </p>
          <p>
            Ratings moved {pts(repeat.mean_spread)} points on average and {pts(repeat.max_spread)} at most.
          </p>
          <Results
            headings={["Benchmark", "Same verdict", "Run 1", "Run 2"]}
            rows={repeat.rows.map((r) => [
              <a key={r.slug} href={`/b/${r.slug}/`}>
                {data.benchmarks.find((b) => b.slug === r.slug)?.name ?? r.slug}
              </a>,
              pct(r.same_status),
              ...r.ratings.map(pts),
            ])}
          />
          <p>
            We also tested a different auditor, a cheaper model and a reworded prompt with the check order reversed. The
            final column is the mean absolute change in rating points.
          </p>
          <Results
            headings={["Change", "Tests", "Agreement", "Rating gap"]}
            rows={[
              ...(auditors ? [["Second auditor", auditors.benchmarks, pct(q?.agreement), pts(auditors.mean_gap)]] : []),
              ...(cheap ? [["Claude Sonnet", cheap.benchmarks, pct(cheap.same_status), pts(cheap.mean_gap)]] : []),
              ...(prompt ? [["Reworded prompt", prompt.benchmarks, pct(prompt.same_status), pts(prompt.mean_gap)]] : []),
            ]}
          />
          {auditors && (
            <p>Before adjudication, the largest rating gap between the two auditors was {pts(auditors.max_gap)} points.</p>
          )}
        </Fold>
      )}

      {heldout && (
        <Fold title="Can the auditor catch a known flaw?">
          <p>
            We built {heldout.benchmarks} private miniature benchmarks with known flaws and working safeguards. The auditor
            caught {heldout.caught} of {heldout.planted} planted flaws and raised {heldout.control_false_alarms} false alarms
            on {heldout.control_checks} working safeguards.
          </p>
          {heldout.by_round && (
            <Results
              headings={["Round", "Benchmarks", "Caught", "False alarms"]}
              rows={Object.entries(heldout.by_round).map(([k, r]) => [
                k,
                r.benchmarks,
                `${r.caught} / ${r.planted}`,
                `${r.control_false_alarms} / ${r.control_checks}`,
              ])}
            />
          )}
          {keys && (
            <p>
              Codex reviewed {keys.entries} answer keys and judged {keys.correct} correct, {keys.ambiguous} ambiguous and{" "}
              {keys.wrong} wrong. Disputed entries are excluded.
            </p>
          )}
          <p>
            All auditors got the first set right. Round two included misleading documentation and behavior that only becomes
            clear across files. An auditor missed an answer key that put the correct answer in position B half the time.
          </p>
          {items?.accuracy_by_round?.["2"] && (
            <p>
              Round two accuracy was {pct(items.accuracy_by_round["2"].opus)} for Opus,{" "}
              {pct(items.accuracy_by_round["2"].sonnet)} for Sonnet and {pct(items.accuracy_by_round["2"].codex)} for Codex.
              Codex also wrote the second set.
            </p>
          )}
          <NextLink href={`${github}/blob/main/research/heldout-commitment.json`} external>
            Published hashes of the private tests
          </NextLink>
        </Fold>
      )}
      {precision && (
        <Fold title="How far apart do ratings have to be?">
          <p>
            Across {widths.length} current reports, the median rating range spans {pts(median(widths))} points.{" "}
            {pct(precision.pairs_separated)} of pairs have ranges that don’t overlap.
            {precision.neighbour_pairs != null && precision.neighbours_separated != null && (
              <> Among adjacent ratings, the count is {precision.neighbours_separated} of {precision.neighbour_pairs} pairs.</>
            )}
          </p>
          <p>
            This separate simulation varies the number of questions an auditor asks. It resamples individual checks and
            leaves out variation between auditors.
          </p>
          <Results
            headings={["Share of checks", "Checks", "Median range width"]}
            rows={precision.by_checks.map((r) => [pct(r.share), r.checks, pts(r.median_width)])}
          />
          {samples && (
            <>
              <p>Adding more benchmarks helps pin down the median rating across the list.</p>
              <Results
                headings={["Benchmarks", "Range width for the median"]}
                rows={samples.rows.map((r) => [r.benchmarks, pts(r.median_range_width)])}
              />
            </>
          )}
          {rates && (
            <>
              <p>Checks share sources. To estimate ranges for agreement, we resample whole benchmarks.</p>
              <Results
                headings={["Comparison", "Checks", "95% range"]}
                rows={rates.filter(([, r]) => r).map(([k, r]) => [k, r.n, `${pct(r.ci[0])}–${pct(r.ci[1])}`])}
              />
            </>
          )}
          {power && (
            <>
              <p>To distinguish two auditors with 80% power, these test sets need the following gaps in accuracy.</p>
              <Results
                headings={["Test set", "Tasks", "Detectable gap"]}
                rows={Object.entries(power).map(([k, r]) => [k, r.tasks, pct(r.detectable_gap)])}
              />
            </>
          )}
        </Fold>
      )}
      {baselines && (
        <Fold title="What if the auditor simply guessed?">
          <p>
            These are average ratings when the verdicts change and measured scores stay fixed. A coin flip gives a rank
            correlation of {corr(baselines["coin flip rank correlation with real"])} with the published order.
          </p>
          {["real audits", "every check pass", "every check fail", "every check not shown", "coin flip"].map((k, i) => (
            <Meter
              key={k}
              label={["Real audits", "All pass", "All fail", "All unverified", "Coin flip"][i]}
              value={baselines[k] ?? 0}
              text={pts(baselines[k])}
            />
          ))}
          {trivial && (
            <p>
              When identical verdicts cited only the README, the validator accepted{" "}
              {Object.values(trivial).reduce((n, r) => n + r.accepted, 0)} of{" "}
              {Object.values(trivial).reduce((n, r) => n + r.of, 0)} attempts. It limits how often one source can stand alone
              and flags repeated notes and suspicious exclusions for review.
            </p>
          )}
        </Fold>
      )}
      <Fold title="Could the audit favor certain benchmarks?">
        {bias && (
          <p>
            Across {bias.paper_benchmarks} papers, length and rating have a rank correlation of{" "}
            {corr(bias.paper_words_spearman)}. The {bias.anthropic_benchmarks} Anthropic benchmarks averaged{" "}
            {pts(Math.abs(bias.anthropic_gap ?? 0))} points {(bias.anthropic_gap ?? 0) < 0 ? "below" : "above"} the rest. A
            permutation test gave p = {corr(bias.anthropic_gap_p)}. Such a small sample can miss bias.
          </p>
        )}
        {material && (
          <p>
            The median share of unverified checks was {pct(material.median_unshown)}. We flagged {material.flagged.length}{" "}
            audits at the {pct(material.threshold)} threshold.
          </p>
        )}
        {contamination && (
          <p>
            Without tools, {contamination.canary_recalled} of {contamination.models.length} auditors recalled the project’s
            distinctive marker. They claimed to remember {contamination.verdicts_claimed} of {contamination.verdicts_asked}{" "}
            verdicts. Failure to recall something cannot rule out training exposure.
          </p>
        )}
        {cohorts && (
          <p>
            Using {cohorts.cutoff} as the cutoff, {cohorts.after_n} later releases averaged {pts(cohorts.after_mean)},
            compared with {pts(cohorts.before_mean)} for {cohorts.before_n} earlier ones.
          </p>
        )}
      </Fold>
      <Fold title="Can I reproduce an audit, and what does it cost?">
        <p>
          The standard runner pins software versions and records the benchmark revision. It logs visited pages, looks for
          archived copies near the audit date and retries transient failures. Replay uses that revision and archived pages
          with web search off.
        </p>
        {replay && (
          <p>
            Across {replay.benchmarks} replays, {pct(replay.same_status)} of verdicts matched and ratings moved{" "}
            {pts(replay.mean_rating_gap)} points on average. A replay repeats the first audit. Published results include
            later reviews.
          </p>
        )}
        {cost && (
          <p>
            Based on {cost.benchmarks_recorded} logged audits, {cost.model} averaged ${cost.mean_per_benchmark_usd} per
            benchmark. A first pass over the list would cost about ${Math.round(cost.full_run_usd ?? 0)}. Follow-up reviews
            cost extra.
          </p>
        )}
        <NextLink href={`${github}/blob/main/REPRODUCE.md`} external>
          Reproduction instructions
        </NextLink>
      </Fold>
      {children}
      <NextLink href={`${github}/blob/main/results/instrument.json`} external>
        Full study data
      </NextLink>
    </>
  );
}

const auditorName: Record<string, string> = { "claude-code": "Claude", codex: "Codex" };

// Bench-Bench's own Ratings, one row per self-audit, with a link to the full report.
export function SelfAudit({ data }: { data: Leaderboard }) {
  const self = data.self_audit;
  if (!self?.audits.length) return null;
  const whole = (x: number) => points(x, 0);
  return (
    <>
      <Results
        headings={["Version", "Auditor", "Checks passed", "Rating", "Range"]}
        rows={self.audits.map((a) => [
          a.version ?? "–",
          auditorName[a.model] ?? a.model,
          `${a.passed} of ${a.decided}`,
          a.composite == null ? "–" : whole(a.composite),
          a.composite_ci ? `${whole(a.composite_ci[0])}–${whole(a.composite_ci[1])}` : "–",
        ])}
      />
      <NextLink href={`/b/${self.report.slug}/`}>Full report</NextLink>
    </>
  );
}
