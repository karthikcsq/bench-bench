"use client";

import { useEffect } from "react";

// Keep direct links from the leaderboard, Method and Findings working even when
// their target is a collapsed report or an item inside several disclosures.
export function ReportLinks() {
  useEffect(() => {
    function reveal(hash: string, focus = false, initial = false) {
      const target = document.getElementById(hash.slice(1));
      if (!target?.closest(".benchmark-report")) return;
      if (target.id === "scores") {
        document.querySelector<HTMLDetailsElement>(".category-report[open]")?.removeAttribute("open");
        document.querySelector(".report-topics [aria-current]")?.removeAttribute("aria-current");
      }
      for (let d = target.closest("details"); d; d = d.parentElement?.closest("details") ?? null) {
        d.open = true;
      }
      // The browser may have already followed a fragment or restored the scroll
      // position before hydration. Don’t move a visible link under the pointer.
      const menu = target.closest(".check-explorer");
      const section = target.matches(".category-report") || target.id === "scores";
      if (section) {
        const report = target.closest(".benchmark-report")!;
        if (report.getBoundingClientRect().top < -12 || initial)
          document.querySelector(".site-header")?.scrollIntoView({ block: "start", behavior: "instant" });
        if (focus) {
          const selector = target.id === "scores" ? ".category-report > summary" : `.report-topics a[href="#${target.id}"]`;
          document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
        }
        return;
      }
      if (
        menu &&
        window.innerWidth >= 800 &&
        menu.getBoundingClientRect().top >= 0 &&
        menu.getBoundingClientRect().top < innerHeight / 2
      )
        return;
      const top = target.getBoundingClientRect().top;
      if (!initial || target instanceof HTMLDetailsElement || top < 0 || top >= window.innerHeight - 48) {
        target.scrollIntoView({ block: "start", behavior: "instant" });
      }
      if (focus) {
        const el = target instanceof HTMLDetailsElement ? target.querySelector("summary") : target;
        el?.focus({ preventScroll: true });
      }
    }
    function restore() {
      reveal(location.hash || "#scores");
    }
    function click(e: MouseEvent) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const a = e.target instanceof Element && e.target.closest("a");
      if (
        !a ||
        !a.hash ||
        a.origin !== location.origin ||
        a.pathname !== location.pathname ||
        a.search !== location.search
      )
        return;
      if (!document.getElementById(a.hash.slice(1))?.closest(".benchmark-report")) return;
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, "", a.hash);
      reveal(a.hash, true);
    }
    // Closing a taller report above the clicked row can move it out of view.
    function trackSection(event: Event) {
      const section = event.target;
      if (!(section instanceof HTMLDetailsElement) || !section.open || section.name !== "report") return;
      const tab = document.querySelector<HTMLElement>(`.report-topics a[href="#${section.id}"]`);
      if (tab) {
        tab.parentElement?.querySelector("[aria-current]")?.removeAttribute("aria-current");
        tab.setAttribute("aria-current", "location");
      }
      if (section.contains(document.getElementById(location.hash.slice(1)))) return;
      history.replaceState(null, "", "#" + section.id);
      tab?.focus({ preventScroll: true });
      if (section.getBoundingClientRect().top < 0) tab?.scrollIntoView({ block: "start" });
    }
    if (location.hash) reveal(location.hash, false, true);
    document.addEventListener("toggle", trackSection, true);
    window.addEventListener("hashchange", restore);
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("hashchange", restore);
      document.removeEventListener("click", click);
      document.removeEventListener("toggle", trackSection, true);
    };
  }, []);
  return null;
}
