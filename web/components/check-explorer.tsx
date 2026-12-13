"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "./reader-icon";
import { outcomes, checkNames } from "@/lib/checks";

type Entry = { id: string; state?: keyof typeof outcomes; content: ReactNode };

// The existing fragment handlers open ancestor disclosures, including links
// directly into evidence. Keep all panels in the static export.
export function CheckExplorer({ entries, initial, summary }: { entries: Entry[]; initial: string; summary?: string }) {
  const [active, setActive] = useState(initial);
  const prefix = summary ? "shortcut" : "example";
  return (
    <div className="check-explorer band" id={summary ? undefined : "shortcut-checks"} tabIndex={-1}>
      <div className="check-menu">
        {summary ? (
          <>
            <h2>Applicable checks</h2>
            <p>{summary}</p>
          </>
        ) : (
          <strong>Select a check</strong>
        )}
        <nav aria-label="Shortcut checks">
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
            name="check-picker"
            className="check-detail"
            open={id === initial}
            suppressHydrationWarning
            onToggle={(e) => {
              if (e.currentTarget.open) setActive(id);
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
