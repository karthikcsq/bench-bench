import type { Metadata } from "next";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS } from "@/lib/explain";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Method · Bench-Bench" };

const SOURCES = [
  { name: "Agentic Benchmark Checklist", by: "Zhu et al., NeurIPS 2025", href: "https://arxiv.org/abs/2507.02825" },
  { name: "BetterBench", by: "Reuel et al., NeurIPS 2024", href: "https://arxiv.org/abs/2411.12990" },
  { name: "Measuring What Matters", by: "Bean et al., 2025", href: "https://arxiv.org/abs/2511.04703" },
  { name: "Benchmark data", by: "Epoch AI, CC BY 4.0", href: "https://epoch.ai/benchmarks" },
];

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-4 text-[20px] font-semibold tracking-tight">
      {children}
      <span className="h-px flex-1 bg-line" />
    </h2>
  );
}

export default function MethodPage() {
  const { data } = loadLeaderboard();
  const checklist = data.checklist ?? [];

  return (
    <>
    <PageHeader eyebrow="Method" title="How benchmarks are rated" />
    <article className="mx-auto max-w-6xl px-5 pt-10">
      <div className="max-w-2xl">
      <p className="text-[17px] text-muted">
        Each benchmark gets eight scores out of 100. Six come from reading its paper and code against a checklist. Two
        come from public model results.
      </p>

      <div className="panel mt-10 divide-y divide-line overflow-hidden">
        {data.axes.map((ax, i) => (
          <section key={ax.key} id={ax.key} className="grid scroll-mt-20 gap-x-5 px-6 py-5 sm:grid-cols-[2.5rem_1fr]">
            <span className="num pt-0.5 font-mono text-[12px] text-faint">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h3 className="font-semibold">{ax.label}</h3>
              <p className="mt-1">{AXIS_DOCS[ax.key]?.what}</p>
              <p className="mt-1 text-[14px] text-muted">{AXIS_DOCS[ax.key]?.how}</p>
            </div>
          </section>
        ))}
      </div>

      <section className="mt-14 space-y-3">
        <H2>The overall score</H2>
        <p className="text-muted">
          It&apos;s the average of the eight, with Reproducible and Leak-proof counting half. If grading or tasks score
          below 80, the result is scaled down, by up to half. A benchmark that gives credit for wrong answers can&apos;t
          rank well, however good the rest is.
        </p>
        <p className="text-muted">
          When we can&apos;t measure something yet, usually because too few models have published scores, it takes the
          middle value of the other benchmarks. That way a gap neither helps nor hurts.
        </p>
      </section>

      <section className="mt-14 space-y-3">
        <H2>Who does the checking</H2>
        <p className="text-muted">
          Claude reads each benchmark&apos;s code and paper and marks every checklist item pass, fail, unclear or not
          applicable. A pass or fail has to cite the exact file and lines, paper section or web page. We then check that
          every cited file and line exists. Benchmarks are rechecked when their code changes.
        </p>
      </section>

      <section className="mt-14">
        <H2>The checklist</H2>
        <div className="mt-4 space-y-2">
          {data.axes
            .filter((ax) => checklist.some((i) => i.axis === ax.key))
            .map((ax) => {
              const items = checklist.filter((i) => i.axis === ax.key);
              return (
                <details key={ax.key} className="panel group">
                  <summary className="cursor-pointer list-none px-5 py-3 text-[14px] font-medium">
                    {ax.label} <span className="text-muted">({items.length})</span>
                    <span className="float-right text-muted transition-transform group-open:rotate-90">›</span>
                  </summary>
                  <ul className="space-y-2 border-t border-line px-5 py-4 text-[14px]">
                    {items.map((i) => (
                      <li key={i.id} className="flex gap-3">
                        <span className="w-12 shrink-0 font-mono text-[12px] leading-6 text-faint">{i.id}</span>
                        <span>{i.text}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
        </div>
      </section>

      <section className="mt-14 space-y-3">
        <H2>Limits</H2>
        <ul className="list-disc space-y-1.5 pl-5 text-muted">
          <li>The checks are made by a model. People should spot-check a sample.</li>
          <li>Headroom and novelty need public results for at least 10 models, which many agentic benchmarks don&apos;t have.</li>
          <li>Novelty spans models from 2023 to today. Among frontier models alone, benchmarks may differ more.</li>
        </ul>
      </section>

      <section className="mt-14">
        <H2>Sources</H2>
        <ul className="mt-4 space-y-2 text-[14px]">
          {SOURCES.map((s) => (
            <li key={s.href}>
              <a href={s.href} className="font-medium hover:text-accent">
                {s.name}
              </a>{" "}
              <span className="text-muted">{s.by}</span>
            </li>
          ))}
        </ul>
      </section>
      </div>
    </article>
    </>
  );
}
