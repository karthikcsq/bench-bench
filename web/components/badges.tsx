import type { Benchmark, Verifiability } from "@/lib/types";
import { VERIF_LABEL } from "@/lib/format";

const ACCESS_STYLE: Record<Benchmark["access"], string> = {
  open: "text-pass border-pass/30",
  partial: "text-warn border-warn/30",
  closed: "text-muted border-line",
};

export function AccessBadge({ access }: { access: Benchmark["access"] }) {
  return (
    <span
      className={`inline-block rounded border px-1.5 py-px text-[11px] font-medium ${ACCESS_STYLE[access]}`}
    >
      {access}
    </span>
  );
}

// Small marker: filled for measured, ring for audited, half for mixed, dashed for unverifiable.
export function VerifMark({
  v,
  className = "",
  small = false,
}: {
  v: Verifiability;
  className?: string;
  small?: boolean;
}) {
  const title = VERIF_LABEL[v];
  const size = small ? "h-[5px] w-[5px]" : "h-[7px] w-[7px]";
  const base = `inline-block ${size} shrink-0 rounded-full ${className}`;
  if (v === "measured") return <span title={title} className={`${base} bg-current`} />;
  if (v === "audited") return <span title={title} className={`${base} border border-current`} />;
  if (v === "mixed")
    return (
      <span
        title={title}
        className={`${base} border border-current`}
        style={{ background: "linear-gradient(90deg, currentColor 50%, transparent 50%)" }}
      />
    );
  return <span title={title} className={`${base} border border-dashed border-current opacity-60`} />;
}

export function VerifLegend() {
  const items: Verifiability[] = ["measured", "audited", "mixed", "unverifiable"];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((v) => (
        <span key={v} className="inline-flex items-center gap-1.5">
          <VerifMark v={v} />
          {VERIF_LABEL[v]}
        </span>
      ))}
    </div>
  );
}
