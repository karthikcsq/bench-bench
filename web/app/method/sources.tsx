import type { Leaderboard } from "@/lib/types";
import { groupColor } from "@/lib/categories";
import { coverageScore, ENOUGH, ROOMY } from "@/lib/coverage";
import { points } from "@/lib/explain";
import { Example, Fold, Linkified, Meter, NextLink, Stats } from "@/components/reader-parts";
import { Names } from "./measures";

const repo = "https://github.com/karthikcsq/bench-bench";

const SOURCES = [
  { name: "Agentic Benchmark Checklist", by: "Zhu et al., NeurIPS 2025", href: "https://arxiv.org/abs/2507.02825" },
  { name: "BetterBench", by: "Reuel et al., NeurIPS 2024", href: "https://arxiv.org/abs/2411.12990" },
  { name: "Measuring What Matters", by: "Bean et al., 2025", href: "https://arxiv.org/abs/2511.04703" },
  { name: "Benchmark data", by: "Epoch AI, CC BY 4.0", href: "https://epoch.ai/benchmarks" },
  {
    name: "A Rosetta Stone for AI Benchmarks",
    by: "Ho et al., 2025 (difficulty scale used for Headroom)",
    href: "https://arxiv.org/abs/2512.00193",
  },
  { name: "Signal and Noise", by: "Heineman et al., 2025 (Reliable)", href: "https://arxiv.org/abs/2508.13144" },
  {
    name: "With Little Power Comes Great Responsibility",
    by: "Card et al., 2020 (Reliable)",
    href: "https://arxiv.org/abs/2010.06595",
  },
  {
    name: "Pervasive Label Errors in Test Sets",
    by: "Northcutt et al., 2021 (Tasks)",
    href: "https://arxiv.org/abs/2103.14749",
  },
  {
    name: "Lessons from the Trenches on Reproducible Evaluation",
    by: "Biderman et al., 2024 (Reproducible)",
    href: "https://arxiv.org/abs/2405.14782",
  },
];

export function Coverage({ data }: { data: Leaderboard }) {
  const area = data.categories?.find((c) => c.key === "coding") ?? data.categories?.[0];
  if (!area) return null;
  const { st, quality, room, depth, coverage, roomy } = coverageScore(data, area);
  return (
    <>
      <h2>How well is a field covered?</h2>
      <p className="lede">
        Coverage asks whether an area has useful benchmarks with room for models to improve. We average the strongest result
        for each component, up to 100 points.
      </p>
      <div className="worked-example">
        <h3>
          <a href={`/coverage/${area.key}/`}>{area.label}</a>
        </h3>
        <Meter label="Room left" value={room} color={groupColor(area.group)} text={points(room)} />
        <Meter label="Quality" value={quality} color={groupColor(area.group)} text={points(quality)} />
        <Meter label="Depth" value={depth} color={groupColor(area.group)} text={points(depth)} />
        <p className="formula">
          Coverage = ({points(room)} + {points(quality)} + {points(depth)}) ÷ 3 ≈ {points(coverage, 0)}
        </p>
      </div>
      <table className="reading-table">
        <thead>
          <tr>
            <th>Component</th>
            <th>What counts</th>
            <th>{area.label}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Room left</td>
            <td>Highest Headroom</td>
            <td>{st.roomiest && <a href={`/b/${st.roomiest.b.slug}/#discriminative_power`}>{st.roomiest.b.name}</a>}</td>
          </tr>
          <tr>
            <td>Quality</td>
            <td>Highest rating</td>
            <td>{st.best && <a href={`/b/${st.best.slug}/`}>{st.best.name}</a>}</td>
          </tr>
          <tr>
            <td>Depth</td>
            <td>
              Full credit at {ENOUGH} tests with Headroom of {ROOMY * 100} or more
            </td>
            <td>
              {roomy} of {st.bs.length} qualify
            </td>
          </tr>
        </tbody>
      </table>
      <section className="derivation" id="coverage-method" tabIndex={-1}>
        <h3>How we calculate coverage</h3>
        <div><h4>Measure depth</h4><div>
          <p>Count benchmarks with Headroom of at least {ROOMY * 100} points. Call that count n. We award equal increments up to {ENOUGH} qualifying tests, so adding more saturated tests cannot raise depth.</p>
          <p className="math">Depth = 100 × min(1, n / {ENOUGH})</p>
        </div></div>
        <div><h4>Combine the measures</h4><div>
          <p className="math">Coverage = (max Headroom + max Rating + Depth) / 3</p>
          <p>The best rating and most room can come from different tests. The result describes the field as a whole. It can overstate what any single test offers. A missing maximum counts as zero, as does an empty area. The result depends on our <a href="#selection">inclusion rules</a>.</p>
        </div></div>
      </section>
      <Fold title="Where do the area descriptions come from?">
        <p>
          On December 10, 2026, agents reviewed published evaluations, model releases and research papers across{" "}
          {data.categories?.length} areas. Each benchmark belongs to one area. Reviewers also considered gaps in public
          access and which benchmarks labs still use.
        </p>
        <p>
          “Saturating” means leading scores were within roughly 15 points of the ceiling or rising quickly.
          “Under-benchmarked” means few open, widely used tests met the need. “Well covered” indicates several active tests
          with usable scores.
        </p>
        <NextLink href={`${repo}/tree/main/research/categories`} external>
          Area research
        </NextLink>
      </Fold>
      <NextLink href="/coverage/">Compare areas</NextLink>
    </>
  );
}

export function Selection({ data }: { data: Leaderboard }) {
  const bs = data.benchmarks;
  const manual = bs.flatMap((b) => (b.decisions ?? []).filter((x) => x.topic === "Decision").map((d) => ({ b, ...d })));
  const ownWords = bs.filter((b) => !b.description_source?.startsWith("http"));
  return (
    <>
      <h2>Which benchmarks make the list?</h2>
      <p className="lede">
        We look for use outside the authors’ project and a reason to run this test alongside existing ones.
      </p>
      <Example>
        FrontierCode 2.0 uses maintainer-written requirements. A patch can pass a bug test and still fail a requirement for
        merging it. <a href="/b/frontiercode/#sources">See the evidence</a>.
      </Example>
      <Fold title="What counts as established use?" open>
        <p>
          A frontier lab can report the result or an independent evaluator can track it. We also consider peer review at a
          major venue followed by outside use, or work from an established group with evidence of uptake. A benchmark from a
          single author needs a lab report or independent tracking.
        </p>
      </Fold>
      <Fold title="How is this different from the Novelty score?">
        <p>
          We look at the tasks when choosing a benchmark. A new skill, a new way to test it or a successor that addresses a
          problem with an older test can qualify. <a href="#novelty">Novelty</a> then looks for overlap in the model results,
          using the task design only when the results are too sparse.
        </p>
      </Fold>
      <Fold title={`Excluded benchmarks (${data.dropped?.length ?? 0})`}>
        {data.dropped?.map((d) => (
          <p key={d.slug}>
            <strong>
              {d.name}
              {d.made_by && ` (${d.made_by})`}
            </strong>{" "}
            {d.reason}
          </p>
        ))}
      </Fold>
      <Fold title={`Individual decisions (${manual.length})`}>
        {manual.map(({ b, text, context }, i) => (
          <p key={i}>
            <a href={`/b/${b.slug}/#${context === "novelty" ? "novelty" : "sources"}`}>{b.name}</a> ·{" "}
            <Linkified text={text} />
          </p>
        ))}
      </Fold>
      <Fold title="Who wrote the descriptions?">
        <p>
          We wrote the question at the top of each report. Sources &amp; data includes the authors’ original wording on{" "}
          {bs.length - ownWords.length} reports. We summarized the following benchmarks ourselves.
        </p>
        <p>
          <Names bs={ownWords} anchor="#description" />
        </p>
      </Fold>
      <NextLink href={`${repo}/blob/main/research/selection.md`} external>
        Selection notes
      </NextLink>
    </>
  );
}

export function Sources({ data }: { data: Leaderboard }) {
  const bs = data.benchmarks;
  const withEpoch = bs.filter((b) => b.data?.sources.includes("Epoch AI"));
  const withCollected = bs.filter((b) => b.data?.sources.includes("collected"));
  const flipped = bs.filter((b) => b.decisions?.some((d) => d.topic === "Scale" && d.text.startsWith("Lower")));
  const net = bs.filter((b) => b.decisions?.some((d) => d.text.startsWith("Scores are net")));
  return (
    <>
      <h2>Where do the numbers come from?</h2>
      <p className="lede">
        We use published model results and audit each benchmark’s public materials. Each report includes the sources behind
        its verdicts.
      </p>
      <Stats
        entries={[
          ["Model results", bs.reduce((n, b) => n + (b.data?.n_scores ?? 0), 0).toLocaleString("en-US")],
          ["With Epoch scores", withEpoch.length],
          ["With collected scores", withCollected.length],
        ]}
      />
      <Fold title="How do you match results from different sources?">
        <p>
          Epoch AI provides model results under CC BY 4.0. For gaps we collect results from official leaderboards, release
          reports and independent evaluators. A benchmark can use both sources.
        </p>
        <p>
          We match model names and versions to Epoch. Where a source reports several effort levels, we keep the best result
          per model. Effort can differ from Epoch’s setting, which can affect comparisons.
        </p>
        <p>
          <a href="/b/frontiercode/#model-scores">FrontierCode 2.0</a> uses Cognition’s weighted scores. We exclude 1.1 and
          other harnesses to keep the versions separate.
        </p>
        <NextLink href={`${repo}/tree/main/research/scores`} external>
          Collected scores and source links
        </NextLink>
      </Fold>
      <section className="derivation" id="model-strength" tabIndex={-1}>
        <h3>How we estimate model strength</h3>
        <div><h4>Prepare the scores</h4><div>
          <p>Leave out the benchmark being rated. For each other benchmark j with at least eight observations, use the available fractional scores pᵢⱼ. Clip them to [0.01, 0.99] before taking log odds. Missing scores stay missing.</p>
          <p className="math">xᵢⱼ = ln(pᵢⱼ / (1 − pᵢⱼ))</p>
          <p>For example, 50% gives zero log odds. A score of 75% gives ln(3) ≈ 1.10.</p>
        </div></div>
        <div><h4>Fit one shared factor</h4><div>
          <p>Each model i gets one strength θᵢ. Each benchmark gets its own intercept μⱼ and slope aⱼ. Start with each model’s average deviation from the mean log odds of the tests it took.</p>
          <p className="math">Predicted xᵢⱼ = μⱼ + aⱼ θᵢ</p>
          <p>Hold strengths fixed and fit each line by minimizing the sum of squared errors plus 0.1 × (μⱼ² + aⱼ²). This penalty limits extreme coefficients. Hold the lines fixed and update each strength using only observed scores.</p>
          <p className="math">θᵢ = Σⱼ aⱼ(xᵢⱼ − μⱼ) / (0.1 + Σⱼ aⱼ²)</p>
          <p>After each update, center strengths at zero and scale to unit standard deviation when possible. Repeat for 200 iterations. A strength of 1 means one standard deviation above the average in this fit. A single factor can miss specialized abilities.</p>
          <NextLink href={`${repo}/blob/main/benchbench/metrics.py`} external>Calculation code</NextLink>
        </div></div>
      </section>
      <Fold title="How do you handle different scoring scales?">
        <p>
          We convert percentages to fractions. For error or harm rates, we subtract the rate from 1 so a larger score means
          better performance. <Names bs={flipped} anchor="#sources" />
        </p>
        <p>
          For net scores on a scale from −1 to 1, we add 1 and divide by 2. <Names bs={net} anchor="#sources" />
        </p>
        <p>
          Arenas without a fixed ceiling use a separate <a href="#discriminative_power">Headroom calculation</a>.
        </p>
      </Fold>
      <h3 className="mt-6 mb-3">Research and data</h3>
      <ul className="reference-list">
        {SOURCES.map((s) => (
          <li key={s.href}>
            <NextLink href={s.href} external>
              {s.name}
            </NextLink>
            <span>{s.by}</span>
          </li>
        ))}
      </ul>
      <div className="source-links">
        <NextLink href={`${repo}/blob/main/research/criteria.md`} external>
          Full bibliography
        </NextLink>
        <NextLink href={`${repo}/blob/main/REPRODUCE.md`} external>
          Reproduce the ratings
        </NextLink>
        <NextLink href={`${repo}/issues`} external>
          Dispute a verdict
        </NextLink>
      </div>
      <p className="note">
        Bench-Bench is separate from <a href="https://arxiv.org/abs/2407.13696">BenchBench by Perlitz et al.</a>, which
        studies agreement between benchmarks.
      </p>
    </>
  );
}
