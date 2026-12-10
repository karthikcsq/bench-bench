"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Axis, Benchmark } from "@/lib/types";
import { band, tint } from "@/lib/bands";

type Dir = "asc" | "desc";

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
    <th scope="col" className={`whitespace-nowrap px-1.5 py-2.5 font-normal ${className}`} title={title}>
      <button
        type="button"
        onClick={() => toggle(k)}
        className={`font-mono text-[11px] uppercase tracking-[0.06em] hover:text-fg ${sort.key === k ? "text-fg" : "text-faint"}`}
      >
        {children}
        {sort.key === k && <span className="ml-1 text-[9px]">{sort.dir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );

  return (
    <div className="panel overflow-x-auto">
      <table className="num w-full min-w-[780px] text-[13px]">
        <thead className="border-b border-line bg-subtle/60">
          <tr>
            <Th k="name" className="pl-5 text-left">
              Benchmark
            </Th>
            <Th k="composite" className="border-r border-line text-center">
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
              className="cursor-pointer border-b border-line last:border-0 transition-colors hover:bg-subtle/70"
            >
              <td className="whitespace-nowrap py-2 pl-5 pr-2">
                <Link href={`/b/${b.slug}/`} onClick={(e) => e.stopPropagation()} className="font-medium hover:text-accent">
                  {b.name}
                </Link>
              </td>
              <td className="border-r border-line px-3 py-2">
                <div className="flex items-center justify-center gap-2.5">
                  <span className="num w-7 text-right font-mono text-[15px] font-semibold">
                    {b.composite === null ? "–" : Math.round(b.composite * 100)}
                  </span>
                  <span className="h-1.5 w-14 overflow-hidden rounded-full bg-subtle">
                    {b.composite !== null && (
                      <span
                        className={`meter-${band(b.composite)} block h-full rounded-full`}
                        style={{ width: `${b.composite * 100}%` }}
                      />
                    )}
                  </span>
                </div>
              </td>
              {axes.map((a) => {
                const s = b.axes.find((x) => x.axis === a.key)?.score ?? null;
                return (
                  <td key={a.key} className="px-1 py-1.5">
                    <div
                      className={`num mx-auto flex h-7 w-11 items-center justify-center rounded-md font-mono text-[12.5px] ${
                        s === null ? "text-faint" : "font-medium"
                      }`}
                      style={tint(s)}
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
