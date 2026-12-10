import type { Metadata } from "next";
import { loadLeaderboard } from "@/lib/data";

export const metadata: Metadata = { title: "Method · Bench-Bench" };

const AXIS_TEXT: Record<string, string> = {
  outcome_validity:
    "Whether a passing score means the task was done. Tested by running trivial and adversarial agents against the grader, plus the ABC outcome checklist.",
  task_validity:
    "Whether each task can be solved, and only by an agent with the target ability. Covers broken environments, wrong reference answers and shortcuts.",
  construct_validity:
    "Whether the benchmark defines the ability it claims to measure and whether its tasks sample that ability. Based on Measuring What Matters.",
  reporting:
    "Whether results come with harness versions, per-task outputs, uncertainty and known limitations. Based on BetterBench.",
  discriminative_power:
    "Headroom between the best model and the score ceiling, how finely scores separate models, and the projected months until saturation.",
  novelty:
    "How much of the score is explained by general capability (R² against a general index) and the most correlated other benchmark. Lower overlap scores higher.",
  usefulness:
    "How closely the tasks match work people pay for, and whether results are cited when labs and buyers choose models.",
  contamination:
    "Exposure of tasks and answers to training data: public sources, release date relative to model cutoffs, and held-out splits.",
};

const SOURCES = [
  {
    label: "Zhu et al. Establishing Best Practices for Building Rigorous Agentic Benchmarks (ABC checklist). NeurIPS 2025.",
    href: "https://arxiv.org/abs/2507.02825",
    id: "arXiv 2507.02825",
  },
  {
    label: "Reuel et al. BetterBench: Assessing AI Benchmarks, Uncovering Issues, and Establishing Best Practices. NeurIPS 2024.",
    href: "https://arxiv.org/abs/2411.12990",
    id: "arXiv 2411.12990",
  },
  {
    label: "Bean et al. Measuring What Matters: Construct Validity in Large Language Model Benchmarks.",
    href: "https://arxiv.org/abs/2511.04703",
    id: "arXiv 2511.04703",
  },
  {
    label: "Epoch AI. Benchmarking data hub. CC BY 4.0.",
    href: "https://epoch.ai/data/ai-benchmarking-dashboard",
    id: "epoch.ai",
  },
];

export default function MethodPage() {
  const { data } = loadLeaderboard();
  return (
    <article className="max-w-2xl space-y-10">
      <h1 className="text-lg font-semibold tracking-tight">Method</h1>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Axes</h2>
        <dl className="divide-y divide-line rounded-lg border border-line">
          {data.axes.map((a) => (
            <div key={a.key} className="grid gap-1 px-3 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="font-medium">
                {a.label}
                {a.gate && <span className="text-accent">*</span>}
                <span className="num ml-2 text-xs font-normal text-muted">w {a.weight}</span>
              </dt>
              <dd className="text-muted">{AXIS_TEXT[a.key] ?? "–"}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted">
          <span className="text-accent">*</span> Gate axis. Scores marked measured come from data or probes; audited
          scores come from checklist review.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Composite score</h2>
        <p>
          The composite is a weighted mean of the eight axes, multiplied by a gate factor. An axis that cannot be measured
          yet takes the median score of the other benchmarks, so missing data neither helps nor hurts. Those composites
          are marked provisional, and coverage reports the share of weight that was actually scored.
        </p>
        <pre className="num overflow-x-auto rounded-lg border border-line bg-subtle px-4 py-3 font-mono text-[12.5px] leading-6">
{`base      = Σ wᵢ·sᵢ / Σ wᵢ        (missing sᵢ = median of other benchmarks)
gate      = min(outcome_validity, task_validity)
composite = base × (0.5 + 0.5 · min(1, gate / 0.8))`}
        </pre>
        <p>
          A benchmark whose grader passes wrong answers, or whose tasks cannot be solved, loses up to half its composite.
          Above a gate of 0.8 there is no penalty.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Sources</h2>
        <ul className="space-y-2 text-[13px]">
          {SOURCES.map((s) => (
            <li key={s.href}>
              {s.label}{" "}
              <a href={s.href} className="text-accent hover:underline">
                {s.id}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
