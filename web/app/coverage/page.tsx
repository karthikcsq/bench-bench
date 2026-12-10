import type { Metadata } from "next";
import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { groups } from "@/lib/categories";
import { STATUS_ORDER, areaStats } from "@/lib/coverage";
import { CatIcon } from "@/components/cat-icon";
import { STATUS_COLOR, Status } from "@/components/status";

export const metadata: Metadata = { title: "Coverage · Bench-Bench" };

const STATUSES = ["under-benchmarked", "saturating", "well-covered"] as const;

export default function CoveragePage() {
  const { data } = loadLeaderboard();
  const cats = data.categories ?? [];

  return (
    <>
      <section className="pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">Coverage</h1>
        <p className="mt-4 max-w-2xl text-[16px] text-fg-2">
          How well each area of AI capability is measured. Saturating means the main benchmarks are near their ceiling.
          Under-benchmarked means good, open, widely used benchmarks are missing.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {STATUSES.map((s) => (
          <div key={s} className="card px-6 py-5">
            <Status s={s} />
            <div className="num mt-3 font-serif text-[44px] leading-none">{cats.filter((c) => c.status === s).length}</div>
            <div className="mt-1 text-[13px] text-muted">of {cats.length} areas</div>
          </div>
        ))}
      </div>

      {groups(data).map((g) => {
        const areas = cats.filter((c) => c.group === g.key).sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9));
        if (!areas.length) return null;
        const nBench = data.benchmarks.filter((b) => b.group === g.key).length;
        return (
          <section key={g.key} className="mt-14">
            {/* Group overview */}
            <div className="card px-6 py-6 sm:px-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="flex items-center gap-3 font-serif text-[30px] leading-none">
                  <CatIcon group={g.key} size={30} />
                  {g.label}
                </h2>
                <div className="flex gap-6 text-[13px] text-muted">
                  <span>
                    <span className="num font-serif text-[24px] text-fg">{areas.length}</span> areas
                  </span>
                  <span>
                    <span className="num font-serif text-[24px] text-fg">{nBench}</span> benchmarks
                  </span>
                </div>
              </div>
              <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-[#ececef]">
                {STATUSES.map((s) => {
                  const k = areas.filter((a) => a.status === s).length;
                  return k ? (
                    <span key={s} title={`${k} ${s}`} style={{ width: `${(k / areas.length) * 100}%`, background: STATUS_COLOR[s] }} />
                  ) : null;
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-fg-2">
                {STATUSES.map((s) => {
                  const k = areas.filter((a) => a.status === s);
                  return k.length ? (
                    <span key={s} className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[s] }} />
                      {k.length} {s.replace("-", " ")}: {k.map((a) => a.label).join(", ")}
                    </span>
                  ) : null;
                })}
              </div>
            </div>

            {/* Areas */}
            <div className="mt-4 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {areas.map((c) => {
                const st = areaStats(data, c);
                return (
                  <Link key={c.key} href={`/coverage/${c.key}/`} className="card card-lift group block px-5 py-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-serif text-[21px] leading-tight">{c.label}</h3>
                      <Status s={c.status} />
                    </div>
                    <p className="mt-2 line-clamp-3 text-[14px] text-fg-2">{c.note}</p>
                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-[12px] text-muted">
                      <div>
                        <div className="num text-[17px] font-semibold text-fg">{st.bs.length}</div>
                        benchmarks
                      </div>
                      <div>
                        <div className="num text-[17px] font-semibold text-fg">{st.best ? Math.round((st.best.composite ?? 0) * 100) : "–"}</div>
                        best Rating
                      </div>
                      <div>
                        <div className="num text-[17px] font-semibold text-fg">{st.roomiest ? Math.round(st.roomiest.h * 100) : "–"}</div>
                        most Headroom
                      </div>
                    </div>
                    <div className="mt-3 text-[13px] text-muted group-hover:text-fg">Open area →</div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
