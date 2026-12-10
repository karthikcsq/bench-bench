import { catColor } from "@/lib/categories";

/** Small rounded tile with a glyph for the benchmark's category. */
export function CatIcon({ category, size = 20 }: { category?: string; size?: number }) {
  const glyph =
    category === "coding" ? (
      <path d="M6 5 3 8l3 3M10 5l3 3-3 3" />
    ) : category === "agents" ? (
      <path d="M4 3.5v8.5l2.4-2.2 1.8 3.7 1.6-.8-1.8-3.6H11z" fill="white" stroke="none" />
    ) : (
      <path d="M11.5 4.5h-6l3 3.5-3 3.5h6" />
    );
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[5px]"
      style={{ width: size, height: size, background: catColor(category) }}
      aria-hidden
    >
      <svg viewBox="0 0 16 16" width={size * 0.7} height={size * 0.7} fill="none" stroke="white" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        {glyph}
      </svg>
    </span>
  );
}
