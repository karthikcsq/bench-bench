"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Axis, Benchmark } from "@/lib/types";

type Dir = "asc" | "desc";

/** Single-hue shading: darker means higher. */
function shade(s: number | null): React.CSSProperties {
  if (s === null) return {};
  return { background: `color-mix(in oklab, var(--ink) ${Math.round(2 + s * 8)}%, white)` };
}

export function LeaderboardTable({ axes, benchmarks }: { axes: Axis[]; benchmarks: Benchmark[] }) {
  const router = useRouter();
  const [sort, setSort] = useState<{ key: string; dir: Dir }>({ key: "composite", dir: "desc" });

  const val = (b: Benchmark, key: string): number | string | null =>
    key === "name" ? b.name.toLowerCase() : key === "composite" ? b.composite : (b.axes.find((a) => a.axis === key)?.score ?? null);

  const rows = useMemo(
    () =>
      [...benchmarks].sort((a, b) => {
        const va = val(a, sort.key);
        const vb = val(b, sort.key);
        if (va === null) return 1;
        if (vb === null) return -1;
        const c = va < vb ? -1 : va > vb ? 1 : 0;
        return sort.dir === "asc" ? c : -c;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [benchmarks, sort],
  );

  const toggle = (key: string) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));

  const head = (k: string, label: string, title?: string, align = "text-right") => (
    <th key={k} scope="col" title={title} className={`whitespace-nowrap px-2 pb-3 font-normal ${align}`}>
      <button onClick={() => toggle(k)} className={sort.key === k ? "text-fg" : "text-faint hover:text-muted"}>
        {label}
        <span className={`ml-1 inline-block w-2 text-[9px] ${sort.key === k ? "" : "invisible"}`}>
          {sort.dir === "asc" ? "↑" : "↓"}
        </span>
      </button>
    </th>
  );

  return (
    <div className="overflow-x-auto">
      <table className="num w-full min-w-[760px] text-[13px]">
        <thead className="border-b border-line-strong">
          <tr>
            {head("name", "Benchmark", undefined, "pl-0 text-left")}
            {head("composite", "Overall")}
            {axes.map((a) => head(a.key, a.abbr ?? a.label, a.short))}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr
              key={b.slug}
              onClick={() => router.push(`/b/${b.slug}/`)}
              className="cursor-pointer border-b border-line transition-colors hover:bg-hover"
            >
              <td className="whitespace-nowrap py-2.5 pr-2 text-[14px] font-medium">{b.name}</td>
              <td className="px-2 py-2.5 text-right text-[14px] font-semibold">
                {b.composite === null ? "–" : Math.round(b.composite * 100)}
              </td>
              {axes.map((a) => {
                const s = b.axes.find((x) => x.axis === a.key)?.score ?? null;
                return (
                  <td key={a.key} className="px-1 py-1.5 text-right">
                    <span
                      className={`inline-block w-10 rounded-[3px] px-1.5 py-1 text-right ${s === null ? "text-faint" : ""}`}
                      style={shade(s)}
                    >
                      {s === null ? "–" : Math.round(s * 100)}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
