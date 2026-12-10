"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export type ColumnItem = {
  slug: string;
  name: string;
  kind: "static" | "agentic";
  value: number | null; // 0..1
  ghost?: number | null; // pre-penalty value, drawn as a hatched cap
  provisional?: boolean;
  note?: string; // tooltip sentence
};

export type Metric = {
  key: string;
  label: string;
  title: string;
  subtitle: string;
  docHref: string;
  items: ColumnItem[];
};

const TICKS = [0, 0.25, 0.5, 0.75, 1];
const PLOT_H = 260;

function color(kind: ColumnItem["kind"]) {
  return kind === "agentic" ? "var(--series-agentic)" : "var(--series-static)";
}

export function ScoreExplorer({ metrics, initial = "composite" }: { metrics: Metric[]; initial?: string }) {
  const [key, setKey] = useState(initial);
  const metric = metrics.find((m) => m.key === key) ?? metrics[0];
  return (
    <div className="rounded-xl border border-line bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-serif text-[22px] leading-tight">{metric.title}</h3>
          <p className="mt-1 text-[13px] text-muted">
            {metric.subtitle}{" "}
            <Link href={metric.docHref} className="underline decoration-line underline-offset-2 hover:text-fg">
              How it&apos;s computed
            </Link>
          </p>
        </div>
        <label className="flex items-center gap-2 text-[13px]">
          <span className="text-muted">Metric</span>
          <select
            value={metric.key}
            onChange={(e) => setKey(e.target.value)}
            className="rounded-lg border border-line bg-bg px-3 py-1.5 text-[13px] outline-none focus:border-accent"
          >
            {metrics.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5" role="tablist" aria-label="Metric">
        {metrics.map((m) => (
          <button
            key={m.key}
            role="tab"
            aria-selected={m.key === metric.key}
            onClick={() => setKey(m.key)}
            className={`rounded-full border px-2.5 py-0.5 text-[12px] transition-colors ${
              m.key === metric.key ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-fg/40 hover:text-fg"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <ColumnChart items={metric.items} showPenalty={metric.key === "composite"} />
    </div>
  );
}

export function ColumnChart({
  items,
  showPenalty = false,
  highlight,
}: {
  items: ColumnItem[];
  showPenalty?: boolean;
  highlight?: string;
}) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const sorted = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.value === null && b.value === null) return a.name.localeCompare(b.name);
        if (a.value === null) return 1;
        if (b.value === null) return -1;
        return b.value - a.value;
      }),
    [items],
  );
  const hasGhost = showPenalty && sorted.some((i) => i.ghost && i.value !== null && i.ghost - i.value > 0.005);
  const hasProvisional = sorted.some((i) => i.provisional);
  const kinds = new Set(sorted.map((i) => i.kind));
  const h = (v: number) => Math.max(0, Math.min(1, v)) * PLOT_H;

  return (
    <div className="mt-6">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
        {kinds.has("agentic") && <Key swatch={<Rect fill={color("agentic")} />} label="Agentic benchmark" />}
        {kinds.has("static") && <Key swatch={<Rect fill={color("static")} />} label="Static benchmark" />}
        {hasGhost && <Key swatch={<Rect hatched />} label="Lost to validity penalty" />}
        {hasProvisional && <Key swatch={<span className="text-[12px]">†</span>} label="Provisional, some axes use the median" />}
      </div>
      <div className="overflow-x-auto pb-2">
        <div className="relative min-w-[720px]">
          {/* gridlines */}
          <div className="pointer-events-none absolute inset-x-0 top-6" style={{ height: PLOT_H }}>
            {TICKS.map((t) => (
              <div key={t} className="absolute inset-x-0 flex items-center" style={{ bottom: h(t) }}>
                <span className="num w-8 -translate-y-px pr-2 text-right text-[11px] text-faint">{t * 100}</span>
                <div className="h-px flex-1 bg-grid" />
              </div>
            ))}
          </div>
          {/* columns */}
          <div className="relative ml-8 flex items-end" style={{ height: PLOT_H + 24, paddingTop: 24 }}>
            {sorted.map((it, idx) => {
              const v = it.value;
              const ghost = showPenalty && it.ghost && v !== null ? Math.max(0, it.ghost - v) : 0;
              const active = hover === it.slug;
              const dim = highlight && highlight !== it.slug && !active;
              return (
                <button
                  key={it.slug}
                  type="button"
                  onClick={() => router.push(`/b/${it.slug}/`)}
                  onMouseEnter={() => setHover(it.slug)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(it.slug)}
                  onBlur={() => setHover(null)}
                  aria-label={`${it.name}: ${v === null ? "not measured" : Math.round(v * 100)}`}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end outline-none"
                >
                  <span className="num mb-1 text-[11px] font-medium text-fg">
                    {v === null ? <span className="text-faint">–</span> : (v * 100).toFixed(1)}
                    {it.provisional && v !== null && <span className="text-faint">†</span>}
                  </span>
                  {ghost > 0.005 && (
                    <span
                      className="w-8 rounded-t-[4px] border border-b-0 border-line"
                      style={{
                        height: h(ghost) - 2,
                        marginBottom: 2,
                        background:
                          "repeating-linear-gradient(135deg, var(--fg-faint) 0 1px, transparent 1px 5px)",
                        opacity: 0.7,
                      }}
                    />
                  )}
                  {v === null ? (
                    <span className="h-1 w-8 rounded-sm border border-dashed border-faint" />
                  ) : (
                    <span
                      className={`w-8 transition-[filter] ${ghost > 0.005 ? "" : "rounded-t-[4px]"}`}
                      style={{
                        height: Math.max(2, h(v)),
                        background: color(it.kind),
                        opacity: (it.provisional ? 0.6 : 1) * (dim ? 0.35 : 1),
                        filter: active ? "brightness(1.12)" : undefined,
                        outline: active ? "2px solid var(--fg)" : undefined,
                        outlineOffset: 2,
                      }}
                    />
                  )}
                  {active && <Tooltip it={it} ghost={ghost} flip={idx >= sorted.length - 5} />}
                </button>
              );
            })}
          </div>
          {/* labels */}
          <div className="ml-8 flex h-28 border-t border-line">
            {sorted.map((it) => (
              <div key={it.slug} className="relative flex-1">
                <Link
                  href={`/b/${it.slug}/`}
                  className={`absolute right-1/2 top-2 origin-top-right -rotate-45 whitespace-nowrap text-[12px] hover:text-fg ${
                    highlight === it.slug ? "font-semibold text-fg" : "text-muted"
                  }`}
                >
                  {it.name}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Tooltip({ it, ghost, flip }: { it: ColumnItem; ghost: number; flip: boolean }) {
  return (
    <span className={`pointer-events-none absolute top-4 z-20 w-64 rounded-lg ${flip ? "right-[calc(50%+22px)]" : "left-[calc(50%+22px)]"} border border-line bg-card p-3 text-left text-[12px] shadow-lg`}>
      <span className="flex items-center gap-2 font-medium text-fg">
        <Rect fill={color(it.kind)} />
        {it.name}
      </span>
      <span className="num mt-1 block text-[20px] font-semibold text-fg">
        {it.value === null ? "–" : (it.value * 100).toFixed(1)}
      </span>
      {ghost > 0.005 && (
        <span className="num block text-muted">
          {((it.ghost ?? 0) * 100).toFixed(1)} before the validity penalty, −{(ghost * 100).toFixed(1)}
        </span>
      )}
      {it.note && <span className="mt-1 block text-muted">{it.note}</span>}
      <span className="mt-2 block text-faint">Click for the full breakdown</span>
    </span>
  );
}

function Key({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {swatch}
      {label}
    </span>
  );
}

function Rect({ fill, hatched }: { fill?: string; hatched?: boolean }) {
  return (
    <span
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] border border-transparent"
      style={
        hatched
          ? {
              background: "repeating-linear-gradient(135deg, var(--fg-faint) 0 1px, transparent 1px 4px)",
              borderColor: "var(--border)",
            }
          : { background: fill }
      }
    />
  );
}
