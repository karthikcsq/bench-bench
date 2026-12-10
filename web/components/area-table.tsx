"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { STATUS_LABEL, groupColor } from "@/lib/categories";
import type { Group } from "@/lib/types";
import { CatIcon } from "./cat-icon";
import { Status } from "./status";

export type AreaRow = {
  key: string;
  label: string;
  group: string;
  groupLabel: string;
  status: string;
  note: string;
  coverage: number;
  coverageNote: string;
  benchmarks: number;
  bestRating: number | null;
  bestRatingName: string | null;
  mostHeadroom: number | null;
  avgNovelty: number | null;
};

const STATUS_RANK: Record<string, number> = { "under-benchmarked": 0, saturating: 1, "well-covered": 2 };
type Dir = "asc" | "desc";

export function AreaTable({ rows, groups }: { rows: AreaRow[]; groups: Group[] }) {
  const router = useRouter();
  const [group, setGroup] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: keyof AreaRow | "status"; dir: Dir }>({ key: "coverage", dir: "desc" });

  const val = (r: AreaRow, k: string): number | string | null =>
    k === "status" ? STATUS_RANK[r.status] ?? 9 : k === "label" ? r.label.toLowerCase() : (r[k as keyof AreaRow] as number | null);

  const shown = useMemo(
    () =>
      rows
        .filter((r) => !group || r.group === group)
        .sort((a, b) => {
          const va = val(a, sort.key);
          const vb = val(b, sort.key);
          if (va === null) return 1;
          if (vb === null) return -1;
          const c = va < vb ? -1 : va > vb ? 1 : 0;
          return (sort.dir === "asc" ? c : -c) || (b.mostHeadroom ?? -1) - (a.mostHeadroom ?? -1);
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, group, sort],
  );

  const toggle = (k: typeof sort.key) =>
    setSort((s) => (s.key === k ? { key: k, dir: s.dir === "asc" ? "desc" : "asc" } : { key: k, dir: k === "label" || k === "status" ? "asc" : "desc" }));

  const head = (k: typeof sort.key, label: string, cls = "text-center") => (
    <th scope="col" className={`whitespace-nowrap px-3 py-3.5 text-[12.5px] font-semibold ${cls}`}>
      <button onClick={() => toggle(k)} className="inline-flex items-center gap-1 text-fg hover:text-fg-2">
        {label}
        <span className={`text-[10px] ${sort.key === k ? "text-fg" : "text-faint"}`}>
          {sort.key === k ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
  const n = (x: number | null) => (x === null ? "–" : Math.round(x * 100));

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 text-[13px]">
        <button
          onClick={() => setGroup(null)}
          className={`rounded-full px-3 py-1 ${group === null ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"}`}
        >
          All {rows.length}
        </button>
        {groups.map((g) => (
          <button
            key={g.key}
            onClick={() => setGroup(group === g.key ? null : g.key)}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 ${
              group === g.key ? "bg-fg text-white" : "chip text-fg-2 hover:bg-[#fafafa]"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: groupColor(g.key) }} />
            {g.label} {rows.filter((r) => r.group === g.key).length}
          </button>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="num w-full min-w-[860px] text-[14px]">
          <thead className="border-b border-line bg-[#fafafa]">
            <tr>
              {head("label", "Area", "pl-5 text-left")}
              {head("coverage", "Coverage")}
              {head("status", "Status", "text-left")}
              {head("benchmarks", "Benchmarks")}
              {head("bestRating", "Best Rating")}
              {head("mostHeadroom", "Most Headroom")}
              {head("avgNovelty", "Avg Novelty")}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr
                key={r.key}
                onClick={() => router.push(`/coverage/${r.key}/`)}
                title={r.note}
                className="cursor-pointer border-b border-line last:border-0 hover:bg-hover"
              >
                <td className="relative py-3 pl-5 pr-3">
                  <span className="absolute inset-y-2 left-0 w-[3px] rounded-r" style={{ background: groupColor(r.group) }} />
                  <Link
                    href={`/coverage/${r.key}/`}
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-2.5 whitespace-nowrap hover:underline"
                  >
                    <CatIcon group={r.group} size={18} />
                    <span>
                      <span className="block font-semibold leading-tight">{r.label}</span>
                      <span className="block text-[12px] leading-tight text-muted">{r.groupLabel}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-3 text-center" title={r.coverageNote}>
                  <span className="num text-[16px] font-semibold">{Math.round(r.coverage * 100)}</span>
                </td>
                <td className="px-3 py-3">
                  <Status s={r.status} />
                </td>
                <td className="px-3 py-3 text-center">{r.benchmarks}</td>
                <td className="px-3 py-3 text-center" title={r.bestRatingName ?? undefined}>
                  <span className="font-semibold">{n(r.bestRating)}</span>
                </td>
                <td className="px-3 py-3 text-center">{n(r.mostHeadroom)}</td>
                <td className="px-3 py-3 text-center">{n(r.avgNovelty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-muted">
        Coverage: higher means more fully covered.{" "}
        {Object.entries(STATUS_LABEL)
          .map(([k, v]) => `${rows.filter((r) => r.status === k).length} ${v.toLowerCase()}`)
          .join(" · ")}
      </p>
    </div>
  );
}
