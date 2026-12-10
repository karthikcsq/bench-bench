"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Axis, Benchmark } from "@/lib/types";
import { catColor } from "@/lib/categories";
import { CatIcon } from "./cat-icon";

type Dir = "asc" | "desc";

function scoreText(s: number | null) {
  if (s === null) return "text-faint";
  if (s < 0.25) return "text-fail";
  return "text-fg";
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

  const head = (k: string, label: string, title?: string, cls = "text-center") => (
    <th key={k} scope="col" title={title} className={`whitespace-nowrap px-3 py-3.5 text-[12.5px] font-semibold ${cls}`}>
      <button onClick={() => toggle(k)} className="inline-flex items-center gap-1 text-fg hover:text-fg-2">
        {label}
        <span className={`text-[10px] ${sort.key === k ? "text-fg" : "text-faint"}`}>
          {sort.key === k ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );

  return (
    <div className="card overflow-x-auto">
      <table className="num w-full min-w-[900px] text-[14px]">
        <thead className="border-b border-line bg-[#fafafa]">
          <tr>
            {head("name", "Benchmark", undefined, "pl-5 text-left")}
            {head("composite", "Rating", "Overall rating out of 100", "border-x border-line text-center")}
            {axes.map((a) => head(a.key, a.abbr ?? a.label, a.short))}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr
              key={b.slug}
              onClick={() => router.push(`/b/${b.slug}/`)}
              className="cursor-pointer border-b border-line last:border-0 hover:bg-hover"
            >
              <td className="relative py-3 pl-5 pr-3">
                <span className="absolute inset-y-2 left-0 w-[3px] rounded-r" style={{ background: catColor(b.category) }} />
                <Link
                  href={`/b/${b.slug}/`}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-2.5 whitespace-nowrap font-semibold hover:underline"
                >
                  <CatIcon category={b.category} size={18} />
                  {b.name}
                </Link>
              </td>
              <td className="border-x border-line px-3 py-3 text-center text-[16px] font-semibold">
                {b.composite === null ? "–" : Math.round(b.composite * 100)}
              </td>
              {axes.map((a) => {
                const s = b.axes.find((x) => x.axis === a.key)?.score ?? null;
                return (
                  <td key={a.key} className={`px-3 py-3 text-center ${scoreText(s)}`}>
                    {s === null ? "–" : Math.round(s * 100)}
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
