import Link from "next/link";

export function PageHeader({
  eyebrow,
  title,
  back,
  right,
  stats,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  back?: { href: string; label: string };
  right?: React.ReactNode;
  stats?: { label: string; value: React.ReactNode }[];
}) {
  return (
    <div className="relative border-b border-line">
      <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-5 pb-10 pt-12 sm:pt-16">
        {back && (
          <Link href={back.href} className="text-[13px] text-muted hover:text-fg">
            ← {back.label}
          </Link>
        )}
        <div className={`flex flex-wrap items-end justify-between gap-6 ${back ? "mt-5" : ""}`}>
          <div>
            {eyebrow && <div className="eyebrow mb-3">{eyebrow}</div>}
            <h1 className="text-[36px] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[48px]">{title}</h1>
          </div>
          {right}
        </div>
        {stats && (
          <dl className="panel mt-8 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
            {stats.map((s, i) => (
              <div
                key={s.label}
                className={`px-5 py-4 ${i >= 2 ? "border-t border-line sm:border-t-0" : ""} ${i % 2 === 1 ? "border-l border-line sm:border-l-0" : ""}`}
              >
                <dt className="eyebrow">{s.label}</dt>
                <dd className="num mt-1 text-[22px] font-semibold tracking-tight">{s.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

export function SectionLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-4">
      <span className="eyebrow shrink-0 text-muted">{children}</span>
      <span className="h-px flex-1 bg-line" />
      {right}
    </div>
  );
}
