import type { Metadata } from "next";
import Link from "next/link";
import { loadLeaderboard } from "@/lib/data";
import { axisOf } from "@/lib/explain";
import { STATUS_LABEL, groupColor, groups } from "@/lib/categories";
import { CatIcon } from "@/components/cat-icon";

export const metadata: Metadata = { title: "Coverage · Bench-Bench" };

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  "under-benchmarked": { bg: "color-mix(in oklab, var(--fail) 12%, white)", fg: "var(--fail)" },
  saturating: { bg: "color-mix(in oklab, var(--warn) 14%, white)", fg: "var(--warn)" },
  "well-covered": { bg: "color-mix(in oklab, var(--pass) 12%, white)", fg: "var(--pass)" },
};
const ORDER: Record<string, number> = { "under-benchmarked": 0, saturating: 1, "well-covered": 2 };

function Status({ s }: { s: string }) {
  const st = STATUS_STYLE[s] ?? STATUS_STYLE.saturating;
  return (
    <span className="rounded-full px-2.5 py-0.5 text-[12px] font-medium" style={{ background: st.bg, color: st.fg }}>
      {STATUS_LABEL[s] ?? s}
    </span>
  );
}

export default function CoveragePage() {
  const { data } = loadLeaderboard();
  const cats = data.categories ?? [];
  const count = (s: string) => cats.filter((c) => c.status === s).length;

  return (
    <>
      <section className="pb-8 pt-10 sm:pt-14">
        <h1 className="font-serif text-[40px] leading-[1.05] sm:text-[52px]">Coverage</h1>
        <p className="mt-4 max-w-2xl text-[16px] text-fg-2">
          How well each area of AI capability is measured. An area is saturating when its main benchmarks are near their
          ceiling, and under-benchmarked when it lacks good, open, widely used benchmarks.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {(["under-benchmarked", "saturating", "well-covered"] as const).map((s) => (
          <div key={s} className="card px-6 py-5">
            <Status s={s} />
            <div className="num mt-3 font-serif text-[44px] leading-none">{count(s)}</div>
            <div className="mt-1 text-[13px] text-muted">of {cats.length} areas</div>
          </div>
        ))}
      </div>

      {groups(data).map((g) => {
        const inGroup = cats.filter((c) => c.group === g.key).sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9));
        if (!inGroup.length) return null;
        return (
          <section key={g.key} className="mt-12">
            <h2 className="flex items-center gap-3 font-serif text-[28px]">
              <CatIcon group={g.key} size={26} />
              {g.label}
            </h2>
            <div className="mt-5 grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              {inGroup.map((c) => {
                const bs = data.benchmarks
                  .filter((b) => b.category === c.key)
                  .sort((a, b) => (b.composite ?? -1) - (a.composite ?? -1));
                const roomiest = bs
                  .map((b) => ({ b, h: axisOf(b, "discriminative_power")?.score ?? null }))
                  .filter((x): x is { b: (typeof bs)[number]; h: number } => x.h !== null)
                  .sort((x, y) => y.h - x.h)[0];
                return (
                  <div key={c.key} id={c.key} className="card flex scroll-mt-24 flex-col px-6 py-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-serif text-[22px] leading-tight">{c.label}</h3>
                      <Status s={c.status} />
                    </div>
                    <p className="mt-2 text-[14px] text-fg-2">{c.note}</p>
                    <ul className="mt-4 divide-y divide-line border-y border-line">
                      {bs.map((b) => (
                        <li key={b.slug}>
                          <Link href={`/b/${b.slug}/`} className="flex items-center justify-between gap-3 py-2 text-[14px] hover:text-fg-2">
                            <span className="flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full" style={{ background: groupColor(b.group) }} />
                              {b.name}
                            </span>
                            <span className={`num ${b.composite === null ? "text-[12px] text-faint" : "font-semibold"}`}>
                              {b.composite === null ? "not rated yet" : Math.round(b.composite * 100)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-[13px] text-muted">
                      {roomiest
                        ? `Most room left: ${roomiest.b.name} (Headroom ${Math.round(roomiest.h * 100)})`
                        : "No public score data to measure room left."}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
