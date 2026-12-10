export type Band = "strong" | "mixed" | "weak";

export const BANDS: { key: Band; label: string; range: string }[] = [
  { key: "strong", label: "Strong", range: "60+" },
  { key: "mixed", label: "Mixed", range: "40–59" },
  { key: "weak", label: "Weak", range: "under 40" },
];

export function band(score: number | null | undefined): Band | null {
  if (score === null || score === undefined) return null;
  if (score >= 0.6) return "strong";
  if (score >= 0.4) return "mixed";
  return "weak";
}

/** Light tint for table cells. */
export function tint(score: number | null | undefined): React.CSSProperties {
  const b = band(score);
  if (!b) return {};
  return { background: `color-mix(in oklab, var(--${b}) 12%, white)`, color: `color-mix(in oklab, var(--${b}) 85%, black)` };
}
