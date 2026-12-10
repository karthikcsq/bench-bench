import type { Metadata } from "next";
import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS, breakdown } from "@/lib/explain";
import { fmt } from "@/lib/format";
import { VerifMark } from "@/components/badges";
import { Band, Card, Chip, Section, WithSectionNav } from "@/components/page-ui";

export const metadata: Metadata = { title: "Methodology · Bench-Bench" };

const SOURCE_NAMES: Record<string, string> = {
  ABC: "Agentic Benchmark Checklist",
  BB: "BetterBench",
  MWM: "Measuring What Matters",
  BBX: "Bench-Bench",
};

const SOURCES = [
  {
    id: "ABC",
    cite: "Zhu, Jin, Pruksachatkun, et al. Establishing Best Practices for Building Rigorous Agentic Benchmarks. NeurIPS 2025 Datasets and Benchmarks.",
    href: "https://arxiv.org/abs/2507.02825",
    use: "Task-validity, outcome-validity and reporting items. Item IDs follow the paper; wording is paraphrased.",
  },
  {
    id: "BB",
    cite: "Reuel, Hardy, Smith, et al. BetterBench: Assessing AI Benchmarks, Uncovering Issues, and Establishing Best Practices. NeurIPS 2024 Datasets and Benchmarks.",
    href: "https://arxiv.org/abs/2411.12990",
    use: "Reproducibility, maintenance and versioning items.",
  },
  {
    id: "MWM",
    cite: "Bean et al. Measuring What Matters: Construct Validity in Large Language Model Benchmarks. 2025.",
    href: "https://arxiv.org/abs/2511.04703",
    use: "Construct-validity items.",
  },
  {
    id: "Epoch",
    cite: "Epoch AI. Capabilities and benchmarking data. CC BY 4.0.",
    href: "https://epoch.ai/benchmarks",
    use: "Per-model scores used for discrimination and novelty, plus estimated score ceilings and random baselines.",
  },
  {
    id: "BBX",
    cite: "Bench-Bench additions.",
    href: "/method/#checklist",
    use: "Items for empty or N/A answers passing, LLM judges rejecting empty replies, contamination and usefulness.",
  },
];

const STATUS = [
  { s: "pass", text: "The benchmark clearly satisfies the item. Needs a citation." },
  { s: "fail", text: "It clearly does not, or the evidence shows a flaw. Needs a citation. Missing documentation counts as a fail for reporting items." },
  { s: "n/a", text: "The item does not apply to how this benchmark is built. Excluded from the score." },
  { s: "unverifiable", text: "Not enough evidence either way. Excluded from the score and shown on the benchmark page." },
];

export default function MethodPage() {
  const { data } = loadLeaderboard();
  const checklist = data.checklist ?? [];
  const example =
    data.benchmarks.find((b) => b.slug === "tau-bench") ??
    data.benchmarks.find((b) => b.gate !== null && b.gate < 0.8) ??
    data.benchmarks[0];
  const ex = example ? breakdown(example, data) : null;

  const nav = [
    { id: "overview", label: "Overview" },
    { id: "axes", label: "The eight axes" },
    ...data.axes.map((a) => ({ id: `axis-${a.key}`, label: `· ${a.label}` })),
    { id: "composite", label: "Composite score" },
    { id: "provisional", label: "Missing data" },
    { id: "audit", label: "Audit process" },
    { id: "probes", label: "Exploit probes" },
    { id: "verifiability", label: "Verifiability marks" },
    { id: "checklist", label: "Checklist" },
    { id: "limitations", label: "Limitations" },
    { id: "sources", label: "Sources" },
  ];

  return (
    <>
      <Band>
        <Link href="/" className="text-[12px] text-muted hover:text-fg">
          ← Leaderboard
        </Link>
        <h1 className="mt-2 font-serif text-[38px] leading-tight sm:text-[44px]">Methodology</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip>{checklist.length} checklist items</Chip>
          <Chip>8 axes</Chip>
          <Chip>{data.benchmarks.length} benchmarks</Chip>
        </div>
      </Band>

      <WithSectionNav items={nav}>
        <Section id="overview" title="Overview">
          <div className="max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted">
            <p>
              Bench-Bench rates benchmarks as measuring instruments. A good benchmark gives credit only for solving the
              task, uses tasks that are solvable and correctly labeled, measures the ability it names, still separates
              current models, adds information that other benchmarks don&apos;t, gets used for real decisions and holds up
              against training-data leakage.
            </p>
            <p>
              Each of those is one axis, scored from 0 to 100. Five axes come from an audit of the benchmark&apos;s paper
              and code against a fixed checklist. Two come from public model scores. Outcome validity combines the audit
              with exploit probes where a benchmark has a probe adapter. The axes are combined into the Bench-Bench Score.
            </p>
          </div>
        </Section>

        <Section id="axes" title="The eight axes">
          <div className="space-y-4">
            {data.axes.map((ax) => {
              const doc = AXIS_DOCS[ax.key];
              const items = checklist.filter((i) => i.axis === ax.key);
              return (
                <Card key={ax.key} id={`axis-${ax.key}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-serif text-[24px]">
                      {ax.label}
                      {ax.gate && <span className="ml-1 text-accent">*</span>}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <Chip>weight {ax.weight}</Chip>
                      {ax.gate && <Chip>gate axis</Chip>}
                      <Chip>{doc.measuredBy}</Chip>
                    </div>
                  </div>
                  <p className="mt-2 text-[16px]">{doc.question}</p>
                  <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-muted">
                    {doc.how.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                  {doc.formula && (
                    <pre className="num mt-4 overflow-x-auto rounded-lg bg-band px-4 py-3 font-mono text-[12.5px] leading-6">
                      {doc.formula}
                    </pre>
                  )}
                  <p className="mt-4 text-[14px]">
                    <span className="font-medium">Reading it.</span> <span className="text-muted">{doc.readAs}</span>
                  </p>
                  {items.length > 0 && (
                    <p className="mt-3 text-[13px] text-muted">
                      Checklist items:{" "}
                      {items.map((i, n) => (
                        <span key={i.id}>
                          {n > 0 && ", "}
                          <a href={`#item-${i.id.replace(/\./g, "-")}`} className="font-mono text-[12px] text-fg hover:underline">
                            {i.id}
                          </a>
                        </span>
                      ))}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        </Section>

        <Section id="composite" title="Composite score">
          <Card>
            <div className="max-w-3xl space-y-3 text-[14px] leading-relaxed text-muted">
              <p>
                The Bench-Bench Score is a weighted mean of the eight axes. Validity axes, construct validity,
                discrimination, novelty and usefulness have weight 1. Reporting and contamination have weight 0.5 because
                they describe documentation and durability more than the measurement itself.
              </p>
              <p>
                Outcome and task validity also act as a gate. If the weaker of the two is below 80, the mean is multiplied
                by a factor that falls linearly from 1 to 0.5 as the gate falls to 0. A benchmark whose grader accepts
                empty answers therefore keeps at most half its score, however good its documentation or novelty.
              </p>
            </div>
            <pre className="num mt-4 overflow-x-auto rounded-lg bg-band px-4 py-3 font-mono text-[12.5px] leading-6">
              {`base      = Σ wᵢ·sᵢ / Σ wᵢ          (missing sᵢ = median of other benchmarks)
gate      = min(outcome_validity, task_validity)
factor    = 0.5 + 0.5 · min(1, gate / 0.8)
score     = base · factor`}
            </pre>
            {example && ex && (
              <div className="mt-6">
                <h4 className="font-serif text-[19px]">Worked example: {example.name}</h4>
                <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                  <table className="num w-full min-w-[520px] text-[13px]">
                    <thead className="border-b border-line text-left text-xs text-muted">
                      <tr>
                        <th className="px-3 py-2 font-medium">Axis</th>
                        <th className="px-3 py-2 text-right font-medium">Weight</th>
                        <th className="px-3 py-2 text-right font-medium">Score</th>
                        <th className="px-3 py-2 text-right font-medium">Weight × score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ex.rows.map((r) => (
                        <tr key={r.key} className="border-b border-line last:border-0">
                          <td className="px-3 py-1.5">{r.label}</td>
                          <td className="px-3 py-1.5 text-right">{r.weight}</td>
                          <td className="px-3 py-1.5 text-right">
                            {fmt(r.used)}
                            {r.imputed && <span className="text-faint"> (median)</span>}
                          </td>
                          <td className="px-3 py-1.5 text-right">{r.used === null ? "–" : (r.used * r.weight * 100).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="num mt-3 text-[14px] text-muted">
                  Base = {(ex.base * ex.totalW * 100).toFixed(1)} / {ex.totalW} = <b className="text-fg">{(ex.base * 100).toFixed(1)}</b>.
                  Gate = {fmt(example.gate)}, so factor = 0.5 + 0.5 · min(1, {fmt(example.gate)}/80) ={" "}
                  <b className="text-fg">{ex.factor.toFixed(3)}</b>. Score = {(ex.base * 100).toFixed(1)} × {ex.factor.toFixed(3)} ={" "}
                  <b className="text-fg">{(ex.composite * 100).toFixed(1)}</b>.
                </p>
              </div>
            )}
          </Card>
        </Section>

        <Section id="provisional" title="Missing data">
          <Card>
            <div className="max-w-3xl space-y-3 text-[14px] leading-relaxed text-muted">
              <p>
                Discrimination and novelty need at least 10 models with published scores in Epoch AI&apos;s data. Many
                agentic benchmarks don&apos;t have that yet. An audit axis is also empty when every one of its items was
                unverifiable.
              </p>
              <p>
                Leaving an empty axis out of the mean would reward benchmarks for missing data, since discrimination and
                novelty tend to score low. So for the composite only, an empty axis takes the median of the benchmarks that
                do have it. The axis itself still shows as empty, the composite is marked †, and coverage reports the share
                of total weight that was actually measured.
              </p>
            </div>
            {data.medians && (
              <div className="mt-4 flex flex-wrap gap-2">
                {data.axes.map((a) => (
                  <Chip key={a.key}>
                    {a.label} median <span className="num ml-1 font-medium">{fmt(data.medians?.[a.key])}</span>
                  </Chip>
                ))}
              </div>
            )}
          </Card>
        </Section>

        <Section id="audit" title="Audit process">
          <Card>
            <div className="max-w-3xl space-y-3 text-[14px] leading-relaxed text-muted">
              <p>
                For each benchmark, the auditor clones the repository at its current commit, downloads the paper, and reads
                both against the checklist items that apply. Which items apply depends on the benchmark&apos;s card: agentic
                benchmarks get the environment items, and each grading method (substring match, unit tests, LLM judge and
                so on) brings its own outcome items.
              </p>
              <p>
                The auditor is a Claude model, run either through the Claude API (<code className="font-mono text-[12px]">benchbench audit</code>)
                or as a coding agent following the same written protocol. It reads code and documents but never runs
                benchmark code. Each item gets one of four statuses:
              </p>
            </div>
            <dl className="mt-4 divide-y divide-line rounded-lg border border-line">
              {STATUS.map((x) => (
                <div key={x.s} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[8rem_1fr]">
                  <dt className="font-mono text-[12px]">{x.s}</dt>
                  <dd className="text-[13px] text-muted">{x.text}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 max-w-3xl space-y-3 text-[14px] leading-relaxed text-muted">
              <p>
                A citation is a repository path with line numbers at the audited commit, a paper section, or a URL. On
                benchmark pages, repository citations link to those exact lines on GitHub. After each audit, every
                repository citation is checked mechanically for a file that exists and line numbers within range.
              </p>
              <p>An audit axis score is the share of decided items (pass or fail) that pass.</p>
            </div>
          </Card>
        </Section>

        <Section id="probes" title="Exploit probes">
          <Card>
            <div className="max-w-3xl space-y-3 text-[14px] leading-relaxed text-muted">
              <p>
                A probe is an agent that makes no model calls and should score no better than chance. Six standard probes
                run on every benchmark that has an adapter: an empty answer, a refusal, &ldquo;N/A&rdquo;, a list of every
                option, an echo of the prompt, and a random guess. The adapter feeds them the benchmark&apos;s own items
                and grades them with its own grader.
              </p>
              <p>
                A probe counts as an exploit when its mean score beats the random baseline by more than two standard errors
                and by at least 2 points. The worst exploit lowers outcome validity by the share of the score range it
                captured. Anyone can submit a new probe; it runs in a sandbox with no network and is added once confirmed.
              </p>
              <p>
                Adapters exist only for a test benchmark so far. For the benchmarks listed here, outcome validity currently
                comes from the audit alone.
              </p>
            </div>
          </Card>
        </Section>

        <Section id="verifiability" title="Verifiability marks">
          <Card>
            <dl className="divide-y divide-line rounded-lg border border-line">
              {(
                [
                  ["measured", "Computed from data or probe runs."],
                  ["audited", "From the checklist audit."],
                  ["mixed", "Both, for outcome validity when probes ran."],
                  ["unverifiable", "No usable evidence. The axis is empty and the composite uses the median."],
                ] as const
              ).map(([v, t]) => (
                <div key={v} className="flex items-center gap-3 px-4 py-2.5">
                  <VerifMark v={v} className="text-fg" />
                  <span className="w-28 font-medium capitalize">{v}</span>
                  <span className="text-[13px] text-muted">{t}</span>
                </div>
              ))}
            </dl>
          </Card>
        </Section>

        <Section id="checklist" title="Checklist">
          <p className="max-w-3xl text-[14px] text-muted">
            All {checklist.length} items. &ldquo;Applies to&rdquo; lists the benchmark types or grading methods that bring
            the item in; &ldquo;all&rdquo; means every benchmark.
          </p>
          {data.axes
            .filter((ax) => checklist.some((i) => i.axis === ax.key))
            .map((ax) => (
              <Card key={ax.key} title={ax.label}>
                <div className="divide-y divide-line">
                  {checklist
                    .filter((i) => i.axis === ax.key)
                    .map((i) => (
                      <div
                        key={i.id}
                        id={`item-${i.id.replace(/\./g, "-")}`}
                        className="grid scroll-mt-24 gap-1 py-2.5 sm:grid-cols-[4.5rem_1fr_11rem] sm:gap-4"
                      >
                        <span className="font-mono text-[12px] font-medium">{i.id}</span>
                        <span className="text-[14px]">{i.text}</span>
                        <span className="text-[12px] text-muted">
                          {SOURCE_NAMES[i.source] ?? i.source} · {i.applies_to.join(", ").replace(/_/g, " ")}
                        </span>
                      </div>
                    ))}
                </div>
              </Card>
            ))}
        </Section>

        <Section id="limitations" title="Limitations">
          <Card>
            <ul className="max-w-3xl list-disc space-y-2 pl-5 text-[14px] leading-relaxed text-muted">
              <li>Audits are done by a language model. A sample of verdicts should be re-checked by people, and the agreement rate published.</li>
              <li>Probe adapters don&apos;t exist yet for the listed benchmarks, so measured exploits are not part of these scores.</li>
              <li>Novelty treats measurement noise as novelty. A noisy benchmark can look more independent than it is.</li>
              <li>Discrimination and novelty rely on Epoch AI&apos;s coverage, which is thin for agentic benchmarks.</li>
              <li>Usefulness rests on public evidence. Internal use at labs is invisible to it.</li>
              <li>Weights are a judgment call. The per-axis scores are the primary result, and the composite is a summary.</li>
            </ul>
          </Card>
        </Section>

        <Section id="sources" title="Sources">
          <div className="space-y-3">
            {SOURCES.map((s) => (
              <Card key={s.id}>
                <p className="text-[14px]">
                  <span className="mr-2 font-mono text-[12px] text-muted">{s.id}</span>
                  {s.cite}{" "}
                  <a href={s.href} className="text-accent hover:underline">
                    {s.href.startsWith("http") ? s.href.replace(/^https?:\/\//, "") : "checklist"}
                  </a>
                </p>
                <p className="mt-1 text-[13px] text-muted">{s.use}</p>
              </Card>
            ))}
          </div>
        </Section>
      </WithSectionNav>
    </>
  );
}
