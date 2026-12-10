"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type Row = { slug: string; name: string; value: number | null; note?: string };
export type Metric = { key: string; label: string; hint: string; rows: Row[] };

export function Ranking({ metrics }: { metrics: Metric[] }) {
  const [key, setKey] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === key) ?? metrics[0];
  const rows = useMemo(
    () => [...metric.rows].sort((a, b) => (a.value === null ? 1 : b.value === null ? -1 : b.value - a.value)),
    [metric],
  );

  return (
    <div>
      <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
        {metrics.map((m) => {
          const on = m.key === metric.key;
          return (
            <button
              key={m.key}
              role="tab"
              aria-selected={on}
              onClick={() => setKey(m.key)}
              className={`relative shrink-0 px-2.5 pb-3 pt-1 text-[14px] transition-colors ${
                on ? "text-fg" : "text-faint hover:text-muted"
              }`}
            >
              {m.label}
              {on && <span className="absolute inset-x-2.5 -bottom-px h-[2px] bg-fg" />}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-[14px] text-muted">{metric.hint}</p>

      <ol className="mt-6">
        {rows.map((r, i) => (
          <li key={r.slug}>
            <Link
              href={`/b/${r.slug}/`}
              title={r.note}
              className="group -mx-3 grid grid-cols-[1.75rem_minmax(8rem,13rem)_1fr_2.5rem] items-center gap-4 rounded-md px-3 py-2.5 transition-colors hover:bg-hover"
            >
              <span className="num text-[13px] text-faint">{r.value === null ? "" : i + 1}</span>
              <span className="truncate text-[14px] font-medium">{r.name}</span>
              <span className="relative h-2 overflow-hidden rounded-[2px] bg-track">
                {r.value !== null && (
                  <span
                    className="absolute inset-y-0 left-0 rounded-[2px] bg-ink transition-[width] duration-500 ease-out"
                    style={{ width: `${Math.max(0.5, r.value * 100)}%` }}
                  />
                )}
              </span>
              <span className={`num text-right text-[14px] ${r.value === null ? "text-faint" : "font-medium"}`}>
                {r.value === null ? "–" : Math.round(r.value * 100)}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
