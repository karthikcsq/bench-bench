import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentLeaderboard, tableRows } from "@/lib/data";
import { groups } from "@/lib/categories";
import { chartMetrics } from "@/lib/chart-data";
import { areaStats, coverageScore } from "@/lib/coverage";
import { CatIcon } from "@/components/cat-icon";
import { ChartCard } from "@/components/bar-chart";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { Status } from "@/components/status";

export const dynamicParams = false;

export function generateStaticParams() {
  return (currentLeaderboard().data.categories ?? []).map((c) => ({ key: c.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const { key } = await params;
  const c = currentLeaderboard().data.categories?.find((x) => x.key === key);
  return { title: c ? `${c.label} · Coverage · Bench-Bench` : "Bench-Bench" };
}

export default async function AreaPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const { data } = currentLeaderboard();
  const c = data.categories?.find((x) => x.key === key);
  if (!c) notFound();
  const st = areaStats(data, c);
  const g = coverageScore(data, c);
  const group = groups(data).find((g) => g.key === c.group);
  const siblings = (data.categories ?? []).filter((x) => x.group === c.group && x.key !== c.key);

  return (
    <>
      <section className="pb-8 pt-8 sm:pt-10">
        <Link href="/coverage/" className="text-[14px] text-muted hover:text-fg">
          ← Coverage
        </Link>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-4">
              <CatIcon group={c.group} size={40} />
              <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">{c.label}</h1>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="px-1.5 text-fg-2">{group?.label}</span>
              <Status s={c.status} size="md" />
            </div>
          </div>
          <div className="card grid grid-cols-2 gap-y-3 px-2 py-4 text-center sm:grid-cols-4 sm:divide-x sm:divide-line">
            {[
              ["Coverage", Math.round(g.coverage * 100)],
              ["Benchmarks", st.bs.length],
              ["Best Rating", st.best ? Math.round((st.best.composite ?? 0) * 100) : "–"],
              ["Most Headroom", st.roomiest ? Math.round(st.roomiest.h * 100) : "–"],
            ].map(([label, v]) => (
              <div key={label as string} className="px-4 sm:px-5">
                <div className="text-[12px] text-muted">{label}</div>
                <div className="num font-serif text-[34px] leading-tight">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {st.bs.length > 0 && (
        <>
          <ChartCard metrics={chartMetrics(data, st.bs)} groups={[]} />
          <section className="mt-10">
            <h2 className="mb-4 font-serif text-[26px]">Benchmarks</h2>
            <LeaderboardTable axes={data.axes} benchmarks={tableRows(st.bs)} groups={[]} categories={data.categories ?? []} />
          </section>
        </>
      )}

      <section className={`card px-6 py-6 sm:px-8 ${st.bs.length > 0 ? "mt-10" : ""}`}>
        <h2 className="font-serif text-[24px]">Assessment</h2>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-fg-2">{c.detail ?? c.note}</p>
        {c.missing && (
          <>
            <h3 className="mt-6 font-serif text-[20px]">What&apos;s missing</h3>
            <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-fg-2">{c.missing.charAt(0).toUpperCase() + c.missing.slice(1)}</p>
          </>
        )}
        <h3 className="mt-6 font-serif text-[20px]">Coverage</h3>
        <table className="num mt-2 w-full max-w-md text-[14px]">
          <tbody>
            <tr>
              <td className="py-1 text-muted">
                Room left
                {st.roomiest && (
                  <>
                    {" "}
                    (<Link href={`/b/${st.roomiest.b.slug}/`} className="text-fg underline underline-offset-4">{st.roomiest.b.name}</Link>)
                  </>
                )}
              </td>
              <td className="py-1 text-right">{Math.round(g.room * 100)}</td>
            </tr>
            <tr>
              <td className="py-1 text-muted">Quality (best Rating)</td>
              <td className="py-1 text-right">{Math.round(g.quality * 100)}</td>
            </tr>
            <tr>
              <td className="py-1 text-muted">Depth ({g.roomy} with Headroom 20+)</td>
              <td className="py-1 text-right">{Math.round(g.depth * 100)}</td>
            </tr>
            <tr className="border-t border-line-2">
              <td className="pt-2 font-medium">Coverage (average)</td>
              <td className="pt-2 text-right font-medium">{Math.round(g.coverage * 100)}</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-4 flex flex-wrap justify-between gap-3 border-t border-line pt-4 text-[13px] text-muted">
          <Link href="/method/#coverage-score" className="underline underline-offset-4 hover:text-fg">
            How Coverage is calculated
          </Link>
          {c.source && <span>Source: {c.source.replace(/\s*\(.*\)$/, "")}</span>}
        </div>
      </section>

      {siblings.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 font-serif text-[22px]">More in {group?.label}</h2>
          <div className="flex flex-wrap gap-2">
            {siblings.map((x) => (
              <Link key={x.key} href={`/coverage/${x.key}/`} className="chip inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] hover:bg-[#fafafa]">
                {x.label}
                <Status s={x.status} />
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
