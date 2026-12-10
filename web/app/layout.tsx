import type { Metadata } from "next";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { loadLeaderboard } from "@/lib/data";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bench-Bench",
  description: "Quality ratings for AI benchmarks.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { sample } = loadLeaderboard();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans text-[15px] leading-relaxed">
        <header className="sticky top-0 z-30 border-b border-line bg-white/80 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
            <Link href="/" className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
              <span className="bar inline-block h-4 w-4 rounded-[4px]" aria-hidden />
              Bench-Bench
            </Link>
            <nav className="flex items-center gap-1 text-[14px]">
              {sample && <span className="mr-3 font-mono text-[11px] text-warn">SAMPLE DATA</span>}
              <Link href="/" className="rounded-md px-3 py-1.5 text-muted hover:bg-subtle hover:text-fg">
                Ratings
              </Link>
              <Link href="/method/" className="rounded-md px-3 py-1.5 text-muted hover:bg-subtle hover:text-fg">
                Method
              </Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="mt-24 border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-6 text-[13px] text-faint">
            <span>Bench-Bench</span>
            <span>Model scores from Epoch AI, CC BY 4.0</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
