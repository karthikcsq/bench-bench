import type { Category, Group, Leaderboard } from "./types";

/** Four broad groups carry the color; the specific category is shown as a label. */
export const GROUP_ORDER = ["build", "act", "understand", "safety"];

export const groupColor = (g: string | undefined) => `var(--${g ?? "understand"})`;

export function groups(data: Leaderboard): Group[] {
  return data.groups ?? GROUP_ORDER.map((k) => ({ key: k, label: k }));
}

export function categoryOf(data: Leaderboard, key: string | undefined): Category | undefined {
  return data.categories?.find((c) => c.key === key);
}

export const STATUS_LABEL: Record<string, string> = {
  "under-benchmarked": "Under-benchmarked",
  saturating: "Saturating",
  "well-covered": "Well covered",
};
