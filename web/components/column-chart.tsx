"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BANDS, band } from "@/lib/bands";

export type ColumnItem = { slug: string; name: string; value: number | null; note?: string };
export type Metric = { key: string; label: string; hint: string; items: ColumnItem[] };

const PLOT_H = 300;
const TICKS = [0, 25, 50, 75, 100];

export function ScoreExplorer({ metrics }: { metrics: Metric[] }) {
  const [key, setKey] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === key) ?? metrics[0];
  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-subtle/60 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap gap-1" role="tablist">
          {metrics.map((m) => (
            <button
              key={m.key}
              role="tab"
              aria-selected={m.key === metric.key}
              onClick={() => setKey(m.key)}
              className={`rounded-md px-2.5 py-1 text-[13px] transition-colors ${
                m.key === metric.key
                  ? "bg-white font-medium text-fg shadow-[0_0_0_1px_var(--border),0_1px_2px_rgba(0,0,0,0.06)]"
                  : "text-muted hover:text-fg"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 text-[12px] text-muted">
          {BANDS.map((b) => (
            <span key={b.key} className="inline-flex items-center gap-1.5">
              <span className={`bar-${b.key} inline-block h-2.5 w-2.5 rounded-[3px]`} />
              {b.label} <span className="text-faint">{b.range}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="px-4 pb-2 pt-5 sm:px-6">
        <p className="text-[14px] text-muted">{metric.hint}</p>
        <ColumnChart items={metric.items} />
      </div>
    </div>
  );
}

export function ColumnChart({ items }: { items: ColumnItem[] }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const sorted = useMemo(
    () => [...items].sort((a, b) => (a.value === null ? 1 : b.value === null ? -1 : b.value - a.value)),
    [items],
  );
  const h = (v: number) => Math.max(0, Math.min(1, v)) * PLOT_H;

  return (
    <div className="mt-4 overflow-x-auto">
      <div className="relative min-w-[680px]">
        <div className="pointer-events-none absolute inset-x-0 top-6" style={{ height: PLOT_H }}>
          {TICKS.map((t) => (
            <div key={t} className="absolute inset-x-0 flex items-center" style={{ bottom: h(t / 100) }}>
              <span className="num w-9 pr-2.5 text-right font-mono text-[11px] text-faint">{t}</span>
              <div className={`h-px flex-1 ${t === 0 ? "bg-line-strong" : "bg-grid"}`} />
            </div>
          ))}
        </div>
        <div className="relative ml-9 flex items-end" style={{ height: PLOT_H + 24, paddingTop: 24 }}>
          {sorted.map((it, i) => {
            const active = hover === it.slug;
            const b = band(it.value);
            return (
              <button
                key={it.slug}
                type="button"
                onClick={() => router.push(`/b/${it.slug}/`)}
                onMouseEnter={() => setHover(it.slug)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(it.slug)}
                onBlur={() => setHover(null)}
                aria-label={`${it.name}: ${it.value === null ? "no score" : Math.round(it.value * 100)}`}
                className={`relative flex h-full flex-1 flex-col items-center justify-end outline-none transition-colors ${
                  active ? "bg-subtle/70" : ""
                }`}
              >
                <span className={`num mb-1.5 font-mono text-[12px] ${active ? "font-semibold text-fg" : "text-muted"}`}>
                  {it.value === null ? "–" : Math.round(it.value * 100)}
                </span>
                {it.value === null ? (
                  <span className="mb-px h-1 w-8 rounded-sm border border-dashed border-line-strong" />
                ) : (
                  <span
                    className={`bar-${b} w-8 rounded-t-[5px] transition-[filter] ${active ? "brightness-110" : ""}`}
                    style={{ height: Math.max(3, h(it.value)) }}
                  />
                )}
                {active && (
                  <span
                    className={`panel pointer-events-none absolute top-3 z-20 w-60 px-4 py-3 text-left text-[13px] ${
                      i >= sorted.length - 4 ? "right-[calc(50%+22px)]" : "left-[calc(50%+22px)]"
                    }`}
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-medium text-fg">{it.name}</span>
                      <span className="num font-mono font-semibold text-fg">
                        {it.value === null ? "–" : Math.round(it.value * 100)}
                      </span>
                    </span>
                    {it.note && <span className="mt-1 block text-muted">{it.note}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="ml-9 flex h-32">
          {sorted.map((it) => (
            <div key={it.slug} className="relative flex-1 border-r border-transparent">
              <span className="absolute left-1/2 top-0 h-1.5 w-px bg-line-strong" />
              <Link
                href={`/b/${it.slug}/`}
                className={`absolute right-1/2 top-3 origin-top-right -rotate-45 whitespace-nowrap text-[12px] hover:text-fg ${
                  hover === it.slug ? "font-medium text-fg" : "text-muted"
                }`}
              >
                {it.name}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
