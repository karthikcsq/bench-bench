"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { tableRows } from "@/lib/data";
import type { Axis, Category, Group } from "@/lib/types";
import { groupColor } from "@/lib/categories";
import { CatIcon } from "./cat-icon";

type Row = ReturnType<typeof tableRows>[number];
type Dir = "asc" | "desc";

const scoreText = (s: number | null) => (s === null ? "text-faint" : "text-fg");

export function LeaderboardTable({
  axes,
  benchmarks,
  groups,
  categories,
}: {
  axes: Axis[];
  benchmarks: Row[];
  groups: Group[];
  categories: Category[];
}) {
  const [group, setGroup] = useState<string | null>(null);
  const catLabel = (k?: string) => categories.find((c) => c.key === k)?.label ?? "";
  const router = useRouter();
  const [sort, setSort] = useState<{ key: string; dir: Dir }>({ key: "composite", dir: "desc" });

  const val = (b: Row, key: string): number | string | null =>
    key === "name" ? b.name.toLowerCase() : key === "composite" ? b.composite : (b.axes.find((a) => a.axis === key)?.score ?? null);

  const rows = useMemo(
    () =>
      [...benchmarks].filter((b) => !group || b.group === group).sort((a, b) => {
        const va = val(a, sort.key);
        const vb = val(b, sort.key);
        if (va === null) return 1;
        if (vb === null) return -1;
        const c = va < vb ? -1 : va > vb ? 1 : 0;
        return sort.dir === "asc" ? c : -c;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [benchmarks, sort, group],
  );

  const toggle = (key: string) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));

  const head = (k: string, label: string, title?: string, cls = "text-center") => (
    <th key={k} scope="col" aria-sort={sort.key === k ? (sort.dir === "asc" ? "ascending" : "descending") : undefined} title={title} className={`whitespace-nowrap px-3 py-3.5 text-[12.5px] font-semibold ${cls}`}>
      <button onClick={() => toggle(k)} className="inline-flex items-center gap-1 text-fg hover:text-fg-2">
        {label}
        <span className={`text-[10px] ${sort.key === k ? "text-fg" : "text-faint"}`}>
          {sort.key === k ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );

  return (
    <div>
    {groups.length > 0 && (
    <div className="mb-3 flex flex-wrap gap-2 text-[13px]">
      <button
        aria-pressed={group === null}
        onClick={() => setGroup(null)}
        className={`rounded-full px-3 py-1 ${group === null ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"}`}
      >
        All {benchmarks.length}
      </button>
      {groups.map((g) => (
        <button
          key={g.key}
          aria-pressed={group === g.key}
          onClick={() => setGroup(group === g.key ? null : g.key)}
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 ${
            group === g.key ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"
          }`}
        >
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: groupColor(g.key) }} />
          {g.label} {benchmarks.filter((b) => b.group === g.key).length}
        </button>
      ))}
    </div>
    )}
    <div className="card score-table overflow-x-auto">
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
                <span className="absolute inset-y-2 left-0 w-[3px] rounded-r" style={{ background: groupColor(b.group) }} />
                <Link
                  href={`/b/${b.slug}/`}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-2.5 whitespace-nowrap hover:underline"
                >
                  <CatIcon group={b.group} size={18} />
                  <span>
                    <span className="block font-semibold leading-tight">{b.name}</span>
                    <span className="block text-[12px] leading-tight text-muted">{catLabel(b.category)}</span>
                  </span>
                </Link>
              </td>
              <td className="border-x border-line text-center text-[16px] font-semibold">
                <Link
                  href={`/b/${b.slug}/#rating-breakdown`}
                  prefetch={false}
                  onClick={event => event.stopPropagation()}
                  aria-label={`${b.name} · Rating breakdown`}
                  className="block px-3 py-3 hover:bg-line hover:underline"
                >
                  {b.composite === null ? "–" : Math.round(b.composite * 100)}
                </Link>
              </td>
              {axes.map((a) => {
                const s = b.axes.find((x) => x.axis === a.key)?.score ?? null;
                return (
                  <td key={a.key} className={`text-center ${scoreText(s)}`}>
                    <Link
                      href={`/b/${b.slug}/#${a.key}`}
                      prefetch={false}
                      onClick={event => event.stopPropagation()}
                      aria-label={`${b.name} · ${a.label} · ${s === null ? "unavailable" : Math.round(s * 100)}`}
                      className="block rounded-lg px-3 py-3 hover:bg-line hover:underline"
                    >
                      {s === null ? "–" : Math.round(s * 100)}
                    </Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </div>
  );
}
