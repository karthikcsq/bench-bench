import { gateFactor, percent, points } from "@/lib/explain";

type Calculation = { base: number; share: number; threshold: number };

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
