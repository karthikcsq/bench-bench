import type { Metadata } from "next";
import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { checkStats, withShortcut, type CheckStat } from "@/lib/findings";
import type { Benchmark } from "@/lib/types";

export const metadata: Metadata = { title: "Findings · Bench-Bench" };

const pct = (x: number) => `${Math.round(x * 100)}%`;

function Names({ bs }: { bs: Benchmark[] }) {
  return (
    <>
      {bs.map((b, i) => (
        <span key={b.slug}>
          {i > 0 && ", "}
          <Link href={`/b/${b.slug}/`} className="text-fg underline decoration-line-2 underline-offset-2 hover:decoration-fg">
            {b.name}
          </Link>
        </span>
      ))}
    </>
  );
}

function Bar({ s }: { s: CheckStat }) {
  const w = (k: number) => `${(k / Math.max(1, s.n)) * 100}%`;
  return (
    <div className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-line" aria-hidden>
      {s.pass.length > 0 && <span className="h-full bg-pass" style={{ width: w(s.pass.length) }} />}
      {s.fail.length > 0 && <span className="h-full bg-fail" style={{ width: w(s.fail.length) }} />}
      {s.unshown.length > 0 && <span className="h-full bg-warn/70" style={{ width: w(s.unshown.length) }} />}
    </div>
  );
}

function CheckRow({ s }: { s: CheckStat }) {
  return (
    <details className="group border-t border-line first:border-t-0">
      <summary className="grid cursor-pointer list-none grid-cols-[3.25rem_1fr_3rem] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[3.25rem_1fr_9rem_3rem]">
        <span className="font-mono text-[12px] text-faint">{s.id}</span>
        <span className="text-[14px] leading-snug text-fg">{s.text}</span>
        <span className="col-span-2 col-start-2 sm:col-span-1 sm:col-start-3 sm:row-start-1">
          <Bar s={s} />
        </span>
        <span className="num col-start-3 row-start-1 text-right sm:col-start-4">
          <span className="block text-[15px] font-semibold">{pct(s.share)}</span>
          <span className="block text-[11px] text-faint">of {s.n}</span>
        </span>
      </summary>
      <div className="space-y-1.5 pb-4 pl-[4.25rem] text-[13px] text-fg-2">
        <p className="text-muted">
          Applies to {s.n} benchmark{s.n === 1 ? "" : "s"}
          {s.na > 0 && `; doesn't apply to ${s.na}`}.
        </p>
        {s.pass.length > 0 && (
          <p>
            <span className="text-pass">Pass ({s.pass.length}):</span> <Names bs={s.pass} />
          </p>
        )}
        {s.fail.length > 0 && (
          <p>
            <span className="text-fail">Fail ({s.fail.length}):</span> <Names bs={s.fail} />
          </p>
        )}
        {s.unshown.length > 0 && (
          <p>
            <span className="text-warn">Not shown ({s.unshown.length}):</span> <Names bs={s.unshown} />
          </p>
        )}
      </div>
    </details>
  );
}

export default function FindingsPage() {
  const { data } = loadLeaderboard();
  const stats = checkStats(data).filter((s) => s.n > 0);
  const byId = Object.fromEntries(stats.map((s) => [s.id, s]));
  const total = data.benchmarks.length;
  const shortcut = withShortcut(data);
  const q = data.checklist_quality;
  const headline = [
    { value: shortcut.length / total, label: "have a shown shortcut: a way to score without solving the task" },
    { value: byId["R.10"]?.share ?? 0, label: "report error bars or confidence intervals" },
    { value: byId["O.x.6"]?.share ?? 0, label: "measured how often their grader is wrong" },
    { value: byId["K.4"]?.share ?? 0, label: "measured training-data contamination in any model" },
  ];

  return (
    <>
      <section className="pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">Findings</h1>
        <p className="mt-4 max-w-xl text-[16px] text-fg-2">
          What the audits of {total} AI benchmarks found, check by check.
        </p>
      </section>

      <section className="card grid grid-cols-2 divide-line px-2 py-5 md:grid-cols-4 md:divide-x">
        {headline.map((h) => (
          <div key={h.label} className="px-5 py-2">
            <div className="num font-serif text-[40px] leading-none">{pct(h.value)}</div>
            <div className="mt-2 text-[13px] leading-snug text-fg-2">{h.label}</div>
          </div>
        ))}
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-fg-2">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-pass" />Pass</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-fail" />Fail</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-warn/70" />Not shown</span>
        <span className="text-muted">Share of benchmarks each check applies to. Least met first. Click a check to see the benchmarks.</span>
      </div>

      {data.axes
        .filter((ax) => stats.some((s) => s.axis === ax.key))
        .map((ax) => {
          const rows = stats.filter((s) => s.axis === ax.key).sort((a, b) => a.share - b.share || b.n - a.n);
          return (
            <section key={ax.key} className="card mt-5 px-6 py-6 sm:px-8">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-serif text-[24px]">{ax.label}</h2>
                <Link href={`/method/#${ax.key}`} className="text-[13px] text-muted underline underline-offset-4 hover:text-fg">
                  {ax.short}
                </Link>
              </div>
              <div className="mt-3">
                {rows.map((s) => (
                  <CheckRow key={s.id} s={s} />
                ))}
              </div>
            </section>
          );
        })}

      {q && q.score !== null && (
        <section id="checklist-quality" className="card mt-5 scroll-mt-8 px-6 py-6 sm:px-8">
          <h2 className="font-serif text-[24px]">Checking the checklist</h2>
          <div className="mt-4 grid grid-cols-2 gap-y-4 sm:grid-cols-4">
            {[
              [pct(q.score), `of ${q.judged} scored checks meet every test below`],
              [q.agreement !== null ? pct(q.agreement) : "–", `agreement between two independent auditors on ${q.agreement_benchmarks} benchmarks`],
              [String(q.too_few), "checks apply to too few benchmarks to judge yet"],
              [String(q.tracked), "checks shown above but not scored, since almost every benchmark passes or fails them"],
            ].map(([v, l]) => (
              <div key={l} className="pr-4">
                <div className="num font-serif text-[32px] leading-none">{v}</div>
                <div className="mt-2 text-[13px] leading-snug text-fg-2">{l}</div>
              </div>
            ))}
          </div>
          <p className="mt-5 max-w-2xl text-[14px] text-fg-2">
            A check meets the tests when it applies to at least ten benchmarks, between 5% and 95% of them pass it, at most
            20% are Not shown, it does not run against the other checks in its rubric part, and a second auditor working
            blind gives the same verdict at least 80% of the time. The second auditor was Codex (GPT-6.2) on{" "}
            {q.agreement_benchmarks} benchmarks; a third reviewer settled each disagreement, and checks whose wording caused
            disagreement were rewritten and audited again by both.
          </p>
          {q.checks.some((c) => c.scored && c.status === "weak") && (
            <div className="mt-4 text-[13px] text-fg-2">
              <p className="font-medium text-fg">Checks that miss a test</p>
              <ul className="mt-1 space-y-1">
                {q.checks
                  .filter((c) => c.scored && c.status === "weak")
                  .map((c) => (
                    <li key={c.id}>
                      <span className="font-mono text-[12px] text-faint">{c.id}</span>{" "}
                      {Object.entries(c.tests)
                        .filter(([, ok]) => !ok)
                        .map(([k]) =>
                          k === "agreement"
                            ? `auditors agree ${pct(c.agreement ?? 0)} of ${c.agreement_n}`
                            : k === "separates"
                              ? `${pct(c.pass_share)} pass`
                              : k === "settled"
                                ? `${pct(c.unshown_share)} Not shown`
                                : k === "consistent"
                                  ? "runs against its rubric part"
                                  : "applies to few",
                        )
                        .join(", ")}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <p className="mt-6 max-w-2xl text-[13px] text-muted">
        Not shown means no public evidence settled the check either way; it scores the same as a fail. Headroom, Reliable
        and Novelty come from model results rather than checks, so they are not listed here.{" "}
        <Link href="/method/" className="underline underline-offset-4">Method</Link>
      </p>
    </>
  );
}
