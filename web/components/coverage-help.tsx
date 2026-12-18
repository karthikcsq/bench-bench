"use client";

import { useId, useState } from "react";
import { ENOUGH, ROOMY } from "@/lib/coverage";

const definitions = {
  Assessment: "Our judgment of how well existing benchmarks can show improvements in this area. We consider gaps in what they test and whether models are already near the ceiling.",
  Coverage: `A score out of 100. We average the highest rating, the most headroom and depth. Depth reaches 100 when ${ENOUGH} benchmarks each have at least ${ROOMY * 100} points of headroom.`,
};

export function CoverageHelp() {
  const id = useId();
  const [open, setOpen] = useState("");
  return (
    <div className="relative flex flex-wrap items-center gap-x-5 text-sm">
      {Object.entries(definitions).map(([label, text]) => (
        <span key={label} onPointerLeave={e => { if (e.pointerType === "mouse") setOpen(current => current === label ? "" : current); }}>
          <button type="button" className="inline-flex items-center gap-1 py-2 font-medium"
            aria-describedby={id + label} aria-expanded={open === label}
            onPointerEnter={e => { if (e.pointerType === "mouse") setOpen(label); }}
            onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setOpen(label); }}
            onClick={() => setOpen(label)}
            onBlur={() => setOpen("")} onKeyDown={e => { if (e.key === "Escape") setOpen(""); }}>
            {label}
            <span aria-hidden className="inline-grid size-4 place-items-center rounded-full border text-xs">?</span>
          </button>
          <span id={id + label} role="tooltip" hidden={open !== label}
            className="absolute top-full left-0 z-30 w-80 max-w-[90vw] rounded-md bg-fg p-3 text-sm text-white shadow-lg">
            {text}
          </span>
        </span>
      ))}
      <a className="underline underline-offset-4" href="/method/#coverage-score">Scoring</a>
    </div>
  );
}
