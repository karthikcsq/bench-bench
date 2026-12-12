"use client";

import { useState } from "react";
import { expectedScore, type MatchedModel } from "@/lib/novelty";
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
  return (
    <div className="model-example">
      <label>
        <span>Model example</span>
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
    </div>
  );
}
