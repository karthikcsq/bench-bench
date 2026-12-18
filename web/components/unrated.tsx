import queue from "@/lib/audit-queue.json";

export function Unrated() {
  return (
    <section id="unrated" className="mt-10 scroll-mt-6">
      <h2 className="font-serif text-[26px]">Not yet rated</h2>
      <p className="mb-3 text-sm text-muted">Next in line for review. Expand a benchmark to see what we still need to check.</p>
      {queue.map(({ name, reason, source, additional }) => (
        <details key={name} className="group border-b border-line py-3">
          <summary className="flex cursor-pointer items-center justify-between font-medium">
            {name}
            <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" className="group-open:rotate-180">
              <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </summary>
          <p className="mt-2 text-sm">{reason}</p>
          <div className="mt-2 flex gap-4 text-sm underline underline-offset-4">
            {[source, additional].map(url => <a key={url} href={url}>{new URL(url).hostname.replace(/^www\./, "")} ↗</a>)}
          </div>
        </details>
      ))}
      <a className="mt-4 inline-block text-sm underline underline-offset-4"
        href="https://github.com/karthikcsq/bench-bench/blob/main/research/screening/2026-12-18.md">All candidate decisions ↗</a>
    </section>
  );
}
