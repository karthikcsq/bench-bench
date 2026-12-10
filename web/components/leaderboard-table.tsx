"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Axis, Benchmark } from "@/lib/types";
import { fmt, heat } from "@/lib/format";
import { VerifMark } from "./badges";

type SortKey = "name" | "composite" | "coverage" | "access" | string;
type Dir = "asc" | "desc";

const ACCESS_ORDER = { open: 0, partial: 1, closed: 2 } as const;

function value(b: Benchmark, key: SortKey, axisIdx: Map<string, number>): number | string | null {
  if (key === "name") return b.name.toLowerCase();
  if (key === "composite") return b.composite;
  if (key === "coverage") return b.coverage;
  if (key === "access") return ACCESS_ORDER[b.access];
  const i = axisIdx.get(key);
  return i === undefined ? null : (b.axes[i]?.score ?? null);
}

export function LeaderboardTable({ axes, benchmarks }: { axes: Axis[]; benchmarks: Benchmark[] }) {
  const router = useRouter();
  const [sort, setSort] = useState<{ key: SortKey; dir: Dir }>({ key: "composite", dir: "desc" });

  const axisIdx = useMemo(() => {
    const m = new Map<string, number>();
    benchmarks[0]?.axes.forEach((a, i) => m.set(a.axis, i));
    axes.forEach((a, i) => {
      if (!m.has(a.key)) m.set(a.key, i);
    });
    return m;
  }, [axes, benchmarks]);

  // Rank always follows composite, independent of current sort.
  const rank = useMemo(() => {
    const r = new Map<string, number>();
    [...benchmarks]
      .filter((b) => b.composite !== null)
      .sort((a, b) => (b.composite ?? 0) - (a.composite ?? 0))
      .forEach((b, i) => r.set(b.slug, i + 1));
    return r;
  }, [benchmarks]);

  const rows = useMemo(() => {
    const out = [...benchmarks];
    out.sort((a, b) => {
      const va = value(a, sort.key, axisIdx);
      const vb = value(b, sort.key, axisIdx);
      // Nulls always sink to the bottom.
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      const c = va < vb ? -1 : va > vb ? 1 : 0;
      return sort.dir === "asc" ? c : -c;
    });
    return out;
  }, [benchmarks, sort, axisIdx]);

  function toggle(key: SortKey) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "desc" ? "asc" : "desc" }
        : { key, dir: key === "name" || key === "access" ? "asc" : "desc" },
    );
  }

  function Th({
    k,
    children,
    className = "",
    title,
    info,
  }: {
    k: SortKey;
    children: React.ReactNode;
    className?: string;
    title?: string;
    info?: string;
  }) {
    const active = sort.key === k;
    return (
      <th
        scope="col"
        title={title}
        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
        className={`whitespace-nowrap bg-card px-1.5 py-2 font-medium ${className}`}
      >
        <button
          type="button"
          onClick={() => toggle(k)}
          className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-fg ${
            active ? "text-fg" : "text-muted"
          }`}
        >
          {children}
          <span className={`text-[9px] ${active ? "" : "hidden"}`} aria-hidden>
            {sort.dir === "asc" ? "▲" : "▼"}
          </span>
        </button>
        {info && (
          <Link
            href={info}
            title="What this measures"
            aria-label="What this measures"
            className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-line align-middle text-[9px] leading-none text-muted hover:border-fg/50 hover:text-fg"
          >
            ?
          </Link>
        )}
      </th>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="num w-full min-w-[800px] border-collapse text-[13px]">
        <thead className="border-b border-line text-xs">
          <tr>
            <th scope="col" className="w-10 px-2 py-2 text-right font-medium text-muted">
              #
            </th>
            <Th k="name" className="text-left">
              Benchmark
            </Th>
            <Th k="composite" info="/method/#composite" className="text-right">
              Score
            </Th>
            <Th k="coverage" info="/method/#provisional" className="text-right" title="Share of axis weight with a score">
              Cov.
            </Th>
            {axes.map((a) => (
              <Th key={a.key} k={a.key} info={`/method/#axis-${a.key}`} className="text-center whitespace-nowrap" title={`${a.label}: ${a.short} Weight ${a.weight}.`}>
                {a.abbr ?? a.label}
                {a.gate && <span className="text-accent">*</span>}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const href = `/b/${b.slug}/`;
            return (
              <tr
                key={b.slug}
                onClick={() => router.push(href)}
                className="cursor-pointer border-b border-line last:border-b-0 hover:bg-subtle"
              >
                <td className="px-2 py-1.5 text-right text-muted">{rank.get(b.slug) ?? "–"}</td>
                <td className="whitespace-nowrap px-2 py-1.5">
                  <span
                    className="mr-2 inline-block h-2.5 w-2.5 rounded-[2px] align-middle"
                    style={{ background: b.kind === "agentic" ? "var(--series-agentic)" : "var(--series-static)" }}
                    title={b.kind === "agentic" ? "Agentic benchmark" : "Static benchmark"}
                  />
                  <Link
                    href={href}
                    onClick={(e) => e.stopPropagation()}
                    className="font-medium whitespace-nowrap hover:text-accent"
                  >
                    {b.name}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-right">
                  <span
                    className={`inline-block min-w-[2.75rem] rounded px-1.5 py-0.5 text-right font-semibold ${
                      b.composite === null ? "text-faint" : ""
                    }`}
                    style={heat(b.composite)}
                  >
                    {fmt(b.composite, 1)}
                  </span>
                  {b.imputed && b.imputed.length > 0 && (
                    <span className="ml-0.5 align-top text-[10px] text-faint" title="Some axes filled with the median of other benchmarks">
                      †
                    </span>
                  )}
                </td>
                <td className="px-2 py-1.5 text-right text-muted">{fmt(b.coverage)}%</td>
                {axes.map((a) => {
                  const s = b.axes[axisIdx.get(a.key) ?? -1];
                  const score = s?.score ?? null;
                  return (
                    <td key={a.key} className="px-1 py-1">
                      <div
                        className={`relative mx-auto flex h-7 w-11 items-center justify-center rounded ${
                          score === null ? "border border-dashed border-line text-faint" : ""
                        }`}
                        style={heat(score)}
                        title={s ? `${a.label}: ${fmt(score)} (${s.verifiability})` : a.label}
                      >
                        {fmt(score)}
                        {s && (
                          <VerifMark v={s.verifiability} small className="absolute top-1 right-1 opacity-70" />
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
