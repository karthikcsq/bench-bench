"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { STATUS_ORDER } from "@/lib/coverage";
import { groupColor, STATUS_LABEL } from "@/lib/categories";
import type { Entry, Measure } from "@/lib/rankings";
import type { Group } from "@/lib/types";
import { Status } from "./status";

type Props = { entries: Entry[]; measures: Measure[]; groups: Group[]; coverage?: boolean };

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");
const display = (value: number | null, m: Measure) =>
  value == null ? "–" : m.count ? value : Math.round(value * 100);

export function Ranking({ entries, measures, groups, coverage = false }: Props) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [metric, setMetric] = useState(measures[0].key);
  const [sort, setSort] = useState({ key: metric, ascending: false });
  const [matrix, setMatrix] = useState(false);
  const [open, setOpen] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const changeView = (all: boolean) => {
    setMatrix(all);
    const hash = all ? anchor : coverage ? "coverage" : "ratings";
    history.replaceState(history.state, "", "#" + hash);
  };
  const measure = measures.find(m => m.key === metric)!;
  const noun = coverage ? "Area" : "Benchmark";
  const anchor = coverage ? "areas" : "scores";

  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey ||
          (e.target as HTMLElement).closest("input, select, textarea, [contenteditable]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    const followHash = () => {
      if (location.hash === "#" + anchor) setMatrix(true);
      if (location.hash === "#ratings" || location.hash === "#coverage") setMatrix(false);
    };
    followHash();
    window.addEventListener("hashchange", followHash);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("hashchange", followHash);
      window.removeEventListener("keydown", shortcut);
    };
  }, [anchor]);

  // Keep the chosen column visible beside the sticky names on narrow screens.
  useEffect(() => {
    const grid = table.current;
    const viewport = grid?.parentElement;
    if (!matrix || !grid || !viewport) return;
    viewport.scrollTop = 0;
    const header = grid.tHead!.rows[0].cells;
    const cell = header[measures.findIndex(m => m.key === metric) + 2];
    const bounds = viewport.getBoundingClientRect();
    const target = cell.getBoundingClientRect();
    if (target.right > bounds.right) viewport.scrollLeft += target.right - bounds.right;
    const left = bounds.left + header[1].offsetWidth;
    if (target.left < left) viewport.scrollLeft += target.left - left;
  }, [matrix, metric, measures, sort, group, query]);

  // Rank before filtering, so a search result keeps its position in the full list.
  const rows = useMemo(() => {
    const ranked = entries.slice().sort((a, b) => (b.values[metric] ?? -1) - (a.values[metric] ?? -1));
    const q = normalize(query);
    let rank = 0;
    const results = ranked.map((entry, i) => {
      const value = entry.values[metric] ?? null;
      if (!i || display(value, measure) !== display(ranked[i - 1].values[metric], measure)) rank = i + 1;
      return { entry, value, rank: value == null ? null : rank };
    }).filter(({ entry: e }) => (!group || e.group === group) &&
      (!q || normalize([e.name, e.area, e.maker, STATUS_LABEL[e.status ?? ""]].join(" ")).includes(q)));
    if (sort.key === "name") {
      results.sort((a, b) => a.entry.name.localeCompare(b.entry.name, "en") * (sort.ascending ? 1 : -1));
    } else if (sort.key === "status") {
      results.sort((a, b) => (STATUS_ORDER[a.entry.status!] - STATUS_ORDER[b.entry.status!]) * (sort.ascending ? 1 : -1));
    } else if (sort.ascending) {
      results.sort((a, b) => (a.value ?? Infinity) - (b.value ?? Infinity));
    }
    return results;
  }, [entries, query, group, metric, measure, sort]);

  const selectMetric = (key: string) => {
    setMetric(key);
    setSort({ key, ascending: false });
  };
  const sortBy = (key: string) => {
    if (key !== "name" && key !== "status") setMetric(key);
    setSort({ key, ascending: sort.key === key ? !sort.ascending : key === "name" || key === "status" });
    if ((table.current?.getBoundingClientRect().top ?? 0) < 0) {
      table.current?.parentElement?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  };
  const heading = (key: string, label: string, title?: string, className?: string) => (
    <th key={key} scope="col" title={title} className={className} aria-sort={sort.key === key ? (sort.ascending ? "ascending" : "descending") : undefined}>
      <button onClick={() => sortBy(key)}>{label}
        {sort.key === key && <span aria-hidden>{sort.ascending ? " ↑" : " ↓"}</span>}
      </button>
    </th>
  );
  const score = (entry: Entry, m: Measure) => {
    const value = display(entry.values[m.key], m);
    return coverage ? value : (
      <a href={entry.href + "#" + m.key} aria-label={`${entry.name}, ${m.label}, ${value === "–" ? "unavailable" : value}`}>{value}</a>
    );
  };
  const max = measure.count ? Math.max(1, ...entries.map(e => e.values[metric] ?? 0)) : 1;
  const filtered = !!(query || group);
  const wideLabel = measure.label.length > 9;

  return (
    <section className="ranking num" id={coverage ? "coverage" : "ratings"} aria-label={noun + " rankings"}>
      <div className="rank-tools" id={anchor}>
        <div className="rank-views" role="group" aria-label="View">
          <button aria-pressed={!matrix} onClick={() => changeView(false)}>
            <svg viewBox="0 0 16 16" aria-hidden><path d="M1 3h14M1 8h10M1 13h6" strokeWidth="2" /></svg>
            Ranking
          </button>
          <button aria-pressed={matrix} onClick={() => changeView(true)}>
            <svg viewBox="0 0 16 16" aria-hidden><path d="M1 2h14v12H1zM1 6h14M1 10h14M6 2v12" /></svg>
            All scores
          </button>
        </div>
        <label className="rank-search">
          <svg viewBox="0 0 16 16" aria-hidden><circle cx="7" cy="7" r="5" /><path d="m11 11 4 4" /></svg>
          <input ref={input} type="search" aria-label={coverage ? "Find an area" : "Find a benchmark"}
            placeholder="Search" value={query}
            onChange={e => setQuery(e.target.value)} />
          {!query && <kbd>/</kbd>}
        </label>
        {groups.length > 0 && (
          <select aria-label="Filter by group" value={group} onChange={e => setGroup(e.target.value)}>
            <option value="">All groups</option>
            {groups.map(g => <option key={g.key} value={g.key}>{g.label}</option>)}
          </select>
        )}
        <select aria-label="Rank by" value={metric} onChange={e => selectMetric(e.target.value)}>
          {measures.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
      </div>
      {filtered && (
        <div className="rank-key">
          <span role="status">{rows.length} of {entries.length} {noun.toLowerCase()}s</span>
          <button onClick={() => { setQuery(""); setGroup(""); }}>Clear filters</button>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="rank-empty">No {noun.toLowerCase()}s match your filters.</p>
      ) : (
        <div className={matrix ? "rank-matrix" : "rank-list"} data-wide-label={wideLabel}>
          <table ref={table} aria-label={matrix ? "All scores" : noun + " ranking"}>
            <thead>
              <tr>
                <th scope="col" className="rank-position">
                  <span className="rank-word">Rank</span><span className="rank-number" aria-hidden>#</span>
                </th>
                {heading("name", noun)}
                {matrix ? measures.map(m => heading(m.key, m.abbr ?? m.label, m.short)) : (
                  <>
                    {coverage ? heading("status", "Assessment", "Editorial assessment", "rank-area") : <th scope="col" className="rank-area">Area</th>}
                    <th scope="col" className="rank-scale">
                      <span className="sr-only">{measure.label}{!measure.count && " out of 100"}</span>
                      <div aria-hidden>{[0, .25, .5, .75, 1].map(t => <span key={t}>{Math.round(t * (measure.count ? max : 100))}</span>)}</div>
                    </th>
                    {heading(metric, measure.label)}
                  </>
                )}
                <th scope="col" className="rank-expand"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ entry: e, rank, value }) => {
                const expanded = e.href === open;
                const area = e.status ? <Status s={e.status} /> : e.area;
                const groupName = groups.find(g => g.key === e.group)?.label;
                return (
                  <Fragment key={e.href}>
                    <tr className="rank-row" data-open={expanded}>
                      <td className="rank-position">{rank ?? "–"}</td>
                      <th scope="row">
                        <a className="rank-name" href={e.href}>
                          {e.name}
                          {e.private && (
                            <span className="rank-private" title="Private test set">
                              <svg viewBox="0 0 16 16" aria-hidden>
                                <rect x="3" y="7" width="10" height="8" rx="1.5" />
                                <path d="M5 7V5a3 3 0 0 1 6 0v2" />
                              </svg>
                              <span className="sr-only"> Private test set</span>
                            </span>
                          )}
                        </a>
                        <span className="rank-subtitle">{area}</span>
                      </th>
                      {matrix ? measures.map(m => (
                        <td key={m.key} data-current={m.key === metric}>{score(e, m)}</td>
                      )) : (
                        <>
                          <td className="rank-area" title={groupName}>{area}</td>
                          <td className="rank-plot">
                            <div className="rank-track" title={groupName}>
                              <div style={{ backgroundColor: e.group ? groupColor(e.group) : undefined, width: (value ?? 0) / max * 100 + "%" }} />
                            </div>
                          </td>
                          <td className="rank-value">{score(e, measure)}</td>
                        </>
                      )}
                      <td className="rank-expand">
                        <button aria-label={`Details for ${e.name}`} aria-expanded={expanded} onClick={() => setOpen(expanded ? "" : e.href)}>
                          <svg viewBox="0 0 16 16" aria-hidden><path d="m3 6 5 5 5-5" /></svg>
                        </button>
                      </td>
                    </tr>
                    <tr hidden={!expanded} className="rank-detail">
                      <td colSpan={matrix ? measures.length + 3 : 6}>
                        <div>
                          <p>{groupName && <strong>{groupName}</strong>} {e.private && "Private test set · "}{e.note}{e.rankSpan && <> · Overall rank span {e.rankSpan}</>}</p>
                          {!matrix && <dl>{measures.map(m => (
                            <div key={m.key}><dt>{m.label}</dt><dd>{score(e, m)}</dd></div>
                          ))}</dl>}
                          <a href={e.href}>{coverage ? "Explore area" : "Read benchmark report"} →</a>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
