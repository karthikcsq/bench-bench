import type { Metadata } from "next";
import Link from "next/link";
import { Source_Serif_4 } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { loadLeaderboard } from "@/lib/data";
import { Nav } from "@/components/nav";
import "./globals.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-display", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Bench-Bench",
  description: "Quality ratings for AI benchmarks.",
  // Ask crawlers that honour it not to use the pages for AI training.
  other: { robots: "noai, noimageai" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { sample } = loadLeaderboard();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${serif.variable}`}>
      <body className="font-sans text-[15px] leading-[1.6]">
        <header className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-fg px-3 py-2.5 font-serif text-[15px] leading-none text-white sm:px-4 sm:text-[17px] shadow-[0_1px_2px_rgba(0,0,0,0.2),0_6px_16px_-6px_rgba(0,0,0,0.35)]">
            <span className="grid grid-cols-2 gap-[2px]" aria-hidden>
              <span className="h-[5px] w-[5px] rounded-[1px] bg-build" />
              <span className="h-[5px] w-[5px] rounded-[1px] bg-act" />
              <span className="h-[5px] w-[5px] rounded-[1px] bg-understand" />
              <span className="h-[5px] w-[5px] rounded-[1px] bg-white/80" />
            </span>
            <span className="sr-only sm:not-sr-only">Bench-Bench</span>
          </Link>
          <nav className="chip flex min-w-0 items-center gap-0.5 rounded-full p-1 text-[13px] sm:gap-1 sm:text-[14px]">
            {sample && <span className="px-3 text-warn">Sample data</span>}
            <Nav />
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
