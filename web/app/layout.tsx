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
      <body className="font-sans text-[15px] leading-[1.6]">
        <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="text-[15px] font-semibold tracking-[-0.01em]">
            Bench-Bench
          </Link>
          <nav className="flex items-center gap-6 text-[14px] text-muted">
            {sample && <span className="text-warn">Sample data</span>}
            <Link href="/" className="hover:text-fg">
              Ratings
            </Link>
            <Link href="/method/" className="hover:text-fg">
              Method
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-6">{children}</main>
        <footer className="mx-auto mt-32 flex max-w-5xl justify-between border-t border-line px-6 py-8 text-[13px] text-faint">
          <span>Bench-Bench</span>
          <span>Model scores from Epoch AI, CC BY 4.0</span>
        </footer>
      </body>
    </html>
  );
}
