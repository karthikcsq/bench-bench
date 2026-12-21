import type { Metadata } from "next";
import Link from "next/link";
import { Source_Serif_4 } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Analytics } from "@vercel/analytics/next";
import { loadLeaderboard } from "@/lib/data";
import { Nav } from "@/components/nav";
import "./globals.css";
import "./reader.css";
import "./benchmark.css";
import "./editorial.css";
import "./ranking.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-display", weight: "variable" });

export const metadata: Metadata = {
  title: "BenchBench",
  icons: { icon: "/bb.svg" },
  description: "Quality ratings for AI benchmarks.",
  // Ask crawlers that honour it not to use the pages for AI training.
  other: { robots: "noai, noimageai" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { sample } = loadLeaderboard();
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${GeistSans.variable} ${GeistMono.variable} ${serif.variable}`}>
      <body className="font-sans text-[15px] leading-[1.6]">
        <header className="site-header mx-auto flex items-center justify-between gap-2">
          <Link href="/" className="brand" aria-label="BenchBench home" />
          <nav aria-label="Site">
            <Nav />
          </nav>
        </header>
        <main className="site-main mx-auto">
          {children}
          {sample && <p className="page-note">Sample data only. Rankings and counts cover the example reports.</p>}
        </main>
        <footer className="site-main mx-auto mt-14 flex justify-between pb-10 text-[14px] text-muted">
          <span>BenchBench</span>
          <span><a href="/method/#sources" className="hover:underline">Data sources &amp; credits</a></span>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
