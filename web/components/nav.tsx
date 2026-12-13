"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/#ratings", label: "Ratings", match: (p: string) => p === "/" || p.startsWith("/b/") },
  { href: "/coverage/", label: "Coverage", match: (p: string) => p.startsWith("/coverage") },
  { href: "/findings/", label: "Findings", match: (p: string) => p.startsWith("/findings") },
  { href: "/method/", label: "Method", match: (p: string) => p.startsWith("/method") },
];

export function Nav() {
  const path = usePathname() || "/";
  return (
    <>
      {LINKS.map((l) => {
        const on = l.match(path);
        return (
          <Link
            key={l.href}
            href={l.href}
            onClick={(e) => {
              // Already on the home page: scroll to the chart instead of doing nothing.
              if (l.href === "/#ratings" && path === "/") {
                e.preventDefault();
                document.getElementById("ratings")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
            aria-current={on ? "page" : undefined}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}
