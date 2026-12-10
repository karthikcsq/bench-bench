import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBenchmark, loadLeaderboard } from "@/lib/data";
import { evidenceHref } from "@/lib/format";
import { axisOf, breakdown, explainAxis } from "@/lib/explain";
import type { Benchmark, Finding } from "@/lib/types";
import { band } from "@/lib/bands";
import { PageHeader, SectionLabel } from "@/components/ui";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadLeaderboard().data.benchmarks.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = getBenchmark(slug);
  return { title: b ? `${b.name} · Bench-Bench` : "Bench-Bench" };
}

const n = (x: number | null | undefined) => (x === null || x === undefined ? "–" : Math.round(x * 100));

function Evidence({ e, b }: { e: string; b: Benchmark }) {
  const href = evidenceHref(e, b.repo_url, b.repo_commit);
  const label = e
    .replace(/^repo:/, "")
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/^paper:/, "paper, ");
  const cls = "inline-block max-w-full truncate rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] text-muted";
  return href ? (
    <a href={href} title={e} className={`${cls} hover:text-fg`}>
      {label}
    </a>
  ) : (
    <span title={e} className={cls}>
      {label}
    </span>
  );
}

function Problem({ f, b, area }: { f: Finding; b: Benchmark; area: string }) {
  return (
    <li className="grid gap-x-6 gap-y-1 border-l-2 border-l-weak/70 px-5 py-4 sm:grid-cols-[7rem_1fr] sm:px-6">
      <span className="eyebrow pt-1 text-muted">{area}</span>
      <div>
        <p>{f.note || f.text}</p>
        {f.evidence.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {f.evidence.map((e, i) => (
              <Evidence key={i} e={e} b={b} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

const DOT: Record<Finding["status"], string> = {
  pass: "bg-pass",
  fail: "bg-fail",
  unverifiable: "bg-warn",
  na: "bg-faint",
};
const WORD: Record<Finding["status"], string> = { pass: "Pass", fail: "Fail", unverifiable: "Unclear", na: "N/A" };

export default async function BenchmarkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = getBenchmark(slug);
  if (!b) notFound();
  const { data } = loadLeaderboard();
  const bd = breakdown(b, data);
  const order = new Map(data.axes.map((a, i) => [a.key, i]));
  const fails = b.findings
    .filter((f) => f.status === "fail")
    .sort((x, y) => (order.get(x.axis) ?? 9) - (order.get(y.axis) ?? 9));
  const label = (key: string) => data.axes.find((a) => a.key === key)?.label ?? key;

  const bb = band(b.composite);
  return (
    <>
      <PageHeader
        back={{ href: "/", label: "All ratings" }}
        eyebrow={`${b.kind} benchmark · ${b.access === "open" ? "open data" : b.access === "partial" ? "partly private" : "closed"}`}
        title={b.name}
        right={
          <div className="panel flex items-center gap-5 px-6 py-4">
            <div>
              <div className="eyebrow">Rating</div>
              <div className="num mt-1 font-mono text-[44px] font-semibold leading-none tracking-tight">{n(b.composite)}</div>
            </div>
            {bb && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium`}
                style={{ background: `color-mix(in oklab, var(--${bb}) 12%, white)`, color: `color-mix(in oklab, var(--${bb}) 85%, black)` }}
              >
                {bb === "strong" ? "Strong" : bb === "mixed" ? "Mixed" : "Weak"}
              </span>
            )}
          </div>
        }
      />
      <div className="mx-auto max-w-6xl px-5 pt-10">
      <div className="flex flex-wrap gap-2 text-[13px]">
        {b.paper_url && (
          <a href={b.paper_url} className="rounded-md border border-line bg-white px-3 py-1.5 text-muted shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:text-fg">
            Paper ↗
          </a>
        )}
        {b.repo_url && (
          <a href={b.repo_url} className="rounded-md border border-line bg-white px-3 py-1.5 text-muted shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:text-fg">
            Code ↗
          </a>
        )}
      </div>

      <div className="mt-10">
        <SectionLabel>By axis</SectionLabel>
      </div>
      <section className="panel px-5 py-1 sm:px-7">
        {data.axes.map((ax) => {
          const s = axisOf(b, ax.key)?.score ?? null;
          return (
            <div
              key={ax.key}
              className="grid gap-x-6 gap-y-1 border-b border-line py-4 last:border-0 sm:grid-cols-[9rem_1fr_3rem] sm:items-center"
            >
              <Link href={`/method/#${ax.key}`} className="font-medium hover:text-accent" title={ax.short}>
                {ax.label}
              </Link>
              <div>
                <div className="relative h-2 rounded-full bg-subtle">
                  {[25, 50, 75].map((t) => (
                    <span key={t} className="absolute -top-1 bottom-[-4px] w-px bg-line" style={{ left: `${t}%` }} />
                  ))}
                  {s !== null && (
                    <div
                      className={`meter-${band(s)} relative h-full rounded-full`}
                      style={{ width: `${Math.max(2, s * 100)}%` }}
                    />
                  )}
                </div>
                <p className="mt-1.5 text-[13px] text-muted">{explainAxis(b, ax.key)}</p>
              </div>
              <div className={`num font-mono text-[18px] font-semibold sm:text-right ${s === null ? "text-faint" : ""}`}>{n(s)}</div>
            </div>
          );
        })}
      </section>

      {fails.length > 0 && (
        <section className="mt-12">
          <SectionLabel>Problems found · {fails.length}</SectionLabel>
          <ul className="panel divide-y divide-line overflow-hidden">
            {fails.slice(0, 5).map((f) => (
              <Problem key={f.id} f={f} b={b} area={label(f.axis)} />
            ))}
          </ul>
          {fails.length > 5 && (
            <details className="group mt-3">
              <summary className="cursor-pointer list-none text-[14px] text-muted hover:text-fg">
                <span className="group-open:hidden">Show {fails.length - 5} more</span>
                <span className="hidden group-open:inline">Show fewer</span>
              </summary>
              <ul className="panel mt-3 divide-y divide-line overflow-hidden">
                {fails.slice(5).map((f) => (
                  <Problem key={f.id} f={f} b={b} area={label(f.axis)} />
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <details className="panel group mt-10">
        <summary className="cursor-pointer list-none px-5 py-4 text-[14px] font-medium sm:px-8">
          Everything we checked <span className="text-muted">({b.findings.length})</span>
          <span className="float-right text-muted transition-transform group-open:rotate-90">›</span>
        </summary>
        <div className="border-t border-line px-5 pb-4 sm:px-8">
          {data.axes.map((ax) => {
            const items = b.findings.filter((f) => f.axis === ax.key);
            if (!items.length) return null;
            return (
              <div key={ax.key} className="mt-5">
                <div className="text-[12px] text-muted">{ax.label}</div>
                <ul className="mt-1">
                  {items.map((f) => (
                    <li key={f.id} className="flex gap-3 py-1.5 text-[14px]">
                      <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${DOT[f.status]}`} />
                      <span className="w-16 shrink-0 text-muted">{WORD[f.status]}</span>
                      <span>
                        {f.text}
                        {f.note && f.status !== "pass" && <span className="block text-[13px] text-muted">{f.note}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </details>

      <details className="panel group mt-3">
        <summary className="cursor-pointer list-none px-5 py-4 text-[14px] font-medium sm:px-8">
          How the score adds up
          <span className="float-right text-muted transition-transform group-open:rotate-90">›</span>
        </summary>
        <div className="num border-t border-line px-5 py-4 text-[14px] sm:px-8">
          <table className="w-full">
            <tbody>
              {bd.rows.map((r) => (
                <tr key={r.key}>
                  <td className="py-1">{r.label}</td>
                  <td className="py-1 text-right text-muted">
                    {n(r.used)}
                    {r.imputed && " (typical)"}
                    {r.weight !== 1 && ", counts half"}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-line">
                <td className="pt-2">Average</td>
                <td className="pt-2 text-right">{Math.round(bd.base * 100)}</td>
              </tr>
              {bd.factor < 1 && (
                <tr>
                  <td className="py-1">Grading or tasks below 80, so scaled down</td>
                  <td className="py-1 text-right">× {bd.factor.toFixed(2)}</td>
                </tr>
              )}
              <tr className="font-semibold">
                <td className="pt-1">Score</td>
                <td className="pt-1 text-right">{n(b.composite)}</td>
              </tr>
            </tbody>
          </table>
          {bd.rows.some((r) => r.imputed) && (
            <p className="mt-3 text-[13px] text-muted">
              &ldquo;Typical&rdquo; means we couldn&apos;t measure it yet, so it takes the middle value of the other benchmarks.
            </p>
          )}
        </div>
      </details>
      </div>
    </>
  );
}
