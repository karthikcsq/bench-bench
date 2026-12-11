import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBenchmark, loadLeaderboard } from "@/lib/data";
import { evidenceHref } from "@/lib/format";
import { axisOf, breakdown, explainAxis } from "@/lib/explain";
import type { Benchmark, Finding, Improvement } from "@/lib/types";
import { categoryOf, groupColor } from "@/lib/categories";
import { CatIcon } from "@/components/cat-icon";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadLeaderboard().data.benchmarks.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = getBenchmark(slug);
  return { title: b ? `${b.name} · Bench-Bench` : "Bench-Bench" };
}

/** Plain text with any URLs turned into links. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s),;]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} className="break-all underline decoration-line-2 underline-offset-2 hover:text-fg">
            {p.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function sourceLabel(url: string) {
  if (/arxiv\.org/.test(url)) return "the paper's abstract";
  if (/github\.com/.test(url)) return "the official repository";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "the original source";
  }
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
  const cls = "font-mono text-[12px] text-muted";
  return href ? (
    <a href={href} title={e} className={`${cls} underline decoration-line-2 underline-offset-2 hover:text-fg`}>
      {citeLabel(e)}
    </a>
  ) : (
    <span title={e} className={cls}>
      {citeLabel(e)}
    </span>
  );
}

const METHOD_WORDS: Record<string, string> = {
  agentic: "agentic benchmarks",
  whole_string: "exact string matching",
  substring: "substring matching",
  multiple_choice: "multiple choice",
  answer_match: "answer matching",
  llm_judge: "an LLM judge",
  unit_test: "unit tests",
  fuzz: "fuzz testing",
  e2e: "end-to-end tests",
  state_match: "environment state checks",
  quality_measure: "a quality metric",
};

function appliesTo(tags: string[]) {
  const words = tags.map((t) => METHOD_WORDS[t] ?? t);
  if (tags.includes("agentic") && tags.length === 1) return "Only for agentic benchmarks.";
  const list = words.length > 1 ? `${words.slice(0, -1).join(", ")} or ${words[words.length - 1]}` : words[0];
  return `Only for benchmarks graded by ${list}.`;
}

const ORDER: Record<Finding["status"], number> = { fail: 0, unverifiable: 1, pass: 2, na: 3 };

const STATUS: Record<Finding["status"], { word: string; cls: string; title?: string }> = {
  fail: { word: "Fail", cls: "text-fail" },
  unverifiable: { word: "Not shown", cls: "text-warn", title: "No public evidence either way. Scores as a fail." },
  pass: { word: "Pass", cls: "text-pass" },
  na: { word: "N/A", cls: "text-faint" },
};

function Disclosure({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="card card-lift group">
      <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 font-serif text-[20px] hover:text-fg-2">
        {title}
        <span className="text-faint transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="border-t border-line px-6 py-5">{children}</div>
    </details>
  );
}


const IMPROVE_STATUS: Record<Improvement["status"], { word: string; cls: string }> = {
  fail: { word: "Fail", cls: "text-fail" },
  unverifiable: { word: "Not shown", cls: "text-warn" },
  documented_only: { word: "Half credit", cls: "text-muted" },
};

const BACK_CLAIM =
  "Back this claim with code or data. If the material has to stay private, publish a hash of it to reveal later, have an outside party check it and say so, release a random sample, or publish statistics only the real data could produce.";

function ImprovementRow({ x, label }: { x: Improvement; label: (k: string) => string }) {
  const pts = x.gain !== null ? Math.round(x.gain * 1000) / 10 : null;
  return (
    <li className="grid gap-x-6 gap-y-1 border-t border-line py-4 sm:grid-cols-[10rem_1fr_4rem]">
      <span className="self-start pt-0.5 text-[13px] text-fg-2">
        <span className={`font-medium ${IMPROVE_STATUS[x.status].cls}`}>{IMPROVE_STATUS[x.status].word}</span>
        <span className="text-muted"> · {label(x.axis)}</span>
      </span>
      <div>
        <p className="text-[15px] text-fg">{x.status === "documented_only" ? BACK_CLAIM : x.fix}</p>
        {x.note && x.status === "unverifiable" && <p className="mt-1 text-[13px] text-muted">{x.note}</p>}
        {x.shortcut && x.status !== "documented_only" && (
          <p className="mt-1 text-[13px] text-muted">Shortcut check: passing it also lifts the shortcut penalty.</p>
        )}
      </div>
      <span className="num self-start text-[14px] sm:text-right" title="Rating points gained if this check alone passed">
        {pts === null ? <span className="text-faint">Not scored</span> : pts >= 0.1 ? `+${pts}` : <span className="text-faint">+0</span>}
      </span>
    </li>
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
      <section className="pb-8 pt-8 sm:pt-10">
        <Link href="/" className="text-[14px] text-muted hover:text-fg">
          ← All ratings
        </Link>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-4">
              <CatIcon group={b.group} size={40} />
              <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">{b.name}</h1>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px]">
              <Link
                href={`/coverage/${b.category}/`}
                className="rounded-full px-3 py-1 font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.15),0_4px_10px_-4px_rgba(0,0,0,0.25)] hover:brightness-110"
                style={{ background: groupColor(b.group) }}
              >
                {categoryOf(data, b.category)?.label}
              </Link>
              <span className="px-1.5 capitalize text-fg-2">{b.kind}</span>
              <span className="px-1.5 text-fg-2">
                {b.access === "open" ? "Open data" : b.access === "partial" ? "Private test set" : "Closed"}
              </span>
              {b.paper_url && (
                <a href={b.paper_url} className="chip rounded-full px-3 py-1 text-fg-2 hover:border-fg">
                  Paper ↗
                </a>
              )}
              {b.repo_url && (
                <a href={b.repo_url} className="chip rounded-full px-3 py-1 text-fg-2 hover:border-fg">
                  Code ↗
                </a>
              )}
            </div>
            {b.description && (
              <figure className="mt-5 max-w-2xl">
                {b.description_source && b.description_source.startsWith("http") ? (
                  <blockquote className="border-l-2 border-line-2 pl-4 text-[16px] leading-relaxed text-fg-2">
                    &ldquo;{b.description}&rdquo;
                  </blockquote>
                ) : (
                  <p className="text-[16px] leading-relaxed text-fg-2">{b.description}</p>
                )}
                {b.description_source && b.description_source.startsWith("http") && (
                  <figcaption className="mt-2 pl-4 text-[12px] text-muted">
                    From{" "}
                    <a href={b.description_source} className="underline decoration-line-2 underline-offset-2 hover:text-fg">
                      {sourceLabel(b.description_source)}
                    </a>
                  </figcaption>
                )}
              </figure>
            )}
          </div>
          <div className="card flex items-center gap-6 px-6 py-4">
            <div>
              <div className="text-[13px] text-muted">Rating</div>
              <div className="num font-serif text-[56px] leading-none">{n(b.composite)}</div>
              {b.composite_ci && (
                <div className="num mt-1 text-[12px] text-muted" title="95% range from resampling the audited checks">
                  {n(b.composite_ci[0])}–{n(b.composite_ci[1])}
                </div>
              )}
            </div>
            <div className="border-l border-line pl-6 text-[13px] text-muted">
              Rank
              <div className="num text-[22px] font-semibold text-fg">
                {rank}
                <span className="text-[14px] font-normal text-muted"> / {ranked.length}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card px-6 py-6 sm:px-8">
        <h2 className="font-serif text-[24px]">Rubric</h2>
        <div className="mt-4">
          {data.axes.map((ax) => {
            const s = axisOf(b, ax.key)?.score ?? null;
            // Every checklist item for this axis: the ones audited for this benchmark, then the
            // ones that only apply to other kinds of benchmark.
            const audited = b.findings
              .filter((f) => f.axis === ax.key)
              .sort((x, y) => ORDER[x.status] - ORDER[y.status]);
            const seen = new Set(audited.map((f) => f.id));
            const skipped = (data.checklist ?? []).filter((i) => i.axis === ax.key && !seen.has(i.id));
            const total = audited.length + skipped.length;
            return (
              <details key={ax.key} id={ax.key} className="group border-t border-line">
                <summary className="grid cursor-pointer list-none items-center gap-x-6 gap-y-1 rounded-lg py-4 transition-colors hover:bg-[#fafafb] sm:grid-cols-[10rem_1fr_3rem_1rem]">
                  <span className="text-[15px] font-semibold" title={ax.short}>
                    {ax.label}
                  </span>
                  <div>
                    <div className="relative h-3 rounded-full bg-[#ececef] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]">
                      {s !== null && (
                        <div
                          className={`bar-depth absolute inset-y-0 left-0 rounded-full ${b.access !== "open" ? "checker" : ""}`}
                          style={{ width: `${Math.max(1, s * 100)}%`, backgroundColor: groupColor(b.group) }}
                        />
                      )}
                    </div>
                  </div>
                  <div className={`num text-[20px] font-semibold sm:text-right ${s === null ? "text-faint" : ""}`}>{n(s)}</div>
                  <span className="hidden text-[14px] text-faint transition-transform group-open:rotate-90 sm:block">›</span>
                </summary>
                <div className="pb-5 sm:pl-[calc(10rem+1.5rem)]">
                  {total ? (
                    <>
                    <ul className="space-y-3">
                      {audited.map((f) => (
                        <li key={f.id} className="grid grid-cols-[6.25rem_1fr] gap-3 text-[14px]">
                          <span title={STATUS[f.status].title} className={`text-[13px] font-medium ${STATUS[f.status].cls}`}>
                            {STATUS[f.status].word}
                          </span>
                          <div>
                            <p className="text-fg">{f.text}</p>
                            {f.note && f.status !== "pass" && <p className="mt-0.5 text-[13px] text-muted">{f.note}</p>}
                            {f.documented_only && (
                              <p className="mt-0.5 text-[13px] text-muted">
                                Half credit: only the benchmark&apos;s own documents show this, not its code or data.
                              </p>
                            )}
                            {f.evidence.length > 0 && f.status !== "na" && (
                              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                                {f.evidence.map((e, i) => (
                                  <Cite key={i} e={e} b={b} />
                                ))}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                      {skipped.map((i) => (
                        <li key={i.id} className="grid grid-cols-[6.25rem_1fr] gap-3 text-[14px]">
                          <span className="text-[13px] text-faint">Doesn&apos;t apply</span>
                          <div>
                            <p className="text-muted">{i.text}</p>
                            <p className="mt-0.5 text-[13px] text-faint">{appliesTo(i.applies_to)}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <Link href={`/method/#${ax.key}`} className="mt-4 inline-block text-[13px] text-muted underline underline-offset-4 hover:text-fg">
                      How {ax.label} is scored
                    </Link>
                    </>
                  ) : (
                    <p className="text-[14px] text-muted">
                      {explainAxis(b, ax.key)}{" "}
                      <Link href={`/method/#${ax.key}`} className="text-fg underline underline-offset-4">
                        How
                      </Link>
                    </p>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </section>

      {b.probes.length > 0 && b.probe_meta && (
        <section className="card mt-6 px-6 py-6 sm:px-8">
          <h2 className="font-serif text-[24px]">Probes</h2>
          <table className="num mt-4 w-full max-w-2xl text-[14px]">
            <tbody>
              {[...b.probes]
                .sort((x, y) => y.mean - x.mean)
                .map((o) => {
                  const edge = o.mean - (b.probe_meta?.random_baseline ?? 0);
                  const skew = !o.exploit && edge > 2 * o.stderr && edge > 0.01;
                  return (
                    <tr key={o.probe} className="border-t border-line first:border-t-0">
                      <td className="py-2 pr-4 text-fg-2">{o.description}</td>
                      <td className="whitespace-nowrap py-2 pr-4 text-right">{(o.mean * 100).toFixed(1)}%</td>
                      <td className="w-20 py-2 text-right text-[12px]">
                        {o.exploit ? (
                          <span className="font-medium text-fail">Exploit</span>
                        ) : skew ? (
                          <span className="text-warn">Skew</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
          <p className="mt-4 max-w-2xl text-[13px] text-muted">
            Each probe is an answer that makes no attempt at the task, run through this benchmark&apos;s own answer
            checker. Chance is {Math.round(b.probe_meta.random_baseline * 1000) / 10}% here. Exploit means at least 5
            points above chance, which lowers Grading and the Rating. Skew means above chance by more than the error bar
            but by less than 5 points, usually from an uneven answer key, and is not scored.
          </p>
        </section>
      )}

      {fails.length > 0 && (
        <section className="card mt-6 px-6 py-6 sm:px-8">
          <h2 className="font-serif text-[24px]">
            Problems found <span className="text-muted">{fails.length}</span>
          </h2>
          <ol className="mt-4">
            {fails.map((f) => (
              <li key={f.id} className="grid gap-x-6 gap-y-1 border-t border-line py-4 sm:grid-cols-[10rem_1fr]">
                <span className="flex items-center gap-2 self-start pt-0.5 text-[13px] font-medium text-fg-2">
                  <span className="h-2 w-2 rounded-full bg-fail" />
                  {label(f.axis)}
                </span>
                <div>
                  <p className="text-[15px] text-fg">{f.note || f.text}</p>
                  {f.evidence.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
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

      {b.improvements && b.improvements.length > 0 && (
        <section className="card mt-6 px-6 py-6 sm:px-8">
          <h2 className="font-serif text-[24px]">
            Suggested improvements <span className="text-muted">{b.improvements.length}</span>
          </h2>
          <p className="mt-2 max-w-2xl text-[14px] text-muted">
            Every check this benchmark fails, doesn&apos;t show, or passes only on its own word, with the change that
            would pass it. The number is how many Rating points the benchmark would gain if that check alone passed,
            with other benchmarks held fixed.
          </p>
          <ol className="mt-4">
            {b.improvements.slice(0, 8).map((x) => (
              <ImprovementRow key={x.id} x={x} label={label} />
            ))}
          </ol>
          {b.improvements.length > 8 && (
            <details className="group">
              <summary className="cursor-pointer list-none border-t border-line pt-4 text-[14px] text-muted hover:text-fg">
                <span className="group-open:hidden">Show {b.improvements.length - 8} more</span>
                <span className="hidden group-open:inline">Show fewer</span>
              </summary>
              <ol className="mt-2">
                {b.improvements.slice(8).map((x) => (
                  <ImprovementRow key={x.id} x={x} label={label} />
                ))}
              </ol>
            </details>
          )}
        </section>
      )}

      {b.decisions && b.decisions.length > 0 && (
        <section className="card mt-6 px-6 py-6 sm:px-8">
          <h2 className="font-serif text-[24px]">Decisions</h2>
          <dl className="mt-4 divide-y divide-line border-t border-line">
            {b.decisions.map((d, i) => (
              <div key={i} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[10rem_1fr]">
                <dt className="text-[13px] font-medium text-fg-2">{d.topic}</dt>
                <dd className="text-[14px] leading-relaxed text-fg-2">
                  <Linkified text={d.text} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="mt-6 space-y-3">
        <Disclosure title="Rating breakdown">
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
              <tr className="border-t border-line-2">
                <td className="pt-2 text-muted">Weighted average</td>
                <td className="pt-2 text-right">{Math.round(bd.base * 100)}</td>
              </tr>
              {bd.factor < 1 && (
                <tr>
                  <td className="py-1 text-muted">Shortcut penalty ({Math.round((b.gate ?? 0) * 100)}% of shortcut checks pass)</td>
                  <td className="py-1 text-right">× {bd.factor.toFixed(2)}</td>
                </tr>
              )}
              <tr>
                <td className="pt-1 font-medium">Rating</td>
                <td className="pt-1 text-right font-medium">{n(b.composite)}</td>
              </tr>
            </tbody>
          </table>
          {bd.factor < 1 && (
            <p className="mt-4 max-w-md text-[13px] text-muted">
              Shortcut checks look for credit given without solving the task. Failed here:{" "}
              {(axisOf(b, "outcome_validity")?.detail?.shortcuts?.failed ?? []).join(", ")}. When fewer than 80% pass,
              the Rating is scaled down, to half when none pass.
            </p>
          )}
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
