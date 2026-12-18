import type { Metadata } from "next";
import { currentLeaderboard } from "@/lib/data";
import { checkStats, withShortcut, type CheckStat } from "@/lib/findings";
import { checkNames, shortcuts } from "@/lib/checks";
import { breakdown, percent, points } from "@/lib/explain";
import { Fold, NextLink } from "@/components/reader-parts";
import { Icon } from "@/components/reader-icon";
import type { Benchmark, Leaderboard } from "@/lib/types";

export const metadata: Metadata = { title: "Findings · Bench-Bench" };

function Names({ bs, hash }: { bs: Benchmark[]; hash: string }) {
  return (
    <>
      {bs.map((b, i) => (
        <span key={b.slug}>
          {i > 0 && ", "}
          <a href={`/b/${b.slug}/#${hash}`}>{b.name}</a>
        </span>
      ))}
    </>
  );
}

function CheckRow({ s }: { s: CheckStat }) {
  const sets = [
    { label: "Passed", bs: s.pass, color: "var(--pass)" },
    { label: "Failed", bs: s.fail, color: "var(--fail)" },
    { label: "Unverified", bs: s.unshown, color: "var(--warn)" },
  ];
  return (
    <details className="finding" suppressHydrationWarning>
      <summary>
        <span>{checkNames[s.id]}</span>
        <span className="finding-bar" aria-hidden="true">
          {sets
            .filter((x) => x.bs.length)
            .map((x) => (
              <i key={x.label} style={{ flex: x.bs.length, background: x.color }} />
            ))}
        </span>
        <span className="num">
          {Math.round(s.share * 100)}%<small> of {s.n}</small>
        </span>
        <Icon name="down" size={15} />
      </summary>
      {/* Native fragment navigation opens the containing disclosure. */}
      <div id={`finding-${s.id}`}>
        <p>{s.text}</p>
        <NextLink href={`/method/#rule-${s.id}`}>Read the check · {s.id}</NextLink>
        {sets
          .filter((x) => x.bs.length)
          .map((x) => (
            <Fold
              key={x.label}
              title={
                <span style={{ color: x.color }}>
                  {x.label} ({x.bs.length})
                </span>
              }
            >
              <Names bs={x.bs} hash={`check-${s.id}`} />
            </Fold>
          ))}
      </div>
    </details>
  );
}

function ShortcutSummary({ data }: { data: Leaderboard }) {
  const tested = withShortcut(data);
  const affected = data.benchmarks
    .map((b) => ({ b, ...breakdown(b, data) }))
    .filter((x) => x.factor < 1)
    .sort((a, z) => z.base - z.composite - (a.base - a.composite));
  const largest = affected[0];
  const unknown = data.benchmarks.filter((b) => {
    const c = shortcuts(b);
    return c.not_shown.length + c.untested.length > 0 && c.failed.length === 0;
  });
  const exempt = tested.filter((b) => b.gate != null && b.gate >= (data.gate_threshold ?? 0.8));
  return (
    <section className="card mt-6 p-5 sm:p-7" id="shortcut-findings">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2>Shortcuts</h2>
        <NextLink href="/method/#shortcuts">How the penalty works</NextLink>
      </div>
      {largest && (
        <p className="shortcut-lead">
          <a href={`/b/${largest.b.slug}/#shortcuts`}>{largest.b.name}</a> lost {points(largest.base - largest.composite)} points
          to the shortcut penalty, the largest drop among rated benchmarks.
        </p>
      )}
      <div className="folds">
        <Fold title={`${affected.length} benchmarks lost rating points`}>
          <table className="reading-table">
            <thead>
              <tr>
                <th>Benchmark</th>
                <th>Failed</th>
                <th>Average</th>
                <th>Penalty</th>
                <th>Rating</th>
              </tr>
            </thead>
            <tbody>
              {affected.map(({ b, base, composite }) => {
                const c = shortcuts(b);
                return (
                  <tr key={b.slug}>
                    <td>
                      <a href={`/b/${b.slug}/#shortcuts`}>{b.name}</a>
                    </td>
                    <td>
                      {c.failed.length} / {c.checked}
                    </td>
                    <td>{points(base)}</td>
                    <td>−{points(base - composite)}</td>
                    <td>{points(composite, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Fold>
        {exempt.length > 0 && (
          <Fold
            title={
              exempt.length === 1
                ? "1 benchmark stayed at the threshold"
                : `${exempt.length} had failures within the allowance`
            }
          >
            <p>
              Failures in up to {percent(1 - (data.gate_threshold ?? 0.8))} of applicable checks cost ordinary credit. The
              extra multiplier stays at 1 unless a grader test sets a lower limit.
            </p>
            <Names bs={exempt} hash="shortcuts" />
          </Fold>
        )}
        <Fold title={`${unknown.length} had unverified checks and no documented failures`}>
          <p>Missing evidence earns zero on the relevant check in Grading or Tasks. It adds no shortcut penalty.</p>
          <Names bs={unknown} hash="shortcuts" />
        </Fold>
      </div>
      <p className="page-note">A failed check can show that an agent could access an answer. It cannot tell us whether a model used it.</p>
    </section>
  );
}

export default function FindingsPage() {
  const { data } = currentLeaderboard();
  const stats = checkStats(data).filter((s) => s.n > 0);
  const byId = Object.fromEntries(stats.map((s) => [s.id, s]));
  const q = data.checklist_quality;
  const headline = [
    {
      value: withShortcut(data).length / data.benchmarks.length,
      label: "have a documented shortcut failure",
      id: "shortcut-findings",
    },
    { value: byId["R.10"]?.share ?? 0, label: "report uncertainty in their scores", id: "finding-R.10" },
    { value: byId["O.x.6"]?.share ?? 0, label: "had people recheck judgment calls", id: "finding-O.x.6" },
    { value: byId["K.4"]?.share ?? 0, label: "tested for exposure during training", id: "finding-K.4" },
  ].filter((h) => h.id === "shortcut-findings" || byId[h.id.slice("finding-".length)]);
  return (
    <div className="findings">
      <h1 className="pt-6 pb-7 font-serif text-[40px] font-semibold tracking-tight sm:text-[48px]">Audit findings</h1>
      <section className="card grid grid-cols-2 gap-6 md:grid-cols-4">
        {headline.map((h) => (
          <a key={h.id} href={`#${h.id}`} className="hover:text-build">
            <strong className="num font-serif text-[36px] leading-none">{Math.round(h.value * 100)}%</strong>
            <div className="mt-1 text-[14px] leading-snug">{h.label}</div>
          </a>
        ))}
      </section>
      <ShortcutSummary data={data} />
      <div className="credit-key mt-8">
        <strong>Share passing each check</strong>
        <span>
          <i className="bg-pass" />
          Passed
        </span>
        <span>
          <i className="bg-fail" />
          Failed
        </span>
        <span>
          <i className="bg-warn" />
          Unverified
        </span>
      </div>
      {data.axes.map((ax) => {
        const rows = stats.filter((s) => s.axis === ax.key).sort((a, z) => a.share - z.share || z.n - a.n);
        return (
          rows.length > 0 && (
            <section key={ax.key} className="card mt-4 px-4 py-5 sm:px-7">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2>{ax.label}</h2>
                <NextLink href={`/method/#${ax.key}`}>Scoring rules</NextLink>
              </div>
              {rows.map((s) => (
                <CheckRow key={s.id} s={s} />
              ))}
            </section>
          )
        );
      })}
      {q?.score != null && (
        <section id="checklist-quality" className="card mt-6 p-5 sm:p-7">
          <h2>Checking the checklist</h2>
          <p className="lede">
            {q.good} of {q.judged} scored checks met every test we could run. We track {q.tracked} more without scoring them.
          </p>
          <div className="folds">
            <Fold title="What makes a check useful?">
              <table className="reading-table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Requirement</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Enough examples", "At least 10 benchmarks qualify."],
                    ["Distinguishes benchmarks", "5% to 95% pass."],
                    ["Public evidence", "At most 20% are unverified."],
                    ["Consistency", "Correlation with the other checks in the measure exceeds −0.1 when available."],
                    ["Auditor agreement", "At least 80% when there are five or more independent reviews."],
                    ["Claims hold up", "Code supports at least 80% of the tested claims when five or more can be checked."],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                The agreement comparison groups failures and unverified checks together because both earn zero credit.
                Agreement was {percent(q.agreement ?? 0)} across {q.agreement_benchmarks} benchmarks. Code supported{" "}
                {percent(q.holds_up ?? 0)} of {q.holds_up_n} testable claims.
              </p>
            </Fold>
            <Fold title="Which checks missed a threshold?">
              {q.checks
                .filter((c) => c.scored && c.status !== "good")
                .map((c) => (
                  <p key={c.id}>
                    <a href={`/method/#rule-${c.id}`}>{checkNames[c.id]}</a> ·{" "}
                    {Object.entries(c.tests)
                      .filter(([, ok]) => !ok)
                      .map(([k]) =>
                        k === "agreement"
                          ? `${percent(c.agreement ?? 0)} agreement across ${c.agreement_n} reviews`
                          : k === "separates"
                            ? `${percent(c.pass_share)} pass`
                            : k === "settled"
                              ? `${percent(c.unshown_share)} unverified`
                              : k === "consistent"
                                ? "weak alignment with other checks"
                                : k === "holds_up"
                                  ? `${percent(c.holds_up ?? 0)} of ${c.holds_up_n} claims held up`
                                  : "too few examples",
                      )
                      .join(", ")}
                  </p>
                ))}
            </Fold>
          </div>
          <NextLink href="/method/#audit-quality">Audit studies and limitations</NextLink>
        </section>
      )}
    </div>
  );
}
