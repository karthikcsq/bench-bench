import type { Metadata } from "next";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS } from "@/lib/explain";

export const metadata: Metadata = { title: "Method · Bench-Bench" };

const SOURCES = [
  { name: "Agentic Benchmark Checklist", by: "Zhu et al., NeurIPS 2025", href: "https://arxiv.org/abs/2507.02825" },
  { name: "BetterBench", by: "Reuel et al., NeurIPS 2024", href: "https://arxiv.org/abs/2411.12990" },
  { name: "Measuring What Matters", by: "Bean et al., 2025", href: "https://arxiv.org/abs/2511.04703" },
  { name: "Benchmark data", by: "Epoch AI, CC BY 4.0", href: "https://epoch.ai/benchmarks" },
];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-3 border-t border-line-strong py-10 md:grid-cols-[12rem_1fr]">
      <h2 className="text-[15px] font-medium">{title}</h2>
      <div className="max-w-2xl space-y-4 text-[15px] text-muted">{children}</div>
    </section>
  );
}

export default function MethodPage() {
  const { data } = loadLeaderboard();
  const checklist = data.checklist ?? [];

  return (
    <>
      <section className="pb-14 pt-20 sm:pt-28">
        <h1 className="text-[32px] font-medium leading-[1.15] tracking-[-0.025em] sm:text-[40px]">Method</h1>
        <p className="mt-3 max-w-xl text-[15px] text-muted">
          Each benchmark gets eight scores out of 100. Six come from reading its paper and code against a checklist. Two
          come from public model results.
        </p>
      </section>

      <Block title="The eight scores">
        <dl className="divide-y divide-line">
          {data.axes.map((ax) => (
            <div key={ax.key} id={ax.key} className="scroll-mt-8 py-4 first:pt-0">
              <dt className="font-medium text-fg">{ax.label}</dt>
              <dd className="mt-1">{AXIS_DOCS[ax.key]?.what} {AXIS_DOCS[ax.key]?.how}</dd>
            </div>
          ))}
        </dl>
      </Block>

      <Block title="The rating">
        <p>
          The rating is the average of the eight scores, with Reproducible and Leak-proof at half weight. If Grading or
          Tasks is below 80, the rating is scaled down by up to half, so a benchmark that gives credit for wrong answers
          can&apos;t rank well.
        </p>
        <p>
          When a score can&apos;t be measured yet, the rating uses the median of the other benchmarks in its place, so a
          gap neither helps nor hurts.
        </p>
      </Block>

      <Block title="Checking">
        <p>
          Claude reads each benchmark&apos;s code and paper and marks every checklist item pass, fail, unclear or not
          applicable. Each pass or fail cites a file and lines, a paper section or a web page, and every cited line is
          checked to exist. Benchmarks are rechecked when their code changes.
        </p>
      </Block>

      <Block title="Checklist">
        <div className="divide-y divide-line border-y border-line">
          {data.axes
            .filter((ax) => checklist.some((i) => i.axis === ax.key))
            .map((ax) => {
              const items = checklist.filter((i) => i.axis === ax.key);
              return (
                <details key={ax.key} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-fg hover:text-muted">
                    <span>
                      {ax.label} <span className="text-faint">{items.length}</span>
                    </span>
                    <span className="text-faint transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <ul className="space-y-2 pb-4 text-[14px]">
                    {items.map((i) => (
                      <li key={i.id} className="grid grid-cols-[3.5rem_1fr] gap-2">
                        <span className="font-mono text-[12px] leading-6 text-faint">{i.id}</span>
                        <span>{i.text}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
        </div>
      </Block>

      <Block title="Limits">
        <p>Checks are made by a model, and a sample should be reviewed by people.</p>
        <p>Headroom and Novelty need public results for at least ten models, which many agentic benchmarks lack.</p>
        <p>Novelty compares models from 2023 to today. Among frontier models alone, benchmarks may disagree more.</p>
      </Block>

      <Block title="Sources">
        <ul className="space-y-1.5">
          {SOURCES.map((s) => (
            <li key={s.href}>
              <a href={s.href} className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
                {s.name}
              </a>
              <span className="text-faint"> · {s.by}</span>
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
}
