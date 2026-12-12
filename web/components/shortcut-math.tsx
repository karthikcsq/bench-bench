import { gateFactor, percent, points } from "@/lib/explain";
import { Equation } from "./reader-parts";

// Use the same scale for the interactive example and published reports.
// A missing test is in the denominator, but never counts as a failed check.
export function ShortcutScale({
  share,
  threshold,
  label = "Checks without a failure",
}: {
  share: number;
  threshold: number;
  label?: string;
}) {
  return (
    <div
      className="shortcut-scale num"
      role="img"
      aria-label={`${label} · ${percent(share)}. No extra penalty at ${percent(threshold)} or higher.`}
    >
      <div className="scale-line" aria-hidden="true" data-stacked={share < 0.39 || share > threshold - 0.19}>
        <span className="scale-title">{label}</span>
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => (
          <span key={x} className="scale-tick" style={{ left: percent(x) }}>
            {percent(x)}
          </span>
        ))}
        <span className="scale-cutoff" style={{ left: percent(threshold) }}>
          <span>No penalty at {percent(threshold)}+</span>
        </span>
        <span className="scale-position" style={{ left: percent(share) }} />
        <strong
          className="scale-value"
          data-edge={share < 0.05 ? "start" : share > 0.95 ? "end" : undefined}
          style={{ left: percent(share) }}
        >
          {percent(share)}
        </strong>
      </div>
    </div>
  );
}

type Calculation = { base: number; share: number; threshold: number };

export function RatingEquation({ base, share, threshold }: Calculation) {
  const factor = gateFactor(share, threshold);
  const shown = Number(factor.toFixed(4));
  const rounded = points(base * factor, 0);
  return (
    <div className="rating-equation" data-penalty={factor < 1 && base > 0}>
      <Equation
        labels={["Weighted average", "Penalty factor", "Final rating"]}
        values={[
          points(base),
          <a key="factor" href="#shortcut-formula">
            {shown}
          </a>,
          <output key="result" aria-label="Rating">
            {rounded}
          </output>,
        ]}
      />
    </div>
  );
}

export function PenaltyMath({ base, share, threshold }: Calculation) {
  const kept = Math.min(1, share / threshold);
  const half = base / 2;
  const adjusted = half * kept;
  const factor = gateFactor(share, threshold);
  return (
    <div className="penalty-math num">
      <p>
        We chose a 50% limit so a shortcut can’t erase all the credit for other qualities, like reliable results. Half the
        weighted average always stays. The checks determine how much of the other half to keep.
      </p>
      <div className="split-labels">
        <span>
          Always kept <strong>{points(half, 2)}</strong>
        </span>
        <span>
          Kept from checks <strong>{points(adjusted, 2)}</strong>
        </span>
      </div>
      <div className="split-track" aria-hidden="true">
        <span />
        <span>
          <i style={{ width: percent(kept) }} />
        </span>
      </div>
      <p>
        {share === 0 ? (
          "At 0%, the checks contribute nothing. The rating falls to half the weighted average."
        ) : share >= threshold ? (
          `At ${percent(share)}, the benchmark meets the ${percent(threshold)} threshold and keeps the entire second half.`
        ) : (
          <>
            Full credit starts at {percent(threshold)}. With a share of {percent(share)}, the benchmark keeps{" "}
            <strong>
              {percent(share)} ÷ {percent(threshold)} ≈ {percent(kept)}
            </strong>{" "}
            of the second half.
          </>
        )}
      </p>
      <p className="formula">
        {points(half, 2)} + {points(adjusted, 2)} ≈ {points(half + adjusted, 2)} points → {points(base * factor, 0)} after
        rounding
      </p>
      <details className="review-source">
        <summary>Exact formula</summary>
        <p>Factor = 0.5 + 0.5 × min(1, share ÷ {percent(threshold)})</p>
        <p>
          Here the factor is {Number(factor.toFixed(4))}. We cap the ratio at 1 so the score can never exceed the weighted
          average. We use the full values until the last step.
        </p>
      </details>
    </div>
  );
}
