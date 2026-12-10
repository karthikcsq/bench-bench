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
      className={`whitespace-nowrap rounded-full font-medium ${size === "md" ? "px-3 py-1 text-[13px]" : "px-2.5 py-0.5 text-[12px]"}`}
      style={{ background: `color-mix(in oklab, ${c} 13%, white)`, color: c }}
    >
      {STATUS_LABEL[s] ?? s}
    </span>
  );
}
