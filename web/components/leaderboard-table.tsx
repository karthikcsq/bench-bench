"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Axis, Benchmark } from "@/lib/types";

type Dir = "asc" | "desc";

function cell(score: number | null): React.CSSProperties {
  if (score === null) return {};
  const pct = Math.round(6 + Math.max(0, Math.min(1, score)) * 70);
  return {
    backgroundColor: `color-mix(in oklab, var(--accent) ${pct}%, white)`,
    color: score > 0.7 ? "white" : "var(--fg)",
  };
}

export function LeaderboardTable({ axes, benchmarks }: { axes: Axis[]; benchmarks: Benchmark[] }) {
  const router = useRouter();
  const [sort, setSort] = useState<{ key: string; dir: Dir }>({ key: "composite", dir: "desc" });

  const val = (b: Benchmark, key: string): number | string | null => {
    if (key === "name") return b.name.toLowerCase();
    if (key === "composite") return b.composite;
    return b.axes.find((a) => a.axis === key)?.score ?? null;
  };

  const rows = useMemo(() => {
    return [...benchmarks].sort((a, b) => {
      const va = val(a, sort.key);
      const vb = val(b, sort.key);
      if (va === null) return 1;
      if (vb === null) return -1;
      const c = va < vb ? -1 : va > vb ? 1 : 0;
      return sort.dir === "asc" ? c : -c;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [benchmarks, sort]);

  const toggle = (key: string) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));

  const Th = ({ k, children, title, className = "" }: { k: string; children: React.ReactNode; title?: string; className?: string }) => (
    <th scope="col" className={`whitespace-nowrap px-1.5 py-3 font-normal ${className}`} title={title}>
      <button
        type="button"
        onClick={() => toggle(k)}
        className={`hover:text-fg ${sort.key === k ? "text-fg" : "text-muted"}`}
      >
        {children}
        {sort.key === k && <span className="ml-1 text-[9px]">{sort.dir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="num w-full min-w-[780px] text-[13px]">
        <thead className="border-b border-line">
          <tr>
            <Th k="name" className="pl-5 text-left">
              Benchmark
            </Th>
            <Th k="composite" className="text-center">
              Score
            </Th>
            {axes.map((a) => (
              <Th key={a.key} k={a.key} title={a.short} className="text-center">
                {a.abbr ?? a.label}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr
              key={b.slug}
              onClick={() => router.push(`/b/${b.slug}/`)}
              className="cursor-pointer border-b border-line last:border-0 hover:bg-subtle/60"
            >
              <td className="whitespace-nowrap py-2 pl-5 pr-2">
                <Link href={`/b/${b.slug}/`} onClick={(e) => e.stopPropagation()} className="font-medium hover:text-accent">
                  {b.name}
                </Link>
              </td>
              <td className="px-1.5 py-2 text-center text-[14px] font-semibold">
                {b.composite === null ? "–" : Math.round(b.composite * 100)}
              </td>
              {axes.map((a) => {
                const s = b.axes.find((x) => x.axis === a.key)?.score ?? null;
                return (
                  <td key={a.key} className="px-1 py-1.5">
                    <div
                      className={`mx-auto flex h-7 w-11 items-center justify-center rounded-md ${
                        s === null ? "text-faint" : ""
                      }`}
                      style={cell(s)}
                    >
                      {s === null ? "–" : Math.round(s * 100)}
                    </div>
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
