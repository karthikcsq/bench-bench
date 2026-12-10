import type { Metadata } from "next";
import Link from "next/link";
import { Source_Serif_4 } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { loadLeaderboard } from "@/lib/data";
import { date } from "@/lib/format";
import "./globals.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-display", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Bench-Bench",
  description: "Ratings of AI benchmarks as measuring instruments.",
};

const NAV = [
  { href: "/", label: "Leaderboard" },
  { href: "/#benchmarks", label: "Benchmarks" },
  { href: "/method/", label: "Methodology" },
  { href: "/method/#checklist", label: "Checklist" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { data, sample } = loadLeaderboard();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${serif.variable}`}>
      <body className="font-sans text-[14px] leading-relaxed">
        <header className="sticky top-0 z-30 bg-band/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 rounded-full bg-fg px-4 py-1.5 font-serif text-[15px] text-bg"
            >
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-bg" aria-hidden />
              Bench-Bench
            </Link>
            <nav className="mx-auto hidden items-center gap-1 rounded-full bg-bg/70 p-1 text-[13px] md:flex">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-full px-3 py-1 text-muted hover:bg-subtle hover:text-fg">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3 text-xs text-muted md:ml-0">
              {sample && (
                <span className="rounded border border-warn/40 px-1.5 py-0.5 font-mono text-[11px] text-warn">
                  sample data
                </span>
              )}
              <Link href="/method/" className="rounded-full bg-bg px-3 py-1 md:hidden">
                Methodology
              </Link>
              <span className="num hidden sm:inline">Updated {date(data.generated_at)}</span>
            </div>
          </div>
        </header>
        <main>{children}</main>
        <footer className="mt-16 border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-xs text-muted sm:px-6">
            <span>Bench-Bench</span>
            <Link href="/method/" className="hover:text-fg">Methodology</Link>
            <Link href="/method/#sources" className="hover:text-fg">Sources</Link>
            <span>Score data from Epoch AI, CC BY 4.0</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
