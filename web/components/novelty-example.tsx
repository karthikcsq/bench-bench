"use client";

import { useState, type CSSProperties } from "react";
import { expectedScore, sameDirection, type MatchedModel } from "@/lib/novelty";
import { points } from "@/lib/explain";

function ResultRow({ name, score, residual }: { name: string; score: number; residual: number }) {
  const expected = expectedScore(score, residual);
  const delta = score - expected;
  const digits = Math.abs(delta) < 0.001 ? 2 : 1;
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{points(expected, digits)}%</td>
      <td>{points(score, digits)}%</td>
      <td>
        <strong>{Math.abs(delta) < 0.00005 ? "≈ 0" : (delta > 0 ? "+" : "−") + points(Math.abs(delta), digits)}</strong>
      </td>
    </tr>
  );
}

export function NoveltyExample({ rows, name, peer }: { rows: MatchedModel[]; name: string; peer: string }) {
  // Start with the largest miss on this test. Selection has no effect on scoring.
  const [index, setIndex] = useState(() =>
    rows.reduce((best, row, i) => (row.residual < rows[best].residual ? i : best), 0),
  );
  const row = rows[index] ?? rows[0];
  if (!row) return null;
  const gaps = rows.map((m) => [
    m.score - expectedScore(m.score, m.residual),
    m.peer - expectedScore(m.peer, m.peer_residual),
  ]);
  const agreed = sameDirection(rows);
  const difference = (n: number) =>
    Math.abs(n) < 0.00005 ? "≈0" : (n > 0 ? "+" : "−") + points(Math.abs(n), Math.abs(n) < 0.001 ? 2 : 1);
  return (
    <div className="model-example">
      <div className="pair-legend">
        <span>
          <b>↑</b> Above expected
        </span>
        <span>
          <b>↓</b> Below expected
        </span>
      </div>
      <div
        className="pair-matrix"
        style={
          {
            "--wide": Math.ceil(rows.length / Math.ceil(rows.length / 24)),
            "--small": Math.ceil(rows.length / Math.ceil(rows.length / 9)),
          } as CSSProperties
        }
      >
        {Array.from({ length: Math.ceil(rows.length / 9) }, (_, i) => (
          <div className={i < Math.ceil(rows.length / 24) ? "pair-labels" : "pair-labels small-only"} key={i}>
            <strong>{name}</strong>
            <strong>{peer}</strong>
          </div>
        ))}
        {rows.map((m, i) => (
          <button
            type="button"
            key={i}
            onClick={() => setIndex(i)}
            aria-pressed={index === i}
            aria-label={`${m.model}, ${name} ${difference(gaps[i][0])} points, ${peer} ${difference(gaps[i][1])} points`}
            title={m.model}
          >
            {gaps[i].map((v, j) => (
              <span key={j} data-up={v > 0}>
                {v > 0 ? "↑" : v < 0 ? "↓" : "="}
              </span>
            ))}
          </button>
        ))}
      </div>
      <div className="pair-caption">
        <strong>
          {agreed} of {rows.length}
        </strong>{" "}
        models beat both estimates or fell short on both.
      </div>
      <div className="pair-inspect">
        <label>
          <select
            aria-label="Model example"
            className="model-picker"
            value={index}
            onChange={(e) => setIndex(Number(e.currentTarget.value))}
          >
            {rows.map((m, i) => (
              <option key={i} value={i}>
                {m.model}
                {m.version && rows.some((x) => x !== m && x.model === m.model) ? ` (${m.version})` : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="pair-gaps" aria-live="polite">
          {[name, peer].map((label, i) => (
            <span key={i}>
              {label} <strong>{difference(gaps[index][i])} pts</strong>
            </span>
          ))}
        </div>
      </div>
      <details className="pair-data" suppressHydrationWarning>
        <summary>Expected vs. actual scores</summary>
        <p>Other test results set each model’s expected score. We compare the size and direction of the gaps.</p>
        <table className="reading-table" aria-live="polite" aria-label={`Actual and expected scores for ${row.model}`}>
          <thead>
            <tr>
              <th scope="col">Benchmark</th>
              <th scope="col">Expected</th>
              <th scope="col">Actual</th>
              <th scope="col">Gap (pts)</th>
            </tr>
          </thead>
          <tbody>
            <ResultRow name={name} score={row.score} residual={row.residual} />
            <ResultRow name={peer} score={row.peer} residual={row.peer_residual} />
          </tbody>
        </table>
      </details>
    </div>
  );
}
