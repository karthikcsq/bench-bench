import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBenchmark, loadLeaderboard } from "@/lib/data";
import { evidenceHref } from "@/lib/format";
import { axisOf, breakdown, explainAxis } from "@/lib/explain";
import type { Benchmark, Finding } from "@/lib/types";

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

/** Short label for a citation: the file name and lines, a paper section, or a domain. */
function citeLabel(e: string) {
  if (e.startsWith("repo:")) return e.slice(5).split("/").pop() ?? e;
  if (e.startsWith("paper:")) return e.slice(6).trim().replace(/^Section/, "§");
  try {
    return new URL(e).hostname.replace(/^www\./, "");
  } catch {
    return e;
  }
}

function Cite({ e, b }: { e: string; b: Benchmark }) {
  const href = evidenceHref(e, b.repo_url, b.repo_commit);
  const cls = "font-mono text-[12px] text-faint";
  return href ? (
    <a href={href} title={e} className={`${cls} underline decoration-line-strong underline-offset-2 hover:text-fg`}>
      {citeLabel(e)}
    </a>
  ) : (
    <span title={e} className={cls}>
      {citeLabel(e)}
    </span>
  );
}

const STATUS: Record<Finding["status"], { word: string; cls: string }> = {
  fail: { word: "Fail", cls: "text-fail" },
  unverifiable: { word: "Unclear", cls: "text-warn" },
  pass: { word: "Pass", cls: "text-pass" },
  na: { word: "N/A", cls: "text-faint" },
};

function Disclosure({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] hover:text-muted">
        {title}
        <span className="text-faint transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

export default async function BenchmarkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = getBenchmark(slug);
  if (!b) notFound();
  const { data } = loadLeaderboard();
  const bd = breakdown(b, data);
  const order = new Map(data.axes.map((a, i) => [a.key, i]));
  const label = (k: string) => data.axes.find((a) => a.key === k)?.label ?? k;
  const fails = b.findings
    .filter((f) => f.status === "fail")
    .sort((x, y) => (order.get(x.axis) ?? 9) - (order.get(y.axis) ?? 9));
  const ranked = data.benchmarks.filter((x) => x.composite !== null).sort((x, y) => (y.composite ?? 0) - (x.composite ?? 0));
  const rank = ranked.findIndex((x) => x.slug === b.slug) + 1;

  return (
    <>
      <section className="pb-12 pt-14 sm:pt-20">
        <Link href="/" className="text-[14px] text-muted hover:text-fg">
          ← Ratings
        </Link>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-8">
          <div>
            <h1 className="text-[32px] font-medium leading-[1.15] tracking-[-0.025em] sm:text-[40px]">{b.name}</h1>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-muted">
              <span className="capitalize">{b.kind}</span>
              <span>{b.access === "open" ? "Open data" : b.access === "partial" ? "Partly private" : "Closed"}</span>
              {b.paper_url && (
                <a href={b.paper_url} className="hover:text-fg">
                  Paper ↗
                </a>
              )}
              {b.repo_url && (
                <a href={b.repo_url} className="hover:text-fg">
                  Code ↗
                </a>
              )}
            </p>
          </div>
          <div className="text-right">
            <div className="num text-[56px] font-medium leading-none tracking-[-0.04em]">{n(b.composite)}</div>
            <div className="mt-2 text-[13px] text-muted">
              Rank {rank} of {ranked.length}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line-strong">
        {data.axes.map((ax) => {
          const s = axisOf(b, ax.key)?.score ?? null;
          return (
            <div
              key={ax.key}
              className="grid items-start gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[10rem_1fr_2.5rem]"
            >
              <Link href={`/method/#${ax.key}`} title={ax.short} className="text-[14px] font-medium hover:text-muted">
                {ax.label}
              </Link>
              <div>
                <div className="relative mt-[8px] h-2 overflow-hidden rounded-[2px] bg-track">
                  {s !== null && (
                    <div className="absolute inset-y-0 left-0 rounded-[2px] bg-ink" style={{ width: `${Math.max(0.5, s * 100)}%` }} />
                  )}
                </div>
                <p className="mt-2 text-[13px] text-muted">{explainAxis(b, ax.key)}</p>
              </div>
              <div className={`num text-[15px] sm:text-right ${s === null ? "text-faint" : "font-medium"}`}>{n(s)}</div>
            </div>
          );
        })}
      </section>

      {fails.length > 0 && (
        <section className="mt-20">
          <h2 className="text-[18px] font-medium tracking-[-0.01em]">
            Problems <span className="text-faint">{fails.length}</span>
          </h2>
          <ol className="mt-6 border-t border-line-strong">
            {fails.map((f) => (
              <li key={f.id} className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[10rem_1fr]">
                <span className="text-[13px] text-muted">{label(f.axis)}</span>
                <div>
                  <p className="text-[15px]">{f.note || f.text}</p>
                  {f.evidence.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                      {f.evidence.map((e, i) => (
                        <Cite key={i} e={e} b={b} />
                      ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mt-20 border-t border-line-strong">
        <Disclosure title={<span>All {b.findings.length} checks</span>}>
          {data.axes.map((ax) => {
            const items = b.findings.filter((f) => f.axis === ax.key);
            if (!items.length) return null;
            return (
              <div key={ax.key} className="mt-4 first:mt-0">
                <div className="mb-1 text-[13px] text-muted">{ax.label}</div>
                {items.map((f) => (
                  <div key={f.id} className="grid grid-cols-[4.5rem_1fr] gap-3 py-1 text-[14px]">
                    <span className={`text-[13px] ${STATUS[f.status].cls}`}>{STATUS[f.status].word}</span>
                    <span>{f.text}</span>
                  </div>
                ))}
              </div>
            );
          })}
        </Disclosure>
        <Disclosure title="How the rating is calculated">
          <table className="num w-full max-w-md text-[14px]">
            <tbody>
              {bd.rows.map((r) => (
                <tr key={r.key}>
                  <td className="py-1 text-muted">
                    {r.label}
                    {r.weight !== 1 && " (half weight)"}
                  </td>
                  <td className="py-1 text-right">
                    {n(r.used)}
                    {r.imputed && <span className="text-faint"> typical</span>}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-line">
                <td className="pt-2 text-muted">Weighted average</td>
                <td className="pt-2 text-right">{Math.round(bd.base * 100)}</td>
              </tr>
              {bd.factor < 1 && (
                <tr>
                  <td className="py-1 text-muted">Grading or tasks below 80</td>
                  <td className="py-1 text-right">× {bd.factor.toFixed(2)}</td>
                </tr>
              )}
              <tr>
                <td className="pt-1 font-medium">Rating</td>
                <td className="pt-1 text-right font-medium">{n(b.composite)}</td>
              </tr>
            </tbody>
          </table>
          {bd.rows.some((r) => r.imputed) && (
            <p className="mt-4 max-w-md text-[13px] text-muted">
              Typical: not measurable yet, so it uses the median of the other benchmarks.
            </p>
          )}
        </Disclosure>
      </section>
    </>
  );
}
