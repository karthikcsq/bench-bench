"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./reader-icon";
import { outcomes, checkNames } from "@/lib/checks";

type Entry = { id: string; state?: keyof typeof outcomes; content: ReactNode };

// The existing fragment handlers open ancestor disclosures, including links
// directly into evidence. Keep all panels in the static export.
export function CheckExplorer({
  entries,
  initial,
  summary,
  category,
}: {
  entries: Entry[];
  initial: string;
  summary?: string;
  category?: { key: string; label: string };
}) {
  const menu = useRef<HTMLElement>(null);
  const [active, setActive] = useState(initial);
  const prefix = category ? "rule" : summary ? "shortcut" : "example";
  // A native fragment can open a disclosure before React attaches its toggle listener.
  useLayoutEffect(() => {
    const open = menu.current?.closest(".check-explorer")?.querySelector<HTMLElement>(".check-detail[open]");
    if (open?.dataset.check) setActive(open.dataset.check);
  }, []);
  return (
    <div className="check-explorer band" id={prefix === "example" ? "shortcut-checks" : undefined} tabIndex={-1}>
      <div className="check-menu">
        {summary ? (
          <>
            <h2>Applicable checks</h2>
            <p>{summary}</p>
          </>
        ) : (
          <strong>Select a check</strong>
        )}
        <nav ref={menu} aria-label={`${category?.label ?? "Shortcut"} checks`}>
          {entries.map(({ id, state }) => (
            <a key={id} href={`#${prefix}-${id}`} aria-current={active === id ? "location" : undefined}>
              {state && (
                <span style={{ color: outcomes[state].color }}>
                  <Icon name={state} size={23} />
                  <span className="sr-only">{outcomes[state].label}: </span>
                </span>
              )}
              {checkNames[id]}
              <Icon name="right" size={18} />
            </a>
          ))}
        </nav>
      </div>
      <div className="check-panes">
        {entries.map(({ id, content }) => (
          <details
            key={id}
            name={category ? `rules-${category.key}` : "check-picker"}
            className="check-detail"
            data-check={id}
            open={id === initial}
            suppressHydrationWarning
            onToggle={(e) => {
              if (!e.currentTarget.open) return;
              setActive(id);
            }}
          >
            <summary>{checkNames[id]}</summary>
            {content}
          </details>
        ))}
      </div>
      <noscript>
        <style>{".check-detail > summary{display:block!important}"}</style>
      </noscript>
    </div>
  );
}
