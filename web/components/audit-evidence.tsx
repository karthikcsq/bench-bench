import type { AxisScore, Benchmark, ChecklistItem, Finding, Leaderboard } from "@/lib/types";
import { shortcutReview, type ShortcutReview } from "@/lib/data";
import { evidenceHref } from "@/lib/format";
import { breakdown, corr, count, percent, points } from "@/lib/explain";
import { appliesTo, checkNames, outcome, outcomes, shortcutExamples, shortcuts } from "@/lib/checks";
import { Equation, Fold, Linkified, NextLink, Stats } from "./reader-parts";
import { Icon } from "./reader-icon";

function Cite({ e, b }: { e: string; b: Benchmark }) {
  const href = e.startsWith("paper:") ? b.paper_url : evidenceHref(e, b.repo_url, b.repo_commit);
  let title = e;
  if (e.startsWith("repo:")) title = e.slice(5).split("/").pop() ?? e;
  if (e.startsWith("paper:")) title = "Paper · " + e.slice(6).trim();
  if (URL.canParse(e) && /^https?:/.test(e)) {
    const url = new URL(e);
    const section = url.hash.slice(1).replaceAll("-", " ");
    title = url.hostname.replace(/^www\./, "") + (section && section.length < 35 ? ` · ${section}` : "");
  }
  return href ? (
    <a href={href} title={e}>
      {title} <Icon name="external" size={13} />
    </a>
  ) : (
    <span title={e}>{title}</span>
  );
}

type Props = { b: Benchmark; data: Leaderboard };

function ReviewNote({ b, f, review }: { b: Benchmark; f: Finding; review: ShortcutReview }) {
  const other = review.codex.find((x) => x.id === f.id);
  if (!other) return null;
  const settled = review.settled.some((x) => x.id === f.id);
  const second =
    other.status === "unverifiable" || (other.status === "fail" && (other.flaw_shown === false || !other.evidence.length))
      ? "unknown"
      : other.status;
  const differs = second !== outcome(f, shortcuts(b), false);
  const archived = `https://github.com/karthikcsq/bench-bench/blob/main/review/shortcut/${b.slug}.json`;
  return (
    <details className="review-source">
      <summary>
        Second review · {outcomes[second].label}
        {settled ? " · Adjudicated" : differs ? " · Differs from current verdict" : ""}
        <Icon name="down" size={14} />
      </summary>
      <p>{other.note}</p>
      {settled ? (
        <p>A third session reviewed the disagreement. Later evidence can change the published verdict.</p>
      ) : (
        differs && (
          <p>
            This archived review used only the supplied files. The old comparison grouped missing evidence with failures. The
            rating uses the current verdict above.
          </p>
        )
      )}
      <NextLink href={archived} external>
        Review record
      </NextLink>
    </details>
  );
}

function Check({
  f,
  b,
  data,
  shortcut,
  expanded,
  review,
}: Props & { f: Finding; shortcut?: boolean; expanded?: boolean; review?: ShortcutReview | null }) {
  const cuts = shortcuts(b);
  const scored = data.checklist?.find((i) => i.id === f.id)?.scored !== false && f.status !== "na";
  const state = outcome(f, cuts, scored);
  const { color, label } = outcomes[state];
  const fix = b.improvements?.find((x) => x.id === f.id);
  const axis = data.axes.find((a) => a.key === f.axis)?.label;
  const isShortcut = data.shortcut_checks?.includes(f.id);
  const id = `${shortcut ? "shortcut" : "check"}-${f.id}`;
  return (
    <details id={id} className="check-row" open={expanded}>
      <summary>
        <span style={{ color }}>
          <Icon name={state} size={21} />
        </span>
        <span>{checkNames[f.id] ?? f.id}</span>
        <span style={{ color }}>{label}</span>
        <Icon name="down" size={16} />
      </summary>
      <div className="evidence">
        {shortcut ? (
          <>
            <p>
              <Linkified text={f.note || f.text} />
            </p>
            <p className="check-effect">
              {state === "fail"
                ? "Counts toward the failure rate."
                : state === "unknown"
                  ? "No extra penalty."
                  : state === "half"
                    ? "The authors describe this protection."
                    : "No failure counted."}{" "}
              <a href={`#check-${f.id}`}>
                {state === "pass" ? "Full" : state === "half" ? "Half" : "Zero"} credit in {axis}
              </a>
            </p>
          </>
        ) : (
          <>
            <p>{f.text}</p>
            {f.note && (
              <p>
                <strong>Evidence</strong> <Linkified text={f.note} />
              </p>
            )}
            {!scored && <p>This check has no effect on the rating.</p>}
            {scored && state === "half" && <p>Only the authors’ description supports this claim. It earns half a point.</p>}
            {scored && state === "unknown" && (
              <p>
                {cuts.untested.includes(f.id) ? "The audit recorded a missing test. " : ""}The available evidence earns zero
                credit.{isShortcut && " It adds no shortcut penalty."}
              </p>
            )}
            {isShortcut && scored && <a href={`#shortcut-${f.id}`}>See how this affects Shortcuts</a>}
            {fix && (
              <p>
                <a href={`#change-${f.id}`}>Suggested change{fix.gain != null && ` (+${points(fix.gain)} rating points)`}</a>
              </p>
            )}
          </>
        )}
        {shortcut && (
          <details className="review-source">
            <summary>
              What counts as a failure?
              <Icon name="down" size={14} />
            </summary>
            <p>
              <strong>To pass</strong> · {f.text}
            </p>
            <p>
              <strong>Example of a failure</strong> · {shortcutExamples[f.id]}
            </p>
            {state === "unknown" && (
              <p>We lack evidence that this happened here. This check stays in the total and adds no failure.</p>
            )}
          </details>
        )}
        {shortcut && review && <ReviewNote b={b} f={f} review={review} />}
        <div className="citations">
          {f.evidence.map((e, i) => (
            <Cite key={i} e={e} b={b} />
          ))}
          <a href={`/method/#rule-${f.id}`} title="Read the full check and its source">
            Rule {f.id}
          </a>
        </div>
      </div>
    </details>
  );
}

function Excluded({ items, b, data, shortcut }: Props & { items: ChecklistItem[]; shortcut?: boolean }) {
  if (!items.length) return null;
  return (
    <Fold title={`${count(items.length, "excluded check")}`}>
      {items.map((i) => {
        const f = b.findings.find((x) => x.id === i.id);
        return f && !shortcut ? (
          <Check key={i.id} f={f} b={b} data={data} />
        ) : (
          <div key={i.id} className="excluded">
            <a href={f ? `#check-${i.id}` : `/method/#rule-${i.id}`}>{checkNames[i.id]}</a>
            <p>{f?.note || appliesTo(i.applies_to)}</p>
          </div>
        );
      })}
    </Fold>
  );
}

function Probes({ b }: { b: Benchmark }) {
  if (!b.probe_meta || !b.probes.length) return null;
  const { random_baseline: chance, score_ceiling: high } = b.probe_meta;
  const rows = [...b.probes].sort((a, z) => z.mean - a.mean);
  const worst = rows[0]?.exploit ? rows[0] : null;
  const cap = shortcuts(b).probe_score ?? 1;
  return (
    <Fold
      id="probes"
      title={`${count(rows.length, "grader test")} · ${worst ? "shortcut detected" : "no shortcut detected"}`}
      open={!!worst}
    >
      <p>
        We ran deliberately unhelpful answers through this benchmark’s grader. To flag a shortcut, a score must beat chance (
        {percent(chance)}) by more than five percentage points and more than twice its standard error.
      </p>
      <table className="reading-table">
        <thead>
          <tr>
            <th>Answer</th>
            <th>Trials</th>
            <th>Score</th>
            <th>Error</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.probe}>
              <td>
                {o.description}
                {o.exploit && <strong className="block text-fail">Shortcut detected</strong>}
              </td>
              <td>{o.n}</td>
              <td>{percent(o.mean)}</td>
              <td>{percent(o.stderr)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {worst && (
        <p className="formula">
          1 − ({percent(worst.mean)} − {percent(chance)}) ÷ ({percent(high)} − {percent(chance)}) = {percent(cap)}
        </p>
      )}
      <p>
        {worst
          ? `The strongest shortcut caps Grading at ${points(cap)} and the share used for the multiplier at ${percent(cap)}.`
          : "These results add no penalty. Other strategies could still work."}
      </p>
    </Fold>
  );
}

export function ShortcutPanel({ b, data }: Props) {
  const cuts = shortcuts(b);
  const { base, factor, composite } = breakdown(b, data);
  const review = shortcutReview(b);
  const ids = data.shortcut_checks ?? Object.keys(shortcutExamples);
  const checks = b.findings.filter((f) => ids.includes(f.id) && f.status !== "na");
  checks.sort((a, z) => outcomes[outcome(a, cuts)].order - outcomes[outcome(z, cuts)].order);
  const excluded = data.checklist?.filter((i) => ids.includes(i.id) && !checks.some((f) => f.id === i.id)) ?? [];
  const unknown = cuts.untested.length + cuts.not_shown.length;
  const threshold = data.gate_threshold ?? 0.8;
  const probeBinds = cuts.probe_score != null && cuts.probe_score < (cuts.audit_score ?? 1);
  const lost = base - composite;
  return (
    <>
      <h2>
        {b.composite == null
          ? "Shortcut checks"
          : factor === 1
            ? "Why there’s no shortcut penalty"
            : factor === 0.5
              ? "Why the rating was halved"
              : `Why the rating dropped ${points(lost)} ${points(lost) === "1" ? "point" : "points"}`}
      </h2>
      <p className="lede">A shortcut lets a model earn credit without solving the task.</p>
      {b.composite != null && (
        <Equation
          labels={["Weighted average", "Shortcut factor", "Rating"]}
          values={[
            <a key="mean" href="#rating-breakdown">
              {points(base)}
            </a>,
            <a key="factor" href="#factor">
              {Number(factor.toFixed(4))}
            </a>,
            points(b.composite, 0),
          ]}
        />
      )}
      <div className="section-heading">
        <h3>
          {cuts.checked === 1
            ? cuts.failed.length
              ? "The only applicable check failed"
              : "No documented failure"
            : cuts.checked
              ? `${cuts.failed.length} of ${cuts.checked} checks failed`
              : "No applicable checks"}
        </h3>
        {cuts.checked > 0 && (
          <p>
            The failure rate is {percent(cuts.failed.length / cuts.checked)}. The penalty starts above{" "}
            {percent(1 - threshold)}.
          </p>
        )}
        {probeBinds && (
          <p>
            A <a href="#probes">grader test</a> sets the multiplier here.
          </p>
        )}
      </div>
      <div className="check-list">
        {checks.map((f, i) => (
          <Check key={f.id} f={f} b={b} data={data} shortcut expanded={i === 0} review={review} />
        ))}
      </div>
      {unknown > 0 && (
        <p className="note">Unverified checks earn zero credit in Grading or Tasks. They add no shortcut penalty.</p>
      )}
      <div className="folds">
        <Fold id="factor" title={`How we got the factor of ${Number(factor.toFixed(4))}`}>
          {cuts.checked > 0 && (
            <p>
              Of {cuts.checked} applicable checks, {cuts.passed.length} passed and {cuts.failed.length} failed.{" "}
              {unknown > 0 && `We couldn’t verify ${unknown}. `}Only a documented failure increases the failure rate.
            </p>
          )}
          {cuts.audit_score != null && (
            <p className="formula">
              1 − {cuts.failed.length} ÷ {cuts.checked} = {percent(cuts.audit_score)}
            </p>
          )}
          {cuts.probe_score != null && (
            <p>
              The grader tests set a limit of {percent(cuts.probe_score)}.{" "}
              {probeBinds
                ? "This is the lower value, so it determines the factor."
                : "The audit already gives a value at or below that limit."}
            </p>
          )}
          {b.gate == null ? (
            <p>Neither source provides a result. The factor stays at 1.</p>
          ) : factor === 1 ? (
            <p>
              {percent(b.gate)} meets the {percent(threshold)} threshold, so the factor stays at 1.
            </p>
          ) : (
            <p className="formula">
              0.5 + 0.5 × ({percent(b.gate)} ÷ {percent(threshold)}) ≈ {Number(factor.toFixed(4))}
            </p>
          )}
          <p>
            We use unrounded numbers and round the final rating to the nearest point. The factor can cut the weighted average
            by at most half.
          </p>
        </Fold>
        <Probes b={b} />
        <Excluded items={excluded} b={b} data={data} shortcut />
      </div>
      <NextLink href="/method/#shortcuts">Try the shortcut calculator</NextLink>
    </>
  );
}

export function AuditPanel({ b, data, axis }: Props & { axis: AxisScore }) {
  const d = axis.detail;
  const cuts = shortcuts(b);
  const rules = (data.checklist ?? []).filter((i) => i.axis === axis.axis);
  const rows = b.findings.filter((f) => f.axis === axis.axis && f.status !== "na");
  const scored = rows.filter((f) => !rules.some((i) => i.id === f.id && i.scored === false));
  const tracked = rows.filter((f) => !scored.includes(f));
  const excluded = rules.filter((i) => !rows.some((f) => f.id === i.id));
  const sorted = scored.sort((a, z) => outcomes[outcome(a, cuts)].order - outcomes[outcome(z, cuts)].order);
  const groups = (["pass", "half", "fail", "unknown"] as const).map((key) => ({
    key,
    count: sorted.filter((f) => outcome(f, cuts) === key).length,
    ...outcomes[key],
  }));
  const credit = groups[0].count + groups[1].count * 0.5;
  const total = scored.length;
  return (
    <>
      {total > 0 && (
        <>
          <div className="credit-track" aria-hidden="true">
            {groups
              .filter((g) => g.count)
              .map((g) => (
                <span key={g.key} style={{ flex: g.count, backgroundColor: g.color }} />
              ))}
          </div>
          <div className="credit-key">
            {groups.map((g) => (
              <span key={g.key}>
                <i style={{ backgroundColor: g.color }} />
                <strong>{g.count}</strong>
                {g.key === "pass" ? "Full credit" : g.label}
              </span>
            ))}
          </div>
          <Fold title={`How ${credit} of ${total} credits become ${points(axis.score!, 0)} points`}>
            <p>
              Each applicable check is worth one point. A claim backed only by the authors’ description can earn half credit.
              A failure or a missing result earns zero.
            </p>
            <p className="formula">
              ({groups[0].count} + {groups[1].count} × ½) ÷ {total} × 100 ≈ {points(credit / total)}
            </p>
            {d.probe_score != null && (
              <p>
                Grading takes the lower of the checklist score ({points(d.audit_score)}) and the{" "}
                <a href="#probes">grader test result</a> ({points(d.probe_score)}).
              </p>
            )}
            {axis.axis === "contamination" &&
              (d.drift ? (
                <>
                  <p>
                    We compare how far models scored above expectations before and after {b.name} came out. Later models may
                    have seen the answers during training. Genuine progress can produce the same pattern.
                  </p>
                  <Stats
                    entries={[
                      ["By release", count(d.drift.n_before, "model")],
                      ["Over 182 days later", count(d.drift.n_after, "model")],
                      ["Change in log odds", corr(d.drift.gap)],
                    ]}
                  />
                  <p>
                    A positive shift costs its size in log odds, up to 1. We average the remaining share with the audit
                    score.
                  </p>
                  <p className="formula">
                    ({points(d.audit_score)} + {points(d.drift.score)}) ÷ 2 ≈ {points(axis.score!)}
                  </p>
                </>
              ) : (
                <p>
                  Only the checklist counts. A comparison over time needs a release date, a fitted curve and ten models in
                  each period.
                </p>
              ))}
          </Fold>
        </>
      )}
      {sorted.length > 0 && (
        <div className="check-list">
          {sorted.map((f) => (
            <Check key={f.id} f={f} b={b} data={data} />
          ))}
        </div>
      )}
      <div className="folds">
        {tracked.length > 0 && (
          <Fold title={count(tracked.length, "unscored check")}>
            {tracked.map((f) => (
              <Check key={f.id} f={f} b={b} data={data} />
            ))}
            <NextLink href="/method/#checklist-quality">Why some checks carry no weight</NextLink>
          </Fold>
        )}
        <Excluded b={b} data={data} items={excluded} />
      </div>
    </>
  );
}
