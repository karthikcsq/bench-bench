import { groupColor } from "@/lib/categories";

/** Small rounded tile with a glyph for the benchmark's group. */
export function CatIcon({ group, size = 20 }: { group?: string; size?: number }) {
  const glyph =
    group === "build" ? (
      <path d="M6 5 3 8l3 3M10 5l3 3-3 3" />
    ) : group === "act" ? (
      <path d="M4 3.5v8.5l2.4-2.2 1.8 3.7 1.6-.8-1.8-3.6H11z" fill="white" stroke="none" />
    ) : group === "safety" ? (
      <path d="M8 2.5 3.5 4.3v3.4c0 2.9 1.9 5 4.5 5.8 2.6-.8 4.5-2.9 4.5-5.8V4.3z" />
    ) : (
      <path d="M11.5 4.5h-6l3 3.5-3 3.5h6" />
    );
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[5px]"
      style={{ width: size, height: size, background: groupColor(group) }}
      aria-hidden
    >
      <svg viewBox="0 0 16 16" width={size * 0.7} height={size * 0.7} fill="none" stroke="white" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        {glyph}
      </svg>
    </span>
  );
}
