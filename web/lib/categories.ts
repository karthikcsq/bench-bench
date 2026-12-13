import type { Category, Group, Leaderboard } from "./types";

/** Four broad groups carry the color; the specific category is shown as a label. */
const defaultGroups: Group[] = [
  { key: "build", label: "Engineering & design" },
  { key: "act", label: "Agents & tools" },
  { key: "understand", label: "Knowledge & reasoning" },
  { key: "safety", label: "Safety & alignment" },
];

export const groupColor = (g: string | undefined) => `var(--${g ?? "understand"})`;

export function groups(data: Leaderboard): Group[] {
  return data.groups ?? defaultGroups;
}

export function categoryOf(data: Leaderboard, key: string | undefined): Category | undefined {
  return data.categories?.find((c) => c.key === key);
}

export const STATUS_LABEL: Record<string, string> = {
  "under-benchmarked": "Under-benchmarked",
  saturating: "Saturating",
  "well-covered": "Well covered",
};
