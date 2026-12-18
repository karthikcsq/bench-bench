"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Icon } from "./reader-icon";

export type Panel = {
  id: string;
  label: string;
  divider?: boolean;
  content: ReactNode;
};

type Props = { panels: Panel[]; initial: string };

export function ScoreExplorer({ panels, initial }: Props) {
  const [locationState, setLocationState] = useState({ id: initial, targetId: "", clicked: false });
  const active = locationState.id;
  const [expanded, setExpanded] = useState(false);
  const current = panels.find((p) => p.id === active) ?? panels[0];

  // Wait for React to unhide the destination before measuring its position.
  useLayoutEffect(() => {
    if (!locationState.targetId) return;
    const target = document.getElementById(locationState.targetId);
    const shell = target?.closest(".reader");
    if (!target || !shell) return;
    for (let d = target.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
    const picker = target.closest(".check-explorer");
    // A direct link may have opened a check while its method was still hidden.
    const list = picker?.querySelector<HTMLElement>(".check-menu nav");
    const link = list?.querySelector<HTMLAnchorElement>(`a[href="#${CSS.escape(target.id)}"]`);
    if (list && link && list.scrollHeight > list.clientHeight) {
      const offset = link.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (offset < 0 || offset + link.offsetHeight > list.clientHeight - 44) {
        list.scrollTop += offset - (list.clientHeight - link.offsetHeight) / 2;
      }
    }
    if (picker && window.innerWidth >= 800 && picker.getBoundingClientRect().top >= 0) return;
    const nested = target.id !== locationState.id;
    if (nested || shell.getBoundingClientRect().top < -16) {
      (nested ? target : shell).scrollIntoView({ block: "start", behavior: "instant" });
    }
    if (locationState.clicked) {
      const focus = target instanceof HTMLDetailsElement ? target.querySelector("summary") : target;
      focus?.focus({ preventScroll: true });
    }
  }, [locationState]);

  useEffect(() => {
    // The index, findings, and references within each article can point straight
    // into a disclosure. Restore those destinations on reload and Back as well.
    function reveal(hash: string, clicked = false) {
      const target = document.getElementById(hash.slice(1) || initial);
      const pane = target?.closest<HTMLElement>("[data-pane]");
      if (!target || !pane) return false;
      setLocationState({ id: pane.id, targetId: target.id, clicked });
      setExpanded(false);
      return true;
    }
    function restore() {
      reveal(window.location.hash);
    }
    function follow(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const a = e.target instanceof Element && e.target.closest("a");
      if (
        !a ||
        !a.hash ||
        a.origin !== location.origin ||
        a.pathname !== location.pathname ||
        a.search !== location.search
      )
        return;
      if (!reveal(a.hash, true)) return;
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, "", a.hash);
    }
    if (location.hash) restore();
    window.addEventListener("hashchange", restore);
    document.addEventListener("click", follow);
    return () => {
      window.removeEventListener("hashchange", restore);
      document.removeEventListener("click", follow);
    };
  }, [initial]);

  const split = panels.findIndex((p) => p.divider);
  const topics = panels.slice(0, split);
  const audit = panels.find(p => p.id === "audit-quality");
  if (audit) topics.splice(1, 0, audit);
  const hot = ["rating", "audit-quality", "shortcuts", "novelty"];
  const quick = !expanded && hot.includes(active);
  return (
    <div className="reader method">
      <h1 className="sr-only">How ratings work</h1>
      <div className="reader-grid">
        <nav className="reader-index" data-quick={quick} aria-label="Method topics">
          <button
            className="topic-button"
            type="button"
            aria-expanded={expanded}
            aria-controls="reader-items"
            onClick={() => setExpanded(!expanded)}
          >
            <span>{quick ? "All" : expanded ? "All topics" : current.label}</span>
            {quick && <span className="sr-only"> topics</span>}
            <Icon name="down" />
          </button>
          <div className="reader-quick" hidden={expanded}>
            {topics
              .filter((p) => hot.includes(p.id))
              .map((p) => (
                <a key={p.id} href={`#${p.id}`} aria-current={active === p.id ? "location" : undefined}>
                  {p.label}
                </a>
              ))}
          </div>
          <div className="reader-items" id="reader-items" data-expanded={expanded}>
            {topics.map((p) => (
              <a
                key={p.id}
                href={`#${p.id}`}
                aria-current={active === p.id ? "location" : undefined}
                data-divider={p.divider || undefined}
              >
                <span>{p.label}</span>
              </a>
            ))}
          </div>
        </nav>
        <div className="reader-body">
          {panels.map((p) => (
            <section id={p.id} key={p.id} tabIndex={-1} aria-label={p.label} data-pane="" hidden={active !== p.id}>
              {p.content}
            </section>
          ))}
        </div>
      </div>
      <nav className="method-more" aria-label="Research and sources">
        {panels.slice(split).map((p) => (
          <a key={p.id} href={`#${p.id}`} aria-current={active === p.id ? "location" : undefined}>
            {p.label}
          </a>
        ))}
      </nav>
      <noscript>
        <style>
          {
            ".reader [data-pane][hidden], .reader-items{display:block!important}.reader-quick,.topic-button{display:none!important}"
          }
        </style>
      </noscript>
    </div>
  );
}
