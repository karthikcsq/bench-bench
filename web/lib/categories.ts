export type Category = "coding" | "agents" | "reasoning";

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: "coding", label: "Coding" },
  { key: "agents", label: "Agents" },
  { key: "reasoning", label: "Reasoning & knowledge" },
];

export const catColor = (c: string | undefined) => `var(--${c ?? "reasoning"})`;
export const catLabel = (c: string | undefined) => CATEGORIES.find((x) => x.key === c)?.label ?? "";
