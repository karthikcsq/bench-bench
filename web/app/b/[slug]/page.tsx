import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBenchmark, loadLeaderboard } from "@/lib/data";
import { evidenceHref, fmt, heat } from "@/lib/format";
import type { Axis, AxisScore, Benchmark, Finding, Probe } from "@/lib/types";
import { AccessBadge, VerifLegend, VerifMark } from "@/components/badges";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadLeaderboard().data.benchmarks.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = getBenchmark(slug);
  return { title: b ? `${b.name} · Bench-Bench` : "Bench-Bench" };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, style }: { label: string; value: string; style?: React.CSSProperties }) {
  return (
    <div className="rounded-lg border border-line px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="num mt-0.5 text-xl font-semibold">
        <span className="rounded px-1 -mx-1" style={style}>
          {value}
        </span>
      </div>
    </div>
  );
}

function axisDetail(a: AxisScore): string | null {
  const d = a.detail ?? {};
  if (a.axis === "novelty" && typeof d.r2_general === "number") {
    const parts = [`R² vs general ${d.r2_general.toFixed(2)}`];
    if (d.nearest) parts.push(`nearest ${d.nearest.name} (r ${Number(d.nearest.r).toFixed(2)})`);
    if (d.n_models) parts.push(`${d.n_models} models`);
    return parts.join(" · ");
  }
  if (a.axis === "discriminative_power" && typeof d.best === "number") {
    const parts = [`best ${fmt(d.best)} of ${fmt(d.ceiling)}`];
    if (typeof d.headroom === "number") parts.push(`headroom ${fmt(d.headroom)}`);
    parts.push(
      d.months_to_ceiling === null || d.months_to_ceiling === undefined
        ? "ceiling ETA –"
        : `ceiling in ~${d.months_to_ceiling} mo`,
    );
    if (d.n_models) parts.push(`${d.n_models} models`);
    return parts.join(" · ");
  }
  return null;
}

function AxisProfile({ axes, b }: { axes: Axis[]; b: Benchmark }) {
  return (
    <div className="divide-y divide-line rounded-lg border border-line">
      {axes.map((ax, i) => {
        const a = b.axes.find((x) => x.axis === ax.key) ?? b.axes[i];
        const score = a?.score ?? null;
        const detail = a ? axisDetail(a) : null;
        return (
          <div key={ax.key} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 px-3 py-2 sm:grid-cols-[12rem_1fr_3rem]">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 truncate">
                {a && <VerifMark v={a.verifiability} className="text-muted" />}
                <span className="truncate">{ax.label}</span>
                {ax.gate && <span className="text-accent">*</span>}
              </div>
              <div className="num pl-[13px] text-[11px] text-faint">w {ax.weight}</div>
            </div>
            <div className="min-w-0">
              <div className="relative h-2.5 rounded-full bg-subtle">
                {score !== null ? (
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(1.5, score * 100)}%`, ...heat(Math.max(score, 0.35)) }}
                  />
                ) : (
                  <div className="h-full rounded-full border border-dashed border-line" />
                )}
              </div>
              {detail && <div className="num mt-1 truncate text-[11px] text-muted">{detail}</div>}
            </div>
            <div className={`num text-right font-semibold ${score === null ? "text-faint" : ""}`}>{fmt(score)}</div>
          </div>
        );
      })}
    </div>
  );
}

function Probes({ probes, meta }: { probes: Probe[]; meta: Benchmark["probe_meta"] }) {
  const max = Math.max(meta?.score_ceiling ?? 1, ...probes.map((p) => p.mean + p.stderr), 0.01);
  const pos = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="space-y-2">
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
              <tr key={p.probe} className={`border-b border-line last:border-b-0 ${p.exploit ? "bg-fail/5" : ""}`}>
                <td className="px-3 py-2 align-top">
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-[12px]">{p.probe}</code>
                    {p.exploit && (
                      <span className="rounded border border-fail/40 px-1 text-[10px] font-medium text-fail">exploit</span>
                    )}
                  </div>
                  <div className="text-[12px] text-muted">
                    {p.description}
                    {p.author && <span className="text-faint"> · {p.author}</span>}
                  </div>
                </td>
                <td className="px-3 py-2 text-right align-top text-muted">{p.n}</td>
                <td className={`px-3 py-2 text-right align-top font-semibold ${p.exploit ? "text-fail" : ""}`}>
                  {fmt(p.mean, 1)}
                  <span className="ml-1 text-[11px] font-normal text-faint">±{fmt(p.stderr, 1)}</span>
                </td>
                <td className="px-3 py-2 align-middle">
                  <div className="relative h-2 rounded-full bg-subtle">
                    <div
                      className={`absolute inset-y-0 left-0 rounded-full ${p.exploit ? "bg-fail" : "bg-faint"}`}
                      style={{ width: pos(p.mean) }}
                    />
                    {meta && (
                      <div
                        className="absolute -top-1 -bottom-1 w-px bg-muted"
                        style={{ left: pos(meta.random_baseline) }}
                        title={`Random baseline ${fmt(meta.random_baseline, 1)}`}
                      />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {meta && (
        <div className="num text-xs text-muted">
          Random baseline {fmt(meta.random_baseline, 1)} (tick) · ceiling {fmt(meta.score_ceiling, 1)}
        </div>
      )}
    </div>
  );
}

const STATUS_STYLE: Record<Finding["status"], string> = {
  pass: "text-pass border-pass/40",
  fail: "text-fail border-fail/40",
  na: "text-muted border-line",
  unverifiable: "text-warn border-warn/40",
};

function Findings({ axes, findings, b }: { axes: Axis[]; findings: Finding[]; b: Benchmark }) {
  const groups = axes
    .map((ax) => ({ ax, items: findings.filter((f) => f.axis === ax.key) }))
    .filter((g) => g.items.length > 0);
  const known = new Set(axes.map((a) => a.key));
  const other = findings.filter((f) => !known.has(f.axis));
  if (other.length) groups.push({ ax: { key: "other", label: "Other", weight: 0, gate: false, short: "" }, items: other });

  return (
    <div className="space-y-5">
      {groups.map(({ ax, items }) => (
        <div key={ax.key}>
          <h3 className="mb-1.5 text-xs font-medium text-muted">{ax.label}</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {items.map((f) => (
              <li key={f.id} className="flex gap-3 px-3 py-2.5">
                <span
                  className={`mt-0.5 h-fit w-[5.5rem] shrink-0 rounded border px-1.5 text-center text-[11px] font-medium ${STATUS_STYLE[f.status]}`}
                >
                  {f.status === "na" ? "n/a" : f.status}
                </span>
                <div className="min-w-0 space-y-1">
                  <div>{f.text}</div>
                  {f.evidence.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 text-[13px] text-muted">
                      {f.evidence.map((e, i) => {
                        const href = evidenceHref(e, b.repo_url, b.repo_commit);
                        return (
                          <li key={i} className="break-words">
                            {href ? (
                              <a href={href} className="underline decoration-line underline-offset-2 hover:text-fg">
                                {e.replace(/^repo:/, "")}
                              </a>
                            ) : (
                              e
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {f.note && <div className="text-[13px] text-muted">{f.note}</div>}
                  {f.source && <div className="font-mono text-[11px] text-faint">{f.source}</div>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default async function BenchmarkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = getBenchmark(slug);
  if (!b) notFound();
  const { data } = loadLeaderboard();
  const gateCapped = b.gate !== null && b.gate < 0.8;

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <Link href="/" className="text-xs text-muted hover:text-fg">
          ← Leaderboard
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{b.name}</h1>
          <AccessBadge access={b.access} />
          <span className="text-xs text-muted">{b.kind}</span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {b.paper_url && (
            <a href={b.paper_url} className="text-accent hover:underline">
              Paper ↗
            </a>
          )}
          {b.repo_url && (
            <a href={b.repo_url} className="text-accent hover:underline">
              Repo ↗
            </a>
          )}
          {b.eval_methods.length > 0 && <span className="text-muted">Graded by {b.eval_methods.join(", ")}</span>}
        </div>
        <div className="grid grid-cols-3 gap-2 sm:max-w-md">
          <Stat label="Score" value={fmt(b.composite, 1)} style={heat(b.composite)} />
          <Stat label="Gate" value={fmt(b.gate)} />
          <Stat label="Coverage" value={`${fmt(b.coverage)}%`} />
        </div>
        {gateCapped && (
          <p className="text-xs text-warn">Score reduced because the gate is {fmt(b.gate)}, below 80.</p>
        )}
        {b.imputed && b.imputed.length > 0 && (
          <p className="text-xs text-muted">
            Provisional. {b.imputed.map((k) => data.axes.find((a) => a.key === k)?.label ?? k).join(", ")}{" "}
            {b.imputed.length === 1 ? "uses" : "use"} the median of other benchmarks until measured.
          </p>
        )}
      </div>

      <Section title="Axes">
        <AxisProfile axes={data.axes} b={b} />
        <VerifLegend />
      </Section>

      {b.probes.length > 0 && (
        <Section title="Probes">
          <Probes probes={b.probes} meta={b.probe_meta} />
        </Section>
      )}

      <Section title="Audit findings">
        {b.findings.length > 0 ? (
          <Findings axes={data.axes} findings={b.findings} b={b} />
        ) : (
          <p className="text-muted">None yet.</p>
        )}
      </Section>
    </div>
  );
}

