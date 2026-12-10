"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CATEGORIES, catColor, catLabel } from "@/lib/categories";
import { CatIcon } from "./cat-icon";

export type Bar = {
  slug: string;
  name: string;
  value: number | null;
  category?: string;
  private?: boolean;
  note?: string;
};
export type Metric = { key: string; label: string; title: string; subtitle: string; bars: Bar[] };

const H = 330;
const TICKS = [25, 50, 75, 100];

export function ChartCard({ metrics }: { metrics: Metric[] }) {
  const [key, setKey] = useState(metrics[0].key);
  const m = metrics.find((x) => x.key === key) ?? metrics[0];
  return (
    <div className="card px-5 pb-4 pt-6 sm:px-8 sm:pt-7">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-2xl">
          <h2 className="font-serif text-[26px] leading-tight sm:text-[30px]">{m.title}</h2>
          {m.subtitle && <p className="mt-1.5 text-[14px] leading-snug text-muted">{m.subtitle}</p>}
        </div>
        <label className="relative">
          <span className="sr-only">Metric</span>
          <select
            value={m.key}
            onChange={(e) => setKey(e.target.value)}
            className="chip w-64 appearance-none rounded-xl px-4 py-2.5 pr-10 text-[15px] font-medium outline-none hover:bg-[#fafafa] focus:border-fg"
          >
            {metrics.map((x) => (
              <option key={x.key} value={x.key}>
                {x.label}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] text-fg-2">▾</span>
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-fg-2">
        {CATEGORIES.map((c) => (
          <span key={c.key} className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px]" style={{ background: catColor(c.key) }} />
            {c.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-2">
          <span className="checker h-3 w-3 rounded-[3px] bg-[#9a9aa3]" />
          Private test set
        </span>
      </div>

      <Columns bars={m.bars} />
    </div>
  );
}

function Columns({ bars }: { bars: Bar[] }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const sorted = useMemo(
    () => [...bars].sort((a, b) => (a.value === null ? 1 : b.value === null ? -1 : b.value - a.value)),
    [bars],
  );
  const y = (v: number) => Math.max(0, Math.min(1, v)) * H;

  return (
    <div className="-mx-2 mt-4 overflow-x-auto px-2 pl-20">
      <div className="relative min-w-[760px]">
        {/* gridlines */}
        <div className="pointer-events-none absolute inset-x-0 top-8" style={{ height: H }}>
          {TICKS.map((t) => (
            <div
              key={t}
              className="absolute left-9 right-0 border-t border-dashed border-line-2"
              style={{ bottom: y(t / 100) }}
            >
              <span className="num absolute -top-2.5 right-full mr-2.5 text-[11px] text-faint">{t}</span>
            </div>
          ))}
        </div>

        <div className="relative ml-9 flex items-end gap-[10px] border-b border-line-2" style={{ height: H + 32, paddingTop: 32 }}>
          {sorted.map((b, i) => {
            const active = hover === b.slug;
            const h = b.value === null ? 0 : Math.max(4, y(b.value));
            const inside = h >= 34;
            return (
              // The column itself is not interactive; only the bar and its number are.
              <div key={b.slug} className="relative flex h-full flex-1 flex-col items-center justify-end">
                <button
                  type="button"
                  onClick={() => router.push(`/b/${b.slug}/`)}
                  onMouseEnter={() => setHover(b.slug)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(b.slug)}
                  onBlur={() => setHover(null)}
                  aria-label={`${b.name}: ${b.value === null ? "not measured" : Math.round(b.value * 100)}`}
                  className="relative flex w-full max-w-[52px] flex-col items-center outline-none"
                >
                  {b.value === null ? (
                    <span className="mb-2 text-[13px] text-faint">n/a</span>
                  ) : (
                    <>
                      {!inside && (
                        <span className="num mb-1 text-[14px] font-semibold text-fg">{Math.round(b.value * 100)}</span>
                      )}
                      <span
                        className={`bar-depth relative flex w-full justify-center rounded-t-[6px] transition-[transform,filter] duration-150 ${
                          b.private ? "checker" : ""
                        } ${active ? "-translate-y-0.5 brightness-110" : ""}`}
                        style={{ height: h, backgroundColor: catColor(b.category) }}
                      >
                        {inside && (
                          <span className="num mt-2.5 text-[15px] font-semibold text-white">{Math.round(b.value * 100)}</span>
                        )}
                      </span>
                    </>
                  )}
                  {active && (
                    <span
                      className={`card pointer-events-none absolute top-0 z-20 w-64 px-4 py-3 text-left text-[13px] ${
                        i >= sorted.length - 4 ? "right-[calc(100%+10px)]" : "left-[calc(100%+10px)]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <CatIcon category={b.category} size={16} />
                        <span className="font-medium text-fg">{b.name}</span>
                        <span className="num ml-auto text-[15px] font-semibold text-fg">
                          {b.value === null ? "–" : Math.round(b.value * 100)}
                        </span>
                      </span>
                      <span className="mt-1 block text-[12px] text-muted">
                        {catLabel(b.category)}
                        {b.private ? " · private test set" : ""}
                      </span>
                      {b.note && <span className="mt-2 block text-fg-2">{b.note}</span>}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* icons + labels */}
        <div className="ml-9 flex gap-[10px]">
          {sorted.map((b) => (
            <div key={b.slug} className="relative flex h-[160px] flex-1 justify-center pt-2.5">
              <CatIcon category={b.category} />
              <Link
                href={`/b/${b.slug}/`}
                className={`absolute right-1/2 top-10 origin-top-right -rotate-45 whitespace-nowrap text-[13px] hover:text-fg ${
                  hover === b.slug ? "font-medium text-fg" : "text-fg-2"
                }`}
              >
                {b.name}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
