"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { groupColor } from "@/lib/categories";
import type { Group } from "@/lib/types";
import { CatIcon } from "./cat-icon";

export type Bar = {
  slug: string;
  name: string;
  value: number | null;
  group?: string;
  categoryLabel?: string;
  maker?: string;
  private?: boolean;
  note?: string;
  href?: string; // where clicking the bar goes; defaults to the benchmark page
};
export type Metric = { key: string; label: string; title: string; bars: Bar[] };

const H = 330;
const MAX_SHOWN = 40;
const COMPACT_COUNT = 8;
const COLUMN_STEP = 36; // At least 28 px for a score plus an 8 px gap.
const LABEL_H = 172; // fixed label area; long names are cut with an ellipsis
const TICKS = [25, 50, 75, 100];

export function ChartCard({
  metrics,
  groups,
  searchLabel = "Find a benchmark",
}: {
  metrics: Metric[];
  groups: Group[];
  searchLabel?: string;
}) {
  const [key, setKey] = useState(metrics[0].key);
  const [group, setGroup] = useState<string | null>(null);
  const m = metrics.find((x) => x.key === key) ?? metrics[0];
  const inGroup = m.bars.filter((b) => !group || b.group === group);
  const ranked = useMemo(
    () => inGroup.filter((b) => b.value !== null).sort((a, b) => (b.value ?? 0) - (a.value ?? 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.key, group],
  );
  const n = ranked.length;

  // A narrow chart needs room for the full benchmark name and a readable score.
  const frame = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setChartWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const compact = chartWidth != null && chartWidth < 600;
  const maxShown = compact ? COMPACT_COUNT : Math.min(MAX_SHOWN, Math.floor(((chartWidth ?? 1200) - 36 + 8) / COLUMN_STEP));

  // Visible window of ranks [lo, hi], zero-based and inclusive.
  const [range, setRange] = useState<[number, number]>([0, Math.min(29, n - 1)]);
  const [selected, setSelected] = useState<string | null>(null);
  // Reset the window when the view changes, centering on the selected benchmark if it's in view.
  useEffect(() => {
    const width = Math.min(30, maxShown, n);
    const i = selected ? ranked.findIndex((b) => b.slug === selected) : -1;
    if (i < 0) {
      setRange([0, Math.max(0, width - 1)]);
      return;
    }
    if (compact) {
      const start = Math.floor(i / COMPACT_COUNT) * COMPACT_COUNT;
      setRange([start, Math.min(n - 1, start + COMPACT_COUNT - 1)]);
      return;
    }
    setRange(([a, b]) => {
      const w = Math.max(1, Math.min(b - a + 1, maxShown, n));
      const start = Math.max(0, Math.min(n - w, i - Math.floor(w / 2)));
      return [start, start + w - 1];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.key, group, n, selected, maxShown, compact]);

  const select = (slug: string) => {
    const bar = m.bars.find((b) => b.slug === slug);
    if (group && bar && bar.group !== group) setGroup(null);
    setSelected(slug);
  };
  const selectedBar = selected ? m.bars.find((b) => b.slug === selected) : undefined;
  const selectedMissing = selectedBar && selectedBar.value === null;
  // Clamp to the data and to the widest allowed window.
  const set = (a: number, b: number, keep: "lo" | "hi" = "lo") => {
    a = Math.max(0, Math.min(a, n - 1));
    b = Math.max(a, Math.min(b, n - 1));
    if (b - a + 1 > maxShown) {
      if (keep === "lo") b = a + maxShown - 1;
      else a = b - maxShown + 1;
    }
    setRange([a, b]);
  };
  const lo = Math.max(0, Math.min(range[0], n - 1));
  const hi = Math.max(lo, Math.min(range[1], n - 1, lo + maxShown - 1));
  const shown = ranked.slice(lo, hi + 1);

  return (
    <div className="card chart-card px-4 pb-4 pt-4 sm:px-8 sm:pt-6">
      <div className="chart-toolbar">
        <div className="chart-tools flex flex-wrap items-start justify-between gap-5">
          <h2 className="max-sm:sr-only font-serif text-[26px] leading-tight sm:text-[30px]">{m.title}</h2>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <SearchBox
              bars={m.bars}
              selected={selected}
              onSelect={select}
              onClear={() => setSelected(null)}
              placeholder={searchLabel}
            />
            <label className="relative w-full sm:w-64">
              <span className="sr-only">Metric</span>
              <select
                value={m.key}
                onChange={(e) => setKey(e.target.value)}
                className="chip w-full appearance-none rounded-xl px-4 py-2.5 pr-10 text-[15px] font-medium outline-none hover:bg-[#fafafa] focus:border-fg"
              >
                {metrics.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] text-fg-2">
                ▾
              </span>
            </label>
          </div>
        </div>

        <div className="chart-filters mt-4 flex flex-wrap items-center gap-2 text-[13px] sm:mt-5 sm:text-[14px]">
          {groups.length > 0 && (
            <button
              aria-pressed={group === null}
              onClick={() => setGroup(null)}
              className={`rounded-full px-3 py-1 transition-colors ${group === null ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"}`}
            >
              All
            </button>
          )}
          {groups.map((g) => (
            <button
              key={g.key}
              aria-pressed={group === g.key}
              onClick={() => setGroup(group === g.key ? null : g.key)}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 transition-colors ${
                group === g.key ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: groupColor(g.key) }} />
              {g.label}
            </button>
          ))}
          {m.bars.some((b) => b.private) && (
            <span className="ml-2 inline-flex items-center gap-2 text-fg-2">
              <span className="checker h-3 w-3 rounded-[3px] bg-[#9a9aa3]" />
              Private test set
            </span>
          )}
          {selectedMissing && (
            <span className="text-fg-2 sm:ml-auto">
              {selectedBar?.name} has no {m.label} score.
            </span>
          )}
        </div>
      </div>

      <div ref={frame} className="chart-viewport" data-measuring={chartWidth == null}>
        {!n && <p className="my-8 text-center text-muted">No scores for this selection.</p>}
        {n > 0 && (compact || chartWidth == null) && (
          <CompactRanking
            bars={shown.slice(0, COMPACT_COUNT)}
            selected={selected}
            lo={lo}
            total={n}
            onPage={(start) => set(start, start + COMPACT_COUNT - 1)}
          />
        )}
        {n > 0 && !compact && (
          <div className="chart-columns">
            <Columns
              bars={shown}
              total={n}
              maxShown={maxShown}
              onZoom={(a, b) => set(a, b)}
              lo={lo}
              hi={hi}
              selected={selected}
            />
            {n > 1 && <RangeSlider n={n} lo={lo} hi={hi} onChange={set} />}
          </div>
        )}
      </div>
    </div>
  );
}

function CompactRanking({bars, selected, lo, total, onPage}: {
  bars: Bar[]; selected: string | null; lo: number; total: number; onPage: (start: number) => void;
}) {
  return (
    <div className="compact-ranking">
      <ol start={lo + 1}>
        {bars.map((b, i) => (
          <li key={b.slug}>
            <Link href={b.href ?? `/b/${b.slug}/`} aria-current={b.slug === selected ? "true" : undefined}>
              <span className="num text-muted">{lo + i + 1}</span>
              <span className="font-medium">{b.name}{b.private && <span className="sr-only"> · private test set</span>}</span>
              <span aria-hidden className="rank-bar">
                <span className={b.private ? "checker" : ""} style={{width: `${(b.value ?? 0) * 100}%`, backgroundColor: groupColor(b.group)}} />
              </span>
              <strong className="num">{Math.round((b.value ?? 0) * 100)}</strong>
            </Link>
            {b.slug === selected && b.note && <p>{b.note}</p>}
          </li>
        ))}
      </ol>
      {total > COMPACT_COUNT && <div className="rank-pages">
        <button disabled={!lo} onClick={() => onPage(Math.max(0, lo - COMPACT_COUNT))}>Previous</button>
        <span className="num" aria-live="polite">{lo + 1}–{lo + bars.length} of {total}</span>
        <button disabled={lo + bars.length >= total} onClick={() => onPage(lo + bars.length)}>Next</button>
      </div>}
    </div>
  );
}


export function ReportSearch({ bars }: { bars: Bar[] }) {
  const router = useRouter();
  return <SearchBox bars={bars} selected={null} onSelect={(slug) => router.push(`/b/${slug}/`)} />;
}

function SearchBox({
  bars,
  selected,
  onSelect,
  onClear,
  placeholder = "Find a benchmark",
}: {
  bars: Bar[];
  selected: string | null;
  onSelect: (slug: string) => void;
  onClear?: () => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const sel = selected ? bars.find((b) => b.slug === selected) : undefined;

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
    onSelect(b.slug);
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
        {sel && !open ? (
          <button
            onClick={() => {
              setOpen(true);
              setTimeout(() => input.current?.focus(), 0);
            }}
            className="min-w-0 flex-1 truncate text-left text-[14px] font-medium"
          >
            {sel.name}
          </button>
        ) : (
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
        )}
        {sel ? (
          <button onClick={onClear} aria-label="Clear selection" className="shrink-0 rounded-full px-1 text-[15px] leading-none text-muted hover:text-fg">
            ×
          </button>
        ) : (
          <kbd className="shrink-0 rounded border border-line px-1.5 font-mono text-[11px] text-faint">/</kbd>
        )}
      </div>
      {open && matches.length > 0 && (
        <ul role="listbox" className="card absolute right-0 top-[calc(100%+6px)] z-30 w-[min(20rem,100%)] overflow-hidden sm:w-80 p-1.5">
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

function RangeSlider({
  n,
  lo,
  hi,
  onChange,
}: {
  n: number;
  lo: number;
  hi: number;
  onChange: (a: number, b: number, keep?: "lo" | "hi") => void;
}) {
  const pct = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const track = useRef<HTMLDivElement>(null);
  const cur = useRef({ lo, hi, n, onChange });
  cur.current = { lo, hi, n, onChange };

  // Drag the filled middle to slide the whole window.
  const startDrag = (e: React.PointerEvent) => {
    const el = track.current;
    if (!el) return;
    e.preventDefault();
    const x0 = e.clientX;
    const { lo: lo0, hi: hi0 } = cur.current;
    const per = el.getBoundingClientRect().width / Math.max(1, cur.current.n - 1);
    const move = (ev: PointerEvent) => {
      const { n, onChange } = cur.current;
      const width = hi0 - lo0;
      const d = Math.round((ev.clientX - x0) / per);
      const a = Math.max(0, Math.min(n - 1 - width, lo0 + d));
      onChange(a, a + width);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // Horizontal scroll (trackpad swipe or Shift + wheel) over the slider pans the window.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (Math.abs(dx) < 2) return;
      e.preventDefault();
      const { lo, hi, n, onChange } = cur.current;
      const width = hi - lo;
      const step = Math.sign(dx) * Math.max(1, Math.round((width + 1) / 15));
      const a = Math.max(0, Math.min(n - 1 - width, lo + step));
      if (a !== lo) onChange(a, a + width);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div className="mt-5 flex items-center gap-4">
      <span className="num w-24 shrink-0 text-[13px] text-fg-2">
        {lo + 1}–{hi + 1} of {n}
      </span>
      <div ref={track} className="dual-range relative h-6 flex-1 touch-none">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#e6e6ea] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]" />
        <div
          onPointerDown={startDrag}
          className="absolute top-1/2 z-[1] h-3 -translate-y-1/2 cursor-grab rounded-full bg-fg active:cursor-grabbing"
          style={{ left: `${pct(lo)}%`, width: `${Math.max(pct(hi) - pct(lo), 1)}%` }}
        />
        <input
          type="range"
          min={0}
          max={n - 1}
          value={lo}
          aria-label="First rank shown"
          onChange={(e) => onChange(Math.min(Number(e.target.value), hi), hi, "hi")}
        />
        <input
          type="range"
          min={0}
          max={n - 1}
          value={hi}
          aria-label="Last rank shown"
          onChange={(e) => onChange(lo, Math.max(Number(e.target.value), lo), "lo")}
        />
      </div>
    </div>
  );
}

function Columns({
  bars,
  total,
  maxShown,
  lo,
  hi,
  onZoom,
  selected,
}: {
  bars: Bar[];
  total: number;
  maxShown: number;
  selected?: string | null;
  lo: number;
  hi: number;
  onZoom: (lo: number, hi: number) => void;
}) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const sorted = bars;
  const y = (v: number) => Math.max(0, Math.min(1, v)) * H;
  const plot = useRef<HTMLDivElement>(null);
  const view = useRef({ lo, hi, total, maxShown, onZoom });
  view.current = { lo, hi, total, maxShown, onZoom };

  // Zoom around the cursor with a pinch or Ctrl/Cmd + wheel; pan with a sideways swipe.
  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { lo, hi, total, maxShown, onZoom } = view.current;
      const count = hi - lo + 1;
      const rect = el.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = Math.exp(e.deltaY * 0.01);
        const next = Math.min(total, maxShown, Math.max(3, Math.round(count * factor)));
        if (next === count) return;
        const anchor = lo + f * count;
        const nlo = Math.max(0, Math.min(total - next, Math.round(anchor - f * next)));
        onZoom(nlo, nlo + next - 1);
      } else if ((Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) || (e.shiftKey && Math.abs(e.deltaY) > 2)) {
        e.preventDefault();
        const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const step = Math.sign(dx) * Math.max(1, Math.round(count / 15));
        const nlo = Math.max(0, Math.min(total - count, lo + step));
        if (nlo !== lo) onZoom(nlo, nlo + count - 1);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const dense = sorted.length > 30;

  return (
    <div ref={plot} className="mt-4">
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-8" style={{ height: H }}>
          {TICKS.map((t) => (
            <div key={t} className="absolute left-9 right-0 border-t border-dashed border-line-2" style={{ bottom: y(t / 100) }}>
              <span className="num absolute -top-2.5 right-full mr-2.5 text-[13px] text-muted">{t}</span>
            </div>
          ))}
        </div>

        <div className="relative ml-9 flex items-end gap-[8px] border-b border-line-2" style={{ height: H + 32, paddingTop: 32 }}>
          {sorted.map((b, i) => {
            const isSel = selected === b.slug;
            const active = hover === b.slug || (hover === null && isSel);
            const dim = !!selected && !isSel && hover !== b.slug;
            const v = b.value ?? 0;
            const h = Math.max(4, y(v));
            const inside = h >= 34;
            return (
              <div key={b.slug} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                <button
                  type="button"
                  onClick={() => router.push(b.href ?? `/b/${b.slug}/`)}
                  onMouseEnter={() => setHover(b.slug)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(b.slug)}
                  onBlur={() => setHover(null)}
                  aria-label={`${b.name}: ${Math.round(v * 100)}`}
                  className="relative flex w-full max-w-[52px] flex-col items-center outline-none"
                >
                  {!inside && (
                    <span className={`num mb-1 font-semibold text-fg ${dense ? "text-[11px]" : "text-[13px]"}`}>{Math.round(v * 100)}</span>
                  )}
                  <span
                    className={`bar-depth relative flex w-full justify-center rounded-t-[6px] transition-[transform,filter] duration-150 ${
                      b.private ? "checker" : ""
                    } ${active ? "-translate-y-0.5" : ""}`}
                    style={{
                      height: h,
                      backgroundColor: groupColor(b.group),
                      filter: dim ? "saturate(0.45)" : undefined,
                      outline: active ? "2px solid var(--fg)" : undefined,
                      outlineOffset: 3,
                      transition: "opacity 200ms, transform 150ms, filter 150ms",
                    }}
                  >
                    {inside && (
                      <span className={`bar-score num font-semibold text-white ${dense || v >= 0.995 ? "text-[12px]" : "text-[14px]"}`}
                        style={{backgroundColor: `color-mix(in srgb, ${groupColor(b.group)} 77%, black)`}}>
                        {Math.round(v * 100)}
                      </span>
                    )}
                  </span>
                  {active && (
                    <span
                      className={`card pointer-events-none absolute top-0 z-20 w-64 px-4 py-3 text-left text-[13px] ${
                        i >= sorted.length / 2 ? "right-[calc(100%+10px)]" : "left-[calc(100%+10px)]"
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
          {sorted.map((b, i) => (
            <div key={b.slug} className="relative flex min-w-0 flex-1 justify-center pt-2.5" style={{ height: LABEL_H }}>
              <CatIcon group={b.group} size={18} />
              <Link
                href={b.href ?? `/b/${b.slug}/`}
                title={b.name}
                // The first label has less space to extend left of its column.
                style={{maxWidth: Math.min(166, Math.floor((68 + i * COLUMN_STEP) * Math.SQRT2))}}
                className={`absolute right-1/2 top-10 origin-top-right -rotate-45 truncate text-[13px] hover:text-fg ${
                  hover === b.slug || selected === b.slug ? "font-semibold text-fg" : selected ? "text-faint" : "text-fg-2"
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
