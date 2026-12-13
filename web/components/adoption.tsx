import { axisOf, points } from "@/lib/explain";
import type { Benchmark, AxisScore } from "@/lib/types";

type Evidence = {
  as_of: string;
  total: number;
  matched: number;
  newest: string | null;
  released: string | null;
  age_days: number | null;
  recency: number | null;
  coverage: number | null;
  frontier: { name: string; tested: boolean }[];
};

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

export function ModelCoverage({
  b,
  compact = false,
  example = false,
}: {
  b: Benchmark;
  compact?: boolean;
  example?: boolean;
}) {
  const evidence: Evidence | undefined = axisOf(b, "usefulness")?.detail.adoption;
  if (!evidence) return null;
  const { as_of, matched, total, newest, released, age_days, recency, coverage, frontier } = evidence;
  const terminal = b.slug === "terminal-bench";
  const tested = frontier.filter((m) => m.tested).length;
  const fraction = matched && frontier.length ? tested + " of " + frontier.length : "Unknown";
  const publication = b.findings.find((f) => f.id === "U.6")?.status;
  const recent = publication === "pass" ? "Yes" : publication === "fail" ? "No" : "Unverified";
  if (compact)
    return (
      <a className="model-summary" href="#usefulness">
        <span>
          Newest matched release <strong>{released ? date(released) : "Unknown"}</strong>
        </span>
        <span>
          Frontier coverage{" "}
          <strong>
            {fraction}
            {coverage == null && frontier.length > 0 ? " · unscored" : ""}
          </strong>
        </span>
        <span>Adoption →</span>
      </a>
    );
  return (
    <section className="model-coverage" id="model-coverage">
      <div className="coverage-stats">
        <div>
          <span>New results in six months</span>
          <strong>
            <a href={example ? `/b/${b.slug}/#check-U.6` : "#check-U.6"}>{recent}</a>
          </strong>
          <small>{b.audited_at ? "Audited " + date(b.audited_at) : "At audit"}</small>
        </div>
        <div>
          <span>Newest matched model</span>
          <strong>{newest ?? "Unknown"}</strong>
          <small>
            {released ? "Released " + date(released) + " · " + age_days + " days before snapshot" : "No dated match"}
          </small>
        </div>
        <div>
          <span>{terminal ? "Frontier coverage on 2.0" : "Frontier coverage"}</span>
          <strong>{fraction}</strong>
          <small>{coverage == null ? "Excluded from score" : "Leading models with results"}</small>
        </div>
      </div>
      {matched > 0 && frontier.length > 0 && (
        <ul>
          {frontier.map(({ name, tested }) => (
            <li key={name}>
              <span>{name}</span>
              <strong className={tested ? "text-pass" : "text-muted"}>
                {tested ? "Result found" : terminal ? "Unconfirmed on 2.0" : "Unconfirmed"}
              </strong>
            </li>
          ))}
        </ul>
      )}
      {terminal && (
        <p>Version 2.0 uses a different task set. <a href="/b/terminal-bench-4-1/#usefulness">See 4.1 results →</a></p>
      )}
      <p>
        {matched} of {total} results matched dated models on {date(as_of)}. Release dates describe the models. Run dates
        may differ.
      </p>
      {recency == null ? (
        <p>Too few dated matches to score model recency or coverage.</p>
      ) : (
        coverage == null && (
          <p>Fewer than three eligible models in this area. Only recency enters the score alongside the checklist.</p>
        )
      )}
      {!example && <a href="/method/#adoption-method">How we select frontier models →</a>}
    </section>
  );
}

export function AdoptionMath({ axis, credit, total }: { axis: AxisScore; credit: number; total: number }) {
  const d = axis.detail;
  const e: Evidence | undefined = d.adoption;
  if (!e || !d.model_weight || axis.score == null) return null;
  return (
    <div>
      <p>
        Checklist {credit}/{total}
        {e.recency != null && " · Model recency " + Number(e.recency.toFixed(2)) + "/1"}
        {e.coverage != null && " · Frontier coverage " + Number((2 * e.coverage).toFixed(2)) + "/2"}
      </p>
      <p className="formula">
        Adoption = 100 × ({credit} + {Number(d.model_credit.toFixed(2))}) ÷ {total + d.model_weight} ≈{" "}
        {points(axis.score)}
      </p>
    </div>
  );
}
