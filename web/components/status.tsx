import { STATUS_LABEL } from "@/lib/categories";

export const STATUS_COLOR: Record<string, string> = {
  "under-benchmarked": "var(--fail)",
  saturating: "var(--warn)",
  "well-covered": "var(--pass)",
};

export function Status({ s, size = "sm" }: { s: string; size?: "sm" | "md" }) {
  const c = STATUS_COLOR[s] ?? "var(--warn)";
  return (
    <span
      className="inline-flex items-center gap-2 whitespace-nowrap"
      style={{ fontSize: size === "md" ? 14 : 13 }}
    >
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: c }} />
      {STATUS_LABEL[s] ?? s}
    </span>
  );
}
