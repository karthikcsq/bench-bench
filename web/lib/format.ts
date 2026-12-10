import type { Verifiability } from "./types";

/** Turn "repo:path:12-30" into a GitHub link at the audited commit. */
export function evidenceHref(e: string, repoUrl: string | null, commit?: string | null): string | null {
  if (/^https?:\/\//.test(e)) return e;
  const m = /^repo:(.+?)(?::(\d+)(?:-(\d+))?)?$/.exec(e.trim());
  if (!m || !repoUrl || !commit || !repoUrl.includes("github.com")) return null;
  const lines = m[2] ? `#L${m[2]}${m[3] ? `-L${m[3]}` : ""}` : "";
  return `${repoUrl.replace(/\/$/, "")}/blob/${commit}/${m[1].split("/").map(encodeURIComponent).join("/")}${lines}`;
}

export function fmt(score: number | null | undefined, digits = 0): string {
  if (score === null || score === undefined || Number.isNaN(score)) return "–";
  return (score * 100).toFixed(digits);
}

// Sequential scale: low scores pale, high scores saturated accent.
// Uses CSS custom properties so light and dark mode both read well.
export function heat(score: number | null | undefined): React.CSSProperties {
  if (score === null || score === undefined) return {};
  const s = Math.max(0, Math.min(1, score));
  const pct = Math.round(8 + s * 72);
  return {
    backgroundColor: `color-mix(in oklab, var(--heat) ${pct}%, var(--heat-base))`,
    color: s > 0.74 ? "var(--heat-fg-strong)" : "var(--fg)",
  };
}

export const VERIF_LABEL: Record<Verifiability, string> = {
  measured: "Measured",
  audited: "Audited",
  mixed: "Mixed",
  unverifiable: "Unverifiable",
};

export function date(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(0, 10);
}
