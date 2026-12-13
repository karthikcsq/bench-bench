import { AdoptionMath, ModelCoverage } from "./adoption";
import { CheckExplorer } from "./check-explorer";
import type { AxisScore, Benchmark, ChecklistItem, Finding, Leaderboard } from "@/lib/types";
import { shortcutReview, type ShortcutReview } from "@/lib/data";
import { evidenceHref } from "@/lib/format";
import { breakdown, corr, count, percent, points } from "@/lib/explain";
import { appliesTo, checkNames, outcome, outcomes, shortcutExamples, shortcuts } from "@/lib/checks";
import { Fold, Linkified, NextLink, Stats } from "./reader-parts";
import { PenaltyMath } from "./shortcut-math";
import { Icon } from "./reader-icon";

function Cite({ e, b }: { e: string; b: Benchmark }) {
  const href = /^paper(?:\.txt)?:/.test(e) ? b.paper_url : evidenceHref(e, b.repo_url, b.repo_commit);
  let title = e;
  if (e.startsWith("repo:")) title = e.slice(5).split("/").pop() ?? e;
  if (e.startsWith("paper:")) title = "Paper · " + e.slice(6).trim();
  if (e.startsWith("paper.txt:")) title = "Paper · extracted lines " + e.slice(10);
  if (URL.canParse(e) && /^https?:/.test(e)) {
    const url = new URL(e);
    const section = url.hash.slice(1).replaceAll("-", " ");
    const page = url.pathname.split("/").filter(Boolean).pop();
    const detail = section || (url.pathname.includes("/issues/") ? `Issue #${page}` : page);
    const host = url.hostname.replace(/^www\./, "");
    title = host + (detail && detail.length < 35 ? ` · ${detail}` : "");
    if (section && /^[a-z ]{3,32}$/.test(section)) title = section[0].toUpperCase() + section.slice(1);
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
    other.status === "unverifiable" ||
    (other.status === "fail" && (other.flaw_shown === false || !other.evidence.length))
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
            This archived review used only the supplied files. The old comparison grouped missing evidence with
            failures. The rating uses the current verdict above.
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
  review,
}: Props & { f: Finding; shortcut?: boolean; review?: ShortcutReview | null }) {
  const scored = data.checklist?.find((i) => i.id === f.id)?.scored !== false && f.status !== "na";
  const state = outcome(f, shortcuts(b), scored);
  const axis = data.axes.find((a) => a.key === f.axis)?.label;
  const isShortcut = (data.shortcut_checks ?? Object.keys(shortcutExamples)).includes(f.id);
  const fix = b.improvements?.find((x) => x.id === f.id);
  const { color, label } = outcomes[state];
  const id = `${shortcut ? "shortcut" : "check"}-${f.id}`;
  const body = f.note || f.text;
  const chart =
    shortcut && f.id === "O.b.3" && b.probe_meta && b.probes.some((p) => p.probe === "longest_option" && p.exploit);
  const Heading = shortcut ? "h3" : "h4";
  const evidence = (
    <>
      {state === "half" && (
        <p>
          <strong>Half credit.</strong> The authors describe the practice. The citations don’t show how it works in code
          or data.
        </p>
      )}
      {body && (!shortcut || chart) && (
        <p>
          <Linkified text={body} />
        </p>
      )}
      <div className="citations">
        {f.evidence.map((e, i) => (
          <Cite key={i} e={e} b={b} />
        ))}
        {shortcut ? (
          <>
            <details className="review-source">
              <summary>
                Rule {f.id} <Icon name="down" size={14} />
              </summary>
              <p>{f.text}</p>
              <p>
                <strong>Example of a failure</strong> · {shortcutExamples[f.id]}
              </p>
              {state === "unknown" && (
                <p>This check stays in the total. Without a documented failure, it adds no shortcut penalty.</p>
              )}
              <div className="source-links">
                <a href={`#check-${f.id}`}>
                  {state === "pass" ? "Full" : state === "half" ? "Half" : "Zero"} credit in {axis}
                </a>
                <a href="#factor">Rating impact</a>
                <a href={`/method/#rule-${f.id}`}>Full rule</a>
              </div>
            </details>
            {review && <ReviewNote b={b} f={f} review={review} />}
          </>
        ) : (
          <>
            <a className="rule-link" href={`/method/#rule-${f.id}`}>
              Rule {f.id}
            </a>
            {isShortcut && scored && <a href={`#shortcut-${f.id}`}>Shortcut evidence</a>}
            {fix && <a href={`#change-${f.id}`}>Suggested fix{fix.gain != null && ` (+${points(fix.gain)} pts)`}</a>}
          </>
        )}
      </div>
    </>
  );
  if (!shortcut && state !== "fail")
    return (
      <details id={id} className="ledger-item" suppressHydrationWarning>
        <summary>
          <span style={{ color }}>
            <Icon name={state} size={17} />
          </span>
          {checkNames[f.id] ?? f.id}
          <Icon name="down" size={16} />
        </summary>
        <div>{evidence}</div>
      </details>
    );
  return (
    <article className="audit-entry" id={id} tabIndex={-1} data-outcome={state}>
      <span style={{ color }} aria-hidden>
        <Icon name={state} size={20} />
      </span>
      <div>
        <div className="check-title">
          <Heading>{checkNames[f.id] ?? f.id}</Heading>
          {shortcut && <span style={{ color }}>{label}</span>}
        </div>
        {chart && (
          <>
            <BaselinePlot b={b} />
            <NextLink href="#probes">View probe results</NextLink>
          </>
        )}
        {shortcut ? (
          <>
            {!chart && (
              <p>
                <Linkified text={body} />
              </p>
            )}
            <details className="finding-proof" suppressHydrationWarning>
              <summary>
                {chart ? "Audit evidence" : "Sources and rule"} <Icon name="down" size={14} />
              </summary>
              {evidence}
            </details>
          </>
        ) : (
          evidence
        )}
      </div>
    </article>
  );
}

function Excluded({ items, b, data, shortcut }: Props & { items: ChecklistItem[]; shortcut?: boolean }) {
  if (!items.length) return null;
  return (
    <Fold title="Excluded checks">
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
    >
      <p>
        We ran deliberately unhelpful answers through this benchmark’s grader. To flag a shortcut, a score must beat
        chance ({percent(chance)}) by more than five percentage points and more than twice its standard error.
      </p>
      <table className="reading-table grader-results">
        <thead>
          <tr>
            <th scope="col">Answer</th>
            <th scope="col">Trials</th>
            <th scope="col">Score</th>
            <th scope="col">Error</th>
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

function auditSources(checks: Finding[]) {
  const sources = new Set<string>();
  for (const e of checks.flatMap((f) => f.evidence)) {
    if (e.startsWith("repo:")) sources.add("repository files");
    if (/^paper(?:\.txt)?:/.test(e)) sources.add("the paper");
    if (/^https?:/.test(e) && URL.canParse(e)) sources.add(new URL(e).hostname.replace(/^www\./, ""));
  }
  if (!sources.size) return "No source cited for these checks.";
  return `The auditor checked ${new Intl.ListFormat("en").format([...sources])}.`;
}

// Plot the saved question-blind probe only when it is evidence for this check.
function BaselinePlot({ b }: { b: Benchmark }) {
  const chance = b.probe_meta!.random_baseline;
  const limit = chance + 0.05;
  const result = b.probes.find((p) => p.probe === "longest_option")!.mean;
  const max = Math.max(limit, result);
  return (
    <figure className="baseline-plot num">
      <div className="limit" style={{ left: percent(limit / max) }}>
        <span>{percent(limit)} limit</span>
      </div>
      <div className="baseline-bar" style={{ width: percent(chance / max) }}>
        <span>Random guess</span>
        <b>{percent(chance)}</b>
      </div>
      <div className="baseline-bar" style={{ width: percent(result / max) }}>
        <span>Always pick the longest answer</span>
        <b>{percent(result)}</b>
        {result > limit && <i style={{ width: percent((result - limit) / result) }} />}
      </div>
    </figure>
  );
}

export function ShortcutPanel({ b, data }: Props) {
  const cuts = shortcuts(b);
  const review = shortcutReview(b);
  const ids = data.shortcut_checks ?? Object.keys(shortcutExamples);
  const checks = ids.flatMap((id) => b.findings.filter((f) => f.id === id && f.status !== "na"));
  const excluded = data.checklist?.filter((i) => ids.includes(i.id) && !checks.some((f) => f.id === i.id)) ?? [];
  const entries = checks
    .map(
      (f) =>
        ({
          id: f.id,
          state: outcome(f, cuts),
          content: <Check f={f} b={b} data={data} shortcut review={review} />,
        }) as const,
    )
    .sort((a, b) => outcomes[a.state].order - outcomes[b.state].order);
  const strongest = b.probes.filter((p) => p.exploit).sort((a, z) => z.mean - a.mean)[0];
  const { factor } = breakdown(b, data);
  const probeBinds = cuts.probe_score != null && cuts.probe_score < (cuts.audit_score ?? 1);
  return (
    <>
      {entries.length ? (
        <CheckExplorer
          entries={entries}
          initial={entries[0].id}
          summary={`${cuts.failed.length} of ${checks.length} failed`}
        />
      ) : (
        <p className="band">No applicable shortcut checks.</p>
      )}
      <div className="penalty-row">
        <div>
          <h2>Shortcut penalty</h2>
          <NextLink href="/method/#shortcuts">How we test shortcuts</NextLink>
        </div>
        <a className="impact num" href="#factor">
          {probeBinds
            ? "Grader tests"
            : cuts.checked
              ? `${percent(cuts.failed.length / cuts.checked)} failed`
              : "No checks"}
          {" → "}
          {factor === 1 ? "No rating reduction" : `${percent(1 - factor)} rating reduction`}
        </a>
      </div>
      <div className="shortcut-groups">
        {strongest && strongest.probe !== "longest_option" && (
          <NextLink href="#probes">
            {strongest.description} ({percent(strongest.mean)})
          </NextLink>
        )}
        <Probes b={b} />

        <Fold title="Audit details">
          <p>
            {auditSources(checks)}{" "}
            {b.probes.length ? (
              <a href="#probes">See {count(b.probes.length, "grader test")}</a>
            ) : (
              "Bench-Bench didn’t test the grader directly."
            )}
          </p>
          <Excluded b={b} data={data} items={excluded} shortcut />
          <div className="source-links">
            <NextLink
              href={`https://github.com/karthikcsq/bench-bench/blob/main/results/${b.slug}/audit.json`}
              external
            >
              Audit record
            </NextLink>
            <NextLink href="/method/#shortcut-checks">All shortcut checks</NextLink>
            <NextLink href="#factor">Rating impact</NextLink>
          </div>
        </Fold>
      </div>
    </>
  );
}

export function ShortcutCalculation({ b, data }: Props) {
  const cuts = shortcuts(b);
  const { base, factor } = breakdown(b, data);
  const failures = cuts.failed.length;
  const unknown = cuts.untested.length + cuts.not_shown.length;
  const threshold = data.gate_threshold ?? 0.8;
  const probeBinds = cuts.probe_score != null && cuts.probe_score < (cuts.audit_score ?? 1);
  return (
    <Fold
      id="factor"
      title={
        factor === 0.5
          ? "Why the shortcut penalty halved the rating"
          : factor === 1
            ? "No shortcut penalty"
            : `Shortcut penalty · −${points(base * (1 - factor))} points`
      }
    >
      {cuts.audit_score != null && (
        <p>
          {cuts.checked - failures} of {count(cuts.checked, "applicable check")} had no documented failure
          {unknown > 0 && `, including ${unknown} we couldn’t verify`}. That gives{" "}
          <strong>
            {cuts.checked - failures} ÷ {cuts.checked} ≈ {percent(cuts.audit_score)}
          </strong>
          .
        </p>
      )}
      {cuts.probe_score != null && (
        <p>
          The <a href="#probes">grader tests</a> set a limit of {percent(cuts.probe_score)}.{" "}
          {probeBinds ? "We use this lower value." : "The audit already gives a value at or below that limit."}
        </p>
      )}
      {b.gate == null ? (
        <p>No applicable result. The weighted average stands.</p>
      ) : (
        <PenaltyMath base={base} share={b.gate} threshold={threshold} />
      )}
      <div className="source-links">
        <NextLink href="/method/#shortcuts">Scoring rules</NextLink>
      </div>
    </Fold>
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
  const groups = (["pass", "half", "fail", "unknown"] as const).map((key) => ({
    key,
    items: scored.filter((f) => outcome(f, cuts) === key),
    ...outcomes[key],
  }));
  const credit = groups[0].items.length + groups[1].items.length * 0.5;
  const populated = groups.filter((g) => g.items.length);
  const total = scored.length;
  return (
    <>
      {axis.axis === "usefulness" && <ModelCoverage b={b} />}
      <div className="audit-groups">
        {[...populated]
          .sort((a, z) => a.order - z.order)
          .map((g) => (
            <section key={g.key} id={`${axis.axis}-${g.key}`}>
              <h3 style={{ color: g.color }}>{g.label}</h3>
              {g.items.map((f) => (
                <Check key={f.id} f={f} data={data} b={b} />
              ))}
            </section>
          ))}
      </div>
      <div className="folds">
        {total > 0 && axis.score != null && (
          <Fold title="Scoring">
            <p>
              Each applicable check is worth one point. A claim backed only by the authors’ description can earn half
              credit. A failure or a missing result earns zero.
            </p>
            <p className="formula">
              ({groups[0].items.length} + {groups[1].items.length} × ½) ÷ {total} × 100 = {credit} ÷ {total} × 100 ≈{" "}
              {points(credit / total)}
            </p>
            {axis.axis === "usefulness" && <AdoptionMath axis={axis} credit={credit} total={total} />}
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
                    We compare how far models scored above expectations before and after {b.name} came out. Later models
                    may have seen the answers during training. Genuine progress can produce the same pattern.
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
                  Only the checklist counts. A comparison over time needs a release date, a fitted curve and ten models
                  in each period.
                </p>
              ))}
          </Fold>
        )}
        {tracked.length > 0 && (
          <Fold title="Unscored checks">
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
