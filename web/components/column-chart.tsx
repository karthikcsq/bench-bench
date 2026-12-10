"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export type ColumnItem = { slug: string; name: string; value: number | null; note?: string };
export type Metric = { key: string; label: string; hint: string; items: ColumnItem[] };

const PLOT_H = 280;
const TICKS = [0, 25, 50, 75, 100];

export function ScoreExplorer({ metrics }: { metrics: Metric[] }) {
  const [key, setKey] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === key) ?? metrics[0];
  return (
    <div className="rounded-2xl border border-line bg-card p-5 sm:p-8">
      <div className="flex flex-wrap gap-1" role="tablist">
        {metrics.map((m) => (
          <button
            key={m.key}
            role="tab"
            aria-selected={m.key === metric.key}
            onClick={() => setKey(m.key)}
            className={`rounded-full px-3 py-1 text-[13px] transition-colors ${
              m.key === metric.key ? "bg-fg text-white" : "text-muted hover:bg-subtle hover:text-fg"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-[14px] text-muted">{metric.hint}</p>
      <ColumnChart items={metric.items} />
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
    <div className="mt-6 overflow-x-auto">
      <div className="relative min-w-[680px]">
        <div className="pointer-events-none absolute inset-x-0 top-6" style={{ height: PLOT_H }}>
          {TICKS.map((t) => (
            <div key={t} className="absolute inset-x-0 flex items-center" style={{ bottom: h(t / 100) }}>
              <span className="num w-8 pr-2 text-right text-[11px] text-faint">{t}</span>
              <div className="h-px flex-1 bg-line/70" />
            </div>
          ))}
        </div>
        <div className="relative ml-8 flex items-end" style={{ height: PLOT_H + 24, paddingTop: 24 }}>
          {sorted.map((it, i) => {
            const active = hover === it.slug;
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
                className="relative flex h-full flex-1 flex-col items-center justify-end outline-none"
              >
                <span className="num mb-1.5 text-[12px] text-muted">
                  {it.value === null ? "–" : Math.round(it.value * 100)}
                </span>
                {it.value === null ? (
                  <span className="h-px w-7 bg-faint" />
                ) : (
                  <span
                    className="w-7 rounded-t-md transition-colors"
                    style={{ height: Math.max(2, h(it.value)), background: active ? "var(--fg)" : "var(--accent)" }}
                  />
                )}
                {active && (
                  <span
                    className={`pointer-events-none absolute top-2 z-20 w-56 rounded-xl border border-line bg-card px-3.5 py-3 text-left text-[13px] shadow-sm ${
                      i >= sorted.length - 4 ? "right-[calc(50%+20px)]" : "left-[calc(50%+20px)]"
                    }`}
                  >
                    <span className="block font-medium text-fg">{it.name}</span>
                    {it.note && <span className="mt-1 block text-muted">{it.note}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="ml-8 flex h-32 border-t border-line">
          {sorted.map((it) => (
            <div key={it.slug} className="relative flex-1">
              <Link
                href={`/b/${it.slug}/`}
                className={`absolute right-1/2 top-2 origin-top-right -rotate-45 whitespace-nowrap text-[12px] hover:text-fg ${
                  hover === it.slug ? "text-fg" : "text-muted"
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
