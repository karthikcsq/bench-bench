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
    <section className="card mt-5 grid gap-x-10 gap-y-3 px-6 py-7 sm:px-8 md:grid-cols-[13rem_1fr]">
      <h2 className="font-serif text-[22px] leading-tight">{title}</h2>
      <div className="max-w-2xl space-y-4 text-[15px] text-fg-2">{children}</div>
    </section>
  );
}

/** How the two data-driven scores are calculated. Both need public results for at least ten models. */
const DATA_DETAIL: Record<string, React.ReactNode> = {
  discriminative_power: (
    <>
      <p>
        These scores come from public model results collected by Epoch AI, not from a checklist. Headroom is the
        average of up to three parts, each out of 100.
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          <span className="font-medium text-fg">Room left.</span> How far the best model is from the highest score
          possible, measured from where random guessing lands. On a four-option quiz with guessing at 25 and a ceiling
          of 97, a best score of 90 leaves 7 of 72 points, so this part is 10. The ceiling is Epoch AI&apos;s estimate
          and sits below 100 when some answer keys are wrong.
        </li>
        <li>
          <span className="font-medium text-fg">Separation.</span> Among the ten best models, the share of
          neighboring pairs whose scores differ by more than their margins of error. If the top models are within noise
          of each other, the benchmark can&apos;t rank them. Skipped when margins of error aren&apos;t published.
        </li>
        <li>
          <span className="font-medium text-fg">Time left.</span> How soon the best score will reach the ceiling at the
          current pace. We take the best score reached at each point over the last 18 months, fit a straight line
          through it, and see when that line crosses the ceiling. Two years or more scores 100, one year scores 50, and
          a benchmark already at the ceiling scores 0. For example, if the best score climbed from 60 to 78 over the
          last 18 months, it is rising about one point a month; with a ceiling of 90 it gets there in about 12 months,
          so this part is 50.
        </li>
      </ol>
      <p>A benchmark needs published results for at least ten models before Headroom is calculated.</p>
    </>
  ),
  novelty: (
    <>
      <p>
        These scores come from public model results collected by Epoch AI, not from a checklist. The question is
        whether the benchmark adds information that earlier benchmarks don&apos;t already give.
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          <span className="font-medium text-fg">Remove overall strength.</span> We give each model one number for how
          strong it is in general, fitted from every other benchmark. Stronger models do better almost everywhere, so
          two benchmarks can line up just because both reward a stronger model. We take that shared part out of both.
        </li>
        <li>
          <span className="font-medium text-fg">Look for leftover agreement.</span> If two benchmarks still agree
          after that, they test the same specific skill, usually in the same way. GPQA Diamond and MMLU, both
          multiple-choice science and knowledge tests, still agree at 40% once overall strength is removed. ARC-AGI-2
          and VPCT agree at 79% overall but only 4% after: they line up only because both reward stronger models.
        </li>
        <li>
          <span className="font-medium text-fg">Only earlier benchmarks with room left count.</span> The benchmark
          that came first keeps the credit, so tracking a later benchmark costs nothing. A benchmark that tracks a
          saturated predecessor is its replacement, not a copy, so that costs nothing either.
        </li>
      </ol>
      <p>
        Novelty is 100 minus the overlap with the closest earlier benchmark, using a cautious estimate so small
        samples don&apos;t look like copies. How strongly the benchmark tracks overall strength is shown but not
        penalized. If no other benchmark shares at least ten models with it, Novelty is left unmeasured.
      </p>
    </>
  ),
};

export default function MethodPage() {
  const { data } = loadLeaderboard();
  const checklist = data.checklist ?? [];

  return (
    <>
      <section className="pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">Method</h1>
        <p className="mt-4 max-w-xl text-[16px] text-fg-2">
          Each benchmark is scored on an eight-part rubric, each part out of 100. Six parts come from reading its paper and
          code against a checklist. Two come from public model results.
        </p>
      </section>

      <Block title="Rubric">
        <div className="divide-y divide-line border-y border-line">
          {data.axes.map((ax) => {
            const items = checklist.filter((i) => i.axis === ax.key);
            return (
              <details key={ax.key} id={ax.key} className="group scroll-mt-8">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-4">
                  <span>
                    <span className="block font-semibold text-fg">{ax.label}</span>
                    <span className="mt-1 block">
                      {AXIS_DOCS[ax.key]?.what} {AXIS_DOCS[ax.key]?.how}
                    </span>
                  </span>
                  <span className="mt-0.5 shrink-0 text-[13px] text-faint group-open:text-fg">
                    {items.length ? `${items.length} checks` : "From data"}
                    <span className="ml-1.5 inline-block transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
                <div className="pb-5">
                  {items.length ? (
                    <ul className="space-y-2 text-[14px]">
                      {items.map((i) => (
                        <li key={i.id} className="grid grid-cols-[3.5rem_1fr] gap-2">
                          <span className="font-mono text-[12px] leading-6 text-faint">{i.id}</span>
                          <span className="text-fg">{i.text}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="space-y-3 text-[14px]">{DATA_DETAIL[ax.key]}</div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </Block>

      <Block title="Rating">
        <p>
          The Rating is the average of the eight rubric scores, with Reproducible and Leak-proof at half weight. If Grading or
          Tasks is below 80, the Rating is scaled down by up to half, so a benchmark that gives credit for wrong answers
          can&apos;t rank well.
        </p>
        <p>
          When a score can&apos;t be measured yet, the Rating uses the median of the other benchmarks in its place, so a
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

      <Block title="Limits">
        <p>Checks are made by a model, and a sample should be reviewed by people.</p>
        <p>Headroom and Novelty need public results for at least ten models, which many agentic benchmarks lack.</p>
        <p>Novelty compares models from 2023 to today. Among frontier models alone, benchmarks may disagree more.</p>
      </Block>

      <Block title="Sources">
        <ul className="space-y-1.5">
          {SOURCES.map((s) => (
            <li key={s.href}>
              <a href={s.href} className="text-fg underline decoration-line-2 underline-offset-4 hover:decoration-fg">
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
