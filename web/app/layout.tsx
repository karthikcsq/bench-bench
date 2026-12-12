import type { Metadata } from "next";
import Link from "next/link";
import { Source_Serif_4 } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { loadLeaderboard } from "@/lib/data";
import { Nav } from "@/components/nav";
import "./globals.css";
import "./reader.css";
import "./benchmark.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-display", weight: "variable" });

export const metadata: Metadata = {
  title: "Bench-Bench",
  description: "Quality ratings for AI benchmarks.",
  // Ask crawlers that honour it not to use the pages for AI training.
  other: { robots: "noai, noimageai" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { sample } = loadLeaderboard();
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${GeistSans.variable} ${GeistMono.variable} ${serif.variable}`}>
      <body className="font-sans text-[15px] leading-[1.6]">
        <header className="site-header mx-auto flex h-16 sm:h-20 items-center justify-between gap-2">
          <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] sm:rounded-[14px] bg-fg px-2.5 py-2.5 font-serif text-[15px] font-semibold tracking-[-.03em] leading-none text-white sm:px-4 sm:text-[25px] lg:text-[clamp(25px,1.96vw,29px)] shadow-[0_1px_2px_rgba(0,0,0,0.2),0_6px_16px_-6px_rgba(0,0,0,0.35)]">
            <span className="grid grid-cols-2 gap-[2px]" aria-hidden>
              <span className="size-[7px] sm:size-[12px] rounded-[1px] bg-build" />
              <span className="size-[7px] sm:size-[12px] rounded-[1px] bg-act" />
              <span className="size-[7px] sm:size-[12px] rounded-[1px] bg-understand" />
              <span className="size-[7px] sm:size-[12px] rounded-[1px] bg-white/80" />
            </span>
            <span className="sr-only sm:not-sr-only">Bench-Bench</span>
          </Link>
          <nav className="chip flex min-w-0 items-center rounded-xl p-[3px] text-[12px] min-[370px]:text-[13px] sm:gap-1 sm:p-1 sm:text-[16px] lg:text-[clamp(16px,1.24vw,18px)] font-medium">
            <Nav />
          </nav>
        </header>
        <main className="site-main mx-auto">
          {sample && <p className="text-warn">Sample data. Rankings and counts cover only the example reports.</p>}
          {children}
        </main>
        <footer className="site-main mx-auto mt-14 flex justify-between pb-10 text-[14px] text-muted">
          <span>Bench-Bench</span>
          <span><a href="/method/#sources" className="hover:underline">Data sources &amp; credits</a></span>
        </footer>
      </body>
    </html>
  );
}
