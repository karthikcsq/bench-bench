import type { Metadata } from "next";
import Link from "next/link";
import { Source_Serif_4 } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { loadLeaderboard } from "@/lib/data";
import "./globals.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-display", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Bench-Bench",
  description: "Quality ratings for AI benchmarks.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { sample } = loadLeaderboard();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${serif.variable}`}>
      <body className="font-sans text-[15px] leading-[1.6]">
        <header className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2 rounded-full bg-fg px-4 py-2 font-serif text-[17px] leading-none text-white">
            <span className="grid grid-cols-2 gap-[2px]" aria-hidden>
              <span className="h-[5px] w-[5px] rounded-[1px] bg-coding" />
              <span className="h-[5px] w-[5px] rounded-[1px] bg-agents" />
              <span className="h-[5px] w-[5px] rounded-[1px] bg-reasoning" />
              <span className="h-[5px] w-[5px] rounded-[1px] bg-white" />
            </span>
            Bench-Bench
          </Link>
          <nav className="flex items-center gap-1 rounded-full bg-[#e8e8ea] p-1 text-[14px]">
            {sample && <span className="px-3 text-warn">Sample data</span>}
            <Link href="/" className="rounded-full px-4 py-1.5 text-fg-2 hover:bg-white">
              Ratings
            </Link>
            <Link href="/method/" className="rounded-full px-4 py-1.5 text-fg-2 hover:bg-white">
              Method
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-[1240px] px-6">{children}</main>
        <footer className="mx-auto mt-24 flex max-w-[1240px] justify-between px-6 pb-10 text-[13px] text-muted">
          <span>Bench-Bench</span>
          <span>Model scores from Epoch AI, CC BY 4.0</span>
        </footer>
      </body>
    </html>
  );
}
