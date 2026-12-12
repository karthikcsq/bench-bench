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

/** How the data-driven parts are calculated, shown when a rubric part is expanded. */
const DATA_DETAIL: Record<string, React.ReactNode> = {
  discriminative_power: (
    <>
      <p>
        Headroom comes from public model results, mostly Epoch AI&apos;s, using the method Epoch uses for its own
        difficulty estimates. Every model gets an overall-strength number from its results on other benchmarks. Each
        benchmark gets a difficulty on the same scale, plus a slope for how quickly scores climb from near zero to near
        the top as models get stronger.
      </p>
      <p>
        Room left reads off what today&apos;s five strongest models would score on the benchmark given their strength,
        including models nobody has run on it yet. It is the share of the range between random guessing and a perfect
        score that sits above that point.
      </p>
      <p>
        Time left projects when the strongest model will reach 90% of that range, using how fast the strongest
        model&apos;s strength grew over the past 18 months. Two years or more scores 100, one year scores 50 and a
        benchmark already there scores 0. Scores level off near the top, so this projection is more accurate than a
        straight line through raw scores.
      </p>
      <p>
        Headroom is the average of room left and time left. On Terminal-Bench 2.0 the best recorded score is 85, but the
        newest models haven&apos;t been run on it. Their strength puts them at about 96, so little room is left.
      </p>
    </>
  ),
  reliability: (
    <>
      <p>
        Reliable needs an error bar on each score. When a benchmark doesn&apos;t publish error bars, they are estimated
        from the number of questions: a score p on n questions has an error bar of about √(p(1−p)/n). That leaves out
        run-to-run randomness, so the estimate runs a little small.
      </p>
      <p>
        Reliable is the average of signal to noise, detectable difference and rank stability. Signal to noise divides
        the spread of recent models&apos; scores by the typical error bar. A ratio of 20 or more scores 100 and a ratio
        of 1 scores 0, because models closer together than their error bars can&apos;t be told apart. Detectable
        difference compares the smallest gap the benchmark can reliably detect with the typical gain from one record
        score to the next. Rank stability simulates rerunning the benchmark many times, moving each score within its
        error bar, and measures how much of the top-ten order stays the same.
      </p>
      <p>When neither error bars nor a question count is known, Reliable is left empty.</p>
    </>
  ),
  novelty: (
    <>
      <p>
        Novelty asks whether a benchmark&apos;s results add information that earlier benchmarks don&apos;t already give.
        Stronger models do better on almost every benchmark, so any two benchmarks line up to some degree. Each model
        gets one overall-strength number fitted from every other benchmark, and that shared part is removed from both
        benchmarks before they are compared.
      </p>
      <p>
        Agreement that remains means two benchmarks test the same specific skill, usually in the same way. GPQA Diamond
        and MMLU, both multiple-choice science and knowledge tests, still agree at 40% once overall strength is removed.
        ARC-AGI-2 and VPCT agree at 79% before and 4% after, so they line up only because both reward stronger models.
      </p>
      <p>
        Only earlier benchmarks that still have room left count. The first benchmark keeps the credit, and a benchmark
        that tracks a saturated predecessor counts as its successor and loses nothing.
      </p>
      <p>
        Novelty is 100 minus the overlap with the closest earlier benchmark. The overlap is a cautious lower estimate,
        so small samples aren&apos;t mistaken for copies. How strongly a benchmark tracks overall strength is shown on
        its page and doesn&apos;t lower the score. If no earlier benchmark shares at least ten models with it, Novelty is
        left empty.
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
      {bs && bs.length > 0 && (
        <p className="mt-2 text-[13px]">
          <Names bs={bs} />
        </p>
      )}
    </div>
  );
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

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
        why: b.decisions?.find((d) => d.topic === (data.axes.find((x) => x.key === a.axis)?.label ?? ""))?.text ?? null,
      })),
  );

  return (
    <>
      <section className="pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">Method</h1>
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

      <Block title="Check scoring">
        <p>
          A rubric part&apos;s score is the share of its checks that pass. A check passes only when public evidence shows
          it, such as a file in the code, a section of the paper or a web page. If nothing public settles a check, it is
          marked Not shown and scores the same as a fail, since someone using the benchmark can&apos;t rely on a step
          that isn&apos;t documented. Checks that don&apos;t fit how a benchmark is built, such as test-case checks for a
          multiple-choice quiz, are left out.
        </p>
        <p>
          A pass that rests only on what the benchmark says it did earns half credit. This covers checks about how the
          grader, tasks or data work, such as &quot;answer keys were reviewed by a second annotator&quot;, when the only
          evidence is the paper or README. If the code or data show it, the pass earns full credit. Checks met by what
          the paper itself reports, such as error bars or baselines, earn full credit from the paper, since the report
          is the evidence. Without this, a benchmark could raise its Rating by describing practices it doesn&apos;t
          follow.
        </p>
        <p>
          A benchmark can earn full credit for a practice whose records it can&apos;t publish, such as a private test
          set or paid annotators&apos; work, by backing the claim with something checkable. It can publish a hash of
          the private material now and reveal the material later, as Bench-Bench does for its own held-out tests. It
          can have an outside party with access check the claim and say so publicly, release a random sample, or
          publish statistics that only the real data could produce, such as per-item difficulty that others can
          compare with their own model runs. Each benchmark&apos;s page lists its suggested improvements: every check
          it fails, doesn&apos;t show or passes only on its own word, with the change that would pass it and how many
          Rating points that one change would add.
        </p>
        <p>
          Every rubric part read from the paper and code has at least seven checks that apply to all benchmarks. Other
          checks depend on how answers are graded, so a benchmark graded by unit tests and one graded by a model judge
          face partly different lists. A few benchmarks have fewer checks on one part: writing and arena benchmarks have
          no answer keys, and live forecasting questions have no answers yet that could leak. Before marking a check Not
          shown, the auditor searches the code, the paper and the web a second time.
        </p>
      </Block>

      <Block title="Rating">
        <p>
          The Rating is the weighted average of the nine rubric parts, with Reproducible and Leak-proof at half weight.
          It is then scaled down if the benchmark has shortcuts: ways to get credit without solving the task, such as an
          empty answer that passes, a grader that accepts every option listed at once, or answers the model can read.
          {(data.shortcut_checks ?? []).length} checks look for these ({(data.shortcut_checks ?? []).join(", ")}), along with any probe results. When fewer than 80% of the
          ones that apply pass, the Rating is scaled in proportion, to half when none pass. A shortcut check that is not
          shown counts as not passing here too, so a benchmark that withholds its grader can&apos;t score better than one
          whose grader is public and flawed.
        </p>
        <p>
          When a rubric part can&apos;t be measured for a benchmark, the Rating uses the median of the other benchmarks on
          that part in its place, so a missing number moves the Rating as little as possible.
        </p>
        <p>
          The range under each Rating covers two sources of doubt. Resampling the benchmark&apos;s audited checks 400
          times with replacement shows how much the Rating depends on which checks happened to be asked; checks that rest
          on the same source (one file, the paper, one website) are drawn together, since one misread source can move
          all of them. The
          auditor&apos;s own run-to-run spread, measured on the repeated runs below, is added on top. Scores from public
          model results are held fixed.
        </p>
        {(data.weight_stability ?? []).length > 0 && (
          <>
            <p>The weights are a judgment call. Rankings change little under other choices:</p>
            <table className="w-full text-[14px]">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th className="py-1.5 font-normal">Weights</th>
                  <th className="py-1.5 text-right font-normal">Rank correlation</th>
                  <th className="py-1.5 text-right font-normal">Top 10 kept</th>
                </tr>
              </thead>
              <tbody>
                {data.weight_stability!.map((w) => (
                  <tr key={w.variant} className="border-b border-line/60">
                    <td className="py-1.5">{w.variant}</td>
                    <td className="num py-1.5 text-right">{w.spearman.toFixed(2)}</td>
                    <td className="num py-1.5 text-right">{w.top10_kept} of 10</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Block>

      <section id="coverage-score" className="scroll-mt-8">
        <Block title="Coverage">
          <p>
            The Coverage page sorts benchmarks into {(data.categories ?? []).length} areas of AI ability, such as coding,
            math and alignment, in four groups: Build, Act, Understand and Safety. The areas come from research run on 10
            December 2026. For each area, Claude Code agents read lab model cards, independent evaluators&apos; sites and
            recent benchmark papers, listed the benchmarks in use and recorded how close their top scores are to the
            ceiling. Each benchmark on the list belongs to one area, set on its card.
          </p>
          <p>
            Each area has a status label from that research. Saturating means the main benchmarks are within about 15
            points of their ceiling or climbing fast toward it. Under-benchmarked means few good, open, widely used
            benchmarks exist. Well covered means several benchmarks are actively reported with good score data. The
            labels also weigh things the numbers can&apos;t see, such as private test sets or labs dropping a benchmark
            from their reports.
          </p>
          <p>Coverage is a score from 0 to 100, computed from the benchmarks on this list:</p>
          <p className="rounded-lg border border-line bg-page px-4 py-3 text-center font-mono text-[13px] text-fg">
            Coverage = (room left + quality + depth) ÷ 3
          </p>
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-line text-[12px] text-muted">
                <th className="py-2 pr-4 font-medium">Part</th>
                <th className="py-2 font-medium">Score</th>
              </tr>
            </thead>
            <tbody className="align-top">
              <tr className="border-b border-line">
                <td className="whitespace-nowrap py-2.5 pr-4 text-fg">Room left</td>
                <td className="py-2.5">
                  The highest Headroom among the area&apos;s benchmarks. Low when every benchmark in the area is near its
                  ceiling. A benchmark without a Headroom score counts as having no room left.
                </td>
              </tr>
              <tr className="border-b border-line">
                <td className="whitespace-nowrap py-2.5 pr-4 text-fg">Quality</td>
                <td className="py-2.5">The area&apos;s best Rating.</td>
              </tr>
              <tr className="border-b border-line">
                <td className="whitespace-nowrap py-2.5 pr-4 text-fg">Depth</td>
                <td className="py-2.5">
                  How many benchmarks have Headroom of 20 or more, up to three.
                  <span className="mt-2 grid max-w-sm grid-cols-[auto_repeat(4,minmax(0,1fr))] overflow-hidden rounded-md border border-line text-center text-[12px]">
                    <span className="bg-page py-1 pl-2.5 pr-3 text-left">
                      <span className="block text-muted">Benchmarks</span>
                      <span className="block font-medium text-fg">Depth</span>
                    </span>
                    {[["0", "0"], ["1", "33"], ["2", "67"], ["3+", "100"]].map(([n, v]) => (
                      <span key={n} className="border-l border-line py-1">
                        <span className="block text-muted">{n}</span>
                        <span className="num block font-medium text-fg">{v}</span>
                      </span>
                    ))}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          <p>An area with no benchmarks on the list scores 0.</p>
          <p>
            The chart can also show each area&apos;s Most headroom, which is room left on its own, its best Rating and
            the average Rating of its benchmarks. The table adds the number of benchmarks and their average Novelty. Each
            area&apos;s page splits Coverage into room left, quality and depth, and describes what the research found
            missing.
          </p>
          <p>
            Coverage reflects only the benchmarks on this list. An area can score low because good benchmarks for it
            didn&apos;t meet the inclusion rules below, or because they have too few public results for a Headroom score.
          </p>
        </Block>
      </section>

      <Block title="Data sources">
        <p>
          The six rubric parts read from the paper and code come from Claude Code sessions, one per benchmark. Headroom,
          Reliable and Novelty need per-model scores. {withEpoch.length} benchmarks have them in Epoch AI&apos;s public
          data. For the rest, and for benchmarks Epoch covers thinly, agents collected scores from official leaderboards,
          published result files, independent evaluators and model cards, with a source link for each number:{" "}
          {nCollected.toLocaleString("en-US")} scores across {withCollected.length} benchmarks.
        </p>
        <p>
          A collected score is matched to a model in Epoch&apos;s list only when it is clearly the same model and
          version, so it can be placed on the same strength scale. When a source lists several effort settings of one
          model, the best one is kept. When an independent evaluator and the lab both report a score, the
          evaluator&apos;s is used. Each benchmark&apos;s page lists its sources and the setting used.
        </p>
      </Block>

      <Block title="Fallback methods">
        <p>
          Each number uses the preferred method when the data allows it and a fallback otherwise. Each benchmark&apos;s
          page says which method produced its numbers.
        </p>
        <div className="mt-2">
          <MethodRow label="Headroom: difficulty curve" count={by("headroom", "curve").length}>
            The preferred method, described under Headroom above. It needs at least ten models matched to Epoch&apos;s
            list.
          </MethodRow>
          <MethodRow label="Headroom: best reported score" count={by("headroom", "best score").length} bs={by("headroom", "best score")}>
            Too few models for the curve, so Headroom is the room left above the best reported score, measured from
            where random guessing lands.
          </MethodRow>
          <MethodRow label="Headroom: arenas" count={by("headroom", "arena").length} bs={by("headroom", "arena")}>
            Elo ratings have no ceiling, so Headroom measures how clearly the leaders are separated, from how often the
            top model would beat the fifth-best. A 50% win rate scores 0 and 75% or more scores 100.
          </MethodRow>
          <MethodRow label="Reliable: published error bars" count={relPublished.length}>
            The preferred method, using each model&apos;s published error bar.
          </MethodRow>
          <MethodRow label="Reliable: error bars from question count" count={relEstimated.length} bs={relEstimated}>
            No published error bars, so each score&apos;s error bar is estimated from the number of questions as
            √(p(1−p)/n). That leaves out run-to-run randomness, so the estimate runs a little small.
          </MethodRow>
          <MethodRow label="Reliable: question count only" count={by("reliable", "item count").length} bs={by("reliable", "item count")}>
            A known question count but too few scores. The smallest difference that many questions can detect is
            compared with the typical gain from one record score to the next, measured on benchmarks where that gain is
            known.
          </MethodRow>
          <MethodRow label="Reliable: scatter around the curve" count={by("reliable", "scatter").length} bs={by("reliable", "scatter")}>
            No error bars and no question count. Noise is estimated from how far scores scatter around the difficulty
            curve. That scatter includes real differences between models, so it overstates noise and the score errs low.
          </MethodRow>
          <MethodRow label="Reliable: arenas" count={by("reliable", "arena").length} bs={by("reliable", "arena")}>
            Uses the published Elo ratings and their error bars directly, since none of the Reliable measurements depend
            on units.
          </MethodRow>
          <MethodRow label="Novelty: score overlap" count={by("novelty", "data").length}>
            The preferred method, described under Novelty above. It needs at least ten models shared with an earlier
            benchmark.
          </MethodRow>
          <MethodRow label="Novelty: grading method and task type" count={by("novelty", "catalog").length} bs={by("novelty", "catalog")}>
            Too few shared models to compare scores, so the benchmark&apos;s grading methods and kind of task are
            compared with earlier benchmarks in the same area that still have room left. A close sibling costs at most 60
            points and a different method in the same area costs much less. A benchmark with no earlier sibling counts
            as original.
          </MethodRow>
        </div>
      </Block>

      <Block title="Scales">
        <p>
          Ratings assume a score between 0 and 1 where higher is better. Percentages are divided by 100. Scores that
          count failures, such as a harm or cheating rate, are flipped so that higher is better: <Names bs={flipped} />. Net scores from −1 to 1
          are mapped onto 0 to 1: <Names bs={netScored} />. Elo ratings use the arena methods above.
        </p>
      </Block>

      <Block title="Inclusion rules">
        <p>
          A benchmark stays on the list only if it has standing and adds something. Standing means a frontier lab
          reported it, an independent evaluator tracks it, it was peer-reviewed at a major venue and others use it, or it
          comes from an established group and has uptake. A benchmark made by one person needs one of the first two.
          Adding something means it tests a skill, or tests it in a way, that earlier benchmarks don&apos;t, or it is the
          successor that fixes a saturated or broken one. Two reviewers checked all{" "}
          {data.benchmarks.length + dropped.length} candidates against these rules with sources, and each
          benchmark&apos;s page gives the reasons.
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

      <Block title="Decisions made by hand">
        <p>Decisions about single benchmarks that the general rules don&apos;t cover. Each also appears on the benchmark&apos;s page.</p>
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
          Each benchmark&apos;s description is quoted word for word from its own source where possible, with a link.{" "}
          {quoted.length} come from papers, official repositories or project pages. The rest are in our own words because
          no usable original text exists: <Names bs={ownWords} />.
        </p>
      </Block>

      <Block title="Missing numbers">
        {gaps.length ? (
          <ul className="space-y-2">
            {gaps.map(({ b, label, why }) => (
              <li key={b.slug + label}>
                <Link href={`/b/${b.slug}/`} className="font-medium text-fg underline decoration-line-2 underline-offset-2">
                  {b.name}
                </Link>{" "}
                ({label}){why && `: ${why}`}
              </li>
            ))}
          </ul>
        ) : (
          <p>None. Every rubric part has a number for every benchmark.</p>
        )}
      </Block>

      <Block title="Audits">
        <p>
          Claude Code reads each benchmark&apos;s code and paper and marks every checklist item pass, fail, not shown or
          not applicable. Each pass or fail cites a file and line range, a paper section or a web page, and a script
          confirms that every cited file and line exists. A shortcut check marked not applicable needs evidence too,
          since it would otherwise drop out of the shortcut penalty. Benchmarks are re-audited when their code changes.
        </p>
        <p>
          Each audit runs in an empty folder holding only that benchmark&apos;s repository, paper and audit file, so the
          auditor can&apos;t see earlier verdicts or other benchmarks&apos; results. The audit records the Claude Code
          version, the models used, a hash of the paper text and the cost. An audit that stops before every check has a
          verdict is discarded.
          {data.support_check && (
            <>
              {" "}
              A second session, using a different model, then opens the cited sources for every pass,{" "}
              {data.support_check.checked} across {data.support_check.benchmarks} audits, and checks that they show what
              the verdict claims. {data.support_check.unsupported} did not, and those were changed to not shown, so a
              pass earns credit only when a second reader confirmed its source.
            </>
          )}{" "}
          Code and verdicts are public on{" "}
          <a href="https://github.com/karthikcsq/bench-bench" className="underline underline-offset-4">
            GitHub
          </a>
          , where issues are the place to dispute a verdict.
        </p>
      </Block>

      <Block title="Second audit">
        <p>
          To measure how far the audits can be trusted, Codex (GPT-6.2) audited{" "}
          {data.checklist_quality?.agreement_benchmarks ?? 15} benchmarks again without seeing the first verdicts. A third
          reviewer settled each disagreement against the cited evidence and recorded whether one auditor had missed
          something or the check&apos;s wording allowed both readings. Checks worded loosely enough to cause disagreement
          were rewritten, and both auditors audited them again. The two auditors now agree on{" "}
          {data.checklist_quality?.agreement != null ? Math.round(data.checklist_quality.agreement * 100) : "–"}% of{" "}
          {data.checklist_quality?.agreement_n ?? 0} verdicts.
        </p>
        {data.disagreement_causes && (
          <p>
            Of the {Object.values(data.disagreement_causes.causes).reduce((a, b) => a + b, 0)} first-round
            disagreements, {data.disagreement_causes.causes.wording ?? 0} came from wording that allowed both readings,{" "}
            {data.disagreement_causes.causes.evidence ?? 0} from one auditor missing evidence the other found, and{" "}
            {data.disagreement_causes.causes.strictness ?? 0} from one auditor applying a check more strictly. The
            reviewer sided with Claude {data.disagreement_causes.right.auditor_1 ?? 0} times and Codex{" "}
            {data.disagreement_causes.right.auditor_2 ?? 0} times.
          </p>
        )}
        <p>
          Two reading rules came out of this. Checks about what was done, measured or reported credit only the
          benchmark&apos;s own paper, documentation, repository, or official site or leaderboard; outside studies can show a
          flaw but don&apos;t earn a pass. Adoption checks are the exception, since they are about use by others. And a
          check that starts with a condition (&quot;If the benchmark uses a judge&quot;) is not applicable when the
          condition doesn&apos;t hold.
        </p>
        <p>
          The checklist is itself scored on the{" "}
          <Link href="/findings/#checklist-quality" className="underline underline-offset-4">
            Findings page
          </Link>
          : each check should apply to enough benchmarks, separate them, be settled by public evidence and get the same
          verdict from both auditors, and its passes should hold up against the code.
        </p>
      </Block>

      {data.repeat_runs && (
        <Block title="Repeated runs">
          <p>
            To see how much one audit depends on chance, {data.repeat_runs.benchmarks} benchmarks drawn at random (seed{" "}
            {data.repeat_runs.seed}) were audited twice more with the same auditor, prompt and repository commit. The two
            runs gave the same verdict on {Math.round((data.repeat_runs.same_status ?? 0) * 100)}% of{" "}
            {data.repeat_runs.checks} checks, and agreed on whether a check earns credit{" "}
            {Math.round((data.repeat_runs.same_credit ?? 0) * 100)}% of the time. The Rating moved by{" "}
            {Math.round((data.repeat_runs.mean_spread ?? 0) * 100)} points on average and{" "}
            {Math.round((data.repeat_runs.max_spread ?? 0) * 100)} at most.
          </p>
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="py-1.5 font-normal">Benchmark</th>
                <th className="py-1.5 text-right font-normal">Same verdict</th>
                <th className="py-1.5 text-right font-normal">Ratings</th>
              </tr>
            </thead>
            <tbody>
              {data.repeat_runs.rows.map((r) => (
                <tr key={r.slug} className="border-b border-line/60">
                  <td className="py-1.5">
                    <Link href={`/b/${r.slug}/`} className="hover:underline">
                      {data.benchmarks.find((b) => b.slug === r.slug)?.name ?? r.slug}
                    </Link>
                  </td>
                  <td className="num py-1.5 text-right">{Math.round(r.same_status * 100)}%</td>
                  <td className="num py-1.5 text-right">
                    {r.ratings.map((x) => (x == null ? "–" : Math.round(x * 100))).join(" and ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>
      )}

      {data.instrument && (
        <Block title="Testing the instrument">
          {data.instrument.human && (
            <p>
              People have scored some of the same benchmarks against the same requirements: the authors of the Agentic
              Benchmark Checklist on {data.instrument.human.benchmarks - 1} agentic benchmarks and BetterBench on GPQA. On
              the {data.instrument.human.decided} verdicts both made, Bench-Bench&apos;s auditor agrees with them{" "}
              {pct(data.instrument.human.agreement.share)} of the time (range {pct(data.instrument.human.agreement.ci[0])}{" "}
              to {pct(data.instrument.human.agreement.ci[1])}).
              {data.instrument.human_review && (
                <>
                  {" "}
                  A reviewer from a different model family (Codex) checked each of the{" "}
                  {data.instrument.human_review.reviewed} disagreements against the sources. It found the auditor wrong{" "}
                  {data.instrument.human_review.auditor_error} times, the human verdict wrong{" "}
                  {data.instrument.human_review.human_error} times, the benchmark changed since the human review{" "}
                  {data.instrument.human_review.benchmark_changed} times, and the two requirements worded differently{" "}
                  {data.instrument.human_review.wording} times. That puts the auditor&apos;s error rate at about{" "}
                  {pct(data.instrument.human?.auditor_error_rate ?? 0)} of {data.instrument.human?.comparable} comparable
                  verdicts. Its errors were re-examined and corrected.
                </>
              )}
            </p>
          )}
          {data.instrument.second_shortcut && (
            <p>
              Shortcut checks can halve a Rating, so each one is audited twice. Codex audits them blind for every
              benchmark from the code and paper alone, without network access, so it can&apos;t see the first verdicts.
              The two auditors agreed on {data.instrument.second_shortcut.agree} of{" "}
              {data.instrument.second_shortcut.checks}. A third session settled the other{" "}
              {data.instrument.second_shortcut.settled} from the sources, siding with Claude{" "}
              {data.instrument.second_shortcut.sided_with.claude ?? 0} times, Codex{" "}
              {data.instrument.second_shortcut.sided_with.codex ?? 0} times and neither{" "}
              {data.instrument.second_shortcut.sided_with.neither ?? 0} times.
            </p>
          )}
          {data.instrument.fail_check && (
            <p>
              Fails are checked too. A second session re-read the sources behind {data.instrument.fail_check.checked}{" "}
              randomly drawn fail verdicts on {data.instrument.fail_check.benchmarks} benchmarks;{" "}
              {data.instrument.fail_check.unsupported} ({pct(data.instrument.fail_check.rate ?? 0)}) did not hold up
              and were re-examined.
            </p>
          )}
          {data.instrument.na_check && (
            <p>
              A check marked not applicable leaves the score, so a wrong one inflates it. A second session re-checked
              all {data.instrument.na_check.checked} such verdicts on {data.instrument.na_check.benchmarks} benchmarks;{" "}
              {data.instrument.na_check.unsupported} ({pct(data.instrument.na_check.rate ?? 0)}) could not be confirmed
              and now count as not shown.
            </p>
          )}
          {data.instrument.heldout && (
            <p>
              A private set of {data.instrument.heldout.benchmarks} small benchmarks, written for this test and never
              published, has known flaws planted in them alongside protections that work. The auditor caught{" "}
              {data.instrument.heldout.caught} of {data.instrument.heldout.planted} planted flaws and raised{" "}
              {data.instrument.heldout.control_false_alarms} false alarms on {data.instrument.heldout.control_checks}{" "}
              working protections. A hash of each set is published in research/heldout-commitment.json so it can be
              revealed and checked later.
              {data.instrument.heldout_keys && (
                <>
                  {" "}
                  Codex reviewed the {data.instrument.heldout_keys.entries} answer-key entries against the sets and judged{" "}
                  {data.instrument.heldout_keys.correct} correct, {data.instrument.heldout_keys.ambiguous} ambiguous and{" "}
                  {data.instrument.heldout_keys.wrong} wrong; the disputed ones are left out of the counts above.
                </>
              )}
              {(() => {
                const r1 = data.instrument.heldout?.by_round?.["1"];
                const r2 = data.instrument.heldout?.by_round?.["2"];
                const acc = data.instrument.heldout_items?.accuracy_by_round?.["2"];
                if (!r1 || !r2) return null;
                const pctOf = (x: number | null | undefined) => (x === null || x === undefined ? "–" : `${Math.round(x * 100)}%`);
                return (
                  <>
                    {" "}
                    The first {r1.benchmarks} sets were too easy: every auditor model got every entry right. A second
                    round of {r2.benchmarks} sets was written by Codex from a private brief asking for flaws that only
                    show when code is followed across files, claims in the paper that the code contradicts, and decoys
                    that look wrong but are handled elsewhere. Each claimed flaw comes with a script that demonstrates it.
                    On these the auditor caught {r2.caught} of {r2.planted} planted flaws with{" "}
                    {r2.control_false_alarms} false alarms on {r2.control_checks} working protections.
                    {acc && (
                      <>
                        {" "}
                        Opus got {pctOf(acc.opus)} of the second round&apos;s entries right and Sonnet{" "}
                        {pctOf(acc.sonnet)}. Codex got {pctOf(acc.codex)}, but it also wrote these sets. The few misses
                        are real: one auditor did not trace a fixed release seed that puts the correct option at B on
                        half the items. Even the harder sets separate auditors only slightly.
                      </>
                    )}
                  </>
                );
              })()}
            </p>
          )}
          {data.instrument.auditor_power && Object.keys(data.instrument.auditor_power).length > 0 && (
            <p>
              These tests can only tell auditor models apart by so much. At 80% power,{" "}
              {Object.entries(data.instrument.auditor_power)
                .map(([k, v]) => `the ${v.tasks} ${k} detect a ${Math.round((v.detectable_gap ?? 0) * 100)}-point gap in accuracy`)
                .join(", ")}
              ; a smaller difference between auditors would need more tasks.
            </p>
          )}
          {data.instrument.completion && (
            <p>
              {data.instrument.completion.sessions_ok} of {data.instrument.completion.audit_sessions} logged audit sessions
              finished without error. Within finished audits, {pct(data.instrument.completion.partial_mean_decided ?? 0)} of
              checks got a decided verdict on average (lowest {pct(data.instrument.completion.partial_min_decided ?? 0)});
              the rest are not shown and earn no credit.
            </p>
          )}
          {data.instrument.baselines && (
            <p>
              Trivial auditors give these average Ratings: every check passing{" "}
              {Math.round((data.instrument.baselines["every check pass"] ?? 0) * 100)}, every check failing{" "}
              {Math.round((data.instrument.baselines["every check fail"] ?? 0) * 100)}, a coin flip{" "}
              {Math.round((data.instrument.baselines["coin flip"] ?? 0) * 100)}. Real audits average{" "}
              {Math.round((data.instrument.baselines["real audits"] ?? 0) * 100)}. A coin-flip auditor&apos;s ranking
              correlates with the real one at only{" "}
              {(data.instrument.baselines["coin flip rank correlation with real"] ?? 0).toFixed(2)}.
            </p>
          )}
          {data.instrument.precision && (
            <p>
              A typical Rating range is {Math.round(data.instrument.precision.min_detectable_difference * 100)} points
              wide, so two Ratings need to be about that far apart before the difference means much. With a quarter of
              the checks the range would be{" "}
              {Math.round(data.instrument.precision.by_checks[0].median_width * 100)} points wide and with half{" "}
              {Math.round(data.instrument.precision.by_checks[1].median_width * 100)}, which is why every check is kept.{" "}
              {pct(data.instrument.precision.pairs_separated)} of benchmark pairs have ranges that don&apos;t overlap.
            </p>
          )}
          {data.instrument.auditors && (
            <p>
              On the {data.instrument.auditors.benchmarks} benchmarks Codex audited in full, its verdicts give Ratings
              that differ from Claude&apos;s by {Math.round(data.instrument.auditors.mean_gap * 100)} points on average
              and {Math.round(data.instrument.auditors.max_gap * 100)} at most, before disagreements were settled.
              {data.instrument.cheap_mode && (
                <>
                  {" "}
                  A cheaper mode, the same audit run by Claude Sonnet at about a third of the cost, matches the full
                  audit on {pct(data.instrument.cheap_mode.same_status)} of verdicts on{" "}
                  {data.instrument.cheap_mode.benchmarks} benchmarks and moves Ratings by{" "}
                  {Math.round(data.instrument.cheap_mode.mean_gap * 100)} points on average.
                </>
              )}
            </p>
          )}
          {data.instrument.prompt_variant && (
            <p>
              Rewording the audit prompt and reversing the order of the checklist, on the same{" "}
              {data.instrument.prompt_variant.benchmarks} benchmarks, kept{" "}
              {pct(data.instrument.prompt_variant.same_status)} of verdicts and moved Ratings by{" "}
              {Math.round(data.instrument.prompt_variant.mean_gap * 100)} points on average.
            </p>
          )}
          {data.instrument.cost && data.instrument.cost.full_run_usd && (
            <p>
              One full run of the first audit costs about ${Math.round(data.instrument.cost.full_run_usd)} with Claude Opus
              (${data.instrument.cost.mean_per_benchmark_usd} per benchmark on average, from the spend recorded in{" "}
              {data.instrument.cost.benchmarks_recorded} audits); the second audit, support and claim checks add sessions
              on top.
            </p>
          )}
          {data.instrument.sample_size && (
            <p>
              With {data.instrument.sample_size.rows[2].benchmarks} benchmarks the median Rating is known to within a
              range {Math.round(data.instrument.sample_size.rows[2].median_range_width * 100)} points wide; with 45 it
              would be {Math.round(data.instrument.sample_size.rows[1].median_range_width * 100)} and with 20,{" "}
              {Math.round(data.instrument.sample_size.rows[0].median_range_width * 100)}.
            </p>
          )}
          {data.instrument.clustered && (
            <p>
              Checks on one benchmark share a repository and paper, so agreement rates are given with ranges from
              resampling whole benchmarks: the two auditors{" "}
              {pct(data.instrument.clustered.auditor_agreement.ci[0])} to{" "}
              {pct(data.instrument.clustered.auditor_agreement.ci[1])}, repeated runs{" "}
              {pct(data.instrument.clustered.repeat_agreement.ci[0])} to{" "}
              {pct(data.instrument.clustered.repeat_agreement.ci[1])}, documented claims holding up in code{" "}
              {pct(data.instrument.clustered.claims_held.ci[0])} to {pct(data.instrument.clustered.claims_held.ci[1])}.
            </p>
          )}
          {data.instrument.bias && (
            <p>
              Ratings don&apos;t follow paper length (rank correlation{" "}
              {data.instrument.bias.paper_words_spearman.toFixed(2)} over {data.instrument.bias.paper_benchmarks}{" "}
              benchmarks). Only {data.instrument.bias.anthropic_benchmarks} rated benchmarks were built by Anthropic,
              which makes Claude, the auditor; they score{" "}
              {Math.round(Math.abs(data.instrument.bias.anthropic_gap ?? 0) * 100)} points{" "}
              {(data.instrument.bias.anthropic_gap ?? 0) >= 0 ? "above" : "below"} the rest, a gap chance alone produces
              {" "}{pct(data.instrument.bias.anthropic_gap_p ?? 0)} of the time.
            </p>
          )}
          {data.instrument.contamination && (
            <p>
              The auditor models have not seen Bench-Bench&apos;s verdicts: asked with no tools, neither recalled the
              canary string, and they claimed to remember {data.instrument.contamination.verdicts_claimed} of{" "}
              {data.instrument.contamination.verdicts_asked} published verdicts. Audit sessions can&apos;t fetch
              Bench-Bench&apos;s repository, and every audit is dated, so Ratings made after a model&apos;s training cutoff
              can be told apart.
              {data.instrument.cohorts && data.instrument.cohorts.after_n > 0 && (
                <>
                  {" "}
                  The {data.instrument.cohorts.after_n} benchmarks released after the auditor&apos;s training cutoff
                  average {Math.round((data.instrument.cohorts.after_mean ?? 0) * 100)}, against{" "}
                  {Math.round((data.instrument.cohorts.before_mean ?? 0) * 100)} for the{" "}
                  {data.instrument.cohorts.before_n} released before it.
                </>
              )}
            </p>
          )}
          {data.instrument.trivial_validation && (
            <p>
              Trivial auditors don&apos;t get through. An audit that passes every check citing the README, or fails every
              check the same way, is rejected by the validator on all{" "}
              {data.instrument.trivial_validation["every check pass, citing the README"]?.of} benchmarks, because no
              single source may be the only evidence for more than eight verdicts. Every audit is also scanned for signs
              of gaming the rules, such as one source pasted behind many verdicts, notes copied across checks, or a whole
              rubric part waved off as not applicable, and flagged audits are re-examined.
            </p>
          )}
          <p>
            An audit whose session fails or whose output is rejected is not dropped: the benchmark stays on the list with
            every check counted as not shown, which scores well below a coin-flip auditor.
          </p>
          <p>
            The environment is pinned: one Claude Code release, explicit model versions, and a Dockerfile that fixes every
            tool version. Every page an auditor reads, cited or not, is logged and saved to the Wayback Machine near the
            audit date. Sessions that fail on rate limits or server errors are retried with backoff, and failed page loads
            are retried before a citation counts as dead. Auditors read a benchmark&apos;s git history only through a
            read-only command confined to its repository. A published audit can be replayed on its stored commit with
            every web page served from the archive as of the audit date and web search off.
            {data.instrument.replay && data.instrument.replay.rows.length > 0 && (
              <>
                {" "}
                Replays of {data.instrument.replay.benchmarks} audits, {data.instrument.replay.benchmarks - 1} of them a
                seeded random sample, matched the published verdicts on{" "}
                {pct(data.instrument.replay.rows.reduce((a, r) => a + r.same_status, 0) / data.instrument.replay.rows.length)}{" "}
                of checks
                {data.instrument.replay.mean_rating_gap != null &&
                  ` and moved Ratings by ${Math.round(data.instrument.replay.mean_rating_gap * 100)} points on average`}
                . A replay repeats only the first audit; the published verdicts also went through the second audit and
                the support, not-applicable and claim checks, which accounts for part of the difference.
              </>
            )}
          </p>
        </Block>
      )}

      <Block title="Probes">
        <p>
          For {data.benchmarks.filter((b) => b.probes.length > 0).length} benchmarks with public items and answer keys,
          answers that make no attempt at the task are run through the benchmark&apos;s own answer checker: an empty
          answer, a refusal, &quot;N/A&quot;, every option at once, the same letter every time, the longest option, or
          doing nothing in an agent task. No model is called. A probe that scores at least 5 points above chance, and
          beyond its error bar, is an exploit and lowers Grading and the Rating. A smaller edge, usually from an uneven
          answer key, is shown as skew and not scored.
        </p>
        {data.claim_check && (
          <p>
            Claims are probed too. A pass in Grading, Tasks, Reproducible or Leak-proof that cites only the
            benchmark&apos;s paper or documentation is handed to a second session (Claude Sonnet), which reads the
            repository&apos;s code and data to see whether they do what the documents say. Of{" "}
            {data.claim_check.tested} such claims across {data.claim_check.benchmarks} benchmarks with a repository,{" "}
            {data.claim_check.confirmed ?? 0} were confirmed and now cite the code, {data.claim_check.contradicted ?? 0}{" "}
            were contradicted by it and became fails, and {data.claim_check.absent ?? 0} described steps the code
            doesn&apos;t carry out and became not shown. The other {data.claim_check.outside ?? 0} can&apos;t be tested
            from code, such as how annotators were trained, and keep their pass. {data.claim_check.no_repo} documented
            claims on benchmarks with no public repository stay untested. A check whose tested passes hold up less than
            80% of the time is marked weak on the{" "}
            <Link href="/findings/#checklist-quality" className="underline underline-offset-4">
              Findings page
            </Link>
            .
          </p>
        )}
      </Block>

      {/* SELF-AUDIT START */}
      {/* Numbers from results/bench-bench/ (Claude) and review/independent/bench-bench.json (Codex), audits of version 0.7.0. */}
      <Block title="Self-audit">
        <p>
          Bench-Bench is audited with its own checklist, treating each rated benchmark as one item and the model auditor
          as the grader. Each audit runs on a copy with every earlier self-audit verdict removed. The first self-audit,
          before the repository was public, passed 17 of 67 checks for a Rating of 26. After each round of fixes a fresh
          audit found what was still wrong, and that was fixed in turn. Codex&apos;s audit of 0.5.0 gave 43 because two
          shortcut checks failed; both were fixed in 0.6.0. Claude&apos;s audit of 0.6.0 found that a withheld grader
          escaped the shortcut factor, fixed in 0.7.0.
        </p>
        <p>
          On 0.7.0, the Claude audit passed 56 of 67 decided checks for a Rating of 69 (range 37 to 82). Codex, auditing
          blind without network access, passed 51 of 66 for 70 (range 60 to 80). Either would place it first of 90; the
          median benchmark scores 33. The ranges are wide, and they overlap with those of several benchmarks near the top.
        </p>
        <p>
          Claude fails one shortcut check. A pass that rests only on a benchmark&apos;s own documents earns half credit,
          so a benchmark can still gain some credit by describing practices it doesn&apos;t follow. Giving such passes no
          credit would close that, at the cost of crediting no human review process unless its records are released. We
          keep half credit and list the ways a benchmark can back such a claim instead.
          Most other fails need outside people or time: nobody outside the project uses or cites Bench-Bench yet, no
          person has rechecked a fresh sample of verdicts, verdicts are public plain text, and the rated benchmarks are
          existing public ones rather than new items. Plain-text verdicts are a choice: readable verdicts that anyone can
          check matter more here than keeping them out of training data, and the private held-out tests measure the
          auditor in a way training data can&apos;t reach.
        </p>
      </Block>
      {/* SELF-AUDIT END */}

      <Block title="Name">
        <p>
          Bench-Bench is unrelated to BenchBench by Perlitz et al. (2024, arXiv 2407.13696), an IBM tool that checks
          whether benchmarks agree with each other.
        </p>
      </Block>

      <Block title="Limits">
        <p>
          Models make and settle the checks. The human comparison covers 11 benchmarks whose human reviews date from 2024
          and 2025, and nobody has yet reviewed a fresh random sample of verdicts by hand.
        </p>
        <p>
          A Rating range spans about{" "}
          {Math.round((data.instrument?.precision?.min_detectable_difference ?? 0.2) * 100)} points, so most pairs of
          benchmarks can&apos;t be told apart; the order of the top and bottom of the list is more reliable than the order
          in the middle.
        </p>
        <p>Headroom and Novelty need public results for at least ten models, which many agentic benchmarks lack.</p>
        <p>
          Novelty compares models released from 2023 to today. Benchmarks may disagree more when only frontier models are
          compared.
        </p>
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
