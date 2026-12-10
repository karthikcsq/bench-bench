import type { Metadata } from "next";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { loadLeaderboard } from "@/lib/data";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bench-Bench",
  description: "How much you can trust each AI benchmark.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { sample } = loadLeaderboard();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans text-[15px] leading-relaxed">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="inline-block h-3 w-3 rounded-[3px] bg-accent" aria-hidden />
              Bench-Bench
            </Link>
            <nav className="flex items-center gap-5 text-[14px] text-muted">
              {sample && <span className="text-warn">sample data</span>}
              <Link href="/" className="hover:text-fg">
                Leaderboard
              </Link>
              <Link href="/method/" className="hover:text-fg">
                Method
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5">{children}</main>
        <footer className="mx-auto mt-24 max-w-6xl px-5 pb-10 text-[13px] text-faint">
          Model scores from Epoch AI (CC BY 4.0).
        </footer>
      </body>
    </html>
  );
}
