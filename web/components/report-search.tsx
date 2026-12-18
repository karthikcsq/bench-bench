"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { benchmarkOption } from "@/lib/rankings";
import { CatIcon } from "./cat-icon";

type Bar = ReturnType<typeof benchmarkOption>;

export function ReportSearch({ bars }: { bars: Bar[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const placeholder = "Find a benchmark";

  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const matches = useMemo(() => {
    const k = norm(q);
    const scored = bars
      .map((b) => {
        const n = norm(b.name);
        const c = norm([b.categoryLabel, b.maker].join(" "));
        const rank = !k ? 2 : n.startsWith(k) ? 0 : n.includes(k) ? 1 : c.includes(k) ? 2 : -1;
        return { b, rank };
      })
      .filter((x) => x.rank >= 0)
      .sort((a, b) => a.rank - b.rank || (b.b.value ?? -1) - (a.b.value ?? -1));
    return scored.slice(0, 8).map((x) => x.b);
  }, [q, bars]);

  // "/" focuses the search from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && t.tagName !== "INPUT" && t.tagName !== "TEXTAREA" && t.tagName !== "SELECT") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const choose = (b: Bar) => {
    router.push(`/b/${b.slug}/`);
    setCursor(0);
    setQ("");
    setOpen(false);
    input.current?.blur();
  };

  return (
    <div className="relative w-full sm:w-72">
      <div className="chip flex items-center gap-2 rounded-xl px-3 py-2.5 focus-within:border-fg">
        <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" className="shrink-0 text-muted" aria-hidden>
          <circle cx="7" cy="7" r="4.5" />
          <path d="m10.5 10.5 3 3" strokeLinecap="round" />
        </svg>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setCursor(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setCursor((c) => Math.min(c + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setCursor((c) => Math.max(c - 1, 0));
            } else if (e.key === "Enter" && matches[cursor]) {
              e.preventDefault();
              choose(matches[cursor]);
            } else if (e.key === "Escape") {
              setOpen(false);
              input.current?.blur();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          role="combobox"
          aria-expanded={open}
          className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
        />
        <kbd className="shrink-0 rounded border border-line px-1.5 font-mono text-[11px] text-faint">/</kbd>
      </div>
      {open && matches.length > 0 && (
        <ul role="listbox" className="card absolute right-0 bottom-[calc(100%+6px)] z-30 w-[min(20rem,100%)] overflow-hidden sm:w-80 p-1.5">
          {matches.map((b, i) => (
            <li key={b.slug} role="option" aria-selected={i === cursor}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setCursor(i)}
                onClick={() => choose(b)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left ${i === cursor ? "bg-[#f3f3f5]" : ""}`}
              >
                <CatIcon group={b.group} size={18} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{b.name}</span>
                  <span className="block truncate text-[12px] text-muted">{b.categoryLabel}</span>
                </span>
                <span className={`num text-[14px] ${b.value === null ? "text-faint" : "font-semibold"}`}>
                  {b.value === null ? "–" : Math.round(b.value * 100)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
