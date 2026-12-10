import type { Metadata } from "next";
import { loadLeaderboard } from "@/lib/data";
import { AXIS_DOCS } from "@/lib/explain";
import Link from "next/link";
import type { Benchmark } from "@/lib/types";

export const metadata: Metadata = { title: "Method · Bench-Bench" };

const SOURCES = [
  { name: "Agentic Benchmark Checklist", by: "Zhu et al., NeurIPS 2025", href: "https://arxiv.org/abs/2507.02825" },
  { name: "BetterBench", by: "Reuel et al., NeurIPS 2024", href: "https://arxiv.org/abs/2411.12990" },
  { name: "Measuring What Matters", by: "Bean et al., 2025", href: "https://arxiv.org/abs/2511.04703" },
  { name: "Benchmark data", by: "Epoch AI, CC BY 4.0", href: "https://epoch.ai/benchmarks" },
  { name: "A Rosetta Stone for AI Benchmarks", by: "Ho et al., 2025 (difficulty scale used for Headroom)", href: "https://arxiv.org/abs/2512.00193" },
  { name: "Signal and Noise", by: "Heineman et al., 2025 (Reliable)", href: "https://arxiv.org/abs/2508.13144" },
  { name: "With Little Power Comes Great Responsibility", by: "Card et al., 2020 (Reliable)", href: "https://arxiv.org/abs/2010.06595" },
  { name: "Pervasive Label Errors in Test Sets", by: "Northcutt et al., 2021 (Tasks)", href: "https://arxiv.org/abs/2103.14749" },
  { name: "Lessons from the Trenches on Reproducible Evaluation", by: "Biderman et al., 2024 (Reproducible)", href: "https://arxiv.org/abs/2405.14782" },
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
        From public model results collected by Epoch AI, not a checklist. We use the method Epoch uses for its own
        difficulty estimates.
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          <span className="font-medium text-fg">Put models and the benchmark on one scale.</span> Every model gets an
          overall-strength number from its results on other benchmarks. Each benchmark gets a difficulty on that same
          scale and a steepness: how quickly scores climb from near zero to near the top as models get stronger.
        </li>
        <li>
          <span className="font-medium text-fg">Room left.</span> We take the strength of today&apos;s five strongest
          models and read off what they would score on this benchmark, even if nobody has run them on it yet. Room
          left is the share of the possible range above that point, measured from where random guessing lands.
        </li>
        <li>
          <span className="font-medium text-fg">Time left.</span> We measure how fast the strongest model&apos;s
          strength has grown over the past 18 months, and project when the frontier will reach 90% of the range on this
          benchmark. Two years or more scores 100, one year scores 50, and already there scores 0. Scores bend near the
          top, so this is more accurate than drawing a straight line through raw scores.
        </li>
      </ol>
      <p>
        Headroom is the average of room left and time left. Example: on Terminal-Bench 2.0 the best recorded score is
        85, but the newest models haven&apos;t been run on it. Their strength puts them at about 96, so little room is
        left.
      </p>
    </>
  ),
  reliability: (
    <>
      <p>
        From public model results. Each score needs an error bar. When the benchmark doesn&apos;t publish one, we
        estimate it from the number of questions: a score p on n questions is uncertain by about √(p(1−p)/n). That
        ignores run-to-run randomness, so it is a little optimistic.
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          <span className="font-medium text-fg">Signal to noise.</span> How spread out recent models&apos; scores are,
          divided by the typical error bar. If models sit closer together than their error bars, the benchmark
          can&apos;t say which is better. A ratio of 20 or more scores 100; a ratio of 1 scores 0.
        </li>
        <li>
          <span className="font-medium text-fg">Enough questions.</span> The smallest difference the benchmark can
          reliably detect between two models, compared with how much each new record has improved on the last one.
        </li>
        <li>
          <span className="font-medium text-fg">Stable ranking.</span> We simulate rerunning the benchmark many
          times with each score moved by its error bar, and check how much of the top-ten ordering survives.
        </li>
      </ol>
      <p>Reliable is the average of these. It is left unmeasured when neither error bars nor the number of questions is known.</p>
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

function Names({ bs }: { bs: Benchmark[] }) {
  if (!bs.length) return <span className="text-muted">none</span>;
  return (
    <span>
      {bs.map((b, i) => (
        <span key={b.slug}>
          {i > 0 && ", "}
          <Link href={`/b/${b.slug}/`} className="text-fg underline decoration-line-2 underline-offset-2 hover:decoration-fg">
            {b.name}
          </Link>
        </span>
      ))}
    </span>
  );
}

function MethodRow({ label, count, children, bs }: { label: string; count: number; children: React.ReactNode; bs?: Benchmark[] }) {
  return (
    <div className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-semibold text-fg">{label}</span>
        <span className="num shrink-0 text-[13px] text-muted">{count} benchmarks</span>
      </div>
      <p className="mt-1">{children}</p>
      {bs && bs.length > 0 && bs.length <= 30 && (
        <p className="mt-2 text-[13px]">
          <Names bs={bs} />
        </p>
      )}
    </div>
  );
}

export default function MethodPage() {
  const { data } = loadLeaderboard();
  const checklist = data.checklist ?? [];
  const bs = data.benchmarks;
  const by = (k: string, m: string) => bs.filter((b) => b.data?.methods?.[k] === m);
  const withEpoch = bs.filter((b) => b.data?.sources?.includes("Epoch AI"));
  const withCollected = bs.filter((b) => b.data?.sources?.includes("collected"));
  const nCollected = withCollected.reduce((n, b) => n + (b.data?.n_scores ?? 0), 0);
  const relOf = (b: Benchmark) => b.axes.find((a) => a.axis === "reliability")?.detail ?? {};
  const relEstimated = bs.filter((b) => by("reliable", "data").includes(b) && relOf(b).stderr_source === "estimated from item count");
  const relPublished = bs.filter((b) => by("reliable", "data").includes(b) && relOf(b).stderr_source !== "estimated from item count");
  const flipped = bs.filter((b) => b.decisions?.some((d) => d.topic === "Scale" && d.text.startsWith("Lower is better")));
  const netScored = bs.filter((b) => b.decisions?.some((d) => d.text.startsWith("Scores are net")));
  const dropped = data.dropped ?? [];
  const manual = bs.flatMap((b) => (b.decisions ?? []).filter((d) => d.topic === "Decision").map((d) => ({ b, text: d.text })));
  const quoted = bs.filter((b) => b.description_source?.startsWith("http"));
  const ownWords = bs.filter((b) => !b.description_source?.startsWith("http"));
  const gaps = bs.flatMap((b) =>
    b.axes
      .filter((a) => a.score === null)
      .map((a) => ({
        b,
        label: data.axes.find((x) => x.key === a.axis)?.label ?? a.axis,
        why: b.decisions?.find((d) => d.topic === (data.axes.find((x) => x.key === a.axis)?.label ?? ""))?.text ?? "No data.",
      })),
  );

  return (
    <>
      <section className="pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">Method</h1>
        <p className="mt-4 max-w-xl text-[16px] text-fg-2">
          Each benchmark is scored on a nine-part rubric, each part out of 100. Six parts come from reading its paper and
          code against a checklist. Three come from public model results.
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

      <Block title="How checks are scored">
        <p>
          A rubric part&apos;s score is the share of its checks that pass. A check earns credit only when public evidence
          shows it passes: a file, a paper section or a web page. When nothing public settles it either way, it is
          marked Not shown and counts the same as a fail, because a user of the benchmark can&apos;t rely on what
          isn&apos;t shown. Checks that don&apos;t fit how a benchmark is built (test-case checks for a multiple-choice
          quiz) are left out.
        </p>
        <p>
          Each part read from the paper and code has at least seven checks that apply to every benchmark, plus checks
          for particular grading methods, so a benchmark graded by unit tests and one graded by a model judge face
          partly different lists. A few benchmarks end up with fewer: writing and arena benchmarks have no answer keys,
          so checks about answer keys don&apos;t apply, and live forecasting questions have no answers yet to leak.
          Before a check is marked Not shown, the auditor searches the code, the paper and the web a second time.
        </p>
      </Block>

      <Block title="Rating">
        <p>
          The Rating is the average of the nine rubric scores, with Reproducible and Leak-proof at half weight. If Grading or
          Tasks is below 80, the Rating is scaled down by up to half, so a benchmark that gives credit for wrong answers
          can&apos;t rank well.
        </p>
        <p>
          When a score can&apos;t be measured yet, the Rating uses the median of the other benchmarks in its place, so a
          gap neither helps nor hurts.
        </p>
      </Block>

      <section id="coverage-score" className="scroll-mt-8">
      <Block title="Coverage">
        <p>
          The Coverage page gives each of the {(data.categories ?? []).length} areas a Coverage score from 0 to 100. Higher
          means the area is more fully covered by good benchmarks today. It is the average of three parts, each from 0 to
          100.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <span className="font-medium text-fg">Room left:</span> the most Headroom left in any of the area&apos;s
            benchmarks. Low when every benchmark in the area is near its ceiling.
          </li>
          <li>
            <span className="font-medium text-fg">Quality:</span> the best Rating in the area. Low when even the
            area&apos;s best benchmark is weak.
          </li>
          <li>
            <span className="font-medium text-fg">Depth:</span> progress toward three benchmarks with Headroom of 20 or
            more. None scores 0, one 33, two 67, three or more 100.
          </li>
        </ul>
        <p>
          An area with no benchmarks on our list scores 0. The status labels on the Coverage page (saturating,
          under-benchmarked, well covered) are separate: they come from the research write-ups, which also weigh things
          the numbers can&apos;t see, such as whether test sets are private or whether labs still report a benchmark.
        </p>
      </Block>
      </section>

      <Block title="Where the numbers come from">
        <p>
          The rubric parts read from the audit come from Claude Code sessions that read each benchmark&apos;s paper and
          code, one per benchmark. Headroom, Reliable and Novelty need per-model scores. {withEpoch.length} benchmarks have
          them in Epoch AI&apos;s public data. For the rest, and for benchmarks Epoch covers thinly, agents collected scores
          from official leaderboards, published result files, independent evaluators and model cards, with a source link
          for every number: {withCollected.length} benchmarks, {nCollected.toLocaleString("en-US")} model scores in all.
        </p>
        <p>
          Each collected score is matched to the same model in Epoch&apos;s list where it is clearly the same model and
          version, so it can be placed on the same overall-strength scale. Where a source listed several effort settings
          of one model, the best is kept. Independent evaluators win over a lab&apos;s own report when both exist. Each
          benchmark&apos;s page lists its sources and the setting used.
        </p>
      </Block>

      <Block title="When data is thin">
        <p>
          Every number is computed the best way the data allows. When the preferred way isn&apos;t possible, we use a
          second way and say so on the benchmark&apos;s page.
        </p>
        <div className="mt-2">
          <MethodRow label="Headroom: difficulty curve" count={by("headroom", "curve").length}>
            The preferred method, described above. Needs at least ten models matched to Epoch&apos;s list.
          </MethodRow>
          <MethodRow label="Headroom: best reported score" count={by("headroom", "best score").length} bs={by("headroom", "best score")}>
            Too few models for the curve, so Headroom is the room left above the best reported score, measured from where
            random guessing lands.
          </MethodRow>
          <MethodRow label="Headroom: arenas" count={by("headroom", "arena").length} bs={by("headroom", "arena")}>
            Elo ratings have no ceiling. Instead we ask how clearly the leaders are separated: how often the top model
            would beat the fifth-best. 50% means they can&apos;t be told apart (0); 75% or more scores 100.
          </MethodRow>
          <MethodRow label="Reliable: published error bars" count={relPublished.length}>
            The preferred method, using each model&apos;s published error bar.
          </MethodRow>
          <MethodRow label="Reliable: error bars from question count" count={relEstimated.length} bs={relEstimated}>
            No published error bars, so each score&apos;s error bar is estimated from the number of questions: √(p(1−p)/n).
            It ignores run-to-run randomness, so it is slightly optimistic.
          </MethodRow>
          <MethodRow label="Reliable: question count only" count={by("reliable", "item count").length} bs={by("reliable", "item count")}>
            A question count but too few scores. We compare the smallest difference that many questions can detect with
            the typical gain from one top score to the next, measured on the benchmarks where we can see it.
          </MethodRow>
          <MethodRow label="Reliable: scatter around the curve" count={by("reliable", "scatter").length} bs={by("reliable", "scatter")}>
            No error bars and no question count. Noise is estimated from how far scores scatter around the difficulty
            curve. That scatter includes real differences between models, so it overstates noise and this is a cautious
            estimate.
          </MethodRow>
          <MethodRow label="Reliable: arenas" count={by("reliable", "arena").length} bs={by("reliable", "arena")}>
            Uses the published Elo ratings and their error bars directly. The checks don&apos;t depend on units.
          </MethodRow>
          <MethodRow label="Novelty: score overlap" count={by("novelty", "data").length}>
            The preferred method, described above. Needs at least ten models shared with an earlier benchmark.
          </MethodRow>
          <MethodRow label="Novelty: what it tests and how it grades" count={by("novelty", "catalog").length} bs={by("novelty", "catalog")}>
            Too few shared models to compare scores. We compare the grading methods and kind of task with earlier
            benchmarks in the same area that still have room left. A close sibling costs at most 60 points; a different
            method in the same area costs much less. With no earlier sibling, it counts as original.
          </MethodRow>
        </div>
      </Block>

      <Block title="Scales">
        <p>
          Ratings assume a score between 0 and 1 where higher is better. Percentages are divided by 100. Where lower is
          better (a harm or cheating rate), scores are flipped: <Names bs={flipped} />. Net scores from −1 to 1 are mapped
          onto 0 to 1: <Names bs={netScored} />. Elo ratings use the arena methods above.
        </p>
      </Block>

      <Block title="Which benchmarks are included">
        <p>
          A benchmark stays only if it has standing and adds something. Standing means at least one of: a frontier lab
          reported it, an independent evaluator tracks it, it was peer-reviewed at a major venue and others use it, or it
          comes from an established group and has real uptake. A one-person project needs one of the first two. Adds
          something means it tests something, or tests it in a way, that earlier benchmarks don&apos;t, or it is the
          successor that fixes a saturated or broken one. Two reviewers checked all {data.benchmarks.length + dropped.length}{" "}
          benchmarks with sources. The reasons for each are on its page.
        </p>
        {dropped.length > 0 && (
          <>
            <p className="font-medium text-fg">Dropped</p>
            <ul className="space-y-1.5">
              {dropped.map((d) => (
                <li key={d.slug}>
                  <span className="font-medium text-fg">{d.name}</span>
                  {d.made_by && <span className="text-muted"> ({d.made_by})</span>}: {d.reason}
                </li>
              ))}
            </ul>
          </>
        )}
      </Block>

      <Block title="Fixes made by hand">
        <p>Decisions about single benchmarks that the general rules don&apos;t cover. Each is also on its page.</p>
        <ul className="space-y-2.5">
          {manual.map(({ b, text }, i) => (
            <li key={i}>
              <Link href={`/b/${b.slug}/`} className="font-medium text-fg underline decoration-line-2 underline-offset-2 hover:decoration-fg">
                {b.name}
              </Link>
              : {text}
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Descriptions">
        <p>
          Each benchmark&apos;s description is quoted word for word from its own source where possible, with a link:{" "}
          {quoted.length} from papers, official repositories or project pages. The rest are our own wording because no
          usable original text exists: <Names bs={ownWords} />.
        </p>
      </Block>

      <Block title="What&apos;s still missing">
        {gaps.length ? (
          <ul className="space-y-2">
            {gaps.map(({ b, label, why }) => (
              <li key={b.slug + label}>
                <Link href={`/b/${b.slug}/`} className="font-medium text-fg underline decoration-line-2 underline-offset-2">
                  {b.name}
                </Link>{" "}
                ({label}): {why}
              </li>
            ))}
          </ul>
        ) : (
          <p>Nothing. Every rubric part has a number for every benchmark.</p>
        )}
      </Block>

      <Block title="Checking">
        <p>
          Claude reads each benchmark&apos;s code and paper and marks every checklist item pass, fail, not shown or not
          applicable. Each pass or fail cites a file and lines, a paper section or a web page, and every cited line is
          checked to exist. Benchmarks are rechecked when their code changes.
        </p>
      </Block>

      <Block title="Name">
        <p>
          Not to be confused with BenchBench by Perlitz et al. (2024, arXiv 2407.13696), an IBM tool that checks
          whether benchmarks agree with each other. Bench-Bench rates the quality of each benchmark.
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
