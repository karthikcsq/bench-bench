import type { Metadata } from "next";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { loadLeaderboard } from "@/lib/data";
import { date } from "@/lib/format";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bench-Bench",
  description: "Ratings of AI benchmarks as measuring instruments.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { data, sample } = loadLeaderboard();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans text-[14px] leading-relaxed">
        <header className="border-b border-line">
          <div className="mx-auto flex h-12 max-w-6xl items-center gap-4 px-4 sm:gap-6">
            <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight whitespace-nowrap">
              <span className="inline-block h-3 w-3 rounded-[3px] bg-accent" aria-hidden />
              Bench-Bench
            </Link>
            <nav className="flex gap-4 text-muted">
              <Link href="/" className="hidden hover:text-fg sm:inline">Leaderboard</Link>
              <Link href="/method/" className="hover:text-fg">Method</Link>
            </nav>
            <div className="ml-auto flex items-center gap-3 text-xs text-muted">
              {sample && (
                <span
                  className="whitespace-nowrap rounded border border-warn/40 px-1.5 py-0.5 font-mono text-[11px] text-warn"
                  title="results/leaderboard.json not found; showing fixtures/sample.json"
                >
                  sample data
                </span>
              )}
              <span className="num hidden sm:inline">Updated {date(data.generated_at)}</span>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
