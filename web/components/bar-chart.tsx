"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { groupColor } from "@/lib/categories";
import type { Group } from "@/lib/types";
import { CatIcon } from "./cat-icon";

export type Bar = {
  slug: string;
  name: string;
  value: number | null;
  group?: string;
  categoryLabel?: string;
  private?: boolean;
  note?: string;
};
export type Metric = { key: string; label: string; title: string; subtitle: string; bars: Bar[] };

const H = 330;
const TICKS = [25, 50, 75, 100];

export function ChartCard({ metrics, groups }: { metrics: Metric[]; groups: Group[] }) {
  const [key, setKey] = useState(metrics[0].key);
  const [group, setGroup] = useState<string | null>(null);
  const m = metrics.find((x) => x.key === key) ?? metrics[0];
  const inGroup = m.bars.filter((b) => !group || b.group === group);
  const shown = inGroup.filter((b) => b.value !== null);
  const missing = inGroup.length - shown.length;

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

      <div className="mt-6 flex flex-wrap items-center gap-2 text-[13px]">
        <button
          onClick={() => setGroup(null)}
          className={`rounded-full px-3 py-1 transition-colors ${group === null ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"}`}
        >
          All
        </button>
        {groups.map((g) => (
          <button
            key={g.key}
            onClick={() => setGroup(group === g.key ? null : g.key)}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 transition-colors ${
              group === g.key ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: groupColor(g.key) }} />
            {g.label}
          </button>
        ))}
        <span className="ml-2 inline-flex items-center gap-2 text-fg-2">
          <span className="checker h-3 w-3 rounded-[3px] bg-[#9a9aa3]" />
          Private test set
        </span>
      </div>

      <Columns bars={shown} />
      {missing > 0 && (
        <p className="mt-1 text-[13px] text-muted">
          {missing} more {missing === 1 ? "benchmark has" : "benchmarks have"} no {m.key === "composite" ? "Rating" : "score here"} yet.
        </p>
      )}
    </div>
  );
}

function Columns({ bars }: { bars: Bar[] }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const sorted = useMemo(() => [...bars].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)), [bars]);
  const y = (v: number) => Math.max(0, Math.min(1, v)) * H;
  const minW = Math.max(760, sorted.length * 46);

  return (
    <div className="-mx-2 mt-4 overflow-x-auto px-2 pl-20">
      <div className="relative" style={{ minWidth: minW }}>
        <div className="pointer-events-none absolute inset-x-0 top-8" style={{ height: H }}>
          {TICKS.map((t) => (
            <div key={t} className="absolute left-9 right-0 border-t border-dashed border-line-2" style={{ bottom: y(t / 100) }}>
              <span className="num absolute -top-2.5 right-full mr-2.5 text-[11px] text-faint">{t}</span>
            </div>
          ))}
        </div>

        <div className="relative ml-9 flex items-end gap-[8px] border-b border-line-2" style={{ height: H + 32, paddingTop: 32 }}>
          {sorted.map((b, i) => {
            const active = hover === b.slug;
            const v = b.value ?? 0;
            const h = Math.max(4, y(v));
            const inside = h >= 34;
            return (
              <div key={b.slug} className="relative flex h-full flex-1 flex-col items-center justify-end">
                <button
                  type="button"
                  onClick={() => router.push(`/b/${b.slug}/`)}
                  onMouseEnter={() => setHover(b.slug)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(b.slug)}
                  onBlur={() => setHover(null)}
                  aria-label={`${b.name}: ${Math.round(v * 100)}`}
                  className="relative flex w-full max-w-[52px] flex-col items-center outline-none"
                >
                  {!inside && <span className="num mb-1 text-[13px] font-semibold text-fg">{Math.round(v * 100)}</span>}
                  <span
                    className={`bar-depth relative flex w-full justify-center rounded-t-[6px] transition-[transform,filter] duration-150 ${
                      b.private ? "checker" : ""
                    } ${active ? "-translate-y-0.5 brightness-110" : ""}`}
                    style={{ height: h, backgroundColor: groupColor(b.group) }}
                  >
                    {inside && <span className="num mt-2.5 text-[14px] font-semibold text-white">{Math.round(v * 100)}</span>}
                  </span>
                  {active && (
                    <span
                      className={`card pointer-events-none absolute top-0 z-20 w-64 px-4 py-3 text-left text-[13px] ${
                        i >= sorted.length - 4 ? "right-[calc(100%+10px)]" : "left-[calc(100%+10px)]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <CatIcon group={b.group} size={16} />
                        <span className="font-medium text-fg">{b.name}</span>
                        <span className="num ml-auto text-[15px] font-semibold text-fg">{Math.round(v * 100)}</span>
                      </span>
                      <span className="mt-1 block text-[12px] text-muted">
                        {b.categoryLabel}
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

        <div className="ml-9 flex gap-[8px]">
          {sorted.map((b) => (
            <div key={b.slug} className="relative flex h-[170px] flex-1 justify-center pt-2.5">
              <CatIcon group={b.group} size={18} />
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
