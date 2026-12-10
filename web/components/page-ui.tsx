import Link from "next/link";

export function Band({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-band">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6">{children}</div>
    </div>
  );
}

export function Chip({ children, href }: { children: React.ReactNode; href?: string }) {
  const cls = "inline-flex items-center rounded-full border border-line bg-card px-3 py-0.5 text-[12px]";
  return href ? (
    <Link href={href} className={`${cls} hover:border-fg/40`}>
      {children}
    </Link>
  ) : (
    <span className={cls}>{children}</span>
  );
}

export function InsightCard({ label, href, children }: { label: string; href?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-xl bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-band px-3 py-1 text-[13px]">{label}</span>
        {href && (
          <Link href={href} className="text-[12px] text-muted underline decoration-line underline-offset-2 hover:text-fg">
            Explain
          </Link>
        )}
      </div>
      <div className="mt-4 text-[14px] leading-relaxed text-muted [&_a]:font-semibold [&_a]:text-fg [&_a:hover]:underline [&_b]:font-semibold [&_b]:text-fg">
        {children}
      </div>
    </div>
  );
}

export type NavItem = { id: string; label: string };

/** Two-column layout: sticky section list on the left, content on the right. */
export function WithSectionNav({ items, children }: { items: NavItem[]; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-10 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <nav className="sticky top-24 space-y-1.5 text-[12px]">
          {items.map((i) => (
            <a key={i.id} href={`#${i.id}`} className="flex items-center gap-2 text-muted hover:text-fg">
              <span className="inline-block h-2 w-2 bg-faint" aria-hidden />
              {i.label}
            </a>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 space-y-14">{children}</div>
    </div>
  );
}

export function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="flex items-center gap-3 font-serif text-[28px] leading-none sm:text-[32px]">
          <span className="inline-block h-5 w-5 bg-fg" aria-hidden />
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Card({ title, subtitle, children, id }: { title?: string; subtitle?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="scroll-mt-24 rounded-xl border border-line bg-card p-5 sm:p-7">
      {title && <h3 className="font-serif text-[22px] leading-tight">{title}</h3>}
      {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
      <div className={title || subtitle ? "mt-5" : ""}>{children}</div>
    </div>
  );
}

export function InfoLink({ href, label = "What is this?" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      title={label}
      aria-label={label}
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line text-[10px] leading-none text-muted hover:border-fg/50 hover:text-fg"
    >
      ?
    </Link>
  );
}
