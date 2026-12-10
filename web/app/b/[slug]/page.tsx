import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBenchmark, loadLeaderboard } from "@/lib/data";
import { evidenceHref, fmt, date } from "@/lib/format";
import { AXIS_DOCS, axisAnchor, axisOf, breakdown, explainAxis, itemAnchor, median } from "@/lib/explain";
import type { Axis, Benchmark, Finding, Leaderboard, Probe } from "@/lib/types";
import { AccessBadge, VerifLegend, VerifMark } from "@/components/badges";
import { ColumnChart } from "@/components/column-chart";
import { Band, Card, Chip, InfoLink, InsightCard, Section, WithSectionNav } from "@/components/page-ui";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadLeaderboard().data.benchmarks.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = getBenchmark(slug);
  return { title: b ? `${b.name} · Bench-Bench` : "Bench-Bench" };
}

const METHOD_LABEL: Record<string, string> = {
  whole_string: "exact string match",
  substring: "substring match",
  multiple_choice: "multiple choice",
  answer_match: "answer match",
  llm_judge: "LLM judge",
  unit_test: "unit tests",
  fuzz: "fuzz testing",
  e2e: "end-to-end tests",
  state_match: "environment state checks",
  quality_measure: "quality metric",
};

function AxisProfile({ b, data }: { b: Benchmark; data: Leaderboard }) {
  return (
    <div className="divide-y divide-line">
      {data.axes.map((ax) => {
        const a = axisOf(b, ax.key);
        const score = a?.score ?? null;
        const med = median(data.benchmarks.map((x) => axisOf(x, ax.key)?.score).filter((v): v is number => v !== null && v !== undefined));
        return (
          <div key={ax.key} id={`a-${ax.key}`} className="grid scroll-mt-24 gap-x-6 gap-y-2 py-4 md:grid-cols-[13rem_1fr]">
            <div>
              <div className="flex items-center gap-2">
                {a && <VerifMark v={a.verifiability} className="text-muted" />}
                <Link href={axisAnchor(ax.key)} className="font-medium hover:underline">
                  {ax.label}
                </Link>
                {ax.gate && <span className="text-accent">*</span>}
                <InfoLink href={axisAnchor(ax.key)} />
              </div>
              <div className="mt-0.5 pl-[15px] text-[12px] text-muted">{AXIS_DOCS[ax.key]?.question}</div>
            </div>
            <div>
              <div className="flex items-center gap-3">
                <div className="relative h-3 flex-1 rounded-full bg-band">
                  {score !== null ? (
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(1.5, score * 100)}%`, background: "var(--accent)" }}
                    />
                  ) : (
                    <div className="h-full rounded-full border border-dashed border-faint" />
                  )}
                  {med !== null && (
                    <div
                      className="absolute -bottom-1 -top-1 w-0.5 rounded bg-fg"
                      style={{ left: `calc(${med * 100}% - 1px)` }}
                      title={`Median of all benchmarks: ${fmt(med)}`}
                    />
                  )}
                </div>
                <span className={`num w-10 text-right text-[18px] font-semibold ${score === null ? "text-faint" : ""}`}>
                  {fmt(score)}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] text-muted">{explainAxis(b, ax.key)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Breakdown({ b, data }: { b: Benchmark; data: Leaderboard }) {
  const bd = breakdown(b, data);
  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="num w-full min-w-[560px] text-[13px]">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Axis</th>
              <th className="px-3 py-2 text-right font-medium">Weight</th>
              <th className="px-3 py-2 text-right font-medium">Score</th>
              <th className="px-3 py-2 text-right font-medium">Used</th>
              <th className="px-3 py-2 text-right font-medium">Contribution</th>
            </tr>
          </thead>
          <tbody>
            {bd.rows.map((r) => (
              <tr key={r.key} className="border-b border-line">
                <td className="px-3 py-1.5">
                  <Link href={axisAnchor(r.key)} className="hover:underline">
                    {r.label}
                  </Link>
                </td>
                <td className="px-3 py-1.5 text-right">{r.weight}</td>
                <td className="px-3 py-1.5 text-right">{fmt(r.score)}</td>
                <td className="px-3 py-1.5 text-right">
                  {fmt(r.used)}
                  {r.imputed && <span className="ml-1 text-[11px] text-faint">median</span>}
                </td>
                <td className="px-3 py-1.5 text-right">{(r.contribution * 100).toFixed(1)}</td>
              </tr>
            ))}
            <tr className="border-b border-line font-medium">
              <td className="px-3 py-1.5" colSpan={4}>
                Weighted mean
              </td>
              <td className="px-3 py-1.5 text-right">{(bd.base * 100).toFixed(1)}</td>
            </tr>
            <tr className="border-b border-line">
              <td className="px-3 py-1.5" colSpan={4}>
                Validity factor (gate {fmt(b.gate)}){" "}
                <Link href="/method/#composite" className="text-muted underline underline-offset-2">
                  why
                </Link>
              </td>
              <td className="px-3 py-1.5 text-right">× {bd.factor.toFixed(3)}</td>
            </tr>
            <tr className="font-semibold">
              <td className="px-3 py-2" colSpan={4}>
                Bench-Bench Score
              </td>
              <td className="px-3 py-2 text-right">{fmt(b.composite, 1)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Probes({ probes, meta }: { probes: Probe[]; meta: Benchmark["probe_meta"] }) {
  const max = Math.max(meta?.score_ceiling ?? 1, ...probes.map((p) => p.mean + p.stderr), 0.01);
  const pos = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="num w-full min-w-[560px] text-[13px]">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Probe</th>
            <th className="px-3 py-2 text-right font-medium">n</th>
            <th className="px-3 py-2 text-right font-medium">Score</th>
            <th className="w-[40%] px-3 py-2 text-left font-medium" />
          </tr>
        </thead>
        <tbody>
          {probes.map((p) => (
            <tr key={p.probe} className="border-b border-line last:border-b-0">
              <td className="px-3 py-2 align-top">
                <code className="font-mono text-[12px]">{p.probe}</code>
                {p.exploit && <span className="ml-2 rounded border border-fail/40 px-1 text-[10px] text-fail">exploit</span>}
                <div className="text-[12px] text-muted">{p.description}</div>
              </td>
              <td className="px-3 py-2 text-right align-top text-muted">{p.n}</td>
              <td className={`px-3 py-2 text-right align-top font-semibold ${p.exploit ? "text-fail" : ""}`}>{fmt(p.mean, 1)}</td>
              <td className="px-3 py-2 align-middle">
                <div className="relative h-2 rounded-full bg-band">
                  <div className={`absolute inset-y-0 left-0 rounded-full ${p.exploit ? "bg-fail" : "bg-faint"}`} style={{ width: pos(p.mean) }} />
                  {meta && <div className="absolute -bottom-1 -top-1 w-px bg-muted" style={{ left: pos(meta.random_baseline) }} />}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const STATUS_STYLE: Record<Finding["status"], string> = {
  pass: "text-pass border-pass/40 bg-pass/5",
  fail: "text-fail border-fail/40 bg-fail/5",
  na: "text-muted border-line",
  unverifiable: "text-warn border-warn/40 bg-warn/5",
};

const STATUS_ORDER: Record<Finding["status"], number> = { fail: 0, unverifiable: 1, pass: 2, na: 3 };

function Findings({ axes, b }: { axes: Axis[]; b: Benchmark }) {
  return (
    <div className="space-y-4">
      {axes
        .map((ax) => ({ ax, items: b.findings.filter((f) => f.axis === ax.key).sort((x, y) => STATUS_ORDER[x.status] - STATUS_ORDER[y.status]) }))
        .filter((g) => g.items.length)
        .map(({ ax, items }) => {
          const counts = (s: Finding["status"]) => items.filter((f) => f.status === s).length;
          return (
            <Card key={ax.key} id={`findings-${ax.key}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-serif text-[20px]">
                  {ax.label}
                  <InfoLink href={axisAnchor(ax.key)} />
                </h3>
                <span className="num text-[12px] text-muted">
                  {counts("pass")} pass · {counts("fail")} fail · {counts("unverifiable")} unverifiable · {counts("na")} n/a
                </span>
              </div>
              <ul className="mt-3 divide-y divide-line">
                {items.map((f) => (
                  <li key={f.id} id={`f-${f.id.replace(/\./g, "-")}`} className="flex scroll-mt-24 gap-3 py-3">
                    <span className={`mt-0.5 h-fit w-[5.5rem] shrink-0 rounded border px-1.5 text-center text-[11px] font-medium ${STATUS_STYLE[f.status]}`}>
                      {f.status === "na" ? "n/a" : f.status}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex gap-2">
                        <Link href={itemAnchor(f.id)} className="shrink-0 font-mono text-[12px] text-muted hover:text-fg hover:underline" title="Checklist definition">
                          {f.id}
                        </Link>
                        <span className="text-[14px]">{f.text}</span>
                      </div>
                      {f.note && <p className="text-[13px] text-muted">{f.note}</p>}
                      {f.evidence.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5 pt-0.5">
                          {f.evidence.map((e, i) => {
                            const href = evidenceHref(e, b.repo_url, b.repo_commit);
                            const label = e.replace(/^repo:/, "").replace(/^https?:\/\/(www\.)?/, "");
                            return (
                              <li key={i} className="max-w-full">
                                {href ? (
                                  <a
                                    href={href}
                                    className="inline-block max-w-full truncate rounded border border-line bg-band px-1.5 py-px font-mono text-[11px] text-muted hover:text-fg"
                                    title={e}
                                  >
                                    {label}
                                  </a>
                                ) : (
                                  <span className="inline-block max-w-full truncate rounded border border-line px-1.5 py-px font-mono text-[11px] text-muted" title={e}>
                                    {label}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
    </div>
  );
}

export default async function BenchmarkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = getBenchmark(slug);
  if (!b) notFound();
  const { data } = loadLeaderboard();
  const ranked = data.benchmarks.filter((x) => x.composite !== null).sort((x, y) => (y.composite ?? 0) - (x.composite ?? 0));
  const rank = ranked.findIndex((x) => x.slug === b.slug) + 1;
  const bd = breakdown(b, data);
  const fails = b.findings.filter((f) => f.status === "fail");
  // Outcome-validity failures first: those are the ones that let non-solutions score.
  const gateFails = [
    ...fails.filter((f) => f.axis === "outcome_validity"),
    ...fails.filter((f) => f.axis === "task_validity"),
  ];
  const nov = axisOf(b, "novelty");
  const disc = axisOf(b, "discriminative_power");

  const nav = [
    { id: "profile", label: "Axis profile" },
    { id: "breakdown", label: "Score breakdown" },
    { id: "compare", label: "Compared with others" },
    ...(b.probes.length ? [{ id: "probes", label: "Exploit probes" }] : []),
    { id: "findings", label: "Audit findings" },
  ];

  return (
    <>
      <Band>
        <Link href="/" className="text-[12px] text-muted hover:text-fg">
          ← All benchmarks
        </Link>
        <div className="mt-2 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h1 className="font-serif text-[38px] leading-tight sm:text-[46px]">{b.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Chip>{b.kind === "agentic" ? "Agentic" : "Static"}</Chip>
              <AccessBadge access={b.access} />
              {b.eval_methods.map((m) => (
                <Chip key={m}>{METHOD_LABEL[m] ?? m}</Chip>
              ))}
            </div>
            <p className="mt-4 max-w-xl text-[14px] text-muted">
              {b.kind === "agentic" ? "An agentic benchmark" : "A static benchmark"} graded by{" "}
              {b.eval_methods.map((m) => METHOD_LABEL[m] ?? m).join(", ") || "an unspecified method"}. Audited against{" "}
              {b.findings.length} checklist items
              {b.repo_commit ? (
                <>
                  {" "}at commit <code className="font-mono text-[12px]">{b.repo_commit.slice(0, 7)}</code>
                </>
              ) : null}
              .{" "}
              {b.access !== "open" &&
                "Part of its test data is private, so some items could only be checked from documentation."}
            </p>
          </div>
          <div className="rounded-xl bg-card p-5">
            <span className="rounded-full bg-band px-3 py-1 text-[13px]">Sources</span>
            <div className="mt-4 space-y-2 text-[14px]">
              {b.paper_url && (
                <a href={b.paper_url} className="flex items-center justify-between hover:underline">
                  Paper <span className="text-muted">{b.paper_url.replace(/^https?:\/\//, "")} ↗</span>
                </a>
              )}
              {b.repo_url && (
                <a href={b.repo_url} className="flex items-center justify-between hover:underline">
                  Repository <span className="truncate pl-4 text-muted">{b.repo_url.replace(/^https?:\/\/(www\.)?github\.com\//, "")} ↗</span>
                </a>
              )}
              <div className="flex items-center justify-between text-muted">
                Scored <span>{date(b.created_at)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-3 md:grid-cols-3">
          <InsightCard label="Bench-Bench Score" href="#breakdown">
            <span className="num block font-serif text-[40px] leading-none text-fg">{fmt(b.composite, 1)}</span>
            <span className="mt-2 block">
              Rank <b>{rank || "–"}</b> of {ranked.length}. Weighted mean {(bd.base * 100).toFixed(1)}
              {bd.factor < 1 ? `, multiplied by ${bd.factor.toFixed(2)} for low validity` : ", no validity penalty"}.
              {(b.imputed?.length ?? 0) > 0 && " Provisional."}
            </span>
          </InsightCard>
          <InsightCard label="Most serious problems" href="#findings">
            {gateFails.length ? (
              <>
                {gateFails.slice(0, 2).map((f, i) => (
                  <span key={f.id} className="block">
                    {i > 0 && <span className="mt-2 block" />}
                    <a href={`#f-${f.id.replace(/\./g, "-")}`}>{f.id}</a> {f.note || f.text}
                  </span>
                ))}
                {gateFails.length > 2 && <span className="mt-2 block">{gateFails.length - 2} more validity failures below.</span>}
              </>
            ) : fails.length ? (
              <>
                No validity failures. {fails.length} other {fails.length === 1 ? "item fails" : "items fail"}, for example{" "}
                <a href={`#f-${fails[0].id.replace(/\./g, "-")}`}>{fails[0].id}</a>: {fails[0].text}
              </>
            ) : (
              "No failed checklist items."
            )}
          </InsightCard>
          <InsightCard label="Signal" href={axisAnchor("novelty")}>
            {nov?.score !== null && nov?.score !== undefined ? (
              <>
                Novelty <b>{fmt(nov.score)}</b>, discrimination <b>{fmt(disc?.score ?? null)}</b>. {explainAxis(b, "novelty")}
              </>
            ) : (
              <>Epoch AI doesn&apos;t yet publish enough model scores for this benchmark, so novelty and discrimination use the median of other benchmarks.</>
            )}
          </InsightCard>
        </div>
      </Band>

      <WithSectionNav items={nav}>
        <Section id="profile" title="Axis profile">
          <Card subtitle={<>Bars show this benchmark&apos;s score. The black tick is the median across all {data.benchmarks.length} benchmarks.</>}>
            <AxisProfile b={b} data={data} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <VerifLegend />
              <span className="text-xs text-muted">
                <span className="text-accent">*</span> gate axis
              </span>
            </div>
          </Card>
        </Section>

        <Section id="breakdown" title="Score breakdown">
          <Card subtitle={<>How the eight axes combine into {fmt(b.composite, 1)}. Empty axes use the median of other benchmarks.</>}>
            <Breakdown b={b} data={data} />
          </Card>
        </Section>

        <Section id="compare" title="Compared with others">
          <Card title="Bench-Bench Score" subtitle="All benchmarks. Click a bar to open it.">
            <ColumnChart
              showPenalty
              highlight={b.slug}
              items={data.benchmarks.map((x) => ({
                slug: x.slug,
                name: x.name,
                kind: x.kind,
                value: x.composite,
                ghost: breakdown(x, data).base,
                provisional: (x.imputed?.length ?? 0) > 0,
              }))}
            />
          </Card>
        </Section>

        {b.probes.length > 0 && (
          <Section id="probes" title="Exploit probes">
            <Card subtitle={<>Agents that make no model calls, graded by the benchmark&apos;s own grader. <Link href="/method/#probes" className="underline">How probes work</Link></>}>
              <Probes probes={b.probes} meta={b.probe_meta} />
            </Card>
          </Section>
        )}

        <Section
          id="findings"
          title="Audit findings"
          aside={
            <Link href="/method/#audit" className="text-[13px] text-muted underline underline-offset-2 hover:text-fg">
              How audits work
            </Link>
          }
        >
          <p className="max-w-3xl text-[14px] text-muted">
            Failures first. Each item ID links to its definition in the checklist, and each citation opens the cited lines
            or page.
          </p>
          {b.findings.length ? <Findings axes={data.axes} b={b} /> : <Card>Not audited yet.</Card>}
        </Section>
      </WithSectionNav>
    </>
  );
}
